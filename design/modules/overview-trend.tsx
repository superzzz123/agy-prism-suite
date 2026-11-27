import { Frame, Icon } from 'adg';
import { PanelCard } from '../components/card';
import { SegmentedControl } from '../components/controls';
import {
  OVERVIEW_CHART_METRICS,
  OVERVIEW_DEFAULT,
  type ChartSeriesIndex,
  type OverviewFixture,
} from '../fixtures/overview';

const SERIES_FILL: Record<ChartSeriesIndex, string> = {
  1: 'fill-chart-1',
  2: 'fill-chart-2',
  3: 'fill-chart-3',
  4: 'fill-chart-4',
  5: 'fill-chart-5',
};

const SERIES_BG: Record<ChartSeriesIndex, string> = {
  1: 'bg-chart-1',
  2: 'bg-chart-2',
  3: 'bg-chart-3',
  4: 'bg-chart-4',
  5: 'bg-chart-5',
};

export function OverviewTrendCard({
  data,
  selectedModelKey,
}: {
  data: OverviewFixture;
  selectedModelKey?: string;
}) {
  const plotLeft = 50;
  const plotTop = 12;
  const plotW = 630;
  const plotH = 232;
  const plotBottom = plotTop + plotH;
  const stepX = plotW / data.trendBuckets.length;
  const barW = 13;

  const maxRequests = Math.max(...data.models.map((m) => m.requests));
  const maxCost = Math.max(...data.models.map((m) => m.costUsd));
  const maxTps = Math.max(...data.models.map((m) => m.tps));
  const maxCache = Math.max(...data.models.map((m) => m.cacheHitRate));

  return (
    <PanelCard class="shrink-0 overflow-hidden">
      <div class="flex items-center justify-between gap-4 border-b border-border px-4 py-3">
        <div class="flex items-center gap-2">
          <SegmentedControl options={OVERVIEW_CHART_METRICS} activeId="tokens" />
          <div class="inline-flex shrink-0 items-center gap-[2px] rounded-control bg-segment-track p-[2px]">
            <span class="inline-flex h-[24px] w-[28px] items-center justify-center rounded-control border border-segment-active-border bg-segment-active text-text shadow-card">
              <Icon name="bar-chart-2" size={13} />
            </span>
            <span class="inline-flex h-[24px] w-[28px] items-center justify-center rounded-control border border-transparent text-text-secondary">
              <Icon name="trending-up" size={13} />
            </span>
          </div>
        </div>
        <span class="font-mono text-caption text-text-muted tabular-nums">
          {data.trendSummary}
        </span>
      </div>

      <div class="grid grid-cols-[minmax(0,1fr)_356px] divide-x divide-border">
        <div class="flex flex-col justify-center px-4 py-3">
          <svg width="692" height="272" viewBox="0 0 692 272" class="h-[272px] w-full">
            {data.yAxisLabels.map((lbl, idx) => {
              const y = Math.round(plotTop + (plotH * idx) / 4);
              const isBase = idx === data.yAxisLabels.length - 1;
              return (
                <g>
                  <line
                    x1={plotLeft}
                    y1={y}
                    x2={plotLeft + plotW}
                    y2={y}
                    stroke-width="1"
                    stroke-dasharray={isBase ? undefined : '3 3'}
                    class="stroke-border"
                  />
                  <text
                    x={plotLeft - 8}
                    y={y + 4}
                    text-anchor="end"
                    class="fill-text-muted font-mono text-[10px]"
                  >
                    {lbl}
                  </text>
                </g>
              );
            })}

            {data.trendBuckets.map((bucket, bIdx) => {
              const x = Math.round(plotLeft + bIdx * stepX + (stepX - barW) / 2);
              let cursorY = plotBottom;
              return (
                <g>
                  {bucket.segments.map((val, sIdx) => {
                    if (val <= 0) return null;
                    const series = (sIdx + 1) as ChartSeriesIndex;
                    const h = Math.max(2, Math.round((val / 100) * plotH));
                    cursorY -= h;
                    const isTop = bucket.segments.slice(sIdx + 1).every((n) => n <= 0);
                    return (
                      <rect
                        x={x}
                        y={cursorY}
                        width={barW}
                        height={h}
                        rx={isTop ? 2 : 0}
                        class={SERIES_FILL[series]}
                      />
                    );
                  })}
                  {bucket.showTick ? (
                    <text
                      x={x + Math.round(barW / 2)}
                      y={plotBottom + 20}
                      text-anchor="middle"
                      class="fill-text-muted font-mono text-[10px]"
                    >
                      {bucket.dateLabel}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </svg>
        </div>

        <div class="flex flex-col gap-1 p-3">
          {data.models.map((row) => {
            const selected = selectedModelKey === row.key;
            const rowCls = selected
              ? 'border-accent-border bg-accent-surface'
              : 'border-transparent bg-transparent';
            const topCls = 'font-semibold text-accent-text';
            return (
              <div class={`flex flex-col gap-1 rounded-control border px-2.5 py-2 ${rowCls}`}>
                <div class="flex items-center justify-between gap-2">
                  <div class="flex min-w-0 items-center gap-2">
                    <span class={`h-[8px] w-[8px] shrink-0 rounded-pill ${SERIES_BG[row.series]}`} />
                    <span class="truncate text-meta font-medium text-text">{row.label}</span>
                  </div>
                  <div class="flex shrink-0 items-baseline gap-1.5 font-mono tabular-nums">
                    <span class="text-meta font-semibold text-text">{row.tokensLabel}</span>
                    <span class="text-caption text-text-muted">{row.sharePercent}%</span>
                  </div>
                </div>
                <div class="h-[3px] w-full overflow-hidden rounded-pill bg-surface-subtle">
                  <div
                    class={`h-full rounded-pill ${SERIES_BG[row.series]}`}
                    style={`width:${row.sharePercent}%`}
                  />
                </div>
                <div class="flex items-center gap-1 truncate font-mono text-caption text-text-muted tabular-nums">
                  <span class={row.requests === maxRequests ? topCls : ''}>
                    {row.requestsLabel} 请求
                  </span>
                  <span>·</span>
                  <span class={row.costUsd === maxCost ? topCls : ''}>{row.costLabel}</span>
                  <span>·</span>
                  <span class={row.tps === maxTps ? topCls : ''}>{row.speedLabel}</span>
                  <span>·</span>
                  <span class={row.cacheHitRate === maxCache ? topCls : ''}>
                    命中 {row.cacheRateLabel}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </PanelCard>
  );
}

export default () => (
  <Frame
    name="default"
    width={1112}
    locale="zh-CN"
    note="光学棱镜低饱和五通道趋势图 + 右侧五模型完整展示（按指标维度高亮榜首数值）"
  >
    <OverviewTrendCard data={OVERVIEW_DEFAULT} />
  </Frame>
);
