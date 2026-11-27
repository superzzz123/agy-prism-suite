// 偏好设置中心：左侧分类导览 + 精简设置首页 + 6 个二级分类设置页（对齐 ADG 批准设计）

import {
  AUTO_TITLE_EFFORT_SPECS,
  AUTO_TITLE_MODEL_PRESETS,
  resolveCliModelAndEffort
} from '../shared/auto-title-presets.js';
import { PRISM_THEME_SPECS, type PrismThemeSpec } from '../shared/themes.js';
import { BUILTIN_LOCALE_PACKS, RESERVED_FUTURE_LOCALES } from '../i18n/registry.js';
import type {
  LocalizationOverviewInfo,
  MascotSpecies,
  OverviewPayload,
  PrismAccentPreset,
  PrismMotionLevel
} from '../shared/types.js';
import {
  renderFastActionPanelContent,
  type FastActionOutputState
} from './fast-benchmark-view.js';
import {
  renderPsActionButton,
  renderPsChevronHint,
  renderPsPageHeader,
  renderPsPanelCard,
  renderPsSectionLabel,
  renderPsSegmented,
  renderPsSettingGridCell,
  renderPsSettingRow,
  renderPsStatusBadge,
  renderPsStatusDot,
  renderPsSwitch,
  renderSettingsIcon,
  type SettingsIconName
} from './settings-controls.js';

export type { FastActionOutputState } from './fast-benchmark-view.js';

export type SettingsSectionId =
  | 'home'
  | 'appearance'
  | 'desktop'
  | 'autotitle'
  | 'fast'
  | 'core'
  | 'diagnostics'
  | 'all'
  | 'locale';

type ActiveSettingsPage = 'home' | 'appearance' | 'desktop' | 'autotitle' | 'fast' | 'core' | 'diagnostics';

export interface SettingsRenderCtx {
  data: OverviewPayload;
  sectionFilter: SettingsSectionId;
  titlePromptDraft: string | null;
  fastActionOutput?: FastActionOutputState | null;
  esc: (s: string) => string;
  fmtTime: (ms: number) => string;
  uiText: (key: string, params?: Record<string, string | number>, fallback?: string) => string;
}

const LIGHT_THEME_SPECS: readonly PrismThemeSpec[] = PRISM_THEME_SPECS.filter((t) => t.scheme === 'light');
const DARK_AND_AUTO_THEME_SPECS: readonly PrismThemeSpec[] = PRISM_THEME_SPECS.filter((t) => t.scheme !== 'light');

const ACCENT_SPECS: ReadonlyArray<{ id: PrismAccentPreset; label: string; dot: string; multi?: boolean }> = [
  { id: 'prism', label: '光学青', dot: '#2dd4bf' },
  { id: 'iris', label: '鸢尾紫', dot: '#8b5cf6' },
  { id: 'amber', label: '琥珀金', dot: '#f59e0b' },
  { id: 'cobalt', label: '钴海蓝', dot: '#3b82f6' },
  { id: 'model', label: '随模型', dot: '#38bdf8', multi: true }
];

const MOTION_SPECS: ReadonlyArray<{ id: PrismMotionLevel; label: string }> = [
  { id: 'full', label: '全效' },
  { id: 'subtle', label: '轻量' },
  { id: 'off', label: '关闭' }
];

const MASCOT_SPECS: ReadonlyArray<{ id: MascotSpecies; icon: SettingsIconName; name: string; dot: string }> = [
  { id: 'prism-sprite', icon: 'sparkles', name: '棱镜光灵', dot: '#38bdf8' },
  { id: 'quantum-fox', icon: 'flame', name: '量子星狐', dot: '#f97316' },
  { id: 'astro-owl', icon: 'moon', name: '星云猫头鹰', dot: '#6366f1' },
  { id: 'crystal-slime', icon: 'droplet', name: '琉璃水滴灵', dot: '#14b8a6' },
  { id: 'nebula-cat', icon: 'cat', name: '星云小猫', dot: '#a855f7' },
  { id: 'cyber-shiba', icon: 'dog', name: '赛博柴犬', dot: '#f59e0b' },
  { id: 'aurora-dragon', icon: 'feather', name: '极光幼龙', dot: '#10b981' },
  { id: 'star-bunny', icon: 'rabbit', name: '星糖月兔', dot: '#ec4899' }
];

const DESKTOP_SUBFEATURES: ReadonlyArray<{
  prop: 'autoRelaunchCdp' | 'theme' | 'vial' | 'taskProgress' | 'effortSlider' | 'contextMenuBtw' | 'unreadBadge' | 'codeFold';
  toggleKey: string;
  label: string;
  meta: string;
}> = [
  { prop: 'autoRelaunchCdp', toggleKey: 'layer2Cdp.autoRelaunchCdp', label: '自动温和重启', meta: '无调试端口时自动桥接并防循环' },
  { prop: 'theme', toggleKey: 'layer2Cdp.theme', label: '全客户端换肤', meta: '同步 10 套主题与光学边框特效' },
  { prop: 'vial', toggleKey: 'layer2Cdp.vial', label: '对话统计胶囊', meta: '上下文、流式速度与分析弹框' },
  { prop: 'taskProgress', toggleKey: 'layer2Cdp.taskProgress', label: '实时任务进度', meta: '步骤清单、阶段与计时胶囊' },
  { prop: 'effortSlider', toggleKey: 'layer2Cdp.effortSlider', label: '元素周期表切换', meta: '长按模型按钮呼出' },
  { prop: 'contextMenuBtw', toggleKey: 'layer2Cdp.contextMenuBtw', label: '双区右键菜单', meta: '列表管理、划词 /btw，Shift+右键原生' },
  { prop: 'unreadBadge', toggleKey: 'layer2Cdp.unreadBadge', label: '后台完成提醒', meta: '窗口标题显示 (N) 未读计数' },
  { prop: 'codeFold', toggleKey: 'layer2Cdp.codeFold', label: '长代码块折叠', meta: '超过 36 行自动附带折叠按钮' }
];

function normalizePage(sec: SettingsSectionId): ActiveSettingsPage {
  if (sec === 'all') return 'home';
  if (sec === 'locale') return 'appearance';
  return sec;
}

function getMascotRoster(d: OverviewPayload['settings']['layer2Cdp']): MascotSpecies[] {
  return Array.isArray(d.mascotRoster) && d.mascotRoster.length > 0
    ? d.mascotRoster.slice(0, 6)
    : [d.mascotSpecies || 'prism-sprite'];
}

function countDesktopEnabled(d: OverviewPayload['settings']['layer2Cdp']): { subCount: number; totalCount: number } {
  const subFlags = [
    d.autoRelaunchCdp,
    d.theme,
    d.vial,
    d.taskProgress,
    d.effortSlider,
    d.contextMenuBtw,
    d.unreadBadge,
    d.codeFold
  ];
  const subCount = subFlags.filter(Boolean).length;
  return { subCount, totalCount: subCount + (d.mascot ? 1 : 0) };
}

function resolveThemeName(id: string): string {
  return PRISM_THEME_SPECS.find((t) => t.id === id)?.name ?? id;
}

function resolveAccentName(id: string): string {
  return ACCENT_SPECS.find((a) => a.id === id)?.label ?? id;
}

