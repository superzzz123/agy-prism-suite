import { existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isInternalAutomationProject, isInternalAutomationWorkspacePath, parseFileUriToLocalPath } from '../shared/path-key.js';
import { isSafeConversationId, readFileTailUtf8, redactSecrets, stripSystemNoise } from '../shared/security-utils.js';
import type { GroupedSessionEntry, GroupedSessionsResult, SearchHit, SessionLifecycleBucket, SessionListItem } from '../shared/types.js';
import { callConversationServiceRpc, normalizeConversationRunState } from './ls-client.js';

declare module '../shared/types.js' {
  interface SessionListItem {
    projectId?: string;
  }
  interface GroupedSessionsResult {
    projectLabels?: Record<string, string>;
  }
}

interface SqliteDbLike {
  exec(sql: string): void;
  prepare(sql: string): { all(...args: unknown[]): Array<Record<string, unknown>> };
  close(): void;
}
type SqliteCtor = new (path: string, opts?: { readOnly?: boolean }) => SqliteDbLike;

let SqliteDatabaseClass: SqliteCtor | null = null;
try {
  const base = typeof import.meta.url === 'string' && import.meta.url.startsWith('file:')
    ? import.meta.url
    : join(process.cwd(), 'package.json');
  const req = createRequire(base);
  const mod = req('node:sqlite') as { DatabaseSync?: SqliteCtor };
  if (typeof mod.DatabaseSync === 'function') SqliteDatabaseClass = mod.DatabaseSync;
} catch {
  SqliteDatabaseClass = null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isTempDir(dirPath: string): boolean {
  const norm = dirPath.replace(/\\/g, '/').toLowerCase();
  const sysTmp = tmpdir().replace(/\\/g, '/').toLowerCase();
  return (
    norm === '/tmp' ||
    norm.startsWith('/tmp/') ||
    norm === '/private/tmp' ||
    norm.startsWith('/private/tmp/') ||
    (sysTmp.length > 1 && (norm === sysTmp || norm.startsWith(`${sysTmp}/`))) ||
    norm.includes('/scratchpad/')
  );
}

interface LocalProjectDirectoryData {
  byProjectId: Map<string, { label: string; ftsLabel: string; path: string; lastMs: number }>;
  byCid: Map<string, { projectId: string; label: string; path: string }>;
  recentWorkspaces: Array<{ name: string; path: string }>;
}

const projectDirCache = new Map<string, { stamp: string; data: LocalProjectDirectoryData }>();

function readSqliteStamp(dbPath: string): string | null {
  try {
    const st = statSync(dbPath, { bigint: true });
    let walPart = '0';
    try {
      const wst = statSync(`${dbPath}-wal`, { bigint: true });
      walPart = `${wst.size}:${wst.mtimeNs}`;
    } catch {
      // 无 WAL 文件
    }
    return `${st.ino}:${st.size}:${st.mtimeNs}|${walPart}`;
  } catch {
    return null;
  }
}

function createDirExistsChecker(): (dirPath: string) => boolean {
  const cache = new Map<string, boolean>();
  return (dirPath: string): boolean => {
    const hit = cache.get(dirPath);
    if (hit !== undefined) return hit;
    let ok = false;
    try {
      ok = existsSync(dirPath) && statSync(dirPath).isDirectory();
    } catch {
      ok = false;
    }
    cache.set(dirPath, ok);
    return ok;
  };
}

/**
 * 从本地只读 conversation_summaries.db 解析 projectId -> 人类可读项目名与真实本地目录路径，
 * 避免前端项目筛选框与列表显示原始 UUID。数据库不存在或不可读时返回空映射，零副作用。
 */
function loadLocalProjectDirectoryMap(appDataDir: string): LocalProjectDirectoryData {
  const empty = (): LocalProjectDirectoryData => ({
    byProjectId: new Map(),
    byCid: new Map(),
    recentWorkspaces: []
  });
  if (!SqliteDatabaseClass) return empty();
  const dbPath = join(appDataDir, 'conversation_summaries.db');
  const stamp = readSqliteStamp(dbPath);
  if (!stamp) {
    projectDirCache.delete(dbPath);
    return empty();
  }
  const cached = projectDirCache.get(dbPath);
  if (cached && cached.stamp === stamp) {
    return cached.data;
  }

  const byProjectId = new Map<string, { label: string; ftsLabel: string; path: string; lastMs: number }>();
  const byCid = new Map<string, { projectId: string; label: string; path: string }>();
  const recentMap = new Map<string, { name: string; path: string; lastMs: number }>();
  const isExistingDir = createDirExistsChecker();

  let db: SqliteDbLike | null = null;
  let loadedOk = false;
  try {
    db = new SqliteDatabaseClass(dbPath, { readOnly: true });
    db.exec('PRAGMA query_only=ON; PRAGMA temp_store=MEMORY; PRAGMA busy_timeout=800;');
    const ftsLabelByCid = new Map<string, string>();
    try {
      const ftsRows = db
        .prepare("SELECT DISTINCT conversation_id, project, workspace FROM conversations_fts WHERE project != '' OR workspace != ''")
        .all();
      for (const r of ftsRows) {
        const cid = String(r.conversation_id ?? '');
        const proj = String(r.project ?? '').trim();
        const ws = String(r.workspace ?? '').trim();
        if (cid && (proj || ws)) ftsLabelByCid.set(cid, proj || ws);
      }
    } catch {
      // 忽略旧版无 FTS 表
    }

    const home = homedir();
    const rows = db
      .prepare('SELECT conversation_id, project_id, workspace_uris, last_modified_time FROM conversation_summaries')
      .all();
    for (const r of rows) {
      const cid = String(r.conversation_id ?? '');
      const pid = String(r.project_id ?? '').trim();
      const rawUris = String(r.workspace_uris ?? '').trim();
      const lastMs = Date.parse(String(r.last_modified_time ?? '')) || 0;
      let fsPath = '';
      if (rawUris) {
        let parsed: unknown = null;
        try {
          parsed = JSON.parse(rawUris) as unknown;
        } catch {
          parsed = null;
        }
        if (Array.isArray(parsed)) {
          for (const u of parsed) {
            if (typeof u !== 'string') continue;
            let decoded = '';
            if (/^file:\/\//i.test(u.trim())) {
              const parsedUri = parseFileUriToLocalPath(u, { platform: process.platform });
              if (parsedUri?.path) {
                decoded = parsedUri.path;
              } else {
                try {
                  decoded = fileURLToPath(u.trim());
                } catch {
                  continue;
                }
              }
            } else {
              decoded = u.trim();
            }
            if (
              decoded &&
              decoded !== home &&
              decoded !== '/' &&
              !isTempDir(decoded) &&
              !isInternalAutomationWorkspacePath(decoded)
            ) {
              fsPath = decoded;
              break;
            }
          }
        }
      }
      const ftsLabel = ftsLabelByCid.get(cid) || '';
      const dirName = fsPath ? basename(fsPath) : '';
      const label = ftsLabel && dirName && ftsLabel !== dirName ? `${ftsLabel} · ${dirName}` : ftsLabel || dirName;
      const isInternalAuto = isInternalAutomationProject({
        projectId: pid,
        projectLabel: ftsLabel || label,
        workspacePaths: fsPath ? [fsPath] : []
      });
      if (isInternalAuto) continue;
      if (cid) {
        byCid.set(cid, { projectId: pid, label, path: fsPath });
      }
      if (pid) {
        const existing = byProjectId.get(pid);
        // 官方 FTS 名优先于目录兜底名，不能让遍历顺序或较新的无索引行覆盖它。
        const preferLabel = !existing?.label || (!existing.ftsLabel && Boolean(ftsLabel));
        byProjectId.set(pid, {
          label: preferLabel ? label : existing.label,
          ftsLabel: existing?.ftsLabel || ftsLabel,
          path: existing?.path || fsPath,
          lastMs: Math.max(existing?.lastMs || 0, lastMs)
        });
      }
      if (fsPath && isExistingDir(fsPath)) {
        const prev = recentMap.get(fsPath);
        if (!prev || lastMs > prev.lastMs) {
          recentMap.set(fsPath, { name: label || dirName || fsPath, path: fsPath, lastMs });
        }
      }
    }
    loadedOk = true;
  } catch {
    // 只读 SQLite 遇瞬时锁竞争时回退既有缓存，绝不将空结果写入负缓存
    if (cached) return cached.data;
  } finally {
    db?.close();
  }
  const recentWorkspaces = [...recentMap.values()]
    .sort((a, b) => b.lastMs - a.lastMs)
    .slice(0, 12)
    .map(({ name, path }) => ({ name, path }));
  const data: LocalProjectDirectoryData = { byProjectId, byCid, recentWorkspaces };
  if (loadedOk) {
    if (projectDirCache.size >= 4) {
      const oldest = projectDirCache.keys().next().value;
      if (oldest) projectDirCache.delete(oldest);
    }
    projectDirCache.set(dbPath, { stamp, data });
  }
  return data;
}

/** 只读加载官方项目显示名，供内部调用与隔离数据库测试复用。 */
export function loadLocalProjectLabels(appDataDir?: string): Record<string, string> {
  const localProj = loadLocalProjectDirectoryMap(appDataDir || process.env.ANTIGRAVITY_APP_DATA_DIR || join(homedir(), '.gemini', 'antigravity'));
  return Object.fromEntries([...localProj.byProjectId].filter(([, info]) => info.label).map(([pid, info]) => [pid, info.label]));
}

/** 项目身份与展示字段分离；同一目录可承载多个官方项目 UUID。 */
function enrichSessionsWithLocalProjects(sessions: SessionListItem[], appDataDir: string) {
  const localProj = loadLocalProjectDirectoryMap(appDataDir);
  const projectLabels: Record<string, string> = {};
  const projectPaths: Record<string, string> = {};
  const isExistingDir = createDirExistsChecker();
  const enriched = sessions.map((s) => {
    const rawWs = (s.workspace || '').trim();
    const cidInfo = localProj.byCid.get(s.conversationId);
    const canonicalProjectId = (s.projectId || '').trim() || rawWs || cidInfo?.projectId || '';
    const pidInfo = canonicalProjectId ? localProj.byProjectId.get(canonicalProjectId) : undefined;
    const mappedLabel = pidInfo?.label || cidInfo?.label || '';
    const mappedPath = pidInfo?.path || cidInfo?.path || '';
    const displayWs = !rawWs || UUID_RE.test(rawWs)
      ? mappedLabel || (mappedPath ? basename(mappedPath) || mappedPath : '') || rawWs : rawWs;
    const projectId = canonicalProjectId || displayWs;
    if (projectId) projectLabels[projectId] = displayWs || mappedLabel || projectId;
    if (mappedPath && isExistingDir(mappedPath)) {
      if (displayWs) projectPaths[displayWs] = mappedPath;
      if (projectId) projectPaths[projectId] = mappedPath;
    }
    return { ...s, workspace: displayWs, ...(projectId ? { projectId } : {}) };
  });
  for (const [pid, info] of localProj.byProjectId) {
    if (info.label && !Object.hasOwn(projectLabels, pid)) projectLabels[pid] = info.label;
  }
  return { enriched, projectLabels, projectPaths, recentWorkspaces: localProj.recentWorkspaces };
}

export interface OfficialConversation {
  id?: string;
  metadata?: {
    createTime?: string;
    projectId?: string;
    parentConversationId?: string;
    tags?: string[];
  };
  annotations?: {
    title?: string;
    pinned?: boolean;
    starred?: boolean;
    archived?: boolean;
    tags?: string[];
    conversationGroupId?: string;
  };
  state?: {
    summary?: string;
    runState?: string;
    updateTime?: string;
  };
}

interface ListConversationsResp {
  conversations?: OfficialConversation[];
  nextPageToken?: string;
}

interface UpdateConversationResp {
  conversation?: OfficialConversation;
}

function stripSystemTags(text: string): string {
  return stripSystemNoise(text).replace(/\s+/g, ' ').trim();
}

function extractSnippet(text: string, queryLower: string): string | null {
  const idx = text.toLowerCase().indexOf(queryLower);
  if (idx < 0) return null;
  const start = Math.max(0, idx - 48);
  const end = Math.min(text.length, idx + queryLower.length + 96);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  return `${prefix}${text.slice(start, end)}${suffix}`;
}

/** 官方标签先清洗再去重，截断后相同的标签只保留一次。 */
export function sanitizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const tags = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const tag = item.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 64);
    if (tag) tags.add(tag);
    if (tags.size >= 50) break;
  }
  return [...tags];
}

