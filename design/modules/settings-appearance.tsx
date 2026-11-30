import { Frame } from 'adg';
import { PageHeader, PanelCard, SectionLabel, SettingGridCell, SettingRow } from '../components/card';
import { ActionButton, SegmentedControl, StatusBadge, Switch } from '../components/controls';
import { LOCALE_OPTIONS, MOTION_OPTIONS } from '../fixtures/settings-home';
import {
  ACCENT_OPTIONS,
  AUTO_THEME,
  DARK_THEMES,
  LIGHT_THEMES,
  RESERVED_LOCALES,
  type ThemeCardFixture,
} from '../fixtures/settings-sections';

function ThemeCard({ theme, active }: { theme: ThemeCardFixture; active: boolean }) {
  const cardCls = active
    ? 'border-accent-border bg-accent-surface'
    : 'border-border bg-surface-subtle';
  return (
    <div class={`flex flex-col gap-1.5 rounded-control border p-2 ${cardCls}`}>
      <div
        data-brand="theme-swatch"
        class="relative flex h-[28px] w-full overflow-hidden rounded-[6px] border border-border"
      >
        {theme.splitRightCanvasBg ? (
          <>
            <div class={`flex h-full w-1/2 items-end justify-between p-1.5 ${theme.canvasBg}`}>
              <span class={`h-[6px] w-[14px] rounded-pill ${theme.accentBg}`} />
            </div>
            <div class={`flex h-full w-1/2 items-end justify-end p-1.5 ${theme.splitRightCanvasBg}`}>
              <span class={`h-[6px] w-[14px] rounded-pill ${theme.splitRightAccentBg ?? theme.accentBg}`} />
            </div>
          </>
        ) : (
          <>
            <div class={`h-full w-[28%] ${theme.surfaceBg}`} />
            <div class={`flex h-full flex-1 items-end justify-between p-1.5 ${theme.canvasBg}`}>
              <span class={`h-[5px] w-[20px] rounded-pill opacity-60 ${theme.surfaceBg}`} />
              <span class={`h-[6px] w-[12px] rounded-pill ${theme.accentBg}`} />
            </div>
          </>
        )}
      </div>
      <div class="flex items-center justify-between gap-1 px-0.5">
        <span class={`truncate text-meta ${active ? 'font-semibold text-accent-text' : 'text-text'}`}>
          {theme.name}
        </span>
        {active ? <span class="h-[6px] w-[6px] shrink-0 rounded-pill bg-accent" /> : null}
      </div>
    </div>
  );
}

