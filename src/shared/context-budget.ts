/**
 * 双轨上下文红线与长循环缓存重读评估（零 Node 依赖，供 Layer 2 视图、遥测与 PreInvocation 护栏共用）。
 * @author wangrong
 */

export interface ContextBudgetOptions {
  /** 是否启用绝对 Token 红线（默认 true，与 60%/80% 窗口比例取更早触发者）。 */
  enabled?: boolean;
  /** 软警戒红线（单位 K tokens，默认 150）。 */
  softK?: number;
  /** 临界红线（单位 K tokens，默认 200，提前浮现一键压缩/交接按钮）。 */
  hardK?: number;
}

export interface ContextCacheAmplificationInput {
  cacheHitRate?: number;
  totalCacheReadTokens?: number;
}

export interface ContextThresholdEvaluation {
  level: 'healthy' | 'warn' | 'critical';
  showCompact: boolean;
  triggerSource: 'token_budget' | 'window_percent' | 'none';
  effectiveWarnTokens: number;
  effectiveCritTokens: number;
  softBudgetTokens: number;
  hardBudgetTokens: number;
  /** 用于驱动光学可视化与胶囊色彩的等效水位百分比（0..100）。 */
  effectivePctForTone: number;
  /** 是否命中“高水位 + 超高缓存重读占比 + 累计大额缓读”的长循环雪崩态。 */
  isLongLoopCacheAmplified: boolean;
}

export const DEFAULT_CONTEXT_BUDGET_SOFT_K = 150;
export const DEFAULT_CONTEXT_BUDGET_HARD_K = 200;
const LONG_LOOP_CACHE_HIT_MIN_PCT = 85;
const LONG_LOOP_CACHE_READ_MIN_TOKENS = 15_000_000;

