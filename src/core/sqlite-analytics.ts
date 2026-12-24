import { closeSync, constants, existsSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  ContextCategoryItem,
  ConversationTurnSummary,
  DetailedUsageBundle,
  HeatmapDay,
  ModelUsageRow,
  RequestLogRow,
  RichModelUsageRow,
  RichUsageDashboardData,
  SessionMetrics,
  SessionTurnPoint,
  UsageAnalyticsSummary,
  UsageBucketSlice,
  UsageDimensionRow,
  UsageTimeRange,
  UsageTrendBucket
} from '../shared/types.js';
import { isSafeConversationId } from '../shared/security-utils.js';
import {
  extractPathBasename,
  isInternalAutomationProject,
  isInternalAutomationWorkspacePath,
  normalizeUuidProjectKey,
  normalizeWorkspacePathKey,
  parseFileUriToLocalPath,
  UUID_PROJECT_KEY_RE as UUID_RE
} from '../shared/path-key.js';
import {
  decodeDurationMs,
  decodeFields,
  firstBytes,
  firstNumber,
  firstString,
  nestedFields
} from './protobuf.js';
import {
  buildConversationForkMeta,
  buildGenerationDedupKey,
  decodeSummaryForkField,
  partitionForkGenerations,
  readForkRecordFromOpenDb,
  type ConversationForkRecord
} from './fork-lineage.js';
import { resolveGitWorktreeInfo } from './git-worktree.js';

interface SqliteStatement {
  all: (...params: unknown[]) => Array<Record<string, unknown>>;
}

interface SqliteDatabase {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatement;
  close: () => void;
}

type DatabaseSyncCtor = new (path: string, options?: { readOnly?: boolean }) => SqliteDatabase;

let DatabaseSyncClass: DatabaseSyncCtor | null = null;
try {
  const mod = (process as unknown as { getBuiltinModule?: (id: string) => { DatabaseSync?: DatabaseSyncCtor } })
    .getBuiltinModule?.('node:sqlite');
  if (mod?.DatabaseSync) {
    DatabaseSyncClass = mod.DatabaseSync;
  } else {
    const req = createRequire(import.meta.url);
    DatabaseSyncClass = (req('node:sqlite') as { DatabaseSync: DatabaseSyncCtor }).DatabaseSync;
  }
} catch {
  DatabaseSyncClass = null;
}

interface DecodedGeneration {
  stepIndices: number[];
  timestampMs: number | null;
  status: 'ok' | 'error';
  modelName: string;
  /** 后台实际路由模型（仅当与展示模型不一致时记录） */
  routedModel?: string;
  /** 脱敏短哈希去重键（基于 execution_id + request_id，供跨会话防双倍计费） */
  dedupKey?: string;
  role: 'planner' | 'execution' | '';
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  responseTokens: number;
  ttftMs: number | null;
  streamingMs: number | null;
  durationMs: number | null;
  context: {
    usedTokens: number;
    maxTokens: number;
    categories: Array<{
      key: string;
      label: string;
      tokens: number;
      children: Array<{ label: string; tokens: number }>;
    }>;
  } | null;
}

interface CompactionCheckpointInfo {
  stepIdx: number;
  timestampMs: number | null;
  summaryTokens: number;
  summaryBytes: number;
}

export interface ParsedStepMeta {
  idx: number;
  stepType: number;
  status: number;
  createdMs: number | null;
  completedMs: number | null;
}

interface ParsedConversationDb {
  stamp: string;
  generations: DecodedGeneration[];
  /** Fork 分叉前从父会话深拷贝继承的历史轮次（仅用于双口径分支对比，不参与全局总计防重） */
  inheritedGenerations?: DecodedGeneration[];
  /** 单会话非轻量模式下保留的步骤元信息，用于按用户轮次聚合耗时与 Token 统计 */
  stepsMeta?: ParsedStepMeta[];
  compactionCount: number;
  latestCompletedCompaction: CompactionCheckpointInfo | null;
  compactingInProgress: boolean;
  stepCount: number;
  lastTimestampMs: number;
  /** 基于 steps/generations 真实记录的内容时间戳（不含文件系统/WAL mtime） */
  contentLastTimestampMs?: number;
  forkRecord?: ConversationForkRecord;
}

// 持久化白名单：只保留模型名、时间和数值，不写标题、正文或 X-Ray 标签。
const HISTORICAL_INDEX_SCHEMA_VERSION = 2;
type HistoricalGeneration = [string, number | null, number, number, number, number, number,
  number | null, number | null, number | null, number, number, number];
interface HistoricalCacheEntry {
  v?: number;
  stamp: string;
  summary: {
    lastTimestampMs: number;
    generations: HistoricalGeneration[];
    dedupKeys?: string[];
  };
}
interface ConversationDbFile {
  conversationId: string;
  filePath: string;
  source: 'desktop' | 'cli';
  mtimeMs: number;
}

function readDbFingerprint(filePath: string): { stamp: string; mtimeMs: number } | null {
  try {
    const main = statSync(filePath, { throwIfNoEntry: false });
    if (!main?.isFile()) return null;
    const wal = statSync(`${filePath}-wal`, { throwIfNoEntry: false });
    return {
      stamp: `${main.mtimeMs}:${main.size}|${wal ? `${wal.mtimeMs}:${wal.size}` : 'none'}`,
      mtimeMs: Math.max(main.mtimeMs, wal?.mtimeMs ?? 0)
    };
  } catch {
    return null;
  }
}

function isSafeCacheDirectory(path: string): boolean {
  // 创建前也检查已有祖先，防止 cacheDir 中间某级软链将缓存导向其他目录。
  let current = resolve(path);
  try {
    for (;;) {
      const info = lstatSync(current, { throwIfNoEntry: false });
      if (info && !info.isDirectory()) return false;
      const parent = dirname(current);
      if (parent === current) return true;
      current = parent;
    }
  } catch {
    return false;
  }
}

export interface SummaryRow {
  conversationId: string;
  title: string;
  preview?: string;
  lastModifiedMs: number;
  stepCount: number;
  /** 最近一条用户输入步骤索引；-1 表示尚未产生任何对话输入。 */
  lastUserInputStepIndex?: number;
  parentConversationId: string;
  projectId?: string;
  workspacePaths?: string[];
  projectLabel?: string;
  /** 官方 conversation_summaries.status（如 CASCADE_RUN_STATUS_RUNNING / CASCADE_RUN_STATUS_IDLE） */
  runStatus?: string;
  /** 官方 not_fully_idle 标记（存在运行中子代理或待审批挂起） */
  notFullyIdle?: boolean;
  /** 官方 killed 标记（会话被终止/取消） */
  killed?: boolean;
  /** Antigravity v2.39+ 顶级 Fork 父会话 ID（取自 raw_summary field 24，绝不与子代理 parentConversationId 混淆） */
  forkedFromConversationId?: string;
  /** 父会话是否存在派生子分支（取自 raw_summary field 29） */
  hasChildForks?: boolean;
  /** 若会话运行在 Git Worktree，记录真实 Worktree 根目录路径 */
  worktreePath?: string;
  /** 若会话运行在 Git Worktree，记录分支名称 */
  worktreeBranch?: string;
  /** 若会话运行在 Git Worktree，记录归属主仓库路径 */
  mainRepoPath?: string;
}

/** 单会话末条有意义步骤的轻量只读快照，用于辅助区分思考流式输出/运行/审批/异常。@author wangrong */
export interface ConversationTailStepInfo {
  /** 末条步骤序号，用于识别已超前于 transcript / summaries 的实时步骤 */
  idx?: number;
  status: number;
  stepType: number;
  /** 末条步骤负载字节长度，用于感知流式思考/生成持续推进 */
  payloadLen?: number;
  hasErrorDetails: boolean;
  hasPermissions: boolean;
}

export type StaticPricingTier = Readonly<{
  inputPerM: number;
  cacheReadPerM: number;
  outputPerM: number;
}>;

// 静态离线参考单价（美元 / 百万 Token），纯本地计算不外联；
// 明确厂商/系列规则（Claude / OpenAI）与编排器置于通用 Gemini 词之前并带词边界，避免被路径前缀或后缀劫持。
const STATIC_MODEL_PRICING: ReadonlyArray<{
  match: RegExp;
  tier: StaticPricingTier;
}> = [
  { match: /flash[-_\s]?lite/i, tier: Object.freeze({ inputPerM: 0.1, cacheReadPerM: 0.01, outputPerM: 0.4 }) },
  { match: /(?<![a-z0-9])opus(?![a-z0-9])/i, tier: Object.freeze({ inputPerM: 15.0, cacheReadPerM: 1.5, outputPerM: 75.0 }) },
  { match: /(?<![a-z0-9])sonnet(?![a-z0-9])/i, tier: Object.freeze({ inputPerM: 3.0, cacheReadPerM: 0.3, outputPerM: 15.0 }) },
  { match: /(?<![a-z0-9])haiku(?![a-z0-9])/i, tier: Object.freeze({ inputPerM: 0.8, cacheReadPerM: 0.08, outputPerM: 4.0 }) },
  { match: /gpt[-_\s]?oss/i, tier: Object.freeze({ inputPerM: 0.3, cacheReadPerM: 0.03, outputPerM: 1.2 }) },
  { match: /(?<![a-z0-9])(?:gpt[-_]?5|o3|o4)(?![a-z0-9])/i, tier: Object.freeze({ inputPerM: 2.5, cacheReadPerM: 0.25, outputPerM: 10.0 }) },
  // 编排器优先于 argon 匹配，防止 gemini-pro-orchestrator-argon 被错按轻量化 Argon 档位估算
  { match: /orchestrator/i, tier: Object.freeze({ inputPerM: 1.25, cacheReadPerM: 0.125, outputPerM: 10.0 }) },
  { match: /(?<![a-z0-9])(?:flash|argon|hydrogen|helium)(?![a-z0-9])/i, tier: Object.freeze({ inputPerM: 0.3, cacheReadPerM: 0.03, outputPerM: 2.5 }) },
  { match: /(?<![a-z0-9])(?:pro|neon|carbon|ultra)(?![a-z0-9])/i, tier: Object.freeze({ inputPerM: 1.25, cacheReadPerM: 0.125, outputPerM: 10.0 }) }
];

/**
 * 归并 Antigravity 新旧 Gemini 模型统计名（例如 `Gemini 4 Neon` 与 `Gemini Neon`、
 * `gemini-4-hydrogen-low` 与 `gemini-hydrogen-low`），避免用量排行与趋势图把同一模型拆成两行。
 * 保留思考档位后缀、Orchestrator、Claude、GPT 与 Gemini 3.x 名称不变。
 */
export function canonicalizeModelNameForStats(raw: string | null | undefined): string {
  const cleaned = String(raw ?? '').trim();
  if (!cleaned) return 'Unknown';
  return cleaned
    .replace(/\b(Gemini)\s+4(?:\.0)?\s+(Neon|Carbon|Argon|Hydrogen|Helium)\b/gi, '$1 $2')
    .replace(/\b(gemini)[-_]4(?:[._]0)?[-_](neon|carbon|argon|hydrogen|helium)\b/gi, '$1-$2');
}

function inferModelProvider(modelName: string): string {
  const m = (modelName || '').toLowerCase();
  if (m.includes('claude') || /(?<![a-z0-9])(?:opus|sonnet|haiku)(?![a-z0-9])/.test(m)) return 'Anthropic';
  if (m.includes('gemini') || m.includes('gemma') || /(?<![a-z0-9])(?:neon|carbon|argon|hydrogen|helium|orchestrator)(?![a-z0-9])/.test(m)) return 'Google';
  if (m.includes('gpt') || /(?<![a-z0-9])(?:o1|o3|o4)(?![a-z0-9])/.test(m)) return 'OpenAI';
  if (m.includes('deepseek')) return 'DeepSeek';
  if (m.includes('qwen')) return 'Qwen';
  return '本地会话';
}

const DEFAULT_PRICING_TIER: StaticPricingTier = Object.freeze({ inputPerM: 1.25, cacheReadPerM: 0.125, outputPerM: 10.0 });
const modelPricingCache = new Map<string, StaticPricingTier>();

/** 解析模型对应的静态离线单价档位（美元 / 百万 Token），先剥离路径前缀防 `projects/`/`providers/` 误匹配 */
export function resolveStaticModelPricing(modelName: string): StaticPricingTier {
  const raw = String(modelName || '').trim();
  let tier = modelPricingCache.get(raw);
  if (!tier) {
    const cleanName = raw.includes('/') ? (raw.slice(raw.lastIndexOf('/') + 1).trim() || raw) : raw;
    tier = STATIC_MODEL_PRICING.find((p) => p.match.test(cleanName))?.tier ?? DEFAULT_PRICING_TIER;
    if (modelPricingCache.size >= 128) modelPricingCache.clear();
    modelPricingCache.set(raw, tier);
  }
  return tier;
}

function estimateCostUsd(
  modelName: string,
  inputTokens: number,
  cacheReadTokens: number,
  outputTokens: number
): number {
  const tier = resolveStaticModelPricing(modelName);
  return (
    (inputTokens * tier.inputPerM +
      cacheReadTokens * tier.cacheReadPerM +
      outputTokens * tier.outputPerM) /
    1_000_000
  );
}

function decodeTimestampMs(raw: Uint8Array | null): number | null {
  if (!raw || raw.length === 0) return null;
  const f = decodeFields(raw);
  const sec = firstNumber(f, 1, 0);
  if (sec <= 1_000_000_000) return null;
  const nanos = firstNumber(f, 2, 0);
  return Math.round(sec * 1000 + nanos / 1_000_000);
}

function decodeStepIndices(rawList: Array<number | Uint8Array> | undefined): number[] {
  if (!rawList || rawList.length === 0) return [];
  const out: number[] = [];
  for (const item of rawList) {
    if (typeof item === 'number' && Number.isInteger(item) && item >= 0) {
      out.push(item);
    } else if (item instanceof Uint8Array) {
      let pos = 0;
      while (pos < item.length) {
        let v = 0;
        let shift = 0;
        while (pos < item.length) {
          const b = item[pos++];
          v |= (b & 0x7f) << shift;
          if ((b & 0x80) === 0) break;
          shift += 7;
        }
        if (v >= 0) out.push(v);
      }
    }
  }
  return out;
}

function decodeGenerationBlob(raw: Uint8Array, lightweight = false): DecodedGeneration {
  const gen = decodeFields(raw);
  const stepIndices = decodeStepIndices(gen.get(2));
  const chat = nestedFields(gen, 1);
  const plannerConfig = nestedFields(gen, 3);
  const planExecute = nestedFields(plannerConfig, 60);
  const usage = nestedFields(chat, 4);
  const start = nestedFields(chat, 9);
  const ctx = nestedFields(start, 10);

  const modelEnum = firstNumber(chat, 3, 0);
  const execModelEnum = firstNumber(planExecute, 1, 0);
  const role: 'planner' | 'execution' | '' = execModelEnum
    ? (modelEnum === execModelEnum ? 'execution' : 'planner')
    : '';

  const maxTokens = firstNumber(ctx, 4, 0);
  const usedTokens = firstNumber(ctx, 1, 0);
  const rawGroups = lightweight ? [] : nestedFields(ctx, 3).get(1) ?? [];
  const categories = rawGroups
    .filter((v): v is Uint8Array => v instanceof Uint8Array)
    .map((groupBytes, idx) => {
      const group = decodeFields(groupBytes);
      const children = (group.get(5) ?? [])
        .filter((v): v is Uint8Array => v instanceof Uint8Array)
        .map((childBytes) => {
          const child = decodeFields(childBytes);
          return {
            label: firstString(child, 1) || 'Item',
            tokens: firstNumber(child, 3, 0)
          };
        });
      return {
        key: `cat-${idx}`,
        label: firstString(group, 1) || `Segment ${idx + 1}`,
        tokens: firstNumber(group, 4, 0),
        children
      };
    });

  const ttftMs = decodeDurationMs(firstBytes(chat, 11));
  const streamingMs = decodeDurationMs(firstBytes(chat, 12));
  const durationMs =
    ttftMs !== null || streamingMs !== null
      ? Math.round((ttftMs ?? 0) + (streamingMs ?? 0))
      : null;

  const primaryModel = firstString(chat, 21);
  const altModel = firstString(chat, 19);
  const modelName = primaryModel || altModel || 'Unknown';
  const routedModel = primaryModel && altModel && primaryModel !== altModel ? primaryModel : '';
  const executionId = firstString(gen, 4);
  const requestId = firstString(usage, 11) || firstString(usage, 7);
  const dedupKey = buildGenerationDedupKey(executionId, requestId);

  return {
    stepIndices,
    timestampMs: null,
    status: 'ok',
    modelName,
    ...(routedModel ? { routedModel } : {}),
    ...(dedupKey ? { dedupKey } : {}),
    role,
    inputTokens: firstNumber(usage, 2, 0),
    cacheReadTokens: firstNumber(usage, 5, 0),
    outputTokens: firstNumber(usage, 3, 0),
    thinkingTokens: firstNumber(usage, 9, 0),
    responseTokens: firstNumber(usage, 10, 0),
    ttftMs,
    streamingMs,
    durationMs,
    context: maxTokens > 0 ? { usedTokens, maxTokens, categories } : null
  };
}

