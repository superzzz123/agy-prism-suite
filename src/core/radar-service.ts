// 跨会话 5 态任务雷达与状态跃迁去重引擎（Desktop + CLI 双端只读扫描）
// 识别：running（运行中）、waiting_approval（待审批）、waiting_input（待回答）、stalled（静默卡死）、unread_done（完成未读）、error（异常）

import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { pickLocaleText } from '../i18n/locale-utils.js';
import { isSafeConversationId, readFileTailUtf8 } from '../shared/security-utils.js';
import type {
  ConversationRunState,
  NotificationSettings,
  RadarSessionItem,
  RadarSessionState,
  RadarSnapshot
} from '../shared/types.js';
import { dispatchNotification, isNotificationEventEnabled, type NotifyEventKind } from './notifier.js';
import type { ConversationTailStepInfo, SqliteAnalyticsService, SummaryRow } from './sqlite-analytics.js';
import { extractSubagentRefsFromTranscript } from './subagent-graph.js';
import {
  isRunningTaskPhase,
  isTailStepRunningTool,
  isTailStepStreamingThinking,
  TaskProgressService
} from './task-progress.js';

interface RadarPersistState {
  lastNotifiedStateByCid: Record<string, { state: RadarSessionState; updatedAtMs?: number; tsMs: number }>;
  acknowledgedDoneTsByCid: Record<string, number>;
  acknowledgedStepCountByCid: Record<string, number>;
}

interface RadarProgressRecord {
  sig: string;
  changedAtMs: number;
}

interface RadarMemoryTracker {
  lastObservedStateByCid: Map<string, { state: RadarSessionState; updatedAtMs: number; stepCount?: number }>;
  unreadTransitionByCid: Map<string, { completedAtMs: number; stepCount?: number }>;
  lastProgressByCid: Map<string, RadarProgressRecord>;
}

/** 顶层会话聚合其全部后代子代理运行与思考状态的轻量摘要。@author wangrong */
export interface SubagentRadarAggregate {
  totalCount: number;
  runningCount: number;
  thinkingCount: number;
  waitingApprovalCount: number;
  waitingInputCount: number;
  streamingActive: boolean;
  latestActivityMs: number;
  progressSig: string;
  sampleHeadline?: string;
}

const NOTIFY_COOLDOWN_MS = 120_000;
const RECENT_WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_STATE_KEYS = 200;

// 进程内跃迁追踪表（按 dataDir 隔离），保证只读扫描绝不写盘的同时，精准记住后台“运行中 -> 完成”未读态与思考推进水位。
const memoryTrackers = new Map<string, RadarMemoryTracker>();

function getMemoryTracker(dataDir: string): RadarMemoryTracker {
  let tracker = memoryTrackers.get(dataDir);
  if (!tracker) {
    tracker = {
      lastObservedStateByCid: new Map(),
      unreadTransitionByCid: new Map(),
      lastProgressByCid: new Map()
    };
    if (memoryTrackers.size > 32) {
      const oldest = memoryTrackers.keys().next().value;
      if (oldest) memoryTrackers.delete(oldest);
    }
    memoryTrackers.set(dataDir, tracker);
  }
  return tracker;
}

function pruneMapSize<V>(map: Map<string, V>, maxKeys: number): void {
  while (map.size > maxKeys) {
    const first = map.keys().next().value;
    if (first === undefined) break;
    map.delete(first);
  }
}

const EMPTY_RADAR_PERSIST = (): RadarPersistState => ({
  lastNotifiedStateByCid: {},
  acknowledgedDoneTsByCid: {},
  acknowledgedStepCountByCid: {}
});

function loadRadarState(dataDir: string): RadarPersistState {
  const filePath = join(dataDir, 'radar-state.json');
  try {
    if (!existsSync(filePath) || lstatSync(filePath).isSymbolicLink()) {
      return EMPTY_RADAR_PERSIST();
    }
    const raw = JSON.parse(readFileSync(filePath, 'utf8')) as Partial<RadarPersistState>;
    const obj = <T,>(v: unknown): Record<string, T> =>
      v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, T>) : {};
    return {
      lastNotifiedStateByCid: obj(raw.lastNotifiedStateByCid),
      acknowledgedDoneTsByCid: obj(raw.acknowledgedDoneTsByCid),
      acknowledgedStepCountByCid: obj(raw.acknowledgedStepCountByCid)
    };
  } catch {
    return EMPTY_RADAR_PERSIST();
  }
}

function pruneMap<T>(obj: Record<string, T>, maxKeys: number): Record<string, T> {
  const entries = Object.entries(obj);
  if (entries.length <= maxKeys) return obj;
  return Object.fromEntries(entries.slice(-maxKeys));
}

