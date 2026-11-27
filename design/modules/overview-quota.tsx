import { Frame } from 'adg';
import { PanelCard } from '../components/card';
import { StatusDot } from '../components/controls';
import {
  OVERVIEW_DEFAULT,
  type QuotaPoolFixture,
  type QuotaWindowFixture,
} from '../fixtures/overview';

function QuotaWindowItem({ item }: { item: QuotaWindowFixture }) {
  const radius = 18;
  const circ = Math.round(2 * Math.PI * radius);
  const dashOffset = Math.round(circ * (1 - item.remainingPercent / 100));

  return (
    <div class="flex min-w-0 flex-1 items-center gap-3 rounded-control border border-border bg-surface-subtle px-3 py-2.5">
      <div class="relative flex h-[44px] w-[44px] shrink-0 items-center justify-center">
        <svg width="44" height="44" viewBox="0 0 44 44" class="-rotate-90">
          <circle
            cx="22"
            cy="22"
            r={radius}
            fill="none"
            stroke-width="3.5"
            class="stroke-border"
          />
          <circle
            cx="22"
            cy="22"
            r={radius}
            fill="none"
            stroke-width="3.5"
            stroke-linecap="round"
            stroke-dasharray={`${circ}`}
            stroke-dashoffset={`${dashOffset}`}
            class="stroke-ok"
          />
        </svg>
        <span class="absolute font-mono text-caption font-semibold text-text tabular-nums">
          {item.remainingPercent}%
        </span>
      </div>

      <div class="flex min-w-0 flex-1 flex-col gap-1">
        <div class="flex items-center justify-between gap-2">
          <span class="truncate text-meta font-medium text-text">{item.label}</span>
          {item.paceVerdict ? (
            <span class="shrink-0 text-caption text-ok-text whitespace-nowrap">
              {item.paceVerdict}
            </span>
          ) : null}
        </div>
        <div class="flex items-center justify-between gap-2 font-mono text-caption text-text-muted tabular-nums">
          <span class="truncate">{item.resetText}</span>
          <span class="shrink-0">{item.rateText}</span>
        </div>
        <svg
          width="100%"
          height="8"
          viewBox="0 0 100 8"
          preserveAspectRatio="none"
          class="mt-[2px] block h-[8px] w-full"
        >
          <rect x="0" y="2" width="100" height="4" rx="2" class="fill-border" />
          {item.usedPercent > 0 ? (
            <rect
              x="0"
              y="2"
              width={Math.max(0, Math.min(100, item.usedPercent))}
              height="4"
              rx="2"
              class="fill-ok"
            />
          ) : null}
          {item.elapsedPercent !== null ? (
            <rect
              x={Math.max(0, Math.min(98, item.elapsedPercent))}
              y="0"
              width="1.5"
              height="8"
              rx="0.75"
              class="fill-text-secondary"
            />
          ) : null}
        </svg>
      </div>
    </div>
  );
}

export function OverviewQuotaCard({
  pools,
}: {
  pools: readonly [QuotaPoolFixture, QuotaPoolFixture];
}) {
  return (
    <PanelCard class="grid shrink-0 grid-cols-2 divide-x divide-border">
      {pools.map((pool) => (
        <div class="flex min-w-0 flex-col gap-3 p-4">
          <div class="flex items-center justify-between gap-3">
            <span class="truncate text-section font-semibold text-text">{pool.name}</span>
            <span class="inline-flex shrink-0 items-center gap-1.5 text-caption font-medium text-ok-text">
              <StatusDot tone={pool.tone} />
              <span>{pool.statusLabel}</span>
            </span>
          </div>
          <div class="flex gap-3">
            <QuotaWindowItem item={pool.windows[0]} />
            <QuotaWindowItem item={pool.windows[1]} />
          </div>
        </div>
      ))}
    </PanelCard>
  );
}

export default () => (
  <Frame
    name="default"
    width={1112}
    locale="zh-CN"
    note="双池配额平铺卡片：消除三层嵌套边框，双基准进度条对照消耗比例与窗口时间进度"
  >
    <OverviewQuotaCard pools={OVERVIEW_DEFAULT.pools} />
  </Frame>
);