export function cleanGroupId(raw: unknown): string {
  return typeof raw === 'string' ? raw.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 128) : '';
}

function toSessionListItem(c: OfficialConversation): SessionListItem {
  const updateMs = Date.parse(c.state?.updateTime || c.metadata?.createTime || '');
  const rawProjectId = typeof c.metadata?.projectId === 'string' ? c.metadata.projectId.trim() : '';
  const runState = normalizeConversationRunState(c.state?.runState);
  return {
    conversationId: c.id || '',
    title: c.annotations?.title || c.state?.summary || (c.id ? `${c.id.slice(0, 8)}...` : '未命名对话'),
    preview: c.state?.summary || '',
    lastModifiedMs: Number.isFinite(updateMs) ? updateMs : 0,
    stepCount: 0,
    workspace: rawProjectId,
    ...(rawProjectId ? { projectId: rawProjectId } : {}),
    ...(runState ? { runState } : {}),
    pinned: Boolean(c.annotations?.pinned),
    starred: Boolean(c.annotations?.starred),
    archived: Boolean(c.annotations?.archived),
    isSubagent: Boolean(c.metadata?.parentConversationId),
    ...(Array.isArray(c.annotations?.tags) || Array.isArray(c.metadata?.tags) ? {
      tags: sanitizeTags([...(Array.isArray(c.annotations?.tags) ? c.annotations.tags : []),
        ...(Array.isArray(c.metadata?.tags) ? c.metadata.tags : [])])
    } : {}),
    ...(typeof c.annotations?.conversationGroupId === 'string'
      ? { conversationGroupId: cleanGroupId(c.annotations.conversationGroupId) } : {})
  };
}

