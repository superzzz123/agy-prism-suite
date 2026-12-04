import { Frame } from 'adg';
import { SETTINGS_HOME_DEFAULT } from '../fixtures/settings-home';
import { SettingsFastModule } from '../modules/settings-fast';
import { SettingsHeader } from '../modules/settings-header';
import { SettingsSidebar } from '../modules/settings-sidebar';

export function SettingsFastSurface() {
  return (
    <div class="flex h-[780px] w-[1160px] flex-col overflow-hidden bg-canvas font-ui text-text">
      <SettingsHeader
        syncedAt={SETTINGS_HOME_DEFAULT.syncedAt}
        activeThemeLabel={SETTINGS_HOME_DEFAULT.activeThemeLabel}
      />
      <div class="flex min-h-0 flex-1">
        <SettingsSidebar
          items={SETTINGS_HOME_DEFAULT.navItems}
          activeId="fast"
          version={SETTINGS_HOME_DEFAULT.version}
        />
        <main class="flex min-w-0 flex-1 justify-center overflow-hidden px-8 py-6">
          <div class="w-full max-w-[892px]">
            <SettingsFastModule showBenchmark={false} />
          </div>
        </main>
      </div>
    </div>
  );
}

export default () => (
  <Frame
    name="default"
    fixture="settings-fast"
    capture={{ page: true, viewport: '1160x780' }}
    width={1160}
    height={780}
    locale="zh-CN"
    note="代码加速二级页：agy-fast 上游手动同步、6 项工具开关与加载/兼容/更新渠道配置"
  >
    <SettingsFastSurface />
  </Frame>
);
