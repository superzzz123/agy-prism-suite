// 临界上下文自动 /compact 守卫（默认关闭，严格遵守空闲态门控、单会话冷却窗与零草稿覆盖安全铁律）

export interface ContextGuardOptions {
  enabled: boolean;
  /** 自动触发压缩的上下文占用阈值百分比（80..95，默认 85） */
  thresholdPercent: number;
  /** 单会话冷却窗毫秒数（默认 10 分钟，防止重复自动压缩循环） */
  cooldownMs?: number;
}

export interface ContextGuardSnapshot {
  conversationId: string;
  usagePercent: number;
  isRunning: boolean;
  compactingInProgress: boolean;
  hasUnsentDraft?: boolean;
  nowMs?: number;
}

export type ContextGuardDecision =
  | 'disabled'
  | 'no_conversation'
  | 'busy'
  | 'has_draft'
  | 'below_threshold'
  | 'cooldown'
  | 'trigger';

/**
 * 临界上下文自动 `/compact` 守卫：
 * 仅在用户显式启用、当前会话空闲、无未发送草稿、水位达到阈值且冷却窗已过时发出触发信号。
 * @author wangrong
 */
export class ContextAutoCompactGuard {
  private enabled: boolean;
  private thresholdPercent: number;
  private readonly cooldownMs: number;
  private readonly lastTriggerByCid = new Map<string, number>();

  constructor(opts: ContextGuardOptions) {
    this.enabled = Boolean(opts.enabled);
    this.thresholdPercent = ContextAutoCompactGuard.clampThreshold(opts.thresholdPercent);
    this.cooldownMs = Math.max(60_000, opts.cooldownMs ?? 10 * 60_000);
  }

  public static clampThreshold(val: number): number {
    if (!Number.isFinite(val)) return 85;
    return Math.max(80, Math.min(95, Math.round(val)));
  }

  public updateOptions(patch: Partial<ContextGuardOptions>): void {
    if (patch.enabled !== undefined) this.enabled = Boolean(patch.enabled);
    if (patch.thresholdPercent !== undefined) {
      this.thresholdPercent = ContextAutoCompactGuard.clampThreshold(patch.thresholdPercent);
    }
  }

  public evaluate(snap: ContextGuardSnapshot): ContextGuardDecision {
    if (!this.enabled) return 'disabled';
    const cid = snap.conversationId?.trim() || '';
    if (!cid) return 'no_conversation';
    if (snap.isRunning || snap.compactingInProgress) return 'busy';
    if (snap.hasUnsentDraft) return 'has_draft';
    if (!Number.isFinite(snap.usagePercent) || snap.usagePercent < this.thresholdPercent) {
      return 'below_threshold';
    }
    const now = snap.nowMs ?? Date.now();
    const last = this.lastTriggerByCid.get(cid) ?? 0;
    if (last > 0 && now - last < this.cooldownMs) {
      return 'cooldown';
    }
    this.lastTriggerByCid.set(cid, now);
    if (this.lastTriggerByCid.size > 64) {
      const oldest = this.lastTriggerByCid.keys().next().value;
      if (oldest) this.lastTriggerByCid.delete(oldest);
    }
    return 'trigger';
  }

  public clearCooldown(conversationId?: string): void {
    if (conversationId) this.lastTriggerByCid.delete(conversationId);
    else this.lastTriggerByCid.clear();
  }
}

const MIN_OBSERVED_CEILING_TOKENS = 120_000;
const MIN_OBSERVED_CEILING_RATIO_OF_MAX = 0.35;

function clampPercent(pct: number): number {
  if (!Number.isFinite(pct)) return 0;
  return Math.max(0, Math.min(100, pct));
}

/**
 * 对齐 CLI v1.5.30 自动压缩上限口径：
 * - 若启用 contextXray 且实测压缩上限 `observedCeilingTokens` 达到合理自动压缩下限护栏（>= max(120K, contextMaxTokens * 0.35)），
 *   取原始窗口占比与压缩上限占比的较大值驱动预警与守卫，并 clamp 至 [0, 100]；
 * - 该下限护栏防止单次低位手动 `/compact` 把 1M 窗口误判为 60K–100K 自动压缩线，避免自动早压正反馈循环。
 */
export function resolveEffectiveContextUsagePercent(
  session: { contextUsagePercent?: number | null; contextMaxTokens?: number | null } | null | undefined,
  contextXray?: { ceilingSource?: string; observedCeilingTokens?: number; usagePercent?: number } | null,
  options?: { contextXrayEnabled?: boolean }
): number {
  const rawPct =
    typeof session?.contextUsagePercent === 'number' && Number.isFinite(session.contextUsagePercent)
      ? clampPercent(session.contextUsagePercent)
      : 0;
  if (options?.contextXrayEnabled === false) return rawPct;
  if (
    contextXray &&
    contextXray.ceilingSource === 'observed_median' &&
    typeof contextXray.observedCeilingTokens === 'number' &&
    Number.isFinite(contextXray.observedCeilingTokens) &&
    contextXray.observedCeilingTokens > 0 &&
    typeof contextXray.usagePercent === 'number' &&
    Number.isFinite(contextXray.usagePercent)
  ) {
    const maxTokens =
      typeof session?.contextMaxTokens === 'number' && Number.isFinite(session.contextMaxTokens) && session.contextMaxTokens > 0
        ? session.contextMaxTokens
        : 0;
    const minValidCeiling = Math.max(MIN_OBSERVED_CEILING_TOKENS, maxTokens * MIN_OBSERVED_CEILING_RATIO_OF_MAX);
    if (contextXray.observedCeilingTokens >= minValidCeiling) {
      return clampPercent(Math.max(rawPct, contextXray.usagePercent));
    }
  }
  return rawPct;
}
