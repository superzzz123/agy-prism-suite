import { Frame } from 'adg';
import { SETTINGS_HOME_DEFAULT } from '../fixtures/settings-home';
import { SettingsAppearanceModule } from '../modules/settings-appearance';
import { SettingsHeader } from '../modules/settings-header';
import { SettingsSidebar } from '../modules/settings-sidebar';

export function SettingsAppearanceSurface() {
  return (
    <div class="flex h-[960px] w-[1160px] flex-col overflow-hidden bg-canvas font-ui text-text">
      <SettingsHeader
        syncedAt={SETTINGS_HOME_DEFAULT.syncedAt}
        activeThemeLabel={SETTINGS_HOME_DEFAULT.activeThemeLabel}
      />
      <div class="flex min-h-0 flex-1">
        <SettingsSidebar
          items={SETTINGS_HOME_DEFAULT.navItems}
          activeId="appearance"
          version={SETTINGS_HOME_DEFAULT.version}
        />
        <main class="flex min-w-0 flex-1 justify-center overflow-hidden px-8 py-6">
          <div class="w-full max-w-[892px]">
            <SettingsAppearanceModule />
          </div>
        </main>
      </div>
    </div>
  );
}

export default () => (
  <Frame
    name="default"
    fixture="settings-appearance"
    capture={{ page: true, viewport: '1160x960' }}
    width={1160}
    height={960}
    locale="zh-CN"
    note="外观与语言二级页：21 套主题色板（10 浅 + 10 暗 + 跟随系统）、强调色与动效细节、界面语言与扩展包入口"
  >
    <SettingsAppearanceSurface />
  </Frame>
);
