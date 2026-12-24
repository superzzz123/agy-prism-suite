/** 可回收存储扫描与显式选择清理；会话、凭据和宿主状态数据库（*.vscdb）始终受保护。@author wangrong */
import { createHash } from 'node:crypto';
import { closeSync, constants, fstatSync, lstatSync, openSync, readdirSync, realpathSync, rmSync, writeFileSync, type Stats } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { basename, isAbsolute, join, parse, relative, resolve, sep } from 'node:path';
import { pickLocaleText } from '../i18n/locale-utils.js';
import { normalizeWorkspacePathKey } from '../shared/path-key.js';
import { isSafeConversationId, isSensitiveFilePath, redactSecrets } from '../shared/security-utils.js';
import type { StorageAuditScanResult, StorageCleanResult, StorageWasteCategory, StorageWasteItem } from '../shared/types.js';
import {
  inspectWorktreeDirtyStatus,
  listGitWorktrees,
  removeOrphanWorktreeSafe,
  resolveGitWorktreeInfo
} from './git-worktree.js';

/** 显式根目录可将扫描完全隔离到调用方的环境。@author wangrong */
export interface StorageScanOptions {
  antigravityDir?: string; dataDir?: string; electronUserDataDir?: string; activeConversationIds?: Set<string>;
  /** 显式补充要盘点孤儿 Git Worktree 的主仓库路径列表（隔离环境与测试专用） */
  worktreeMainRepoPaths?: string[];
  orphanDays?: number; walRetentionDays?: number; nowMs?: number; locale?: string;
}

/** 预演执行完整校验，但不删除或写入审计记录。@author wangrong */
export interface StorageCleanOptions extends StorageScanOptions { dryRun?: boolean; }

interface SqliteDatabase { exec?: (sql: string) => void; prepare: (sql: string) => { all: () => Array<Record<string, unknown>> }; close: () => void; }
type DatabaseSyncCtor = new (path: string, options?: { readOnly?: boolean }) => SqliteDatabase;
let DatabaseSyncClass: DatabaseSyncCtor | null = null;
try {
  const module = (process as unknown as { getBuiltinModule?: (id: string) => { DatabaseSync?: DatabaseSyncCtor } }).getBuiltinModule?.('node:sqlite');
  DatabaseSyncClass = module?.DatabaseSync ?? (createRequire(import.meta.url)('node:sqlite') as { DatabaseSync: DatabaseSyncCtor }).DatabaseSync;
} catch { DatabaseSyncClass = null; }

const DAY_MS = 86400_000;
const CACHE_DIRS = ['Cache', 'GPUCache', 'Code Cache', 'DawnGraphiteCache', 'DawnWebGPUCache', 'GraphiteDawnCache'];
const PROTECTED_SEGMENTS = new Set([
  '.git', 'globalstorage', 'workspacestorage', 'local storage', 'session storage', 'indexeddb', 'conversations',
  'conversations_archive', 'annotations', 'daemon', 'plugins', 'rules', 'skills', 'knowledge', 'implicit', 'account_ledgers',
  'media_cas'
]);
function buildProtectedNotes(locale?: string): string[] {
  return [
    pickLocaleText(locale, '宿主状态数据库（*.vscdb）及其备份、数据库主文件和日志文件均受硬性保护。', 'Host state databases (*.vscdb), backups, main DB files, and WAL logs are strictly protected.'),
    pickLocaleText(locale, '系统钥匙串凭据、登录信息、浏览器身份数据与 settings.json 等配置文件不会被清理。', 'Keychain credentials, login tokens, browser profile data, and settings.json are never cleaned.'),
    pickLocaleText(locale, '活跃会话、会话存档及 conversation_summaries.db 受硬性保护；会话索引仅以只读方式查询。', 'Active sessions, archives, and conversation_summaries.db are strictly protected (read-only lookup).'),
    pickLocaleText(locale, '符号链接及其父路径、包含受保护内容的目录整体拒绝清理；仅处理重新扫描后明确选中的白名单条目。', 'Symlinks and directories containing protected items are rejected; only explicitly checked items after rescan are cleaned.')
  ];
}
type Eligibility = 'always' | 'orphan' | 'scratch' | 'backup' | 'wal' | 'worktree';
interface Candidate { item: StorageWasteItem; path: string; root: string; eligibility: Eligibility; stat: Stats; worktreeMainRepo?: string; }
interface TreeSize { bytes: number; count: number; lastModifiedMs: number; safe: boolean; reason: string; }
interface ScanContext {
  report: StorageAuditScanResult; candidates: Map<string, Candidate>; antigravityRoot?: string; dataRoot?: string;
  orphanDays: number; walDays: number; active: { ids: Set<string>; complete: boolean; workspaceKeys: Set<string>; mainRepoPaths: Set<string> }; now: number; locale?: string;
}

