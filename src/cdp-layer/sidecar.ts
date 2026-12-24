// Layer 2 独立可选 Sidecar 守护进程
// 安全边界：默认关闭不连接；开启自动重启开关后仅对未带调试端口的桌面主进程执行温和重启并带防死循环熔断；强制顶层主 Frame + docGen 防护

import { execFile } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, statSync, unlinkSync, watch, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadThreadState, runAutoTitleWorker, saveThreadState } from '../core/auto-title-service.js';
import { buildContextXrayReport } from '../core/context-xray.js';
import { detectInstalledApps, executeLocalFileAction, normalizeLocalFilePath } from '../core/file-actions.js';
import { buildSmartHandoff, exportSessionMarkdown } from '../core/handoff-export.js';
import { discoverLsEndpoints, fetchConversationRunState } from '../core/ls-client.js';
import {
  disposeMascotWarmSession,
  runMascotQuickQuery,
  warmupMascotSession,
  type MascotAskKind
} from '../core/mascot-assistant.js';
import { dispatchNotification, isNotificationEventEnabled } from '../core/notifier.js';
import { detectPlatformRuntime, discoverDevToolsPort, formatCdpGuidance, resolveCdpHostCandidates, rewriteCdpWebSocketUrl } from '../core/platform-env.js';
import { QuotaService } from '../core/quota-service.js';
import {
  acknowledgeRadarSession,
  aggregateSessionSubagentActivity,
  evaluateAndDispatchRadarAlerts,
  scanRadarSnapshot
} from '../core/radar-service.js';
import { isDeletePermissionDenied, SessionSearchService } from '../core/session-search.js';
import { SqliteAnalyticsService, type SummaryRow } from '../core/sqlite-analytics.js';
import {
  buildSubagentAttribution,
  collectActiveSubagentCandidates,
  mergeSubagentsIntoTurnSummaries
} from '../core/subagent-graph.js';
import { TaskProgressService } from '../core/task-progress.js';
import { summarizeThoughtText } from '../core/thought-summary.js';
import { generateFolderPromptFromSessions } from '../core/folder-prompt-generator.js';
import { buildFileQuickLook } from '../core/file-preview-service.js';
import { appendAntigravityIgnoreEntry } from '../core/ignore-generator.js';
import { listWorkspaceTree } from '../core/workspace-tree.js';
import { controlTaxonomy, validateInput } from '../core/control-actions.js';
import { assignSessionTaxonomy, buildOfficialSyncAnnotations, loadTaxonomyStore, removeSessionTaxonomy, saveTaxonomyStore } from '../core/session-taxonomy.js';
import {
  collectEquivalentProjectKeysForAction,
  collectProjectIdentityIndex,
  normalizeTaxonomyProjectArgs,
  normalizeWorkspacePathKey,
  resolveUniqueProjectUuidForPath
} from '../core/taxonomy-project-resolver.js';
import {
  readOfficialLocalProjects,
  readOfficialProjectsStamp,
  resolveOfficialProjectsDir
} from '../core/local-projects.js';
import {
  clearGitWorktreeCache,
  fetchGitRemotes,
  listGitBranches,
  resolveGitWorktreeInfo,
  scanProjectWorkspaceRepos,
  switchGitBranch
} from '../core/git-worktree.js';
import { UUID_PROJECT_KEY_RE, isPathLikeProjectKey, normalizeUuidProjectKey } from '../shared/path-key.js';
import { pickLocaleText, resolvePluginUiLocale, setRuntimeHostLocale } from '../i18n/locale-utils.js';
import { isSafeConversationId, redactSecrets } from '../shared/security-utils.js';
import { loadSettings, resolveDataDir, saveSettings } from '../shared/settings.js';
import { checkPluginUpdateIfDue } from '../core/self-update.js';
import type { AutoTitleEffort, ConversationRunState, FileQuickLookMode, InlineBarItemsSettings, Layer2StatusInfo, MascotSpecies, PluginSettings, PluginUpdateNotice, QuoteChipItem, RadarSessionState, SessionGitContextPayload, SessionListItem, SessionMetaOverride, SessionTaxonomyStore } from '../shared/types.js';
import { formatManualLaunchCommand, resetRelaunchGuard, triggerHostRelaunchForCdp } from './host-relauncher.js';

interface RecentEmptySessionRecord {
  conversationId: string;
  projectId: string;
  projectKey: string;
  folderId: string | null;
  createdAtMs: number;
}

const RECENT_EMPTY_SESSION_TTL_MS = 15_000;
const MAX_DISCARDED_EMPTY_IDS = 512;
const recentEmptyCreatedByDir = new Map<string, RecentEmptySessionRecord[]>();
const discardedEmptyByDir = new Map<string, Set<string>>();

/** 记录已由 Sidecar 归档/废弃的会话 ID，避免因 conversation_summaries.db 缺少 archived 列而在下次新建时“复活”复用 */
function markArchivedOrDiscardedConversations(storageDir: string, conversationIds: readonly string[]): void {
  if (!conversationIds.length) return;
  let set = discardedEmptyByDir.get(storageDir);
  if (!set) {
    set = new Set<string>();
    discardedEmptyByDir.set(storageDir, set);
  }
  for (const rawId of conversationIds) {
    const cid = rawId.trim();
    if (!cid) continue;
    set.delete(cid);
    set.add(cid);
    if (set.size > MAX_DISCARDED_EMPTY_IDS) {
      const oldest = set.values().next().value;
      if (oldest) set.delete(oldest);
    }
  }
}

function isArchivedOrDiscarded(storageDir: string, conversationId: string): boolean {
  return discardedEmptyByDir.get(storageDir)?.has(conversationId) ?? false;
}

// 系统时间回拨时无法确认会话的新鲜度，不将其作为可迁移或清理的临时空壳。
function isRecentEmptySession(item: RecentEmptySessionRecord, now: number): boolean {
  const age = now - item.createdAtMs;
  return age >= 0 && age <= RECENT_EMPTY_SESSION_TTL_MS;
}

function isSummaryEmptyConversation(row: SummaryRow): boolean {
  if (row.parentConversationId?.trim()) return false;
  if (row.forkedFromConversationId?.trim() || row.hasChildForks) return false;
  if (row.killed || row.notFullyIdle || row.runStatus === 'CASCADE_RUN_STATUS_RUNNING') return false;
  if (row.stepCount > 0) return false;
  if (typeof row.lastUserInputStepIndex === 'number' && row.lastUserInputStepIndex >= 0) return false;
  if (row.title.trim() || row.preview?.trim()) return false;
  return true;
}

function hasUserAssignedSessionTags(meta: SessionTaxonomyStore['sessions'][string] | undefined): boolean {
  return Boolean(meta?.tags && meta.tags.length > 0);
}

function matchesProjectScope(
  row: SummaryRow,
  folderProjectKey: string,
  resolvedProjectId: string,
  rawProjectKey: string,
  targetFolderProjectKey: string
): boolean {
  const keys = [resolvedProjectId, rawProjectKey, targetFolderProjectKey]
    .map((v) => normalizeUuidProjectKey(v))
    .filter((v) => v && v !== '__unassigned__');
  if (keys.length === 0) {
    return !row.projectId?.trim() && (!folderProjectKey || folderProjectKey === '__unassigned__');
  }
  const rowPid = normalizeUuidProjectKey(row.projectId || '');
  const cleanResolvedPid = normalizeUuidProjectKey(resolvedProjectId);
  if (cleanResolvedPid && rowPid) return rowPid === cleanResolvedPid;
  const nonPathLowerKeys = new Set(keys.filter((k) => !isPathLikeProjectKey(k)).map((k) => k.toLocaleLowerCase()));
  const normPathKeys = new Set(keys.map((k) => normalizeWorkspacePathKey(k)).filter(Boolean));
  if (rowPid && nonPathLowerKeys.has(rowPid.toLocaleLowerCase())) return true;
  if (folderProjectKey) {
    const cleanFolderKey = normalizeUuidProjectKey(folderProjectKey);
    if (isPathLikeProjectKey(cleanFolderKey)) {
      const folderNorm = normalizeWorkspacePathKey(cleanFolderKey);
      if (folderNorm && normPathKeys.has(folderNorm)) return true;
    } else if (nonPathLowerKeys.has(cleanFolderKey.toLocaleLowerCase())) {
      return true;
    }
  }
  if (row.projectLabel && nonPathLowerKeys.has(row.projectLabel.trim().toLocaleLowerCase())) return true;
  if (normPathKeys.size > 0 && row.workspacePaths?.some((p) => {
    const norm = normalizeWorkspacePathKey(p);
    return Boolean(norm && normPathKeys.has(norm));
  })) return true;
  return false;
}

function findReusableEmptyConversation(
  storageDir: string,
  summariesMap: Map<string, SummaryRow>,
  store: SessionTaxonomyStore,
  scope: { resolvedProjectId: string; rawProjectKey: string; folderId: string | null; targetFolderProjectKey: string }
): string | null {
  const folderById = new Map(store.folders.map((folder) => [folder.id, folder]));
  let newest: SummaryRow | undefined;
  for (const row of summariesMap.values()) {
    if (isArchivedOrDiscarded(storageDir, row.conversationId)) continue;
    const meta = store.sessions[row.conversationId];
    if (!isSummaryEmptyConversation(row)) continue;
    const rowFolderId = meta?.folderId ?? null;
    if (rowFolderId !== scope.folderId) continue;
    const folderProjectKey = rowFolderId ? (folderById.get(rowFolderId)?.projectKey ?? '') : '';
    if (!matchesProjectScope(row, folderProjectKey, scope.resolvedProjectId, scope.rawProjectKey, scope.targetFolderProjectKey)) continue;
    // 只需最大值。同一时间保留先出现的会话，与原稳定排序一致。
    if (!newest || row.lastModifiedMs > newest.lastModifiedMs) newest = row;
  }
  if (newest) return newest.conversationId;

  // 兜底处理刚创建但尚未落盘到 conversation_summaries.db 的极短窗口（连点防重）
  const now = Date.now();
  const list = recentEmptyCreatedByDir.get(storageDir);
  if (!list || list.length === 0) return null;
  const fresh: RecentEmptySessionRecord[] = [];
  let matched: RecentEmptySessionRecord | null = null;
  const scopeKeys = new Set(
    [scope.resolvedProjectId, scope.rawProjectKey, scope.targetFolderProjectKey]
      .map((v) => v.trim().toLocaleLowerCase())
      .filter((v) => v && v !== '__unassigned__')
  );
  for (const item of list) {
    if (isArchivedOrDiscarded(storageDir, item.conversationId)) continue;
    const summary = summariesMap.get(item.conversationId);
    const meta = store.sessions[item.conversationId];
    if (summary && !isSummaryEmptyConversation(summary)) continue;
    if (!summary && !isRecentEmptySession(item, now)) continue;
    fresh.push(item);
    const currentFolderId = meta ? (meta.folderId ?? null) : item.folderId;
    if (currentFolderId !== scope.folderId) continue;
    const itemKeys = [item.projectId, item.projectKey]
      .map((v) => v.trim().toLocaleLowerCase())
      .filter((v) => v && v !== '__unassigned__');
    const sameProject =
      scopeKeys.size === 0
        ? itemKeys.length === 0
        : itemKeys.some((k) => scopeKeys.has(k));
    if (sameProject && (!matched || item.createdAtMs > matched.createdAtMs)) {
      matched = item;
    }
  }
  if (fresh.length > 0) recentEmptyCreatedByDir.set(storageDir, fresh);
  else recentEmptyCreatedByDir.delete(storageDir);
  return matched?.conversationId ?? null;
}

function recordRecentEmptyConversation(storageDir: string, entry: RecentEmptySessionRecord): void {
  const prev = (recentEmptyCreatedByDir.get(storageDir) ?? []).filter((item) => item.conversationId !== entry.conversationId);
  prev.push(entry);
  if (prev.length > 16) prev.splice(0, prev.length - 16);
  recentEmptyCreatedByDir.set(storageDir, prev);
}

function removeRecentEmptyConversations(storageDir: string, conversationIds: readonly string[]): void {
  const dropSet = new Set(conversationIds);
  if (!dropSet.size) return;
  const list = recentEmptyCreatedByDir.get(storageDir);
  if (!list || list.length === 0) return;
  const next = list.filter((item) => !dropSet.has(item.conversationId));
  if (next.length > 0) recentEmptyCreatedByDir.set(storageDir, next);
  else recentEmptyCreatedByDir.delete(storageDir);
}

/** 查找同项目下“用户刚打开或刚新建但尚未输入任何消息”的可迁移空白会话，避免跨分区连点产生多余空壳 */
function findRelocatableBlankConversation(
  storageDir: string,
  summariesMap: Map<string, SummaryRow>,
  store: SessionTaxonomyStore,
  scope: {
    activeConversationId: string;
    resolvedProjectId: string;
    rawProjectKey: string;
    targetFolderId: string | null;
    targetFolderProjectKey: string;
  }
): { conversationId: string; sameProject: boolean; canDiscardOnProjectSwitch: boolean } | null {
  const folderById = new Map(store.folders.map((folder) => [folder.id, folder]));
  const scopeKeys = new Set(
    [scope.resolvedProjectId, scope.rawProjectKey, scope.targetFolderProjectKey]
      .map((v) => v.trim().toLocaleLowerCase())
      .filter((v) => v && v !== '__unassigned__')
  );
  const isSameProjectRecord = (item: RecentEmptySessionRecord, summary: SummaryRow | undefined): boolean => {
    if (summary) {
      const meta = store.sessions[item.conversationId];
      const folderProjectKey = meta?.folderId ? (folderById.get(meta.folderId)?.projectKey ?? '') : '';
      return matchesProjectScope(summary, folderProjectKey, scope.resolvedProjectId, scope.rawProjectKey, scope.targetFolderProjectKey);
    }
    const itemKeys = [item.projectId, item.projectKey]
      .map((v) => v.trim().toLocaleLowerCase())
      .filter((v) => v && v !== '__unassigned__');
    return scopeKeys.size === 0 ? itemKeys.length === 0 : itemKeys.some((k) => scopeKeys.has(k));
  };
  const now = Date.now();

  // 1. 优先检查用户当前正停留在的活跃会话是否就是未发过消息的空白会话
  const activeCid = scope.activeConversationId.trim();
  if (activeCid && isSafeConversationId(activeCid) && !isArchivedOrDiscarded(storageDir, activeCid)) {
    const activeSummary = summariesMap.get(activeCid);
    const recentList = recentEmptyCreatedByDir.get(storageDir) ?? [];
    const activeRecent = recentList.find((item) => item.conversationId === activeCid);
    const activeMeta = store.sessions[activeCid];
    // 已有元数据中的空分区代表用户移出了原分区，不能再取创建时的旧分区。
    const activeFolderId = (activeMeta ? activeMeta.folderId : activeRecent?.folderId) ?? null;
    const isFreshRecentManaged = Boolean(
      activeRecent &&
      isRecentEmptySession(activeRecent, now) &&
      (!activeSummary || isSummaryEmptyConversation(activeSummary)) &&
      !hasUserAssignedSessionTags(activeMeta) &&
      activeFolderId === activeRecent.folderId
    );
    const activeEmpty = activeSummary
      ? isSummaryEmptyConversation(activeSummary)
      : isFreshRecentManaged;
    if (activeEmpty && activeFolderId !== scope.targetFolderId) {
      const sameProject = activeRecent
        ? isSameProjectRecord(activeRecent, activeSummary)
        : Boolean(
            activeSummary &&
            matchesProjectScope(
              activeSummary,
              activeFolderId ? (folderById.get(activeFolderId)?.projectKey ?? '') : '',
              scope.resolvedProjectId,
              scope.rawProjectKey,
              scope.targetFolderProjectKey
            )
          );
      if (sameProject) {
        // 同项目原地迁移：允许迁移近期托管空壳，或尚未归属分区/标签的原生空白会话；已有手工分区或标签的历史未发言会话不强行拽走
        if (isFreshRecentManaged || (!activeFolderId && !activeRecent?.folderId && !hasUserAssignedSessionTags(activeMeta))) {
          return { conversationId: activeCid, sameProject: true, canDiscardOnProjectSwitch: false };
        }
      } else if (isFreshRecentManaged) {
        // 跨项目切换时，严格只允许清理 Prism 15 秒内刚新建且未发言/未加标签/未手工移区的临时空壳
        return { conversationId: activeCid, sameProject: false, canDiscardOnProjectSwitch: true };
      }
    }
  }

  // 2. 兜底检查最近在同项目其他分区刚创建且依然零输入的空白会话
  const list = recentEmptyCreatedByDir.get(storageDir) ?? [];
  let bestSameProject: RecentEmptySessionRecord | null = null;
  for (const item of list) {
    if (isArchivedOrDiscarded(storageDir, item.conversationId)) continue;
    const summary = summariesMap.get(item.conversationId);
    const meta = store.sessions[item.conversationId];
    if (summary && !isSummaryEmptyConversation(summary)) continue;
    if (!isRecentEmptySession(item, now)) continue;
    if (hasUserAssignedSessionTags(meta)) continue;
    const currentFolderId = meta ? (meta.folderId ?? null) : item.folderId;
    if (currentFolderId !== item.folderId) continue;
    if (currentFolderId === scope.targetFolderId) continue;
    if (isSameProjectRecord(item, summary) && (!bestSameProject || item.createdAtMs > bestSameProject.createdAtMs)) {
      bestSameProject = item;
    }
  }
  return bestSameProject ? { conversationId: bestSameProject.conversationId, sameProject: true, canDiscardOnProjectSwitch: false } : null;
}

interface CdpTarget {
  id: string;
  type: string;
  title: string;
  url: string;
  webSocketDebuggerUrl?: string;
}

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = resolveDataDir();
const quotaService = new QuotaService(dataDir, {
  onAccountChanged: () => {
    disposeMascotWarmSession();
  }
});
const analyticsService = new SqliteAnalyticsService(undefined, { cacheDir: dataDir });
const taskProgressService = new TaskProgressService();
const searchService = new SessionSearchService();

const activeSessions = new Map<
  string,
  {
    ws: WebSocket;
    docGen: string;
    mainContextId: number | null;
    lastConversationId: string;
    lastIsNewChat: boolean;
    lastDbStamp: string;
    lastTranscriptStamp: string;
    lastSubagentStamp: string;
    lastRunState: ConversationRunState | null;
    telemetrySeq: number;
    pushTelemetry: (forceRefresh?: boolean, conversationId?: string, isNewChat?: boolean) => Promise<void>;
    send: (method: string, params?: Record<string, unknown>) => number;
    refreshInjectSource: (settings: PluginSettings) => void;
    cleanup: () => void;
  }
>();
const connectingTargets = new Set<string>();
let lastSettingsFingerprint = '';
let lastHotAppearanceFingerprint = '';
let lastHotAuroraFingerprint = '';
let lastHotInlineBarFingerprint = '';
let stopSettingsWatcher: (() => void) | null = null;
let stopTaxonomyWatcher: (() => void) | null = null;
let stopProjectsWatcher: (() => void) | null = null;
let lastPushedTaxonomyStamp = '';
let lastPushedProjectsStamp = '';
let exiting = false;
let pollInFlight = false;
let radarAlertInFlight = false;
let lastLowQuotaNotifyMs = 0;
let quickRetryTimer: ReturnType<typeof setTimeout> | null = null;
let mascotQueriesInFlight = 0;
let mascotPrewarmAllowed = false;
let updateCheckInFlight = false;
let latestPluginUpdateNotice: PluginUpdateNotice | null = null;
let lastToastedUpdateVersionId = '';
let initialUpdateCheckTimer: ReturnType<typeof setTimeout> | null = null;

function resolvePluginRootDir(): string {
  const candidates = [resolve(__dirname, '..'), resolve(__dirname, '../..'), process.cwd()];
  for (const dir of candidates) {
    if (existsSync(join(dir, 'plugin.json'))) return dir;
  }
  return resolve(__dirname, '..');
}

function broadcastPluginUpdateNotice(notice: PluginUpdateNotice | null, notifyToast: boolean): void {
  for (const session of activeSessions.values()) {
    const ctxArg = session.mainContextId !== null ? { contextId: session.mainContextId } : {};
    const payload = {
      type: 'plugin_update_available',
      docGen: session.docGen,
      notice,
      notifyToast
    };
    try {
      session.send('Runtime.evaluate', {
        expression: `window.__agyPrismLayer2RunAction?.(${JSON.stringify(payload)})`,
        ...ctxArg,
        silent: true
      });
    } catch {
      // 单窗口发送失败不影响其余窗口
    }
  }
}