/** 按生命周期分组，不修改调用者的数组或会话对象。 */
export function groupSessionsByLifecycle(
  sessions: SessionListItem[],
  options?: { dormantDays?: number; nowMs?: number }
): GroupedSessionsResult {
  const dormantDays = Number.isFinite(options?.dormantDays) ? Math.min(365, Math.max(1, Math.floor(options!.dormantDays!))) : 14;
  const nowMs = Number.isFinite(options?.nowMs) ? options!.nowMs! : Date.now();
  const dayMs = 86_400_000;
  const items: GroupedSessionEntry[] = sessions.filter((s) => s.isSubagent !== true).map((s) => {
    const idleMs = s.lastModifiedMs > 0 ? Math.max(0, nowMs - s.lastModifiedMs) : 0;
    // 已归档优先；置顶、星标和没有可靠更新时间的会话均不自动进入休眠。
    const lifecycle: SessionLifecycleBucket = s.archived === true ? 'archived'
      : !s.pinned && !s.starred && idleMs > dormantDays * dayMs ? 'dormant' : 'active';
    const canonicalProjectId = (s.projectId || '').trim() || (s.workspace || '').trim();
    return { ...s, ...(canonicalProjectId ? { projectId: canonicalProjectId } : {}), lifecycle, idleDays: Math.floor(idleMs / dayMs) };
  });
  const order: Record<SessionLifecycleBucket, number> = { active: 0, dormant: 1, archived: 2 };
  items.sort((a, b) => order[a.lifecycle] - order[b.lifecycle]
    || (a.lifecycle === 'active' ? Number(b.pinned) - Number(a.pinned) : 0)
    || b.lastModifiedMs - a.lastModifiedMs);
  const counts = { active: 0, dormant: 0, archived: 0, total: items.length };
  type ProjectBucket = GroupedSessionsResult['byProject'][number] & { projectId?: string };
  const projects = new Map<string, ProjectBucket>();
  const projectLabels: Record<string, string> = {};
  for (const item of items) {
    counts[item.lifecycle]++;
    if (item.projectId && (item.workspace || !projectLabels[item.projectId])) {
      projectLabels[item.projectId] = item.workspace || item.projectId;
    }
    const groupKey = item.projectId || item.workspace || '未绑定工作区';
    const workspace = item.workspace || '未绑定工作区';
    // 路径等旧式项目键保留原有五字段结构，只有独立身份才额外透传 projectId。
    const project = projects.get(groupKey) ?? { workspace, active: 0, dormant: 0, archived: 0, total: 0,
      ...(item.projectId && item.projectId !== workspace ? { projectId: item.projectId } : {}) };
    if (project.workspace === '未绑定工作区' && item.workspace) {
      project.workspace = item.workspace;
    }
    project[item.lifecycle]++;
    project.total++;
    projects.set(groupKey, project);
  }
  return { generatedAtMs: nowMs, dormantDays, counts, byProject: [...projects.values()].sort((a, b) => b.total - a.total), items, projectLabels };
}

