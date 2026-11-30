import { Frame, Icon } from 'adg';
import { StatusDot } from '../components/controls';
import { SETTINGS_HOME_DEFAULT, type NavItemFixture } from '../fixtures/settings-home';

export function SettingsSidebar({
  items,
  activeId = 'home',
  version,
}: {
  items: readonly NavItemFixture[];
  activeId?: string;
  version: string;
}) {
  return (
    <aside class="flex h-full w-[204px] shrink-0 flex-col justify-between border-r border-border bg-surface p-3">
      <nav class="flex flex-col gap-1">
        {items.map((item) => {
          const active = item.id === activeId;
          const rowCls = active
            ? 'bg-accent-surface text-accent-text font-medium'
            : 'text-text-secondary';
          return (
            <div class={item.dividerBefore ? 'mt-2 border-t border-border pt-2' : ''}>
              <div class={`flex h-[32px] items-center justify-between gap-2 rounded-control px-3 text-body ${rowCls}`}>
                <div class="flex min-w-0 items-center gap-2">
                  <Icon name={item.icon} size={15} class={active ? 'text-accent' : 'text-text-muted'} />
                  <span class="truncate">{item.label}</span>
                </div>
                {item.dot ? <StatusDot tone={item.dot} /> : null}
                {item.badge ? (
                  <span
                    class={`rounded-pill px-2 py-[1px] font-mono text-caption ${
                      active ? 'bg-surface text-accent-text' : 'bg-surface-subtle text-text-secondary'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </nav>
      <div class="flex flex-col gap-2 border-t border-border px-2.5 pt-2.5 font-mono text-caption text-text-muted">
        <div class="flex items-center justify-between">
          <span>Agy Prism Suite</span>
          <span>{version}</span>
        </div>
        <div class="flex items-center justify-between gap-1.5 font-sans">
          <span class="flex flex-1 items-center justify-center gap-1 rounded-control border border-border bg-surface-subtle py-1 text-text-secondary">
            GitHub 仓库
          </span>
        </div>
      </div>
    </aside>
  );
}

export default () => (
  <Frame name="default" width={204} height={520} locale="zh-CN">
    <SettingsSidebar items={SETTINGS_HOME_DEFAULT.navItems} version={SETTINGS_HOME_DEFAULT.version} />
  </Frame>
);