async function pollPluginUpdateCheck(): Promise<void> {
  if (updateCheckInFlight || exiting) return;
  updateCheckInFlight = true;
  try {
    const settings = loadSettings(dataDir);
    if (settings.updates?.autoCheck === false) {
      if (latestPluginUpdateNotice) {
        latestPluginUpdateNotice = null;
        broadcastPluginUpdateNotice(null, false);
      }
      return;
    }
    const outcome = await checkPluginUpdateIfDue(resolvePluginRootDir(), dataDir, {
      settings,
      force: false
    });
    const nextNotice = outcome.notice;
    const prevVer = latestPluginUpdateNotice?.versionId || '';
    const nextVer = nextNotice?.versionId || '';
    latestPluginUpdateNotice = nextNotice;
    if (nextNotice && activeSessions.size > 0) {
      const shouldToast = Boolean(nextVer && nextVer !== lastToastedUpdateVersionId);
      if (shouldToast) lastToastedUpdateVersionId = nextVer;
      if (shouldToast || prevVer !== nextVer) {
        broadcastPluginUpdateNotice(nextNotice, shouldToast);
      }
    } else if (!nextNotice && prevVer) {
      broadcastPluginUpdateNotice(null, false);
    }
  } catch {
    // 后台更新检查异常静默忽略，绝不影响 Sidecar 主循环
  } finally {
    updateCheckInFlight = false;
  }
}

function resolveClientBundlePath(): string {
  const adjacent = resolve(__dirname, 'cdp-client.js');
  if (existsSync(adjacent)) return adjacent;
  return resolve(__dirname, '../../dist/cdp-client.js');
}

function readFileSig(filePath: string): string {
  try {
    const st = statSync(filePath);
    return st.size > 1024 ? `${Math.trunc(st.mtimeMs)}:${st.size}` : '';
  } catch {
    return '';
  }
}

/** 并发补查疑似活跃子代理的官方 GetConversation runState；空闲或离线时零请求直接跳过。@author wangrong */
async function enrichActiveSubagentRunStates(
  summaries: ReadonlyMap<string, SummaryRow>,
  runStateByCid: Map<string, ConversationRunState>,
  options?: { rootConversationIds?: readonly string[]; maxCandidates?: number }
): Promise<void> {
  if (discoverLsEndpoints().length === 0) return;
  const candidates = collectActiveSubagentCandidates(summaries, {
    ...(options?.rootConversationIds ? { rootConversationIds: options.rootConversationIds } : {}),
    maxCandidates: options?.maxCandidates ?? 12
  }).filter((cid) => !runStateByCid.has(cid));
  if (candidates.length === 0) return;
  const results = await Promise.all(
    candidates.map(async (cid) => ({ cid, runState: await fetchConversationRunState(cid, 600).catch(() => null) }))
  );
  for (const { cid, runState } of results) {
    if (runState) runStateByCid.set(cid, runState);
  }
}

/** 计算指定主会话的轻量活跃子代理监控指纹，用于秒级感知子代理启停与思考流式推进。@author wangrong */
function computeSubagentWatchStamp(
  rootCid: string,
  summaries: ReadonlyMap<string, SummaryRow>
): string {
  if (!rootCid) return '';
  const summary = summaries.get(rootCid);
  const candidates = collectActiveSubagentCandidates(summaries, {
    rootConversationIds: [rootCid],
    maxCandidates: 8
  });
  const notIdleFlag = summary?.notFullyIdle ? '1' : '0';
  if (candidates.length === 0) return `n:${notIdleFlag}`;
  const parts = candidates.map((subCid) => {
    const sub = summaries.get(subCid);
    const dbStamp = analyticsService.getConversationDbStamp(subCid);
    return `${subCid.slice(0, 8)}:${sub?.runStatus ?? ''}:${sub?.notFullyIdle ? 1 : 0}:${dbStamp}`;
  });
  return `n:${notIdleFlag}|${parts.join(';')}`;
}

const selfBundlePath = resolve(__dirname, 'cdp-sidecar.mjs');
const initialSelfBundleSig = existsSync(selfBundlePath) ? readFileSig(selfBundlePath) : '';

export function computeSettingsFingerprint(settings: PluginSettings): string {
  const {
    customThemeEnabled,
    theme,
    accentPreset,
    cornerStyle,
    ambientIntensity,
    surfacePolish,
    prismBubbleStyle,
    streamInkFade,
    wallpaperPreset,
    wallpaperOpacity,
    auroraStrokeWidth,
    ...structuralAppearance
  } = settings.appearance;
  // 流光呼吸与配色、底栏展示项开关、界面语言切换均支持零闪屏热更新，不纳入结构重注指纹。
  const {
    auroraBreathing,
    auroraColorPreset,
    auroraCustomColors,
    inlineBarItems: _hotInlineBarItems,
    taskProgress: _hotTaskProgress,
    ...structuralL2
  } = settings.layer2Cdp;
  let clientBundleSig = '';
  try {
    const st = statSync(resolveClientBundlePath());
    clientBundleSig = `${Math.trunc(st.mtimeMs)}:${st.size}`;
  } catch {
    clientBundleSig = '';
  }
  return JSON.stringify({
    appearance: structuralAppearance,
    l2: structuralL2,
    defaultModel: settings.defaultModel,
    // 后端护栏与输出压缩不影响页面，避免修改它们触发闪屏重注。
    performance: {
      domTurboEnabled: settings.performance.domTurboEnabled,
      antiScrollJumpEnabled: settings.performance.antiScrollJumpEnabled,
      lowSpecNoBlurMode: settings.performance.lowSpecNoBlurMode,
      autoCompactGuardEnabled: settings.performance.autoCompactGuardEnabled ?? false,
      autoCompactThresholdPercent: settings.performance.autoCompactThresholdPercent ?? 85
    },
    workspaceUx: settings.workspaceUx,
    clientBundleSig
  });
}

export function computeHotAppearanceFingerprint(settings: PluginSettings): string {
  return JSON.stringify({
    customThemeEnabled: settings.appearance.customThemeEnabled,
    theme: settings.appearance.theme,
    accentPreset: settings.appearance.accentPreset,
    cornerStyle: settings.appearance.cornerStyle,
    ambientIntensity: settings.appearance.ambientIntensity,
    surfacePolish: settings.appearance.surfacePolish,
    prismBubbleStyle: settings.appearance.prismBubbleStyle,
    streamInkFade: settings.appearance.streamInkFade,
    wallpaperPreset: settings.appearance.wallpaperPreset,
    wallpaperOpacity: settings.appearance.wallpaperOpacity,
    auroraStrokeWidth: settings.appearance.auroraStrokeWidth
  });
}

export function computeHotAuroraFingerprint(settings: PluginSettings): string {
  return JSON.stringify({
    auroraBreathing: settings.layer2Cdp.auroraBreathing,
    auroraColorPreset: settings.layer2Cdp.auroraColorPreset,
    auroraCustomColors: settings.layer2Cdp.auroraCustomColors
  });
}

export function computeHotInlineBarFingerprint(settings: PluginSettings): string {
  return JSON.stringify({
    taskProgress: settings.layer2Cdp.taskProgress,
    inlineBarItems: settings.layer2Cdp.inlineBarItems
  });
}

let clientBundleCache: { path: string; signature: string; source: string } | null = null;
let installedAppsCache: { expiresAt: number; apps: Array<{ id: string; label: string; kind: string }> } | null = null;

export function buildInjectSource(settings: PluginSettings, docGen: string): string {
  const clientBundlePath = resolveClientBundlePath();
  const stat = statSync(clientBundlePath);
  const signature = `${stat.mtimeMs}:${stat.size}`;
  if (clientBundleCache?.path !== clientBundlePath || clientBundleCache.signature !== signature) {
    clientBundleCache = { path: clientBundlePath, signature, source: readFileSync(clientBundlePath, 'utf8') };
  }
  if (!installedAppsCache || installedAppsCache.expiresAt <= Date.now()) {
    installedAppsCache = { expiresAt: Date.now() + 5 * 60_000, apps: detectInstalledApps().map(({ id, label, kind }) => ({ id, label, kind })) };
  }
  const bootConfig = JSON.stringify({
    docGen,
    customThemeEnabled: settings.appearance.customThemeEnabled,
    themeMode: settings.appearance.theme,
    motionLevel: settings.appearance.motionLevel,
    accentPreset: settings.appearance.accentPreset,
    cornerStyle: settings.appearance.cornerStyle,
    ambientIntensity: settings.appearance.ambientIntensity,
    surfacePolish: settings.appearance.surfacePolish,
    prismBubbleStyle: settings.appearance.prismBubbleStyle,
    streamInkFade: settings.appearance.streamInkFade,
    wallpaperPreset: settings.appearance.wallpaperPreset,
    wallpaperOpacity: settings.appearance.wallpaperOpacity,
    auroraStrokeWidth: settings.appearance.auroraStrokeWidth,
    vialAnimation: settings.appearance.vialAnimation && settings.appearance.motionLevel !== 'off',
    lowThresholdPercent: settings.quota.lowThresholdPercent,
    flags: settings.layer2Cdp,
    defaultModel: settings.defaultModel,
    performance: settings.performance,
    workspaceUx: settings.workspaceUx,
    installedApps: installedAppsCache.apps
  });
  const bundleCode = clientBundleCache.source;
  // 顶层 Frame 守卫：Page.addScriptToEvaluateOnNewDocument 默认注入所有子 iframe，必须第一时间拒绝对子 iframe 暴露 docGen 与挂接客户端
  return `(function(){try{if(window.top&&window!==window.top)return;}catch{return;}\nwindow.__AGY_PRISM_L2_CONFIG__ = ${bootConfig};\nwindow.__AGY_PRISM_L2_CFG__ = window.__AGY_PRISM_L2_CONFIG__;\n${bundleCode}\n})();`;
}

function writeStatus(state: Layer2StatusInfo['state'], message: string, enabled: boolean, locale?: string): void {
  try {
    mkdirSync(dataDir, { recursive: true });
    const filePath = join(dataDir, 'layer2-status.json');
    const payload: Layer2StatusInfo = {
      enabled,
      state,
      message,
      launchCommand: formatManualLaunchCommand(undefined, undefined, process.env, locale),
      updatedAtMs: Date.now()
    };
    const tmp = `${filePath}.${process.pid}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(payload, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
    renameSync(tmp, filePath);
  } catch {
    // 忽略状态落盘失败
  }
}

function readDebugPort(): number | null {
  return discoverDevToolsPort().port;
}

function isTrustedFileHostUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'file:') return false;
    // 拒绝带远端主机名的 UNC / SMB file:// 路径（仅允许本机空 host 或 localhost）
    const host = u.hostname.toLowerCase();
    if (host && host !== 'localhost') return false;
    let decoded = '';
    try {
      decoded = decodeURIComponent(u.pathname);
    } catch {
      return false;
    }
    const norm = decoded.replace(/\\/g, '/');
    if (!norm || norm.includes('\0') || /(?:^|\/)\.\.(?:\/|$)/.test(norm)) return false;
    // 仅允许 Antigravity 安装包内部资源目录下的 HTML 宿主壳页面，绝不放行用户目录/Downloads/tmp 等任意本地文件
    const isMacAppBundle = /\/antigravity\.app\/contents\/resources\/app(?:\.asar)?\/.+\.html$/i.test(norm);
    const isDesktopAppBundle = /(?:^|\/)antigravity[^/]*\/resources\/app(?:\.asar)?\/.+\.html$/i.test(norm);
    return isMacAppBundle || isDesktopAppBundle;
  } catch {
    return false;
  }
}

function isTrustedVscodeFileUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'vscode-file:') return false;
    if (u.hostname.toLowerCase() !== 'vscode-app') return false;
    let decoded = '';
    try {
      decoded = decodeURIComponent(u.pathname);
    } catch {
      return false;
    }
    const norm = decoded.replace(/\\/g, '/');
    if (!norm || norm.includes('\0') || /(?:^|\/)\.\.(?:\/|$)/.test(norm)) return false;
    return /\/(?:antigravity(?:\.app)?\/(?:contents\/)?resources|resources\/app(?:\.asar)?)\/.+\.html$/i.test(norm);
  } catch {
    return false;
  }
}

function isAntigravityHostTarget(target: Partial<CdpTarget> & { parentId?: unknown }, allowedHubPorts?: ReadonlySet<number>): boolean {
  if (target.type !== 'page' || typeof target.url !== 'string' || !target.url.trim()) return false;
  if (typeof target.parentId === 'string' && target.parentId.trim()) return false;
  const rawUrl = target.url.trim();
  if (/^(devtools|plugin|vscode-webview|data|about|blob|chrome-extension|chrome|javascript):/i.test(rawUrl)) return false;
  if (/^file:/i.test(rawUrl)) return isTrustedFileHostUrl(rawUrl);
  if (/^vscode-file:/i.test(rawUrl)) return isTrustedVscodeFileUrl(rawUrl);
  if (/^(app|antigravity):/i.test(rawUrl)) return !rawUrl.includes('\0') && !/(?:^|\/)\.\.(?:\/|$)/.test(rawUrl);
  try {
    const u = new URL(rawUrl);
    const h = u.hostname.toLowerCase();
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    if (h !== 'localhost' && h !== '127.0.0.1' && h !== '[::1]' && h !== 'antigravity.local') return false;
    if (h === 'antigravity.local') return true;
    const urlPort = u.port ? Number(u.port) : (u.protocol === 'https:' ? 443 : 80);
    // 本机可发现 Hub 时严格限制端口，业务网页即使伪造标题或路由也不能获得注入。
    if (allowedHubPorts && allowedHubPorts.size > 0) {
      if (!allowedHubPorts.has(urlPort)) return false;
      return !/^\/devtools(?:\/|$)/i.test(u.pathname);
    }
    // 远端或 WSL 无本机守护文件时，只按标题与宿主路由的强特征降级识别。
    const title = typeof target.title === 'string' ? target.title.trim() : '';
    const hasAntigravityTitle = /^(?:.+\s[-—|·]\s)?Antigravity$/i.test(title);
    const isUuidPath = /^\/c\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:\/|$)/i.test(u.pathname);
    const hasProjectUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(u.searchParams.get('project') || '');
    const isHostRoute = isUuidPath || hasProjectUuid || /^\/(?:$|new\/?$|settings(?:\/.*)?$|automations(?:\/.*)?$|customizations(?:\/.*)?$|workbench(?:\/.*)?$)/i.test(u.pathname);
    return (hasAntigravityTitle && (u.protocol === 'https:' || isHostRoute)) || (u.protocol === 'https:' && (isUuidPath || hasProjectUuid));
  } catch {
    return false;
  }
}

async function listHubTargets(port: number, options?: { hubPorts?: ReadonlySet<number> }): Promise<CdpTarget[]> {
  if (!Number.isInteger(port) || port < 1 || port > 65535) return [];
  for (const host of resolveCdpHostCandidates()) {
    try {
      const authority = host.includes(':') ? `[${host}]` : host;
      // 安全主机不能通过 HTTP 重定向跳转到公网；每个候选独立超时后继续回环/网关兜底。
      const resp = await fetch(`http://${authority}:${port}/json/list`, { signal: AbortSignal.timeout(2500), redirect: 'error' });
      if (!resp.ok) continue;
      const items: unknown = await resp.json();
      if (!Array.isArray(items)) continue;
      const targets: CdpTarget[] = [];
      for (const t of items) {
        if (!t || typeof t.id !== 'string' || typeof t.webSocketDebuggerUrl !== 'string'
          || !isAntigravityHostTarget(t, options?.hubPorts)) continue;
        const wsUrl = rewriteCdpWebSocketUrl(t.webSocketDebuggerUrl, host, port);
        if (wsUrl) targets.push({ ...t, webSocketDebuggerUrl: wsUrl });
      }
      if (targets.length > 0) return targets;
    } catch {
      // 单个宿主不可达或响应畸形时继续检查其余安全候选。
    }
  }
  return [];
}