export function SettingsAppearanceModule({
  activeTheme = 'host',
  activeAccent = 'prism',
  motionLevel = 'full',
  locale = 'zh-CN',
  layer2Connected = true,
}: {
  activeTheme?: string;
  activeAccent?: string;
  motionLevel?: string;
  locale?: string;
  layer2Connected?: boolean;
}) {
  return (
    <div class="flex flex-col gap-4">
      <PageHeader
        title="外观与语言"
        subtitle="跟随系统 · 光学青 · 简体中文"
        action={
          <StatusBadge
            label={layer2Connected ? '全局生效' : '仅面板生效'}
            tone={layer2Connected ? 'ok' : 'muted'}
          />
        }
      />

      <div class="flex flex-col gap-2">
        <SectionLabel title="界面主题" meta="21 套 · 10 浅 10 暗 · 即时生效" />
        <PanelCard class="flex flex-col gap-3 p-3.5">
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-caption text-text-muted">浅色主题</span>
              <span class="text-caption text-text-muted">{LIGHT_THEMES.length} 套</span>
            </div>
            <div class="grid grid-cols-5 gap-2">
              {LIGHT_THEMES.map((t) => (
                <ThemeCard theme={t} active={t.id === activeTheme} />
              ))}
            </div>
          </div>
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-caption text-text-muted">暗色主题</span>
              <span class="text-caption text-text-muted">{DARK_THEMES.length} 套</span>
            </div>
            <div class="grid grid-cols-5 gap-2">
              {DARK_THEMES.map((t) => (
                <ThemeCard theme={t} active={t.id === activeTheme} />
              ))}
            </div>
          </div>
          <div class="flex flex-col gap-1.5">
            <div
              class={`flex items-center justify-between gap-2.5 rounded-control border px-2.5 py-2 ${
                activeTheme === AUTO_THEME.id
                  ? 'border-accent-border bg-accent-surface'
                  : 'border-border bg-surface-subtle'
              }`}
            >
              <div
                data-brand="theme-swatch"
                class="relative flex h-[24px] w-[52px] shrink-0 overflow-hidden rounded-[6px] border border-border"
              >
                <div class={`flex h-full w-1/2 items-end justify-between p-1.5 ${AUTO_THEME.canvasBg}`}>
                  <span class={`h-[6px] w-[14px] rounded-pill ${AUTO_THEME.accentBg}`} />
                </div>
                <div class={`flex h-full w-1/2 items-end justify-end p-1.5 ${AUTO_THEME.splitRightCanvasBg}`}>
                  <span class={`h-[6px] w-[14px] rounded-pill ${AUTO_THEME.splitRightAccentBg}`} />
                </div>
              </div>
              <div class="flex min-w-0 flex-1 items-center justify-between gap-2">
                <div class="flex min-w-0 items-baseline gap-2">
                  <span class={`truncate text-meta ${activeTheme === AUTO_THEME.id ? 'font-semibold text-accent-text' : 'text-text'}`}>
                    {AUTO_THEME.name}
                  </span>
                  <span class="truncate text-caption text-text-muted">自适应当前主界面</span>
                </div>
                {activeTheme === AUTO_THEME.id ? <span class="h-[6px] w-[6px] shrink-0 rounded-pill bg-accent" /> : null}
              </div>
            </div>
          </div>
        </PanelCard>
      </div>

      <div class="flex flex-col gap-2">
        <SectionLabel title="视觉细节" />
        <PanelCard>
          <SettingRow
            label="主题强调色"
            action={
              <div class="flex items-center gap-1.5">
                {ACCENT_OPTIONS.map((opt) => {
                  const active = opt.id === activeAccent;
                  const pillCls = active
                    ? 'border-accent-border bg-accent-surface text-accent-text font-medium'
                    : 'border-border bg-surface-subtle text-text-secondary';
                  return (
                    <span
                      class={`inline-flex h-[26px] items-center gap-1.5 rounded-control border px-2.5 text-meta leading-none whitespace-nowrap ${pillCls}`}
                    >
                      {opt.multiDot ? (
                        <span data-brand="accent-dot" class="inline-flex items-center gap-[2px]">
                          <span class="h-[6px] w-[6px] rounded-pill bg-[#38bdf8]" />
                          <span class="h-[6px] w-[6px] rounded-pill bg-[#a78bfa]" />
                        </span>
                      ) : (
                        <span data-brand="accent-dot" class={`h-[8px] w-[8px] rounded-pill ${opt.dotCls}`} />
                      )}
                      <span>{opt.label}</span>
                    </span>
                  );
                })}
              </div>
            }
          />
          <SettingRow
            label="动效强度"
            meta="失焦自动进入静止态"
            borderTop={true}
            action={<SegmentedControl options={MOTION_OPTIONS} activeId={motionLevel} />}
          />
          <div class="grid grid-cols-2 border-t border-border">
            <SettingGridCell
              label="水瓶流体特效"
              meta="液面涟漪、微气泡与鼠标交互"
              action={<Switch checked={true} />}
            />
            <SettingGridCell
              label="紧凑排版密度"
              meta="收窄间距，分屏下显示更多内容"
              borderLeft={true}
              action={<Switch checked={false} />}
            />
          </div>
        </PanelCard>
      </div>

      <div class="flex flex-col gap-2">
        <SectionLabel title="语言与翻译" />
        <PanelCard>
          <SettingRow
            label="界面语言"
            action={<SegmentedControl options={LOCALE_OPTIONS} activeId={locale} />}
          />
          <div class="grid grid-cols-3 border-t border-border">
            <SettingGridCell
              label="界面翻译"
              meta="总开关"
              action={<Switch checked={true} />}
            />
            <SettingGridCell
              label="翻译主界面"
              meta={layer2Connected ? '实时同步宿主界面' : '需开启桌面增强'}
              borderLeft={true}
              disabled={!layer2Connected}
              action={<Switch checked={layer2Connected} disabled={!layer2Connected} />}
            />
            <SettingGridCell
              label="翻译插件面板"
              meta="本工作台即时生效"
              borderLeft={true}
              action={<Switch checked={true} />}
            />
          </div>
          <SettingRow
            label="扩展语言包"
            meta={`locales/ · 预留 ${RESERVED_LOCALES.join(' / ')}`}
            borderTop={true}
            action={
              <div class="flex items-center gap-2">
                <ActionButton label="导出模板" />
                <ActionButton label="重新扫描" />
              </div>
            }
          />
        </PanelCard>
      </div>
    </div>
  );
}

export default () => [
  <Frame name="default" width={892} locale="zh-CN">
    <div class="bg-canvas p-4">
      <SettingsAppearanceModule />
    </div>
  </Frame>,
];
