// 偏好设置页：顶部 3 档一键场景预设 + 7 个清晰分组卡片（含运行诊断）+ 高辨识度开/关控件（零内部工程术语）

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

export type SettingsSectionId = 'all' | 'locale' | 'appearance' | 'desktop' | 'autotitle' | 'fast' | 'core' | 'diagnostics';

import {
  renderFastActionPanelContent,
  type FastActionOutputState
} from './fast-benchmark-view.js';
export type { FastActionOutputState } from './fast-benchmark-view.js';

interface SettingsRenderCtx {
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

function renderThemeCard(t: PrismThemeSpec, activeId: string, esc: (s: string) => string): string {
  const tagText = t.scheme === 'light' ? '浅色' : t.scheme === 'dark' ? '暗色' : '自动';
  const tagCls = t.scheme === 'light' ? 'is-light' : t.scheme === 'dark' ? 'is-dark' : 'is-auto';
  return `
    <button type="button" class="theme-card theme-pick-btn ${activeId === t.id ? 'is-active' : ''}" data-theme="${t.id}">
      <div class="theme-swatch" style="background:${t.swatch};">
        <span class="theme-swatch-dots" aria-hidden="true">
          <i style="background:${t.dots[0]};"></i>
          <i style="background:${t.dots[1]};"></i>
          <i style="background:${t.dots[2]};"></i>
        </span>
      </div>
      <div class="theme-card-head">
        <span class="theme-card-name">${esc(t.name)}</span>
        <span class="theme-scheme-tag ${tagCls}">${tagText}</span>
      </div>
      <div class="card-meta" style="font-size:11px;margin-top:2px;">${esc(t.desc)}</div>
    </button>
  `;
}

const ACCENT_SPECS: Array<{ id: PrismAccentPreset; label: string; dot: string }> = [
  { id: 'prism', label: '光学青', dot: '#2dd4bf' },
  { id: 'iris', label: '鸢尾紫', dot: '#8b5cf6' },
  { id: 'amber', label: '琥珀金', dot: '#f59e0b' },
  { id: 'cobalt', label: '钴海蓝', dot: '#3b82f6' },
  { id: 'model', label: '随模型', dot: 'linear-gradient(135deg,#38bdf8,#a78bfa,#34d399)' }
];

const MOTION_SPECS: Array<{ id: PrismMotionLevel; label: string }> = [
  { id: 'full', label: '灵动全效' },
  { id: 'subtle', label: '克制轻量' },
  { id: 'off', label: '静态省电' }
];

type IconName =
  | 'preset-full'
  | 'preset-focus'
  | 'preset-eco'
  | 'locale'
  | 'appearance'
  | 'desktop'
  | 'autotitle'
  | 'fast'
  | 'core'
  | 'diagnostics'
  | 'mascot-prism'
  | 'mascot-fox'
  | 'mascot-owl'
  | 'mascot-slime'
  | 'mascot-cat'
  | 'mascot-shiba'
  | 'mascot-dragon'
  | 'mascot-bunny';

/** 统一极简线性矢量图标（自动适配深浅主题与强调色，替代突兀彩色 Emoji） */
function renderSecIcon(name: IconName, size = 15): string {
  const paths: Record<IconName, string> = {
    'preset-full':
      '<path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/>',
    'preset-focus':
      '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
    'preset-eco':
      '<path d="M19 5c-6.5 0-11 4.2-11 10.5 0 1.4.4 2.7 1.1 3.5.8.1 1.7.2 2.6.2 6.2 0 9.3-4.6 9.3-11.2V5h-2z"/><path d="M8.5 16.5c2-2.6 5-4.7 8.5-6"/>',
    locale:
      '<circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18"/>',
    appearance:
      '<path d="M12 3L4 19h16L12 3z"/><path d="M12 3v16"/><path d="M16 11.5l4.5-1.5M17.2 14l3.8.5"/>',
    desktop:
      '<rect x="3" y="4" width="18" height="12" rx="2.5"/><path d="M8 20h8M12 16v4"/><path d="M7.5 10l2.2 2 4.8-4.5"/>',
    autotitle:
      '<path d="M20.2 11.8l-7.6 7.6a2 2 0 0 1-2.8 0L4 13.6V4h9.6l6.6 6.6a1.7 1.7 0 0 1 0 2.4z"/><circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/>',
    fast:
      '<path d="M13 2L4.8 13.2h6.4L10.6 22 19.2 10.8h-6.4L13 2z"/>',
    core:
      '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M6.5 13.5h2.6l2-5 2.4 7.2 1.8-3.2h2.2"/>',
    diagnostics:
      '<path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z"/><path d="M9.2 12.2l2 2 3.8-4.2"/>',
    'mascot-prism':
      '<polygon points="12,3 20,18.5 4,18.5"/><path d="M12 3v15.5"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
    'mascot-fox':
      '<path d="M5 5l3.5 4.2h7L19 5l1 7.5L12 20 4 12.5 5 5z"/><circle cx="9.2" cy="12.6" r="1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="12.6" r="1" fill="currentColor" stroke="none"/>',
    'mascot-owl':
      '<path d="M6 6.5L8.8 9h6.4L18 6.5c1 2.2 1.2 4.8.6 7.2-.8 3.2-3.4 5.5-6.6 6.3-3.2-.8-5.8-3.1-6.6-6.3-.6-2.4-.4-5 .6-7.2z"/><circle cx="9.4" cy="12.2" r="1.6"/><circle cx="14.6" cy="12.2" r="1.6"/><path d="M11 15l1 1.3 1-1.3"/>',
    'mascot-slime':
      '<path d="M12 4.5c4.6 4.8 7 8 7 10.7a7 7 0 1 1-14 0c0-2.7 2.4-5.9 7-10.7z"/><circle cx="9.6" cy="14.6" r="1" fill="currentColor" stroke="none"/><circle cx="14.4" cy="14.6" r="1" fill="currentColor" stroke="none"/>',
    'mascot-cat':
      '<path d="M5.5 6.5L8.8 9.2h6.4l3.3-2.7.5 7.3a7 7 0 0 1-14 0l.5-7.3z"/><circle cx="9.4" cy="13.2" r="1" fill="currentColor" stroke="none"/><circle cx="14.6" cy="13.2" r="1" fill="currentColor" stroke="none"/><path d="M11 15.2l1 .9 1-.9M3.5 13.8h2.5M18 13.8h2.5"/>',
    'mascot-shiba':
      '<path d="M5.5 5.5L9 9h6l3.5-3.5.8 7.6c-.4 4.1-3.5 6.9-7.3 6.9s-6.9-2.8-7.3-6.9l.8-7.6z"/><circle cx="9.3" cy="12.4" r="1" fill="currentColor" stroke="none"/><circle cx="14.7" cy="12.4" r="1" fill="currentColor" stroke="none"/><path d="M10.4 15.2c.6.8 1.2 1 1.6 1s1-.2 1.6-1"/>',
    'mascot-dragon':
      '<path d="M7.5 6.5L5.5 3.8M16.5 6.5l2-2.7"/><path d="M6.5 9.5c0-2.5 2.4-4 5.5-4s5.5 1.5 5.5 4v3.8c0 3.7-2.4 6.2-5.5 6.7-3.1-.5-5.5-3-5.5-6.7V9.5z"/><path d="M6.5 12.2L3 10l1.4 4.4M17.5 12.2L21 10l-1.4 4.4"/><circle cx="9.6" cy="11.8" r="1" fill="currentColor" stroke="none"/><circle cx="14.4" cy="11.8" r="1" fill="currentColor" stroke="none"/>',
    'mascot-bunny':
      '<path d="M9.5 10.2C8.3 6.8 8.3 3.8 9.8 3.5c1.3-.3 2.1 2.4 2.1 5.6"/><path d="M14.5 10.2c1.2-3.4 1.2-6.4-.3-6.7-1.3-.3-2.1 2.4-2.1 5.6"/><circle cx="12" cy="14.6" r="5.8"/><circle cx="9.8" cy="14.2" r="1" fill="currentColor" stroke="none"/><circle cx="14.2" cy="14.2" r="1" fill="currentColor" stroke="none"/>'
  };
  return `<span class="sec-icon-badge" aria-hidden="true"><svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg></span>`;
}

const MASCOT_SPECS: Array<{ id: MascotSpecies; iconName: IconName; name: string; desc: string; swatch: string }> = [
  { id: 'prism-sprite', iconName: 'mascot-prism', name: '棱镜光灵', desc: '折射微光谱的悬浮小晶体', swatch: '#38bdf8' },
  { id: 'quantum-fox', iconName: 'mascot-fox', name: '量子星狐', desc: '尾带流光星尘的灵动小狐', swatch: '#f97316' },
  { id: 'astro-owl', iconName: 'mascot-owl', name: '星云猫头鹰', desc: '陪你熬夜写代码的守夜伙伴', swatch: '#6366f1' },
  { id: 'crystal-slime', iconName: 'mascot-slime', name: '琉璃水滴灵', desc: 'Q 弹晃动的高光果冻精灵', swatch: '#14b8a6' },
  { id: 'nebula-cat', iconName: 'mascot-cat', name: '星云小猫', desc: '戴星环铃铛的优雅软萌猫', swatch: '#a855f7' },
  { id: 'cyber-shiba', iconName: 'mascot-shiba', name: '赛博柴犬', desc: '戴霓虹领结摇尾加油的阿柴', swatch: '#f59e0b' },
  { id: 'aurora-dragon', iconName: 'mascot-dragon', name: '极光幼龙', desc: '展翼折射北极光的小飞龙', swatch: '#10b981' },
  { id: 'star-bunny', iconName: 'mascot-bunny', name: '星糖月兔', desc: '长耳轻晃治愈陪伴的月兔', swatch: '#ec4899' }
];

function renderSwitchRow(key: string, label: string, desc: string, checked: boolean, esc: (s: string) => string): string {
  const statusTag = checked
    ? '<span class="badge available" style="font-size:10px;padding:1px 7px;">已开启</span>'
    : '<span class="badge unknown" style="font-size:10px;padding:1px 7px;">已关闭</span>';
  return `
    <div class="toggle-row">
      <div style="min-width:0;">
        <div style="font-weight:600;font-size:12.5px;display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
          <span>${esc(label)}</span>${statusTag}
        </div>
        <div class="card-meta" style="margin-top:2px;">${esc(desc)}</div>
      </div>
      <label class="switch" aria-label="${esc(label)}">
        <input type="checkbox" role="switch" aria-checked="${checked ? 'true' : 'false'}" data-toggle-key="${esc(key)}" ${checked ? 'checked' : ''} />
        <span class="slider"></span>
      </label>
    </div>
  `;
}

function renderFastActionControls(
  fastOut: FastActionOutputState | null | undefined,
  esc: (s: string) => string,
  fmtTime: (ms: number) => string
): string {
  const running = Boolean(fastOut?.running);
  const benchOpen = fastOut?.action === 'benchmark' && !running;
  const recent = fastOut?.recent ?? 10;
  const benchLabel =
    running && fastOut?.action === 'benchmark'
      ? `正在分析近 ${recent} 会话...`
      : benchOpen
        ? '关闭提速基准'
        : '运行提速基准（近 10 会话）';
  const disabledAttr = running ? ' disabled' : '';

  return `
        <div class="fast-action-bar">
          <button type="button" id="fast-check-update-btn" class="btn"${disabledAttr}>检查上游更新</button>
          <button type="button" id="fast-sync-upstream-btn" class="btn is-primary"${disabledAttr}>一键同步上游</button>
          <button type="button" id="fast-benchmark-btn" class="btn${benchOpen ? ' is-active' : ''}" aria-controls="fast-action-panel" aria-expanded="${benchOpen ? 'true' : 'false'}"${disabledAttr}>${benchLabel}</button>
        </div>
        <section id="fast-action-panel" class="fast-action-panel"${fastOut ? '' : ' hidden'} aria-labelledby="fast-action-title">
          ${renderFastActionPanelContent(fastOut, esc, fmtTime)}
        </section>`;
}

export function renderSettingsView(ctx: SettingsRenderCtx): string {
  const { data, sectionFilter, titlePromptDraft, esc, fmtTime, uiText } = ctx;
  const s = data.settings;
  const at = s.autoTitle;
  const fs = s.fastSuite;
  const loc = s.localization;
  const d = s.layer2Cdp;

  const resolvedTitleModel = resolveCliModelAndEffort(at.model, at.effort);
  const presetHit = AUTO_TITLE_MODEL_PRESETS.some((p) => p.id === at.model);
  const supportedEfforts = resolvedTitleModel.preset?.supportedEfforts ?? ['low', 'medium', 'high', 'xhigh'];
  const currentPromptDraft = titlePromptDraft !== null ? titlePromptDraft : at.customPrompt;
  const usingCustomRule = currentPromptDraft.trim().length > 0;
  const titleUsage = data.autoTitleUsage;

  const mascotModelVal = (d.mascotModel || 'auto').trim() || 'auto';
  const mascotEffortVal = d.mascotEffort || 'low';
  const mascotIsAuto = mascotModelVal.toLowerCase() === 'auto';
  const mascotPresetHit = mascotIsAuto || AUTO_TITLE_MODEL_PRESETS.some((p) => p.id === mascotModelVal);
  const resolvedMascotModel = resolveCliModelAndEffort(
    mascotIsAuto ? 'gemini-3.8-flash' : mascotModelVal,
    mascotEffortVal
  );
  const mascotSupportedEfforts = resolvedMascotModel.preset?.supportedEfforts ?? ['low', 'medium', 'high', 'xhigh'];

  const up = data.agyFastUpstream;
  const upBadgeCls = up?.installed ? 'available' : 'low';
  const upBadgeTxt = up?.installed ? `${up.version}${up.commit ? ` (${up.commit.slice(0, 7)})` : ''}` : '未同步';
  const syncedTimeTxt = up?.syncedAtMs ? fmtTime(up.syncedAtMs) : '尚未同步';

  const locInfo: LocalizationOverviewInfo = data.localizationInfo ?? {
    localesDir: `${data.dataDir}/locales`,
    available: BUILTIN_LOCALE_PACKS.map((p) => ({
      code: p.code,
      name: p.name,
      nativeName: p.nativeName,
      source: 'builtin' as const,
      exactCount: Object.keys(p.exact).length,
      patternCount: p.patterns.length
    })),
    reservedFuture: [...RESERVED_FUTURE_LOCALES]
  };
  const activeLocaleItem = locInfo.available.find((item) => item.code.toLowerCase() === loc.locale.toLowerCase());
  const activeLocaleDisplay = activeLocaleItem ? `${activeLocaleItem.nativeName} (${activeLocaleItem.code})` : loc.locale;

  const show = (id: Exclude<SettingsSectionId, 'all'>) => sectionFilter === 'all' || sectionFilter === id;

  const isFullPreset = s.appearance.motionLevel === 'full' && s.appearance.vialAnimation && d.mascot;
  const isFocusPreset = s.appearance.motionLevel === 'subtle' && !d.mascot;
  const isEcoPreset = s.appearance.motionLevel === 'off' && !s.appearance.vialAnimation && !d.mascot;

  const navItems: Array<{ id: SettingsSectionId; label: string }> = [
    { id: 'all', label: '全部分组' },
    { id: 'locale', label: '界面语言' },
    { id: 'appearance', label: '主题与动效' },
    { id: 'desktop', label: '桌面增强与宠物' },
    { id: 'autotitle', label: '会话自动命名' },
    { id: 'fast', label: '代码加速套件' },
    { id: 'core', label: '监控与数据' },
    { id: 'diagnostics', label: uiText('tab.hooks', undefined, '运行诊断') }
  ];

  return `
    <!-- 顶部场景一键预设 -->
    <div class="preset-strip">
      <button type="button" class="preset-card settings-preset-btn ${isFullPreset ? 'is-active' : ''}" data-preset="full">
        <div class="preset-card-title">${renderSecIcon('preset-full', 14)}<span>全效光影模式</span></div>
        <div class="card-meta">灵动主题光效 + 物理水瓶动效 + 桌面宠物伴侣全开</div>
      </button>
      <button type="button" class="preset-card settings-preset-btn ${isFocusPreset ? 'is-active' : ''}" data-preset="focus">
        <div class="preset-card-title">${renderSecIcon('preset-focus', 14)}<span>专注编码模式</span></div>
        <div class="card-meta">克制轻动效 + 紧凑布局 + 隐藏桌面宠物，零视觉干扰</div>
      </button>
      <button type="button" class="preset-card settings-preset-btn ${isEcoPreset ? 'is-active' : ''}" data-preset="eco">
        <div class="preset-card-title">${renderSecIcon('preset-eco', 14)}<span>极简省电模式</span></div>
        <div class="card-meta">全面关闭动效与宠物动画，极低 CPU/GPU 占用</div>
      </button>
    </div>

    <!-- 分组筛选导航 -->
    <div class="settings-nav">
      ${navItems
        .map(
          (n) =>
            `<button type="button" class="settings-nav-pill ${sectionFilter === n.id ? 'is-active' : ''}" data-settings-sec="${n.id}">${esc(n.label)}</button>`
        )
        .join('')}
    </div>

    ${
      show('locale')
        ? `
      <div class="card">
        <div class="card-head">
          <div class="card-title">${renderSecIcon('locale')}<span>${esc(uiText('settings.i18n.title'))}</span></div>
          <span class="badge ${loc.enabled ? 'available' : 'unknown'}">${loc.enabled ? esc(activeLocaleDisplay) : '已关闭'}</span>
        </div>
        ${
          !d.enabled
            ? `<div class="card-meta" style="margin-bottom:8px;color:var(--p-badge-warn-text);">提示：插件面板语言已实时生效；如需同时翻译 Antigravity 主界面与系统设置项，请开启下方「桌面视觉与交互增强」。</div>`
            : `<div class="card-meta" style="margin-bottom:8px;">已连接桌面主界面：切换简体中文 / 繁體中文 / English 或关闭开关后，主界面与系统设置项将实时切换或 100% 还原原版英文。</div>`
        }
        ${renderSwitchRow('localization.enabled', uiText('settings.i18n.enabled'), uiText('settings.i18n.enabled.desc'), loc.enabled, esc)}
        ${renderSwitchRow('localization.translateHostUi', uiText('settings.i18n.hostUi'), uiText('settings.i18n.hostUi.desc'), loc.translateHostUi, esc)}
        ${renderSwitchRow('localization.translatePluginUi', uiText('settings.i18n.pluginUi'), uiText('settings.i18n.pluginUi.desc'), loc.translatePluginUi, esc)}

        <div class="toggle-row">
          <div>
            <div style="font-weight:600;font-size:12.5px;">${esc(uiText('settings.i18n.lang'))}</div>
            <div class="card-meta">${esc(uiText('settings.i18n.lang.desc'))}</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
            ${locInfo.available
              .map((item) => {
                const isSelected = loc.locale.toLowerCase() === item.code.toLowerCase();
                const metaTip = `${item.name} (${item.code}) · ${item.exactCount} 条词条 / ${item.patternCount} 条模板`;
                const customTag = item.source === 'custom' ? ' · 扩展' : '';
                return `<button type="button" class="btn i18n-locale-btn ${isSelected ? 'is-primary' : ''}" data-locale="${esc(item.code)}" title="${esc(metaTip)}">${esc(item.nativeName)} <span class="mono" style="opacity:.75;font-size:10.5px;">${esc(item.code)}${customTag}</span></button>`;
              })
              .join('')}
          </div>
        </div>

        <div style="padding-top:10px;">
          <div style="font-weight:600;font-size:12.5px;margin-bottom:4px;">${esc(uiText('settings.i18n.future'))}</div>
          <div class="card-meta" style="margin-bottom:8px;">
            扩展语言目录：<span class="mono">${esc(locInfo.localesDir)}</span> · 放入 <span class="mono">&lt;语言代码&gt;.json</span>（如 <span class="mono">ja.json</span>）即可扩展新语言。
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:9px;">
            ${locInfo.reservedFuture
              .map(
                (slot) =>
                  `<span class="badge unknown" title="预留语言扩展槽：放入 ${esc(slot.code)}.json 即可启用">${esc(slot.nativeName)} (${esc(slot.code)})</span>`
              )
              .join('')}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="i18n-export-template-btn" class="btn">${esc(uiText('settings.i18n.exportBtn'))}</button>
            <button type="button" id="i18n-rescan-btn" class="btn">重新扫描扩展语言包</button>
          </div>
          <div id="i18n-action-out" class="card-meta mono" style="margin-top:6px;white-space:pre-wrap;"></div>
        </div>
      </div>
    `
        : ''
    }

    ${
      show('appearance')
        ? `
      <div class="card">
        <div class="card-head">
          <div class="card-title">${renderSecIcon('appearance')}<span>${esc(uiText('settings.appearance.title'))}</span></div>
          <span class="card-meta">修改后即时生效并自动保存</span>
        </div>

        <div style="font-weight:600;font-size:12.5px;margin-bottom:2px;">${esc(uiText('settings.appearance.theme'))}</div>
        <div class="card-meta" style="margin-bottom:8px;">${esc(uiText('settings.appearance.theme.desc'))}</div>
        <div class="theme-group-label">精选浅色主题（5 套 · 护眼低眩光）</div>
        <div class="theme-cards">
          ${LIGHT_THEME_SPECS.map((t) => renderThemeCard(t, s.appearance.theme, esc)).join('')}
        </div>
        <div class="theme-group-label" style="margin-top:4px;">深邃暗色与自适应（5 套）</div>
        <div class="theme-cards">
          ${DARK_AND_AUTO_THEME_SPECS.map((t) => renderThemeCard(t, s.appearance.theme, esc)).join('')}
        </div>

        <div class="toggle-row">
          <div>
            <div style="font-weight:600;font-size:12.5px;">主题强调色</div>
            <div class="card-meta">调整按钮高亮、开关轨道与进度条的主视觉色系</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${ACCENT_SPECS.map(
              (a) =>
                `<button type="button" class="btn accent-pick-btn ${s.appearance.accentPreset === a.id ? 'is-primary' : ''}" data-accent="${a.id}"><span style="width:9px;height:9px;border-radius:50%;background:${a.dot};display:inline-block;"></span>${esc(a.label)}</button>`
            ).join('')}
          </div>
        </div>

        <div class="toggle-row">
          <div>
            <div style="font-weight:600;font-size:12.5px;">全局动效强度</div>
            <div class="card-meta">控制极光背景、水瓶波动与界面微交互动效，失焦自动进入零功耗静止态</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${MOTION_SPECS.map(
              (m) =>
                `<button type="button" class="btn motion-pick-btn ${s.appearance.motionLevel === m.id ? 'is-primary' : ''}" data-motion="${m.id}">${esc(m.label)}</button>`
            ).join('')}
          </div>
        </div>

        ${renderSwitchRow('appearance.vialAnimation', '水瓶与沙漏物理流体特效', '开启液面涟漪、微气泡上浮、流沙脉冲与鼠标互动动画', s.appearance.vialAnimation, esc)}
        ${renderSwitchRow('appearance.compactDensity', '紧凑排版密度', '收窄留白与卡片间距，在窄屏或分屏下展示更多信息', s.appearance.compactDensity, esc)}
      </div>
    `
        : ''
    }

    ${
      show('desktop')
        ? `
      <div class="card">
        <div class="card-head">
          <div class="card-title">${renderSecIcon('desktop')}<span>桌面体验增强与宠物伴侣</span></div>
          <span class="badge ${d.enabled ? 'available' : 'unknown'}">${d.enabled ? '已开启' : '已关闭'}</span>
        </div>

        ${renderSwitchRow('layer2Cdp.enabled', '开启桌面体验增强', '连接当前 Antigravity 窗口，启用皮肤主题、对话框监控胶囊、任务进度、宠物伴侣与全局翻译', d.enabled, esc)}
        ${renderSwitchRow('layer2Cdp.autoRelaunchCdp', '未带调试端口时自动温和重启（免独立启动器）', '直接打开原版 Antigravity 且未携带 --remote-debugging-port 时，自动温和重启并开启桥接端口（不生成额外 App，内置防死循环保护）', d.autoRelaunchCdp, esc)}
        ${renderSwitchRow('layer2Cdp.theme', '全客户端光学换肤与鼠标棱镜特效', '将所选 10 套深浅主题同步到整个 Antigravity 客户端（侧栏/画布/输入框/代码块），并启用近场卡片边框扫光、微光学点阵、点击波纹与底边地平线流光（绝不破坏原生菜单定位）', d.theme, esc)}
        ${renderSwitchRow('layer2Cdp.vial', '对话框内嵌统计胶囊与三大分析弹框', '在输入框旁实时显示上下文占用、流式速度与会话总计，点击弹出可视化详单', d.vial, esc)}
        ${renderSwitchRow('layer2Cdp.taskProgress', '对话统计栏实时任务进度胶囊', '自动跟踪任务步骤清单、当前阶段、工具执行轨迹与实时跳秒计时', d.taskProgress, esc)}
        ${renderSwitchRow('layer2Cdp.effortSlider', '长按模型按钮呼出元素实验台', '长按模型切换按钮弹出 118 格周期表，支持自由切换模型与思考等级', d.effortSlider, esc)}
        ${renderSwitchRow('layer2Cdp.contextMenuBtw', '对话列表与内容双区右键增强菜单', '左侧对话列表右键支持重命名/AI 起名/自动标题锁/复制与归档；右侧内容区支持文件打开方式与目录定位、代码块折叠引用、划词 /btw 追问与一键压缩（按 Shift+右键打开原生菜单）', d.contextMenuBtw, esc)}
        ${renderSwitchRow('layer2Cdp.unreadBadge', '后台任务完成窗口标题提醒', '窗口处于后台且本轮任务完成时，在窗口标题前置 (N) 提示，切回即清零', d.unreadBadge, esc)}
        ${renderSwitchRow('layer2Cdp.codeFold', '超长代码块一键折叠按钮', '自动为超过 36 行的代码块顶栏附带便捷展开/折叠切换按钮', d.codeFold, esc)}

        <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--p-border);">
          ${renderSwitchRow('layer2Cdp.mascot', '启用桌面光学宠物伴侣（Prism Mascot）', '停靠于输入框上沿，响应思考/完成庆祝/低额度预警/昼夜入睡；支持多宠接力抛球、右键投喂消气与拖拽弹跳', d.mascot, esc)}

