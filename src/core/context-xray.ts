// 只读 Context X-Ray、污染度分级、动态上限校准与分模型 Prompt Cache TTL 倒计时引擎
// 严格只读本地 transcript.jsonl 与已有只读 SessionMetrics，绝不发起任何外部请求或篡改模型载荷

import { lstatSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { pickLocaleText } from '../i18n/locale-utils.js';
import { isSafeConversationId, readFileTailUtf8, redactSecrets } from '../shared/security-utils.js';
import type {
  CacheTtlStatus,
  ContextPollutionTier,
  ContextXrayFileItem,
  ContextXrayReport,
  ContextXraySkillItem,
  ContextXrayStepItem,
  SessionMetrics,
  SessionTurnPoint
} from '../shared/types.js';

interface RawToolCall {
  name?: string;
  args?: Record<string, unknown>;
}

interface RawTranscriptRecord {
  step_index?: number;
  source?: string;
  type?: string;
  content?: string;
  text?: string;
  output?: unknown;
  result?: unknown;
  created_at?: string;
  tool_calls?: RawToolCall[];
}

// 分模型家族默认缓存保鲜经验拐点（秒），纯本地估算基准，支持用户覆盖与本机历史校准
const DEFAULT_MODEL_TTL_SEC: Array<{ family: string; match: RegExp; ttlSec: number }> = [
  { family: 'carbon', match: /carbon/i, ttlSec: 90 },
  { family: 'opus', match: /opus/i, ttlSec: 120 },
  { family: 'sonnet', match: /sonnet/i, ttlSec: 180 },
  { family: 'haiku', match: /haiku/i, ttlSec: 180 },
  { family: 'neon', match: /neon/i, ttlSec: 180 },
  { family: 'argon', match: /argon/i, ttlSec: 180 },
  { family: 'hydrogen', match: /hydrogen/i, ttlSec: 180 },
  { family: 'helium', match: /helium/i, ttlSec: 180 },
  { family: 'gemini-pro', match: /gemini.*pro/i, ttlSec: 180 },
  { family: 'gemini-flash', match: /gemini.*flash/i, ttlSec: 180 },
  { family: 'gpt', match: /gpt-|o[134]/i, ttlSec: 180 }
];

const RETAINED_PROMPTS_PER_COMPACT = 10;
const MAX_READ_BYTES = 16_000_000;

export function inferModelFamily(modelName: string): string {
  const name = (modelName || '').trim();
  if (!name || name === 'Unknown') return 'default';
  for (const item of DEFAULT_MODEL_TTL_SEC) {
    if (item.match.test(name)) return item.family;
  }
  return 'default';
}

export function resolveDefaultTtlSec(modelName: string): { family: string; ttlSec: number } {
  const name = (modelName || '').trim();
  for (const item of DEFAULT_MODEL_TTL_SEC) {
    if (item.match.test(name)) {
      return { family: item.family, ttlSec: item.ttlSec };
    }
  }
  return { family: 'default', ttlSec: 180 };
}

/**
 * 评估上下文污染度分级（遵循压缩次数 + 被压缩早期 Prompt 数量双重规则）
 */
export function evaluatePollutionTier(
  compactionCount: number,
  compactedPrompts: number,
  locale?: string
): { tier: ContextPollutionTier; reason: string } {
  if (compactionCount >= 10) {
    return {
      tier: 'polluted',
      reason: pickLocaleText(
        locale,
        '已发生 {count} 次压缩，早期脉络衰减严重，建议一键交接开新会话',
        '{count} compactions reached; early context is heavily degraded — recommend Smart Handoff to a fresh chat.',
        undefined,
        { count: compactionCount }
      )
    };
  }
  if (compactionCount >= 6) {
    return {
      tier: 'heavy',
      reason:
        compactedPrompts > 0
          ? pickLocaleText(
              locale,
              '已发生 {count} 次压缩（丢失 {lost} 轮早期指令原文），建议准备交接',
              '{count} compactions ({lost} early user prompts folded) — prepare for handoff soon.',
              undefined,
              { count: compactionCount, lost: compactedPrompts }
            )
          : pickLocaleText(
              locale,
              '已发生 {count} 次压缩，上下文进入重度折叠区，建议准备交接',
              '{count} compactions; context is heavily folded — prepare for handoff soon.',
              undefined,
              { count: compactionCount }
            )
    };
  }
  if (compactionCount >= 3 || compactedPrompts > 0) {
    return {
      tier: 'warm',
      reason:
        compactedPrompts > 0
          ? pickLocaleText(
              locale,
              '经历 {count} 次压缩，约 {lost} 轮早期指令已被折叠为摘要',
              '{count} compactions; ~{lost} early user prompts summarized.',
              undefined,
              { count: compactionCount, lost: compactedPrompts }
            )
          : pickLocaleText(
              locale,
              '已发生 {count} 次压缩，上下文进入温热区',
              '{count} compactions; context is warming up.',
              undefined,
              { count: compactionCount }
            )
    };
  }
  return {
    tier: 'fresh',
    reason:
      compactionCount === 0
        ? pickLocaleText(locale, '尚未触发上下文压缩，记忆完整清爽', 'No compactions yet; full memory intact.')
        : pickLocaleText(
            locale,
            '仅压缩 {count} 次且近期指令均完整保留',
            'Only {count} compaction(s); recent instructions remain intact.',
            undefined,
            { count: compactionCount }
          )
  };
}

function normalizeModelComparisonKey(raw?: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\b(gemini)\s+4(?:\.0)?\s+(neon|carbon|argon|hydrogen|helium)\b/gi, '$1 $2')
    .replace(/\b(gemini)[-_]4(?:[._]0)?[-_](neon|carbon|argon|hydrogen|helium)\b/gi, '$1-$2');
}