function clampDays(value: number | undefined, fallback: number): number {
  return Number.isFinite(value) ? Math.min(365, Math.max(1, value!)) : fallback;
}

function statIfExists(path: string): Stats | undefined {
  try { return lstatSync(path); } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

function inside(root: string, path: string): boolean {
  const rel = relative(root, path);
  return Boolean(rel) && !isAbsolute(rel) && !rel.split(/[\\/]/).includes('..');
}

function isHardProtectedSegment(segment: string): boolean {
  const name = segment.toLowerCase();
  return PROTECTED_SEGMENTS.has(name) || /\.vscdb(?:$|[.-])/i.test(name)
    || /\.(?:sqlite\d*|db)(?:$|[.-])/i.test(name) || /keychain|oauth|cookies|preferences|local state/i.test(name)
    || /^(?:settings\.json|mcp_config\.json|config\.json|installation_id)(?:$|[.-])/i.test(name)
    || /^cli-server\.(?:lock|sock|pid|json)$/i.test(name)
    || name === 'pricing_ledger_v1.json' || isSensitiveFilePath(segment).sensitive;
}

function isHardProtectedPath(targetPath: string, relativeToRoot?: string): boolean {
  const inspected = relativeToRoot !== undefined ? relativeToRoot : targetPath;
  if (!inspected) return false;
  return inspected.split(/[\\/]/).filter(Boolean).some(isHardProtectedSegment) || isSensitiveFilePath(inspected).sensitive;
}

function isSystemPathAlias(currentPath: string): boolean {
  return process.platform === 'darwin'
    && ['/var', '/tmp', '/etc'].includes(currentPath)
    && realpathSync(currentPath) === `/private${currentPath}`;
}

function assertNoLinks(path: string, anchorRoot?: string): void {
  if (!path || !isAbsolute(path) || path.includes('\0') || path.split(/[\\/]/).includes('..')) throw new Error('清理路径必须是无穿越段的绝对路径');
  const absolute = resolve(path);
  if (anchorRoot) {
    const rel = relative(anchorRoot, absolute);
    if (isAbsolute(rel) || rel.split(sep).includes('..')) throw new Error('目标超出允许的清理根目录');
    let current = anchorRoot;
    for (const part of rel.split(sep).filter(Boolean)) {
      current = join(current, part);
      if (lstatSync(current).isSymbolicLink()) throw new Error('路径或其父目录包含符号链接，已拒绝清理');
    }
    return;
  }
  let current = parse(absolute).root;
  for (const part of absolute.slice(current.length).split(sep).filter(Boolean)) {
    current = join(current, part);
    if (lstatSync(current).isSymbolicLink() && !isSystemPathAlias(current)) throw new Error('路径或其父目录包含符号链接，已拒绝清理');
  }
}

function safeRoot(path: string): string | undefined {
  if (!path || !isAbsolute(path) || path.includes('\0') || path.split(/[\\/]/).includes('..')) throw new Error('扫描根目录必须是无穿越段的绝对路径');
  const normalized = resolve(path);
  const stat = statIfExists(normalized);
  if (!stat) return undefined;
  assertNoLinks(normalized);
  if (!stat.isDirectory()) throw new Error('扫描根路径不是普通目录');
  const real = realpathSync(normalized);
  if (isHardProtectedSegment(basename(real)) || isSensitiveFilePath(real).sensitive) throw new Error('扫描根路径位于受保护目录');
  return real;
}

function validateTarget(path: string, root: string): Stats {
  assertNoLinks(root);
  assertNoLinks(path, root);
  const realRoot = realpathSync(root);
  const real = realpathSync(path);
  const rel = relative(realRoot, real);
  if (!inside(realRoot, real) || realRoot !== root || isHardProtectedPath(path, rel) || isHardProtectedPath(real, rel)) {
    throw new Error('目标不在允许的清理根目录内，或命中硬性保护规则');
  }
  const stat = lstatSync(path);
  if (!stat.isDirectory() && !stat.isFile()) throw new Error('仅允许处理普通文件或目录');
  return stat;
}

function listChildren(path: string): string[] {
  const stat = statIfExists(path);
  if (!stat) return [];
  assertNoLinks(path);
  return stat.isDirectory() ? readdirSync(path).sort() : [];
}

function parseWorkspaceUrisLight(raw: unknown): string[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  const trimmed = raw.trim();
  let list: string[] = [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) list = parsed.filter((x): x is string => typeof x === 'string');
    } catch {
      list = [trimmed];
    }
  } else {
    list = trimmed.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
  }
  const out: string[] = [];
  for (const uri of list) {
    let p = uri;
    if (/^file:\/\//i.test(p)) {
      try {
        const url = new URL(p);
        p = decodeURIComponent(url.pathname);
        if (/^\/[A-Za-z]:\//.test(p)) p = p.slice(1);
      } catch {
        continue;
      }
    }
    if (p && isAbsolute(p)) out.push(p);
  }
  return out;
}