function resolveLocaleInfo(data: OverviewPayload): LocalizationOverviewInfo {
  return (
    data.localizationInfo ?? {
      localesDir: `${data.dataDir || '~/.antigravity/plugins/agy-prism-suite'}/locales`,
      available: BUILTIN_LOCALE_PACKS.map((p) => ({
        code: p.code,
        name: p.name,
        nativeName: p.nativeName,
        source: 'builtin' as const,
        exactCount: Object.keys(p.exact).length,
        patternCount: p.patterns.length
      })),
      reservedFuture: [...RESERVED_FUTURE_LOCALES]
    }
  );
}

function renderThemeSwatchCard(t: PrismThemeSpec, activeId: string, esc: (s: string) => string): string {
  const active = activeId === t.id;
  const isAuto = t.scheme === 'auto';
  const swatchInner = isAuto
    ? `
      <span class="ps-swatch-half" style="background:#0b0d12;">
        <span class="ps-swatch-bar" style="background:#2dd4bf;"></span>
      </span>
      <span class="ps-swatch-half is-right" style="background:#f4f7fc;">
        <span class="ps-swatch-bar" style="background:#0d9488;"></span>
      </span>
    `
    : `
      <span class="ps-swatch-side" style="background:${t.dots[1]};"></span>
      <span class="ps-swatch-body" style="background:${t.dots[0]};">
        <span class="ps-swatch-bar is-muted" style="background:${t.dots[1]};"></span>
        <span class="ps-swatch-bar" style="background:${t.dots[2]};"></span>
      </span>
    `;
  return `
    <button type="button" class="ps-theme-card theme-pick-btn${active ? ' is-active' : ''}" data-theme="${esc(t.id)}" aria-pressed="${active ? 'true' : 'false'}">
      <span class="ps-theme-swatch" aria-hidden="true">${swatchInner}</span>
      <span class="ps-theme-foot">
        <span class="ps-theme-name">${esc(t.name)}</span>
        ${active ? '<span class="ps-theme-active-dot" aria-hidden="true"></span>' : ''}
      </span>
    </button>
  `;
}

export function renderSettingsSidebar(
  data: OverviewPayload,
  activePage: ActiveSettingsPage,
  esc: (s: string) => string
): string {
  const checks = data.complianceChecks ?? [];
  const passedCount = checks.filter((c) => c.passed).length;
  const checkBadge = checks.length > 0 ? `${passedCount}/${checks.length}` : 'OK';
  const l2On = Boolean(data.settings.layer2Cdp.enabled);
  const version = `v${data.pluginVersion || '0.1.0'}`;

  const items: Array<{
    id: ActiveSettingsPage;
    label: string;
    icon: SettingsIconName;
    dot?: 'ok' | 'muted';
    badge?: string;
    dividerBefore?: boolean;
  }> = [
    { id: 'home', label: '概览', icon: 'sliders-horizontal' },
    { id: 'appearance', label: '外观与语言', icon: 'palette', dividerBefore: true },
    { id: 'desktop', label: '桌面增强', icon: 'monitor', dot: l2On ? 'ok' : 'muted' },
    { id: 'autotitle', label: '自动命名', icon: 'tag' },
    { id: 'fast', label: '代码加速', icon: 'zap' },
    { id: 'core', label: '监控与数据', icon: 'activity' },
    { id: 'diagnostics', label: '运行诊断', icon: 'shield-check', badge: checkBadge, dividerBefore: true }
  ];

  return `
    <aside class="ps-sidebar" aria-label="设置分类">
      <nav class="ps-nav">
        ${items
          .map((item) => {
            const active = item.id === activePage;
            return `
              <div class="${item.dividerBefore ? 'ps-nav-sep' : ''}">
                <button
                  type="button"
                  class="ps-nav-item settings-sec-jump-btn${active ? ' is-active' : ''}"
                  data-settings-sec="${item.id}"
                  aria-current="${active ? 'page' : 'false'}"
                >
                  <span class="ps-nav-left">
                    ${renderSettingsIcon(item.icon, 15, active ? 'ps-ico-accent' : 'ps-ico-muted')}
                    <span class="ps-nav-label">${esc(item.label)}</span>
                  </span>
                  ${item.dot ? renderPsStatusDot(item.dot) : ''}
                  ${item.badge ? `<span class="ps-nav-badge ps-mono ps-tabular">${esc(item.badge)}</span>` : ''}
                </button>
              </div>
            `;
          })
          .join('')}
      </nav>
      <div class="ps-sidebar-foot ps-mono">
        <span>Agy Prism Suite</span>
        <span>${esc(version)}</span>
      </div>
    </aside>
  `;
}

export function renderSettingsStatusStrip(data: OverviewPayload, esc: (s: string) => string): string {
  const s = data.settings;
  const d = s.layer2Cdp;
  const l2 = data.layer2Status;
  const roster = getMascotRoster(d);
  const checks = data.complianceChecks ?? [];
  const passedCount = checks.filter((c) => c.passed).length;
  const up = data.agyFastUpstream;
  const fastVer = up?.version ? `agy-fast ${up.version}` : 'agy-fast 未同步';

  const isFullPreset = s.appearance.motionLevel === 'full' && s.appearance.vialAnimation && d.mascot;
  const isFocusPreset = s.appearance.motionLevel === 'subtle' && !d.mascot;
  const isEcoPreset = s.appearance.motionLevel === 'off' && (!s.appearance.vialAnimation || !d.enabled);
  const activePreset = isFullPreset ? 'full' : isFocusPreset ? 'focus' : isEcoPreset ? 'eco' : '';

  const motionLabel =
    s.appearance.motionLevel === 'full' ? '动效全效' : s.appearance.motionLevel === 'subtle' ? '动效轻量' : '动效关闭';
  const profileSummary = d.enabled
    ? `桌面增强${l2?.state === 'connected' ? '已连接' : '已开启'} · ${motionLabel} · ${d.mascot ? `${roster.length} 只宠物` : '宠物已关闭'}`
    : `仅启用核心层 · ${motionLabel} · 桌面增强未开启`;

  const layer2Summary = !d.enabled
    ? '未开启 · 启用客户端换肤、弹框与宠物'
    : l2?.state === 'connected'
      ? '已连接 · 1 个窗口'
      : l2?.state === 'relaunching'
        ? '自动温和重启中…'
        : l2?.state === 'error'
          ? '桥接异常 · 点击右侧诊断查看'
          : '等待桌面端口连接';

  const diagSummary = `${checks.length > 0 ? `合规 ${passedCount}/${checks.length}` : '合规就绪'} · ${fastVer}`;
  const allChecksOk = checks.every((c) => c.passed);

  const presetControl = renderPsSegmented(
    [
      { id: 'full', label: '全效', btnClass: 'settings-preset-btn', dataAttr: 'data-preset="full"' },
      { id: 'focus', label: '专注', btnClass: 'settings-preset-btn', dataAttr: 'data-preset="focus"' },
      { id: 'eco', label: '省电', btnClass: 'settings-preset-btn', dataAttr: 'data-preset="eco"' }
    ],
    activePreset,
    esc
  );

  const l2Tone = d.enabled && l2?.state === 'error' ? 'danger' : d.enabled ? 'ok' : 'muted';

  return `
    <div class="ps-stack-16">
      ${renderPsPageHeader('设置', profileSummary, presetControl, esc)}
      <div class="ps-grid-2">
        ${renderPsPanelCard(
          `
            <div class="ps-status-card-inner">
              <button type="button" class="ps-status-link settings-sec-jump-btn" data-settings-sec="desktop">
                <span class="ps-icon-chip${d.enabled ? ' is-ok' : ''}">${renderSettingsIcon('monitor', 16)}</span>
                <span class="ps-status-copy">
                  <span class="ps-status-title">
                    <span>桌面增强</span>
                    ${renderPsStatusDot(l2Tone)}
                  </span>
                  <span class="ps-status-sub">${esc(layer2Summary)}</span>
                </span>
              </button>
              ${renderPsSwitch({ key: 'layer2Cdp.enabled', label: '开启桌面增强', checked: d.enabled, esc })}
            </div>
          `,
          'ps-status-card'
        )}

        ${renderPsPanelCard(
          `
            <button type="button" class="ps-status-card-btn settings-sec-jump-btn" data-settings-sec="diagnostics">
              <span class="ps-status-link-body">
                <span class="ps-icon-chip${allChecksOk ? ' is-ok' : ' is-warn'}">${renderSettingsIcon('shield-check', 16)}</span>
                <span class="ps-status-copy">
                  <span class="ps-status-title">
                    <span>运行状态</span>
                    ${renderPsStatusDot(allChecksOk ? 'ok' : 'warning')}
                  </span>
                  <span class="ps-status-sub ps-tabular">${esc(diagSummary)}</span>
                </span>
              </span>
              ${renderPsChevronHint('诊断', esc)}
            </button>
          `,
          'ps-status-card'
        )}
      </div>
    </div>
  `;
}

