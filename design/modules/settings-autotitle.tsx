import { Frame } from 'adg';
import { PageHeader, PanelCard, SectionLabel, SettingGridCell, SettingRow } from '../components/card';
import {
  ActionButton,
  SegmentedControl,
  SelectField,
  StatusBadge,
  Switch,
} from '../components/controls';
import { EFFORT_OPTIONS } from '../fixtures/settings-sections';

export function SettingsAutotitleModule({ usingCustom = false }: { usingCustom?: boolean }) {
  const customRule = [
    '1. 格式：[模块名] 动词 + 核心目标，不超过 20 字',
    '2. 全部使用简体中文，不使用 emoji，专业术语保留原文',
  ].join('\n');

  const placeholder = [
    '留空即使用内置默认规则（<类别emoji> <核心对象>｜<持续目标>）',
    '例：[模块名] 一句话动作目标，不超过 20 字',
  ].join('\n');

  return (
    <div class="flex flex-col gap-4">
      <PageHeader
        title="自动命名"
        subtitle="gemini-3.8-flash-low · 累计 48 次（改名 34 / 保持 14 / 异常 0）"
        action={<Switch checked={true} />}
      />

      <div class="flex flex-col gap-2">
        <SectionLabel title="命名策略与模型" />
        <PanelCard>
          <div class="grid grid-cols-2">
            <SettingGridCell
              label="手动改名保护"
              meta="手动编辑过会话标题时自动锁定"
              action={<Switch checked={true} />}
            />
            <SettingGridCell
              label="同项目标题去重"
              meta="参考同项目现有标题避免碰撞"
              borderLeft={true}
              action={<Switch checked={true} />}
            />
          </div>
          <SettingRow
            label="命名模型"
            meta="复用当前官方登录凭据"
            borderTop={true}
            action={<SelectField value="Gemini 3.8 Flash · 极速低开销" widthClass="w-[244px]" />}
          />
          <SettingRow
            label="思考等级"
            meta="虚线档位不支持，将自动对齐"
            borderTop={true}
            action={<SegmentedControl options={EFFORT_OPTIONS} activeId="low" />}
          />
        </PanelCard>
      </div>

      <div class="flex flex-col gap-2">
        <SectionLabel title="命名规则" />
        <PanelCard>
          <div class="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div class="flex items-center gap-2">
              <span class="text-body font-medium text-text">自定义提示词</span>
              <StatusBadge
                label={usingCustom ? '自定义规则' : '默认规则'}
                tone={usingCustom ? 'warning' : 'ok'}
              />
            </div>
            <div class="flex items-center gap-2">
              <ActionButton label="载入默认模板" />
              <ActionButton label="清空恢复默认" />
            </div>
          </div>

          <div class="p-4">
            <div
              class={`min-h-[124px] rounded-control border border-border bg-surface-subtle p-3 text-meta leading-relaxed whitespace-pre-line ${
                usingCustom ? 'text-text' : 'text-text-muted'
              }`}
            >
              {usingCustom ? customRule : placeholder}
            </div>
          </div>

          <div class="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
            <div class="flex items-center gap-2">
              <ActionButton label="预览当前会话" />
              <ActionButton label="立即应用标题" />
            </div>
            <ActionButton label="保存规则" variant="primary" />
          </div>
        </PanelCard>
      </div>
    </div>
  );
}

export default () => [
  <Frame name="default" width={892} locale="zh-CN">
    <div class="bg-canvas p-4">
      <SettingsAutotitleModule usingCustom={false} />
    </div>
  </Frame>,
  <Frame name="custom-rule" width={892} locale="zh-CN">
    <div class="bg-canvas p-4">
      <SettingsAutotitleModule usingCustom={true} />
    </div>
  </Frame>,
];