function readActiveIds(root: string | undefined, provided?: Set<string>): { ids: Set<string>; complete: boolean; workspaceKeys: Set<string>; mainRepoPaths: Set<string> } {
  const ids = new Set([...provided ?? []].filter((id) => typeof id === 'string' && isSafeConversationId(id) && id === id.trim()));
  const workspaceKeys = new Set<string>();
  const mainRepoPaths = new Set<string>();
  const result = { ids, complete: true, workspaceKeys, mainRepoPaths };
  if (!root) return result;
  const database = join(root, 'conversation_summaries.db');
  let db: SqliteDatabase | undefined;
  try {
    const stat = statIfExists(database);
    if (stat) {
      assertNoLinks(database);
      if (!stat.isFile() || !DatabaseSyncClass || !inside(root, realpathSync(database))) throw new Error('无法安全读取会话索引');
      db = new DatabaseSyncClass(database, { readOnly: true });
      db.exec?.('PRAGMA query_only=ON; PRAGMA temp_store=MEMORY; PRAGMA busy_timeout=1000;');
      let rows: Array<Record<string, unknown>> = [];
      try {
        rows = db.prepare('SELECT conversation_id, workspace_uris FROM conversation_summaries').all();
      } catch {
        rows = db.prepare('SELECT conversation_id FROM conversation_summaries').all();
      }
      for (const row of rows) {
        if (typeof row.conversation_id === 'string' && isSafeConversationId(row.conversation_id)) ids.add(row.conversation_id);
        for (const wsPath of parseWorkspaceUrisLight(row.workspace_uris)) {
          const norm = normalizeWorkspacePathKey(wsPath);
          if (norm) workspaceKeys.add(norm);
          try {
            const realNorm = normalizeWorkspacePathKey(realpathSync(wsPath));
            if (realNorm) workspaceKeys.add(realNorm);
          } catch {
            // 目录已移除时忽略 realpath
          }
          const wt = resolveGitWorktreeInfo(wsPath);
          if (wt?.isGitRepo && wt.mainRepoPath) mainRepoPaths.add(wt.mainRepoPath);
        }
      }
    }
  } catch { result.complete = false; }
  finally { try { db?.close(); } catch { result.complete = false; } }
  try {
    const conversations = join(root, 'conversations');
    for (const name of listChildren(conversations)) {
      // 同时覆盖旧版 .pb 与 Antigravity v2.39+ 的 .db 会话文件，杜绝将活跃新会话误判为孤儿
      if (!name.endsWith('.pb') && !name.endsWith('.db')) continue;
      const id = name.slice(0, -3);
      const stat = lstatSync(join(conversations, name));
      if (!stat.isSymbolicLink() && stat.isFile() && isSafeConversationId(id)) ids.add(id);
    }
  } catch { result.complete = false; }
  return result;
}

/** 轻量只读统计 Worktree 目录大小与最新修改时间（跳过 .git 指针文件，不触发敏感段拦截，单目录上限 20,000 项）。 */
function measureWorktreeSize(wtPath: string): { bytes: number; count: number; lastModifiedMs: number } {
  const result = { bytes: 0, count: 0, lastModifiedMs: 0 };
  let visited = 0;
  const walk = (dir: string, depth: number) => {
    if (visited > 20_000 || depth > 32) return;
    let entries: string[];
    try { entries = readdirSync(dir); } catch { return; }
    for (const name of entries) {
      if (visited > 20_000) return;
      visited += 1;
      if (name === '.git' || name === 'node_modules') continue;
      const full = join(dir, name);
      try {
        const st = lstatSync(full);
        if (st.isSymbolicLink()) continue;
        result.lastModifiedMs = Math.max(result.lastModifiedMs, st.mtimeMs);
        if (st.isFile()) {
          result.bytes += st.size;
          result.count += 1;
        } else if (st.isDirectory()) {
          walk(full, depth + 1);
        }
      } catch {
        // 忽略无权访问条目
      }
    }
  };
  try {
    const rootStat = lstatSync(wtPath);
    result.lastModifiedMs = rootStat.mtimeMs;
    if (rootStat.isDirectory()) walk(wtPath, 0);
  } catch {
    // 忽略异常
  }
  return result;
}

function resolveManagedWorktreesRoot(antigravityRoot?: string): string | undefined {
  if (!antigravityRoot) return undefined;
  try {
    return safeRoot(join(antigravityRoot, 'worktrees'));
  } catch {
    return undefined;
  }
}

function isManagedWorktreePath(wtPath: string, managedRoot: string): boolean {
  try {
    assertNoLinks(wtPath, managedRoot);
    const realWt = realpathSync(wtPath);
    return inside(managedRoot, realWt);
  } catch {
    return false;
  }
}