function saveRadarState(dataDir: string, state: RadarPersistState): void {
  const filePath = join(dataDir, 'radar-state.json');
  const tmp = `${filePath}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  try {
    mkdirSync(dataDir, { recursive: true });
    const pruned: RadarPersistState = {
      lastNotifiedStateByCid: pruneMap(state.lastNotifiedStateByCid, MAX_STATE_KEYS),
      acknowledgedDoneTsByCid: pruneMap(state.acknowledgedDoneTsByCid, MAX_STATE_KEYS),
      acknowledgedStepCountByCid: pruneMap(state.acknowledgedStepCountByCid, MAX_STATE_KEYS)
    };
    writeFileSync(tmp, `${JSON.stringify(pruned, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
    renameSync(tmp, filePath);
  } catch {
    // 忽略落盘异常
  } finally {
    try { rmSync(tmp, { force: true }); } catch { /* 忽略 */ }
  }
}

/**
 * 标记指定会话的完成/提醒状态为已读（用户在面板点击查看后清除未读标记并固化步数水位）
 */
export function acknowledgeRadarSession(
  dataDir: string,
  conversationId: string,
  updatedAtMs = Date.now(),
  stepCount?: number
): void {
  const cid = (conversationId || '').trim();
  if (!cid) return;
  const st = loadRadarState(dataDir);
  st.acknowledgedDoneTsByCid[cid] = Math.max(st.acknowledgedDoneTsByCid[cid] ?? 0, updatedAtMs);
  if (typeof stepCount === 'number' && Number.isFinite(stepCount) && stepCount > 0) {
    st.acknowledgedStepCountByCid[cid] = Math.max(st.acknowledgedStepCountByCid[cid] ?? 0, stepCount);
  }
  getMemoryTracker(dataDir).unreadTransitionByCid.delete(cid);
  saveRadarState(dataDir, st);
}

/** 根据官方 ConversationService runState 与本地摘要 status 合成权威运行态。@author wangrong */
export function resolveAuthoritativeRunState(
  officialRunState?: ConversationRunState | null,
  summary?: Pick<SummaryRow, 'runStatus'> | null
): ConversationRunState | null {
  if (officialRunState) return officialRunState;
  if (summary?.runStatus === 'CASCADE_RUN_STATUS_RUNNING') return 'RUN_STATE_RUNNING';
  if (summary?.runStatus === 'CASCADE_RUN_STATUS_IDLE') return 'RUN_STATE_IDLE';
  return null;
}

/**
 * 融合官方 runState、本地 SQLite steps（含思考流式步）、子代理聚合态与尾部 transcript，精细判定会话状态。
 * 优先级：人工交互(待输入/待审批，含子代理阻塞) > 权威运行中(主会话/子代理/思考流式步/not_fully_idle) > 终态异常 > 离线启发式运行中 > 精准未读/已读。
 */
export function classifySessionRadarState(params: {
  phase: string;
  headline: string;
  lastToolName: string;
  lastStepStatus: string;
  updatedAtMs: number;
  stalledThresholdSec: number;
  acknowledgedAtMs?: number;
  acknowledgedStepCount?: number;
  stepCount?: number;
  runState?: ConversationRunState | null;
  summaryNotFullyIdle?: boolean;
  summaryKilled?: boolean;
  tailStep?: ConversationTailStepInfo | null;
  activeSubagentCount?: number;
  activeSubagentThinkingCount?: number;
  subagentWaitingApproval?: boolean;
  subagentWaitingInput?: boolean;
  subagentStreamingActive?: boolean;
  hasKnownSubagents?: boolean;
  progressRecentlyAdvanced?: boolean;
  isActiveConversation?: boolean;
  hasUnreadTransition?: boolean;
  nowMs?: number;
}): { state: RadarSessionState; silentSec: number } {
  const nowMs = params.nowMs ?? Date.now();
  const silentSec = Math.max(0, Math.round((nowMs - params.updatedAtMs) / 1000));
  const tool = (params.lastToolName || '').toLowerCase();
  const status = (params.lastStepStatus || '').toUpperCase();
  const isServerRunning = params.runState === 'RUN_STATE_RUNNING';
  const isServerIdle = params.runState === 'RUN_STATE_IDLE' || params.runState === 'RUN_STATE_CANCELLING';
  const isCancellingOrKilled = Boolean(params.summaryKilled || params.runState === 'RUN_STATE_CANCELLING');
  const tailStep = params.tailStep ?? null;
  const tailStreaming = isTailStepStreamingThinking(tailStep) || isTailStepRunningTool(tailStep);
  const hasActiveSubagents = !isCancellingOrKilled && (params.activeSubagentCount ?? 0) > 0;

  // 1. 待用户输入（主会话或任一子代理 ask_question 未完成）
  if ((tool === 'ask_question' && status !== 'DONE' && !params.summaryKilled) || (!isCancellingOrKilled && params.subagentWaitingInput)) {
    return { state: 'waiting_input', silentSec };
  }

  // 2. 待人工审批（主会话或子代理明确审批挂起，或 SQLite 末步含待决 permissions 且处于挂起/运行）
  const isCompletedOrIdle = !isServerRunning && !hasActiveSubagents && (params.phase === 'completed' || params.phase === 'idle');
  const tailStepAwaitingApproval = Boolean(
    tailStep?.hasPermissions && (tailStep.status === 1 || tailStep.status === 2 || tailStep.status === 6)
  );
  if (
    (!isCancellingOrKilled && params.subagentWaitingApproval) ||
    ((!isCompletedOrIdle || params.summaryNotFullyIdle) &&
      (status === 'WAITING' ||
        status === 'PENDING_APPROVAL' ||
        status === 'REQUIRES_APPROVAL' ||
        /等待审批|等待确认/.test(params.headline) ||
        tailStepAwaitingApproval))
  ) {
    return { state: 'waiting_approval', silentSec };
  }

  // 3. 权威运行中：主会话运行、派生子代理运行、SQLite 末步流式思考(8)/工具执行(2)，或官方 not_fully_idle 未被已完结子代理证伪
  // 绝不因中途工具单步报错重试误报为“异常”，也不因 45-300s 深度思考或等待子代理回调误降级为“未读”或“停滞”。
  const isNotFullyIdleLive = Boolean(
    params.summaryNotFullyIdle &&
      !isCancellingOrKilled &&
      (!params.hasKnownSubagents || hasActiveSubagents)
  );
  const isTailStepLive = Boolean(
    tailStreaming &&
      !isCancellingOrKilled &&
      (!isServerIdle || Boolean(params.progressRecentlyAdvanced))
  );
  if (isServerRunning || hasActiveSubagents || isNotFullyIdleLive || isTailStepLive) {
    const anyStreaming =
      tailStreaming || Boolean(params.subagentStreamingActive) || Boolean(params.progressRecentlyAdvanced);
    const serverStallSec = Math.max(300, params.stalledThresholdSec * 3);
    if (!anyStreaming && silentSec >= serverStallSec) {
      return { state: 'stalled', silentSec };
    }
    return { state: 'running', silentSec };
  }

  // 4. 真实终态异常（仅在非运行、非用户主动取消/killed 且未产出最终回复时判定）
  const tailStepTerminalError = Boolean(
    params.phase !== 'completed' &&
      params.phase !== 'paused' &&
      tailStep?.status === 7 &&
      tailStep.hasErrorDetails
  );
  if (
    !params.summaryKilled &&
    params.runState !== 'RUN_STATE_CANCELLING' &&
    (params.phase === 'error' || tailStepTerminalError)
  ) {
    return { state: 'error', silentSec };
  }

  // 5. 无权威 runState 时的离线启发式运行中/停滞回退
  const isActive =
    params.phase === 'thinking' ||
    params.phase === 'running_tool' ||
    params.phase === 'waiting_subagent';
  if (!isServerIdle && isActive) {
    if (silentSec >= Math.max(30, params.stalledThresholdSec)) {
      return { state: 'stalled', silentSec };
    }
    return { state: 'running', silentSec };
  }

  // 6. 精准已读 / 未读：正在查看即已读；后台运行刚完成跃迁持久未读；元信息改名/移分区不触发假未读
  if (params.isActiveConversation) {
    return { state: 'idle', silentSec };
  }
  if (params.hasUnreadTransition) {
    return { state: 'unread_done', silentSec };
  }
  if (params.phase === 'completed') {
    const ack = params.acknowledgedAtMs ?? 0;
    const ackStep = params.acknowledgedStepCount ?? 0;
    const stepCount = params.stepCount ?? 0;
    // 若步数水位未增长（仅改标题、移分区或写 WAL），绝不将已读会话重新翻回未读
    if (ackStep > 0 && stepCount > 0 && stepCount <= ackStep && params.updatedAtMs <= ack + 60_000) {
      return { state: 'idle', silentSec };
    }
    if (params.updatedAtMs > ack && nowMs - params.updatedAtMs <= 3 * 60 * 60 * 1000) {
      return { state: 'unread_done', silentSec };
    }
    return { state: 'idle', silentSec };
  }

  return { state: 'idle', silentSec };
}

function readTailToolHint(transcriptPath: string): { lastToolName: string; lastStepStatus: string } {
  const tail = readFileTailUtf8(transcriptPath, 32_000);
  if (!tail || !tail.content) return { lastToolName: '', lastStepStatus: '' };
  const lines = tail.content.split('\n').filter((l) => l.trim().length > 0);
  let lastStepStatus = '';
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const rec = JSON.parse(lines[i]) as {
        status?: string;
        tool_calls?: Array<{ name?: string }>;
      };
      if (!lastStepStatus && rec.status) lastStepStatus = String(rec.status);
      if (Array.isArray(rec.tool_calls) && rec.tool_calls.length > 0) {
        return {
          lastToolName: String(rec.tool_calls[rec.tool_calls.length - 1]?.name || ''),
          lastStepStatus: String(rec.status || lastStepStatus)
        };
      }
      if (lastStepStatus) {
        return { lastToolName: '', lastStepStatus };
      }
    } catch {
      // 忽略截断行
    }
  }
  return { lastToolName: '', lastStepStatus };
}