          ${(() => {
            const roster: MascotSpecies[] =
              Array.isArray(d.mascotRoster) && d.mascotRoster.length > 0 ? d.mascotRoster.slice(0, 3) : [d.mascotSpecies];
            const atLimit = roster.length >= 3;
            return `
              <div class="mascot-roster-head">
                <div>
                  <div style="font-weight:600;font-size:12.5px;display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                    <span>选择出战宠物（最多 3 只）</span>
                    <span class="badge ${atLimit ? 'low' : 'available'}" style="font-size:10px;padding:1px 7px;">已选 ${roster.length} / 3</span>
                  </div>
                  <div class="card-meta" style="margin-top:2px;">点击卡片勾选或取消；第 1 只为主宠，第 2–3 只为同台互动伙伴（至少保留 1 只）</div>
                </div>
              </div>
              <div class="mascot-limit-hint" data-mascot-hint aria-live="polite"></div>
              <div class="mascot-cards" role="group" aria-label="选择出战宠物（最多 3 只）">
                ${MASCOT_SPECS.map((m) => {
                  const idx = roster.indexOf(m.id);
                  const active = idx >= 0;
                  const limited = !active && atLimit;
                  const roleTag = idx === 0 ? '1 主宠' : idx > 0 ? `${idx + 1} 伙伴` : '';
                  return `
                    <button
                      type="button"
                      class="mascot-card mascot-pick-btn ${active ? 'is-active' : ''} ${limited ? 'is-limit' : ''}"
                      data-species="${m.id}"
                      aria-pressed="${active ? 'true' : 'false'}"
                      title="${limited ? '最多同时选择 3 只宠物，请先取消一只已选宠物' : active ? '点击取消出战' : '点击加入出战阵容'}"
                    >
                      ${roleTag ? `<span class="mascot-order-badge ${idx === 0 ? 'is-lead' : ''}">${roleTag}</span>` : ''}
                      <div class="mascot-card-ico" style="--pet-swatch:${m.swatch};">${renderSecIcon(m.iconName, 16)}</div>
                      <div style="font-weight:650;font-size:12.5px;">${esc(m.name)}</div>
                      <div class="card-meta" style="font-size:11px;">${esc(m.desc)}</div>
                    </button>
                  `;
                }).join('')}
              </div>
            `;
          })()}