function scanOrphanWorktrees(context: ScanContext, explicitMainRepos?: string[]): void {
  const loc = context.locale;
  // 严格限定在 Antigravity 托管 worktrees/ 目录内，绝不扫描或清理用户手工创建在其他目录的 Git Worktree
  const managedWorktreesRoot = resolveManagedWorktreesRoot(context.antigravityRoot);
  if (!managedWorktreesRoot) return;

  const candidateMainRepos = new Set<string>();
  for (const p of context.active.mainRepoPaths) candidateMainRepos.add(p);
  for (const p of explicitMainRepos ?? []) {
    if (typeof p === 'string' && isAbsolute(p)) {
      const wt = resolveGitWorktreeInfo(p);
      if (wt?.isGitRepo && wt.mainRepoPath) candidateMainRepos.add(wt.mainRepoPath);
    }
  }
  // 兼容托管 worktrees/<wt> 与 worktrees/<project>/<wt> 两层目录组织，且不穿越符号链接
  for (const child of listChildren(managedWorktreesRoot)) {
    const childPath = join(managedWorktreesRoot, child);
    const childStat = statIfExists(childPath);
    if (!childStat || childStat.isSymbolicLink() || !childStat.isDirectory()) continue;
    const wt = resolveGitWorktreeInfo(childPath);
    if (wt?.isWorktree && wt.mainRepoPath) {
      candidateMainRepos.add(wt.mainRepoPath);
      continue;
    }
    for (const nested of listChildren(childPath)) {
      const nestedPath = join(childPath, nested);
      const nestedStat = statIfExists(nestedPath);
      if (!nestedStat || nestedStat.isSymbolicLink() || !nestedStat.isDirectory()) continue;
      const nestedWt = resolveGitWorktreeInfo(nestedPath);
      if (nestedWt?.isWorktree && nestedWt.mainRepoPath) candidateMainRepos.add(nestedWt.mainRepoPath);
    }
  }

  const seenWorktrees = new Set<string>();
  for (const mainRepo of candidateMainRepos) {
    const mainRepoName = basename(mainRepo) || mainRepo;
    for (const entry of listGitWorktrees(mainRepo)) {
      if (entry.isMain || entry.bare || entry.prunable) continue;
      // 托管边界硬防线：托管目录之外的手工 Worktree 一律跳过，永不入榜
      if (!isManagedWorktreePath(entry.path, managedWorktreesRoot)) continue;
      const wtNorm = normalizeWorkspacePathKey(entry.path);
      if (!wtNorm || seenWorktrees.has(wtNorm)) continue;
      seenWorktrees.add(wtNorm);
      // 只要仍有活跃会话引用该 Worktree，绝不纳入孤儿候选
      if (context.active.workspaceKeys.has(wtNorm)) continue;
      const wtStat = statIfExists(entry.path);
      if (!wtStat || wtStat.isSymbolicLink() || !wtStat.isDirectory()) continue;
      const size = measureWorktreeSize(entry.path);
      const ageDays = Math.max(0, Math.floor((context.now - size.lastModifiedMs) / DAY_MS));
      if (ageDays < context.orphanDays) continue;

      const dirty = inspectWorktreeDirtyStatus(entry.path);
      const id = createHash('sha256').update(`orphan_worktree:${mainRepo}:${entry.path}`).digest('hex').slice(0, 24);
      if (context.candidates.has(id)) continue;

      const safeToClean = context.active.complete && !entry.locked && !dirty.dirty;
      const branchLabel = entry.branch || (entry.head ? `detached@${entry.head.slice(0, 7)}` : 'detached');
      const ignoredCount = dirty.ignoredCount ?? 0;
      const detachedCommitCount = dirty.detachedCommitCount ?? 0;
      const dirtyReason = dirty.error
        ? pickLocaleText(loc, '无法完整核查工作树安全状态（{err}），已锁定禁止清理', 'Unable to verify worktree safety ({err}); locked to prevent data loss', undefined, { err: dirty.error })
        : detachedCommitCount > 0
          ? pickLocaleText(
              loc,
              '检测到 detached HEAD 存在 {commits} 个独有本地提交（未被任何分支/标签引用），已锁定禁止清理',
              'Detected {commits} unreachable commit(s) on detached HEAD; locked to prevent commit loss',
              undefined,
              { commits: detachedCommitCount }
            )
          : ignoredCount > 0 && dirty.changedCount === 0 && dirty.untrackedCount === 0
            ? pickLocaleText(
                loc,
                '检测到 {ignored} 项被 Git 忽略的本地文件（可能含 .env / 密钥 / 本地数据库），已锁定禁止清理',
                'Detected {ignored} gitignored local item(s) (e.g. .env / secrets / local DB); locked to prevent data loss',
                undefined,
                { ignored: ignoredCount }
              )
            : pickLocaleText(
                loc,
                '检测到未提交改动（已修改 {changed} / 未跟踪 {untracked}{ignoredSuffix}），已锁定禁止清理',
                'Uncommitted changes detected ({changed} modified / {untracked} untracked{ignoredSuffix}); locked to prevent data loss',
                undefined,
                {
                  changed: dirty.changedCount,
                  untracked: dirty.untrackedCount,
                  ignoredSuffix: ignoredCount > 0 ? pickLocaleText(loc, ` / 忽略文件 ${ignoredCount}`, ` / ${ignoredCount} ignored`) : ''
                }
              );
      const reason = !context.active.complete
        ? pickLocaleText(loc, '会话索引读取不完整，无法确认该 Worktree 是否活跃，已锁定保护', 'Session index incomplete; worktree locked for safety')
        : entry.locked
          ? pickLocaleText(loc, '该 Git Worktree 已被 Git 锁定（locked），禁止清理', 'Git worktree is locked; cleanup disabled')
          : dirty.dirty
            ? dirtyReason
            : pickLocaleText(
                loc,
                '无活跃会话关联且工作树干净（{days} 天未动），将通过 git worktree remove 安全移除',
                'No active sessions and clean working tree ({days}d idle); will remove safely via git worktree remove',
                undefined,
                { days: ageDays }
              );

      const item: StorageWasteItem = {
        id,
        category: 'orphan_worktree',
        label: redactSecrets(
          pickLocaleText(loc, `孤儿分支工作树（${mainRepoName} · ⎇ ${branchLabel}）`, `Orphan Worktree (${mainRepoName} · ⎇ ${branchLabel})`)
        ),
        relPath: redactSecrets(entry.path),
        bytes: size.bytes,
        itemCount: Math.max(1, size.count),
        lastModifiedMs: size.lastModifiedMs,
        ageDays,
        safeToClean,
        reason,
        worktreeMeta: {
          branch: branchLabel,
          mainRepoName,
          dirty: dirty.dirty,
          changedCount: dirty.changedCount,
          untrackedCount: dirty.untrackedCount,
          ...(ignoredCount > 0 ? { ignoredCount } : {}),
          ...(detachedCommitCount > 0 ? { detachedCommitCount } : {})
        }
      };
      context.candidates.set(id, {
        item,
        path: entry.path,
        root: managedWorktreesRoot,
        eligibility: 'worktree',
        stat: wtStat,
        worktreeMainRepo: mainRepo
      });
    }
  }
}

