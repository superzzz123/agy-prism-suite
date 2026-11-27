import { Frame, Icon } from 'adg';
import { PanelCard } from '../components/card';
import { ChevronHint, SegmentedControl, StatusDot, Switch } from '../components/controls';
import {
  MODE_OPTIONS,
  SETTINGS_HOME_DEFAULT,
  SETTINGS_HOME_LAYER2_OFF,
  type SettingsHomeFixture,
} from '../fixtures/settings-home';

export function SettingsStatusStrip({ data }: { data: SettingsHomeFixture }) {
  return (
    <div class="flex flex-col gap-4">
      <div class="flex items-center justify-between gap-4">
        <div class="flex min-w-0 flex-col gap-1">
          <h1 class="text-page leading-tight font-semibold text-text">设置</h1>
          <p class="truncate text-meta text-text-secondary">{data.profileSummary}</p>
        </div>
        <SegmentedControl options={MODE_OPTIONS} activeId={data.activePreset} />
      </div>

      <div class="grid grid-cols-2 gap-3">
        <PanelCard class="flex items-center justify-between gap-3 px-4 py-3">
          <div class="flex min-w-0 items-center gap-3">
            <span
              class={`flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-control ${
                data.layer2Connected ? 'bg-ok-surface text-ok-text' : 'bg-surface-subtle text-text-muted'
              }`}
            >
              <Icon name="monitor" size={16} />
            </span>
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="text-body font-semibold text-text">桌面增强</span>
                <StatusDot tone={data.layer2Connected ? 'ok' : 'muted'} />
              </div>
              <div class="truncate text-meta text-text-secondary">{data.layer2Summary}</div>
            </div>
          </div>
          <Switch checked={data.layer2Connected} />
        </PanelCard>

        <PanelCard class="flex items-center justify-between gap-3 px-4 py-3">
          <div class="flex min-w-0 items-center gap-3">
            <span class="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-control bg-ok-surface text-ok-text">
              <Icon name="shield-check" size={16} />
            </span>
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="text-body font-semibold text-text">运行状态</span>
                <StatusDot tone="ok" />
              </div>
              <div class="truncate text-meta text-text-secondary tabular-nums">{data.diagnosticsSummary}</div>
            </div>
          </div>
          <ChevronHint label="诊断" />
        </PanelCard>
      </div>
    </div>
  );
}

export default () => [
  <Frame name="default" width={880} locale="zh-CN">
    <div class="bg-canvas p-4">
      <SettingsStatusStrip data={SETTINGS_HOME_DEFAULT} />
    </div>
  </Frame>,
  <Frame name="layer2-off" width={880} locale="zh-CN">
    <div class="bg-canvas p-4">
      <SettingsStatusStrip data={SETTINGS_HOME_LAYER2_OFF} />
    </div>
  </Frame>,
];
