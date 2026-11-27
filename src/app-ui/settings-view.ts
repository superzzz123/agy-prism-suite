// 偏好设置页：顶部 3 档一键场景预设 + 6 个清晰分组卡片 + 高辨识度开/关控件（零内部工程术语）

import {
  AUTO_TITLE_EFFORT_SPECS,
  AUTO_TITLE_MODEL_PRESETS,
  resolveCliModelAndEffort
} from '../shared/auto-title-presets.js';
import { BUILTIN_LOCALE_PACKS, RESERVED_FUTURE_LOCALES } from '../i18n/registry.js';
import type {
  LocalizationOverviewInfo,
  MascotSpecies,
  OverviewPayload,
  PrismAccentPreset,
  PrismMotionLevel,
  PrismThemeMode
} from '../shared/types.js';

export type SettingsSectionId = 'all' | 'locale' | 'appearance' | 'desktop' | 'autotitle' | 'fast' | 'core';

interface SettingsRenderCtx {
  data: OverviewPayload;
  sectionFilter: SettingsSectionId;
  titlePromptDraft: string | null;
  esc: (s: string) => string;
  fmtTime: (ms: number) => string;
  uiText: (key: string, params?: Record<string, string | number>, fallback?: string) => string;
}

const THEME_SPECS: Array<{
  id: PrismThemeMode;
  name: string;
  desc: string;
  swatch: string;
}> = [
  {
    id: 'obsidian',
    name: '星蚀曜石',
    desc: '冷石墨旗舰暗色',
    swatch: 'linear-gradient(135deg,#0b0d12 0%,#1a1e28 55%,#2dd4bf 100%)'
  },
  {
    id: 'pine',
    name: '松烟墨韵',
    desc: '低蓝光暖炭护眼',
    swatch: 'linear-gradient(135deg,#11100e 0%,#26211a 55%,#f59e0b 100%)'
  },
  {
    id: 'aurora',
    name: '极光幻境',
    desc: '深蓝夜幕流动光带',
    swatch: 'linear-gradient(135deg,#070b16 0%,#1e3a8a 48%,#38bdf8 78%,#a78bfa 100%)'
  },
  {
    id: 'crystal',
    name: '冰川琉璃',
    desc: '通透冷白轻盈浅色',
    swatch: 'linear-gradient(135deg,#f8fafc 0%,#e0f2fe 55%,#0d9488 100%)'
  },
  {
    id: 'host',
    name: '跟随系统',
    desc: '自适应当前主界面',
    swatch: 'linear-gradient(135deg,#0f172a 0%,#0f172a 50%,#f1f5f9 50%,#f1f5f9 100%)'
  }
];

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
  | 'mascot-prism'
  | 'mascot-fox'
  | 'mascot-owl'
  | 'mascot-slime';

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
    'mascot-prism':
      '<polygon points="12,3 20,18.5 4,18.5"/><path d="M12 3v15.5"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
    'mascot-fox':
      '<path d="M5 5l3.5 4.2h7L19 5l1 7.5L12 20 4 12.5 5 5z"/><circle cx="9.2" cy="12.6" r="1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="12.6" r="1" fill="currentColor" stroke="none"/>',
    'mascot-owl':
      '<path d="M6 6.5L8.8 9h6.4L18 6.5c1 2.2 1.2 4.8.6 7.2-.8 3.2-3.4 5.5-6.6 6.3-3.2-.8-5.8-3.1-6.6-6.3-.6-2.4-.4-5 .6-7.2z"/><circle cx="9.4" cy="12.2" r="1.6"/><circle cx="14.6" cy="12.2" r="1.6"/><path d="M11 15l1 1.3 1-1.3"/>',
    'mascot-slime':
      '<path d="M12 4.5c4.6 4.8 7 8 7 10.7a7 7 0 1 1-14 0c0-2.7 2.4-5.9 7-10.7z"/><circle cx="9.6" cy="14.6" r="1" fill="currentColor" stroke="none"/><circle cx="14.4" cy="14.6" r="1" fill="currentColor" stroke="none"/>'
  };
  return `<span class="sec-icon-badge" aria-hidden="true"><svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg></span>`;
}

