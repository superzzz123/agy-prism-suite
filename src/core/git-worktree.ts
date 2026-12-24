// Git Worktree 只读探测与受控安全清理模块
// 严格遵守安全边界：仅执行只读文件探测与固定参数数组 execFileSync('git', ...)，绝不拼接 shell 命令。

import { execFile, execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import type {
  GitBranchFetchResult,
  GitBranchItem,
  GitBranchListResult,
  GitBranchSwitchResult,
  GitInProgressOperation,
  GitRepoWorkingTreeStatus,
  ProjectWorkspaceRepoEntry,
  SessionGitContextPayload
} from '../shared/types.js';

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
  /** 被 .gitignore 忽略的本地文件/目录数量（可能包含 .env、本地密钥、SQLite 等资产） */
  ignoredCount?: number;
  /** detached HEAD 上未被任何本地分支、标签或远端分支引用的独有提交数量 */
  detachedCommitCount?: number;
  error?: string;
}

interface CacheEntry {
  expiresAtMs: number;
  mtimeMs: number;
  info: GitWorktreeInfo | null;
}

const INFO_CACHE = new Map<string, CacheEntry>();
const SUBREPO_CACHE = new Map<string, { expiresAtMs: number; entries: ProjectWorkspaceRepoEntry[]; truncated: boolean }>();
const INFO_CACHE_TTL_MS = 5000;
const INFO_CACHE_MAX = 256;
const SUBREPO_SCAN_MAX_CHILDREN = 128;
const SUBREPO_SCAN_MAX_REPOS = 32;
const SUBREPO_SKIP_NAMES = new Set([
  'node_modules',
  'dist',
  'build',
  'target',
  'out',
  'coverage',
  '__pycache__',
  'venv',
  'vendor'
]);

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

