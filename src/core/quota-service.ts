import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { pickLocaleText } from '../i18n/locale-utils.js';
import type {
  ModelQuotaItem,
  QuotaBucketItem,
  QuotaGroupItem,
  QuotaSnapshot,
  QuotaState
} from '../shared/types.js';
import { callLanguageServerRpc } from './ls-client.js';

interface RawQuotaValueFields {
  remainingFraction?: number;
  remaining_fraction?: number;
  remainingAmount?: number;
  remaining_amount?: number;
  totalAmount?: number;
  total_amount?: number;
  amountUnit?: string;
  unit?: string;
  resetTime?: string;
  window?: string;
}

interface RawUserStatusResponse {
  userStatus?: {
    name?: string;
    email?: string;
    userTier?: { name?: string; id?: string };
    planStatus?: {
      planInfo?: { planName?: string; teamsTier?: string };
      apiKeyMode?: string;
      byokEnabled?: boolean;
    };
    byokEnabled?: boolean;
    hasPersonalApiKey?: boolean;
    personalApiKeyActive?: boolean;
    usePersonalApiKey?: boolean;
    apiKeyMode?: string;
    cascadeModelConfigData?: {
      clientModelConfigs?: Array<{
        label?: string;
        modelId?: string;
        tagTitle?: string;
        modelOrAlias?: { model?: string; alias?: string };
        quotaInfo?: RawQuotaValueFields;
      }>;
    };
  };
}

interface RawQuotaSummaryResponse {
  response?: {
    groups?: Array<{
      displayName?: string;
      description?: string;
      buckets?: Array<RawQuotaValueFields & {
        bucketId?: string;
        displayName?: string;
        description?: string;
      }>;
    }>;
  };
}

interface QuotaSampleRecord {
  bucketId: string;
  resetTime: string;
  tsMs: number;
  remainingPercent: number;
}

const CACHE_TTL_MS = 15_000;
const STALE_THRESHOLD_MS = 180_000;
const DISK_CACHE_MAX_AGE_MS = 24 * 3_600_000;
const MAX_FUTURE_CLOCK_SKEW_MS = 5 * 60_000;
const MAX_SAMPLES = 240;

export interface ResolvedQuotaMetrics {
  remainingFraction: number | null;
  remainingPercent: number | null;
  remainingAmount: number | null;
  totalAmount: number | null;
  amountUnit?: string;
  state: QuotaState;
}

function readFiniteNonNeg(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

/**
 * 解析配额桶余量指标（对齐 CLI v1.5.28–1.5.29）：
 * - 优先使用显式比例 remainingFraction；
 * - 缺失比例但存在计数 remainingAmount 时保留计数语义（有 totalAmount 时推算比例，否则不伪造百分比）；
 * - 两者皆省略时返回 null / 'unknown'（“配额信息暂不可用”），不再按 resetTime 伪造 0% 或 100%。
 */
export function resolveQuotaBucketMetrics(
  raw: RawQuotaValueFields | undefined,
  lowThresholdPct: number
): ResolvedQuotaMetrics {
  const rawFrac = readFiniteNonNeg(raw?.remainingFraction ?? raw?.remaining_fraction);
  const remainingAmount = readFiniteNonNeg(raw?.remainingAmount ?? raw?.remaining_amount);
  const totalAmount = readFiniteNonNeg(raw?.totalAmount ?? raw?.total_amount);
  const unitRaw = typeof raw?.amountUnit === 'string' ? raw.amountUnit : typeof raw?.unit === 'string' ? raw.unit : '';
  const amountUnit = unitRaw.trim() ? unitRaw.trim().slice(0, 32) : undefined;

  if (rawFrac !== null) {
    const frac = Math.max(0, Math.min(1, rawFrac));
    const pct = Number((frac * 100).toFixed(1));
    return {
      remainingFraction: frac,
      remainingPercent: pct,
      remainingAmount,
      totalAmount,
      ...(amountUnit ? { amountUnit } : {}),
      state: classifyFraction(frac, lowThresholdPct)
    };
  }

  if (remainingAmount !== null) {
    if (totalAmount !== null && totalAmount > 0) {
      const frac = Math.max(0, Math.min(1, remainingAmount / totalAmount));
      const pct = Number((frac * 100).toFixed(1));
      return {
        remainingFraction: frac,
        remainingPercent: pct,
        remainingAmount,
        totalAmount,
        ...(amountUnit ? { amountUnit } : {}),
        state: classifyFraction(frac, lowThresholdPct)
      };
    }
    return {
      remainingFraction: null,
      remainingPercent: null,
      remainingAmount,
      totalAmount,
      ...(amountUnit ? { amountUnit } : {}),
      state: remainingAmount <= 0 ? 'exhausted' : 'available'
    };
  }

  return {
    remainingFraction: null,
    remainingPercent: null,
    remainingAmount: null,
    totalAmount,
    ...(amountUnit ? { amountUnit } : {}),
    state: 'unknown'
  };
}

export function quotaStateSeverity(state: QuotaState): number {
  if (state === 'exhausted') return 0;
  if (state === 'low') return 1;
  if (state === 'available') return 2;
  if (state === 'unknown') return 3;
  return 4;
}

export function aggregateQuotaStates(states: readonly QuotaState[]): QuotaState {
  const known = states.filter((s) => s !== 'unknown');
  if (known.includes('exhausted')) return 'exhausted';
  if (known.includes('low')) return 'low';
  if (known.includes('available')) return 'available';
  return 'unknown';
}

export function compareQuotaBucketsForPrimary(a: QuotaBucketItem, b: QuotaBucketItem): number {
  const sevDiff = quotaStateSeverity(a.state) - quotaStateSeverity(b.state);
  if (sevDiff !== 0) return sevDiff;
  const aHasPct = typeof a.remainingPercent === 'number' && Number.isFinite(a.remainingPercent);
  const bHasPct = typeof b.remainingPercent === 'number' && Number.isFinite(b.remainingPercent);
  if (aHasPct !== bHasPct) return aHasPct ? -1 : 1;
  if (aHasPct && bHasPct && a.remainingPercent !== b.remainingPercent) {
    return a.remainingPercent! - b.remainingPercent!;
  }
  const aHasAmt = typeof a.remainingAmount === 'number' && Number.isFinite(a.remainingAmount);
  const bHasAmt = typeof b.remainingAmount === 'number' && Number.isFinite(b.remainingAmount);
  if (aHasAmt !== bHasAmt) return aHasAmt ? -1 : 1;
  if (aHasAmt && bHasAmt && a.remainingAmount !== b.remainingAmount) {
    return a.remainingAmount! - b.remainingAmount!;
  }
  return quotaWindowSortRank(a.window) - quotaWindowSortRank(b.window);
}

function maskEmail(email: string | undefined): string {
  if (!email) return '';
  const [user, domain] = email.split('@');
  if (!user || !domain) return '';
  if (user.length <= 2) return `${user[0] ?? '*'}***@${domain}`;
  return `${user.slice(0, 2)}***@${domain}`;
}

function parseIsoMs(iso: string | undefined): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
}

