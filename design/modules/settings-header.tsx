import { Frame, Icon } from 'adg';
import { SETTINGS_HOME_DEFAULT, WORKBENCH_TABS } from '../fixtures/settings-home';

export function SettingsHeader({
  syncedAt,
  activeThemeLabel,
  activeTab = 'settings',
}: {
  syncedAt: string;
  activeThemeLabel: string;
  activeTab?: 'overview' | 'quota' | 'settings';
}) {
  return (
    <header class="flex h-[48px] w-full shrink-0 items-center justify-between gap-4 border-b border-border bg-surface px-3">
      <nav class="inline-flex h-[32px] items-center gap-[2px] rounded-control bg-segment-track p-[2px]">
        {WORKBENCH_TABS.map((tab) => {
          const active = tab.id === activeTab;
          const cls = active
            ? 'border-segment-active-border bg-segment-active text-text font-medium shadow-card'
            : 'border-transparent text-text-secondary';
          return (
            <span
              class={`inline-flex h-[28px] items-center rounded-control border px-3 text-body leading-none whitespace-nowrap ${cls}`}
            >
              {tab.label}
            </span>
          );
        })}
      </nav>

      <div class="flex h-full items-center gap-2">
        <span class="inline-flex h-[28px] items-center gap-1 pr-1 text-caption leading-none text-text-muted whitespace-nowrap">
          <span>更新于</span>
          <span class="font-mono tabular-nums">{syncedAt}</span>
        </span>
        <span class="inline-flex h-[28px] items-center gap-1.5 rounded-control border border-border bg-surface-subtle px-3 text-meta leading-none text-text-secondary whitespace-nowrap">
          <Icon name="sun-moon" size={14} class="shrink-0 text-text-muted" />
          <span>{activeThemeLabel}</span>
        </span>
        <span class="inline-flex h-[28px] items-center gap-1.5 rounded-control bg-accent px-3 text-meta leading-none font-medium text-accent-contrast whitespace-nowrap">
          <Icon name="refresh-cw" size={13} class="shrink-0" />
          <span>刷新数据</span>
        </span>
      </div>
    </header>
  );
}

export default () => (
  <Frame
    name="default"
    width={1160}
    height={48}
    locale="zh-CN"
    note="统一工作台顶栏：复用 Antigravity 宿主插件栏 logo 与名称，全页签固定左右锚点零位移"
  >
    <SettingsHeader
      syncedAt={SETTINGS_HOME_DEFAULT.syncedAt}
      activeThemeLabel={SETTINGS_HOME_DEFAULT.activeThemeLabel}
    />
  </Frame>
);