function parseGitMarkerInfo(
  root: string,
  dotGitPath: string,
  isFile: boolean,
  isDir: boolean
): GitWorktreeInfo | null {
  if (isDir) {
    const repoRoot = normalizePathSafe(root);
    const { branch, headCommit } = parseHeadFile(dotGitPath);
    return {
      isGitRepo: true,
      isWorktree: false,
      worktreePath: repoRoot,
      mainRepoPath: repoRoot,
      worktreeName: '',
      branch,
      headCommit
    };
  }
  if (isFile) {
    const content = readFileSync(dotGitPath, 'utf8');
    const match = content.match(/^\s*gitdir:\s*(.+?)\s*$/m);
    if (!match || !match[1]) return null;
    const resolvedGitDir = normalizePathSafe(resolve(root, match[1].trim()));
    const commonGitDir = resolveCommonGitDir(resolvedGitDir);
    const isWorktree =
      commonGitDir !== resolvedGitDir &&
      (basename(dirname(resolvedGitDir)) === 'worktrees' || existsSync(join(resolvedGitDir, 'commondir')));
    const mainRepoPath =
      basename(commonGitDir) === '.git' ? normalizePathSafe(dirname(commonGitDir)) : normalizePathSafe(root);
    const worktreePath = normalizePathSafe(root);
    const { branch, headCommit } = parseHeadFile(resolvedGitDir);
    return {
      isGitRepo: true,
      isWorktree: isWorktree && mainRepoPath !== worktreePath,
      worktreePath,
      mainRepoPath,
      worktreeName: isWorktree ? basename(resolvedGitDir) : '',
      branch,
      headCommit
    };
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
    // 跟随工作区根目录本身的软链（如符号链接项目目录），但对 .git 标记仍严格禁止软链
    if (!statSync(clean).isDirectory()) return null;
    const marker = findNearestGitMarkerDir(normalizePathSafe(clean));
    if (marker) {
      mtimeMs = marker.mtimeMs;
      info = parseGitMarkerInfo(marker.root, marker.dotGitPath, marker.isFile, marker.isDir);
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

/** 清理缓存（主要供单测及手动刷新使用）。 */
export function clearGitWorktreeCache(): void {
  INFO_CACHE.clear();
  SUBREPO_CACHE.clear();
}

/**
 * 仅检查目录本身是否存在 `.git` 标记（不向上回溯），用于汇总父目录一级子仓库探测。
 */
function resolveDirectGitRepoInfo(dirPath: string): GitWorktreeInfo | null {
  const clean = typeof dirPath === 'string' ? dirPath.trim() : '';
  if (!clean || clean.includes('\0') || !isAbsolute(clean)) return null;
  try {
    if (!statSync(clean).isDirectory()) return null;
    const realRoot = normalizePathSafe(clean);
    const dotGitPath = join(realRoot, '.git');
    const st = lstatSync(dotGitPath);
    if (st.isSymbolicLink()) return null;
    return parseGitMarkerInfo(realRoot, dotGitPath, st.isFile(), st.isDirectory());
  } catch {
    return null;
  }
}

/**
 * 扫描单个非 Git 汇总父目录的一级直接子目录，识别其中的 Git 仓库/Worktree（只读、零子进程、5s 缓存）。
 */
function scanDirectChildGitRepos(parentDir: string): { entries: ProjectWorkspaceRepoEntry[]; truncated: boolean } {
  const realParent = normalizePathSafe(parentDir);
  const now = Date.now();
  const cached = SUBREPO_CACHE.get(realParent);
  if (cached && cached.expiresAtMs > now) {
    return { entries: cached.entries, truncated: cached.truncated };
  }
  const entries: ProjectWorkspaceRepoEntry[] = [];
  let truncated = false;
  try {
    // 先过滤有效直接子目录并按名称排序再截断，确保超上限时结果确定可复现
    const candidateNames = readdirSync(realParent, { withFileTypes: true })
      .filter((dirent) => {
        const name = dirent.name;
        if (!name || name.startsWith('.') || SUBREPO_SKIP_NAMES.has(name.toLowerCase())) return false;
        return dirent.isDirectory() && !dirent.isSymbolicLink();
      })
      .map((dirent) => dirent.name)
      .sort((a, b) => a.localeCompare(b));
    if (candidateNames.length > SUBREPO_SCAN_MAX_CHILDREN) {
      truncated = true;
    }
    const boundedNames = candidateNames.slice(0, SUBREPO_SCAN_MAX_CHILDREN);
    for (const name of boundedNames) {
      const childPath = join(realParent, name);
      const info = resolveDirectGitRepoInfo(childPath);
      if (!info || !info.isGitRepo) continue;
      if (entries.length >= SUBREPO_SCAN_MAX_REPOS) {
        truncated = true;
        break;
      }
      entries.push({
        name,
        path: info.worktreePath,
        isGitRepo: true,
        branch: info.branch,
        headCommit: info.headCommit,
        isWorktree: info.isWorktree,
        ...(info.worktreeName ? { worktreeName: info.worktreeName } : {}),
        repoName: basename(info.mainRepoPath || info.worktreePath),
        kind: 'subrepo'
      });
    }
  } catch {
    // 目录不可读时静默返回空列表
  }
  if (SUBREPO_CACHE.size >= INFO_CACHE_MAX) {
    const oldest = SUBREPO_CACHE.keys().next().value;
    if (oldest) SUBREPO_CACHE.delete(oldest);
  }
  SUBREPO_CACHE.set(realParent, { expiresAtMs: now + INFO_CACHE_TTL_MS, entries, truncated });
  return { entries, truncated };
}

/**
 * 构建当前会话所属项目的文件夹（仓库）与 Git 分支完整摘要：
 * - 多目录项目：完整列出全部挂载文件夹及各自 Git 分支 / Worktree 状态（非 Git 目录亦保留并标注）；
 * - 单目录项目且目录本身非 Git 仓库：自动补探一级直接子目录中的 Git 仓库。
 */
export function scanProjectWorkspaceRepos(
  dirs: readonly string[] | null | undefined,
  options?: { projectName?: string }
): SessionGitContextPayload | null {
  if (!Array.isArray(dirs) || dirs.length === 0) return null;
  const seen = new Set<string>();
  const validDirs: string[] = [];
  for (const raw of dirs) {
    const clean = typeof raw === 'string' ? raw.trim() : '';
    if (!clean || clean.includes('\0') || !isAbsolute(clean)) continue;
    try {
      if (!statSync(clean).isDirectory()) continue;
    } catch {
      continue;
    }
    const norm = normalizePathSafe(clean);
    const key = process.platform === 'win32' || process.platform === 'darwin' ? norm.toLowerCase() : norm;
    if (seen.has(key)) continue;
    seen.add(key);
    validDirs.push(clean);
  }
  if (validDirs.length === 0) return null;

  const toWorkspaceEntry = (dir: string, precomputed?: GitWorktreeInfo | null): ProjectWorkspaceRepoEntry => {
    const info = precomputed !== undefined ? precomputed : resolveGitWorktreeInfo(dir);
    const folderName = basename(dir) || dir;
    if (info && info.isGitRepo) {
      return {
        name: folderName,
        path: dir,
        isGitRepo: true,
        branch: info.branch,
        headCommit: info.headCommit,
        isWorktree: info.isWorktree,
        ...(info.worktreeName ? { worktreeName: info.worktreeName } : {}),
        repoName: basename(info.mainRepoPath || info.worktreePath),
        kind: 'workspace'
      };
    }
    return {
      name: folderName,
      path: dir,
      isGitRepo: false,
      branch: '',
      headCommit: '',
      isWorktree: false,
      repoName: folderName,
      kind: 'workspace'
    };
  };

  let workspaces: ProjectWorkspaceRepoEntry[];
  let scannedSubrepos = false;
  let subreposTruncated = false;
  if (validDirs.length === 1) {
    // 单目录先判目录本身是否为仓库根；命中时直接复用解析结果免二次读盘，未命中时优先探测一级子仓库
    const directRootInfo = resolveDirectGitRepoInfo(validDirs[0]);
    if (directRootInfo?.isGitRepo) {
      workspaces = [toWorkspaceEntry(validDirs[0], directRootInfo)];
    } else {
      const sub = scanDirectChildGitRepos(validDirs[0]);
      if (sub.entries.length > 0) {
        workspaces = sub.entries;
        scannedSubrepos = true;
        subreposTruncated = sub.truncated;
      } else {
        workspaces = [toWorkspaceEntry(validDirs[0])];
      }
    }
  } else {
    workspaces = validDirs.map((dir) => toWorkspaceEntry(dir));
  }

  const primaryGit = workspaces.find((item) => item.isGitRepo && item.branch) ?? workspaces.find((item) => item.isGitRepo) ?? null;
  const primaryAny = primaryGit ?? workspaces[0];
  const gitRepoCount = workspaces.filter((item) => item.isGitRepo).length;
  const fallbackProjectName = validDirs.length === 1 ? (basename(validDirs[0]) || validDirs[0]) : (primaryAny?.name || '');
  const projectName = options?.projectName?.trim() || fallbackProjectName;

  return {
    branch: primaryGit?.branch ?? '',
    isWorktree: Boolean(primaryGit?.isWorktree),
    ...(primaryGit?.worktreeName ? { worktreeName: primaryGit.worktreeName } : {}),
    repoName: primaryAny?.repoName || primaryAny?.name || '',
    worktreePath: primaryAny?.path || validDirs[0],
    projectName,
    ...(validDirs.length === 1 ? { rootDir: validDirs[0] } : {}),
    workspaces,
    totalCount: workspaces.length,
    gitRepoCount,
    scannedSubrepos,
    ...(subreposTruncated ? { subreposTruncated: true } : {})
  };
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
    const stdout = execFileSync('git', ['-C', clean, '-c', 'core.fsmonitor=false', 'worktree', 'list', '--porcelain'], {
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

/** 只读检查指定 Worktree 是否存在未提交修改、未跟踪文件、gitignored 本地资产或 detached HEAD 独有提交。 */
export function inspectWorktreeDirtyStatus(worktreePath: string): GitWorktreeDirtyStatus {
  const clean = typeof worktreePath === 'string' ? worktreePath.trim() : '';
  if (!clean || !isAbsolute(clean) || !existsSync(clean)) {
    return { dirty: true, changedCount: 0, untrackedCount: 0, ignoredCount: 0, detachedCommitCount: 0, error: '工作树路径不存在' };
  }
  try {
    const stdout = execFileSync(
      'git',
      ['-C', clean, '-c', 'core.fsmonitor=false', 'status', '--porcelain', '--ignored=matching'],
      {
        encoding: 'utf8',
        timeout: 3000,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      }
    );
    const lines = stdout.replace(/\r\n?/g, '\n').split('\n').filter((line) => line.length > 0);
    let changedCount = 0;
    let untrackedCount = 0;
    let ignoredCount = 0;
    for (const line of lines) {
      if (line.startsWith('?? ')) untrackedCount += 1;
      else if (line.startsWith('!! ')) ignoredCount += 1;
      else changedCount += 1;
    }

    // 检查 detached HEAD 是否存在未被任何分支、标签或远端分支可达的独有本地提交（移除 Worktree 会使其悬空丢失）
    let detachedCommitCount = 0;
    const headRef = execFileSync(
      'git',
      ['-C', clean, '-c', 'core.fsmonitor=false', 'rev-parse', '--abbrev-ref', 'HEAD'],
      {
        encoding: 'utf8',
        timeout: 3000,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      }
    ).trim();
    if (headRef === 'HEAD') {
      const unreachableRaw = execFileSync(
        'git',
        ['-C', clean, '-c', 'core.fsmonitor=false', 'rev-list', '--count', 'HEAD', '--not', '--branches', '--tags', '--remotes'],
        {
          encoding: 'utf8',
          timeout: 3000,
          windowsHide: true,
          stdio: ['ignore', 'pipe', 'pipe']
        }
      ).trim();
      const parsedCount = Number.parseInt(unreachableRaw, 10);
      if (!Number.isFinite(parsedCount) || parsedCount < 0) {
        return {
          dirty: true,
          changedCount,
          untrackedCount,
          ignoredCount,
          detachedCommitCount: 1,
          error: '无法核实 detached HEAD 提交可达性，已锁定禁止清理'
        };
      }
      detachedCommitCount = parsedCount;
    }

    const dirty = changedCount > 0 || untrackedCount > 0 || ignoredCount > 0 || detachedCommitCount > 0;
    return { dirty, changedCount, untrackedCount, ignoredCount, detachedCommitCount };
  } catch (error) {
    return {
      dirty: true,
      changedCount: 0,
      untrackedCount: 0,
      ignoredCount: 0,
      detachedCommitCount: 0,
      error: error instanceof Error ? error.message : '无法读取 Git 状态'
    };
  }
}

function isStrictlyInsideDir(rootDir: string, targetPath: string): boolean {
  const realRoot = normalizePathSafe(rootDir);
  const realTarget = normalizePathSafe(targetPath);
  const rel = relative(realRoot, realTarget);
  return Boolean(rel) && !isAbsolute(rel) && !rel.split(/[\\/]/).includes('..');
}

/**
 * 通过官方 `git worktree remove` 安全移除已确认为干净且无活跃会话的受托管辅助 Worktree。
 * 绝不使用 `rmSync` 暴力删除，也不执行主仓全局 `git worktree prune`（避免误清外接盘/加密卷上的其他手工 Worktree 元数据）。
 */
export function removeOrphanWorktreeSafe(
  mainRepoPath: string,
  worktreePath: string,
  options?: { managedRoot?: string }
): { ok: boolean; error?: string } {
  const realMain = normalizePathSafe(mainRepoPath);
  const realWt = normalizePathSafe(worktreePath);
  if (!realMain || !realWt || realMain === realWt) {
    return { ok: false, error: '拒绝移除主仓库目录' };
  }
  if (options?.managedRoot) {
    if (!isAbsolute(options.managedRoot) || !existsSync(options.managedRoot)) {
      return { ok: false, error: '托管 Worktree 根目录无效，已拒绝移除' };
    }
    if (!isStrictlyInsideDir(options.managedRoot, realWt)) {
      return { ok: false, error: '目标不在 Antigravity 托管 worktrees 目录内，已拒绝移除' };
    }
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
    if ((dirty.detachedCommitCount ?? 0) > 0) {
      return { ok: false, error: dirty.error || `Worktree 处于 detached HEAD 且存在 ${dirty.detachedCommitCount} 个独有本地提交，已锁定禁止清理` };
    }
    if ((dirty.ignoredCount ?? 0) > 0 && dirty.changedCount === 0 && dirty.untrackedCount === 0) {
      return { ok: false, error: dirty.error || `Worktree 包含 ${dirty.ignoredCount} 项被 Git 忽略的本地文件（如 .env/本地数据），已锁定禁止清理` };
    }
    return { ok: false, error: dirty.error || 'Worktree 存在未提交、未跟踪或忽略的本地资产，已锁定禁止清理' };
  }
  try {
    execFileSync('git', ['-C', realMain, '-c', 'core.fsmonitor=false', 'worktree', 'remove', '--', realWt], {
      encoding: 'utf8',
      timeout: 8000,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });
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

// ---------------------------------------------------------------------------
// Git 分支检索、远端同步与受控安全切换（固定参数数组，零 shell 拼接，绝不强制丢弃未提交改动）
// ---------------------------------------------------------------------------

const MAX_REMOTE_BRANCHES_DEFAULT = 1000;
const MAX_BRANCH_NAME_LEN = 200;

function buildSafeGitEnv(): NodeJS.ProcessEnv {
  return {
    ...process.env,
    GIT_TERMINAL_PROMPT: '0',
    LC_MESSAGES: 'C',
    LANGUAGE: 'C'
  };
}

async function runGitAsync(
  cwd: string,
  args: string[],
  timeoutMs = 8000
): Promise<{ stdout: string; stderr: string }> {
  return execFileAsync(
    'git',
    ['-C', cwd, '-c', 'core.fsmonitor=false', '-c', 'core.quotepath=false', ...args],
    {
      env: buildSafeGitEnv(),
      timeout: timeoutMs,
      maxBuffer: 4 * 1024 * 1024,
      windowsHide: true
    }
  );
}

function extractGitExecError(error: unknown): string {
  if (error && typeof error === 'object') {
    const errObj = error as { stderr?: unknown; stdout?: unknown; message?: unknown; killed?: boolean; signal?: string };
    if (errObj.killed || errObj.signal === 'SIGTERM') {
      return 'Git 命令执行超时，请检查网络连接或凭据配置';
    }
    const stderr = typeof errObj.stderr === 'string' ? errObj.stderr.trim() : '';
    if (stderr) return stderr;
    const stdout = typeof errObj.stdout === 'string' ? errObj.stdout.trim() : '';
    if (stdout) return stdout;
    if (typeof errObj.message === 'string' && errObj.message.trim()) return errObj.message.trim();
  }
  return error instanceof Error ? error.message : String(error);
}

function resolveRepoGitDir(repoPath: string): string | null {
  try {
    const marker = findNearestGitMarkerDir(normalizePathSafe(repoPath));
    if (!marker) return null;
    if (marker.isDir) return normalizePathSafe(marker.dotGitPath);
    if (marker.isFile) {
      const content = readFileSync(marker.dotGitPath, 'utf8');
      const match = content.match(/^\s*gitdir:\s*(.+?)\s*$/m);
      if (match?.[1]) return normalizePathSafe(resolve(marker.root, match[1].trim()));
    }
  } catch {
    // 忽略目录读取失败
  }
  return null;
}

/** 只读检测仓库当前是否存在未完成的 merge / rebase / cherry-pick / revert 操作。 */
export function detectGitInProgressOperation(repoPath: string): GitInProgressOperation | null {
  const gitDir = resolveRepoGitDir(repoPath);
  if (!gitDir) return null;
  try {
    if (existsSync(join(gitDir, 'MERGE_HEAD'))) return 'merge';
    if (
      existsSync(join(gitDir, 'rebase-merge')) ||
      existsSync(join(gitDir, 'rebase-apply')) ||
      existsSync(join(gitDir, 'REBASE_HEAD'))
    ) {
      return 'rebase';
    }
    if (existsSync(join(gitDir, 'CHERRY_PICK_HEAD'))) return 'cherry-pick';
    if (existsSync(join(gitDir, 'REVERT_HEAD'))) return 'revert';
  } catch {
    // 忽略
  }
  return null;
}

async function listGitWorktreesAsync(mainRepoPath: string): Promise<GitWorktreeListEntry[]> {
  if (!mainRepoPath || !isAbsolute(mainRepoPath) || !existsSync(mainRepoPath)) return [];
  try {
    const { stdout } = await runGitAsync(mainRepoPath, ['worktree', 'list', '--porcelain'], 4000);
    return parseGitWorktreePorcelain(stdout);
  } catch {
    return [];
  }
}

async function inspectWorkingTreeQuickStatus(repoPath: string): Promise<GitRepoWorkingTreeStatus> {
  const inProgressOp = detectGitInProgressOperation(repoPath);
  try {
    const { stdout } = await runGitAsync(repoPath, ['status', '--porcelain', '--untracked-files=normal'], 4000);
    const lines = stdout.replace(/\r\n?/g, '\n').split('\n').filter((l) => l.length >= 2);
    let stagedCount = 0;
    let modifiedCount = 0;
    let untrackedCount = 0;
    for (const line of lines) {
      if (line.startsWith('?? ')) {
        untrackedCount += 1;
        continue;
      }
      if (line.startsWith('!! ')) continue;
      const x = line[0];
      const y = line[1];
      if (x && x !== ' ' && x !== '?') stagedCount += 1;
      if (y && y !== ' ' && y !== '?') modifiedCount += 1;
    }
    return {
      dirty: stagedCount > 0 || modifiedCount > 0 || untrackedCount > 0,
      stagedCount,
      modifiedCount,
      untrackedCount,
      inProgressOp
    };
  } catch {
    return {
      dirty: false,
      stagedCount: 0,
      modifiedCount: 0,
      untrackedCount: 0,
      inProgressOp
    };
  }
}

async function listGitRemoteNames(repoPath: string): Promise<string[]> {
  try {
    const { stdout } = await runGitAsync(repoPath, ['remote'], 3000);
    return stdout
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

function splitRemoteBranchName(
  remoteShortRef: string,
  remotesByDescLen: readonly string[]
): { remoteName: string; localBranchName: string } {
  for (const remote of remotesByDescLen) {
    if (remoteShortRef.startsWith(`${remote}/`)) {
      return {
        remoteName: remote,
        localBranchName: remoteShortRef.slice(remote.length + 1)
      };
    }
  }
  const slashIdx = remoteShortRef.indexOf('/');
  if (slashIdx > 0 && slashIdx < remoteShortRef.length - 1) {
    return {
      remoteName: remoteShortRef.slice(0, slashIdx),
      localBranchName: remoteShortRef.slice(slashIdx + 1)
    };
  }
  return { remoteName: '', localBranchName: '' };
}

function parseUpstreamTrack(trackRaw: string): { ahead: number; behind: number; upstreamGone: boolean } {
  if (!trackRaw) return { ahead: 0, behind: 0, upstreamGone: false };
  const aheadMatch = trackRaw.match(/\bahead\s+(\d+)\b/i);
  const behindMatch = trackRaw.match(/\bbehind\s+(\d+)\b/i);
  const upstreamGone = /\bgone\b/i.test(trackRaw);
  return {
    ahead: aheadMatch ? Number.parseInt(aheadMatch[1], 10) || 0 : 0,
    behind: behindMatch ? Number.parseInt(behindMatch[1], 10) || 0 : 0,
    upstreamGone
  };
}

function isSafeBranchInput(raw: string): boolean {
  if (!raw || raw.length > MAX_BRANCH_NAME_LEN) return false;
  if (raw.startsWith('-')) return false;
  if (/[\0\r\n]/.test(raw)) return false;
  return true;
}

async function refExists(repoPath: string, fullRef: string): Promise<boolean> {
  try {
    await runGitAsync(repoPath, ['show-ref', '--verify', '--quiet', fullRef], 3000);
    return true;
  } catch {
    return false;
  }
}

async function isValidGitBranchName(repoPath: string, branchName: string): Promise<boolean> {
  if (!isSafeBranchInput(branchName)) return false;
  try {
    await runGitAsync(repoPath, ['check-ref-format', '--branch', branchName], 3000);
    return true;
  } catch {
    return false;
  }
}

function parseDirtyConflictFiles(stderr: string): { isDirtyConflict: boolean; files: string[] } {
  const lower = stderr.toLowerCase();
  const isDirtyConflict =
    lower.includes('would be overwritten by checkout') ||
    lower.includes('would be overwritten by switch') ||
    lower.includes('would be overwritten by merge') ||
    lower.includes('please commit your changes or stash them') ||
    lower.includes('please move or remove them before you switch');
  if (!isDirtyConflict) return { isDirtyConflict: false, files: [] };

  const files: string[] = [];
  const lines = stderr.replace(/\r\n?/g, '\n').split('\n');
  let capturing = false;
  for (const line of lines) {
    if (/would be overwritten by/i.test(line)) {
      capturing = true;
      continue;
    }
    if (!capturing) continue;
    if (/^\s*(Please |Aborting|Updating )/i.test(line)) {
      capturing = false;
      continue;
    }
    if (/^(?:\t| {2,})\S/.test(line)) {
      const f = line.trim();
      if (f && !files.includes(f)) {
        files.push(f);
        if (files.length >= 12) break;
      }
    }
  }
  return { isDirtyConflict: true, files };
}

/**
 * 列出指定 Git 仓库的全部本地与远端分支、上游领先/落后计数、最近提交摘要、工作区状态与其他 Worktree 占用情况。
 */
export async function listGitBranches(
  repoPath: string,
  options?: { maxRemoteBranches?: number }
): Promise<GitBranchListResult> {
  const clean = typeof repoPath === 'string' ? repoPath.trim() : '';
  const fetchedAtMs = Date.now();
  const emptyStatus: GitRepoWorkingTreeStatus = {
    dirty: false,
    stagedCount: 0,
    modifiedCount: 0,
    untrackedCount: 0,
    inProgressOp: null
  };
  if (!clean || clean.includes('\0') || !isAbsolute(clean)) {
    return {
      ok: false,
      repoPath: clean,
      repoName: '',
      currentBranch: '',
      isDetached: false,
      headCommit: '',
      remotes: [],
      status: emptyStatus,
      branches: [],
      totalLocal: 0,
      totalRemote: 0,
      fetchedAtMs,
      error: '无效的仓库路径'
    };
  }
  const info = resolveGitWorktreeInfo(clean);
  if (!info || !info.isGitRepo) {
    return {
      ok: false,
      repoPath: clean,
      repoName: basename(clean) || clean,
      currentBranch: '',
      isDetached: false,
      headCommit: '',
      remotes: [],
      status: emptyStatus,
      branches: [],
      totalLocal: 0,
      totalRemote: 0,
      fetchedAtMs,
      error: '目标目录不是有效的 Git 仓库'
    };
  }

  const wtPath = info.worktreePath;
  const repoName = basename(info.mainRepoPath || wtPath) || wtPath;
  const maxRemote = Math.max(50, Math.min(3000, options?.maxRemoteBranches ?? MAX_REMOTE_BRANCHES_DEFAULT));

  try {
    const [refsResult, remotes, status, worktrees] = await Promise.all([
      runGitAsync(
        wtPath,
        [
          'for-each-ref',
          '--sort=-committerdate',
          '--format=%(refname)%09%(refname:short)%09%(symref)%09%(objectname:short)%09%(committerdate:unix)%09%(upstream:short)%09%(upstream:track,nobracket)%09%(HEAD)%09%(subject)',
          'refs/heads',
          'refs/remotes'
        ],
        6000
      ),
      listGitRemoteNames(wtPath),
      inspectWorkingTreeQuickStatus(wtPath),
      listGitWorktreesAsync(info.mainRepoPath || wtPath)
    ]);

    const realWt = normalizePathSafe(wtPath);
    const occupiedByBranch = new Map<string, { path: string; name: string }>();
    for (const wt of worktrees) {
      if (!wt.branch) continue;
      if (normalizePathSafe(wt.path) === realWt) continue;
      occupiedByBranch.set(wt.branch, {
        path: wt.path,
        name: basename(wt.path) || wt.path
      });
    }

    const remotesByDescLen = [...remotes].sort((a, b) => b.length - a.length);
    const localBranches: GitBranchItem[] = [];
    const rawRemotes: Array<{
      fullRef: string;
      name: string;
      remoteName: string;
      localBranchName: string;
      commit: string;
      committerDateSec: number;
      subject: string;
    }> = [];
    const localNames = new Set<string>();

    const lines = refsResult.stdout.replace(/\r\n?/g, '\n').split('\n');
    for (const line of lines) {
      if (!line) continue;
      const parts = line.split('\t');
      if (parts.length < 8) continue;
      const fullRef = parts[0] || '';
      const shortName = parts[1] || '';
      const symref = (parts[2] || '').trim();
      const commit = (parts[3] || '').trim();
      const committerDateSec = Number.parseInt(parts[4] || '0', 10) || 0;
      const upstream = (parts[5] || '').trim();
      const trackRaw = (parts[6] || '').trim();
      const headMark = (parts[7] || '').trim();
      const subject = parts.slice(8).join('\t').trim().slice(0, 140);

      if (symref) continue;
      if (fullRef.startsWith('refs/heads/')) {
        const localName = fullRef.slice('refs/heads/'.length);
        if (!localName) continue;
        localNames.add(localName);
        const track = parseUpstreamTrack(trackRaw);
        const occ = occupiedByBranch.get(localName);
        localBranches.push({
          fullRef,
          name: localName,
          kind: 'local',
          remoteName: '',
          localBranchName: localName,
          commit,
          committerDateSec,
          subject,
          isCurrent: headMark === '*',
          upstream,
          ahead: track.ahead,
          behind: track.behind,
          upstreamGone: track.upstreamGone,
          hasLocalBranch: true,
          ...(occ ? { occupiedByWorktreePath: occ.path, occupiedByWorktreeName: occ.name } : {})
        });
      } else if (fullRef.startsWith('refs/remotes/')) {
        const rest = fullRef.slice('refs/remotes/'.length);
        if (!rest || rest.endsWith('/HEAD')) continue;
        const { remoteName, localBranchName } = splitRemoteBranchName(rest, remotesByDescLen);
        if (!localBranchName || localBranchName === 'HEAD') continue;
        rawRemotes.push({
          fullRef,
          name: shortName || rest,
          remoteName,
          localBranchName,
          commit,
          committerDateSec,
          subject
        });
      }
    }

    // 当前分支置顶，其余本地分支维持按最近提交时间倒序
    localBranches.sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      return b.committerDateSec - a.committerDateSec;
    });

    const totalRemote = rawRemotes.length;
    const truncated = totalRemote > maxRemote;
    const boundedRemotes: GitBranchItem[] = rawRemotes.slice(0, maxRemote).map((r) => {
      const hasLocal = localNames.has(r.localBranchName);
      const occ = hasLocal ? occupiedByBranch.get(r.localBranchName) : undefined;
      return {
        fullRef: r.fullRef,
        name: r.name,
        kind: 'remote',
        remoteName: r.remoteName,
        localBranchName: r.localBranchName,
        commit: r.commit,
        committerDateSec: r.committerDateSec,
        subject: r.subject,
        isCurrent: false,
        upstream: '',
        ahead: 0,
        behind: 0,
        upstreamGone: false,
        hasLocalBranch: hasLocal,
        ...(occ ? { occupiedByWorktreePath: occ.path, occupiedByWorktreeName: occ.name } : {})
      };
    });

    const isDetached = info.branch.startsWith('detached@') || (!localBranches.some((b) => b.isCurrent) && Boolean(info.headCommit));
    const currentLocal = localBranches.find((b) => b.isCurrent);
    const currentBranch = currentLocal?.name || info.branch;
    const headCommit = currentLocal?.commit || info.headCommit.slice(0, 7);

    return {
      ok: true,
      repoPath: wtPath,
      repoName,
      currentBranch,
      isDetached,
      headCommit,
      remotes,
      status,
      branches: [...localBranches, ...boundedRemotes],
      totalLocal: localBranches.length,
      totalRemote,
      ...(truncated ? { truncated: true } : {}),
      fetchedAtMs
    };
  } catch (error) {
    return {
      ok: false,
      repoPath: wtPath,
      repoName,
      currentBranch: info.branch,
      isDetached: info.branch.startsWith('detached@'),
      headCommit: info.headCommit.slice(0, 7),
      remotes: [],
      status: emptyStatus,
      branches: [],
      totalLocal: 0,
      totalRemote: 0,
      fetchedAtMs,
      error: extractGitExecError(error)
    };
  }
}

export interface SwitchGitBranchOptions {
  repoPath: string;
  target: string;
  kind: 'local' | 'remote' | 'create';
  newBranchName?: string;
  startPoint?: string;
  autoStash?: boolean;
}

/**
 * 安全切换、检出远端跟踪分支或新建并切换本地分支。
 * 绝不执行 `--force` / `--discard-changes`；若存在改动冲突，返回结构化 `dirty_conflict` 与冲突文件列表供用户明确选择是否暂存切换。
 */
export async function switchGitBranch(options: SwitchGitBranchOptions): Promise<GitBranchSwitchResult> {
  const cleanRepo = typeof options.repoPath === 'string' ? options.repoPath.trim() : '';
  const rawTarget = typeof options.target === 'string' ? options.target.trim() : '';
  if (!cleanRepo || cleanRepo.includes('\0') || !isAbsolute(cleanRepo)) {
    return {
      ok: false,
      repoPath: cleanRepo,
      previousBranch: '',
      branch: '',
      code: 'not_git_repo',
      message: '无效的仓库路径',
      error: '无效的仓库路径'
    };
  }
  const info = resolveGitWorktreeInfo(cleanRepo);
  if (!info || !info.isGitRepo) {
    return {
      ok: false,
      repoPath: cleanRepo,
      previousBranch: '',
      branch: '',
      code: 'not_git_repo',
      message: '目标目录不是有效的 Git 仓库',
      error: '目标目录不是有效的 Git 仓库'
    };
  }

  const wtPath = info.worktreePath;
  const previousBranch = info.branch || (info.headCommit ? `detached@${info.headCommit.slice(0, 7)}` : '');
  const isDetached = info.branch.startsWith('detached@');

  const inProgressOp = detectGitInProgressOperation(wtPath);
  if (inProgressOp) {
    const msg = `当前仓库正在进行 ${inProgressOp} 操作，请先完成或中止后再切换分支`;
    return {
      ok: false,
      repoPath: wtPath,
      previousBranch,
      branch: previousBranch,
      code: 'operation_in_progress',
      message: msg,
      error: msg
    };
  }

  if (!isSafeBranchInput(rawTarget)) {
    const msg = '分支名称不合法或包含非法字符';
    return {
      ok: false,
      repoPath: wtPath,
      previousBranch,
      branch: '',
      code: 'invalid_branch_name',
      message: msg,
      error: msg
    };
  }

  const worktrees = await listGitWorktreesAsync(info.mainRepoPath || wtPath);
  const realWt = normalizePathSafe(wtPath);
  const findWorktreeOwner = (branchName: string) =>
    worktrees.find((wt) => wt.branch === branchName && normalizePathSafe(wt.path) !== realWt);

  let switchArgs: string[] = [];
  let finalBranch = '';
  let created = false;
  let trackedRemote: string | undefined;

  if (options.kind === 'local') {
    const localName = rawTarget.replace(/^refs\/heads\//, '');
    if (!isSafeBranchInput(localName) || !(await refExists(wtPath, `refs/heads/${localName}`))) {
      const msg = `本地分支不存在：${localName}`;
      return {
        ok: false,
        repoPath: wtPath,
        previousBranch,
        branch: '',
        code: 'git_error',
        message: msg,
        error: msg
      };
    }
    if (!isDetached && info.branch === localName) {
      return {
        ok: true,
        repoPath: wtPath,
        previousBranch,
        branch: localName,
        code: 'already_current',
        message: `当前已在分支 ${localName}`
      };
    }
    const owner = findWorktreeOwner(localName);
    if (owner) {
      const msg = `分支 ${localName} 已在另一处 Worktree（${basename(owner.path)}）检出`;
      return {
        ok: false,
        repoPath: wtPath,
        previousBranch,
        branch: '',
        code: 'worktree_occupied',
        worktreePath: owner.path,
        message: msg,
        error: msg
      };
    }
    finalBranch = localName;
    switchArgs = ['switch', '--', localName];
  } else if (options.kind === 'remote') {
    const remoteShort = rawTarget.replace(/^refs\/remotes\//, '');
    if (!isSafeBranchInput(remoteShort) || !(await refExists(wtPath, `refs/remotes/${remoteShort}`))) {
      const msg = `远端分支不存在：${remoteShort}`;
      return {
        ok: false,
        repoPath: wtPath,
        previousBranch,
        branch: '',
        code: 'git_error',
        message: msg,
        error: msg
      };
    }
    const remotes = await listGitRemoteNames(wtPath);
    const remotesByDescLen = [...remotes].sort((a, b) => b.length - a.length);
    const derived = splitRemoteBranchName(remoteShort, remotesByDescLen);
    const customLocal = typeof options.newBranchName === 'string' ? options.newBranchName.trim() : '';
    const localName = customLocal || derived.localBranchName;
    if (!localName || !(await isValidGitBranchName(wtPath, localName))) {
      const msg = `目标本地分支名不合法：${localName || remoteShort}`;
      return {
        ok: false,
        repoPath: wtPath,
        previousBranch,
        branch: '',
        code: 'invalid_branch_name',
        message: msg,
        error: msg
      };
    }

    const localAlreadyExists = await refExists(wtPath, `refs/heads/${localName}`);
    if (localAlreadyExists) {
      if (customLocal) {
        const msg = `本地分支已存在：${localName}`;
        return {
          ok: false,
          repoPath: wtPath,
          previousBranch,
          branch: '',
          code: 'branch_exists',
          message: msg,
          error: msg
        };
      }
      if (!isDetached && info.branch === localName) {
        return {
          ok: true,
          repoPath: wtPath,
          previousBranch,
          branch: localName,
          trackedRemote: remoteShort,
          code: 'already_current',
          message: `当前已在本地分支 ${localName}`
        };
      }
      const owner = findWorktreeOwner(localName);
      if (owner) {
        const msg = `本地分支 ${localName} 已在另一处 Worktree（${basename(owner.path)}）检出`;
        return {
          ok: false,
          repoPath: wtPath,
          previousBranch,
          branch: '',
          code: 'worktree_occupied',
          worktreePath: owner.path,
          message: msg,
          error: msg
        };
      }
      finalBranch = localName;
      trackedRemote = remoteShort;
      switchArgs = ['switch', '--', localName];
    } else {
      finalBranch = localName;
      created = true;
      trackedRemote = remoteShort;
      switchArgs = ['switch', '-c', localName, '--track', `refs/remotes/${remoteShort}`];
    }
  } else {
    // kind === 'create'
    const newName = rawTarget.replace(/^refs\/heads\//, '');
    if (!(await isValidGitBranchName(wtPath, newName))) {
      const msg = `分支名称不合法：${newName}`;
      return {
        ok: false,
        repoPath: wtPath,
        previousBranch,
        branch: '',
        code: 'invalid_branch_name',
        message: msg,
        error: msg
      };
    }
    if (await refExists(wtPath, `refs/heads/${newName}`)) {
      const msg = `本地分支已存在：${newName}`;
      return {
        ok: false,
        repoPath: wtPath,
        previousBranch,
        branch: '',
        code: 'branch_exists',
        message: msg,
        error: msg
      };
    }
    const startPoint = typeof options.startPoint === 'string' ? options.startPoint.trim() : '';
    if (startPoint) {
      if (!isSafeBranchInput(startPoint)) {
        const msg = `起点引用不合法：${startPoint}`;
        return {
          ok: false,
          repoPath: wtPath,
          previousBranch,
          branch: '',
          code: 'invalid_branch_name',
          message: msg,
          error: msg
        };
      }
      try {
        await runGitAsync(wtPath, ['rev-parse', '--verify', '--quiet', `${startPoint}^{commit}`], 3000);
      } catch {
        const msg = `找不到指定的起点分支或提交：${startPoint}`;
        return {
          ok: false,
          repoPath: wtPath,
          previousBranch,
          branch: '',
          code: 'git_error',
          message: msg,
          error: msg
        };
      }
      switchArgs = ['switch', '-c', newName, startPoint];
    } else {
      switchArgs = ['switch', '-c', newName];
    }
    finalBranch = newName;
    created = true;
  }

  let stashed = false;
  let stashMessage: string | undefined;
  if (options.autoStash) {
    const st = await inspectWorkingTreeQuickStatus(wtPath);
    if (st.dirty) {
      const msg = `agy-prism-auto-stash: ${previousBranch || 'HEAD'} -> ${finalBranch}`;
      try {
        const stashRes = await runGitAsync(wtPath, ['stash', 'push', '-u', '-m', msg], 15000);
        if (!/No local changes to save/i.test(stashRes.stdout)) {
          stashed = true;
          stashMessage = msg;
        }
      } catch (error) {
        const detail = extractGitExecError(error);
        return {
          ok: false,
          repoPath: wtPath,
          previousBranch,
          branch: '',
          code: 'git_error',
          message: `暂存本地改动失败：${detail}`,
          error: detail
        };
      }
    }
  }

  try {
    await runGitAsync(wtPath, switchArgs, 15000);
    clearGitWorktreeCache();
    const after = resolveGitWorktreeInfo(wtPath);
    const activeBranch = after?.branch || finalBranch;
    const message = stashed
      ? `已暂存本地改动并切换至 ${activeBranch}`
      : created && trackedRemote
        ? `已检出并跟踪 ${trackedRemote} → ${activeBranch}`
        : created
          ? `已新建并切换至 ${activeBranch}`
          : `已切换至 ${activeBranch}`;
    return {
      ok: true,
      repoPath: wtPath,
      previousBranch,
      branch: activeBranch,
      ...(created ? { created: true } : {}),
      ...(trackedRemote ? { trackedRemote } : {}),
      ...(stashed ? { stashed: true, stashMessage } : {}),
      message
    };
  } catch (error) {
    if (stashed) {
      try {
        await runGitAsync(wtPath, ['stash', 'pop'], 10000);
        stashed = false;
        stashMessage = undefined;
      } catch {
        // 恢复失败时保留 stash，避免丢失用户改动
      }
    }
    const detail = extractGitExecError(error);
    const conflict = parseDirtyConflictFiles(detail);
    if (conflict.isDirtyConflict) {
      return {
        ok: false,
        repoPath: wtPath,
        previousBranch,
        branch: '',
        code: 'dirty_conflict',
        conflictFiles: conflict.files,
        message: '本地未提交改动与目标分支存在冲突，可先提交或暂存后再切换',
        error: detail
      };
    }
    if (/already used by worktree/i.test(detail)) {
      return {
        ok: false,
        repoPath: wtPath,
        previousBranch,
        branch: '',
        code: 'worktree_occupied',
        message: `分支 ${finalBranch} 已被其他 Worktree 占用`,
        error: detail
      };
    }
    return {
      ok: false,
      repoPath: wtPath,
      previousBranch,
      branch: '',
      code: 'git_error',
      message: detail || '切换分支失败',
      error: detail || '切换分支失败'
    };
  }
}

/**
 * 拉取并清理远端分支引用（`git fetch --all --prune`，静默禁用终端交互密码提示防止卡死）。
 */
export async function fetchGitRemotes(repoPath: string): Promise<GitBranchFetchResult> {
  const clean = typeof repoPath === 'string' ? repoPath.trim() : '';
  if (!clean || clean.includes('\0') || !isAbsolute(clean)) {
    return { ok: false, repoPath: clean, remotes: [], message: '无效的仓库路径', error: '无效的仓库路径' };
  }
  const info = resolveGitWorktreeInfo(clean);
  if (!info || !info.isGitRepo) {
    return { ok: false, repoPath: clean, remotes: [], message: '目标目录不是有效的 Git 仓库', error: '目标目录不是有效的 Git 仓库' };
  }
  const wtPath = info.worktreePath;
  const remotes = await listGitRemoteNames(wtPath);
  if (remotes.length === 0) {
    return { ok: false, repoPath: wtPath, remotes: [], message: '当前仓库未配置远端（remote）', error: '当前仓库未配置远端（remote）' };
  }
  try {
    await runGitAsync(wtPath, ['fetch', '--all', '--prune'], 25000);
    clearGitWorktreeCache();
    return {
      ok: true,
      repoPath: wtPath,
      remotes,
      message: `已同步 ${remotes.join(', ')} 远端分支`
    };
  } catch (error) {
    const detail = extractGitExecError(error);
    return {
      ok: false,
      repoPath: wtPath,
      remotes,
      message: `拉取远端失败：${detail}`,
      error: detail
    };
  }
}