function classifyFraction(fraction: number | null, lowThresholdPct: number): QuotaState {
  if (fraction === null || !Number.isFinite(fraction)) return 'unknown';
  if (fraction <= 0.0001) return 'exhausted';
  if (fraction * 100 <= lowThresholdPct) return 'low';
  return 'available';
}

const TWELVE_HOURS_MS = 12 * 3_600_000;
const SEVEN_DAYS_MS = 7 * 24 * 3_600_000;

/** 展示用窗口排序权重：先 5 小时窗口，再 7 天周窗口，其余保持原序 */
export function quotaWindowSortRank(windowName: string): number {
  if (windowName === '5h' || /5h|5\s*hour|five/i.test(windowName)) return 0;
  if (windowName === 'weekly' || /week|7d|7\s*day/i.test(windowName)) return 1;
  return 2;
}

/** 兼容 Antigravity v2.39：优先使用结构化 window 与显式文案标识，缺失时按 resetTime 距今时长（>12h 为周窗）兜底判定 */
export function resolveQuotaWindowKind(
  rawWindow: string | undefined,
  resetAtMs: number | null,
  nowMs: number,
  fallbackText = ''
): '5h' | 'weekly' | string {
  const cleaned = String(rawWindow || '').trim();
  if (cleaned && cleaned.toLowerCase() !== 'unknown') {
    if (/^(?:5h|five[_ -]?hour|5\s*hour)/i.test(cleaned)) return '5h';
    if (/^(?:weekly|week|7d|7\s*day|seven[_ -]?day)/i.test(cleaned)) return 'weekly';
    return cleaned;
  }
  // 显式文案标注（如 "Weekly Quota"）优先于 12 小时时长启发式，防止周窗进入最后 12 小时被翻转为 5h
  if (/week|7d|7\s*day/i.test(fallbackText)) return 'weekly';
  if (/5h|5\s*hour/i.test(fallbackText)) return '5h';
  if (resetAtMs !== null && Number.isFinite(resetAtMs) && Number.isFinite(nowMs)) {
    const remainingMs = resetAtMs - nowMs;
    if (remainingMs > TWELVE_HOURS_MS) return 'weekly';
    if (remainingMs > 0) return '5h';
  }
  return 'unknown';
}

/** 计算周限额 7 天匀速参考刻度：剩余周期占比即匀速消耗下预期应保留余量 */
export function computeWeeklyPaceBenchmark(
  windowKind: string,
  remainingPercent: number | null,
  resetAtMs: number | null,
  nowMs: number
): { weeklyPaceExpectedPercent: number | null; weeklyPaceDeltaPercent: number | null } {
  if (
    quotaWindowSortRank(windowKind) !== 1 ||
    remainingPercent === null ||
    resetAtMs === null ||
    !Number.isFinite(resetAtMs) ||
    !Number.isFinite(nowMs) ||
    !Number.isFinite(remainingPercent)
  ) {
    return { weeklyPaceExpectedPercent: null, weeklyPaceDeltaPercent: null };
  }
  const remainingWindowMs = resetAtMs - nowMs;
  if (!Number.isFinite(remainingWindowMs) || remainingWindowMs <= 0 || remainingWindowMs > SEVEN_DAYS_MS * 1.15) {
    return { weeklyPaceExpectedPercent: null, weeklyPaceDeltaPercent: null };
  }
  const clampedPct = Math.max(0, Math.min(100, remainingPercent));
  const ratio = Math.max(0, Math.min(1, remainingWindowMs / SEVEN_DAYS_MS));
  const expected = Number((ratio * 100).toFixed(1));
  const delta = Number((clampedPct - expected).toFixed(1));
  return { weeklyPaceExpectedPercent: expected, weeklyPaceDeltaPercent: delta };
}