function attachTarget(target: CdpTarget, settings: PluginSettings): void {
  if (!target.webSocketDebuggerUrl || activeSessions.has(target.id) || connectingTargets.has(target.id)) return;
  connectingTargets.add(target.id);
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  const docGen = randomBytes(12).toString('hex');
  let msgId = 1;
  let mainFrameId = '';
  let mainContextId: number | null = null;
  const defaultContextByFrame = new Map<string, number>();
  const contextMetaById = new Map<number, { frameId: string; isDefault: boolean }>();
  const pendingBridgeCalls: Array<{ ctxId: number; body: Record<string, unknown> }> = [];
  let frameTreeReqId = -1;
  let addScriptReqId = -1;
  let scriptIdentifier = '';
  let pendingScriptSettings: PluginSettings | null = null;

  let timedOut = false;
  const connectTimeout = setTimeout(() => {
    if (ws.readyState === WebSocket.CONNECTING) {
      timedOut = true;
      connectingTargets.delete(target.id);
      try { ws.close(); } catch { /* ignore */ }
    }
  }, 10_000);
  connectTimeout.unref?.();

  const send = (method: string, params: Record<string, unknown> = {}): number => {
    if (ws.readyState !== WebSocket.OPEN) return -1;
    // 背压保护：单连接待发缓冲超 8MB 时拒绝继续堆叠
    if (typeof ws.bufferedAmount === 'number' && ws.bufferedAmount > 8 * 1024 * 1024) return -1;
    const id = msgId++;
    try {
      ws.send(JSON.stringify({ id, method, params }));
      return id;
    } catch {
      return -1;
    }
  };

  const refreshInjectSource = (nextSettings: PluginSettings) => {
    if (activeSessions.get(target.id)?.ws !== ws) return;
    pendingScriptSettings = nextSettings;
    // 初次注册或上轮替换尚未回执时合并请求，拿到旧 id 后再移除，避免残留注入脚本。
    if (addScriptReqId > 0) return;
    const source = buildInjectSource(nextSettings, docGen);
    if (scriptIdentifier) {
      const removed = send('Page.removeScriptToEvaluateOnNewDocument', { identifier: scriptIdentifier });
      if (removed < 0) return;
      scriptIdentifier = '';
    }
    pendingScriptSettings = null;
    addScriptReqId = send('Page.addScriptToEvaluateOnNewDocument', { source });
  };

  const pushTelemetryToPage = async (forceRefresh = false, conversationId?: string, isNewChat = false) => {
    const requestContextId = mainContextId;
    const entry = activeSessions.get(target.id);
    const reqSeq = entry ? ++entry.telemetrySeq : 0;
    const reqCid = isNewChat ? '' : (conversationId?.trim() || '');
    const strict = isNewChat || Boolean(reqCid);
    const latestSettings = loadSettings(dataDir);
    const uiLocale = resolvePluginUiLocale();
    const [quota, session, prefetchedRunState] = await Promise.all([
      quotaService.getQuota({ forceRefresh, lowThresholdPercent: latestSettings.quota.lowThresholdPercent, locale: uiLocale }),
      Promise.resolve(
        isNewChat ? null : analyticsService.getActiveSessionMetrics(reqCid || undefined, { strict })
      ),
      reqCid ? fetchConversationRunState(reqCid, 1200) : Promise.resolve(null)
    ]);
    const targetCid = isNewChat ? '' : (session?.conversationId || reqCid);
    const runState =
      !isNewChat && targetCid
        ? reqCid === targetCid
          ? prefetchedRunState
          : await fetchConversationRunState(targetCid, 1200)
        : null;
    const summaries = !isNewChat && targetCid ? analyticsService.readSummariesMap() : new Map<string, SummaryRow>();
    const targetSummary = targetCid ? summaries.get(targetCid) : undefined;
    const targetSource = session?.source === 'cli' ? 'cli' : 'desktop';
    const tailStep =
      !isNewChat && targetCid && typeof analyticsService.readConversationTailStep === 'function'
        ? analyticsService.readConversationTailStep(targetCid, targetSource)
        : null;
    const runStateByCid = new Map<string, ConversationRunState>();
    if (targetCid && runState) runStateByCid.set(targetCid, runState);
    if (!isNewChat && targetCid) {
      await enrichActiveSubagentRunStates(summaries, runStateByCid, {
        rootConversationIds: [targetCid],
        maxCandidates: 8
      });
    }
    const subagentAgg =
      !isNewChat && targetCid
        ? aggregateSessionSubagentActivity({
            rootConversationId: targetCid,
            source: targetSource,
            analytics: analyticsService,
            summaries,
            runStateByCid,
            taskService: taskProgressService,
            locale: uiLocale
          })
        : null;
    const currentEntry = activeSessions.get(target.id);
    if (currentEntry) {
      // 丢弃切会话或新请求之后迟到的过期响应，避免旧会话运行态串台覆盖新会话
      if (reqSeq > 0 && reqSeq < currentEntry.telemetrySeq) return;
      if (currentEntry.lastIsNewChat !== Boolean(isNewChat)) return;
      if (currentEntry.lastConversationId && reqCid && currentEntry.lastConversationId !== reqCid) return;
      currentEntry.lastRunState = runState;
      if (targetCid) {
        currentEntry.lastTranscriptStamp = taskProgressService.getTranscriptStamp(targetCid);
        currentEntry.lastSubagentStamp = computeSubagentWatchStamp(targetCid, summaries);
      }
    }
    const taskProgress =
      !isNewChat && targetCid
        ? taskProgressService.getTaskProgress(targetCid, {
            runState,
            tailStep,
            activeSubagentCount: subagentAgg?.runningCount ?? 0,
            activeSubagentThinkingCount: subagentAgg?.thinkingCount ?? 0,
            summaryNotFullyIdle: targetSummary?.notFullyIdle,
            summaryKilled: targetSummary?.killed,
            locale: uiLocale
          })
        : null;
    const contextXray =
      !isNewChat && session && (latestSettings.telemetry.contextXrayEnabled || latestSettings.telemetry.cacheTtlEnabled)
        ? buildContextXrayReport(session, {
            ttlOverridesSec: latestSettings.telemetry.cacheTtlOverridesSec,
            subagentActive: (subagentAgg?.runningCount ?? 0) > 0,
            locale: uiLocale
          })
        : null;
    const subagentAttribution =
      !isNewChat && session && (latestSettings.telemetry.subagentAggregation || latestSettings.telemetry.modelConsistencyCheck)
        ? buildSubagentAttribution(session, analyticsService, { runStateByCid })
        : null;
    const turnStatsEnabled = latestSettings.layer2Cdp.turnStats !== false;
    const turnSubagentSource =
      subagentAttribution ??
      (!isNewChat && session && turnStatsEnabled && (session.subagentCount > 0 || (subagentAgg?.totalCount ?? 0) > 0)
        ? buildSubagentAttribution(session, analyticsService, { runStateByCid })
        : null);
    const enrichedSession =
      !isNewChat && session && turnStatsEnabled
        ? mergeSubagentsIntoTurnSummaries(session, turnSubagentSource, {
            runState,
            activeSubagentCount: subagentAgg?.runningCount ?? 0
          })
        : session;
    if (forceRefresh) clearGitWorktreeCache();
    const sessionWs: { projectLabel?: string; dirs: string[] } = !isNewChat && targetCid
      ? (typeof analyticsService.resolveSessionWorkspaceDirs === 'function'
          ? analyticsService.resolveSessionWorkspaceDirs(targetCid, { fallbackRecent: false })
          : (() => {
              const single = analyticsService.resolveSessionWorkspaceDir(targetCid);
              return { dirs: single ? [single] : [] };
            })())
      : { dirs: [] };
    const gitContext = buildSessionWorkspaceGitContext(sessionWs.dirs, {
      projectName: sessionWs.projectLabel
    });
    const payload = JSON.stringify({
      fetchedAtMs: quota.fetchedAtMs,
      quotaState: quota.state,
      groups: quota.groups,
      models: quota.models,
      conversationId: targetCid || null,
      runState,
      session: enrichedSession,
      taskProgress,
      contextXray,
      subagentAttribution,
      gitContext,
      // 共享计算结果不代表两个功能同时开启，页面必须分别控制展示。
      telemetryFlags: {
        cacheTtlEnabled: latestSettings.telemetry.cacheTtlEnabled,
        contextXrayEnabled: latestSettings.telemetry.contextXrayEnabled,
        subagentAggregation: latestSettings.telemetry.subagentAggregation,
        modelConsistencyCheck: latestSettings.telemetry.modelConsistencyCheck
      }
    });
    const current = activeSessions.get(target.id);
    if (current?.docGen !== docGen) return;
    if (requestContextId !== null && current.mainContextId !== null && current.mainContextId !== requestContextId) return;
    send('Runtime.evaluate', {
      expression: `window.__agyPrismLayer2PushTelemetry && window.__agyPrismLayer2PushTelemetry(${payload})`,
      ...(requestContextId !== null ? { contextId: requestContextId } : {}),
      silent: true
    });
  };

  const dispatchVerifiedBridge = (ctxId: number, body: Record<string, unknown>) => {
    void dispatchLayer2BridgeMessage(body, {
      docGen, mainContextId: ctxId, dataDir, projectsDir: resolveOfficialProjectsDir(), send,
      getCurrentDocument: () => activeSessions.get(target.id),
      pushTelemetry: pushTelemetryToPage,
      onMetricsRequest: (cid, isNewChat) => {
        const entry = activeSessions.get(target.id);
        if (!entry) return;
        const trimmedCid = cid.trim();
        const changedConv = entry.lastConversationId !== trimmedCid || entry.lastIsNewChat !== isNewChat;
        entry.lastConversationId = trimmedCid;
        entry.lastIsNewChat = isNewChat;
        entry.lastDbStamp = trimmedCid && !isNewChat ? analyticsService.getConversationDbStamp(trimmedCid) : '';
        entry.lastTranscriptStamp = trimmedCid && !isNewChat ? taskProgressService.getTranscriptStamp(trimmedCid) : '';
        if (changedConv) {
          entry.lastRunState = null;
          entry.lastSubagentStamp = '';
        }
      }
    }).catch(() => {});
  };

  const flushPendingBridgeCalls = () => {
    if (mainContextId === null || pendingBridgeCalls.length === 0) return;
    const queued = pendingBridgeCalls.splice(0, pendingBridgeCalls.length);
    for (const item of queued) {
      if (item.ctxId === mainContextId) {
        dispatchVerifiedBridge(item.ctxId, item.body);
      }
    }
  };

  const cleanup = () => {
    pendingBridgeCalls.length = 0;
    pendingScriptSettings = null;
    try {
      if (scriptIdentifier) {
        send('Page.removeScriptToEvaluateOnNewDocument', { identifier: scriptIdentifier });
      }
      send('Runtime.evaluate', {
        expression: `window.__agyPrismLayer2Cleanup && window.__agyPrismLayer2Cleanup(${JSON.stringify(docGen)})`,
        silent: true
      });
    } catch {
      // 忽略关闭期错误
    }
    setTimeout(() => {
      try {
        ws.close();
      } catch {
        // 忽略
      }
    }, 80);
    activeSessions.delete(target.id);
  };

  const removeIfCurrent = () => {
    clearTimeout(connectTimeout);
    connectingTargets.delete(target.id);
    if (activeSessions.get(target.id)?.ws === ws) {
      activeSessions.delete(target.id);
      if (activeSessions.size === 0 && !exiting) {
        const curSettings = loadSettings(dataDir);
        const curLocale = resolvePluginUiLocale();
        writeStatus(
          'waiting_cdp_port',
          pickLocaleText(curLocale, '与 Antigravity 主窗口连接已断开，正在尝试重新连接…', 'Disconnected from Antigravity window; reconnecting…'),
          true,
          curLocale
        );
        scheduleQuickRetry(1500);
      }
    }
  };

  ws.addEventListener('open', () => {
    clearTimeout(connectTimeout);
    connectingTargets.delete(target.id);
    // 若握手已超时作废或同 target 已被新一轮连接接管，主动关闭防双重注入与连接泄漏
    if (timedOut || activeSessions.has(target.id)) {
      try { ws.close(); } catch { /* ignore */ }
      return;
    }
    const latestSettings = loadSettings(dataDir);
    if (!latestSettings.layer2Cdp.enabled || exiting) {
      try { ws.close(); } catch { /* ignore */ }
      return;
    }
    let script = '';
    try {
      script = buildInjectSource(latestSettings, docGen);
    } catch {
      // 构建瞬时改写 dist/cdp-client.js 导致读取失败时安全断开，待下次轮询重试，绝不让 uncaughtException 击溃 Sidecar
      try { ws.close(); } catch { /* ignore */ }
      return;
    }
    activeSessions.set(target.id, {
      ws,
      docGen,
      mainContextId: null,
      lastConversationId: '',
      lastIsNewChat: false,
      lastDbStamp: '',
      lastTranscriptStamp: '',
      lastSubagentStamp: '',
      lastRunState: null,
      telemetrySeq: 0,
      pushTelemetry: pushTelemetryToPage,
      send,
      refreshInjectSource,
      cleanup
    });
    send('Page.enable');
    frameTreeReqId = send('Page.getFrameTree');
    send('Runtime.enable');
    const bindingId = send('Runtime.addBinding', { name: '__agyPrismLayer2Bridge' });
    addScriptReqId = send('Page.addScriptToEvaluateOnNewDocument', { source: script });
    const evalId = send('Runtime.evaluate', { expression: script, silent: true });
    if (bindingId < 0 || addScriptReqId < 0 || evalId < 0) {
      // 关键初始化指令因背压/断连发送失败，主动关闭触发下轮重连自愈
      cleanup();
      try { ws.close(); } catch { /* ignore */ }
      return;
    }
    resetRelaunchGuard(dataDir);
    const uiLocale = resolvePluginUiLocale();
    writeStatus(
      'connected',
      pickLocaleText(uiLocale, '已连接 {n} 个 Antigravity 窗口', 'Connected to {n} Antigravity window(s)', undefined, { n: activeSessions.size }),
      true,
      uiLocale
    );
    if (latestPluginUpdateNotice && latestSettings.updates?.autoCheck !== false) {
      setTimeout(() => {
        const curSession = activeSessions.get(target.id);
        const curSettings = loadSettings(dataDir);
        const notice = latestPluginUpdateNotice;
        if (
          !curSession ||
          curSession.docGen !== docGen ||
          !notice ||
          curSettings.updates?.autoCheck === false ||
          (curSettings.updates?.dismissedVersion && curSettings.updates.dismissedVersion === notice.versionId)
        ) {
          return;
        }
        const shouldToastNow = Boolean(notice.versionId && notice.versionId !== lastToastedUpdateVersionId);
        const ctxArg = curSession.mainContextId !== null ? { contextId: curSession.mainContextId } : {};
        try {
          const sentId = curSession.send('Runtime.evaluate', {
            expression: `window.__agyPrismLayer2RunAction?.(${JSON.stringify({
              type: 'plugin_update_available',
              docGen: curSession.docGen,
              notice,
              notifyToast: shouldToastNow
            })})`,
            ...ctxArg,
            silent: true
          });
          if (sentId >= 0 && shouldToastNow) {
            lastToastedUpdateVersionId = notice.versionId;
          }
        } catch {
          // 忽略新窗口瞬时未就绪异常
        }
      }, 1200).unref?.();
    }
    if (latestSettings.layer2Cdp.mascot && latestSettings.layer2Cdp.mascotPrewarm) {
      // 窗口连接后后台零 Token 预热常驻流式 agy Worker，消除首次快聊 ~5s 冷启动
      try {
        warmupMascotSession({
          model: latestSettings.layer2Cdp.mascotModel,
          effort: latestSettings.layer2Cdp.mascotEffort
        });
      } catch {
        // 预热失败静默忽略，提问时自动兜底
      }
    }
  });

  ws.addEventListener('message', (event) => {
    try {
      const msg = JSON.parse(String(event.data)) as {
        id?: number;
        method?: string;
        params?: Record<string, unknown>;
        result?: { frameTree?: { frame?: { id?: string } }; identifier?: string };
      };
      if (msg.id && msg.id === addScriptReqId) {
        addScriptReqId = -1;
        scriptIdentifier = msg.result?.identifier ?? '';
        if (activeSessions.get(target.id)?.ws !== ws) {
          if (scriptIdentifier) send('Page.removeScriptToEvaluateOnNewDocument', { identifier: scriptIdentifier });
          scriptIdentifier = '';
        } else if (pendingScriptSettings) refreshInjectSource(pendingScriptSettings);
      }
      if ((msg.id && msg.id === frameTreeReqId) || msg.result?.frameTree?.frame?.id) {
        const fid = msg.result?.frameTree?.frame?.id;
        if (fid) {
          mainFrameId = fid;
          const resolvedCtx = defaultContextByFrame.get(fid);
          if (resolvedCtx !== undefined) {
            mainContextId = resolvedCtx;
            const entry = activeSessions.get(target.id);
            if (entry && entry.ws === ws) entry.mainContextId = resolvedCtx;
            flushPendingBridgeCalls();
          }
        }
      }
      if (msg.method === 'Page.frameNavigated') {
        const frame = msg.params?.frame as { id?: string; parentId?: string } | undefined;
        if (frame?.id && !frame.parentId) {
          if (mainFrameId !== frame.id) {
            mainFrameId = frame.id;
            const resolvedCtx = defaultContextByFrame.get(frame.id) ?? null;
            mainContextId = resolvedCtx;
            const entry = activeSessions.get(target.id);
            if (entry && entry.ws === ws) entry.mainContextId = resolvedCtx;
          }
          pendingBridgeCalls.length = 0;
        }
      }
      if (msg.method === 'Runtime.executionContextCreated') {
        const ctx = msg.params?.context as { id?: number; auxData?: { isDefault?: boolean; frameId?: string } } | undefined;
        if (ctx?.id) {
          const frameId = typeof ctx.auxData?.frameId === 'string' ? ctx.auxData.frameId : '';
          const isDefault = Boolean(ctx.auxData?.isDefault);
          contextMetaById.set(ctx.id, { frameId, isDefault });
          if (isDefault && frameId) {
            defaultContextByFrame.set(frameId, ctx.id);
            if (mainFrameId && frameId === mainFrameId) {
              mainContextId = ctx.id;
              const entry = activeSessions.get(target.id);
              if (entry && entry.ws === ws) entry.mainContextId = ctx.id;
              flushPendingBridgeCalls();
            }
          }
        }
      }
      if (msg.method === 'Runtime.executionContextsCleared' || msg.method === 'Runtime.executionContextDestroyed') {
        const destroyedId = Number(msg.params?.executionContextId);
        if (msg.method === 'Runtime.executionContextsCleared' || destroyedId === mainContextId) {
          mainContextId = null;
          const entry = activeSessions.get(target.id);
          if (entry && entry.ws === ws) entry.mainContextId = null;
        }
        if (msg.method === 'Runtime.executionContextsCleared') {
          defaultContextByFrame.clear();
          contextMetaById.clear();
          pendingBridgeCalls.length = 0;
        } else if (Number.isInteger(destroyedId)) {
          contextMetaById.delete(destroyedId);
          for (const [frame, id] of defaultContextByFrame) {
            if (id === destroyedId) defaultContextByFrame.delete(frame);
          }
          for (let i = pendingBridgeCalls.length - 1; i >= 0; i--) {
            if (pendingBridgeCalls[i].ctxId === destroyedId) pendingBridgeCalls.splice(i, 1);
          }
        }
      }
      if (msg.method === 'Runtime.bindingCalled' && msg.params?.name === '__agyPrismLayer2Bridge') {
        const ctxId = Number(msg.params.executionContextId);
        if (!Number.isInteger(ctxId)) return;
        const ctxMeta = contextMetaById.get(ctxId);
        if (ctxMeta) {
          // 明确属于非默认执行世界或子 iframe 的调用立即拒绝
          if (!ctxMeta.isDefault) return;
          if (mainFrameId && ctxMeta.frameId && ctxMeta.frameId !== mainFrameId) return;
        }
        if (mainContextId === null && mainFrameId) {
          const resolved = defaultContextByFrame.get(mainFrameId);
          if (resolved !== undefined) {
            mainContextId = resolved;
            const entry = activeSessions.get(target.id);
            if (entry && entry.ws === ws) entry.mainContextId = resolved;
          }
        }
        const body: unknown = JSON.parse(String(msg.params.payload || '{}'));
        if (!body || typeof body !== 'object' || Array.isArray(body)) return;
        if ((body as Record<string, unknown>).docGen !== docGen) return;
        // 严禁在 mainContextId 尚未由权威 CDP 事件确立前让调用方抢占锁死 mainContextId；先暂存待权威核验
        if (mainContextId === null) {
          if (pendingBridgeCalls.length < 16) {
            pendingBridgeCalls.push({ ctxId, body: body as Record<string, unknown> });
          }
          return;
        }
        if (ctxId !== mainContextId) return;
        dispatchVerifiedBridge(ctxId, body as Record<string, unknown>);
      }
    } catch {
      // 忽略单条解析异常
    }
  });

  ws.addEventListener('close', removeIfCurrent);
  ws.addEventListener('error', () => {
    removeIfCurrent();
    try { ws.close(); } catch { /* 清理半开连接 */ }
  });
}

type BridgeSession = Omit<SessionListItem, 'folderId'> & {
  folderId?: string | null;
  projectKey?: string;
  updatedAtMs?: number;
  state?: RadarSessionState;
  headline?: string;
  activeSubagentCount?: number;
  thinkingActive?: boolean;
  childForkIds?: string[];
  sessionKind?: 'root' | 'fork' | 'btw' | 'subagent';
};

/** 分类仅覆盖业务字段，元数据操作时间不能覆盖真实会话时间。 */
function applyTaxonomyOverride(item: BridgeSession, override: SessionMetaOverride): void {
  if (override.folderId !== undefined) item.folderId = override.folderId;
  if (override.tags !== undefined) item.tags = [...override.tags];
  if (override.sortOrder !== undefined) item.sortOrder = override.sortOrder;
  if ('projectKey' in override && typeof override.projectKey === 'string' && !item.projectKey) item.projectKey = override.projectKey;
}

export interface Layer2BridgeDispatchContext {
  docGen: string;
  mainContextId: number;
  getCurrentDocument: () => { docGen: string; mainContextId: number | null } | undefined;
  send: (method: string, params?: Record<string, unknown>) => number;
  dataDir?: string;
  projectsDir?: string | null;
  searchService?: Pick<SessionSearchService, 'listSessions' | 'updateSessionAnnotations' | 'createConversation'> & {
    listAllSessions?: SessionSearchService['listAllSessions'];
    deleteConversation?: SessionSearchService['deleteConversation'];
  };
  analyticsService?: SqliteAnalyticsService;
  pushTelemetry?: (forceRefresh?: boolean, conversationId?: string, isNewChat?: boolean) => Promise<void>;
  onMetricsRequest?: (conversationId: string, isNewChat: boolean) => void;
}

function resolveBridgeProjectsDir(ctx: Layer2BridgeDispatchContext): string | null {
  if (ctx.projectsDir !== undefined) {
    return typeof ctx.projectsDir === 'string' && ctx.projectsDir.trim() ? ctx.projectsDir.trim() : null;
  }
  if (ctx.analyticsService && ctx.analyticsService !== analyticsService) return null;
  if (ctx.dataDir && ctx.dataDir !== dataDir) return null;
  return resolveOfficialProjectsDir();
}

/** 基于会话工作区目录构建轻量 Git 分支 / Worktree 遥测胶囊数据（纯只读文件解析，5s 缓存，零子进程） */
export function buildSessionGitContext(dirPath: string | null | undefined): {
  branch: string;
  isWorktree: boolean;
  worktreeName?: string;
  repoName: string;
  worktreePath: string;
} | null {
  if (!dirPath) return null;
  const info = resolveGitWorktreeInfo(dirPath);
  if (!info || !info.isGitRepo || !info.branch) return null;
  return {
    branch: info.branch,
    isWorktree: info.isWorktree,
    ...(info.worktreeName ? { worktreeName: info.worktreeName } : {}),
    repoName: basename(info.mainRepoPath || info.worktreePath),
    worktreePath: info.worktreePath
  };
}

/** 基于当前会话所属项目的全部工作区目录构建多仓库 / 文件夹与分支摘要（含单汇总目录一级子仓库补探） */
export function buildSessionWorkspaceGitContext(
  dirs: readonly string[] | null | undefined,
  options?: { projectName?: string }
): SessionGitContextPayload | null {
  return scanProjectWorkspaceRepos(dirs, options);
}