/**
 * 识别 Swarm / 子代理小上下文插队轮次（上下文骤降至主基线 40% 以下，且下一轮立刻回弹至 75% 以上，
 * 或在子代理活跃期作为末尾小上下文轮次出现且未发生压缩）。
 */
function findIsolatedSubagentTurnIndices(
  turns: readonly SessionTurnPoint[],
  subagentActive: boolean
): Set<number> {
  const isolated = new Set<number>();
  let mainBaselinePrompt = 0;
  for (let i = 0; i < turns.length; i++) {
    const curPrompt = turns[i].inputTokens + turns[i].cacheReadTokens;
    if (mainBaselinePrompt >= 12_000 && curPrompt < mainBaselinePrompt * 0.4) {
      const next = i + 1 < turns.length ? turns[i + 1] : null;
      const nextPrompt = next ? next.inputTokens + next.cacheReadTokens : 0;
      const reboundsNext = next !== null && nextPrompt >= mainBaselinePrompt * 0.75;
      const trailingSubagent = next === null && subagentActive;
      if (reboundsNext || trailingSubagent) {
        isolated.add(i);
        continue;
      }
      // 真实上下文压缩：下一轮维持低位，将主基线重置为压缩后新水位
      mainBaselinePrompt = curPrompt;
      continue;
    }
    if (curPrompt > 0) {
      mainBaselinePrompt = curPrompt;
    }
  }
  return isolated;
}

/**
 * 从会话轮次轨迹估算分模型 Prompt Cache TTL 保鲜状态与短间隔异常掉缓存统计（含压缩后静音与子代理隔离）
 */