/**
 * 精确判定 DeleteConversation 是否被宿主 Sidecar 安全策略拒绝（CLI v1.5.27+）：
 * - 识别 HTTP 403、Connect 蛇形/驼峰 `permission_denied`/`PermissionDenied`、`permission denied`、`forbidden`、`not allowed`；
 * - 不将 CSRF 失效常见的 401/unauthenticated 或普通资源锁 `blocked`、网络超时误判为永久删除策略拒绝。
 */
export function isDeletePermissionDenied(status: number | undefined, errorText: string): boolean {
  if (status === 403) return true;
  const text = String(errorText || '');
  if (!text) return false;
  return /\b(?:permission[_ ]?denied|forbidden|not allowed|HTTP\s+403)\b/i.test(text);
}

/** 官方会话列表、检索与标注操作。@author wangrong */
export class SessionSearchService {
  private readonly appDataDir: string;
  private readonly allSessionsCache = new Map<string, { fetchedAtMs: number; items: SessionListItem[] }>();
  private readonly allSessionsInFlight = new Map<string, Promise<SessionListItem[]>>();

  constructor(appDataDir?: string) {
    this.appDataDir = appDataDir || process.env.ANTIGRAVITY_APP_DATA_DIR || join(homedir(), '.gemini', 'antigravity');
  }