export function renderSettingsQuickControls(data: OverviewPayload, esc: (s: string) => string): string {
  const s = data.settings;
  const d = s.layer2Cdp;
  const roster = getMascotRoster(d);
  const leadPet = MASCOT_SPECS.find((m) => m.id === roster[0])?.name ?? '棱镜光灵';
  const mascotMeta = !d.enabled
    ? '需先开启桌面增强'
    : d.mascot
      ? `${leadPet} (${roster.length}/6)`
      : '已关闭';

  const localeCtrl = renderPsSegmented(
    [
      { id: 'zh-CN', label: '简体中文', btnClass: 'i18n-locale-btn', dataAttr: 'data-locale="zh-CN"' },
      { id: 'zh-TW', label: '繁體中文', btnClass: 'i18n-locale-btn', dataAttr: 'data-locale="zh-TW"' },
      { id: 'en', label: 'English', btnClass: 'i18n-locale-btn', dataAttr: 'data-locale="en"' }
    ],
    s.localization.locale || 'zh-CN',
    esc
  );

  const motionCtrl = renderPsSegmented(
    MOTION_SPECS.map((m) => ({
      id: m.id,
      label: m.label,
      btnClass: 'motion-pick-btn',
      dataAttr: `data-motion="${m.id}"`
    })),
    s.appearance.motionLevel,
    esc
  );

  const thresholdCtrl = renderPsSegmented(
    [10, 20, 30, 40].map((pct) => ({
      id: String(pct),
      label: `${pct}%`,
      btnClass: 'quota-threshold-btn',
      dataAttr: `data-threshold="${pct}"`
    })),
    String(s.quota.lowThresholdPercent),
    esc
  );

  return `
    <div class="ps-stack-8">
      ${renderPsSectionLabel('常用设置', undefined, esc)}
      ${renderPsPanelCard(
        [
          renderPsSettingRow({ label: '界面语言', actionHtml: localeCtrl, esc }),
          renderPsSettingRow({
            label: '外观主题',
            meta: `${d.enabled ? '全局' : '面板'} · ${resolveThemeName(s.appearance.theme)} · ${resolveAccentName(s.appearance.accentPreset)}`,
            borderTop: true,
            actionHtml: `
              <button type="button" class="ps-inline-jump settings-sec-jump-btn" data-settings-sec="appearance">
                <span class="ps-accent-dot-live" aria-hidden="true"></span>
                ${renderPsChevronHint('10 套主题', esc)}
              </button>
            `,
            esc
          }),
          renderPsSettingRow({ label: '动效强度', borderTop: true, actionHtml: motionCtrl, esc }),
          renderPsSettingRow({
            label: '桌面宠物',
            meta: mascotMeta,
            borderTop: true,
            disabled: !d.enabled,
            actionHtml: `
              <div class="ps-row-inline-act">
                ${
                  d.enabled
                    ? `<button type="button" class="ps-inline-jump settings-sec-jump-btn" data-settings-sec="desktop">${renderPsChevronHint('阵容', esc)}</button>`
                    : ''
                }
                ${renderPsSwitch({
                  key: 'layer2Cdp.mascot',
                  label: '启用桌面宠物',
                  checked: d.enabled && d.mascot,
                  disabled: !d.enabled,
                  esc
                })}
              </div>
            `,
            esc
          }),
          renderPsSettingRow({ label: '低额度预警', borderTop: true, actionHtml: thresholdCtrl, esc })
        ].join('')
      )}
    </div>
  `;
}

export function renderSettingsModuleGrid(data: OverviewPayload, esc: (s: string) => string): string {
  const s = data.settings;
  const d = s.layer2Cdp;
  const at = s.autoTitle;
  const fs = s.fastSuite;
  const { totalCount } = countDesktopEnabled(d);
  const fastToolCount = Object.values(fs.tools).filter(Boolean).length;
  const coreEnabled = s.modules.quotaMonitor || s.modules.usageDashboard || s.modules.compactRehydrate;
  const resolvedAt = resolveCliModelAndEffort(at.model, at.effort);
  const up = data.agyFastUpstream;

  const cards: Array<{
    sec: ActiveSettingsPage;
    icon: SettingsIconName;
    title: string;
    summary: string;
    enabled: boolean;
    rightControlHtml: string;
  }> = [
    {
      sec: 'desktop',
      icon: 'monitor',
      title: '桌面增强',
      summary: d.enabled ? '客户端换肤 · 弹框 · 思考条 · 右键' : '未开启 · 客户端换肤、弹框、思考条与右键',
      enabled: d.enabled,
      rightControlHtml: renderPsStatusBadge(d.enabled ? `${totalCount}/9 项` : '未开启', d.enabled ? 'ok' : 'muted', false, esc)
    },
    {
      sec: 'autotitle',
      icon: 'tag',
      title: '自动命名',
      summary: `${resolvedAt.preset?.id ?? at.model} · ${resolvedAt.effectiveEffort} · ${at.customPrompt.trim() ? '自定义规则' : '默认规则'}`,
      enabled: at.enabled,
      rightControlHtml: renderPsSwitch({ key: 'autoTitle.enabled', label: '开启自动命名', checked: at.enabled, esc })
    },
    {
      sec: 'fast',
      icon: 'zap',
      title: '代码加速',
      summary: `${fastToolCount}/5 工具 · ${fs.toolLoading === 'eager' ? '急加载' : '懒加载'}${up?.version ? ` · ${up.version}` : ''}`,
      enabled: fs.enabled,
      rightControlHtml: renderPsSwitch({ key: 'fastSuite.enabled', label: '启用代码加速', checked: fs.enabled, esc })
    },
    {
      sec: 'core',
      icon: 'activity',
      title: '监控与数据',
      summary: '额度监控 · 用量统计 · 压缩续接',
      enabled: coreEnabled,
      rightControlHtml: renderPsSwitch({
        label: '启用监控与数据模块',
        checked: coreEnabled,
        extraAttr: ' data-module-core-toggle="1"',
        esc
      })
    }
  ];

  return `
    <div class="ps-stack-8">
      ${renderPsSectionLabel('功能模块', undefined, esc)}
      <div class="ps-grid-2">
        ${cards
          .map((c) =>
            renderPsPanelCard(
              `
                <div class="ps-mod-head">
                  <button type="button" class="ps-mod-title-btn settings-sec-jump-btn" data-settings-sec="${c.sec}">
                    <span class="ps-icon-chip is-sm${c.enabled ? ' is-accent' : ''}">${renderSettingsIcon(c.icon, 15)}</span>
                    <span class="ps-mod-title">${esc(c.title)}</span>
                  </button>
                  ${c.rightControlHtml}
                </div>
                <button type="button" class="ps-mod-foot settings-sec-jump-btn" data-settings-sec="${c.sec}">
                  <span class="ps-mod-summary">${esc(c.summary)}</span>
                  ${renderPsChevronHint(undefined, esc)}
                </button>
              `,
              'ps-mod-card'
            )
          )
          .join('')}
      </div>
    </div>
  `;
}

