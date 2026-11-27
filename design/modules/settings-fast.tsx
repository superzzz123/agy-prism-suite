import { Frame } from 'adg';
import { PageHeader, PanelCard, SectionLabel, SettingGridCell, SettingRow } from '../components/card';
import { ActionButton, SegmentedControl, StatusBadge, Switch } from '../components/controls';
import {
  FAST_CHANNEL_OPTIONS,
  FAST_EDITS_OPTIONS,
  FAST_LOADING_OPTIONS,
  FAST_TOOLS,
} from '../fixtures/settings-sections';

export function SettingsFastModule({ showBenchmark = false }: { showBenchmark?: boolean }) {
  return (
    <div class="flex flex-col gap-4">
      <PageHeader
        title="代码加速"
        subtitle="agy-fast v0.3.2 (a1b2c3d) · 上次同步 11/26 22:15"
        action={
          <div class="flex items-center gap-3">
            <StatusBadge label="v0.3.2" tone="ok" mono={true} />
            <Switch checked={true} />
          </div>
        }
      />

      <div class="flex flex-col gap-2">
        <SectionLabel title="上游维护与基准" />
        <PanelCard>
          <SettingRow
            label="手动同步与基准"
            meta="仅手动触发，绝不后台静默更新"
            action={
              <div class="flex items-center gap-2">
                <ActionButton label="检查更新" />
                <ActionButton label={showBenchmark ? '关闭基准' : '提速基准'} />
                <ActionButton label="同步上游" variant="primary" />
              </div>
            }
          />
          {showBenchmark ? (
            <div class="grid grid-cols-3 gap-3 border-t border-border bg-surface-subtle p-3.5">
              <div class="rounded-control border border-border bg-surface px-3 py-2">
                <div class="text-caption text-text-muted">扫描会话</div>
                <div class="mt-0.5 font-mono text-section font-semibold text-text tabular-nums">10</div>
              </div>
              <div class="rounded-control border border-border bg-surface px-3 py-2">
                <div class="text-caption text-text-muted">工具命中</div>
                <div class="mt-0.5 font-mono text-section font-semibold text-ok-text tabular-nums">8 / 10</div>
              </div>
              <div class="rounded-control border border-border bg-surface px-3 py-2">
                <div class="text-caption text-text-muted">估算轮次节省</div>
                <div class="mt-0.5 font-mono text-section font-semibold text-text tabular-nums">38%</div>
              </div>
            </div>
          ) : null}
        </PanelCard>
      </div>

      <div class="flex flex-col gap-2">
        <SectionLabel title="加速工具" meta="6/6 已启用" />
        <PanelCard>
          <div class="grid grid-cols-2">
            {FAST_TOOLS.map((tool, idx) => (
              <SettingGridCell
                label={tool.label}
                meta={tool.meta}
                borderTop={idx >= 2}
                borderLeft={idx % 2 === 1}
                action={<Switch checked={tool.checked} />}
              />
            ))}
          </div>
        </PanelCard>
      </div>

      <div class="flex flex-col gap-2">
        <SectionLabel title="运行选项" />
        <PanelCard>
          <SettingRow
            label="工具加载模式"
            meta="切换后重载窗口生效"
            action={<SegmentedControl options={FAST_LOADING_OPTIONS} activeId="eager" />}
          />
          <SettingRow
            label="编辑参数兼容"
            meta="旧客户端可切换为字符串模式"
            borderTop={true}
            action={<SegmentedControl options={FAST_EDITS_OPTIONS} activeId="auto" />}
          />
          <SettingRow
            label="上游更新渠道"
            meta="推荐稳定发布标签"
            borderTop={true}
            action={<SegmentedControl options={FAST_CHANNEL_OPTIONS} activeId="release" />}
          />
        </PanelCard>
      </div>
    </div>
  );
}

export default () => [
  <Frame name="default" width={892} locale="zh-CN">
    <div class="bg-canvas p-4">
      <SettingsFastModule showBenchmark={false} />
    </div>
  </Frame>,
  <Frame name="benchmark-open" width={892} locale="zh-CN">
    <div class="bg-canvas p-4">
      <SettingsFastModule showBenchmark={true} />
    </div>
  </Frame>,
];
