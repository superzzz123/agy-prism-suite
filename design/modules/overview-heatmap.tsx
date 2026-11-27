import { Frame } from 'adg';
import { PanelCard } from '../components/card';
import { SegmentedControl } from '../components/controls';
import {
  OVERVIEW_DEFAULT,
  OVERVIEW_HEAT_METRICS,
  type OverviewFixture,
} from '../fixtures/overview';

const HEAT_LEVEL_CLS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-heat-0',
  1: 'bg-heat-1',
  2: 'bg-heat-2',
  3: 'bg-heat-3',
  4: 'bg-heat-4',
};

const WEEKDAYS = ['周一', '', '周三', '', '周五', '', '周日'] as const;

export function OverviewHeatmapCard({ data }: { data: OverviewFixture }) {

  return (
    <PanelCard class="shrink-0 overflow-hidden">
      <div class="flex items-center justify-between gap-4 border-b border-border px-4 py-3">
        <div class="flex items-baseline gap-2">
          <span class="text-section font-semibold text-text">用量热力图</span>
          <span class="text-caption text-text-muted">近 53 周</span>
        </div>
        <div class="flex items-center gap-3">
          <div class="flex items-center gap-1 text-caption text-text-muted">
            <span>少</span>
            {([0, 1, 2, 3, 4] as const).map((lv) => (
              <span class={`inline-block h-[10px] w-[10px] rounded-[2px] ${HEAT_LEVEL_CLS[lv]}`} />
            ))}
            <span>多</span>
          </div>
          <SegmentedControl options={OVERVIEW_HEAT_METRICS} activeId="tokens" />
        </div>
      </div>

      <div class="flex flex-col gap-1.5 px-4 py-3.5">
        <div class="flex items-center pl-[32px]">
          <div class="grid flex-1 grid-cols-12 gap-1">
            {data.heatmapMonths.map((m) => (
              <span class="font-mono text-[10px] leading-none text-text-muted whitespace-nowrap">
                {m.label}
              </span>
            ))}
          </div>
        </div>

        <div class="flex items-stretch gap-2">
          <div class="grid w-[24px] shrink-0 grid-rows-7 gap-[3px]">
            {WEEKDAYS.map((day) => (
              <span class="flex items-center text-[10px] leading-none text-text-muted whitespace-nowrap">
                {day}
              </span>
            ))}
          </div>
          <div class="grid flex-1 grid-cols-[repeat(53,minmax(0,1fr))] gap-[3px]">
            {data.heatmapWeeks.map((week) => (
              <div class="grid grid-rows-7 gap-[3px]">
                {week.map((lv) => (
                  <span class={`h-[11px] w-full rounded-[2px] ${HEAT_LEVEL_CLS[lv]}`} />
                ))}
              </div>
            ))}
          </div>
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
    note="53 周紧凑热力图：单色光学青阶梯、图例上移顶栏减少垂向占位"
  >
    <OverviewHeatmapCard data={OVERVIEW_DEFAULT} />
  </Frame>
);
