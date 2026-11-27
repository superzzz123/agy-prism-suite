// 全局总览视图（对齐 ADG design/surfaces/overview.tsx 与 design/modules/overview-*.tsx）
// 模块结构：单行控制带 + 双池平铺配额卡 + 五格等高 KPI + 五通道光学趋势与模型拆分 + 53 周光学青热力图 + 融合明细/速度卡

import type {
  DetailedUsageBundle,
  HeatmapDay,
  QuotaBucketItem,
  QuotaSnapshot,
  QuotaState,
  RequestLogRow,
  RichModelUsageRow,
  RichUsageDashboardData,
  UsageAnalyticsSummary,
  UsageBucketSlice,
  UsageDimensionRow,
  UsageTimeRange,
  UsageTrendBucket
} from '../shared/types.js';
import {
  renderPsSegmented,
  renderPsStatusDot,
  renderSettingsIcon
} from './settings-controls.js';

export type UsageChartMetric = 'tokens' | 'cost' | 'requests' | 'speed' | 'flow';
export type UsageChartType = 'bar' | 'line';
export type UsageSpeedSortKey = 'tps' | 'ttft' | 'cache' | 'requests';
export type UsageHeatMetric = 'tokens' | 'requests' | 'cost';
export type UsageActivityTab = 'requests' | 'speed';

export interface UsageDashboardUiState {
  range: UsageTimeRange;
  chartMetric: UsageChartMetric;
  chartType: UsageChartType;
  selectedSeries: string | null;
  speedSortKey: UsageSpeedSortKey;
  speedSortDir: 'asc' | 'desc';
  heatMetric: UsageHeatMetric;
  activityTab: UsageActivityTab;
  logQuery: string;
}

export interface UsageDashboardRenderInput {
  quota: QuotaSnapshot;
  rich: RichUsageDashboardData | null;
  bundle: DetailedUsageBundle | null;
  analytics: UsageAnalyticsSummary | null;
  activeSessionFallbackTps: number | null;
  activeSessionFallbackTtft: number | null;
  loadingAnalytics: boolean;
  state: UsageDashboardUiState;
  esc: (s: string) => string;
}

const SERIES_COLORS = [
  'var(--ps-chart-1, #2dd4bf)',
  'var(--ps-chart-2, #38bdf8)',
  'var(--ps-chart-3, #818cf8)',
  'var(--ps-chart-4, #fbbf24)',
  'var(--ps-chart-5, #fb7185)',
  '#a78bfa',
  '#22d3ee',
  '#f97316'
];

const RANGE_LABELS: Record<UsageTimeRange, string> = {
  today: '今天',
  '7d': '近 7 天',
  '30d': '近 30 天',
  all: '全部'
};

function fmtNum(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    return `${sign}${m >= 100 ? Math.round(m) : m.toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    const k = abs / 1_000;
    return `${sign}${k >= 100 ? Math.round(k) : k.toFixed(1)}K`;
  }
  return `${sign}${Math.round(abs)}`;
}

function fmtInt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

function fmtCost(usd: number, precise = false): string {
  if (!Number.isFinite(usd) || usd <= 0) return '$0.00';
  if (precise) {
    if (usd < 0.001) return `$${usd.toFixed(4)}`;
    if (usd < 1) return `$${usd.toFixed(3)}`;
    return `$${usd.toFixed(2)}`;
  }
  if (usd < 0.01) return `$${usd.toFixed(3)}`;
  if (usd >= 1000) {
    return `$${usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `$${usd.toFixed(2)}`;
}

function fmtSecCompact(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms <= 0) return '—';
  const sec = ms / 1000;
  if (sec < 1) return `${Math.round(ms)}ms`;
  if (sec < 10) return `${sec.toFixed(1)}s`;
  if (sec < 100) return `${sec.toFixed(1).replace(/\.0$/, '')}s`;
  return `${Math.round(sec)}s`;
}