  private invalidateAllSessionsCache(): void {
    this.allSessionsCache.clear();
  }

  async listSessions(options?: { includeArchived?: boolean; pageSize?: number }): Promise<SessionListItem[]> {
    const rawPageSize = options?.pageSize;
    const pageSize =
      typeof rawPageSize === 'number' && Number.isFinite(rawPageSize)
        ? Math.min(100, Math.max(10, Math.trunc(rawPageSize)))
        : 60;
    const res = await callConversationServiceRpc<ListConversationsResp>(
      'ListConversations',
      {
        pageSize,
        includeArchived: Boolean(options?.includeArchived)
      },
      5000,
      this.appDataDir
    );

    if (!res.ok || !res.data?.conversations) {
      return [];
    }

    return enrichSessionsWithLocalProjects(res.data.conversations.map(toSessionListItem), this.appDataDir).enriched;
  }

  /**
   * 按 nextPageToken 翻页拉取全量本地会话（默认上限 50 页 / 5,000 条），附带短时内存缓存与并发去重，
   * 解决侧栏项目计数与分区树被单页 100 条截断的问题。
   */
  async listAllSessions(options?: {
    includeArchived?: boolean;
    maxPages?: number;
    forceRefresh?: boolean;
    cacheTtlMs?: number;
  }): Promise<SessionListItem[]> {
    const includeArchived = Boolean(options?.includeArchived);
    const maxPages =
      typeof options?.maxPages === 'number' && Number.isFinite(options.maxPages) && options.maxPages >= 1
        ? Math.min(200, Math.floor(options.maxPages))
        : 50;
    const cacheTtlMs =
      typeof options?.cacheTtlMs === 'number' && Number.isFinite(options.cacheTtlMs) && options.cacheTtlMs >= 0
        ? options.cacheTtlMs
        : 2500;
    const cacheKey = `${includeArchived ? 'all' : 'active'}:${maxPages}`;

    if (!options?.forceRefresh && cacheTtlMs > 0) {
      const cached = this.allSessionsCache.get(cacheKey);
      if (cached && Date.now() - cached.fetchedAtMs < cacheTtlMs) {
        return cached.items.map((item) => ({ ...item }));
      }
      const inFlight = this.allSessionsInFlight.get(cacheKey);
      if (inFlight) {
        const shared = await inFlight;
        return shared.map((item) => ({ ...item }));
      }
    }

    const fetchPromise = (async (): Promise<SessionListItem[]> => {
      const sessions = new Map<string, SessionListItem>();
      const seenTokens = new Set<string>();
      let pageToken = '';
      let pageCount = 0;
      let rpcFailed = false;

      do {
        if (pageCount >= maxPages) break;
        pageCount += 1;
        const res = await callConversationServiceRpc<ListConversationsResp>(
          'ListConversations',
          {
            pageSize: 100,
            includeArchived,
            ...(pageToken ? { pageToken } : {})
          },
          5000,
          this.appDataDir
        );
        if (!res.ok || !res.data) {
          rpcFailed = true;
          break;
        }
        for (const conversation of res.data.conversations ?? []) {
          const session = toSessionListItem(conversation);
          if (session.conversationId && (includeArchived || !session.archived)) {
            sessions.set(session.conversationId, session);
          }
        }
        pageToken = res.data.nextPageToken || '';
        if (!pageToken || seenTokens.has(pageToken)) break;
        seenTokens.add(pageToken);
      } while (pageToken);

      if (sessions.size === 0) {
        return [];
      }
      const enriched = enrichSessionsWithLocalProjects([...sessions.values()], this.appDataDir).enriched;
      if (!rpcFailed && cacheTtlMs > 0) {
        this.allSessionsCache.set(cacheKey, { fetchedAtMs: Date.now(), items: enriched });
      }
      return enriched;
    })();

    if (!options?.forceRefresh && cacheTtlMs > 0) {
      this.allSessionsInFlight.set(cacheKey, fetchPromise);
    }
    try {
      const items = await fetchPromise;
      return items.map((item) => ({ ...item }));
    } finally {
      if (this.allSessionsInFlight.get(cacheKey) === fetchPromise) {
        this.allSessionsInFlight.delete(cacheKey);
      }
    }
  }