export function computeCacheTtlStatus(params: {
  modelName: string;
  turns: SessionTurnPoint[];
  lastRequestAtMs: number | null;
  overridesSec?: Record<string, number>;
  calibratedTtlSec?: number | null;
  contextEstimatedAfterCompaction?: boolean;
  compactingInProgress?: boolean;
  latestCompactionAtMs?: number | null;
  subagentActive?: boolean;
  nowMs?: number;
  locale?: string;
}): CacheTtlStatus {
  const nowMs = typeof params.nowMs === 'number' && Number.isFinite(params.nowMs) ? params.nowMs : Date.now();
  const base = resolveDefaultTtlSec(params.modelName);
  const overrides = params.overridesSec ?? {};
  const modelKey = (params.modelName || '').trim().toLowerCase();

  let ttlSec = base.ttlSec;
  let ttlSource: CacheTtlStatus['ttlSource'] = 'default';

  const readSafeOverride = (key: string): number | null => {
    if (!key || !Object.hasOwn(overrides, key)) return null;
    const val = overrides[key];
    if (typeof val !== 'number' || !Number.isFinite(val) || val < 30) return null;
    return Math.min(3600, Math.round(val));
  };
  const modelOverride = readSafeOverride(modelKey);
  const familyOverride = readSafeOverride(base.family);

  if (modelOverride !== null) {
    ttlSec = modelOverride;
    ttlSource = 'override';
  } else if (familyOverride !== null) {
    ttlSec = familyOverride;
    ttlSource = 'override';
  } else if (
    typeof params.calibratedTtlSec === 'number' &&
    Number.isFinite(params.calibratedTtlSec) &&
    params.calibratedTtlSec >= 45 &&
    params.calibratedTtlSec <= 900
  ) {
    ttlSec = Math.round(params.calibratedTtlSec);
    ttlSource = 'calibrated';
  }

  // 统计短间隔异常掉缓存（排除正常 /compact 压缩、主动切换模型与子代理小上下文插队）
  let shortGapDrops = 0;
  let latestDropReason = '';
  const turns = params.turns ?? [];
  const isolatedIndices = findIsolatedSubagentTurnIndices(turns, Boolean(params.subagentActive));
  let prevMainTurn: SessionTurnPoint | null = null;
  for (let i = 0; i < turns.length; i++) {
    if (isolatedIndices.has(i)) continue;
    const cur = turns[i];
    if (prevMainTurn) {
      const prev = prevMainTurn;
      if (prev.timestampMs && cur.timestampMs && cur.timestampMs >= prev.timestampMs) {
        const gapSec = (cur.timestampMs - prev.timestampMs) / 1000;
        const prevPrompt = prev.inputTokens + prev.cacheReadTokens;
        const curPrompt = cur.inputTokens + cur.cacheReadTokens;
        if (prevPrompt >= 4000 && curPrompt >= 4000) {
          // 排除原生压缩（上下文骤降超过 30% 或净下降 >= 12K tokens）
          const isLikelyCompaction = curPrompt < prevPrompt * 0.7 || (cur.deltaTokens ?? 0) < -12_000;
          if (!isLikelyCompaction && prev.cacheHitRate >= 60 && cur.cacheHitRate < 25) {
            const prevModelNorm = normalizeModelComparisonKey(prev.modelName);
            const curModelNorm = normalizeModelComparisonKey(cur.modelName);
            if (prevModelNorm && curModelNorm && prevModelNorm !== curModelNorm) {
              // 主动切换模型属于正常缓存重建，仅记录原因不计入异常短间隔掉缓存
              latestDropReason = pickLocaleText(
                params.locale,
                '第 {idx} 轮切换模型 ({prev} → {cur})',
                'Turn #{idx} switched model ({prev} → {cur})',
                undefined,
                { idx: cur.idx, prev: prev.modelName, cur: cur.modelName }
              );
            } else if (gapSec <= ttlSec * 0.75) {
              shortGapDrops++;
              latestDropReason = pickLocaleText(
                params.locale,
                '第 {idx} 轮仅间隔 {sec}s 即掉缓存（疑似前缀变更或副本漂移）',
                'Turn #{idx} dropped cache after {sec}s (likely prefix change or replica drift)',
                undefined,
                { idx: cur.idx, sec: Math.round(gapSec) }
              );
            }
          }
        }
      }
    }
    prevMainTurn = cur;
  }

  // 主会话 TTL 锚点隔离：末尾若为被隔离的子代理小上下文轮次，沿用主会话最近一轮时间戳，避免误重置主缓存计时
  let effectiveLastRequestAtMs =
    typeof params.lastRequestAtMs === 'number' && Number.isFinite(params.lastRequestAtMs) && params.lastRequestAtMs > 0
      ? params.lastRequestAtMs
      : null;
  if (
    turns.length > 0 &&
    isolatedIndices.has(turns.length - 1) &&
    prevMainTurn?.timestampMs &&
    prevMainTurn.timestampMs > 0
  ) {
    effectiveLastRequestAtMs = prevMainTurn.timestampMs;
  }

  // 压缩中或刚完成 /compact 尚未发起下一轮时，旧前缀已失效，抑制过期的保活/即将过期告警
  const compactionNewerThanLastTurn = Boolean(
    typeof params.latestCompactionAtMs === 'number' &&
      Number.isFinite(params.latestCompactionAtMs) &&
      params.latestCompactionAtMs > 0 &&
      (effectiveLastRequestAtMs === null || params.latestCompactionAtMs > effectiveLastRequestAtMs)
  );
  if (params.compactingInProgress || params.contextEstimatedAfterCompaction || compactionNewerThanLastTurn) {
    return {
      modelName: params.modelName || 'Unknown',
      modelFamily: base.family,
      ttlSec,
      ttlSource,
      lastRequestAtMs: null,
      elapsedSec: null,
      remainingSec: null,
      state: 'unknown',
      shortGapDrops,
      latestDropReason: pickLocaleText(
        params.locale,
        '刚完成上下文压缩，待下一轮对话重建缓存',
        'Context just compacted; cache will rebuild on the next turn'
      )
    };
  }

  if (effectiveLastRequestAtMs === null) {
    return {
      modelName: params.modelName || 'Unknown',
      modelFamily: base.family,
      ttlSec,
      ttlSource,
      lastRequestAtMs: null,
      elapsedSec: null,
      remainingSec: null,
      state: 'unknown',
      shortGapDrops,
      latestDropReason: latestDropReason || undefined
    };
  }

  const elapsedSec = Math.max(0, Math.round((nowMs - effectiveLastRequestAtMs) / 1000));
  const remainingSec = Math.max(0, ttlSec - elapsedSec);
  const state: CacheTtlStatus['state'] =
    remainingSec <= 0 ? 'expired' : remainingSec <= Math.min(35, Math.round(ttlSec * 0.25)) ? 'expiring' : 'warm';

  return {
    modelName: params.modelName || 'Unknown',
    modelFamily: base.family,
    ttlSec,
    ttlSource,
    lastRequestAtMs: effectiveLastRequestAtMs,
    elapsedSec,
    remainingSec,
    state,
    shortGapDrops,
    latestDropReason: latestDropReason || undefined
  };
}

