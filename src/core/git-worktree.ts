// Git Worktree 只读探测与受控安全清理模块
// 严格遵守安全边界：仅执行只读文件探测与固定参数数组 execFileSync('git', ...)，绝不拼接 shell 命令。

import { execFile, execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** 单个目录解析得到的 Git / Worktree 元信息。@author wangrong */
export interface GitWorktreeInfo {
  isGitRepo: boolean;
  isWorktree: boolean;
  /** 当前工作区根目录（若为 Worktree 即 Worktree 路径，否则为主仓路径） */
  worktreePath: string;
  /** 归属的主仓库根目录绝对路径 */
  mainRepoPath: string;
  /** Worktree 注册名（`.git/worktrees/<name>` 中的 `<name>`），主仓为空串 */
  worktreeName: string;
  /** 当前检出分支名（detached HEAD 时返回短 commit hash） */
  branch: string;
  /** HEAD 引用或提交 SHA（最多 12 字符） */
  headCommit: string;
}

/** `git worktree list --porcelain` 解析条目。@author wangrong */
export interface GitWorktreeListEntry {
  path: string;
  head: string;
  branch: string;
  isMain: boolean;
  bare: boolean;
  locked: boolean;
  prunable: boolean;
}

/** Worktree 脏状态检查结果。@author wangrong */
export interface GitWorktreeDirtyStatus {
  dirty: boolean;
  changedCount: number;
  untrackedCount: number;
  error?: string;
}

interface CacheEntry {
  expiresAtMs: number;
  mtimeMs: number;
  info: GitWorktreeInfo | null;
}

const INFO_CACHE = new Map<string, CacheEntry>();
const INFO_CACHE_TTL_MS = 5000;
const INFO_CACHE_MAX = 256;

function normalizePathSafe(p: string): string {
  const abs = resolve(p);
  try {
    return realpathSync(abs);
  } catch {
    return abs;
  }
}

function parseHeadFile(gitDir: string): { branch: string; headCommit: string } {
  try {
    const raw = readFileSync(join(gitDir, 'HEAD'), 'utf8').trim();
    if (!raw) return { branch: '', headCommit: '' };
    if (raw.startsWith('ref:')) {
      const refPath = raw.slice(4).trim();
      const branch = refPath.replace(/^refs\/heads\//, '');
      let headCommit = '';
      try {
        // 优先尝试松散引用文件，避免派生子进程
        const looseRef = join(gitDir, refPath);
        if (existsSync(looseRef)) {
          headCommit = readFileSync(looseRef, 'utf8').trim().slice(0, 12);
        }
      } catch {
        // 打包引用（packed-refs）下忽略即可
      }
      return { branch, headCommit };
    }
    const shortSha = /^[0-9a-f]{7,40}$/i.test(raw) ? raw.slice(0, 12) : '';
    return { branch: shortSha ? `detached@${shortSha.slice(0, 7)}` : '', headCommit: shortSha };
  } catch {
    return { branch: '', headCommit: '' };
  }
}

function resolveCommonGitDir(gitDir: string): string {
  try {
    const commondirFile = join(gitDir, 'commondir');
    if (existsSync(commondirFile)) {
      const rel = readFileSync(commondirFile, 'utf8').trim();
      if (rel) return normalizePathSafe(resolve(gitDir, rel));
    }
  } catch {
    // 无 commondir 时按常规路径回溯
  }
  // 典型结构：<mainRepo>/.git/worktrees/<name>
  const parentDir = dirname(gitDir);
  if (basename(parentDir) === 'worktrees') {
    return normalizePathSafe(dirname(parentDir));
  }
  return normalizePathSafe(gitDir);
}

/**
 * 向上查找包含 `.git` 文件或目录的仓库根（限制向上 10 层，绝不触发重型 I/O）。
 */
function findNearestGitMarkerDir(startDir: string): { root: string; dotGitPath: string; mtimeMs: number; isFile: boolean; isDir: boolean } | null {
  let probe = resolve(startDir);
  for (let depth = 0; depth < 10; depth += 1) {
    const dotGitPath = join(probe, '.git');
    try {
      const st = lstatSync(dotGitPath);
      if (!st.isSymbolicLink() && (st.isFile() || st.isDirectory())) {
        return {
          root: probe,
          dotGitPath,
          mtimeMs: st.mtimeMs,
          isFile: st.isFile(),
          isDir: st.isDirectory()
        };
      }
    } catch {
      // 当前层不存在 .git，继续向上
    }
    const parent = dirname(probe);
    if (parent === probe) break;
    probe = parent;
  }
  return null;
}

/**
 * 只读解析指定目录是否为 Git 仓库或 Git Worktree（带 5s + mtime 内存缓存）。
 * 绝不执行写操作，绝不触发子进程，适合热路径高频调用。
 */
export function resolveGitWorktreeInfo(dirPath: string): GitWorktreeInfo | null {
  const clean = typeof dirPath === 'string' ? dirPath.trim() : '';
  if (!clean || clean.includes('\0') || !isAbsolute(clean)) return null;

  const now = Date.now();
  const cached = INFO_CACHE.get(clean);
  if (cached && cached.expiresAtMs > now) {
    return cached.info;
  }

  let info: GitWorktreeInfo | null = null;
  let mtimeMs = 0;
  try {
    const dirStat = lstatSync(clean);
    if (!dirStat.isDirectory()) return null;
    const marker = findNearestGitMarkerDir(clean);
    if (marker) {
      mtimeMs = marker.mtimeMs;
      if (marker.isDir) {
        const repoRoot = normalizePathSafe(marker.root);
        const { branch, headCommit } = parseHeadFile(marker.dotGitPath);
        info = {
          isGitRepo: true,
          isWorktree: false,
          worktreePath: repoRoot,
          mainRepoPath: repoRoot,
          worktreeName: '',
          branch,
          headCommit
        };
      } else if (marker.isFile) {
        const content = readFileSync(marker.dotGitPath, 'utf8');
        const match = content.match(/^\s*gitdir:\s*(.+?)\s*$/m);
        if (match && match[1]) {
          const rawGitDir = match[1].trim();
          const resolvedGitDir = normalizePathSafe(resolve(marker.root, rawGitDir));
          const commonGitDir = resolveCommonGitDir(resolvedGitDir);
          const isWorktree =
            commonGitDir !== resolvedGitDir &&
            (basename(dirname(resolvedGitDir)) === 'worktrees' || existsSync(join(resolvedGitDir, 'commondir')));
          const mainRepoPath =
            basename(commonGitDir) === '.git' ? normalizePathSafe(dirname(commonGitDir)) : normalizePathSafe(marker.root);
          const worktreePath = normalizePathSafe(marker.root);
          const { branch, headCommit } = parseHeadFile(resolvedGitDir);
          info = {
            isGitRepo: true,
            isWorktree: isWorktree && mainRepoPath !== worktreePath,
            worktreePath,
            mainRepoPath,
            worktreeName: isWorktree ? basename(resolvedGitDir) : '',
            branch,
            headCommit
          };
        }
      }
    }
  } catch {
    info = null;
  }

  if (INFO_CACHE.size >= INFO_CACHE_MAX) {
    const oldest = INFO_CACHE.keys().next().value;
    if (oldest) INFO_CACHE.delete(oldest);
  }
  INFO_CACHE.set(clean, { expiresAtMs: now + INFO_CACHE_TTL_MS, mtimeMs, info });
  return info;
}

/** 清理缓存（主要供单测使用）。 */
export function clearGitWorktreeCache(): void {
  INFO_CACHE.clear();
}

/**
 * 解析 `git worktree list --porcelain` 文本输出。
 */
export function parseGitWorktreePorcelain(stdout: string): GitWorktreeListEntry[] {
  const entries: GitWorktreeListEntry[] = [];
  const blocks = stdout.replace(/\r\n?/g, '\n').split(/\n{2,}/);
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i].trim();
    if (!block) continue;
    let wtPath = '';
    let head = '';
    let branch = '';
    let bare = false;
    let locked = false;
    let prunable = false;
    for (const line of block.split('\n')) {
      if (line.startsWith('worktree ')) wtPath = line.slice('worktree '.length).trim();
      else if (line.startsWith('HEAD ')) head = line.slice('HEAD '.length).trim().slice(0, 12);
      else if (line.startsWith('branch ')) branch = line.slice('branch '.length).trim().replace(/^refs\/heads\//, '');
      else if (line === 'bare') bare = true;
      else if (line === 'locked' || line.startsWith('locked ')) locked = true;
      else if (line === 'prunable' || line.startsWith('prunable ')) prunable = true;
    }
    if (!wtPath) continue;
    entries.push({
      path: normalizePathSafe(wtPath),
      head,
      branch,
      isMain: i === 0,
      bare,
      locked,
      prunable
    });
  }
  return entries;
}

/** 只读列举指定主仓库的所有 Git Worktree（含主仓自身）。 */
export function listGitWorktrees(mainRepoPath: string): GitWorktreeListEntry[] {
  const clean = typeof mainRepoPath === 'string' ? mainRepoPath.trim() : '';
  if (!clean || !isAbsolute(clean) || !existsSync(clean)) return [];
  try {
    const stdout = execFileSync('git', ['-C', clean, 'worktree', 'list', '--porcelain'], {
      encoding: 'utf8',
      timeout: 3000,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    return parseGitWorktreePorcelain(stdout);
  } catch {
    return [];
  }
}

/** 只读检查指定 Worktree 是否存在未提交修改或未跟踪文件。 */
export function inspectWorktreeDirtyStatus(worktreePath: string): GitWorktreeDirtyStatus {
  const clean = typeof worktreePath === 'string' ? worktreePath.trim() : '';
  if (!clean || !isAbsolute(clean) || !existsSync(clean)) {
    return { dirty: true, changedCount: 0, untrackedCount: 0, error: '工作树路径不存在' };
  }
  try {
    const stdout = execFileSync('git', ['-C', clean, 'status', '--porcelain'], {
      encoding: 'utf8',
      timeout: 3000,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    const lines = stdout.replace(/\r\n?/g, '\n').split('\n').filter((line) => line.length > 0);
    let changedCount = 0;
    let untrackedCount = 0;
    for (const line of lines) {
      if (line.startsWith('??')) untrackedCount += 1;
      else changedCount += 1;
    }
    return { dirty: lines.length > 0, changedCount, untrackedCount };
  } catch (error) {
    return {
      dirty: true,
      changedCount: 0,
      untrackedCount: 0,
      error: error instanceof Error ? error.message : '无法读取 Git 状态'
    };
  }
}

/**
 * 通过官方 `git worktree remove` + `git worktree prune` 安全移除已确认为干净且无活跃会话的辅助 Worktree。
 * 绝不使用 `rmSync` 暴力删除，避免破坏主仓 `.git/worktrees` 注册表或误删未提交改动。
 */
export function removeOrphanWorktreeSafe(mainRepoPath: string, worktreePath: string): { ok: boolean; error?: string } {
  const realMain = normalizePathSafe(mainRepoPath);
  const realWt = normalizePathSafe(worktreePath);
  if (!realMain || !realWt || realMain === realWt) {
    return { ok: false, error: '拒绝移除主仓库目录' };
  }
  try {
    const wtStat = lstatSync(worktreePath);
    if (wtStat.isSymbolicLink() || !wtStat.isDirectory()) {
      return { ok: false, error: '目标不是普通 Worktree 目录，已拒绝移除' };
    }
  } catch {
    return { ok: false, error: '目标 Worktree 目录不存在' };
  }
  const info = resolveGitWorktreeInfo(realWt);
  if (!info || !info.isWorktree || normalizePathSafe(info.mainRepoPath) !== realMain) {
    return { ok: false, error: '目标不属于指定主仓库的有效 Git Worktree' };
  }
  const registered = listGitWorktrees(realMain).find((entry) => !entry.isMain && entry.path === realWt);
  if (!registered) {
    return { ok: false, error: '目标未在主仓库 Git Worktree 注册表中' };
  }
  if (registered.locked) {
    return { ok: false, error: '该 Worktree 已被 Git 锁定（locked），已拒绝清理' };
  }
  const dirty = inspectWorktreeDirtyStatus(realWt);
  if (dirty.dirty) {
    return { ok: false, error: dirty.error || 'Worktree 存在未提交或未跟踪改动，已锁定禁止清理' };
  }
  try {
    execFileSync('git', ['-C', realMain, 'worktree', 'remove', '--', realWt], {
      encoding: 'utf8',
      timeout: 8000,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    try {
      execFileSync('git', ['-C', realMain, 'worktree', 'prune'], {
        encoding: 'utf8',
        timeout: 4000,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      });
    } catch {
      // prune 失败不影响已完成的 remove
    }
    clearGitWorktreeCache();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'git worktree remove 执行失败' };
  }
}

/**
 * 只读比较 Worktree 中的文件与其主仓库同名文件的 unified diff（使用 `git diff --no-index`）。
 */
export async function diffWorktreeFileAgainstMain(
  mainFilePath: string,
  worktreeFilePath: string
): Promise<{ available: boolean; changed: boolean; unifiedDiff: string }> {
  if (!mainFilePath || !worktreeFilePath || !existsSync(mainFilePath) || !existsSync(worktreeFilePath)) {
    return { available: false, changed: false, unifiedDiff: '' };
  }
  const realMain = normalizePathSafe(mainFilePath);
  const realWt = normalizePathSafe(worktreeFilePath);
  if (realMain === realWt) {
    return { available: true, changed: false, unifiedDiff: '' };
  }
  try {
    const { stdout } = await execFileAsync(
      'git',
      ['diff', '--no-index', '--no-color', '--', realMain, realWt],
      { maxBuffer: 2 * 1024 * 1024, timeout: 4000, windowsHide: true }
    );
    return { available: true, changed: stdout.trim().length > 0, unifiedDiff: stdout };
  } catch (error) {
    // `git diff --no-index` 在有差异时退出码为 1，stdout 仍包含完整 unified diff
    const errObj = error as { code?: number; stdout?: string };
    if (errObj && errObj.code === 1 && typeof errObj.stdout === 'string') {
      return { available: true, changed: errObj.stdout.trim().length > 0, unifiedDiff: errObj.stdout };
    }
    return { available: false, changed: false, unifiedDiff: '' };
  }
}

/** 判断某路径是否安全位于基准目录内（用于验证主仓对应文件无软链穿越）。 */
export function resolveCorrespondingMainFile(
  worktreeRoot: string,
  relPath: string,
  mainRepoPath: string
): string | null {
  if (!worktreeRoot || !relPath || !mainRepoPath) return null;
  const candidate = resolve(mainRepoPath, relPath);
  try {
    const realMain = realpathSync(resolve(mainRepoPath));
    const realCandidate = realpathSync(candidate);
    const rel = relative(realMain, realCandidate);
    if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return null;
    if (!lstatSync(realCandidate).isFile()) return null;
    return realCandidate;
  } catch {
    return null;
  }
}