  async listGroupedSessions(options?: {
    includeArchived?: boolean;
    dormantDays?: number;
    maxPages?: number;
  }): Promise<GroupedSessionsResult> {
    const sessions = new Map<string, SessionListItem>();
    const seenTokens = new Set<string>();
    // 兼容 Antigravity v2.35+ 无限本地会话历史：默认支持到 200 页（20,000 条），超限时优雅截断而非整页报错
    const maxPages =
      typeof options?.maxPages === 'number' && Number.isFinite(options.maxPages) && options.maxPages >= 1
        ? Math.min(500, Math.floor(options.maxPages))
        : 200;
    let pageToken = '';
    let pageCount = 0;
    let truncated = false;
    do {
      if (pageCount >= maxPages) {
        truncated = true;
        break;
      }
      pageCount += 1;
      // 完整读取分页，避免“全部休眠”只归档首页；失败时不返回看似完整的局部统计。
      const res = await callConversationServiceRpc<ListConversationsResp>(
        'ListConversations',
        {
          pageSize: 100,
          includeArchived: Boolean(options?.includeArchived),
          ...(pageToken ? { pageToken } : {})
        },
        5000,
        this.appDataDir
      );
      if (!res.ok || !res.data) throw new Error(res.error || '读取会话列表失败');
      for (const conversation of res.data.conversations ?? []) {
        const session = toSessionListItem(conversation);
        if (session.conversationId && (options?.includeArchived || !session.archived)) {
          sessions.set(session.conversationId, session);
        }
      }
      pageToken = res.data.nextPageToken || '';
      if (pageToken && seenTokens.has(pageToken)) throw new Error('会话分页游标重复，请刷新后重试');
      seenTokens.add(pageToken);
    } while (pageToken);
    const { enriched, projectLabels, projectPaths, recentWorkspaces } = enrichSessionsWithLocalProjects([...sessions.values()], this.appDataDir);
    const grouped = groupSessionsByLifecycle(enriched, { dormantDays: options?.dormantDays });
    grouped.projectLabels = { ...projectLabels, ...(grouped.projectLabels ?? {}) };
    if (Object.keys(projectPaths).length > 0) {
      grouped.projectPaths = projectPaths;
    }
    if (recentWorkspaces.length > 0) {
      grouped.recentWorkspaces = recentWorkspaces;
    }
    if (truncated) {
      grouped.truncated = true;
    }
    return grouped;
  }

  async batchArchiveSessions(conversationIds: string[], archived = true): Promise<{
    ok: boolean; requested: number; succeeded: number; failed: number; errors: Array<{ conversationId: string; error: string }>;
  }> {
    const ids = [...new Set((Array.isArray(conversationIds) ? conversationIds : []).filter((id): id is string => typeof id === 'string').map((id) => id.trim()).filter(Boolean))];
    const errors: Array<{ conversationId: string; error: string }> = [];
    // 超限整批拒绝，绝不静默丢弃第 31 条以后的请求。
    if (ids.length > 30) {
      return {
        ok: false, requested: ids.length, succeeded: 0, failed: ids.length,
        errors: ids.map((conversationId) => ({ conversationId, error: '单次最多归档或恢复 30 个会话' }))
      };
    }
    for (const conversationId of ids) {
      try {
        const result = await this.updateSessionAnnotations(conversationId, { archived });
        if (!result.ok) errors.push({ conversationId, error: result.error || '更新会话失败' });
      } catch (err) {
        // 单条失败继续处理其余项，并将具体错误留给调用方展示。
        errors.push({ conversationId, error: err instanceof Error ? err.message : String(err) });
      }
    }
    return { ok: errors.length === 0, requested: ids.length, succeeded: ids.length - errors.length, failed: errors.length, errors };
  }

