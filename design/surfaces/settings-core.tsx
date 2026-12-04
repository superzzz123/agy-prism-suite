import { Frame } from 'adg';
import { SETTINGS_HOME_DEFAULT } from '../fixtures/settings-home';
import { SettingsCoreModule } from '../modules/settings-core';
import { SettingsHeader } from '../modules/settings-header';
import { SettingsSidebar } from '../modules/settings-sidebar';

export function SettingsCoreSurface() {
  return (
    <div class="flex h-[780px] w-[1160px] flex-col overflow-hidden bg-canvas font-ui text-text">
      <SettingsHeader
        syncedAt={SETTINGS_HOME_DEFAULT.syncedAt}
        activeThemeLabel={SETTINGS_HOME_DEFAULT.activeThemeLabel}
      />
      <div class="flex min-h-0 flex-1">
        <SettingsSidebar
          items={SETTINGS_HOME_DEFAULT.navItems}
          activeId="core"
          version={SETTINGS_HOME_DEFAULT.version}
        />
        <main class="flex min-w-0 flex-1 justify-center overflow-hidden px-8 py-6">
          <div class="w-full max-w-[892px]">
            <SettingsCoreModule />
          </div>
        </main>
      </div>
    </div>
  );
}

export default () => (
  <Frame
    name="default"
    fixture="settings-core"
    capture={{ page: true, viewport: '1160x780' }}
    width={1160}
    height={780}
    locale="zh-CN"
    note="监控与数据二级页：核心只读分析开关与低额度预警阈值"
  >
    <SettingsCoreSurface />
  </Frame>
);
