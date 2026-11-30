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

const RULE_MODE_OPTIONS = [
  { id: 'preset', label: '预置规则' },
  { id: 'custom', label: '自定义规则' },
];

const PRESET_CARDS = [
  {
    id: 'concise',
    label: '极简直述',
    badge: '推荐默认',
    desc: '一句自然短语直接概括对话核心，零表情、零分隔符，观感清爽。',
    sample: '优化自动命名规则与预置设置',
  },
  {
    id: 'topic-first',
    label: '主题前置',
    desc: '核心模块或主题词置顶，用单空格衔接事项，侧边栏扫读更齐整。',
    sample: '自动命名 默认规则优化与预置选择',
  },
  {
    id: 'tag-lite',
    label: '轻量标签',
    desc: '仅在开头使用 2 字方括号区分任务类型，零表情无竖线。',
    sample: '[优化] 自动命名预置规则与设置页',
  },
  {
    id: 'ultra-short',
    label: '极短摘要',
    desc: '极致压缩冗余修饰词，控制在 5~14 字，适配窄侧边栏。',
    sample: '自动命名规则优化',
  },
];

const EXAMPLES = [
  { scene: '功能改造', title: '优化自动命名规则与预置设置' },
  { scene: '线上排查', title: '排查结算接口 502 连接池耗尽' },
  { scene: '技术调研', title: '对比 PostgreSQL 与 DuckDB 离线分析方案' },
];

export function SettingsAutotitleModule({ usingCustom = false }: { usingCustom?: boolean }) {
  const customRule = [
    '1. 用一句简洁中文直接概括对话核心，8~20 字',
    '2. 不使用 emoji 和竖线分隔符，专业术语保留原文',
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
              <span class="text-body font-medium text-text">标题风格与规则</span>
              <StatusBadge
                label={usingCustom ? '自定义规则' : '预置 · 极简直述'}
                tone={usingCustom ? 'warning' : 'ok'}
              />
            </div>
            <SegmentedControl options={RULE_MODE_OPTIONS} activeId={usingCustom ? 'custom' : 'preset'} />
          </div>

          <div class="flex flex-col gap-3 p-4">
            {usingCustom ? (
              <>
                <div class="flex items-center justify-between gap-2">
                  <span class="text-meta text-text-muted">留空保存时自动回退至预置规则（极简直述）</span>
                  <div class="flex items-center gap-2">
                    <ActionButton label="载入为模板" />
                    <ActionButton label="清空切回预置" />
                  </div>
                </div>
                <div class="min-h-[124px] rounded-control border border-border bg-surface-subtle p-3 text-meta leading-relaxed whitespace-pre-line text-text">
                  {customRule}
                </div>
              </>
            ) : (
              <>
                <div class="grid grid-cols-2 gap-2.5">
                  {PRESET_CARDS.map((card, idx) => (
                    <div
                      class={`flex flex-col gap-1.5 rounded-control border p-3 ${
                        idx === 0 ? 'border-accent bg-surface-subtle' : 'border-border bg-surface-subtle'
                      }`}
                    >
                      <div class="flex items-center justify-between">
                        <span class="text-body font-medium text-text">{card.label}</span>
                        {card.badge ? <StatusBadge label={card.badge} tone="ok" /> : null}
                      </div>
                      <span class="text-meta text-text-muted">{card.desc}</span>
                      <div class="rounded border border-border bg-surface px-2 py-1 text-meta text-text">
                        示例：{card.sample}
                      </div>
                    </div>
                  ))}
                </div>
                <div class="flex flex-col gap-2 rounded-control border border-border bg-surface-subtle p-3">
                  <div class="flex items-center justify-between">
                    <span class="text-meta font-medium text-text">示例样式参考 · 极简直述</span>
                    <span class="text-meta text-text-muted">自然短句 · 8~22 字 · 无表情/无竖线</span>
                  </div>
                  <div class="flex flex-col gap-1.5">
                    {EXAMPLES.map((ex) => (
                      <div class="flex items-center gap-2 rounded border border-border bg-surface px-2.5 py-1.5 text-meta">
                        <span class="text-text-muted">{ex.scene}</span>
                        <span class="font-medium text-text">{ex.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          <div class="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
            <div class="flex items-center gap-2">
              <ActionButton label="预览当前会话" />
              <ActionButton label="立即应用标题" />
            </div>
            {usingCustom ? (
              <ActionButton label="保存规则" variant="primary" />
            ) : (
              <span class="text-meta text-text-muted">点选预置即刻生效</span>
            )}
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