function bridgeWorkspaceRoots(ctx: Layer2BridgeDispatchContext, conversationId?: string): string[] {
  const analytics = ctx.analyticsService ?? analyticsService;
  const sessionDirs = typeof analytics.resolveSessionWorkspaceDirs === 'function'
    ? analytics.resolveSessionWorkspaceDirs(conversationId).dirs
    : (() => {
        const single = analytics.resolveSessionWorkspaceDir(conversationId);
        return single ? [single] : [];
      })();
  const mainRepoDirs: string[] = [];
  for (const dir of sessionDirs) {
    const wtInfo = resolveGitWorktreeInfo(dir);
    if (wtInfo?.isWorktree && wtInfo.mainRepoPath) mainRepoDirs.push(wtInfo.mainRepoPath);
  }
  const projectsDir = resolveBridgeProjectsDir(ctx);
  const localProjectDirs = projectsDir
    ? readOfficialLocalProjects(projectsDir).projects.flatMap((proj) => proj.workspacePaths)
    : [];
  const raw = [
    ...sessionDirs,
    ...mainRepoDirs,
    ...localProjectDirs,
    ...analytics.listRecentWorkspaces(12).map((item) => item.path),
    process.cwd()
  ].filter((p): p is string => Boolean(p));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of raw) {
    const norm = resolve(p);
    if (!seen.has(norm)) {
      seen.add(norm);
      out.push(p);
    }
  }
  return out;
}

function resolveRealPathWithAncestors(p: string): { realPath: string; existed: boolean } {
  const abs = resolve(p);
  try {
    return { realPath: realpathSync(abs), existed: true };
  } catch {
    // 对尚不存在的目标向上逐级解析最近已存在祖先的真实路径，既兼容 macOS /var -> /private/var 又阻断目录软链穿透
    let probe = abs;
    const tail: string[] = [];
    while (true) {
      const parent = dirname(probe);
      if (parent === probe) break;
      tail.unshift(basename(probe));
      probe = parent;
      try {
        const realBase = realpathSync(probe);
        return { realPath: join(realBase, ...tail), existed: false };
      } catch {
        // 继续向上查找最近存在祖先
      }
    }
    return { realPath: abs, existed: false };
  }
}

function isWithinAllowedRealDir(realRoot: string, realTarget: string, caseInsensitive: boolean): boolean {
  const cmpRoot = caseInsensitive ? realRoot.toLowerCase() : realRoot;
  const cmpTarget = caseInsensitive ? realTarget.toLowerCase() : realTarget;
  const rel = relative(cmpRoot, cmpTarget);
  return (
    rel === '' ||
    (rel !== '..' && !rel.startsWith(`..${sep}`) && !rel.startsWith('../') && !rel.startsWith('..\\') && !isAbsolute(rel))
  );
}

function findMatchingAllowedRoot(
  targetPath: string,
  allowedRoots: readonly string[],
  requireExisting = false
): { root: string; realRoot: string; realTarget: string } | null {
  if (!targetPath || targetPath.includes('\0')) return null;
  const targetInfo = resolveRealPathWithAncestors(targetPath);
  if (requireExisting && !targetInfo.existed) return null;
  const caseInsensitive = process.platform === 'win32' || process.platform === 'darwin';
  let best: { root: string; realRoot: string; realTarget: string } | null = null;
  for (const root of allowedRoots) {
    if (!root) continue;
    const rootInfo = resolveRealPathWithAncestors(root);
    if (isWithinAllowedRealDir(rootInfo.realPath, targetInfo.realPath, caseInsensitive)) {
      if (!best || rootInfo.realPath.length > best.realRoot.length) {
        best = { root, realRoot: rootInfo.realPath, realTarget: targetInfo.realPath };
      }
    }
  }
  return best;
}

function resolveBridgeFile(body: Record<string, unknown>, ctx: Layer2BridgeDispatchContext): { rootDir: string; relPath: string } {
  validateInput(body, { rootDir: 'string', relPath: 'string', filePath: 'string', conversationId: 'string' });
  const explicit = typeof body.rootDir === 'string' ? body.rootDir.trim() : '';
  const cid = typeof body.conversationId === 'string' && isSafeConversationId(body.conversationId.trim())
    ? body.conversationId.trim()
    : undefined;
  const allowedRoots = bridgeWorkspaceRoots(ctx, cid);
  if (explicit) {
    if (!isAbsolute(explicit) || !findMatchingAllowedRoot(explicit, allowedRoots)) {
      throw new Error('安全拦截：指定的 rootDir 超出已授权工作区范围');
    }
  }
  const rawFilePath = typeof body.filePath === 'string' ? body.filePath.trim() : '';
  if (rawFilePath && body.relPath === undefined) {
    const normalized = /^file:\/\//i.test(rawFilePath) ? normalizeLocalFilePath(rawFilePath).path : rawFilePath;
    if (!normalized || normalized.includes('\0') || normalized.startsWith('vscode-remote://') || !isAbsolute(normalized)) {
      throw new Error('filePath 必须为绝对路径');
    }
    const file = resolve(normalized);
    const matched = findMatchingAllowedRoot(file, explicit ? [explicit] : allowedRoots);
    if (!matched) {
      throw new Error('安全拦截：目标文件超出已授权工作区范围');
    }
    const relPath = relative(matched.realRoot, matched.realTarget).replace(/\\/g, '/');
    return { rootDir: matched.root, relPath };
  }
  const rootDir = explicit || allowedRoots[0] || process.cwd();
  return { rootDir, relPath: typeof body.relPath === 'string' ? body.relPath : '' };
}

function resolveAuthorizedGitRepoRoot(
  body: Record<string, unknown>,
  ctx: Layer2BridgeDispatchContext
): { repoRoot: string; conversationId?: string } {
  validateInput(body, { repoPath: 'string', conversationId: 'string' });
  const rawRepoPath = typeof body.repoPath === 'string' ? body.repoPath.trim() : '';
  if (!rawRepoPath || rawRepoPath.includes('\0') || !isAbsolute(rawRepoPath)) {
    throw new Error('repoPath 必须为有效的绝对路径');
  }
  const cid =
    typeof body.conversationId === 'string' && isSafeConversationId(body.conversationId.trim())
      ? body.conversationId.trim()
      : undefined;
  const allowedRoots = bridgeWorkspaceRoots(ctx, cid);
  if (!findMatchingAllowedRoot(rawRepoPath, allowedRoots, true)) {
    throw new Error('安全拦截：目标仓库超出已授权工作区范围');
  }
  const info = resolveGitWorktreeInfo(rawRepoPath);
  if (!info || !info.isGitRepo) {
    throw new Error('目标目录不是有效的 Git 仓库');
  }
  if (!findMatchingAllowedRoot(info.worktreePath, allowedRoots, true)) {
    throw new Error('安全拦截：所属 Git 仓库根目录超出已授权工作区范围');
  }
  return { repoRoot: info.worktreePath, conversationId: cid };
}

/** 解析并校验 open_local_file 路径：先剥离 #L 行号锚点并解析 file:// URI，校验为合法本机绝对路径（不限制工作区范围） */
export function resolveAuthorizedOpenLocalFile(
  rawFilePath: string,
  _allowedRoots?: readonly string[]
): { path: string; line?: number; col?: number } | null {
  const clean = typeof rawFilePath === 'string' ? rawFilePath.trim() : '';
  if (
    !clean ||
    clean.includes('\0') ||
    /^vscode-remote:\/\//i.test(clean) ||
    !/^(?:file:\/\/|\/|[A-Za-z]:[\\/]|\\\\)/i.test(clean)
  ) {
    return null;
  }
  const parsed = normalizeLocalFilePath(clean);
  const normalizedPath = parsed.path;
  if (
    !normalizedPath ||
    normalizedPath.includes('\0') ||
    /^vscode-remote:\/\//i.test(normalizedPath) ||
    !isAbsolute(normalizedPath)
  ) {
    return null;
  }
  return parsed;
}