/** 细化识别 Google AI Ultra 5x / 20x 档位 */
export function detectUltraTierMultiplier(
  tier?: string,
  planName?: string,
  teamsTier?: string
): '5x' | '20x' | null {
  const joined = [tier || '', planName || '', teamsTier || ''].join(' ').trim();
  if (!joined || !/ultra/i.test(joined)) return null;
  if (/(?:\b20[\s_-]*x\b|ultra[\s_-]*20\b)/i.test(joined)) return '20x';
  if (/(?:\b5[\s_-]*x\b|ultra[\s_-]*5\b)/i.test(joined)) return '5x';
  return null;
}

/** 识别 v2.39+ 个人账号自带 Gemini API Key（BYOK）状态，不读取任何密钥内容 */
export function detectByokActive(userStatus: RawUserStatusResponse['userStatus']): boolean {
  if (!userStatus) return false;
  if (
    userStatus.byokEnabled === true ||
    userStatus.hasPersonalApiKey === true ||
    userStatus.personalApiKeyActive === true ||
    userStatus.usePersonalApiKey === true ||
    userStatus.planStatus?.byokEnabled === true
  ) {
    return true;
  }
  const mode = userStatus.apiKeyMode || userStatus.planStatus?.apiKeyMode || '';
  if (typeof mode === 'string' && /byok|personal|custom|user[_-]?key|gemini[_-]?api/i.test(mode)) {
    return true;
  }
  return false;
}

function hashFingerprintForDisk(fp: string): string {
  const norm = fp.trim();
  return norm ? createHash('sha256').update(norm).digest('hex').slice(0, 16) : '';
}

function filterValidSampleRecords(raw: unknown[]): QuotaSampleRecord[] {
  return raw.filter(
    (item): item is QuotaSampleRecord =>
      Boolean(item && typeof item === 'object') &&
      typeof (item as QuotaSampleRecord).bucketId === 'string' &&
      typeof (item as QuotaSampleRecord).tsMs === 'number' &&
      Number.isFinite((item as QuotaSampleRecord).tsMs) &&
      (item as QuotaSampleRecord).tsMs > 0 &&
      typeof (item as QuotaSampleRecord).remainingPercent === 'number' &&
      Number.isFinite((item as QuotaSampleRecord).remainingPercent)
  );
}

function loadSamples(filePath: string, expectedFpHash = ''): QuotaSampleRecord[] {
  try {
    if (!existsSync(filePath)) return [];
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as unknown;
    if (Array.isArray(parsed)) {
      return filterValidSampleRecords(parsed);
    }
    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { samples?: unknown }).samples)) {
      const envelope = parsed as { fpHash?: unknown; samples: unknown[] };
      const storedFp = typeof envelope.fpHash === 'string' ? envelope.fpHash.trim() : '';
      if (expectedFpHash && storedFp && storedFp !== expectedFpHash) {
        return [];
      }
      return filterValidSampleRecords(envelope.samples);
    }
    return [];
  } catch {
    return [];
  }
}

