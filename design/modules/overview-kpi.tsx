import { Frame } from 'adg';
import { PanelCard } from '../components/card';
import { OVERVIEW_DEFAULT, type OverviewFixture } from '../fixtures/overview';

export function OverviewKpiStrip({ kpis }: { kpis: OverviewFixture['kpis'] }) {
  const hitWidth = `${Math.max(0, Math.min(100, kpis.cacheHitPercent))}%`;

  return (
    <PanelCard class="grid shrink-0 grid-cols-5 divide-x divide-border">
      <div class="flex min-w-0 flex-col gap-1.5 px-4 py-3.5">
        <span class="text-caption font-medium text-text-muted">Token</span>
        <span class="font-mono text-[22px] leading-tight font-semibold text-text tabular-nums">
          {kpis.tokens}
        </span>
        <span class="truncate font-mono text-caption text-text-muted tabular-nums">
          {kpis.tokensBreakdown}
        </span>
      </div>

      <div class="flex min-w-0 flex-col gap-1.5 px-4 py-3.5">
        <span class="text-caption font-medium text-text-muted">请求</span>
        <span class="font-mono text-[22px] leading-tight font-semibold text-text tabular-nums">
          {kpis.requests}
        </span>
        <span class="truncate font-mono text-caption text-text-muted tabular-nums">
          {kpis.failedCount > 0
            ? `${kpis.requestSplit} · ${kpis.failedCount} 失败`
            : kpis.requestSplit}
        </span>
      </div>

      <div class="flex min-w-0 flex-col gap-1.5 px-4 py-3.5">
        <span class="text-caption font-medium text-text-muted">估算费用</span>
        <span class="font-mono text-[22px] leading-tight font-semibold text-accent-text tabular-nums">
          {kpis.cost}
        </span>
        <span class="truncate font-mono text-caption text-text-muted tabular-nums">
          {kpis.cacheSaved}
        </span>
      </div>

      <div class="flex min-w-0 flex-col gap-1.5 px-4 py-3.5">
        <span class="text-caption font-medium text-text-muted">缓存命中率</span>
        <span class="font-mono text-[22px] leading-tight font-semibold text-text tabular-nums">
          {kpis.cacheHitRate}
        </span>
        <div class="mt-[4px] h-[5px] w-full overflow-hidden rounded-pill bg-surface-subtle">
          <div class="h-full rounded-pill bg-accent" style={`width:${hitWidth}`} />
        </div>
      </div>

      <div class="flex min-w-0 flex-col gap-1.5 px-4 py-3.5">
        <span class="text-caption font-medium text-text-muted">输出速度</span>
        <div class="flex items-baseline gap-1 font-mono leading-tight tabular-nums">
          <span class="text-[22px] font-semibold text-text">{kpis.speedValue}</span>
          <span class="text-caption text-text-muted">{kpis.speedUnit}</span>
        </div>
        <span class="truncate font-mono text-caption text-text-muted tabular-nums">
          {kpis.speedSub}
        </span>
      </div>
    </PanelCard>
  );
}

export default () => (
  <Frame
    name="default"
    width={1112}
    locale="zh-CN"
    note="五格等高 KPI 指标条：统一 22px 等宽主字号与单行精炼副指标，失败计数温和后置"
  >
    <OverviewKpiStrip kpis={OVERVIEW_DEFAULT.kpis} />
  </Frame>
);