export function renderSettingsAppearanceSection(data: OverviewPayload, esc: (s: string) => string): string {
  const s = data.settings;
  const loc = s.localization;
  const d = s.layer2Cdp;
  const locInfo = resolveLocaleInfo(data);
  const activeLocItem = locInfo.available.find((i) => i.code.toLowerCase() === loc.locale.toLowerCase());
  const activeLocLabel = activeLocItem ? activeLocItem.nativeName : loc.locale;

  const localeOptions = locInfo.available.map((item) => ({
    id: item.code,
    label: item.nativeName,
    btnClass: 'i18n-locale-btn',
    dataAttr: `data-locale="${esc(item.code)}"`,
    title: `${item.name} (${item.code}) · ${item.exactCount} 条词条`
  }));

  const motionCtrl = renderPsSegmented(
    MOTION_SPECS.map((m) => ({
      id: m.id,
      label: m.label,
      btnClass: 'motion-pick-btn',
      dataAttr: `data-motion="${m.id}"`
    })),
    s.appearance.motionLevel,
    esc
  );

  const reservedCodes = locInfo.reservedFuture.map((r) => r.code).join(' / ');

  return `
    <div class="ps-stack-16">
      ${renderPsPageHeader(
        '外观与语言',
        `${resolveThemeName(s.appearance.theme)} · ${resolveAccentName(s.appearance.accentPreset)} · ${activeLocLabel}`,
        renderPsStatusBadge(d.enabled ? '全局生效' : '仅面板生效', d.enabled ? 'ok' : 'muted', false, esc),
        esc
      )}

      <div class="ps-stack-8">
        ${renderPsSectionLabel('界面主题', '10 套 · 即时生效', esc)}
        ${renderPsPanelCard(
          `
            <div class="ps-theme-groups">
              <div class="ps-theme-group">
                <span class="ps-theme-group-title">浅色主题</span>
                <div class="ps-theme-grid">
                  ${LIGHT_THEME_SPECS.map((t) => renderThemeSwatchCard(t, s.appearance.theme, esc)).join('')}
                </div>
              </div>
              <div class="ps-theme-group">
                <span class="ps-theme-group-title">暗色与自适应</span>
                <div class="ps-theme-grid">
                  ${DARK_AND_AUTO_THEME_SPECS.map((t) => renderThemeSwatchCard(t, s.appearance.theme, esc)).join('')}
                </div>
              </div>
            </div>
          `
        )}
      </div>

      <div class="ps-stack-8">
        ${renderPsSectionLabel('视觉细节', undefined, esc)}
        ${renderPsPanelCard(
          [
            renderPsSettingRow({
              label: '主题强调色',
              actionHtml: `
                <div class="ps-accent-pills">
                  ${ACCENT_SPECS.map((a) => {
                    const active = s.appearance.accentPreset === a.id;
                    const dotHtml = a.multi
                      ? '<span class="ps-multi-dot" aria-hidden="true"><i style="background:#38bdf8"></i><i style="background:#a78bfa"></i></span>'
                      : `<span class="ps-dot-8" style="background:${a.dot}" aria-hidden="true"></span>`;
                    return `<button type="button" class="ps-accent-pill accent-pick-btn${active ? ' is-active' : ''}" data-accent="${a.id}" aria-pressed="${active ? 'true' : 'false'}">${dotHtml}<span>${esc(a.label)}</span></button>`;
                  }).join('')}
                </div>
              `,
              esc
            }),
            renderPsSettingRow({
              label: '动效强度',
              meta: '失焦自动进入静止态',
              borderTop: true,
              actionHtml: motionCtrl,
              esc
            }),
            `<div class="ps-grid-2-flush has-top">
              ${renderPsSettingGridCell({
                label: '水瓶流体特效',
                meta: '液面涟漪、微气泡与鼠标交互',
                actionHtml: renderPsSwitch({
                  key: 'appearance.vialAnimation',
                  label: '水瓶流体特效',
                  checked: s.appearance.vialAnimation,
                  esc
                }),
                esc
              })}
              ${renderPsSettingGridCell({
                label: '紧凑排版密度',
                meta: '收窄间距，分屏下显示更多内容',
                borderLeft: true,
                actionHtml: renderPsSwitch({
                  key: 'appearance.compactDensity',
                  label: '紧凑排版密度',
                  checked: s.appearance.compactDensity,
                  esc
                }),
                esc
              })}
            </div>`
          ].join('')
        )}
      </div>

      <div class="ps-stack-8">
        ${renderPsSectionLabel('语言与翻译', undefined, esc)}
        ${renderPsPanelCard(
          [
            renderPsSettingRow({
              label: '界面语言',
              actionHtml: renderPsSegmented(localeOptions, loc.locale, esc),
              esc
            }),
            `<div class="ps-grid-3-flush has-top">
              ${renderPsSettingGridCell({
                label: '界面翻译',
                meta: '总开关',
                actionHtml: renderPsSwitch({
                  key: 'localization.enabled',
                  label: '启用界面翻译',
                  checked: loc.enabled,
                  esc
                }),
                esc
              })}
              ${renderPsSettingGridCell({
                label: '翻译主界面',
                meta: d.enabled ? '实时同步宿主界面' : '需开启桌面增强',
                borderLeft: true,
                disabled: !d.enabled,
                actionHtml: renderPsSwitch({
                  key: 'localization.translateHostUi',
                  label: '翻译主界面',
                  checked: loc.translateHostUi,
                  disabled: !d.enabled,
                  esc
                }),
                esc
              })}
              ${renderPsSettingGridCell({
                label: '翻译插件面板',
                meta: '本工作台即时生效',
                borderLeft: true,
                actionHtml: renderPsSwitch({
                  key: 'localization.translatePluginUi',
                  label: '翻译插件面板',
                  checked: loc.translatePluginUi,
                  esc
                }),
                esc
              })}
            </div>`,
            renderPsSettingRow({
              label: '扩展语言包',
              meta: `locales/ · 预留 ${reservedCodes}`,
              borderTop: true,
              actionHtml: `
                <div class="ps-btn-row">
                  ${renderPsActionButton({ id: 'i18n-export-template-btn', label: '导出模板', esc })}
                  ${renderPsActionButton({ id: 'i18n-rescan-btn', label: '重新扫描', esc })}
                </div>
              `,
              esc
            }),
            '<div id="i18n-action-out" class="ps-inline-feedback ps-mono"></div>'
          ].join('')
        )}
      </div>
    </div>
  `;
}

