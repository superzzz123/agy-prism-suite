import { Frame } from 'adg';
import { SettingsHeader } from '../modules/settings-header';
import { SettingsModuleGrid } from '../modules/settings-modules';
import { SettingsQuickControls } from '../modules/settings-quick';
import { SettingsSidebar } from '../modules/settings-sidebar';
import { SettingsStatusStrip } from '../modules/settings-status';
import {
  SETTINGS_HOME_DEFAULT,
  SETTINGS_HOME_LAYER2_OFF,
  type SettingsHomeFixture,
} from '../fixtures/settings-home';

export function SettingsHomeSurface({ data }: { data: SettingsHomeFixture }) {
  return (
    <div class="flex h-[780px] w-[1160px] flex-col overflow-hidden bg-canvas font-ui text-text">
      <SettingsHeader syncedAt={data.syncedAt} activeThemeLabel={data.activeThemeLabel} />

      <div class="flex min-h-0 flex-1">
        <SettingsSidebar items={data.navItems} activeId="home" version={data.version} />

        <main class="flex min-w-0 flex-1 justify-center overflow-hidden px-8 py-6">
          <div class="flex w-full max-w-[892px] flex-col gap-5">
            <SettingsStatusStrip data={data} />
            <SettingsQuickControls data={data} />
            <SettingsModuleGrid modules={data.modules} />
          </div>
        </main>
      </div>
    </div>
  );
}

export default () => [
  <Frame
    name="default"
    fixture="settings-home"
    capture={{ page: true, viewport: '1160x780' }}
    width={1160}
    height={780}
    locale="zh-CN"
    note="设置首页默认态：精简全宽顶栏（复用宿主品牌栏）+ 左侧导览 + 高频控件 + 2x2 模块入口"
  >
    <SettingsHomeSurface data={SETTINGS_HOME_DEFAULT} />
  </Frame>,
  <Frame
    name="layer2-off"
    fixture="settings-home-layer2-off"
    capture={{ page: true, viewport: '1160x780' }}
    width={1160}
    height={780}
    locale="zh-CN"
    note="桌面增强关闭态：展示轻量状态回落与依赖约束提示"
  >
    <SettingsHomeSurface data={SETTINGS_HOME_LAYER2_OFF} />
  </Frame>,
];