const MAX_TURN_SUMMARIES = 120;
const USER_INPUT_STEP_TYPE = 14;
const PLANNER_RESPONSE_STEP_TYPE = 15;
const SYSTEM_ANCHOR_STEP_TYPE = 101;

/**
 * 将单会话 steps 元信息与全部 gen_metadata 按用户轮次（step_type=14）聚合成每轮耗时与 Token 摘要。
 * 保留 Fork 分叉前继承轮次并打标 inherited=true，确保页面展示的全部历史回复与轮次序号 1:1 严格对齐。@author wangrong
 */
export function buildConversationTurnSummaries(params: {
  stepsMeta?: readonly ParsedStepMeta[];
  generations: readonly DecodedGeneration[];
  forkBase?: number;
}): ConversationTurnSummary[] {
  const { generations } = params;
  const forkBase = typeof params.forkBase === 'number' && params.forkBase > 0 ? params.forkBase : 0;
  const sortedSteps = [...(params.stepsMeta ?? [])].sort((a, b) => a.idx - b.idx);

  const userSteps: (ParsedStepMeta | null)[] = sortedSteps.filter((s) => s.stepType === USER_INPUT_STEP_TYPE);
  let maxStepIdx = sortedSteps.length > 0 ? sortedSteps[sortedSteps.length - 1].idx : 0;
  for (const g of generations) {
    for (const si of g.stepIndices) {
      if (si > maxStepIdx) maxStepIdx = si;
    }
  }

  interface TurnBucket {
    turnIndex: number;
    startStepIdx: number;
    endStepIdx: number;
    userStep: ParsedStepMeta | null;
    steps: ParsedStepMeta[];
    gens: DecodedGeneration[];
  }

  // 无用户步骤的旧记录仍合并为一轮。
  if (!userSteps.length && generations.length) userSteps.push(null);
  const buckets = userSteps.map<TurnBucket>((userStep, i) => {
    const startStepIdx = userStep?.idx ?? sortedSteps[0]?.idx ?? 0;
    const next = userSteps[i + 1];
    return {
      turnIndex: i + 1,
      startStepIdx,
      endStepIdx: Math.max(startStepIdx, next ? next.idx - 1 : maxStepIdx),
      userStep,
      steps: [],
      gens: []
    };
  });
  if (buckets.length === 0) return [];

  // 1. 将 steps 分配进各轮次区间（单指针 O(S + T)）
  let bucketCursor = 0;
  for (const step of sortedSteps) {
    while (bucketCursor + 1 < buckets.length && step.idx > buckets[bucketCursor].endStepIdx) {
      bucketCursor++;
    }
    const target = buckets[bucketCursor];
    if (step.idx >= target.startStepIdx && step.idx <= target.endStepIdx) {
      target.steps.push(step);
    }
  }

  // 预计算每轮起始时间戳，供偶发缺失 stepIndices 的 generation 按时间归属
  const bucketStartTs: Array<number | null> = buckets.map((b) => {
    if (b.userStep?.createdMs) return b.userStep.createdMs;
    for (const s of b.steps) {
      if (s.createdMs) return s.createdMs;
    }
    return null;
  });

  // 单调谓词首次成立的位置；若始终不成立，返回轮次数。
  function lowerBound(matches: (i: number) => boolean): number {
    let lo = 0;
    let hi = buckets.length;
    while (lo < hi) {
      const mid = lo + Math.floor((hi - lo) / 2);
      if (matches(mid)) hi = mid;
      else lo = mid + 1;
    }
    return lo;
  }

  function matchStep(step: number): TurnBucket | undefined {
    // 重复步骤号可能同时命中多轮，右端点单调不减，取最左命中。
    const b = buckets[lowerBound((i) => buckets[i].endStepIdx >= step)];
    return b && step >= b.startStepIdx ? b : undefined;
  }

  let earliest: number[] | undefined;
  function matchTime(ts: number): TurnBucket | undefined {
    // 时间戳可能乱序。按需建立后缀最小值，首个全部超时的后缀之前即最后一个可用轮次。
    if (!earliest) {
      earliest = new Array<number>(buckets.length);
      let min = Infinity;
      for (let i = buckets.length - 1; i >= 0; i--) {
        const start = bucketStartTs[i];
        if (start !== null) min = Math.min(min, start - 1000);
        earliest[i] = min;
      }
    }
    const limits = earliest;
    return buckets[lowerBound((i) => limits[i] > ts) - 1];
  }

  for (const g of generations) {
    // 末步优先，其余步骤按原顺序回退，最后按时间查找。
    const indices = g.stepIndices;
    let matched = indices.length ? matchStep(indices[indices.length - 1]) : undefined;
    for (let i = 0; !matched && i + 1 < indices.length; i++) matched = matchStep(indices[i]);
    if (!matched && g.timestampMs && g.timestampMs > 0) matched = matchTime(g.timestampMs);
    (matched ?? buckets[buckets.length - 1]).gens.push(g);
  }

  const summaries: ConversationTurnSummary[] = [];
  for (let i = 0; i < buckets.length; i++) {
    const b = buckets[i];
    const isLastBucket = i === buckets.length - 1;

    let inputTokens = 0;
    let cacheReadTokens = 0;
    let outputTokens = 0;
    let thinkingTokens = 0;
    let costUsd = 0;
    let modelDurSum = 0;
    let hasModelDur = false;
    let ttftSum = 0;
    let ttftCount = 0;
    let strictStreamTok = 0;
    let strictStreamMs = 0;
    let looseStreamTok = 0;
    let looseStreamMs = 0;
    let firstGenTs: number | null = null;
    let lastGenEndTs: number | null = null;
    let latestModel = 'Unknown';
    const modelSet = new Set<string>();

    for (const g of b.gens) {
      inputTokens += g.inputTokens;
      cacheReadTokens += g.cacheReadTokens;
      outputTokens += g.outputTokens;
      thinkingTokens += g.thinkingTokens;
      costUsd += estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
      if (g.modelName && g.modelName !== 'Unknown') {
        latestModel = g.modelName;
        modelSet.add(g.modelName);
      }
      if (g.durationMs !== null && g.durationMs >= 0) {
        modelDurSum += g.durationMs;
        hasModelDur = true;
      }
      if (g.ttftMs !== null && g.ttftMs > 0) {
        ttftSum += g.ttftMs;
        ttftCount++;
      }
      if (g.streamingMs !== null && g.streamingMs > 0 && g.outputTokens > 0) {
        if (g.streamingMs >= 500 && g.outputTokens >= 20) {
          strictStreamTok += g.outputTokens;
          strictStreamMs += g.streamingMs;
        }
        if (g.streamingMs >= 100) {
          looseStreamTok += g.outputTokens;
          looseStreamMs += g.streamingMs;
        }
      }
      if (g.timestampMs && g.timestampMs > 0) {
        if (firstGenTs === null || g.timestampMs < firstGenTs) firstGenTs = g.timestampMs;
        const endTs = g.timestampMs + (g.durationMs && g.durationMs > 0 ? g.durationMs : 0);
        if (lastGenEndTs === null || endTs > lastGenEndTs) lastGenEndTs = endTs;
      }
    }

    const startedAtMs = bucketStartTs[i] ?? firstGenTs;

    // 端到端完成时间：优先取该轮内最后一条非系统步骤 / 最后一条 PLANNER_RESPONSE 的完成时间戳
    const meaningfulSteps = b.steps.filter((s) => s.stepType !== SYSTEM_ANCHOR_STEP_TYPE);
    const activeSteps = meaningfulSteps.length > 0 ? meaningfulSteps : b.steps;
    let completedAtMs: number | null = null;
    let lastPlannerStep: ParsedStepMeta | null = null;
    let lastActiveStep: ParsedStepMeta | null = null;
    let lastCompletedPlannerIdx = -1;

    for (const s of activeSteps) {
      lastActiveStep = s;
      const stepEnd = s.completedMs ?? s.createdMs;
      if (stepEnd !== null && (completedAtMs === null || stepEnd > completedAtMs)) {
        completedAtMs = stepEnd;
      }
      if (s.stepType === PLANNER_RESPONSE_STEP_TYPE) {
        lastPlannerStep = s;
        if (s.status === 3 || s.status === 0) {
          lastCompletedPlannerIdx = s.idx;
        }
      }
    }
    const hasUnfinishedAfterPlanner = isLastBucket && activeSteps.some(
      (s) => s.idx >= lastCompletedPlannerIdx && (s.status === 1 || s.status === 2 || s.status === 8)
    );
    // 上面的最大值已经包含所有规划步骤，仅在没有步骤时间时回退到生成时间。
    completedAtMs ??= lastGenEndTs;
    if (startedAtMs !== null && completedAtMs !== null && completedAtMs < startedAtMs) {
      completedAtMs = startedAtMs;
    }

    const modelDurationMs = hasModelDur ? Math.round(modelDurSum) : null;
    const rawWallMs =
      startedAtMs !== null && completedAtMs !== null && completedAtMs >= startedAtMs
        ? Math.round(completedAtMs - startedAtMs)
        : null;
    const wallDurationMs =
      rawWallMs !== null && rawWallMs > 0
        ? rawWallMs
        : modelDurationMs !== null
          ? modelDurationMs
          : rawWallMs;
    const toolAndWaitMs =
      wallDurationMs !== null && modelDurationMs !== null
        ? Math.max(0, Math.round(wallDurationMs - modelDurationMs))
        : null;

    let status: ConversationTurnSummary['status'] = 'completed';
    if (isLastBucket) {
      const onlyUserInput =
        b.gens.length === 0 &&
        activeSteps.length <= 1 &&
        (!lastActiveStep || lastActiveStep.stepType === USER_INPUT_STEP_TYPE);
      if (hasUnfinishedAfterPlanner || onlyUserInput) {
        status = 'running';
      } else if (lastActiveStep?.status === 5 || lastPlannerStep?.status === 5) {
        status = 'canceled';
      } else if (lastActiveStep?.status === 4 || lastPlannerStep?.status === 4) {
        status = 'error';
      } else {
        status = 'completed';
      }
    } else if (b.gens.length === 0) {
      if (lastActiveStep?.status === 5) status = 'canceled';
      else if (lastActiveStep?.status === 4) status = 'error';
    }

    const totalInputTokens = inputTokens + cacheReadTokens;
    const totalTokens = totalInputTokens + outputTokens;
    const cacheHitRate = totalInputTokens > 0 ? Number(((cacheReadTokens / totalInputTokens) * 100).toFixed(1)) : 0;
    const streamingTps =
      strictStreamMs > 0
        ? Number((strictStreamTok / (strictStreamMs / 1000)).toFixed(1))
        : looseStreamMs > 0
          ? Number((looseStreamTok / (looseStreamMs / 1000)).toFixed(1))
          : null;
    const roundedCost = Number(costUsd.toFixed(4));
    const inherited = forkBase > 0 && b.endStepIdx < forkBase;

    summaries.push({
      turnIndex: b.turnIndex,
      startStepIdx: b.startStepIdx,
      endStepIdx: b.endStepIdx,
      startedAtMs,
      completedAtMs,
      wallDurationMs,
      modelDurationMs,
      toolAndWaitMs,
      avgTtftMs: ttftCount > 0 ? Math.round(ttftSum / ttftCount) : null,
      streamingTps,
      inputTokens,
      cacheReadTokens,
      totalInputTokens,
      outputTokens,
      thinkingTokens,
      totalTokens,
      cacheHitRate,
      generationCount: b.gens.length,
      estimatedCostUsd: roundedCost,
      mainInputTokens: inputTokens,
      mainCacheReadTokens: cacheReadTokens,
      mainOutputTokens: outputTokens,
      mainThinkingTokens: thinkingTokens,
      mainTotalTokens: totalTokens,
      mainGenerationCount: b.gens.length,
      mainCostUsd: roundedCost,
      subagentCount: 0,
      subagentInputTokens: 0,
      subagentCacheReadTokens: 0,
      subagentOutputTokens: 0,
      subagentThinkingTokens: 0,
      subagentTotalTokens: 0,
      subagentGenerationCount: 0,
      subagentCostUsd: 0,
      modelName: latestModel,
      models: Array.from(modelSet),
      status,
      ...(inherited ? { inherited: true } : {})
    });
  }

  return summaries.length > MAX_TURN_SUMMARIES ? summaries.slice(-MAX_TURN_SUMMARIES) : summaries;
}

type HeatBucket = { tokens: number; requests: number; costUsd: number };

const toDateKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// 本地日历的相邻两天可能相差 23 或 25 小时，按日期推算边界。
function localDay(date: Date, offset = 0): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
}

function calendarDaysAgo(today: Date, date: Date): number {
  const index = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
  return index(today) - index(date);
}

function heatCalendar(end = new Date(), count = 371): Map<string, HeatBucket> {
  const days = new Map<string, HeatBucket>();
  for (let i = count - 1; i >= 0; i--) {
    days.set(toDateKey(localDay(end, -i)), { tokens: 0, requests: 0, costUsd: 0 });
  }
  return days;
}

function toLeveledHeatmap(entries: Array<[string, HeatBucket]>, withCost = true): HeatmapDay[] {
  const nz = entries.map(([, v]) => v.tokens).filter((v) => v > 0).sort((a, b) => a - b);
  const q25 = nz[Math.floor(nz.length * 0.25)] ?? 1;
  const q50 = nz[Math.floor(nz.length * 0.5)] ?? 1;
  const q80 = nz[Math.floor(nz.length * 0.8)] ?? 1;
  return entries.map(([date, v]) => {
    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (v.tokens > 0) {
      if (v.tokens >= q80) level = 4;
      else if (v.tokens >= q50) level = 3;
      else if (v.tokens >= q25) level = 2;
      else level = 1;
    }
    if (!withCost) return { date, tokens: v.tokens, requests: v.requests, level };
    return {
      date,
      tokens: v.tokens,
      requests: v.requests,
      costUsd: Number(v.costUsd.toFixed(4)),
      level
    };
  });
}

const DEFAULT_HISTORICAL_CACHE_CAPACITY = 1500;
const MAX_HISTORICAL_CACHE_CAPACITY = 8000;

export class SqliteAnalyticsService {
  private readonly dbCache = new Map<string, ParsedConversationDb>();
  private readonly historicalCache = new Map<string, ParsedConversationDb>();
  private historicalCacheCapacity = DEFAULT_HISTORICAL_CACHE_CAPACITY;
  private readonly fileListCache = new Map<string, { atMs: number; directoryStamp: string; files: ConversationDbFile[] }>();
  private summariesCache: { stamp: string; rows: Map<string, SummaryRow> } | null = null;
  private btwParentsCache: { stamp: string; map: Map<string, string> } | null = null;
  private readonly tailStepCache = new Map<string, { stamp: string; info: ConversationTailStepInfo | null }>();
  private readonly richCache = new Map<string, { signature: string; atMs: number; data: RichUsageDashboardData }>();
  private readonly cacheDir?: string;
  private indexDirty = false;
  private readonly desktopDir: string;
  private readonly cliDir: string;

  constructor(appDataDir?: string, options?: { cacheDir?: string }) {
    const home = homedir();
    this.desktopDir = appDataDir || process.env.ANTIGRAVITY_APP_DATA_DIR || join(home, '.gemini', 'antigravity');
    this.cliDir = join(home, '.gemini', 'antigravity-cli');
    this.cacheDir = options?.cacheDir;
    this.loadHistoricalCache();
  }

