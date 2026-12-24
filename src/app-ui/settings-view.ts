// 偏好设置中心：左侧分类导览 + 精简设置首页 + 二级分类设置页与关于页（对齐 ADG 批准设计）

import { renderPrismBrandSvg } from '../shared/brand-icon.js';
import {
  UUID_PROJECT_KEY_RE,
  normalizeUuidProjectKey,
  normalizeWorkspacePathKey,
  resolveCanonicalAliasFromMap
} from '../shared/path-key.js';
import {
  AUTO_TITLE_EFFORT_SPECS,
  AUTO_TITLE_MODEL_PRESETS,
  AUTO_TITLE_RULE_PRESETS,
  DEFAULT_AUTO_TITLE_RULE_PRESET_ID,
  getAutoTitleEffortLabel,
  getAutoTitleModelDesc,
  getAutoTitleRuleLocalized,
  getAutoTitleRulePreset,
  resolveCliModelAndEffort
} from '../shared/auto-title-presets.js';
import {
  PRISM_THEME_CATALOG as PRISM_THEME_SPECS,
  getPrismThemeDisplayDesc,
  getPrismThemeDisplayName,
  type PrismThemeCatalogSpec as PrismThemeSpec
} from '../shared/theme-catalog.js';
import {
  AURORA_COLOR_PRESETS,
  MAX_AURORA_CUSTOM_COLORS,
  MIN_AURORA_CUSTOM_COLORS,
  buildAuroraPreviewGradient,
  getAuroraColorPresetSpec,
  getAuroraPresetDesc,
  getAuroraPresetLabel,
  normalizeAuroraColorPreset,
  normalizeAuroraCustomColors,
  resolveAuroraHexColors
} from '../shared/aurora-presets.js';
import {
  PRISM_SCENE_PRESETS,
  getScenePresetShortLabel,
  getScenePresetSubtitle
} from '../shared/presets.js';
import { BUILTIN_APP_LOCALE_PACKS, RESERVED_FUTURE_LOCALES, tPlugin } from '../i18n/app-registry.js';
import { pickLocaleText, resolvePluginUiLocale } from '../i18n/locale-utils.js';
import type {
  AgyCliInstallResult,
  ConfigBackupMode,
  ConfigBackupSummary,
  LocalBackupFileEntry,
  LocalizationOverviewInfo,
  MascotSpecies,
  OverviewPayload,
  PlatformRuntimeDiagnostics,
  PluginUpdateApplyResult,
  PluginUpdateCheckResult,
  PrismAccentPreset,
  PrismAmbientIntensity,
  PrismAuroraColorPreset,
  PrismBubbleStyle,
  PrismCornerStyle,
  PrismMotionLevel,
  PrismWallpaperPreset,
  SessionTaxonomyStore,
  StorageAuditScanResult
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
  renderPsSelect,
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
  | 'backup'
  | 'about'
  | 'diagnostics'
  | 'all'
  | 'locale';

export type ActiveSettingsPage = 'home' | 'appearance' | 'desktop' | 'autotitle' | 'fast' | 'core' | 'backup' | 'about' | 'diagnostics';

export interface SettingsRenderCtx {
  data: OverviewPayload;
  sectionFilter: SettingsSectionId;
  settingsSearchQuery?: string;
  titlePromptDraft: string | null;
  fastActionOutput?: FastActionOutputState | null;
  settingsBackupTip?: string;
  lastExportedBackup?: {
    mode: ConfigBackupMode;
    fileName: string;
    savedPath?: string;
    json: string;
    summary: ConfigBackupSummary;
    strippedFields: string[];
  } | null;
  localBackups?: LocalBackupFileEntry[] | null;
  localBackupsLoading?: boolean;
  importRestoreSecrets?: boolean;
  importPasteDraft?: string;
  openDesktopDrawerId?: string | null;
  autoTitleTip?: string;
  notifTestTip?: string;
  webhookUrlDraft?: string | null;
  mascotModelDraft?: string | null;
  autoTitleModelDraft?: string | null;
  taxonomyStore?: SessionTaxonomyStore | null;
  taxonomyProjectLabels?: Record<string, string>;
  taxonomyProjectAliases?: Record<string, string>;
  taxonomyLoading?: boolean;
  taxonomyFoldersTip?: string;
  taxonomyRulesTip?: string;
  folderEditingId?: string | null;
  storageScan?: StorageAuditScanResult | null;
  storageScanning?: boolean;
  storageCleaning?: boolean;
  storageSelectedIds?: string[];
  storageConfirmOpen?: boolean;
  storageTip?: string;
  conflictDoctorLoading?: boolean;
  pluginUpdateCheck?: PluginUpdateCheckResult | null;
  pluginUpdateApply?: PluginUpdateApplyResult | null;
  pluginUpdateChecking?: boolean;
  pluginUpdateApplying?: boolean;
  pluginUpdateApplyingForce?: boolean;
  pluginUpdateForceConfirmOpen?: boolean;
  pluginUpdateTip?: string;
  repoUrlCopied?: boolean;
  agyCliInstalling?: boolean;
  agyCliChecking?: boolean;
  agyCliCmdCopied?: boolean;
  agyCliInstallResult?: AgyCliInstallResult | null;
  agyCliTip?: string;
  esc: (s: string) => string;
  fmtTime: (ms: number) => string;
  uiText: (key: string, params?: Record<string, string | number>, fallback?: string) => string;
}

const LIGHT_THEME_SPECS: readonly PrismThemeSpec[] = PRISM_THEME_SPECS.filter((t) => t.scheme === 'light');
const DARK_THEME_SPECS: readonly PrismThemeSpec[] = PRISM_THEME_SPECS.filter((t) => t.scheme === 'dark');
const AUTO_THEME_SPEC: PrismThemeSpec | undefined = PRISM_THEME_SPECS.find((t) => t.scheme === 'auto');

const ACCENT_SPECS: ReadonlyArray<{ id: PrismAccentPreset; label: string; dot: string; multi?: boolean }> = [
  { id: 'prism', label: '光学青', dot: '#2dd4bf' },
  { id: 'iris', label: '鸢尾紫', dot: '#8b5cf6' },
  { id: 'amber', label: '琥珀金', dot: '#f59e0b' },
  { id: 'cobalt', label: '钴海蓝', dot: '#3b82f6' },
  { id: 'mono', label: '银钛单色', dot: '#cbd5e1' },
  { id: 'model', label: '随模型', dot: '#38bdf8', multi: true }
];

const CORNER_SPECS: ReadonlyArray<{ id: PrismCornerStyle; label: string }> = [
  { id: 'sharp', label: '锐利' },
  { id: 'balanced', label: '均衡' },
  { id: 'soft', label: '柔和' }
];

const AMBIENT_SPECS: ReadonlyArray<{ id: PrismAmbientIntensity; label: string }> = [
  { id: 0, label: '0%' },
  { id: 35, label: '35%' },
  { id: 70, label: '70%' },
  { id: 100, label: '100%' }
];

const BUBBLE_SPECS: ReadonlyArray<{ id: PrismBubbleStyle; label: string }> = [
  { id: 'subtle', label: '轻烟熏' },
  { id: 'prism', label: '棱镜细边' },
  { id: 'aurora', label: '极光晕边' }
];

const WALLPAPER_SPECS: ReadonlyArray<{ id: PrismWallpaperPreset; label: string }> = [
  { id: 'none', label: '关闭' },
  { id: 'nebula', label: '星云' },
  { id: 'glacier', label: '冰川' },
  { id: 'ember', label: '琥珀' },
  { id: 'mist', label: '青雾' }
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
  { id: 'star-bunny', icon: 'rabbit', name: '星糖月兔', dot: '#ec4899' },
  { id: 'quad-star', icon: 'four-point-star', name: '四芒星灵', dot: '#60a5fa' }
];

const DESKTOP_SUBFEATURES: ReadonlyArray<{
  prop: 'autoRelaunchCdp' | 'theme' | 'vial' | 'taskProgress' | 'effortSlider' | 'contextMenuBtw' | 'unreadBadge' | 'codeFold' | 'compactLayout' | 'thoughtSummary' | 'composerAurora' | 'pointerFx' | 'nativeEffortBar' | 'modelHoldHint' | 'linkInterceptor' | 'turnStats';
  toggleKey: string;
}> = [
  { prop: 'autoRelaunchCdp', toggleKey: 'layer2Cdp.autoRelaunchCdp' },
  { prop: 'theme', toggleKey: 'layer2Cdp.theme' },
  { prop: 'vial', toggleKey: 'layer2Cdp.vial' },
  { prop: 'taskProgress', toggleKey: 'layer2Cdp.taskProgress' },
  { prop: 'effortSlider', toggleKey: 'layer2Cdp.effortSlider' },
  { prop: 'contextMenuBtw', toggleKey: 'layer2Cdp.contextMenuBtw' },
  { prop: 'unreadBadge', toggleKey: 'layer2Cdp.unreadBadge' },
  { prop: 'codeFold', toggleKey: 'layer2Cdp.codeFold' },
  { prop: 'compactLayout', toggleKey: 'layer2Cdp.compactLayout' },
  { prop: 'thoughtSummary', toggleKey: 'layer2Cdp.thoughtSummary' },
  { prop: 'composerAurora', toggleKey: 'layer2Cdp.composerAurora' },
  { prop: 'pointerFx', toggleKey: 'layer2Cdp.pointerFx' },
  { prop: 'nativeEffortBar', toggleKey: 'layer2Cdp.nativeEffortBar' },
  { prop: 'modelHoldHint', toggleKey: 'layer2Cdp.modelHoldHint' },
  { prop: 'linkInterceptor', toggleKey: 'layer2Cdp.linkInterceptor' },
  { prop: 'turnStats', toggleKey: 'layer2Cdp.turnStats' }
];

// 插件三语表已随 App 加载；复用其中的中文默认值，避免索引与分类页重复长文案。
function settingDescriptions<T extends string>(prefix: string, keys: readonly T[]): ReadonlyArray<readonly [T, string, string]> {
  return keys.map((key) => [key, tPlugin('zh-CN', `${prefix}.${key}`), tPlugin('zh-CN', `${prefix}.${key}Desc`)] as const);
}

const WORKSPACE_UX_ITEMS = settingDescriptions('set.ux', [
  'quickLookEnabled', 'quickLookSingleClickOpen', 'pathHoverPreviewEnabled', 'quickSwitcherEnabled', 'sidebarBadgesEnabled', 'edgeDockEnabled',
  'taxonomyEnabled', 'sidebarTreeEnabled', 'dragDropEnabled', 'forkInheritTaxonomy', 'sidebarForkTreeEnabled'
] as const);

const PERFORMANCE_ITEMS = settingDescriptions('set.perf', [
  'domTurboEnabled', 'antiScrollJumpEnabled', 'lowSpecNoBlurMode', 'autoCompactGuardEnabled'
] as const);

function getFastToolItems(fs: OverviewPayload['settings']['fastSuite'], ctx?: SettingsExtraCtx, data?: OverviewPayload) {
  const tf = (key: string) => settingsText(ctx, `set.fast.tool.${key}`, '', {}, data);
  return [
    { key: 'fastSuite.sessionSnapshot', label: tf('snapshot'), meta: tf('snapshotDesc'), checked: fs.sessionSnapshot, kw: '启动快照注入 snapshot startup' },
    { key: 'fastSuite.tools.batchSearch', label: 'batch_search', meta: tf('batchSearchDesc'), checked: fs.tools.batchSearch, kw: '并发搜索 search parallel' },
    { key: 'fastSuite.tools.applyEdits', label: 'apply_edits', meta: tf('applyEditsDesc'), checked: fs.tools.applyEdits, kw: '批量编辑 edit atomic' },
    { key: 'fastSuite.tools.quickOutline', label: 'quick_outline', meta: tf('quickOutlineDesc'), checked: fs.tools.quickOutline, kw: '代码大纲 outline symbol' },
    { key: 'fastSuite.tools.readSlices', label: 'read_slices', meta: tf('readSlicesDesc'), checked: fs.tools.readSlices, kw: '切片读取 slice lines' },
    { key: 'fastSuite.tools.runChecks', label: 'run_checks', meta: tf('runChecksDesc'), checked: fs.tools.runChecks, kw: '并发检查 check shell' }
  ];
}

function getCoreModuleItems(s: OverviewPayload['settings'], ctx?: SettingsExtraCtx, data?: OverviewPayload) {
  const tc = (key: string) => settingsText(ctx, `set.core.mod.${key}`, '', {}, data);
  return [
    { key: 'modules.quotaMonitor', label: tc('quota'), meta: tc('quotaDesc'), checked: s.modules.quotaMonitor, kw: '额度监控 quota limit reset' },
    { key: 'modules.usageDashboard', label: tc('usage'), meta: tc('usageDesc'), checked: s.modules.usageDashboard, kw: '用量 热力图 usage heatmap dashboard' },
    { key: 'modules.compactRehydrate', label: tc('compact'), meta: tc('compactDesc'), checked: s.modules.compactRehydrate, kw: '压缩 续接 compact resume rehydrate' }
  ];
}

const CORE_TOGGLE_ITEMS = [
  ['telemetry.cacheTtlEnabled', 'cacheTtl'],
  ['telemetry.contextXrayEnabled', 'contextXray'],
  ['telemetry.subagentAggregation', 'subagentAgg'],
  ['telemetry.modelConsistencyCheck', 'modelCheck'],
  ['notifications.radarEnabled', 'radar'],
  ['notifications.soundEnabled', 'sound'],
  ['notifications.osNotifyEnabled', 'osNotify'],
  ['notifications.webhookEnabled', 'webhook']
] as const;

const NOTIFICATION_EVENT_ITEMS = [['done', '完成'], ['error', '报错'], ['waiting', '等待'], ['stalled', '卡死'], ['lowQuota', '低额度']] as const;
const MASCOT_TOGGLE_ITEMS = [
  ['mascotQuickChat', 'quickChat'],
  ['mascotPrewarm', 'prewarm']
] as const;

export type SettingsExtraCtx = Partial<SettingsRenderCtx>;

function resolveSettingsLocale(data?: OverviewPayload | null, ctx?: SettingsExtraCtx): string {
  return resolvePluginUiLocale((data ?? ctx?.data)?.settings?.localization);
}

function settingsText(
  ctx: SettingsExtraCtx | undefined,
  key: string,
  fallback = '',
  params: Record<string, string | number> = {},
  data?: OverviewPayload | null
): string {
  const locale = resolveSettingsLocale(data, ctx);
  const zhDefault = fallback || tPlugin('zh-CN', key, params);
  const locDefault = fallback ? tPlugin(locale, key, params, fallback) : tPlugin(locale, key, params);
  if (ctx?.uiText) {
    const translated = ctx.uiText(key, params, zhDefault);
    return (translated && translated !== key ? translated : locDefault).replace(/\{(\w+)\}/g, (match, name: string) => String(params[name] ?? match));
  }
  return locDefault.replace(/\{(\w+)\}/g, (match, name: string) => String(params[name] ?? match));
}

export interface SettingsSearchItem {
  id: string;
  section: ActiveSettingsPage;
  sectionLabel: string;
  label: string;
  meta: string;
  keywords: string;
  drawerId?: string;
  toggleKey?: string;
  checked?: boolean;
  disabled?: boolean;
  disabledReason?: string;
}

type SearchSettingsSection = Exclude<ActiveSettingsPage, 'home'>;

const UX_DRAWER_BY_KEY: Record<string, string> = {
  quickLookEnabled: 'settings-ux-files-drawer',
  quickLookSingleClickOpen: 'settings-ux-files-drawer',
  pathHoverPreviewEnabled: 'settings-ux-files-drawer',
  quickSwitcherEnabled: 'settings-ux-space-drawer',
  sidebarBadgesEnabled: 'settings-ux-space-drawer',
  edgeDockEnabled: 'settings-ux-space-drawer',
  taxonomyEnabled: 'settings-ux-space-drawer',
  sidebarTreeEnabled: 'settings-ux-space-drawer',
  dragDropEnabled: 'settings-ux-space-drawer',
  forkInheritTaxonomy: 'settings-ux-space-drawer',
  sidebarForkTreeEnabled: 'settings-ux-space-drawer'
};

function settingValue(data: OverviewPayload, key: string): unknown {
  return key.split('.').reduce<unknown>((value, part) => (value as Record<string, unknown> | undefined)?.[part], data.settings);
}

/** 索引复用分类页描述；只读配置值，不收录提示词、Webhook 地址等用户私有内容。 */
export function buildSettingsSearchIndex(data: OverviewPayload, ctx?: SettingsExtraCtx): SettingsSearchItem[] {
  const items: SettingsSearchItem[] = [];
  const s = data.settings;
  const st = (key: string, params: Record<string, string | number> = {}) => settingsText(ctx, key, '', params, data);
  const zh = (key: string) => tPlugin('zh-CN', key);
  const en = (key: string) => tPlugin('en', key);
  const bilingualKw = (key: string, extra = '') => `${zh(key)} ${en(key)} ${extra}`.trim();
  const add = (
    section: SearchSettingsSection,
    id: string,
    label: string,
    meta = '',
    keywords = '',
    disabled = false,
    disabledReason = '',
    drawerId?: string
  ) => {
    const value = settingValue(data, id);
    items.push({ id, section, sectionLabel: st(`set.search.${section}`), label, meta, keywords,
      ...(drawerId ? { drawerId } : {}),
      ...(typeof value === 'boolean' ? { toggleKey: id, checked: value } : {}), disabled,
      disabledReason: disabled ? disabledReason || st(section === 'desktop' || section === 'appearance' ? 'set.search.desktopRequired' : 'set.search.disabled') : undefined });
  };
  const customThemeOn = Boolean(s.appearance.customThemeEnabled);
  const legacyThemeIds = new Set([
    'appearance.theme',
    'appearance.accentPreset',
    'appearance.cornerStyle',
    'appearance.ambientIntensity',
    'appearance.surfacePolish',
    'appearance.prismBubbleStyle',
    'appearance.wallpaperPreset',
    'appearance.wallpaperOpacity'
  ]);
  const appearance: ReadonlyArray<[string, string, string, string]> = [
    ['appearance.customThemeEnabled', st('set.app.customTheme'), st('set.app.customThemeDesc'), 'theme custom native /theme 主题 配色 对话框 背景 原生 开关 弱化 壁纸'],
    ['appearance.theme', st('set.search.themeTitle'), st('set.search.themeMeta', { light: LIGHT_THEME_SPECS.length, dark: DARK_THEME_SPECS.length }), 'theme 主题 light dark flat minimal follow system 跟随系统 github mocha tokyo nord solarized stone mono'],
    ['appearance.accentPreset', st('set.app.accent'), st('set.search.accentMeta'), 'accent color 主题强调色 强调色 cyan iris amber cobalt mono 银钛 单色'],
    ['appearance.cornerStyle', st('set.app.cornerStyle'), st('set.app.cornerStyleDesc'), 'corner radius 圆角 锐利 均衡 柔和 sharp balanced soft'],
    ['appearance.ambientIntensity', st('set.app.ambientIntensity'), st('set.app.ambientIntensityDesc'), 'ambient glow 光学 强度 氛围 光晕 intensity'],
    ['appearance.surfacePolish', st('set.app.surfacePolish'), st('set.app.surfacePolishDesc'), 'smoked obsidian polish 烟熏 切面 组件 精修 去双框 键帽'],
    ['appearance.prismBubbleStyle', st('set.app.bubbleStyle'), st('set.app.bubbleStyleDesc'), 'bubble style 气泡 棱镜 细边 极光 subtle prism aurora'],
    ['appearance.streamInkFade', st('set.app.streamInkFade'), st('set.app.streamInkFadeDesc'), 'stream ink highlight fade 流式 水墨 淡入'],
    ['appearance.wallpaperPreset', st('set.app.wallpaperPreset'), st('set.app.wallpaperPresetDesc'), 'wallpaper backdrop ambient 壁纸 氛围 星云 冰川 琥珀 青雾'],
    ['appearance.wallpaperOpacity', st('set.app.wallpaperOpacity'), st('set.app.wallpaperOpacityDesc'), 'wallpaper opacity ghost transparency 壁纸 透明度 幽灵 透视'],
    ['appearance.auroraStrokeWidth', st('set.app.auroraStrokeWidth'), st('set.app.auroraStrokeWidthDesc'), 'aurora stroke border width 流光 边框 粗细 预览'],
    ['appearance.motionLevel', st('set.home.motion'), st('set.search.motionMeta'), 'motion animation 动效强度 动效'],
    ['appearance.vialAnimation', st('set.app.vial'), st('set.search.vialMeta'), 'vial animation ripple 水瓶流体特效 水瓶 涟漪'],
    ['appearance.compactDensity', st('set.app.compact'), st('set.app.compactDesc'), 'compact density 紧凑排版密度 紧凑'],
    ['appearance.hideAccountIdentity', st('set.app.hideAccountIdentity'), st('set.app.hideAccountIdentityDesc'), 'hide name email privacy 隐藏 邮箱 隐私 录屏'],
    ['localization.enabled', st('set.search.locEnabled'), st('set.search.locEnabledMeta'), 'language translation 界面翻译 汉化'],
    ['localization.translateHostUi', st('set.app.hostUi'), st('set.search.desktopRequired'), 'host language 翻译主界面 汉化'],
    ['localization.translatePluginUi', st('set.app.pluginUi'), st('set.app.pluginUiDesc'), 'plugin language 翻译插件面板 汉化'],
    ['layer2Cdp.hideVoiceButton', st('set.app.hideVoiceBtn'), st('set.app.hideVoiceBtnDesc'), 'voice button 隐藏 语音 输入 按钮'],
    ['localization.locale', st('set.search.locLocale'), st('set.search.locLocaleMeta'), 'locale language export template rescan 界面语言 扩展语言包 导出模板 重新扫描 汉化']
  ];
  for (const [id, label, meta, keywords] of appearance) {
    const legacyDisabled = legacyThemeIds.has(id) && !customThemeOn;
    const deskDisabled = (id === 'localization.translateHostUi' || id === 'layer2Cdp.hideVoiceButton') && !s.layer2Cdp.enabled;
    add(
      'appearance',
      id,
      label,
      meta,
      keywords,
      legacyDisabled || deskDisabled,
      legacyDisabled ? st('set.app.customThemeRequired') : '',
      legacyThemeIds.has(id) ? 'settings-legacy-theme-drawer' : undefined
    );
  }
  add('desktop', 'layer2Cdp.enabled', st('set.search.deskMaster'), st('set.search.deskMasterMeta'), 'desktop CDP 桌面增强总开关 桌面增强');
  for (const item of DESKTOP_SUBFEATURES) {
    const sfKey = `set.desk.sf.${item.prop}`;
    const extraKw = item.prop === 'composerAurora'
      ? 'desktop 流光 极光 输入框 对话框 任务详情下方 aurora glow'
      : item.prop === 'turnStats'
        ? 'desktop 回复 底栏 耗时 token 消耗 统计 缓存 子代理 duration breakdown footer turn stats'
        : 'desktop';
    const themeLocked = item.prop === 'theme' && !customThemeOn;
    add(
      'desktop',
      item.toggleKey,
      st(sfKey),
      st(`${sfKey}Desc`),
      `${bilingualKw(sfKey, extraKw)} ${en(`${sfKey}Desc`)}`,
      !s.layer2Cdp.enabled || themeLocked,
      !s.layer2Cdp.enabled ? '' : themeLocked ? st('set.app.customThemeRequired') : '',
      'settings-desktop-window-drawer'
    );
  }
  add(
    'desktop',
    'layer2Cdp.auroraPlacement',
    st('set.desk.auroraPos'),
    st('set.search.auroraPosMeta'),
    '流光 极光 对话框 输入框 任务详情下方 对话任务详情 aurora glow placement composer bottom',
    !s.layer2Cdp.enabled || !s.layer2Cdp.composerAurora,
    '',
    'settings-desktop-window-drawer'
  );
  add(
    'desktop',
    'layer2Cdp.auroraBreathing',
    st('set.desk.auroraBreath'),
    st('set.desk.auroraBreathDesc'),
    '流光 呼吸 呼吸灯 极光 脉动 动态 aurora breathing pulse glow',
    !s.layer2Cdp.enabled || !s.layer2Cdp.composerAurora,
    '',
    'settings-desktop-window-drawer'
  );
  add(
    'desktop',
    'layer2Cdp.auroraColorPreset',
    st('set.desk.auroraPalette'),
    st('set.search.auroraPaletteMeta'),
    '流光 配色 颜色 调色板 自定义 极光 预设 aurora color palette custom theme',
    !s.layer2Cdp.enabled || !s.layer2Cdp.composerAurora,
    '',
    'settings-desktop-window-drawer'
  );
  add('desktop', 'layer2Cdp.mascot', st('set.desk.mascotDrawer'), st('set.search.mascotMeta'), '桌面宠物伴侣 pet mascot companion', !s.layer2Cdp.enabled, '', 'settings-desktop-mascot-drawer');
  for (const [key, i18nKey] of MASCOT_TOGGLE_ITEMS) add('desktop', `layer2Cdp.${key}`, st(`set.mascot.${i18nKey}`), st(`set.mascot.${i18nKey}Desc`),
    bilingualKw(`set.mascot.${i18nKey}`, '宠物 伴侣 pet mascot 预热 prewarm chat'),
    !s.layer2Cdp.enabled || !s.layer2Cdp.mascot, !s.layer2Cdp.enabled ? '' : st('set.search.mascotRequired'), 'settings-desktop-mascot-drawer');
  add('desktop', 'defaultModel', st('set.defaultModel.title'), st('set.search.defaultModelMeta'), '默认模型 新建对话 模型 defaultModel default model', false, '', 'settings-desktop-model-drawer');
  add('desktop', 'layer2Cdp.mascotSpecies', st('set.search.mascotModel'), st('set.search.mascotModelMeta'), '宠物角色与快聊模型 pet mascot model roster', !s.layer2Cdp.enabled, '', 'settings-desktop-mascot-drawer');
  const aliases: Record<string, string> = {
    taxonomyEnabled: '分区 文件夹 树 标签 folder folders tree tags', dragDropEnabled: '文件夹 folder drag drop',
    sidebarTreeEnabled: '分区 文件夹 树 folder tree', pathHoverPreviewEnabled: '悬停 预览 hover preview',
    forkInheritTaxonomy: 'fork 分支 继承 分区 标签 inherit folder tag',
    sidebarForkTreeEnabled: 'fork 分支 谱系 树 缩进 折叠 lineage tree',
    quickLookEnabled: '快览 预览 preview', quickSwitcherEnabled: 'shortcut'
  };
  for (const [key, label, meta] of WORKSPACE_UX_ITEMS) add('desktop', `workspaceUx.${key}`,
    st(`set.ux.${key}`), st(`set.ux.${key}Desc`), `${label} ${meta} ${en(`set.ux.${key}`)} ${aliases[key] ?? ''}`, false, '', UX_DRAWER_BY_KEY[key]);
  add('desktop', 'workspaceUx.quickSwitcherShortcut', st('set.ux.quickSwitcherShortcut'), '⌘⇧K / ⌘K / ⌥Space', '快捷键 唤起 shortcut hotkey', false, '', 'settings-ux-space-drawer');
  add('desktop', 'taxonomyFolders', st('set.folders.title'), st('set.search.foldersMeta'), '分区 列表 排序 手动排序 上移 下移 拖拽 folder folders sort reorder', false, '', 'settings-folders-drawer');
  add('desktop', 'taxonomyRules', st('set.rules.title'), st('set.search.rulesMeta'), '分区 文件夹 树 标签 folder tree tags auto rules', false, '', 'settings-autorules-drawer');
  for (const [id, labelKey, metaKey, extra] of [
    ['enabled', 'set.home.modAtAria', 'set.search.atEnabledMeta', '开启自动命名 auto title rename'],
    ['renameOnce', 'set.at.renameOnce', 'set.at.renameOnceDesc', '仅自动命名一次 首次 固定 锁定 不再重命名 auto title rename once lock first'],
    ['respectManualRename', 'set.at.protectManual', 'set.at.protectManualDesc', '手动改名保护 auto title lock protect'],
    ['avoidSiblingDuplicate', 'set.at.dedupe', 'set.at.dedupeDesc', '同项目标题去重 auto title duplicate'],
    ['model', 'set.search.atModel', 'set.search.atModelMeta', '命名模型与思考等级 auto title model effort'],
    ['rulePreset', 'set.search.atPreset', 'set.search.atPresetMeta', '标题预置规则与示例样式 auto title preset concise custom prompt example style 预置 示例 风格 规则']
  ] as const) add('autotitle', `autoTitle.${id}`, st(labelKey), st(metaKey), extra);
  add('fast', 'fastSuite.enabled', st('set.search.fastTitle'), st('set.fast.enableAll'), 'agy-fast 代码加速 fast tools acceleration');
  for (const item of getFastToolItems(s.fastSuite, ctx, data)) add('fast', item.key, item.label, item.meta, `fast tools ${item.kw}`, !s.fastSuite.enabled);
  add('fast', 'fastSuite.toolLoading', st('set.search.fastOpts'), st('set.search.fastOptsMeta'), '工具加载模式与提速基准 lazy eager benchmark upstream sync channel');
  for (const [key, label, meta] of PERFORMANCE_ITEMS) add('core', `performance.${key}`,
    st(`set.perf.${key}`), st(`set.perf.${key}Desc`), `${label} ${meta} ${en(`set.perf.${key}`)} ${key === 'lowSpecNoBlurMode' ? '毛玻璃 模糊 低配 blur low spec' : ''}`);
  for (const item of getCoreModuleItems(s, ctx, data)) add('core', item.key, item.label, item.meta, item.kw);
  add('core', 'quota.lowThresholdPercent', st('set.core.lowQuota'), st('set.search.lowQuotaMeta'), '低额度预警阈值 quota threshold alert');
  for (const [key, i18nKey] of CORE_TOGGLE_ITEMS) {
    const tKey = `set.core.t.${i18nKey}`;
    const extraKw = key === 'notifications.osNotifyEnabled'
      ? 'desktop notification os'
      : key === 'notifications.soundEnabled'
        ? 'audio sound beep'
        : key === 'notifications.webhookEnabled'
          ? 'feishu lark dingtalk wecom webhook'
          : '';
    add('core', key, st(tKey), st(`${tKey}Desc`), `${bilingualKw(tKey, extraKw)} ${en(`${tKey}Desc`)}`);
  }
  for (const [key, label] of NOTIFICATION_EVENT_ITEMS) add('core', `notifications.events.${key}`,
    st(`set.notifications.${key}`), st('set.search.notifEventMeta'), `${label} 通知 任务 notification event`, !s.notifications.radarEnabled, st('set.search.radarRequired'));
  add('core', 'notifications.stalledThresholdSec', st('set.core.stallThreshold'), st('set.search.stallMeta'), '静默卡死判定阈值 notify timeout stall');
  add('core', 'notifications.webhookProvider', st('set.core.webhook'), st('set.search.webhookMeta'), 'Webhook 通道与地址 webhook feishu 通知');
  add('backup', 'configBackup.export', st('set.search.bakExport'), st('set.search.bakExportMeta'), '备份 导出 全部配置 脱敏 backup export json config');
  add('backup', 'configBackup.import', st('set.search.bakImport'), st('set.search.bakImportMeta'), '导入 恢复 迁移 存档 backup import restore json');
  for (const [id, labelKey, metaKey, extra] of [
    ['compliance', 'set.diag.complianceTitle', 'set.search.diagComplianceMeta', 'diagnostics compliance security check 安全与合规自检 合规'],
    ['connection', 'set.diag.l2Title', 'set.search.diagConnMeta', 'diagnostics cdp port relaunch connection 桌面增强连接 端口'],
    ['conflicts', 'set.search.diagConflictTitle', 'set.search.diagConflictMeta', 'diagnostics conflict skills platform 插件冲突检测 冲突'],
    ['storage', 'set.search.diagStorageTitle', 'set.search.diagStorageMeta', 'diagnostics 瘦身 清理 磁盘 缓存 disk cache cleanup storage'],
    ['audits', 'set.diag.auditSection', 'set.search.diagAuditsMeta', 'diagnostics audit hook log 自动化执行日志 日志']
  ] as const) add('diagnostics', id, st(labelKey), st(metaKey), extra);
  add('diagnostics', 'agyCli.install', st('set.search.agyCliTitle'), st('set.search.agyCliMeta'), 'agy cli install 安装 自动命名 桌宠 思考摘要 antigravity cli missing defer 推迟 探测 检测', false, '', 'settings-agy-cli-section');
  add('about', 'about.intro', st('set.search.aboutIntroTitle'), st('set.search.aboutIntroMeta'), '关于 介绍 插件 开源 协议 架构 版本 about intro overview license mit agy prism suite', false, '', 'settings-about-intro-section');
  add('about', 'updates.github', st('set.search.githubTitle'), st('set.search.githubMeta'), 'github 开源 仓库 源码 链接 反馈 地址 release issues repo open source link url', false, '', 'settings-github-section');
  add('about', 'updates.check', st('set.search.updateTitle'), st('set.search.updateMeta'), '更新 检查更新 一键更新 强制更新 覆盖 本地修改 版本 升级 日志 update check force overwrite upgrade release changelog version', false, '', 'settings-update-section');
  add('about', 'updates.autoCheck', st('set.update.autoCheck'), st('set.update.autoCheckDesc'), '自动检查更新 后台提醒 autoCheck update notify banner toast', false, '', 'settings-update-section');
  return items;
}

/** 每个词均需命中；标题权重最高，分数相同保留分类与控件的原始顺序。 */
export function searchSettingsItems(data: OverviewPayload, query: string, ctx?: SettingsExtraCtx): SettingsSearchItem[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return buildSettingsSearchIndex(data, ctx).map((item, order) => {
    const fields = [item.label, item.keywords, item.sectionLabel, item.meta, item.toggleKey ?? ''].map((text) => text.toLowerCase());
    const hits = terms.map((term) => fields.findIndex((field) => field.includes(term)));
    return { item, order, score: hits.includes(-1) ? 0 : hits.reduce((sum, hit) => sum + [100, 10, 3, 1, 1][hit], 0) };
  }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score || a.order - b.order).map(({ item }) => item);
}

export function renderSettingsSearchResults(ctx: SettingsRenderCtx, precomputed?: SettingsSearchItem[]): string {
  const { esc } = ctx;
  const items = precomputed ?? searchSettingsItems(ctx.data, ctx.settingsSearchQuery ?? '', ctx);
  const t = (key: string, fallback = '', params = {}) => settingsText(ctx, `set.search.${key}`, fallback, params);
  const clear = `<button type="button" class="ps-search-clear-btn">${esc(t('clear'))}</button>`;
  return `<div class="ps-search-status" role="status"><span>${esc(t('found', '', { count: items.length }))}</span>${clear}</div>
${items.length ? `<div class="ps-search-list">${items.map((item) => `<div class="ps-search-item">
<div class="ps-search-copy"><span class="ps-search-cat">${esc(item.sectionLabel)}</span><strong>${esc(item.label)}</strong>
<p title="${esc(item.meta)}">${item.disabled ? `${esc(item.disabledReason ?? '')} · ` : ''}${esc(item.meta)}</p></div>
<div class="ps-search-actions">${item.toggleKey ? renderPsSwitch({ key: item.toggleKey, label: item.label, checked: Boolean(item.checked), disabled: item.disabled, esc }) : ''}
<button type="button" class="settings-search-jump-btn" data-settings-sec="${item.section}"${item.drawerId ? ` data-target-drawer="${esc(item.drawerId)}"` : ''}>${esc(t('jump', '', { section: item.sectionLabel }))}</button></div></div>`).join('')}</div>`
    : `<div class="ps-search-empty"><p>${esc(t('empty'))}</p>${clear}</div>`}`;
}

/** 只匹配预设声明的字段，保留用户自定义阈值、数组与快捷键。 */
function matchesScenePatch(value: unknown, patch: unknown): boolean {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return value === patch;
  if (!value || typeof value !== 'object') return false;
  return Object.entries(patch).every(([key, expected]) => matchesScenePatch((value as Record<string, unknown>)[key], expected));
}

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
  const subCount = DESKTOP_SUBFEATURES.filter((item) => Boolean(d[item.prop])).length;
  return { subCount, totalCount: subCount + (d.mascot ? 1 : 0) };
}

