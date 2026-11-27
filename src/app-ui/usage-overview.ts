// 用量统计大盘视图（5 格一体 KPI 条 + 交互式堆叠柱/折线图与右侧模型拆分 + 53 周热力图 + 10 列精简请求明细表 + 可排序模型速度表）

import type {
  DetailedUsageBundle,
  HeatmapDay,
  RequestLogRow,
  RichModelUsageRow,
  RichUsageDashboardData,
  UsageAnalyticsSummary,
  UsageBucketSlice,
  UsageDimensionRow,
  UsageTimeRange,
  UsageTrendBucket
} from '../shared/types.js';

export type UsageChartMetric = 'tokens' | 'cost' | 'requests' | 'speed' | 'flow';
export type UsageChartType = 'bar' | 'line';
export type UsageSpeedSortKey = 'tps' | 'ttft' | 'requests';
export type UsageHeatMetric = 'tokens' | 'requests' | 'cost';

export interface UsageDashboardUiState {
  range: UsageTimeRange;
  chartMetric: UsageChartMetric;
  chartType: UsageChartType;
  selectedSeries: string | null;
  speedSortKey: UsageSpeedSortKey;
  speedSortDir: 'asc' | 'desc';
  heatMetric: UsageHeatMetric;
  logQuery: string;
}

export interface UsageDashboardRenderInput {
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
  '#4f46e5',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#06b6d4',
  '#f97316'
];

function fmtNum(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    return `${sign}${m >= 100 ? Math.round(m) : m >= 10 ? m.toFixed(1) : m.toFixed(1)}M`;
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
  return `$${usd.toFixed(2)}`;
}

function fmtSecPlain(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms <= 0) return '—';
  const sec = ms / 1000;
  if (sec < 1) return `${Math.round(ms)} ms`;
  if (sec < 10) return `${sec.toFixed(1)} 秒`;
  return `${Math.round(sec)} 秒`;
}

function fmtSecApprox(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms <= 0) return '—';
  const sec = ms / 1000;
  if (sec < 1) return `≈${Math.round(ms)}ms`;
  if (sec < 10) return `≈${sec.toFixed(1)} 秒`;
  return `≈${Math.round(sec)} 秒`;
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
  if (metric === 'speed') return val > 0 ? `${Math.round(val)} t/s` : '0';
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