  private loadHistoricalCache(): void {
    if (!this.cacheDir || !isSafeCacheDirectory(this.cacheDir)) return;
    let fd: number | undefined;
    try {
      if (!lstatSync(this.cacheDir).isDirectory()) return;
      const path = join(this.cacheDir, 'analytics-index-v1.json');
      fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
      const info = fstatSync(fd);
      if (!info.isFile() || info.size > 32 * 1024 * 1024) return;
      const entries: unknown = JSON.parse(readFileSync(fd, 'utf8'));
      if (!entries || typeof entries !== 'object' || Array.isArray(entries)) return;
      let skippedLegacyEntries = false;
      for (const [filePath, raw] of Object.entries(entries).slice(-MAX_HISTORICAL_CACHE_CAPACITY)) {
        const entry = raw as HistoricalCacheEntry;
        if (!entry || entry.v !== HISTORICAL_INDEX_SCHEMA_VERSION) {
          skippedLegacyEntries = true;
          continue;
        }
        if (typeof entry.stamp !== 'string' || !entry.summary
          || !Number.isFinite(entry.summary.lastTimestampMs) || !Array.isArray(entry.summary.generations)) continue;
        const rows = entry.summary.generations;
        if (!rows.every((r) => Array.isArray(r) && r.length === 13 && typeof r[0] === 'string' && r[0].length <= 256
          && r.slice(1).every((n, i) => (n === null && [0, 6, 7, 8].includes(i))
            || (typeof n === 'number' && Number.isFinite(n) && n >= 0)) && (r[10] === 0 || r[10] === 1))) continue;
        const dedupKeys = Array.isArray(entry.summary.dedupKeys) ? entry.summary.dedupKeys : [];
        this.historicalCache.set(filePath, {
          stamp: entry.stamp, lastTimestampMs: entry.summary.lastTimestampMs,
          compactionCount: 0, latestCompletedCompaction: null, compactingInProgress: false, stepCount: 0,
          generations: rows.map((r, idx) => ({
            modelName: r[0], timestampMs: r[1], inputTokens: r[2], cacheReadTokens: r[3], outputTokens: r[4],
            thinkingTokens: r[5], responseTokens: r[6], ttftMs: r[7], streamingMs: r[8], durationMs: r[9],
            status: r[10] ? 'error' : 'ok', context: r[12] > 0 ? { usedTokens: r[11], maxTokens: r[12], categories: [] } : null,
            stepIndices: [], role: '',
            ...(typeof dedupKeys[idx] === 'string' && /^[0-9a-f]{8,32}$/.test(dedupKeys[idx]) ? { dedupKey: dedupKeys[idx] } : {})
          }))
        });
      }
      if (this.historicalCache.size > this.historicalCacheCapacity) {
        this.historicalCacheCapacity = Math.min(
          MAX_HISTORICAL_CACHE_CAPACITY,
          Math.max(DEFAULT_HISTORICAL_CACHE_CAPACITY, this.historicalCache.size + 256)
        );
      }
      if (skippedLegacyEntries) this.indexDirty = true;
    } catch {
      // 索引缺失、损坏或符号链接一律降级为只读 SQLite 扫描。
    } finally {
      if (fd !== undefined) closeSync(fd);
    }
  }

  private flushHistoricalCache(): void {
    if (!this.cacheDir || !this.indexDirty || !isSafeCacheDirectory(this.cacheDir)) return;
    let tempPath: string | undefined;
    try {
      mkdirSync(this.cacheDir, { recursive: true, mode: 0o700 });
      if (!lstatSync(this.cacheDir).isDirectory()) return;
      const path = join(this.cacheDir, 'analytics-index-v1.json');
      const previous = lstatSync(path, { throwIfNoEntry: false });
      if (previous && !previous.isFile()) return;
      const entries: Record<string, HistoricalCacheEntry> = Object.create(null);
      // 落盘字节预算控制在 28 MiB（严格低于 loadHistoricalCache 的 32 MiB 读盘上限），优先保留最近使用的热会话。
      const MAX_PERSIST_BYTES = 28 * 1024 * 1024;
      const items = [...this.historicalCache.entries()];
      const selected: Array<[string, HistoricalCacheEntry]> = [];
      let estimatedBytes = 2;
      for (let i = items.length - 1; i >= 0; i--) {
        const [filePath, parsed] = items[i];
        const dedupKeys = parsed.generations.map((g) => g.dedupKey || '');
        const hasDedup = dedupKeys.some(Boolean);
        const entry: HistoricalCacheEntry = {
          v: HISTORICAL_INDEX_SCHEMA_VERSION,
          stamp: parsed.stamp,
          summary: {
            lastTimestampMs: parsed.lastTimestampMs,
            generations: parsed.generations.map((g) => [g.modelName, g.timestampMs, g.inputTokens, g.cacheReadTokens,
              g.outputTokens, g.thinkingTokens, g.responseTokens, g.ttftMs, g.streamingMs, g.durationMs,
              g.status === 'error' ? 1 : 0, g.context?.usedTokens ?? 0, g.context?.maxTokens ?? 0]),
            ...(hasDedup ? { dedupKeys } : {})
          }
        };
        const entryBytes = Buffer.byteLength(JSON.stringify(filePath), 'utf8') + Buffer.byteLength(JSON.stringify(entry), 'utf8') + 2;
        if (estimatedBytes + entryBytes > MAX_PERSIST_BYTES && selected.length > 0) break;
        estimatedBytes += entryBytes;
        selected.push([filePath, entry]);
      }
      for (let i = selected.length - 1; i >= 0; i--) {
        entries[selected[i][0]] = selected[i][1];
      }
      const serialized = JSON.stringify(entries);
      if (Buffer.byteLength(serialized, 'utf8') > 31 * 1024 * 1024) return;
      tempPath = `${path}.${process.pid}.${randomUUID()}.tmp`;
      writeFileSync(tempPath, serialized, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
      if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()) return;
      renameSync(tempPath, path);
      this.indexDirty = false;
    } catch {
      // 缓存只是加速层，权限或并发写失败不影响查询；每轮扫描最多原子写入一次。
    } finally {
      if (tempPath) { try { unlinkSync(tempPath); } catch { /* 原子重命名后临时文件已不存在。 */ } }
    }
  }

  /** 兼容 Antigravity v2.35+ 无限本地会话历史：扫描量超出默认 1500 时自适应扩容（上限 8000），避免反复冷读颠簸。 */
  private ensureHistoricalCacheCapacity(requiredCount: number): void {
    if (requiredCount > this.historicalCacheCapacity) {
      this.historicalCacheCapacity = Math.min(
        MAX_HISTORICAL_CACHE_CAPACITY,
        Math.max(this.historicalCacheCapacity, requiredCount + 256)
      );
    }
  }

  private readHistoricalDb(filePath: string, persistInCache = true): ParsedConversationDb | null {
    const fingerprint = readDbFingerprint(filePath);
    if (!fingerprint) return null;
    const cached = this.historicalCache.get(filePath);
    if (cached?.stamp === fingerprint.stamp) {
      if (persistInCache) {
        this.historicalCache.delete(filePath);
        this.historicalCache.set(filePath, cached);
      }
      return cached;
    }
    const parsed = this.readConversationDb(filePath, true);
    if (persistInCache && parsed && readDbFingerprint(filePath)?.stamp === parsed.stamp) {
      this.historicalCache.delete(filePath);
      this.historicalCache.set(filePath, parsed);
      if (this.historicalCache.size > this.historicalCacheCapacity) {
        this.historicalCache.delete(this.historicalCache.keys().next().value!);
      }
      this.indexDirty = true;
    }
    return parsed;
  }

  isSqliteAvailable(): boolean {
    return DatabaseSyncClass !== null;
  }