function classifyToolCategory(toolName: string): ContextXrayStepItem['category'] {
  const n = (toolName || '').toLowerCase();
  if (
    n.includes('run_command') ||
    n.includes('run_checks') ||
    n.includes('manage_task') ||
    n.includes('terminal') ||
    n.includes('shell')
  ) {
    return 'terminal';
  }
  if (n.includes('edit') || n.includes('write') || n.includes('apply_edits')) {
    return 'edit_write';
  }
  if (n.includes('subagent') || n.includes('swarm') || n.includes('mcp_') || n.includes('browser')) {
    return 'subagent_mcp';
  }
  return 'read_search';
}

function extractFilePathsFromArgs(args: Record<string, unknown>): string[] {
  const paths: string[] = [];
  const pushIfPath = (v: unknown) => {
    if (typeof v === 'string' && v.trim().length >= 3) {
      const s = v.trim();
      if (s.includes('/') || s.includes('\\')) paths.push(s);
    }
  };
  pushIfPath(args.Path);
  pushIfPath(args.path);
  pushIfPath(args.filePath);
  if (Array.isArray(args.paths)) {
    for (const p of args.paths) pushIfPath(p);
  }
  if (Array.isArray(args.edits)) {
    for (const e of args.edits) {
      if (e && typeof e === 'object') pushIfPath((e as Record<string, unknown>).path);
    }
  }
  return paths;
}