          <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--p-border);">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
              <div style="font-weight:600;font-size:12.5px;">宠物伴侣默认模型</div>
              <span class="badge available mono" style="font-size:10.5px;">
                ${mascotIsAuto ? `自动 · ${esc(resolvedMascotModel.cliModel)}` : esc(resolvedMascotModel.cliModel)}
              </span>
            </div>
            <div class="card-meta" style="margin-bottom:8px;">
              控制宠物快聊、进度汇总与今日快报所使用的模型；修改后即时保存并同步显示到宠物快聊弹框。
            </div>

            <div class="toggle-row">
              <div>
                <div style="font-weight:600;font-size:12.5px;">对话模型</div>
                <div class="card-meta">默认自动优选最低成本轻量模型，也可固定为指定模型或填写自定义 ID</div>
              </div>
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end;">
                <select id="mascot-model-select" class="select">
                  <option value="auto" ${mascotIsAuto ? 'selected' : ''}>自动优选轻量模型 · 默认 Gemini 3.8 Flash</option>
                  ${AUTO_TITLE_MODEL_PRESETS.map(
                    (p) =>
                      `<option value="${esc(p.id)}" ${!mascotIsAuto && mascotModelVal === p.id ? 'selected' : ''}>${esc(p.label)} · ${esc(p.desc)}</option>`
                  ).join('')}
                  <option value="__custom__" ${!mascotPresetHit ? 'selected' : ''}>自定义模型 ID…</option>
                </select>
                <input
                  id="mascot-model-custom"
                  class="input mono"
                  style="width:170px;padding:5px 8px;font-size:11.5px;${mascotPresetHit ? 'display:none;' : ''}"
                  placeholder="例如 gemini-3.8-flash"
                  value="${esc(!mascotPresetHit ? mascotModelVal : '')}"
                />
                <button type="button" id="mascot-model-save" class="btn" style="${mascotPresetHit ? 'display:none;' : ''}">应用</button>
              </div>
            </div>

            <div class="toggle-row">
              <div>
                <div style="font-weight:600;font-size:12.5px;">思考等级（Reasoning Effort）</div>
                <div class="card-meta">推荐使用 Low 以获得最快响应；虚线档位表示当前模型不支持并会自动对齐</div>
              </div>
              <div style="display:flex;gap:6px;">
                ${AUTO_TITLE_EFFORT_SPECS.map((ef) => {
                  const supported = mascotSupportedEfforts.includes(ef.id);
                  const isActive = mascotEffortVal === ef.id;
                  return `<button type="button" class="btn mascot-effort-btn ${isActive ? 'is-primary' : ''} ${!supported ? 'is-dim' : ''}" data-mascot-effort="${ef.id}" title="${esc(ef.label)}">${ef.shortLabel}</button>`;
                }).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>
    `
        : ''
    }

    ${
      show('autotitle')
        ? `
      <div class="card">
        <div class="card-head">
          <div class="card-title">${renderSecIcon('autotitle')}<span>${esc(uiText('settings.autoTitle.title'))}</span></div>
          <div style="display:flex;gap:6px;align-items:center;">
            <span class="badge ${usingCustomRule ? 'low' : 'available'}">${usingCustomRule ? '自定义规则' : '默认规则'}</span>
            <span class="badge ${at.enabled ? 'available' : 'unknown'}">${at.enabled ? '已开启' : '已关闭'}</span>
          </div>
        </div>
        <div class="card-meta mono" style="margin-bottom:8px;">
          当前模型：<strong>${esc(resolvedTitleModel.cliModel)}</strong>（思考强度：${esc(resolvedTitleModel.effectiveEffort)}）${titleUsage ? ` · 累计 ${titleUsage.totalCalls} 次（改名 ${titleUsage.renamedCount} / 保持 ${titleUsage.keptCount} / 异常 ${titleUsage.errorCount}）` : ''}
        </div>

        ${renderSwitchRow('autoTitle.enabled', '开启对话结束自动命名', '每轮对话结束后在后台自动提炼精准标题，不阻塞当前操作', at.enabled, esc)}
        ${renderSwitchRow('autoTitle.respectManualRename', '手动改名自动锁定保护', '检测到你手动编辑过会话标题时，自动锁定该会话避免覆盖', at.respectManualRename, esc)}
        ${renderSwitchRow('autoTitle.avoidSiblingDuplicate', '同项目标题自动去重', '参考同项目现有会话标题，发生碰撞时自动区分', at.avoidSiblingDuplicate, esc)}

        <div class="toggle-row">
          <div>
            <div style="font-weight:600;font-size:12.5px;">命名模型</div>
            <div class="card-meta">复用当前官方登录凭据，可任选预设模型或填写新模型 ID</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end;">
            <select id="auto-title-model-select" class="select">
              ${AUTO_TITLE_MODEL_PRESETS.map(
                (p) =>
                  `<option value="${esc(p.id)}" ${at.model === p.id ? 'selected' : ''}>${esc(p.label)} · ${esc(p.desc)}</option>`
              ).join('')}
              <option value="__custom__" ${!presetHit ? 'selected' : ''}>自定义模型 ID…</option>
            </select>
            <input
              id="auto-title-model-custom"
              class="input mono"
              style="width:170px;padding:5px 8px;font-size:11.5px;${presetHit ? 'display:none;' : ''}"
              placeholder="例如 gemini-4-neon"
              value="${esc(!presetHit ? at.model : '')}"
            />
            <button type="button" id="auto-title-model-save" class="btn" style="${presetHit ? 'display:none;' : ''}">应用</button>
          </div>
        </div>

        <div class="toggle-row">
          <div>
            <div style="font-weight:600;font-size:12.5px;">思考等级（Reasoning Effort）</div>
            <div class="card-meta">虚线档位表示当前模型不支持，将自动对齐至相近可用档位</div>
          </div>
          <div style="display:flex;gap:6px;">
            ${AUTO_TITLE_EFFORT_SPECS.map((ef) => {
              const supported = supportedEfforts.includes(ef.id);
              const isActive = at.effort === ef.id;
              return `<button type="button" class="btn auto-title-effort-btn ${isActive ? 'is-primary' : ''} ${!supported ? 'is-dim' : ''}" data-effort="${ef.id}" title="${esc(ef.label)}">${ef.shortLabel}</button>`;
            }).join('')}
          </div>
        </div>

        <div style="padding-top:10px;">
          <div style="font-weight:600;font-size:12.5px;margin-bottom:3px;">自定义命名规则提示词（留空则使用默认规则）</div>
          <div class="card-meta" style="margin-bottom:7px;">填写自定义规则时将优先按你的规范命名；清空保存即恢复内置默认格式（emoji 对象｜目标）</div>
          <textarea
            id="auto-title-prompt-input"
            class="textarea"
            placeholder="留空即使用内置默认规则（<类别emoji> <核心对象>｜<持续目标>）。&#10;例如：&#10;1. 统一输出格式为：[模块名] 一句话动作目标，不超过 20 字&#10;2. 全部使用简体中文，不使用 emoji"
          >${esc(currentPromptDraft)}</textarea>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
            <button type="button" id="auto-title-prompt-save" class="btn is-primary">保存规则</button>
            <button type="button" id="auto-title-prompt-load-default" class="btn">载入默认模板</button>
            <button type="button" id="auto-title-prompt-clear" class="btn">清空恢复默认</button>
            ${
              data.activeSession
                ? `<button type="button" id="auto-title-settings-preview" class="btn" data-cid="${esc(data.activeSession.conversationId)}">预览当前会话</button>
                   <button type="button" id="auto-title-settings-apply" class="btn" data-cid="${esc(data.activeSession.conversationId)}">立即应用标题</button>`
                : ''
            }
          </div>
          <div id="auto-title-settings-out" class="card-meta mono" style="margin-top:8px;white-space:pre-wrap;"></div>
        </div>
      </div>
    `
        : ''
    }

    ${
      show('fast')
        ? `
      <div class="card">
        <div class="card-head">
          <div class="card-title">${renderSecIcon('fast')}<span>${esc(uiText('settings.fastSuite.title'))}</span></div>
          <span class="badge ${upBadgeCls}">${esc(upBadgeTxt)}</span>
        </div>
        <div class="card-meta" style="margin-bottom:8px;">
          上游版本：<span class="mono">${esc(upBadgeTxt)}</span> · 上次手动同步：${esc(syncedTimeTxt)}（仅手动触发，绝不后台静默更新）
        </div>
${renderFastActionControls(ctx.fastActionOutput, esc, fmtTime)}

        ${renderSwitchRow('fastSuite.enabled', '启用 agy-fast 全部加速工具', '开启后自动接管批量检索、原子多文件编辑、代码大纲与并发校验', fs.enabled, esc)}
        ${renderSwitchRow('fastSuite.sessionSnapshot', '新会话启动快照注入', '会话启动自动注入项目 Git 与目录摘要，减少重复查探轮次', fs.sessionSnapshot, esc)}
        ${renderSwitchRow('fastSuite.tools.batchSearch', 'batch_search 并发混合检索', '单次并发最多 20 条文本、正则、路径与只读 Git 查询', fs.tools.batchSearch, esc)}
        ${renderSwitchRow('fastSuite.tools.applyEdits', 'apply_edits 多文件原子编辑', '支持单次最多 50 文件编辑、容错提交与内联构建验证', fs.tools.applyEdits, esc)}
        ${renderSwitchRow('fastSuite.tools.quickOutline', 'quick_outline 多语言符号大纲', '批量提取 15 种语言函数/类行号范围，减少大文件盲读', fs.tools.quickOutline, esc)}
        ${renderSwitchRow('fastSuite.tools.readSlices', 'read_slices 精准行段切片', '组合大纲与精确行区间读取，严格控制上下文体积', fs.tools.readSlices, esc)}
        ${renderSwitchRow('fastSuite.tools.runChecks', 'run_checks 并发构建测试器', '并发执行多条校验命令并智能折叠冗长日志', fs.tools.runChecks, esc)}

        <div class="toggle-row">
          <div>
            <div style="font-weight:600;font-size:12.5px;">工具加载模式</div>
            <div class="card-meta">急加载省去首轮读取接口定义耗时；切换后重载窗口生效</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn fast-opt-btn ${fs.toolLoading === 'eager' ? 'is-primary' : ''}" data-fast-opt="toolLoading" data-val="eager">急加载</button>
            <button type="button" class="btn fast-opt-btn ${fs.toolLoading === 'lazy' ? 'is-primary' : ''}" data-fast-opt="toolLoading" data-val="lazy">按需懒加载</button>
          </div>
        </div>

        <div class="toggle-row">
          <div>
            <div style="font-weight:600;font-size:12.5px;">编辑参数兼容模式</div>
            <div class="card-meta">默认自动适配；遇到旧客户端参数解析问题时可切换为字符串模式</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn fast-opt-btn ${fs.editsFormat === 'auto' ? 'is-primary' : ''}" data-fast-opt="editsFormat" data-val="auto">自动</button>
            <button type="button" class="btn fast-opt-btn ${fs.editsFormat === 'array' ? 'is-primary' : ''}" data-fast-opt="editsFormat" data-val="array">数组</button>
            <button type="button" class="btn fast-opt-btn ${fs.editsFormat === 'string' ? 'is-primary' : ''}" data-fast-opt="editsFormat" data-val="string">字符串</button>
          </div>
        </div>

        <div class="toggle-row">
          <div>
            <div style="font-weight:600;font-size:12.5px;">上游更新渠道</div>
            <div class="card-meta">推荐使用稳定发布标签；亦可命令行执行 npm run sync:agy-fast</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn fast-opt-btn ${fs.upstreamChannel === 'release' ? 'is-primary' : ''}" data-fast-opt="upstreamChannel" data-val="release">稳定版本</button>
            <button type="button" class="btn fast-opt-btn ${fs.upstreamChannel === 'main' ? 'is-primary' : ''}" data-fast-opt="upstreamChannel" data-val="main">开发主干</button>
          </div>
        </div>
      </div>
    `
        : ''
    }

    ${
      show('core')
        ? `
      <div class="card">
        <div class="card-head">
          <div class="card-title">${renderSecIcon('core')}<span>核心监控与数据模块</span></div>
          <span class="card-meta">本地只读分析，保护隐私安全</span>
        </div>
        ${renderSwitchRow('modules.quotaMonitor', '实时模型额度监控', '持续跟踪 5 小时与 7 天双窗口额度余量与重置倒计时', s.modules.quotaMonitor, esc)}
        ${renderSwitchRow('modules.usageDashboard', '全局用量总览与热力图', '聚合桌面与命令行历史记录，生成 53 周热力图与费用参考', s.modules.usageDashboard, esc)}
        ${renderSwitchRow('modules.compactRehydrate', '上下文压缩后自动续接', '长对话触发压缩后自动恢复核心脉络与未完成上下文', s.modules.compactRehydrate, esc)}

        <div class="toggle-row">
          <div>
            <div style="font-weight:600;font-size:12.5px;">低额度预警阈值</div>
            <div class="card-meta">剩余配额低于此百分比时高亮提示并触发桌面宠物能量告警</div>
          </div>
          <div style="display:flex;gap:6px;">
            ${[10, 20, 30, 40]
              .map(
                (pct) =>
                  `<button type="button" class="btn quota-threshold-btn ${s.quota.lowThresholdPercent === pct ? 'is-primary' : ''}" data-threshold="${pct}">${pct}%</button>`
              )
              .join('')}
          </div>
        </div>
      </div>
    `
        : ''
    }

    ${
      show('diagnostics')
        ? (() => {
            const audits = data.hookAudits ?? [];
            const l2 = data.layer2Status;
            const allPassed = data.complianceChecks.every((c) => c.passed);
            const l2BadgeCls =
              l2?.state === 'connected'
                ? 'available'
                : l2?.state === 'error'
                  ? 'error'
                  : l2?.enabled
                    ? 'low'
                    : 'unknown';
            const l2BadgeText =
              l2?.state === 'connected'
                ? '已连接'
                : l2?.state === 'relaunching'
                  ? '自动重启中'
                  : l2?.state === 'error'
                    ? '自动重启已暂停'
                    : l2?.enabled
                      ? '等待连接'
                      : '未开启';

            return `
      <div class="grid-2">
        <div class="card">
          <div class="card-head">
            <div class="card-title">${renderSecIcon('diagnostics')}<span>安全与合规自检</span></div>
            <span class="badge ${allPassed ? 'available' : 'low'}">${allPassed ? '全部通过' : '需关注'}</span>
          </div>
          ${data.complianceChecks
            .map(
              (c) => `
            <div class="check-item">
              <div class="check-dot ${c.passed ? '' : 'fail'}"></div>
              <div>
                <div style="font-weight:600;font-size:12.5px;">${esc(c.label)}</div>
                <div class="card-meta">${esc(c.detail)}</div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>

        <div class="card">
          <div class="card-head">
            <div class="card-title">${renderSecIcon('desktop')}<span>桌面体验增强连接状态</span></div>
            <span class="badge ${l2BadgeCls}">${l2BadgeText}</span>
          </div>
          <div class="card-meta" style="margin-bottom:10px;">${esc(l2?.message || '可在上方「桌面增强与宠物」分组中开启桌面体验增强')}</div>
          ${
            l2?.enabled && l2.state !== 'connected'
              ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px;">
                   <button type="button" id="l2-relaunch-btn" class="btn is-primary">立即温和重启并开启桥接</button>
                   <span id="l2-relaunch-out" class="card-meta"></span>
                 </div>`
              : ''
          }
          <div class="kpi-tile" style="margin-bottom:10px;">
            <div class="kpi-label">直接打开原版 Antigravity 即可自动接管（备用手动命令）</div>
            <div class="mono" style="font-size:11px;margin-top:4px;word-break:break-all;">${esc(l2?.launchCommand || '')}</div>
          </div>
          <div class="card-meta mono">版本 v${esc(data.pluginVersion)} · 配置与缓存路径：${esc(data.dataDir)}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div class="card-title">${renderSecIcon('core')}<span>自动化任务执行日志（最近 ${audits.length} 条）</span></div>
          ${sectionFilter === 'diagnostics' ? '<button type="button" class="btn is-sm settings-sec-jump-btn" data-settings-sec="all">查看全部设置 →</button>' : ''}
        </div>
        ${
          audits.length > 0
            ? `<div style="overflow-x:auto;">
                <table class="data-table">
                  <thead><tr><th>时间</th><th>类型</th><th>状态</th><th>摘要</th></tr></thead>
                  <tbody>
                    ${audits
                      .slice(0, 20)
                      .map(
                        (a) => `
                      <tr>
                        <td class="mono">${fmtTime(a.tsMs)}</td>
                        <td class="mono">${esc(a.hook)}</td>
                        <td><span class="badge ${a.status === 'applied' ? 'available' : a.status === 'error' ? 'error' : 'low'}">${esc(a.status)}</span></td>
                        <td>${esc(a.summary)}</td>
                      </tr>
                    `
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>`
            : '<div class="empty-hint">暂无自动化执行记录</div>'
        }
      </div>
    `;
          })()
        : ''
    }
  `;
}