export function renderSettingsDesktopSection(data: OverviewPayload, esc: (s: string) => string): string {
  const d = data.settings.layer2Cdp;
  const l2 = data.layer2Status;
  const { subCount, totalCount } = countDesktopEnabled(d);
  const roster = getMascotRoster(d);
  const atLimit = roster.length >= 6;

  const mascotModelVal = (d.mascotModel || 'auto').trim() || 'auto';
  const mascotEffortVal = d.mascotEffort || 'low';
  const mascotIsAuto = mascotModelVal.toLowerCase() === 'auto';
  const mascotPresetHit = mascotIsAuto || AUTO_TITLE_MODEL_PRESETS.some((p) => p.id === mascotModelVal);
  const resolvedMascotModel = resolveCliModelAndEffort(
    mascotIsAuto ? 'gemini-3.8-flash' : mascotModelVal,
    mascotEffortVal
  );
  const mascotSupportedEfforts = resolvedMascotModel.preset?.supportedEfforts ?? ['low', 'medium', 'high', 'xhigh'];

  const subtitle = d.enabled
    ? `${l2?.state === 'connected' ? '已连接 · 1 个窗口' : '已开启'} · ${totalCount}/9 项启用`
    : '未开启 · 开启后启用换肤、统计胶囊与宠物';

  const badgeLabel = !d.enabled
    ? '未开启'
    : l2?.state === 'connected'
      ? '已连接'
      : l2?.state === 'error'
        ? '异常'
        : '等待连接';
  const badgeTone = !d.enabled ? 'muted' : l2?.state === 'connected' ? 'ok' : l2?.state === 'error' ? 'danger' : 'warning';

  const effortCtrl = renderPsSegmented(
    AUTO_TITLE_EFFORT_SPECS.map((ef) => ({
      id: ef.id,
      label: ef.shortLabel,
      btnClass: 'mascot-effort-btn',
      dataAttr: `data-mascot-effort="${ef.id}"`,
      disabled: !mascotSupportedEfforts.includes(ef.id),
      title: ef.label
    })),
    mascotEffortVal,
    esc
  );

  return `
    <div class="ps-stack-16">
      ${renderPsPageHeader(
        '桌面增强',
        subtitle,
        `
          ${renderPsStatusBadge(badgeLabel, badgeTone, false, esc)}
          ${renderPsSwitch({ key: 'layer2Cdp.enabled', label: '开启桌面增强', checked: d.enabled, esc })}
        `,
        esc
      )}

      <div class="ps-stack-8">
        ${renderPsSectionLabel('窗口与交互增强', d.enabled ? `${subCount}/8 项` : '已停用', esc)}
        ${renderPsPanelCard(
          `<div class="ps-grid-2-flush">
            ${DESKTOP_SUBFEATURES.map((item, idx) =>
              renderPsSettingGridCell({
                label: item.label,
                meta: item.meta,
                borderTop: idx >= 2,
                borderLeft: idx % 2 === 1,
                disabled: !d.enabled,
                actionHtml: renderPsSwitch({
                  key: item.toggleKey,
                  label: item.label,
                  checked: d.enabled && Boolean(d[item.prop]),
                  disabled: !d.enabled,
                  esc
                }),
                esc
              })
            ).join('')}
          </div>`
        )}
      </div>

      <div class="ps-stack-8">
        ${renderPsSectionLabel('桌面宠物伴侣', d.enabled ? `已选 ${roster.length}/6 · 最多 6 只` : '需先开启桌面增强', esc)}
        ${renderPsPanelCard(
          `
            ${renderPsSettingRow({
              label: '启用桌面宠物',
              meta: '停靠输入框上沿，响应思考、完成庆祝与低额度预警',
              disabled: !d.enabled,
              actionHtml: renderPsSwitch({
                key: 'layer2Cdp.mascot',
                label: '启用桌面宠物',
                checked: d.enabled && d.mascot,
                disabled: !d.enabled,
                esc
              }),
              esc
            })}
            <div class="mascot-limit-hint ps-mascot-hint" data-mascot-hint aria-live="polite"></div>
            <div class="ps-mascot-grid" role="group" aria-label="选择出战宠物（最多 6 只）">
              ${MASCOT_SPECS.map((m) => {
                const idx = roster.indexOf(m.id);
                const active = d.enabled && idx >= 0;
                const limited = d.enabled && !active && atLimit;
                const roleTag = idx === 0 ? '主宠' : idx > 0 ? `#${idx + 1}` : '';
                return `
                  <button
                    type="button"
                    class="ps-mascot-card mascot-pick-btn${active ? ' is-active' : ''}${limited ? ' is-limit' : ''}${!d.enabled ? ' is-disabled' : ''}"
                    data-species="${m.id}"
                    aria-pressed="${active ? 'true' : 'false'}"
                    ${!d.enabled ? 'disabled' : ''}
                  >
                    <span class="ps-mascot-left">
                      <span class="ps-mascot-ico">${renderSettingsIcon(m.icon, 13, active ? 'ps-ico-accent' : 'ps-ico-muted')}</span>
                      <span class="ps-mascot-name-wrap">
                        <span class="ps-dot-6" style="background:${m.dot}" aria-hidden="true"></span>
                        <span class="ps-mascot-name">${esc(m.name)}</span>
                      </span>
                    </span>
                    ${active && roleTag ? `<span class="ps-mascot-role">${esc(roleTag)}</span>` : ''}
                  </button>
                `;
              }).join('')}
            </div>
            <div class="ps-grid-2-flush has-top">
              ${renderPsSettingGridCell({
                label: '宠物对话模型',
                meta: mascotIsAuto ? `自动 · ${resolvedMascotModel.cliModel}` : resolvedMascotModel.cliModel,
                disabled: !d.enabled,
                actionHtml: `
                  <div class="ps-select-cluster">
                    <span class="ps-select-wrap">
                      <select id="mascot-model-select" class="ps-select"${!d.enabled ? ' disabled' : ''}>
                        <option value="auto"${mascotIsAuto ? ' selected' : ''}>自动优选 · Gemini 3.8 Flash</option>
                        ${AUTO_TITLE_MODEL_PRESETS.map(
                          (p) =>
                            `<option value="${esc(p.id)}"${!mascotIsAuto && mascotModelVal === p.id ? ' selected' : ''}>${esc(p.label)}</option>`
                        ).join('')}
                        <option value="__custom__"${!mascotPresetHit ? ' selected' : ''}>自定义模型 ID…</option>
                      </select>
                      ${renderSettingsIcon('chevron-down', 13, 'ps-select-chev')}
                    </span>
                    <input
                      id="mascot-model-custom"
                      class="ps-input ps-mono"
                      style="width:140px;${mascotPresetHit ? 'display:none;' : ''}"
                      placeholder="gemini-3.8-flash"
                      value="${esc(!mascotPresetHit ? mascotModelVal : '')}"
                    />
                    <button type="button" id="mascot-model-save" class="ps-btn ps-btn-secondary" style="${mascotPresetHit ? 'display:none;' : ''}">应用</button>
                  </div>
                `,
                esc
              })}
              ${renderPsSettingGridCell({
                label: '思考等级',
                meta: '推荐 Low',
                borderLeft: true,
                disabled: !d.enabled,
                actionHtml: effortCtrl,
                esc
              })}
            </div>
          `
        )}
      </div>
    </div>
  `;
}

