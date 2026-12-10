import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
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

interface RawUserStatusResponse {
  userStatus?: {
    name?: string;
    email?: string;
    userTier?: { name?: string; id?: string };
    planStatus?: { planInfo?: { planName?: string; teamsTier?: string } };
    byokEnabled?: boolean;
    hasPersonalApiKey?: boolean;
    apiKeyMode?: string;
    cascadeModelConfigData?: {
      clientModelConfigs?: Array<{
        label?: string;
        modelId?: string;
        tagTitle?: string;
        modelOrAlias?: { model?: string; alias?: string };
        quotaInfo?: {
          remainingFraction?: number;
          resetTime?: string;
          window?: string;
        };
      }>;
    };
  };
}

interface RawQuotaSummaryResponse {
  response?: {
    groups?: Array<{
      displayName?: string;
      description?: string;
      buckets?: Array<{
        bucketId?: string;
        displayName?: string;
        description?: string;
        window?: string;
        remainingFraction?: number;
        resetTime?: string;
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
const MAX_SAMPLES = 240;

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
  remainingPercent: number,
  resetAtMs: number | null,
  nowMs: number
): { weeklyPaceExpectedPercent: number | null; weeklyPaceDeltaPercent: number | null } {
  if (
    quotaWindowSortRank(windowKind) !== 1 ||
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
  if (userStatus.byokEnabled === true || userStatus.hasPersonalApiKey === true) return true;
  if (typeof userStatus.apiKeyMode === 'string' && /byok|personal|custom|user[_-]?key/i.test(userStatus.apiKeyMode)) {
    return true;
  }
  return false;
}

function loadSamples(filePath: string): QuotaSampleRecord[] {
  try {
    if (!existsSync(filePath)) return [];
    const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is QuotaSampleRecord =>
        Boolean(item && typeof item === 'object') &&
        typeof item.bucketId === 'string' &&
        typeof item.tsMs === 'number' &&
        Number.isFinite(item.tsMs) &&
        item.tsMs > 0 &&
        typeof item.remainingPercent === 'number' &&
        Number.isFinite(item.remainingPercent)
    );
  } catch {
    return [];
  }
}

function saveSamples(dataDir: string, samples: QuotaSampleRecord[]): void {
  let tmpPath: string | undefined;
  try {
    mkdirSync(dataDir, { recursive: true });
    const filePath = join(dataDir, 'quota-samples.json');
    if (!lstatSync(dataDir).isDirectory() || lstatSync(filePath, { throwIfNoEntry: false })?.isSymbolicLink()) return;
    tmpPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
    writeFileSync(tmpPath, JSON.stringify(samples.slice(-MAX_SAMPLES)), { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    renameSync(tmpPath, filePath);
  } catch {
    // 采样文件落盘失败不影响主查询流程
  } finally {
    if (tmpPath) { try { unlinkSync(tmpPath); } catch { /* 重命名后临时文件已不存在 */ } }
  }
}

/** 补齐旧版 CLI 缓存缺省字段；按白名单重建，避免恢复账户信息、地址或未知字段。 */
function normalizeQuotaCache(raw: unknown, lowThresholdPct = 20): QuotaSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Partial<QuotaSnapshot>;
  const validState = value.state === 'available' || value.state === 'low' || value.state === 'exhausted';
  const rawGroups = Array.isArray(value.groups) ? value.groups : [];
  const rawModels = Array.isArray(value.models) ? value.models : [];
  if (!validState || !Number.isFinite(value.fetchedAtMs) || value.fetchedAtMs! <= 0
    || (rawGroups.length === 0 && rawModels.length === 0)) return null;
  const finite = (n: unknown): number | null => typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
  const text = (s: unknown, fallback = ''): string => typeof s === 'string' ? s.slice(0, 256) : fallback;
  const groups: QuotaGroupItem[] = [];
  for (const [idx, group] of rawGroups.entries()) {
    if (!group || !Array.isArray(group.buckets) || group.buckets.length === 0) return null;
    const buckets: QuotaBucketItem[] = [];
    for (const [bIdx, bucket] of group.buckets.entries()) {
      if (!bucket || finite(bucket.remainingPercent) === null || bucket.remainingPercent > 100) return null;
      const resetAtMs = finite(bucket.resetAtMs);
      const fraction = bucket.remainingPercent / 100;
      const displayName = text(bucket.displayName, text(bucket.window, 'unknown'));
      const resolvedWindow = resolveQuotaWindowKind(text(bucket.window, 'unknown'), resetAtMs, Date.now(), displayName);
      const { weeklyPaceExpectedPercent, weeklyPaceDeltaPercent } = computeWeeklyPaceBenchmark(
        resolvedWindow,
        bucket.remainingPercent,
        resetAtMs,
        Date.now()
      );
      buckets.push({
        bucketId: text(bucket.bucketId, `group-${idx}-bucket-${bIdx}`),
        displayName, description: '',
        window: resolvedWindow, remainingPercent: bucket.remainingPercent, remainingFraction: fraction,
        resetAtMs, resetTime: resetAtMs !== null && resetAtMs <= 8.64e15 ? new Date(resetAtMs).toISOString() : null,
        pacePercentPerHour: finite(bucket.pacePercentPerHour), etaExhaustedMs: finite(bucket.etaExhaustedMs),
        weeklyPaceExpectedPercent, weeklyPaceDeltaPercent,
        state: classifyFraction(fraction, lowThresholdPct)
      });
    }
    const primaryBucket = [...buckets].sort((a, b) => a.remainingPercent - b.remainingPercent
      || quotaWindowSortRank(a.window) - quotaWindowSortRank(b.window))[0];
    groups.push({ groupId: text(group.groupId, `group-${idx}`), displayName: text(group.displayName),
      description: '', buckets, primaryBucket, state: primaryBucket.state });
  }
  const models: ModelQuotaItem[] = rawModels.filter((m) => m && typeof m === 'object').map((model) => {
    const remainingPercent = finite(model.remainingPercent);
    const resetAtMs = finite(model.resetAtMs);
    const fraction = remainingPercent !== null ? Math.min(1, remainingPercent / 100) : (resetAtMs !== null ? 0 : null);
    return { modelId: text(model.modelId), label: text(model.label), tagTitle: text(model.tagTitle),
      remainingPercent: fraction === null ? null : fraction * 100, remainingFraction: fraction, resetAtMs,
      resetTime: resetAtMs !== null && resetAtMs <= 8.64e15 ? new Date(resetAtMs).toISOString() : null,
      state: classifyFraction(fraction, lowThresholdPct) };
  });
  const rawAcc = value.account && typeof value.account === 'object' ? value.account : undefined;
  const cachedUltra = rawAcc?.ultraMultiplier === '5x' || rawAcc?.ultraMultiplier === '20x' ? rawAcc.ultraMultiplier : null;
  const cachedByok = rawAcc?.byokActive === true;
  const derivedStates = groups.length > 0 ? groups.map((g) => g.state) : models.map((m) => m.state);
  const recomputedState: QuotaState = derivedStates.includes('exhausted')
    ? 'exhausted'
    : derivedStates.includes('low')
      ? 'low'
      : derivedStates.includes('available')
        ? 'available'
        : (value.state as QuotaState);
  return {
    fetchedAtMs: value.fetchedAtMs!, state: recomputedState,
    source: value.source === 'env' || value.source === 'daemon_file' ? value.source : 'unavailable',
    lsVersion: text(value.lsVersion, 'unknown'), endpointHost: '',
    account: { name: '', emailMasked: '', tier: '', planName: '', ultraMultiplier: cachedUltra, byokActive: cachedByok },
    groups, models, nextResetAtMs: finite(value.nextResetAtMs)
      ?? groups.flatMap((g) => g.buckets).map((b) => b.resetAtMs).filter((n): n is number => n !== null).sort((a, b) => a - b)[0] ?? null
  };
}

function loadLatestQuotaCache(dataDir: string, lowThresholdPct: number): QuotaSnapshot | null {
  try {
    const filePath = join(dataDir, 'quota-latest.json');
    const info = lstatSync(filePath);
    if (!info.isFile() || info.size > 1024 * 1024) return null;
    return normalizeQuotaCache(JSON.parse(readFileSync(filePath, 'utf8')), lowThresholdPct);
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
    if (!compact) return;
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
  currentPct: number,
  nowMs: number
): { pacePercentPerHour: number | null; etaExhaustedMs: number | null } {
  if (!resetTime) return { pacePercentPerHour: null, etaExhaustedMs: null };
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

  constructor(private readonly dataDir: string) {}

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
    // 后台刷新期间并发首屏复用盘快照；强刷始终发起或等待前台真实 RPC。
    if (!force && this.diskSnapshotReusable && this.lastSnapshot && this.inFlight) return this.lastSnapshot;
    if (!force && this.lastSnapshot && nowMs - this.lastSnapshot.fetchedAtMs < CACHE_TTL_MS) {
      return this.lastSnapshot;
    }

    return this.refresh(lowThreshold, false, options?.locale, force);
  }

  private refresh(lowThreshold: number, background = false, locale?: string, force = false): Promise<QuotaSnapshot> {
    if (this.inFlight && !(force && this.inFlightBackground)) return this.inFlight;

    const seq = ++this.refreshSeq;
    this.inFlightBackground = background;
    const task = this.fetchFresh(lowThreshold, background, locale)
      .then((snap) => {
        if (seq !== this.refreshSeq) return snap;
        // 仅成功数据态写入内存与磁盘缓存；no_permission 不覆盖可用缓存，避免 15s 锁死重试；
        // 网络/LS 瞬断时只要存在历史可用快照即平滑降级返回 stale（避免 15s~180s 窗内闪现白屏报错）
        if (snap.state !== 'error' && snap.state !== 'unknown' && snap.state !== 'no_permission') {
          this.lastSnapshot = snap;
          saveLatestQuotaCache(this.dataDir, snap);
        } else if (snap.state !== 'no_permission' && this.lastSnapshot) {
          this.lastSnapshot = { ...this.lastSnapshot, state: 'stale', errorMessage: snap.errorMessage };
          return this.lastSnapshot;
        }
        return snap;
      })
      .finally(() => {
        if (this.inFlight === task) {
          this.inFlight = null;
          this.inFlightBackground = false;
          this.diskSnapshotReusable = false;
        }
      });

    this.inFlight = task;
    return task;
  }

  private async fetchFresh(lowThresholdPct: number, background = false, locale?: string): Promise<QuotaSnapshot> {
    const nowMs = Date.now();
    const [statusRes, summaryRes] = await Promise.all([
      callLanguageServerRpc<RawUserStatusResponse>('GetUserStatus', {}, { background }),
      callLanguageServerRpc<RawQuotaSummaryResponse>('RetrieveUserQuotaSummary', {}, { background })
    ]);

    const endpoint = summaryRes.endpoint || statusRes.endpoint;

    if (!statusRes.ok && !summaryRes.ok) {
      const authFailed = statusRes.status === 401 || statusRes.status === 403 ||
        summaryRes.status === 401 || summaryRes.status === 403;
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
    const rawModels = userStatus?.cascadeModelConfigData?.clientModelConfigs ?? [];
    const models: ModelQuotaItem[] = rawModels.map((m) => {
      const resetTime = m.quotaInfo?.resetTime ?? null;
      const resetAtMs = parseIsoMs(resetTime ?? undefined);
      const rawFrac = m.quotaInfo?.remainingFraction;
      // Protobuf3 JSON 默认省略值为 0 的数值字段；若附带 resetTime 但省略 remainingFraction，按 0（耗尽等待重置）处理
      const frac = typeof rawFrac === 'number' && Number.isFinite(rawFrac)
        ? Math.max(0, Math.min(1, rawFrac))
        : resetAtMs !== null
          ? 0
          : null;
      return {
        modelId: m.modelId || m.modelOrAlias?.model || m.label || 'unknown',
        label: m.label || m.modelId || 'Unknown Model',
        tagTitle: m.tagTitle || '',
        remainingFraction: frac,
        remainingPercent: frac === null ? null : Number((frac * 100).toFixed(1)),
        resetTime,
        resetAtMs,
        state: classifyFraction(frac, lowThresholdPct)
      };
    });

    // 读取并更新采样历史用于 pace 计算（常驻进程复用内存缓存避免每轮同步读盘）
    const samplesPath = join(this.dataDir, 'quota-samples.json');
    if (this.cachedSamples === null) this.cachedSamples = loadSamples(samplesPath);
    const samples = this.cachedSamples;
    let samplesDirty = false;

    const rawGroups = summaryRes.data?.response?.groups ?? [];
    let nextResetAtMs: number | null = null;

    const groups: QuotaGroupItem[] = rawGroups.map((g, idx) => {
      const buckets: QuotaBucketItem[] = (g.buckets ?? []).map((b, bIdx) => {
        const bucketId = b.bucketId || `group-${idx}-bucket-${bIdx}`;
        const resetTime = b.resetTime ?? null;
        const resetAtMs = parseIsoMs(resetTime ?? undefined);
        // Protobuf3 JSON 默认省略值为 0 的数值字段；若附带 resetTime 但省略 remainingFraction，按 0（耗尽等待重置）处理而非误判满额
        const frac =
          typeof b.remainingFraction === 'number' && Number.isFinite(b.remainingFraction)
            ? Math.max(0, Math.min(1, b.remainingFraction))
            : resetAtMs !== null
              ? 0
              : 1;
        const pct = Number((frac * 100).toFixed(1));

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

        // 仅在余量变化或间隔满 5 分钟时记录一次轻量采样（倒序扫描避免数组拷贝反转）
        if (resetTime) {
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
          resetTime,
          resetAtMs,
          pacePercentPerHour,
          etaExhaustedMs,
          weeklyPaceExpectedPercent,
          weeklyPaceDeltaPercent,
          state: classifyFraction(frac, lowThresholdPct)
        };
      });

      // 统一展示顺序：先 5 小时窗口，再 7 天周窗口
      buckets.sort((a, b) => quotaWindowSortRank(a.window) - quotaWindowSortRank(b.window));

      // 优先选择最紧缩窗口（余量最低，同余量优先 5h）作为主指示窗口
      const sorted = [...buckets].sort((a, b) => {
        if (a.remainingFraction !== b.remainingFraction) {
          return a.remainingFraction - b.remainingFraction;
        }
        if (a.window === '5h' && b.window !== '5h') return -1;
        if (b.window === '5h' && a.window !== '5h') return 1;
        return 0;
      });
      const primaryBucket = sorted[0] ?? null;

      return {
        groupId: `group-${idx}`,
        displayName: g.displayName || `Model Pool ${idx + 1}`,
        description: g.description || '',
        buckets,
        primaryBucket,
        state: primaryBucket ? primaryBucket.state : 'unknown'
      };
    });

    if (samplesDirty) {
      saveSamples(this.dataDir, samples);
    }

    // 计算整体状态（与 normalizeQuotaCache 保持严格 round-trip 一致）
    let overallState: QuotaState = 'unknown';
    const allStates = groups.map((g) => g.state).filter((s) => s !== 'unknown');
    if (allStates.includes('exhausted')) overallState = 'exhausted';
    else if (allStates.includes('low')) overallState = 'low';
    else if (allStates.includes('available')) overallState = 'available';
    else if (models.length > 0) {
      const modelStates = models.map((m) => m.state).filter((s) => s !== 'unknown');
      if (modelStates.includes('exhausted')) overallState = 'exhausted';
      else if (modelStates.includes('low')) overallState = 'low';
      else overallState = 'available';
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
