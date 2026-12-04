import { Frame, Icon } from 'adg';
import { ActionButton, SegmentedControl } from '../components/controls';
import {
  OVERVIEW_DEFAULT,
  OVERVIEW_RANGE_OPTIONS,
  type OverviewFixture,
} from '../fixtures/overview';
import { OverviewActivityCard } from '../modules/overview-activity';
import { OverviewHeatmapCard } from '../modules/overview-heatmap';
import { OverviewKpiStrip } from '../modules/overview-kpi';
import { OverviewQuotaCard } from '../modules/overview-quota';
import { OverviewTrendCard } from '../modules/overview-trend';
import { SettingsHeader } from '../modules/settings-header';

export function OverviewSurface({
  data,
  activityView = 'requests',
}: {
  data: OverviewFixture;
  activityView?: 'requests' | 'speed';
}) {
  return (
    <div class="flex h-[1320px] w-[1160px] flex-col overflow-hidden bg-canvas font-ui text-text">
      <SettingsHeader
        syncedAt={data.syncedAt}
        activeThemeLabel={data.activeThemeLabel}
        activeTab="overview"
      />

      <main class="flex min-h-0 flex-1 justify-center overflow-hidden px-3 py-4">
        <div class="flex w-full max-w-[1136px] flex-col gap-3.5">
          <div class="flex shrink-0 items-center justify-between gap-4">
            <div class="flex min-w-0 items-center gap-2.5">
              <span class="font-mono text-meta text-text-secondary">{data.emailMasked}</span>
              <span class="inline-flex h-[22px] shrink-0 items-center gap-1 rounded-pill border border-accent-border bg-accent-surface px-2.5 text-caption font-medium text-accent-text whitespace-nowrap">
                <Icon name="sparkles" size={11} class="shrink-0" />
                <span>{data.planTier}</span>
              </span>
              <ActionButton label="默认模型" icon="sliders-horizontal" />
            </div>

            <div class="flex shrink-0 items-center gap-2.5">
              <span class="font-mono text-caption text-text-muted tabular-nums">
                {data.sessionCoverage}
              </span>
              <SegmentedControl options={OVERVIEW_RANGE_OPTIONS} activeId={data.activeRange} />
            </div>
          </div>

          <OverviewQuotaCard pools={data.pools} />
          <OverviewKpiStrip kpis={data.kpis} />
          <OverviewTrendCard data={data} />
          <OverviewHeatmapCard data={data} />
          <OverviewActivityCard data={data} activeView={activityView} />
        </div>
      </main>
    </div>
  );
}

export default () => (
  <Frame
    name="default"
    fixture="overview"
    capture={{ page: true, viewport: '1160x1320' }}
    width={1160}
    height={1320}
    locale="zh-CN"
    note="全局总览生产表面：精简全宽顶栏（复用宿主品牌栏）+ 单行控制带 + 双池平铺配额 + 等高五格 KPI + 五通道趋势拆分 + 53 周光学青热力图 + 融合明细/速度卡"
  >
    <OverviewSurface data={OVERVIEW_DEFAULT} />
  </Frame>
);