/** 仅顶层当前文档可操作；异步执行结束后再次验证代次与上下文，阻止旧文档回包。 */
export async function dispatchLayer2BridgeMessage(body: Record<string, unknown>, ctx: Layer2BridgeDispatchContext): Promise<void> {
  const current = () => {
    const state = ctx.getCurrentDocument();
    return body.docGen === ctx.docGen && Number.isInteger(ctx.mainContextId)
      && state?.docGen === ctx.docGen && (state.mainContextId === null || state.mainContextId === ctx.mainContextId);
  };
  if (!current()) return;
  const storageDir = ctx.dataDir ?? dataDir;
  const sessionsService = ctx.searchService ?? searchService;
  const analytics = ctx.analyticsService ?? analyticsService;
  let taxonomyProjectLabels: Record<string, string> = {};
  const reply = (message: Record<string, unknown>) => {
    if (!current()) return;
    const payload = { ...message, docGen: ctx.docGen, ...(typeof body.requestId === 'string' ? { requestId: body.requestId } : {}) };
    ctx.send('Runtime.evaluate', { expression: 'window.__agyPrismLayer2RunAction?.(' + JSON.stringify(payload) + ')', contextId: ctx.mainContextId, silent: true });
  };
  const fetchOfficialSessions = async (includeArchived: boolean): Promise<SessionListItem[]> => {
    if (typeof sessionsService.listAllSessions === 'function') {
      return sessionsService.listAllSessions({ includeArchived }).catch(() => []);
    }
    return sessionsService.listSessions({ includeArchived, pageSize: 100 }).catch(() => []);
  };
  const toast = (message: string) => reply({ type: 'toast', message });
  try {
    switch (body.type) {
      case 'file_quicklook': {
        validateInput(body, { startLine: 'number', endLine: 'number', mode: 'string', includeDiff: 'boolean', compareWithMain: 'boolean', conversationId: 'string' });
        if (body.mode !== undefined && !['source', 'rendered', 'table', 'image', 'diff', 'locked'].includes(String(body.mode))) throw new Error('快览 mode 无效');
        const { rootDir, relPath } = resolveBridgeFile(body, ctx);
        const payload = await buildFileQuickLook(rootDir, relPath, { startLine: body.startLine as number | undefined,
          endLine: body.endLine as number | undefined, mode: body.mode as FileQuickLookMode | undefined,
          includeDiff: body.includeDiff as boolean | undefined, compareWithMain: body.compareWithMain === true });
        reply({ type: 'file_quicklook_result', payload }); return;
      }
      case 'session_taxonomy': {
        const summaries = analytics.readSummariesMap();
        const taxonomy = loadTaxonomyStore(storageDir);
        const projectsDir = resolveBridgeProjectsDir(ctx);
        const localProjectScan = projectsDir ? readOfficialLocalProjects(projectsDir) : { available: false, projects: [] };
        const beforeIndex = collectProjectIdentityIndex(summaries, [], taxonomy, localProjectScan.projects);
        taxonomyProjectLabels = beforeIndex.projectLabels;
        const normalizedArgs = normalizeTaxonomyProjectArgs(body, taxonomy, beforeIndex, summaries);
        const equivalentProjectKeys = collectEquivalentProjectKeysForAction(normalizedArgs, taxonomy, beforeIndex);
        const data = await controlTaxonomy(storageDir, normalizedArgs, sessionsService, { equivalentProjectKeys });
        const store = data.store as SessionTaxonomyStore;
        const sessions: BridgeSession[] = data.action === 'get'
          ? (await fetchOfficialSessions(true)).map((item) => ({ ...item })) : [];
        for (const item of sessions) {
          if (Object.hasOwn(store.sessions, item.conversationId)) applyTaxonomyOverride(item, store.sessions[item.conversationId]);
          else if (item.conversationGroupId !== undefined) item.folderId = item.conversationGroupId;
          const realUpdatedAtMs = item.lastModifiedMs || summaries.get(item.conversationId)?.lastModifiedMs || 0;
          if (realUpdatedAtMs > 0) item.updatedAtMs = realUpdatedAtMs;
        }
        const afterIndex = collectProjectIdentityIndex(summaries, sessions, store, localProjectScan.projects);
        taxonomyProjectLabels = afterIndex.projectLabels;
        if (data.action === 'get') data.sessions = sessions;
        data.projectLabels = afterIndex.projectLabels;
        data.projectAliases = afterIndex.projectAliases;
        if (localProjectScan.available) data.hostProjects = localProjectScan.projects.map((p) => p.id);
        reply({ type: 'session_taxonomy_result', data }); return;
      }
      case 'generate_folder_prompt': {
        validateInput(body, { folderId: 'string', conversationIds: 'strings' }, ['folderId']);
        const uiLocale = resolvePluginUiLocale();
        const summaries = analytics.readSummariesMap();
        const result = await generateFolderPromptFromSessions({
          folderId: (body.folderId as string).trim(),
          dataDir: storageDir,
          summariesByCid: summaries,
          candidateConversationIds: Array.isArray(body.conversationIds) ? (body.conversationIds as string[]) : undefined,
          locale: uiLocale
        });
        reply({ type: 'generate_folder_prompt_result', ...result });
        return;
      }
      case 'list_switcher_sessions': {
        validateInput(body, {
          includeArchived: 'boolean',
          rootDir: 'string',
          relDir: 'string',
          filter: 'string',
          maxFiles: 'number',
          skipFiles: 'boolean',
          activeConversationId: 'string'
        });
        const official = await fetchOfficialSessions(body.includeArchived === true);
        const taxonomy = loadTaxonomyStore(storageDir);
        const latestSettings = loadSettings(storageDir);
        const activeCid = typeof body.activeConversationId === 'string' ? body.activeConversationId.trim() : '';
        const summaries = analytics.readSummariesMap();
        const runStateByCid = new Map<string, ConversationRunState>();
        const extraConversationIds: string[] = [];
        for (const item of official) {
          if (item.runState) runStateByCid.set(item.conversationId, item.runState);
          if (item.runState === 'RUN_STATE_RUNNING') extraConversationIds.push(item.conversationId);
        }
        // 为活跃/疑似运行中的子代理并发补查官方 GetConversation runState，杜绝主会话等子代理时误判为未读
        await enrichActiveSubagentRunStates(summaries, runStateByCid, { maxCandidates: 12 });
        const uiLocale = resolvePluginUiLocale();
        const radar = scanRadarSnapshot(analytics, {
          dataDir: storageDir,
          stalledThresholdSec: latestSettings.notifications.stalledThresholdSec,
          limit: 100,
          locale: uiLocale,
          ...(runStateByCid.size ? { runStateByCid } : {}),
          ...(extraConversationIds.length ? { extraConversationIds } : {})
        });
        const radarByCid = new Map(radar.items.map((entry) => [entry.conversationId, entry]));
        if (activeCid && isSafeConversationId(activeCid)) {
          const activeRadarItem = radarByCid.get(activeCid);
          // 仅当当前正在查看的会话处于完成未读态时自动标记为已读，绝不误改 running/waiting_input 等活跃状态。
          if (activeRadarItem && activeRadarItem.state === 'unread_done') {
            const activeMetrics = analytics.getActiveSessionMetrics(activeCid, { strict: true, preloadedSummaries: summaries });
            const resolvedStepCount = (activeMetrics?.stepCount ?? 0) > 0 ? activeMetrics!.stepCount : summaries.get(activeCid)?.stepCount;
            acknowledgeRadarSession(
              storageDir,
              activeCid,
              Math.max(Date.now(), activeRadarItem.updatedAtMs),
              resolvedStepCount
            );
            activeRadarItem.state = 'idle';
            radar.counts.unreadDone = Math.max(0, radar.counts.unreadDone - 1);
          }
        }
        const byId = new Map<string, BridgeSession>(official.map((item) => [item.conversationId, { ...item }]));
        // 官方暂不可用时用本地摘要与雷达保留导航入口，不把空列表当异常。
        if (!official.length) {
          for (const item of summaries.values()) byId.set(item.conversationId, {
            conversationId: item.conversationId, title: item.title, lastModifiedMs: item.lastModifiedMs,
            stepCount: item.stepCount, preview: '', workspace: item.projectLabel || item.projectId || '',
            isSubagent: Boolean(item.parentConversationId), pinned: false, starred: false, archived: false
          });
          for (const item of radar.items) if (!byId.has(item.conversationId)) byId.set(item.conversationId, {
            conversationId: item.conversationId, title: item.title, preview: item.headline,
            lastModifiedMs: item.updatedAtMs, stepCount: 0, workspace: item.workspaceLabel || '', isSubagent: item.isSubagent,
            pinned: false, starred: false, archived: false
          });
        }
        // 反查父会话 -> 子分支列表（涵盖 Fork 与 /btw 旁白分支），并按配置为尚未手工归类的新建 Fork 自动继承父会话分区与标签
        const btwParents = typeof analytics.readBtwParentsMap === 'function' ? analytics.readBtwParentsMap() : new Map<string, string>();
        const childForksByParent = new Map<string, string[]>();
        for (const s of summaries.values()) {
          const parentId = s.forkedFromConversationId || btwParents.get(s.conversationId);
          if (parentId) {
            const list = childForksByParent.get(parentId) ?? [];
            if (!list.includes(s.conversationId)) list.push(s.conversationId);
            childForksByParent.set(parentId, list);
          }
        }
        for (const [btwCid, btwParent] of btwParents.entries()) {
          if (!btwParent) continue;
          const list = childForksByParent.get(btwParent) ?? [];
          if (!list.includes(btwCid)) list.push(btwCid);
          childForksByParent.set(btwParent, list);
        }
        let workingTaxonomy = taxonomy;
        let inheritedTaxonomyDirty = false;
        const allowForkInherit = latestSettings.workspaceUx.forkInheritTaxonomy !== false;
        if (allowForkInherit) {
          const resolveParentOrigin = (cid: string): { folderId?: string | null; tags?: string[] } | null => {
            let cursor = summaries.get(cid)?.forkedFromConversationId;
            const visited = new Set<string>([cid]);
            let depth = 0;
            while (cursor && !visited.has(cursor) && depth < 6) {
              visited.add(cursor);
              depth += 1;
              const parentOverride = Object.hasOwn(workingTaxonomy.sessions, cursor) ? workingTaxonomy.sessions[cursor] : undefined;
              const parentOfficial = byId.get(cursor);
              const folderId = parentOverride && Object.hasOwn(parentOverride, 'folderId')
                ? parentOverride.folderId
                : parentOfficial?.conversationGroupId;
              const tags = parentOverride?.tags?.length
                ? parentOverride.tags
                : parentOfficial?.tags?.length
                  ? parentOfficial.tags
                  : undefined;
              if (folderId || (tags && tags.length > 0)) {
                return { ...(folderId ? { folderId } : {}), ...(tags ? { tags: [...tags] } : {}) };
              }
              cursor = summaries.get(cursor)?.forkedFromConversationId;
            }
            return null;
          };
          for (const [cid, item] of byId) {
            if (Object.hasOwn(workingTaxonomy.sessions, cid) || item.conversationGroupId) continue;
            const summaryMeta = summaries.get(cid);
            if (!summaryMeta?.forkedFromConversationId) continue;
            const inherited = resolveParentOrigin(cid);
            if (!inherited) continue;
            workingTaxonomy = assignSessionTaxonomy(workingTaxonomy, cid, {
              ...(inherited.folderId !== undefined ? { folderId: inherited.folderId } : {}),
              ...(inherited.tags ? { tags: inherited.tags } : {})
            }).store;
            inheritedTaxonomyDirty = true;
          }
          if (inheritedTaxonomyDirty) {
            try {
              saveTaxonomyStore(storageDir, workingTaxonomy);
            } catch {
              // 继承落盘失败不影响只读展示
            }
          }
        }
        for (const [cid, item] of byId) {
          const radarItem = radarByCid.get(cid);
          const officialMs = item.lastModifiedMs || summaries.get(cid)?.lastModifiedMs || 0;
          const isLiveRadarState = Boolean(
            radarItem &&
              (radarItem.state === 'running' ||
                radarItem.state === 'waiting_input' ||
                radarItem.state === 'waiting_approval' ||
                radarItem.state === 'stalled')
          );
          // 非活跃老会话严格采用官方/摘要真实对话时间，仅在缺失官方时间或实时活跃态出现更新进度时采纳雷达时间。
          const realUpdatedAtMs =
            radarItem && (officialMs <= 0 || (isLiveRadarState && radarItem.updatedAtMs > officialMs))
              ? radarItem.updatedAtMs
              : officialMs;
          if (radarItem) Object.assign(item, {
            state: radarItem.state,
            headline: radarItem.headline,
            updatedAtMs: realUpdatedAtMs,
            contextUsagePercent: radarItem.contextUsagePercent,
            ...(radarItem.activeSubagentCount ? { activeSubagentCount: radarItem.activeSubagentCount } : {}),
            ...(radarItem.thinkingActive ? { thinkingActive: true } : {})
          });
          else {
            if (item.runState === 'RUN_STATE_RUNNING') item.state = 'running';
            if (realUpdatedAtMs > 0) item.updatedAtMs = realUpdatedAtMs;
          }
          if (Object.hasOwn(workingTaxonomy.sessions, cid)) applyTaxonomyOverride(item, workingTaxonomy.sessions[cid]);
          else if (item.conversationGroupId !== undefined) item.folderId = item.conversationGroupId;
          const summaryMeta = summaries.get(cid);
          const btwParentId = btwParents.get(cid);
          if (summaryMeta) {
            if (summaryMeta.worktreePath) item.worktreePath = summaryMeta.worktreePath;
            if (summaryMeta.worktreeBranch) item.worktreeBranch = summaryMeta.worktreeBranch;
            if (summaryMeta.mainRepoPath) item.mainRepoPath = summaryMeta.mainRepoPath;
            if (summaryMeta.forkedFromConversationId) {
              item.forkedFromConversationId = summaryMeta.forkedFromConversationId;
              item.sessionKind = 'fork';
              const forkRec = typeof analytics.getConversationForkRecord === 'function'
                ? analytics.getConversationForkRecord(cid)
                : null;
              if (forkRec) {
                if (forkRec.sessionKind === 'btw') item.sessionKind = 'btw';
                if (forkRec.forkStepIndex !== null) item.forkStepIndex = forkRec.forkStepIndex;
                if (forkRec.worktreeId) item.worktreeId = forkRec.worktreeId;
              }
            }
          }
          if (btwParentId && !item.forkedFromConversationId) {
            item.forkedFromConversationId = btwParentId;
            item.sessionKind = 'btw';
          }
          const childForks = childForksByParent.get(cid);
          if (childForks?.length) item.childForkIds = childForks;
        }
        const allSessions = [...byId.values()];
        const projectsDir = resolveBridgeProjectsDir(ctx);
        const localProjectScan = projectsDir ? readOfficialLocalProjects(projectsDir) : { available: false, projects: [] };
        const projectIdentity = collectProjectIdentityIndex(summaries, allSessions, workingTaxonomy, localProjectScan.projects);
        const projectLabels = projectIdentity.projectLabels;
        const projectAliases = projectIdentity.projectAliases;
        const hostProjects = localProjectScan.available ? localProjectScan.projects.map((p) => p.id) : undefined;
        const allowedRoots = bridgeWorkspaceRoots(ctx, activeCid);
        const rawExplicitRoot = typeof body.rootDir === 'string' && body.rootDir.trim() ? body.rootDir.trim() : '';
        const rootDir = rawExplicitRoot || allowedRoots[0] || process.cwd();
        const rootDirAuthorized = !rawExplicitRoot || Boolean(findMatchingAllowedRoot(rawExplicitRoot, allowedRoots));
        const normalizedRootDir = normalizeWorkspacePathKey(rootDir);
        const resolvedRootDir = resolve(rootDir);
        // 同目录可关联多个项目，先取当前列表内的会话，再按时间选择最近项目，避免误选旧摘要。
        const rootSummary = [...summaries.values()]
          .filter((item) =>
            item.workspacePaths?.some((path) =>
              normalizedRootDir
                ? normalizeWorkspacePathKey(path) === normalizedRootDir
                : resolve(path) === resolvedRootDir
            )
          )
          .sort((a, b) => Number(byId.has(b.conversationId)) - Number(byId.has(a.conversationId)) || b.lastModifiedMs - a.lastModifiedMs)[0];
        const rootLocalProjects = localProjectScan.projects.filter((proj) =>
          proj.workspacePaths.some((path) =>
            normalizedRootDir
              ? normalizeWorkspacePathKey(path) === normalizedRootDir
              : resolve(path) === resolvedRootDir
          )
        );
        const uniqueRootLocalProject = rootLocalProjects.length === 1 ? rootLocalProjects[0] : undefined;
        const projectKeys = [...new Set(allSessions.map((item) => String(item.projectKey || '')).filter(Boolean))];
        const latestActive = allSessions.filter((item) => !item.isSubagent && !item.archived && item.projectKey)
          .sort((a, b) => b.lastModifiedMs - a.lastModifiedMs)[0];
        const activeProject = (rootSummary && (byId.get(rootSummary.conversationId)?.projectKey || rootSummary.projectId?.trim() || rootSummary.projectLabel))
          || uniqueRootLocalProject?.id
          || (projectKeys.length === 1 ? projectKeys[0] : latestActive?.projectKey)
          || (hostProjects?.length === 1 ? hostProjects[0] : rootDir);
        // 纯会话刷新跳过同步磁盘遍历；未在已授权工作区范围内的外部 rootDir 禁止枚举文件系统。
        const hasRelDir = typeof body.relDir === 'string' && body.relDir.trim().length > 0;
        const hasFilter = typeof body.filter === 'string' && body.filter.trim().length > 0;
        const skipFiles = !rootDirAuthorized || (body.skipFiles === true && !hasRelDir && !hasFilter);
        const fileTree = skipFiles
          ? null
          : listWorkspaceTree(rootDir, body.relDir as string || '', {
              filter: body.filter as string | undefined,
              maxEntries: body.maxFiles as number | undefined
            });
        reply({ type: 'switcher_sessions_result', data: { ok: true, sessions: allSessions.filter((item) => !item.isSubagent && (body.includeArchived === true || !item.archived)),
          taxonomy: workingTaxonomy, activeProject, projectLabels, projectAliases,
          ...(hostProjects !== undefined ? { hostProjects } : {}),
          rootDir, ...(fileTree ? { files: fileTree.entries, fileTree } : {}),
          radarCounts: radar.counts, generatedAtMs: Date.now() } }); return;
      }
      case 'ack_radar_session': {
        validateInput(body, { conversationId: 'string', updatedAtMs: 'number' }, ['conversationId']);
        const cid = (body.conversationId as string).trim();
        if (!isSafeConversationId(cid)) throw new Error('conversationId 无效');
        const ackTs = typeof body.updatedAtMs === 'number' && Number.isFinite(body.updatedAtMs) && body.updatedAtMs > 0
          ? body.updatedAtMs
          : Date.now();
        const summaries = analytics.readSummariesMap();
        const activeMetrics = analytics.getActiveSessionMetrics(cid, { strict: true, preloadedSummaries: summaries });
        const stepCount = (activeMetrics?.stepCount ?? 0) > 0 ? activeMetrics!.stepCount : summaries.get(cid)?.stepCount;
        acknowledgeRadarSession(storageDir, cid, ackTs, stepCount);
        reply({ type: 'ack_radar_session_result', ok: true, conversationId: cid });
        return;
      }
      case 'add_antigravity_ignore': {
        validateInput(body, { entry: 'string' });
        const uiLocale = resolvePluginUiLocale();
        const { rootDir, relPath } = resolveBridgeFile(body, ctx);
        const entry = typeof body.entry === 'string' ? body.entry : relPath;
        const result = appendAntigravityIgnoreEntry(rootDir, entry);
        toast(result.ok ? pickLocaleText(uiLocale, '已添加到 .antigravityignore', 'Added to .antigravityignore') : pickLocaleText(uiLocale, '添加忽略规则失败', 'Failed to add ignore rule'));
        reply({ type: 'add_antigravity_ignore_result', result }); return;
      }
      case 'quote_session_summary': {
        validateInput(body, { conversationId: 'string', title: 'string', maxChars: 'number' }, ['conversationId']);
        const uiLocale = resolvePluginUiLocale();
        const cid = body.conversationId as string;
        if (!isSafeConversationId(cid)) throw new Error('conversationId 无效');
        const workspaceDir = analytics.resolveSessionWorkspaceDir(cid) || analytics.listRecentWorkspaces(1)[0]?.path || process.cwd();
        const handoff = await buildSmartHandoff(cid, { title: body.title as string | undefined, workspaceDir, locale: uiLocale });
        if (!handoff.ok) { reply({ type: 'quote_session_summary_result', ok: false, error: handoff.error || pickLocaleText(uiLocale, '未找到会话摘要', 'Session summary not found') }); return; }
        const maxChars = Math.min(1200, Math.max(200, typeof body.maxChars === 'number' ? Math.floor(body.maxChars) : 1200));
        const content = redactSecrets(handoff.prompt).slice(0, maxChars).replace(/[\uD800-\uDBFF]$/, '');
        const chip: QuoteChipItem = { id: randomUUID(), kind: 'session_summary', label: redactSecrets(String(body.title || pickLocaleText(uiLocale, '会话摘要', 'Session Summary'))).slice(0, 80),
          conversationId: cid, content, estTokens: Math.ceil(content.length / 3), createdAtMs: Date.now() };
        reply({ type: 'quote_session_summary_result', ok: true, chip }); return;
      }
      case 'session_action': {
        validateInput(body, { conversationId: 'string', title: 'string', pinned: 'boolean', starred: 'boolean', archived: 'boolean', tags: 'strings', conversationGroupId: 'string' }, ['conversationId']);
        const uiLocale = resolvePluginUiLocale();
        const res = await sessionsService.updateSessionAnnotations(body.conversationId as string, {
          title: body.title as string | undefined, pinned: body.pinned as boolean | undefined, starred: body.starred as boolean | undefined,
          archived: body.archived as boolean | undefined, tags: body.tags as string[] | undefined, conversationGroupId: body.conversationGroupId as string | undefined
        });
        if (res.ok && body.archived === true) {
          const cid = (body.conversationId as string).trim();
          removeRecentEmptyConversations(storageDir, [cid]);
          markArchivedOrDiscardedConversations(storageDir, [cid]);
        }
        if (!res.ok) toast(pickLocaleText(uiLocale, '会话操作失败：{err}', 'Session action failed: {err}', undefined, { err: res.error || pickLocaleText(uiLocale, '未知错误', 'Unknown error') }));
        if (body.requestId !== undefined) reply({ type: 'session_action_result', ok: res.ok, ...(res.error ? { error: res.error } : {}) });
        return;
      }
      case 'delete_conversations': {
        validateInput(body, { conversationIds: 'strings' }, ['conversationIds']);
        const uiLocale = resolvePluginUiLocale();
        const rawIds = Array.isArray(body.conversationIds) ? (body.conversationIds as string[]) : [];
        const validIds = [...new Set(rawIds.map((id) => id.trim()).filter((id) => isSafeConversationId(id)))];
        if (!validIds.length) {
          reply({ type: 'delete_conversations_result', ok: false, deletedIds: [], failedIds: [], error: pickLocaleText(uiLocale, '未提供有效会话 ID', 'No valid conversation IDs provided') });
          return;
        }
        const deleteFn = typeof sessionsService.deleteConversation === 'function'
          ? (cid: string) => sessionsService.deleteConversation!(cid)
          : null;
        if (!deleteFn) {
          reply({ type: 'delete_conversations_result', ok: false, deletedIds: [], failedIds: validIds, error: pickLocaleText(uiLocale, '当前会话服务不支持永久删除', 'Permanent delete is unavailable in current session service') });
          return;
        }
        const deletedIds: string[] = [];
        const archivedIds: string[] = [];
        const failedIds: string[] = [];
        let permissionDenied = false;
        let lastError = '';
        for (const cid of validIds) {
          try {
            const res = await deleteFn(cid);
            if (res.ok) {
              deletedIds.push(cid);
            } else {
              const errText = res.error || '';
              const denied =
                Boolean((res as { permissionDenied?: boolean }).permissionDenied) ||
                isDeletePermissionDenied(undefined, errText);
              if (denied) {
                permissionDenied = true;
                // CLI v1.5.27+ 安全策略禁止插件 Sidecar 调用永久删除时，优雅降级为归档会话并清空官方分组而非强行绕过
                if (typeof sessionsService.updateSessionAnnotations === 'function') {
                  try {
                    const archRes = await sessionsService.updateSessionAnnotations(cid, {
                      archived: true,
                      conversationGroupId: ''
                    });
                    if (archRes.ok) {
                      archivedIds.push(cid);
                      continue;
                    }
                  } catch {
                    // 归档同样不可用则走失败提示
                  }
                }
              }
              failedIds.push(cid);
              lastError = errText || lastError;
            }
          } catch (err) {
            failedIds.push(cid);
            lastError = redactSecrets(err instanceof Error ? err.message : String(err));
          }
        }
        const cleanedIds = [...deletedIds, ...archivedIds];
        let updatedStore: SessionTaxonomyStore | undefined;
        if (cleanedIds.length > 0) {
          removeRecentEmptyConversations(storageDir, cleanedIds);
          markArchivedOrDiscardedConversations(storageDir, cleanedIds);
          const latestStore = loadTaxonomyStore(storageDir);
          const cleaned = removeSessionTaxonomy(latestStore, cleanedIds);
          if (cleaned.store !== latestStore) {
            saveTaxonomyStore(storageDir, cleaned.store);
          }
          updatedStore = cleaned.store;
        }
        // 删除/归档结果的 Toast 统一交由前端 deleteConversations 按组合状态单条提示，杜绝双弹或互相覆盖
        const ok = cleanedIds.length > 0 && failedIds.length === 0;
        reply({
          type: 'delete_conversations_result',
          ok,
          deletedIds,
          ...(archivedIds.length > 0 ? { archivedIds } : {}),
          failedIds,
          ...(permissionDenied ? { permissionDenied: true } : {}),
          ...(updatedStore ? { store: updatedStore } : {}),
          ...(lastError && !ok ? { error: lastError } : {})
        });
        return;
      }
      case 'create_conversation': {
        validateInput(body, { projectId: 'string', projectKey: 'string', folderId: 'nullableString', title: 'string', initialPrompt: 'string', workspaceUri: 'string', activeConversationId: 'string' });
        const uiLocale = resolvePluginUiLocale();
        const rawProjectId = typeof body.projectId === 'string' ? body.projectId.trim() : '';
        const rawProjectKey = typeof body.projectKey === 'string' ? body.projectKey.trim() : '';
        const rawFolderId = typeof body.folderId === 'string' ? body.folderId.trim() : '';
        const activeConversationId = typeof body.activeConversationId === 'string' ? body.activeConversationId.trim() : '';
        const cleanTitle = typeof body.title === 'string' ? body.title.trim() : '';
        const cleanPrompt = typeof body.initialPrompt === 'string' ? body.initialPrompt.trim() : '';
        const store = loadTaxonomyStore(storageDir);
        const targetFolder = rawFolderId ? store.folders.find((item) => item.id === rawFolderId) : undefined;
        const summariesMap = analytics.readSummariesMap();
        const summaries = [...summariesMap.values()];
        const projectsDir = resolveBridgeProjectsDir(ctx);
        const localProjects = projectsDir ? readOfficialLocalProjects(projectsDir).projects : [];
        const projectIndex = collectProjectIdentityIndex(summariesMap, [], store, localProjects);
        const uniqueIdByLabel = new Map<string, string | null>();
        for (const [pid, label] of Object.entries(projectIndex.projectLabels)) {
          const normPid = normalizeUuidProjectKey(pid);
          if (!UUID_PROJECT_KEY_RE.test(normPid)) continue;
          const labelKey = label.trim().toLocaleLowerCase();
          if (!labelKey) continue;
          const prev = uniqueIdByLabel.get(labelKey);
          if (prev === undefined) uniqueIdByLabel.set(labelKey, normPid);
          else if (prev !== normPid) uniqueIdByLabel.set(labelKey, null);
        }
        const lookupOfficialProjectId = (candidate: string): string => {
          const clean = normalizeUuidProjectKey(candidate);
          if (!clean || clean === '__unassigned__') return '';
          if (UUID_PROJECT_KEY_RE.test(clean)) return clean;
          const byExactSummaryId = summaries.find((item) => normalizeUuidProjectKey(item.projectId || '') === clean);
          if (byExactSummaryId?.projectId) return normalizeUuidProjectKey(byExactSummaryId.projectId);
          const byPath = resolveUniqueProjectUuidForPath(clean, projectIndex);
          if (byPath) return byPath;
          const byUniqueLabel = uniqueIdByLabel.get(clean.toLocaleLowerCase());
          if (byUniqueLabel) return byUniqueLabel;
          return !/[\\/]/.test(clean) ? clean : '';
        };
        const explicitOfficialProjectId = lookupOfficialProjectId(rawProjectId) || lookupOfficialProjectId(rawProjectKey);
        const folderOfficialProjectId = targetFolder ? lookupOfficialProjectId(targetFolder.projectKey) : '';
        if (targetFolder && explicitOfficialProjectId && folderOfficialProjectId && explicitOfficialProjectId !== folderOfficialProjectId) {
          const msg = pickLocaleText(uiLocale, '目标分区不属于当前项目，已阻止跨项目创建会话', 'Target folder belongs to another project; cross-project creation blocked.');
          toast(msg);
          reply({ type: 'create_conversation_result', ok: false, error: msg });
          return;
        }
        const resolvedProjectId = folderOfficialProjectId || explicitOfficialProjectId;
        // 1. 同作用域已有空白会话：直接复用切换
        // 2. 同项目其他分区刚创建且零输入的空白会话：原地迁移到目标分区（彻底消除空壳残留与跨分区发消息错位）
        // 3. 跨项目且前一个活跃会话是刚创建的零输入空壳：自动清理旧空壳预绑定后再建新会话
        if (!cleanPrompt && !cleanTitle) {
          const reusableCid = findReusableEmptyConversation(storageDir, summariesMap, store, {
            resolvedProjectId,
            rawProjectKey,
            folderId: targetFolder?.id ?? null,
            targetFolderProjectKey: targetFolder?.projectKey ?? ''
          });
          if (reusableCid) {
            reply({
              type: 'create_conversation_result',
              ok: true,
              reused: true,
              conversationId: reusableCid,
              ...(targetFolder ? { folderId: targetFolder.id, store } : {})
            });
            return;
          }
          const relocatable = findRelocatableBlankConversation(storageDir, summariesMap, store, {
            activeConversationId,
            resolvedProjectId,
            rawProjectKey,
            targetFolderId: targetFolder?.id ?? null,
            targetFolderProjectKey: targetFolder?.projectKey ?? ''
          });
          if (relocatable?.sameProject) {
            const latestStore = loadTaxonomyStore(storageDir);
            const latestFolder = targetFolder ? latestStore.folders.find((item) => item.id === targetFolder.id) : undefined;
            const assigned = assignSessionTaxonomy(latestStore, relocatable.conversationId, {
              folderId: latestFolder ? latestFolder.id : null,
              projectKey: latestFolder?.projectKey || resolvedProjectId || rawProjectKey || undefined
            });
            saveTaxonomyStore(storageDir, assigned.store);
            recordRecentEmptyConversation(storageDir, {
              conversationId: relocatable.conversationId,
              projectId: resolvedProjectId,
              projectKey: latestFolder?.projectKey || rawProjectKey,
              folderId: latestFolder ? latestFolder.id : null,
              createdAtMs: Date.now()
            });
            let syncWarning: string | undefined;
            try {
              const sync = await sessionsService.updateSessionAnnotations(
                relocatable.conversationId,
                buildOfficialSyncAnnotations(relocatable.conversationId, assigned.store)
              );
              if (!sync.ok) syncWarning = redactSecrets(sync.error || pickLocaleText(uiLocale, '官方分组同步失败', 'Official group sync failed'));
            } catch (err) {
              syncWarning = redactSecrets(err instanceof Error ? err.message : String(err));
            }
            reply({
              type: 'create_conversation_result',
              ok: true,
              reused: true,
              relocated: true,
              conversationId: relocatable.conversationId,
              folderId: latestFolder ? latestFolder.id : null,
              store: assigned.store,
              ...(syncWarning ? { syncWarning } : {})
            });
            return;
          }
          if (relocatable && !relocatable.sameProject && relocatable.canDiscardOnProjectSwitch) {
            // 跨项目切换时仅清理 Prism 15 秒内刚创建且无用户手工资产的临时空壳；
            // 遵守 CLI v1.5.27+ Sidecar 安全边界，改为归档空壳、清空官方分组并加入废弃排除集防复活复用
            removeRecentEmptyConversations(storageDir, [relocatable.conversationId]);
            markArchivedOrDiscardedConversations(storageDir, [relocatable.conversationId]);
            const latestStore = loadTaxonomyStore(storageDir);
            const cleaned = removeSessionTaxonomy(latestStore, [relocatable.conversationId]);
            if (cleaned.store !== latestStore) saveTaxonomyStore(storageDir, cleaned.store);
            if (typeof sessionsService.updateSessionAnnotations === 'function') {
              try {
                await sessionsService.updateSessionAnnotations(relocatable.conversationId, {
                  archived: true,
                  conversationGroupId: ''
                });
              } catch {
                // 归档失败不阻断新项目创建会话
              }
            }
          }
        }
        // 为目标项目解析精确工作区路径（涵盖 0 会话新建项目的官方目录），避免跨项目新建会话沿用旧项目 workspaceUri
        const matchedLocalProject = resolvedProjectId
          ? localProjects.find((item) => item.id === resolvedProjectId)
          : undefined;
        const summaryWorkspaceUri = summaries
          .filter((item) => resolvedProjectId && normalizeUuidProjectKey(item.projectId || '') === resolvedProjectId && item.workspacePaths?.[0])
          .sort((a, b) => b.lastModifiedMs - a.lastModifiedMs)[0]?.workspacePaths?.[0];
        const targetWorkspaceUri =
          summaryWorkspaceUri
          || matchedLocalProject?.workspacePaths?.[0]
          || (matchedLocalProject ? undefined : (body.workspaceUri as string | undefined));
        const result = await sessionsService.createConversation({
          ...(resolvedProjectId ? { projectId: resolvedProjectId } : {}),
          title: body.title as string | undefined,
          initialPrompt: body.initialPrompt as string | undefined,
          workspaceUri: targetWorkspaceUri
        });
        if (!result.ok) {
          toast(pickLocaleText(uiLocale, '创建会话失败：{err}', 'Failed to create session: {err}', undefined, { err: result.error || pickLocaleText(uiLocale, '未知错误', 'Unknown error') }));
          reply({ type: 'create_conversation_result', ...result });
          return;
        }
        let updatedStore: SessionTaxonomyStore | undefined;
        let syncWarning: string | undefined;
        let assignedFolderId: string | undefined;
        if (targetFolder && result.conversationId && isSafeConversationId(result.conversationId)) {
          // 异步网络创建会话结束后重读最新磁盘快照并复核目录存在性，防止陈旧快照覆盖并发修改或复活已删目录
          const latestStore = loadTaxonomyStore(storageDir);
          const latestFolder = latestStore.folders.find((item) => item.id === targetFolder.id);
          if (latestFolder) {
            const assigned = assignSessionTaxonomy(latestStore, result.conversationId, {
              folderId: latestFolder.id,
              projectKey: latestFolder.projectKey
            });
            saveTaxonomyStore(storageDir, assigned.store);
            updatedStore = assigned.store;
            assignedFolderId = latestFolder.id;
            try {
              const sync = await sessionsService.updateSessionAnnotations(
                result.conversationId,
                buildOfficialSyncAnnotations(result.conversationId, assigned.store)
              );
              if (!sync.ok) syncWarning = redactSecrets(sync.error || pickLocaleText(uiLocale, '官方分组同步失败', 'Official group sync failed'));
            } catch (err) {
              syncWarning = redactSecrets(err instanceof Error ? err.message : String(err));
            }
          }
        }
        if (current() && !cleanPrompt && !cleanTitle && result.conversationId && isSafeConversationId(result.conversationId)) {
          recordRecentEmptyConversation(storageDir, {
            conversationId: result.conversationId,
            projectId: resolvedProjectId,
            projectKey: targetFolder?.projectKey || rawProjectKey,
            folderId: assignedFolderId ?? null,
            createdAtMs: Date.now()
          });
        }
        reply({
          type: 'create_conversation_result',
          ...result,
          ...(assignedFolderId ? { folderId: assignedFolderId } : {}),
          ...(updatedStore ? { store: updatedStore } : {}),
          ...(syncWarning ? { syncWarning } : {})
        });
        return;
      }
      case 'update_inline_bar_items': {
        const uiLocale = resolvePluginUiLocale();
        const rawItems =
          body.items && typeof body.items === 'object' && !Array.isArray(body.items)
            ? (body.items as Record<string, unknown>)
            : null;
        if (!rawItems) {
          throw new Error(pickLocaleText(uiLocale, '无效的底栏配置参数', 'Invalid inline bar items payload'));
        }
        const cur = loadSettings(storageDir).layer2Cdp.inlineBarItems;
        const nextItems: InlineBarItemsSettings = {
          context: typeof rawItems.context === 'boolean' ? rawItems.context : cur.context,
          speed: typeof rawItems.speed === 'boolean' ? rawItems.speed : cur.speed,
          tokens: typeof rawItems.tokens === 'boolean' ? rawItems.tokens : cur.tokens,
          task: typeof rawItems.task === 'boolean' ? rawItems.task : cur.task,
          repos: typeof rawItems.repos === 'boolean' ? rawItems.repos : cur.repos
        };
        if (!nextItems.context && !nextItems.speed && !nextItems.tokens && !nextItems.task && !nextItems.repos) {
          const msg = pickLocaleText(
            uiLocale,
            '至少保留 1 项显示；如需隐藏整条底栏请关闭「对话统计胶囊」总开关',
            'Keep at least 1 item visible; disable "Chat telemetry pills" in Settings to hide the whole bar'
          );
          reply({ type: 'inline_bar_items_result', ok: false, error: msg, inlineBarItems: cur });
          toast(msg);
          return;
        }
        const saved = saveSettings(storageDir, {
          layer2Cdp: {
            inlineBarItems: nextItems,
            taskProgress: nextItems.task
          }
        });
        reply({ type: 'inline_bar_items_result', ok: true, inlineBarItems: saved.layer2Cdp.inlineBarItems });
        if (storageDir === dataDir) {
          syncSettings();
        }
        return;
      }
      case 'git_list_branches': {
        const { repoRoot } = resolveAuthorizedGitRepoRoot(body, ctx);
        const result = await listGitBranches(repoRoot);
        reply({ type: 'git_list_branches_result', ...result });
        return;
      }
      case 'git_switch_branch': {
        validateInput(body, {
          repoPath: 'string',
          target: 'string',
          kind: 'string',
          newBranchName: 'string',
          startPoint: 'string',
          autoStash: 'boolean',
          conversationId: 'string'
        });
        const { repoRoot, conversationId } = resolveAuthorizedGitRepoRoot(body, ctx);
        const rawKind = body.kind;
        const kind: 'local' | 'remote' | 'create' =
          rawKind === 'remote' || rawKind === 'create' ? rawKind : 'local';
        const target = typeof body.target === 'string' ? body.target.trim() : '';
        const newBranchName = typeof body.newBranchName === 'string' ? body.newBranchName.trim() : '';
        const startPoint = typeof body.startPoint === 'string' ? body.startPoint.trim() : '';
        const result = await switchGitBranch({
          repoPath: repoRoot,
          target,
          kind,
          ...(newBranchName ? { newBranchName } : {}),
          ...(startPoint ? { startPoint } : {}),
          autoStash: body.autoStash === true
        });
        if (result.ok) {
          clearGitWorktreeCache();
          const branchList = await listGitBranches(repoRoot);
          if (ctx.pushTelemetry) {
            void ctx.pushTelemetry(true, conversationId, false).catch(() => {});
          }
          reply({ type: 'git_switch_branch_result', ...result, branchList });
        } else {
          reply({ type: 'git_switch_branch_result', ...result });
        }
        return;
      }
      case 'git_fetch_branches': {
        const { repoRoot, conversationId } = resolveAuthorizedGitRepoRoot(body, ctx);
        const result = await fetchGitRemotes(repoRoot);
        if (result.ok) {
          const branchList = await listGitBranches(repoRoot);
          if (ctx.pushTelemetry) {
            void ctx.pushTelemetry(true, conversationId, false).catch(() => {});
          }
          reply({ type: 'git_fetch_branches_result', ...result, branchList });
        } else {
          reply({ type: 'git_fetch_branches_result', ...result });
        }
        return;
      }
      case 'dismiss_plugin_update': {
        const verId = typeof body.versionId === 'string' ? body.versionId.trim().slice(0, 64) : '';
        if (verId) {
          saveSettings(storageDir, { updates: { dismissedVersion: verId } });
        }
        latestPluginUpdateNotice = null;
        broadcastPluginUpdateNotice(null, false);
        return;
      }
      case 'home_studio_stats': {
        const rawRange = typeof body.range === 'string' ? body.range : '30d';
        const range = rawRange === '7d' || rawRange === '30d' || rawRange === 'all' ? rawRange : '30d';
        const dash = analytics.getRichUsageDashboard(range, 16);
        const fullHeatmap = dash.heatmap53w ?? dash.heatmap ?? [];
        const heatmap26w = fullHeatmap.slice(-182).map((d) => ({
          date: d.date,
          tokens: d.tokens,
          requests: d.requests,
          level: d.level
        }));
        const trend14d = (dash.trendBuckets ?? []).slice(-14).map((b) => ({
          label: b.label,
          tokens: b.tokens,
          requests: b.requests
        }));
        const topModels = (dash.models ?? []).slice(0, 6).map((m) => ({
          modelName: m.modelName,
          requests: m.requests,
          totalTokens: m.inputTokens + m.cacheReadTokens + m.outputTokens,
          inputTokens: m.inputTokens,
          outputTokens: m.outputTokens,
          cacheHitRate: m.cacheHitRate,
          sharePercent: m.sharePercent
        }));
        reply({
          type: 'home_studio_stats_result',
          data: {
            ok: true,
            range,
            generatedAtMs: dash.generatedAtMs,
            activeSessions: dash.activeSessionsInRange,
            totalRequests: dash.totalRequests,
            totalTokens: dash.totalTokens,
            totalInputTokens: dash.totalInputTokens,
            totalCacheReadTokens: dash.totalCacheReadTokens,
            totalOutputTokens: dash.totalOutputTokens,
            overallCacheHitRate: dash.overallCacheHitRate,
            estimatedTotalCostUsd: dash.estimatedTotalCostUsd,
            activeDaysCount: dash.activeDaysCount,
            currentStreakDays: dash.currentStreakDays,
            heatmap26w,
            trend14d,
            topModels
          }
        });
        return;
      }
      default: await dispatchLegacyBridgeMessage(body as LegacyBridgeBody, ctx);
    }
  } catch (err) {
    const error = redactSecrets(err instanceof Error ? err.message : String(err));
    const failed = { ok: false, error };
    switch (body.type) {
      case 'file_quicklook': reply({ type: 'file_quicklook_result', payload: failed }); break;
      case 'session_taxonomy': reply({ type: 'session_taxonomy_result', data: { ...failed, projectLabels: taxonomyProjectLabels } }); break;
      case 'generate_folder_prompt': reply({ type: 'generate_folder_prompt_result', ...failed }); break;
      case 'list_switcher_sessions': reply({ type: 'switcher_sessions_result', data: failed }); break;
      case 'ack_radar_session': reply({ type: 'ack_radar_session_result', ...failed }); break;
      case 'add_antigravity_ignore': toast(error); reply({ type: 'add_antigravity_ignore_result', result: failed }); break;
      case 'quote_session_summary': reply({ type: 'quote_session_summary_result', ...failed }); break;
      case 'session_action': toast(error); if (body.requestId !== undefined) reply({ type: 'session_action_result', ...failed }); break;
      case 'create_conversation': toast(error); reply({ type: 'create_conversation_result', ...failed }); break;
      case 'update_inline_bar_items': toast(error); reply({ type: 'inline_bar_items_result', ...failed }); break;
      case 'git_list_branches':
        reply({
          type: 'git_list_branches_result',
          ...failed,
          repoPath: typeof body.repoPath === 'string' ? body.repoPath : '',
          repoName: '',
          currentBranch: '',
          isDetached: false,
          headCommit: '',
          remotes: [],
          status: { dirty: false, stagedCount: 0, modifiedCount: 0, untrackedCount: 0, inProgressOp: null },
          branches: [],
          totalLocal: 0,
          totalRemote: 0,
          fetchedAtMs: Date.now()
        });
        break;
      case 'git_switch_branch':
        reply({
          type: 'git_switch_branch_result',
          ...failed,
          repoPath: typeof body.repoPath === 'string' ? body.repoPath : '',
          previousBranch: '',
          branch: '',
          code: error.includes('安全拦截') ? 'unauthorized' : 'git_error',
          message: error
        });
        break;
      case 'git_fetch_branches':
        reply({
          type: 'git_fetch_branches_result',
          ...failed,
          repoPath: typeof body.repoPath === 'string' ? body.repoPath : '',
          remotes: [],
          message: error
        });
        break;
      case 'home_studio_stats': reply({ type: 'home_studio_stats_result', data: failed }); break;
      default: toast(error);
    }
  }
}