function toShortSafeFile(filePath: string): string {
  const norm = filePath.replace(/\\/g, '/');
  const parts = norm.split('/').filter(Boolean);
  if (parts.length <= 2) return norm;
  return `${parts[parts.length - 2]}/${parts[parts.length - 1]}`;
}

/**
 * 解析技能文件路径的标准名称与防碰撞短路径：
 * 兼容 CLI 1.5.21 版本化技能目录 `.../skills/<package>/<version>/SKILL.md`，保留 3 段键名防止跨包同版本号碰撞。
 */
export function resolveSkillIdentityFromPath(filePath: string): { skillName: string; shortPath: string } | null {
  const norm = filePath.replace(/\\/g, '/');
  const versioned = /(?:^|\/)skills\/([^/]+)\/([^/]+)\/SKILL\.md$/i.exec(norm);
  if (versioned) {
    return {
      skillName: versioned[1],
      shortPath: `${versioned[1]}/${versioned[2]}/SKILL.md`
    };
  }
  const direct = /(?:^|\/)skills\/([^/]+)\/SKILL\.md$/i.exec(norm);
  if (direct) {
    return {
      skillName: direct[1],
      shortPath: `${direct[1]}/SKILL.md`
    };
  }
  const nested = /(?:^|\/)skills\/([^/]+)\//i.exec(norm);
  if (nested || /SKILL\.md$/i.test(norm)) {
    const shortPath = toShortSafeFile(norm);
    return {
      skillName: nested?.[1] || shortPath.split('/')[0] || basename(norm),
      shortPath
    };
  }
  return null;
}

function estimateTruncatedExtraBytes(rawText: string): number {
  let extra = 0;
  const rx = /<truncated\s+(\d+)\s+bytes>/gi;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(rawText)) !== null) {
    const n = Number(m[1]);
    if (Number.isFinite(n) && n > 0) extra += n;
  }
  return extra;
}

function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export interface ContextXrayOptions {
  brainRoot?: string;
  cliBrainRoot?: string;
  ttlOverridesSec?: Record<string, number>;
  calibratedTtlSec?: number | null;
  subagentActive?: boolean;
  nowMs?: number;
  locale?: string;
}

/**
 * 解析当前会话 Context X-Ray（只读 transcript.jsonl + SessionMetrics）
 */
interface CachedTranscriptXray {
  stamp: string;
  totalUserPrompts: number;
  checkpointIndices: number[];
  parsedRecords: Array<{ idx: number; rawBytes: number; rec: RawTranscriptRecord }>;
}

const transcriptXrayCache = new Map<string, CachedTranscriptXray>();