function inspectTree(path: string, root: string): TreeSize {
  const result: TreeSize = { bytes: 0, count: 0, lastModifiedMs: 0, safe: true, reason: '' };
  let visited = 0;
  const walkChildren = (dirPath: string, relPrefix: string, depth: number): void => {
    for (const child of readdirSync(dirPath)) {
      visited += 1;
      if (visited > 50_000 || depth > 64) throw new Error('目录超过安全核查上限，无法完整核查，已拒绝整项清理');
      const target = join(dirPath, child);
      const rel = relPrefix ? join(relPrefix, child) : child;
      const stat = lstatSync(target);
      // 父链路已由入口 validateTarget 验证无符号链接，子项仅需单次 lstat 拒软链并核验硬保护规则，syscall 降低 >90%
      if (stat.isSymbolicLink()) throw new Error('扫描路径命中符号链接，已中止操作');
      if (!stat.isDirectory() && !stat.isFile()) throw new Error('仅允许处理普通文件或目录');
      if (isHardProtectedPath(target, rel)) throw new Error('目标不在允许的清理根目录内，或命中硬性保护规则');
      result.lastModifiedMs = Math.max(result.lastModifiedMs, stat.mtimeMs);
      if (stat.isFile()) {
        result.bytes += stat.size;
        result.count += 1;
      } else {
        walkChildren(target, rel, depth + 1);
      }
    }
  };
  try {
    visited = 1;
    const rootStat = validateTarget(path, root);
    result.lastModifiedMs = Math.max(result.lastModifiedMs, rootStat.mtimeMs);
    if (rootStat.isFile()) {
      result.bytes += rootStat.size;
      result.count += 1;
    } else {
      const baseRel = relative(root, realpathSync(path));
      walkChildren(path, baseRel, 1);
    }
  } catch (error) {
    result.safe = false;
    result.reason = errorMessage(error);
  }
  return result;
}

function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  return /[\u3400-\u9fff]/.test(message) ? redactSecrets(message) : `目录读取或清理失败（${(error as NodeJS.ErrnoException)?.code ?? '未知错误'}）`;
}

function temporaryDirectory(path: string, stat: Stats): boolean {
  return stat.isDirectory() && /^(?:\.?tmp|\.?temp)(?:[-_.]|$)|[.-](?:tmp|temp)$/i.test(basename(path));
}

function eligible(path: string, stat: Stats, tree: TreeSize, kind: Eligibility, context: ScanContext): boolean {
  const age = (context.now - tree.lastModifiedMs) / DAY_MS;
  if (kind === 'orphan') return isSafeConversationId(basename(path)) && !context.active.ids.has(basename(path)) && age > context.orphanDays;
  if (kind === 'wal') return stat.isFile() && age > context.walDays;
  if (kind === 'scratch') return age > 3 || temporaryDirectory(path, stat);
  return kind !== 'backup' || age > 3;
}

