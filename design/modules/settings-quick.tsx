import { Frame } from 'adg';
import { PanelCard, SettingRow } from '../components/card';
import { ChevronHint, SegmentedControl, Switch } from '../components/controls';
import {
  LOCALE_OPTIONS,
  MOTION_OPTIONS,
  QUOTA_THRESHOLD_OPTIONS,
  SETTINGS_HOME_DEFAULT,
  SETTINGS_HOME_LAYER2_OFF,
  type SettingsHomeFixture,
} from '../fixtures/settings-home';

export function SettingsQuickControls({ data }: { data: SettingsHomeFixture }) {
  return (
    <div class="flex flex-col gap-2">
      <div class="px-1 text-caption font-semibold text-text-muted">常用设置</div>
      <PanelCard>
        <SettingRow
          label="界面语言"
          action={<SegmentedControl options={LOCALE_OPTIONS} activeId={data.locale} />}
        />
        <SettingRow
          label="外观主题"
          meta={`${data.layer2Connected ? '全局' : '面板'} · ${data.activeThemeLabel} · ${data.activeAccentLabel}`}
          borderTop={true}
          action={
            <div class="flex items-center gap-2">
              <span class="inline-block h-[10px] w-[10px] rounded-pill bg-accent" />
              <ChevronHint label="21 套主题" />
            </div>
          }
        />
        <SettingRow
          label="动效强度"
          borderTop={true}
          action={<SegmentedControl options={MOTION_OPTIONS} activeId={data.motionLevel} />}
        />
        <SettingRow
          label="桌面宠物"
          meta={data.mascotSummary}
          borderTop={true}
          disabled={!data.layer2Connected}
          action={
            <div class="flex items-center gap-3">
              {data.layer2Connected ? <ChevronHint label="阵容" /> : null}
              <Switch checked={data.mascotEnabled} disabled={!data.layer2Connected} />
            </div>
          }
        />
        <SettingRow
          label="低额度预警"
          borderTop={true}
          action={
            <SegmentedControl options={QUOTA_THRESHOLD_OPTIONS} activeId={data.quotaThreshold} />
          }
        />
      </PanelCard>
    </div>
  );
}

export default () => [
  <Frame name="default" width={880} locale="zh-CN">
    <div class="bg-canvas p-4">
      <SettingsQuickControls data={SETTINGS_HOME_DEFAULT} />
    </div>
  </Frame>,
  <Frame name="layer2-off" width={880} locale="zh-CN">
    <div class="bg-canvas p-4">
      <SettingsQuickControls data={SETTINGS_HOME_LAYER2_OFF} />
    </div>
  </Frame>,
];