function loadTranscriptXrayRecords(transcriptPath: string): CachedTranscriptXray {
  // 先校验文件元数据指纹再读盘，缓存命中时彻底跳过 16MB 尾部同步读取
  try {
    const st = lstatSync(transcriptPath);
    if (!st.isFile() || st.isSymbolicLink()) {
      return { stamp: '0', totalUserPrompts: 0, checkpointIndices: [], parsedRecords: [] };
    }
    const fastStamp = `${Math.trunc(st.mtimeMs)}:${st.size}`;
    const fastHit = transcriptXrayCache.get(transcriptPath);
    if (fastHit && fastHit.stamp === fastStamp) return fastHit;
  } catch {
    return { stamp: '0', totalUserPrompts: 0, checkpointIndices: [], parsedRecords: [] };
  }
  const tail = readFileTailUtf8(transcriptPath, MAX_READ_BYTES);
  if (!tail) {
    return { stamp: '0', totalUserPrompts: 0, checkpointIndices: [], parsedRecords: [] };
  }
  const stamp = `${Math.trunc(tail.mtimeMs)}:${tail.size}`;
  const hit = transcriptXrayCache.get(transcriptPath);
  if (hit && hit.stamp === stamp) return hit;

  let totalUserPrompts = 0;
  const checkpointIndices: number[] = [];
  const parsedRecords: Array<{ idx: number; rawBytes: number; rec: RawTranscriptRecord }> = [];
  const lines = tail.content.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    try {
      const rec = JSON.parse(line) as RawTranscriptRecord;
      parsedRecords.push({ idx: i, rawBytes: Buffer.byteLength(line, 'utf8'), rec });
      const type = String(rec.type ?? '');
      if (type.includes('CHECKPOINT')) {
        checkpointIndices.push(parsedRecords.length - 1);
      } else if (rec.source === 'USER' || type.includes('USER_INPUT')) {
        totalUserPrompts++;
      }
    } catch {
      // 忽略单行截断 JSON
    }
  }
  const entry: CachedTranscriptXray = { stamp, totalUserPrompts, checkpointIndices, parsedRecords };
  if (transcriptXrayCache.size > 32) {
    const oldest = transcriptXrayCache.keys().next().value;
    if (oldest) transcriptXrayCache.delete(oldest);
  }
  transcriptXrayCache.set(transcriptPath, entry);
  return entry;
}