function fmtClockLog(tsMs: number): string {
  if (!tsMs || tsMs <= 0) return '—';
  const d = new Date(tsMs);
  const pad = (v: number) => String(v).padStart(2, '0');
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fmtQuotaResetText(resetAtMs: number | null): string {
  if (!resetAtMs) return '未计重置';
  const diff = resetAtMs - Date.now();
  if (diff <= 0) return '即将重置';
  const totalSec = Math.floor(diff / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (d > 0) return `${d} 天 ${h} 时后重置`;
  if (h > 0) return `${h} 时 ${m} 分后重置`;
  return `${m} 分 ${s} 秒后重置`;
}

function quotaStateLabel(state: QuotaState | string): string {
  const map: Record<string, string> = {
    available: '充裕',
    low: '偏低',
    exhausted: '已耗尽',
    no_permission: '权限受限',
    stale: '待刷新',
    error: '异常',
    unknown: '未知'
  };
  return map[state] || state;
}

function quotaTone(state: QuotaState | string): 'ok' | 'warning' | 'danger' | 'muted' {
  if (state === 'exhausted' || state === 'error' || state === 'no_permission') return 'danger';
  if (state === 'low' || state === 'stale') return 'warning';
  if (state === 'available') return 'ok';
  return 'muted';
}

function quotaToneColorVar(tone: 'ok' | 'warning' | 'danger' | 'muted'): string {
  if (tone === 'danger') return 'var(--ps-danger)';
  if (tone === 'warning') return 'var(--ps-warning)';
  if (tone === 'ok') return 'var(--ps-ok)';
  return 'var(--ps-text-muted)';
}

function shortModelName(name: string): string {
  if (!name || name === 'Unknown') return '—';
  return name.replace(/^models\//i, '').trim();
}

function inferProvider(modelName: string): string {
  const m = (modelName || '').toLowerCase();
  if (m.includes('gemini') || m.includes('gemma')) return 'Google';
  if (m.includes('claude')) return 'Anthropic';
  if (m.includes('gpt') || m.includes('o1') || m.includes('o3') || m.includes('o4')) return 'OpenAI';
  if (m.includes('deepseek')) return 'DeepSeek';
  if (m.includes('qwen')) return 'Qwen';
  return '本地会话';
}

function sliceValue(sl: UsageBucketSlice | undefined, metric: UsageChartMetric): number {
  if (!sl) return 0;
  if (metric === 'cost') return sl.costUsd;
  if (metric === 'requests') return sl.requests;
  if (metric === 'speed') return sl.streamMs > 0 ? sl.streamTok / (sl.streamMs / 1000) : 0;
  if (metric === 'flow') return sl.inputTokens + sl.outputTokens;
  return sl.tokens;
}

function bucketTotalValue(b: UsageTrendBucket, metric: UsageChartMetric): number {
  if (metric === 'cost') return b.costUsd;
  if (metric === 'requests') return b.requests;
  if (metric === 'speed') return b.avgTps ?? 0;
  if (metric === 'flow') return b.inputTokens + b.outputTokens;
  return b.tokens;
}

function dimRowValue(row: UsageDimensionRow, metric: UsageChartMetric): number {
  if (metric === 'cost') return row.costUsd;
  if (metric === 'requests') return row.requests;
  if (metric === 'speed') return row.avgTps ?? 0;
  if (metric === 'flow') return row.inputTokens + row.outputTokens;
  return row.tokens;
}

function fmtMetricValue(val: number, metric: UsageChartMetric): string {
  if (metric === 'cost') return fmtCost(val, val < 1);
  if (metric === 'requests') return fmtNum(val);
  if (metric === 'speed') return val > 0 ? `${Math.round(val)} tok/s` : '0';
  return fmtNum(val);
}

function fmtYAxisTick(val: number, metric: UsageChartMetric): string {
  if (val <= 0) return '0';
  if (metric === 'cost') return val >= 10 ? `$${Math.round(val)}` : `$${val.toFixed(1)}`;
  if (metric === 'speed') return `${Math.round(val)}`;
  return fmtNum(val);
}

function getBucketSliceMap(b: UsageTrendBucket): Record<string, UsageBucketSlice> {
  return b.byModel ?? {};
}

function buildDimensionRows(rich: RichUsageDashboardData | null): UsageDimensionRow[] {
  if (!rich) return [];
  return (rich.models ?? []).map((m: RichModelUsageRow) => {
    const tok = m.inputTokens + m.cacheReadTokens + m.outputTokens;
    return {
      key: m.modelName,
      label: shortModelName(m.modelName),
      requests: m.requests,
      tokens: tok,
      inputTokens: m.inputTokens,
      cacheReadTokens: m.cacheReadTokens,
      outputTokens: m.outputTokens,
      costUsd: m.estimatedCostUsd,
      cacheHitRate: m.cacheHitRate,
      avgTps: m.avgTps,
      peakTps: m.peakTps,
      timedSpeedCount: m.timedSpeedCount ?? 0,
      avgTtftMs: m.avgTtftMs,
      ttftCount: m.ttftCount ?? 0,
      sharePercent: m.sharePercent
    };
  });
}

function niceCeiling(maxVal: number, metric: UsageChartMetric): number {
  if (maxVal <= 0) return metric === 'cost' ? 1 : 10;
  const exp = Math.pow(10, Math.floor(Math.log10(maxVal)));
  const norm = maxVal / exp;
  const step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 4 ? 4 : norm <= 5 ? 5 : norm <= 8 ? 8 : 10;
  return step * exp;
}

function resolveAccountPlanLabel(quota: QuotaSnapshot): string {
  const tier = (quota.account?.tier || '').trim();
  const plan = (quota.account?.planName || '').trim();
  if (plan && !tier.toLowerCase().includes(plan.toLowerCase())) {
    return tier ? `${tier} · ${plan}` : plan;
  }
  return tier;
}

function renderQuotaWindowItem(b: QuotaBucketItem, esc: (s: string) => string): string {
  const radius = 18;
  const circ = Math.round(2 * Math.PI * radius);
  const clampedPct = Math.max(0, Math.min(100, Math.round(b.remainingPercent)));
  const dashOffset = Math.round(circ * (1 - Math.max(0, Math.min(1, b.remainingFraction))));
  const tone = quotaTone(b.state);
  const strokeColor = quotaToneColorVar(tone);
  const winLabel = b.window === '5h' ? '5 小时窗口' : b.window === 'weekly' ? '7 天周窗口' : b.window;
  const rateText = b.pacePercentPerHour !== null ? `~${b.pacePercentPerHour}%/h` : '采样累积中';
  const usedPct = Math.max(0, Math.min(100, Math.round(100 - b.remainingPercent)));
  const windowDurationMs = b.window === '5h' ? 5 * 3600_000 : b.window === 'weekly' ? 7 * 86400_000 : 0;
  let elapsedPct: number | null = null;
  if (windowDurationMs > 0 && b.resetAtMs && b.resetAtMs > Date.now()) {
    const leftMs = b.resetAtMs - Date.now();
    elapsedPct = Math.max(0, Math.min(100, Math.round(((windowDurationMs - leftMs) / windowDurationMs) * 100)));
  }

  let paceVerdict = '';
  let paceCls = 'is-ok';
  if (elapsedPct !== null) {
    if (usedPct > elapsedPct + 12) {
      paceVerdict = '消耗快于时间';
      paceCls = 'is-warning';
    } else if (usedPct + 12 < elapsedPct) {
      paceVerdict = '余量宽裕';
      paceCls = 'is-ok';
    } else {
      paceVerdict = '节奏平稳';
      paceCls = 'is-ok';
    }
  } else if (clampedPct >= 100) {
    paceVerdict = '满额待用';
    paceCls = 'is-ok';
  }

  const paceTitle = `色条=已消耗 ${usedPct}%${elapsedPct !== null ? ` · 竖线=窗口时间已过 ${elapsedPct}%` : ''}`;

  return `
    <div class="ov-quota-win">
      <div class="ov-quota-ring">
        <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
          <circle cx="22" cy="22" r="${radius}" fill="none" stroke="var(--ps-border)" stroke-width="3.5" />
          <circle
            cx="22"
            cy="22"
            r="${radius}"
            fill="none"
            stroke="${strokeColor}"
            stroke-width="3.5"
            stroke-linecap="round"
            stroke-dasharray="${circ}"
            stroke-dashoffset="${dashOffset}"
          />
        </svg>
        <span class="ov-quota-ring-val ps-mono ps-tabular">${clampedPct}%</span>
      </div>
      <div class="ov-quota-win-body">
        <div class="ov-quota-win-row">
          <span class="ov-quota-win-lbl">${esc(winLabel)}</span>
          ${paceVerdict ? `<span class="ov-quota-pace ${paceCls}">${esc(paceVerdict)}</span>` : ''}
        </div>
        <div class="ov-quota-win-meta ps-mono ps-tabular">
          <span class="ov-quota-reset" data-reset-ms="${b.resetAtMs ?? 0}">${esc(fmtQuotaResetText(b.resetAtMs))}</span>
          <span class="ov-quota-rate">${esc(rateText)}</span>
        </div>
        <svg
          class="ov-quota-bar"
          width="100%"
          height="8"
          viewBox="0 0 100 8"
          preserveAspectRatio="none"
          role="img"
          aria-label="${esc(paceTitle)}"
        >
          <title>${esc(paceTitle)}</title>
          <rect x="0" y="2" width="100" height="4" rx="2" fill="var(--ps-border)" />
          ${usedPct > 0 ? `<rect x="0" y="2" width="${usedPct}" height="4" rx="2" fill="${strokeColor}" />` : ''}
          ${elapsedPct !== null ? `<rect x="${Math.max(0, Math.min(98, elapsedPct))}" y="0" width="1.5" height="8" rx="0.75" fill="var(--ps-text-secondary)" />` : ''}
        </svg>
      </div>
    </div>
  `;
}

function quotaWindowSortRank(windowName: string): number {
  if (windowName === '5h' || /5h|5\s*hour|five/i.test(windowName)) return 0;
  if (windowName === 'weekly' || /week|7d|7\s*day/i.test(windowName)) return 1;
  return 2;
}

/** 渲染前确保窗口顺序固定为：先 5 小时窗口，再 7 天周窗口 */
function sortQuotaBuckets(buckets: readonly QuotaBucketItem[]): QuotaBucketItem[] {
  return [...buckets].sort((a, b) => quotaWindowSortRank(a.window) - quotaWindowSortRank(b.window));
}

/** 双池平铺配额卡片（对齐 ADG design/modules/overview-quota.tsx OverviewQuotaCard） */
export function renderOverviewQuotaCard(quota: QuotaSnapshot, esc: (s: string) => string): string {
  if (quota.groups.length === 0) {
    return `
      <section class="ps-card ov-quota-card" aria-label="实时模型配额余量">
        <div class="empty-hint" style="padding:20px 16px;">${esc(quota.errorMessage || '暂未读取到共享配额数据，请点击顶栏刷新重试')}</div>
      </section>
    `;
  }

  const singlePool = quota.groups.length === 1;
  return `
    <section class="ps-card ov-quota-card${singlePool ? ' is-single' : ''}" aria-label="实时模型配额余量">
      ${quota.groups
        .map((g) => {
          const tone = quotaTone(g.state);
          const orderedBuckets = sortQuotaBuckets(g.buckets);
          return `
            <div class="ov-quota-pool">
              <div class="ov-quota-pool-head">
                <span class="ov-quota-pool-name">${esc(g.displayName)}</span>
                <span class="ov-quota-status is-${tone}">
                  ${renderPsStatusDot(tone)}
                  <span>${esc(quotaStateLabel(g.state))}</span>
                </span>
              </div>
              <div class="ov-quota-windows">
                ${orderedBuckets.map((b) => renderQuotaWindowItem(b, esc)).join('')}
              </div>
            </div>
          `;
        })
        .join('')}
    </section>
  `;
}

export interface OverviewKpiData {
  totalTokens: number;
  tokInput: number;
  tokOutput: number;
  tokCache: number;
  totalRequests: number;
  desktopReqs: number;
  cliReqs: number;
  failedRequests: number;
  totalCost: number;
  unpricedRequests: number;
  cacheSaved: number;
  overallCache: number;
  avgTps: number | null;
  peakTps: number | null;
  avgTtft: number | null;
  timedSpeedCount: number;
}

/** 五格等高 KPI 指标条（对齐 ADG design/modules/overview-kpi.tsx OverviewKpiStrip） */
export function renderOverviewKpiStrip(kpi: OverviewKpiData, esc: (s: string) => string): string {
  const hitWidth = Math.max(0, Math.min(100, kpi.overallCache)).toFixed(1);
  const reqParts: string[] = [];
  if (kpi.desktopReqs > 0 || kpi.cliReqs > 0) {
    reqParts.push(`桌面 ${fmtNum(kpi.desktopReqs)} · CLI ${fmtNum(kpi.cliReqs)}`);
  }
  if (kpi.failedRequests > 0) {
    reqParts.push(`${fmtInt(kpi.failedRequests)} 失败`);
  }
  const reqSub = reqParts.length > 0 ? reqParts.join(' · ') : '暂无失败记录';

  const costSub =
    kpi.unpricedRequests > 0
      ? `${fmtInt(kpi.unpricedRequests)} 次未计价`
      : kpi.cacheSaved > 0.01
        ? `缓存节省 ${fmtCost(kpi.cacheSaved)}`
        : '本地折算估算';

  const speedSubParts: string[] = [];
  if (kpi.peakTps !== null) speedSubParts.push(`峰值 ${fmtInt(kpi.peakTps)}`);
  if (kpi.avgTtft !== null) speedSubParts.push(`首字 ${fmtSecCompact(kpi.avgTtft)}`);
  const speedSub = speedSubParts.length > 0 ? speedSubParts.join(' · ') : '暂无计时样本';
  const speedTitle = kpi.timedSpeedCount > 0 ? `基于 ${fmtInt(kpi.timedSpeedCount)} 次流式输出计时样本` : '';

  return `
    <section class="ps-card ov-kpi-strip" role="region" aria-label="用量核心指标">
      <div class="ov-kpi-cell">
        <span class="ov-kpi-lbl">Token</span>
        <span class="ov-kpi-val ps-mono ps-tabular">${fmtNum(kpi.totalTokens)}</span>
        <span class="ov-kpi-sub ps-mono ps-tabular" title="输入 ${fmtNum(kpi.tokInput)} · 输出 ${fmtNum(kpi.tokOutput)} · 缓存读取 ${fmtNum(kpi.tokCache)}">入 ${fmtNum(kpi.tokInput)} · 出 ${fmtNum(kpi.tokOutput)} · 缓 ${fmtNum(kpi.tokCache)}</span>
      </div>

      <div class="ov-kpi-cell">
        <span class="ov-kpi-lbl">请求</span>
        <span class="ov-kpi-val ps-mono ps-tabular">${fmtNum(kpi.totalRequests)}</span>
        <span class="ov-kpi-sub ps-mono ps-tabular">${esc(reqSub)}</span>
      </div>

      <div class="ov-kpi-cell">
        <span class="ov-kpi-lbl">估算费用</span>
        <span class="ov-kpi-val is-accent ps-mono ps-tabular">${fmtCost(kpi.totalCost)}${kpi.unpricedRequests > 0 ? '+' : ''}</span>
        <span class="ov-kpi-sub ps-mono ps-tabular">${esc(costSub)}</span>
      </div>

      <div class="ov-kpi-cell">
        <span class="ov-kpi-lbl">缓存命中率</span>
        <span class="ov-kpi-val ps-mono ps-tabular">${kpi.overallCache.toFixed(2)}%</span>
        <div class="ov-kpi-progress" aria-hidden="true">
          <div class="ov-kpi-progress-fill" style="width:${hitWidth}%;"></div>
        </div>
      </div>

      <div class="ov-kpi-cell"${speedTitle ? ` title="${esc(speedTitle)}"` : ''}>
        <span class="ov-kpi-lbl">输出速度</span>
        <div class="ov-kpi-val-unit ps-mono ps-tabular">
          <span class="ov-kpi-val">${kpi.avgTps !== null ? Math.round(kpi.avgTps) : '—'}</span>
          ${kpi.avgTps !== null ? '<span class="ov-kpi-unit">tok/s</span>' : ''}
        </div>
        <span class="ov-kpi-sub ps-mono ps-tabular">${esc(speedSub)}</span>
      </div>
    </section>
  `;
}

function buildInteractiveChartHtml(
  buckets: UsageTrendBucket[],
  dimRows: UsageDimensionRow[],
  state: UsageDashboardUiState,
  esc: (s: string) => string
): { chartHtml: string; seriesColors: Map<string, string>; peakLabel: string | null } {
  const orderedSeries = [...dimRows].sort(
    (a, b) => dimRowValue(b, state.chartMetric) - dimRowValue(a, state.chartMetric)
  );
  const seriesColors = new Map<string, string>();
  orderedSeries.forEach((row, i) => {
    seriesColors.set(row.key, SERIES_COLORS[i % SERIES_COLORS.length]);
  });

  if (buckets.length === 0) {
    return {
      chartHtml: '<div class="empty-hint" style="padding:72px 12px;">当前时间范围内暂无可绘制的趋势数据</div>',
      seriesColors,
      peakLabel: null
    };
  }

  const activeSeriesKeys = state.selectedSeries
    ? [state.selectedSeries]
    : orderedSeries.slice(0, 7).map((r) => r.key);

  const w = 692;
  const h = 272;
  const padL = 50;
  const padR = 12;
  const padT = 12;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const baseY = padT + plotH;

  const isSpeedMetric = state.chartMetric === 'speed';
  const colEntries = buckets.map((b) => {
    const smap = getBucketSliceMap(b);
    const items: Array<{ key: string; label: string; color: string; val: number; reqs: number }> = [];
    let stackSum = 0;
    let maxPart = 0;
    for (const key of activeSeriesKeys) {
      const sl = smap[key];
      const v = sliceValue(sl, state.chartMetric);
      if (v > 0) {
        const meta = orderedSeries.find((r) => r.key === key);
        items.push({
          key,
          label: meta ? meta.label : shortModelName(key),
          color: seriesColors.get(key) ?? SERIES_COLORS[0],
          val: v,
          reqs: sl?.requests ?? 0
        });
        stackSum += v;
        if (v > maxPart) maxPart = v;
      }
    }
    if (!state.selectedSeries && !isSpeedMetric) {
      let otherVal = 0;
      let otherReqs = 0;
      for (const [k, sl] of Object.entries(smap)) {
        if (activeSeriesKeys.includes(k)) continue;
        const v = sliceValue(sl, state.chartMetric);
        if (v > 0) {
          otherVal += v;
          otherReqs += sl.requests;
        }
      }
      if (otherVal > 0) {
        items.push({ key: '__other__', label: '其他', color: '#94a3b8', val: otherVal, reqs: otherReqs });
        stackSum += otherVal;
      }
    }
    const totalVal = state.selectedSeries
      ? stackSum
      : isSpeedMetric
        ? Math.max(maxPart, bucketTotalValue(b, 'speed'))
        : Math.max(stackSum, bucketTotalValue(b, state.chartMetric));
    return { bucket: b, items, stackSum, totalVal };
  });

  let peakLabel: string | null = null;
  let peakVal = 0;
  for (const ce of colEntries) {
    if (ce.totalVal > peakVal) {
      peakVal = ce.totalVal;
      peakLabel = ce.bucket.label;
    }
  }

  const rawMax = colEntries.reduce(
    (m, c) => Math.max(m, isSpeedMetric ? Math.max(c.totalVal, ...c.items.map((x) => x.val)) : c.totalVal),
    0
  );
  const yMax = niceCeiling(rawMax, state.chartMetric);

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];
  const gridSvg = gridTicks
    .map((ratio) => {
      const y = baseY - ratio * plotH;
      const val = yMax * ratio;
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="var(--ps-border)" stroke-width="1" ${ratio === 0 ? '' : 'stroke-dasharray="3 3"'} />
        <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="var(--ps-text-muted)" font-size="10" class="ps-mono">${esc(fmtYAxisTick(val, state.chartMetric))}</text>
      `;
    })
    .join('');

  const slotW = plotW / Math.max(1, buckets.length);
  const barW = Math.max(6, Math.min(20, slotW * 0.62));

  // 均匀分布 X 轴刻度，避免末尾刻度与倒数第二刻度贴脸拥挤
  const maxXTicks = buckets.length <= 8 ? buckets.length : 7;
  const xStride = Math.max(1, Math.ceil((buckets.length - 1) / Math.max(1, maxXTicks - 1)));
  const xAxisSvg = buckets
    .map((b, i) => {
      const isLast = i === buckets.length - 1;
      const onStride = i % xStride === 0;
      if (!onStride && !isLast) return '';
      if (isLast && !onStride) {
        const lastStrideIdx = Math.floor((buckets.length - 1) / xStride) * xStride;
        if (buckets.length - 1 - lastStrideIdx < Math.ceil(xStride * 0.55)) return '';
      }
      const cx = padL + i * slotW + slotW * 0.5;
      return `<text x="${cx.toFixed(1)}" y="${baseY + 20}" text-anchor="middle" fill="var(--ps-text-muted)" font-size="10" class="ps-mono">${esc(b.label)}</text>`;
    })
    .join('');

  let seriesSvg = '';
  if (state.chartType === 'line' || isSpeedMetric) {
    const keysToDraw = activeSeriesKeys.slice(0, 5);
    seriesSvg = keysToDraw
      .map((key) => {
        const col = seriesColors.get(key) ?? SERIES_COLORS[0];
        const pts: Array<{ x: number; y: number; v: number }> = [];
        colEntries.forEach((ce, idx) => {
          const hit = ce.items.find((it) => it.key === key);
          const v = hit?.val ?? 0;
          if (v > 0 || !isSpeedMetric) {
            const x = padL + idx * slotW + slotW * 0.5;
            const y = baseY - Math.min(1, v / yMax) * plotH;
            pts.push({ x, y, v });
          }
        });
        if (pts.length === 0) return '';
        const pathD = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
        const circles = pts
          .filter((p) => p.v > 0)
          .map(
            (p) =>
              `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="${col}" stroke="var(--ps-surface)" stroke-width="1.3" />`
          )
          .join('');
        return `<g data-series-key="${esc(key)}"><path d="${pathD}" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />${circles}</g>`;
      })
      .join('');
  } else {
    seriesSvg = colEntries
      .map((ce, idx) => {
        if (ce.items.length === 0) return '';
        const x = padL + idx * slotW + (slotW - barW) * 0.5;
        let curBottom = baseY;
        return ce.items
          .map((item, sIdx) => {
            const segH = Math.max(2, (item.val / yMax) * plotH);
            const y = Math.max(padT, curBottom - segH);
            const actualH = Math.max(2, curBottom - y);
            curBottom = y;
            const isTop = sIdx === ce.items.length - 1;
            const rx = isTop ? 2 : 0;
            return `<rect class="ud-bar-seg" data-series-key="${esc(item.key)}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${actualH.toFixed(1)}" rx="${rx}" fill="${item.color}" />`;
          })
          .join('');
      })
      .join('');
  }

  const hitRectsSvg = colEntries
    .map((ce, idx) => {
      const x = padL + idx * slotW;
      const cx = x + slotW * 0.5;
      const tipPayload = {
        title: ce.bucket.key.includes('-') ? ce.bucket.key : ce.bucket.label,
        totalText: fmtMetricValue(ce.totalVal, state.chartMetric),
        requests: ce.bucket.requests,
        items: ce.items
          .slice()
          .sort((a, b) => b.val - a.val)
          .slice(0, 6)
          .map((it) => ({
            label: it.label,
            color: it.color,
            valText: fmtMetricValue(it.val, state.chartMetric)
          }))
      };
      return `<rect class="ud-col-hit" x="${x.toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${plotH}" fill="transparent" data-col-x="${cx.toFixed(1)}" data-tip="${esc(JSON.stringify(tipPayload))}" />`;
    })
    .join('');

  const chartHtml = `
    <div class="ud-chart-stage" data-ud-chart="1" data-vb-w="${w}" data-vb-h="${h}">
      <svg class="ud-chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="用量趋势分布图">
        ${gridSvg}
        <rect class="ud-hover-band" x="0" y="${padT}" width="${Math.max(12, slotW).toFixed(1)}" height="${plotH}" rx="4" fill="var(--ps-border)" opacity="0.45" style="display:none;pointer-events:none;" />
        ${seriesSvg}
        ${xAxisSvg}
        ${hitRectsSvg}
      </svg>
      <div class="ud-chart-tooltip" style="display:none;" role="status" aria-live="off"></div>
    </div>
  `;

  return { chartHtml, seriesColors, peakLabel };
}

/** 光学棱镜五通道趋势图与右侧模型拆分卡（对齐 ADG design/modules/overview-trend.tsx OverviewTrendCard） */
export function renderOverviewTrendCard(opts: {
  buckets: UsageTrendBucket[];
  dimRows: UsageDimensionRow[];
  totalMetricValue: number;
  state: UsageDashboardUiState;
  esc: (s: string) => string;
}): string {
  const { buckets, dimRows, totalMetricValue, state, esc } = opts;
  const { chartHtml, seriesColors, peakLabel } = buildInteractiveChartHtml(buckets, dimRows, state, esc);
  const sortedDimRows = [...dimRows].sort(
    (x, y) => dimRowValue(y, state.chartMetric) - dimRowValue(x, state.chartMetric)
  );

  // 计算各项分指标在当前模型列表中的最高值（>=2 个模型时按指标维度高亮榜首数值）
  const canHighlight = sortedDimRows.length >= 2;
  const maxRequests = canHighlight ? Math.max(...sortedDimRows.map((m) => m.requests)) : -1;
  const maxCost = canHighlight ? Math.max(...sortedDimRows.map((m) => m.costUsd)) : -1;
  const maxTps = canHighlight ? Math.max(...sortedDimRows.map((m) => m.avgTps ?? -1)) : -1;
  const maxCache = canHighlight ? Math.max(...sortedDimRows.map((m) => m.cacheHitRate)) : -1;

  const metricTabs: Array<{ id: UsageChartMetric; label: string }> = [
    { id: 'tokens', label: 'Token' },
    { id: 'cost', label: '费用' },
    { id: 'requests', label: '请求' },
    { id: 'speed', label: '速度' },
    { id: 'flow', label: '流量' }
  ];

  const rangeLbl = RANGE_LABELS[state.range] || '近 30 天';
  const summaryVerb = state.chartMetric === 'speed' ? '均值' : '合计';
  const summaryText = `${rangeLbl}${summaryVerb} ${fmtMetricValue(totalMetricValue, state.chartMetric)}${peakLabel ? ` · 峰值 ${peakLabel}` : ''}`;

  return `
    <section class="ps-card ov-trend-card" aria-label="用量趋势与模型拆分">
      <div class="ov-card-bar">
        <div class="ov-card-bar-left">
          ${renderPsSegmented(
            metricTabs.map((t) => ({
              id: t.id,
              label: t.label,
              btnClass: 'ud-chart-metric-btn',
              dataAttr: `data-chart-metric="${t.id}"`
            })),
            state.chartMetric,
            esc
          )}
          <div class="ps-segmented" role="group" aria-label="图表形态">
            <button type="button" class="ps-seg-btn ov-icon-seg ud-chart-type-btn${state.chartType === 'bar' ? ' is-active' : ''}" data-chart-type="bar" title="堆叠柱状图" aria-label="堆叠柱状图" aria-pressed="${state.chartType === 'bar' ? 'true' : 'false'}">
              ${renderSettingsIcon('bar-chart-2', 13)}
            </button>
            <button type="button" class="ps-seg-btn ov-icon-seg ud-chart-type-btn${state.chartType === 'line' ? ' is-active' : ''}" data-chart-type="line" title="趋势折线图" aria-label="趋势折线图" aria-pressed="${state.chartType === 'line' ? 'true' : 'false'}">
              ${renderSettingsIcon('trending-up', 13)}
            </button>
          </div>
        </div>
        <span class="ov-bar-summary ps-mono ps-tabular">${esc(summaryText)}</span>
      </div>

      <div class="ov-trend-body">
        <div class="ov-trend-chart">
          ${chartHtml}
        </div>
        <div class="ov-model-list" role="list" aria-label="模型用量排行">
          ${
            sortedDimRows.length > 0
              ? sortedDimRows
                  .map((row) => {
                    const col = seriesColors.get(row.key) ?? SERIES_COLORS[0];
                    const isSelected = state.selectedSeries === row.key;
                    const isDimmed = Boolean(state.selectedSeries && !isSelected);
                    const mainVal = fmtMetricValue(dimRowValue(row, state.chartMetric), state.chartMetric);
                    const sharePct = Math.max(0, Math.min(100, Math.round(row.sharePercent)));
                    const isTopReq = canHighlight && maxRequests > 0 && row.requests === maxRequests;
                    const isTopCost = canHighlight && maxCost > 0 && row.costUsd === maxCost;
                    const isTopTps = canHighlight && maxTps > 0 && row.avgTps !== null && row.avgTps === maxTps;
                    const isTopCache = canHighlight && maxCache > 0 && row.cacheHitRate === maxCache;
                    const speedText = row.avgTps !== null ? `${Math.round(row.avgTps)} tok/s` : '—';
                    return `
                      <button type="button" class="ov-model-row${isSelected ? ' is-selected' : ''}${isDimmed ? ' is-dimmed' : ''}" data-series-pick="${esc(row.key)}" role="listitem" title="点击按「${esc(row.label)}」筛选趋势与明细">
                        <div class="ov-model-top">
                          <span class="ov-model-name">
                            <span class="ov-swatch" style="background:${col};"></span>
                            <span class="ov-model-label">${esc(row.label)}</span>
                          </span>
                          <span class="ov-model-val ps-mono ps-tabular">
                            <strong>${esc(mainVal)}</strong>
                            <span class="ov-model-share">${sharePct}%</span>
                          </span>
                        </div>
                        <div class="ov-model-bar" aria-hidden="true">
                          <div class="ov-model-bar-fill" style="width:${sharePct}%;background:${col};"></div>
                        </div>
                        <div class="ov-model-metrics ps-mono ps-tabular">
                          <span class="${isTopReq ? 'ov-metric-top' : ''}">${fmtNum(row.requests)} 请求</span>
                          <span>·</span>
                          <span class="${isTopCost ? 'ov-metric-top' : ''}">${fmtCost(row.costUsd)}</span>
                          <span>·</span>
                          <span class="${isTopTps ? 'ov-metric-top' : ''}">${speedText}</span>
                          <span>·</span>
                          <span class="${isTopCache ? 'ov-metric-top' : ''}">命中 ${row.cacheHitRate.toFixed(1)}%</span>
                        </div>
                      </button>
                    `;
                  })
                  .join('')
              : '<div class="empty-hint" style="padding:32px 8px;">暂无模型拆分数据</div>'
          }
        </div>
      </div>
    </section>
  `;
}

/** 53 周紧凑光学青热力图卡片（对齐 ADG design/modules/overview-heatmap.tsx OverviewHeatmapCard） */
export function renderOverviewHeatmapCard(
  days53w: HeatmapDay[],
  metric: UsageHeatMetric,
  esc: (s: string) => string
): string {
  const heatMetricOpts = [
    { id: 'tokens', label: 'Token', btnClass: 'heat-metric-btn', dataAttr: 'data-metric="tokens"' },
    { id: 'requests', label: '请求', btnClass: 'heat-metric-btn', dataAttr: 'data-metric="requests"' },
    { id: 'cost', label: '费用', btnClass: 'heat-metric-btn', dataAttr: 'data-metric="cost"' }
  ];

  let bodyHtml = '<div class="empty-hint" style="padding:20px 16px;">正在汇总近 53 周的每日用量…</div>';
  if (days53w.length > 0) {
    const pickVal = (d: HeatmapDay) =>
      metric === 'requests' ? d.requests : metric === 'cost' ? (d.costUsd ?? 0) : d.tokens;

    const nz = days53w
      .map(pickVal)
      .filter((v) => v > 0)
      .sort((a, b) => a - b);
    const q25 = nz[Math.floor(nz.length * 0.25)] ?? 1;
    const q50 = nz[Math.floor(nz.length * 0.5)] ?? 1;
    const q80 = nz[Math.floor(nz.length * 0.8)] ?? 1;
    const toLv = (v: number): 0 | 1 | 2 | 3 | 4 => {
      if (v <= 0) return 0;
      if (v >= q80) return 4;
      if (v >= q50) return 3;
      if (v >= q25) return 2;
      return 1;
    };

    const firstDate = new Date(`${days53w[0].date}T12:00:00`);
    const mondayOffset = (firstDate.getDay() + 6) % 7;
    const padded: Array<HeatmapDay | null> = [
      ...Array.from({ length: mondayOffset }, () => null),
      ...days53w
    ];
    const weekCount = Math.ceil(padded.length / 7);
    while (padded.length < weekCount * 7) padded.push(null);

    const distinctMonths: string[] = [];
    let prevYm = '';
    for (let w = 0; w < weekCount; w++) {
      for (let r = 0; r < 7; r++) {
        const cell = padded[w * 7 + r];
        if (!cell) continue;
        const ym = cell.date.slice(0, 7);
        if (ym !== prevYm) {
          prevYm = ym;
          distinctMonths.push(`${Number(cell.date.slice(5, 7))}月`);
        }
        break;
      }
    }
    const displayMonths = distinctMonths.length > 12 ? distinctMonths.slice(distinctMonths.length - 12) : distinctMonths;

    const cellsHtml = padded
      .map((d) => {
        if (!d) return '<span class="ov-hm-cell is-pad" aria-hidden="true"></span>';
        const v = pickVal(d);
        const lv = toLv(v);
        const tip = `${d.date} · ${fmtNum(d.tokens)} token · ${d.requests} 次请求 · ${fmtCost(d.costUsd ?? 0, true)}`;
        return `<span class="ov-hm-cell is-l${lv}" title="${esc(tip)}"></span>`;
      })
      .join('');

    bodyHtml = `
      <div class="ov-hm-wrap">
        <div class="ov-hm-months" style="grid-template-columns:repeat(${Math.max(1, displayMonths.length)},minmax(0,1fr));">
          ${displayMonths.map((lbl) => `<span class="ps-mono">${esc(lbl)}</span>`).join('')}
        </div>
        <div class="ov-hm-body">
          <div class="ov-hm-weekdays">
            <span>周一</span>
            <span></span>
            <span>周三</span>
            <span></span>
            <span>周五</span>
            <span></span>
            <span>周日</span>
          </div>
          <div class="ov-hm-grid" style="grid-template-columns:repeat(${weekCount},minmax(0,1fr));">${cellsHtml}</div>
        </div>
      </div>
    `;
  }

  return `
    <section class="ps-card ov-heatmap-card" aria-label="近 53 周用量热力图">
      <div class="ov-card-bar">
        <div class="ov-card-bar-title">
          <span class="ov-card-heading">用量热力图</span>
          <span class="ov-card-sub">近 53 周</span>
        </div>
        <div class="ov-card-bar-right">
          <div class="ov-hm-legend" aria-hidden="true">
            <span>少</span>
            <span class="ov-hm-sq is-l0"></span>
            <span class="ov-hm-sq is-l1"></span>
            <span class="ov-hm-sq is-l2"></span>
            <span class="ov-hm-sq is-l3"></span>
            <span class="ov-hm-sq is-l4"></span>
            <span>多</span>
          </div>
          ${renderPsSegmented(heatMetricOpts, metric, esc)}
        </div>
      </div>
      ${bodyHtml}
    </section>
  `;
}

/** 底部融合明细/速度卡片（对齐 ADG design/modules/overview-activity.tsx OverviewActivityCard） */
export function renderOverviewActivityCard(opts: {
  totalRequests: number;
  tokInput: number;
  tokOutput: number;
  tokCache: number;
  rawLogs: Array<RequestLogRow & { cacheDropped?: boolean }>;
  dimRows: UsageDimensionRow[];
  state: UsageDashboardUiState;
  esc: (s: string) => string;
}): string {
  const { totalRequests, tokInput, tokOutput, tokCache, rawLogs, dimRows, state, esc } = opts;
  const q = state.logQuery.trim().toLowerCase();

  const filteredLogs = rawLogs.filter((row) => {
    if (state.selectedSeries) {
      const mShort = shortModelName(row.modelName);
      if (row.modelName !== state.selectedSeries && mShort !== state.selectedSeries) {
        return false;
      }
    }
    if (q && !`${row.conversationTitle} ${row.modelName} ${inferProvider(row.modelName)}`.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const filteredSpeedRows = dimRows.filter((row) => {
    if (state.selectedSeries && row.key !== state.selectedSeries && row.label !== state.selectedSeries) {
      return false;
    }
    if (q && !`${row.label} ${row.key} ${inferProvider(row.key)}`.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const speedRows = [...filteredSpeedRows].sort((r1, r2) => {
    const dir = state.speedSortDir === 'asc' ? 1 : -1;
    if (state.speedSortKey === 'ttft') {
      const aVal = r1.avgTtftMs ?? Number.POSITIVE_INFINITY;
      const bVal = r2.avgTtftMs ?? Number.POSITIVE_INFINITY;
      return (aVal - bVal) * dir;
    }
    if (state.speedSortKey === 'cache') {
      return (r1.cacheHitRate - r2.cacheHitRate) * dir;
    }
    if (state.speedSortKey === 'requests') {
      return (r1.requests - r2.requests) * dir;
    }
    const aVal = r1.avgTps ?? -1;
    const bVal = r2.avgTps ?? -1;
    return (aVal - bVal) * dir;
  });

  const maxSpeedTps = Math.max(1, ...dimRows.map((m) => m.avgTps ?? 0));
  const reqCountText =
    state.selectedSeries || q
      ? `${fmtNum(filteredLogs.length)}/${fmtNum(totalRequests)}`
      : fmtNum(totalRequests);

  const activityTabs = [
    {
      id: 'requests',
      label: `请求明细 · ${reqCountText}`,
      btnClass: 'ov-activity-tab-btn',
      dataAttr: 'data-activity-tab="requests"'
    },
    {
      id: 'speed',
      label: `模型速度 · ${dimRows.length}`,
      btnClass: 'ov-activity-tab-btn',
      dataAttr: 'data-activity-tab="speed"'
    }
  ];

  const sortAttr = (key: UsageSpeedSortKey) =>
    state.speedSortKey === key ? `aria-sort="${state.speedSortDir === 'asc' ? 'ascending' : 'descending'}"` : '';

  const tableHtml =
    state.activityTab === 'requests'
      ? filteredLogs.length > 0
        ? `
          <div class="ud-table-region ov-table-region" tabindex="0" role="region" aria-labelledby="ud-req-caption">
            <table class="ud-table ud-req-table ov-table">
              <caption id="ud-req-caption" class="sr-only">全局请求访问明细记录</caption>
              <thead>
                <tr>
                  <th scope="col">时间</th>
                  <th scope="col">模型</th>
                  <th scope="col" class="r">输入</th>
                  <th scope="col" class="r">输出</th>
                  <th scope="col" class="r">命中率</th>
                  <th scope="col" class="r">费用</th>
                  <th scope="col" class="r">首字</th>
                  <th scope="col" class="r">耗时</th>
                  <th scope="col" class="r">速度</th>
                  <th scope="col" class="r">状态</th>
                </tr>
              </thead>
              <tbody>
                ${filteredLogs
                  .slice(0, 120)
                  .map((r) => {
                    const totalIn = r.totalInputTokens ?? r.inputTokens + r.cacheReadTokens;
                    const dur = r.durationMs ?? r.streamingMs;
                    const inTip = `新增输入 ${fmtNum(r.inputTokens)} + 缓存读取 ${fmtNum(r.cacheReadTokens)}`;
                    const outTip =
                      r.thinkingTokens > 0
                        ? `总输出 ${fmtNum(r.outputTokens)}（含深度思考 ${fmtNum(r.thinkingTokens)}）`
                        : `总输出 ${fmtNum(r.outputTokens)}`;
                    const ok = (r.status ?? 'ok') === 'ok';
                    const actualModel = shortModelName(r.modelName);
                    return `
                      <tr class="ud-req-row" data-cid="${esc(r.conversationId)}" title="会话：${esc(r.conversationTitle)}">
                        <td class="ps-mono ps-tabular ov-td-muted">${fmtClockLog(r.timestampMs)}</td>
                        <td class="ov-td-model" title="${esc(r.modelName)}">${esc(actualModel)}</td>
                        <td class="r ps-mono ps-tabular ov-td-sec" title="${esc(inTip)}">${fmtNum(totalIn)}</td>
                        <td class="r ps-mono ps-tabular ov-td-sec" title="${esc(outTip)}">${fmtNum(r.outputTokens)}</td>
                        <td class="r ps-mono ps-tabular ov-td-sec">${r.cacheHitRate.toFixed(1)}%${r.cacheDropped ? ' <span class="badge low" style="font-size:9px;padding:0 4px;">掉</span>' : ''}</td>
                        <td class="r ps-mono ps-tabular ov-td-accent">${fmtCost(r.costUsd, true)}</td>
                        <td class="r ps-mono ps-tabular ov-td-sec">${fmtSecCompact(r.ttftMs)}</td>
                        <td class="r ps-mono ps-tabular ov-td-sec">${fmtSecCompact(dur)}</td>
                        <td class="r ps-mono ps-tabular">${r.tps !== null ? `${Math.round(r.tps)} tok/s` : '—'}</td>
                        <td class="r">
                          <span class="ov-row-status ${ok ? 'is-ok' : 'is-danger'}">
                            ${renderPsStatusDot(ok ? 'ok' : 'danger')}
                            <span>${ok ? '成功' : '异常'}</span>
                          </span>
                        </td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        `
        : '<div class="empty-hint" style="padding:28px 16px;">当前筛选条件下暂无请求记录</div>'
      : speedRows.length > 0
        ? `
          <div class="ud-table-region ov-table-region" tabindex="0" role="region" aria-labelledby="ud-speed-caption">
            <table class="ud-table ud-speed-table ov-table" id="ud-speed-table">
              <caption id="ud-speed-caption" class="sr-only">各模型输出速度排行</caption>
              <thead>
                <tr>
                  <th scope="col">模型</th>
                  <th scope="col">吞吐对比</th>
                  <th scope="col" class="r" ${sortAttr('tps')}>
                    <button type="button" class="ud-sort-btn" data-speed-sort="tps">平均速度<span class="ud-sort-ico" aria-hidden="true"></span></button>
                  </th>
                  <th scope="col" class="r" ${sortAttr('ttft')}>
                    <button type="button" class="ud-sort-btn" data-speed-sort="ttft">首字耗时<span class="ud-sort-ico" aria-hidden="true"></span></button>
                  </th>
                  <th scope="col" class="r" ${sortAttr('cache')}>
                    <button type="button" class="ud-sort-btn" data-speed-sort="cache">缓存命中<span class="ud-sort-ico" aria-hidden="true"></span></button>
                  </th>
                  <th scope="col" class="r" ${sortAttr('requests')}>
                    <button type="button" class="ud-sort-btn" data-speed-sort="requests">请求数<span class="ud-sort-ico" aria-hidden="true"></span></button>
                  </th>
                </tr>
              </thead>
              <tbody>
                ${speedRows
                  .slice(0, 20)
                  .map((row) => {
                    const barPct = row.avgTps !== null && row.avgTps > 0 ? Math.max(4, Math.min(100, Math.round((row.avgTps / maxSpeedTps) * 100))) : 0;
                    return `
                      <tr>
                        <td class="ov-td-model" title="${esc(row.key)}">${esc(row.label)}</td>
                        <td class="ov-speed-bar-cell">
                          <div class="ov-speed-track" aria-hidden="true">
                            <div class="ov-speed-fill" style="width:${barPct}%;"></div>
                          </div>
                        </td>
                        <td class="r ps-mono ps-tabular ov-td-strong" data-value="${row.avgTps ?? -1}">${row.avgTps !== null ? `${Math.round(row.avgTps)} tok/s` : '—'}</td>
                        <td class="r ps-mono ps-tabular ov-td-sec" data-value="${row.avgTtftMs ?? 9999999}">${fmtSecCompact(row.avgTtftMs)}</td>
                        <td class="r ps-mono ps-tabular ov-td-ok" data-value="${row.cacheHitRate}">${row.cacheHitRate.toFixed(1)}%</td>
                        <td class="r ps-mono ps-tabular ov-td-sec" data-value="${row.requests}">${fmtNum(row.requests)}</td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
          <div class="sr-only" id="ud-speed-sort-status" role="status"></div>
        `
        : '<div class="empty-hint" style="padding:28px 16px;">当前周期暂无模型速度样本</div>';

  return `
    <section class="ps-card ov-activity-card" aria-label="请求明细与模型速度">
      <div class="ov-card-bar">
        <div class="ov-card-bar-left">
          ${renderPsSegmented(activityTabs, state.activityTab, esc)}
          <span class="ov-bar-summary ps-mono ps-tabular">入 ${fmtNum(tokInput)} · 出 ${fmtNum(tokOutput)} · 缓 ${fmtNum(tokCache)}</span>
          ${state.selectedSeries ? `<button type="button" class="ps-btn ps-btn-secondary ov-clear-pill ud-clear-series-btn">已筛选：${esc(shortModelName(state.selectedSeries))} ×</button>` : ''}
        </div>
        <label class="ov-search-box" aria-label="筛选模型或会话">
          ${renderSettingsIcon('search', 13, 'ps-ico-muted')}
          <input id="overview-log-filter" class="ov-search-input" type="search" placeholder="筛选模型 / 会话…" value="${esc(state.logQuery)}" />
        </label>
      </div>
      ${tableHtml}
    </section>
  `;
}

/** 全局总览完整页面视图（对齐 ADG design/surfaces/overview.tsx OverviewSurface） */
export function renderUsageOverviewSection(input: UsageDashboardRenderInput): string {
  const { quota, rich, bundle, analytics: a, state, esc, loadingAnalytics } = input;

  const totalTokens = rich?.totalTokens ?? bundle?.totalTokens ?? a?.totalTokens ?? 0;
  const totalRequests = rich?.totalRequests ?? bundle?.totalRequests ?? a?.totalRequests ?? 0;
  const failedRequests = rich?.failedRequests ?? 0;
  const unpricedRequests = rich?.unpricedRequests ?? 0;
  const overallCache = rich?.overallCacheHitRate ?? bundle?.overallCacheHitRate ?? a?.overallCacheHitRate ?? 0;
  const totalCost = rich?.estimatedTotalCostUsd ?? bundle?.estimatedTotalCostUsd ?? a?.estimatedTotalCostUsd ?? 0;
  const cacheSaved = rich?.estimatedCacheSavedUsd ?? 0;

  const tokInput = rich?.totalInputTokens ?? bundle?.totalInputTokens ?? a?.totalInputTokens ?? 0;
  const tokCache = rich?.totalCacheReadTokens ?? bundle?.totalCacheReadTokens ?? a?.totalCacheReadTokens ?? 0;
  const tokOutput = rich?.totalOutputTokens ?? bundle?.totalOutputTokens ?? a?.totalOutputTokens ?? 0;

  const desktopReqs = rich?.desktopRequests ?? bundle?.desktopRequests ?? 0;
  const cliReqs = rich?.cliRequests ?? bundle?.cliRequests ?? 0;

  const avgTps = rich?.avgStreamingTps ?? a?.avgStreamingTps ?? input.activeSessionFallbackTps ?? null;
  const peakTps = rich?.peakStreamingTps ?? null;
  const timedSpeedCount = rich?.timedSpeedCount ?? 0;
  const avgTtft = rich?.avgTtftMs ?? rich?.medianTtftMs ?? a?.avgTtftMs ?? input.activeSessionFallbackTtft ?? null;

  const scannedSessions = rich?.scannedSessions ?? bundle?.scannedSessions ?? a?.scannedSessions ?? 0;
  const activeSessionsInRange = rich?.activeSessionsInRange ?? scannedSessions;
  const coverageText = loadingAnalytics
    ? '汇总中…'
    : activeSessionsInRange !== scannedSessions && scannedSessions > 0
      ? `${activeSessionsInRange}/${scannedSessions} 会话`
      : `${scannedSessions} 会话`;

  const rangeChoices = [
    { id: 'today', label: '今天', btnClass: 'usage-range-btn', dataAttr: 'data-range="today"' },
    { id: '7d', label: '近 7 天', btnClass: 'usage-range-btn', dataAttr: 'data-range="7d"' },
    { id: '30d', label: '近 30 天', btnClass: 'usage-range-btn', dataAttr: 'data-range="30d"' },
    { id: 'all', label: '全部', btnClass: 'usage-range-btn', dataAttr: 'data-range="all"' }
  ];

  const dimRows = buildDimensionRows(rich);
  const buckets = rich?.trendBuckets ?? [];
  const totalMetricValue =
    state.chartMetric === 'cost'
      ? totalCost
      : state.chartMetric === 'requests'
        ? totalRequests
        : state.chartMetric === 'speed'
          ? (avgTps ?? 0)
          : state.chartMetric === 'flow'
            ? tokInput + tokOutput
            : totalTokens;

  const heat53wDays = rich?.heatmap53w ?? bundle?.heatmap ?? a?.heatmap ?? rich?.heatmap ?? [];
  const rawLogs: Array<RequestLogRow & { cacheDropped?: boolean }> =
    rich?.recentRequests ?? bundle?.recentRequests ?? [];

  const planLabel = resolveAccountPlanLabel(quota);
  const emailMasked = quota.account?.emailMasked || '';

  return `
    <div class="ov-shell">
      <div class="ov-control-strip">
        <div class="ov-control-left">
          ${emailMasked ? `<span class="ov-account-email ps-mono">${esc(emailMasked)}</span>` : ''}
          ${
            planLabel
              ? `<span class="ov-plan-pill" title="当前登录账号订阅计划">${renderSettingsIcon('sparkles', 11)}<span>${esc(planLabel)}</span></span>`
              : ''
          }
          <button type="button" class="ps-btn ps-btn-secondary jump-tab-btn" data-jump-tab="quota">
            ${renderSettingsIcon('sliders-horizontal', 13, 'ps-ico-muted')}
            <span>默认模型</span>
          </button>
        </div>
        <div class="ov-control-right">
          <span class="ov-coverage ps-mono ps-tabular">${esc(coverageText)}</span>
          ${renderPsSegmented(rangeChoices, state.range, esc)}
        </div>
      </div>

      ${renderOverviewQuotaCard(quota, esc)}

      ${renderOverviewKpiStrip(
        {
          totalTokens,
          tokInput,
          tokOutput,
          tokCache,
          totalRequests,
          desktopReqs,
          cliReqs,
          failedRequests,
          totalCost,
          unpricedRequests,
          cacheSaved,
          overallCache,
          avgTps,
          peakTps,
          avgTtft,
          timedSpeedCount
        },
        esc
      )}

      ${renderOverviewTrendCard({
        buckets,
        dimRows,
        totalMetricValue,
        state,
        esc
      })}

      ${renderOverviewHeatmapCard(heat53wDays, state.heatMetric, esc)}

      ${renderOverviewActivityCard({
        totalRequests,
        tokInput,
        tokOutput,
        tokCache,
        rawLogs,
        dimRows,
        state,
        esc
      })}
    </div>
  `;
}

/** 绑定交互式堆叠图悬停气泡与列高亮 */
export function bindUsageChartInteractions(root: HTMLElement, esc: (s: string) => string): void {
  const stage = root.querySelector<HTMLElement>('[data-ud-chart="1"]');
  if (!stage) return;
  const svg = stage.querySelector<SVGSVGElement>('.ud-chart-svg');
  const tip = stage.querySelector<HTMLElement>('.ud-chart-tooltip');
  const band = stage.querySelector<SVGRectElement>('.ud-hover-band');
  if (!svg || !tip) return;

  const vbW = Number(stage.dataset.vbW || '692');
  const hits = [...stage.querySelectorAll<SVGRectElement>('.ud-col-hit')];

  const hideTip = () => {
    tip.style.display = 'none';
    if (band) band.style.display = 'none';
  };

  for (const hit of hits) {
    hit.addEventListener('pointerenter', () => {
      const raw = hit.dataset.tip;
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw) as {
          title: string;
          totalText: string;
          requests: number;
          items: Array<{ label: string; color: string; valText: string }>;
        };
        const rowsHtml =
          parsed.items.length > 0
            ? parsed.items
                .map(
                  (it) =>
                    `<div class="ud-tip-row"><span class="ud-tip-lbl"><i style="background:${esc(it.color)};"></i>${esc(it.label)}</span><strong class="ps-mono">${esc(it.valText)}</strong></div>`
                )
                .join('')
            : '<div class="ud-tip-row"><span class="ud-tip-lbl">该时段无调用</span></div>';
        tip.innerHTML = `
          <div class="ud-tip-head ps-mono">${esc(parsed.title)}</div>
          ${rowsHtml}
          <div class="ud-tip-foot"><span>合计</span><strong class="ps-mono">${esc(parsed.totalText)} · ${parsed.requests} 个请求</strong></div>
        `;
        const colX = Number(hit.dataset.colX || '0');
        const hitX = Number(hit.getAttribute('x') || '0');
        if (band) {
          band.setAttribute('x', hitX.toFixed(1));
          band.style.display = '';
        }
        const rect = svg.getBoundingClientRect();
        const px = (colX / vbW) * rect.width;
        const clampedX = Math.max(106, Math.min(rect.width - 106, px));
        tip.style.left = `${clampedX.toFixed(1)}px`;
        tip.style.top = '10px';
        tip.style.display = 'block';
      } catch {
        hideTip();
      }
    });
  }

  stage.addEventListener('pointerleave', hideTip);
}
