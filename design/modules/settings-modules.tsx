import { Frame, Icon } from 'adg';
import { PanelCard } from '../components/card';
import { ChevronHint, Switch } from '../components/controls';
import {
  SETTINGS_HOME_DEFAULT,
  SETTINGS_HOME_LAYER2_OFF,
  type ModuleEntryFixture,
} from '../fixtures/settings-home';

export function SettingsModuleGrid({ modules }: { modules: readonly ModuleEntryFixture[] }) {
  return (
    <div class="flex flex-col gap-2">
      <div class="px-1 text-caption font-semibold text-text-muted">功能模块</div>
      <div class="grid grid-cols-2 gap-3">
        {modules.map((mod) => {
          const iconBg = mod.enabled
            ? 'bg-accent-surface text-accent-text'
            : 'bg-surface-subtle text-text-muted';
          return (
            <PanelCard class="flex flex-col justify-between gap-3 px-4 py-3">
              <div class="flex items-center justify-between gap-3">
                <div class="flex min-w-0 items-center gap-2">
                  <span class={`flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-control ${iconBg}`}>
                    <Icon name={mod.icon} size={15} />
                  </span>
                  <span class="truncate text-section font-semibold text-text">{mod.title}</span>
                </div>
                {mod.showSwitch === false ? (
                  <span
                    class={`inline-flex h-[22px] shrink-0 items-center rounded-pill px-2 text-caption font-medium ${
                      mod.enabled
                        ? 'bg-ok-surface text-ok-text'
                        : 'bg-surface-subtle text-text-muted'
                    }`}
                  >
                    {mod.statusLabel ?? (mod.enabled ? '已启用' : '未开启')}
                  </span>
                ) : (
                  <Switch checked={mod.enabled} />
                )}
              </div>
              <div class="flex items-center justify-between gap-3">
                <span class="truncate text-meta text-text-secondary">{mod.summary}</span>
                <ChevronHint />
              </div>
            </PanelCard>
          );
        })}
      </div>
    </div>
  );
}

export default () => [
  <Frame name="default" width={880} locale="zh-CN">
    <div class="bg-canvas p-4">
      <SettingsModuleGrid modules={SETTINGS_HOME_DEFAULT.modules} />
    </div>
  </Frame>,
  <Frame name="layer2-off" width={880} locale="zh-CN">
    <div class="bg-canvas p-4">
      <SettingsModuleGrid modules={SETTINGS_HOME_LAYER2_OFF.modules} />
    </div>
  </Frame>,
];