export function renderSettingsAutotitleSection(ctx: SettingsRenderCtx): string {
  const { data, titlePromptDraft, esc } = ctx;
  const at = data.settings.autoTitle;
  const resolved = resolveCliModelAndEffort(at.model, at.effort);
  const presetHit = AUTO_TITLE_MODEL_PRESETS.some((p) => p.id === at.model);
  const supportedEfforts = resolved.preset?.supportedEfforts ?? ['low', 'medium', 'high', 'xhigh'];
  const currentPromptDraft = titlePromptDraft !== null ? titlePromptDraft : at.customPrompt;
  const usingCustomRule = currentPromptDraft.trim().length > 0;
  const usage = data.autoTitleUsage;

  const subtitle = usage
    ? `${resolved.cliModel} · 累计 ${usage.totalCalls} 次（改名 ${usage.renamedCount} / 保持 ${usage.keptCount} / 异常 ${usage.errorCount}）`
    : `${resolved.cliModel} · 思考强度 ${resolved.effectiveEffort}`;

  const effortCtrl = renderPsSegmented(
    AUTO_TITLE_EFFORT_SPECS.map((ef) => ({
      id: ef.id,
      label: ef.shortLabel,
      btnClass: 'auto-title-effort-btn',
      dataAttr: `data-effort="${ef.id}"`,
      disabled: !supportedEfforts.includes(ef.id),
      title: ef.label
    })),
    at.effort,
    esc
  );

  return `
    <div class="ps-stack-16">
      ${renderPsPageHeader(
        '自动命名',
        subtitle,
        renderPsSwitch({ key: 'autoTitle.enabled', label: '开启自动命名', checked: at.enabled, esc }),
        esc
      )}

      <div class="ps-stack-8">
        ${renderPsSectionLabel('命名策略与模型', undefined, esc)}
        ${renderPsPanelCard(
          [
            `<div class="ps-grid-2-flush">
              ${renderPsSettingGridCell({
                label: '手动改名保护',
                meta: '手动编辑过会话标题时自动锁定',
                actionHtml: renderPsSwitch({
                  key: 'autoTitle.respectManualRename',
                  label: '手动改名保护',
                  checked: at.respectManualRename,
                  esc
                }),
                esc
              })}
              ${renderPsSettingGridCell({
                label: '同项目标题去重',
                meta: '参考同项目现有标题避免碰撞',
                borderLeft: true,
                actionHtml: renderPsSwitch({
                  key: 'autoTitle.avoidSiblingDuplicate',
                  label: '同项目标题去重',
                  checked: at.avoidSiblingDuplicate,
                  esc
                }),
                esc
              })}
            </div>`,
            renderPsSettingRow({
              label: '命名模型',
              meta: '复用当前官方登录凭据',
              borderTop: true,
              actionHtml: `
                <div class="ps-select-cluster">
                  <span class="ps-select-wrap">
                    <select id="auto-title-model-select" class="ps-select ps-select-wide">
                      ${AUTO_TITLE_MODEL_PRESETS.map(
                        (p) =>
                          `<option value="${esc(p.id)}"${at.model === p.id ? ' selected' : ''}>${esc(p.label)} · ${esc(p.desc)}</option>`
                      ).join('')}
                      <option value="__custom__"${!presetHit ? ' selected' : ''}>自定义模型 ID…</option>
                    </select>
                    ${renderSettingsIcon('chevron-down', 13, 'ps-select-chev')}
                  </span>
                  <input
                    id="auto-title-model-custom"
                    class="ps-input ps-mono"
                    style="width:168px;${presetHit ? 'display:none;' : ''}"
                    placeholder="例如 gemini-4-neon"
                    value="${esc(!presetHit ? at.model : '')}"
                  />
                  <button type="button" id="auto-title-model-save" class="ps-btn ps-btn-secondary" style="${presetHit ? 'display:none;' : ''}">应用</button>
                </div>
              `,
              esc
            }),
            renderPsSettingRow({
              label: '思考等级',
              meta: '虚线档位不支持，将自动对齐',
              borderTop: true,
              actionHtml: effortCtrl,
              esc
            })
          ].join('')
        )}
      </div>

      <div class="ps-stack-8">
        ${renderPsSectionLabel('命名规则', undefined, esc)}
        ${renderPsPanelCard(
          `
            <div class="ps-prompt-head">
              <div class="ps-prompt-title">
                <span>自定义提示词</span>
                ${renderPsStatusBadge(usingCustomRule ? '自定义规则' : '默认规则', usingCustomRule ? 'warning' : 'ok', false, esc)}
              </div>
              <div class="ps-btn-row">
                ${renderPsActionButton({ id: 'auto-title-prompt-load-default', label: '载入默认模板', esc })}
                ${renderPsActionButton({ id: 'auto-title-prompt-clear', label: '清空恢复默认', esc })}
              </div>
            </div>
            <div class="ps-prompt-body">
              <textarea
                id="auto-title-prompt-input"
                class="ps-textarea"
                placeholder="留空即使用内置默认规则（&lt;类别emoji&gt; &lt;核心对象&gt;｜&lt;持续目标&gt;）&#10;例：[模块名] 一句话动作目标，不超过 20 字"
              >${esc(currentPromptDraft)}</textarea>
            </div>
            <div class="ps-prompt-foot">
              <div class="ps-btn-row">
                ${
                  data.activeSession
                    ? `${renderPsActionButton({
                        id: 'auto-title-settings-preview',
                        label: '预览当前会话',
                        attrs: ` data-cid="${esc(data.activeSession.conversationId)}"`,
                        esc
                      })}${renderPsActionButton({
                        id: 'auto-title-settings-apply',
                        label: '立即应用标题',
                        attrs: ` data-cid="${esc(data.activeSession.conversationId)}"`,
                        esc
                      })}`
                    : '<span class="ps-foot-hint">打开任意会话后可在此预览或应用标题</span>'
                }
              </div>
              ${renderPsActionButton({ id: 'auto-title-prompt-save', label: '保存规则', variant: 'primary', esc })}
            </div>
            <div id="auto-title-settings-out" class="ps-inline-feedback ps-mono"></div>
          `
        )}
      </div>
    </div>
  `;
}

