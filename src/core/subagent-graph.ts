// Subagent / Swarm 递归用量归因与真实模型一致性核验引擎
// 严格只读本地 conversation_summaries.db、会话 SQLite 与 transcript.jsonl，自动防循环引用与重复计费

import { lstatSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { readConversationForkRecord } from './fork-lineage.js';
import { isSafeConversationId, readFileTailUtf8 } from '../shared/security-utils.js';
import type {
  ConversationRunState,
  ConversationTurnSubagentItem,
  ConversationTurnSummary,
  ModelConsistencyReport,
  ModelConsistencySwitch,
  SessionMetrics,
  SessionTurnPoint,
  SubagentAttributionSummary,
  SubagentNodeInfo
} from '../shared/types.js';
import type { SqliteAnalyticsService, SummaryRow } from './sqlite-analytics.js';
import { isRunningTaskPhase, TaskProgressService } from './task-progress.js';

export interface SubagentGraphOptions {
  brainRoot?: string;
  cliBrainRoot?: string;
  maxDepth?: number;
  maxNodes?: number;
  /** 官方 ConversationService 返回的运行态映射（包含已补查的子代理 runState） */
  runStateByCid?: ReadonlyMap<string, ConversationRunState>;
  nowMs?: number;
}

/**
 * 核验会话各轮实际记录的模型一致性：区分正常单模型、官方 Orchestrator（Planner/Execution 分工）与非预期切换
 */
export function evaluateModelConsistency(session: SessionMetrics): ModelConsistencyReport {
  const turns: SessionTurnPoint[] = session.allTurns ?? session.recentTurns ?? [];
  const validModels: string[] = [];
  const switches: ModelConsistencySwitch[] = [];

  let prevModel = '';
  for (const t of turns) {
    const m = (t.modelName || '').trim();
    if (!m || m === 'Unknown') continue;
    validModels.push(m);
    if (prevModel && prevModel !== m) {
      switches.push({
        turnIdx: t.idx,
        fromModel: prevModel,
        toModel: m,
        role:
          session.plannerModelName && m === session.plannerModelName
            ? 'planner'
            : session.executionModelName && m === session.executionModelName
              ? 'execution'
              : 'turn',
        timestampMs: t.timestampMs
      });
    }
    prevModel = m;
  }

  const distinctModels = Array.from(new Set(validModels));
  const primaryModel = session.modelName || distinctModels[distinctModels.length - 1] || 'Unknown';
  const plannerModel = session.plannerModelName || '';
  const executionModel = session.executionModelName || '';

  if (distinctModels.length === 0) {
    return {
      status: 'unknown',
      primaryModel,
      plannerModel,
      executionModel,
      distinctModels: [],
      switchCount: 0,
      switches: [],
      summary: '暂无足够的模型响应记录，待发起对话后自动核验'
    };
  }

  if (distinctModels.length === 1) {
    return {
      status: 'consistent',
      primaryModel,
      plannerModel,
      executionModel,
      distinctModels,
      switchCount: 0,
      switches: [],
      summary: `全会话 ${validModels.length} 轮均一致执行 ${distinctModels[0]}，未检测到路由漂移`
    };
  }

  const isPureOrchestratorSplit =
    Boolean(plannerModel && executionModel && plannerModel !== executionModel) &&
    distinctModels.every((m) => m === plannerModel || m === executionModel);

  if (isPureOrchestratorSplit) {
    return {
      status: 'orchestrated_split',
      primaryModel,
      plannerModel,
      executionModel,
      distinctModels,
      switchCount: switches.length,
      switches: switches.slice(-10),
      summary: `检测到 Orchestrator 双模型分工：规划 ${plannerModel} / 执行 ${executionModel}（共切换 ${switches.length} 次）`
    };
  }

  return {
    status: 'unexpected_switch',
    primaryModel,
    plannerModel,
    executionModel,
    distinctModels,
    switchCount: switches.length,
    switches: switches.slice(-10),
    summary: `检测到 ${distinctModels.length} 个不同实际模型（${distinctModels.join(' / ')}），共发生 ${switches.length} 次切换`
  };
}

export interface TranscriptSubagentRef {
  conversationId: string;
  role: string;
  stepIndex?: number;
  timestampMs?: number;
}

const subagentRefCache = new Map<string, { stamp: string; refs: TranscriptSubagentRef[] }>();

function parseIsoTimestampMs(raw: unknown): number | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

/**
 * 仅从主会话 transcript.jsonl 的 invoke_subagent 调用与紧随结果提取派生的子代理会话 ID、角色名称与首次派发步骤，
 * 避免盲扫 sender= 或正文任意 UUID 造成父会话/无关会话倒挂计费。
 */
export function extractSubagentTurnRefsFromTranscript(
  conversationId: string,
  brainRoot: string,
  minStepIndex?: number
): TranscriptSubagentRef[] {
  if (!isSafeConversationId(conversationId)) return [];
  // Fork 会话不继承父会话的历史子代理，自动按 parent_references 推算分叉边界 stepIndex + 1
  const resolvedMinStep = typeof minStepIndex === 'number' && Number.isFinite(minStepIndex)
    ? minStepIndex
    : readConversationForkRecord(join(dirname(brainRoot), 'conversations', `${conversationId}.db`), conversationId).forkBase;
  const transcriptPath = join(brainRoot, conversationId, '.system_generated', 'logs', 'transcript.jsonl');
  const cacheKey = `${transcriptPath}#${resolvedMinStep}`;
  // 先校验文件元数据指纹再读盘，缓存命中时跳过 8MB 同步尾部读取
  try {
    const st = lstatSync(transcriptPath);
    if (!st.isFile() || st.isSymbolicLink()) return [];
    const fastStamp = `${Math.trunc(st.mtimeMs)}:${st.size}`;
    const fastHit = subagentRefCache.get(cacheKey);
    if (fastHit && fastHit.stamp === fastStamp) return fastHit.refs;
  } catch {
    return [];
  }
  const tail = readFileTailUtf8(transcriptPath, 8_000_000);
  if (!tail) return [];
  const stamp = `${Math.trunc(tail.mtimeMs)}:${tail.size}`;
  const hit = subagentRefCache.get(cacheKey);
  if (hit && hit.stamp === stamp) return hit.refs;

  const selfLower = conversationId.toLowerCase();
  const refById = new Map<string, TranscriptSubagentRef>();
  const lines = tail.content.split('\n');
  const pendingCalls: Array<{ role: string; stepIndex?: number; timestampMs?: number }> = [];

  for (const line of lines) {
    if (!line.includes('invoke_subagent') && !line.includes('conversationId')) continue;
    try {
      const rec = JSON.parse(line) as {
        type?: string;
        step_index?: number;
        created_at?: string;
        tool_calls?: Array<{ name?: string; args?: Record<string, unknown> }>;
        content?: string;
      };
      if (resolvedMinStep > 0 && typeof rec.step_index === 'number' && rec.step_index < resolvedMinStep) {
        continue;
      }
      const recTs = parseIsoTimestampMs(rec.created_at);
      if (Array.isArray(rec.tool_calls)) {
        for (const c of rec.tool_calls) {
          if (c.name === 'invoke_subagent') {
            const role = typeof c.args?.Role === 'string' && c.args.Role.trim()
              ? c.args.Role.trim().slice(0, 48)
              : 'Subagent';
            pendingCalls.push({
              role,
              ...(typeof rec.step_index === 'number' ? { stepIndex: rec.step_index } : {}),
              ...(recTs !== undefined ? { timestampMs: recTs } : {})
            });
          }
        }
        continue;
      }
      // 仅在存在待匹配 invoke_subagent 且本行为工具结果/回执时提取 conversationId
      if (pendingCalls.length === 0) continue;
      const type = String(rec.type ?? '');
      if (type && !type.includes('RESULT') && !type.includes('TOOL') && !line.includes('Created the following subagent')) {
        continue;
      }
      const text = typeof rec.content === 'string' ? rec.content : line;
      const cidRx = /"conversationId"\s*:\s*"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi;
      let m: RegExpExecArray | null;
      while ((m = cidRx.exec(text)) !== null) {
        const id = m[1].toLowerCase();
        if (id === selfLower) continue;
        const call = pendingCalls.shift();
        const existing = refById.get(id);
        if (existing) {
          if (!existing.role || existing.role === 'Subagent') {
            existing.role = call?.role || existing.role;
          }
          continue;
        }
        const stepIndex = call?.stepIndex ?? (typeof rec.step_index === 'number' ? rec.step_index : undefined);
        const timestampMs = call?.timestampMs ?? recTs;
        refById.set(id, {
          conversationId: id,
          role: call?.role || 'Subagent',
          ...(stepIndex !== undefined ? { stepIndex } : {}),
          ...(timestampMs !== undefined ? { timestampMs } : {})
        });
      }
    } catch {
      // 忽略单行异常
    }
  }
  const refs = Array.from(refById.values());
  if (subagentRefCache.size > 48) {
    const oldest = subagentRefCache.keys().next().value;
    if (oldest) subagentRefCache.delete(oldest);
  }
  subagentRefCache.set(cacheKey, { stamp, refs });
  return refs;
}

/** 保持兼容的轻量版 transcript 子代理引用提取（仅返回 conversationId 与 role）。 */
export function extractSubagentRefsFromTranscript(
  conversationId: string,
  brainRoot: string,
  minStepIndex?: number
): Array<{ conversationId: string; role: string }> {
  return extractSubagentTurnRefsFromTranscript(conversationId, brainRoot, minStepIndex).map(
    ({ conversationId: id, role }) => ({ conversationId: id, role })
  );
}

/**
 * 筛选当前可能处于活跃状态的子代理候选 ID，供 Sidecar 按需并发补拉官方 GetConversation runState。
 * 空闲时返回空数组，保证零额外 RPC 开销。@author wangrong
 */
export function collectActiveSubagentCandidates(
  summaries: ReadonlyMap<string, SummaryRow>,
  options?: {
    rootConversationIds?: readonly string[];
    brainRoot?: string;
    maxCandidates?: number;
    recentWindowMs?: number;
    nowMs?: number;
  }
): string[] {
  const rawMaxCandidates = options?.maxCandidates;
  const maxCandidates =
    typeof rawMaxCandidates === 'number' && Number.isFinite(rawMaxCandidates)
      ? Math.max(1, Math.min(24, Math.trunc(rawMaxCandidates)))
      : 12;
  const nowMs = typeof options?.nowMs === 'number' && Number.isFinite(options.nowMs) ? options.nowMs : Date.now();
  const recentWindowMs =
    typeof options?.recentWindowMs === 'number' && Number.isFinite(options.recentWindowMs) && options.recentWindowMs > 0
      ? options.recentWindowMs
      : 30 * 60_000;
  const brainRoot = options?.brainRoot || join(homedir(), '.gemini', 'antigravity', 'brain');
  const rootSet = options?.rootConversationIds?.length
    ? new Set(options.rootConversationIds.map((id) => id.trim().toLowerCase()).filter(Boolean))
    : null;

  const byLower = new Map<string, SummaryRow>();
  const childrenByParent = new Map<string, SummaryRow[]>();
  for (const row of summaries.values()) {
    byLower.set(row.conversationId.toLowerCase(), row);
    if (!row.parentConversationId) continue;
    const pKey = row.parentConversationId.toLowerCase();
    const list = childrenByParent.get(pKey) ?? [];
    list.push(row);
    childrenByParent.set(pKey, list);
  }

  const belongsToRoots = (row: SummaryRow): boolean => {
    if (!rootSet) return true;
    let cur: SummaryRow | undefined = row;
    let depth = 0;
    while (cur?.parentConversationId && depth < 8) {
      const pLower = cur.parentConversationId.toLowerCase();
      if (rootSet.has(pLower)) return true;
      cur = byLower.get(pLower);
      depth++;
    }
    return false;
  };

  const scored: Array<{ cid: string; score: number; mtimeMs: number }> = [];
  const seen = new Set<string>();
  const pushCandidate = (cid: string, score: number, mtimeMs: number) => {
    const lower = cid.toLowerCase();
    if (!cid || seen.has(lower) || !isSafeConversationId(cid)) return;
    seen.add(lower);
    scored.push({ cid, score, mtimeMs });
  };

  for (const row of summaries.values()) {
    if (!row.parentConversationId || row.killed) continue;
    if (!belongsToRoots(row)) continue;
    const parent = byLower.get(row.parentConversationId.toLowerCase());
    if (row.runStatus === 'CASCADE_RUN_STATUS_RUNNING') {
      pushCandidate(row.conversationId, 3, row.lastModifiedMs || nowMs);
    } else if (row.notFullyIdle) {
      pushCandidate(row.conversationId, 2, row.lastModifiedMs || nowMs);
    } else if (parent?.notFullyIdle && nowMs - (row.lastModifiedMs || 0) <= recentWindowMs) {
      pushCandidate(row.conversationId, 1, row.lastModifiedMs || 0);
    }
  }

  // 对标记为 not_fully_idle 的父会话（或显式指定根会话），从 transcript 补充尚未写入 summaries.db 的新派发子代理
  const parentProbes = rootSet
    ? [...rootSet].map((lower) => byLower.get(lower)).filter((r): r is SummaryRow => Boolean(r))
    : [...summaries.values()].filter((r) => !r.parentConversationId && r.notFullyIdle && !r.killed);
  for (const parent of parentProbes) {
    if (!parent.notFullyIdle && !rootSet) continue;
    const knownKids = childrenByParent.get(parent.conversationId.toLowerCase()) ?? [];
    const hasRunningKid = knownKids.some((k) => !k.killed && (k.runStatus === 'CASCADE_RUN_STATUS_RUNNING' || k.notFullyIdle));
    if (hasRunningKid && !rootSet) continue;
    const refs = extractSubagentRefsFromTranscript(parent.conversationId, brainRoot);
    for (const ref of refs.slice(-6)) {
      const existing = byLower.get(ref.conversationId.toLowerCase());
      if (existing?.killed) continue;
      if (!existing || existing.runStatus === 'CASCADE_RUN_STATUS_RUNNING' || existing.notFullyIdle || nowMs - existing.lastModifiedMs <= recentWindowMs) {
        pushCandidate(existing?.conversationId ?? ref.conversationId, existing ? 2 : 3, existing?.lastModifiedMs || nowMs);
      }
    }
  }

  scored.sort((a, b) => b.score - a.score || b.mtimeMs - a.mtimeMs);
  return scored.slice(0, maxCandidates).map((x) => x.cid);
}

/**
 * 递归归因主会话及其全部派生的子代理 / Swarm 会话用量、成本、活跃状态与模型一致性
 */
export function buildSubagentAttribution(
  parentSession: SessionMetrics,
  analytics: SqliteAnalyticsService,
  options?: SubagentGraphOptions
): SubagentAttributionSummary {
  const home = homedir();
  const desktopBrain = options?.brainRoot || join(home, '.gemini', 'antigravity', 'brain');
  const cliBrain = options?.cliBrainRoot || join(home, '.gemini', 'antigravity-cli', 'brain');
  const brainRoot = parentSession.source === 'cli' ? cliBrain : desktopBrain;
  const maxDepth =
    typeof options?.maxDepth === 'number' && Number.isFinite(options.maxDepth)
      ? Math.max(1, Math.min(8, Math.trunc(options.maxDepth)))
      : 4;
  const maxNodes =
    typeof options?.maxNodes === 'number' && Number.isFinite(options.maxNodes)
      ? Math.max(1, Math.min(64, Math.trunc(options.maxNodes)))
      : 24;

  const summaries = analytics.readSummariesMap();
  const summariesLower = new Map<string, ReturnType<typeof summaries.get>>();
  const childrenByParent = new Map<string, string[]>();
  for (const row of summaries.values()) {
    summariesLower.set(row.conversationId.toLowerCase(), row);
    if (!row.parentConversationId) continue;
    const pKey = row.parentConversationId.toLowerCase();
    const list = childrenByParent.get(pKey) ?? [];
    list.push(row.conversationId);
    childrenByParent.set(pKey, list);
  }

  // 构建祖先链集合，杜绝子代理视图倒挂把父/祖会话误计为子代理
  const ancestorIds = new Set<string>([parentSession.conversationId.toLowerCase()]);
  let curAncestor = summariesLower.get(parentSession.conversationId.toLowerCase())?.parentConversationId;
  let guardSteps = 0;
  while (curAncestor && guardSteps < 32) {
    const lower = curAncestor.toLowerCase();
    if (ancestorIds.has(lower)) break;
    ancestorIds.add(lower);
    curAncestor = summariesLower.get(lower)?.parentConversationId;
    guardSteps++;
  }

  const taskService = new TaskProgressService(brainRoot);
  const visited = new Set<string>(ancestorIds);
  const nodes: SubagentNodeInfo[] = [];

  const queue: Array<{ cid: string; parentId: string; depth: number; roleHint: string }> = [];

  const enqueueChildren = (pid: string, depth: number) => {
    if (depth > maxDepth) return;
    const pidLower = pid.toLowerCase();
    const fromDb = childrenByParent.get(pidLower) ?? [];
    const fromTranscript = extractSubagentRefsFromTranscript(pid, brainRoot);
    const roleHints = new Map<string, string>(fromTranscript.map((x) => [x.conversationId.toLowerCase(), x.role]));
    const candidateIds: string[] = [];
    const seenLocal = new Set<string>();
    for (const rawId of [...fromDb, ...fromTranscript.map((x) => x.conversationId)]) {
      const lower = rawId.toLowerCase();
      if (seenLocal.has(lower)) continue;
      // 若 DB 明确记录了该会话隶属于其他父会话，跳过避免误抓兄弟/无关会话
      const row = summariesLower.get(lower);
      if (row?.parentConversationId && row.parentConversationId.toLowerCase() !== pidLower) continue;
      seenLocal.add(lower);
      candidateIds.push(row?.conversationId ?? rawId);
    }

    for (const childId of candidateIds) {
      const lower = childId.toLowerCase();
      if (visited.has(lower) || visited.size >= maxNodes + ancestorIds.size) continue;
      visited.add(lower);
      queue.push({
        cid: childId,
        parentId: pid,
        depth,
        roleHint: roleHints.get(lower) || summariesLower.get(lower)?.title || 'Subagent'
      });
    }
  };

  enqueueChildren(parentSession.conversationId, 1);

  const childSource = parentSession.source === 'cli' ? 'cli' : 'desktop';
  const nowMs = options?.nowMs ?? Date.now();
  const runStateLower = new Map<string, ConversationRunState>();
  if (options?.runStateByCid) {
    for (const [k, v] of options.runStateByCid) {
      runStateLower.set(k.toLowerCase(), v);
    }
  }

  while (queue.length > 0 && nodes.length < maxNodes) {
    const item = queue.shift()!;
    const childMetrics = analytics.getActiveSessionMetrics(item.cid, { strict: true, preloadedSummaries: summaries });
    const summary = summariesLower.get(item.cid.toLowerCase());
    const childRunState: ConversationRunState | null =
      runStateLower.get(item.cid.toLowerCase()) ??
      (summary?.runStatus === 'CASCADE_RUN_STATUS_RUNNING'
        ? 'RUN_STATE_RUNNING'
        : summary?.runStatus === 'CASCADE_RUN_STATUS_IDLE'
          ? 'RUN_STATE_IDLE'
          : null);
    const childTailStep =
      typeof analytics.readConversationTailStep === 'function'
        ? analytics.readConversationTailStep(item.cid, childSource)
        : null;
    const tp = taskService.getTaskProgress(item.cid, {
      runState: childRunState,
      tailStep: childTailStep,
      summaryNotFullyIdle: summary?.notFullyIdle,
      summaryKilled: summary?.killed,
      nowMs
    });

    const inputTokens = childMetrics?.totalInputTokens ?? 0;
    const cacheReadTokens = childMetrics?.totalCacheReadTokens ?? 0;
    const outputTokens = childMetrics?.totalOutputTokens ?? 0;
    const thinkingTokens = childMetrics?.totalThinkingTokens ?? 0;
    const totalTokens = inputTokens + cacheReadTokens + outputTokens;
    const firstTurnTs = childMetrics?.allTurns?.[0]?.timestampMs ?? childMetrics?.turnSummaries?.[0]?.startedAtMs ?? null;

    nodes.push({
      conversationId: item.cid,
      title: childMetrics?.title || summary?.title || item.roleHint || item.cid.slice(0, 8),
      role: item.roleHint || 'Subagent',
      depth: item.depth,
      parentConversationId: item.parentId,
      modelName: childMetrics?.modelName || 'Unknown',
      inputTokens,
      cacheReadTokens,
      outputTokens,
      thinkingTokens,
      totalTokens,
      cacheHitRate: childMetrics?.cacheHitRate ?? 0,
      estimatedCostUsd: childMetrics?.estimatedCostUsd ?? 0,
      generationCount: childMetrics?.generationCount ?? 0,
      phase: tp?.phase ?? (childRunState === 'RUN_STATE_RUNNING' ? 'thinking' : 'idle'),
      firstRequestAtMs: firstTurnTs,
      lastModifiedMs: childMetrics?.lastModifiedMs || summary?.lastModifiedMs || 0
    });

    enqueueChildren(item.cid, item.depth + 1);
  }

  // 自底向上传播活跃子代理状态：若下级孙子代理正在运行，父级子代理也不应归为 completed/idle
  const nodeByLower = new Map<string, SubagentNodeInfo>(nodes.map((n) => [n.conversationId.toLowerCase(), n]));
  for (const node of [...nodes].sort((a, b) => b.depth - a.depth)) {
    if (!isRunningTaskPhase(node.phase)) continue;
    const parentNode = nodeByLower.get(node.parentConversationId.toLowerCase());
    if (parentNode && !isRunningTaskPhase(parentNode.phase)) {
      parentNode.phase = 'waiting_subagent';
    }
  }

  nodes.sort((a, b) => b.totalTokens - a.totalTokens || b.lastModifiedMs - a.lastModifiedMs);

  const parentTokens =
    parentSession.totalInputTokens + parentSession.totalCacheReadTokens + parentSession.totalOutputTokens;
  const subagentTotalTokens = nodes.reduce((acc, n) => acc + n.totalTokens, 0);
  const subagentCostUsd = Number(nodes.reduce((acc, n) => acc + n.estimatedCostUsd, 0).toFixed(4));
  const combinedTotalTokens = parentTokens + subagentTotalTokens;
  const combinedCostUsd = Number((parentSession.estimatedCostUsd + subagentCostUsd).toFixed(4));
  const subagentSharePercent =
    combinedTotalTokens > 0 ? Number(((subagentTotalTokens / combinedTotalTokens) * 100).toFixed(1)) : 0;
  const activeSubagentCount = nodes.filter((n) => isRunningTaskPhase(n.phase)).length;

  return {
    parentConversationId: parentSession.conversationId,
    parentTitle: parentSession.title || parentSession.conversationId.slice(0, 12),
    parentTokens,
    parentCostUsd: parentSession.estimatedCostUsd,
    subagentTotalTokens,
    subagentCostUsd,
    combinedTotalTokens,
    combinedCostUsd,
    subagentSharePercent,
    subagentCount: nodes.length,
    activeSubagentCount,
    nodes,
    modelConsistency: evaluateModelConsistency(parentSession)
  };
}

export interface MergeTurnSubagentsOptions {
  brainRoot?: string;
  cliBrainRoot?: string;
  runState?: ConversationRunState | null;
  activeSubagentCount?: number;
  /** 可选预传入 transcript 引用（用于单测或避免重复读盘） */
  transcriptRefs?: readonly TranscriptSubagentRef[];
}

/**
 * 将本轮派发的子代理（含递归孙子代理）精准归属到对应用户轮次，并直接合并计入每轮总消耗，
 * 同时完整保留主对话与子代理拆解明细供回复底栏悬停浮层透视。@author wangrong
 */
export function mergeSubagentsIntoTurnSummaries(
  parentSession: SessionMetrics,
  subagentAttribution: SubagentAttributionSummary | null | undefined,
  options?: MergeTurnSubagentsOptions
): SessionMetrics {
  const baseTurns = parentSession.turnSummaries;
  if (!baseTurns || baseTurns.length === 0) return parentSession;

  const cloned: ConversationTurnSummary[] = baseTurns.map((t) => ({
    ...t,
    models: [...t.models],
    ...(t.subagents ? { subagents: t.subagents.map((s) => ({ ...s })) } : {})
  }));

  // 若服务端或子树明确处于运行中，末轮保持 running 避免提前固化半成品统计
  const isActivelyRunning =
    options?.runState === 'RUN_STATE_RUNNING' || (typeof options?.activeSubagentCount === 'number' && options.activeSubagentCount > 0);
  if (isActivelyRunning && cloned.length > 0) {
    cloned[cloned.length - 1].status = 'running';
  }

  const nodes = subagentAttribution?.nodes ?? [];
  if (nodes.length === 0) {
    return { ...parentSession, turnSummaries: cloned };
  }

  const home = homedir();
  const desktopBrain = options?.brainRoot || join(home, '.gemini', 'antigravity', 'brain');
  const cliBrain = options?.cliBrainRoot || join(home, '.gemini', 'antigravity-cli', 'brain');
  const brainRoot = parentSession.source === 'cli' ? cliBrain : desktopBrain;
  const refs = options?.transcriptRefs ?? extractSubagentTurnRefsFromTranscript(parentSession.conversationId, brainRoot);
  const refByLower = new Map<string, TranscriptSubagentRef>(refs.map((r) => [r.conversationId.toLowerCase(), r]));

  const parentLower = parentSession.conversationId.toLowerCase();
  const childrenByParent = new Map<string, SubagentNodeInfo[]>();
  const directChildren: SubagentNodeInfo[] = [];
  for (const node of nodes) {
    const pLower = (node.parentConversationId || '').toLowerCase();
    const list = childrenByParent.get(pLower) ?? [];
    list.push(node);
    childrenByParent.set(pLower, list);
    if (node.depth === 1 || pLower === parentLower) {
      directChildren.push(node);
    }
  }

  // 收集某一级子代理及其全部递归后代（防循环、防重）
  const collectSubtree = (root: SubagentNodeInfo): SubagentNodeInfo[] => {
    const out: SubagentNodeInfo[] = [];
    const seen = new Set<string>();
    const stack: SubagentNodeInfo[] = [root];
    while (stack.length > 0) {
      const cur = stack.pop()!;
      const lower = cur.conversationId.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      out.push(cur);
      const kids = childrenByParent.get(lower);
      if (kids) {
        for (const k of kids) stack.push(k);
      }
    }
    return out;
  };

  const matchTurnForChild = (child: SubagentNodeInfo): ConversationTurnSummary | null => {
    const ref = refByLower.get(child.conversationId.toLowerCase());
    if (typeof ref?.stepIndex === 'number') {
      const byStep = cloned.find((t) => ref.stepIndex! >= t.startStepIdx && ref.stepIndex! <= t.endStepIdx);
      if (byStep) return byStep;
    }
    const anchorTs = ref?.timestampMs ?? child.firstRequestAtMs ?? (child.lastModifiedMs > 0 ? child.lastModifiedMs : null);
    if (anchorTs && anchorTs > 0) {
      for (let i = cloned.length - 1; i >= 0; i--) {
        const startTs = cloned[i].startedAtMs;
        if (startTs !== null && anchorTs >= startTs - 2000) {
          return cloned[i];
        }
      }
    }
    return cloned[cloned.length - 1] ?? null;
  };

  const assignedSubagentIds = new Set<string>();
  for (const child of directChildren) {
    const targetTurn = matchTurnForChild(child);
    if (!targetTurn) continue;
    const subtree = collectSubtree(child).filter((n) => {
      const lower = n.conversationId.toLowerCase();
      if (assignedSubagentIds.has(lower)) return false;
      assignedSubagentIds.add(lower);
      return true;
    });
    if (subtree.length === 0) continue;

    if (!targetTurn.subagents) targetTurn.subagents = [];
    for (const node of subtree) {
      const thinking = node.thinkingTokens ?? 0;
      targetTurn.subagentCount += 1;
      targetTurn.subagentInputTokens += node.inputTokens;
      targetTurn.subagentCacheReadTokens += node.cacheReadTokens;
      targetTurn.subagentOutputTokens += node.outputTokens;
      targetTurn.subagentThinkingTokens += thinking;
      targetTurn.subagentTotalTokens += node.totalTokens;
      targetTurn.subagentGenerationCount += node.generationCount;
      targetTurn.subagentCostUsd = Number((targetTurn.subagentCostUsd + node.estimatedCostUsd).toFixed(4));

      const item: ConversationTurnSubagentItem = {
        conversationId: node.conversationId,
        role: node.role || node.title || 'Subagent',
        modelName: node.modelName || 'Unknown',
        inputTokens: node.inputTokens,
        cacheReadTokens: node.cacheReadTokens,
        outputTokens: node.outputTokens,
        thinkingTokens: thinking,
        totalTokens: node.totalTokens,
        generationCount: node.generationCount,
        estimatedCostUsd: node.estimatedCostUsd
      };
      targetTurn.subagents.push(item);
      if (node.modelName && node.modelName !== 'Unknown' && !targetTurn.models.includes(node.modelName)) {
        targetTurn.models.push(node.modelName);
      }
      if (isRunningTaskPhase(node.phase) && targetTurn === cloned[cloned.length - 1]) {
        targetTurn.status = 'running';
      }
    }
  }

  for (const turn of cloned) {
    if (turn.subagentCount <= 0) continue;
    turn.inputTokens = turn.mainInputTokens + turn.subagentInputTokens;
    turn.cacheReadTokens = turn.mainCacheReadTokens + turn.subagentCacheReadTokens;
    turn.totalInputTokens = turn.inputTokens + turn.cacheReadTokens;
    turn.outputTokens = turn.mainOutputTokens + turn.subagentOutputTokens;
    turn.thinkingTokens = turn.mainThinkingTokens + turn.subagentThinkingTokens;
    turn.totalTokens = turn.totalInputTokens + turn.outputTokens;
    turn.generationCount = turn.mainGenerationCount + turn.subagentGenerationCount;
    turn.estimatedCostUsd = Number((turn.mainCostUsd + turn.subagentCostUsd).toFixed(4));
    turn.cacheHitRate =
      turn.totalInputTokens > 0
        ? Number(((turn.cacheReadTokens / turn.totalInputTokens) * 100).toFixed(1))
        : 0;
    turn.subagents?.sort((a, b) => b.totalTokens - a.totalTokens);
  }

  return { ...parentSession, turnSummaries: cloned };
}