const MASCOT_SPECS: Array<{ id: MascotSpecies; iconName: IconName; name: string; desc: string }> = [
  { id: 'prism-sprite', iconName: 'mascot-prism', name: '棱镜光灵', desc: '折射微光谱的悬浮小晶体' },
  { id: 'quantum-fox', iconName: 'mascot-fox', name: '量子星狐', desc: '尾带流光星尘的灵动小狐' },
  { id: 'astro-owl', iconName: 'mascot-owl', name: '星云猫头鹰', desc: '陪你熬夜写代码的守夜伙伴' },
  { id: 'crystal-slime', iconName: 'mascot-slime', name: '琉璃水滴灵', desc: 'Q 弹晃动的高光果冻精灵' }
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
    { id: 'core', label: '监控与数据' }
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
        <div class="card-meta" style="margin-bottom:6px;">${esc(uiText('settings.appearance.theme.desc'))}</div>
        <div class="theme-cards">
          ${THEME_SPECS.map(
            (t) => `
            <button type="button" class="theme-card theme-pick-btn ${s.appearance.theme === t.id ? 'is-active' : ''}" data-theme="${t.id}">
              <div class="theme-swatch" style="background:${t.swatch};"></div>
              <div style="font-weight:650;font-size:12.5px;">${esc(t.name)}</div>
              <div class="card-meta" style="font-size:11px;">${esc(t.desc)}</div>
            </button>
          `
          ).join('')}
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
        ${renderSwitchRow('layer2Cdp.theme', '全客户端光学换肤与鼠标棱镜特效', '将所选 5 套主题同步到整个 Antigravity 客户端（侧栏/画布/输入框/代码块），并启用近场卡片边框扫光、微光学点阵、点击波纹与底边地平线流光（绝不破坏原生菜单定位）', d.theme, esc)}
        ${renderSwitchRow('layer2Cdp.vial', '对话框内嵌统计胶囊与三大分析弹框', '在输入框旁实时显示上下文占用、流式速度与会话总计，点击弹出可视化详单', d.vial, esc)}
        ${renderSwitchRow('layer2Cdp.taskProgress', '对话统计栏实时任务进度胶囊', '自动跟踪任务步骤清单、当前阶段、工具执行轨迹与实时跳秒计时', d.taskProgress, esc)}
        ${renderSwitchRow('layer2Cdp.effortSlider', '长按模型按钮呼出元素实验台', '长按模型切换按钮弹出 118 格周期表，支持自由切换模型与思考等级', d.effortSlider, esc)}
        ${renderSwitchRow('layer2Cdp.contextMenuBtw', '对话列表与内容双区右键增强菜单', '左侧对话列表右键支持置顶/星标/重命名/AI 起名/归档；右侧内容区支持文件打开方式与目录定位、代码块折叠引用、划词 /btw 追问与一键压缩（按 Shift+右键打开原生菜单）', d.contextMenuBtw, esc)}
        ${renderSwitchRow('layer2Cdp.unreadBadge', '后台任务完成窗口标题提醒', '窗口处于后台且本轮任务完成时，在窗口标题前置 (N) 提示，切回即清零', d.unreadBadge, esc)}
        ${renderSwitchRow('layer2Cdp.codeFold', '超长代码块一键折叠按钮', '自动为超过 36 行的代码块顶栏附带便捷展开/折叠切换按钮', d.codeFold, esc)}

        <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--p-border);">
          ${renderSwitchRow('layer2Cdp.mascot', '启用桌面光学宠物伴侣（Prism Mascot）', '停靠于输入框上沿，响应思考/完成庆祝/低额度预警/昼夜入睡；支持连戳互动、右键投喂消气与拖拽弹跳', d.mascot, esc)}
          ${renderSwitchRow('layer2Cdp.mascotDuo', '双宠同台陪伴模式', '额外召唤一位小伙伴共同在舞台漫步互动（单宠模式更清爽）', d.mascotDuo, esc)}

          <div style="font-weight:600;font-size:12.5px;margin:8px 0 4px;">选择主角宠物</div>
          <div class="mascot-cards">
            ${MASCOT_SPECS.map(
              (m) => `
              <button type="button" class="mascot-card mascot-pick-btn ${d.mascotSpecies === m.id ? 'is-active' : ''}" data-species="${m.id}">
                <div style="margin-bottom:6px;">${renderSecIcon(m.iconName, 16)}</div>
                <div style="font-weight:650;font-size:12.5px;">${esc(m.name)}</div>
                <div class="card-meta" style="font-size:11px;">${esc(m.desc)}</div>
              </button>
            `
            ).join('')}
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
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <button type="button" id="fast-check-update-btn" class="btn">检查上游更新</button>
          <button type="button" id="fast-sync-upstream-btn" class="btn is-primary">一键同步上游</button>
          <button type="button" id="fast-benchmark-btn" class="btn">运行提速基准（近 10 会话）</button>
        </div>
        <div id="fast-action-out" class="card-meta mono" style="margin-bottom:8px;white-space:pre-wrap;max-height:180px;overflow:auto;"></div>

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
        ${renderSwitchRow('modules.sessionSearch', '跨会话全文检索与管理', '快速搜索所有历史提问、回复片段，支持置顶、星标、重命名与归档', s.modules.sessionSearch, esc)}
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
  `;
}