interface LegacyBridgeBody {
  docGen?: string;
  type?: string;
  text?: string;
  forceRefresh?: boolean;
  conversationId?: string;
  isNewChat?: boolean;
  title?: string;
  pinned?: boolean;
  starred?: boolean;
  archived?: boolean;
  action?: string;
  filePath?: string;
  reveal?: boolean;
  requestId?: string;
  kind?: MascotAskKind;
  species?: MascotSpecies;
  duo?: boolean;
  roster?: MascotSpecies[];
  question?: string;
  model?: string;
  effort?: AutoTitleEffort;
  locale?: string;
}

async function dispatchLegacyBridgeMessage(body: LegacyBridgeBody, ctx: Layer2BridgeDispatchContext): Promise<void> {
  if (body.type === 'host_locale' && typeof body.locale === 'string') {
    setRuntimeHostLocale(body.locale);
    return;
  }
  const storageDir = ctx.dataDir ?? dataDir;
  const docGen = ctx.docGen;
  const ctxId = ctx.mainContextId;
  const send = (method: string, params?: Record<string, unknown>): number => {
    const current = ctx.getCurrentDocument();
    if (current?.docGen !== docGen || current.mainContextId !== ctxId) return -1;
    return ctx.send(method, { ...params, contextId: ctxId });
  };
  const notifyToast = (message: string) => {
    send('Runtime.evaluate', { expression: `window.__agyPrismLayer2RunAction?.(${JSON.stringify({ type: 'toast', docGen, requestId: body.requestId, message })})`, silent: true });
  };
  if (body.type === 'pull_metrics') {
    ctx.onMetricsRequest?.(body.conversationId || '', Boolean(body.isNewChat));
    await ctx.pushTelemetry?.(Boolean(body.forceRefresh), body.conversationId, Boolean(body.isNewChat));
  } else if (body.type === 'summarize_thought' && typeof body.text === 'string') {
    const requestDocGen = docGen;
    const uiLocale = resolvePluginUiLocale();
    void summarizeThoughtText(body.text, { dataDir: storageDir, mode: 'auto', locale: uiLocale })
      .then((summary) => {
        if (ctx.getCurrentDocument()?.docGen !== requestDocGen) return;
        if (ctx.getCurrentDocument()?.mainContextId !== ctxId) return;
        send('Runtime.evaluate', {
          expression: `window.__agyPrismLayer2RunAction?.(${JSON.stringify({ type: 'thought_summary', docGen: requestDocGen, requestId: body.requestId, summary })})`,
          contextId: ctxId, silent: true
        });
      })
      .catch(() => {
        if (ctx.getCurrentDocument()?.docGen !== requestDocGen) return;
        send('Runtime.evaluate', {
          expression: `window.__agyPrismLayer2RunAction?.(${JSON.stringify({
            type: 'thought_summary',
            docGen: requestDocGen,
            requestId: body.requestId,
            summary: { ok: false, mode: 'offline', cached: false, redacted: false, headline: '', bullets: [], conclusion: '', sourceChars: 0, durationMs: 0, error: pickLocaleText(uiLocale, '摘要服务异常，请重试', 'Summary service error, please retry') }
          })})`,
          contextId: ctxId, silent: true
        });
      });
  } else if (body.type === 'mascot_warmup') {
    try {
      const latestSettings = loadSettings(storageDir);
      if (latestSettings.layer2Cdp.mascot && latestSettings.layer2Cdp.mascotPrewarm) {
        const requestedModel =
          typeof body.model === 'string' && body.model.trim()
            ? body.model.trim()
            : latestSettings.layer2Cdp.mascotModel;
        const requestedEffort =
          body.effort === 'low' || body.effort === 'medium' || body.effort === 'high' || body.effort === 'xhigh'
            ? body.effort
            : latestSettings.layer2Cdp.mascotEffort;
        warmupMascotSession({ model: requestedModel, effort: requestedEffort });
      } else {
        disposeMascotWarmSession();
      }
    } catch {
      // 预热异常静默忽略
    }
  } else if (body.type === 'mascot_ask') {
    void (async () => {
      mascotQueriesInFlight++;
      const latestSettings = loadSettings(storageDir);
      const uiLocale = resolvePluginUiLocale();
      try {
        if (!latestSettings.layer2Cdp.mascot || !latestSettings.layer2Cdp.mascotQuickChat) {
          send('Runtime.evaluate', {
            expression: `window.__agyPrismLayer2RunAction?.(${JSON.stringify({
              type: 'mascot_reply', docGen, requestId: body.requestId,
              reply: pickLocaleText(uiLocale, '宠物快聊已在设置中关闭', 'Pet Quick Chat is disabled in Preferences'), modelUsed: 'disabled'
            })})`, silent: true
          });
          return;
        }
        const isBlank = Boolean(body.isNewChat);
        const strict = isBlank || Boolean(body.conversationId);
        // 取配额上下文加 250ms 快速防阻塞保护，绝不拖慢流式请求起跑
        const quotaPromise = Promise.race([
          quotaService
            .getQuota({ forceRefresh: false, lowThresholdPercent: latestSettings.quota.lowThresholdPercent, locale: uiLocale })
            .catch(() => null),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 250))
        ]);
        const [quota, session, todayUsage] = await Promise.all([
          quotaPromise,
          Promise.resolve(isBlank ? null : analyticsService.getActiveSessionMetrics(body.conversationId, { strict })),
          Promise.resolve(analyticsService.getRichUsageDashboard('today', 20))
        ]);
        const targetCid = isBlank ? '' : (session?.conversationId || (typeof body.conversationId === 'string' ? body.conversationId.trim() : ''));
        const runState = targetCid ? await fetchConversationRunState(targetCid, 600) : null;
        const taskProgress = targetCid ? taskProgressService.getTaskProgress(targetCid, { runState, locale: uiLocale }) : null;
        const roster = Array.isArray(body.roster) && body.roster.length > 0 ? body.roster : latestSettings.layer2Cdp.mascotRoster;
        const requestedModel = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : latestSettings.layer2Cdp.mascotModel;
        const requestedEffort =
          body.effort === 'low' || body.effort === 'medium' || body.effort === 'high' || body.effort === 'xhigh'
            ? body.effort
            : latestSettings.layer2Cdp.mascotEffort;
        const res = await runMascotQuickQuery({
          kind: body.kind || 'cheer',
          species: body.species || roster[0] || latestSettings.layer2Cdp.mascotSpecies || 'prism-sprite',
          duo: Boolean(body.duo || roster.length >= 2),
          roster,
          question: body.question,
          model: requestedModel,
          effort: requestedEffort,
          session,
          taskProgress,
          quota,
          todayUsage,
          locale: uiLocale,
          // 零节流直推：模型每吐出一块真实 text_delta，立即实时推给前端对话框
          onStreamChunk: (chunk) => {
            send('Runtime.evaluate', {
              expression: `window.__agyPrismLayer2RunAction && window.__agyPrismLayer2RunAction(${JSON.stringify({
                type: 'mascot_stream',
                docGen,
                requestId: body.requestId,
                reply: chunk.reply,
                partnerReply: chunk.partnerReply,
                modelUsed: chunk.modelUsed
              })})`,
              silent: true
            });
          }
        });
        send('Runtime.evaluate', {
          expression: `window.__agyPrismLayer2RunAction && window.__agyPrismLayer2RunAction(${JSON.stringify({
            type: 'mascot_reply',
            docGen,
            requestId: body.requestId,
            reply: res.reply,
            partnerReply: res.partnerReply,
            modelUsed: res.modelUsed
          })})`,
          silent: true
        });
      } catch {
        send('Runtime.evaluate', {
          expression: `window.__agyPrismLayer2RunAction && window.__agyPrismLayer2RunAction(${JSON.stringify({
            type: 'mascot_reply',
            docGen,
            requestId: body.requestId,
            reply: pickLocaleText(uiLocale, '宠物助理临时开小差了，已自动解锁，请再试一次 ✦', 'Pet assistant had a hiccup. Unlocked—please retry ✦'),
            modelUsed: 'error'
          })})`,
          silent: true
        });
      } finally {
        mascotQueriesInFlight--;
        const currentSettings = loadSettings(storageDir);
        // 关闭预热仍允许主动快聊，但所有在途提问结束后不留下后台常驻进程。
        if (mascotQueriesInFlight === 0 && !(currentSettings.layer2Cdp.mascot && currentSettings.layer2Cdp.mascotPrewarm)) {
          disposeMascotWarmSession();
        }
      }
    })();
  } else if (body.type === 'auto_title_action' && body.conversationId && isSafeConversationId(body.conversationId)) {
    const uiLocale = resolvePluginUiLocale();
    if (body.action === 'toggle_lock') {
      const prev = loadThreadState(storageDir, body.conversationId);
      const nextLocked = !prev?.locked;
      saveThreadState(storageDir, {
        conversationId: body.conversationId,
        locked: nextLocked,
        lastSeenTitle: prev?.lastSeenTitle || '',
        lastFingerprint: '',
        lastUserTurns: prev?.lastUserTurns || 0,
        // 显式解锁时允许该会话重新自动命名一次；锁定时保留原有 autoRenamed 标记
        autoRenamed: nextLocked ? prev?.autoRenamed : false,
        updatedAtMs: Date.now()
      });
      notifyToast(
        nextLocked
          ? pickLocaleText(uiLocale, '已锁定自动标题（AI 不会再覆盖）', 'Auto-title locked (AI will not overwrite)')
          : pickLocaleText(uiLocale, '已解锁自动标题', 'Auto-title unlocked')
      );
    } else if (body.action === 'apply') {
      void runAutoTitleWorker({
        dataDir: storageDir,
        conversationId: body.conversationId,
        forceApply: true
      })
        .then((res) => {
          notifyToast(
            res.ok && res.title
              ? pickLocaleText(uiLocale, 'AI 已更新标题：{title}', 'AI updated title: {title}', undefined, { title: res.title })
              : pickLocaleText(uiLocale, 'AI 起名未生效：{status}', 'AI naming skipped: {status}', undefined, { status: res.status })
          );
        })
        .catch((err) => notifyToast(pickLocaleText(uiLocale, 'AI 起名异常：{err}', 'AI naming error: {err}', undefined, { err: err instanceof Error ? err.message : String(err) })));
    }
  } else if (body.type === 'copy_handoff' && body.conversationId && isSafeConversationId(body.conversationId)) {
    const requestDocGen = docGen;
    const uiLocale = resolvePluginUiLocale();
    void buildSmartHandoff(body.conversationId, { title: body.title, locale: uiLocale })
      .then((res) => {
        if (ctx.getCurrentDocument()?.docGen !== requestDocGen) return;
        send('Runtime.evaluate', {
          expression: `window.__agyPrismLayer2RunAction && window.__agyPrismLayer2RunAction(${JSON.stringify({
            type: 'copy_clipboard_text',
            docGen: requestDocGen,
            text: res.ok ? res.prompt : '',
            message: res.ok
              ? pickLocaleText(uiLocale, 'Smart Handoff 交接包已复制（{bytes} B），可新建对话粘贴接力', 'Smart Handoff copied ({bytes} B). Paste into a new chat to continue.', undefined, { bytes: res.stats.bytes })
              : pickLocaleText(uiLocale, '生成交接包失败：{err}', 'Failed to build handoff: {err}', undefined, { err: res.error || pickLocaleText(uiLocale, '未找到轨迹', 'Transcript not found') })
          })})`,
          contextId: ctxId,
          silent: true
        });
      })
      .catch(() => notifyToast(pickLocaleText(uiLocale, '生成 Smart Handoff 交接包失败', 'Failed to build Smart Handoff')));
  } else if (body.type === 'export_markdown' && body.conversationId && isSafeConversationId(body.conversationId)) {
    const uiLocale = resolvePluginUiLocale();
    const rawTurn = (body as Record<string, unknown>).upToTurn;
    const upToTurn = typeof rawTurn === 'number' && Number.isFinite(rawTurn) && rawTurn > 0 ? Math.floor(rawTurn) : undefined;
    const res = exportSessionMarkdown(body.conversationId, { title: body.title, upToTurn, locale: uiLocale });
    send('Runtime.evaluate', {
      expression: `window.__agyPrismLayer2RunAction && window.__agyPrismLayer2RunAction(${JSON.stringify({
        type: 'copy_clipboard_text',
        docGen,
        text: res.ok ? res.markdown : '',
        message: res.ok
          ? (upToTurn
              ? pickLocaleText(uiLocale, '已复制前 {n} 轮脱敏 Markdown 到剪贴板', 'Copied first {n} turns as redacted Markdown', undefined, { n: res.turnCount })
              : pickLocaleText(uiLocale, '已复制 {n} 轮脱敏会话 Markdown 到剪贴板', 'Copied {n}-turn redacted Markdown to clipboard', undefined, { n: res.turnCount }))
          : pickLocaleText(uiLocale, '导出 Markdown 失败：{err}', 'Markdown export failed: {err}', undefined, { err: res.error || pickLocaleText(uiLocale, '未找到轨迹', 'Transcript not found') })
      })})`,
      contextId: ctxId,
      silent: true
    });
  } else if (body.type === 'open_local_file' && typeof body.filePath === 'string' && body.filePath.trim()) {
    const uiLocale = resolvePluginUiLocale();
    const parsedFile = resolveAuthorizedOpenLocalFile(body.filePath);
    if (!parsedFile) {
      notifyToast(pickLocaleText(uiLocale, '无效的本地文件路径', 'Invalid local file path'));
      return;
    }
    const fileAction =
      body.action === 'reveal' || body.action === 'open_with' || body.action === 'copy_file'
        ? body.action
        : body.reveal
          ? 'reveal'
          : 'default';
    void executeLocalFileAction({
      filePath: parsedFile.path,
      action: fileAction,
      appId: typeof (body as Record<string, unknown>).appId === 'string' ? String((body as Record<string, unknown>).appId) : undefined,
      line: typeof (body as Record<string, unknown>).line === 'number' ? Number((body as Record<string, unknown>).line) : parsedFile.line,
      col: typeof (body as Record<string, unknown>).col === 'number' ? Number((body as Record<string, unknown>).col) : parsedFile.col,
      locale: uiLocale
    })
      .then((res) => {
        notifyToast(res.message);
      })
      .catch((err) => notifyToast(pickLocaleText(uiLocale, '打开文件失败：{err}', 'Failed to open file: {err}', undefined, { err: err instanceof Error ? err.message : String(err) })));
  }
}