export function renderSettingsFastSection(ctx: SettingsRenderCtx): string {
  const { data, fastActionOutput, esc, fmtTime } = ctx;
  const fs = data.settings.fastSuite;
  const up = data.agyFastUpstream;
  const isInstalled = Boolean(up?.installed ?? up?.version);
  const upVerText = isInstalled && up?.version ? up.version : '未同步';
  const upCommit = up?.commit ? ` (${up.commit.slice(0, 7)})` : '';
  const syncedTimeTxt = up?.syncedAtMs ? fmtTime(up.syncedAtMs) : '尚未同步';

  const running = Boolean(fastActionOutput?.running);
  const benchOpen = fastActionOutput?.action === 'benchmark' && !running;
  const recent = fastActionOutput?.recent ?? 10;
  const benchLabel =
    running && fastActionOutput?.action === 'benchmark'
      ? `正在分析近 ${recent} 会话...`
      : benchOpen
        ? '关闭提速基准'
        : '运行提速基准（近 10 会话）';

  const toolItems: Array<{ key: string; label: string; meta: string; checked: boolean }> = [
    { key: 'fastSuite.sessionSnapshot', label: '启动快照注入', meta: '新会话注入 Git 与目录摘要', checked: fs.sessionSnapshot },
    { key: 'fastSuite.tools.batchSearch', label: 'batch_search', meta: '并发 20 条文本、正则与只读 Git', checked: fs.tools.batchSearch },
    { key: 'fastSuite.tools.applyEdits', label: 'apply_edits', meta: '单次 50 文件原子编辑与验证', checked: fs.tools.applyEdits },
    { key: 'fastSuite.tools.quickOutline', label: 'quick_outline', meta: '15 种语言符号行号大纲', checked: fs.tools.quickOutline },
    { key: 'fastSuite.tools.readSlices', label: 'read_slices', meta: '精准行区间切片防上下文膨胀', checked: fs.tools.readSlices },
    { key: 'fastSuite.tools.runChecks', label: 'run_checks', meta: '并发校验并智能折叠通过日志', checked: fs.tools.runChecks }
  ];
  const enabledToolsCount = toolItems.filter((t) => t.checked).length;

  return `
    <div class="ps-stack-16">
      ${renderPsPageHeader(
        '代码加速',
        `agy-fast ${upVerText}${upCommit} · 上次手动同步 ${syncedTimeTxt}`,
        `
          ${renderPsStatusBadge(upVerText, isInstalled ? 'ok' : 'warning', true, esc)}
          ${renderPsSwitch({ key: 'fastSuite.enabled', label: '启用全部加速工具', checked: fs.enabled, esc })}
        `,
        esc
      )}

      <div class="ps-stack-8">
        ${renderPsSectionLabel('上游维护与基准', undefined, esc)}
        ${renderPsPanelCard(
          `
            ${renderPsSettingRow({
              label: '手动同步与基准',
              meta: '仅手动触发，绝不后台静默更新',
              actionHtml: `
                <div class="ps-btn-row">
                  ${renderPsActionButton({ id: 'fast-check-update-btn', label: '检查更新', disabled: running, esc })}
                  ${renderPsActionButton({
                    id: 'fast-benchmark-btn',
                    label: benchLabel,
                    extraClass: benchOpen ? 'is-active' : '',
                    attrs: ` aria-controls="fast-action-panel" aria-expanded="${benchOpen ? 'true' : 'false'}"`,
                    disabled: running,
                    esc
                  })}
                  ${renderPsActionButton({ id: 'fast-sync-upstream-btn', label: '同步上游', variant: 'primary', disabled: running, esc })}
                </div>
              `,
              esc
            })}
            <section id="fast-action-panel" class="fast-action-panel ps-fast-panel"${fastActionOutput ? '' : ' hidden'} aria-labelledby="fast-action-title">
              ${renderFastActionPanelContent(fastActionOutput, esc, fmtTime)}
            </section>
          `
        )}
      </div>

      <div class="ps-stack-8">
        ${renderPsSectionLabel('加速工具', `${enabledToolsCount}/6 已启用`, esc)}
        ${renderPsPanelCard(
          `<div class="ps-grid-2-flush">
            ${toolItems
              .map((item, idx) =>
                renderPsSettingGridCell({
                  label: item.label,
                  meta: item.meta,
                  borderTop: idx >= 2,
                  borderLeft: idx % 2 === 1,
                  disabled: !fs.enabled,
                  actionHtml: renderPsSwitch({
                    key: item.key,
                    label: item.label,
                    checked: fs.enabled && item.checked,
                    disabled: !fs.enabled,
                    esc
                  }),
                  esc
                })
              )
              .join('')}
          </div>`
        )}
      </div>

      <div class="ps-stack-8">
        ${renderPsSectionLabel('运行选项', undefined, esc)}
        ${renderPsPanelCard(
          [
            renderPsSettingRow({
              label: '工具加载模式',
              meta: '切换后重载窗口生效',
              actionHtml: renderPsSegmented(
                [
                  { id: 'eager', label: '急加载', btnClass: 'fast-opt-btn', dataAttr: 'data-fast-opt="toolLoading" data-val="eager"' },
                  { id: 'lazy', label: '按需懒加载', btnClass: 'fast-opt-btn', dataAttr: 'data-fast-opt="toolLoading" data-val="lazy"' }
                ],
                fs.toolLoading,
                esc
              ),
              esc
            }),
            renderPsSettingRow({
              label: '编辑参数兼容',
              meta: '旧客户端可切换为字符串模式',
              borderTop: true,
              actionHtml: renderPsSegmented(
                [
                  { id: 'auto', label: '自动', btnClass: 'fast-opt-btn', dataAttr: 'data-fast-opt="editsFormat" data-val="auto"' },
                  { id: 'array', label: '数组', btnClass: 'fast-opt-btn', dataAttr: 'data-fast-opt="editsFormat" data-val="array"' },
                  { id: 'string', label: '字符串', btnClass: 'fast-opt-btn', dataAttr: 'data-fast-opt="editsFormat" data-val="string"' }
                ],
                fs.editsFormat,
                esc
              ),
              esc
            }),
            renderPsSettingRow({
              label: '上游更新渠道',
              meta: '推荐稳定发布标签',
              borderTop: true,
              actionHtml: renderPsSegmented(
                [
                  { id: 'release', label: '稳定版本', btnClass: 'fast-opt-btn', dataAttr: 'data-fast-opt="upstreamChannel" data-val="release"' },
                  { id: 'main', label: '开发主干', btnClass: 'fast-opt-btn', dataAttr: 'data-fast-opt="upstreamChannel" data-val="main"' }
                ],
                fs.upstreamChannel,
                esc
              ),
              esc
            })
          ].join('')
        )}
      </div>
    </div>
  `;
}

export function renderSettingsCoreSection(data: OverviewPayload, esc: (s: string) => string): string {
  const s = data.settings;
  const items = [
    { key: 'modules.quotaMonitor', label: '实时模型额度监控', meta: '5 小时与 7 天双窗口余量及重置倒计时', checked: s.modules.quotaMonitor },
    { key: 'modules.usageDashboard', label: '全局用量与热力图', meta: '聚合桌面与 CLI 历史，生成 53 周热力图', checked: s.modules.usageDashboard },
    { key: 'modules.compactRehydrate', label: '压缩后自动续接', meta: '长对话触发压缩后恢复核心上下文', checked: s.modules.compactRehydrate }
  ];
  const enabledCount = items.filter((i) => i.checked).length;

  return `
    <div class="ps-stack-16">
      ${renderPsPageHeader('监控与数据', '本地只读分析 · 不上传对话内容与凭据', '', esc)}

      <div class="ps-stack-8">
        ${renderPsSectionLabel('核心模块', `${enabledCount}/3 已启用`, esc)}
        ${renderPsPanelCard(
          items
            .map((item, idx) =>
              renderPsSettingRow({
                label: item.label,
                meta: item.meta,
                borderTop: idx > 0,
                actionHtml: renderPsSwitch({ key: item.key, label: item.label, checked: item.checked, esc }),
                esc
              })
            )
            .join('')
        )}
      </div>

      <div class="ps-stack-8">
        ${renderPsSectionLabel('预警阈值', undefined, esc)}
        ${renderPsPanelCard(
          renderPsSettingRow({
            label: '低额度预警阈值',
            meta: '余量低于此值时高亮并触发桌面宠物告警',
            actionHtml: renderPsSegmented(
              [10, 20, 30, 40].map((pct) => ({
                id: String(pct),
                label: `${pct}%`,
                btnClass: 'quota-threshold-btn',
                dataAttr: `data-threshold="${pct}"`
              })),
              String(s.quota.lowThresholdPercent),
              esc
            ),
            esc
          })
        )}
      </div>
    </div>
  `;
}