function resolveThemeName(id: string, ctx?: SettingsExtraCtx, data?: OverviewPayload): string {
  const spec = PRISM_THEME_SPECS.find((t) => t.id === id);
  if (!spec) return id;
  const key = `settings.theme.${spec.id}`;
  const translated = settingsText(ctx, key, '', {}, data);
  return translated && translated !== key ? translated : getPrismThemeDisplayName(spec, resolveSettingsLocale(data, ctx));
}

function resolveAccentName(id: string, ctx?: SettingsExtraCtx, data?: OverviewPayload): string {
  const spec = ACCENT_SPECS.find((a) => a.id === id);
  if (!spec) return id;
  return settingsText(ctx, `set.accent.${spec.id}`, '', {}, data);
}

function resolveMascotName(id: MascotSpecies, ctx?: SettingsExtraCtx, data?: OverviewPayload): string {
  return settingsText(ctx, `set.mascot.${id}`, '', {}, data);
}

function resolveLocaleInfo(data: OverviewPayload): LocalizationOverviewInfo {
  return (
    data.localizationInfo ?? {
      localesDir: `${data.dataDir || '~/.antigravity/plugins/agy-prism-suite'}/locales`,
      available: BUILTIN_APP_LOCALE_PACKS.map((p) => ({
        code: p.code,
        name: p.name,
        nativeName: p.nativeName,
        source: 'builtin' as const,
        exactCount: p.exactCount ?? 0,
        patternCount: p.patternCount ?? 0
      })),
      reservedFuture: [...RESERVED_FUTURE_LOCALES]
    }
  );
}

function renderThemeSwatchCard(
  t: PrismThemeSpec,
  activeId: string,
  esc: (s: string) => string,
  ctx?: SettingsExtraCtx,
  data?: OverviewPayload,
  disabled = false
): string {
  const active = activeId === t.id;
  const isAuto = t.scheme === 'auto';
  const locale = resolveSettingsLocale(data, ctx);
  const name = resolveThemeName(t.id, ctx, data);
  const desc = getPrismThemeDisplayDesc(t, locale);
  const disAttr = disabled ? ' disabled' : '';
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
  if (isAuto) {
    return `
<button type="button" class="ps-theme-card is-auto-row theme-pick-btn${active ? ' is-active' : ''}" data-theme="${esc(t.id)}" aria-pressed="${active ? 'true' : 'false'}" title="${esc(desc)}"${disAttr}>
<span class="ps-theme-swatch" aria-hidden="true">${swatchInner}</span>
<span class="ps-theme-foot">
<span class="ps-theme-auto-copy">
<span class="ps-theme-name">${esc(name)}</span>
<span class="ps-theme-auto-desc">${esc(desc)}</span>
</span>
${active ? '<span class="ps-theme-active-dot" aria-hidden="true"></span>' : ''}
</span>
</button>
`;
  }
  return `
<button type="button" class="ps-theme-card theme-pick-btn${active ? ' is-active' : ''}" data-theme="${esc(t.id)}" aria-pressed="${active ? 'true' : 'false'}" title="${esc(desc)}"${disAttr}>
<span class="ps-theme-swatch" aria-hidden="true">${swatchInner}</span>
<span class="ps-theme-foot">
<span class="ps-theme-name">${esc(name)}</span>
${active ? '<span class="ps-theme-active-dot" aria-hidden="true"></span>' : ''}
</span>
</button>
`;
}

