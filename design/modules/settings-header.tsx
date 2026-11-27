import { Frame, Icon } from 'adg';
import PrismLogo from '../art/prism-logo.svg';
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
    <header class="flex h-[52px] shrink-0 items-center border-b border-border bg-surface">
      <div class="flex h-full w-[204px] shrink-0 items-center gap-2 border-r border-border px-5">
        <span data-brand="prism-logo" class="flex h-[24px] w-[24px] shrink-0 items-center justify-center text-text">
          <PrismLogo width={24} height={24} />
        </span>
        <span class="truncate text-section leading-none font-semibold text-text">Agy Prism Suite</span>
      </div>

      <div class="flex h-full min-w-0 flex-1 justify-center px-8">
        <div class="flex h-full w-full max-w-[892px] items-center justify-between gap-4">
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
              <span>刷新</span>
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

export default () => (
  <Frame name="default" width={1160} height={52} locale="zh-CN">
    <SettingsHeader
      syncedAt={SETTINGS_HOME_DEFAULT.syncedAt}
      activeThemeLabel={SETTINGS_HOME_DEFAULT.activeThemeLabel}
    />
  </Frame>
);