export function buildContextXrayReport(
  session: SessionMetrics,
  options?: ContextXrayOptions
): ContextXrayReport {
  const nowMs = options?.nowMs ?? Date.now();
  const home = homedir();
  const desktopBrain = options?.brainRoot || join(home, '.gemini', 'antigravity', 'brain');
  const cliBrain = options?.cliBrainRoot || join(home, '.gemini', 'antigravity-cli', 'brain');

  const baseRoot = session.source === 'cli' ? cliBrain : desktopBrain;
  const safeCid = isSafeConversationId(session.conversationId) ? session.conversationId : '';
  const transcriptPath = safeCid ? join(baseRoot, safeCid, '.system_generated', 'logs', 'transcript.jsonl') : '';
  const parsed = transcriptPath
    ? loadTranscriptXrayRecords(transcriptPath)
    : { stamp: '0', totalUserPrompts: 0, checkpointIndices: [], parsedRecords: [] };
  const { totalUserPrompts, checkpointIndices, parsedRecords } = parsed;

  const forkBase =
    session.forkMeta?.isFork && typeof session.forkMeta.forkStepIndex === 'number'
      ? session.forkMeta.forkStepIndex + 1
      : 0;
  // Fork 会话隔离父会话历史压缩记录：只统计 step_index >= forkBase 的本分支压缩检查点
  const ownCheckpointIndices =
    forkBase > 0
      ? checkpointIndices.filter((pos) => {
          const stepIdx = parsedRecords[pos]?.rec?.step_index;
          return typeof stepIdx !== 'number' || stepIdx >= forkBase;
        })
      : checkpointIndices;
  const transcriptCompacts = ownCheckpointIndices.length;
  const compactionCount = Math.max(session.compactionCount, transcriptCompacts);
  const lastCheckpointPos = ownCheckpointIndices.length > 0 ? ownCheckpointIndices[ownCheckpointIndices.length - 1] : -1;

  // 统计被压缩掉的早期用户 Prompt 数：最后一次压缩之前超出最近 10 条的计为已被压缩摘要替代
  let promptsBeforeLastCompact = 0;
  if (lastCheckpointPos >= 0) {
    for (let i = 0; i < lastCheckpointPos; i++) {
      const r = parsedRecords[i].rec;
      const type = String(r.type ?? '');
      if (r.source === 'USER' || type.includes('USER_INPUT')) promptsBeforeLastCompact++;
    }
  }
  const compactedPrompts =
    compactionCount > 0 ? Math.max(0, promptsBeforeLastCompact - RETAINED_PROMPTS_PER_COMPACT) : 0;
  const retainedPrompts = Math.max(0, totalUserPrompts - compactedPrompts);

  // 动态上限校准：从同模型历史压缩前轮次峰值（相邻 delta < -35%）反推滚动中位数，排除切模型干扰
  const allTurns = session.allTurns ?? session.recentTurns ?? [];
  const compactPeakSamples: number[] = [];
  for (let i = 1; i < allTurns.length; i++) {
    const prev = allTurns[i - 1];
    const cur = allTurns[i];
    if (prev.modelName && cur.modelName && prev.modelName !== cur.modelName) continue;
    if (prev.usedTokens >= 60_000 && cur.usedTokens > 0 && cur.usedTokens < prev.usedTokens * 0.65) {
      compactPeakSamples.push(prev.usedTokens);
    }
  }
  const observedMedian = computeMedian(compactPeakSamples);
  const safeUsedTokens = Number.isFinite(session.contextUsedTokens) ? Math.max(0, session.contextUsedTokens) : 0;
  let observedCeilingTokens =
    typeof session.contextMaxTokens === 'number' && Number.isFinite(session.contextMaxTokens) ? session.contextMaxTokens : 0;
  let ceilingSource: ContextXrayReport['ceilingSource'] = 'reported_max';
  if (observedMedian && Number.isFinite(observedMedian) && observedMedian > 0) {
    observedCeilingTokens = Math.max(observedMedian, safeUsedTokens);
    ceilingSource = 'observed_median';
  } else if (observedCeilingTokens <= 0) {
    observedCeilingTokens = Math.max(200_000, safeUsedTokens);
    ceilingSource = 'default_fallback';
  }

  // 拆解当前活跃窗口内（及压缩前）加载的 Skills、4 分类工具字节占用、Top-5 最重步骤与高频文件
  const skillMap = new Map<string, ContextXraySkillItem>();
  const fileMap = new Map<string, { touches: number; bytes: number }>();
  const toolCategoryBytes = {
    read_search: 0,
    terminal: 0,
    edit_write: 0,
    subagent_mcp: 0
  };
  const stepEntries: ContextXrayStepItem[] = [];

  for (let i = 0; i < parsedRecords.length; i++) {
    const { rawBytes, rec } = parsedRecords[i];
    const inActiveWindow = i > lastCheckpointPos;
    const stepIdx = typeof rec.step_index === 'number' ? rec.step_index : i;
    const calls = Array.isArray(rec.tool_calls) ? rec.tool_calls : [];

    // 聚合紧随当前步骤之后的所有并行工具 RESULT（上限 calls.length 条），避免并行调用漏算
    let pairedResultBytes = 0;
    if (calls.length > 0) {
      for (let j = i + 1; j < parsedRecords.length && j <= i + calls.length; j++) {
        const nextRec = parsedRecords[j];
        if (!String(nextRec.rec.type ?? '').includes('RESULT')) break;
        pairedResultBytes += nextRec.rawBytes + Math.min(2_000_000, estimateTruncatedExtraBytes(String(nextRec.rec.content ?? '')));
      }
    }

    for (const call of calls) {
      const toolName = String(call.name || 'tool');
      const args = call.args && typeof call.args === 'object' ? call.args : {};
      const argBytes = Buffer.byteLength(JSON.stringify(args), 'utf8');
      const stepBytes = Math.max(argBytes, Math.round((rawBytes + pairedResultBytes) / Math.max(1, calls.length)));
      const category = classifyToolCategory(toolName);
      const paths = extractFilePathsFromArgs(args);
      const perPathBytes = Math.round(stepBytes / Math.max(1, paths.length));

      for (const p of paths) {
        const skillId = resolveSkillIdentityFromPath(p);
        if (skillId) {
          const { shortPath, skillName } = skillId;
          const existing = skillMap.get(shortPath);
          if (!existing) {
            skillMap.set(shortPath, {
              name: skillName,
              shortPath,
              bytes: perPathBytes,
              estTokens: Math.round(perPathBytes / 4),
              loadedBeforeLastCompact: !inActiveWindow
            });
          } else {
            existing.bytes += perPathBytes;
            existing.estTokens = Math.round(existing.bytes / 4);
            if (inActiveWindow) existing.loadedBeforeLastCompact = false;
          }
        }
        if (inActiveWindow) {
          const shortFile = toShortSafeFile(p);
          const prev = fileMap.get(shortFile) ?? { touches: 0, bytes: 0 };
          prev.touches += 1;
          prev.bytes += perPathBytes;
          fileMap.set(shortFile, prev);
        }
      }

      if (inActiveWindow) {
        toolCategoryBytes[category] += stepBytes;
        const label =
          paths.length > 0
            ? `${toolName} · ${basename(paths[0])}`
            : typeof args.toolSummary === 'string' && args.toolSummary.trim()
              ? `${toolName} · ${redactSecrets(args.toolSummary.trim()).slice(0, 42)}`
              : typeof args.CommandLine === 'string' && args.CommandLine.trim()
                ? `${toolName} · ${redactSecrets(args.CommandLine.trim().split('\n')[0]).slice(0, 42)}`
                : toolName;
        stepEntries.push({
          stepIdx,
          toolName,
          label,
          category,
          bytes: stepBytes,
          estTokens: Math.round(stepBytes / 4)
        });
      }
    }
  }

  const topHeaviestSteps = stepEntries
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 5);

  const topTouchedFiles: ContextXrayFileItem[] = Array.from(fileMap.entries())
    .map(([file, stat]) => ({ file, touches: stat.touches, bytes: stat.bytes }))
    .sort((a, b) => b.touches - a.touches || b.bytes - a.bytes)
    .slice(0, 6);

  const loadedSkills = Array.from(skillMap.values()).sort((a, b) => b.bytes - a.bytes);
  const { tier: pollutionTier, reason: pollutionReason } = evaluatePollutionTier(compactionCount, compactedPrompts, options?.locale);
  const cacheTtl = computeCacheTtlStatus({
    modelName: session.modelName,
    turns: allTurns,
    lastRequestAtMs: session.lastRequestAtMs ?? null,
    overridesSec: options?.ttlOverridesSec,
    calibratedTtlSec: options?.calibratedTtlSec,
    contextEstimatedAfterCompaction: session.contextEstimatedAfterCompaction,
    compactingInProgress: session.compactingInProgress,
    latestCompactionAtMs: session.lastCompactionTimestampMs ?? null,
    subagentActive: Boolean(options?.subagentActive || (session.subagentCount ?? 0) > 0),
    nowMs,
    locale: options?.locale
  });

  const fallbackPct = Number.isFinite(session.contextUsagePercent)
    ? Math.max(0, Math.min(100, session.contextUsagePercent))
    : 0;
  const usagePercent =
    observedCeilingTokens > 0
      ? Number(Math.max(0, Math.min(100, (safeUsedTokens / observedCeilingTokens) * 100)).toFixed(1))
      : fallbackPct;

  return {
    conversationId: session.conversationId,
    generatedAtMs: nowMs,
    pollutionTier,
    pollutionReason,
    compactionCount,
    totalUserPrompts,
    compactedPrompts,
    retainedPrompts,
    currentTokens: session.contextUsedTokens,
    observedCeilingTokens,
    ceilingSource,
    usagePercent,
    loadedSkills,
    toolCategoryBytes,
    topHeaviestSteps,
    topTouchedFiles,
    cacheTtl
  };
}