function buildInteractiveChartHtml(
  buckets: UsageTrendBucket[],
  dimRows: UsageDimensionRow[],
  state: UsageDashboardUiState,
  esc: (s: string) => string
): { chartHtml: string; seriesColors: Map<string, string> } {
  const orderedSeries = [...dimRows].sort((a, b) => dimRowValue(b, state.chartMetric) - dimRowValue(a, state.chartMetric));
  const seriesColors = new Map<string, string>();
  orderedSeries.forEach((row, i) => {
    seriesColors.set(row.key, SERIES_COLORS[i % SERIES_COLORS.length]);
  });

  if (buckets.length === 0) {
    return {
      chartHtml: '<div class="empty-hint" style="padding:52px 12px;">当前时间范围内暂无可绘制的趋势数据</div>',
      seriesColors
    };
  }

  const activeSeriesKeys = state.selectedSeries
    ? [state.selectedSeries]
    : orderedSeries.slice(0, 7).map((r) => r.key);

  const w = 680;
  const h = 228;
  const padL = 44;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const baseY = padT + plotH;

  // 计算每列数值与 Y 轴上限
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
    // 未选特定系列且存在超过 7 个系列时的长尾归并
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

  const rawMax = colEntries.reduce((m, c) => Math.max(m, isSpeedMetric ? Math.max(c.totalVal, ...c.items.map((x) => x.val)) : c.totalVal), 0);
  const yMax = niceCeiling(rawMax, state.chartMetric);

  // 4 条横向网格线与 Y 轴刻度
  const gridTicks = [0, 0.25, 0.5, 0.75, 1];
  const gridSvg = gridTicks
    .map((ratio) => {
      const y = baseY - ratio * plotH;
      const val = yMax * ratio;
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="var(--p-border)" stroke-width="1" ${ratio === 0 ? '' : 'stroke-dasharray="2 3"'} />
        <text x="${padL - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="var(--p-text-dim)" font-size="10" class="mono">${esc(fmtYAxisTick(val, state.chartMetric))}</text>
      `;
    })
    .join('');

  const slotW = plotW / Math.max(1, buckets.length);
  const barW = Math.max(6, Math.min(24, slotW * 0.62));

  // X 轴均匀日期/时段标签
  const maxXTicks = buckets.length <= 8 ? buckets.length : 10;
  const xStride = Math.max(1, Math.ceil(buckets.length / maxXTicks));
  const xAxisSvg = buckets
    .map((b, i) => {
      const isLast = i === buckets.length - 1;
      if (i % xStride !== 0 && !isLast) return '';
      if (isLast && i % xStride !== 0 && buckets.length - 1 - Math.floor((buckets.length - 1) / xStride) * xStride < Math.ceil(xStride * 0.45)) {
        return '';
      }
      const cx = padL + i * slotW + slotW * 0.5;
      return `<text x="${cx.toFixed(1)}" y="${h - 7}" text-anchor="middle" fill="var(--p-text-dim)" font-size="10" class="mono">${esc(b.label)}</text>`;
    })
    .join('');

  let seriesSvg = '';
  if (state.chartType === 'line' || isSpeedMetric) {
    // 折线模式（或速度指标）：多系列折线 + 数据圆点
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
              `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.1" fill="${col}" stroke="var(--p-surface)" stroke-width="1.3" />`
          )
          .join('');
        return `<g data-series-key="${esc(key)}"><path d="${pathD}" fill="none" stroke="${col}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" />${circles}</g>`;
      })
      .join('');
  } else {
    // 堆叠柱状图模式（默认完全对齐参考图）
    seriesSvg = colEntries
      .map((ce, idx) => {
        if (ce.items.length === 0) return '';
        const x = padL + idx * slotW + (slotW - barW) * 0.5;
        let curBottom = baseY;
        return ce.items
          .map((item, sIdx) => {
            const segH = Math.max(1.5, (item.val / yMax) * plotH);
            const y = Math.max(padT, curBottom - segH);
            const actualH = Math.max(1.5, curBottom - y);
            curBottom = y;
            const isTop = sIdx === ce.items.length - 1;
            const rx = isTop ? 3 : 0;
            return `<rect class="ud-bar-seg" data-series-key="${esc(item.key)}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${actualH.toFixed(1)}" rx="${rx}" fill="${item.color}" />`;
          })
          .join('');
      })
      .join('');
  }

  // 每列透明悬停热区（携带结构化 Tooltip JSON，交互丝滑零卡顿）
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
        <rect class="ud-hover-band" x="0" y="${padT}" width="${Math.max(12, slotW).toFixed(1)}" height="${plotH}" rx="4" fill="var(--p-border)" opacity="0.42" style="display:none;pointer-events:none;" />
        ${seriesSvg}
        ${xAxisSvg}
        ${hitRectsSvg}
      </svg>
      <div class="ud-chart-tooltip" style="display:none;" role="status" aria-live="off"></div>
    </div>
  `;

  return { chartHtml, seriesColors };
}

function build53WeekHeatmapHtml(
  days53w: HeatmapDay[],
  metric: UsageHeatMetric,
  esc: (s: string) => string
): string {
  if (days53w.length === 0) {
    return '<div class="empty-hint">正在汇总最近 53 周的每日用量...</div>';
  }
  const pickVal = (d: HeatmapDay) =>
    metric === 'requests' ? d.requests : metric === 'cost' ? (d.costUsd ?? 0) : d.tokens;

  const nz = days53w
    .map(pickVal)
    .filter((v) => v > 0)
    .sort((a, b) => a - b);
  const q25 = nz[Math.floor(nz.length * 0.25)] ?? 1;
  const q50 = nz[Math.floor(nz.length * 0.5)] ?? 1;
  const q80 = nz[Math.floor(nz.length * 0.8)] ?? 1;
  const toLv = (v: number): number => {
    if (v <= 0) return 0;
    if (v >= q80) return 4;
    if (v >= q50) return 3;
    if (v >= q25) return 2;
    return 1;
  };

  // 将日期序列按周（周一至周日，7 行 × N 列）对齐，完全贴合参考图（左侧：周一 / 周三 / 周五 / 周日）
  const firstDate = new Date(`${days53w[0].date}T12:00:00`);
  const mondayOffset = (firstDate.getDay() + 6) % 7;
  const padded: Array<HeatmapDay | null> = [
    ...Array.from({ length: mondayOffset }, () => null),
    ...days53w
  ];
  const weekCount = Math.ceil(padded.length / 7);
  while (padded.length < weekCount * 7) padded.push(null);

  const monthLabels: string[] = [];
  let prevMonth = '';
  for (let w = 0; w < weekCount; w++) {
    let label = '';
    for (let r = 0; r < 7; r++) {
      const cell = padded[w * 7 + r];
      if (!cell) continue;
      const ym = cell.date.slice(0, 7);
      if (ym !== prevMonth) {
        prevMonth = ym;
        label = `${Number(cell.date.slice(5, 7))}月`;
        break;
      }
    }
    monthLabels.push(`<span class="ud-hm-month">${label}</span>`);
  }

  const cellsHtml = padded
    .map((d) => {
      if (!d) return '<span class="ud-hm-cell is-pad" aria-hidden="true"></span>';
      const v = pickVal(d);
      const lv = toLv(v);
      const tip = `${d.date} · ${fmtNum(d.tokens)} token · ${d.requests} 次请求 · ${fmtCost(d.costUsd ?? 0, true)}`;
      return `<span class="ud-hm-cell l${lv}" title="${esc(tip)}"></span>`;
    })
    .join('');

  return `
    <div class="ud-hm-scroll">
      <div class="ud-hm-months" style="grid-template-columns:repeat(${weekCount},minmax(11px,1fr));">${monthLabels.join('')}</div>
      <div class="ud-hm-body">
        <div class="ud-hm-weekdays">
          <span>周一</span>
          <span></span>
          <span>周三</span>
          <span></span>
          <span>周五</span>
          <span></span>
          <span>周日</span>
        </div>
        <div class="ud-hm-grid" style="grid-template-columns:repeat(${weekCount},minmax(11px,1fr));">${cellsHtml}</div>
      </div>
    </div>
    <div class="ud-hm-foot">
      <span class="ud-hm-legend">
        <span class="ud-hm-sq l0"></span>
        <span class="ud-hm-sq l1"></span>
        <span class="ud-hm-sq l2"></span>
        <span class="ud-hm-sq l3"></span>
        <span class="ud-hm-sq l4"></span>
      </span>
    </div>
  `;
}

export function renderUsageOverviewSection(input: UsageDashboardRenderInput): string {
  const { rich, bundle, analytics: a, state, esc, loadingAnalytics } = input;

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
  const tokThink = rich?.totalThinkingTokens ?? bundle?.totalThinkingTokens ?? a?.totalThinkingTokens ?? 0;

  const desktopReqs = rich?.desktopRequests ?? bundle?.desktopRequests ?? 0;
  const cliReqs = rich?.cliRequests ?? bundle?.cliRequests ?? 0;

  const avgTps = rich?.avgStreamingTps ?? a?.avgStreamingTps ?? input.activeSessionFallbackTps ?? null;
  const peakTps = rich?.peakStreamingTps ?? null;
  const timedSpeedCount = rich?.timedSpeedCount ?? 0;
  const avgTtft = rich?.avgTtftMs ?? rich?.medianTtftMs ?? a?.avgTtftMs ?? input.activeSessionFallbackTtft ?? null;
  const ttftCount = rich?.ttftCount ?? 0;

  const scannedSessions = rich?.scannedSessions ?? bundle?.scannedSessions ?? a?.scannedSessions ?? 0;
  const activeSessionsInRange = rich?.activeSessionsInRange ?? scannedSessions;

  const rangeChoices: Array<{ id: UsageTimeRange; label: string }> = [
    { id: 'today', label: '今天' },
    { id: '7d', label: '近 7 天' },
    { id: '30d', label: '近 30 天' },
    { id: 'all', label: '全部' }
  ];

  // 1. 堆叠趋势图与右侧模型拆分明细
  const dimRows = buildDimensionRows(rich);
  const buckets = rich?.trendBuckets ?? [];
  const { chartHtml, seriesColors } = buildInteractiveChartHtml(buckets, dimRows, state, esc);
  const sortedDimRows = [...dimRows].sort(
    (x, y) => dimRowValue(y, state.chartMetric) - dimRowValue(x, state.chartMetric)
  );

  // 2. 模型速度排行表（仅模型维度 + 列排序）
  const speedRows = [...dimRows].sort((r1, r2) => {
    const dir = state.speedSortDir === 'asc' ? 1 : -1;
    if (state.speedSortKey === 'ttft') {
      const aVal = r1.avgTtftMs ?? Number.POSITIVE_INFINITY;
      const bVal = r2.avgTtftMs ?? Number.POSITIVE_INFINITY;
      return (aVal - bVal) * dir;
    }
    if (state.speedSortKey === 'requests') {
      return (r1.requests - r2.requests) * dir;
    }
    const aVal = r1.avgTps ?? -1;
    const bVal = r2.avgTps ?? -1;
    return (aVal - bVal) * dir;
  });

  // 3. 53 周完整每日热力图
  const heat53wDays = rich?.heatmap53w ?? bundle?.heatmap ?? a?.heatmap ?? rich?.heatmap ?? [];

  // 4. 请求明细筛选
  const rawLogs: Array<RequestLogRow & { cacheDropped?: boolean }> =
    rich?.recentRequests ?? bundle?.recentRequests ?? [];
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

  const metricTabs: Array<{ id: UsageChartMetric; label: string }> = [
    { id: 'tokens', label: 'Token' },
    { id: 'cost', label: '费用' },
    { id: 'requests', label: '请求' },
    { id: 'speed', label: '速度' },
    { id: 'flow', label: '流量' }
  ];

  const sortAttr = (key: UsageSpeedSortKey) =>
    state.speedSortKey === key ? `aria-sort="${state.speedSortDir === 'asc' ? 'ascending' : 'descending'}"` : '';

  return `
    <!-- 用量统计顶部说明与时间范围条 -->
    <div class="ud-head-bar">
      <span class="ud-head-note">统计所有本地会话与 CLI 调用用量 · 覆盖 ${activeSessionsInRange} / ${scannedSessions} 个会话，按所选周期实时汇总。</span>
      <div class="ud-head-controls">
        <div class="ud-seg" role="group" aria-label="统计时间范围">
          ${rangeChoices
            .map(
              (rc) =>
                `<button type="button" class="ud-seg-btn usage-range-btn ${state.range === rc.id ? 'is-active' : ''}" data-range="${rc.id}">${rc.label}</button>`
            )
            .join('')}
        </div>
        <button type="button" id="reload-analytics-btn" class="btn is-sm">${loadingAnalytics ? '汇总中...' : '重扫'}</button>
      </div>
    </div>

    <!-- 1. 五格一体大数字 KPI 横条卡 -->
    <div class="card ud-kpi-strip" role="region" aria-label="用量核心指标">
      <div class="ud-kpi-cell">
        <div class="ud-kpi-lbl">Token</div>
        <div class="ud-kpi-val mono">${fmtNum(totalTokens)}</div>
        <div class="ud-kpi-sub mono">输入 ${fmtNum(tokInput)} · 输出 ${fmtNum(tokOutput)} · 缓存 ${fmtNum(tokCache)}</div>
      </div>

      <div class="ud-kpi-cell">
        <div class="ud-kpi-lbl">请求</div>
        <div class="ud-kpi-val mono">${fmtNum(totalRequests)}</div>
        <div class="ud-kpi-sub ${failedRequests > 0 ? 'is-err' : ''}">${failedRequests > 0 ? `${failedRequests} 次失败` : '没有失败'}</div>
      </div>

      <div class="ud-kpi-cell">
        <div class="ud-kpi-lbl">费用</div>
        <div class="ud-kpi-val is-cost mono">${fmtCost(totalCost)}${unpricedRequests > 0 ? '+' : ''}</div>
        <div class="ud-kpi-sub mono">${unpricedRequests > 0 ? `${unpricedRequests} 次调用未计价` : cacheSaved > 0.01 ? `缓存省 ${fmtCost(cacheSaved)}` : '本地折算估算'}</div>
      </div>

      <div class="ud-kpi-cell">
        <div class="ud-kpi-lbl">缓存命中率</div>
        <div class="ud-kpi-val mono">${overallCache.toFixed(2)}%</div>
        <div class="ud-cache-track" aria-hidden="true">
          <div class="ud-cache-fill" style="width:${Math.min(100, Math.max(0, overallCache)).toFixed(1)}%;"></div>
        </div>
      </div>

      <div class="ud-kpi-cell">
        <div class="ud-kpi-lbl">输出速度</div>
        <div class="ud-kpi-val-inline mono">
          <strong>${avgTps !== null ? `${Math.round(avgTps)} token/秒` : '—'}</strong>
          ${timedSpeedCount > 0 ? `<span class="ud-kpi-inline-note">${fmtInt(timedSpeedCount)} 次计时</span>` : ''}
        </div>
        <div class="ud-kpi-sub mono">${peakTps !== null ? `峰值 ${Math.round(peakTps)} token/秒 · 桌面 ${fmtNum(desktopReqs)}` : `桌面 ${fmtNum(desktopReqs)} · CLI ${fmtNum(cliReqs)}`}</div>
        <div class="ud-kpi-sub mono">${avgTtft !== null ? `首字平均 ${fmtSecPlain(avgTtft)}${ttftCount > 0 ? ` · ${fmtInt(ttftCount)} 次计时` : ''}` : '暂无首字计时样本'}</div>
      </div>
    </div>

    <!-- 2. 交互式堆叠柱图/折线图 + 右侧拆分明细列表 -->
    <div class="card ud-chart-card">
      <div class="ud-toolbar">
        <div class="ud-toolbar-group">
          <div class="ud-seg" role="group" aria-label="图表指标">
            ${metricTabs
              .map(
                (t) =>
                  `<button type="button" class="ud-seg-btn ud-chart-metric-btn ${state.chartMetric === t.id ? 'is-active' : ''}" data-chart-metric="${t.id}">${t.label}</button>`
              )
              .join('')}
          </div>
          <div class="ud-seg" role="group" aria-label="图表形态">
            <button type="button" class="ud-seg-btn ud-icon-seg ud-chart-type-btn ${state.chartType === 'bar' ? 'is-active' : ''}" data-chart-type="bar" title="堆叠柱状图" aria-label="堆叠柱状图">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="2" y="8" width="3" height="6" rx="0.8"/><rect x="6.5" y="4" width="3" height="10" rx="0.8"/><rect x="11" y="2" width="3" height="12" rx="0.8"/></svg>
            </button>
            <button type="button" class="ud-seg-btn ud-icon-seg ud-chart-type-btn ${state.chartType === 'line' ? 'is-active' : ''}" data-chart-type="line" title="趋势折线图" aria-label="趋势折线图">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="2,12 5.5,7.5 9.5,9.5 14,3.5"/></svg>
            </button>
          </div>
        </div>
      </div>

      <div class="ud-chart-body">
        <div class="ud-chart-left">
          ${chartHtml}
        </div>
        <div class="ud-split-list" role="list" aria-label="维度拆分排行">
          ${
            sortedDimRows.length > 0
              ? sortedDimRows
                  .map((row) => {
                    const col = seriesColors.get(row.key) ?? SERIES_COLORS[0];
                    const isSelected = state.selectedSeries === row.key;
                    const isDimmed = Boolean(state.selectedSeries && !isSelected);
                    const mainVal = fmtMetricValue(dimRowValue(row, state.chartMetric), state.chartMetric);
                    const speedPart = row.avgTps !== null ? `${Math.round(row.avgTps)} token/秒` : '—';
                    const timedPart = row.timedSpeedCount > 0 ? ` · ${fmtInt(row.timedSpeedCount)} 次计时` : '';
                    const ttftPart = row.avgTtftMs !== null ? `首字 ${fmtSecPlain(row.avgTtftMs)} · ` : '';
                    return `
                      <button type="button" class="ud-split-item ${isSelected ? 'is-selected' : ''} ${isDimmed ? 'is-dimmed' : ''}" data-series-pick="${esc(row.key)}" role="listitem" title="点击按「${esc(row.label)}」筛选图表与明细">
                        <div class="ud-split-top">
                          <span class="ud-split-name"><i class="ud-swatch" style="background:${col};"></i><span>${esc(row.label)}</span></span>
                          <strong class="ud-split-val mono">${esc(mainVal)}</strong>
                        </div>
                        <div class="ud-split-meta mono">${fmtNum(row.requests)} 个请求 · ${fmtCost(row.costUsd)} · ${speedPart}${timedPart}</div>
                        <div class="ud-split-meta mono">${ttftPart}命中率 ${row.cacheHitRate.toFixed(2)}% · ${Math.round(row.sharePercent)}%</div>
                      </button>
                    `;
                  })
                  .join('')
              : '<div class="empty-hint" style="padding:28px 8px;">暂无拆分数据</div>'
          }
        </div>
      </div>
    </div>

    <!-- 3. 用量热力图卡片（最近 53 周的每日用量） -->
    <div class="card ud-heatmap-card">
      <div class="card-head" style="margin-bottom:10px;">
        <div>
          <div class="card-title">用量热力图</div>
          <div class="card-meta">最近 53 周的每日用量</div>
        </div>
        <div class="ud-seg" role="group" aria-label="热力图指标">
          <button type="button" class="ud-seg-btn heat-metric-btn ${state.heatMetric === 'tokens' ? 'is-active' : ''}" data-metric="tokens">Token</button>
          <button type="button" class="ud-seg-btn heat-metric-btn ${state.heatMetric === 'requests' ? 'is-active' : ''}" data-metric="requests">请求</button>
          <button type="button" class="ud-seg-btn heat-metric-btn ${state.heatMetric === 'cost' ? 'is-active' : ''}" data-metric="cost">费用</button>
        </div>
      </div>
      ${build53WeekHeatmapHtml(heat53wDays, state.heatMetric, esc)}
    </div>

    <!-- 4. 请求统计卡片（标题 + 汇总副标题 + 检索框 + 10 列精简请求明细表） -->
    <div class="card ud-logs-card">
      <div class="card-head ud-logs-head">
        <div>
          <div class="card-title">请求统计</div>
          <div class="card-meta mono">
            ${fmtNum(totalRequests)} 个请求 · 输入 ${fmtNum(tokInput)} · 输出 ${fmtNum(tokOutput)}${tokThink > 0 ? `（含思考 ${fmtNum(tokThink)}）` : ''} · 缓存写入 0 · 缓存读取 ${fmtNum(tokCache)} · 本地明细：悬停输入/输出查看缓存与思考拆分
          </div>
        </div>
        <div class="ud-logs-actions">
          ${state.selectedSeries ? `<button type="button" class="btn is-sm ud-clear-series-btn">清除筛选：${esc(shortModelName(state.selectedSeries))} ×</button>` : ''}
          <input id="overview-log-filter" class="input ud-log-search" placeholder="筛选模型 / 会话..." value="${esc(state.logQuery)}" />
        </div>
      </div>
      ${
        filteredLogs.length > 0
          ? `<div class="ud-table-region ud-req-region" tabindex="0" role="region" aria-labelledby="ud-req-caption">
              <table class="ud-table ud-req-table">
                <caption id="ud-req-caption" class="sr-only">全局请求访问明细记录</caption>
                <thead>
                  <tr>
                    <th scope="col">时间</th>
                    <th scope="col">模型</th>
                    <th scope="col" class="r">输入</th>
                    <th scope="col" class="r">输出</th>
                    <th scope="col" class="r">缓存命中率</th>
                    <th scope="col" class="r">费用</th>
                    <th scope="col" class="r">首字耗时</th>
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
                      const durCls = !dur ? '' : dur >= 30_000 ? 'log-dur-slow' : dur >= 10_000 ? 'log-dur-mid' : 'log-dur-fast';
                      const inTip = `新增输入 ${fmtNum(r.inputTokens)} + 缓存读取 ${fmtNum(r.cacheReadTokens)}`;
                      const outTip =
                        r.thinkingTokens > 0
                          ? `总输出 ${fmtNum(r.outputTokens)}（含深度思考 ${fmtNum(r.thinkingTokens)}）`
                          : `总输出 ${fmtNum(r.outputTokens)}`;
                      const ok = (r.status ?? 'ok') === 'ok';
                      const actualModel = shortModelName(r.modelName);
                      return `
                        <tr class="ud-req-row" data-cid="${esc(r.conversationId)}" title="会话：${esc(r.conversationTitle)}">
                          <td class="mono ud-col-muted">${fmtClockLog(r.timestampMs)}</td>
                          <td class="ud-col-model mono" title="${esc(r.modelName)}">${esc(actualModel)}</td>
                          <td class="r mono" title="${esc(inTip)}">${fmtNum(totalIn)}</td>
                          <td class="r mono" title="${esc(outTip)}">${fmtNum(r.outputTokens)}</td>
                          <td class="r mono">${r.cacheHitRate.toFixed(2)}%${r.cacheDropped ? ' <span class="badge low" style="font-size:9px;padding:0 4px;">掉</span>' : ''}</td>
                          <td class="r mono log-cost">${fmtCost(r.costUsd, true)}</td>
                          <td class="r mono">${fmtSecApprox(r.ttftMs)}</td>
                          <td class="r mono ${durCls}">${fmtSecApprox(dur)}</td>
                          <td class="r mono">${r.tps !== null ? `${Math.round(r.tps)} token/秒` : '—'}</td>
                          <td class="r"><span class="log-st ${ok ? 'is-ok' : 'is-err'}">● ${ok ? '成功' : '异常'}</span></td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>`
          : '<div class="empty-hint" style="padding:26px 12px;">当前筛选条件下暂无请求记录</div>'
      }
    </div>

    <!-- 5. 模型速度独立卡片（可排序表头，遵循 sortable-table 无障碍语义） -->
    <div class="card ud-speed-card">
      <div class="card-head" style="margin-bottom:8px;">
        <div class="card-title">模型速度</div>
      </div>
      ${
        speedRows.length > 0
          ? `<div class="ud-table-region" tabindex="0" role="region" aria-labelledby="ud-speed-caption">
              <table class="ud-table ud-speed-table" id="ud-speed-table">
                <caption id="ud-speed-caption" class="sr-only">各模型输出速度排行</caption>
                <thead>
                  <tr>
                    <th scope="col">模型</th>
                    <th scope="col" class="r" ${sortAttr('tps')}>
                      <button type="button" class="ud-sort-btn" data-speed-sort="tps">速度<span class="ud-sort-ico" aria-hidden="true"></span></button>
                    </th>
                    <th scope="col" class="r" ${sortAttr('ttft')}>
                      <button type="button" class="ud-sort-btn" data-speed-sort="ttft">首字耗时<span class="ud-sort-ico" aria-hidden="true"></span></button>
                    </th>
                    <th scope="col" class="r" ${sortAttr('requests')}>
                      <button type="button" class="ud-sort-btn" data-speed-sort="requests">请求<span class="ud-sort-ico" aria-hidden="true"></span></button>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  ${speedRows
                    .slice(0, 12)
                    .map(
                      (row) => `
                    <tr>
                      <td class="ud-model-name mono">${esc(row.label)}</td>
                      <td class="r mono" data-value="${row.avgTps ?? -1}">${row.avgTps !== null ? `${Math.round(row.avgTps)} token/秒` : '—'}</td>
                      <td class="r mono" data-value="${row.avgTtftMs ?? 9999999}">${fmtSecPlain(row.avgTtftMs)}</td>
                      <td class="r mono" data-value="${row.requests}">${fmtInt(row.requests)}</td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
            <div class="sr-only" id="ud-speed-sort-status" role="status"></div>`
          : '<div class="empty-hint">当前周期暂无模型速度样本</div>'
      }
    </div>
  `;
}

/** 绑定交互式堆叠图悬停气泡与侧栏系列联动高亮 */
export function bindUsageChartInteractions(root: HTMLElement, esc: (s: string) => string): void {
  const stage = root.querySelector<HTMLElement>('[data-ud-chart="1"]');
  if (!stage) return;
  const svg = stage.querySelector<SVGSVGElement>('.ud-chart-svg');
  const tip = stage.querySelector<HTMLElement>('.ud-chart-tooltip');
  const band = stage.querySelector<SVGRectElement>('.ud-hover-band');
  if (!svg || !tip) return;

  const vbW = Number(stage.dataset.vbW || '680');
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
                    `<div class="ud-tip-row"><span class="ud-tip-lbl"><i style="background:${esc(it.color)};"></i>${esc(it.label)}</span><strong class="mono">${esc(it.valText)}</strong></div>`
                )
                .join('')
            : '<div class="ud-tip-row"><span class="ud-tip-lbl">该时段无调用</span></div>';
        tip.innerHTML = `
          <div class="ud-tip-head mono">${esc(parsed.title)}</div>
          ${rowsHtml}
          <div class="ud-tip-foot"><span>合计</span><strong class="mono">${esc(parsed.totalText)} · ${parsed.requests} 个请求</strong></div>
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