function addCandidate(context: ScanContext, root: string, path: string, category: StorageWasteCategory, label: string, eligibility: Eligibility = 'always'): void {
  const stat = statIfExists(path);
  const relCandidate = relative(root, path);
  if (!stat || stat.isSymbolicLink() || (!stat.isDirectory() && !stat.isFile()) || isHardProtectedPath(path, relCandidate)) return;
  if (category === 'orphan_brain' && !stat.isDirectory()) return;
  const tree = inspectTree(path, root);
  if (!tree.lastModifiedMs) tree.lastModifiedMs = stat.mtimeMs;
  if (tree.safe && stat.isDirectory() && tree.count === 0 && tree.bytes === 0 && (category === 'electron_cache' || category === 'crash_dumps' || category === 'browser_recordings')) return;
  if (!eligible(path, stat, tree, eligibility, context)) return;
  const complete = eligibility !== 'orphan' || context.active.complete;
  const id = createHash('sha256').update(`${category}:${root}:${path}`).digest('hex').slice(0, 24);
  if (context.candidates.has(id)) return;
  const relPath = redactSecrets(relative(root, path).split(sep).join('/'));
  const item: StorageWasteItem = { id, category, label: redactSecrets(label), relPath, bytes: tree.bytes, itemCount: Math.max(1, tree.count),
    lastModifiedMs: tree.lastModifiedMs, ageDays: Math.max(0, Math.floor((context.now - tree.lastModifiedMs) / DAY_MS)), safeToClean: tree.safe && complete,
    reason: !tree.safe ? tree.reason
      : !complete ? pickLocaleText(context.locale, '会话索引读取不完整，无法确认是否活跃，已保护该目录', 'Session index incomplete; protected to avoid removing active data')
      : eligibility === 'orphan' ? pickLocaleText(context.locale, '超过 {days} 天未修改，且未出现在活跃会话索引中', 'Unmodified for over {days} days and absent from active session index', undefined, { days: context.orphanDays })
      : eligibility === 'wal' ? pickLocaleText(context.locale, '超过 {days} 天的快照，保留期内快照和索引不受影响', 'Snapshot older than {days} days; retained snapshots and index stay intact', undefined, { days: context.walDays })
      : pickLocaleText(context.locale, '属于允许清理的缓存或临时产物，已通过递归保护检查', 'Allowlisted cache or temp artifact; passed recursive safety check') };
  context.candidates.set(id, { item, path, root, eligibility, stat });
}

function defaultElectronDir(): string {
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Application Support', 'Antigravity');
  if (process.platform === 'win32') return join(process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'), 'Antigravity');
  return join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'Antigravity');
}