function detachAll(): void {
  disposeMascotWarmSession();
  for (const s of [...activeSessions.values()]) {
    s.cleanup();
  }
}

function scheduleQuickRetry(delayMs = 1500): void {
  if (quickRetryTimer) return;
  quickRetryTimer = setTimeout(() => {
    quickRetryTimer = null;
    void pollLoop();
  }, delayMs);
}

export interface ManagedAdminPolicyState {
  found: boolean;
  path?: string;
  browserDisabled: boolean;
}

/** 只读探测 Antigravity CLI 1.5.32+ MDM 企业策略文件（admin_settings.json），识别浏览器禁用避免盲目重启熔断 */
export function readManagedAdminPolicy(
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env
): ManagedAdminPolicyState {
  const candidates: string[] = [];
  if (platform === 'darwin') {
    candidates.push('/Library/Application Support/Antigravity/admin_settings.json');
  } else if (platform === 'win32') {
    const programData = env.ProgramData?.trim() || env.PROGRAMDATA?.trim() || 'C:\\ProgramData';
    candidates.push(join(programData, 'Antigravity', 'admin_settings.json'));
  } else {
    candidates.push('/etc/antigravity/admin_settings.json');
  }
  for (const p of candidates) {
    if (!existsSync(p)) continue;
    try {
      const parsed = JSON.parse(readFileSync(p, 'utf8')) as {
        browserControls?: { browserEnabled?: unknown };
      };
      return {
        found: true,
        path: p,
        browserDisabled: parsed?.browserControls?.browserEnabled === false
      };
    } catch {
      return { found: true, path: p, browserDisabled: false };
    }
  }
  return { found: false, browserDisabled: false };
}

async function handleMissingCdpTargets(settings: PluginSettings, discoveredPort: number | null): Promise<void> {
  if (activeSessions.size > 0) return;
  const uiLocale = resolvePluginUiLocale();
  const runtime = detectPlatformRuntime({ locale: uiLocale });
  // 无头远端和 WSL 不拥有本地桌面进程，必须在进入重启逻辑前返回，且只做纯内存文案构造避免 3s 热路径重复磁盘扫描。
  if (runtime.runtimeKind === 'remote-ssh' || runtime.isWsl2) {
    writeStatus('waiting_cdp_port', formatCdpGuidance(runtime, uiLocale), true, uiLocale);
    return;
  }
  const allowAutoRelaunch =
    settings.layer2Cdp.autoRelaunchCdp &&
    (process.platform === 'darwin' || process.platform === 'win32') &&
    process.env.AGY_PRISM_NO_AUTO_RELAUNCH !== '1';

  if (!allowAutoRelaunch) {
    const msg = discoveredPort
      ? pickLocaleText(
          uiLocale,
          '已发现端口 {port}，等待 Antigravity 主窗口就绪（若非调试模式启动，可在偏好设置开启自动温和重启）',
          'Found port {port}; waiting for Antigravity main window (enable auto gentle relaunch in Preferences if launched without debug port).',
          undefined,
          { port: discoveredPort }
        )
      : pickLocaleText(
          uiLocale,
          '未检测到调试端口（可在偏好设置开启「自动温和重启」，或在「偏好设置 → 运行诊断」中手动一键重启）',
          'No debug port detected (enable Auto Gentle Relaunch in Preferences, or relaunch manually under Preferences → Diagnostics).'
        );
    writeStatus('waiting_cdp_port', msg, true, uiLocale);
    return;
  }

  const adminPolicy = readManagedAdminPolicy();
  if (adminPolicy.browserDisabled) {
    writeStatus(
      'waiting_cdp_port',
      pickLocaleText(
        uiLocale,
        '检测到企业策略（admin_settings.json）已禁用浏览器控制，已跳过自动重启以避免重复拉起',
        'Managed enterprise policy (admin_settings.json) disables browser controls; skipping automatic relaunch.'
      ),
      true,
      uiLocale
    );
    return;
  }

  const res = await triggerHostRelaunchForCdp({
    dataDir,
    reason: 'auto',
    requireAncestorMatch: true,
    locale: uiLocale
  });

  if (res.outcome === 'already_cdp') {
    writeStatus(
      'waiting_cdp_port',
      discoveredPort
        ? pickLocaleText(uiLocale, '已发现端口 {port}，等待 Antigravity 主窗口就绪…', 'Found port {port}; waiting for Antigravity main window…', undefined, { port: discoveredPort })
        : res.message,
      true,
      uiLocale
    );
    scheduleQuickRetry(1500);
    return;
  }

  if (res.outcome === 'triggered' || res.outcome === 'cooldown' || res.outcome === 'lock_busy') {
    writeStatus('relaunching', res.message, true, uiLocale);
    return;
  }

  if (res.outcome === 'loop_breaker') {
    writeStatus('error', res.message, true, uiLocale);
    return;
  }

  writeStatus('waiting_cdp_port', res.message, true, uiLocale);
}

function syncSettings(): { settings: PluginSettings; structuralChanged: boolean } {
  const settings = loadSettings(dataDir);
  const uiLocale = resolvePluginUiLocale();
  if (
    latestPluginUpdateNotice &&
    (settings.updates?.autoCheck === false ||
      (settings.updates?.dismissedVersion && settings.updates.dismissedVersion === latestPluginUpdateNotice.versionId))
  ) {
    latestPluginUpdateNotice = null;
    broadcastPluginUpdateNotice(null, false);
  }
  const allowPrewarm = settings.layer2Cdp.enabled && settings.layer2Cdp.mascot && settings.layer2Cdp.mascotPrewarm;
  // 仅配置关闭时清理，纯主题切换保留已预热的 Worker 和当前文档。
  if (mascotPrewarmAllowed && !allowPrewarm) disposeMascotWarmSession();
  mascotPrewarmAllowed = allowPrewarm;
  const fp = computeSettingsFingerprint(settings);
  const hotFp = computeHotAppearanceFingerprint(settings);
  const hotAuroraFp = computeHotAuroraFingerprint(settings);
  const hotInlineBarFp = computeHotInlineBarFingerprint(settings);
  const structuralChanged = !!lastSettingsFingerprint && lastSettingsFingerprint !== fp;
  const hotThemeChanged = !!lastHotAppearanceFingerprint && lastHotAppearanceFingerprint !== hotFp;
  const hotAuroraChanged = !!lastHotAuroraFingerprint && lastHotAuroraFingerprint !== hotAuroraFp;
  const hotInlineBarChanged = !!lastHotInlineBarFingerprint && lastHotInlineBarFingerprint !== hotInlineBarFp;
  if (!settings.layer2Cdp.enabled) {
    if (activeSessions.size > 0) detachAll();
    // 无文件名的平台事件也可能来自状态文件，配置未变时不回写，避免监听器自激循环。
    if (!lastSettingsFingerprint || structuralChanged) {
      writeStatus(
        'disabled',
        pickLocaleText(uiLocale, '桌面视觉与交互增强当前处于关闭状态，可在偏好设置中随时开启。', 'Desktop visual & UX enhancements are currently disabled. Enable anytime in Preferences.'),
        false,
        uiLocale
      );
    }
  } else if (structuralChanged) {
    if (activeSessions.size > 0) detachAll();
  } else if (hotThemeChanged || hotAuroraChanged || hotInlineBarChanged) {
    for (const [targetId, session] of activeSessions.entries()) {
      const ctxArg = session.mainContextId !== null ? { contextId: session.mainContextId } : {};
      try {
        if (hotThemeChanged) {
          session.send('Runtime.evaluate', {
            expression: `window.__agyPrismLayer2RunAction?.(${JSON.stringify({
              type: 'theme_updated',
              docGen: session.docGen,
              customThemeEnabled: settings.appearance.customThemeEnabled,
              themeMode: settings.appearance.theme,
              accentPreset: settings.appearance.accentPreset,
              cornerStyle: settings.appearance.cornerStyle,
              ambientIntensity: settings.appearance.ambientIntensity,
              surfacePolish: settings.appearance.surfacePolish,
              prismBubbleStyle: settings.appearance.prismBubbleStyle,
              streamInkFade: settings.appearance.streamInkFade,
              wallpaperPreset: settings.appearance.wallpaperPreset,
              wallpaperOpacity: settings.appearance.wallpaperOpacity,
              auroraStrokeWidth: settings.appearance.auroraStrokeWidth
            })})`,
            ...ctxArg,
            silent: true
          });
        }
        if (hotAuroraChanged) {
          session.send('Runtime.evaluate', {
            expression: `window.__agyPrismLayer2RunAction?.(${JSON.stringify({
              type: 'aurora_updated',
              docGen: session.docGen,
              auroraBreathing: settings.layer2Cdp.auroraBreathing,
              auroraColorPreset: settings.layer2Cdp.auroraColorPreset,
              auroraCustomColors: settings.layer2Cdp.auroraCustomColors
            })})`,
            ...ctxArg,
            silent: true
          });
        }
        if (hotInlineBarChanged) {
          session.send('Runtime.evaluate', {
            expression: `window.__agyPrismLayer2RunAction?.(${JSON.stringify({
              type: 'inline_bar_updated',
              docGen: session.docGen,
              taskProgress: settings.layer2Cdp.taskProgress,
              inlineBarItems: settings.layer2Cdp.inlineBarItems
            })})`,
            ...ctxArg,
            silent: true
          });
        }
      } catch {
        // 单窗口 WebSocket 异常不得中断其余健康窗口的热更新广播
      }
      // 活页先收到轻量化动作；大脚本只异步登记给后续文档，不重新执行当前页。
      queueMicrotask(() => {
        if (
          exiting ||
          lastSettingsFingerprint !== fp ||
          lastHotAppearanceFingerprint !== hotFp ||
          lastHotAuroraFingerprint !== hotAuroraFp ||
          lastHotInlineBarFingerprint !== hotInlineBarFp ||
          activeSessions.get(targetId) !== session
        ) return;
        try { session.refreshInjectSource(settings); }
        catch { /* 下次配置变化或重连时重试，不能影响已完成的活页热更新。 */ }
      });
    }
  }
  lastSettingsFingerprint = fp;
  lastHotAppearanceFingerprint = hotFp;
  lastHotAuroraFingerprint = hotAuroraFp;
  lastHotInlineBarFingerprint = hotInlineBarFp;
  return { settings, structuralChanged };
}

function watchSettingsChanges(onChange: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let watcher: ReturnType<typeof watch> | null = null;
  let closed = false;
  const stop = () => {
    closed = true;
    if (timer !== null) clearTimeout(timer);
    timer = null;
    watcher?.close(); watcher = null;
  };
  try {
    mkdirSync(dataDir, { recursive: true });
    // 监听目录才能覆盖 settings.json 的原子替换；文件监听会留在旧 inode 上。
    watcher = watch(dataDir, (_event, filename) => {
      if (closed || (filename != null && String(filename) !== 'settings.json')) return;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        if (!closed) onChange();
      }, 40);
    });
    watcher.on('error', stop);
  } catch { stop(); /* 不支持目录监听时保留六秒轮询兜底。 */ }
  return stop;
}

function readTaxonomyFileStamp(dir = dataDir): string {
  const filePath = join(dir, 'session-taxonomy.json');
  try {
    const st = statSync(filePath, { bigint: true });
    return `${st.ino}:${st.size}:${st.mtimeNs}:${st.ctimeNs}`;
  } catch {
    return '';
  }
}

/** 将轻量增量动作广播到指定窗口会话，循环外仅序列化一次共享载荷；单窗口半断开不影响其余窗口。 */
function broadcastActionToSessions(
  sessions: Iterable<{ docGen: string; mainContextId: number | null; send: (method: string, params?: Record<string, unknown>) => number }>,
  type: string,
  sharedPayload: Record<string, unknown>
): { deliveredCount: number; failedCount: number } {
  const sharedTail = JSON.stringify(sharedPayload).slice(1);
  let deliveredCount = 0;
  let failedCount = 0;
  for (const session of sessions) {
    const ctxArg = session.mainContextId !== null ? { contextId: session.mainContextId } : {};
    const payloadJson = `{"type":${JSON.stringify(type)},"docGen":${JSON.stringify(session.docGen)},${sharedTail}`;
    try {
      const sentId = session.send('Runtime.evaluate', {
        expression: `window.__agyPrismLayer2RunAction?.(${payloadJson})`,
        ...ctxArg,
        silent: true
      });
      if (typeof sentId !== 'number' || sentId >= 0) deliveredCount++;
      else failedCount++;
    } catch {
      failedCount++;
    }
  }
  return { deliveredCount, failedCount };
}

/** 实时向全部活跃窗口推送最新分区配置，消除设置页建/改/删分区后的 15 秒轮询延迟。 */
function pushTaxonomyUpdateToActiveSessions(force = false): boolean {
  if (activeSessions.size === 0 || exiting) return false;
  const nextStamp = readTaxonomyFileStamp(dataDir);
  if (!force && nextStamp === lastPushedTaxonomyStamp) return false;
  const taxonomy = loadTaxonomyStore(dataDir);
  const summaries = analyticsService.readSummariesMap();
  const localProjectScan = readOfficialLocalProjects(resolveOfficialProjectsDir());
  const { projectLabels, projectAliases } = collectProjectIdentityIndex(summaries, [], taxonomy, localProjectScan.projects);
  const hostProjects = localProjectScan.available ? localProjectScan.projects.map((p) => p.id) : undefined;
  const { deliveredCount, failedCount } = broadcastActionToSessions(activeSessions.values(), 'taxonomy_updated', {
    taxonomy,
    projectLabels,
    projectAliases,
    ...(hostProjects !== undefined ? { hostProjects } : {})
  });
  if (deliveredCount > 0) {
    // 仅全部窗口送达才推进全局指纹；部分失败时返回 true 表示健康窗口已收到，且下轮巡检仍会补推失败窗口
    if (failedCount === 0) lastPushedTaxonomyStamp = nextStamp;
    return true;
  }
  return false;
}

/** 构造项目清单变更推送载荷并广播至给定窗口（供实时监听与隔离单测共用）。 */
export function broadcastOfficialProjectsUpdate(options: {
  projectsDir: string;
  dataDir: string;
  summaries: Map<string, SummaryRow>;
  sessions: Iterable<{ docGen: string; mainContextId: number | null; send: (method: string, params?: Record<string, unknown>) => number }>;
}): { available: boolean; deliveredCount: number; failedCount: number; hostProjects: string[] } {
  const localProjectScan = readOfficialLocalProjects(options.projectsDir);
  if (!localProjectScan.available) {
    return { available: false, deliveredCount: 0, failedCount: 0, hostProjects: [] };
  }
  const taxonomy = loadTaxonomyStore(options.dataDir);
  const { projectLabels, projectAliases } = collectProjectIdentityIndex(options.summaries, [], taxonomy, localProjectScan.projects);
  const hostProjects = localProjectScan.projects.map((p) => p.id);
  const { deliveredCount, failedCount } = broadcastActionToSessions(options.sessions, 'projects_updated', {
    hostProjects,
    projectLabels,
    projectAliases
  });
  return { available: true, deliveredCount, failedCount, hostProjects };
}