  private static parseWorkspaceUris(raw: unknown): string[] {
    if (typeof raw !== 'string' || !raw.trim()) return [];
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];
      const out: string[] = [];
      for (const item of parsed) {
        if (typeof item !== 'string' || !item.trim()) continue;
        const trimmed = item.trim();
        if (/^file:\/\//i.test(trimmed)) {
          const decoded = parseFileUriToLocalPath(trimmed, { platform: process.platform });
          if (decoded?.path) {
            out.push(decoded.path);
          } else {
            try {
              out.push(fileURLToPath(trimmed));
            } catch {
              // 非法 URI 跳过，避免将未解码的 file:// 原文写入工作区路径列表
            }
          }
        } else {
          out.push(trimmed);
        }
      }
      return out;
    } catch {
      return [];
    }
  }

  private static isTempWorkspacePath(dirPath: string): boolean {
    const norm = dirPath.replace(/\\/g, '/').toLowerCase();
    const sysTmp = tmpdir().replace(/\\/g, '/').toLowerCase();
    const inSystemTemp =
      norm === '/tmp' ||
      norm.startsWith('/tmp/') ||
      norm === '/private/tmp' ||
      norm.startsWith('/private/tmp/') ||
      norm.includes('/var/folders/') ||
      norm.includes('/appdata/local/temp/') ||
      (sysTmp.length > 1 && (norm === sysTmp || norm.startsWith(`${sysTmp}/`)));
    if (inSystemTemp || norm.includes('/scratchpad/')) return true;
    // 仅拦截内部自动生成的临时沙箱目录，避免误杀 agy-prism-suite 等真实插件仓库
    return /(?:^|\/)(?:oil-agy-title|prism-thought|prism-mascot|arc-agy|agy-prism-(?:title|mascot|summary|hardening|release|apply|check|test|tmp)-)/.test(norm);
  }

  private static isValidWorkspaceRootPath(dirPath: string, normHome = normalizeWorkspacePathKey(homedir())): boolean {
    const p = dirPath.trim();
    if (!p || SqliteAnalyticsService.isTempWorkspacePath(p)) return false;
    const normKey = normalizeWorkspacePathKey(p);
    if (!normKey || normKey === '/' || /^[a-z]:\/$/.test(normKey) || (normHome && normKey === normHome)) return false;
    return true;
  }

  readSummariesMap(): Map<string, SummaryRow> {
    const map = new Map<string, SummaryRow>();
    if (!DatabaseSyncClass) return map;
    const dbPath = join(this.desktopDir, 'conversation_summaries.db');
    const fingerprint = readDbFingerprint(dbPath);
    if (!fingerprint) {
      this.summariesCache = null;
      return map;
    }
    if (this.summariesCache?.stamp === fingerprint.stamp) return this.summariesCache.rows;

    let db: SqliteDatabase | null = null;
    try {
      db = new DatabaseSyncClass(dbPath, { readOnly: true });
      db.exec('PRAGMA query_only=ON; PRAGMA temp_store=MEMORY; PRAGMA busy_timeout=1000;');
      let rows: Array<Record<string, unknown>> = [];
      const summaryCols = new Set(
        db
          .prepare('PRAGMA table_info(conversation_summaries)')
          .all()
          .map((c) => String(c.name ?? '').toLowerCase())
      );
      if (summaryCols.has('conversation_id')) {
        const optionalCols = [
          'title',
          'preview',
          'last_modified_time',
          'step_count',
          'last_user_input_step_index',
          'parent_conversation_id',
          'project_id',
          'workspace_uris',
          'status',
          'not_fully_idle',
          'killed',
          'raw_summary'
        ].filter((col) => summaryCols.has(col));
        const selectList = ['conversation_id', ...optionalCols].join(', ');
        rows = db.prepare(`SELECT ${selectList} FROM conversation_summaries`).all();
      }

      // 尝试从官方 FTS 索引补齐人类可读项目名（按实际列动态拼接，避免单列变化导致退化）
      const ftsProjectByCid = new Map<string, string>();
      try {
        const ftsCols = new Set(
          db
            .prepare('PRAGMA table_info(conversations_fts)')
            .all()
            .map((c) => String(c.name ?? '').toLowerCase())
        );
        const hasProject = ftsCols.has('project');
        const hasWorkspace = ftsCols.has('workspace');
        if (ftsCols.has('conversation_id') && (hasProject || hasWorkspace)) {
          const selectExpr = [
            'conversation_id',
            hasProject ? 'project' : "'' AS project",
            hasWorkspace ? 'workspace' : "'' AS workspace"
          ].join(', ');
          const whereExpr = [
            hasProject ? "project != ''" : '',
            hasWorkspace ? "workspace != ''" : ''
          ]
            .filter(Boolean)
            .join(' OR ');
          const ftsRows = db.prepare(`SELECT DISTINCT ${selectExpr} FROM conversations_fts WHERE ${whereExpr}`).all();
          for (const r of ftsRows) {
            const cid = String(r.conversation_id ?? '');
            const proj = String(r.project ?? '').trim();
            const ws = String(r.workspace ?? '').trim();
            if (cid && (proj || ws)) {
              ftsProjectByCid.set(cid, proj || ws);
            }
          }
        }
      } catch {
        // 旧版数据库可能不含 conversations_fts
      }

      for (const r of rows) {
        const cid = String(r.conversation_id ?? '');
        if (!cid) continue;
        const t = Date.parse(String(r.last_modified_time ?? ''));
        const rawWorkspacePaths = SqliteAnalyticsService.parseWorkspaceUris(r.workspace_uris);
        const workspacePaths = rawWorkspacePaths.filter((p) => !isInternalAutomationWorkspacePath(p));
        const rawProjectId = String(r.project_id ?? '');
        const ftsLabel = ftsProjectByCid.get(cid) || '';
        const isInternalAuto =
          (rawWorkspacePaths.length > 0 && workspacePaths.length === 0) ||
          isInternalAutomationProject({
            projectId: rawProjectId,
            projectLabel: ftsLabel,
            workspacePaths: rawWorkspacePaths
          });
        const primaryWsPath = workspacePaths[0] || '';
        const wtInfo = primaryWsPath ? resolveGitWorktreeInfo(primaryWsPath) : null;
        const isWorktree = Boolean(wtInfo?.isWorktree && wtInfo.mainRepoPath);
        const wsName = isWorktree && wtInfo?.mainRepoPath
          ? extractPathBasename(wtInfo.mainRepoPath)
          : primaryWsPath
            ? extractPathBasename(primaryWsPath)
            : '';
        const runStatus = typeof r.status === 'string' && r.status.trim() ? r.status.trim() : undefined;
        const preview = typeof r.preview === 'string' && r.preview.trim() ? r.preview.trim() : undefined;
        const lastUserIdx =
          r.last_user_input_step_index !== undefined && r.last_user_input_step_index !== null
            ? Number(r.last_user_input_step_index)
            : undefined;
        const rawSummaryBlob = r.raw_summary instanceof Uint8Array ? r.raw_summary : null;
        const forkInfo = decodeSummaryForkField(rawSummaryBlob);
        map.set(cid, {
          conversationId: cid,
          title: String(r.title ?? ''),
          ...(preview ? { preview } : {}),
          lastModifiedMs: Number.isFinite(t) ? t : 0,
          stepCount: Number(r.step_count ?? 0),
          ...(lastUserIdx !== undefined && Number.isFinite(lastUserIdx) ? { lastUserInputStepIndex: lastUserIdx } : {}),
          parentConversationId: String(r.parent_conversation_id ?? ''),
          projectId: isInternalAuto ? '' : rawProjectId,
          workspacePaths,
          projectLabel: isInternalAuto ? '' : (ftsLabel || wsName || ''),
          ...(runStatus ? { runStatus } : {}),
          ...(r.not_fully_idle !== undefined ? { notFullyIdle: Number(r.not_fully_idle) === 1 } : {}),
          ...(r.killed !== undefined ? { killed: Number(r.killed) === 1 } : {}),
          ...(forkInfo.forkedFromConversationId ? { forkedFromConversationId: forkInfo.forkedFromConversationId } : {}),
          ...(forkInfo.hasChildForks ? { hasChildForks: true } : {}),
          ...(isWorktree && wtInfo
            ? {
                worktreePath: primaryWsPath,
                worktreeBranch: wtInfo.branch,
                mainRepoPath: wtInfo.mainRepoPath
              }
            : {})
        });
      }
      // 同步只读缓存 conversation_parents 表（存储 /btw 旁白分支到父会话的映射）
      const btwMap = new Map<string, string>();
      try {
        const parentRows = db.prepare('SELECT conversation_id, parent_id FROM conversation_parents').all();
        for (const pr of parentRows) {
          const childCid = String(pr.conversation_id ?? '').trim();
          const parentCid = String(pr.parent_id ?? '').trim();
          if (childCid && parentCid) btwMap.set(childCid, parentCid);
        }
      } catch {
        // 旧版库无 conversation_parents 表时保持空映射
      }
      if (readDbFingerprint(dbPath)?.stamp === fingerprint.stamp) {
        this.btwParentsCache = { stamp: fingerprint.stamp, map: btwMap };
      }
      // 冻结缓存 Map 的写方法，既保持零拷贝同引用复用，又彻底防止调用方误改污染全局摘要缓存
      const readonlyGuard = () => {
        throw new TypeError('readSummariesMap 返回的摘要缓存为只读视图，禁止原地修改');
      };
      Object.defineProperties(map, {
        set: { value: readonlyGuard, writable: false, configurable: false },
        delete: { value: readonlyGuard, writable: false, configurable: false },
        clear: { value: readonlyGuard, writable: false, configurable: false }
      });
      if (readDbFingerprint(dbPath)?.stamp === fingerprint.stamp) {
        this.summariesCache = { stamp: fingerprint.stamp, rows: map };
      }
      return map;
    } catch {
      // SQLite 瞬时持锁超时等异常时优先回退最近一份有效缓存，避免退化为空映射削弱项目隔离校验
      if (this.summariesCache?.rows) return this.summariesCache.rows;
      return map;
    } finally {
      db?.close();
    }
  }

  /** 只读获取 conversation_parents 表中的 /btw 旁白分支 -> 父会话映射 */
  readBtwParentsMap(): Map<string, string> {
    this.readSummariesMap();
    return new Map(this.btwParentsCache?.map ?? []);
  }

  /** 按会话 ID 只读解析单个会话的 Fork/Worktree 血缘记录（复用当前桌面数据目录，支持测试隔离）。 */
  getConversationForkRecord(conversationId: string): ConversationForkRecord | null {
    if (!isSafeConversationId(conversationId)) return null;
    const summary = this.readSummariesMap().get(conversationId);
    const dbPath = join(this.desktopDir, 'conversations', `${conversationId}.db`);
    const parsed = this.readConversationDb(dbPath, true);
    if (parsed?.forkRecord) return parsed.forkRecord;
    if (summary?.forkedFromConversationId) {
      return {
        isFork: true,
        sessionKind: 'fork',
        parentConversationId: summary.forkedFromConversationId,
        forkStepIndex: null,
        forkBase: 0,
        trajectoryType: 4,
        projectId: summary.projectId || '',
        worktreeId: null
      };
    }
    return null;
  }

  /**
   * 仅读取单会话 SQLite 尾部最多 4 条 steps 的状态与错误/审批位，带文件指纹缓存，用于雷达精准排错。
   */
  readConversationTailStep(conversationId: string, source: 'desktop' | 'cli' = 'desktop'): ConversationTailStepInfo | null {
    if (!DatabaseSyncClass || !isSafeConversationId(conversationId)) return null;
    const baseDir = source === 'cli' ? this.cliDir : this.desktopDir;
    const dbPath = join(baseDir, 'conversations', `${conversationId}.db`);
    const fingerprint = readDbFingerprint(dbPath);
    if (!fingerprint) {
      this.tailStepCache.delete(dbPath);
      return null;
    }
    const cached = this.tailStepCache.get(dbPath);
    if (cached && cached.stamp === fingerprint.stamp) return cached.info;

    let db: SqliteDatabase | null = null;
    let info: ConversationTailStepInfo | null = null;
    try {
      db = new DatabaseSyncClass(dbPath, { readOnly: true });
      db.exec('PRAGMA query_only=ON; PRAGMA temp_store=MEMORY; PRAGMA busy_timeout=400;');
      const cols = db.prepare('PRAGMA table_info(steps)').all();
      const names = new Set(cols.map((c) => String(c.name ?? '')));
      if (names.has('status')) {
        const hasStepType = names.has('step_type');
        const hasErr = names.has('error_details');
        const hasPerm = names.has('permissions');
        const hasPayload = names.has('step_payload');
        const select = [
          'idx',
          hasStepType ? 'step_type' : '0 AS step_type',
          'status',
          hasErr ? 'length(error_details) AS err_len' : '0 AS err_len',
          hasPerm ? 'length(permissions) AS perm_len' : '0 AS perm_len',
          hasPayload ? 'length(step_payload) AS payload_len' : '0 AS payload_len'
        ].join(', ');
        const rows = db.prepare(`SELECT ${select} FROM steps ORDER BY idx DESC LIMIT 4`).all();
        // 最新步骤若明确为流式思考/生成(status=8)或工具运行中(status=2)优先采用；否则跳过纯系统消息(step_type=101)避免遮蔽真实末步
        const latest = rows[0];
        const latestStatus = Number(latest?.status ?? 0);
        const picked =
          latest && (latestStatus === 8 || latestStatus === 2)
            ? latest
            : rows.find((r) => Number(r.step_type ?? 0) !== 101) ?? latest;
        if (picked) {
          info = {
            idx: Number(picked.idx ?? 0),
            status: Number(picked.status ?? 0),
            stepType: Number(picked.step_type ?? 0),
            payloadLen: Number(picked.payload_len ?? 0),
            hasErrorDetails: Number(picked.err_len ?? 0) > 0,
            hasPermissions: Number(picked.perm_len ?? 0) > 0
          };
        }
      }
      if (readDbFingerprint(dbPath)?.stamp === fingerprint.stamp) {
        if (this.tailStepCache.size > 300) {
          const firstKey = this.tailStepCache.keys().next().value;
          if (firstKey) this.tailStepCache.delete(firstKey);
        }
        this.tailStepCache.set(dbPath, { stamp: fingerprint.stamp, info });
      }
    } catch {
      return cached?.info ?? null;
    } finally {
      db?.close();
    }
    return info;
  }

  /**
   * 列出本地近期真实存在的项目工作区目录（过滤临时目录与不存在路径），供工作区浏览器、设置页分区创建与 Git 漂移一键切换
   */
  listRecentWorkspaces(limit = 10): Array<{ name: string; path: string; projectId?: string; sharedProjects?: boolean }> {
    const summaries = this.readSummariesMap();
    const byPath = new Map<
      string,
      { name: string; path: string; lastModifiedMs: number; nameRank: number; projectIds: Set<string> }
    >();
    const normHome = normalizeWorkspacePathKey(homedir());
    // 先按规范化路径去重并记录最新修改时间与项目名优先级，再仅对唯一候选路径做目录存在性检查，避免数百同项目会话重复 syscall
    for (const row of summaries.values()) {
      const paths = row.workspacePaths ?? [];
      const rowPid = normalizeUuidProjectKey(row.projectId || '');
      for (const rawPath of paths) {
        const trimmed = rawPath.trim();
        // Git Worktree 临时工作树自动归并到主仓库路径，避免污染最近工作区列表与分裂假项目
        const p =
          row.mainRepoPath && row.worktreePath && normalizeWorkspacePathKey(trimmed) === normalizeWorkspacePathKey(row.worktreePath)
            ? row.mainRepoPath
            : trimmed;
        if (!SqliteAnalyticsService.isValidWorkspaceRootPath(p, normHome)) continue;
        const normKey = normalizeWorkspacePathKey(p);
        if (!normKey) continue;
        const prev = byPath.get(normKey);
        const projectIds = prev?.projectIds ?? new Set<string>();
        if (UUID_RE.test(rowPid)) projectIds.add(rowPid);
        const base = extractPathBasename(p) || p;
        const hasOfficialName = Boolean(row.projectLabel && row.projectLabel !== base);
        const label = hasOfficialName ? `${row.projectLabel} (${base})` : base;
        const nameRank = hasOfficialName ? 2 : 1;
        if (!prev) {
          byPath.set(normKey, { name: label, path: p, lastModifiedMs: row.lastModifiedMs, nameRank, projectIds });
        } else {
          const nextModifiedMs = Math.max(prev.lastModifiedMs, row.lastModifiedMs);
          const shouldUpdateName =
            nameRank > prev.nameRank || (nameRank === prev.nameRank && row.lastModifiedMs > prev.lastModifiedMs);
          byPath.set(normKey, {
            name: shouldUpdateName ? label : prev.name,
            path: row.lastModifiedMs > prev.lastModifiedMs ? p : prev.path,
            lastModifiedMs: nextModifiedMs,
            nameRank: Math.max(prev.nameRank, nameRank),
            projectIds
          });
        }
      }
    }
    const maxItems = Math.max(1, limit);
    const out: Array<{ name: string; path: string; projectId?: string; sharedProjects?: boolean }> = [];
    for (const candidate of [...byPath.values()].sort((a, b) => b.lastModifiedMs - a.lastModifiedMs)) {
      if (out.length >= maxItems) break;
      try {
        if (!statSync(candidate.path).isDirectory()) continue;
      } catch {
        continue;
      }
      const uniquePid = candidate.projectIds.size === 1 ? candidate.projectIds.values().next().value : undefined;
      const sharedProjects = candidate.projectIds.size > 1;
      out.push({
        name: candidate.name,
        path: candidate.path,
        ...(uniquePid ? { projectId: uniquePid } : {}),
        ...(sharedProjects ? { sharedProjects: true } : {})
      });
    }
    return out;
  }

  /**
   * 解析指定（或当前活跃）会话所属项目绑定的全部真实存在本地工作区目录（保持挂载顺序并去重）
   */
  resolveSessionWorkspaceDirs(
    conversationId?: string,
    options?: { fallbackRecent?: boolean }
  ): { projectId?: string; projectLabel?: string; dirs: string[] } {
    const summaries = this.readSummariesMap();
    const normHome = normalizeWorkspacePathKey(homedir());
    const collectValid = (paths?: string[]): string[] => {
      if (!paths || paths.length === 0) return [];
      const out: string[] = [];
      const seen = new Set<string>();
      for (const p of paths) {
        if (!SqliteAnalyticsService.isValidWorkspaceRootPath(p, normHome)) continue;
        const normKey = normalizeWorkspacePathKey(p) || p;
        if (seen.has(normKey)) continue;
        try {
          if (existsSync(p) && statSync(p).isDirectory()) {
            seen.add(normKey);
            out.push(p);
          }
        } catch {
          // 忽略不可访问路径
        }
      }
      return out;
    };

    if (conversationId) {
      const row = summaries.get(conversationId);
      const ownDirs = collectValid(row?.workspacePaths);
      if (ownDirs.length > 0) {
        return {
          ...(row?.projectId ? { projectId: row.projectId } : {}),
          ...(row?.projectLabel ? { projectLabel: row.projectLabel } : {}),
          dirs: ownDirs
        };
      }
      // 会话已归属官方项目但尚未写入 workspace_uris 时，从同项目最近会话补齐挂载目录列表
      const pid = row?.projectId?.trim() || '';
      if (pid && pid !== 'default-cli-project') {
        let bestRow: SummaryRow | null = null;
        let bestDirs: string[] = [];
        for (const candidate of summaries.values()) {
          if (candidate.projectId?.trim() !== pid) continue;
          if (bestRow && candidate.lastModifiedMs <= bestRow.lastModifiedMs) continue;
          const dirs = collectValid(candidate.workspacePaths);
          if (dirs.length > 0) {
            bestRow = candidate;
            bestDirs = dirs;
          }
        }
        if (bestDirs.length > 0) {
          return {
            projectId: pid,
            ...(row?.projectLabel || bestRow?.projectLabel ? { projectLabel: row?.projectLabel || bestRow?.projectLabel } : {}),
            dirs: bestDirs
          };
        }
      }
    }

    if (options?.fallbackRecent !== false) {
      const recent = this.listRecentWorkspaces(1);
      if (recent[0]?.path) {
        return {
          ...(recent[0].projectId ? { projectId: recent[0].projectId } : {}),
          ...(recent[0].name ? { projectLabel: recent[0].name } : {}),
          dirs: [recent[0].path]
        };
      }
    }
    return { dirs: [] };
  }

  /**
   * 解析指定（或当前活跃）会话绑定的真实存在本地工作区目录
   */
  resolveSessionWorkspaceDir(conversationId?: string): string | null {
    return this.resolveSessionWorkspaceDirs(conversationId).dirs[0] ?? null;
  }

  private static projectLightweightDb(parsed: ParsedConversationDb): ParsedConversationDb {
    const forkBase = parsed.forkRecord?.forkBase ?? 0;
    const hasHeavyCategories = parsed.generations.some((g) => (g.context?.categories?.length ?? 0) > 0);
    if (forkBase <= 0 && !parsed.stepsMeta && !hasHeavyCategories) return parsed;
    const stripCategories = (gens: DecodedGeneration[]): DecodedGeneration[] =>
      hasHeavyCategories
        ? gens.map((g) => (g.context && g.context.categories.length > 0 ? { ...g, context: { ...g.context, categories: [] } } : g))
        : gens;
    const forkSplit = forkBase > 0 ? partitionForkGenerations(parsed.generations, forkBase) : null;
    const ownGenerations = stripCategories(forkSplit ? forkSplit.ownGenerations : parsed.generations);
    const inheritedGenerations =
      forkSplit && forkSplit.inheritedGenerations.length > 0
        ? stripCategories(forkSplit.inheritedGenerations)
        : undefined;
    const projected: ParsedConversationDb = {
      ...parsed,
      generations: ownGenerations
    };
    delete projected.stepsMeta;
    if (inheritedGenerations) {
      projected.inheritedGenerations = inheritedGenerations;
    } else {
      delete projected.inheritedGenerations;
    }
    return projected;
  }

  private readConversationDb(filePath: string, lightweight = false): ParsedConversationDb | null {
    if (!DatabaseSyncClass) return null;
    const fingerprint = readDbFingerprint(filePath);
    if (!fingerprint) return null;
    const { stamp, mtimeMs: fallbackMtime } = fingerprint;

    const cached = this.dbCache.get(filePath);
    if (cached && cached.stamp === stamp) {
      this.dbCache.delete(filePath);
      this.dbCache.set(filePath, cached);
      return lightweight ? SqliteAnalyticsService.projectLightweightDb(cached) : cached;
    }

    let db: SqliteDatabase | null = null;
    try {
      db = new DatabaseSyncClass(filePath, { readOnly: true });
      db.exec('PRAGMA query_only=ON; PRAGMA temp_store=MEMORY; PRAGMA busy_timeout=1000;');

      const selfCid = basename(filePath, '.db');
      const forkRecord = readForkRecordFromOpenDb(db, selfCid);
      const forkBase = forkRecord.forkBase;

      const generations: DecodedGeneration[] = [];
      try {
        for (const row of db.prepare('SELECT data FROM gen_metadata ORDER BY idx').all()) {
          if (row.data instanceof Uint8Array) {
            try {
              generations.push(decodeGenerationBlob(row.data, lightweight));
            } catch {
              // 跳过半写入记录
            }
          }
        }
      } catch {
        // 某些极旧库可能缺少 gen_metadata
      }

      let compactionCount = 0;
      let latestCompletedCompaction: CompactionCheckpointInfo | null = null;
      let latestRunningCompactionIdx = -1;
      let stepCount = 0;
      let maxContentTsMs = 0;
      const stepTimeMap = new Map<number, { createdMs: number | null; completedMs: number | null; status: number }>();
      const stepsMeta: ParsedStepMeta[] = [];
      try {
        const cols = db.prepare('PRAGMA table_info(steps)').all();
        const colNames = new Set(cols.map((c) => String(c.name ?? '')));
        const hasStepType = colNames.has('step_type');
        const hasMetadata = colNames.has('metadata');
        const hasStatus = colNames.has('status');
        const hasStepPayload = colNames.has('step_payload');
        // 历史聚合只需要请求关联步骤的时间与状态，不读取无关步骤的大块元数据。
        const referencedSteps = new Set(generations.flatMap((g) => g.stepIndices));
        const metadataColumn = lightweight
          ? `CASE WHEN idx IN (${[...referencedSteps].join(',') || 'NULL'}) THEN metadata ELSE NULL END AS metadata`
          : 'metadata';
        const selectCols = [
          'idx',
          hasStepType ? 'step_type' : '0 AS step_type',
          hasStatus ? 'status' : '0 AS status',
          hasMetadata ? metadataColumn : 'NULL AS metadata'
        ].join(', ');
        const rows = db.prepare(`SELECT ${selectCols} FROM steps ORDER BY idx`).all();
        stepCount = rows.length;
        for (const r of rows) {
          const idx = Number(r.idx);
          const status = Number(r.status ?? 0);
          const stepType = Number(r.step_type ?? 0);
          let createdMs: number | null = null;
          let completedMs: number | null = null;
          let stepMeta: Map<number, Array<number | Uint8Array>> | null = null;
          if (hasMetadata && r.metadata instanceof Uint8Array && r.metadata.length > 0) {
            try {
              stepMeta = decodeFields(r.metadata);
              createdMs = decodeTimestampMs(firstBytes(stepMeta, 1));
              completedMs = decodeTimestampMs(firstBytes(stepMeta, 7)) ?? decodeTimestampMs(firstBytes(stepMeta, 8));
              if (createdMs && createdMs > maxContentTsMs) maxContentTsMs = createdMs;
              if (completedMs && completedMs > maxContentTsMs) maxContentTsMs = completedMs;
              stepTimeMap.set(idx, { createdMs, completedMs, status });
            } catch {
              // 忽略单步元数据解析失败
            }
          }
          if (!lightweight) {
            stepsMeta.push({ idx, stepType, status, createdMs, completedMs });
          }
          if (!lightweight && hasStepType && stepType === 23 && idx >= forkBase) {
            // status: 1=PENDING, 2=RUNNING, 3=DONE, 4=ERROR, 5=CANCELED
            if (status === 3 || status === 0) {
              compactionCount++;
              let summaryTokens = 0;
              if (stepMeta) {
                const usage = nestedFields(stepMeta, 9);
                const respTok = firstNumber(usage, 10, 0);
                const outTok = firstNumber(usage, 3, 0);
                const thinkTok = firstNumber(usage, 9, 0);
                summaryTokens = respTok > 0 ? respTok : Math.max(0, outTok - thinkTok);
              }
              if (!latestCompletedCompaction || idx >= latestCompletedCompaction.stepIdx) {
                latestCompletedCompaction = {
                  stepIdx: idx,
                  timestampMs: completedMs ?? createdMs,
                  summaryTokens,
                  summaryBytes: 0
                };
              }
            } else if (status === 1 || status === 2) {
              if (idx > latestRunningCompactionIdx) latestRunningCompactionIdx = idx;
            }
          }
        }

        // 仅当最新一条已完成压缩缺少 usage responseTokens 时，按单条读取 step_payload 估算摘要字节数
        if (
          latestCompletedCompaction &&
          latestCompletedCompaction.summaryTokens <= 0 &&
          hasStepPayload &&
          Number.isFinite(latestCompletedCompaction.stepIdx)
        ) {
          try {
            const payloadRows = db
              .prepare('SELECT step_payload FROM steps WHERE idx = ? LIMIT 1')
              .all(Math.trunc(latestCompletedCompaction.stepIdx));
            const payloadRow = payloadRows[0];
            if (payloadRow?.step_payload instanceof Uint8Array && payloadRow.step_payload.length > 0) {
              const sp = decodeFields(payloadRow.step_payload);
              const f30 = nestedFields(sp, 30);
              const summaryBytes = firstBytes(f30, 5)?.length ?? 0;
              latestCompletedCompaction.summaryBytes = summaryBytes;
            }
          } catch {
            // 忽略单条载荷回退失败
          }
        }
      } catch {
        // 忽略无 steps 表情况
      }

      // 将 steps 精确时间戳回填至对应的每条 gen_metadata 请求
      for (const g of generations) {
        let bestTs: number | null = null;
        let bestEnd: number | null = null;
        let hasErr = false;
        for (const sIdx of g.stepIndices) {
          const info = stepTimeMap.get(sIdx);
          if (!info) continue;
          if (info.createdMs && (bestTs === null || info.createdMs < bestTs)) {
            bestTs = info.createdMs;
          }
          if (info.completedMs && (bestEnd === null || info.completedMs > bestEnd)) {
            bestEnd = info.completedMs;
          }
          if (info.status === 4 || info.status === 5) hasErr = true;
        }
        if (bestTs !== null) {
          g.timestampMs = bestTs;
          if (g.durationMs === null && bestEnd !== null && bestEnd >= bestTs) {
            g.durationMs = bestEnd - bestTs;
          }
        }
        if (g.timestampMs && g.timestampMs > maxContentTsMs) maxContentTsMs = g.timestampMs;
        if (hasErr) g.status = 'error';
      }

      const compactingInProgress =
        latestRunningCompactionIdx >= 0 &&
        (!latestCompletedCompaction || latestRunningCompactionIdx > latestCompletedCompaction.stepIdx);

      // 历史全局统计（lightweight=true）直接切除父会话深拷贝前缀，从源头杜绝 Fork 重复计费；同时保留继承段供双口径分支对比
      const forkSplit = lightweight && forkBase > 0 ? partitionForkGenerations(generations, forkBase) : null;
      const effectiveGenerations = forkSplit ? forkSplit.ownGenerations : generations;
      const inheritedGenerations =
        forkSplit && forkSplit.inheritedGenerations.length > 0 ? forkSplit.inheritedGenerations : undefined;

      const parsed: ParsedConversationDb = {
        stamp,
        generations: effectiveGenerations,
        ...(inheritedGenerations ? { inheritedGenerations } : {}),
        ...(!lightweight && stepsMeta.length > 0 ? { stepsMeta } : {}),
        compactionCount,
        latestCompletedCompaction,
        compactingInProgress,
        stepCount,
        lastTimestampMs: fallbackMtime,
        ...(maxContentTsMs > 0 ? { contentLastTimestampMs: maxContentTsMs } : {}),
        ...(forkRecord.isFork || forkRecord.worktreeId ? { forkRecord } : {})
      };

      // 轻量统计绝不能覆盖单会话的完整 X-Ray 解析缓存。
      if (!lightweight) {
        this.dbCache.delete(filePath);
        this.dbCache.set(filePath, parsed);
        if (this.dbCache.size > 1200) this.dbCache.delete(this.dbCache.keys().next().value!);
      }
      return parsed;
    } catch {
      if (!cached) return null;
      return lightweight ? SqliteAnalyticsService.projectLightweightDb(cached) : cached;
    } finally {
      db?.close();
    }
  }

  private buildSessionMetrics(
    conversationId: string,
    source: 'desktop' | 'cli',
    parsed: ParsedConversationDb,
    summary?: SummaryRow,
    subagentCount = 0
  ): SessionMetrics {
    let totalInput = 0;
    let totalCache = 0;
    let totalOutput = 0;
    let totalThinking = 0;
    let ttftSum = 0;
    let ttftCount = 0;
    let streamTokSum = 0;
    let streamMsSum = 0;
    let peakTps = 0;
    let costUsd = 0;
    const forkRecord = parsed.forkRecord;
    const forkBase = forkRecord?.forkBase ?? 0;
    const { ownGenerations, inheritedGenerations, preForkContext } = partitionForkGenerations(parsed.generations, forkBase);
    let inheritedTokens = 0;
    for (const ig of inheritedGenerations) {
      inheritedTokens += ig.inputTokens + ig.cacheReadTokens + ig.outputTokens;
    }

    let latestModel = 'Unknown';
    let routedModel = '';
    let plannerModel = '';
    let execModel = '';
    let latestContext: DecodedGeneration['context'] = null;
    const allTurns: SessionTurnPoint[] = [];
    let prevUsed = 0;

    // 单会话指标严格按本分支自有生成记录（ownGenerations）统计；若尚无新轮次，最后从 preForkContext 兜底展示继承水位
    for (let i = 0; i < ownGenerations.length; i++) {
      const g = ownGenerations[i];
      totalInput += g.inputTokens;
      totalCache += g.cacheReadTokens;
      totalOutput += g.outputTokens;
      totalThinking += g.thinkingTokens;
      const turnCost = estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
      costUsd += turnCost;

      if (g.modelName && g.modelName !== 'Unknown') latestModel = g.modelName;
      if (g.routedModel) routedModel = g.routedModel;
      if (g.role === 'planner' && g.modelName) plannerModel = g.modelName;
      if (g.role === 'execution' && g.modelName) execModel = g.modelName;
      if (g.context) latestContext = g.context;

      if (g.ttftMs && g.ttftMs > 0) {
        ttftSum += g.ttftMs;
        ttftCount++;
      }
      let turnTps: number | null = null;
      if (g.streamingMs && g.streamingMs >= 500 && g.outputTokens >= 20) {
        streamTokSum += g.outputTokens;
        streamMsSum += g.streamingMs;
        const tps = g.outputTokens / (g.streamingMs / 1000);
        turnTps = Number(tps.toFixed(1));
        if (tps > peakTps) peakTps = tps;
      }

      const curUsed = g.context?.usedTokens ?? (g.inputTokens + g.cacheReadTokens);
      const turnPrompt = g.inputTokens + g.cacheReadTokens;
      const turnCacheHit = turnPrompt > 0 ? Number(((g.cacheReadTokens / turnPrompt) * 100).toFixed(2)) : 0;
      allTurns.push({
        idx: i + 1,
        timestampMs: g.timestampMs,
        usedTokens: curUsed,
        deltaTokens: i === 0 ? curUsed : curUsed - prevUsed,
        inputTokens: g.inputTokens,
        cacheReadTokens: g.cacheReadTokens,
        outputTokens: g.outputTokens,
        thinkingTokens: g.thinkingTokens,
        cacheHitRate: turnCacheHit,
        costUsd: Number(turnCost.toFixed(4)),
        tps: turnTps,
        ttftMs: g.ttftMs,
        streamingMs: g.streamingMs,
        durationMs: g.durationMs,
        modelName: g.modelName,
        status: g.status
      });
      prevUsed = curUsed;
    }

    // 对偶发缺失 timestampMs 的轮次做相邻插值/兜底（反向预处理 nextValidTs，O(n) 消除最坏 O(n^2) 扫描）
    const endFallback = summary?.lastModifiedMs || parsed.lastTimestampMs || Date.now();
    const nextValidTs: Array<number | null> = new Array(allTurns.length).fill(null);
    let seenNextTs: number | null = null;
    for (let i = allTurns.length - 1; i >= 0; i--) {
      nextValidTs[i] = seenNextTs;
      const ts = allTurns[i].timestampMs;
      if (ts && ts > 0) seenNextTs = ts;
    }
    const hasAnyRealTs = allTurns.some((t) => Boolean(t.timestampMs && t.timestampMs > 0));
    if (!hasAnyRealTs) {
      for (let i = 0; i < allTurns.length; i++) {
        allTurns[i].timestampMs = Math.max(1, endFallback - (allTurns.length - 1 - i) * 30_000);
      }
    } else {
      for (let i = 0; i < allTurns.length; i++) {
        if (allTurns[i].timestampMs && allTurns[i].timestampMs! > 0) continue;
        const prevTs = i > 0 ? allTurns[i - 1].timestampMs : null;
        const nextTs = nextValidTs[i];
        if (prevTs && nextTs) {
          allTurns[i].timestampMs = Math.round((prevTs + nextTs) / 2);
        } else if (prevTs) {
          allTurns[i].timestampMs = prevTs + 15_000;
        } else if (nextTs) {
          allTurns[i].timestampMs = Math.max(1, nextTs - 15_000);
        } else {
          allTurns[i].timestampMs = Math.max(1, endFallback - (allTurns.length - 1 - i) * 30_000);
        }
      }
    }

    const contextInheritedFromParent = !latestContext && Boolean(preForkContext);
    if (!latestContext && preForkContext) {
      latestContext = preForkContext as DecodedGeneration['context'];
      const lastInherited = inheritedGenerations[inheritedGenerations.length - 1];
      if (latestModel === 'Unknown' && lastInherited?.modelName) {
        latestModel = lastInherited.modelName;
      }
    }
    const totalPrompt = totalInput + totalCache;
    const cacheHitRate = totalPrompt > 0 ? Number(((totalCache / totalPrompt) * 100).toFixed(1)) : 0;
    let used = latestContext?.usedTokens ?? 0;
    const max = latestContext?.maxTokens ?? 0;

    let categories: ContextCategoryItem[] = (latestContext?.categories ?? []).map((c) => ({
      key: c.key,
      label: c.label,
      tokens: c.tokens,
      percent: max > 0 ? Number(Math.max(0, Math.min(100, (c.tokens / max) * 100)).toFixed(1)) : 0,
      children: c.children
    }));

    // 检测“刚刚完成原生 /compact 压缩、尚未发起下一轮对话”：
    // Antigravity 在 /compact 时只写入 steps(step_type=23, status=3)，不新增 gen_metadata，
    // 因此直接用静态基础上下文（System/Tools/Skills/Rules 等）+ 本次压缩摘要真实 responseTokens 实时刷新水位，
    // 下一轮新对话产生 gen_metadata（stepIdx > cp.stepIdx）后自动无缝切换回服务端精确值。
    let maxGenStepIdx = -1;
    let lastGenTs: number | null = null;
    for (const g of parsed.generations) {
      for (const sIdx of g.stepIndices) {
        if (sIdx > maxGenStepIdx) maxGenStepIdx = sIdx;
      }
      if (g.timestampMs && (lastGenTs === null || g.timestampMs > lastGenTs)) {
        lastGenTs = g.timestampMs;
      }
    }

    const cp = parsed.latestCompletedCompaction;
    const isPostCompactionPendingNextTurn = Boolean(
      cp &&
        latestContext &&
        max > 0 &&
        used > 0 &&
        (maxGenStepIdx >= 0 ? cp.stepIdx > maxGenStepIdx : (cp.timestampMs ?? 0) > (lastGenTs ?? 0))
    );

    let contextEstimatedAfterCompaction = false;
    let lastCompactionFreedTokens = 0;
    if (isPostCompactionPendingNextTurn && cp && latestContext) {
      const isChatCategory = (label: string) => /chat\s*messages/i.test(label.trim());
      const staticCats = categories.filter((c) => !isChatCategory(c.label));
      const prevChatCat = categories.find((c) => isChatCategory(c.label));
      const staticBaseTokens =
        staticCats.length > 0
          ? staticCats.reduce((acc, c) => acc + c.tokens, 0)
          : Math.min(used, Math.round(max * 0.08));

      const rawSummaryTokens =
        cp.summaryTokens > 0
          ? cp.summaryTokens
          : cp.summaryBytes > 0
            ? Math.round(cp.summaryBytes / 3.5)
            : 1500;
      const prevChatTokens = prevChatCat?.tokens ?? Math.max(0, used - staticBaseTokens);
      const compactedChatTokens =
        prevChatTokens > 0 ? Math.min(prevChatTokens, Math.max(600, rawSummaryTokens)) : Math.max(600, rawSummaryTokens);

      const estimatedUsed = Math.min(used, staticBaseTokens + compactedChatTokens);
      if (estimatedUsed < used) {
        lastCompactionFreedTokens = used - estimatedUsed;
        used = estimatedUsed;
        contextEstimatedAfterCompaction = true;

        const updatedCats: ContextCategoryItem[] = categories.map((c) =>
          isChatCategory(c.label)
            ? {
                ...c,
                tokens: compactedChatTokens,
                percent: max > 0 ? Number(((compactedChatTokens / max) * 100).toFixed(1)) : 0
              }
            : c
        );
        if (!prevChatCat && categories.length > 0) {
          updatedCats.push({
            key: 'cat-compacted-chat',
            label: 'Chat Messages',
            tokens: compactedChatTokens,
            percent: max > 0 ? Number(((compactedChatTokens / max) * 100).toFixed(1)) : 0,
            children: []
          });
        }
        categories = updatedCats;
      }
    }

    const usagePct = max > 0 ? Number(Math.min(100, (used / max) * 100).toFixed(1)) : 0;

    // 诊断短间隔异常掉缓存（借鉴 Prompt Cache 5 分钟观察窗口逻辑：间隔 <4.5min、非上下文压缩、非切模型、非子代理小上下文插队）
    let cacheDropCount = 0;
    let prevMainTurn: SessionTurnPoint | null = allTurns[0] ?? null;
    for (let i = 1; i < allTurns.length; i++) {
      const prev = prevMainTurn ?? allTurns[i - 1];
      const cur = allTurns[i];
      const prevPrompt = prev.inputTokens + prev.cacheReadTokens;
      const curPrompt = cur.inputTokens + cur.cacheReadTokens;
      const next = i + 1 < allTurns.length ? allTurns[i + 1] : null;
      const nextPrompt = next ? next.inputTokens + next.cacheReadTokens : 0;
      // 识别 Swarm / 子代理小上下文插队轮次（骤降至主上下文 40% 以下且下一轮立刻回弹至 75% 以上）
      const isIsolatedSmallSideTurn =
        prevPrompt >= 12_000 && curPrompt < prevPrompt * 0.4 && next !== null && nextPrompt >= prevPrompt * 0.75;
      if (isIsolatedSmallSideTurn) continue;

      const gapMs = (cur.timestampMs ?? 0) - (prev.timestampMs ?? 0);
      const isShortGap = gapMs > 0 && gapMs < 270_000;
      const isCompactedDrop = curPrompt < prevPrompt * 0.7 || cur.deltaTokens < -12_000;
      const isModelSwitch = Boolean(
        prev.modelName &&
          cur.modelName &&
          canonicalizeModelNameForStats(prev.modelName) !== canonicalizeModelNameForStats(cur.modelName)
      );
      if (isShortGap && !isCompactedDrop && !isModelSwitch && prev.cacheHitRate >= 50 && cur.cacheHitRate < 25 && cur.inputTokens >= 2000) {
        cur.cacheDropped = true;
        cacheDropCount++;
      }
      prevMainTurn = cur;
    }

    const lastRequestAtMs =
      allTurns.length > 0
        ? allTurns[allTurns.length - 1].timestampMs ?? summary?.lastModifiedMs ?? parsed.lastTimestampMs
        : summary?.lastModifiedMs || parsed.lastTimestampMs || null;

    const summariesMapForFork = this.readSummariesMap();
    const forkParentId = forkRecord?.parentConversationId || summary?.forkedFromConversationId || null;
    const parentTitle = forkParentId ? summariesMapForFork.get(forkParentId)?.title : undefined;
    const childForkIds: string[] = [];
    const selfLower = conversationId.toLowerCase();
    for (const row of summariesMapForFork.values()) {
      if (row.forkedFromConversationId && row.forkedFromConversationId.toLowerCase() === selfLower) {
        childForkIds.push(row.conversationId);
      }
    }
    const forkMeta = buildConversationForkMeta({
      record: forkRecord,
      summaryForkParentId: summary?.forkedFromConversationId,
      isSubagent: Boolean(summary?.parentConversationId),
      parentTitle,
      childForkIds
    });

    const turnSummaries = buildConversationTurnSummaries({
      stepsMeta: parsed.stepsMeta,
      generations: parsed.generations,
      forkBase
    });

    return {
      conversationId,
      title: summary?.title || `${conversationId.slice(0, 8)}...`,
      source,
      lastModifiedMs: Math.max(summary?.lastModifiedMs ?? 0, parsed.contentLastTimestampMs ?? 0) || parsed.lastTimestampMs,
      stepCount: parsed.stepCount > 0 ? parsed.stepCount : (summary?.stepCount ?? 0),
      compactionCount: parsed.compactionCount,
      modelName: latestModel,
      plannerModelName: plannerModel,
      executionModelName: execModel,
      contextUsedTokens: used,
      contextMaxTokens: max,
      contextUsagePercent: usagePct,
      categories,
      recentTurns: allTurns.slice(-18),
      allTurns: allTurns.slice(-300),
      ...(turnSummaries.length > 0 ? { turnSummaries } : {}),
      totalInputTokens: totalInput,
      totalCacheReadTokens: totalCache,
      totalOutputTokens: totalOutput,
      totalThinkingTokens: totalThinking,
      cacheHitRate,
      avgTtftMs: ttftCount > 0 ? Math.round(ttftSum / ttftCount) : null,
      streamingTps: streamMsSum > 0 ? Number((streamTokSum / (streamMsSum / 1000)).toFixed(1)) : null,
      peakTps: peakTps > 0 ? Number(peakTps.toFixed(1)) : null,
      generationCount: ownGenerations.length,
      subagentCount,
      estimatedCostUsd: Number(costUsd.toFixed(4)),
      lastRequestAtMs,
      cacheDropCount,
      contextEstimatedAfterCompaction,
      compactingInProgress: parsed.compactingInProgress,
      lastCompactionTimestampMs: cp?.timestampMs ?? null,
      lastCompactionFreedTokens,
      ...(forkMeta ? { forkMeta } : {}),
      ...(inheritedTokens > 0 ? { inheritedTokens } : {}),
      ...(inheritedGenerations.length > 0 ? { inheritedTurns: inheritedGenerations.length } : {}),
      ...(contextInheritedFromParent ? { contextInheritedFromParent: true } : {}),
      ...(routedModel ? { routedModel } : {})
    };
  }

  private listDbFiles(dir: string, source: 'desktop' | 'cli', force = false): ConversationDbFile[] {
    const convDir = join(dir, 'conversations');
    try {
      const directory = statSync(convDir, { throwIfNoEntry: false });
      if (!directory?.isDirectory()) return [];
      const directoryStamp = `${directory.mtimeMs}:${directory.ctimeMs}`;
      const cached = this.fileListCache.get(convDir);
      if (!force && cached?.directoryStamp === directoryStamp && Date.now() - cached.atMs < 3000) return cached.files;
      const files = readdirSync(convDir).filter((f) => f.endsWith('.db')).map((f) => {
        const filePath = join(convDir, f);
        return { conversationId: basename(f, '.db'), filePath, source, mtimeMs: readDbFingerprint(filePath)?.mtimeMs ?? 0 };
      }).sort((a, b) => b.mtimeMs - a.mtimeMs);
      this.fileListCache.set(convDir, { atMs: Date.now(), directoryStamp, files });
      return files;
    } catch {
      return [];
    }
  }

  /** 只读列出近期桌面端与 CLI 会话文件及修改时间（供子代理归因与五态任务雷达复用） */
  listRecentSessionFiles(limit = 40): Array<{
    conversationId: string;
    filePath: string;
    source: 'desktop' | 'cli';
    mtimeMs: number;
  }> {
    const merged = [
      ...this.listDbFiles(this.desktopDir, 'desktop'),
      ...this.listDbFiles(this.cliDir, 'cli')
    ].sort((a, b) => b.mtimeMs - a.mtimeMs);
    const seen = new Set<string>();
    const deduped = merged.filter((item) => {
      if (seen.has(item.conversationId)) return false;
      seen.add(item.conversationId);
      return true;
    });
    const safeLimit = Number.isFinite(limit) ? Math.floor(limit) : 40;
    return deduped.slice(0, Math.max(1, Math.min(200, safeLimit)));
  }

  /** 轻量获取单个会话 .db 与 .db-wal 的合并修改指纹（仅 2 次 statSync，供 Sidecar 秒级变更推送） */
  getConversationDbStamp(conversationId?: string): string {
    const id = conversationId?.trim();
    if (!id || !isSafeConversationId(id)) return '';
    const candidates = [
      join(this.desktopDir, 'conversations', `${id}.db`),
      join(this.cliDir, 'conversations', `${id}.db`)
    ];
    for (const filePath of candidates) {
      if (!existsSync(filePath)) continue;
      try {
        const mainSt = statSync(filePath);
        let walPart = 'none';
        try {
          const walSt = statSync(`${filePath}-wal`);
          walPart = `${Math.trunc(walSt.mtimeMs)}:${walSt.size}`;
        } catch {
          walPart = 'none';
        }
        return `${Math.trunc(mainSt.mtimeMs)}:${mainSt.size}|${walPart}`;
      } catch {
        return '';
      }
    }
    return '';
  }

  getActiveSessionMetrics(
    preferredConversationId?: string,
    options?: { strict?: boolean; preloadedSummaries?: ReturnType<SqliteAnalyticsService['readSummariesMap']> }
  ): SessionMetrics | null {
    const strict = Boolean(options?.strict);
    const targetId =
      preferredConversationId !== undefined
        ? preferredConversationId.trim()
        : strict
          ? ''
          : process.env.ANTIGRAVITY_CONVERSATION_ID?.trim() || '';

    if (strict && !targetId) return null;
    const summaries = options?.preloadedSummaries ?? this.readSummariesMap();
    // 每次只取一个目标，避免为全部历史会话建父子计数表。
    const childCount = (id: string): number => {
      let count = 0;
      for (const row of summaries.values()) if (row.parentConversationId === id) count++;
      return count;
    };

    if (targetId) {
      if (!isSafeConversationId(targetId)) {
        return null;
      }
      const desktopFile = join(this.desktopDir, 'conversations', `${targetId}.db`);
      if (existsSync(desktopFile)) {
        const parsed = this.readConversationDb(desktopFile);
        if (parsed) {
          return this.buildSessionMetrics(
            targetId,
            'desktop',
            parsed,
            summaries.get(targetId),
            childCount(targetId)
          );
        }
      }
      const cliFile = join(this.cliDir, 'conversations', `${targetId}.db`);
      if (existsSync(cliFile)) {
        const parsed = this.readConversationDb(cliFile);
        if (parsed) {
          return this.buildSessionMetrics(targetId, 'cli', parsed, summaries.get(targetId), 0);
        }
      }
      // 严格模式（如新建会话尚无本地生成记录）：直接返回 null 绝不误读旧会话！
      if (strict) return null;
    }

    // 未指定且非严格模式时，优先取最近修改的非子代理桌面端会话
    const desktopFiles = this.listDbFiles(this.desktopDir, 'desktop');
    const chosen =
      desktopFiles.find((f) => !summaries.get(f.conversationId)?.parentConversationId) ||
      desktopFiles[0] ||
      this.listDbFiles(this.cliDir, 'cli')[0];

    if (!chosen) return null;
    const parsed = this.readConversationDb(chosen.filePath);
    if (!parsed) return null;
    return this.buildSessionMetrics(
      chosen.conversationId,
      chosen.source,
      parsed,
      summaries.get(chosen.conversationId),
      childCount(chosen.conversationId)
    );
  }

  getCumulativeTotals(maxSessions = 500): {
    totalTokens: number;
    scannedSessions: number;
    estimatedTotalCostUsd: number;
  } {
    const allFiles = [
      ...this.listDbFiles(this.desktopDir, 'desktop'),
      ...this.listDbFiles(this.cliDir, 'cli')
    ]
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
      .slice(0, maxSessions);
    this.ensureHistoricalCacheCapacity?.(allFiles.length);

    let totalTokens = 0;
    let scannedSessions = 0;
    let totalCostUsd = 0;
    const seenDedupKeys = new Set<string>();

    for (const file of allFiles) {
      const parsed = this.readHistoricalDb(file.filePath);
      if (!parsed) continue;
      scannedSessions++;

      for (const g of parsed.generations) {
        if (g.dedupKey) {
          if (seenDedupKeys.has(g.dedupKey)) continue;
          seenDedupKeys.add(g.dedupKey);
        }
        totalTokens += g.inputTokens + g.cacheReadTokens + g.outputTokens;
        totalCostUsd += estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
      }
    }

    this.flushHistoricalCache();
    return {
      totalTokens,
      scannedSessions,
      estimatedTotalCostUsd: Number(totalCostUsd.toFixed(3))
    };
  }

  getDetailedUsageBundle(maxSessions = 260, maxRequests = 120): DetailedUsageBundle {
    const summaries = this.readSummariesMap();
    const allFiles = [
      ...this.listDbFiles(this.desktopDir, 'desktop'),
      ...this.listDbFiles(this.cliDir, 'cli')
    ]
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
      .slice(0, maxSessions);
    this.ensureHistoricalCacheCapacity?.(allFiles.length);

    const dayMap = heatCalendar();

    let scannedSessions = 0;
    let totalRequests = 0;
    let totalInput = 0;
    let totalCache = 0;
    let totalOutput = 0;
    let totalThinking = 0;
    let totalCostUsd = 0;
    let desktopRequests = 0;
    let desktopTokens = 0;
    let cliRequests = 0;
    let cliTokens = 0;

    const allReqs: RequestLogRow[] = [];
    const seenDedupKeys = new Set<string>();

    for (const file of allFiles) {
      const parsed = this.readHistoricalDb(file.filePath);
      if (!parsed) continue;
      scannedSessions++;

      const summary = summaries.get(file.conversationId);
      const fallbackMs = summary?.lastModifiedMs || parsed.lastTimestampMs || file.mtimeMs;
      const convTitle = summary?.title || `${file.conversationId.slice(0, 8)}...`;

      for (let i = 0; i < parsed.generations.length; i++) {
        const g = parsed.generations[i];
        if (g.dedupKey) {
          if (seenDedupKeys.has(g.dedupKey)) continue;
          seenDedupKeys.add(g.dedupKey);
        }
        const reqTokens = g.inputTokens + g.cacheReadTokens + g.outputTokens;
        if (reqTokens <= 0) continue;

        totalRequests++;
        totalInput += g.inputTokens;
        totalCache += g.cacheReadTokens;
        totalOutput += g.outputTokens;
        totalThinking += g.thinkingTokens;

        const cost = estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
        totalCostUsd += cost;

        if (file.source === 'desktop') {
          desktopRequests++;
          desktopTokens += reqTokens;
        } else {
          cliRequests++;
          cliTokens += reqTokens;
        }

        const tsMs = g.timestampMs ?? Math.max(0, fallbackMs - (parsed.generations.length - 1 - i) * 15_000);
        const d = new Date(tsMs);
        const dateKey = toDateKey(d);
        const bucket = dayMap.get(dateKey);
        if (bucket) {
          bucket.tokens += reqTokens;
          bucket.requests += 1;
          bucket.costUsd += cost;
        }

        const promptSum = g.inputTokens + g.cacheReadTokens;
        const cacheHitRate = promptSum > 0 ? Number(((g.cacheReadTokens / promptSum) * 100).toFixed(2)) : 0;
        const tps =
          g.streamingMs && g.streamingMs >= 500 && g.outputTokens >= 20
            ? Number((g.outputTokens / (g.streamingMs / 1000)).toFixed(1))
            : null;

        allReqs.push({
          timestampMs: tsMs,
          conversationId: file.conversationId,
          conversationTitle: convTitle,
          source: file.source,
          modelName: g.modelName || 'Unknown',
          inputTokens: g.inputTokens,
          cacheReadTokens: g.cacheReadTokens,
          totalInputTokens: promptSum,
          outputTokens: g.outputTokens,
          thinkingTokens: g.thinkingTokens,
          cacheHitRate,
          costUsd: Number(cost.toFixed(4)),
          ttftMs: g.ttftMs,
          streamingMs: g.streamingMs,
          durationMs: g.durationMs,
          tps,
          status: g.status
        });
      }
    }

    const heatmap = toLeveledHeatmap([...dayMap]);

    allReqs.sort((a, b) => b.timestampMs - a.timestampMs);
    const totalPrompt = totalInput + totalCache;

    this.flushHistoricalCache();
    return {
      generatedAtMs: Date.now(),
      scannedSessions,
      totalRequests,
      totalTokens: totalInput + totalCache + totalOutput,
      totalInputTokens: totalInput,
      totalCacheReadTokens: totalCache,
      totalOutputTokens: totalOutput,
      totalThinkingTokens: totalThinking,
      overallCacheHitRate: totalPrompt > 0 ? Number(((totalCache / totalPrompt) * 100).toFixed(2)) : 0,
      estimatedTotalCostUsd: Number(totalCostUsd.toFixed(3)),
      desktopRequests,
      desktopTokens,
      cliRequests,
      cliTokens,
      heatmap,
      recentRequests: allReqs.slice(0, maxRequests)
    };
  }

  getUsageAnalytics(maxSessions = 160): UsageAnalyticsSummary {
    const summaries = this.readSummariesMap();
    const allFiles = [
      ...this.listDbFiles(this.desktopDir, 'desktop'),
      ...this.listDbFiles(this.cliDir, 'cli')
    ]
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
      .slice(0, maxSessions);
    this.ensureHistoricalCacheCapacity?.(allFiles.length);

    const modelAgg = new Map<
      string,
      {
        requests: number;
        inputTokens: number;
        cacheReadTokens: number;
        outputTokens: number;
        thinkingTokens: number;
        costUsd: number;
      }
    >();

    // 初始化近 53 周（371 天）热力图桶
    const dayMap = heatCalendar();

    let desktopSessions = 0;
    let cliSessions = 0;
    let totalRequests = 0;
    let totalInput = 0;
    let totalCache = 0;
    let totalOutput = 0;
    let totalThinking = 0;
    let ttftSum = 0;
    let ttftCount = 0;
    let streamTokSum = 0;
    let streamMsSum = 0;
    let totalCostUsd = 0;

    const recentSessions: UsageAnalyticsSummary['recentSessions'] = [];

    const seenAnalyticsDedupKeys = new Set<string>();
    for (let fileIdx = 0; fileIdx < allFiles.length; fileIdx++) {
      const file = allFiles[fileIdx];
      // 超出热缓存上限的尾部最旧会话仅单次只读扫描，避免新到旧遍历触发 100% LRU 颠簸。
      const parsed = this.readHistoricalDb(file.filePath, fileIdx < this.historicalCacheCapacity);
      if (!parsed) continue;

      if (file.source === 'desktop') desktopSessions++;
      else cliSessions++;

      const summary = summaries.get(file.conversationId);
      const sessionMs = summary?.lastModifiedMs || parsed.lastTimestampMs || file.mtimeMs;
      const d = new Date(sessionMs);
      const dateKey = toDateKey(d);
      const dayBucket = dayMap.get(dateKey);

      let sessionTokens = 0;
      let latestCtxPct = 0;
      let latestModel = 'Unknown';

      for (const g of parsed.generations) {
        if (g.dedupKey) {
          if (seenAnalyticsDedupKeys.has(g.dedupKey)) continue;
          seenAnalyticsDedupKeys.add(g.dedupKey);
        }
        totalRequests++;
        totalInput += g.inputTokens;
        totalCache += g.cacheReadTokens;
        totalOutput += g.outputTokens;
        totalThinking += g.thinkingTokens;

        const reqTokens = g.inputTokens + g.cacheReadTokens + g.outputTokens;
        sessionTokens += reqTokens;
        const cost = estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
        totalCostUsd += cost;

        if (g.modelName && g.modelName !== 'Unknown') latestModel = g.modelName;
        if (g.context && g.context.maxTokens > 0) {
          latestCtxPct = Number(Math.min(100, (g.context.usedTokens / g.context.maxTokens) * 100).toFixed(1));
        }
        if (g.ttftMs && g.ttftMs > 0) {
          ttftSum += g.ttftMs;
          ttftCount++;
        }
        if (g.streamingMs && g.streamingMs >= 500 && g.outputTokens >= 20) {
          streamTokSum += g.outputTokens;
          streamMsSum += g.streamingMs;
        }

        if (dayBucket) {
          dayBucket.tokens += reqTokens;
          dayBucket.requests += 1;
        }

        const key = canonicalizeModelNameForStats(g.modelName);
        const row = modelAgg.get(key) ?? {
          requests: 0,
          inputTokens: 0,
          cacheReadTokens: 0,
          outputTokens: 0,
          thinkingTokens: 0,
          costUsd: 0
        };
        row.requests++;
        row.inputTokens += g.inputTokens;
        row.cacheReadTokens += g.cacheReadTokens;
        row.outputTokens += g.outputTokens;
        row.thinkingTokens += g.thinkingTokens;
        row.costUsd += cost;
        modelAgg.set(key, row);
      }

      if (recentSessions.length < 25 && !summary?.parentConversationId) {
        recentSessions.push({
          conversationId: file.conversationId,
          title: summary?.title || `${file.conversationId.slice(0, 8)}...`,
          source: file.source,
          lastModifiedMs: sessionMs,
          contextUsagePercent: latestCtxPct,
          totalTokens: sessionTokens,
          modelName: latestModel
        });
      }
    }

    const heatmap = toLeveledHeatmap([...dayMap], false);

    const models: ModelUsageRow[] = [...modelAgg.entries()]
      .map(([modelName, agg]) => {
        const prompt = agg.inputTokens + agg.cacheReadTokens;
        return {
          modelName,
          requests: agg.requests,
          inputTokens: agg.inputTokens,
          cacheReadTokens: agg.cacheReadTokens,
          outputTokens: agg.outputTokens,
          thinkingTokens: agg.thinkingTokens,
          cacheHitRate: prompt > 0 ? Number(((agg.cacheReadTokens / prompt) * 100).toFixed(1)) : 0,
          estimatedCostUsd: Number(agg.costUsd.toFixed(4))
        };
      })
      .sort((a, b) => b.inputTokens + b.cacheReadTokens + b.outputTokens - (a.inputTokens + a.cacheReadTokens + a.outputTokens));

    const totalPrompt = totalInput + totalCache;
    this.flushHistoricalCache();
    return {
      generatedAtMs: Date.now(),
      scannedSessions: desktopSessions + cliSessions,
      desktopSessions,
      cliSessions,
      totalRequests,
      totalTokens: totalInput + totalCache + totalOutput,
      totalInputTokens: totalInput,
      totalCacheReadTokens: totalCache,
      totalOutputTokens: totalOutput,
      totalThinkingTokens: totalThinking,
      overallCacheHitRate: totalPrompt > 0 ? Number(((totalCache / totalPrompt) * 100).toFixed(1)) : 0,
      avgStreamingTps: streamMsSum > 0 ? Number((streamTokSum / (streamMsSum / 1000)).toFixed(1)) : null,
      avgTtftMs: ttftCount > 0 ? Math.round(ttftSum / ttftCount) : null,
      estimatedTotalCostUsd: Number(totalCostUsd.toFixed(3)),
      heatmap,
      models,
      recentSessions
    };
  }

  getRichUsageDashboard(range: UsageTimeRange = '30d', maxRequests = 160): RichUsageDashboardData {
    const summaries = this.readSummariesMap();
    const allFiles = [
      ...this.listDbFiles(this.desktopDir, 'desktop'),
      ...this.listDbFiles(this.cliDir, 'cli')
    ].sort((a, b) => b.mtimeMs - a.mtimeMs);
    this.ensureHistoricalCacheCapacity?.(allFiles.length);

    // 文件列表短缓存不代替内容指纹：已有库及 WAL 的修改即时使聚合结果失效。
    const signature = `${this.summariesCache?.stamp ?? ''}|${allFiles.map((file) => {
      const fingerprint = readDbFingerprint(file.filePath);
      file.mtimeMs = fingerprint?.mtimeMs ?? file.mtimeMs;
      return `${file.filePath}:${fingerprint?.stamp ?? 'missing'}`;
    }).join('|')}`;
    const cacheKey = `${range}:${maxRequests}`;
    const cached = this.richCache.get(cacheKey);
    const dayKey = new Date().toDateString();
    if (cached && cached.signature === signature && Date.now() - cached.atMs < 10_000
      && new Date(cached.atMs).toDateString() === dayKey) return cached.data;

    const now = new Date();
    const nowMs = now.getTime();
    const endDay = localDay(now);
    const todayKey = toDateKey(endDay);
    const rangeStartMs = range === 'today' ? endDay.getTime() : range === '7d' ? localDay(now, -6).getTime()
      : range === '30d' ? localDay(now, -29).getTime() : 0;
    // 仪表盘从第 53 周的周日开始，两个旧接口则固定显示 371 天。
    const heatMap53w = heatCalendar(endDay, 365 + endDay.getDay());

    // 今日 24h × 15min 精细热力切片（96 格）
    const todayQuarterSlots: NonNullable<RichUsageDashboardData['todayQuarterSlots']> = [];
    for (let h = 0; h < 24; h++) {
      for (let q = 0; q < 4; q++) {
        const hh = String(h).padStart(2, '0');
        const mm = String(q * 15).padStart(2, '0');
        todayQuarterSlots.push({
          hour: h,
          quarter: q,
          label: `${hh}:${mm}`,
          tokens: 0,
          requests: 0,
          costUsd: 0
        });
      }
    }

    // 近 7 天 × 24 小时日-时热力矩阵
    const weekdayNames = ['日', '一', '二', '三', '四', '五', '六'];
    const weeklyHourMap = new Map<
      string,
      NonNullable<RichUsageDashboardData['weeklyHourMatrix']>[number]
    >();
    for (let i = 6; i >= 0; i--) {
      const d = localDay(endDay, -i);
      const key = toDateKey(d);
      weeklyHourMap.set(key, {
        date: key,
        shortLabel: `${d.getMonth() + 1}/${d.getDate()}`,
        weekday: weekdayNames[d.getDay()],
        totalTokens: 0,
        totalRequests: 0,
        totalCostUsd: 0,
        hours: Array.from({ length: 24 }, (_, hour) => ({
          hour,
          tokens: 0,
          requests: 0,
          costUsd: 0
        }))
      });
    }

    const trendGranularity: 'hour' | 'day' | 'week' =
      range === 'today' ? 'hour' : range === 'all' ? 'week' : 'day';
    type DimAgg = {
      label: string;
      requests: number;
      failedRequests: number;
      inputTokens: number;
      cacheReadTokens: number;
      outputTokens: number;
      thinkingTokens: number;
      costUsd: number;
      streamTok: number;
      streamMs: number;
      timedSpeedCount: number;
      peakTps: number;
      ttftSum: number;
      ttftCnt: number;
      provider?: string;
    };

    const makeTrendEntry = (label: string) => ({
      label,
      tokens: 0,
      inputTokens: 0,
      cacheReadTokens: 0,
      outputTokens: 0,
      thinkingTokens: 0,
      requests: 0,
      costUsd: 0,
      streamTok: 0,
      streamMs: 0,
      timedCount: 0,
      modelTokens: new Map<string, number>(),
      byModel: new Map<string, UsageBucketSlice>(),
      byProvider: new Map<string, UsageBucketSlice>(),
      byModelProvider: new Map<string, UsageBucketSlice>(),
      bySource: new Map<string, UsageBucketSlice>()
    });

    const addBucketSlice = (
      map: Map<string, UsageBucketSlice>,
      key: string,
      tok: number,
      inTok: number,
      cacheTok: number,
      outTok: number,
      cost: number,
      sTok: number,
      sMs: number
    ) => {
      const cur = map.get(key) ?? {
        tokens: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        requests: 0,
        costUsd: 0,
        streamTok: 0,
        streamMs: 0
      };
      cur.tokens += tok;
      cur.inputTokens += inTok;
      cur.cacheReadTokens += cacheTok;
      cur.outputTokens += outTok;
      cur.requests += 1;
      cur.costUsd += cost;
      cur.streamTok += sTok;
      cur.streamMs += sMs;
      map.set(key, cur);
    };

    const trendMap = new Map<string, ReturnType<typeof makeTrendEntry>>();

    if (trendGranularity === 'hour') {
      for (let h = 0; h < 24; h++) {
        const k = String(h).padStart(2, '0');
        trendMap.set(k, makeTrendEntry(`${k}:00`));
      }
    } else if (trendGranularity === 'day') {
      const days = range === '7d' ? 7 : 30;
      for (let i = days - 1; i >= 0; i--) {
        const d = localDay(endDay, -i);
        const k = toDateKey(d);
        trendMap.set(k, makeTrendEntry(`${d.getMonth() + 1}/${d.getDate()}`));
      }
    } else {
      for (let w = 15; w >= 0; w--) {
        const d = localDay(endDay, -w * 7);
        const k = `W${15 - w}`;
        trendMap.set(k, makeTrendEntry(`${d.getMonth() + 1}/${d.getDate()}`));
      }
    }

    const hourlyDistribution = new Array<number>(24).fill(0);
    const activeDayTokens = new Map<string, number>();

    let scannedSessions = 0;
    let desktopSessions = 0;
    let cliSessions = 0;
    let activeSessionsInRange = 0;
    let desktopRequests = 0;
    let desktopTokens = 0;
    let cliRequests = 0;
    let cliTokens = 0;
    let totalRequests = 0;
    let failedRequests = 0;
    let unpricedRequests = 0;
    let totalInputTokens = 0;
    let totalCacheReadTokens = 0;
    let totalOutputTokens = 0;
    let totalThinkingTokens = 0;
    let estimatedTotalCostUsd = 0;
    let estimatedCacheSavedUsd = 0;
    let cacheDropCount = 0;
    let streamTokSum = 0;
    let streamMsSum = 0;
    let timedSpeedCount = 0;
    let peakStreamingTps = 0;
    const ttftSamples: number[] = [];

    const modelAgg = new Map<string, DimAgg>();
    const providerAgg = new Map<string, DimAgg>();
    const sourceAgg = new Map<string, DimAgg>();
    const modelProviderAgg = new Map<string, DimAgg>();

    const addDimAgg = (
      map: Map<string, DimAgg>,
      key: string,
      label: string,
      opts: {
        provider?: string;
        failed: boolean;
        inTok: number;
        cacheTok: number;
        outTok: number;
        thinkTok: number;
        cost: number;
        sTok: number;
        sMs: number;
        tpsVal: number | null;
        ttftMs: number | null;
      }
    ) => {
      const cur = map.get(key) ?? {
        label,
        requests: 0,
        failedRequests: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        thinkingTokens: 0,
        costUsd: 0,
        streamTok: 0,
        streamMs: 0,
        timedSpeedCount: 0,
        peakTps: 0,
        ttftSum: 0,
        ttftCnt: 0,
        provider: opts.provider
      };
      cur.requests += 1;
      if (opts.failed) cur.failedRequests += 1;
      cur.inputTokens += opts.inTok;
      cur.cacheReadTokens += opts.cacheTok;
      cur.outputTokens += opts.outTok;
      cur.thinkingTokens += opts.thinkTok;
      cur.costUsd += opts.cost;
      if (opts.sMs > 0 && opts.sTok > 0) {
        cur.streamTok += opts.sTok;
        cur.streamMs += opts.sMs;
        cur.timedSpeedCount += 1;
        if (opts.tpsVal !== null && opts.tpsVal > cur.peakTps) cur.peakTps = opts.tpsVal;
      }
      if (opts.ttftMs && opts.ttftMs > 0 && opts.ttftMs < 180_000) {
        cur.ttftSum += opts.ttftMs;
        cur.ttftCnt += 1;
      }
      map.set(key, cur);
    };

    const recentSessions: RichUsageDashboardData['recentSessions'] = [];
    const recentRequests: Array<RequestLogRow & { cacheDropped?: boolean }> = [];
    const seenRichDedupKeys = new Set<string>();

    for (let fileIdx = 0; fileIdx < allFiles.length; fileIdx++) {
      const f = allFiles[fileIdx];
      // 超出热缓存上限的尾部最旧会话仅单次只读扫描，避免 8000+ 会话顺序遍历导致 LRU 命中率归零。
      const parsed = this.readHistoricalDb(f.filePath, fileIdx < this.historicalCacheCapacity);
      if (!parsed || parsed.generations.length === 0) continue;
      scannedSessions++;
      if (f.source === 'desktop') desktopSessions++;
      else cliSessions++;

      const summary = summaries.get(f.conversationId);
      const title = summary?.title || `${f.conversationId.slice(0, 8)}...`;
      let sessionHadInRange = false;
      let sessionTotalTok = 0;
      let latestModel = 'Unknown';
      let latestUsed = 0;
      let latestMax = 0;

      let prevTs = 0;
      let prevHit = 0;
      let prevUsedTok = 0;
      let prevModelCanon = '';

      for (let gi = 0; gi < parsed.generations.length; gi++) {
        const g = parsed.generations[gi];
        if (g.dedupKey) {
          if (seenRichDedupKeys.has(g.dedupKey)) continue;
          seenRichDedupKeys.add(g.dedupKey);
        }
        const ts = g.timestampMs ?? summary?.lastModifiedMs ?? f.mtimeMs;
        const tok = g.inputTokens + g.cacheReadTokens + g.outputTokens;
        const cost = estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
        const noCacheCost = estimateCostUsd(g.modelName, g.inputTokens + g.cacheReadTokens, 0, g.outputTokens);
        const saved = Math.max(0, noCacheCost - cost);
        const curUsed = g.context?.usedTokens ?? (g.inputTokens + g.cacheReadTokens);
        const promptSum = g.inputTokens + g.cacheReadTokens;
        const hitRate = promptSum > 0 ? Number(((g.cacheReadTokens / promptSum) * 100).toFixed(2)) : 0;
        const curModelCanon = canonicalizeModelNameForStats(g.modelName);

        const nextGen = gi + 1 < parsed.generations.length ? parsed.generations[gi + 1] : null;
        const nextUsedTok = nextGen ? (nextGen.context?.usedTokens ?? (nextGen.inputTokens + nextGen.cacheReadTokens)) : 0;
        const isIsolatedSmallSideTurn =
          prevUsedTok >= 12_000 && curUsed < prevUsedTok * 0.4 && nextGen !== null && nextUsedTok >= prevUsedTok * 0.75;

        const gapMs = prevTs > 0 ? ts - prevTs : 0;
        const isCompacted = curUsed < prevUsedTok * 0.7 || curUsed - prevUsedTok < -12_000;
        const isModelSwitch = Boolean(prevModelCanon && curModelCanon && prevModelCanon !== curModelCanon);
        const cacheDropped =
          !isIsolatedSmallSideTurn &&
          !isModelSwitch &&
          prevTs > 0 &&
          gapMs > 0 &&
          gapMs < 270_000 &&
          !isCompacted &&
          prevHit >= 50 &&
          hitRate < 25 &&
          g.inputTokens >= 2000;

        if (!isIsolatedSmallSideTurn) {
          prevTs = ts;
          prevHit = hitRate;
          prevUsedTok = curUsed;
          prevModelCanon = curModelCanon;
        }

        const dObj = new Date(ts);
        const dKey = toDateKey(dObj);
        const hCell = heatMap53w.get(dKey);
        if (hCell) {
          hCell.tokens += tok;
          hCell.requests += 1;
          hCell.costUsd += cost;
        }
        activeDayTokens.set(dKey, (activeDayTokens.get(dKey) ?? 0) + tok);

        if (dKey === todayKey) {
          const qIdx = dObj.getHours() * 4 + Math.floor(dObj.getMinutes() / 15);
          const qSlot = todayQuarterSlots[qIdx];
          if (qSlot) {
            qSlot.tokens += tok;
            qSlot.requests += 1;
            qSlot.costUsd += cost;
          }
        }
        const weekRow = weeklyHourMap.get(dKey);
        if (weekRow) {
          const hr = weekRow.hours[dObj.getHours()];
          if (hr) {
            hr.tokens += tok;
            hr.requests += 1;
            hr.costUsd += cost;
          }
          weekRow.totalTokens += tok;
          weekRow.totalRequests += 1;
          weekRow.totalCostUsd += cost;
        }

        sessionTotalTok += tok;
        if (g.modelName && g.modelName !== 'Unknown') latestModel = g.modelName;
        if (g.context) {
          latestUsed = g.context.usedTokens;
          latestMax = g.context.maxTokens;
        }

        if (rangeStartMs > 0 && ts < rangeStartMs) continue;
        sessionHadInRange = true;

        totalRequests++;
        if (g.status === 'error') failedRequests++;
        if (cost <= 0 && tok > 0) unpricedRequests++;
        totalInputTokens += g.inputTokens;
        totalCacheReadTokens += g.cacheReadTokens;
        totalOutputTokens += g.outputTokens;
        totalThinkingTokens += g.thinkingTokens;
        estimatedTotalCostUsd += cost;
        estimatedCacheSavedUsd += saved;
        if (cacheDropped) cacheDropCount++;
        hourlyDistribution[dObj.getHours()] += tok;

        if (f.source === 'desktop') {
          desktopRequests++;
          desktopTokens += tok;
        } else {
          cliRequests++;
          cliTokens += tok;
        }

        let tps: number | null = null;
        let sTok = 0;
        let sMs = 0;
        if (g.streamingMs && g.streamingMs >= 500 && g.outputTokens >= 20) {
          sTok = g.outputTokens;
          sMs = g.streamingMs;
          streamTokSum += sTok;
          streamMsSum += sMs;
          timedSpeedCount++;
          const v = sTok / (sMs / 1000);
          tps = Number(v.toFixed(1));
          if (v > peakStreamingTps) peakStreamingTps = v;
        }
        if (g.ttftMs && g.ttftMs > 0 && g.ttftMs < 180_000) {
          ttftSamples.push(g.ttftMs);
        }

        const mKey = curModelCanon;
        const providerName = inferModelProvider(mKey);
        const mpKey = `${mKey} · ${providerName}`;
        const srcLabel = f.source === 'desktop' ? 'Antigravity' : 'Antigravity CLI';

        let tKey: string | null = null;
        if (trendGranularity === 'hour') {
          tKey = String(dObj.getHours()).padStart(2, '0');
        } else if (trendGranularity === 'day') {
          tKey = dKey;
        } else {
          const daysAgo = calendarDaysAgo(endDay, dObj);
          const wAgo = Math.floor(daysAgo / 7);
          if (wAgo >= 0 && wAgo < 16) tKey = `W${15 - wAgo}`;
        }
        const tb = tKey ? trendMap.get(tKey) : null;
        if (tb) {
          tb.tokens += tok;
          tb.inputTokens += g.inputTokens;
          tb.cacheReadTokens += g.cacheReadTokens;
          tb.outputTokens += g.outputTokens;
          tb.thinkingTokens += g.thinkingTokens;
          tb.requests += 1;
          tb.costUsd += cost;
          if (sMs > 0 && sTok > 0) {
            tb.streamTok += sTok;
            tb.streamMs += sMs;
            tb.timedCount += 1;
          }
          tb.modelTokens.set(mKey, (tb.modelTokens.get(mKey) ?? 0) + tok);
          addBucketSlice(tb.byModel, mKey, tok, g.inputTokens, g.cacheReadTokens, g.outputTokens, cost, sTok, sMs);
          addBucketSlice(tb.byProvider, providerName, tok, g.inputTokens, g.cacheReadTokens, g.outputTokens, cost, sTok, sMs);
          addBucketSlice(tb.byModelProvider, mpKey, tok, g.inputTokens, g.cacheReadTokens, g.outputTokens, cost, sTok, sMs);
          addBucketSlice(tb.bySource, srcLabel, tok, g.inputTokens, g.cacheReadTokens, g.outputTokens, cost, sTok, sMs);
        }

        const dimPayload = {
          provider: providerName,
          failed: g.status === 'error',
          inTok: g.inputTokens,
          cacheTok: g.cacheReadTokens,
          outTok: g.outputTokens,
          thinkTok: g.thinkingTokens,
          cost,
          sTok,
          sMs,
          tpsVal: tps,
          ttftMs: g.ttftMs
        };
        addDimAgg(modelAgg, mKey, mKey, dimPayload);
        addDimAgg(providerAgg, providerName, providerName, dimPayload);
        addDimAgg(sourceAgg, srcLabel, srcLabel, dimPayload);
        addDimAgg(modelProviderAgg, mpKey, mpKey, dimPayload);

        const recentCap = Math.max(10, maxRequests * 3);
        recentRequests.push({
          timestampMs: ts,
          conversationId: f.conversationId,
          conversationTitle: title,
          source: f.source,
          modelName: mKey,
          inputTokens: g.inputTokens,
          cacheReadTokens: g.cacheReadTokens,
          totalInputTokens: promptSum,
          outputTokens: g.outputTokens,
          thinkingTokens: g.thinkingTokens,
          cacheHitRate: hitRate,
          costUsd: Number(cost.toFixed(4)),
          ttftMs: g.ttftMs,
          streamingMs: g.streamingMs,
          durationMs: g.durationMs,
          tps,
          status: g.status,
          cacheDropped
        });
        if (recentRequests.length > recentCap * 2) {
          recentRequests.sort((a, b) => b.timestampMs - a.timestampMs);
          recentRequests.length = recentCap;
        }
      }

      if (sessionHadInRange) {
        activeSessionsInRange++;
        if (recentSessions.length < 16) {
          recentSessions.push({
            conversationId: f.conversationId,
            title,
            source: f.source,
            lastModifiedMs: summary?.lastModifiedMs || parsed.lastTimestampMs || f.mtimeMs,
            contextUsagePercent: latestMax > 0 ? Number(Math.min(100, (latestUsed / latestMax) * 100).toFixed(1)) : 0,
            totalTokens: sessionTotalTok,
            modelName: latestModel
          });
        }
      }
    }

    let currentStreakDays = 0;
    for (let i = 0; i < 365; i++) {
      const d = localDay(endDay, -i);
      if ((activeDayTokens.get(toDateKey(d)) ?? 0) > 0) {
        currentStreakDays++;
      } else if (i === 0) {
        continue;
      } else {
        break;
      }
    }

    let peakDayDate: string | null = null;
    let peakDayTokens = 0;
    let activeDaysCount = 0;
    for (const [date, tok] of activeDayTokens.entries()) {
      if (tok > 0) {
        activeDaysCount++;
        if (tok > peakDayTokens) {
          peakDayTokens = tok;
          peakDayDate = date;
        }
      }
    }

    let peakHour: number | null = null;
    let peakHourTok = 0;
    for (let h = 0; h < 24; h++) {
      if (hourlyDistribution[h] > peakHourTok) {
        peakHourTok = hourlyDistribution[h];
        peakHour = h;
      }
    }

    const allNonZeroDates = [...activeDayTokens.entries()].filter(([, v]) => v > 0).map(([k]) => k).sort();
    const activeSpanDays = allNonZeroDates.length
      ? calendarDaysAgo(endDay, new Date(allNonZeroDates[0] + 'T00:00:00')) + Number(nowMs > endDay.getTime())
      : 0;
    const heatmapMode: '53w' | 'recent_28d' = activeSpanDays <= 35 && range !== 'all' ? 'recent_28d' : '53w';

    const all53wEntries = [...heatMap53w.entries()];
    const rawHeatEntries =
      heatmapMode === 'recent_28d'
        ? all53wEntries.slice(-28)
        : all53wEntries;

    const heatmap: HeatmapDay[] = toLeveledHeatmap(rawHeatEntries);
    const heatmap53w: HeatmapDay[] = toLeveledHeatmap(all53wEntries);

    // 智能裁剪周历起点：从最早活跃日前 1 周的周日开始（最少保留 12 周 84 天，最多 53 周）
    const firstActiveIdx = all53wEntries.findIndex(([, v]) => v.tokens > 0 || v.requests > 0);
    let trimStartIdx = Math.max(0, all53wEntries.length - 84);
    if (firstActiveIdx >= 0) {
      const aligned = Math.max(0, Math.floor(firstActiveIdx / 7) * 7 - 7);
      trimStartIdx = Math.min(trimStartIdx, aligned);
    }
    trimStartIdx = Math.floor(trimStartIdx / 7) * 7;
    const trimmedWeeksHeatmap: HeatmapDay[] = toLeveledHeatmap(all53wEntries.slice(trimStartIdx));

    const weeklyHourMatrix: NonNullable<RichUsageDashboardData['weeklyHourMatrix']> = [...weeklyHourMap.values()].map(
      (row) => ({
        ...row,
        totalCostUsd: Number(row.totalCostUsd.toFixed(4)),
        hours: row.hours.map((h) => ({
          ...h,
          costUsd: Number(h.costUsd.toFixed(4))
        }))
      })
    );
    for (const sl of todayQuarterSlots) {
      sl.costUsd = Number(sl.costUsd.toFixed(4));
    }

    const totalTokens = totalInputTokens + totalCacheReadTokens + totalOutputTokens;
    const totalPrompt = totalInputTokens + totalCacheReadTokens;
    const overallCacheHitRate = totalPrompt > 0 ? Number(((totalCacheReadTokens / totalPrompt) * 100).toFixed(2)) : 0;

    ttftSamples.sort((a, b) => a - b);
    const avgTtftMs =
      ttftSamples.length > 0
        ? Math.round(ttftSamples.reduce((acc, v) => acc + v, 0) / ttftSamples.length)
        : null;
    const medianTtftMs = ttftSamples.length > 0 ? Math.round(ttftSamples[Math.floor(ttftSamples.length * 0.5)]) : null;
    const p90TtftMs = ttftSamples.length > 0 ? Math.round(ttftSamples[Math.min(ttftSamples.length - 1, Math.floor(ttftSamples.length * 0.9))]) : null;

    const mapToRecord = (m: Map<string, UsageBucketSlice>): Record<string, UsageBucketSlice> => {
      const out: Record<string, UsageBucketSlice> = {};
      for (const [k, v] of m.entries()) {
        out[k] = { ...v, costUsd: Number(v.costUsd.toFixed(4)) };
      }
      return out;
    };

    const trendBuckets: UsageTrendBucket[] = [...trendMap.entries()].map(([key, v]) => {
      let topModel = '';
      let topTok = 0;
      for (const [m, t] of v.modelTokens.entries()) {
        if (t > topTok) {
          topTok = t;
          topModel = m;
        }
      }
      return {
        key,
        label: v.label,
        tokens: v.tokens,
        inputTokens: v.inputTokens,
        cacheReadTokens: v.cacheReadTokens,
        outputTokens: v.outputTokens,
        thinkingTokens: v.thinkingTokens,
        requests: v.requests,
        costUsd: Number(v.costUsd.toFixed(4)),
        topModel,
        avgTps: v.streamMs > 0 ? Number((v.streamTok / (v.streamMs / 1000)).toFixed(1)) : null,
        timedCount: v.timedCount,
        byModel: mapToRecord(v.byModel),
        byProvider: mapToRecord(v.byProvider),
        byModelProvider: mapToRecord(v.byModelProvider),
        bySource: mapToRecord(v.bySource)
      };
    });

    const toDimRows = (map: Map<string, DimAgg>): UsageDimensionRow[] =>
      [...map.entries()]
        .map(([key, v]) => {
          const tok = v.inputTokens + v.cacheReadTokens + v.outputTokens;
          const prompt = v.inputTokens + v.cacheReadTokens;
          return {
            key,
            label: v.label,
            requests: v.requests,
            tokens: tok,
            inputTokens: v.inputTokens,
            cacheReadTokens: v.cacheReadTokens,
            outputTokens: v.outputTokens,
            costUsd: Number(v.costUsd.toFixed(4)),
            cacheHitRate: prompt > 0 ? Number(((v.cacheReadTokens / prompt) * 100).toFixed(2)) : 0,
            avgTps: v.streamMs > 0 ? Number((v.streamTok / (v.streamMs / 1000)).toFixed(1)) : null,
            peakTps: v.peakTps > 0 ? Number(v.peakTps.toFixed(1)) : null,
            timedSpeedCount: v.timedSpeedCount,
            avgTtftMs: v.ttftCnt > 0 ? Math.round(v.ttftSum / v.ttftCnt) : null,
            ttftCount: v.ttftCnt,
            sharePercent: totalTokens > 0 ? Number(((tok / totalTokens) * 100).toFixed(1)) : 0
          };
        })
        .sort((a, b) => b.tokens - a.tokens);

    const models: RichModelUsageRow[] = [...modelAgg.entries()]
      .map(([modelName, v]) => {
        const mTok = v.inputTokens + v.cacheReadTokens + v.outputTokens;
        const mPrompt = v.inputTokens + v.cacheReadTokens;
        return {
          modelName,
          provider: v.provider ?? inferModelProvider(modelName),
          requests: v.requests,
          failedRequests: v.failedRequests,
          inputTokens: v.inputTokens,
          cacheReadTokens: v.cacheReadTokens,
          outputTokens: v.outputTokens,
          thinkingTokens: v.thinkingTokens,
          cacheHitRate: mPrompt > 0 ? Number(((v.cacheReadTokens / mPrompt) * 100).toFixed(2)) : 0,
          estimatedCostUsd: Number(v.costUsd.toFixed(4)),
          avgTps: v.streamMs > 0 ? Number((v.streamTok / (v.streamMs / 1000)).toFixed(1)) : null,
          peakTps: v.peakTps > 0 ? Number(v.peakTps.toFixed(1)) : null,
          timedSpeedCount: v.timedSpeedCount,
          avgTtftMs: v.ttftCnt > 0 ? Math.round(v.ttftSum / v.ttftCnt) : null,
          ttftCount: v.ttftCnt,
          sharePercent: totalTokens > 0 ? Number(((mTok / totalTokens) * 100).toFixed(1)) : 0
        };
      })
      .sort((a, b) => b.inputTokens + b.cacheReadTokens + b.outputTokens - (a.inputTokens + a.cacheReadTokens + a.outputTokens));

    const providerBreakdown = toDimRows(providerAgg);
    const sourceBreakdown = toDimRows(sourceAgg);
    const modelProviderBreakdown = toDimRows(modelProviderAgg);

    recentRequests.sort((a, b) => b.timestampMs - a.timestampMs);
    recentSessions.sort((a, b) => b.lastModifiedMs - a.lastModifiedMs);

    const spanDenom = range === 'today' ? 1 : range === '7d' ? 7 : range === '30d' ? Math.max(1, Math.min(30, activeDaysCount || 1)) : Math.max(1, activeDaysCount);

    const result: RichUsageDashboardData & { desktopSessions: number; cliSessions: number } = {
      range,
      generatedAtMs: nowMs,
      scannedSessions,
      desktopSessions,
      cliSessions,
      activeSessionsInRange,
      desktopRequests,
      desktopTokens,
      cliRequests,
      cliTokens,
      totalRequests,
      failedRequests,
      unpricedRequests,
      totalTokens,
      totalInputTokens,
      totalCacheReadTokens,
      totalOutputTokens,
      totalThinkingTokens,
      overallCacheHitRate,
      cacheDropCount,
      estimatedTotalCostUsd: Number(estimatedTotalCostUsd.toFixed(4)),
      estimatedCacheSavedUsd: Number(estimatedCacheSavedUsd.toFixed(4)),
      avgStreamingTps: streamMsSum > 0 ? Number((streamTokSum / (streamMsSum / 1000)).toFixed(1)) : null,
      peakStreamingTps: peakStreamingTps > 0 ? Number(peakStreamingTps.toFixed(1)) : null,
      timedSpeedCount,
      avgTtftMs,
      ttftCount: ttftSamples.length,
      medianTtftMs,
      p90TtftMs,
      activeDaysCount,
      currentStreakDays,
      dailyAvgTokens: Math.round(totalTokens / spanDenom),
      peakDayDate,
      peakDayTokens,
      peakHour,
      hourlyDistribution,
      trendGranularity,
      trendBuckets,
      heatmapMode,
      heatmap,
      heatmap53w,
      trimmedWeeksHeatmap,
      todayQuarterSlots,
      weeklyHourMatrix,
      models,
      providerBreakdown,
      sourceBreakdown,
      modelProviderBreakdown,
      recentSessions: recentSessions.slice(0, 12),
      recentRequests: recentRequests.slice(0, maxRequests)
    };
    this.flushHistoricalCache();
    this.richCache.delete(cacheKey);
    this.richCache.set(cacheKey, { signature, atMs: nowMs, data: result });
    if (this.richCache.size > 8) this.richCache.delete(this.richCache.keys().next().value!);
    return result;
  }
}