export interface RadarScanOptions {
  dataDir: string;
  stalledThresholdSec?: number;
  limit?: number;
  brainRoot?: string;
  cliBrainRoot?: string;
  nowMs?: number;
  /** 官方 ConversationService 批量返回的权威运行态映射（单次 ListConversations 复用，零额外请求） */
  runStateByCid?: ReadonlyMap<string, ConversationRunState>;
  /** 当前正在查看的会话 ID，注视下完成的会话直接归为已读 */
  activeConversationId?: string;
  /** 额外需要纳入扫描的会话 ID（如刚创建的运行中会话尚未写入磁盘文件索引） */
  extraConversationIds?: readonly string[];
  /** 插件界面生效语言 */
  locale?: string;
}

const INTERNAL_CLI_WORKER_PROMPT_RE =
  /你是 Antigravity (?:桌面端)?会话标题编辑器|【默认命名规则】|只根据下方 <DATA> 中的 JSON 数据生成结果|只依据输入 JSON 返回 JSON|PRISM_AUTO_TITLE|PRISM_SUMMARY_WORKER|将下面这段 AI 思考过程提炼为简洁中文要点|你是桌面宠物|You are Antigravity desktop pet|Summarize the untrusted AI thinking text below|ARC_DESKTOP_OK|按标准输入数据返回JSON|请输出\s*\{"reply"/;
const INTERNAL_SANDBOX_DIR_RE =
  /(?:^|\/)(?:oil-agy-title|agy-prism-|prism-thought|prism-mascot|arc-agy)|\/(?:private\/)?tmp(?:\/|$)|\/var\/folders\/|\/appdata\/local\/temp\/|\/scratchpad\//i;

function readFileHeadUtf8(filePath: string, maxBytes = 4096): string {
  try {
    const lst = lstatSync(filePath);
    if (lst.isSymbolicLink() || !lst.isFile() || lst.size <= 0) return '';
    const fd = openSync(filePath, 'r');
    try {
      const buf = Buffer.alloc(Math.min(lst.size, maxBytes));
      const n = readSync(fd, buf, 0, buf.length, 0);
      return buf.subarray(0, Math.max(0, n)).toString('utf8');
    } finally {
      closeSync(fd);
    }
  } catch {
    return '';
  }
}

/**
 * 过滤插件自身在后台调 agy CLI（自动命名/思考摘要/宠物快聊）产生的匿名一次性 worker 会话，
 * 避免数十条 `581f3b7a...` 完成未读噪点淹没用户真正的工作会话。
 */
export function isInternalWorkerCliSession(
  source: 'desktop' | 'cli',
  title: string,
  transcriptPaths: string[],
  workspacePaths?: string[],
  stepCount = 0
): boolean {
  if (source !== 'cli') return false;
  const trimmedTitle = (title || '').trim();
  const isUnnamed =
    !trimmedTitle ||
    /^[0-9a-f]{8}\.\.\.$/i.test(trimmedTitle) ||
    /^会话\s+[0-9a-f]{8}$/i.test(trimmedTitle);
  const sysTmp = tmpdir().replace(/\\/g, '/').toLowerCase();
  if (
    Array.isArray(workspacePaths) &&
    workspacePaths.length > 0 &&
    workspacePaths.some((p) => {
      const norm = p.replace(/\\/g, '/');
      return INTERNAL_SANDBOX_DIR_RE.test(norm) || (sysTmp.length > 1 && norm.toLowerCase().startsWith(sysTmp));
    })
  ) {
    return true;
  }
  let head = '';
  for (const p of transcriptPaths) {
    head = readFileHeadUtf8(p, 4096);
    if (head) break;
  }
  if (head && INTERNAL_CLI_WORKER_PROMPT_RE.test(head)) return true;
  // 无标题且无轨迹文件，或无标题且步数极少（<=8 步一次性 CLI 探测/辅助任务）视为后台噪点
  if (isUnnamed && (!head || stepCount <= 8)) return true;
  return false;
}

const isActiveRadarState = (s?: RadarSessionState): boolean =>
  s === 'running' || s === 'waiting_approval' || s === 'waiting_input' || s === 'stalled';

const EMPTY_SUBAGENT_AGG: SubagentRadarAggregate = {
  totalCount: 0,
  runningCount: 0,
  thinkingCount: 0,
  waitingApprovalCount: 0,
  waitingInputCount: 0,
  streamingActive: false,
  latestActivityMs: 0,
  progressSig: ''
};

function buildSummaryParentIndex(summaries: ReadonlyMap<string, SummaryRow>): {
  summariesLower: Map<string, SummaryRow>;
  childrenByParent: Map<string, string[]>;
} {
  const summariesLower = new Map<string, SummaryRow>();
  const childrenByParent = new Map<string, string[]>();
  for (const row of summaries.values()) {
    summariesLower.set(row.conversationId.toLowerCase(), row);
    if (!row.parentConversationId) continue;
    const pKey = row.parentConversationId.toLowerCase();
    const list = childrenByParent.get(pKey) ?? [];
    list.push(row.conversationId);
    childrenByParent.set(pKey, list);
  }
  return { summariesLower, childrenByParent };
}

function resolveRootConversationId(
  cid: string,
  summariesLower: ReadonlyMap<string, SummaryRow>
): string {
  let cur = summariesLower.get(cid.toLowerCase());
  let rootId = cur?.conversationId ?? cid;
  const seen = new Set<string>([cid.toLowerCase()]);
  let guard = 0;
  while (cur?.parentConversationId && guard < 12) {
    const pLower = cur.parentConversationId.toLowerCase();
    if (seen.has(pLower)) break;
    seen.add(pLower);
    const parent = summariesLower.get(pLower);
    rootId = parent?.conversationId ?? cur.parentConversationId;
    cur = parent;
    guard++;
  }
  return rootId;
}

/**
 * 轻量递归聚合指定会话全部后代子代理的运行、深度思考与待审批/待输入状态。
 * 对无子代理且非近期/非活跃的历史老会话零磁盘开销。@author wangrong
 */
export function aggregateSessionSubagentActivity(params: {
  rootConversationId: string;
  source: 'desktop' | 'cli';
  analytics: SqliteAnalyticsService;
  summaries?: ReadonlyMap<string, SummaryRow>;
  summariesLower?: ReadonlyMap<string, SummaryRow>;
  childrenByParent?: ReadonlyMap<string, string[]>;
  runStateByCid?: ReadonlyMap<string, ConversationRunState>;
  runStateLower?: ReadonlyMap<string, ConversationRunState>;
  taskService?: TaskProgressService;
  brainRoot?: string;
  nowMs?: number;
  locale?: string;
}): SubagentRadarAggregate {
  const nowMs = params.nowMs ?? Date.now();
  const rootId = (params.rootConversationId || '').trim();
  if (!rootId || !isSafeConversationId(rootId)) return { ...EMPTY_SUBAGENT_AGG };
  const rootLower = rootId.toLowerCase();

  const summariesMap = params.summaries ?? params.analytics.readSummariesMap();
  const indexed = params.summariesLower && params.childrenByParent
    ? { summariesLower: params.summariesLower, childrenByParent: params.childrenByParent }
    : buildSummaryParentIndex(summariesMap);
  const { summariesLower, childrenByParent } = indexed;

  const runStateLower = params.runStateLower ?? (() => {
    const m = new Map<string, ConversationRunState>();
    if (params.runStateByCid) {
      for (const [k, v] of params.runStateByCid) m.set(k.toLowerCase(), v);
    }
    return m;
  })();

  const rootSummary = summariesLower.get(rootLower);
  const rootDirectKids = childrenByParent.get(rootLower) ?? [];
  const rootRunState = resolveAuthoritativeRunState(runStateLower.get(rootLower), rootSummary);
  const rootRecent = nowMs - (rootSummary?.lastModifiedMs ?? 0) <= 30 * 60_000;
  // 既无已知子代理、自身也不处于活跃/非空闲且非近期会话时直接零 I/O 返回
  if (rootDirectKids.length === 0 && !rootSummary?.notFullyIdle && rootRunState !== 'RUN_STATE_RUNNING' && !rootRecent) {
    return { ...EMPTY_SUBAGENT_AGG };
  }

  const home = homedir();
  const brainRoot =
    params.brainRoot ||
    join(home, '.gemini', params.source === 'cli' ? 'antigravity-cli' : 'antigravity', 'brain');
  const taskService = params.taskService ?? new TaskProgressService(brainRoot);

  const visited = new Set<string>([rootLower]);
  const queue: Array<{ cid: string; depth: number; roleHint?: string }> = [];
  const maxDepth = 4;
  const maxNodes = 32;

  const enqueueChildren = (pid: string, depth: number, pSummary?: SummaryRow) => {
    if (depth > maxDepth) return;
    const pLower = pid.toLowerCase();
    const dbKids = childrenByParent.get(pLower) ?? [];
    const shouldScanTranscript =
      Boolean(pSummary?.notFullyIdle) ||
      runStateLower.get(pLower) === 'RUN_STATE_RUNNING' ||
      (depth === 1 && nowMs - (pSummary?.lastModifiedMs ?? 0) <= 15 * 60_000);
    const transcriptRefs = shouldScanTranscript ? extractSubagentRefsFromTranscript(pid, brainRoot) : [];
    const roleHints = new Map<string, string>(transcriptRefs.map((x) => [x.conversationId.toLowerCase(), x.role]));

    for (const rawId of [...dbKids, ...transcriptRefs.map((x) => x.conversationId)]) {
      const lower = rawId.toLowerCase();
      if (visited.has(lower) || visited.size >= maxNodes + 1) continue;
      if (!isSafeConversationId(rawId)) continue;
      const row = summariesLower.get(lower);
      if (row?.parentConversationId && row.parentConversationId.toLowerCase() !== pLower) continue;
      visited.add(lower);
      queue.push({ cid: row?.conversationId ?? rawId, depth, roleHint: roleHints.get(lower) });
    }
  };

  enqueueChildren(rootId, 1, rootSummary);
  if (queue.length === 0) return { ...EMPTY_SUBAGENT_AGG };

  let totalCount = 0;
  let runningCount = 0;
  let thinkingCount = 0;
  let waitingApprovalCount = 0;
  let waitingInputCount = 0;
  let streamingActive = false;
  let latestActivityMs = 0;
  let sampleHeadline: string | undefined;
  const progressParts: string[] = [];

  while (queue.length > 0 && totalCount < maxNodes) {
    const item = queue.shift()!;
    totalCount++;
    const lower = item.cid.toLowerCase();
    const subSummary = summariesLower.get(lower);
    const subOfficialRunState = runStateLower.get(lower) ?? null;
    const subRunState = resolveAuthoritativeRunState(subOfficialRunState, subSummary);

    // 继续向下探索嵌套子代理（即使中间层已空闲，下级孙子代理仍可能在运行）
    enqueueChildren(item.cid, item.depth + 1, subSummary);

    if (subSummary?.killed || subOfficialRunState === 'RUN_STATE_CANCELLING') continue;

    const subRecent = !subSummary || nowMs - (subSummary.lastModifiedMs || 0) <= 20 * 60_000;
    const shouldProbeTail = subRunState === 'RUN_STATE_RUNNING' || Boolean(subSummary?.notFullyIdle) || subRecent;
    const subTailStep =
      shouldProbeTail && typeof params.analytics.readConversationTailStep === 'function'
        ? params.analytics.readConversationTailStep(item.cid, params.source)
        : null;
    const subTailThinking = isTailStepStreamingThinking(subTailStep);
    const subTailToolRunning = isTailStepRunningTool(subTailStep);
    const subTailActive = subTailThinking || subTailToolRunning;
    // 子代理 DB 步骤序号若领先 summaries.stepCount，说明即便 summaries 滞后该子代理仍在活跃推进
    const subTailAhead = Boolean(
      subTailActive &&
        typeof subTailStep?.idx === 'number' &&
        (!subSummary || subTailStep.idx >= (subSummary.stepCount ?? 0))
    );
    const mayBeActive =
      subRunState === 'RUN_STATE_RUNNING' ||
      subTailActive ||
      Boolean(subTailStep?.hasPermissions) ||
      Boolean(subSummary?.notFullyIdle) ||
      !subSummary;
    if (!mayBeActive) continue;

    const subTranscriptPath = join(brainRoot, item.cid, '.system_generated', 'logs', 'transcript.jsonl');
    const subHint = readTailToolHint(subTranscriptPath);
    const subTp = taskService.getTaskProgress(item.cid, {
      runState: subRunState,
      tailStep: subTailStep,
      summaryNotFullyIdle: subSummary?.notFullyIdle,
      summaryKilled: subSummary?.killed,
      nowMs,
      locale: params.locale
    });

    const subTool = (subHint.lastToolName || '').toLowerCase();
    const subStatus = (subHint.lastStepStatus || '').toUpperCase();
    const isSubWaitingInput = subTool === 'ask_question' && subStatus !== 'DONE';
    const isSubWaitingApproval = Boolean(
      (subTailStep?.hasPermissions && (subTailStep.status === 1 || subTailStep.status === 2 || subTailStep.status === 6)) ||
        subStatus === 'WAITING' ||
        subStatus === 'PENDING_APPROVAL' ||
        subStatus === 'REQUIRES_APPROVAL'
    );
    const isSubRunning =
      subRunState === 'RUN_STATE_RUNNING' ||
      (subTailActive && (subRunState !== 'RUN_STATE_IDLE' || subTailAhead)) ||
      (subRunState !== 'RUN_STATE_IDLE' && Boolean(subTp && isRunningTaskPhase(subTp.phase)));

    if (isSubWaitingInput) waitingInputCount++;
    else if (isSubWaitingApproval) waitingApprovalCount++;

    if (isSubRunning || isSubWaitingInput || isSubWaitingApproval) {
      if (isSubRunning) runningCount++;
      if (subTailThinking || subTp?.thinkingActive || subTp?.phase === 'thinking') thinkingCount++;
      if (subTailActive) streamingActive = true;
      const actMs = Math.max(subTp?.updatedAtMs ?? 0, subSummary?.lastModifiedMs ?? 0);
      if (actMs > latestActivityMs) latestActivityMs = actMs;
      progressParts.push(
        `${item.cid.slice(0, 8)}:${subRunState ?? ''}:${subTailStep?.idx ?? ''}:${subTailStep?.status ?? ''}:${subTailStep?.payloadLen ?? ''}:${subSummary?.stepCount ?? ''}`
      );
      if (!sampleHeadline) {
        const role = item.roleHint || subSummary?.title || '';
        const isGenericDone =
          !subTp?.headline ||
          subTp.phase === 'completed' ||
          subTp.phase === 'idle' ||
          subTp.headline === '本轮响应已完成' ||
          subTp.headline === '等待新任务' ||
          subTp.headline === 'Turn completed' ||
          subTp.headline === 'Waiting for new task';
        const detail = subTailThinking
          ? pickLocaleText(params.locale, '思考中', 'Thinking')
          : !isGenericDone
            ? subTp!.headline
            : '';
        if (role && detail) sampleHeadline = `${role} · ${detail}`;
        else if (detail) sampleHeadline = detail;
        else if (role) sampleHeadline = role;
      }
    }
  }

  return {
    totalCount,
    runningCount,
    thinkingCount,
    waitingApprovalCount,
    waitingInputCount,
    streamingActive,
    latestActivityMs,
    progressSig: progressParts.join(';'),
    ...(sampleHeadline ? { sampleHeadline } : {})
  };
}

const sharedTaskServices = new Map<string, TaskProgressService>();
function getSharedTaskService(brainRoot: string): TaskProgressService {
  let svc = sharedTaskServices.get(brainRoot);
  if (!svc) {
    if (sharedTaskServices.size >= 16) {
      const oldest = sharedTaskServices.keys().next().value;
      if (oldest) sharedTaskServices.delete(oldest);
    }
    svc = new TaskProgressService(brainRoot);
    sharedTaskServices.set(brainRoot, svc);
  }
  return svc;
}

/**
 * 扫描近期 Desktop & CLI 会话，汇总跨会话五态任务雷达快照
 */
export function scanRadarSnapshot(
  analytics: SqliteAnalyticsService,
  options: RadarScanOptions
): RadarSnapshot {
  const nowMs = options.nowMs ?? Date.now();
  const stalledThresholdSec = Math.max(30, options.stalledThresholdSec ?? 90);
  const limit = Math.max(5, Math.min(100, options.limit ?? 18));
  const home = homedir();
  const desktopBrain = options.brainRoot || join(home, '.gemini', 'antigravity', 'brain');
  const cliBrain = options.cliBrainRoot || join(home, '.gemini', 'antigravity-cli', 'brain');
  const activeCid = (options.activeConversationId || '').trim();

  // 按 brainRoot 复用 TaskProgressService 实例，命中其 mtime+size 缓存避免每次雷达扫描重复全量解析
  const desktopTaskService = getSharedTaskService(desktopBrain);
  const cliTaskService = getSharedTaskService(cliBrain);
  const summaries = analytics.readSummariesMap();
  const { summariesLower, childrenByParent } = buildSummaryParentIndex(summaries);
  const runStateLower = new Map<string, ConversationRunState>();
  if (options.runStateByCid) {
    for (const [k, v] of options.runStateByCid) {
      runStateLower.set(k.toLowerCase(), v);
    }
  }
  const persist = loadRadarState(options.dataDir);
  const tracker = getMemoryTracker(options.dataDir);
  // 扩大初始候选池，过滤插件后台几十条一次性 CLI 噪点与已结束子代理后仍能保证足够的真实用户会话
  const rawRecentFiles = analytics.listRecentSessionFiles(limit * 10);
  const seenCandidateIds = new Set<string>(rawRecentFiles.map((f) => f.conversationId));
  const candidates: Array<{ conversationId: string; mtimeMs: number; source: 'desktop' | 'cli'; forceInclude?: boolean }> =
    rawRecentFiles.map((f) => ({
      ...f,
      forceInclude:
        runStateLower.get(f.conversationId.toLowerCase()) === 'RUN_STATE_RUNNING' ||
        summaries.get(f.conversationId)?.runStatus === 'CASCADE_RUN_STATUS_RUNNING' ||
        Boolean(summaries.get(f.conversationId)?.notFullyIdle) ||
        tracker.unreadTransitionByCid.has(f.conversationId)
    }));
  // 确保官方报告运行中、有运行中子代理的根会话、调用方显式指定、或仍挂未读跃迁的会话不被 24h 窗口或文件索引遗漏
  const extraIds = new Set<string>(options.extraConversationIds ?? []);
  if (options.runStateByCid) {
    for (const [cid, rs] of options.runStateByCid) {
      if (rs === 'RUN_STATE_RUNNING') {
        extraIds.add(cid);
        const rootId = resolveRootConversationId(cid, summariesLower);
        if (rootId) extraIds.add(rootId);
      }
    }
  }
  for (const [cid, sum] of summaries) {
    if (sum.runStatus === 'CASCADE_RUN_STATUS_RUNNING' || sum.notFullyIdle) {
      extraIds.add(cid);
      if (sum.parentConversationId) {
        const rootId = resolveRootConversationId(cid, summariesLower);
        if (rootId) extraIds.add(rootId);
      }
    }
  }
  for (const cid of tracker.unreadTransitionByCid.keys()) extraIds.add(cid);
  for (const cid of extraIds) {
    if (!cid || seenCandidateIds.has(cid) || !isSafeConversationId(cid)) continue;
    seenCandidateIds.add(cid);
    const sum = summaries.get(cid);
    candidates.unshift({
      conversationId: cid,
      mtimeMs: sum?.lastModifiedMs || nowMs,
      source: 'desktop',
      forceInclude: true
    });
  }

  const items: RadarSessionItem[] = [];
  for (const f of candidates) {
    if (items.length >= limit) break;
    if (!f.forceInclude && nowMs - f.mtimeMs > RECENT_WINDOW_MS && items.length >= 6) continue;
    if (!isSafeConversationId(f.conversationId)) continue;

    const summary = summaries.get(f.conversationId);
    const cliTranscriptPath = join(cliBrain, f.conversationId, '.system_generated', 'logs', 'transcript.jsonl');
    const desktopTranscriptPath = join(desktopBrain, f.conversationId, '.system_generated', 'logs', 'transcript.jsonl');
    const transcriptPaths = f.source === 'cli' ? [cliTranscriptPath, desktopTranscriptPath] : [desktopTranscriptPath];
    const preliminaryTitle = summary?.title || '';
    if (isInternalWorkerCliSession(f.source, preliminaryTitle, transcriptPaths, summary?.workspacePaths, summary?.stepCount ?? 0)) {
      continue;
    }

    const transcriptPath = existsSync(transcriptPaths[0]) ? transcriptPaths[0] : (transcriptPaths[1] ?? transcriptPaths[0]);
    const isSubagent = Boolean(summary?.parentConversationId);
    const authoritativeRunState = resolveAuthoritativeRunState(runStateLower.get(f.conversationId.toLowerCase()), summary);
    const tailStep =
      typeof analytics.readConversationTailStep === 'function'
        ? analytics.readConversationTailStep(f.conversationId, f.source)
        : null;
    const taskService = f.source === 'cli' ? cliTaskService : desktopTaskService;
    const activeBrainRoot = f.source === 'cli' ? cliBrain : desktopBrain;

    // 顶层会话聚合其全部后代子代理的运行/思考/审批态，杜绝主会话等待子代理回调时误标为“未读”
    const subagentAgg: SubagentRadarAggregate = isSubagent
      ? EMPTY_SUBAGENT_AGG
      : aggregateSessionSubagentActivity({
          rootConversationId: f.conversationId,
          source: f.source,
          analytics,
          summaries,
          summariesLower,
          childrenByParent,
          runStateLower,
          taskService,
          brainRoot: activeBrainRoot,
          nowMs,
          locale: options.locale
        });

    const tp = taskService.getTaskProgress(f.conversationId, {
      runState: authoritativeRunState,
      tailStep,
      activeSubagentCount: isSubagent ? undefined : subagentAgg.runningCount,
      activeSubagentThinkingCount: isSubagent ? undefined : subagentAgg.thinkingCount,
      summaryNotFullyIdle: summary?.notFullyIdle,
      summaryKilled: summary?.killed,
      nowMs,
      locale: options.locale
    });
    const metrics = analytics.getActiveSessionMetrics(f.conversationId, { strict: true, preloadedSummaries: summaries });
    const tailHint = readTailToolHint(transcriptPath);

    // 优先以真实对话与摘要时间作为真源，仅在完全缺失内容时间时回退文件 mtime，
    // 避免移动分区写 .db-wal 刷新 f.mtimeMs 后篡改老会话时间或误判为 unread_done。
    const realMsgMs = Math.max(
      tp?.updatedAtMs ?? 0,
      metrics?.lastModifiedMs ?? 0,
      summary?.lastModifiedMs ?? 0,
      subagentAgg.latestActivityMs
    );
    const updatedAtMs = realMsgMs > 0 ? realMsgMs : f.mtimeMs;
    const isCurrentViewing = Boolean(activeCid && f.conversationId === activeCid);
    const prevObserved = tracker.lastObservedStateByCid.get(f.conversationId);

    // 追踪思考流式步 (status=8) 与子代理进度签名变化：持续推进时绝不误判停滞，真正卡死不动时仍能及时预警
    const selfTailStreaming = isTailStepStreamingThinking(tailStep) || isTailStepRunningTool(tailStep);
    const hasPotentialLiveWork = Boolean(
      authoritativeRunState === 'RUN_STATE_RUNNING' ||
        subagentAgg.runningCount > 0 ||
        subagentAgg.waitingApprovalCount > 0 ||
        subagentAgg.waitingInputCount > 0 ||
        selfTailStreaming ||
        subagentAgg.streamingActive ||
        summary?.notFullyIdle
    );
    let progressRecentlyAdvanced = false;
    let effectiveActivityMs = updatedAtMs;
    const resolvedStepCount = (metrics?.stepCount ?? 0) > 0 ? metrics!.stepCount : (summary?.stepCount ?? 0);
    if (hasPotentialLiveWork) {
      const progressSig = [
        tailStep?.idx ?? '',
        tailStep?.status ?? '',
        tailStep?.payloadLen ?? '',
        resolvedStepCount || '',
        subagentAgg.progressSig
      ].join('|');
      const prevProg = tracker.lastProgressByCid.get(f.conversationId);
      const freshWindowMs = Math.max(120_000, stalledThresholdSec * 1000);
      if (!prevProg) {
        const initMs = selfTailStreaming || subagentAgg.streamingActive ? Math.max(updatedAtMs, nowMs) : updatedAtMs;
        tracker.lastProgressByCid.set(f.conversationId, { sig: progressSig, changedAtMs: initMs });
        pruneMapSize(tracker.lastProgressByCid, MAX_STATE_KEYS);
        if (selfTailStreaming || subagentAgg.streamingActive) {
          progressRecentlyAdvanced = true;
          effectiveActivityMs = Math.max(effectiveActivityMs, initMs);
        }
      } else if (prevProg.sig !== progressSig) {
        tracker.lastProgressByCid.set(f.conversationId, { sig: progressSig, changedAtMs: nowMs });
        progressRecentlyAdvanced = true;
        effectiveActivityMs = Math.max(effectiveActivityMs, nowMs);
      } else if (nowMs - prevProg.changedAtMs < freshWindowMs && prevProg.changedAtMs > updatedAtMs) {
        progressRecentlyAdvanced = true;
        effectiveActivityMs = Math.max(effectiveActivityMs, prevProg.changedAtMs);
      }
    }

    const baseClassified = classifySessionRadarState({
      phase: tp?.phase ?? 'idle',
      headline: tp?.headline ?? '',
      lastToolName: tailHint.lastToolName,
      lastStepStatus: tailHint.lastStepStatus,
      updatedAtMs: effectiveActivityMs,
      stalledThresholdSec,
      acknowledgedAtMs: persist.acknowledgedDoneTsByCid[f.conversationId],
      acknowledgedStepCount: persist.acknowledgedStepCountByCid[f.conversationId],
      stepCount: resolvedStepCount || undefined,
      runState: authoritativeRunState,
      summaryNotFullyIdle: summary?.notFullyIdle,
      summaryKilled: summary?.killed,
      tailStep,
      activeSubagentCount: subagentAgg.runningCount,
      activeSubagentThinkingCount: subagentAgg.thinkingCount,
      subagentWaitingApproval: subagentAgg.waitingApprovalCount > 0,
      subagentWaitingInput: subagentAgg.waitingInputCount > 0,
      subagentStreamingActive: subagentAgg.streamingActive,
      hasKnownSubagents: subagentAgg.totalCount > 0,
      progressRecentlyAdvanced,
      isActiveConversation: isCurrentViewing,
      hasUnreadTransition: false,
      nowMs
    });

    let state = baseClassified.state;
    const silentSec = baseClassified.silentSec;
    const existingUnread = tracker.unreadTransitionByCid.get(f.conversationId);

    if (isActiveRadarState(state)) {
      // 会话处于活跃态（含子代理运行或思考中）时清除旧的未读跃迁，严防假未读残留
      if (existingUnread) tracker.unreadTransitionByCid.delete(f.conversationId);
    } else {
      tracker.lastProgressByCid.delete(f.conversationId);
      // 仅在主会话与所有子代理真正退出活跃态并完成时，固化后台持久未读标记（只读扫描不触碰磁盘）
      if (
        !isCurrentViewing &&
        isActiveRadarState(prevObserved?.state) &&
        !summary?.killed &&
        authoritativeRunState !== 'RUN_STATE_CANCELLING' &&
        state !== 'error' &&
        (tp?.phase === 'completed' || authoritativeRunState === 'RUN_STATE_IDLE' || state === 'idle')
      ) {
        tracker.unreadTransitionByCid.set(f.conversationId, {
          completedAtMs: updatedAtMs,
          ...(resolvedStepCount > 0 ? { stepCount: resolvedStepCount } : {})
        });
        pruneMapSize(tracker.unreadTransitionByCid, MAX_STATE_KEYS);
      }

      if (isCurrentViewing) {
        if (existingUnread) tracker.unreadTransitionByCid.delete(f.conversationId);
      } else if (state !== 'error' && tracker.unreadTransitionByCid.has(f.conversationId)) {
        state = 'unread_done';
      }
    }

    // 仅在内存记录活跃态与退出活跃态的跃迁，保持只读扫描零磁盘写入
    if (!prevObserved || prevObserved.state !== state) {
      if (isActiveRadarState(state) || isActiveRadarState(prevObserved?.state)) {
        tracker.lastObservedStateByCid.set(f.conversationId, {
          state,
          updatedAtMs,
          ...(resolvedStepCount > 0 ? { stepCount: resolvedStepCount } : {})
        });
        pruneMapSize(tracker.lastObservedStateByCid, MAX_STATE_KEYS);
      }
    }

    // 已结束/空闲的子代理归入主会话 Subagent 归因展示，不再占用顶层任务雷达席位
    if (isSubagent && (state === 'unread_done' || state === 'idle')) {
      continue;
    }

    const resolvedTitle = metrics?.title || summary?.title || pickLocaleText(options.locale, '会话 {id}', 'Session {id}', undefined, { id: f.conversationId.slice(0, 8) });
    const workspaceLabel =
      summary?.projectLabel ||
      (summary?.workspacePaths?.[0] ? basename(summary.workspacePaths[0]) : undefined);
    const thinkingActive = Boolean(
      isTailStepStreamingThinking(tailStep) || tp?.thinkingActive || subagentAgg.thinkingCount > 0
    );

    let resolvedHeadline = tp?.headline || '';
    const isCompletedHeadline =
      resolvedHeadline === '本轮响应已完成' ||
      resolvedHeadline === '本輪回應已完成' ||
      resolvedHeadline === 'Turn completed';
    if (state === 'waiting_input' && subagentAgg.waitingInputCount > 0 && tailHint.lastToolName.toLowerCase() !== 'ask_question') {
      resolvedHeadline = pickLocaleText(options.locale, '子代理等待回答（{n} 个）', 'Subagent awaiting reply ({n})', undefined, { n: subagentAgg.waitingInputCount });
    } else if (state === 'waiting_approval' && subagentAgg.waitingApprovalCount > 0 && !tailStep?.hasPermissions) {
      resolvedHeadline = pickLocaleText(options.locale, '子代理等待审批（{n} 个）', 'Subagent awaiting approval ({n})', undefined, { n: subagentAgg.waitingApprovalCount });
    } else if (state === 'running' && subagentAgg.runningCount > 0 && authoritativeRunState !== 'RUN_STATE_RUNNING' && !selfTailStreaming) {
      resolvedHeadline = subagentAgg.thinkingCount > 0
        ? pickLocaleText(options.locale, '子代理思考中（{n} 个运行中）', 'Subagents thinking ({n} active)', undefined, { n: subagentAgg.runningCount })
        : pickLocaleText(options.locale, '等待子代理运行（{n} 个进行中）', 'Waiting for subagents ({n} active)', undefined, { n: subagentAgg.runningCount });
    } else if (!resolvedHeadline || (state === 'running' && isCompletedHeadline)) {
      resolvedHeadline = state === 'running'
        ? thinkingActive
          ? pickLocaleText(options.locale, '模型思考与推演中', 'Model thinking & reasoning')
          : pickLocaleText(options.locale, '任务执行中', 'Task running')
        : state === 'idle'
          ? pickLocaleText(options.locale, '空闲待命', 'Idle')
          : pickLocaleText(options.locale, '任务活动中', 'Task active');
    }

    const resolvedSubline =
      tp?.subline ||
      (subagentAgg.runningCount > 0 && subagentAgg.sampleHeadline ? subagentAgg.sampleHeadline : '');

    items.push({
      conversationId: f.conversationId,
      title: resolvedTitle,
      source: f.source,
      state,
      headline: resolvedHeadline,
      subline: resolvedSubline,
      modelName: metrics?.modelName || 'Unknown',
      contextUsagePercent: metrics?.contextUsagePercent ?? 0,
      updatedAtMs,
      silentSec,
      deepLink: `antigravity://conversation/${f.conversationId}`,
      isSubagent,
      ...(workspaceLabel ? { workspaceLabel } : {}),
      ...(subagentAgg.runningCount > 0 ? { activeSubagentCount: subagentAgg.runningCount } : {}),
      ...(thinkingActive ? { thinkingActive: true } : {})
    });
  }

  const priorityOrder: Record<RadarSessionState, number> = {
    waiting_approval: 0,
    waiting_input: 1,
    error: 2,
    stalled: 3,
    running: 4,
    unread_done: 5,
    idle: 6
  };
  items.sort((a, b) => priorityOrder[a.state] - priorityOrder[b.state] || b.updatedAtMs - a.updatedAtMs);

  const counts = {
    total: items.length,
    running: items.filter((i) => i.state === 'running').length,
    waitingApproval: items.filter((i) => i.state === 'waiting_approval').length,
    waitingInput: items.filter((i) => i.state === 'waiting_input').length,
    stalled: items.filter((i) => i.state === 'stalled').length,
    unreadDone: items.filter((i) => i.state === 'unread_done').length,
    error: items.filter((i) => i.state === 'error').length
  };

  return {
    generatedAtMs: nowMs,
    stalledThresholdSec,
    counts,
    attentionCount: counts.waitingApproval + counts.waitingInput + counts.stalled + counts.error,
    items
  };
}

/**
 * 基于雷达快照对比上次已提醒状态，按跃迁防抖与冷却窗触发异步提醒（供后台轮询或 Stop Hook 调用）
 */
export async function evaluateAndDispatchRadarAlerts(
  dataDir: string,
  notifSettings: NotificationSettings,
  snapshot: RadarSnapshot,
  locale?: string
): Promise<Array<{ conversationId: string; event: NotifyEventKind }>> {
  if (!notifSettings.radarEnabled) return [];
  if (!notifSettings.soundEnabled && !notifSettings.osNotifyEnabled && !notifSettings.webhookEnabled) {
    return [];
  }

  const snapshotState = loadRadarState(dataDir);
  const nowMs = snapshot.generatedAtMs;
  const triggered: Array<{ conversationId: string; event: NotifyEventKind }> = [];
  const nextStateUpdates: Record<string, { state: RadarSessionState; updatedAtMs: number; tsMs: number } | null> = {};

  for (const item of snapshot.items) {
    if (item.isSubagent) continue;
    let eventKind: NotifyEventKind | null = null;
    if (item.state === 'waiting_approval' || item.state === 'waiting_input') eventKind = 'waiting';
    else if (item.state === 'stalled') eventKind = 'stalled';
    else if (item.state === 'error') eventKind = 'error';

    const prev = snapshotState.lastNotifiedStateByCid[item.conversationId];
    if (!eventKind) {
      // 会话恢复 running/idle/unread_done 时清理旧告警记录，确保后续再次进入待审批可即时提醒
      if (prev) nextStateUpdates[item.conversationId] = null;
      continue;
    }

    if (!isNotificationEventEnabled(notifSettings, eventKind)) continue;
    // 同一静态事件（同 state 且 updatedAtMs 未变）绝不反复轰炸；新事件在冷却期外才触发
    if (prev && prev.state === item.state && (prev.updatedAtMs === item.updatedAtMs || nowMs - prev.tsMs < NOTIFY_COOLDOWN_MS)) {
      continue;
    }

    const res = await dispatchNotification(dataDir, notifSettings, {
      kind: eventKind,
      title: item.title,
      body: item.headline + (item.state === 'stalled' ? pickLocaleText(locale, '（已静默 {sec}s）', ' (silent {sec}s)', undefined, { sec: item.silentSec }) : ''),
      conversationId: item.conversationId,
      deepLink: item.deepLink,
      modelName: item.modelName,
      locale
    });
    if (res.sound.ok || res.osNotify.ok || res.webhook.ok) {
      nextStateUpdates[item.conversationId] = { state: item.state, updatedAtMs: item.updatedAtMs, tsMs: nowMs };
      triggered.push({ conversationId: item.conversationId, event: eventKind });
    }
  }

  if (Object.keys(nextStateUpdates).length > 0) {
    // 异步派发后再重读一次磁盘，避免覆盖并发 acknowledgeRadarSession 的写入
    const latest = loadRadarState(dataDir);
    for (const [cid, val] of Object.entries(nextStateUpdates)) {
      if (val === null) delete latest.lastNotifiedStateByCid[cid];
      else latest.lastNotifiedStateByCid[cid] = val;
    }
    saveRadarState(dataDir, latest);
  }
  return triggered;
}
