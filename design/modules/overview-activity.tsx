import { Frame, Icon } from 'adg';
import { PanelCard } from '../components/card';
import { SegmentedControl, StatusDot } from '../components/controls';
import { OVERVIEW_DEFAULT, type OverviewFixture } from '../fixtures/overview';

export function OverviewActivityCard({
  data,
  activeView = 'requests',
}: {
  data: OverviewFixture;
  activeView?: 'requests' | 'speed';
}) {
  const tabs = [
    { id: 'requests', label: data.requestsCountLabel },
    { id: 'speed', label: data.modelsCountLabel },
  ] as const;

  return (
    <PanelCard class="shrink-0 overflow-hidden">
      <div class="flex items-center justify-between gap-4 border-b border-border px-4 py-3">
        <div class="flex items-center gap-3">
          <SegmentedControl options={tabs} activeId={activeView} />
          <span class="font-mono text-caption text-text-muted tabular-nums">
            {data.activitySummary}
          </span>
        </div>
        <div class="inline-flex h-[28px] w-[210px] items-center gap-2 rounded-control border border-border bg-surface-subtle px-2.5 text-meta text-text-muted">
          <Icon name="search" size={13} class="shrink-0" />
          <span class="truncate">筛选模型 / 会话…</span>
        </div>
      </div>

      {activeView === 'requests' ? (
        <div class="w-full overflow-hidden">
          <div class="grid grid-cols-[80px_minmax(0,1.6fr)_78px_74px_82px_74px_74px_74px_92px_68px] items-center gap-2 border-b border-border bg-surface-subtle px-4 py-2 text-caption font-medium text-text-muted">
            <span>时间</span>
            <span>模型</span>
            <span class="text-right">输入</span>
            <span class="text-right">输出</span>
            <span class="text-right">命中率</span>
            <span class="text-right">费用</span>
            <span class="text-right">首字</span>
            <span class="text-right">耗时</span>
            <span class="text-right">速度</span>
            <span class="text-right">状态</span>
          </div>
          <div class="divide-y divide-border">
            {data.recentRequests.map((r) => (
              <div class="grid grid-cols-[80px_minmax(0,1.6fr)_78px_74px_82px_74px_74px_74px_92px_68px] items-center gap-2 px-4 py-2.5 font-mono text-meta tabular-nums">
                <span class="text-text-muted">{r.time}</span>
                <span class="truncate font-ui font-medium text-text">{r.model}</span>
                <span class="text-right text-text-secondary">{r.input}</span>
                <span class="text-right text-text-secondary">{r.output}</span>
                <span class="text-right text-text-secondary">{r.cacheHit}</span>
                <span class="text-right text-accent-text">{r.cost}</span>
                <span class="text-right text-text-secondary">{r.ttft}</span>
                <span class="text-right text-text-secondary">{r.duration}</span>
                <span class="text-right text-text">{r.speed}</span>
                <span class="inline-flex items-center justify-end gap-1.5 font-ui text-caption">
                  <StatusDot tone={r.ok ? 'ok' : 'danger'} />
                  <span class={r.ok ? 'text-ok-text' : 'text-danger'}>
                    {r.ok ? '成功' : '异常'}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div class="w-full overflow-hidden">
          <div class="grid grid-cols-[minmax(0,1.5fr)_220px_110px_110px_100px_90px] items-center gap-3 border-b border-border bg-surface-subtle px-4 py-2 text-caption font-medium text-text-muted">
            <span>模型</span>
            <span>吞吐对比</span>
            <span class="text-right">平均速度</span>
            <span class="text-right">首字耗时</span>
            <span class="text-right">缓存命中</span>
            <span class="text-right">请求数</span>
          </div>
          <div class="divide-y divide-border">
            {data.models.map((m) => (
              <div class="grid grid-cols-[minmax(0,1.5fr)_220px_110px_110px_100px_90px] items-center gap-3 px-4 py-2.5 font-mono text-meta tabular-nums">
                <span class="truncate font-ui font-medium text-text">{m.label}</span>
                <div class="h-[6px] w-full overflow-hidden rounded-pill bg-surface-subtle">
                  <div
                    class="h-full rounded-pill bg-accent"
                    style={`width:${m.speedPercent}%`}
                  />
                </div>
                <span class="text-right font-medium text-text">{m.speedLabel}</span>
                <span class="text-right text-text-secondary">{m.ttftLabel}</span>
                <span class="text-right text-ok-text">{m.cacheRateLabel}</span>
                <span class="text-right text-text-secondary">{m.requestsLabel}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </PanelCard>
  );
}

export default () => [
  <Frame
    name="default"
    width={1112}
    locale="zh-CN"
    note="底部融合明细卡片（请求明细视图）：合并原独立请求表与速度表，减少整页滚动长度"
  >
    <OverviewActivityCard data={OVERVIEW_DEFAULT} activeView="requests" />
  </Frame>,
  <Frame
    name="speed"
    width={1112}
    locale="zh-CN"
    note="底部融合明细卡片（模型速度视图）：内置横向吞吐对比条与首字/命中率指标"
  >
    <OverviewActivityCard data={OVERVIEW_DEFAULT} activeView="speed" />
  </Frame>,
];