function scanCandidates(options?: StorageScanOptions): ScanContext {
  const loc = options?.locale;
  const now = Number.isFinite(options?.nowMs) ? options!.nowMs! : Date.now();
  const report: StorageAuditScanResult = { ok: true, scannedAtMs: now, totalBytes: 0, reclaimableBytes: 0,
    byCategory: { orphan_brain: { count: 0, bytes: 0 }, orphan_worktree: { count: 0, bytes: 0 }, cli_noise: { count: 0, bytes: 0 }, electron_cache: { count: 0, bytes: 0 },
      crash_dumps: { count: 0, bytes: 0 }, browser_recordings: { count: 0, bytes: 0 }, expired_wal: { count: 0, bytes: 0 } }, items: [], protectedNotes: buildProtectedNotes(loc) };
  const context: ScanContext = { report, candidates: new Map(), now, orphanDays: clampDays(options?.orphanDays, 14), walDays: clampDays(options?.walRetentionDays, 14), active: { ids: new Set(), complete: true, workspaceKeys: new Set(), mainRepoPaths: new Set() }, locale: loc };
  try {
    const configuredRoot = options?.antigravityDir || join(homedir(), '.gemini', 'antigravity');
    context.antigravityRoot = safeRoot(configuredRoot);
    // 自定义宿主根时绝不推导真实用户目录，防止测试或隔离环境触达宿主缓存。
    const electronPath = options?.electronUserDataDir !== undefined ? options.electronUserDataDir : !options?.antigravityDir ? defaultElectronDir() : '';
    const electronRoot = electronPath ? safeRoot(electronPath) : undefined;
    const defaultData = context.antigravityRoot ? join(context.antigravityRoot, 'plugin_data', 'agy-prism-suite') : '';
    const dataPath = options?.dataDir || defaultData;
    context.dataRoot = dataPath ? safeRoot(dataPath) : undefined;
    context.active = readActiveIds(context.antigravityRoot, options?.activeConversationIds);
    if (!context.active.complete) {
      report.protectedNotes.push(pickLocaleText(loc, '活跃会话索引读取不完整，本次所有孤儿会话候选均禁止清理。', 'Active session index incomplete; all orphan brain candidates are locked for safety.'));
    }
    const root = context.antigravityRoot;
    if (root) {
      for (const name of listChildren(join(root, 'brain'))) {
        if (isSafeConversationId(name) && name === name.trim()) addCandidate(context, root, join(root, 'brain', name), 'orphan_brain', pickLocaleText(loc, '过期孤儿会话产物', 'Expired orphan session artifacts'), 'orphan');
      }
      for (const dir of ['scratch', 'cache', 'html_artifacts']) {
        for (const name of listChildren(join(root, dir))) addCandidate(context, root, join(root, dir, name), 'cli_noise', pickLocaleText(loc, '命令行缓存或临时产物', 'CLI cache or temp artifact'), dir === 'scratch' ? 'scratch' : 'always');
      }
      for (const name of listChildren(root)) {
        if (/^pricing_ledger_v1\.json\.bak-.+$/i.test(name)) addCandidate(context, root, join(root, name), 'cli_noise', pickLocaleText(loc, '旧计价账本备份', 'Old pricing ledger backup'), 'backup');
      }
      for (const name of listChildren(join(root, 'browser_recordings'))) addCandidate(context, root, join(root, 'browser_recordings', name), 'browser_recordings', pickLocaleText(loc, '浏览器录制产物', 'Browser recording artifact'));
    }
    for (const cacheRoot of new Set([root, electronRoot].filter(Boolean) as string[])) {
      // 以真实目录项名精确匹配，避免 macOS/Windows 大小写不敏感将 antigravity/cache 误匹配为 Electron 的 Cache。
      const actualEntries = new Set(listChildren(cacheRoot));
      for (const name of CACHE_DIRS) {
        if (actualEntries.has(name)) addCandidate(context, cacheRoot, join(cacheRoot, name), 'electron_cache', pickLocaleText(loc, '可重建的桌面缓存', 'Rebuildable desktop cache'));
      }
      for (const name of ['crashes', 'Crashpad']) {
        if (actualEntries.has(name)) addCandidate(context, cacheRoot, join(cacheRoot, name), 'crash_dumps', pickLocaleText(loc, '崩溃转储', 'Crash dumps'));
      }
    }
    if (context.dataRoot) {
      for (const name of listChildren(join(context.dataRoot, 'wal'))) {
        if (name === '.index.lock' || name === 'index.json') continue;
        addCandidate(context, context.dataRoot, join(context.dataRoot, 'wal', name), 'expired_wal', pickLocaleText(loc, '过期撤销快照', 'Expired WAL undo snapshot'), 'wal');
      }
    }
    scanOrphanWorktrees(context, options?.worktreeMainRepoPaths);
  } catch (error) { report.ok = false; report.error = errorMessage(error); }
  // 汇总按候选项计算；根目录相同的缓存已去重，避免重复计算可回收空间。
  report.items = [...context.candidates.values()].map((candidate) => candidate.item).sort((a, b) => b.bytes - a.bytes || a.id.localeCompare(b.id));
  for (const item of report.items) {
    report.totalBytes += item.bytes;
    if (item.safeToClean) report.reclaimableBytes += item.bytes;
    report.byCategory[item.category].count += 1;
    report.byCategory[item.category].bytes += item.bytes;
  }
  return context;
}

/** 仅返回候选元数据，绝不读取缓存正文或修改任何文件。 */
export function scanStorageWaste(options?: StorageScanOptions): StorageAuditScanResult { return scanCandidates(options).report; }

function verifyCandidate(candidate: Candidate, context: ScanContext, options?: StorageScanOptions): TreeSize {
  const stat = validateTarget(candidate.path, candidate.root);
  if (stat.ino !== candidate.stat.ino || stat.dev !== candidate.stat.dev || stat.isDirectory() !== candidate.stat.isDirectory()) throw new Error('候选对象已变化，请重新扫描后选择');
  const tree = inspectTree(candidate.path, candidate.root);
  if (!tree.safe) throw new Error(tree.reason);
  if (candidate.eligibility === 'orphan') {
    context.active = readActiveIds(context.antigravityRoot, options?.activeConversationIds);
    if (!context.active.complete || context.active.ids.has(basename(candidate.path))) throw new Error('会话已活跃或索引读取不完整，已拒绝清理');
  }
  if (!eligible(candidate.path, stat, tree, candidate.eligibility, context)) throw new Error('候选不再满足保留期或清理条件');
  return tree;
}