  async searchSessions(
    query: string,
    options?: { includeArchived?: boolean; limit?: number; maxPages?: number }
  ): Promise<{ sessions: SessionListItem[]; hits: SearchHit[] }> {
    const trimmed = query.trim();
    if (!trimmed) {
      const sessions = await this.listSessions({
        includeArchived: options?.includeArchived,
        pageSize: 80
      });
      return { sessions, hits: [] };
    }

    const qLower = trimmed.toLowerCase();
    const qRegex = new RegExp(trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const rawLimit = typeof options?.limit === 'number' && Number.isFinite(options.limit) ? Math.floor(options.limit) : 40;
    const limit = Math.min(80, Math.max(5, rawLimit));
    const maxPages =
      typeof options?.maxPages === 'number' && Number.isFinite(options.maxPages) && options.maxPages >= 1
        ? Math.min(20, Math.floor(options.maxPages))
        : 10;
    const deadlineMs = Date.now() + 3000;
    const hits: SearchHit[] = [];
    const sessions: SessionListItem[] = [];
    const seenIds = new Set<string>();
    const seenTokens = new Set<string>();
    let pageToken = '';
    let pageCount = 0;

    do {
      if (pageCount >= maxPages || (pageCount > 0 && Date.now() > deadlineMs)) break;
      pageCount += 1;
      const res = await callConversationServiceRpc<ListConversationsResp>(
        'ListConversations',
        {
          pageSize: 100,
          includeArchived: Boolean(options?.includeArchived),
          ...(pageToken ? { pageToken } : {})
        },
        4000,
        this.appDataDir
      );
      if (!res.ok || !res.data?.conversations) break;
      const pageSessions = enrichSessionsWithLocalProjects(
        res.data.conversations.map(toSessionListItem),
        this.appDataDir
      ).enriched;

      for (const sess of pageSessions) {
        if (!sess.conversationId || seenIds.has(sess.conversationId)) continue;
        if (!options?.includeArchived && sess.archived) continue;
        seenIds.add(sess.conversationId);
        if (sessions.length < 160) sessions.push(sess);
        if (hits.length >= limit) continue;
        if (Date.now() > deadlineMs) break;

        // 1. 先检查标题命中
        if (qRegex.test(sess.title)) {
          hits.push({
            conversationId: sess.conversationId,
            title: sess.title,
            lastModifiedMs: sess.lastModifiedMs,
            role: 'title',
            turnIndex: 0,
            snippet: redactSecrets(sess.title),
            pinned: sess.pinned,
            starred: sess.starred,
            archived: sess.archived
          });
          if (hits.length >= limit) continue;
        }

        if (!isSafeConversationId(sess.conversationId)) continue;

        // 2. 只读按尾部字节上限扫描 transcript.jsonl 正文（防大文件 OOM，返回片段强制脱敏）
        const transcriptPath = join(
          this.appDataDir,
          'brain',
          sess.conversationId,
          '.system_generated',
          'logs',
          'transcript.jsonl'
        );
        const tail = readFileTailUtf8(transcriptPath, 4_000_000);
        if (!tail || !tail.content) continue;

        try {
          const raw = tail.content;
          // 单次忽略大小写正则预检，避免为 4MB 文本分配整份 .toLowerCase() 副本
          if (!qRegex.test(raw)) continue;

          const lines = raw.split('\n');
          let turnIndex = 0;
          let sessionHitCount = 0;
          for (const line of lines) {
            if (!line.trim()) continue;
            const maybeUserTurn = line.includes('USER_INPUT');
            if (!qRegex.test(line)) {
              if (maybeUserTurn) turnIndex++;
              continue;
            }
            try {
              const rec = JSON.parse(line) as Record<string, unknown>;
              const type = String(rec.type ?? '');
              let role: 'user' | 'assistant' | null = null;
              let content = '';

              if (type.includes('USER_INPUT')) {
                turnIndex++;
                role = 'user';
                content = stripSystemTags(String(rec.content ?? rec.text ?? JSON.stringify(rec.user_input ?? '')));
              } else if (type.includes('PLANNER_RESPONSE') || type.includes('RESPONSE')) {
                role = 'assistant';
                content = stripSystemTags(String(rec.content ?? rec.text ?? JSON.stringify(rec.response ?? '')));
              } else {
                // 兜底匹配工具或输出片段
                role = 'assistant';
                content = stripSystemTags(line.slice(0, 1200));
              }

              const snippet = extractSnippet(redactSecrets(content), qLower);
              if (snippet && role) {
                hits.push({
                  conversationId: sess.conversationId,
                  title: sess.title,
                  lastModifiedMs: sess.lastModifiedMs,
                  role,
                  turnIndex,
                  snippet,
                  pinned: sess.pinned,
                  starred: sess.starred,
                  archived: sess.archived
                });
                sessionHitCount++;
                if (sessionHitCount >= 3 || hits.length >= limit) break;
              }
            } catch {
              // 忽略单行解析异常
            }
          }
        } catch {
          // 忽略单个无法读取的日志
        }
      }

      if (hits.length >= limit) break;
      pageToken = res.data.nextPageToken || '';
      if (!pageToken || seenTokens.has(pageToken)) break;
      seenTokens.add(pageToken);
    } while (pageToken);

    return { sessions, hits };
  }

  async createConversation(options?: {
    projectId?: string; title?: string; initialPrompt?: string; workspaceUri?: string;
  }): Promise<{ ok: boolean; conversationId?: string; conversation?: OfficialConversation; error?: string }> {
    const payload: Record<string, unknown> = {};
    const cleanText = (value: string | undefined, allowNewlines = false) =>
      typeof value === 'string'
        ? (allowNewlines ? value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '') : value.replace(/[\x00-\x1f\x7f]/g, '')).trim()
        : '';
    const projectId = cleanText(options?.projectId);
    // 严格遵循 ConversationService/CreateConversation 协议：只发送受支持字段，空 prompt 创建空闲空会话。
    if (projectId && projectId !== '__unassigned__' && !/[\\/]/.test(projectId)) payload.projectId = projectId;
    const title = cleanText(options?.title);
    if (title) payload.title = title;
    const initialPrompt = cleanText(options?.initialPrompt, true);
    if (initialPrompt) payload.prompt = [{ text: initialPrompt }];

    const res = await callConversationServiceRpc<{
      conversation?: OfficialConversation;
      conversationId?: string;
      id?: string;
    }>('CreateConversation', payload, 5000, this.appDataDir);
    if (!res.ok || !res.data) {
      return {
        ok: false,
        error: redactSecrets((res.error || (res.status ? `HTTP ${res.status}` : '未发现可用的本机会话服务')).slice(0, 200))
      };
    }
    const conversationId = res.data.conversation?.id || res.data.conversationId || res.data.id;
    if (typeof conversationId !== 'string' || !conversationId.trim()) {
      return { ok: false, error: '创建响应缺少 conversationId' };
    }
    this.invalidateAllSessionsCache();
    return {
      ok: true,
      conversationId,
      ...(res.data.conversation ? { conversation: res.data.conversation } : {})
    };
  }

