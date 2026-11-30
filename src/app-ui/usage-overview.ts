// 全局总览视图（对齐 ADG design/surfaces/overview.tsx 与 design/modules/overview-*.tsx）
// 模块结构：单行控制带 + 双池平铺配额卡 + 五格等高 KPI + 五通道光学趋势与模型拆分 + 53 周光学青热力图 + 融合明细/速度卡

import { normalizePluginLocale, pickLocaleText } from '../i18n/locale-utils.js';
import type {
  BurnAuditReport,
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
  burnAudit?: BurnAuditReport | null;
  burnAuditLoading?: boolean;
  burnAuditExpanded?: boolean;
  activeSessionFallbackTps: number | null;
  activeSessionFallbackTtft: number | null;
  loadingAnalytics: boolean;
  state: UsageDashboardUiState;
  esc: (s: string) => string;
  locale?: string;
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

function rangeLabel(range: UsageTimeRange, locale?: string): string {
  if (range === 'today') return pickLocaleText(locale, '今天', 'Today');
  if (range === '7d') return pickLocaleText(locale, '近 7 天', '7 Days');
  if (range === '30d') return pickLocaleText(locale, '近 30 天', '30 Days');
  return pickLocaleText(locale, '全部', 'All');
}

const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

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

export function fmtQuotaResetText(resetAtMs: number | null, locale?: string): string {
  if (!resetAtMs) return pickLocaleText(locale, '未计重置', 'No reset timer');
  const diff = resetAtMs - Date.now();
  if (diff <= 0) return pickLocaleText(locale, '即将重置', 'Resetting soon');
  const totalSec = Math.floor(diff / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (d > 0) return pickLocaleText(locale, `${d} 天 ${h} 时后重置`, `Resets in ${d}d ${h}h`);
  if (h > 0) return pickLocaleText(locale, `${h} 时 ${m} 分后重置`, `Resets in ${h}h ${m}m`);
  return pickLocaleText(locale, `${m} 分 ${s} 秒后重置`, `Resets in ${m}m ${s}s`);
}

function quotaStateLabel(state: QuotaState | string, locale?: string): string {
  const map: Record<string, [string, string, string]> = {
    available: ['充裕', '充裕', 'Healthy'],
    low: ['偏低', '偏低', 'Low'],
    exhausted: ['已耗尽', '已耗盡', 'Exhausted'],
    no_permission: ['权限受限', '權限受限', 'Restricted'],
    stale: ['待刷新', '待重新整理', 'Stale'],
    error: ['异常', '異常', 'Error'],
    unknown: ['未知', '未知', 'Unknown']
  };
  const row = map[state];
  return row ? pickLocaleText(locale, row[0], row[2]) : state;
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

function inferProvider(modelName: string, locale?: string): string {
  const m = (modelName || '').toLowerCase();
  if (m.includes('gemini') || m.includes('gemma')) return 'Google';
  if (m.includes('claude')) return 'Anthropic';
  if (m.includes('gpt') || m.includes('o1') || m.includes('o3') || m.includes('o4')) return 'OpenAI';
  if (m.includes('deepseek')) return 'DeepSeek';
  if (m.includes('qwen')) return 'Qwen';
  return pickLocaleText(locale, '本地会话', 'Local');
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

function renderQuotaWindowItem(b: QuotaBucketItem, esc: (s: string) => string, locale?: string): string {
  const t = (cn: string, en: string) => pickLocaleText(locale, cn, en);
  const radius = 18;
  const circ = Math.round(2 * Math.PI * radius);
  const clampedPct = Math.max(0, Math.min(100, Math.round(b.remainingPercent)));
  const dashOffset = Math.round(circ * (1 - Math.max(0, Math.min(1, b.remainingFraction))));
  const tone = quotaTone(b.state);
  const strokeColor = quotaToneColorVar(tone);
  const winLabel = b.window === '5h'
    ? t('5 小时窗口', '5-Hour Window')
    : b.window === 'weekly'
      ? t('7 天周窗口', '7-Day Window')
      : b.window;
  const rateText = b.pacePercentPerHour !== null ? `~${b.pacePercentPerHour}%/h` : t('采样累积中', 'Sampling…');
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
      paceVerdict = t('消耗快于时间', 'Faster than pace');
      paceCls = 'is-warning';
    } else if (usedPct + 12 < elapsedPct) {
      paceVerdict = t('余量宽裕', 'Plenty left');
      paceCls = 'is-ok';
    } else {
      paceVerdict = t('节奏平稳', 'On pace');
      paceCls = 'is-ok';
    }
  } else if (clampedPct >= 100) {
    paceVerdict = t('满额待用', 'Full quota');
    paceCls = 'is-ok';
  }

  const paceTitle = t(
    `色条=已消耗 ${usedPct}%${elapsedPct !== null ? ` · 竖线=窗口时间已过 ${elapsedPct}%` : ''}`,
    `Bar = ${usedPct}% used${elapsedPct !== null ? ` · Marker = ${elapsedPct}% window elapsed` : ''}`
  );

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
          <span class="ov-quota-reset" data-reset-ms="${b.resetAtMs ?? 0}">${esc(fmtQuotaResetText(b.resetAtMs, locale))}</span>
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
export function renderOverviewQuotaCard(quota: QuotaSnapshot, esc: (s: string) => string, locale?: string): string {
  const t = (cn: string, en: string) => pickLocaleText(locale, cn, en);
  if (quota.groups.length === 0) {
    return `
      <section class="ps-card ov-quota-card" aria-label="${esc(t('实时模型配额余量', 'Live model quota'))}">
        <div class="empty-hint" style="padding:20px 16px;">${esc(quota.errorMessage || t('暂未读取到共享配额数据，请点击顶栏刷新重试', 'No shared quota data yet. Click Refresh above to retry.'))}</div>
      </section>
    `;
  }

  const singlePool = quota.groups.length === 1;
  return `
    <section class="ps-card ov-quota-card${singlePool ? ' is-single' : ''}" aria-label="${esc(t('实时模型配额余量', 'Live model quota'))}">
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
                  <span>${esc(quotaStateLabel(g.state, locale))}</span>
                </span>
              </div>
              <div class="ov-quota-windows">
                ${orderedBuckets.map((b) => renderQuotaWindowItem(b, esc, locale)).join('')}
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
export function renderOverviewKpiStrip(kpi: OverviewKpiData, esc: (s: string) => string, locale?: string): string {
  const t = (cn: string, en: string) => pickLocaleText(locale, cn, en);
  const hitWidth = Math.max(0, Math.min(100, kpi.overallCache)).toFixed(1);
  const reqParts: string[] = [];
  if (kpi.desktopReqs > 0 || kpi.cliReqs > 0) {
    reqParts.push(t(`桌面 ${fmtNum(kpi.desktopReqs)} · CLI ${fmtNum(kpi.cliReqs)}`, `Desktop ${fmtNum(kpi.desktopReqs)} · CLI ${fmtNum(kpi.cliReqs)}`));
  }
  if (kpi.failedRequests > 0) {
    reqParts.push(t(`${fmtInt(kpi.failedRequests)} 失败`, `${fmtInt(kpi.failedRequests)} failed`));
  }
  const reqSub = reqParts.length > 0 ? reqParts.join(' · ') : t('暂无失败记录', 'No errors');

  const costSub =
    kpi.unpricedRequests > 0
      ? t(`${fmtInt(kpi.unpricedRequests)} 次未计价`, `${fmtInt(kpi.unpricedRequests)} unpriced`)
      : kpi.cacheSaved > 0.01
        ? t(`缓存节省 ${fmtCost(kpi.cacheSaved)}`, `Cache saved ${fmtCost(kpi.cacheSaved)}`)
        : t('本地折算估算', 'Local estimate');

  const speedSubParts: string[] = [];
  if (kpi.peakTps !== null) speedSubParts.push(t(`峰值 ${fmtInt(kpi.peakTps)}`, `Peak ${fmtInt(kpi.peakTps)}`));
  if (kpi.avgTtft !== null) speedSubParts.push(t(`首字 ${fmtSecCompact(kpi.avgTtft)}`, `TTFT ${fmtSecCompact(kpi.avgTtft)}`));
  const speedSub = speedSubParts.length > 0 ? speedSubParts.join(' · ') : t('暂无计时样本', 'No timing samples');
  const speedTitle = kpi.timedSpeedCount > 0 ? t(`基于 ${fmtInt(kpi.timedSpeedCount)} 次流式输出计时样本`, `Based on ${fmtInt(kpi.timedSpeedCount)} timed streaming turns`) : '';

  return `
    <section class="ps-card ov-kpi-strip" role="region" aria-label="${esc(t('用量核心指标', 'Usage KPI summary'))}">
      <div class="ov-kpi-cell">
        <span class="ov-kpi-lbl">Token</span>
        <span class="ov-kpi-val ps-mono ps-tabular">${fmtNum(kpi.totalTokens)}</span>
        <span class="ov-kpi-sub ps-mono ps-tabular" title="${esc(t(`输入 ${fmtNum(kpi.tokInput)} · 输出 ${fmtNum(kpi.tokOutput)} · 缓存读取 ${fmtNum(kpi.tokCache)}`, `In ${fmtNum(kpi.tokInput)} · Out ${fmtNum(kpi.tokOutput)} · Cache ${fmtNum(kpi.tokCache)}`))}">${t(`入 ${fmtNum(kpi.tokInput)} · 出 ${fmtNum(kpi.tokOutput)} · 缓 ${fmtNum(kpi.tokCache)}`, `In ${fmtNum(kpi.tokInput)} · Out ${fmtNum(kpi.tokOutput)} · C ${fmtNum(kpi.tokCache)}`)}</span>
      </div>

      <div class="ov-kpi-cell">
        <span class="ov-kpi-lbl">${t('请求', 'Requests')}</span>
        <span class="ov-kpi-val ps-mono ps-tabular">${fmtNum(kpi.totalRequests)}</span>
        <span class="ov-kpi-sub ps-mono ps-tabular">${esc(reqSub)}</span>
      </div>

      <div class="ov-kpi-cell">
        <span class="ov-kpi-lbl">${t('估算费用', 'Est. Cost')}</span>
        <span class="ov-kpi-val is-accent ps-mono ps-tabular">${fmtCost(kpi.totalCost)}${kpi.unpricedRequests > 0 ? '+' : ''}</span>
        <span class="ov-kpi-sub ps-mono ps-tabular">${esc(costSub)}</span>
      </div>

      <div class="ov-kpi-cell">
        <span class="ov-kpi-lbl">${t('缓存命中率', 'Cache Hit')}</span>
        <span class="ov-kpi-val ps-mono ps-tabular">${kpi.overallCache.toFixed(2)}%</span>
        <div class="ov-kpi-progress" aria-hidden="true">
          <div class="ov-kpi-progress-fill" style="width:${hitWidth}%;"></div>
        </div>
      </div>

      <div class="ov-kpi-cell"${speedTitle ? ` title="${esc(speedTitle)}"` : ''}>
        <span class="ov-kpi-lbl">${t('输出速度', 'Output Speed')}</span>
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
  esc: (s: string) => string,
  locale?: string
): { chartHtml: string; seriesColors: Map<string, string>; peakLabel: string | null } {
  const t = (cn: string, en: string) => pickLocaleText(locale, cn, en);
  const orderedSeries = [...dimRows].sort(
    (a, b) => dimRowValue(b, state.chartMetric) - dimRowValue(a, state.chartMetric)
  );
  const seriesColors = new Map<string, string>();
  orderedSeries.forEach((row, i) => {
    seriesColors.set(row.key, SERIES_COLORS[i % SERIES_COLORS.length]);
  });

  if (buckets.length === 0) {
    return {
      chartHtml: `<div class="empty-hint" style="padding:72px 12px;">${t('当前时间范围内暂无可绘制的趋势数据', 'No trend data in this time range')}</div>`,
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
        items.push({ key: '__other__', label: t('其他', 'Other'), color: '#94a3b8', val: otherVal, reqs: otherReqs });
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
      <svg class="ud-chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(t('用量趋势分布图', 'Usage trend chart'))}">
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
  locale?: string;
}): string {
  const { buckets, dimRows, totalMetricValue, state, esc, locale } = opts;
  const t = (cn: string, en: string) => pickLocaleText(locale, cn, en);
  const { chartHtml, seriesColors, peakLabel } = buildInteractiveChartHtml(buckets, dimRows, state, esc, locale);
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
    { id: 'cost', label: t('费用', 'Cost') },
    { id: 'requests', label: t('请求', 'Requests') },
    { id: 'speed', label: t('速度', 'Speed') },
    { id: 'flow', label: t('流量', 'Traffic') }
  ];

  const rangeLbl = rangeLabel(state.range, locale);
  const summaryVerb = state.chartMetric === 'speed' ? t('均值', 'Avg') : t('合计', 'Total');
  const isEn = normalizePluginLocale(locale) === 'en';
  const summaryText = isEn
    ? `${rangeLbl} ${summaryVerb}: ${fmtMetricValue(totalMetricValue, state.chartMetric)}${peakLabel ? ` · Peak ${peakLabel}` : ''}`
    : `${rangeLbl}${summaryVerb} ${fmtMetricValue(totalMetricValue, state.chartMetric)}${peakLabel ? ` · 峰值 ${peakLabel}` : ''}`;

  const barTitle = t('堆叠柱状图', 'Stacked bar chart');
  const lineTitle = t('趋势折线图', 'Trend line chart');

  return `
    <section class="ps-card ov-trend-card" aria-label="${esc(t('用量趋势与模型拆分', 'Usage trend & model breakdown'))}">
      <div class="ov-card-bar">
        <div class="ov-card-bar-left">
          ${renderPsSegmented(
            metricTabs.map((mt) => ({
              id: mt.id,
              label: mt.label,
              btnClass: 'ud-chart-metric-btn',
              dataAttr: `data-chart-metric="${mt.id}"`
            })),
            state.chartMetric,
            esc
          )}
          <div class="ps-segmented" role="group" aria-label="${esc(t('图表形态', 'Chart style'))}">
            <button type="button" class="ps-seg-btn ov-icon-seg ud-chart-type-btn${state.chartType === 'bar' ? ' is-active' : ''}" data-chart-type="bar" title="${esc(barTitle)}" aria-label="${esc(barTitle)}" aria-pressed="${state.chartType === 'bar' ? 'true' : 'false'}">
              ${renderSettingsIcon('bar-chart-2', 13)}
            </button>
            <button type="button" class="ps-seg-btn ov-icon-seg ud-chart-type-btn${state.chartType === 'line' ? ' is-active' : ''}" data-chart-type="line" title="${esc(lineTitle)}" aria-label="${esc(lineTitle)}" aria-pressed="${state.chartType === 'line' ? 'true' : 'false'}">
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
        <div class="ov-model-list" role="list" aria-label="${esc(t('模型用量排行', 'Model usage ranking'))}">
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
                      <button type="button" class="ov-model-row${isSelected ? ' is-selected' : ''}${isDimmed ? ' is-dimmed' : ''}" data-series-pick="${esc(row.key)}" role="listitem" title="${esc(t(`点击按「${row.label}」筛选趋势与明细`, `Filter trend & logs by ${row.label}`))}">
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
                          <span class="${isTopReq ? 'ov-metric-top' : ''}">${fmtNum(row.requests)} ${t('请求', 'req')}</span>
                          <span>·</span>
                          <span class="${isTopCost ? 'ov-metric-top' : ''}">${fmtCost(row.costUsd)}</span>
                          <span>·</span>
                          <span class="${isTopTps ? 'ov-metric-top' : ''}">${speedText}</span>
                          <span>·</span>
                          <span class="${isTopCache ? 'ov-metric-top' : ''}">${t('命中', 'Hit')} ${row.cacheHitRate.toFixed(1)}%</span>
                        </div>
                      </button>
                    `;
                  })
                  .join('')
              : `<div class="empty-hint" style="padding:32px 8px;">${t('暂无模型拆分数据', 'No model breakdown data')}</div>`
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
  esc: (s: string) => string,
  locale?: string
): string {
  const t = (cn: string, en: string) => pickLocaleText(locale, cn, en);
  const isEn = normalizePluginLocale(locale) === 'en';
  const heatMetricOpts = [
    { id: 'tokens', label: 'Token', btnClass: 'heat-metric-btn', dataAttr: 'data-metric="tokens"' },
    { id: 'requests', label: t('请求', 'Requests'), btnClass: 'heat-metric-btn', dataAttr: 'data-metric="requests"' },
    { id: 'cost', label: t('费用', 'Cost'), btnClass: 'heat-metric-btn', dataAttr: 'data-metric="cost"' }
  ];

  let bodyHtml = `<div class="empty-hint" style="padding:20px 16px;">${t('正在汇总近 53 周的每日用量…', 'Aggregating 53-week daily usage…')}</div>`;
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
          const mNum = Number(cell.date.slice(5, 7));
          distinctMonths.push(isEn ? (EN_MONTHS[mNum - 1] ?? `${mNum}`) : `${mNum}月`);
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
        const tip = t(
          `${d.date} · ${fmtNum(d.tokens)} token · ${d.requests} 次请求 · ${fmtCost(d.costUsd ?? 0, true)}`,
          `${d.date} · ${fmtNum(d.tokens)} tok · ${d.requests} req · ${fmtCost(d.costUsd ?? 0, true)}`
        );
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
            <span>${t('周一', 'Mon')}</span>
            <span></span>
            <span>${t('周三', 'Wed')}</span>
            <span></span>
            <span>${t('周五', 'Fri')}</span>
            <span></span>
            <span>${t('周日', 'Sun')}</span>
          </div>
          <div class="ov-hm-grid" style="grid-template-columns:repeat(${weekCount},minmax(0,1fr));">${cellsHtml}</div>
        </div>
      </div>
    `;
  }

  return `
    <section class="ps-card ov-heatmap-card" aria-label="${esc(t('近 53 周用量热力图', '53-week usage heatmap'))}">
      <div class="ov-card-bar">
        <div class="ov-card-bar-title">
          <span class="ov-card-heading">${t('用量热力图', 'Usage Heatmap')}</span>
          <span class="ov-card-sub">${t('近 53 周', 'Last 53 weeks')}</span>
        </div>
        <div class="ov-card-bar-right">
          <div class="ov-hm-legend" aria-hidden="true">
            <span>${t('少', 'Less')}</span>
            <span class="ov-hm-sq is-l0"></span>
            <span class="ov-hm-sq is-l1"></span>
            <span class="ov-hm-sq is-l2"></span>
            <span class="ov-hm-sq is-l3"></span>
            <span class="ov-hm-sq is-l4"></span>
            <span>${t('多', 'More')}</span>
          </div>
          ${renderPsSegmented(heatMetricOpts, metric, esc)}
        </div>
      </div>
      ${bodyHtml}
    </section>
  `;
}

/** 内部共用：一次过滤生成活动明细/速度表格体与计数文本，供整卡渲染与搜索框局部更新复用。 */
function buildOverviewActivityBody(opts: {
  totalRequests: number;
  rawLogs: Array<RequestLogRow & { cacheDropped?: boolean }>;
  dimRows: UsageDimensionRow[];
  state: UsageDashboardUiState;
  esc: (s: string) => string;
  locale?: string;
}): { tableHtml: string; reqCountText: string } {
  const { totalRequests, rawLogs, dimRows, state, esc, locale } = opts;
  const t = (cn: string, en: string) => pickLocaleText(locale, cn, en);
  const q = state.logQuery.trim().toLowerCase();

  const filteredLogs = rawLogs.filter((row) => {
    if (state.selectedSeries) {
      const mShort = shortModelName(row.modelName);
      if (row.modelName !== state.selectedSeries && mShort !== state.selectedSeries) {
        return false;
      }
    }
    if (q && !`${row.conversationTitle} ${row.modelName} ${inferProvider(row.modelName, locale)}`.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const filteredSpeedRows = dimRows.filter((row) => {
    if (state.selectedSeries && row.key !== state.selectedSeries && row.label !== state.selectedSeries) {
      return false;
    }
    if (q && !`${row.label} ${row.key} ${inferProvider(row.key, locale)}`.toLowerCase().includes(q)) {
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

  const sortAttr = (key: UsageSpeedSortKey) =>
    state.speedSortKey === key ? `aria-sort="${state.speedSortDir === 'asc' ? 'ascending' : 'descending'}"` : '';

  const tableHtml =
    state.activityTab === 'requests'
      ? filteredLogs.length > 0
        ? `
          <div class="ud-table-region ov-table-region" tabindex="0" role="region" aria-labelledby="ud-req-caption">
            <table class="ud-table ud-req-table ov-table">
              <caption id="ud-req-caption" class="sr-only">${t('全局请求访问明细记录', 'Global request activity log')}</caption>
              <thead>
                <tr>
                  <th scope="col">${t('时间', 'Time')}</th>
                  <th scope="col">${t('模型', 'Model')}</th>
                  <th scope="col" class="r">${t('输入', 'Input')}</th>
                  <th scope="col" class="r">${t('输出', 'Output')}</th>
                  <th scope="col" class="r">${t('命中率', 'Hit %')}</th>
                  <th scope="col" class="r">${t('费用', 'Cost')}</th>
                  <th scope="col" class="r">${t('首字', 'TTFT')}</th>
                  <th scope="col" class="r">${t('耗时', 'Time')}</th>
                  <th scope="col" class="r">${t('速度', 'Speed')}</th>
                  <th scope="col" class="r">${t('状态', 'Status')}</th>
                </tr>
              </thead>
              <tbody>
                ${filteredLogs
                  .slice(0, 120)
                  .map((r) => {
                    const totalIn = r.totalInputTokens ?? r.inputTokens + r.cacheReadTokens;
                    const dur = r.durationMs ?? r.streamingMs;
                    const inTip = t(
                      `新增输入 ${fmtNum(r.inputTokens)} + 缓存读取 ${fmtNum(r.cacheReadTokens)}`,
                      `New input ${fmtNum(r.inputTokens)} + Cache read ${fmtNum(r.cacheReadTokens)}`
                    );
                    const outTip =
                      r.thinkingTokens > 0
                        ? t(
                            `总输出 ${fmtNum(r.outputTokens)}（含深度思考 ${fmtNum(r.thinkingTokens)}）`,
                            `Total output ${fmtNum(r.outputTokens)} (incl. thinking ${fmtNum(r.thinkingTokens)})`
                          )
                        : t(`总输出 ${fmtNum(r.outputTokens)}`, `Total output ${fmtNum(r.outputTokens)}`);
                    const ok = (r.status ?? 'ok') === 'ok';
                    const actualModel = shortModelName(r.modelName);
                    return `
                      <tr class="ud-req-row" data-cid="${esc(r.conversationId)}" title="${esc(t(`会话：${r.conversationTitle}`, `Session: ${r.conversationTitle}`))}">
                        <td class="ps-mono ps-tabular ov-td-muted">${fmtClockLog(r.timestampMs)}</td>
                        <td class="ov-td-model" title="${esc(r.modelName)}">${esc(actualModel)}</td>
                        <td class="r ps-mono ps-tabular ov-td-sec" title="${esc(inTip)}">${fmtNum(totalIn)}</td>
                        <td class="r ps-mono ps-tabular ov-td-sec" title="${esc(outTip)}">${fmtNum(r.outputTokens)}</td>
                        <td class="r ps-mono ps-tabular ov-td-sec">${r.cacheHitRate.toFixed(1)}%${r.cacheDropped ? ` <span class="badge low" style="font-size:9px;padding:0 4px;">${t('掉', 'Drop')}</span>` : ''}</td>
                        <td class="r ps-mono ps-tabular ov-td-accent">${fmtCost(r.costUsd, true)}</td>
                        <td class="r ps-mono ps-tabular ov-td-sec">${fmtSecCompact(r.ttftMs)}</td>
                        <td class="r ps-mono ps-tabular ov-td-sec">${fmtSecCompact(dur)}</td>
                        <td class="r ps-mono ps-tabular">${r.tps !== null ? `${Math.round(r.tps)} tok/s` : '—'}</td>
                        <td class="r">
                          <span class="ov-row-status ${ok ? 'is-ok' : 'is-danger'}">
                            ${renderPsStatusDot(ok ? 'ok' : 'danger')}
                            <span>${ok ? t('成功', 'OK') : t('异常', 'Err')}</span>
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
        : `<div class="empty-hint" style="padding:28px 16px;">${t('当前筛选条件下暂无请求记录', 'No requests match the current filter')}</div>`
      : speedRows.length > 0
        ? `
          <div class="ud-table-region ov-table-region" tabindex="0" role="region" aria-labelledby="ud-speed-caption">
            <table class="ud-table ud-speed-table ov-table" id="ud-speed-table">
              <caption id="ud-speed-caption" class="sr-only">${t('各模型输出速度排行', 'Model output speed ranking')}</caption>
              <thead>
                <tr>
                  <th scope="col">${t('模型', 'Model')}</th>
                  <th scope="col">${t('吞吐对比', 'Throughput')}</th>
                  <th scope="col" class="r" ${sortAttr('tps')}>
                    <button type="button" class="ud-sort-btn" data-speed-sort="tps">${t('平均速度', 'Avg Speed')}<span class="ud-sort-ico" aria-hidden="true"></span></button>
                  </th>
                  <th scope="col" class="r" ${sortAttr('ttft')}>
                    <button type="button" class="ud-sort-btn" data-speed-sort="ttft">${t('首字耗时', 'TTFT')}<span class="ud-sort-ico" aria-hidden="true"></span></button>
                  </th>
                  <th scope="col" class="r" ${sortAttr('cache')}>
                    <button type="button" class="ud-sort-btn" data-speed-sort="cache">${t('缓存命中', 'Cache Hit')}<span class="ud-sort-ico" aria-hidden="true"></span></button>
                  </th>
                  <th scope="col" class="r" ${sortAttr('requests')}>
                    <button type="button" class="ud-sort-btn" data-speed-sort="requests">${t('请求数', 'Requests')}<span class="ud-sort-ico" aria-hidden="true"></span></button>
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
        : `<div class="empty-hint" style="padding:28px 16px;">${t('当前周期暂无模型速度样本', 'No model speed samples in this range')}</div>`;

  return { tableHtml, reqCountText };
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
  locale?: string;
}): string {
  const { totalRequests, tokInput, tokOutput, tokCache, rawLogs, dimRows, state, esc, locale } = opts;
  const t = (cn: string, en: string) => pickLocaleText(locale, cn, en);
  const { tableHtml, reqCountText } = buildOverviewActivityBody({ totalRequests, rawLogs, dimRows, state, esc, locale });

  const activityTabs = [
    {
      id: 'requests',
      label: `${t('请求明细', 'Requests')} · ${reqCountText}`,
      btnClass: 'ov-activity-tab-btn',
      dataAttr: 'data-activity-tab="requests"'
    },
    {
      id: 'speed',
      label: `${t('模型速度', 'Model Speed')} · ${dimRows.length}`,
      btnClass: 'ov-activity-tab-btn',
      dataAttr: 'data-activity-tab="speed"'
    }
  ];

  return `
    <section class="ps-card ov-activity-card" aria-label="${esc(t('请求明细与模型速度', 'Request activity & model speed'))}">
      <div class="ov-card-bar">
        <div class="ov-card-bar-left">
          ${renderPsSegmented(activityTabs, state.activityTab, esc)}
          <span class="ov-bar-summary ps-mono ps-tabular">${t(`入 ${fmtNum(tokInput)} · 出 ${fmtNum(tokOutput)} · 缓 ${fmtNum(tokCache)}`, `In ${fmtNum(tokInput)} · Out ${fmtNum(tokOutput)} · Cache ${fmtNum(tokCache)}`)}</span>
          ${state.selectedSeries ? `<button type="button" class="ps-btn ps-btn-secondary ov-clear-pill ud-clear-series-btn">${t('已筛选：', 'Filtered: ')}${esc(shortModelName(state.selectedSeries))} ×</button>` : ''}
        </div>
        <label class="ov-search-box" aria-label="${esc(t('筛选模型或会话', 'Filter model or session'))}">
          ${renderSettingsIcon('search', 13, 'ps-ico-muted')}
          <input id="overview-log-filter" class="ov-search-input" type="search" placeholder="${esc(t('筛选模型 / 会话…', 'Filter model / chat…'))}" value="${esc(state.logQuery)}" />
        </label>
      </div>
      <div id="ov-activity-body">${tableHtml}</div>
    </section>
  `;
}

/** 仅重新渲染活动明细表格与请求计数（供搜索输入框局部更新，避免整页重建打断中文 IME） */
export function renderUsageActivityTablePartial(input: {
  rich: RichUsageDashboardData | null;
  bundle: DetailedUsageBundle | null;
  analytics: UsageAnalyticsSummary | null;
  state: UsageDashboardUiState;
  esc: (s: string) => string;
  locale?: string;
}): { bodyHtml: string; reqTabLabel: string } {
  const { rich, bundle, analytics: a, state, esc, locale } = input;
  const totalRequests = rich?.totalRequests ?? bundle?.totalRequests ?? a?.totalRequests ?? 0;
  const rawLogs: Array<RequestLogRow & { cacheDropped?: boolean }> =
    rich?.recentRequests ?? bundle?.recentRequests ?? [];
  const dimRows = buildDimensionRows(rich);
  const { tableHtml, reqCountText } = buildOverviewActivityBody({ totalRequests, rawLogs, dimRows, state, esc, locale });
  return { bodyHtml: tableHtml, reqTabLabel: `${pickLocaleText(locale, '请求明细', 'Requests')} · ${reqCountText}` };
}

/** 渲染紧凑高密度的「额度消耗体检」卡片（默认单行体检条，展开查看 4x 核验、水位分桶、Swarm/档位拆解与 Top 会话） */
function renderOverviewBurnAuditCard(opts: {
  audit: BurnAuditReport | null | undefined;
  loading: boolean;
  expanded: boolean;
  esc: (s: string) => string;
  locale?: string;
}): string {
  const { audit, loading, expanded, esc, locale } = opts;
  const t = (cn: string, en: string) => pickLocaleText(locale, cn, en);

  if (!audit) {
    return `
      <section class="ps-card ov-audit-card" aria-label="${esc(t('额度消耗体检', 'Burn & Cache-Loop Audit'))}">
        <div class="ov-audit-head">
          <div class="ov-audit-head-left">
            <span class="ov-audit-title">${esc(t('额度消耗体检', 'Burn Audit'))}</span>
            <span class="ov-audit-summary">${esc(loading ? t('正在扫描本地会话与日志…', 'Scanning local sessions & logs…') : t('点击扫描 4x 风险、长循环缓读与 Swarm 占比', 'Scan 4x risk, long-loop cache re-reads & Swarm share'))}</span>
          </div>
          <div class="ov-audit-actions">
            <button type="button" id="burn-audit-refresh-btn" class="ps-btn ps-btn-secondary ps-btn-xs"${loading ? ' disabled' : ''}>${esc(loading ? t('体检中…', 'Scanning…') : t('立即体检', 'Run Audit'))}</button>
          </div>
        </div>
      </section>
    `;
  }

  const swarmRow = audit.sourceBreakdown.find((s) => s.id === 'swarm_worker');
  const xhighRow = audit.effortBreakdown.find((e) => e.id === 'xhigh');
  const isRisky4x = audit.customAgentRisk.status === 'warn';
  const isHeavyLoop = audit.over200kTokenSharePercent >= 50 || (audit.compactionCount === 0 && audit.over200kTokenSharePercent >= 30);

  const driverBadge = isRisky4x
    ? { cls: 'is-danger', text: t('检出 4x/ACP 风险', '4x/ACP Risk') }
    : isHeavyLoop
      ? { cls: 'is-warn', text: t('长循环缓读放大', 'Cache-Loop Burn') }
      : (swarmRow?.sharePercent ?? 0) >= 25
        ? { cls: 'is-warn', text: t('Swarm 并发放大', 'Swarm Amplified') }
        : (xhighRow?.sharePercent ?? 0) >= 75
          ? { cls: 'is-info', text: t('高配档位偏多', 'XHigh Heavy') }
          : { cls: 'is-ok', text: t('结构健康 · 零 4x', 'Healthy · No 4x') };

  const step1Txt = audit.step1BaselineMedianTokens > 0
    ? `${(audit.step1BaselineMedianTokens / 1000).toFixed(1)}K`
    : '—';

  const roleBadgeLabel = (role: string) => {
    if (role === 'swarm') return 'Swarm';
    if (role === 'subagent') return t('子代理', 'Sub');
    if (role === 'cron') return 'Cron';
    if (role === 'cli') return 'CLI';
    return t('主对话', 'Main');
  };

  const detailBody = expanded
    ? `
      <div class="ov-audit-body">
        <div class="ov-audit-meta-strip">
          <span class="ov-audit-meta-pill ${isRisky4x ? 'is-danger' : 'is-ok'}" title="${esc(audit.customAgentRisk.summary)}">
            ${esc(isRisky4x ? t('4x/ACP：发现风险', '4x/ACP: Risk found') : t('4x/ACP：未触发', '4x/ACP: Clean'))}
          </span>
          <span class="ov-audit-meta-pill">
            ${esc(t(`真实 API 报错：${audit.errorBreakdown.apiNetworkErrors} 次 (${audit.errorBreakdown.apiErrorRatePercent}%)`, `API Errors: ${audit.errorBreakdown.apiNetworkErrors} (${audit.errorBreakdown.apiErrorRatePercent}%)`))}
          </span>
          <span class="ov-audit-meta-pill">
            ${esc(t(`工具编辑失败：${audit.errorBreakdown.toolEditErrors} 次`, `Tool Edit Errors: ${audit.errorBreakdown.toolEditErrors}`))}
          </span>
          <span class="ov-audit-meta-pill ${audit.sidecarHealth.status === 'warn' ? 'is-warn' : ''}">
            ${esc(t(`Sidecar 重启：${audit.sidecarHealth.restarts24h} 次 (0 Token)`, `Sidecar Restarts: ${audit.sidecarHealth.restarts24h} (0 Token)`))}
          </span>
          ${audit.cliStep1BaselineMedianTokens > 0 ? `<span class="ov-audit-meta-pill">${esc(t(`CLI 基底：${(audit.cliStep1BaselineMedianTokens / 1000).toFixed(1)}K`, `CLI Base: ${(audit.cliStep1BaselineMedianTokens / 1000).toFixed(1)}K`))}</span>` : ''}
        </div>

        <div class="ov-audit-grid">
          <div class="ov-audit-col">
            <div class="ov-audit-subhead">${esc(t('单步上下文水位消耗分桶', 'Input Burn by Context Size'))}</div>
            ${audit.contextBuckets
              .map((b) => {
                const hot = b.id === '200-350k' || b.id === '350k+';
                return `
                  <div class="ov-audit-bar-row">
                    <span class="ov-audit-bar-lbl ps-mono">${esc(b.label)}</span>
                    <div class="ov-audit-bar-track">
                      <span class="ov-audit-bar-fill${hot ? ' is-hot' : ''}" style="width:${Math.min(100, b.tokenSharePercent).toFixed(1)}%"></span>
                    </div>
                    <span class="ov-audit-bar-val ps-mono ps-tabular">${b.tokenSharePercent.toFixed(1)}% · ${fmtNum(b.totalInputTokens)}</span>
                  </div>
                `;
              })
              .join('')}
          </div>

          <div class="ov-audit-col">
            <div class="ov-audit-subhead">${esc(t('来源拆解与思考档位占比', 'Source Split & Reasoning Effort'))}</div>
            ${audit.sourceBreakdown
              .filter((s) => s.steps > 0 || s.id === 'main_chat' || s.id === 'swarm_worker')
              .map(
                (s) => `
                  <div class="ov-audit-bar-row">
                    <span class="ov-audit-bar-lbl">${esc(s.label)}</span>
                    <div class="ov-audit-bar-track">
                      <span class="ov-audit-bar-fill${s.id === 'swarm_worker' && s.sharePercent >= 25 ? ' is-warn' : ''}" style="width:${Math.min(100, s.sharePercent).toFixed(1)}%"></span>
                    </div>
                    <span class="ov-audit-bar-val ps-mono ps-tabular">${s.sharePercent.toFixed(1)}% · ${fmtNum(s.totalInputTokens)}</span>
                  </div>
                `
              )
              .join('')}
            <div class="ov-audit-effort-chips">
              ${audit.effortBreakdown
                .map(
                  (e) =>
                    `<span class="ov-audit-chip${e.id === 'xhigh' && e.sharePercent >= 70 ? ' is-warn' : ''} ps-mono ps-tabular">${esc(e.label)} ${e.sharePercent.toFixed(1)}%</span>`
                )
                .join('')}
            </div>
          </div>
        </div>

        ${
          audit.topSessions.length > 0
            ? `
          <div class="ov-audit-top">
            <div class="ov-audit-subhead">${esc(t('消耗最高会话 Top 5', 'Top 5 Heaviest Sessions'))}</div>
            <div class="ov-audit-top-list">
              ${audit.topSessions
                .slice(0, 5)
                .map(
                  (s) => `
                    <div class="ov-audit-top-row">
                      <span class="ov-audit-role-tag is-${esc(s.role)}">${esc(roleBadgeLabel(s.role))}</span>
                      <span class="ov-audit-top-title" title="${esc(s.title)}">${esc(s.title)}</span>
                      <span class="ov-audit-top-stat ps-mono ps-tabular">${fmtNum(s.totalInputTokens)} · ${esc(t('峰值', 'Peak'))} ${fmtNum(s.peakContextTokens)} · ${s.steps}${esc(t('步', 'st'))}</span>
                    </div>
                  `
                )
                .join('')}
            </div>
          </div>
        `
            : ''
        }

        <div class="ov-audit-recs">
          ${audit.recommendations
            .slice(0, 3)
            .map(
              (r) => `
                <div class="ov-audit-rec is-${esc(r.severity)}">
                  <strong>${esc(r.title)}</strong>
                  <span>${esc(r.detail)}</span>
                </div>
              `
            )
            .join('')}
        </div>
      </div>
    `
    : '';

  return `
    <section class="ps-card ov-audit-card" aria-label="${esc(t('额度消耗体检', 'Burn & Cache-Loop Audit'))}">
      <div class="ov-audit-head">
        <div class="ov-audit-head-left">
          <span class="ov-audit-title">${esc(t('额度消耗体检', 'Burn Audit'))}</span>
          <span class="ov-audit-badge ${driverBadge.cls}">${esc(driverBadge.text)}</span>
          <div class="ov-audit-kpis ps-mono ps-tabular">
            <span class="${audit.over200kTokenSharePercent >= 50 ? 'is-hot' : ''}">${esc(t('>200K 占', '>200K'))} ${audit.over200kTokenSharePercent.toFixed(1)}%</span>
            <span class="${audit.compactionCount === 0 && audit.over200kTokenSharePercent >= 30 ? 'is-hot' : ''}">${esc(t('压缩', 'Compact'))} ${audit.compactionCount}</span>
            <span>${esc(t('缓读', 'Cache'))} ${audit.cacheReadRatioPercent.toFixed(1)}%</span>
            <span>Swarm ${(swarmRow?.sharePercent ?? 0).toFixed(1)}%</span>
            <span>${esc(t('基底', 'Base'))} ${step1Txt}</span>
          </div>
        </div>
        <div class="ov-audit-actions">
          <button type="button" id="burn-audit-toggle-btn" class="ps-btn ps-btn-secondary ps-btn-xs" aria-expanded="${expanded ? 'true' : 'false'}">${esc(expanded ? t('收起详情', 'Collapse') : t('展开归因', 'Details'))}</button>
          <button type="button" id="burn-audit-refresh-btn" class="ps-btn ps-btn-secondary ps-btn-xs"${loading ? ' disabled' : ''}>${esc(loading ? t('体检中…', 'Scanning…') : t('刷新', 'Refresh'))}</button>
        </div>
      </div>
      ${detailBody}
    </section>
  `;
}

/** 全局总览完整页面视图（对齐 ADG design/surfaces/overview.tsx OverviewSurface） */
export function renderUsageOverviewSection(input: UsageDashboardRenderInput): string {
  const { quota, rich, bundle, analytics: a, burnAudit, burnAuditLoading, burnAuditExpanded, state, esc, loadingAnalytics, locale } = input;
  const t = (cn: string, en: string) => pickLocaleText(locale, cn, en);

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
    ? t('汇总中…', 'Summarizing…')
    : activeSessionsInRange !== scannedSessions && scannedSessions > 0
      ? t(`${activeSessionsInRange}/${scannedSessions} 会话`, `${activeSessionsInRange}/${scannedSessions} chats`)
      : t(`${scannedSessions} 会话`, `${scannedSessions} chats`);

  const rangeChoices = (['today', '7d', '30d', 'all'] as const).map((r) => ({
    id: r,
    label: rangeLabel(r, locale),
    btnClass: 'usage-range-btn',
    dataAttr: `data-range="${r}"`
  }));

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
              ? `<span class="ov-plan-pill" title="${esc(t('当前登录账号订阅计划', 'Active account subscription plan'))}">${renderSettingsIcon('sparkles', 11)}<span>${esc(planLabel)}</span></span>`
              : ''
          }
          <button type="button" class="ps-btn ps-btn-secondary jump-tab-btn" data-jump-tab="quota">
            ${renderSettingsIcon('sliders-horizontal', 13, 'ps-ico-muted')}
            <span>${t('默认模型', 'Default Model')}</span>
          </button>
        </div>
        <div class="ov-control-right">
          <span class="ov-coverage ps-mono ps-tabular">${esc(coverageText)}</span>
          ${renderPsSegmented(rangeChoices, state.range, esc)}
        </div>
      </div>

      ${renderOverviewQuotaCard(quota, esc, locale)}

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
        esc,
        locale
      )}

      ${renderOverviewBurnAuditCard({
        audit: burnAudit,
        loading: Boolean(burnAuditLoading),
        expanded: Boolean(burnAuditExpanded),
        esc,
        locale
      })}

      ${renderOverviewTrendCard({
        buckets,
        dimRows,
        totalMetricValue,
        state,
        esc,
        locale
      })}

      ${renderOverviewHeatmapCard(heat53wDays, state.heatMetric, esc, locale)}

      ${renderOverviewActivityCard({
        totalRequests,
        tokInput,
        tokOutput,
        tokCache,
        rawLogs,
        dimRows,
        state,
        esc,
        locale
      })}
    </div>
  `;
}

/** 绑定交互式堆叠图悬停气泡与列高亮 */
export function bindUsageChartInteractions(root: HTMLElement, esc: (s: string) => string, locale?: string): void {
  const t = (cn: string, en: string) => pickLocaleText(locale, cn, en);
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

  const parsedCache = new WeakMap<Element, string>();
  for (const hit of hits) {
    hit.addEventListener('pointerenter', () => {
      const raw = hit.dataset.tip;
      if (!raw) return;
      try {
        let html = parsedCache.get(hit);
        if (!html) {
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
              : `<div class="ud-tip-row"><span class="ud-tip-lbl">${t('该时段无调用', 'No calls in this period')}</span></div>`;
          html = `
            <div class="ud-tip-head ps-mono">${esc(parsed.title)}</div>
            ${rowsHtml}
            <div class="ud-tip-foot"><span>${t('合计', 'Total')}</span><strong class="ps-mono">${esc(parsed.totalText)} · ${t(`${parsed.requests} 个请求`, `${parsed.requests} req`)}</strong></div>
          `;
          parsedCache.set(hit, html);
        }
        // 先读几何尺寸再写 DOM，消除写后读引发的强制同步布局
        const rect = svg.getBoundingClientRect();
        const colX = Number(hit.dataset.colX || '0');
        const hitX = Number(hit.getAttribute('x') || '0');
        const px = (colX / vbW) * rect.width;
        const clampedX = Math.max(106, Math.min(rect.width - 106, px));
        tip.innerHTML = html;
        if (band) {
          band.setAttribute('x', hitX.toFixed(1));
          band.style.display = '';
        }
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
