import { Frame, Icon } from 'adg';
import { PageHeader, PanelCard, SectionLabel, SettingGridCell, SettingRow } from '../components/card';
import { SegmentedControl, SelectField, StatusBadge, Switch } from '../components/controls';
import { DESKTOP_SUBFEATURES, EFFORT_OPTIONS, MASCOT_ROSTER } from '../fixtures/settings-sections';

export function SettingsDesktopModule({ enabled = true }: { enabled?: boolean }) {
  return (
    <div class="flex flex-col gap-4">
      <PageHeader
        title="桌面增强"
        subtitle={
          enabled ? '已连接 · 1 个窗口 · 8/9 项启用' : '未开启 · 开启后启用换肤、统计胶囊与宠物'
        }
        action={
          <div class="flex items-center gap-3">
            <StatusBadge label={enabled ? '已连接' : '未开启'} tone={enabled ? 'ok' : 'muted'} />
            <Switch checked={enabled} />
          </div>
        }
      />

      <div class="flex flex-col gap-2">
        <SectionLabel title="窗口与交互增强" meta={enabled ? '7/8 项' : '已停用'} />
        <PanelCard>
          <div class="grid grid-cols-2">
            {DESKTOP_SUBFEATURES.map((item, idx) => (
              <SettingGridCell
                label={item.label}
                meta={item.meta}
                borderTop={idx >= 2}
                borderLeft={idx % 2 === 1}
                disabled={!enabled}
                action={<Switch checked={enabled && item.checked} disabled={!enabled} />}
              />
            ))}
          </div>
        </PanelCard>
      </div>

      <div class="flex flex-col gap-2">
        <SectionLabel title="桌面宠物伴侣" meta={enabled ? '已选 1/3 · 最多 3 只' : '需先开启桌面增强'} />
        <PanelCard>
          <SettingRow
            label="启用桌面宠物"
            meta="停靠输入框上沿，响应思考、完成庆祝与低额度预警"
            disabled={!enabled}
            action={<Switch checked={enabled} disabled={!enabled} />}
          />

          <div class="grid grid-cols-4 gap-2 border-t border-border p-3">
            {MASCOT_ROSTER.map((pet) => {
              const active = enabled && Boolean(pet.selected);
              const cardCls = active
                ? 'border-accent-border bg-accent-surface'
                : 'border-border bg-surface-subtle';
              return (
                <div class={`flex items-center justify-between gap-2 rounded-control border px-3 py-2 ${cardCls}`}>
                  <div class="flex min-w-0 items-center gap-2">
                    <span class="flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-control bg-surface text-text-secondary">
                      <Icon name={pet.icon} size={13} class={active ? 'text-accent' : 'text-text-muted'} />
                    </span>
                    <div class="flex min-w-0 items-center gap-1.5">
                      <span data-brand="mascot-dot" class={`h-[6px] w-[6px] shrink-0 rounded-pill ${pet.dotCls}`} />
                      <span
                        class={`truncate text-meta ${
                          active
                            ? 'font-semibold text-accent-text'
                            : enabled
                              ? 'text-text'
                              : 'text-text-muted'
                        }`}
                      >
                        {pet.name}
                      </span>
                    </div>
                  </div>
                  {active && pet.role ? (
                    <span class="shrink-0 rounded-pill bg-surface px-1.5 py-[1px] text-caption font-medium text-accent-text">
                      主宠
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div class="grid grid-cols-2 border-t border-border">
            <SettingGridCell
              label="宠物对话模型"
              meta="自动 · gemini-3.8-flash-low"
              disabled={!enabled}
              action={<SelectField value="自动优选 · Flash" widthClass="w-[164px]" />}
            />
            <SettingGridCell
              label="思考等级"
              meta="推荐 Low"
              borderLeft={true}
              disabled={!enabled}
              action={<SegmentedControl options={EFFORT_OPTIONS} activeId="low" />}
            />
          </div>
        </PanelCard>
      </div>
    </div>
  );
}

export default () => [
  <Frame name="default" width={892} locale="zh-CN">
    <div class="bg-canvas p-4">
      <SettingsDesktopModule enabled={true} />
    </div>
  </Frame>,
  <Frame name="disabled" width={892} locale="zh-CN">
    <div class="bg-canvas p-4">
      <SettingsDesktopModule enabled={false} />
    </div>
  </Frame>,
];