function saveSamples(dataDir: string, samples: QuotaSampleRecord[], fpHash = ''): void {
  let tmpPath: string | undefined;
  try {
    mkdirSync(dataDir, { recursive: true });
    const filePath = join(dataDir, 'quota-samples.json');
    if (!lstatSync(dataDir).isDirectory() || lstatSync(filePath, { throwIfNoEntry: false })?.isSymbolicLink()) return;
    tmpPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
    const payload = fpHash
      ? { v: 2, fpHash, samples: samples.slice(-MAX_SAMPLES) }
      : samples.slice(-MAX_SAMPLES);
    writeFileSync(tmpPath, JSON.stringify(payload), { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    renameSync(tmpPath, filePath);
  } catch {
    // 采样文件落盘失败不影响主查询流程
  } finally {
    if (tmpPath) { try { unlinkSync(tmpPath); } catch { /* 重命名后临时文件已不存在 */ } }
  }
}

/** 补齐旧版 CLI 缓存缺省字段；按白名单重建，避免恢复账户信息、地址、BYOK 状态或未知字段。 */
function normalizeQuotaCache(raw: unknown, lowThresholdPct = 20, nowMs = Date.now()): QuotaSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Partial<QuotaSnapshot>;
  const validState = value.state === 'available' || value.state === 'low' || value.state === 'exhausted' || value.state === 'unknown';
  const rawGroups = Array.isArray(value.groups) ? value.groups : [];
  const rawModels = Array.isArray(value.models) ? value.models : [];
  if (
    !validState ||
    !Number.isFinite(value.fetchedAtMs) ||
    value.fetchedAtMs! <= 0 ||
    nowMs - value.fetchedAtMs! > DISK_CACHE_MAX_AGE_MS ||
    value.fetchedAtMs! - nowMs > MAX_FUTURE_CLOCK_SKEW_MS ||
    (rawGroups.length === 0 && rawModels.length === 0)
  ) {
    return null;
  }
  const finite = (n: unknown): number | null => typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
  const text = (s: unknown, fallback = ''): string => typeof s === 'string' ? s.slice(0, 256) : fallback;
  const groups: QuotaGroupItem[] = [];
  for (const [idx, group] of rawGroups.entries()) {
    if (!group || typeof group !== 'object' || !Array.isArray(group.buckets)) return null;
    if (group.buckets.length === 0) continue;
    const buckets: QuotaBucketItem[] = [];
    for (const [bIdx, bucket] of group.buckets.entries()) {
      if (!bucket || typeof bucket !== 'object') return null;
      const rawPct = bucket.remainingPercent;
      if (rawPct !== undefined && rawPct !== null) {
        if (typeof rawPct !== 'number' || !Number.isFinite(rawPct) || rawPct < 0 || rawPct > 100) return null;
      }
      const rawAmt = bucket.remainingAmount;
      if (rawAmt !== undefined && rawAmt !== null) {
        if (typeof rawAmt !== 'number' || !Number.isFinite(rawAmt) || rawAmt < 0) return null;
      }
      const remainingPercent = typeof rawPct === 'number' ? rawPct : null;
      const remainingAmount = typeof rawAmt === 'number' ? rawAmt : null;
      const totalAmount = finite(bucket.totalAmount);
      const amountUnit = text(bucket.amountUnit).trim().slice(0, 32) || undefined;
      const resetAtMs = finite(bucket.resetAtMs);
      const fraction =
        remainingPercent !== null
          ? Math.max(0, Math.min(1, remainingPercent / 100))
          : remainingAmount !== null && totalAmount !== null && totalAmount > 0
            ? Math.max(0, Math.min(1, remainingAmount / totalAmount))
            : null;
      const effectivePct = fraction !== null ? Number((fraction * 100).toFixed(1)) : null;
      const bucketState: QuotaState =
        fraction !== null
          ? classifyFraction(fraction, lowThresholdPct)
          : remainingAmount !== null
            ? (remainingAmount <= 0 ? 'exhausted' : 'available')
            : 'unknown';
      const displayName = text(bucket.displayName, text(bucket.window, 'unknown'));
      const resolvedWindow = resolveQuotaWindowKind(text(bucket.window, 'unknown'), resetAtMs, nowMs, displayName);
      const { weeklyPaceExpectedPercent, weeklyPaceDeltaPercent } = computeWeeklyPaceBenchmark(
        resolvedWindow,
        effectivePct,
        resetAtMs,
        nowMs
      );
      buckets.push({
        bucketId: text(bucket.bucketId, `group-${idx}-bucket-${bIdx}`),
        displayName, description: '',
        window: resolvedWindow, remainingPercent: effectivePct, remainingFraction: fraction,
        ...(remainingAmount !== null ? { remainingAmount } : {}),
        ...(totalAmount !== null ? { totalAmount } : {}),
        ...(amountUnit ? { amountUnit } : {}),
        resetAtMs, resetTime: resetAtMs !== null && resetAtMs <= 8.64e15 ? new Date(resetAtMs).toISOString() : null,
        pacePercentPerHour: finite(bucket.pacePercentPerHour), etaExhaustedMs: finite(bucket.etaExhaustedMs),
        weeklyPaceExpectedPercent, weeklyPaceDeltaPercent,
        state: bucketState
      });
    }
    const primaryBucket = [...buckets].sort(compareQuotaBucketsForPrimary)[0];
    groups.push({ groupId: text(group.groupId, `group-${idx}`), displayName: text(group.displayName),
      description: '', buckets, primaryBucket, state: aggregateQuotaStates(buckets.map((b) => b.state)) });
  }
  const models: ModelQuotaItem[] = rawModels.filter((m) => m && typeof m === 'object').map((model) => {
    const remainingPercent = finite(model.remainingPercent);
    const remainingAmount = finite(model.remainingAmount);
    const totalAmount = finite(model.totalAmount);
    const amountUnit = text(model.amountUnit).trim().slice(0, 32) || undefined;
    const resetAtMs = finite(model.resetAtMs);
    const fraction =
      remainingPercent !== null
        ? Math.min(1, remainingPercent / 100)
        : remainingAmount !== null && totalAmount !== null && totalAmount > 0
          ? Math.min(1, remainingAmount / totalAmount)
          : null;
    const modelState: QuotaState =
      fraction !== null
        ? classifyFraction(fraction, lowThresholdPct)
        : remainingAmount !== null
          ? (remainingAmount <= 0 ? 'exhausted' : 'available')
          : 'unknown';
    return { modelId: text(model.modelId), label: text(model.label), tagTitle: text(model.tagTitle),
      remainingPercent: fraction === null ? null : Number((fraction * 100).toFixed(1)), remainingFraction: fraction,
      ...(remainingAmount !== null ? { remainingAmount } : {}),
      ...(totalAmount !== null ? { totalAmount } : {}),
      ...(amountUnit ? { amountUnit } : {}),
      resetAtMs,
      resetTime: resetAtMs !== null && resetAtMs <= 8.64e15 ? new Date(resetAtMs).toISOString() : null,
      state: modelState };
  });
  if (groups.length === 0 && models.length === 0) return null;
  let recomputedState: QuotaState = aggregateQuotaStates(groups.map((g) => g.state));
  if (recomputedState === 'unknown' && models.length > 0) {
    recomputedState = aggregateQuotaStates(models.map((m) => m.state));
  }
  return {
    fetchedAtMs: value.fetchedAtMs!, state: recomputedState,
    source: value.source === 'env' || value.source === 'daemon_file' ? value.source : 'unavailable',
    lsVersion: text(value.lsVersion, 'unknown'), endpointHost: '',
    // 冷启动磁盘缓存绝不还原旧账号的 BYOK / Ultra 套餐标记，防止切换账号或切离个人套餐后误闪现旧标签
    account: { name: '', emailMasked: '', tier: '', planName: '', ultraMultiplier: null, byokActive: false },
    groups, models, nextResetAtMs: finite(value.nextResetAtMs)
      ?? groups.flatMap((g) => g.buckets).map((b) => b.resetAtMs).filter((n): n is number => n !== null).sort((a, b) => a - b)[0] ?? null
  };
}

function clearLatestQuotaCache(dataDir: string): void {
  try {
    const filePath = join(dataDir, 'quota-latest.json');
    if (lstatSync(filePath, { throwIfNoEntry: false })?.isFile()) {
      unlinkSync(filePath);
    }
  } catch {
    // 清理缓存失败不影响主流程
  }
}

function clearQuotaSamplesCache(dataDir: string): void {
  try {
    const filePath = join(dataDir, 'quota-samples.json');
    if (lstatSync(filePath, { throwIfNoEntry: false })?.isFile()) {
      unlinkSync(filePath);
    }
  } catch {
    // 清理采样缓存失败不影响主流程
  }
}

function hashEmailForFingerprint(email: string | undefined): string {
  const normalized = (email || '').trim().toLowerCase();
  if (!normalized) return '';
  return createHash('sha256').update(normalized).digest('hex').slice(0, 16);
}

function buildAccountFingerprint(snap: QuotaSnapshot, rawEmail?: string): string {
  const acc = snap.account;
  if (!acc) return '';
  const emailKey = hashEmailForFingerprint(rawEmail) || acc.emailMasked || acc.name || '';
  const parts = [
    emailKey,
    acc.tier || '',
    acc.planName || '',
    acc.ultraMultiplier || '',
    acc.byokActive ? 'byok' : ''
  ];
  return parts.some(Boolean) ? parts.join('|') : '';
}

function buildLiveAccountFingerprint(userStatus: RawUserStatusResponse['userStatus']): string {
  if (!userStatus) return '';
  const tier = userStatus.userTier?.name || userStatus.userTier?.id || '';
  const planName = userStatus.planStatus?.planInfo?.planName || '';
  const ultra = detectUltraTierMultiplier(tier, planName, userStatus.planStatus?.planInfo?.teamsTier) || '';
  const byok = detectByokActive(userStatus) ? 'byok' : '';
  const emailKey = hashEmailForFingerprint(userStatus.email) || (userStatus.name || '').trim();
  const parts = [emailKey, tier, planName, ultra, byok];
  return parts.some(Boolean) ? parts.join('|') : '';
}

function loadLatestQuotaCache(dataDir: string, lowThresholdPct: number): QuotaSnapshot | null {
  try {
    const filePath = join(dataDir, 'quota-latest.json');
    const info = lstatSync(filePath);
    if (!info.isFile() || info.size > 1024 * 1024) return null;
    const normalized = normalizeQuotaCache(JSON.parse(readFileSync(filePath, 'utf8')), lowThresholdPct);
    if (!normalized) clearLatestQuotaCache(dataDir);
    return normalized;
  } catch {
    return null;
  }
}

/** 原子写入完整脱敏快照，保留 CLI 已有字段，同时支持下次启动的 SWR 首屏。 */
function saveLatestQuotaCache(dataDir: string, snap: QuotaSnapshot): void {
  let tmpPath: string | undefined;
  try {
    mkdirSync(dataDir, { recursive: true });
    const filePath = join(dataDir, 'quota-latest.json');
    if (!lstatSync(dataDir).isDirectory() || lstatSync(filePath, { throwIfNoEntry: false })?.isSymbolicLink()) return;
    const compact = normalizeQuotaCache({ ...snap, state: 'available' });
    if (!compact) {
      clearLatestQuotaCache(dataDir);
      return;
    }
    compact.state = snap.state;
    tmpPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
    writeFileSync(tmpPath, JSON.stringify(compact), { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    renameSync(tmpPath, filePath);
  } catch {
    // 缓存落盘失败不影响主流程
  } finally {
    if (tmpPath) { try { unlinkSync(tmpPath); } catch { /* 重命名后临时文件已不存在。 */ } }
  }
}

function computePaceAndEta(
  samples: QuotaSampleRecord[],
  bucketId: string,
  resetTime: string | null,
  currentPct: number | null,
  nowMs: number
): { pacePercentPerHour: number | null; etaExhaustedMs: number | null } {
  if (!resetTime || currentPct === null || !Number.isFinite(currentPct)) return { pacePercentPerHour: null, etaExhaustedMs: null };
  const matching = samples
    .filter((s) => s.bucketId === bucketId && s.resetTime === resetTime && nowMs - s.tsMs >= 60_000)
    .sort((a, b) => a.tsMs - b.tsMs);

  if (matching.length === 0) return { pacePercentPerHour: null, etaExhaustedMs: null };
  // 取最早处于同一重置周期、且有真实消耗的基线点
  const baseline = matching[0];
  const deltaPct = baseline.remainingPercent - currentPct;
  const elapsedHours = (nowMs - baseline.tsMs) / 3_600_000;
  if (deltaPct <= 0.05 || elapsedHours <= 0.02) {
    return { pacePercentPerHour: null, etaExhaustedMs: null };
  }

  const pace = Number((deltaPct / elapsedHours).toFixed(2));
  const etaHours = currentPct > 0 && pace > 0 ? currentPct / pace : 0;
  const etaExhaustedMs = etaHours > 0 && etaHours < 168 ? Math.round(nowMs + etaHours * 3_600_000) : null;
  return { pacePercentPerHour: pace, etaExhaustedMs };
}

export class QuotaService {
  private lastSnapshot: QuotaSnapshot | null = null;
  private inFlight: Promise<QuotaSnapshot> | null = null;
  private inFlightBackground = false;
  private refreshSeq = 0;
  private diskSnapshotReusable = false;
  private cachedSamples: QuotaSampleRecord[] | null = null;
  private lastAccountFingerprint = '';
  private readonly pendingFingerprintBySeq = new Map<number, string>();
  private readonly onAccountChanged?: () => void;
  private readonly rpcCaller: typeof callLanguageServerRpc;

  constructor(
    private readonly dataDir: string,
    options?: { onAccountChanged?: () => void; rpcCaller?: typeof callLanguageServerRpc }
  ) {
    this.onAccountChanged = options?.onAccountChanged;
    this.rpcCaller = options?.rpcCaller ?? callLanguageServerRpc;
  }

  /** 外部或账号登出/切换时显式清空配额缓存与采样状态，并阻断历史在途刷新回写 */
  clearCache(): void {
    this.refreshSeq += 1;
    this.inFlight = null;
    this.inFlightBackground = false;
    this.pendingFingerprintBySeq.clear();
    this.lastSnapshot = null;
    this.diskSnapshotReusable = false;
    this.lastAccountFingerprint = '';
    this.cachedSamples = [];
    clearLatestQuotaCache(this.dataDir);
    clearQuotaSamplesCache(this.dataDir);
  }

  async getQuota(options?: { forceRefresh?: boolean; lowThresholdPercent?: number; locale?: string }): Promise<QuotaSnapshot> {
    const force = Boolean(options?.forceRefresh);
    const lowThreshold = options?.lowThresholdPercent ?? 20;
    const nowMs = Date.now();

    if (!force && this.lastSnapshot === null) {
      const cached = loadLatestQuotaCache(this.dataDir, lowThreshold);
      if (cached) {
        this.lastSnapshot = cached;
        this.diskSnapshotReusable = true;
        void this.refresh(lowThreshold, true, options?.locale, false).catch(() => {});
        return cached;
      }
    }
    // 前台强刷进行中时，常规非强刷请求直接复等该前台强刷，避免用 15s 旧缓存抢跑并令下游丢弃刚拉回的新配额。
    if (!force && this.inFlight && !this.inFlightBackground) return this.inFlight;
    // 后台刷新期间并发首屏复用盘快照；强刷始终发起或等待前台真实 RPC。
    if (!force && this.diskSnapshotReusable && this.lastSnapshot && this.inFlight) return this.lastSnapshot;
    if (
      !force &&
      this.lastSnapshot &&
      nowMs >= this.lastSnapshot.fetchedAtMs &&
      nowMs - this.lastSnapshot.fetchedAtMs < CACHE_TTL_MS
    ) {
      return this.lastSnapshot;
    }

    return this.refresh(lowThreshold, false, options?.locale, force);
  }

  private refresh(lowThreshold: number, background = false, locale?: string, force = false): Promise<QuotaSnapshot> {
    if (this.inFlight && !(force && this.inFlightBackground)) return this.inFlight;

    const seq = ++this.refreshSeq;
    this.inFlightBackground = background;
    const task = this.fetchFresh(lowThreshold, background, locale, seq)
      .then((snap) => {
        const liveFp = this.pendingFingerprintBySeq.get(seq);
        this.pendingFingerprintBySeq.delete(seq);
        if (seq !== this.refreshSeq) return snap;
        // 鉴权失败（401/403，多见于登出或切换账号）必须立刻清空旧账号内存与磁盘缓存，绝不残留旧池/旧 BYOK 状态
        if (snap.state === 'no_permission') {
          const hadAccount = Boolean(this.lastAccountFingerprint || this.lastSnapshot);
          this.clearCache();
          if (hadAccount) {
            try { this.onAccountChanged?.(); } catch { /* 忽略通知回调异常 */ }
          }
          return snap;
        }
        const hasQuotaData = snap.groups.length > 0 || snap.models.length > 0 || Boolean(snap.account?.byokActive);
        const nextFingerprint = liveFp || buildAccountFingerprint(snap);
        const accountChanged = Boolean(
          this.lastAccountFingerprint && nextFingerprint && nextFingerprint !== this.lastAccountFingerprint
        );
        // 仅成功数据态（或已确认切换至有效新账号的 200 OK 空配额池态）写入内存与磁盘缓存；
        // 网络/LS 瞬断时只要未切号且存在历史可用快照才平滑降级返回 stale，绝不把旧账号快照泄漏给新账号。
        if (snap.state !== 'error' && (snap.state !== 'unknown' || hasQuotaData || accountChanged)) {
          if (accountChanged) {
            // 检测到账号、套餐档位或 BYOK 模式切换：立刻隔离内存与磁盘采样并通知下游清理常驻会话
            this.cachedSamples = [];
            clearQuotaSamplesCache(this.dataDir);
            clearLatestQuotaCache(this.dataDir);
            try { this.onAccountChanged?.(); } catch { /* 忽略通知回调异常 */ }
          }
          if (nextFingerprint) this.lastAccountFingerprint = nextFingerprint;
          this.lastSnapshot = snap;
          if (snap.groups.length > 0 || snap.models.length > 0) {
            saveLatestQuotaCache(this.dataDir, snap);
          } else {
            clearLatestQuotaCache(this.dataDir);
          }
        } else if (this.lastSnapshot) {
          this.lastSnapshot = { ...this.lastSnapshot, state: 'stale', errorMessage: snap.errorMessage };
          return this.lastSnapshot;
        }
        return snap;
      })
      .finally(() => {
        this.pendingFingerprintBySeq.delete(seq);
        if (this.inFlight === task) {
          this.inFlight = null;
          this.inFlightBackground = false;
          this.diskSnapshotReusable = false;
        }
      });

    this.inFlight = task;
    return task;
  }

  private async fetchFresh(lowThresholdPct: number, background = false, locale?: string, seq?: number): Promise<QuotaSnapshot> {
    const nowMs = Date.now();
    const [statusRes, summaryRes] = await Promise.all([
      this.rpcCaller<RawUserStatusResponse>('GetUserStatus', {}, { background }),
      this.rpcCaller<RawQuotaSummaryResponse>('RetrieveUserQuotaSummary', {}, { background })
    ]);

    const endpoint = summaryRes.endpoint || statusRes.endpoint;
    const authFailed =
      statusRes.status === 401 ||
      statusRes.status === 403 ||
      summaryRes.status === 401 ||
      summaryRes.status === 403;

    if (authFailed || (!statusRes.ok && !summaryRes.ok)) {
      return {
        fetchedAtMs: nowMs,
        source: endpoint ? endpoint.source : 'unavailable',
        lsVersion: endpoint?.lsVersion || 'unknown',
        endpointHost: endpoint?.endpointHost || '',
        state: authFailed ? 'no_permission' : 'error',
        errorMessage: summaryRes.error || statusRes.error || pickLocaleText(locale, '无法连接本机 Language Server', 'Unable to connect to local Language Server'),
        account: { name: '', emailMasked: '', tier: '', planName: '' },
        groups: [],
        models: [],
        nextResetAtMs: null
      };
    }

    const userStatus = statusRes.data?.userStatus;
    const liveFingerprint = buildLiveAccountFingerprint(userStatus);
    const isCurrentSeq = seq === undefined || seq === this.refreshSeq;
    if (seq !== undefined && liveFingerprint) {
      this.pendingFingerprintBySeq.set(seq, liveFingerprint);
    }
    const accountSwitchedBeforePace = Boolean(
      isCurrentSeq &&
      this.lastAccountFingerprint &&
      liveFingerprint &&
      liveFingerprint !== this.lastAccountFingerprint
    );
    if (accountSwitchedBeforePace) {
      // 在计算燃烧率之前先隔离旧账号采样，避免新账号首轮快照混入旧账号 pace/ETA 并写回磁盘
      this.cachedSamples = [];
      clearQuotaSamplesCache(this.dataDir);
    }
    const rawModels = userStatus?.cascadeModelConfigData?.clientModelConfigs ?? [];
    const models: ModelQuotaItem[] = rawModels.map((m) => {
      const resetTime = m.quotaInfo?.resetTime ?? null;
      const resetAtMs = parseIsoMs(resetTime ?? undefined);
      const metrics = resolveQuotaBucketMetrics(m.quotaInfo, lowThresholdPct);
      return {
        modelId: m.modelId || m.modelOrAlias?.model || m.label || 'unknown',
        label: m.label || m.modelId || 'Unknown Model',
        tagTitle: m.tagTitle || '',
        remainingFraction: metrics.remainingFraction,
        remainingPercent: metrics.remainingPercent,
        ...(metrics.remainingAmount !== null ? { remainingAmount: metrics.remainingAmount } : {}),
        ...(metrics.totalAmount !== null ? { totalAmount: metrics.totalAmount } : {}),
        ...(metrics.amountUnit ? { amountUnit: metrics.amountUnit } : {}),
        resetTime,
        resetAtMs,
        state: metrics.state
      };
    });

    // 读取并更新采样历史用于 pace 计算（常驻进程复用内存缓存避免每轮同步读盘；已过期的并发请求不污染内存/磁盘；跨重启切号通过非 PII 指纹哈希隔离）
    const samplesPath = join(this.dataDir, 'quota-samples.json');
    const liveFpHash = hashFingerprintForDisk(liveFingerprint);
    if (isCurrentSeq && this.cachedSamples === null) this.cachedSamples = loadSamples(samplesPath, liveFpHash);
    const samples = isCurrentSeq && this.cachedSamples ? this.cachedSamples : [];
    let samplesDirty = false;

    const rawGroups = summaryRes.data?.response?.groups ?? [];
    let nextResetAtMs: number | null = null;

    const groups: QuotaGroupItem[] = rawGroups.map((g, idx) => {
      const buckets: QuotaBucketItem[] = (g.buckets ?? []).map((b, bIdx) => {
        const bucketId = b.bucketId || `group-${idx}-bucket-${bIdx}`;
        const resetTime = b.resetTime ?? null;
        const resetAtMs = parseIsoMs(resetTime ?? undefined);
        const metrics = resolveQuotaBucketMetrics(b, lowThresholdPct);
        const frac = metrics.remainingFraction;
        const pct = metrics.remainingPercent;

        if (resetAtMs && resetAtMs > nowMs) {
          if (nextResetAtMs === null || resetAtMs < nextResetAtMs) {
            nextResetAtMs = resetAtMs;
          }
        }

        const { pacePercentPerHour, etaExhaustedMs } = computePaceAndEta(
          samples,
          bucketId,
          resetTime,
          pct,
          nowMs
        );

        // 仅在存在有效百分比且余量变化或间隔满 5 分钟时记录一次轻量采样
        if (resetTime && pct !== null) {
          let prev: QuotaSampleRecord | undefined;
          for (let i = samples.length - 1; i >= 0; i--) {
            if (samples[i].bucketId === bucketId && samples[i].resetTime === resetTime) {
              prev = samples[i];
              break;
            }
          }
          if (!prev || Math.abs(prev.remainingPercent - pct) >= 0.1 || nowMs - prev.tsMs >= 300_000) {
            samples.push({ bucketId, resetTime, tsMs: nowMs, remainingPercent: pct });
            if (samples.length > MAX_SAMPLES) samples.splice(0, samples.length - MAX_SAMPLES);
            samplesDirty = true;
          }
        }

        const resolvedWindow = resolveQuotaWindowKind(b.window, resetAtMs, nowMs, `${b.displayName || ''} ${b.description || ''}`);
        const { weeklyPaceExpectedPercent, weeklyPaceDeltaPercent } = computeWeeklyPaceBenchmark(
          resolvedWindow,
          pct,
          resetAtMs,
          nowMs
        );

        return {
          bucketId,
          displayName: b.displayName || bucketId,
          description: b.description || '',
          window: resolvedWindow,
          remainingFraction: frac,
          remainingPercent: pct,
          ...(metrics.remainingAmount !== null ? { remainingAmount: metrics.remainingAmount } : {}),
          ...(metrics.totalAmount !== null ? { totalAmount: metrics.totalAmount } : {}),
          ...(metrics.amountUnit ? { amountUnit: metrics.amountUnit } : {}),
          resetTime,
          resetAtMs,
          pacePercentPerHour,
          etaExhaustedMs,
          weeklyPaceExpectedPercent,
          weeklyPaceDeltaPercent,
          state: metrics.state
        };
      });

      // 统一展示顺序：先 5 小时窗口，再 7 天周窗口
      buckets.sort((a, b) => quotaWindowSortRank(a.window) - quotaWindowSortRank(b.window));

      // 优先选择最紧缩窗口（已知百分比最低优先，其次计数余量最低，同余量优先 5h）
      const sorted = [...buckets].sort(compareQuotaBucketsForPrimary);
      const primaryBucket = sorted[0] ?? null;

      return {
        groupId: `group-${idx}`,
        displayName: g.displayName || `Model Pool ${idx + 1}`,
        description: g.description || '',
        buckets,
        primaryBucket,
        state: aggregateQuotaStates(buckets.map((b) => b.state))
      };
    });

    if (samplesDirty && (seq === undefined || seq === this.refreshSeq)) {
      saveSamples(this.dataDir, samples, liveFpHash);
    }

    // 计算整体状态（与 normalizeQuotaCache 保持严格 round-trip 一致）
    let overallState: QuotaState = aggregateQuotaStates(groups.map((g) => g.state));
    if (overallState === 'unknown' && models.length > 0) {
      overallState = aggregateQuotaStates(models.map((m) => m.state));
    }

    return {
      fetchedAtMs: nowMs,
      source: endpoint ? endpoint.source : 'unavailable',
      lsVersion: endpoint?.lsVersion || 'unknown',
      endpointHost: endpoint?.endpointHost || '',
      state: overallState,
      account: {
        name: userStatus?.name || '',
        emailMasked: maskEmail(userStatus?.email),
        tier: userStatus?.userTier?.name || userStatus?.userTier?.id || '',
        planName: userStatus?.planStatus?.planInfo?.planName || '',
        ultraMultiplier: detectUltraTierMultiplier(
          userStatus?.userTier?.name || userStatus?.userTier?.id,
          userStatus?.planStatus?.planInfo?.planName,
          userStatus?.planStatus?.planInfo?.teamsTier
        ),
        byokActive: detectByokActive(userStatus)
      },
      groups,
      models,
      nextResetAtMs
    };
  }
}
