import { Frame } from 'adg';
import { PageHeader, PanelCard, SectionLabel, SettingRow } from '../components/card';
import { SegmentedControl, Switch } from '../components/controls';
import { QUOTA_THRESHOLD_OPTIONS } from '../fixtures/settings-home';
import { CORE_MONITOR_ITEMS } from '../fixtures/settings-sections';

export function SettingsCoreModule() {
  return (
    <div class="flex flex-col gap-4">
      <PageHeader
        title="监控与数据"
        subtitle="本地只读分析 · 不上传对话内容与凭据"
      />

      <div class="flex flex-col gap-2">
        <SectionLabel title="核心模块" meta="3/3 已启用" />
        <PanelCard>
          {CORE_MONITOR_ITEMS.map((item, idx) => (
            <SettingRow
              label={item.label}
              meta={item.meta}
              borderTop={idx > 0}
              action={<Switch checked={item.checked} />}
            />
          ))}
        </PanelCard>
      </div>

      <div class="flex flex-col gap-2">
        <SectionLabel title="预警阈值" />
        <PanelCard>
          <SettingRow
            label="低额度预警阈值"
            meta="余量低于此值时高亮并触发桌面宠物告警"
            action={<SegmentedControl options={QUOTA_THRESHOLD_OPTIONS} activeId="20%" />}
          />
        </PanelCard>
      </div>
    </div>
  );
}

export default () => (
  <Frame name="default" width={892} locale="zh-CN">
    <div class="bg-canvas p-4">
      <SettingsCoreModule />
    </div>
  </Frame>
);