function clampBudgetK(value: number | undefined, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/**
 * 归一化上下文软/硬红线（单位 K），确保硬红线至少高于软红线 20K。
 */
export function normalizeContextBudgetK(
  rawSoftK?: number,
  rawHardK?: number
): { softK: number; hardK: number } {
  const softK = clampBudgetK(rawSoftK, DEFAULT_CONTEXT_BUDGET_SOFT_K, 60, 500);
  const minHard = Math.min(800, softK + 20);
  const hardK = clampBudgetK(rawHardK, Math.max(DEFAULT_CONTEXT_BUDGET_HARD_K, minHard), minHard, 800);
  return { softK, hardK };
}

/**
 * 评估双轨上下文水位：
 * - 窗口比例轨道：60% 偏高 / 80% 临界；
 * - 绝对 Token 轨道（默认 150K / 200K）：在 1M 窗口时代防止 200K–550K 区间长期处于绿色无预警区。
 * 两轨取更早触发者，确保小窗口（如 128K）和大窗口（如 1M）均准确及时预警。
 */
export function evaluateContextThreshold(
  usedTokens: number,
  maxTokens: number,
  options?: ContextBudgetOptions,
  cacheCtx?: ContextCacheAmplificationInput
): ContextThresholdEvaluation {
  const used = Number.isFinite(usedTokens) && usedTokens > 0 ? usedTokens : 0;
  const max = Number.isFinite(maxTokens) && maxTokens > 0 ? maxTokens : 0;
  const enabled = options?.enabled !== false;
  const { softK, hardK } = normalizeContextBudgetK(options?.softK, options?.hardK);
  const softBudgetTokens = softK * 1000;
  const hardBudgetTokens = hardK * 1000;

  const winWarnTokens = max > 0 ? max * 0.6 : 0;
  const winCritTokens = max > 0 ? max * 0.8 : 0;

  const effectiveWarnTokens = enabled
    ? (winWarnTokens > 0 ? Math.min(winWarnTokens, softBudgetTokens) : softBudgetTokens)
    : winWarnTokens;
  const effectiveCritTokens = enabled
    ? (winCritTokens > 0 ? Math.min(winCritTokens, hardBudgetTokens) : hardBudgetTokens)
    : winCritTokens;

  const rawPct = max > 0 ? Math.min(100, (used / max) * 100) : 0;

  let level: ContextThresholdEvaluation['level'] = 'healthy';
  let triggerSource: ContextThresholdEvaluation['triggerSource'] = 'none';

  if (used > 0 && effectiveCritTokens > 0 && used >= effectiveCritTokens) {
    level = 'critical';
    const hitByWin = winCritTokens > 0 && used >= winCritTokens;
    const hitByBudget = enabled && used >= hardBudgetTokens;
    triggerSource = hitByBudget && (!hitByWin || hardBudgetTokens <= winCritTokens)
      ? 'token_budget'
      : 'window_percent';
  } else if (used > 0 && effectiveWarnTokens > 0 && used >= effectiveWarnTokens) {
    level = 'warn';
    const hitByWin = winWarnTokens > 0 && used >= winWarnTokens;
    const hitByBudget = enabled && used >= softBudgetTokens;
    triggerSource = hitByBudget && (!hitByWin || softBudgetTokens <= winWarnTokens)
      ? 'token_budget'
      : 'window_percent';
  }

  const showCompact = level === 'critical';
  const effectivePctForTone =
    level === 'critical'
      ? Math.max(rawPct, 82)
      : level === 'warn'
        ? Math.max(rawPct, 62)
        : rawPct;

  const isLongLoopCacheAmplified = Boolean(
    level === 'critical' &&
      (cacheCtx?.cacheHitRate ?? 0) >= LONG_LOOP_CACHE_HIT_MIN_PCT &&
      (cacheCtx?.totalCacheReadTokens ?? 0) >= LONG_LOOP_CACHE_READ_MIN_TOKENS
  );

  return {
    level,
    showCompact,
    triggerSource,
    effectiveWarnTokens,
    effectiveCritTokens,
    softBudgetTokens,
    hardBudgetTokens,
    effectivePctForTone,
    isLongLoopCacheAmplified
  };
}

export interface LongLoopBurnState {
  lastContextBudgetTier?: string;
  lastBurnMilestoneM?: number;
}

export interface LongLoopBurnWarning {
  kind: 'context_budget' | 'burn_milestone';
  markdown: string;
  summary: string;
  nextContextBudgetTier?: string;
  nextBurnMilestoneM?: number;
  latestContextTokens: number;
  consecutiveHighSteps: number;
  sessionTotalInputTokens: number;
}

const BURN_MILESTONES_M = [30, 80, 150] as const;

function fmtShortTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}K`;
  return String(Math.round(n));
}

/**
 * 0-Token 长循环缓存重读防雪崩检测（供 PreInvocation 钩子只读调用，不注入模型上下文）。
 * 按“高水位连跑档位（hard / heavy）”与“单会话累计输入里程碑（30M / 80M / 150M）”分级去重，避免每轮刷屏。
 */
export function detectLongLoopBurnWarning(
  lines: readonly string[],
  prevState?: LongLoopBurnState,
  options?: ContextBudgetOptions & { truncated?: boolean }
): LongLoopBurnWarning | null {
  if (options?.enabled === false || lines.length === 0) return null;
  const { softK, hardK } = normalizeContextBudgetK(options?.softK, options?.hardK);
  const softTokens = softK * 1000;
  const hardTokens = hardK * 1000;
  const heavyTokens = Math.max(hardTokens + 150_000, 350_000);

  let latestCtx = 0;
  let consecutiveHighSteps = 0;
  let sessionTotalIn = 0;
  let sessionCacheRead = 0;

  for (const line of lines) {
    if (!line || !line.trim()) continue;
    try {
      const rec = JSON.parse(line) as {
        type?: string;
        input_tokens?: number;
        cache_read_tokens?: number;
      };
      const type = String(rec.type ?? '');
      if (type.includes('CHECKPOINT')) {
        // 刚刚完成压缩，清空高水位连跑计数，避免压缩后立刻误报
        consecutiveHighSteps = 0;
        latestCtx = 0;
        continue;
      }
      const inp = typeof rec.input_tokens === 'number' && Number.isFinite(rec.input_tokens) ? Math.max(0, rec.input_tokens) : 0;
      const cache = typeof rec.cache_read_tokens === 'number' && Number.isFinite(rec.cache_read_tokens) ? Math.max(0, rec.cache_read_tokens) : 0;
      const stepCtx = inp + cache;
      if (stepCtx <= 0) continue;

      latestCtx = stepCtx;
      sessionTotalIn += stepCtx;
      sessionCacheRead += cache;
      if (stepCtx >= softTokens) {
        consecutiveHighSteps++;
      } else {
        consecutiveHighSteps = 0;
      }
    } catch {
      // 忽略截断行或损坏行
    }
  }

  // 1. 优先检查高水位连跑红线（即使尾部窗口截断也能精确命中）
  const prevTier = prevState?.lastContextBudgetTier || '';
  const hitHeavy = latestCtx >= heavyTokens && consecutiveHighSteps >= 2;
  const hitHard = latestCtx >= hardTokens && consecutiveHighSteps >= 3;
  const targetTier = hitHeavy ? `heavy_${Math.round(heavyTokens / 1000)}k` : hitHard ? `hard_${hardK}k` : '';

  const alreadyAtOrAboveHeavy = prevTier.startsWith('heavy_');
  if (targetTier && targetTier !== prevTier && !(targetTier.startsWith('hard_') && alreadyAtOrAboveHeavy)) {
    const cachePct = sessionTotalIn > 0 ? Math.round((sessionCacheRead / sessionTotalIn) * 100) : 0;
    const isHeavy = targetTier.startsWith('heavy_');
    const thresholdLabel = isHeavy ? `${Math.round(heavyTokens / 1000)}K` : `${hardK}K`;
    const markdown =
      `⚠️ **Agy Prism 长循环缓存重读预警（0 Token 仅你可见）**\n\n` +
      `当前单步上下文已达 **${fmtShortTokens(latestCtx)}**（已超过 **${thresholdLabel}** 红线，且连续 **${consecutiveHighSteps}** 步处于 ≥${softK}K 高水位未压缩${cachePct >= 75 ? `，缓存重读占比 ${cachePct}%` : ''}）。\n\n` +
      `建议在本阶段完成后直接执行 \`/compact\` 压缩上下文，或点击上下文弹框的「📋 交接（Smart Handoff）」切换新会话，避免后续每步重复放大额度消耗。`;
    return {
      kind: 'context_budget',
      markdown,
      summary: `上下文已达 ${fmtShortTokens(latestCtx)}（超 ${thresholdLabel} 红线连跑 ${consecutiveHighSteps} 步）`,
      nextContextBudgetTier: targetTier,
      nextBurnMilestoneM: prevState?.lastBurnMilestoneM,
      latestContextTokens: latestCtx,
      consecutiveHighSteps,
      sessionTotalInputTokens: sessionTotalIn
    };
  }

  // 2. 其次检查单会话累计输入里程碑（30M / 80M / 150M）
  const prevMilestone = prevState?.lastBurnMilestoneM ?? 0;
  let reachedMilestone = 0;
  for (const m of BURN_MILESTONES_M) {
    if (sessionTotalIn >= m * 1_000_000) reachedMilestone = m;
  }
  if (reachedMilestone > prevMilestone) {
    const cachePct = sessionTotalIn > 0 ? Math.round((sessionCacheRead / sessionTotalIn) * 100) : 0;
    const markdown =
      `⚠️ **Agy Prism 会话累计消耗提醒（0 Token 仅你可见）**\n\n` +
      `当前会话${options?.truncated ? '近期窗口' : ''}累计输入已突破 **${fmtShortTokens(sessionTotalIn)}**（其中缓存重读占 **${cachePct}%**，最新单步上下文 **${fmtShortTokens(latestCtx)}**）。\n\n` +
      `若任务可按阶段切分，建议开启新会话或执行 \`/compact\`，显著延长 5h / 7d 额度续航。`;
    return {
      kind: 'burn_milestone',
      markdown,
      summary: `单会话累计输入突破 ${reachedMilestone}M（缓读 ${cachePct}%）`,
      nextContextBudgetTier: prevTier || undefined,
      nextBurnMilestoneM: reachedMilestone,
      latestContextTokens: latestCtx,
      consecutiveHighSteps,
      sessionTotalInputTokens: sessionTotalIn
    };
  }

  return null;
}