function appendAudit(context: ScanContext, result: StorageCleanResult): string | undefined {
  const root = context.dataRoot;
  if (!root) return undefined;
  if (safeRoot(root) !== root) throw new Error('审计目录已变化，无法写入清理记录');
  const path = join(root, 'storage-clean-audit.jsonl');
  const existing = statIfExists(path);
  if (existing) {
    assertNoLinks(path);
    if (!existing.isFile() || existing.nlink > 1) throw new Error('审计文件不是独立普通文件，已拒绝写入');
  }
  const fd = openSync(path, constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0), 0o600);
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.nlink > 1 || (existing && (stat.ino !== existing.ino || stat.dev !== existing.dev))) throw new Error('审计文件发生变化，已拒绝写入');
    assertNoLinks(path);
    if (!inside(root, realpathSync(path))) throw new Error('审计文件超出数据根目录');
    const record = { cleanedAtMs: result.cleanedAtMs, freedBytes: result.freedBytes, cleanedIds: result.cleanedIds,
      items: result.cleanedIds.map((id) => { const item = context.candidates.get(id)!.item; return { id, category: item.category, relPath: redactSecrets(item.relPath) }; }) };
    writeFileSync(fd, JSON.stringify(record) + '\n', 'utf8');
  } finally { closeSync(fd); }
  return redactSecrets(path);
}

/** 只清理本次重扫白名单内的显式选择；预演也执行全部递归保护检查。 */
export function cleanStorageItems(itemIds: string[], options?: StorageCleanOptions): StorageCleanResult {
  const loc = options?.locale;
  const context = scanCandidates(options);
  const result: StorageCleanResult = { ok: context.report.ok, cleanedAtMs: context.now, requestedCount: itemIds.length, cleanedIds: [], skipped: [], freedBytes: 0, error: context.report.error };
  const seen = new Set<string>();
  for (const id of itemIds) {
    const candidate = context.candidates.get(id);
    const reason = !context.report.ok ? pickLocaleText(loc, '扫描未完整完成，已阻止清理', 'Scan incomplete; cleanup blocked')
      : seen.has(id) ? pickLocaleText(loc, '重复请求已忽略', 'Duplicate request ignored')
      : !candidate ? pickLocaleText(loc, '条目不在本次重新扫描的候选白名单中', 'Item is not in the current rescanned allowlist')
      : !candidate.item.safeToClean ? candidate.item.reason : '';
    seen.add(id);
    if (reason || !candidate) { result.skipped.push({ id: redactSecrets(id), reason }); continue; }
    try {
      if (candidate.eligibility === 'worktree') {
        const mainRepo = candidate.worktreeMainRepo;
        if (!mainRepo) throw new Error('缺少归属主仓库信息，已拒绝清理 Worktree');
        const managedWorktreesRoot = resolveManagedWorktreesRoot(context.antigravityRoot);
        if (!managedWorktreesRoot || !isManagedWorktreePath(candidate.path, managedWorktreesRoot)) {
          throw new Error('目标不在 Antigravity 托管 worktrees 目录内，已拒绝清理');
        }
        const liveStat = statIfExists(candidate.path);
        if (!liveStat || liveStat.isSymbolicLink() || !liveStat.isDirectory()
          || liveStat.ino !== candidate.stat.ino || liveStat.dev !== candidate.stat.dev) {
          throw new Error('候选 Worktree 在核查后发生变化，已拒绝清理');
        }
        context.active = readActiveIds(context.antigravityRoot, options?.activeConversationIds);
        const wtNorm = normalizeWorkspacePathKey(candidate.path);
        if (!context.active.complete || (wtNorm && context.active.workspaceKeys.has(wtNorm))) {
          throw new Error('该 Worktree 已关联活跃会话或索引不完整，已拒绝清理');
        }
        const dirty = inspectWorktreeDirtyStatus(candidate.path);
        if (dirty.dirty) {
          throw new Error(dirty.error || '该 Worktree 存在未提交、忽略资产或 detached HEAD 独有提交，已锁定禁止清理');
        }
        if (!options?.dryRun) {
          const removed = removeOrphanWorktreeSafe(mainRepo, candidate.path, { managedRoot: managedWorktreesRoot });
          if (!removed.ok) throw new Error(removed.error || 'git worktree remove 执行失败');
        }
        result.cleanedIds.push(id);
        result.freedBytes += candidate.item.bytes;
        continue;
      }
      const tree = verifyCandidate(candidate, context, options);
      // 删除前再检查根与自身，目录内容已由上一步完整递归核查；不允许直接清理白名单根。
      const stat = validateTarget(candidate.path, candidate.root);
      if (stat.ino !== candidate.stat.ino || stat.dev !== candidate.stat.dev) throw new Error('候选路径在核查后发生变化');
      if (!options?.dryRun) rmSync(candidate.path, { recursive: stat.isDirectory(), force: false });
      result.cleanedIds.push(id);
      result.freedBytes += tree.bytes;
    } catch (error) { result.skipped.push({ id, reason: errorMessage(error) }); }
  }
  if (result.cleanedIds.length && !options?.dryRun) {
    try { result.auditLogPath = appendAudit(context, result); }
    catch (error) { result.ok = false; result.error = `已完成条目清理，但审计记录写入失败：${errorMessage(error)}`; }
  }
  return result;
}