export function renderSettingsDiagnosticsSection(ctx: SettingsRenderCtx): string {
  const { data, esc, fmtTime } = ctx;
  const checks = data.complianceChecks ?? [];
  const passedCount = checks.filter((c) => c.passed).length;
  const allPassed = checks.length > 0 && passedCount === checks.length;
  const l2 = data.layer2Status;
  const d = data.settings.layer2Cdp;
  const { totalCount } = countDesktopEnabled(d);
  const audits = data.hookAudits ?? [];

  const connected = l2?.state === 'connected';
  const l2BadgeTone = connected ? 'ok' : l2?.state === 'error' ? 'danger' : l2?.enabled ? 'warning' : 'muted';
  const l2BadgeText = connected
    ? '已连接'
    : l2?.state === 'relaunching'
      ? '自动重启中'
      : l2?.state === 'error'
        ? '重启已暂停'
        : l2?.enabled
          ? '等待连接'
          : '未开启';

  const portMatch = (l2?.launchCommand || '').match(/--remote-debugging-port=(\d+)/);
  const cdpPort = portMatch ? portMatch[1] : '9222';

  return `
    <div class="ps-stack-16">
      ${renderPsPageHeader(
        '运行诊断',
        `v${data.pluginVersion || '0.1.0'} · 合规 ${passedCount}/${checks.length} 通过 · 桌面增强${l2BadgeText}`,
        '',
        esc
      )}

      <div class="ps-grid-2">
        ${renderPsPanelCard(
          `
            <div class="ps-diag-card-head">
              <span class="ps-diag-card-title">安全与合规自检</span>
              ${renderPsStatusBadge(allPassed ? `${passedCount}/${checks.length} 通过` : '需关注', allPassed ? 'ok' : 'warning', false, esc)}
            </div>
            <div class="ps-check-list">
              ${checks
                .map(
                  (c) => `
                <div class="ps-check-row">
                  <span class="ps-check-dot-wrap">${renderPsStatusDot(c.passed ? 'ok' : 'danger')}</span>
                  <div class="ps-check-copy">
                    <div class="ps-check-label">${esc(c.label)}</div>
                    <div class="ps-check-detail">${esc(c.detail)}</div>
                  </div>
                </div>
              `
                )
                .join('')}
            </div>
          `,
          'ps-diag-card'
        )}

        ${renderPsPanelCard(
          `
            <div class="ps-diag-top">
              <div class="ps-diag-card-head">
                <span class="ps-diag-card-title">桌面增强连接</span>
                ${renderPsStatusBadge(l2BadgeText, l2BadgeTone, false, esc)}
              </div>
              <p class="ps-diag-msg">${esc(l2?.message || '可在「桌面增强」分页开启或配置客户端桥接。')}</p>
              ${
                connected
                  ? `
                    <div class="ps-diag-kpis">
                      <div class="ps-diag-kpi">
                        <span class="ps-diag-kpi-label">调试端口</span>
                        <span class="ps-diag-kpi-val ps-mono ps-tabular">${esc(cdpPort)}</span>
                      </div>
                      <div class="ps-diag-kpi">
                        <span class="ps-diag-kpi-label">挂载状态</span>
                        <span class="ps-diag-kpi-val is-ok">已同步</span>
                      </div>
                      <div class="ps-diag-kpi">
                        <span class="ps-diag-kpi-label">启用模块</span>
                        <span class="ps-diag-kpi-val ps-mono ps-tabular">${totalCount} / 9</span>
                      </div>
                    </div>
                  `
                  : l2?.enabled
                    ? `
                      <div class="ps-btn-row">
                        ${renderPsActionButton({ id: 'l2-relaunch-btn', label: '立即温和重启并开启桥接', variant: 'primary', esc })}
                        <span id="l2-relaunch-out" class="ps-foot-hint"></span>
                      </div>
                    `
                    : ''
              }
            </div>
            <div class="ps-diag-bottom">
              <div class="ps-cmd-box">
                <div class="ps-cmd-label">备用启动命令</div>
                <div class="ps-cmd-code ps-mono">${esc(l2?.launchCommand || 'open -a Antigravity --args --remote-debugging-port=9222')}</div>
              </div>
              <div class="ps-diag-meta ps-mono">v${esc(data.pluginVersion || '0.1.0')} · ${esc(data.dataDir || '')}</div>
            </div>
          `,
          'ps-diag-card ps-diag-card-split'
        )}
      </div>

      <div class="ps-stack-8">
        ${renderPsSectionLabel('自动化执行日志', `最近 ${audits.length} 条`, esc)}
        ${renderPsPanelCard(
          audits.length > 0
            ? `
              <div class="ps-audit-head">
                <span>时间</span>
                <span>钩子</span>
                <span>状态</span>
                <span>摘要</span>
              </div>
              ${audits
                .slice(0, 20)
                .map((a, idx) => {
                  const tone = a.status === 'applied' ? 'ok' : a.status === 'error' ? 'danger' : 'muted';
                  return `
                    <div class="ps-audit-row${idx > 0 ? ' has-top' : ''}">
                      <span class="ps-mono ps-tabular ps-audit-time">${esc(fmtTime(a.tsMs))}</span>
                      <span class="ps-mono ps-audit-hook">${esc(a.hook)}</span>
                      <span>${renderPsStatusBadge(a.status, tone, true, esc)}</span>
                      <span class="ps-audit-summary">${esc(a.summary)}</span>
                    </div>
                  `;
                })
                .join('')}
            `
            : '<div class="ps-empty">暂无自动化执行记录</div>',
          'ps-audit-card'
        )}
      </div>
    </div>
  `;
}

export function renderSettingsView(ctx: SettingsRenderCtx): string {
  const activePage = normalizePage(ctx.sectionFilter);
  const { data, esc } = ctx;

  let contentHtml = '';
  if (activePage === 'home') {
    contentHtml = `
      <div class="ps-stack-20">
        ${renderSettingsStatusStrip(data, esc)}
        ${renderSettingsQuickControls(data, esc)}
        ${renderSettingsModuleGrid(data, esc)}
      </div>
    `;
  } else if (activePage === 'appearance') {
    contentHtml = renderSettingsAppearanceSection(data, esc);
  } else if (activePage === 'desktop') {
    contentHtml = renderSettingsDesktopSection(data, esc);
  } else if (activePage === 'autotitle') {
    contentHtml = renderSettingsAutotitleSection(ctx);
  } else if (activePage === 'fast') {
    contentHtml = renderSettingsFastSection(ctx);
  } else if (activePage === 'core') {
    contentHtml = renderSettingsCoreSection(data, esc);
  } else {
    contentHtml = renderSettingsDiagnosticsSection(ctx);
  }

  return `
    <div class="ps-settings-body">
      ${renderSettingsSidebar(data, activePage, esc)}
      <main class="ps-main">
        <div class="ps-main-inner">
          ${contentHtml}
        </div>
      </main>
    </div>
  `;
}