  /** 调用官方 ConversationService/DeleteConversation 永久删除指定本地会话 */
  async deleteConversation(conversationId: string): Promise<{ ok: boolean; error?: string; permissionDenied?: boolean }> {
    const cleanId = typeof conversationId === 'string' ? conversationId.trim() : '';
    if (!cleanId || !isSafeConversationId(cleanId)) {
      return { ok: false, error: 'conversationId 无效' };
    }
    const res = await callConversationServiceRpc<Record<string, unknown>>(
      'DeleteConversation',
      { conversationId: cleanId },
      5000,
      this.appDataDir
    );
    if (!res.ok) {
      const errMsg = redactSecrets((res.error || (res.status ? `HTTP ${res.status}` : '未发现可用的本机会话服务')).slice(0, 200));
      const permissionDenied = isDeletePermissionDenied(res.status, errMsg);
      return {
        ok: false,
        error: errMsg,
        ...(permissionDenied ? { permissionDenied: true } : {})
      };
    }
    this.invalidateAllSessionsCache();
    return { ok: true };
  }

  async updateSessionAnnotations(
    conversationId: string,
    annotations: {
      title?: string;
      pinned?: boolean;
      starred?: boolean;
      archived?: boolean;
      tags?: string[];
      conversationGroupId?: string;
    }
  ): Promise<{ ok: boolean; error?: string; conversation?: OfficialConversation }> {
    const cleanId = conversationId.trim();
    if (!cleanId) return { ok: false, error: 'conversationId 不能为空' };

    const payload: Record<string, unknown> = {};
    if (typeof annotations.title === 'string' && annotations.title.trim()) {
      payload.title = annotations.title.trim();
    }
    if (typeof annotations.pinned === 'boolean') payload.pinned = annotations.pinned;
    if (typeof annotations.starred === 'boolean') payload.starred = annotations.starred;
    if (typeof annotations.archived === 'boolean') payload.archived = annotations.archived;
    if (Array.isArray(annotations.tags)) payload.tags = sanitizeTags(annotations.tags);
    // 官方用空字符串清空分组，不能用真值判断丢弃它。
    if (typeof annotations.conversationGroupId === 'string') payload.conversationGroupId = cleanGroupId(annotations.conversationGroupId);

    if (Object.keys(payload).length === 0) {
      return { ok: false, error: '未提供需要更新的字段' };
    }

    const res = await callConversationServiceRpc<UpdateConversationResp>(
      'UpdateConversation',
      {
        conversationId: cleanId,
        annotations: payload
      },
      5000,
      this.appDataDir
    );
    if (!res.ok) {
      return { ok: false, error: res.error || `HTTP ${res.status}` };
    }
    this.invalidateAllSessionsCache();
    return { ok: true, conversation: res.data?.conversation };
  }
}