/** 实时向全部活跃窗口推送官方项目清单变更，确保新建 0 会话项目无需先建对话即可立即出现在侧栏。 */
function pushProjectsUpdateToActiveSessions(force = false): boolean {
  if (activeSessions.size === 0 || exiting) return false;
  const projectsDir = resolveOfficialProjectsDir();
  const nextStamp = readOfficialProjectsStamp(projectsDir);
  if (!force && nextStamp === lastPushedProjectsStamp) return false;
  const { available, deliveredCount, failedCount } = broadcastOfficialProjectsUpdate({
    projectsDir,
    dataDir,
    summaries: analyticsService.readSummariesMap(),
    sessions: activeSessions.values()
  });
  if (!available) {
    lastPushedProjectsStamp = nextStamp;
    return false;
  }
  if (deliveredCount > 0) {
    if (failedCount === 0) lastPushedProjectsStamp = nextStamp;
    return true;
  }
  return false;
}

export function watchOfficialProjectsChanges(projectsDir: string, onChange: () => void): (() => void) | null {
  if (!projectsDir || !existsSync(projectsDir)) return null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let watcher: ReturnType<typeof watch> | null = null;
  let closed = false;
  const stop = () => {
    closed = true;
    if (timer !== null) clearTimeout(timer);
    timer = null;
    try { watcher?.close(); } catch { /* 忽略关闭 watcher 异常 */ }
    watcher = null;
    if (stopProjectsWatcher === stop) stopProjectsWatcher = null;
  };
  try {
    const st = lstatSync(projectsDir);
    if (st.isSymbolicLink() || !st.isDirectory()) return null;
    watcher = watch(projectsDir, (_event, filename) => {
      if (closed) return;
      if (filename != null) {
        const name = String(filename);
        if (name.startsWith('.') || name.endsWith('.tmp')) return;
      }
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        if (!closed) onChange();
      }, 80);
    });
    watcher.on('error', stop);
    return stop;
  } catch {
    stop();
    return null;
  }
}

function watchTaxonomyChanges(onChange: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let watcher: ReturnType<typeof watch> | null = null;
  let closed = false;
  const stop = () => {
    closed = true;
    if (timer !== null) clearTimeout(timer);
    timer = null;
    try { watcher?.close(); } catch { /* 忽略 error 回调中关闭 watcher 的二次异常 */ }
    watcher = null;
  };
  try {
    mkdirSync(dataDir, { recursive: true });
    // 监听目录以覆盖 session-taxonomy.json 的原子替换；忽略同目录其他文件与 .tmp 中间文件。
    watcher = watch(dataDir, (_event, filename) => {
      if (closed || (filename != null && String(filename) !== 'session-taxonomy.json')) return;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        if (!closed) onChange();
      }, 40);
    });
    watcher.on('error', stop);
  } catch { stop(); /* 不支持目录监听时保留常规轮询兜底。 */ }
  return stop;
}

async function pollLoop(): Promise<void> {
  if (pollInFlight || exiting) return;
  pollInFlight = true;
  try {
    // 若自身 dist/cdp-sidecar.mjs 已被重新构建，则干净卸载并优雅退出，交由宿主 restart_policy=always 拉起新版
    if (initialSelfBundleSig) {
      const currentSelfSig = readFileSig(selfBundlePath);
      if (currentSelfSig && currentSelfSig !== initialSelfBundleSig) {
        gracefulExit();
        return;
      }
    }

    const { settings, structuralChanged } = syncSettings();
    if (!settings.layer2Cdp.enabled) return;
    if (structuralChanged) await new Promise((resolve) => setTimeout(resolve, 120));

    const port = readDebugPort();
    if (!port) {
      await handleMissingCdpTargets(settings, null);
      return;
    }

    const targets = await listHubTargets(port, { hubPorts: discoverActiveHubPorts() });
    // 发现窗口的网络等待期间可能已换设置，不能用旧快照回注或重新打开已禁用的增强层。
    if (exiting) return;
    const latest = syncSettings();
    if (!latest.settings.layer2Cdp.enabled) return;
    if (targets.length === 0) {
      await handleMissingCdpTargets(latest.settings, port);
      return;
    }
    for (const t of targets) {
      attachTarget(t, latest.settings);
    }
    // 轮询兜底：若文件监听因异常或目录重建失效，仍按文件指纹自动补推最新分区配置与官方项目清单。
    pushTaxonomyUpdateToActiveSessions(false);
    if (!stopProjectsWatcher) {
      stopProjectsWatcher = watchOfficialProjectsChanges(resolveOfficialProjectsDir(), () => {
        try {
          pushProjectsUpdateToActiveSessions(false);
        } catch { /* 瞬时文件异常由常规轮询兜底。 */ }
      });
    }
    pushProjectsUpdateToActiveSessions(false);
  } finally {
    pollInFlight = false;
  }
}

/** 只读探测存活 Hub 的端口；跨机无法访问守护文件时允许调用方按宿主特征降级。 */
function discoverActiveHubPorts(): Set<number> {
  const ports = new Set<number>();
  const addPort = (value: unknown) => {
    if (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 65535) ports.add(value);
  };
  const appDataDir = process.env.ANTIGRAVITY_APP_DATA_DIR || join(homedir(), '.gemini', 'antigravity');
  const daemonDir = join(appDataDir, 'daemon');
  try {
    if (existsSync(daemonDir)) for (const name of readdirSync(daemonDir)) {
      if (!/^hub_\d+\.json$/.test(name)) continue;
      try {
        const full = join(daemonDir, name);
        const st = lstatSync(full);
        if (st.isSymbolicLink() || !st.isFile() || st.size > 65_536) continue;
        const hub = JSON.parse(readFileSync(full, 'utf8')) as { pid?: number; httpsPort?: number; httpPort?: number };
        if (!Number.isInteger(hub.pid) || !hub.pid || hub.pid <= 0) continue;
        try { process.kill(hub.pid, 0); }
        catch (err) { if ((err as NodeJS.ErrnoException).code !== 'EPERM') continue; }
        addPort(hub.httpsPort);
        addPort(hub.httpPort);
      } catch { /* 忽略损坏或读取期间已消失的守护文件。 */ }
    }
  } catch { /* 本机不存在可读守护目录时静默降级。 */ }
  const addressPort = process.env.ANTIGRAVITY_LS_ADDRESS?.trim().match(/^(?:https?:\/\/)?(?:\[[^\]]+\]|[^/?#:]+):(\d+)(?:[/?#]|$)/i)?.[1];
  if (addressPort) addPort(Number(addressPort));
  return ports;
}

/** 轻量消费由侧边栏 MCP 工具写入的 host-action.json（如远程触发安全 /compact） */
function consumeHostActionQueue(): void {
  if (activeSessions.size === 0) return;
  const actionPath = join(dataDir, 'host-action.json');
  if (!existsSync(actionPath)) return;
  const claimedPath = `${actionPath}.${process.pid}.${randomUUID().slice(0, 8)}.claiming`;
  try {
    // 先原子 rename 认领再读删，消除 readFileSync 与 unlinkSync 之间覆盖新动作的 TOCTOU 竞态
    renameSync(actionPath, claimedPath);
    const raw = readFileSync(claimedPath, 'utf8');
    try { unlinkSync(claimedPath); } catch { /* 忽略清理异常 */ }
    const parsed = JSON.parse(raw) as { id?: string; type?: string; action?: string; ts?: number; tsMs?: number; conversationId?: string };
    const actionType = parsed?.type || parsed?.action;
    const actionTs = typeof parsed?.ts === 'number' ? parsed.ts : parsed?.tsMs;
    if (!actionType) return;
    if (typeof actionTs === 'number' && Date.now() - actionTs > 20_000) return;
    const allSessions = [...activeSessions.values()];
    const targetCid = typeof parsed.conversationId === 'string' ? parsed.conversationId.trim() : '';
    const matched = targetCid
      ? allSessions.filter((s) => s.lastConversationId === targetCid && !s.lastIsNewChat)
      : [];
    // 未指定 conversationId 时仅投递给非空白新对话窗口，杜绝向新建空白页误发 /compact
    const nonBlankSessions = allSessions.filter((s) => !s.lastIsNewChat);
    const singleFallbackAllowed =
      allSessions.length === 1 &&
      !allSessions[0].lastIsNewChat &&
      (!allSessions[0].lastConversationId || allSessions[0].lastConversationId === targetCid);
    const targets = matched.length > 0 ? matched : (!targetCid ? nonBlankSessions : singleFallbackAllowed ? allSessions : []);
    for (const s of targets) {
      const payload = { id: parsed.id, docGen: s.docGen, type: actionType, conversationId: targetCid, ts: actionTs ?? Date.now() };
      const expr = `window.__agyPrismLayer2RunAction && window.__agyPrismLayer2RunAction(${JSON.stringify(payload)})`;
      const ctxArg = s.mainContextId !== null ? { contextId: s.mainContextId } : {};
      try {
        s.send('Runtime.evaluate', { expression: expr, ...ctxArg, silent: true });
      } catch {
        // 单窗口发送失败不影响其余目标
      }
    }
  } catch {
    try { if (existsSync(claimedPath)) unlinkSync(claimedPath); } catch { /* 忽略 */ }
  }
}

const bgIntervals: ReturnType<typeof setInterval>[] = [];

function recordSidecarLifecycleEvent(event: 'start' | 'exit' | 'error', detail = ''): void {
  try {
    mkdirSync(dataDir, { recursive: true });
    const filePath = join(dataDir, 'sidecar-health.json');
    const nowMs = Date.now();
    const cutoffMs = nowMs - 24 * 60 * 60_000;
    let events: Array<{ tsMs: number; event: 'start' | 'exit' | 'error'; pid: number; detail?: string }> = [];
    if (existsSync(filePath) && !lstatSync(filePath).isSymbolicLink()) {
      try {
        const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as { events?: unknown[] };
        if (Array.isArray(parsed.events)) {
          events = parsed.events
            .filter((item): item is { tsMs: number; event: 'start' | 'exit' | 'error'; pid: number; detail?: string } =>
              Boolean(item && typeof item === 'object' && typeof (item as { tsMs?: unknown }).tsMs === 'number' && (item as { tsMs: number }).tsMs >= cutoffMs)
            );
        }
      } catch {
        // 忽略损坏的历史健康文件
      }
    }
    const safeDetail = detail ? redactSecrets(detail).replace(/\s+/g, ' ').trim().slice(0, 160) : undefined;
    events.push({ tsMs: nowMs, event, pid: process.pid, ...(safeDetail ? { detail: safeDetail } : {}) });
    if (events.length > 30) events = events.slice(-30);
    const tmp = `${filePath}.${process.pid}.tmp`;
    writeFileSync(tmp, `${JSON.stringify({ updatedAtMs: nowMs, events }, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
    renameSync(tmp, filePath);
  } catch {
    // 健康埋点绝不影响主流程
  }
}

function gracefulExit(reason = 'signal'): void {
  if (exiting) return;
  exiting = true;
  recordSidecarLifecycleEvent('exit', reason);
  for (const timer of bgIntervals.splice(0, bgIntervals.length)) clearInterval(timer);
  stopSettingsWatcher?.(); stopSettingsWatcher = null;
  stopTaxonomyWatcher?.(); stopTaxonomyWatcher = null;
  stopProjectsWatcher?.(); stopProjectsWatcher = null;
  if (quickRetryTimer) clearTimeout(quickRetryTimer);
  quickRetryTimer = null;
  if (initialUpdateCheckTimer) clearTimeout(initialUpdateCheckTimer);
  initialUpdateCheckTimer = null;
  disposeMascotWarmSession();
  detachAll();
  setTimeout(() => process.exit(0), 140).unref?.();
}



let watchTickCount = 0;
let watchInFlight = false;

/** 轻量检测当前已打开会话 .db/.db-wal、transcript.jsonl、子代理状态与服务端 runState 变更，秒级主动推送前端实时刷新 */
async function watchActiveConversationChanges(): Promise<void> {
  if (activeSessions.size === 0 || watchInFlight) return;
  watchInFlight = true;
  watchTickCount++;
  try {
    const summaries = analyticsService.readSummariesMap();
    for (const session of activeSessions.values()) {
      if (!session.lastConversationId || session.lastIsNewChat) continue;
      const cid = session.lastConversationId;
      const nextDbStamp = analyticsService.getConversationDbStamp(cid);
      const nextTranscriptStamp = taskProgressService.getTranscriptStamp(cid);
      const nextSubagentStamp = computeSubagentWatchStamp(cid, summaries);
      const dbChanged = Boolean(nextDbStamp && nextDbStamp !== session.lastDbStamp);
      const transcriptChanged = Boolean(nextTranscriptStamp && nextTranscriptStamp !== session.lastTranscriptStamp);
      const subagentChanged = Boolean(session.lastSubagentStamp && nextSubagentStamp !== session.lastSubagentStamp);
      const hasTrackedSubagent = nextSubagentStamp.startsWith('n:1') || nextSubagentStamp.includes('|');

      let runStateChanged = false;
      if (
        !dbChanged &&
        !transcriptChanged &&
        !subagentChanged &&
        (session.lastRunState === 'RUN_STATE_RUNNING' || hasTrackedSubagent || watchTickCount % 3 === 0)
      ) {
        const nextRunState = await fetchConversationRunState(cid, 800);
        // 异步 RPC 期间若窗口已切换会话或进入新聊天，立即丢弃陈旧结果避免污染新会话状态
        if (session.lastConversationId !== cid || session.lastIsNewChat) continue;
        if (nextRunState !== null && nextRunState !== session.lastRunState) {
          session.lastRunState = nextRunState;
          runStateChanged = true;
        }
      }

      if (session.lastConversationId !== cid || session.lastIsNewChat) continue;

      if (!dbChanged && !transcriptChanged && !subagentChanged && !runStateChanged) {
        if (!session.lastSubagentStamp && nextSubagentStamp) session.lastSubagentStamp = nextSubagentStamp;
        continue;
      }
      if (nextDbStamp) session.lastDbStamp = nextDbStamp;
      if (nextTranscriptStamp) session.lastTranscriptStamp = nextTranscriptStamp;
      if (nextSubagentStamp) session.lastSubagentStamp = nextSubagentStamp;
      void session.pushTelemetry(false, cid, false).catch(() => {});
    }
  } finally {
    watchInFlight = false;
  }
}

/**
 * 后台跨会话雷达告警与低额度异步通知守护（每 30 秒低频巡检，仅在用户开启对应通知通道时生效）
 */
async function pollRadarAndQuotaAlerts(): Promise<void> {
  if (radarAlertInFlight) return;
  radarAlertInFlight = true;
  try {
    const settings = loadSettings(dataDir);
    const notif = settings.notifications;
    if (!notif.radarEnabled) return;
    if (!notif.soundEnabled && !notif.osNotifyEnabled && !(notif.webhookEnabled && notif.webhookUrl)) {
      return;
    }
    const summaries = analyticsService.readSummariesMap();
    const runStateByCid = new Map<string, ConversationRunState>();
    await enrichActiveSubagentRunStates(summaries, runStateByCid, { maxCandidates: 12 });
    const uiLocale = resolvePluginUiLocale();
    const snapshot = scanRadarSnapshot(analyticsService, {
      dataDir,
      stalledThresholdSec: notif.stalledThresholdSec,
      limit: 16,
      locale: uiLocale,
      ...(runStateByCid.size ? { runStateByCid } : {})
    });
    await evaluateAndDispatchRadarAlerts(dataDir, notif, snapshot, uiLocale);

    const nowMs = Date.now();
    if (isNotificationEventEnabled(notif, 'lowQuota') && nowMs - lastLowQuotaNotifyMs >= 30 * 60_000) {
      const quota = await quotaService.getQuota({
        forceRefresh: false,
        lowThresholdPercent: settings.quota.lowThresholdPercent,
        locale: uiLocale
      });
      const lowGroups = quota.groups.filter(
        (g) =>
          g.state === 'low' ||
          g.state === 'exhausted' ||
          g.buckets.some(
            (b) =>
              b.state === 'low' ||
              b.state === 'exhausted' ||
              (typeof b.remainingPercent === 'number' && Number.isFinite(b.remainingPercent) && b.remainingPercent <= settings.quota.lowThresholdPercent)
          )
      );
      if (lowGroups.length > 0) {
        const summary = lowGroups
          .map((g) => `${g.displayName}: ${g.buckets.map((b) => {
            if (typeof b.remainingPercent === 'number' && Number.isFinite(b.remainingPercent)) {
              return `${b.window} ${Math.round(b.remainingPercent)}%`;
            }
            if (typeof b.remainingAmount === 'number' && Number.isFinite(b.remainingAmount)) {
              return `${b.window} ${pickLocaleText(uiLocale, `剩余 ${b.remainingAmount}`, `${b.remainingAmount} left`)}`;
            }
            return `${b.window} ${pickLocaleText(uiLocale, '暂不可用', 'N/A')}`;
          }).join('/')}`)
          .join(pickLocaleText(uiLocale, '；', '; '));
        const res = await dispatchNotification(dataDir, notif, {
          kind: 'lowQuota',
          title: pickLocaleText(uiLocale, '模型额度低于预警阈值', 'Model quota below warning threshold'),
          body: summary,
          locale: uiLocale
        });
        if (res.sound.ok || res.osNotify.ok || res.webhook.ok) {
          lastLowQuotaNotifyMs = nowMs;
        }
      }
    }
  } catch {
    // 后台告警异常绝不影响主守护循环
  } finally {
    radarAlertInFlight = false;
  }
}

export { isAntigravityHostTarget, listHubTargets };

if (process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART !== '1') {
  recordSidecarLifecycleEvent('start', 'sidecar_boot');
  process.on('SIGTERM', () => gracefulExit('SIGTERM'));
  process.on('SIGINT', () => gracefulExit('SIGINT'));
  process.on('SIGHUP', () => gracefulExit('SIGHUP'));
  process.on('uncaughtException', (err) => {
    recordSidecarLifecycleEvent('error', `uncaughtException: ${err instanceof Error ? err.message : String(err)}`);
    gracefulExit('uncaughtException');
  });
  process.on('unhandledRejection', (reason) => {
    recordSidecarLifecycleEvent('error', `unhandledRejection: ${reason instanceof Error ? reason.message : String(reason)}`);
  });
  stopSettingsWatcher = watchSettingsChanges(() => {
    try {
      const { settings, structuralChanged } = syncSettings();
      if (settings.layer2Cdp.enabled && (structuralChanged || activeSessions.size === 0)) scheduleQuickRetry(120);
    } catch { /* 瞬时文件异常由常规轮询兜底。 */ }
  });
  lastPushedTaxonomyStamp = readTaxonomyFileStamp(dataDir);
  stopTaxonomyWatcher = watchTaxonomyChanges(() => {
    try {
      pushTaxonomyUpdateToActiveSessions(false);
    } catch { /* 瞬时文件异常由常规轮询兜底。 */ }
  });
  const initialProjectsDir = resolveOfficialProjectsDir();
  lastPushedProjectsStamp = readOfficialProjectsStamp(initialProjectsDir);
  stopProjectsWatcher = watchOfficialProjectsChanges(initialProjectsDir, () => {
    try {
      pushProjectsUpdateToActiveSessions(false);
    } catch { /* 瞬时文件异常由常规轮询兜底。 */ }
  });
  void pollLoop();
  initialUpdateCheckTimer = setTimeout(() => {
    initialUpdateCheckTimer = null;
    void pollPluginUpdateCheck();
  }, 8000);
  initialUpdateCheckTimer.unref?.();
  bgIntervals.push(
    setInterval(() => {
      void pollLoop();
    }, 6000),
    setInterval(() => {
      consumeHostActionQueue();
    }, 800),
    setInterval(() => {
      void watchActiveConversationChanges();
    }, 1200),
    setInterval(() => {
      void pollRadarAndQuotaAlerts();
    }, 30_000),
    setInterval(() => {
      void pollPluginUpdateCheck();
    }, 30 * 60_000)
  );

}