export function renderSettingsSidebar(
  data: OverviewPayload,
  activePage: ActiveSettingsPage,
  esc: (s: string) => string,
  ctx?: SettingsExtraCtx & { pluginUpdateCheck?: PluginUpdateCheckResult | null }
): string {
  const version = `v${data.pluginVersion || '0.3.0'}`;
  const repoUrl = data.pluginUpdateState?.repoUrl || data.settings.updates?.repoUrl || 'https://github.com/superzzz123/agy-prism-suite';
  const hasUpdate = Boolean(ctx?.pluginUpdateCheck?.ok && ctx.pluginUpdateCheck.hasUpdate);
  const dismissedVer = (data.settings.updates?.dismissedVersion || '').trim();
  const latestVerId = ctx?.pluginUpdateCheck?.channel === 'main'
    ? (ctx.pluginUpdateCheck.latestCommit ? `main@${ctx.pluginUpdateCheck.latestCommit.trim().slice(0, 7)}` : (ctx.pluginUpdateCheck.latestVersion || ctx.pluginUpdateCheck.latestTag || '').trim())
    : (ctx?.pluginUpdateCheck?.latestVersion || ctx?.pluginUpdateCheck?.latestTag || '').trim().replace(/^v/i, '');
  const showUpdateDot = Boolean(
    hasUpdate &&
      latestVerId &&
      (!dismissedVer ||
        (dismissedVer !== latestVerId &&
          dismissedVer.replace(/^v/i, '') !== latestVerId.replace(/^v/i, '')))
  );
  const updateBusy = Boolean(ctx?.pluginUpdateChecking || ctx?.pluginUpdateApplying);
  const st = (key: string) => settingsText(ctx, key, '', {}, data);
  // 运行诊断统一由概览页「运行状态」卡片进入，不再在左侧栏增加单独菜单。
  const navActive: ActiveSettingsPage = activePage === 'diagnostics' ? 'home' : activePage;

  const items: Array<{
    id: ActiveSettingsPage;
    label: string;
    icon: SettingsIconName;
    dot?: 'ok' | 'muted';
    badge?: string;
    dividerBefore?: boolean;
  }> = [
    { id: 'home', label: st('set.nav.home'), icon: 'sliders-horizontal' },
    { id: 'appearance', label: st('set.search.appearance'), icon: 'palette', dividerBefore: true },
    { id: 'desktop', label: st('set.search.desktop'), icon: 'monitor' },
    { id: 'autotitle', label: st('set.search.autotitle'), icon: 'tag' },
    { id: 'fast', label: st('set.search.fast'), icon: 'zap' },
    { id: 'core', label: st('set.search.core'), icon: 'activity' },
    { id: 'backup', label: st('set.search.backup'), icon: 'download' },
    { id: 'about', label: st('set.search.about'), icon: 'info', dividerBefore: true, dot: showUpdateDot ? 'ok' : undefined }
  ];

  return `
<aside class="ps-sidebar" aria-label="${esc(st('set.nav.aria'))}">
<nav class="ps-nav">
${items
          .map((item) => {
            const active = item.id === navActive;
            return `
<div class="${item.dividerBefore ? 'ps-nav-sep' : ''}">
<button type="button" class="ps-nav-item settings-sec-jump-btn${active ? ' is-active' : ''}"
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
<div class="ps-sidebar-foot">
<div class="ps-sidebar-foot-top ps-mono">
<span>Agy Prism Suite</span>
<span class="ps-sidebar-ver-wrap">
${showUpdateDot ? renderPsStatusDot('ok', st('set.update.badgeAvailable'), esc) : ''}
<span>${esc(version)}</span>
</span>
</div>
<div class="ps-sidebar-foot-links">
<button type="button" class="ps-sidebar-github-btn plugin-open-url-btn" data-url="${esc(repoUrl)}"
          title="${esc(repoUrl)}"
        >
${renderSettingsIcon('github', 13)}
<span>${esc(st('set.update.sidebarGithub'))}</span>
${renderSettingsIcon('external-link', 11, 'ps-ico-muted')}
</button>
<button type="button" class="ps-sidebar-check-btn" id="sidebar-check-update-btn" title="${esc(st('set.update.sidebarCheck'))}"
          aria-label="${esc(st('set.update.sidebarCheck'))}"${updateBusy ? ' disabled' : ''}
        >
${renderSettingsIcon('arrow-up-circle', 13)}
</button>
</div>
</div>
</aside>
`;
}

export function renderSettingsStatusStrip(
  data: OverviewPayload,
  esc: (s: string) => string,
  ctx?: SettingsExtraCtx
): string {
  const s = data.settings;
  const d = s.layer2Cdp;
  const l2 = data.layer2Status;
  const roster = getMascotRoster(d);
  const checks = data.complianceChecks ?? [];
  const passedCount = checks.filter((c) => c.passed).length;
  const up = data.agyFastUpstream;
  const locale = resolveSettingsLocale(data, ctx);
  const st = (key: string, params: Record<string, string | number> = {}) => settingsText(ctx, key, '', params, data);
  const fastVer = up?.version ? `agy-fast ${up.version}` : st('set.home.fastUnsynced');

  const activePreset = PRISM_SCENE_PRESETS.find((preset) => matchesScenePatch(s, preset.patch))?.id ?? '';

  const motionLabel =
    s.appearance.motionLevel === 'full'
      ? st('set.motion.fullTag')
      : s.appearance.motionLevel === 'subtle'
        ? st('set.motion.subtleTag')
        : st('set.motion.offTag');
  const profileSummary = d.enabled
    ? st('set.home.profileOn', {
        state: l2?.state === 'connected' ? st('set.common.connected') : st('set.home.enabled'),
        motion: motionLabel,
        pet: d.mascot ? st('set.home.petCount', { count: roster.length }) : st('set.home.petOff')
      })
    : st('set.home.profileOff', { motion: motionLabel });

  const layer2Summary = !d.enabled
    ? st('set.common.notEnabled')
    : l2?.state === 'connected'
      ? st('set.home.l2ConnectedWin')
      : l2?.state === 'relaunching'
        ? st('set.home.l2Relaunching')
        : l2?.state === 'error'
          ? st('set.home.l2Error')
          : st('set.home.l2Waiting');

  const diagSummary = `${checks.length > 0 ? st('set.home.complianceRatio', { passed: passedCount, total: checks.length }) : st('set.home.complianceReady')} · ${fastVer}`;
  const allChecksOk = checks.every((c) => c.passed);

  const presetControl = renderPsSegmented(
    PRISM_SCENE_PRESETS.map((preset) => ({
      id: preset.id,
      label: getScenePresetShortLabel(preset.id, locale),
      btnClass: 'settings-preset-btn',
      dataAttr: `data-preset="${preset.id}"`,
      title: getScenePresetSubtitle(preset, locale)
    })),
    activePreset,
    esc
  );

  const l2Tone = d.enabled && l2?.state === 'error' ? 'danger' : d.enabled ? 'ok' : 'muted';

  return `
<div class="ps-stack-16">
${renderPsPageHeader(st('set.home.title'), profileSummary, presetControl, esc)}
<div class="ps-grid-2">
${renderPsPanelCard(
          `
<div class="ps-status-card-inner">
<button type="button" class="ps-status-link settings-sec-jump-btn" data-settings-sec="desktop">
<span class="ps-icon-chip${d.enabled ? ' is-ok' : ''}">${renderSettingsIcon('monitor', 16)}</span>
<span class="ps-status-copy">
<span class="ps-status-title">
<span>${esc(st('set.search.desktop'))}</span>
${renderPsStatusDot(l2Tone, st('set.home.l2DotTitle', { status: layer2Summary }), esc)}
</span>
<span class="ps-status-sub">${esc(layer2Summary)}</span>
</span>
</button>
${renderPsSwitch({ key: 'layer2Cdp.enabled', label: st('set.home.l2Aria'), checked: d.enabled, esc })}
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
<span>${esc(st('set.home.runtimeTitle'))}</span>
${renderPsStatusDot(allChecksOk ? 'ok' : 'warning', st('set.home.runtimeDotTitle', { summary: diagSummary }), esc)}
</span>
<span class="ps-status-sub ps-tabular">${esc(diagSummary)}</span>
</span>
</span>
${renderPsChevronHint(st('set.home.diagHint'), esc)}
</button>
`,
          'ps-status-card'
        )}
</div>
</div>
`;
}

export function renderSettingsBackupSection(ctx: SettingsRenderCtx): string {
  const { esc, fmtTime } = ctx;
  const st = (key: string, params: Record<string, string | number> = {}) => settingsText(ctx, key, '', params, ctx.data);
  const backupTip = ctx.settingsBackupTip || '';
  const restoreSecrets = ctx.importRestoreSecrets === true;
  const lastExport = ctx.lastExportedBackup ?? null;
  const localBackups = ctx.localBackups ?? null;

  const lastExportBar = lastExport
    ? `<div class="ps-backup-receipt">
<div class="ps-backup-receipt-copy">
<span class="ps-backup-receipt-title">${esc(st(lastExport.mode === 'full' ? 'set.bak.receiptFull' : 'set.bak.receiptSanitized'))} · ${esc(lastExport.fileName)}</span>
<span class="ps-backup-receipt-meta ps-tabular">${esc(st('set.bak.receiptSummary', {
  sec: lastExport.summary.settingsSections,
  fold: lastExport.summary.foldersCount,
  tag: lastExport.summary.tagsCount,
  rule: lastExport.summary.autoRulesCount,
  loc: lastExport.summary.customLocalesCount
}))}</span>
${lastExport.savedPath ? `<span class="ps-backup-receipt-path ps-mono">${esc(st('set.bak.archivedAt', { path: lastExport.savedPath }))}</span>` : ''}
</div>
<div class="ps-btn-row">
${renderPsActionButton({ id: 'settings-backup-copy-btn', label: st('set.bak.copyJson'), esc })}
${lastExport.savedPath ? renderPsActionButton({ id: 'settings-backup-reveal-btn', label: st('set.bak.revealDir'), esc }) : ''}
</div>
</div>`
    : '';

  const localBackupList = ctx.localBackupsLoading
    ? `<p class="ps-foot-hint">${esc(st('set.bak.loadingDir'))}</p>`
    : localBackups === null
      ? `<p class="ps-foot-hint">${esc(st('set.bak.clickRefresh'))}</p>`
      : localBackups.length === 0
        ? `<p class="ps-foot-hint">${esc(st('set.bak.emptyDir'))}</p>`
        : localBackups
            .map(
              (entry, idx) => `<div class="ps-row${idx > 0 ? ' has-top' : ''}">
<div class="ps-row-copy">
<span class="ps-row-label ps-mono">${esc(entry.fileName)}</span>
<span class="ps-row-meta ps-tabular">${esc(st(entry.backupType === 'full' ? 'set.bak.typeFull' : entry.backupType === 'sanitized' ? 'set.bak.typeSanitized' : 'set.bak.typeGeneric'))} · ${esc(formatStorageBytes(entry.sizeBytes))} · ${esc(fmtTime(entry.mtimeMs))}</span>
</div>
<div class="ps-row-act">
<div class="ps-btn-row">
<button type="button" class="ps-btn ps-btn-secondary backup-reveal-btn" data-backup-file="${esc(entry.fileName)}">${esc(st('set.bak.revealDir'))}</button>
<button type="button" class="ps-btn ps-btn-secondary backup-restore-btn" data-backup-file="${esc(entry.fileName)}">${esc(st('set.bak.restoreBtn'))}</button>
</div>
</div>
</div>`
            )
            .join('');

  return `
<div class="ps-stack-16">
${renderPsPageHeader(
    st('set.search.backup'),
    st('set.bak.subtitle'),
    '',
    esc
  )}

<div class="ps-stack-8">
${renderPsSectionLabel(st('set.bak.exportSection'), st('set.bak.exportMeta'), esc)}
${renderPsPanelCard(`
${renderPsSettingRow({
    label: st('set.bak.exportFull'),
    meta: st('set.bak.exportFullDesc'),
    actionHtml: renderPsActionButton({ id: 'settings-export-full-btn', label: st('set.bak.exportFull'), variant: 'primary', esc }),
    esc
  })}
${renderPsSettingRow({
    label: st('set.bak.exportSanitized'),
    meta: st('set.bak.exportSanitizedDesc'),
    borderTop: true,
    actionHtml: renderPsActionButton({ id: 'settings-export-btn', label: st('set.bak.exportSanitized'), esc }),
    esc
  })}
<div class="ps-backup-status-wrap">
<div id="settings-backup-out" class="ps-inline-feedback" role="status">${esc(backupTip)}</div>
${lastExportBar}
</div>
`)}
</div>

<div class="ps-stack-8">
${renderPsSectionLabel(st('set.bak.importSection'), st('set.bak.importMeta'), esc)}
${renderPsPanelCard(`
${renderPsSettingRow({
    label: st('set.bak.importFile'),
    meta: st('set.bak.importFileDesc'),
    actionHtml: renderPsActionButton({ id: 'settings-import-btn', label: st('set.bak.importFileBtn'), variant: 'primary', esc }),
    esc
  })}
<div class="ps-backup-import-body">
<label class="ps-check-pill"><input type="checkbox" id="settings-import-restore-secrets"${restoreSecrets ? ' checked' : ''}>${esc(st('set.bak.restoreSecrets'))}</label>
<div class="ps-stack-8">
<label class="ps-backup-field-label" for="settings-import-paste-input">${esc(st('set.bak.pasteLabel'))}</label>
<textarea id="settings-import-paste-input" class="ps-textarea ps-mono" rows="5" placeholder="${esc(st('set.bak.pastePlaceholder'))}">${esc(ctx.importPasteDraft || '')}</textarea>
<div class="ps-btn-row">
${renderPsActionButton({ id: 'settings-import-paste-btn', label: st('set.bak.pasteBtn'), variant: 'primary', esc })}
</div>
</div>
</div>
`)}
</div>

<div class="ps-stack-8">
${renderPsSectionLabel(st('set.bak.archiveSection'), localBackups ? st('set.bak.archiveCount', { count: localBackups.length }) : 'PLUGIN_DATA/backups', esc)}
${renderPsPanelCard(`
${renderPsSettingRow({
    label: st('set.bak.archiveRow'),
    meta: st('set.bak.archiveRowDesc'),
    actionHtml: `<div class="ps-btn-row">
${renderPsActionButton({ id: 'settings-backup-open-dir-btn', label: st('set.bak.openDir'), esc })}
${renderPsActionButton({ id: 'settings-backup-list-refresh-btn', label: st(ctx.localBackupsLoading ? 'set.bak.loading' : 'set.bak.refreshList'), disabled: Boolean(ctx.localBackupsLoading), esc })}
</div>`,
    esc
  })}
<div class="ps-backup-archive-list" aria-busy="${Boolean(ctx.localBackupsLoading)}">
${localBackupList}
</div>
`)}
</div>
</div>
`;
}

export function renderSettingsQuickControls(
  data: OverviewPayload,
  esc: (s: string) => string,
  _backupTip = '',
  ctx?: SettingsExtraCtx
): string {
  const s = data.settings;
  const d = s.layer2Cdp;
  const roster = getMascotRoster(d);
  const st = (key: string, params: Record<string, string | number> = {}) => settingsText(ctx, key, '', params, data);
  const leadPet = resolveMascotName(roster[0] || 'prism-sprite', ctx, data);
  const mascotMeta = !d.enabled
    ? st('set.search.desktopRequired')
    : d.mascot
      ? `${leadPet} (${roster.length}/6)`
      : st('set.common.off');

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
      label: st(`set.motion.${m.id}`),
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

  const customThemeOn = Boolean(s.appearance.customThemeEnabled);
  return `
<div class="ps-stack-8">
${renderPsSectionLabel(st('set.home.quickTitle'), undefined, esc)}
${renderPsPanelCard(
        [
          renderPsSettingRow({ label: st('set.home.uiLanguage'), actionHtml: localeCtrl, esc }),
          renderPsSettingRow({
            label: st('set.app.customTheme'),
            meta: customThemeOn
              ? `${st(d.enabled ? 'set.home.scopeGlobal' : 'set.home.scopePanel')} · ${resolveThemeName(s.appearance.theme, ctx, data)} · ${resolveAccentName(s.appearance.accentPreset, ctx, data)}`
              : st('set.app.customThemeDesc'),
            borderTop: true,
            actionHtml: `
<div class="ps-row-inline-act">
<button type="button" class="ps-inline-jump settings-sec-jump-btn" data-settings-sec="appearance">${renderPsChevronHint(st('set.search.appearance'), esc)}</button>
${renderPsSwitch({
              key: 'appearance.customThemeEnabled',
              label: st('set.app.customTheme'),
              checked: customThemeOn,
              esc
            })}
</div>
`,
            esc
          }),
          renderPsSettingRow({ label: st('set.home.motion'), borderTop: true, actionHtml: motionCtrl, esc }),
          renderPsSettingRow({
            label: st('set.home.pet'),
            meta: mascotMeta,
            borderTop: true,
            disabled: !d.enabled,
            actionHtml: `
<div class="ps-row-inline-act">
${
                  d.enabled
                    ? `<button type="button" class="ps-inline-jump settings-sec-jump-btn" data-settings-sec="desktop" data-target-drawer="settings-desktop-mascot-drawer">${renderPsChevronHint(st('set.mascot.rosterLink'), esc)}</button>`
                    : ''
                }
${renderPsSwitch({
                  key: 'layer2Cdp.mascot',
                  label: st('set.mascot.enable'),
                  checked: d.enabled && d.mascot,
                  disabled: !d.enabled,
                  esc
                })}
</div>
`,
            esc
          }),
          renderPsSettingRow({ label: st('set.home.lowQuota'), borderTop: true, actionHtml: thresholdCtrl, esc })
        ].join('')
      )}
</div>
`;
}

export function renderSettingsModuleGrid(
  data: OverviewPayload,
  esc: (s: string) => string,
  ctx?: SettingsExtraCtx
): string {
  const s = data.settings;
  const d = s.layer2Cdp;
  const at = s.autoTitle;
  const fs = s.fastSuite;
  const locale = resolveSettingsLocale(data, ctx);
  const st = (key: string, params: Record<string, string | number> = {}) => settingsText(ctx, key, '', params, data);
  const { totalCount } = countDesktopEnabled(d);
  const uxEnabled = WORKSPACE_UX_ITEMS.filter(([key]) => s.workspaceUx?.[key]).length;
  const activeUxEnabled = d.enabled ? uxEnabled : 0;
  const perfEnabled = PERFORMANCE_ITEMS.filter(([key]) => s.performance?.[key]).length;
  const fastToolCount = Object.values(fs.tools).filter(Boolean).length;
  const coreEnabled = s.modules.quotaMonitor || s.modules.usageDashboard || s.modules.compactRehydrate;
  const resolvedAt = resolveCliModelAndEffort(at.model, at.effort);
  const up = data.agyFastUpstream;
  const atPresetLoc = getAutoTitleRuleLocalized(getAutoTitleRulePreset(at.rulePreset), locale);
  const agyCliMissing = data.agyCliStatus?.available === false;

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
      title: st('set.search.desktop'),
      summary: st('set.home.modDesktopSummary', {
        desk: d.enabled ? totalCount : 0,
        deskTotal: DESKTOP_SUBFEATURES.length + 1,
        ux: activeUxEnabled,
        uxTotal: WORKSPACE_UX_ITEMS.length
      }),
      enabled: d.enabled,
      rightControlHtml: renderPsStatusBadge(
        d.enabled
          ? st('set.common.itemsRatio', {
              count: totalCount + uxEnabled,
              total: DESKTOP_SUBFEATURES.length + 1 + WORKSPACE_UX_ITEMS.length
            })
          : st('set.common.notEnabled'),
        d.enabled ? 'ok' : 'muted',
        false,
        esc
      )
    },
    {
      sec: 'autotitle',
      icon: 'tag',
      title: st('set.search.autotitle'),
      summary: `${resolvedAt.preset?.id ?? at.model} · ${resolvedAt.effectiveEffort} · ${at.ruleMode === 'custom' && at.customPrompt.trim() ? st('set.home.modAtCustom') : st('set.home.modAtPreset', { name: atPresetLoc.label })}${at.enabled && agyCliMissing ? ` · ${st('set.at.cliMissingBadge')}` : ''}`,
      enabled: at.enabled,
      rightControlHtml: renderPsSwitch({ key: 'autoTitle.enabled', label: st('set.home.modAtAria'), checked: at.enabled, esc })
    },
    {
      sec: 'fast',
      icon: 'zap',
      title: st('set.search.fast'),
      summary: `${st('set.home.modFastSummary', { count: fastToolCount, loading: st(fs.toolLoading === 'eager' ? 'set.home.modFastEager' : 'set.home.modFastLazy') })}${up?.version ? ` · ${up.version}` : ''}`,
      enabled: fs.enabled,
      rightControlHtml: renderPsSwitch({ key: 'fastSuite.enabled', label: st('set.home.modFastAria'), checked: fs.enabled, esc })
    },
    {
      sec: 'core',
      icon: 'activity',
      title: st('set.search.core'),
      summary: st('set.home.modCoreSummary', {
        core: [s.modules.quotaMonitor, s.modules.usageDashboard, s.modules.compactRehydrate].filter(Boolean).length,
        perf: perfEnabled,
        perfTotal: PERFORMANCE_ITEMS.length
      }),
      enabled: coreEnabled,
      rightControlHtml: renderPsSwitch({
        label: st('set.home.modCoreAria'),
        checked: coreEnabled,
        extraAttr: ' data-module-core-toggle="1"',
        esc
      })
    }
  ];

  return `
<div class="ps-stack-8">
${renderPsSectionLabel(st('set.home.modulesTitle'), undefined, esc)}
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

export function renderSettingsAppearanceSection(
  data: OverviewPayload,
  esc: (s: string) => string,
  ctx?: SettingsExtraCtx
): string {
  const s = data.settings;
  const loc = s.localization;
  const d = s.layer2Cdp;
  const st = (key: string, params: Record<string, string | number> = {}) => settingsText(ctx, key, '', params, data);
  const locInfo = resolveLocaleInfo(data);
  const activeLocItem = locInfo.available.find((i) => i.code.toLowerCase() === loc.locale.toLowerCase());
  const activeLocLabel = activeLocItem ? activeLocItem.nativeName : loc.locale;

  const localeOptions = locInfo.available.map((item) => ({
    id: item.code,
    label: item.nativeName,
    btnClass: 'i18n-locale-btn',
    dataAttr: `data-locale="${esc(item.code)}"`,
    title: st('set.app.localeTitle', { name: item.name, code: item.code, count: item.exactCount })
  }));

  const motionCtrl = renderPsSegmented(
    MOTION_SPECS.map((m) => ({
      id: m.id,
      label: st(`set.motion.${m.id}`),
      btnClass: 'motion-pick-btn',
      dataAttr: `data-motion="${m.id}"`
    })),
    s.appearance.motionLevel,
    esc
  );

  const customThemeOn = Boolean(s.appearance.customThemeEnabled);
  const cornerCtrl = renderPsSegmented(
    CORNER_SPECS.map((c) => ({
      id: c.id,
      label: st(`set.corner.${c.id}`),
      btnClass: 'corner-pick-btn',
      dataAttr: `data-corner="${c.id}"`,
      disabled: !customThemeOn
    })),
    s.appearance.cornerStyle || 'balanced',
    esc
  );

  const ambientCtrl = renderPsSegmented(
    AMBIENT_SPECS.map((a) => ({
      id: String(a.id),
      label: a.label,
      btnClass: 'ambient-pick-btn',
      dataAttr: `data-ambient="${a.id}"`,
      disabled: !customThemeOn
    })),
    String(s.appearance.ambientIntensity ?? 70),
    esc
  );

  const bubbleCtrl = renderPsSegmented(
    BUBBLE_SPECS.map((b) => ({
      id: b.id,
      label: st(`set.bubble.${b.id}`),
      btnClass: 'bubble-pick-btn',
      dataAttr: `data-bubble="${b.id}"`,
      disabled: !customThemeOn || s.appearance.surfacePolish === false
    })),
    s.appearance.prismBubbleStyle || 'subtle',
    esc
  );

  const wallpaperCtrl = renderPsSegmented(
    WALLPAPER_SPECS.map((w) => ({
      id: w.id,
      label: st(`set.wallpaper.${w.id}`),
      btnClass: 'wallpaper-pick-btn',
      dataAttr: `data-wallpaper="${w.id}"`,
      disabled: !customThemeOn
    })),
    s.appearance.wallpaperPreset || 'none',
    esc
  );
  const wallpaperOpacity = typeof s.appearance.wallpaperOpacity === 'number' ? s.appearance.wallpaperOpacity : 16;
  const wallpaperDisabled = !customThemeOn || (s.appearance.wallpaperPreset || 'none') === 'none';
  const auroraStrokeWidth = typeof s.appearance.auroraStrokeWidth === 'number' ? s.appearance.auroraStrokeWidth : 2;
  const wallpaperOpacityCtrl = `
<div class="ps-range-inline" data-ghost-control="wallpaper">
<input id="wallpaper-opacity-range" class="ps-range-slider" type="range" min="0" max="45" step="1" value="${wallpaperOpacity}" ${wallpaperDisabled ? 'disabled' : ''} aria-label="${esc(st('set.app.wallpaperOpacity'))}" />
<span id="wallpaper-opacity-val" class="ps-range-val">${wallpaperOpacity}%</span>
</div>`;
  const auroraStrokeCtrl = `
<div class="ps-range-inline">
<span id="aurora-stroke-preview" class="ps-aurora-stroke-preview" style="--aurora-stroke:${auroraStrokeWidth}px" aria-hidden="true"><span>Aurora</span></span>
<input id="aurora-stroke-range" class="ps-range-slider" type="range" min="1" max="4" step="0.5" value="${auroraStrokeWidth}" aria-label="${esc(st('set.app.auroraStrokeWidth'))}" />
<span id="aurora-stroke-val" class="ps-range-val">${auroraStrokeWidth.toFixed(1)}px</span>
</div>`;

  const reservedCodes = locInfo.reservedFuture.map((r) => r.code).join(' / ');
  const legacyBodyHtml = `
<div class="ps-stack-12${customThemeOn ? '' : ' is-disabled'}">
<div class="ps-theme-groups">
<div class="ps-theme-group">
<div class="ps-theme-group-head">
<span class="ps-theme-group-title">${esc(st('set.app.lightThemes'))}</span>
<span class="ps-theme-group-count">${esc(st('set.app.setCount', { count: LIGHT_THEME_SPECS.length }))}</span>
</div>
<div class="ps-theme-grid">
${LIGHT_THEME_SPECS.map((t) => renderThemeSwatchCard(t, s.appearance.theme, esc, ctx, data, !customThemeOn)).join('')}
</div>
</div>
<div class="ps-theme-group">
<div class="ps-theme-group-head">
<span class="ps-theme-group-title">${esc(st('set.app.darkThemes'))}</span>
<span class="ps-theme-group-count">${esc(st('set.app.setCount', { count: DARK_THEME_SPECS.length }))}</span>
</div>
<div class="ps-theme-grid">
${DARK_THEME_SPECS.map((t) => renderThemeSwatchCard(t, s.appearance.theme, esc, ctx, data, !customThemeOn)).join('')}
</div>
</div>
${AUTO_THEME_SPEC ? `<div class="ps-theme-group">${renderThemeSwatchCard(AUTO_THEME_SPEC, s.appearance.theme, esc, ctx, data, !customThemeOn)}</div>` : ''}
</div>
${[
            renderPsSettingRow({
              label: st('set.app.accent'),
              borderTop: true,
              disabled: !customThemeOn,
              actionHtml: `
<div class="ps-accent-pills">
${ACCENT_SPECS.map((a) => {
                    const active = s.appearance.accentPreset === a.id;
                    const dotHtml = a.multi
                      ? '<span class="ps-multi-dot" aria-hidden="true"><i style="background:#38bdf8"></i><i style="background:#a78bfa"></i></span>'
                      : `<span class="ps-dot-8" style="background:${a.dot}" aria-hidden="true"></span>`;
                    return `<button type="button" class="ps-accent-pill accent-pick-btn${active ? ' is-active' : ''}" data-accent="${a.id}" aria-pressed="${active ? 'true' : 'false'}"${customThemeOn ? '' : ' disabled'}>${dotHtml}<span>${esc(st(`set.accent.${a.id}`))}</span></button>`;
                  }).join('')}
</div>
`,
              esc
            }),
            renderPsSettingRow({
              label: st('set.app.cornerStyle'),
              meta: st('set.app.cornerStyleDesc'),
              borderTop: true,
              disabled: !customThemeOn,
              actionHtml: cornerCtrl,
              esc
            }),
            renderPsSettingRow({
              label: st('set.app.ambientIntensity'),
              meta: st('set.app.ambientIntensityDesc'),
              borderTop: true,
              disabled: !customThemeOn,
              actionHtml: ambientCtrl,
              esc
            }),
            renderPsSettingRow({
              label: st('set.app.surfacePolish'),
              meta: st('set.app.surfacePolishDesc'),
              borderTop: true,
              disabled: !customThemeOn,
              actionHtml: renderPsSwitch({
                key: 'appearance.surfacePolish',
                label: st('set.app.surfacePolish'),
                checked: customThemeOn && s.appearance.surfacePolish !== false,
                disabled: !customThemeOn,
                esc
              }),
              esc
            }),
            renderPsSettingRow({
              label: st('set.app.bubbleStyle'),
              meta: st('set.app.bubbleStyleDesc'),
              borderTop: true,
              disabled: !customThemeOn || s.appearance.surfacePolish === false,
              actionHtml: bubbleCtrl,
              esc
            }),
            renderPsSettingRow({
              label: st('set.app.wallpaperPreset'),
              meta: st('set.app.wallpaperPresetDesc'),
              borderTop: true,
              disabled: !customThemeOn,
              actionHtml: wallpaperCtrl,
              esc
            }),
            renderPsSettingRow({
              label: st('set.app.wallpaperOpacity'),
              meta: st('set.app.wallpaperOpacityDesc'),
              borderTop: true,
              disabled: wallpaperDisabled,
              actionHtml: wallpaperOpacityCtrl,
              esc
            })
          ].join('')}
</div>`;

  return `
<div class="ps-stack-16">
${renderPsPageHeader(
        st('set.search.appearance'),
        customThemeOn
          ? `${resolveThemeName(s.appearance.theme, ctx, data)} · ${resolveAccentName(s.appearance.accentPreset, ctx, data)} · ${activeLocLabel}`
          : `${st('set.app.scopeHost')} · ${activeLocLabel}`,
        renderPsStatusBadge(
          st(!customThemeOn ? 'set.app.scopeHost' : d.enabled ? 'set.app.scopeGlobal' : 'set.app.scopePanel'),
          customThemeOn && d.enabled ? 'ok' : 'muted',
          false,
          esc
        ),
        esc
      )}

<div class="ps-stack-8">
${renderPsPanelCard(
          [
            renderPsSettingRow({
              label: st('set.app.customTheme'),
              meta: st('set.app.customThemeDesc'),
              actionHtml: renderPsSwitch({
                key: 'appearance.customThemeEnabled',
                label: st('set.app.customTheme'),
                checked: customThemeOn,
                esc
              }),
              esc
            }),
            renderPsSettingRow({
              label: st('set.app.exportNative'),
              meta: st('set.app.exportNativeDesc'),
              borderTop: true,
              actionHtml: `<button type="button" id="export-native-theme-btn" class="ps-btn">${esc(st('set.app.exportNativeBtn'))}</button>`,
              esc
            })
          ].join('')
        )}
<div id="export-native-theme-tip" class="ps-hint-line" hidden></div>
</div>

<div class="ps-stack-8">
${renderPsSectionLabel(st('set.app.effectsSection'), undefined, esc)}
${renderPsPanelCard(
          [
            renderPsSettingRow({
              label: st('set.home.motion'),
              meta: st('set.app.motionDesc'),
              actionHtml: motionCtrl,
              esc
            }),
            renderPsSettingRow({
              label: st('set.app.auroraStrokeWidth'),
              meta: st('set.app.auroraStrokeWidthDesc'),
              borderTop: true,
              actionHtml: auroraStrokeCtrl,
              esc
            }),
            renderPsSettingRow({
              label: st('set.app.streamInkFade'),
              meta: st('set.app.streamInkFadeDesc'),
              borderTop: true,
              actionHtml: renderPsSwitch({
                key: 'appearance.streamInkFade',
                label: st('set.app.streamInkFade'),
                checked: s.appearance.streamInkFade !== false,
                esc
              }),
              esc
            }),
            `<div class="ps-grid-2-flush has-top">
${renderPsSettingGridCell({
                label: st('set.app.vial'),
                meta: st('set.app.vialDesc'),
                actionHtml: renderPsSwitch({
                  key: 'appearance.vialAnimation',
                  label: st('set.app.vial'),
                  checked: s.appearance.vialAnimation,
                  esc
                }),
                esc
              })}
${renderPsSettingGridCell({
                label: st('set.app.compact'),
                meta: st('set.app.compactDesc'),
                borderLeft: true,
                actionHtml: renderPsSwitch({
                  key: 'appearance.compactDensity',
                  label: st('set.app.compact'),
                  checked: s.appearance.compactDensity,
                  esc
                }),
                esc
              })}
</div>`,
            renderPsSettingRow({
              label: st('set.app.hideAccountIdentity'),
              meta: st('set.app.hideAccountIdentityDesc'),
              borderTop: true,
              actionHtml: renderPsSwitch({
                key: 'appearance.hideAccountIdentity',
                label: st('set.app.hideAccountIdentity'),
                checked: Boolean(s.appearance.hideAccountIdentity),
                esc
              }),
              esc
            })
          ].join('')
        )}
</div>

${renderSettingsDrawer({
    id: 'settings-legacy-theme-drawer',
    icon: 'palette',
    title: st('set.app.legacyThemeDrawer'),
    meta: customThemeOn
      ? `${resolveThemeName(s.appearance.theme, ctx, data)} · ${st('set.app.setCount', { count: PRISM_THEME_SPECS.length })}`
      : st('set.app.legacyThemeOff'),
    open: customThemeOn || ctx?.openDesktopDrawerId === 'settings-legacy-theme-drawer',
    bodyHtml: legacyBodyHtml,
    esc
  })}

<div class="ps-stack-8">
${renderPsSectionLabel(st('set.app.langSection'), undefined, esc)}
${renderPsPanelCard(
          [
            renderPsSettingRow({
              label: st('set.home.uiLanguage'),
              actionHtml: renderPsSegmented(localeOptions, loc.locale, esc),
              esc
            }),
            `<div class="ps-grid-3-flush has-top">
${renderPsSettingGridCell({
                label: st('set.app.i18nToggle'),
                meta: st('set.app.i18nToggleDesc'),
                actionHtml: renderPsSwitch({
                  key: 'localization.enabled',
                  label: st('set.app.i18nToggleAria'),
                  checked: loc.enabled,
                  esc
                }),
                esc
              })}
${renderPsSettingGridCell({
                label: st('set.app.hostUi'),
                meta: d.enabled ? st('set.app.hostUiDesc') : st('set.search.desktopRequired'),
                borderLeft: true,
                disabled: !d.enabled,
                actionHtml: renderPsSwitch({
                  key: 'localization.translateHostUi',
                  label: st('set.app.hostUi'),
                  checked: loc.translateHostUi,
                  disabled: !d.enabled,
                  esc
                }),
                esc
              })}
${renderPsSettingGridCell({
                label: st('set.app.pluginUi'),
                meta: st('set.app.pluginUiDesc'),
                borderLeft: true,
                actionHtml: renderPsSwitch({
                  key: 'localization.translatePluginUi',
                  label: st('set.app.pluginUi'),
                  checked: loc.translatePluginUi,
                  esc
                }),
                esc
              })}
</div>`,
            renderPsSettingRow({
              label: st('set.app.hideVoiceBtn'),
              meta: d.enabled ? st('set.app.hideVoiceBtnDesc') : st('set.search.desktopRequired'),
              borderTop: true,
              disabled: !d.enabled,
              actionHtml: renderPsSwitch({
                key: 'layer2Cdp.hideVoiceButton',
                label: st('set.app.hideVoiceBtn'),
                checked: Boolean(d.hideVoiceButton),
                disabled: !d.enabled,
                esc
              }),
              esc
            }),
            renderPsSettingRow({
              label: st('set.app.extPacks'),
              meta: st('set.app.extPacksDesc', { codes: reservedCodes }),
              borderTop: true,
              actionHtml: `
<div class="ps-btn-row">
${renderPsActionButton({ id: 'i18n-export-template-btn', label: st('set.app.exportTpl'), esc })}
${renderPsActionButton({ id: 'i18n-rescan-btn', label: st('set.app.rescan'), esc })}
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

function renderSettingsDrawer(opts: {
  id: string;
  icon: SettingsIconName;
  title: string;
  meta?: string;
  open?: boolean;
  bodyHtml: string;
  bodyClass?: string;
  esc: (s: string) => string;
}): string {
  const { id, icon, title, meta, open = false, bodyHtml, bodyClass = 'ps-drawer-content-flush', esc } = opts;
  return `<details id="${esc(id)}" class="ps-card ps-drawer"${open ? ' open' : ''}>
<summary class="ps-row ps-drawer-summary"><span class="ps-nav-left">${renderSettingsIcon(icon, 15)}<span>${esc(title)}</span></span><span class="ps-drawer-summary-end">${meta ? `<span class="ps-drawer-meta ps-tabular">${esc(meta)}</span>` : ''}${renderSettingsIcon('chevron-down', 14, 'ps-drawer-chev')}</span></summary>
<div class="${bodyClass}">${bodyHtml}</div>
</details>`;
}

function renderWorkspaceUxDrawers(data: OverviewPayload, esc: (s: string) => string, ctx?: SettingsExtraCtx): string {
  const ux = data.settings.workspaceUx;
  const desktopEnabled = Boolean(data.settings.layer2Cdp?.enabled);
  const t = (key: string, fallback = '', params = {}) => settingsText(ctx, `set.ux.${key}`, fallback, params, data);
  const desktopRequiredLabel = settingsText(ctx, 'set.search.desktopRequired', '', {}, data);
  const groups = [
    ['files', 'settings-ux-files-drawer', 'search', '文件与快览', ['quickLookEnabled', 'quickLookSingleClickOpen', 'pathHoverPreviewEnabled']],
    ['space', 'settings-ux-space-drawer', 'activity', '空间与分区导航', ['quickSwitcherEnabled', 'sidebarBadgesEnabled', 'edgeDockEnabled', 'taxonomyEnabled', 'sidebarTreeEnabled', 'dragDropEnabled', 'forkInheritTaxonomy', 'sidebarForkTreeEnabled']]
  ] as const;
  return groups.map(([id, drawerId, icon, label, keys]) => {
    const items = WORKSPACE_UX_ITEMS.filter(([key]) => (keys as readonly string[]).includes(key));
    const enabled = items.filter(([key]) => ux?.[key]).length;
    const rows = items.map(([key, title, meta], index) => renderPsSettingGridCell({
      label: t(key, title), meta: t(`${key}Desc`, meta), borderTop: index >= 2, borderLeft: index % 2 === 1,
      actionHtml: renderPsSwitch({ key: `workspaceUx.${key}`, label: t(key, title), checked: Boolean(ux?.[key]), esc }), esc
    })).join('');
    const noticeHtml = !desktopEnabled
      ? `<div class="ps-update-notice" role="status">${esc(t('requiresDesktop'))}</div>`
      : '';
    const bodyHtml = `${noticeHtml}<div class="ps-grid-2-flush ps-ux-grid${items.length % 2 ? ' is-odd' : ''}">${rows}</div>
${id === 'space' ? renderPsSettingRow({ label: t('quickSwitcherShortcut'), meta: t('quickSwitcherShortcutDesc'), borderTop: true,
      actionHtml: renderPsSegmented([['mod+shift+k', '⌘⇧K'], ['mod+k', '⌘K'], ['alt+space', '⌥Space']].map(([shortcut, title]) => ({ id: shortcut, label: title, btnClass: 'ux-shortcut-btn', dataAttr: `data-ux-shortcut="${shortcut}"` })), ux?.quickSwitcherShortcut ?? 'mod+shift+k', esc), esc }) : ''}`;
    const countMeta = t('enabledCount', '', { count: enabled, total: items.length });
    return renderSettingsDrawer({
      id: drawerId,
      icon,
      title: t(id, label),
      meta: desktopEnabled ? countMeta : `${countMeta} · ${desktopRequiredLabel}`,
      open: ctx?.openDesktopDrawerId === drawerId,
      bodyHtml,
      esc
    });
  }).join('');
}

interface SettingsFolderTreeNode {
  id: string;
  projectKey: string;
  parentId: string | null;
  name: string;
  color?: string;
  sortOrder: number;
  directSessions: number;
  totalSessions: number;
  path: string;
  depth: number;
  children: SettingsFolderTreeNode[];
}

interface SettingsFolderProjectGroup {
  projectKey: string;
  label: string;
  roots: SettingsFolderTreeNode[];
  flat: SettingsFolderTreeNode[];
  totalCount: number;
}

function compareSettingsFolders(
  left: Pick<SettingsFolderTreeNode, 'id' | 'name' | 'sortOrder'>,
  right: Pick<SettingsFolderTreeNode, 'id' | 'name' | 'sortOrder'>
): number {
  return left.sortOrder - right.sortOrder || left.name.localeCompare(right.name) || left.id.localeCompare(right.id);
}

const SETTINGS_UUID_RE = UUID_PROJECT_KEY_RE;

export function resolveSettingsCanonicalProjectKey(projectKey: string, aliases?: Record<string, string>): string {
  return resolveCanonicalAliasFromMap(projectKey, aliases);
}

function resolveSettingsProjectLabel(
  projectKey: string,
  labels?: Record<string, string>,
  aliases?: Record<string, string>
): string {
  const mapped = labels && Object.hasOwn(labels, projectKey) ? labels[projectKey]?.trim() : '';
  if (mapped) return mapped;
  const aliasTarget = resolveSettingsCanonicalProjectKey(projectKey, aliases);
  const aliasLabel = aliasTarget && labels && Object.hasOwn(labels, aliasTarget) ? labels[aliasTarget]?.trim() : '';
  return aliasLabel || projectKey;
}

/** 按项目与同级 sortOrder 构造有序分区树，供分区列表、排序操作和归类下拉复用同一顺序。 */
function buildSortedFolderGroups(
  store: SessionTaxonomyStore | null | undefined,
  projectLabels?: Record<string, string>,
  projectAliases?: Record<string, string>
): SettingsFolderProjectGroup[] {
  const folders = store?.folders ?? [];
  if (!folders.length) return [];
  const sessionCounts = new Map<string, number>();
  for (const session of Object.values(store?.sessions ?? {})) {
    if (session.folderId) sessionCounts.set(session.folderId, (sessionCounts.get(session.folderId) ?? 0) + 1);
  }
  const byProject = new Map<string, typeof folders>();
  const pathGroupKeyMap = new Map<string, string>();
  for (const folder of folders) {
    // 同一项目下历史路径键分区与新建官方 UUID 分区通过别名归并；无 UUID 别名时同规范化路径（如尾斜杠差异）亦归并同一分组。
    let canonicalKey = resolveSettingsCanonicalProjectKey(folder.projectKey, projectAliases);
    if (!SETTINGS_UUID_RE.test(canonicalKey)) {
      const normPath = normalizeWorkspacePathKey(canonicalKey);
      if (normPath) {
        const existingGroupKey = pathGroupKeyMap.get(normPath);
        if (existingGroupKey) canonicalKey = existingGroupKey;
        else pathGroupKeyMap.set(normPath, canonicalKey);
      }
    }
    const list = byProject.get(canonicalKey) ?? [];
    list.push(folder);
    byProject.set(canonicalKey, list);
  }
  const groups: SettingsFolderProjectGroup[] = [];
  for (const [projectKey, list] of byProject.entries()) {
    const nodeMap = new Map<string, SettingsFolderTreeNode>();
    for (const folder of list) {
      nodeMap.set(folder.id, {
        id: folder.id,
        projectKey: folder.projectKey,
        parentId: folder.parentId ?? null,
        name: folder.name,
        color: folder.color,
        sortOrder: folder.sortOrder,
        directSessions: sessionCounts.get(folder.id) ?? 0,
        totalSessions: sessionCounts.get(folder.id) ?? 0,
        path: folder.name,
        depth: 0,
        children: []
      });
    }
    // 断环保护：损坏数据的循环引用降级为根分区，避免界面陷入死循环。
    for (const node of nodeMap.values()) {
      const seen = new Set([node.id]);
      let cur = node.parentId;
      while (cur) {
        const parent = nodeMap.get(cur);
        if (!parent || seen.has(parent.id)) {
          node.parentId = null;
          break;
        }
        seen.add(parent.id);
        cur = parent.parentId;
      }
    }
    const roots: SettingsFolderTreeNode[] = [];
    for (const node of nodeMap.values()) {
      const parent = node.parentId ? nodeMap.get(node.parentId) : undefined;
      if (parent) parent.children.push(node);
      else roots.push(node);
    }
    const flat: SettingsFolderTreeNode[] = [];
    const visit = (nodes: SettingsFolderTreeNode[], depth: number, prefix: string): number => {
      nodes.sort(compareSettingsFolders);
      let subtotal = 0;
      for (const node of nodes) {
        node.depth = depth;
        node.path = prefix ? `${prefix} / ${node.name}` : node.name;
        flat.push(node);
        const childSessions = visit(node.children, depth + 1, node.path);
        node.totalSessions = node.directSessions + childSessions;
        subtotal += node.totalSessions;
      }
      return subtotal;
    };
    visit(roots, 0, '');
    groups.push({
      projectKey,
      label: resolveSettingsProjectLabel(projectKey, projectLabels, projectAliases),
      roots,
      flat,
      totalCount: list.length
    });
  }
  return groups.sort((left, right) => left.label.localeCompare(right.label) || left.projectKey.localeCompare(right.projectKey));
}

function renderFoldersDrawer(data: OverviewPayload, esc: (s: string) => string, ctx?: SettingsExtraCtx): string {
  const t = (key: string, fallback = '', params: Record<string, string | number> = {}) => settingsText(ctx, `set.folders.${key}`, fallback, params, data);
  const store = ctx?.taxonomyStore;
  const labels = ctx?.taxonomyProjectLabels;
  const aliases = ctx?.taxonomyProjectAliases;
  const groups = buildSortedFolderGroups(store, labels, aliases);
  const disabled = ctx?.taxonomyLoading ? ' disabled' : '';
  const totalFolders = store?.folders.length ?? 0;
  const meta = ctx?.taxonomyLoading
    ? t('loading')
    : store
      ? t('folderCount', '', { count: totalFolders })
      : settingsText(ctx, 'set.common.clickExpand', '', {}, data);

  const renderSiblingNodes = (nodes: SettingsFolderTreeNode[], projectKey: string, parentId: string | null, groupTotalCount: number): string => {
    if (!nodes.length) return '';
    const canDrag = (groupTotalCount > 1 || parentId !== null) && !ctx?.taxonomyLoading;
    return `<div class="ps-folder-sibling-list" data-project-key="${esc(projectKey)}" data-parent-id="${esc(parentId ?? '')}">${nodes.map((node, index) => {
      const color = /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(node.color ?? '') ? node.color! : 'var(--accent)';
      const editing = ctx?.folderEditingId === node.id;
      const upDisabled = index === 0 || Boolean(ctx?.taxonomyLoading);
      const downDisabled = index === nodes.length - 1 || Boolean(ctx?.taxonomyLoading);
      const moveOutBtn = parentId !== null
        ? `<button type="button" class="ps-btn ps-btn-secondary ps-btn-icon-label folder-move-out-btn" data-folder-id="${esc(node.id)}" data-project-key="${esc(projectKey)}" data-parent-id="${esc(parentId)}" title="${esc(t('moveOut'))}"${disabled}>${renderSettingsIcon('arrow-up-circle', 13)}<span>${esc(t('moveOut'))}</span></button>`
        : '';
      return `<div class="ps-folder-node" data-folder-id="${esc(node.id)}" data-project-key="${esc(projectKey)}" data-parent-id="${esc(parentId ?? '')}" data-depth="${node.depth}">
<div class="ps-folder-row" data-folder-id="${esc(node.id)}" data-project-key="${esc(projectKey)}" data-parent-id="${esc(parentId ?? '')}" style="--folder-depth:${Math.min(node.depth, 5)}">
<span class="ps-folder-drag-handle${canDrag ? '' : ' is-disabled'}" draggable="${canDrag ? 'true' : 'false'}" data-folder-id="${esc(node.id)}" data-project-key="${esc(projectKey)}" data-parent-id="${esc(parentId ?? '')}" title="${esc(t('dragHandle', '', { name: node.name }))}" aria-label="${esc(t('dragHandle', '', { name: node.name }))}">${renderSettingsIcon('grip-vertical', 14)}</span>
<span class="ps-folder-dot" style="background:${color}" aria-hidden="true"></span>
<div class="ps-folder-copy">${editing
        ? `<input id="folder-rename-input" class="ps-input ps-folder-rename-input" data-folder-id="${esc(node.id)}" value="${esc(node.name)}" maxlength="80" autocomplete="off"${disabled}>`
        : `<span class="ps-folder-name">${esc(node.name)}</span><span class="ps-folder-meta ps-tabular">#${index + 1} · ${esc(t('sessionsCount', '', { count: node.totalSessions }))}</span>`}</div>
<div class="ps-btn-row ps-folder-actions">${editing
        ? `<button type="button" class="ps-btn ps-btn-primary folder-rename-save-btn" data-folder-id="${esc(node.id)}"${disabled}>${esc(t('saveRename'))}</button><button type="button" class="ps-btn ps-btn-secondary folder-rename-cancel-btn"${disabled}>${esc(t('cancel'))}</button>`
        : `${moveOutBtn}<button type="button" class="ps-btn ps-btn-secondary ps-btn-icon-label folder-move-up-btn" data-folder-id="${esc(node.id)}" data-project-key="${esc(projectKey)}" data-parent-id="${esc(parentId ?? '')}" aria-label="${esc(`${t('moveUp')} ${node.name}`)}" title="${esc(t('moveUp'))}"${upDisabled ? ' disabled' : ''}>${renderSettingsIcon('arrow-up', 13)}<span>${esc(t('moveUp'))}</span></button><button type="button" class="ps-btn ps-btn-secondary ps-btn-icon-label folder-move-down-btn" data-folder-id="${esc(node.id)}" data-project-key="${esc(projectKey)}" data-parent-id="${esc(parentId ?? '')}" aria-label="${esc(`${t('moveDown')} ${node.name}`)}" title="${esc(t('moveDown'))}"${downDisabled ? ' disabled' : ''}>${renderSettingsIcon('arrow-down', 13)}<span>${esc(t('moveDown'))}</span></button><button type="button" class="ps-btn ps-btn-secondary folder-rename-btn" data-folder-id="${esc(node.id)}"${disabled}>${esc(t('rename'))}</button><button type="button" class="ps-btn ps-btn-secondary folder-delete-btn" data-folder-id="${esc(node.id)}"${disabled}>${esc(t('delete'))}</button>`}</div>
</div>${renderSiblingNodes(node.children, projectKey, node.id, groupTotalCount)}</div>`;
    }).join('')}</div>`;
  };

  // 优先收集官方 UUID 项目（来自 projectLabels、已归并分组与最近工作区），避免首装或历史兼容时重复列出裸路径。
  const projectOptions = new Map<string, string>();
  const seenNormalizedPaths = new Set<string>();
  for (const [pid, label] of Object.entries(labels ?? {})) {
    const cleanPid = normalizeUuidProjectKey(pid);
    if (SETTINGS_UUID_RE.test(cleanPid)) {
      projectOptions.set(cleanPid, label.trim() || cleanPid);
    }
  }
  for (const group of groups) {
    const canonicalKey = resolveSettingsCanonicalProjectKey(group.projectKey, aliases);
    const normGroupPath = normalizeWorkspacePathKey(canonicalKey);
    if (normGroupPath && seenNormalizedPaths.has(normGroupPath)) continue;
    if (!projectOptions.has(canonicalKey)) {
      projectOptions.set(canonicalKey, resolveSettingsProjectLabel(canonicalKey, labels, aliases) || group.label);
    }
    if (normGroupPath) seenNormalizedPaths.add(normGroupPath);
  }
  for (const ws of data.recentWorkspaces ?? []) {
    const aliasPid = ws.path ? resolveSettingsCanonicalProjectKey(ws.path, aliases) : '';
    const candidatePid =
      (ws.projectId && SETTINGS_UUID_RE.test(ws.projectId) ? normalizeUuidProjectKey(ws.projectId) : '') ||
      (SETTINGS_UUID_RE.test(aliasPid) ? normalizeUuidProjectKey(aliasPid) : '');
    if (candidatePid) {
      if (!projectOptions.has(candidatePid)) {
        const resolvedLabel = resolveSettingsProjectLabel(candidatePid, labels, aliases);
        projectOptions.set(candidatePid, resolvedLabel !== candidatePid ? resolvedLabel : (ws.name || ws.path));
      }
      continue;
    }
    // 已知共享同一目录的多项目 UUID 已通过 projectLabels 展示，跳过裸路径避免歧义；其余无 UUID 的独立目录按规范化路径去重后保留兜底。
    if (ws.sharedProjects) continue;
    const normWsPath = ws.path ? normalizeWorkspacePathKey(ws.path) : '';
    if (ws.path && !projectOptions.has(ws.path) && (!normWsPath || !seenNormalizedPaths.has(normWsPath))) {
      projectOptions.set(ws.path, ws.name || ws.path);
      if (normWsPath) seenNormalizedPaths.add(normWsPath);
    }
  }
  const projectEntries = [...projectOptions.entries()];
  const parentOptions = groups.flatMap((group) => group.flat.map((node) => ({
    id: node.id,
    projectKey: group.projectKey,
    label: `${group.label} / ${node.path}`
  })));

  const listHtml = ctx?.taxonomyLoading
    ? `<p class="ps-foot-hint">${esc(t('loading'))}</p>`
    : groups.length
      ? groups.map((group) => `<section class="ps-folder-project-group" data-project-key="${esc(group.projectKey)}"><div class="ps-folder-project-head" data-project-key="${esc(group.projectKey)}" data-drop-root="true"><span class="ps-folder-project-name">${esc(group.label)}</span><span class="ps-badge is-muted ps-tabular">${esc(t('folderCount', '', { count: group.totalCount }))}</span></div>${renderSiblingNodes(group.roots, group.projectKey, null, group.totalCount)}</section>`).join('')
      : `<p class="ps-foot-hint">${esc(t('empty'))}</p>`;

  const projectControlHtml = projectEntries.length
    ? renderPsSelect({
        id: 'folder-create-project',
        disabled: Boolean(ctx?.taxonomyLoading),
        optionsHtml: projectEntries.map(([key, label]) => `<option value="${esc(key)}">${esc(label)}</option>`).join('')
      })
    : `<input id="folder-create-project" class="ps-input" placeholder="/path/to/workspace" autocomplete="off"${disabled}>`;

  const missingDeps: string[] = [];
  if (!data.settings.layer2Cdp?.enabled) missingDeps.push(settingsText(ctx, 'set.search.desktop', '', {}, data));
  if (data.settings.workspaceUx?.taxonomyEnabled === false) missingDeps.push(settingsText(ctx, 'set.ux.taxonomyEnabled', '', {}, data));
  if (data.settings.workspaceUx?.sidebarTreeEnabled === false) missingDeps.push(settingsText(ctx, 'set.ux.sidebarTreeEnabled', '', {}, data));
  const treeDepWarnHtml = missingDeps.length
    ? `<div class="ps-update-notice" role="status">${esc(t('treeRequiresHint', '', { missing: missingDeps.join(' / ') }))}</div>`
    : '';

  const bodyHtml = `${treeDepWarnHtml}<div class="ps-btn-row">${renderPsActionButton({ id: 'folders-refresh-btn', label: t('refresh'), disabled: ctx?.taxonomyLoading, esc })}</div>
<p class="ps-foot-hint">${esc(t('hint'))}</p>
<div class="ps-folder-groups" aria-busy="${Boolean(ctx?.taxonomyLoading)}">${listHtml}</div>
<div class="ps-folder-create-grid">
<label class="ps-stack-8" for="folder-create-project">${esc(t('project'))}${projectControlHtml}</label>
<label class="ps-stack-8" for="folder-create-parent">${esc(t('parent'))}${renderPsSelect({
    id: 'folder-create-parent',
    disabled: Boolean(ctx?.taxonomyLoading),
    optionsHtml: `<option value="">${esc(t('topLevel'))}</option>${parentOptions.map((item) => `<option value="${esc(item.id)}" data-project-key="${esc(item.projectKey)}">${esc(item.label)}</option>`).join('')}`
  })}</label>
<label class="ps-stack-8 ps-form-wide" for="folder-create-name">${esc(t('name'))}<input id="folder-create-name" class="ps-input" maxlength="80" placeholder="${esc(t('namePlaceholder'))}" autocomplete="off"${disabled}></label>
</div>
<div class="ps-btn-row">${renderPsActionButton({ id: 'folder-add-btn', label: t('add'), variant: 'primary', disabled: ctx?.taxonomyLoading, esc })}</div>
<div id="folders-action-out" class="ps-inline-feedback" role="status">${esc(ctx?.taxonomyFoldersTip || '')}</div>`;

  return renderSettingsDrawer({
    id: 'settings-folders-drawer',
    icon: 'folder',
    title: t('title'),
    meta,
    open: Boolean(ctx?.folderEditingId || ctx?.taxonomyFoldersTip || ctx?.openDesktopDrawerId === 'settings-folders-drawer'),
    bodyHtml,
    bodyClass: 'ps-stack-8 ps-drawer-body',
    esc
  });
}

function renderAutoRulesDrawer(esc: (s: string) => string, ctx?: SettingsExtraCtx): string {
  const t = (key: string, fallback = '') => settingsText(ctx, `set.rules.${key}`, fallback);
  const store = ctx?.taxonomyStore;
  const sortedGroups = buildSortedFolderGroups(store, ctx?.taxonomyProjectLabels, ctx?.taxonomyProjectAliases);
  const disabled = ctx?.taxonomyLoading ? ' disabled' : '';
  const meta = ctx?.taxonomyLoading
    ? t('loading')
    : store
      ? settingsText(ctx, 'set.rules.count', '', { count: store.autoRules.length })
      : settingsText(ctx, 'set.common.clickExpand');
  const bodyHtml = `<div class="ps-btn-row">${renderPsActionButton({ id: 'autorules-refresh-btn', label: t('refresh'), disabled: ctx?.taxonomyLoading, esc })}</div>
<div aria-busy="${Boolean(ctx?.taxonomyLoading)}">${ctx?.taxonomyLoading ? `<p class="ps-foot-hint">${esc(t('loading'))}</p>` : (store?.autoRules ?? []).map((rule) => `<div class="ps-row"><div class="ps-row-copy"><span class="ps-row-label">${esc(rule.name)}</span><span class="ps-row-meta">${esc(t(rule.matchType === 'regex' ? 'regex' : 'keyword', rule.matchType))} · ${esc(rule.pattern)}</span></div><div class="ps-btn-row">
<button type="button" class="ps-btn ps-btn-secondary autorule-toggle-btn" data-rule-id="${esc(rule.id)}" aria-pressed="${rule.enabled}">${esc(t(rule.enabled ? 'disable' : 'enable', rule.enabled ? '停用' : '启用'))}</button>
<button type="button" class="ps-btn ps-btn-secondary autorule-delete-btn" data-rule-id="${esc(rule.id)}">${esc(t('delete'))}</button></div></div>`).join('') || `<p class="ps-foot-hint">${esc(t('empty'))}</p>`}</div>
<div class="ps-drawer-form-grid"><label class="ps-stack-8" for="autorule-name">${esc(t('name'))}<input id="autorule-name" class="ps-input" autocomplete="off"${disabled}></label>
<label class="ps-stack-8" for="autorule-match-type">${esc(t('match'))}${renderPsSelect({
    id: 'autorule-match-type',
    disabled: Boolean(ctx?.taxonomyLoading),
    optionsHtml: `<option value="keyword">${esc(t('keyword'))}</option><option value="regex">${esc(t('regex'))}</option>`
  })}</label>
<label class="ps-stack-8" for="autorule-pattern">${esc(t('pattern'))}<input id="autorule-pattern" class="ps-input" autocomplete="off"${disabled}></label>
<label class="ps-stack-8" for="autorule-folder">${esc(t('folder'))}${renderPsSelect({
    id: 'autorule-folder',
    disabled: Boolean(ctx?.taxonomyLoading),
    optionsHtml: `<option value="">${esc(t('keepFolder'))}</option>${sortedGroups.flatMap((group) => group.flat.map((node) => `<option value="${esc(node.id)}">${esc(group.label)} / ${esc(node.path)}</option>`)).join('')}`
  })}</label>
<fieldset id="autorule-tags" class="ps-form-wide ps-tag-options"${disabled}><legend>${esc(t('tags'))}</legend>
${(store?.tags ?? []).map((tag) => `<label class="ps-check-pill"><input type="checkbox" class="autorule-tag-chk" data-tag-id="${esc(tag.id)}"${disabled}>${esc(tag.name)}</label>`).join('') || `<p class="ps-foot-hint">${esc(t('tagsEmpty'))}</p>`}</fieldset></div>
<div class="ps-btn-row">${renderPsActionButton({ id: 'autorule-add-btn', label: t('add'), variant: 'primary', disabled: ctx?.taxonomyLoading, esc })}</div>
<div id="autorules-action-out" class="ps-inline-feedback" role="status">${esc(ctx?.taxonomyRulesTip || '')}</div>`;
  return renderSettingsDrawer({
    id: 'settings-autorules-drawer',
    icon: 'tag',
    title: t('title'),
    meta,
    open: Boolean(ctx?.taxonomyRulesTip || ctx?.openDesktopDrawerId === 'settings-autorules-drawer'),
    bodyHtml,
    bodyClass: 'ps-stack-8 ps-drawer-body',
    esc
  });
}

function renderPerformanceSettings(data: OverviewPayload, esc: (s: string) => string, ctx?: SettingsExtraCtx): string {
  const performance = data.settings.performance;
  const t = (key: string, fallback = '') => settingsText(ctx, `set.perf.${key}`, fallback);
  return `<div class="ps-stack-8 ps-performance-settings">${renderPsSectionLabel(t('title'), t('live'), esc)}
${renderPsPanelCard(`<div class="ps-grid-2-flush ps-performance-grid">${PERFORMANCE_ITEMS.map(([key, label, meta], index) => renderPsSettingGridCell({
      label: t(key, label), meta: t(`${key}Desc`, meta), borderTop: index > 1, borderLeft: index % 2 === 1,
      actionHtml: renderPsSwitch({ key: `performance.${key}`, label: t(key, label), checked: Boolean(performance?.[key]), esc }), esc
    })).join('')}</div>`)}</div>`;
}

function formatStorageBytes(bytes: number): string {
  const value = Number.isFinite(bytes) ? Math.max(0, bytes) : 0;
  if (value >= 1024 ** 3) return `${(value / 1024 ** 3).toFixed(2)} GB`;
  if (value >= 1024 ** 2) return `${(value / 1024 ** 2).toFixed(1)} MB`;
  if (value >= 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${Math.round(value)} B`;
}

function renderStorageAudit(ctx: SettingsRenderCtx): string {
  const { esc, storageScan: scan } = ctx;
  const t = (key: string, fallback = '', params: Record<string, string | number> = {}) => settingsText(ctx, `set.storage.${key}`, fallback, params);
  const selectedIds = new Set(ctx.storageSelectedIds ?? []);
  // 仅计算本次成功扫描内可安全清理的条目，旧 ID 和受保护项不能进入确认清单。
  const selected = scan?.ok ? scan.items.filter((item) => item.safeToClean && selectedIds.has(item.id)) : [];
  const bytes = selected.reduce((sum, item) => sum + Math.max(0, item.bytes), 0);
  const busy = Boolean(ctx.storageScanning || ctx.storageCleaning);
  const categories = [['orphan_brain', '孤儿 brain/'], ['orphan_worktree', '孤儿 Worktree'], ['cli_noise', '临时 CLI 残余'], ['electron_cache', 'Electron 缓存'], ['crash_dumps', '崩溃转储'], ['browser_recordings', '浏览器录屏'], ['expired_wal', '过期 WAL']] as const;
  return `<div class="ps-stack-8">${renderPsSectionLabel(t('title'), t('manual'), esc)}
${renderPsPanelCard(`<div class="ps-row"><span class="ps-row-meta">${esc(t('hint'))}</span>
${renderPsActionButton({ id: 'storage-scan-btn', label: t(ctx.storageScanning ? 'scanning' : 'scan', ctx.storageScanning ? '扫描中…' : '扫描可释放空间'), disabled: busy, esc })}</div>
${scan?.ok ? `<div class="ps-stack-8" style="padding:12px;"><div class="ps-shield-note">${renderSettingsIcon('shield-check', 15)}<div>${esc(t('protectedHint'))}
${scan.protectedNotes.length ? `<ul>${scan.protectedNotes.map((note) => `<li>${esc(note)}</li>`).join('')}</ul>` : ''}</div></div>
<div class="ps-storage-cats">${categories.map(([key, label]) => renderPsStatusBadge(`${t(key, label)} · ${formatStorageBytes(scan.byCategory[key]?.bytes ?? 0)} (${scan.byCategory[key]?.count ?? 0})`, 'muted', true, esc)).join('')}</div>
<div class="ps-btn-row">${renderPsActionButton({ id: 'storage-select-safe-btn', label: t('selectSafe'), disabled: busy, esc })}${renderPsActionButton({ id: 'storage-clear-sel-btn', label: t('clear'), disabled: busy, esc })}</div>
<div class="ps-check-list">${scan.items.map((item) => `<label class="ps-check-row"><input type="checkbox" class="storage-item-chk" data-storage-id="${esc(item.id)}"${!item.safeToClean || busy ? ' disabled' : ''}${item.safeToClean && selectedIds.has(item.id) ? ' checked' : ''}>
<span class="ps-check-copy"><span class="ps-check-label">${esc(item.label)} · ${esc(formatStorageBytes(item.bytes))}</span><span class="ps-check-detail" style="overflow-wrap:anywhere;">${esc(item.relPath)} · ${esc(item.reason)}</span></span>
${!item.safeToClean ? renderPsStatusBadge(t('protected'), 'warning', false, esc) : ''}</label>`).join('') || `<p class="ps-foot-hint">${esc(t('empty'))}</p>`}</div>
<div class="ps-row ps-storage-summary"><span class="ps-tabular">${esc(t('selection', '', { count: selected.length, size: formatStorageBytes(bytes) }))}</span>
${renderPsActionButton({ id: 'storage-request-clean-btn', label: t('requestClean'), variant: 'primary', disabled: !selected.length || busy, esc })}</div>
${ctx.storageConfirmOpen ? `<div class="ps-confirm-bar" role="alert"><strong>${esc(t('confirmSummary', '', { count: selected.length, size: formatStorageBytes(bytes) }))}</strong>
<p>${esc(t('confirmHint', '', { count: selected.length }))}</p><div class="ps-btn-row">
${renderPsActionButton({ id: 'storage-confirm-clean-btn', label: t('confirm'), variant: 'primary', disabled: !selected.length || busy, esc })}
${renderPsActionButton({ id: 'storage-cancel-clean-btn', label: t('cancel'), disabled: ctx.storageCleaning, esc })}</div></div>` : ''}</div>` : scan?.error ? `<p class="ps-alert-line" role="alert">${esc(scan.error)}</p>` : ''}
<div id="storage-action-out" class="ps-inline-feedback" role="status">${esc(ctx.storageTip || '')}</div>`)}
</div>`;
}

/** 统一渲染预设 + 自定义模型组合下拉控件，复用于桌宠与自动命名两处。 */
function renderModelSelectCluster(opts: {
  idPrefix: string;
  selectIdAttr: string;
  selectClass?: string;
  disabled?: boolean;
  autoOptionLabel?: string;
  includeModelDesc?: boolean;
  currentValue: string;
  draft: string | null | undefined;
  presetHit: boolean;
  customWidth: string;
  customPlaceholder: string;
  customOptionLabel: string;
  applyLabel: string;
  locale: string;
  esc: (s: string) => string;
}): string {
  const {
    idPrefix,
    selectIdAttr,
    selectClass = '',
    disabled = false,
    autoOptionLabel,
    includeModelDesc = false,
    currentValue,
    draft,
    presetHit,
    customWidth,
    customPlaceholder,
    customOptionLabel,
    applyLabel,
    locale,
    esc
  } = opts;
  const hasDraft = draft !== null && draft !== undefined;
  const isAuto = Boolean(autoOptionLabel) && currentValue.toLowerCase() === 'auto';
  const showCustom = hasDraft || !presetHit;
  const autoOpt = autoOptionLabel
    ? `<option value="auto"${!hasDraft && isAuto ? ' selected' : ''}>${esc(autoOptionLabel)}</option>`
    : '';
  const presetOpts = AUTO_TITLE_MODEL_PRESETS.map(
    (p) =>
      `<option value="${esc(p.id)}"${!hasDraft && !isAuto && currentValue === p.id ? ' selected' : ''}>${esc(p.label)}${includeModelDesc ? ` · ${esc(getAutoTitleModelDesc(p, locale))}` : ''}</option>`
  ).join('');
  const customOpt = `<option value="__custom__"${showCustom ? ' selected' : ''}>${esc(customOptionLabel)}</option>`;
  const hideStyle = showCustom ? '' : 'display:none;';
  const customVal = hasDraft ? draft : !presetHit ? currentValue : '';
  return `<div class="ps-select-cluster">${renderPsSelect({
    attrs: selectIdAttr,
    extraClass: selectClass,
    disabled,
    optionsHtml: `${autoOpt}${presetOpts}${customOpt}`
  })}<input id="${idPrefix}-custom" class="ps-input ps-mono" style="width:${customWidth};${hideStyle}" placeholder="${esc(customPlaceholder)}" value="${esc(customVal)}" /><button type="button" id="${idPrefix}-save" class="ps-btn ps-btn-secondary" style="${hideStyle}">${esc(applyLabel)}</button></div>`;
}

export function renderSettingsDesktopSection(
  data: OverviewPayload,
  esc: (s: string) => string,
  mascotModelDraft: string | null = null,
  desktopCtx?: SettingsExtraCtx
): string {
  const d = data.settings.layer2Cdp;
  const l2 = data.layer2Status;
  const locale = resolveSettingsLocale(data, desktopCtx);
  const st = (key: string, params: Record<string, string | number> = {}, fallback = '') =>
    settingsText(desktopCtx, key, fallback, params, data);
  const { subCount, totalCount } = countDesktopEnabled(d);
  const roster = getMascotRoster(d);
  const atLimit = roster.length >= 6;

  const mascotModelVal = (d.mascotModel || 'auto').trim() || 'auto';
  const mascotEffortVal = d.mascotEffort || 'low';
  const mascotIsAuto = mascotModelVal.toLowerCase() === 'auto';
  const mascotPresetHit = mascotIsAuto || AUTO_TITLE_MODEL_PRESETS.some((p) => p.id === mascotModelVal);
  const resolvedMascotModel = resolveCliModelAndEffort(
    mascotIsAuto ? 'gemini-4-hydrogen' : mascotModelVal,
    mascotEffortVal
  );
  const mascotSupportedEfforts = resolvedMascotModel.preset?.supportedEfforts ?? ['low', 'medium', 'high', 'xhigh'];

  const subtitle = d.enabled
    ? st('set.desk.subtitleOn', {
        conn: l2?.state === 'connected' ? st('set.home.l2ConnectedWin') : st('set.home.enabled'),
        count: totalCount,
        total: DESKTOP_SUBFEATURES.length + 1
      })
    : st('set.desk.subtitleOff');

  const badgeLabel = !d.enabled
    ? st('set.common.notEnabled')
    : l2?.state === 'connected'
      ? st('set.common.connected')
      : l2?.state === 'error'
        ? st('set.common.error')
        : st('set.common.waiting');
  const badgeTone = !d.enabled ? 'muted' : l2?.state === 'connected' ? 'ok' : l2?.state === 'error' ? 'danger' : 'warning';

  const effortCtrl = renderPsSegmented(
    AUTO_TITLE_EFFORT_SPECS.map((ef) => ({
      id: ef.id,
      label: ef.shortLabel,
      btnClass: 'mascot-effort-btn',
      dataAttr: `data-mascot-effort="${ef.id}"`,
      disabled: !mascotSupportedEfforts.includes(ef.id),
      title: getAutoTitleEffortLabel(ef.id, locale)
    })),
    mascotEffortVal,
    esc
  );

  const auroraDisabled = !d.enabled || !d.composerAurora;
  const auroraBreathingOn = d.auroraBreathing !== false;
  const activeAuroraPreset: PrismAuroraColorPreset = normalizeAuroraColorPreset(d.auroraColorPreset);
  const customAuroraColors = normalizeAuroraCustomColors(d.auroraCustomColors);
  const resolvedAuroraColors = resolveAuroraHexColors({
    accentPreset: data.settings.appearance.accentPreset,
    colorPreset: activeAuroraPreset,
    customColors: customAuroraColors
  });
  const activeAuroraPresetSpec = getAuroraColorPresetSpec(activeAuroraPreset);
  const previewGradient = buildAuroraPreviewGradient(resolvedAuroraColors);
  const previewBreathingCls = !auroraDisabled && auroraBreathingOn && data.settings.appearance.motionLevel !== 'off' ? ' is-breathing' : '';
  const breathSuffix = auroraBreathingOn ? st('set.desk.auroraBreathingSuffix') : '';
  const auroraPresetMeta = activeAuroraPreset === 'custom'
    ? `${st('set.desk.auroraCustomTag', { count: customAuroraColors.length })}${breathSuffix}`
    : `${getAuroraPresetLabel(activeAuroraPresetSpec, locale)}${breathSuffix}`;

  const auroraPaletteBlock = `
<div class="ps-aurora-palette-block${auroraDisabled ? ' is-disabled' : ''}"><div class="ps-aurora-palette-head"><div class="ps-aurora-palette-copy"><div class="ps-row-label">${esc(st('set.desk.auroraPalette'))}</div><div class="ps-row-meta">${esc(st('set.desk.auroraPaletteDesc'))}</div></div><span class="ps-aurora-live-tag" id="aurora-palette-live-tag">${esc(auroraPresetMeta)}</span></div><div class="ps-aurora-preview-stage" aria-hidden="true"><div class="ps-aurora-preview-bar${previewBreathingCls}" id="aurora-palette-preview-bar" style="background:${previewGradient}"></div></div><div class="ps-aurora-preset-grid" role="group" aria-label="${esc(st('set.desk.auroraPalette'))}">
${AURORA_COLOR_PRESETS.map((preset) => {
    const active = activeAuroraPreset === preset.id;
    const chipColors = preset.id === 'follow'
      ? resolveAuroraHexColors({ accentPreset: data.settings.appearance.accentPreset, colorPreset: 'follow' })
      : preset.id === 'custom'
        ? customAuroraColors
        : preset.colors;
    const chipGradient = buildAuroraPreviewGradient(chipColors);
    return `<button type="button" class="ps-aurora-preset-btn aurora-preset-btn${active ? ' is-active' : ''}"
      data-aurora-preset="${preset.id}"
      aria-pressed="${active ? 'true' : 'false'}"
      title="${esc(getAuroraPresetDesc(preset, locale))}"
      ${auroraDisabled ? 'disabled' : ''}
    ><span class="ps-aurora-chip-bar" style="background:${chipGradient}" aria-hidden="true"></span><span class="ps-aurora-preset-foot"><span class="ps-aurora-preset-name">${esc(getAuroraPresetLabel(preset, locale))}</span>${active ? '<span class="ps-aurora-check" aria-hidden="true">✓</span>' : ''}</span></button>`;
  }).join('')}</div>
${activeAuroraPreset === 'custom' ? `<div class="ps-aurora-custom-editor" id="aurora-custom-editor"><div class="ps-aurora-custom-head"><span class="ps-aurora-custom-title">${esc(st('set.desk.auroraStopsTitle', { count: customAuroraColors.length, max: MAX_AURORA_CUSTOM_COLORS }))}</span><div class="ps-aurora-custom-actions"><button type="button" class="ps-btn-mini" id="aurora-custom-add-btn" ${auroraDisabled || customAuroraColors.length >= MAX_AURORA_CUSTOM_COLORS ? 'disabled' : ''}>${esc(st('set.desk.auroraAddStop'))}</button><button type="button" class="ps-btn-mini" id="aurora-custom-from-accent-btn" ${auroraDisabled ? 'disabled' : ''}>${esc(st('set.desk.auroraFromAccent'))}</button><button type="button" class="ps-btn-mini" id="aurora-custom-reset-btn" ${auroraDisabled ? 'disabled' : ''}>${esc(st('set.desk.auroraReset'))}</button></div></div><div class="ps-aurora-stops-list">
${customAuroraColors.map((hex, idx) => `<div class="ps-aurora-stop-item"><span class="ps-aurora-stop-idx ps-mono">#${idx + 1}</span><label class="ps-aurora-color-swatch" data-aurora-swatch-index="${idx}" style="background:${hex}" title="${esc(st('set.desk.auroraPickTitle', { idx: idx + 1 }))}"><input type="color" class="aurora-custom-color-input" data-aurora-stop-index="${idx}" value="${hex}" aria-label="${esc(st('set.desk.auroraStopAria', { idx: idx + 1 }))}" ${auroraDisabled ? 'disabled' : ''} /></label><input type="text" class="ps-aurora-hex-input ps-mono aurora-custom-hex-input" data-aurora-stop-index="${idx}" value="${hex}" maxlength="7" spellcheck="false" autocomplete="off" aria-label="${esc(st('set.desk.auroraHexAria', { idx: idx + 1 }))}" ${auroraDisabled ? 'disabled' : ''} /><button type="button" class="ps-aurora-stop-remove aurora-custom-remove-btn" data-aurora-stop-index="${idx}" aria-label="${esc(st('set.desk.auroraRemoveAria', { idx: idx + 1 }))}" title="${esc(st('set.desk.auroraRemoveTitle'))}" ${auroraDisabled || customAuroraColors.length <= MIN_AURORA_CUSTOM_COLORS ? 'disabled' : ''}>×</button></div>`).join('')}</div></div>` : ''}
</div>`;

  const agyCliMissing = data.agyCliStatus?.available === false;
  const agyCliBusy = Boolean(desktopCtx?.agyCliInstalling || desktopCtx?.agyCliChecking);
  const agyCliCanAuto = data.agyCliStatus?.canAutoInstall !== false;
  const thoughtCliWarnHtml = agyCliMissing && d.enabled && d.thoughtSummary
    ? `<div class="ps-update-warn ps-cli-inline-warn" role="status"><span>${esc(st('set.agyCli.desktopThoughtWarn'))}</span><div class="ps-cli-inline-actions">${agyCliCanAuto ? renderPsActionButton({ label: st(desktopCtx?.agyCliInstalling ? 'set.agyCli.installingBtn' : 'set.agyCli.installSettingsBtn'), variant: 'primary', extraClass: 'ps-btn-xs agy-cli-install-btn', disabled: agyCliBusy, esc }) : ''}${renderPsActionButton({ label: st(desktopCtx?.agyCliChecking ? 'set.agyCli.recheckingBtn' : 'set.agyCli.recheckBtn'), extraClass: 'ps-btn-xs agy-cli-recheck-btn', disabled: agyCliBusy, esc })}</div></div>`
    : '';
  const mascotCliWarnHtml = agyCliMissing && d.enabled && d.mascot
    ? `<div class="ps-update-warn ps-cli-inline-warn" role="status"><span>${esc(st('set.agyCli.desktopMascotWarn'))}</span><div class="ps-cli-inline-actions">${agyCliCanAuto ? renderPsActionButton({ label: st(desktopCtx?.agyCliInstalling ? 'set.agyCli.installingBtn' : 'set.agyCli.installSettingsBtn'), variant: 'primary', extraClass: 'ps-btn-xs agy-cli-install-btn', disabled: agyCliBusy, esc }) : ''}${renderPsActionButton({ label: st(desktopCtx?.agyCliChecking ? 'set.agyCli.recheckingBtn' : 'set.agyCli.recheckBtn'), extraClass: 'ps-btn-xs agy-cli-recheck-btn', disabled: agyCliBusy, esc })}</div></div>`
    : '';

  const customThemeOn = Boolean(data.settings.appearance.customThemeEnabled);
  const windowDrawerBody = `${thoughtCliWarnHtml}<div class="ps-grid-2-flush">
${DESKTOP_SUBFEATURES.map((item, idx) => {
    const sfLabel = st(`set.desk.sf.${item.prop}`);
    const themeLocked = item.prop === 'theme' && !customThemeOn;
    const sfMeta = themeLocked ? st('set.app.customThemeRequired') : st(`set.desk.sf.${item.prop}Desc`);
    const itemDisabled = !d.enabled || themeLocked;
    return renderPsSettingGridCell({
      label: sfLabel,
      meta: sfMeta,
      borderTop: idx >= 2,
      borderLeft: idx % 2 === 1,
      disabled: itemDisabled,
      actionHtml: renderPsSwitch({
        key: item.toggleKey,
        label: sfLabel,
        checked: !itemDisabled && Boolean(d[item.prop]),
        disabled: itemDisabled,
        esc
      }),
      esc
    });
  }).join('')}
</div>
${renderPsSettingRow({
    label: st('set.desk.auroraPos'),
    meta: st('set.desk.auroraPosDesc'),
    borderTop: true,
    disabled: auroraDisabled,
    actionHtml: renderPsSegmented(
      [
        {
          id: 'composer',
          label: st('set.desk.auroraComposer'),
          btnClass: 'aurora-placement-btn',
          dataAttr: 'data-aurora-placement="composer"',
          disabled: auroraDisabled,
          title: st('set.desk.auroraComposerTip')
        },
        {
          id: 'conversation_bottom',
          label: st('set.desk.auroraBottom'),
          btnClass: 'aurora-placement-btn',
          dataAttr: 'data-aurora-placement="conversation_bottom"',
          disabled: auroraDisabled,
          title: st('set.desk.auroraBottomTip')
        },
        {
          id: 'both',
          label: st('set.desk.auroraBoth'),
          btnClass: 'aurora-placement-btn',
          dataAttr: 'data-aurora-placement="both"',
          disabled: auroraDisabled,
          title: st('set.desk.auroraBothTip')
        }
      ],
      d.auroraPlacement || 'composer',
      esc
    ),
    esc
  })}
${renderPsSettingRow({
    label: st('set.desk.auroraBreath'),
    meta: st('set.desk.auroraBreathDesc'),
    borderTop: true,
    disabled: auroraDisabled,
    actionHtml: renderPsSwitch({
      label: st('set.desk.auroraBreath'),
      checked: !auroraDisabled && auroraBreathingOn,
      disabled: auroraDisabled,
      extraAttr: ' data-aurora-breathing-toggle="1"',
      esc
    }),
    esc
  })}
${auroraPaletteBlock}`;

  const pickHint = st('set.mascot.pickHint', {}, '选择出战宠物（最多 6 只）');
  const mascotDrawerBody = `${mascotCliWarnHtml}
${renderPsSettingRow({
    label: st('set.mascot.enable'),
    meta: st('set.mascot.enableDesc'),
    disabled: !d.enabled,
    actionHtml: renderPsSwitch({
      key: 'layer2Cdp.mascot',
      label: st('set.mascot.enable'),
      checked: d.enabled && d.mascot,
      disabled: !d.enabled,
      esc
    }),
    esc
  })}
<div class="ps-grid-2-flush has-top">${MASCOT_TOGGLE_ITEMS.map(([key, i18nKey], index) => {
    const label = st(`set.mascot.${i18nKey}`);
    const meta = st(`set.mascot.${i18nKey}Desc`);
    return renderPsSettingGridCell({
      label, meta, borderLeft: index === 1, disabled: !d.enabled || !d.mascot,
      actionHtml: renderPsSwitch({ key: `layer2Cdp.${key}`, label, checked: Boolean(d[key]), disabled: !d.enabled || !d.mascot, esc }), esc
    });
  }).join('')}</div>
<div class="ps-foot-hint ps-mascot-hint">${esc(pickHint)}</div>
<div class="mascot-limit-hint ps-mascot-hint" data-mascot-hint aria-live="polite"></div>
<div class="ps-mascot-grid" role="group" aria-label="${esc(pickHint)}">
${MASCOT_SPECS.map((m) => {
    const idx = roster.indexOf(m.id);
    const active = d.enabled && idx >= 0;
    const limited = d.enabled && !active && atLimit;
    const roleTag = idx === 0 ? st('set.mascot.lead') : idx > 0 ? `#${idx + 1}` : '';
    const petName = resolveMascotName(m.id, desktopCtx, data);
    return `
<button type="button" class="ps-mascot-card mascot-pick-btn${active ? ' is-active' : ''}${limited ? ' is-limit' : ''}${!d.enabled ? ' is-disabled' : ''}"
      data-species="${m.id}"
      aria-pressed="${active ? 'true' : 'false'}"
      ${!d.enabled ? 'disabled' : ''}
    >
<span class="ps-mascot-left">
<span class="ps-mascot-ico">${renderSettingsIcon(m.icon, 13, active ? 'ps-ico-accent' : 'ps-ico-muted')}</span>
<span class="ps-mascot-name-wrap">
<span class="ps-dot-6" style="background:${m.dot}" aria-hidden="true"></span>
<span class="ps-mascot-name">${esc(petName)}</span>
</span>
</span>
${active && roleTag ? `<span class="ps-mascot-role">${esc(roleTag)}</span>` : ''}
</button>
`;
  }).join('')}
</div>
<div class="ps-grid-2-flush has-top">
${renderPsSettingGridCell({
    label: st('set.mascot.model'),
    meta: '',
    disabled: !d.enabled,
    actionHtml: renderModelSelectCluster({
      idPrefix: 'mascot-model',
      selectIdAttr: 'id="mascot-model-select"',
      disabled: !d.enabled,
      autoOptionLabel: st('set.mascot.modelAuto'),
      currentValue: mascotModelVal,
      draft: mascotModelDraft,
      presetHit: mascotPresetHit,
      customWidth: '140px',
      customPlaceholder: 'gemini-4-hydrogen',
      customOptionLabel: st('set.mascot.modelCustom'),
      applyLabel: st('set.common.apply'),
      locale,
      esc
    }),
    esc
  })}
${renderPsSettingGridCell({
    label: st('set.mascot.effort'),
    meta: st('set.mascot.effortHint'),
    borderLeft: true,
    disabled: !d.enabled,
    actionHtml: effortCtrl,
    esc
  })}
</div>`;

  const defaultModelMeta = data.settings.defaultModel.modelLabel
    ? `${data.settings.defaultModel.modelLabel}${data.settings.defaultModel.enabled ? '' : ` · ${st('set.defaultModel.paused')}`}`
    : st('set.defaultModel.unset');
  const defaultModelDrawerBody = renderPsSettingRow({
    label: st('set.defaultModel.title'),
    meta: defaultModelMeta,
    actionHtml: renderPsActionButton({ id: 'settings-open-default-model-btn', label: st('set.defaultModel.configure'), esc }),
    esc
  });

  const mascotMeta = !d.enabled ? st('set.search.desktopRequired') : d.mascot ? st('set.mascot.selected', { count: roster.length }) : st('set.common.off');

  return `
<div class="ps-stack-16">
${renderPsPageHeader(
    st('set.search.desktop'),
    subtitle,
    `
${renderPsStatusBadge(badgeLabel, badgeTone, false, esc)}
${renderPsSwitch({ key: 'layer2Cdp.enabled', label: st('set.home.l2Aria'), checked: d.enabled, esc })}
`,
    esc
  )}
${!d.enabled ? `<div class="ps-update-warn" role="status">${esc(st('set.desk.masterOffNotice'))}</div>` : ''}

<div class="ps-drawer-toolbar">
<span class="ps-drawer-toolbar-meta">${esc(st('set.desk.toolbarMeta'))}</span>
<button type="button" id="desktop-drawers-toggle-all" class="ps-btn ps-btn-secondary ps-drawer-toggle-all" commandfor="desktop-settings-accordion" command="--toggle-all" aria-expanded="false">
<span class="ps-expand-label">${esc(st('set.desk.expandAll'))}</span>
<span class="ps-collapse-label">${esc(st('set.desk.collapseAll'))}</span>
</button>
</div>

<section id="desktop-settings-accordion" class="ps-drawer-group" aria-label="${esc(st('set.desk.groupAria'))}">
${renderSettingsDrawer({
    id: 'settings-desktop-window-drawer',
    icon: 'monitor',
    title: st('set.desk.windowDrawer'),
    meta: d.enabled ? st('set.common.itemsRatio', { count: subCount, total: DESKTOP_SUBFEATURES.length }) : st('set.common.disabled'),
    open: desktopCtx?.openDesktopDrawerId === 'settings-desktop-window-drawer',
    bodyHtml: windowDrawerBody,
    esc
  })}
${renderSettingsDrawer({
    id: 'settings-desktop-mascot-drawer',
    icon: 'sparkles',
    title: st('set.desk.mascotDrawer'),
    meta: mascotMeta,
    open: desktopCtx?.openDesktopDrawerId === 'settings-desktop-mascot-drawer',
    bodyHtml: mascotDrawerBody,
    esc
  })}
${renderSettingsDrawer({
    id: 'settings-desktop-model-drawer',
    icon: 'sliders-horizontal',
    title: st('set.defaultModel.title'),
    meta: defaultModelMeta,
    open: desktopCtx?.openDesktopDrawerId === 'settings-desktop-model-drawer',
    bodyHtml: defaultModelDrawerBody,
    esc
  })}
${renderWorkspaceUxDrawers(data, esc, desktopCtx)}
${renderFoldersDrawer(data, esc, desktopCtx)}
${renderAutoRulesDrawer(esc, desktopCtx)}
</section>
</div>
`;
}

export function renderSettingsAutotitleSection(ctx: SettingsRenderCtx): string {
  const { data, titlePromptDraft, esc } = ctx;
  const at = data.settings.autoTitle;
  const locale = resolveSettingsLocale(data, ctx);
  const st = (key: string, params: Record<string, string | number> = {}) => settingsText(ctx, key, '', params, data);
  const resolved = resolveCliModelAndEffort(at.model, at.effort);
  const presetHit = AUTO_TITLE_MODEL_PRESETS.some((p) => p.id === at.model);
  const supportedEfforts = resolved.preset?.supportedEfforts ?? ['low', 'medium', 'high', 'xhigh'];
  const currentPromptDraft = titlePromptDraft !== null ? titlePromptDraft : at.customPrompt;
  const activePreset = getAutoTitleRulePreset(at.rulePreset);
  const activePresetLoc = getAutoTitleRuleLocalized(activePreset, locale);
  const isCustomMode = at.ruleMode === 'custom';
  const hasCustomDraft = currentPromptDraft.trim().length > 0;
  const usage = data.autoTitleUsage;

  const subtitle = usage
    ? st('set.at.subtitleUsage', {
        model: resolved.cliModel,
        total: usage.totalCalls,
        renamed: usage.renamedCount,
        kept: usage.keptCount,
        errors: usage.errorCount
      })
    : st('set.at.subtitleEffort', { model: resolved.cliModel, effort: resolved.effectiveEffort });

  const effortCtrl = renderPsSegmented(
    AUTO_TITLE_EFFORT_SPECS.map((ef) => ({
      id: ef.id,
      label: ef.shortLabel,
      btnClass: 'auto-title-effort-btn',
      dataAttr: `data-effort="${ef.id}"`,
      disabled: !supportedEfforts.includes(ef.id),
      title: getAutoTitleEffortLabel(ef.id, locale)
    })),
    at.effort,
    esc
  );

  const ruleModeCtrl = renderPsSegmented(
    [
      { id: 'preset', label: st('set.at.modePreset'), btnClass: 'auto-title-rule-mode-btn', dataAttr: 'data-rule-mode="preset"' },
      { id: 'custom', label: st('set.at.modeCustom'), btnClass: 'auto-title-rule-mode-btn', dataAttr: 'data-rule-mode="custom"' }
    ],
    isCustomMode ? 'custom' : 'preset',
    esc
  );

  const activeBadge = isCustomMode
    ? renderPsStatusBadge(hasCustomDraft ? st('set.at.modeCustom') : st('set.at.badgeCustomEmpty', { name: activePresetLoc.label }), 'warning', false, esc)
    : renderPsStatusBadge(st('set.at.badgePreset', { name: activePresetLoc.label }), 'ok', false, esc);

  const presetSelectorBody = `
<div class="ps-title-preset-grid" role="radiogroup" aria-label="${esc(st('set.at.presetGroupAria'))}">
${AUTO_TITLE_RULE_PRESETS.map((preset) => {
  const selected = preset.id === activePreset.id;
  const pLoc = getAutoTitleRuleLocalized(preset, locale);
  const badgeToneClass = preset.id === DEFAULT_AUTO_TITLE_RULE_PRESET_ID ? 'is-default' : 'is-muted';
  return `
<button type="button" class="ps-title-preset-card auto-title-rule-preset-card${selected ? ' is-active' : ''}"
  data-rule-preset="${esc(preset.id)}"
  aria-pressed="${selected ? 'true' : 'false'}"
><div class="ps-title-preset-top"><span class="ps-title-preset-name">${esc(pLoc.label)}</span><span class="ps-title-preset-top-right">${pLoc.badge ? `<span class="ps-title-preset-tag ${badgeToneClass}">${esc(pLoc.badge)}</span>` : ''}<span class="ps-title-preset-dot" aria-hidden="true"></span></span></div><div class="ps-title-preset-desc">${esc(pLoc.summary)}</div><div class="ps-title-preset-sample"><span class="ps-title-preset-sample-label">${esc(st('set.at.sampleLabel'))}</span><span class="ps-title-preset-sample-text">${esc(pLoc.examples[0]?.title || '')}</span></div>
</button>`;
}).join('')}
</div>

<div class="ps-title-example-box" id="auto-title-preset-preview">
  <div class="ps-title-example-head">
    <div class="ps-title-example-title">
      <span>${esc(st('set.at.exampleTitle', { name: activePresetLoc.label }))}</span></div><span class="ps-title-example-hint">${esc(activePresetLoc.formatHint)}</span></div><div class="ps-title-example-list">
${activePresetLoc.examples.map(
  (ex) => `<div class="ps-title-example-item"><span class="ps-title-example-scene">${esc(ex.scene)}</span><span class="ps-title-example-value">${esc(ex.title)}</span></div>`
).join('')}</div><div class="ps-title-example-foot"><details class="ps-title-rule-details"><summary>${esc(st('set.at.viewPrompt'))}</summary>
      <pre class="ps-title-rule-pre">${esc(activePresetLoc.prompt)}</pre></details>${renderPsActionButton({ id: 'auto-title-prompt-fork-preset', label: st('set.at.forkPreset'), esc })}</div>
</div>`;

  const customEditorBody = `
<div class="ps-title-custom-toolbar"><span class="ps-foot-hint">${esc(st('set.at.customEmptyHint', { name: activePresetLoc.label }))}</span><div class="ps-btn-row">${renderPsSelect({
      id: 'auto-title-template-select',
      extraClass: 'ps-select-compact',
      attrs: `aria-label="${esc(st('set.at.templateSelectAria'))}"`,
      optionsHtml: AUTO_TITLE_RULE_PRESETS.map((p) => {
        const pLoc = getAutoTitleRuleLocalized(p, locale);
        return `<option value="${esc(p.id)}"${p.id === activePreset.id ? ' selected' : ''}>${esc(pLoc.label)}${pLoc.badge ? ` (${esc(pLoc.badge)})` : ''}</option>`;
      }).join('')
    })}
    ${renderPsActionButton({ id: 'auto-title-prompt-load-template', label: st('set.at.loadTemplate'), esc })}
    ${renderPsActionButton({ id: 'auto-title-prompt-clear', label: st('set.at.clearCustom'), esc })}
  </div>
</div>
<textarea
  id="auto-title-prompt-input"
  class="ps-textarea"
  placeholder="${esc(st('set.at.customPlaceholder'))}"
>${esc(currentPromptDraft)}</textarea>`;

  const ruleFootRight = isCustomMode
    ? renderPsActionButton({ id: 'auto-title-prompt-save', label: st('set.at.saveRule'), variant: 'primary', esc })
    : activePreset.id !== DEFAULT_AUTO_TITLE_RULE_PRESET_ID
      ? renderPsActionButton({ id: 'auto-title-preset-reset', label: st('set.at.resetPreset'), esc })
      : `<span class="ps-foot-hint">${esc(st('set.at.instantHint'))}</span>`;

  const agyCliMissing = data.agyCliStatus?.available === false;
  const agyCliBusy = Boolean(ctx.agyCliInstalling || ctx.agyCliChecking);
  const agyCliCanAuto = data.agyCliStatus?.canAutoInstall !== false;
  const agyCliInlineFeedback = ctx.agyCliInstalling
    ? `<div class="ps-update-status-line">${esc(st('set.agyCli.installingMsg'))}</div>`
    : ctx.agyCliInstallResult
      ? `<div class="ps-update-result ${ctx.agyCliInstallResult.ok ? 'is-ok' : 'is-error'}"><div class="ps-update-result-head">${esc(ctx.agyCliInstallResult.message)}</div></div>`
      : ctx.agyCliTip
        ? `<div class="ps-foot-hint">${esc(ctx.agyCliTip)}</div>`
        : '';

  return `
<div class="ps-stack-16">
${renderPsPageHeader(
        st('set.search.autotitle'),
        subtitle,
        `${agyCliMissing ? renderPsStatusBadge(st('set.at.cliMissingBadge'), 'warning', false, esc) : ''}${renderPsSwitch({ key: 'autoTitle.enabled', label: st('set.home.modAtAria'), checked: at.enabled, esc })}`,
        esc
      )}
${agyCliMissing ? `<div class="ps-update-warn ps-cli-inline-warn" role="alert"><div><strong>${esc(st('set.at.cliMissingTitle'))}</strong> · ${esc(st('set.at.cliMissingDesc'))}</div><div class="ps-cli-inline-actions">${agyCliCanAuto ? renderPsActionButton({ label: st(ctx.agyCliInstalling ? 'set.agyCli.installingBtn' : 'set.agyCli.installSettingsBtn'), variant: 'primary', extraClass: 'ps-btn-xs agy-cli-install-btn', disabled: agyCliBusy, esc }) : ''}${renderPsActionButton({ label: st(ctx.agyCliChecking ? 'set.agyCli.recheckingBtn' : 'set.agyCli.recheckBtn'), extraClass: 'ps-btn-xs agy-cli-recheck-btn', disabled: agyCliBusy, esc })}${renderPsActionButton({ label: st(ctx.agyCliCmdCopied ? 'set.agyCli.copiedCmdBtn' : 'set.agyCli.copyCmdBtn'), extraClass: 'ps-btn-xs agy-cli-copy-cmd-btn', disabled: Boolean(ctx.agyCliInstalling), esc })}</div>${agyCliInlineFeedback}</div>` : ''}

<div class="ps-stack-8">
${renderPsSectionLabel(st('set.at.strategySection'), undefined, esc)}
${renderPsPanelCard(
          [
            renderPsSettingRow({
              label: st('set.at.renameOnce'),
              meta: st('set.at.renameOnceDesc'),
              actionHtml: renderPsSwitch({
                key: 'autoTitle.renameOnce',
                label: st('set.at.renameOnce'),
                checked: at.renameOnce,
                esc
              }),
              esc
            }),
            `<div class="ps-grid-2-flush has-top">
${renderPsSettingGridCell({
                label: st('set.at.protectManual'),
                meta: st('set.at.protectManualDesc'),
                actionHtml: renderPsSwitch({
                  key: 'autoTitle.respectManualRename',
                  label: st('set.at.protectManual'),
                  checked: at.respectManualRename,
                  esc
                }),
                esc
              })}
${renderPsSettingGridCell({
                label: st('set.at.dedupe'),
                meta: st('set.at.dedupeDesc'),
                borderLeft: true,
                actionHtml: renderPsSwitch({
                  key: 'autoTitle.avoidSiblingDuplicate',
                  label: st('set.at.dedupe'),
                  checked: at.avoidSiblingDuplicate,
                  esc
                }),
                esc
              })}
</div>`,
            renderPsSettingRow({
              label: st('set.at.model'),
              meta: st('set.at.modelDesc'),
              borderTop: true,
              actionHtml: renderModelSelectCluster({
                idPrefix: 'auto-title-model',
                selectIdAttr: 'id="auto-title-model-select"',
                selectClass: 'ps-select-wide',
                includeModelDesc: true,
                currentValue: at.model,
                draft: ctx.autoTitleModelDraft,
                presetHit,
                customWidth: '168px',
                customPlaceholder: st('set.at.modelPlaceholder'),
                customOptionLabel: st('set.mascot.modelCustom'),
                applyLabel: st('set.common.apply'),
                locale,
                esc
              }),
              esc
            }),
            renderPsSettingRow({
              label: st('set.mascot.effort'),
              meta: st('set.at.effortDesc'),
              borderTop: true,
              actionHtml: effortCtrl,
              esc
            })
          ].join('')
        )}
</div>

<div class="ps-stack-8">
${renderPsSectionLabel(st('set.at.rulesSection'), undefined, esc)}
${renderPsPanelCard(
          `
<div class="ps-prompt-head"><div class="ps-prompt-title"><span>${esc(st('set.at.rulesTitle'))}</span>${activeBadge}</div>${ruleModeCtrl}
</div>
<div class="ps-prompt-body ps-title-rule-body">
${isCustomMode ? customEditorBody : presetSelectorBody}
</div>
<div class="ps-prompt-foot">
<div class="ps-btn-row">
${
                  data.activeSession
                    ? `${renderPsActionButton({
                        id: 'auto-title-settings-preview',
                        label: st('set.at.previewSession'),
                        attrs: ` data-cid="${esc(data.activeSession.conversationId)}"`,
                        esc
                      })}${renderPsActionButton({
                        id: 'auto-title-settings-apply',
                        label: st('set.at.applySession'),
                        attrs: ` data-cid="${esc(data.activeSession.conversationId)}"`,
                        esc
                      })}`
                    : `<span class="ps-foot-hint">${esc(st('set.at.openSessionHint'))}</span>`
                }
</div>
${ruleFootRight}
</div>
<div id="auto-title-settings-out" class="ps-inline-feedback ps-mono">${esc(ctx.autoTitleTip || '')}</div>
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
  const st = (key: string, params: Record<string, string | number> = {}) => settingsText(ctx, key, '', params, data);
  const isInstalled = Boolean(up?.installed ?? up?.version);
  const upVerText = isInstalled && up?.version ? up.version : st('set.fast.unsynced');
  const upCommit = up?.commit ? ` (${up.commit.slice(0, 7)})` : '';
  const syncedTimeTxt = up?.syncedAtMs ? fmtTime(up.syncedAtMs) : st('set.fast.neverSynced');

  const running = Boolean(fastActionOutput?.running);
  const benchOpen = fastActionOutput?.action === 'benchmark' && !running;
  const recent = fastActionOutput?.recent ?? 10;
  const benchLabel =
    running && fastActionOutput?.action === 'benchmark'
      ? st('set.fast.benchRunning', { count: recent })
      : benchOpen
        ? st('set.fast.benchClose')
        : st('set.fast.benchRun');

  const toolItems = getFastToolItems(fs, ctx, data);
  const enabledToolsCount = toolItems.filter((t) => t.checked).length;

  return `
<div class="ps-stack-16">
${renderPsPageHeader(
        st('set.search.fast'),
        st('set.fast.subtitle', { ver: upVerText, commit: upCommit, time: syncedTimeTxt }),
        `
${renderPsStatusBadge(upVerText, isInstalled ? 'ok' : 'warning', true, esc)}
${renderPsSwitch({ key: 'fastSuite.enabled', label: st('set.fast.enableAll'), checked: fs.enabled, esc })}
`,
        esc
      )}

<div class="ps-stack-8">
${renderPsSectionLabel(st('set.fast.upstreamSection'), undefined, esc)}
${renderPsPanelCard(
          `
${renderPsSettingRow({
              label: st('set.fast.syncRow'),
              meta: st('set.fast.syncRowDesc'),
              actionHtml: `
<div class="ps-btn-row">
${renderPsActionButton({ id: 'fast-check-update-btn', label: st('set.fast.checkUpdate'), disabled: running, esc })}
${renderPsActionButton({
                    id: 'fast-benchmark-btn',
                    label: benchLabel,
                    extraClass: benchOpen ? 'is-active' : '',
                    attrs: ` aria-controls="fast-action-panel" aria-expanded="${benchOpen ? 'true' : 'false'}"`,
                    disabled: running,
                    esc
                  })}
${renderPsActionButton({ id: 'fast-sync-upstream-btn', label: st('set.fast.syncUpstream'), variant: 'primary', disabled: running, esc })}
</div>
`,
              esc
            })}
<section id="fast-action-panel" class="fast-action-panel ps-fast-panel"${fastActionOutput ? '' : ' hidden'} aria-labelledby="fast-action-title">
${renderFastActionPanelContent(fastActionOutput, esc, fmtTime, resolveSettingsLocale(data, ctx))}
</section>
`
        )}
</div>

<div class="ps-stack-8">
${renderPsSectionLabel(st('set.fast.toolsSection'), st('set.common.enabledRatio', { count: enabledToolsCount, total: 6 }), esc)}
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
${renderPsSectionLabel(st('set.fast.optionsSection'), undefined, esc)}
${renderPsPanelCard(
          [
            renderPsSettingRow({
              label: st('set.fast.toolLoading'),
              meta: st('set.fast.toolLoadingDesc'),
              actionHtml: renderPsSegmented(
                [
                  { id: 'eager', label: st('set.fast.loadingEager'), btnClass: 'fast-opt-btn', dataAttr: 'data-fast-opt="toolLoading" data-val="eager"' },
                  { id: 'lazy', label: st('set.fast.loadingLazy'), btnClass: 'fast-opt-btn', dataAttr: 'data-fast-opt="toolLoading" data-val="lazy"' }
                ],
                fs.toolLoading,
                esc
              ),
              esc
            }),
            renderPsSettingRow({
              label: st('set.fast.editsFormat'),
              meta: st('set.fast.editsFormatDesc'),
              borderTop: true,
              actionHtml: renderPsSegmented(
                [
                  { id: 'auto', label: st('set.fast.fmtAuto'), btnClass: 'fast-opt-btn', dataAttr: 'data-fast-opt="editsFormat" data-val="auto"' },
                  { id: 'array', label: st('set.fast.fmtArray'), btnClass: 'fast-opt-btn', dataAttr: 'data-fast-opt="editsFormat" data-val="array"' },
                  { id: 'string', label: st('set.fast.fmtString'), btnClass: 'fast-opt-btn', dataAttr: 'data-fast-opt="editsFormat" data-val="string"' }
                ],
                fs.editsFormat,
                esc
              ),
              esc
            }),
            renderPsSettingRow({
              label: st('set.fast.channel'),
              meta: st('set.fast.channelDesc'),
              borderTop: true,
              actionHtml: renderPsSegmented(
                [
                  { id: 'release', label: st('set.fast.chRelease'), btnClass: 'fast-opt-btn', dataAttr: 'data-fast-opt="upstreamChannel" data-val="release"' },
                  { id: 'main', label: st('set.fast.chMain'), btnClass: 'fast-opt-btn', dataAttr: 'data-fast-opt="upstreamChannel" data-val="main"' }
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

export function renderSettingsCoreSection(
  data: OverviewPayload,
  esc: (s: string) => string,
  coreCtx?: SettingsExtraCtx
): string {
  const s = data.settings;
  const st = (key: string, params: Record<string, string | number> = {}) => settingsText(coreCtx, key, '', params, data);
  const items = getCoreModuleItems(s, coreCtx, data);
  const renderCoreToggle = (key: string, borderTop: boolean) => {
    const [, i18nKey] = CORE_TOGGLE_ITEMS.find(([id]) => id === key)!;
    const label = st(`set.core.t.${i18nKey}`);
    const meta = st(`set.core.t.${i18nKey}Desc`);
    return renderPsSettingRow({ label, meta, borderTop,
      actionHtml: renderPsSwitch({ key, label, checked: Boolean(settingValue(data, key)), esc }), esc });
  };
  const enabledCount = items.filter((i) => i.checked).length;

  return `
<div class="ps-stack-16">
${renderPsPageHeader(st('set.search.core'), st('set.core.subtitle'), '', esc)}
${renderPerformanceSettings(data, esc, coreCtx)}

<div class="ps-stack-8">
${renderPsSectionLabel(st('set.core.modulesSection'), st('set.common.enabledRatio', { count: enabledCount, total: 3 }), esc)}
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
${renderPsSectionLabel(st('set.core.thresholdSection'), undefined, esc)}
${renderPsPanelCard(
          renderPsSettingRow({
            label: st('set.core.lowQuota'),
            meta: st('set.core.lowQuotaDesc'),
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

<div class="ps-stack-8">
${renderPsSectionLabel(st('set.core.notifSection'), st(s.notifications.radarEnabled ? 'set.core.notifOn' : 'set.core.notifPaused'), esc)}
${renderPsPanelCard(
          [
            renderCoreToggle('telemetry.cacheTtlEnabled', false),
            renderCoreToggle('telemetry.contextXrayEnabled', true),
            renderCoreToggle('telemetry.subagentAggregation', true),
            renderCoreToggle('telemetry.modelConsistencyCheck', true),
            renderCoreToggle('notifications.radarEnabled', true),
            renderPsSettingRow({ label: st('set.notifications.events'), borderTop: true,
              actionHtml: `<div class="ps-btn-row">${NOTIFICATION_EVENT_ITEMS.map(([key, label]) => `<label class="ps-check-pill"><input type="checkbox" class="notif-event-chk" data-notif-event="${key}"${s.notifications.events[key] ? ' checked' : ''}${!s.notifications.radarEnabled ? ' disabled' : ''}>${esc(settingsText(coreCtx, `set.notifications.${key}`, label, {}, data))}</label>`).join('')}</div>`, esc }),
            renderPsSettingRow({
              label: st('set.core.stallThreshold'),
              meta: st('set.core.stallThresholdDesc'),
              borderTop: true,
              actionHtml: renderPsSegmented(
                [60, 90, 180, 300].map((sec) => ({
                  id: String(sec),
                  label: `${sec}s`,
                  btnClass: 'radar-stall-btn',
                  dataAttr: `data-stall-sec="${sec}"`
                })),
                String(s.notifications.stalledThresholdSec),
                esc
              ),
              esc
            }),
            renderCoreToggle('notifications.soundEnabled', true),
            renderCoreToggle('notifications.osNotifyEnabled', true),
            renderCoreToggle('notifications.webhookEnabled', true),
            renderPsSettingRow({
              label: st('set.core.webhook'),
              meta: st('set.core.webhookDesc'),
              borderTop: true,
              actionHtml: `
<div class="ps-btn-row" style="justify-content:flex-end;flex-wrap:wrap;">
${renderPsSelect({
                  id: 'notif-webhook-provider',
                  attrs: 'style="min-width:128px;"',
                  optionsHtml: (
                    [
                      ['generic', st('set.core.whGeneric')],
                      ['feishu', st('set.core.whFeishu')],
                      ['wecom', st('set.core.whWecom')],
                      ['dingtalk', st('set.core.whDingtalk')],
                      ['telegram', 'Telegram'],
                      ['discord', 'Discord'],
                      ['bark', 'Bark (iOS)']
                    ] as const
                  )
                    .map(([val, lbl]) => `<option value="${val}" ${s.notifications.webhookProvider === val ? 'selected' : ''}>${esc(lbl)}</option>`)
                    .join('')
                })}
<input id="notif-webhook-url" type="url" class="ps-input ps-mono" style="width:min(240px,100%);" placeholder="https://open.feishu.cn/..." value="${esc(coreCtx?.webhookUrlDraft ?? s.notifications.webhookUrl)}" />
${renderPsActionButton({ id: 'notif-webhook-save', label: st('set.core.saveUrl'), variant: 'primary', esc })}
${renderPsActionButton({ id: 'notif-test-btn', label: st('set.core.sendTest'), esc })}
</div>
<div id="notif-test-out" class="ps-foot-hint" style="margin-top:6px;text-align:right;">${esc(coreCtx?.notifTestTip || '')}</div>
`,
              esc
            })
          ].join('')
        )}
</div>
</div>
`;
}

function renderPlatformDiagnostics(
  pe: PlatformRuntimeDiagnostics | undefined,
  esc: (s: string) => string,
  ctx?: SettingsExtraCtx
): string {
  if (!pe) return '';
  const st = (key: string, params: Record<string, string | number> = {}) => settingsText(ctx, key, '', params);
  const tone = pe.checks.some((check) => check.status === 'warn') ? 'warning'
    : pe.checks.length > 0 && pe.checks.every((check) => check.status === 'ok') ? 'ok' : 'muted';
  const dataReady = pe.dataDirChecks.brainExists && pe.dataDirChecks.daemonExists;
  const kpis = [
    [st('set.diag.runtimeMode'), `${pe.runtimeLabel}${pe.isWsl2 && pe.wslDistro ? ` · ${pe.wslDistro}` : ''}`],
    [st('set.diag.dataDir'), st(dataReady ? 'set.diag.ready' : 'set.diag.pendingInit')],
    [st('set.diag.cdpProbe'), pe.cdpProbe.detectedPort ? st('set.diag.portNum', { port: pe.cdpProbe.detectedPort }) : pe.isRemoteSsh ? st('set.diag.localHostSide') : st('set.diag.notDetected')]
  ];
  return `<div class="ps-stack-8">
${renderPsSectionLabel(st('set.diag.platformTitle'), `${pe.runtimeLabel} · ${pe.platform}/${pe.arch}`, esc)}
${renderPsPanelCard(`
<div class="ps-diag-card-head">
<span class="ps-diag-card-title">${esc(`Node ${pe.nodeVersion}`)}</span>
${renderPsStatusBadge(pe.runtimeLabel, tone, false, esc)}
</div>
<div class="ps-diag-kpis">
${kpis.map(([label, value]) => `<div class="ps-diag-kpi">
<span class="ps-diag-kpi-label">${esc(label)}</span>
<span class="ps-diag-kpi-val" style="overflow-wrap:anywhere;">${esc(value)}</span>
</div>`).join('')}
</div>
<div class="ps-check-list">
${pe.checks.map((check) => `<div class="ps-check-row">
<span class="ps-check-dot-wrap">${renderPsStatusDot(check.status === 'ok' ? 'ok' : check.status === 'warn' ? 'warning' : 'muted')}</span>
<div class="ps-check-copy">
<div class="ps-check-label">${esc(check.label)}</div>
<div class="ps-check-detail">${esc(check.detail)}</div>
</div>
</div>`).join('')}
</div>
${pe.cdpProbe.guidance ? `<div class="ps-diag-meta" style="white-space:normal;overflow-wrap:anywhere;">${esc(pe.cdpProbe.guidance)}</div>` : ''}
`, 'ps-diag-card')}
</div>`;
}

export function renderSettingsDiagnosticsSection(ctx: SettingsRenderCtx): string {
  const { data, esc, fmtTime } = ctx;
  const st = (key: string, params: Record<string, string | number> = {}, fallback = '') =>
    settingsText(ctx, key, fallback, params, data);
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
    ? st('set.common.connected')
    : l2?.state === 'relaunching'
      ? st('set.diag.l2Relaunching')
      : l2?.state === 'error'
        ? st('set.diag.l2Paused')
        : l2?.enabled
          ? st('set.common.waiting')
          : st('set.common.notEnabled');

  const portMatch = (l2?.launchCommand || '').match(/--remote-debugging-port=(\d+)/);
  const cdpPort = portMatch ? portMatch[1] : '9222';

  return `
<div class="ps-stack-16">
${renderPsPageHeader(
        st('set.search.diagnostics'),
        st('set.diag.subtitle', { ver: data.pluginVersion || '0.3.0', passed: passedCount, total: checks.length, l2: l2BadgeText }),
        `<button type="button" class="ps-btn ps-btn-secondary settings-sec-jump-btn" data-settings-sec="home">${esc(st('set.diag.backHome'))}</button>`,
        esc
      )}

<div class="ps-grid-2">
${renderPsPanelCard(
          `
<div class="ps-diag-card-head">
<span class="ps-diag-card-title">${esc(st('set.diag.complianceTitle', {}, '安全与合规自检'))}</span>
${renderPsStatusBadge(allPassed ? st('set.diag.passedRatio', { passed: passedCount, total: checks.length }) : st('set.diag.attention'), allPassed ? 'ok' : 'warning', false, esc)}
</div>
<div class="ps-check-list">
${checks
                .map(
                  (c) => `
<div class="ps-check-row">
<span class="ps-check-dot-wrap">${renderPsStatusDot(c.passed ? 'ok' : 'danger')}</span>
<div class="ps-check-copy">
<div class="ps-check-label" title="${esc(c.detail)}">${esc(c.label)}</div>
${c.passed ? '' : `<div class="ps-check-detail">${esc(c.detail)}</div>`}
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
<span class="ps-diag-card-title">${esc(st('set.diag.l2Title', {}, '桌面增强连接'))}</span>
${renderPsStatusBadge(l2BadgeText, l2BadgeTone, false, esc)}
</div>
<p class="ps-diag-msg">${esc(l2?.message || st('set.diag.l2Fallback'))}</p>
${
                connected
                  ? `
<div class="ps-diag-kpis">
<div class="ps-diag-kpi">
<span class="ps-diag-kpi-label">${esc(st('set.diag.debugPort'))}</span>
<span class="ps-diag-kpi-val ps-mono ps-tabular">${esc(cdpPort)}</span>
</div>
<div class="ps-diag-kpi">
<span class="ps-diag-kpi-label">${esc(st('set.diag.mountState'))}</span>
<span class="ps-diag-kpi-val is-ok">${esc(st('set.diag.synced'))}</span>
</div>
<div class="ps-diag-kpi">
<span class="ps-diag-kpi-label">${esc(st('set.diag.enabledMods'))}</span>
<span class="ps-diag-kpi-val ps-mono ps-tabular">${totalCount} / ${DESKTOP_SUBFEATURES.length + 1}</span>
</div>
${
  data.conflictDoctor?.sidecarHealth
    ? `<div class="ps-diag-kpi" title="${esc(data.conflictDoctor.sidecarHealth.lastErrorDetail || '')}">
<span class="ps-diag-kpi-label">${esc(st('set.diag.sidecarRestarts24h'))}</span>
<span class="ps-diag-kpi-val ${data.conflictDoctor.sidecarHealth.status === 'warn' ? 'is-warn' : 'is-ok'} ps-tabular">${esc(
        st(
          data.conflictDoctor.sidecarHealth.status === 'warn' ? 'set.diag.sidecarWarn' : 'set.diag.sidecarHealthy',
          { count: data.conflictDoctor.sidecarHealth.restarts24h }
        )
      )}</span>
</div>`
    : ''
}
</div>
`
                  : l2?.enabled
                    ? `
<div class="ps-btn-row">
${renderPsActionButton({ id: 'l2-relaunch-btn', label: st('set.diag.relaunchConnect'), variant: 'primary', esc })}
<span id="l2-relaunch-out" class="ps-foot-hint"></span>
</div>
`
                    : ''
              }
</div>
<div class="ps-diag-bottom">
<div class="ps-cmd-box">
<div class="ps-cmd-label">${esc(st('set.diag.fallbackCmd'))}</div>
<div class="ps-cmd-code ps-mono">${esc(l2?.launchCommand || 'open -a Antigravity --args --remote-debugging-port=9222')}</div>
</div>
<div class="ps-diag-meta ps-mono">v${esc(data.pluginVersion || '0.3.0')} · ${esc(data.dataDir || '')}</div>
</div>
`,
          'ps-diag-card ps-diag-card-split'
        )}
</div>

${renderPlatformDiagnostics(data.conflictDoctor?.platformEnv, esc, ctx)}

<div class="ps-stack-8">
${renderPsSectionLabel(
        st('set.diag.conflictSection'),
        data.conflictDoctor
          ? st('set.diag.skillsMeta', {
              count: data.conflictDoctor.skillFootprint.totalSkills,
              kb: (data.conflictDoctor.skillFootprint.totalBytes / 1024).toFixed(1),
              tokens: data.conflictDoctor.skillFootprint.estTokens
            })
          : ctx.conflictDoctorLoading
            ? st('set.diag.scanningPlugins')
            : st('set.diag.clickScan'),
        esc
      )}
${renderPsPanelCard(
        data.conflictDoctor
          ? `
<div class="ps-diag-card-head">
<span class="ps-diag-card-title">${esc(st('set.diag.scannedPlugins', { count: data.conflictDoctor.installedPluginsCount }))}</span>
<div class="ps-btn-row">
${renderPsStatusBadge(
              data.conflictDoctor.conflicts.length === 0 ? st('set.diag.zeroConflict') : st('set.diag.overlapsFound', { count: data.conflictDoctor.conflicts.length }),
              data.conflictDoctor.conflicts.length === 0 ? 'ok' : 'warning',
              false,
              esc
            )}
${renderPsActionButton({
              id: 'conflict-doctor-refresh-btn',
              label: st(ctx.conflictDoctorLoading ? 'set.diag.checking' : 'set.diag.refreshCheck'),
              disabled: Boolean(ctx.conflictDoctorLoading),
              esc
            })}
</div>
</div>
<div class="ps-check-list">
${
              data.conflictDoctor.conflicts.length > 0
                ? data.conflictDoctor.conflicts
                    .map(
                      (c) => `
<div class="ps-check-row">
<span class="ps-check-dot-wrap">${renderPsStatusDot('warning')}</span>
<div class="ps-check-copy">
<div class="ps-check-label">${esc(c.pluginName)} (${esc(c.category)})</div>
<div class="ps-check-detail">${esc(c.summary)}</div>
</div>
</div>
`
                    )
                    .join('')
                : `<div class="ps-check-row">
<span class="ps-check-dot-wrap">${renderPsStatusDot('ok')}</span>
<div class="ps-check-copy">
<div class="ps-check-label">${esc(st('set.diag.noConflictRow'))}</div>

</div>
</div>`
            }
${
              data.conflictDoctor.customAgentRisk
                ? `<div class="ps-check-row">
<span class="ps-check-dot-wrap">${renderPsStatusDot(data.conflictDoctor.customAgentRisk.status === 'warn' ? 'warning' : 'ok')}</span>
<div class="ps-check-copy">
<div class="ps-check-label">${esc(st('set.diag.customAgentTitle'))} · ${esc(
                    st(data.conflictDoctor.customAgentRisk.status === 'warn' ? 'set.diag.customAgentWarn' : 'set.diag.customAgentSafe')
                  )}</div>
<div class="ps-check-detail">${esc(data.conflictDoctor.customAgentRisk.summary)}</div>
</div>
</div>`
                : ''
            }
${
              data.conflictDoctor.agentFootprint && data.conflictDoctor.agentFootprint.totalAgents > 0
                ? data.conflictDoctor.agentFootprint.plugins
                    .map(
                      (p) => `<div class="ps-check-row">
<span class="ps-check-dot-wrap">${renderPsStatusDot(p.idle ? 'warning' : 'ok')}</span>
<div class="ps-check-copy">
<div class="ps-check-label">${esc(
                        p.idle
                          ? st('set.diag.idleAgentRow', {
                              plugin: p.pluginName,
                              count: p.agentCount,
                              days: data.conflictDoctor!.agentFootprint!.lookbackDays,
                              tokens: p.estTokens
                            })
                          : st('set.diag.activeAgentRow', {
                              plugin: p.pluginName,
                              count: p.agentCount,
                              days: data.conflictDoctor!.agentFootprint!.lookbackDays,
                              calls: p.invocationsRecent
                            })
                      )}</div>
${p.idle ? `<div class="ps-check-detail">${esc(st('set.diag.idleAgentHint'))}</div>` : ''}
</div>
</div>`
                    )
                    .join('')
                : ''
            }
</div>
${
              data.conflictDoctor.agentFootprint && data.conflictDoctor.agentFootprint.totalAgents > 0
                ? `<div class="ps-diag-meta ps-mono">${esc(
                    st('set.diag.agentFootprintMeta', {
                      total: data.conflictDoctor.agentFootprint.totalAgents,
                      idle: data.conflictDoctor.agentFootprint.idleAgentCount,
                      tokens: data.conflictDoctor.agentFootprint.idleEstTokens
                    })
                  )}</div>`
                : ''
            }
${data.conflictDoctor.scannedAtMs > 0 ? `<div class="ps-diag-meta ps-mono">${esc(st('set.diag.lastScan', { time: fmtTime(data.conflictDoctor.scannedAtMs) }))}</div>` : ''}
`
          : `
<div class="ps-diag-card-head">
<span class="ps-diag-card-title">${esc(st(ctx.conflictDoctorLoading ? 'set.diag.scanningPlugins' : 'set.diag.notScanned'))}</span>
${renderPsActionButton({
              id: 'conflict-doctor-refresh-btn',
              label: st(ctx.conflictDoctorLoading ? 'set.diag.checking' : 'set.diag.refreshCheck'),
              disabled: Boolean(ctx.conflictDoctorLoading),
              esc
            })}
</div>
`,
        'ps-diag-card'
      )}
</div>

${renderSettingsAgyCliSection(ctx)}

${renderStorageAudit(ctx)}

<div class="ps-stack-8">
${renderPsSectionLabel(st('set.diag.auditSection', {}, '自动化执行日志'), st('set.diag.auditCount', { count: audits.length }), esc)}
${renderPsPanelCard(
          audits.length > 0
            ? `
<div class="ps-audit-head">
<span>${esc(st('set.diag.auditTime'))}</span>
<span>${esc(st('set.diag.auditHook'))}</span>
<span>${esc(st('set.diag.auditStatus'))}</span>
<span>${esc(st('set.diag.auditSummary'))}</span>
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
            : `<div class="ps-empty">${esc(st('set.diag.auditEmpty'))}</div>`,
          'ps-audit-card'
        )}
</div>
</div>
`;
}

function renderAgyCliImpactBox(
  st: (key: string, params?: Record<string, string | number>, fallback?: string) => string,
  esc: (s: string) => string
): string {
  const impacts: ReadonlyArray<{ title: string; tag: string; tone: 'danger' | 'warning'; desc: string }> = [
    {
      title: st('set.agyCli.impactAutoTitle'),
      tag: st('set.agyCli.impactAutoTitleTag'),
      tone: 'danger',
      desc: st('set.agyCli.impactAutoTitleDesc')
    },
    {
      title: st('set.agyCli.impactMascot'),
      tag: st('set.agyCli.impactMascotTag'),
      tone: 'warning',
      desc: st('set.agyCli.impactMascotDesc')
    },
    {
      title: st('set.agyCli.impactThought'),
      tag: st('set.agyCli.impactThoughtTag'),
      tone: 'warning',
      desc: st('set.agyCli.impactThoughtDesc')
    }
  ];
  return `
<div class="ps-cli-impact-box"><div class="ps-cli-impact-head">${esc(st('set.agyCli.impactHeading'))}</div><ul class="ps-cli-impact-list">${impacts
      .map(
        (item) => `<li class="ps-cli-impact-item"><div class="ps-cli-impact-item-top"><span class="ps-cli-impact-name">${esc(item.title)}</span>${renderPsStatusBadge(item.tag, item.tone, false, esc)}</div><div class="ps-cli-impact-desc">${esc(item.desc)}</div></li>`
      )
      .join('')}</ul>
</div>
<div class="ps-cli-unaffected">${esc(st('set.agyCli.unaffectedNote'))}</div>`;
}

function renderAgyCliInstallFeedback(
  st: (key: string, params?: Record<string, string | number>, fallback?: string) => string,
  esc: (s: string) => string,
  opts: {
    installing?: boolean;
    result?: AgyCliInstallResult | null;
    tip?: string;
  }
): string {
  if (opts.installing) {
    return `<div class="ps-update-status-line" role="status">${esc(st('set.agyCli.installingMsg'))}</div>`;
  }
  const blocks: string[] = [];
  if (opts.result) {
    const res = opts.result;
    blocks.push(`
<div class="ps-update-result ${res.ok ? 'is-ok' : 'is-error'}" role="status"><div class="ps-update-result-head">${esc(res.message)}</div>${res.steps.length > 0 ? `<ul class="ps-update-steps">${res.steps.map((step) => `<li>${esc(step)}</li>`).join('')}</ul>` : ''}
  ${res.ok && res.needsRestartForHooks ? `<div class="ps-update-restart">${esc(st('set.agyCli.restartHookHint'))}</div>` : ''}
</div>`);
  }
  if (opts.tip) {
    blocks.push(`<div class="ps-foot-hint" role="status">${esc(opts.tip)}</div>`);
  }
  return blocks.join('');
}

function renderAgyCliManualCmdStrip(
  st: (key: string, params?: Record<string, string | number>, fallback?: string) => string,
  esc: (s: string) => string,
  manualCommand: string,
  disabled: boolean,
  copied = false
): string {
  return `
<div class="ps-cli-cmd-strip"><div class="ps-cli-cmd-copy"><span class="ps-cli-cmd-label">${esc(st('set.agyCli.manualCmdLabel'))}</span><code class="ps-cli-cmd-code ps-mono">${esc(manualCommand)}</code></div>${renderPsActionButton({
    label: st(copied ? 'set.agyCli.copiedCmdBtn' : 'set.agyCli.copyCmdBtn'),
    extraClass: 'ps-btn-xs agy-cli-copy-cmd-btn',
    disabled,
    esc
  })}
</div>`;
}

/** 渲染设置中心（首页缺失态 / 运行诊断页常驻）的 Antigravity CLI (agy) 检测与一键安装卡片。 */
export function renderSettingsAgyCliSection(ctx: SettingsRenderCtx): string {
  const { data, esc, agyCliInstalling, agyCliChecking, agyCliCmdCopied, agyCliInstallResult, agyCliTip } = ctx;
  const st = (key: string, params: Record<string, string | number> = {}, fallback = '') =>
    settingsText(ctx, key, fallback, params, data);

  const cli = data.agyCliStatus;
  const available = cli?.available === true;
  const deferred = Boolean(!available && data.settings.agyCli?.installPromptDeferred);
  const busy = Boolean(agyCliInstalling || agyCliChecking);
  const canAutoInstall = cli?.canAutoInstall !== false;
  const defaultPath = cli?.defaultInstallPath || '~/.local/bin/agy';
  const manualCommand = cli?.manualInstallCommand || 'curl -fsSL https://antigravity.google/cli/install.sh | bash';

  const statusBadge = available
    ? renderPsStatusBadge(st('set.agyCli.badgeReady'), 'ok', false, esc)
    : deferred
      ? `${renderPsStatusBadge(st('set.agyCli.badgeMissing'), 'warning', false, esc)}${renderPsStatusBadge(st('set.agyCli.badgeDeferred'), 'muted', false, esc)}`
      : renderPsStatusBadge(st('set.agyCli.badgeMissing'), 'warning', false, esc);

  const rowMeta = available
    ? st('set.agyCli.rowMetaReady', { ver: cli?.version || 'available', path: cli?.path || 'PATH' })
    : deferred
      ? st('set.agyCli.rowMetaDeferred')
      : st('set.agyCli.rowMetaMissing');

  const sectionMeta = available ? (cli?.version || 'ready') : st('set.agyCli.badgeMissing');

  const installBtnLabel = agyCliInstalling
    ? st('set.agyCli.installingBtn')
    : agyCliInstallResult && !agyCliInstallResult.ok
      ? st('set.agyCli.retryBtn')
      : st('set.agyCli.installSettingsBtn');

  const feedbackHtml = renderAgyCliInstallFeedback(st, esc, {
    installing: agyCliInstalling,
    result: agyCliInstallResult,
    tip: agyCliTip
  });

  const missingDetailsHtml = !available
    ? `
<details class="ps-cli-details"${agyCliInstallResult && !agyCliInstallResult.ok ? ' open' : ''}><summary><span>${esc(st('set.agyCli.viewImpactToggle'))}</span>${renderSettingsIcon('chevron-down', 13, 'ps-ico-muted')}</summary><div class="ps-cli-details-body">${renderAgyCliImpactBox(st, esc)}
    ${cli?.unsupportedReason ? `<div class="ps-update-warn" role="alert">${esc(cli.unsupportedReason)}</div>` : `<div class="ps-cli-source-meta">${esc(st('set.agyCli.sourceNote', { path: defaultPath }))}</div>`}
    ${renderAgyCliManualCmdStrip(st, esc, manualCommand, Boolean(agyCliInstalling), Boolean(agyCliCmdCopied))}</div>
</details>`
    : '';

  return `
<div id="settings-agy-cli-section" class="ps-stack-8">
${renderPsSectionLabel(st('set.agyCli.section'), sectionMeta, esc)}
${renderPsPanelCard(
    `
${renderPsSettingRow({
      label: st('set.agyCli.rowTitle'),
      meta: rowMeta,
      actionHtml: `
<div class="ps-btn-row ps-update-actions">${statusBadge}
  ${!available && canAutoInstall ? renderPsActionButton({
    id: 'settings-agy-cli-install-btn',
    label: installBtnLabel,
    variant: 'primary',
    extraClass: 'agy-cli-install-btn',
    disabled: busy,
    esc
  }) : ''}
  ${renderPsActionButton({
    id: 'settings-agy-cli-recheck-btn',
    label: st(agyCliChecking ? 'set.agyCli.recheckingBtn' : 'set.agyCli.recheckBtn'),
    extraClass: 'agy-cli-recheck-btn',
    disabled: busy,
    esc
  })}
</div>`,
      esc
    })}
${feedbackHtml ? `<section id="agy-cli-action-panel" class="ps-update-panel">${feedbackHtml}</section>` : ''}
${missingDetailsHtml}
`
  )}
</div>
`;
}

/** 渲染首次/未推迟进入工作台检测到缺少 agy CLI 时的安装引导弹窗。 */
export function renderAgyCliMissingDialog(opts: {
  data: OverviewPayload;
  installing?: boolean;
  checking?: boolean;
  cmdCopied?: boolean;
  installResult?: AgyCliInstallResult | null;
  tip?: string;
  esc: (s: string) => string;
  uiText: (key: string, params?: Record<string, string | number>, fallback?: string) => string;
}): string {
  const { data, installing = false, checking = false, cmdCopied = false, installResult = null, tip = '', esc, uiText } = opts;
  const ctx: SettingsExtraCtx = { data, uiText };
  const st = (key: string, params: Record<string, string | number> = {}, fallback = '') =>
    settingsText(ctx, key, fallback, params, data);

  const cli = data.agyCliStatus;
  const installedNow = Boolean(cli?.available || (installResult?.ok && installResult.agyCliStatus?.available));
  const busy = installing || checking;
  const canAutoInstall = cli?.canAutoInstall !== false;
  const defaultPath = cli?.defaultInstallPath || '~/.local/bin/agy';
  const manualCommand = installResult?.manualCommand || cli?.manualInstallCommand || 'curl -fsSL https://antigravity.google/cli/install.sh | bash';

  const feedbackHtml = renderAgyCliInstallFeedback(st, esc, {
    installing,
    result: installResult,
    tip
  });

  const primaryBtnLabel = installing
    ? st('set.agyCli.installingBtn')
    : installResult && !installResult.ok
      ? st('set.agyCli.retryBtn')
      : st('set.agyCli.installBtn');

  return `
<div id="agy-cli-missing-backdrop" class="ps-cli-modal-backdrop" data-cli-installing="${installing ? '1' : '0'}"><section id="agy-cli-missing-dialog" class="ps-cli-modal" role="dialog" aria-modal="true" aria-labelledby="agy-cli-dialog-title" aria-describedby="agy-cli-dialog-sub" tabindex="-1" ><div class="ps-cli-modal-head"><div class="ps-cli-modal-head-left"><span class="ps-icon-chip ${installedNow ? 'is-ok' : 'is-warn'}">${renderSettingsIcon('terminal', 16)}</span><div class="ps-cli-modal-title-wrap"><div class="ps-cli-modal-title-row"><h2 id="agy-cli-dialog-title" class="ps-cli-modal-title">${esc(st('set.agyCli.dialogTitle'))}</h2>${renderPsStatusBadge(st(installedNow ? 'set.agyCli.badgeReady' : 'set.agyCli.badgeMissing'), installedNow ? 'ok' : 'warning', false, esc)}</div><p id="agy-cli-dialog-sub" class="ps-cli-modal-sub">${esc(st('set.agyCli.dialogSubtitle'))}</p></div></div><button type="button" id="agy-cli-dialog-close-btn" class="ps-cli-modal-close" aria-label="${esc(st('set.agyCli.closeAria'))}"
        ${installing ? 'disabled' : ''}
      >${renderSettingsIcon('x', 15)}</button>
    </div>

    <div class="ps-cli-modal-body">
      ${!installedNow ? renderAgyCliImpactBox(st, esc) : ''}
      ${feedbackHtml}
      ${!installedNow ? (
        cli?.unsupportedReason
          ? `<div class="ps-update-warn" role="alert">${esc(cli.unsupportedReason)}</div>`
          : `<div class="ps-cli-source-meta">${esc(st('set.agyCli.sourceNote', { path: defaultPath }))}</div>`
      ) : ''}
      ${!installedNow ? renderAgyCliManualCmdStrip(st, esc, manualCommand, installing, cmdCopied) : ''}
    </div>

    <div class="ps-cli-modal-foot">
      ${installedNow
        ? renderPsActionButton({
            id: 'agy-cli-dialog-done-btn',
            label: st('set.agyCli.doneBtn'),
            variant: 'primary',
            esc
          })
        : `
        ${renderPsActionButton({
          id: 'agy-cli-dialog-recheck-btn',
          label: st(checking ? 'set.agyCli.recheckingBtn' : 'set.agyCli.recheckBtn'),
          extraClass: 'agy-cli-recheck-btn',
          disabled: busy,
          esc
        })}
        ${renderPsActionButton({
          id: 'agy-cli-dialog-defer-btn',
          label: st('set.agyCli.deferBtn'),
          disabled: installing,
          esc
        })}
        ${canAutoInstall ? renderPsActionButton({
          id: 'agy-cli-dialog-install-btn',
          label: primaryBtnLabel,
          variant: 'primary',
          extraClass: 'agy-cli-install-btn',
          disabled: busy,
          esc
        }) : ''}
      `}</div></section>
</div>
`;
}

function resolvePluginInstallModeLabel(
  installMode: string | undefined,
  st: (key: string, params?: Record<string, string | number>, fallback?: string) => string
): string {
  const modeKey =
    installMode === 'git-link'
      ? 'set.update.modeGitLink'
      : installMode === 'git-copy'
        ? 'set.update.modeGitCopy'
        : installMode === 'release-copy'
          ? 'set.update.modeReleaseCopy'
          : 'set.update.modeUnknown';
  return st(modeKey);
}

export function renderSettingsAboutSection(ctx: SettingsRenderCtx): string {
  const { data, esc, pluginUpdateCheck, repoUrlCopied, pluginUpdateTip } = ctx;
  const st = (key: string, params: Record<string, string | number> = {}, fallback = '') =>
    settingsText(ctx, key, fallback, params, data);

  const info = data.pluginUpdateState;
  const version = info?.currentVersion || data.pluginVersion || '0.3.0';
  const commitShort = info?.currentCommit ? ` (${info.currentCommit.slice(0, 7)})` : '';
  const repoUrl = info?.repoUrl || data.settings.updates?.repoUrl || 'https://github.com/superzzz123/agy-prism-suite';
  const releasesUrl = info?.releasesUrl || `${repoUrl}/releases`;
  const issuesUrl = info?.issuesUrl || `${repoUrl}/issues`;
  const modeLabel = resolvePluginInstallModeLabel(info?.installMode, st);
  const hasUpdate = Boolean(pluginUpdateCheck?.ok && pluginUpdateCheck.hasUpdate);

  const capabilities: ReadonlyArray<{ icon: SettingsIconName; titleKey: string; descKey: string }> = [
    { icon: 'activity', titleKey: 'set.about.capMonitorTitle', descKey: 'set.about.capMonitorDesc' },
    { icon: 'zap', titleKey: 'set.about.capFlowTitle', descKey: 'set.about.capFlowDesc' },
    { icon: 'palette', titleKey: 'set.about.capVisualTitle', descKey: 'set.about.capVisualDesc' },
    { icon: 'shield-check', titleKey: 'set.about.capSafeTitle', descKey: 'set.about.capSafeDesc' }
  ];

  const headerBadge = hasUpdate
    ? renderPsStatusBadge(st('set.update.badgeAvailable'), 'warning', false, esc)
    : renderPsStatusBadge(`v${version}`, 'muted', true, esc);

  return `
<div class="ps-stack-16">
${renderPsPageHeader(
    st('set.search.about'),
    st('set.about.subtitle', { ver: version, commit: commitShort }),
    headerBadge,
    esc
  )}

<div id="settings-about-intro-section" class="ps-stack-8">
${renderPsSectionLabel(st('set.about.introSection'), 'Agy Prism Suite', esc)}
${renderPsPanelCard(
    `
<div class="ps-about-hero-head"><div class="ps-about-logo" aria-hidden="true">${renderPrismBrandSvg(42)}</div><div class="ps-about-hero-copy"><div class="ps-about-title-row"><h2 class="ps-about-brand">Agy Prism Suite</h2>${renderPsStatusBadge(`v${version}`, 'ok', true, esc)}
      ${renderPsStatusBadge('MIT', 'muted', true, esc)}</div><p class="ps-about-tagline">${esc(st('set.about.tagline'))}</p><p class="ps-about-desc">${esc(st('set.about.desc'))}</p></div>
</div>
<div class="ps-about-caps">
${capabilities
  .map(
    (cap) => `<div class="ps-about-cap"><span class="ps-about-cap-ico">${renderSettingsIcon(cap.icon, 15, 'ps-ico-accent')}</span><div class="ps-about-cap-copy"><div class="ps-about-cap-title">${esc(st(cap.titleKey))}</div><div class="ps-about-cap-desc">${esc(st(cap.descKey))}</div></div></div>`
  )
  .join('')}
</div>
<div class="ps-about-meta-strip"><div class="ps-about-meta-cell"><span class="ps-about-meta-label">${esc(st('set.about.metaLicense'))}</span><span class="ps-about-meta-val ps-mono">MIT License</span></div><div class="ps-about-meta-cell"><span class="ps-about-meta-label">${esc(st('set.about.metaInstall'))}</span><span class="ps-about-meta-val">${esc(modeLabel)}</span></div><div class="ps-about-meta-cell"><span class="ps-about-meta-label">${esc(st('set.about.metaArch'))}</span><span class="ps-about-meta-val ps-mono">${esc(st('set.about.metaArchVal'))}</span></div>
</div>
`,
    'ps-about-hero'
  )}
</div>

<div id="settings-github-section" class="ps-stack-8">
${renderPsSectionLabel(st('set.about.githubSection'), 'superzzz123/agy-prism-suite', esc)}
${renderPsPanelCard(
    `
${renderPsSettingRow({
      label: st('set.update.repoTitle'),
      meta: st('set.update.repoMeta'),
      actionHtml: `
<div class="ps-btn-row">
<button type="button" class="ps-btn ps-btn-secondary plugin-open-url-btn" data-url="${esc(repoUrl)}">
${renderSettingsIcon('github', 13)}
<span>${esc(st('set.update.openRepo'))}</span>
${renderSettingsIcon('external-link', 11, 'ps-ico-muted')}
</button>
<button type="button" class="ps-btn ps-btn-secondary plugin-open-url-btn" data-url="${esc(releasesUrl)}">
<span>${esc(st('set.update.openReleases'))}</span>
</button>
<button type="button" class="ps-btn ps-btn-secondary plugin-open-url-btn" data-url="${esc(issuesUrl)}">
<span>${esc(st('set.update.openIssues'))}</span>
</button>
<button type="button" class="ps-btn ps-btn-ghost plugin-copy-url-btn${repoUrlCopied ? ' is-copied' : ''}" data-url="${esc(repoUrl)}">
<span>${esc(st(repoUrlCopied ? 'set.agyCli.copiedCmdBtn' : 'set.update.copyRepo'))}</span>
</button>
</div>
`,
      esc
    })}
<div class="ps-about-repo-url-bar${repoUrlCopied ? ' is-copied' : ''}"><span class="ps-about-repo-url ps-mono">${esc(repoUrl)}</span>${repoUrlCopied && pluginUpdateTip ? `<span class="ps-about-repo-copied" role="status">${esc(pluginUpdateTip)}</span>` : ''}
</div>
`
  )}
</div>

${renderSettingsUpdateSection(ctx, { includeRepoRow: false, sectionTitleKey: 'set.about.upgradeSection' })}
</div>
`;
}

export function renderSettingsUpdateSection(
  ctx: SettingsRenderCtx,
  opts: { includeRepoRow?: boolean; sectionTitleKey?: string } = {}
): string {
  const {
    data,
    esc,
    fmtTime,
    pluginUpdateCheck,
    pluginUpdateApply,
    pluginUpdateChecking,
    pluginUpdateApplying,
    pluginUpdateApplyingForce,
    pluginUpdateForceConfirmOpen,
    pluginUpdateTip,
    repoUrlCopied
  } = ctx;
  const { includeRepoRow = true, sectionTitleKey = 'set.update.section' } = opts;
  const st = (key: string, params: Record<string, string | number> = {}, fallback = '') =>
    settingsText(ctx, key, fallback, params, data);

  const info = data.pluginUpdateState;
  const version = info?.currentVersion || data.pluginVersion || '0.3.0';
  const commitShort = info?.currentCommit ? ` (${info.currentCommit.slice(0, 7)})` : '';
  const channel = data.settings.updates?.channel || info?.channel || 'release';
  const repoUrl = info?.repoUrl || data.settings.updates?.repoUrl || 'https://github.com/superzzz123/agy-prism-suite';
  const releasesUrl = info?.releasesUrl || `${repoUrl}/releases`;
  const issuesUrl = info?.issuesUrl || `${repoUrl}/issues`;
  const modeLabel = resolvePluginInstallModeLabel(info?.installMode, st);

  const busy = Boolean(pluginUpdateChecking || pluginUpdateApplying);
  const check = pluginUpdateCheck ?? null;
  const apply = pluginUpdateApply ?? null;
  const hasUpdate = Boolean(check?.ok && check.hasUpdate);
  const canApply = Boolean(hasUpdate && check?.canOneClickUpdate && !busy);
  const effectiveInstallMode = check?.installMode || info?.installMode || 'unknown';
  const forceSupported = Boolean(effectiveInstallMode !== 'unknown' && (check ? check.canForceUpdate !== false : true));
  const showForceInTopActions = Boolean(
    forceSupported && !apply && ((hasUpdate && !check?.canOneClickUpdate) || (!hasUpdate && check?.ok && check.gitDirty) || (pluginUpdateApplying && pluginUpdateApplyingForce))
  );
  const showForceInHead = Boolean(forceSupported && !apply && check?.ok && !showForceInTopActions);
  const showForceInError = Boolean(forceSupported && apply && !apply.ok);
  const forceTargetLabel = check?.ok && check.latestVersion
    ? (check.latestVersion.startsWith('v') || check.latestVersion.startsWith('main@') ? check.latestVersion : `v${check.latestVersion}`)
    : (channel === 'main' ? 'main' : `v${version}`);
  const dirtyCount = check?.gitDirtyCount ?? (check?.gitDirty ? 1 : 0);

  let statusBadgeHtml = renderPsStatusBadge(`v${version}`, 'muted', true, esc);
  if (apply?.ok && apply.strategy !== 'noop') {
    statusBadgeHtml = renderPsStatusBadge(st('set.update.badgeUpdated'), 'ok', false, esc);
  } else if (hasUpdate) {
    statusBadgeHtml = renderPsStatusBadge(st('set.update.badgeAvailable'), 'warning', false, esc);
  } else if (check?.ok && !check.hasUpdate) {
    statusBadgeHtml = renderPsStatusBadge(st('set.update.badgeUpToDate'), 'ok', false, esc);
  }

  const channelCtrl = renderPsSegmented(
    [
      { id: 'release', label: st('set.update.chRelease'), btnClass: 'plugin-update-channel-btn', dataAttr: 'data-update-channel="release"', disabled: busy },
      { id: 'main', label: st('set.update.chMain'), btnClass: 'plugin-update-channel-btn', dataAttr: 'data-update-channel="main"', disabled: busy }
    ],
    channel,
    esc
  );

  const panelBlocks: string[] = [];
  if (pluginUpdateChecking) {
    panelBlocks.push(`<div class="ps-update-status-line">${esc(st('set.update.checkingMsg'))}</div>`);
  } else if (pluginUpdateApplying) {
    panelBlocks.push(`<div class="ps-update-status-line">${esc(st(pluginUpdateApplyingForce ? 'set.update.forceApplyingMsg' : 'set.update.applyingMsg'))}</div>`);
  } else {
    if (pluginUpdateForceConfirmOpen && forceSupported && !busy) {
      const confirmDesc = effectiveInstallMode === 'git-link'
        ? (dirtyCount > 0
            ? st('set.update.forceConfirmGitDirty', { count: dirtyCount })
            : st('set.update.forceConfirmGitClean'))
        : st('set.update.forceConfirmArchive');
      panelBlocks.push(`
<div id="plugin-force-update-confirm" class="ps-confirm-bar" role="alert"><strong>${esc(st('set.update.forceConfirmTitle', { target: forceTargetLabel }))}</strong><p>${esc(confirmDesc)}</p><div class="ps-btn-row">${renderPsActionButton({
      id: 'plugin-confirm-force-update-btn',
      label: st('set.update.forceConfirmSubmit'),
      variant: 'primary',
      disabled: busy,
      esc
    })}
    ${renderPsActionButton({
      id: 'plugin-cancel-force-update-btn',
      label: st('set.update.forceConfirmCancel'),
      variant: 'secondary',
      disabled: busy,
      esc
    })}</div>
</div>`);
    }

    if (apply) {
      panelBlocks.push(`
<div class="ps-update-result ${apply.ok ? 'is-ok' : 'is-error'}">
<div class="ps-update-result-head">${esc(apply.message)}</div>
${apply.backupRef ? `<div class="ps-update-backup-hint ps-mono">${esc(st('set.update.backupNotice', { ref: apply.backupRef }))}</div>` : ''}
${apply.steps.length > 0 ? `<ul class="ps-update-steps">${apply.steps.map((step) => `<li>${esc(step)}</li>`).join('')}</ul>` : ''}
${apply.ok && apply.needsRestart ? `<div class="ps-update-restart">${esc(st('set.update.restartHint'))}</div>` : ''}
${showForceInError && !pluginUpdateForceConfirmOpen ? `<div class="ps-update-error-actions">${renderPsActionButton({
  id: 'plugin-force-update-btn',
  label: st('set.update.forceRetryBtn'),
  variant: 'secondary',
  extraClass: 'ps-btn-warning ps-btn-xs',
  disabled: busy,
  esc
})}</div>` : ''}
</div>`);
    } else if (check) {
      if (!check.ok) {
        panelBlocks.push(`
<div class="ps-update-result is-error">
<div class="ps-update-result-head">${esc(check.error || pickLocaleText(resolvePluginUiLocale(data.settings.localization), '检查更新失败', 'Failed to check for updates'))}</div>
</div>`);
      } else {
        const headText = check.hasUpdate
          ? st('set.update.availableHead', { cur: check.currentVersion, latest: check.latestVersion.startsWith('v') || check.latestVersion.startsWith('main@') ? check.latestVersion : `v${check.latestVersion}` })
          : st('set.update.upToDateHead', { ver: check.currentVersion });
        const checkedAtText = st('set.update.checkedAt', { time: fmtTime(check.checkedAtMs) });

        panelBlocks.push(`
<div class="ps-update-head">
<div class="ps-update-head-main">
<span class="ps-update-head-title">${esc(headText)}</span>
<span class="ps-update-head-meta ps-mono">${esc(checkedAtText)}</span>
</div>
<div class="ps-update-head-actions">
${showForceInHead ? `<button type="button" id="plugin-force-update-btn" class="ps-btn ps-btn-ghost ps-btn-xs ps-update-force-link"${busy ? ' disabled' : ''}>${esc(st(hasUpdate ? 'set.update.forceBtn' : 'set.update.forceReinstallBtn'))}</button>` : ''}
${check.releaseUrl ? `<button type="button" class="ps-btn ps-btn-ghost ps-btn-xs plugin-open-url-btn" data-url="${esc(check.releaseUrl)}">${esc(st('set.update.viewOnGithub'))}${renderSettingsIcon('external-link', 12)}</button>` : ''}
</div>
</div>`);

        if (check.fallbackNotice) {
          panelBlocks.push(`<div class="ps-update-notice">${esc(check.fallbackNotice)}</div>`);
        }
        if (check.hasUpdate && !check.canOneClickUpdate && check.blockReason) {
          panelBlocks.push(`<div class="ps-update-warn">${esc(check.blockReason)}</div>`);
        } else if (!check.hasUpdate && check.gitDirty) {
          panelBlocks.push(`<div class="ps-update-warn">${esc(st('set.update.dirtyNoticeNoUpdate', { count: Math.max(1, dirtyCount) }))}</div>`);
        }

        if (check.entries.length > 0) {
          const entriesHtml = check.entries
            .map((entry) => {
              const dateStr = entry.publishedAt ? entry.publishedAt.slice(0, 10) : '';
              const bullets = entry.highlights.length > 0
                ? `<ul class="ps-update-list">${entry.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>`
                : entry.body
                  ? `<div class="ps-update-body-plain">${esc(entry.body.slice(0, 420))}</div>`
                  : '';
              return `
<div class="ps-update-entry">
<div class="ps-update-entry-head">
<span class="ps-update-entry-title ps-mono">${esc(entry.title || entry.tag)}</span>
${dateStr ? `<span class="ps-update-entry-date ps-mono">${esc(dateStr)}</span>` : ''}
</div>
${bullets}
</div>`;
            })
            .join('');
          panelBlocks.push(`
<div class="ps-update-notes">
<div class="ps-update-notes-label">${esc(st('set.update.notesHeading'))}</div>
${entriesHtml}
</div>`);
        } else {
          panelBlocks.push(`<div class="ps-update-empty">${esc(st('set.update.notesEmpty'))}</div>`);
        }
      }
    }
  }

  const autoCheckEnabled = data.settings.updates?.autoCheck !== false;
  const autoCheckRowHtml = renderPsSettingRow({
    label: st('set.update.autoCheckTitle'),
    meta: st('set.update.autoCheckMeta'),
    borderTop: true,
    actionHtml: renderPsSwitch({
      label: st('set.update.autoCheckTitle'),
      checked: autoCheckEnabled,
      disabled: busy,
      extraAttr: ' id="plugin-auto-check-toggle"',
      esc
    }),
    esc
  });

  const repoRowHtml = includeRepoRow
    ? renderPsSettingRow({
        label: st('set.update.repoTitle'),
        meta: st('set.update.repoMeta'),
        borderTop: true,
        actionHtml: `
<div class="ps-btn-row">
<button type="button" class="ps-btn ps-btn-secondary plugin-open-url-btn" data-url="${esc(repoUrl)}">
${renderSettingsIcon('github', 13)}
<span>${esc(st('set.update.openRepo'))}</span>
${renderSettingsIcon('external-link', 11, 'ps-ico-muted')}
</button>
<button type="button" class="ps-btn ps-btn-secondary plugin-open-url-btn" data-url="${esc(releasesUrl)}">
<span>${esc(st('set.update.openReleases'))}</span>
</button>
<button type="button" class="ps-btn ps-btn-secondary plugin-open-url-btn" data-url="${esc(issuesUrl)}">
<span>${esc(st('set.update.openIssues'))}</span>
</button>
<button type="button" class="ps-btn ps-btn-ghost plugin-copy-url-btn" data-url="${esc(repoUrl)}">
<span>${esc(st('set.update.copyRepo'))}</span>
</button>
</div>
`,
        esc
      })
    : '';
  const showUpdateTip = Boolean(pluginUpdateTip && (!repoUrlCopied || includeRepoRow));

  return `
<div id="settings-update-section" class="ps-stack-8">
${renderPsSectionLabel(st(sectionTitleKey), `v${version}${commitShort}`, esc)}
${renderPsPanelCard(
    `
${renderPsSettingRow({
      label: st('set.update.rowTitle'),
      meta: st('set.update.rowMeta', { ver: `v${version}${commitShort}`, mode: modeLabel }),
      actionHtml: `
<div class="ps-btn-row ps-update-actions">
${statusBadgeHtml}
${channelCtrl}
${renderPsActionButton({
        id: 'plugin-check-update-btn',
        label: st(pluginUpdateChecking ? 'set.update.checkingBtn' : 'set.update.checkBtn'),
        variant: hasUpdate || showForceInTopActions ? 'secondary' : 'primary',
        disabled: busy,
        esc
      })}
${hasUpdate && !showForceInTopActions ? renderPsActionButton({
        id: 'plugin-apply-update-btn',
        label: st(pluginUpdateApplying && !pluginUpdateApplyingForce ? 'set.update.applyingBtn' : 'set.update.applyBtn'),
        variant: 'primary',
        disabled: !canApply,
        esc
      }) : ''}
${showForceInTopActions ? renderPsActionButton({
        id: 'plugin-force-update-btn',
        label: st(pluginUpdateApplying && pluginUpdateApplyingForce ? 'set.update.forceApplyingBtn' : 'set.update.forceBtn'),
        variant: 'secondary',
        extraClass: 'ps-btn-warning',
        disabled: busy,
        esc
      }) : ''}
</div>
`,
      esc
    })}
${panelBlocks.length > 0 ? `<section id="plugin-update-panel" class="ps-update-panel">${panelBlocks.join('')}</section>` : ''}
${autoCheckRowHtml}
${repoRowHtml}
${showUpdateTip ? `<div id="plugin-update-tip" class="ps-update-tip">${esc(pluginUpdateTip || '')}</div>` : ''}
`
  )}
</div>
`;
}

export function renderSettingsView(ctx: SettingsRenderCtx): string {
  const activePage = normalizePage(ctx.sectionFilter);
  const { data, esc } = ctx;
  const query = ctx.settingsSearchQuery ?? '';
  const hasQuery = Boolean(query.trim());
  const t = (key: string, fallback = '') => settingsText(ctx, `set.search.${key}`, fallback, {}, data);

  const showHomeAgyCliCard = data.agyCliStatus?.available === false || Boolean(ctx.agyCliInstalling || ctx.agyCliInstallResult);

  let contentHtml = '';
  if (activePage === 'home') {
    contentHtml = `
<div class="ps-stack-20">
${renderSettingsStatusStrip(data, esc, ctx)}
${showHomeAgyCliCard ? renderSettingsAgyCliSection(ctx) : ''}
${renderSettingsQuickControls(data, esc, ctx.settingsBackupTip, ctx)}
${renderSettingsModuleGrid(data, esc, ctx)}
</div>
`;
  } else if (activePage === 'appearance') {
    contentHtml = renderSettingsAppearanceSection(data, esc, ctx);
  } else if (activePage === 'desktop') {
    contentHtml = renderSettingsDesktopSection(data, esc, ctx.mascotModelDraft ?? null, ctx);
  } else if (activePage === 'autotitle') {
    contentHtml = renderSettingsAutotitleSection(ctx);
  } else if (activePage === 'fast') {
    contentHtml = renderSettingsFastSection(ctx);
  } else if (activePage === 'core') {
    contentHtml = renderSettingsCoreSection(data, esc, ctx);
  } else if (activePage === 'backup') {
    contentHtml = renderSettingsBackupSection(ctx);
  } else if (activePage === 'about') {
    contentHtml = renderSettingsAboutSection(ctx);
  } else {
    contentHtml = renderSettingsDiagnosticsSection(ctx);
  }

  const matchedSearchItems = hasQuery ? searchSettingsItems(data, query, ctx) : null;
  return `
<div class="ps-settings-body">
${renderSettingsSidebar(data, activePage, esc, ctx)}
<main class="ps-main">
<div class="ps-main-inner">
<div class="ps-settings-search-sticky"><div class="ps-settings-search-bar">
${renderSettingsIcon('search', 14, 'ps-search-ico')}
<input id="settings-search-input" class="ps-search-input" type="search" autocomplete="off" spellcheck="false" value="${esc(query)}" placeholder="${esc(t('placeholder'))}" aria-label="${esc(t('aria'))}" aria-controls="settings-search-results">
<kbd id="settings-search-kbd" class="ps-search-kbd"${hasQuery ? ' hidden' : ''}>/</kbd>
<span id="settings-search-count" class="ps-search-count ps-tabular"${hasQuery ? '' : ' hidden'}>${matchedSearchItems ? matchedSearchItems.length : ''}</span>
<button type="button" id="settings-search-clear" class="ps-search-clear" aria-label="${esc(t('clear'))}"${hasQuery ? '' : ' hidden'}>×</button>
</div></div>
<div id="settings-search-results"${hasQuery ? '' : ' hidden'}>${matchedSearchItems ? renderSettingsSearchResults(ctx, matchedSearchItems) : ''}</div>
<div id="settings-section-content"${hasQuery ? ' hidden' : ''}>${contentHtml}</div>
</div>
</main>
</div>
`;
}
