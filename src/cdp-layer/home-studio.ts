// 新建对话空白页光学 Studio 工作台（洁净室原创，无整屏装饰背景，切 Tab 尺寸恒定）
// 设计与合规铁律：
// 1. 严禁修改宿主全局容器（html/body/main/aside/#root/#app）的 position/transform/z-index/backdrop-filter；
// 2. 全模块零 backdrop-filter、零顶层 :has()，不绘制整屏装饰 Canvas 背景，透出主题原生干净底色；
// 3. 严格 z-index: 2，始终低于极光边框、桌宠舞台与所有宿主/插件弹出菜单；并在输入框上方预留 >=88px 桌宠净空区；
// 4. 切换 4 个内容标签时卡片宽高与屏幕位置完全锁定，内容区内部平滑滚动，零布局跳动，豁免 data-has-browser-hole="true"。

import { cdpT, isCdpEnglish } from '../i18n/cdp-i18n.js';
import type {
  PluginUpdateNotice,
  PrismAccentPreset,
  PrismAmbientIntensity,
  PrismCornerStyle,
  PrismMotionLevel,
  PrismThemeMode,
  QuotaGroupItem,
  UsageTimeRange
} from '../shared/types.js';
import {
  resolveAccentPalette,
  resolveCornerRadiusTokens,
  resolveLayer2SurfacePalette,
  scanVisibleOverlayPortals,
  type Layer2SurfacePalette,
  type VisibleOverlayScanResult
} from './prism-fx.js';
import type { PrismDomBus } from './dom-bus.js';

type AccentPalette = ReturnType<typeof resolveAccentPalette>;

export const HOME_STUDIO_HOST_ID = 'agy-prism-l2-home-stage';
export const HOME_STUDIO_NATIVE_HIDDEN_ATTR = 'data-agy-prism-home-native-hidden';
export const HOME_STUDIO_OVERLAY_RAISE_ATTR = 'data-agy-prism-overlay-above-stage';
const HOME_STUDIO_MODE_STORAGE_KEY = 'agy-prism-home-studio-mode';
const HOME_STUDIO_TAB_STORAGE_KEY = 'agy-prism-home-studio-tab';
const HOME_STUDIO_RANGE_STORAGE_KEY = 'agy-prism-home-studio-range';

const MASCOT_CLEARANCE_PX = 88;
const STUDIO_TOP_CHROME_H = 76;
const STUDIO_TOP_CHROME_NARROW_H = 104;
const STUDIO_FIXED_CARD_H = 472;
const STUDIO_COMPACT_CARD_H = 256;

export type HomeStudioTab = 'overview' | 'models' | 'quotas' | 'recent';
export type HomeStudioRange = Extract<UsageTimeRange, '7d' | '30d' | 'all'>;
export type HomeStudioViewMode = 'studio' | 'minimal';

/** 新建对话工作台展示的精简最近会话条目。@author wangrong */
export interface HomeStudioRecentSession {
  conversationId: string;
  title: string;
  projectLabel?: string;
  folderName?: string;
  state?: string;
  updatedAtMs?: number;
  summary?: string;
}

/** 新建对话工作台的工作区与实时上下文摘要。@author wangrong */
export interface HomeStudioWorkspaceContext {
  workspaceName?: string;
  branch?: string;
  totalSessions?: number;
  activeModelName?: string;
  recentSessions?: HomeStudioRecentSession[];
  pluginUpdate?: PluginUpdateNotice | null;
}

/** 判断当前路由是否应展示新建空白对话光学工作台的输入信号。@author wangrong */
export interface BlankNewConversationSignal {
  urlConversationId?: string | null;
  hasTurns: boolean;
  hasRichContent?: boolean;
  isRunning?: boolean;
  headerTitle?: string | null;
  hasNativeHomeGreeting?: boolean;
  knownSessionTitle?: string | null;
  knownSessionTokens?: number | null;
  knownSessionHasSummary?: boolean;
  telemetryGenerationCount?: number | null;
  telemetryTotalTokens?: number | null;
}

/** 新建对话 Studio 卡片所需的精简本机统计载荷。@author wangrong */
export interface HomeStudioStatsPayload {
  ok: boolean;
  range: HomeStudioRange;
  generatedAtMs: number;
  activeSessions: number;
  totalRequests: number;
  totalTokens: number;
  totalInputTokens: number;
  totalCacheReadTokens: number;
  totalOutputTokens: number;
  overallCacheHitRate: number;
  estimatedTotalCostUsd: number;
  activeDaysCount: number;
  currentStreakDays: number;
  heatmap26w: Array<{
    date: string;
    tokens: number;
    requests: number;
    level: 0 | 1 | 2 | 3 | 4;
  }>;
  trend14d: Array<{
    label: string;
    tokens: number;
    requests: number;
  }>;
  topModels: Array<{
    modelName: string;
    requests: number;
    totalTokens: number;
    inputTokens: number;
    outputTokens: number;
    cacheHitRate: number;
    sharePercent: number;
  }>;
  error?: string;
}

/** 新建对话 Studio 控制器初始化参数。@author wangrong */
export interface HomeStudioOptions {
  themeMode: PrismThemeMode;
  isDark: boolean;
  accentPreset?: PrismAccentPreset;
  cornerStyle?: PrismCornerStyle;
  ambientIntensity?: PrismAmbientIntensity;
  motionLevel: PrismMotionLevel;
  enabled: boolean;
  onRequestStats: (range: HomeStudioRange) => Promise<HomeStudioStatsPayload | null>;
  onRefreshQuota?: () => void;
  onSwitchSession?: (conversationId: string) => void;
  onOpenPluginUpdate?: (notice: PluginUpdateNotice) => void;
  /** 共享 DOM 观察总线，用于在新建空白页活跃期间即时感知宿主弹层挂载与卸载。 */
  domBus?: PrismDomBus | null;
  /** 当工作台卡片展开/收起或离场需要同步隐藏或还原宿主原生欢迎区时触发。 */
  onNativeOverlayStateChange?: (suppressNative: boolean) => void;
}

/** 宿主空白对话区域几何锚点快照。@author wangrong */
export interface HomeStageAnchorRect {
  stageLeft: number;
  stageTop: number;
  stageWidth: number;
  stageHeight: number;
  composerLeft: number;
  composerTop: number;
  composerWidth: number;
  composerBottom: number;
  hasNativeHomeGreeting?: boolean;
}

/** 新建对话工作台稳定布局几何（仅取决于窗口锚点与展开模式，与当前内容标签无关）。@author wangrong */
export interface HomeStudioLayoutMetrics {
  visible: boolean;
  hideCard: boolean;
  compact: boolean;
  narrow: boolean;
  suppressNativeHome: boolean;
  cardWidth: number;
  cardHeight: number;
  shellHeight: number;
  shellLeft: number;
  shellTop: number;
}

/** 计算新对话舞台水平边界时的只读几何输入。@author wangrong */
export interface HomeStageHorizontalBoundsInput {
  viewportWidth: number;
  composerRect: { left: number; right: number };
  convViewRect?: { left: number; width: number; height: number } | null;
  leftSidebarRect?: { right: number; width: number } | null;
  rightSidePanelRects?: ReadonlyArray<{ left: number; width: number; height: number }>;
}

/**
 * 统一计算新对话光学工作台的水平可用范围：
 * 1. 优先采用主对话舞台容器边界，无容器时按视口扣减左侧栏；
 * 2. 兼容 v2.41 新对话页右上角直接展开右侧 Side Panel：扣减位于输入框右侧的可见侧栏，防止工作台错位覆盖侧栏内容。
 */
export function resolveHomeStageHorizontalBounds(
  input: HomeStageHorizontalBoundsInput
): { stageLeft: number; stageWidth: number } {
  const vw = Math.max(0, input.viewportWidth);
  let stageLeft = 0;
  let stageRight = vw;

  const cv = input.convViewRect;
  if (cv && cv.width >= 260 && cv.height >= 220) {
    stageLeft = cv.left;
    stageRight = cv.left + cv.width;
  } else {
    const sb = input.leftSidebarRect;
    if (sb && sb.width > 40 && sb.right < input.composerRect.left + 8 && sb.right < vw * 0.6) {
      stageLeft = sb.right;
    }
  }

  const panels = input.rightSidePanelRects;
  if (panels && panels.length > 0) {
    for (let i = 0; i < panels.length; i += 1) {
      const p = panels[i];
      if (p.width < 160 || p.height < 160) continue;
      if (p.left < input.composerRect.right - 16) continue;
      if (p.left <= stageLeft + 180 || p.left >= stageRight - 8) continue;
      stageRight = Math.min(stageRight, p.left);
    }
  }

  return {
    stageLeft,
    stageWidth: Math.max(0, stageRight - stageLeft)
  };
}

/** 计算工作台与卡片的恒定几何尺寸，确保在四个内容标签间切换时宽高与纵坐标零抖动。 */
export function computeHomeStudioLayoutMetrics(
  anchor: HomeStageAnchorRect,
  viewMode: HomeStudioViewMode
): HomeStudioLayoutMetrics {
  const sw = Math.max(1, Math.round(anchor.stageWidth));
  const composerLocalLeft = anchor.composerLeft - anchor.stageLeft;
  const composerCenterX = composerLocalLeft + anchor.composerWidth * 0.5;
  const preferredW = Math.max(anchor.composerWidth, Math.min(668, sw - 56));
  // 窗口窄于卡片首选宽度时优先保住可见区域，内容仍可在卡片内滚动。
  const inset = Math.min(20, Math.floor((sw - 1) / 2));
  const cardWidth = Math.round(Math.min(sw - 2 * inset, 668, Math.max(292, preferredW)));
  const availH = Math.max(0, anchor.composerTop - anchor.stageTop - MASCOT_CLEARANCE_PX);

  const hideCard = availH < 210 || viewMode === 'minimal';
  const compact = availH < 430;
  const narrow = cardWidth < 450;

  if (availH < 84) {
    return {
      visible: false,
      hideCard,
      compact,
      narrow,
      suppressNativeHome: false,
      cardWidth,
      cardHeight: 0,
      shellHeight: 0,
      shellLeft: 20,
      shellTop: 12
    };
  }

  const topChromeH = narrow ? STUDIO_TOP_CHROME_NARROW_H : STUDIO_TOP_CHROME_H;
  let cardHeight = 0;
  if (!hideCard) {
    const maxCardAvailH = Math.floor(availH - topChromeH - 16);
    const targetCardH = compact ? STUDIO_COMPACT_CARD_H : STUDIO_FIXED_CARD_H;
    cardHeight = Math.round(Math.min(maxCardAvailH, targetCardH));
  }
  const suppressNativeHome = !hideCard;
  const nativeRestored = hideCard && Boolean(anchor.hasNativeHomeGreeting);
  const shellHeight = nativeRestored ? 32 : hideCard ? 64 : topChromeH + cardHeight;
  const shellLeft = Math.round(Math.max(inset, Math.min(sw - cardWidth - inset, composerCenterX - cardWidth * 0.5)));
  const topSpace = Math.max(14, Math.min(availH - shellHeight, Math.round((availH - shellHeight) * 0.42)));
  const shellTop = nativeRestored ? 8 : Math.max(12, topSpace);

  return {
    visible: true,
    hideCard,
    compact,
    narrow,
    suppressNativeHome,
    cardWidth,
    cardHeight,
    shellHeight,
    shellLeft,
    shellTop
  };
}

/** 新建对话工作台在视口坐标系中的稳定占位矩形。@author wangrong */
export interface HomeStudioViewportRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** 工作台面对宿主弹层时的层叠降级与避让决策。@author wangrong */
export interface HomeStudioOverlayAvoidance {
  zIndex: number;
  overlapsOverlay: boolean;
  shouldYieldHide: boolean;
}

function rectsOverlap(a: HomeStudioViewportRect, b: HomeStudioViewportRect, pad: number): boolean {
  return (
    a.right + pad > b.left &&
    a.left - pad < b.right &&
    a.bottom + pad > b.top &&
    a.top - pad < b.bottom
  );
}

/**
 * 计算新建对话光学工作台面对宿主可见弹层（斜杠命令、提及补全、下拉菜单、对话框）时的安全层叠决策：
 * 1. 仅对与工作台占位区产生空间重叠的宿主弹层响应，不误伤侧边栏或远端浮层；
 * 2. 优先让宿主弹层居于上层、保持工作台卡片可见（仅关闭底层卡片热区防拦截点击），不再一遇斜杠/补全菜单就隐藏卡片；
 *    - 当弹层本身处于有效正层级（rootZ >= 1）时，将工作台降至低于弹层的 z-index（<= min(2, rootZ - 1)），弹层天然置顶；
 *    - 当弹层处于 auto/0 层但存在可安全抬升的非全局层叠目标（canElevate=true）时，由控制器临时抬升弹层层级并保持工作台卡片可见；
 * 3. 仅在弹层处于 auto/0 层且被全局容器封死无法安全抬升（canElevate!==true）时，才启用隐匿兜底避免挡住宿主弹层。
 */
export function computeHomeStudioOverlayAvoidance(
  stageRect: HomeStudioViewportRect | null,
  overlayScan: Pick<
    VisibleOverlayScanResult,
    'hasActiveOverlay' | 'minOverlayZ' | 'hasZeroOrAutoOverlay' | 'overlayRects'
  > & { hostOverlays?: VisibleOverlayScanResult['hostOverlays'] },
  pad = 12
): HomeStudioOverlayAvoidance {
  if (!stageRect || !overlayScan.hasActiveOverlay) {
    return { zIndex: 2, overlapsOverlay: false, shouldYieldHide: false };
  }
  const safePad = Math.max(0, pad);
  const hostEntries = overlayScan.hostOverlays;
  if (Array.isArray(hostEntries)) {
    let overlapsOverlay = false;
    let shouldYieldHide = false;
    let hasElevatedLowOverlay = false;
    let minPositiveZ: number | null = null;
    for (let i = 0; i < hostEntries.length; i += 1) {
      const ov = hostEntries[i];
      if (!rectsOverlap(stageRect, ov, safePad)) continue;
      overlapsOverlay = true;
      const alreadyElevated = Boolean(ov.liftTarget?.hasAttribute?.(HOME_STUDIO_OVERLAY_RAISE_ATTR));
      if (alreadyElevated) {
        hasElevatedLowOverlay = true;
      } else if (ov.rootZ !== null && ov.rootZ > 0) {
        if (minPositiveZ === null || ov.rootZ < minPositiveZ) {
          minPositiveZ = ov.rootZ;
        }
      } else if (ov.canElevate) {
        hasElevatedLowOverlay = true;
      } else {
        // 极端情况：弹层在 auto/0 层且被全局容器封死无法抬升，兜底隐匿卡片以防遮挡菜单
        shouldYieldHide = true;
      }
    }
    if (!overlapsOverlay) {
      return { zIndex: 2, overlapsOverlay: false, shouldYieldHide: false };
    }
    if (shouldYieldHide) {
      return { zIndex: 0, overlapsOverlay: true, shouldYieldHide: true };
    }
    let zIndex = minPositiveZ !== null ? Math.min(2, minPositiveZ - 1) : 1;
    if (hasElevatedLowOverlay) {
      zIndex = Math.min(zIndex, 1);
    }
    return { zIndex: Math.max(0, zIndex), overlapsOverlay: true, shouldYieldHide: false };
  }

  let overlapsOverlay = false;
  for (let i = 0; i < overlayScan.overlayRects.length; i += 1) {
    if (rectsOverlap(stageRect, overlayScan.overlayRects[i], safePad)) {
      overlapsOverlay = true;
      break;
    }
  }
  if (!overlapsOverlay) {
    return { zIndex: 2, overlapsOverlay: false, shouldYieldHide: false };
  }
  const hasPositiveOnly = !overlayScan.hasZeroOrAutoOverlay && overlayScan.minOverlayZ !== null && overlayScan.minOverlayZ > 0;
  if (hasPositiveOnly) {
    return {
      zIndex: Math.max(0, Math.min(2, overlayScan.minOverlayZ! - 1)),
      overlapsOverlay: true,
      shouldYieldHide: false
    };
  }
  return {
    zIndex: 0,
    overlapsOverlay: true,
    shouldYieldHide: true
  };
}

/** 收集与工作台重叠且需临时抬升层叠的宿主非全局弹层节点（含已抬升节点的幂等保活，离场即时还原）。 */
export function collectHomeStudioOverlayLiftTargets(
  stageRect: HomeStudioViewportRect | null,
  overlayScan: Pick<VisibleOverlayScanResult, 'hasActiveOverlay' | 'hostOverlays'>,
  pad = 12
): HTMLElement[] {
  if (!stageRect || !overlayScan.hasActiveOverlay || !Array.isArray(overlayScan.hostOverlays)) {
    return [];
  }
  const safePad = Math.max(0, pad);
  const targets = new Set<HTMLElement>();
  for (let i = 0; i < overlayScan.hostOverlays.length; i += 1) {
    const ov = overlayScan.hostOverlays[i];
    if (!rectsOverlap(stageRect, ov, safePad)) continue;
    const alreadyElevated = Boolean(ov.liftTarget?.hasAttribute?.(HOME_STUDIO_OVERLAY_RAISE_ATTR));
    if ((ov.rootZ === null || ov.rootZ <= 0 || alreadyElevated) && ov.canElevate && ov.liftTarget) {
      targets.add(ov.liftTarget);
    }
  }
  return [...targets];
}

const PROTECTED_HOME_TAGS = new Set(['HTML', 'BODY', 'MAIN', 'ASIDE', 'HEADER', 'NAV', 'SCRIPT', 'STYLE']);
const PROTECTED_HOME_CONTAINER_SELECTOR = [
  '#root',
  '#app',
  '[data-testid="conversation-view"]',
  '[data-testid="conversation-list-sidebar"]',
  '[data-testid="autoscroll-viewport"]',
  '[role="banner"]',
  '[role="alert"]',
  '[role="status"]',
  '[role="dialog"]',
  '[role="menu"]',
  '[role="listbox"]',
  '[data-base-ui-portal]',
  '[data-radix-portal]',
  '[data-floating-ui-portal]',
  '[data-testid*="header"]',
  '[data-testid*="topbar"]',
  '[data-testid*="titlebar"]',
  '[data-testid*="breadcrumb"]',
  '[data-testid*="restricted"]',
  '[data-testid*="trust"]',
  '[data-testid="forked-from-banner"]',
  '[data-testid="custom-window-controls"]'
].join(', ');
const CONVERSATION_TURN_SELECTOR =
  '[data-testid="user-message"], [data-testid="assistant-message"], [data-testid="agent-response"]';
const WALLPAPER_PROTECT_SELECTOR =
  '[data-testid*="wallpaper"], [data-wallpaper], [class*="wallpaper"], img[src^="data:image/"], img.object-cover';

function isProtectedNativeHomeNode(
  el: HTMLElement,
  convView: HTMLElement | null,
  primaryComposer: HTMLElement | null
): boolean {
  if (el === convView) return true;
  if (PROTECTED_HOME_TAGS.has(el.tagName)) return true;
  if (el.tagName === 'IMG') return true;
  if (el.id && el.id.startsWith('agy-prism-')) return true;
  if (primaryComposer && (el === primaryComposer || el.contains(primaryComposer) || primaryComposer.contains(el))) {
    return true;
  }
  try {
    if (typeof el.matches === 'function' && (el.matches(PROTECTED_HOME_CONTAINER_SELECTOR) || el.matches(WALLPAPER_PROTECT_SELECTOR))) {
      return true;
    }
    if (typeof el.querySelector === 'function') {
      if (el.querySelector(CONVERSATION_TURN_SELECTOR)) return true;
      if (el.querySelector(WALLPAPER_PROTECT_SELECTOR)) return true;
      if (el.querySelector('header, [role="banner"], [role="alert"], [role="status"], [data-testid*="restricted"], [data-testid*="trust"], [data-testid="forked-from-banner"], [data-testid="custom-window-controls"]')) {
        return true;
      }
    }
  } catch {
    return true;
  }
  return false;
}

/**
 * 精准收集新建对话空白页中宿主原生的欢迎区与快捷引导列表节点，
 * 用于在光学工作台展开期间做零重排可逆隐藏，绝不触碰全局容器、标题栏或主输入框祖先。
 * @author wangrong
 */
export function collectNativeHomeWelcomeTargets(
  convView: HTMLElement | null,
  primaryComposer: HTMLElement | null,
  doc: Document | null | undefined = typeof document !== 'undefined' ? document : null,
  headerBottom = 0
): HTMLElement[] {
  if (!doc || typeof doc.querySelector !== 'function') return [];
  const greeting = doc.querySelector<HTMLElement>('[data-testid="home-greeting"]');
  if (!greeting) return [];
  try {
    if (
      typeof greeting.closest === 'function' &&
      greeting.closest('[data-testid="conversation-list-sidebar"], aside, [role="dialog"], [data-base-ui-portal], [data-radix-portal]')
    ) {
      return [];
    }
  } catch {
    // 忽略受限 DOM 环境 closest 异常
  }
  if (convView && typeof convView.contains === 'function' && !convView.contains(greeting)) return [];
  if (isProtectedNativeHomeNode(greeting, convView, primaryComposer)) return [];

  // 1. 从 home-greeting 向上收束到不含主输入框、标题栏与全局容器的最高欢迎子树
  let welcomeRoot: HTMLElement = greeting;
  let depth = 0;
  while (welcomeRoot.parentElement && depth < 8) {
    const parent = welcomeRoot.parentElement;
    if (isProtectedNativeHomeNode(parent, convView, primaryComposer)) break;
    welcomeRoot = parent;
    depth += 1;
  }

  const targets = new Set<HTMLElement>([welcomeRoot]);
  const sharedParent = welcomeRoot.parentElement;
  if (!sharedParent || !sharedParent.children) return [...targets];

  // 2. 收集同级位于主输入框上方、标题栏下方的原生 Logo / 快捷引导提示列表兄弟块
  const composerRect = primaryComposer?.getBoundingClientRect?.();
  const hasComposerGeom = Boolean(composerRect && composerRect.height > 0 && composerRect.top > 0);
  const siblings = sharedParent.children;
  for (let i = 0; i < siblings.length; i += 1) {
    const sib = siblings[i] as HTMLElement | undefined;
    if (!sib || sib === welcomeRoot || targets.has(sib)) continue;
    if (isProtectedNativeHomeNode(sib, convView, primaryComposer)) continue;
    const rect = sib.getBoundingClientRect?.();
    if (rect && rect.height > 0) {
      if (headerBottom > 0 && rect.bottom <= headerBottom + 4) continue;
      if (hasComposerGeom && rect.top >= composerRect!.top + 8) continue;
    }
    targets.add(sib);
  }
  return [...targets];
}

interface BookReference {
  zh: string;
  en: string;
  tokens: number;
}

const BOOK_REFERENCES: readonly BookReference[] = [
  { zh: '《小王子》', en: 'The Little Prince', tokens: 24_000 },
  { zh: '《老人与海》', en: 'The Old Man and the Sea', tokens: 38_000 },
  { zh: '《了不起的盖茨比》', en: 'The Great Gatsby', tokens: 68_000 },
  { zh: '《1984》', en: '1984', tokens: 130_000 },
  { zh: '《沙丘》', en: 'Dune', tokens: 260_000 },
  { zh: '《三体》三部曲', en: 'The Three-Body Trilogy', tokens: 500_000 },
  { zh: '《指环王》全集', en: 'The Lord of the Rings', tokens: 780_000 },
  { zh: '《战争与和平》', en: 'War and Peace', tokens: 1_100_000 }
];

const MODEL_SERIES_COLORS_DARK = ['#60a5fa', '#a78bfa', '#34d399', '#f59e0b', '#f472b6', '#38bdf8'];
const MODEL_SERIES_COLORS_LIGHT = ['#2563eb', '#7c3aed', '#059669', '#d97706', '#db2777', '#0284c7'];

function escHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readLocalPref<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const val = window.localStorage?.getItem(key) as T | null;
    if (val && allowed.includes(val)) return val;
  } catch {
    // 无痕或受限存储环境使用默认值
  }
  return fallback;
}

function writeLocalPref(key: string, value: string): void {
  try {
    window.localStorage?.setItem(key, value);
  } catch {
    // 忽略存储写入异常
  }
}

/** 紧凑格式化 Token 数量（保证等宽可读）。 */
export function formatCompactTokens(tokens: number): string {
  if (!Number.isFinite(tokens) || tokens <= 0) return '0';
  if (tokens >= 1_000_000_000) return `${(tokens / 1_000_000_000).toFixed(2)}B`;
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(tokens >= 100_000_000 ? 1 : 2)}M`;
  if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(tokens >= 100_000 ? 0 : 1)}K`;
  return String(Math.round(tokens));
}

/** 格式化估算费用（美元）。 */
export function formatCompactCost(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0) return '$0.00';
  if (usd >= 100) return `$${usd.toFixed(0)}`;
  if (usd >= 10) return `$${usd.toFixed(1)}`;
  return `$${usd.toFixed(2)}`;
}

/** 将累计 Token 换算为具象名著篇幅隐喻，为空白页遥测增加人文尺度。 */
export function formatTokenBookMetaphor(totalTokens: number, english = isCdpEnglish()): string {
  if (!Number.isFinite(totalTokens) || totalTokens < 2_000) {
    return english
      ? 'Ready for your first prompt in this workspace'
      : '静候新对话，随时开启一次深度思考';
  }
  let chosen = BOOK_REFERENCES[0];
  for (const ref of BOOK_REFERENCES) {
    if (totalTokens >= ref.tokens) {
      chosen = ref;
    }
  }
  const copies = totalTokens / chosen.tokens;
  const formattedCopies = copies >= 100 ? Math.round(copies).toLocaleString('en-US') : copies >= 10 ? copies.toFixed(1) : copies.toFixed(2);
  return english
    ? `≈ ${formattedCopies}× the length of ${chosen.en}`
    : `约相当于 ${formattedCopies} 部${chosen.zh}的文本体量`;
}

/** 识别 Antigravity 新建空白会话默认标题（兼容中英文）。 */
export function isUntitledConversationTitle(raw?: string | null): boolean {
  const clean = (raw || '').trim();
  if (!clean) return true;
  return /^(?:untitled(?:\s+conversation|\s+chat)?|new\s+(?:conversation|chat)|未命名(?:对话|会话|對話|會話)?|新(?:建|增)?(?:对话|会话|聊天|對話|會話))$/i.test(
    clean
  );
}

/**
 * 综合路由、消息节点、顶栏标题与会话快照判定当前是否处于「新建空白对话」舞台。
 * 关键场景：Antigravity 点击新建会话常立即分配 `/c/<uuid>` 且显示 `Untitled Conversation`，
 * 因此不能仅凭 `!urlConversationId` 排除，须结合无消息轮次与空白信号精准识别，同时防止切换老对话加载瞬间误闪。
 */
export function isBlankNewConversationStage(signal: BlankNewConversationSignal): boolean {
  if (signal.isRunning || signal.hasTurns || signal.hasRichContent) return false;
  const cid = (signal.urlConversationId || '').trim();
  if (!cid) return true;
  if (signal.hasNativeHomeGreeting) return true;
  if (signal.headerTitle && isUntitledConversationTitle(signal.headerTitle)) return true;

  const hasKnownHistory =
    Boolean(signal.knownSessionTitle && !isUntitledConversationTitle(signal.knownSessionTitle)) ||
    Boolean(signal.knownSessionHasSummary) ||
    (typeof signal.knownSessionTokens === 'number' && signal.knownSessionTokens > 0);
  if (hasKnownHistory) return false;

  if (
    typeof signal.telemetryGenerationCount === 'number' &&
    signal.telemetryGenerationCount > 0
  ) {
    return false;
  }
  if (typeof signal.telemetryTotalTokens === 'number' && signal.telemetryTotalTokens > 0) {
    return false;
  }
  return true;
}

/** 生成紧凑的日期与星期展示文本，为空白工作台补充时间语境。 */
export function formatDateBadge(now = new Date(), english = isCdpEnglish()): string {
  const m = now.getMonth() + 1;
  const d = now.getDate();
  if (english) {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${days[now.getDay()]}, ${months[now.getMonth()]} ${d}`;
  }
  const daysZh = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${m}月${d}日 · ${daysZh[now.getDay()]}`;
}

/** 格式化最近会话的紧凑相对时间。 */
function formatRelativeBrief(updatedAtMs?: number, nowMs = Date.now(), english = isCdpEnglish()): string {
  if (typeof updatedAtMs !== 'number' || !Number.isFinite(updatedAtMs) || updatedAtMs <= 0) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - updatedAtMs) / 1000));
  if (diffSec < 60) return english ? 'now' : '刚刚';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return english ? `${days}d` : `${days}天前`;
  const dt = new Date(updatedAtMs);
  return `${dt.getMonth() + 1}/${dt.getDate()}`;
}

/** 根据当地时间生成克制优雅的编辑部问候语。 */
export function resolveTimeGreeting(now = new Date(), english = isCdpEnglish()): string {
  const h = now.getHours();
  if (english) {
    if (h < 6) return 'Quiet hours — what shall we build?';
    if (h < 12) return 'Good morning — where shall we start?';
    if (h < 18) return 'Good afternoon — what are we working on?';
    return 'Good evening — ready for the next idea?';
  }
  if (h < 6) return '夜深静谧，接下来探索什么？';
  if (h < 12) return '上午好，今天从哪里开始？';
  if (h < 18) return '下午好，接下来处理什么任务？';
  return '晚上好，准备开启哪段新思路？';
}

/** 判断页面当前是否存在需要透明穿透的宿主内嵌 Browser Hole。 */
export function hasActiveBrowserHole(): boolean {
  if (typeof document === 'undefined') return false;
  if (document.body?.getAttribute?.('data-has-browser-hole') === 'true') return true;
  if (document.documentElement?.getAttribute?.('data-has-browser-hole') === 'true') return true;
  if (typeof document.querySelector === 'function') {
    return Boolean(document.querySelector('[data-has-browser-hole="true"], [data-has-drawer-browser-hole="true"]'));
  }
  return false;
}

/** 计算给定重置时间戳的简洁倒计时标签。 */
function formatResetEta(resetAtMs?: number | null, resetTime?: string | null): string {
  let targetMs = typeof resetAtMs === 'number' && Number.isFinite(resetAtMs) ? resetAtMs : null;
  if (targetMs === null && resetTime) {
    const parsed = Date.parse(resetTime);
    if (Number.isFinite(parsed)) targetMs = parsed;
  }
  if (targetMs === null) return '';
  const secs = Math.max(0, Math.round((targetMs - Date.now()) / 1000));
  if (secs <= 0) return '';
  const d = Math.floor(secs / 86400);
  const h = Math.floor((secs % 86400) / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${Math.max(1, m)}m`;
}

/** 精简模型展示名（去除冗长前缀保持卡片单行整洁）。 */
function shortenModelName(raw: string): string {
  const clean = (raw || 'Unknown').trim();
  if (clean.length <= 26) return clean;
  return `${clean.slice(0, 24)}…`;
}

/** 生成新建对话 Studio Shadow DOM 完整样式（零 backdrop-filter、零 :has()、同心圆角、tabular-nums）。 */
export function buildHomeStudioCss(
  pal: Layer2SurfacePalette,
  accent: AccentPalette,
  cornerStyle: PrismCornerStyle | undefined,
  ambientScale: number
): string {
  const corners = resolveCornerRadiusTokens(cornerStyle);
  const cardBg = pal.panelBg;
  const subCardBg = pal.isDark ? 'rgba(255, 255, 255, 0.032)' : 'rgba(15, 23, 42, 0.028)';
  const subCardBorder = pal.isDark ? 'rgba(255, 255, 255, 0.068)' : 'rgba(15, 23, 42, 0.072)';
  const topHighlight = pal.isDark
    ? `rgba(255, 255, 255, ${(0.095 * Math.max(0.35, ambientScale)).toFixed(3)})`
    : `rgba(255, 255, 255, ${(0.88 * Math.max(0.4, ambientScale)).toFixed(3)})`;
  const sheenTop = pal.isDark
    ? `rgba(255, 255, 255, ${(0.034 * Math.max(0.25, ambientScale)).toFixed(3)})`
    : `rgba(255, 255, 255, ${(0.65 * Math.max(0.25, ambientScale)).toFixed(3)})`;
  const sheenAccent = `rgba(${accent.rgb}, ${(pal.isDark ? 0.055 : 0.04) * Math.max(0.2, ambientScale)})`;
  const cardShadow = pal.isDark
    ? `0 18px 46px rgba(0, 0, 0, 0.44), 0 4px 14px rgba(0, 0, 0, 0.28), inset 0 1px 0 ${topHighlight}`
    : `0 14px 36px rgba(15, 23, 42, 0.09), 0 3px 10px rgba(15, 23, 42, 0.05), inset 0 1px 0 ${topHighlight}`;
  const hairFade = pal.isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.085)';
  const heatEmpty = pal.isDark ? 'rgba(255, 255, 255, 0.065)' : 'rgba(15, 23, 42, 0.065)';
  const heat1 = `rgba(${accent.rgb}, ${pal.isDark ? '0.26' : '0.22'})`;
  const heat2 = `rgba(${accent.rgb}, ${pal.isDark ? '0.48' : '0.44'})`;
  const heat3 = `rgba(${accent.rgb}, ${pal.isDark ? '0.72' : '0.68'})`;
  const heat4 = `rgba(${accent.rgb}, ${pal.isDark ? '0.96' : '0.92'})`;
  const okColor = pal.isDark ? '#34d399' : '#059669';
  const warnColor = pal.isDark ? '#fbbf24' : '#d97706';
  const dangerColor = pal.isDark ? '#fb7185' : '#e11d48';

  return `
    *, *::before, *::after { box-sizing: border-box; }
    :host {
      display: block;
      width: 100%;
      height: 100%;
      position: relative;
      pointer-events: none;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", "Noto Sans SC", sans-serif;
      color: ${pal.text};
      -webkit-font-smoothing: antialiased;
      font-variant-numeric: tabular-nums;
    }
    .hs-shell {
      position: absolute;
      left: 0;
      top: 0;
      display: flex;
      flex-direction: column;
      gap: 11px;
      pointer-events: none;
      opacity: 1;
      transform: translate3d(0, 0, 0);
      transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .hs-shell.is-entering {
      opacity: 0;
      transform: translate3d(0, 10px, 0);
    }
    .hs-shell[data-overlay-behind="1"],
    .hs-shell[data-overlay-behind="1"] .hs-card,
    .hs-shell[data-overlay-behind="1"] button,
    .hs-shell[data-overlay-behind="1"] .hs-ctx-pill,
    .hs-shell[data-overlay-behind="1"] .hs-recent-item {
      pointer-events: none !important;
    }
    /* 当宿主斜杠命令/提及菜单或低层级弹窗与工作台区域重叠时，平滑清场退让且不还原宿主原生欢迎区 */
    .hs-shell[data-overlay-yield="1"] {
      opacity: 0 !important;
      visibility: hidden !important;
      pointer-events: none !important;
      transform: translate3d(0, -6px, 0) !important;
      transition: opacity 75ms ease-out, transform 90ms ease-out, visibility 0s linear 75ms;
    }
    .hs-shell[data-hidden-card="1"] .hs-card {
      display: none;
    }
    /* 收起卡片且恢复宿主原生欢迎区时，仅保留顶部右上角轻量恢复胶囊，避免与原生问候与引导项冲突 */
    .hs-shell[data-hidden-card="1"][data-native-restored="1"] {
      gap: 4px;
    }
    .hs-shell[data-hidden-card="1"][data-native-restored="1"] .hs-greet-left,
    .hs-shell[data-hidden-card="1"][data-native-restored="1"] .hs-ctx-strip {
      display: none;
    }
    .hs-shell[data-hidden-card="1"][data-native-restored="1"] .hs-greeting {
      justify-content: flex-end;
    }
    /* 紧凑高度档适当收紧卡片内距与 KPI 间距，确保 6 格 KPI 完整呈现不被底栏截断 */
    .hs-shell[data-compact="1"] {
      gap: 8px;
    }
    .hs-shell[data-compact="1"] .hs-card {
      padding: 10px 12px 9px;
      gap: 8px;
    }
    .hs-shell[data-compact="1"] .hs-kpis {
      gap: 6px;
    }
    .hs-shell[data-compact="1"] .hs-kpi {
      padding: 6px 9px;
      gap: 2px;
    }
    .hs-shell[data-compact="1"] .hs-kpi-val {
      font-size: 14px;
      line-height: 18px;
    }
    .hs-shell[data-compact="1"] .hs-foot {
      padding-top: 6px;
    }

    /* 顶段：编辑部风棱镜问候行 */
    .hs-greeting {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 0 2px;
      pointer-events: none;
    }
    .hs-greet-left {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .hs-logo {
      width: 24px;
      height: 24px;
      flex-shrink: 0;
      display: inline-grid;
      place-items: center;
      border-radius: 7px;
      background: linear-gradient(145deg, rgba(${accent.rgb}, ${pal.isDark ? '0.20' : '0.13'}), rgba(${accent.rgb2}, ${pal.isDark ? '0.12' : '0.07'}));
      border: 1px solid rgba(${accent.rgb}, ${pal.isDark ? '0.32' : '0.24'});
      box-shadow: 0 4px 14px rgba(${accent.rgb}, ${(pal.isDark ? 0.22 : 0.14) * Math.max(0.25, ambientScale)});
    }
    .hs-title {
      margin: 0;
      font-size: 20px;
      line-height: 26px;
      font-weight: 540;
      letter-spacing: -0.015em;
      color: ${pal.text};
      font-family: "Newsreader", "Songti SC", "Noto Serif SC", Georgia, -apple-system, BlinkMacSystemFont, sans-serif;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-date-tag {
      font-size: 11px;
      line-height: 16px;
      padding: 2px 8px;
      border-radius: 999px;
      color: ${pal.muted};
      background: ${pal.isDark ? 'rgba(255, 255, 255, 0.045)' : 'rgba(15, 23, 42, 0.045)'};
      border: 1px solid ${subCardBorder};
      white-space: nowrap;
      flex-shrink: 0;
    }
    .hs-shell[data-narrow="1"] .hs-date-tag {
      display: none;
    }
    /* 工作区语境与实时配额胶囊条 */
    .hs-ctx-strip {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      padding: 0 2px;
      pointer-events: auto;
    }
    .hs-ctx-strip:empty {
      display: none;
    }
    .hs-ctx-pill {
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 23px;
      padding: 0 9px;
      border-radius: 999px;
      border: 1px solid ${subCardBorder};
      background: ${pal.isDark ? 'rgba(16, 20, 30, 0.84)' : 'rgba(255, 255, 255, 0.88)'};
      color: ${pal.text};
      font: 500 11px/1 inherit;
      max-width: 210px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
    }
    .hs-ctx-pill.is-mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 10.5px;
      color: ${pal.muted};
    }
    .hs-ctx-pill.is-btn {
      cursor: pointer;
    }
    .hs-ctx-pill.is-btn:hover,
    .hs-ctx-pill.is-btn:focus-visible {
      border-color: rgba(${accent.rgb}, 0.48);
      background: ${pal.isDark ? `rgba(${accent.rgb}, 0.14)` : `rgba(${accent.rgb}, 0.09)`};
      outline: none;
    }
    .hs-ctx-pill.is-update {
      border-color: rgba(${accent.rgb}, ${pal.isDark ? '0.42' : '0.36'});
      background: ${pal.isDark ? `rgba(${accent.rgb}, 0.14)` : `rgba(${accent.rgb}, 0.08)`};
      color: ${pal.text};
    }
    .hs-ctx-dot {
      width: 6px;
      height: 6px;
      border-radius: 999px;
      flex-shrink: 0;
      background: ${accent.hex};
    }
    .hs-ctx-dot.is-ok { background: ${okColor}; }
    .hs-ctx-dot.is-warn { background: ${warnColor}; }
    .hs-ctx-dot.is-low { background: ${dangerColor}; }
    .hs-ctx-label {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-greet-actions {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
      pointer-events: auto;
    }
    .hs-mode-btn {
      appearance: none;
      height: 24px;
      padding: 0 9px;
      border-radius: 999px;
      border: 1px solid ${subCardBorder};
      background: ${pal.isDark ? 'rgba(18, 22, 32, 0.78)' : 'rgba(255, 255, 255, 0.86)'};
      color: ${pal.muted};
      font: 500 11px/1 inherit;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      cursor: pointer;
      transition: color 140ms ease, border-color 140ms ease, background 140ms ease;
    }
    .hs-mode-btn:hover,
    .hs-mode-btn:focus-visible {
      color: ${pal.text};
      border-color: rgba(${accent.rgb}, 0.42);
      background: ${pal.surfaceRaised};
      outline: none;
    }

    /* 中段：Smoked Obsidian 工作台卡片（固定尺寸防跳动，内容区内部平滑滚动） */
    .hs-card {
      pointer-events: auto;
      width: 100%;
      border-radius: ${corners.lg};
      padding: 13px 14px 12px;
      background-color: ${cardBg};
      background-image:
        radial-gradient(85% 60% at 14% 0%, ${sheenAccent}, transparent 68%),
        linear-gradient(174deg, ${sheenTop} 0%, transparent 48%);
      border: 1px solid ${pal.borderStrong};
      box-shadow: ${cardShadow};
      display: flex;
      flex-direction: column;
      gap: 11px;
      min-height: 0;
      overflow: hidden;
    }
    .hs-head {
      flex: 0 0 auto;
      min-height: 28px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: nowrap;
    }
    /* 低矮窗口改为整卡滚动，避免头尾挤压正文到零高度。 */
    .hs-shell[data-short="1"] .hs-card { overflow-y: auto; overscroll-behavior: contain; }
    .hs-shell[data-short="1"] .hs-body-slot { flex: none; overflow: visible; }
    .hs-shell[data-narrow="1"] .hs-head { flex-wrap: wrap; gap: 5px; }
    .hs-shell[data-narrow="1"] .hs-tabs { max-width: 100%; overflow-x: auto; scrollbar-width: thin; }
    .hs-tab, .hs-range-btn { white-space: nowrap; }
    .hs-body-slot {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
      gap: 11px;
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: ${pal.isDark ? 'rgba(255, 255, 255, 0.16) transparent' : 'rgba(15, 23, 42, 0.16) transparent'};
    }
    .hs-body-slot::-webkit-scrollbar {
      width: 4px;
    }
    .hs-body-slot::-webkit-scrollbar-track {
      background: transparent;
    }
    .hs-body-slot::-webkit-scrollbar-thumb {
      background: ${pal.isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(15, 23, 42, 0.16)'};
      border-radius: 999px;
    }
    .hs-tabs {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 2px;
      border-radius: 999px;
      background: ${subCardBg};
      border: 1px solid ${subCardBorder};
    }
    .hs-tab {
      appearance: none;
      border: 0;
      background: transparent;
      color: ${pal.muted};
      padding: 4px 10px;
      border-radius: 999px;
      font: 560 11.5px/15px system-ui, sans-serif;
      cursor: pointer;
      transition: color 140ms ease, background 160ms ease, box-shadow 160ms ease;
    }
    .hs-tab:hover {
      color: ${pal.text};
    }
    .hs-tab[aria-selected="true"] {
      color: ${pal.isDark ? '#f8fafc' : '#0f172a'};
      background: ${pal.isDark ? `rgba(${accent.rgb}, 0.22)` : `rgba(${accent.rgb}, 0.14)`};
      box-shadow: inset 0 0 0 1px rgba(${accent.rgb}, ${pal.isDark ? '0.40' : '0.28'});
    }
    .hs-tab:focus-visible,
    .hs-range-btn:focus-visible,
    .hs-refresh-btn:focus-visible {
      outline: 1.5px solid ${accent.hex};
      outline-offset: 1px;
    }

    .hs-head-right {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .hs-ranges {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 2px;
      border-radius: 999px;
      background: ${subCardBg};
      border: 1px solid ${subCardBorder};
    }
    .hs-ranges[data-hidden="1"] {
      visibility: hidden;
      pointer-events: none;
    }
    .hs-shell[data-narrow="1"] .hs-ranges[data-hidden="1"] {
      display: none;
    }
    .hs-range-btn {
      appearance: none;
      border: 0;
      background: transparent;
      color: ${pal.muted};
      padding: 3px 7px;
      border-radius: 999px;
      font: 550 10.5px/14px system-ui, sans-serif;
      cursor: pointer;
      transition: color 120ms ease, background 140ms ease;
    }
    .hs-range-btn:hover { color: ${pal.text}; }
    .hs-range-btn.is-active {
      color: ${pal.text};
      background: ${pal.surfaceRaised};
      box-shadow: inset 0 0 0 1px ${subCardBorder};
    }
    .hs-refresh-btn {
      appearance: none;
      width: 24px;
      height: 24px;
      border-radius: 999px;
      border: 1px solid ${subCardBorder};
      background: ${subCardBg};
      color: ${pal.muted};
      display: inline-grid;
      place-items: center;
      cursor: pointer;
      transition: color 140ms ease, border-color 140ms ease, transform 180ms ease;
    }
    .hs-refresh-btn:hover {
      color: ${accent.hex};
      border-color: rgba(${accent.rgb}, 0.36);
    }
    .hs-refresh-btn.is-loading svg {
      animation: hsSpin 900ms linear infinite;
    }
    @keyframes hsSpin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    /* 6 格 KPI 网格 */
    .hs-kpis {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 7px;
    }
    .hs-shell[data-narrow="1"] .hs-kpis {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .hs-kpi {
      padding: 8px 10px;
      border-radius: ${corners.sm};
      background: ${subCardBg};
      border: 1px solid ${subCardBorder};
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
    }
    .hs-kpi-label {
      font-size: 10.5px;
      line-height: 14px;
      color: ${pal.muted};
      font-weight: 500;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-kpi-val {
      font-size: 14.5px;
      line-height: 19px;
      font-weight: 640;
      letter-spacing: -0.015em;
      color: ${pal.text};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-kpi-val.is-ok { color: ${okColor}; }
    .hs-kpi-val.is-accent { color: ${accent.hex}; }
    .hs-kpi-sub {
      font-size: 10px;
      line-height: 13px;
      color: ${pal.muted};
      opacity: 0.85;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* 26 周热力图区 */
    .hs-heat-box {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 9px 10px 8px;
      border-radius: ${corners.sm};
      background: ${subCardBg};
      border: 1px solid ${subCardBorder};
    }
    .hs-shell[data-compact="1"] .hs-heat-box {
      display: none;
    }
    .hs-heat-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 10.5px;
      color: ${pal.muted};
    }
    .hs-heat-tip {
      font-size: 10.5px;
      color: ${pal.text};
      font-weight: 520;
      min-height: 14px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-heat-grid {
      display: grid;
      grid-auto-flow: column;
      grid-template-rows: repeat(7, 1fr);
      grid-auto-columns: minmax(0, 1fr);
      gap: 3px;
      width: 100%;
    }
    .hs-cell {
      aspect-ratio: 1 / 1;
      min-height: 7px;
      max-height: 11px;
      border-radius: 2px;
      background: ${heatEmpty};
      transition: transform 110ms ease, filter 110ms ease;
    }
    .hs-cell[data-lv="1"] { background: ${heat1}; }
    .hs-cell[data-lv="2"] { background: ${heat2}; }
    .hs-cell[data-lv="3"] { background: ${heat3}; }
    .hs-cell[data-lv="4"] {
      background: ${heat4};
      box-shadow: 0 0 6px rgba(${accent.rgb}, ${pal.isDark ? '0.45' : '0.28'});
    }
    .hs-cell:hover {
      transform: scale(1.25);
      filter: brightness(1.16);
    }

    /* 模型 Tab：14 天趋势柱 + Top 模型分布 */
    .hs-trend-bars {
      display: grid;
      grid-template-columns: repeat(14, minmax(0, 1fr));
      align-items: end;
      gap: 4px;
      height: 64px;
      padding: 8px 8px 4px;
      border-radius: ${corners.sm};
      background: ${subCardBg};
      border: 1px solid ${subCardBorder};
    }
    .hs-bar-col {
      height: 100%;
      display: flex;
      align-items: flex-end;
      position: relative;
    }
    .hs-bar-fill {
      width: 100%;
      min-height: 3px;
      border-radius: 3px 3px 1.5px 1.5px;
      background: linear-gradient(180deg, ${accent.hex}, rgba(${accent.rgb}, 0.34));
      transition: height 220ms cubic-bezier(0.22, 1, 0.36, 1), filter 120ms ease;
    }
    .hs-bar-col:hover .hs-bar-fill {
      filter: brightness(1.2);
    }
    .hs-model-list {
      display: flex;
      flex-direction: column;
    }
    .hs-model-row {
      display: grid;
      grid-template-columns: 8px minmax(0, 1.2fr) minmax(56px, 0.7fr) auto 38px;
      align-items: center;
      gap: 8px;
      padding: 6px 2px;
      font-size: 11.5px;
    }
    .hs-shell[data-narrow="1"] .hs-model-row {
      grid-template-columns: 8px minmax(0, 1.3fr) auto 38px;
    }
    .hs-shell[data-narrow="1"] .hs-m-bar {
      display: none;
    }
    .hs-m-bar {
      height: 5px;
      border-radius: 999px;
      background: ${heatEmpty};
      overflow: hidden;
    }
    .hs-m-bar-fill {
      display: block;
      height: 100%;
      border-radius: 999px;
      transition: width 240ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .hs-model-row + .hs-model-row {
      border-top: 1px solid ${hairFade};
    }
    .hs-m-dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
    }
    .hs-m-name {
      color: ${pal.text};
      font-weight: 540;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-m-meta {
      font-size: 10.5px;
      color: ${pal.muted};
      white-space: nowrap;
    }
    .hs-m-pct {
      text-align: right;
      font-size: 11px;
      font-weight: 600;
      color: ${pal.text};
    }

    /* 配额 Tab */
    .hs-quota-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .hs-shell[data-narrow="1"] .hs-quota-grid {
      grid-template-columns: 1fr;
    }
    .hs-quota-card {
      padding: 9px 10px;
      border-radius: ${corners.sm};
      background: ${subCardBg};
      border: 1px solid ${subCardBorder};
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .hs-q-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .hs-q-name {
      font-size: 11.5px;
      font-weight: 600;
      color: ${pal.text};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-q-pill {
      font-size: 10px;
      font-weight: 650;
      padding: 1px 6px;
      border-radius: 999px;
      flex-shrink: 0;
    }
    .hs-q-pill.is-ok { color: ${okColor}; background: ${pal.isDark ? 'rgba(52, 211, 153, 0.14)' : 'rgba(5, 150, 105, 0.10)'}; }
    .hs-q-pill.is-warn { color: ${warnColor}; background: ${pal.isDark ? 'rgba(251, 191, 36, 0.14)' : 'rgba(217, 119, 6, 0.10)'}; }
    .hs-q-pill.is-low { color: ${dangerColor}; background: ${pal.isDark ? 'rgba(251, 113, 133, 0.16)' : 'rgba(225, 29, 72, 0.10)'}; }
    .hs-q-track {
      width: 100%;
      height: 6px;
      border-radius: 999px;
      background: ${heatEmpty};
      overflow: hidden;
    }
    .hs-q-fill {
      height: 100%;
      border-radius: 999px;
      transition: width 260ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .hs-q-fill.is-ok { background: linear-gradient(90deg, ${accent.hex}, ${okColor}); }
    .hs-q-fill.is-warn { background: linear-gradient(90deg, #f59e0b, #fbbf24); }
    .hs-q-fill.is-low { background: linear-gradient(90deg, #e11d48, #fb7185); }
    .hs-q-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 10px;
      color: ${pal.muted};
    }

    /* 概览内最近续聊带与最近会话 Tab 列表 */
    .hs-recent-box {
      display: flex;
      flex-direction: column;
      gap: 5px;
      padding: 8px 10px;
      border-radius: ${corners.sm};
      background: ${subCardBg};
      border: 1px solid ${subCardBorder};
    }
    .hs-shell[data-compact="1"] .hs-recent-box {
      display: none;
    }
    .hs-recent-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 10.5px;
      color: ${pal.muted};
    }
    .hs-recent-more-btn {
      appearance: none;
      border: 0;
      background: transparent;
      color: ${accent.hex};
      font: 540 10.5px/1 inherit;
      cursor: pointer;
      padding: 2px 4px;
      border-radius: 4px;
    }
    .hs-recent-more-btn:hover,
    .hs-recent-more-btn:focus-visible {
      background: rgba(${accent.rgb}, ${pal.isDark ? '0.16' : '0.10'});
      outline: none;
    }
    .hs-recent-list {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .hs-recent-item {
      appearance: none;
      width: 100%;
      border: 1px solid transparent;
      border-radius: 7px;
      background: transparent;
      color: ${pal.text};
      padding: 6px 8px;
      display: flex;
      align-items: center;
      gap: 8px;
      text-align: left;
      cursor: pointer;
      transition: background 120ms ease, border-color 120ms ease, box-shadow 120ms ease;
    }
    .hs-recent-item.is-compact {
      padding: 4px 6px;
    }
    .hs-recent-item:hover,
    .hs-recent-item:focus-visible {
      background: rgba(${accent.rgb}, ${pal.isDark ? '0.16' : '0.09'});
      border-color: rgba(${accent.rgb}, ${pal.isDark ? '0.38' : '0.28'});
      outline: none;
    }
    .hs-r-dot {
      width: 6px;
      height: 6px;
      border-radius: 999px;
      flex-shrink: 0;
      background: ${pal.muted};
    }
    .hs-r-dot[data-tone="active"] { background: ${accent.hex}; }
    .hs-r-dot[data-tone="ok"] { background: ${okColor}; }
    .hs-r-dot[data-tone="warn"] { background: ${warnColor}; }
    .hs-r-dot[data-tone="danger"] { background: ${dangerColor}; }
    .hs-r-main {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .hs-r-title {
      font-size: 11.5px;
      line-height: 15px;
      font-weight: 540;
      color: ${pal.text};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-r-sub {
      font-size: 10px;
      line-height: 13px;
      color: ${pal.muted};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-r-meta {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      flex-shrink: 0;
    }
    .hs-r-badge {
      font-size: 10px;
      line-height: 14px;
      padding: 0 5px;
      border-radius: 5px;
      max-width: 82px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: ${pal.muted};
      background: ${pal.isDark ? 'rgba(255, 255, 255, 0.055)' : 'rgba(15, 23, 42, 0.055)'};
      border: 1px solid ${subCardBorder};
    }
    .hs-r-time {
      font-size: 10px;
      color: ${pal.muted};
      white-space: nowrap;
    }

    /* 底部尺度注脚（Book Metaphor + 本地口径） */
    .hs-foot {
      flex: 0 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding-top: 8px;
      border-top: 1px solid ${hairFade};
      font-size: 10.5px;
      line-height: 14px;
      color: ${pal.muted};
    }
    .hs-foot-book {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      color: ${pal.text};
      opacity: 0.84;
    }
    .hs-foot-note {
      flex-shrink: 0;
      opacity: 0.72;
    }
    .hs-empty {
      flex: 1 1 auto;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 18px 10px;
      text-align: center;
      font-size: 11.5px;
      color: ${pal.muted};
    }

    /* 骨架屏 */
    .hs-skel {
      display: inline-block;
      height: 14px;
      width: 68%;
      border-radius: 4px;
      background: ${pal.isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)'};
    }

    @media (prefers-reduced-motion: reduce) {
      .hs-shell, .hs-tab, .hs-cell, .hs-bar-fill, .hs-q-fill, .hs-m-bar-fill, .hs-recent-item, .hs-ctx-pill { transition: none !important; }
      .hs-shell[data-overlay-yield="1"] { transform: none !important; }
      .hs-refresh-btn.is-loading svg { animation: none !important; }
    }
  `;
}

/**
 * 新建对话空白页光学 Studio 控制器：
 * 不渲染整屏装饰背景画布，仅在新建空白页居中挂载 Smoked Obsidian 四 Tab 遥测工作台；
 * 切换内容标签时严格锁定卡片宽高与屏幕位置，内容区内部滚动，彻底消除跳动。
 * @author wangrong
 */
export class PrismHomeStudioController {
  private opts: HomeStudioOptions;
  private host: HTMLElement | null = null;
  private shadow: ShadowRoot | null = null;
  private styleEl: HTMLStyleElement | null = null;
  private shellEl: HTMLElement | null = null;
  private cardEl: HTMLElement | null = null;
  private ctxStripEl: HTMLElement | null = null;
  private bodySlotEl: HTMLElement | null = null;
  private footBookEl: HTMLElement | null = null;
  private modeBtnEl: HTMLButtonElement | null = null;
  private refreshBtnEl: HTMLButtonElement | null = null;
  private rangesBoxEl: HTMLElement | null = null;

  private active = false;
  private nativeSuppressed = false;
  private disposed = false;
  private reducedMotion = false;
  private anchor: HomeStageAnchorRect | null = null;
  private stageViewportRect: HomeStudioViewportRect | null = null;
  private lastHostZIndex = '2';
  private overlayBehind = false;
  private overlayYieldHidden = false;
  private readonly elevatedOverlayNodes = new Set<HTMLElement>();
  private overlayAttrObserver: MutationObserver | null = null;
  private overlaySyncRaf: number | null = null;
  private overlayRecheckTimer: ReturnType<typeof setTimeout> | null = null;
  private unsubDomBus: (() => void) | null = null;
  private overlayWatchersAttached = false;
  private viewMode: HomeStudioViewMode;
  private activeTab: HomeStudioTab;
  private activeRange: HomeStudioRange;
  private statsCache = new Map<HomeStudioRange, { data: HomeStudioStatsPayload; fetchedAtMs: number }>();
  private loadingStats = false;
  private statsFailed = false;
  private lastRefreshClickMs = 0;
  private quotaGroups: QuotaGroupItem[] = [];
  private workspaceCtx: HomeStudioWorkspaceContext = {};

  constructor(opts: HomeStudioOptions) {
    this.opts = { ...opts };
    this.reducedMotion =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false;
    this.viewMode = readLocalPref<HomeStudioViewMode>(HOME_STUDIO_MODE_STORAGE_KEY, ['studio', 'minimal'], 'studio');
    this.activeTab = readLocalPref<HomeStudioTab>(HOME_STUDIO_TAB_STORAGE_KEY, ['overview', 'models', 'quotas', 'recent'], 'overview');
    this.activeRange = readLocalPref<HomeStudioRange>(HOME_STUDIO_RANGE_STORAGE_KEY, ['7d', '30d', 'all'], '30d');
  }

  private isAnimated(): boolean {
    return !this.disposed && this.opts.motionLevel !== 'off' && !this.reducedMotion;
  }

  private ambientScale(): number {
    const raw = typeof this.opts.ambientIntensity === 'number' ? this.opts.ambientIntensity : 70;
    return Math.max(0, Math.min(1, raw / 100));
  }

  /** 根据路由空态与主输入框实时激活、重算坐标或休眠回收。 */
  public sync(isNewChat: boolean, anchor: HomeStageAnchorRect | null): void {
    if (this.disposed) return;
    if (!this.opts.enabled || !isNewChat || !anchor || hasActiveBrowserHole()) {
      this.park();
      return;
    }
    if (anchor.stageWidth < 260 || anchor.stageHeight < 220) {
      this.park();
      return;
    }

    const wasActive = this.active;
    this.anchor = anchor;
    this.active = true;
    this.ensureMounted();
    this.attachOverlayWatchers();
    this.applyStageGeometry(anchor);

    if (!wasActive) {
      if (this.shellEl && this.isAnimated() && typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        this.shellEl.classList.add('is-entering');
        window.requestAnimationFrame(() => {
          if (!this.disposed && this.active) this.shellEl?.classList.remove('is-entering');
        });
      }
      this.renderDynamicContent();
      void this.ensureStatsLoaded(false);
    }
  }

  /** 更新实时模型配额分组，同步刷新语境配额胶囊与配额 Tab。 */
  public updateQuotas(groups: QuotaGroupItem[]): void {
    if (this.disposed) return;
    this.quotaGroups = Array.isArray(groups) ? groups : [];
    if (this.active) {
      this.renderContextStrip();
      if (this.activeTab === 'quotas') {
        this.renderDynamicContent();
      }
    }
  }

  /** 更新工作区、Git 分支与最近活跃会话列表，为空白页提供即时业务语境。 */
  public updateWorkspaceContext(ctx: Partial<HomeStudioWorkspaceContext>): void {
    if (this.disposed) return;
    this.workspaceCtx = { ...this.workspaceCtx, ...ctx };
    if (this.active) {
      this.renderContextStrip();
      if (this.activeTab === 'overview' || this.activeTab === 'recent') {
        this.renderDynamicContent();
      }
    }
  }

  /** 零闪屏热更新外观参数（主题/强调色/圆角/光学强度/动效档位）。 */
  public updateAppearance(patch: Partial<Omit<HomeStudioOptions, 'onRequestStats' | 'onRefreshQuota' | 'onSwitchSession'>>): void {
    if (this.disposed) return;
    this.opts = { ...this.opts, ...patch };
    if (!this.opts.enabled) {
      this.park();
      return;
    }
    if (this.styleEl) {
      const pal = resolveLayer2SurfacePalette(this.opts.themeMode, this.opts.isDark, this.opts.accentPreset);
      const accent = resolveAccentPalette(this.opts.accentPreset, this.opts.isDark);
      this.styleEl.textContent = buildHomeStudioCss(pal, accent, this.opts.cornerStyle, this.ambientScale());
    }
    if (this.active) {
      this.renderDynamicContent();
    }
  }

  private setNativeSuppressed(next: boolean): void {
    if (this.nativeSuppressed === next) return;
    this.nativeSuppressed = next;
    this.opts.onNativeOverlayStateChange?.(next);
  }

  /** 返回当前工作台是否处于抑制宿主原生欢迎区的活跃展开状态。 */
  public shouldSuppressNativeHome(): boolean {
    return this.active && this.nativeSuppressed;
  }

  private clearElevatedOverlays(): void {
    for (const node of this.elevatedOverlayNodes) {
      try {
        node.removeAttribute(HOME_STUDIO_OVERLAY_RAISE_ATTR);
      } catch {
        // 忽略已卸载节点异常
      }
    }
    this.elevatedOverlayNodes.clear();
  }

  private syncElevatedOverlays(nextTargets: readonly HTMLElement[]): void {
    const nextSet = new Set(nextTargets);
    for (const prev of Array.from(this.elevatedOverlayNodes)) {
      if (!nextSet.has(prev) || !prev.isConnected) {
        try {
          prev.removeAttribute(HOME_STUDIO_OVERLAY_RAISE_ATTR);
        } catch {
          // 忽略已卸载节点异常
        }
        this.elevatedOverlayNodes.delete(prev);
      }
    }
    for (const target of nextSet) {
      if (!target.isConnected) continue;
      if (!this.elevatedOverlayNodes.has(target)) {
        try {
          target.setAttribute(HOME_STUDIO_OVERLAY_RAISE_ATTR, '1');
          this.elevatedOverlayNodes.add(target);
        } catch {
          // 忽略受限节点异常
        }
      }
    }
  }

  /** 离开空白页时停靠卸载 DOM（保留统计内存缓存以便秒开）。 */
  public park(): void {
    this.detachOverlayWatchers();
    this.clearElevatedOverlays();
    this.setNativeSuppressed(false);
    this.stageViewportRect = null;
    this.lastHostZIndex = '2';
    this.overlayBehind = false;
    this.overlayYieldHidden = false;
    if (!this.active && !this.host) return;
    this.active = false;
    this.host?.remove();
    this.host = null;
    this.shadow = null;
    this.styleEl = null;
    this.shellEl = null;
    this.cardEl = null;
    this.ctxStripEl = null;
    this.bodySlotEl = null;
    this.footBookEl = null;
    this.modeBtnEl = null;
    this.refreshBtnEl = null;
    this.rangesBoxEl = null;
  }

  private readonly onOverlayInteraction = (): void => {
    if (!this.active || this.disposed) return;
    this.scheduleOverlaySync();
    if (this.overlayRecheckTimer !== null) {
      clearTimeout(this.overlayRecheckTimer);
    }
    this.overlayRecheckTimer = setTimeout(() => {
      this.overlayRecheckTimer = null;
      if (this.active && !this.disposed) this.syncOverlayAvoidance();
    }, 70);
  };

  private isPurePluginMutation(records: MutationRecord[]): boolean {
    const isPluginNode = (node: Node | null | undefined): boolean => {
      const id = (node as { id?: unknown } | null)?.id;
      return typeof id === 'string' && id.startsWith('agy-prism-');
    };
    for (let i = 0; i < records.length; i += 1) {
      const rec = records[i];
      if (isPluginNode(rec.target)) continue;
      const added = rec.addedNodes;
      const removed = rec.removedNodes;
      if (
        (added.length > 0 || removed.length > 0) &&
        Array.from(added).every(isPluginNode) &&
        Array.from(removed).every(isPluginNode)
      ) {
        continue;
      }
      return false;
    }
    return true;
  }

  private attachOverlayWatchers(): void {
    if (this.overlayWatchersAttached || this.disposed) return;
    this.overlayWatchersAttached = true;
    if (this.opts.domBus && !this.unsubDomBus) {
      this.unsubDomBus = this.opts.domBus.subscribe((records) => {
        if (!this.active || this.disposed) return;
        if (this.isPurePluginMutation(records)) return;
        this.scheduleOverlaySync();
      });
    }
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('keydown', this.onOverlayInteraction, true);
      document.addEventListener('keyup', this.onOverlayInteraction, true);
      document.addEventListener('input', this.onOverlayInteraction, true);
      document.addEventListener('pointerdown', this.onOverlayInteraction, true);
      document.addEventListener('click', this.onOverlayInteraction, true);
    }
  }

  private syncOverlayAttrObserver(targets: readonly HTMLElement[]): void {
    this.overlayAttrObserver?.disconnect();
    if (!this.active || this.disposed || typeof MutationObserver === 'undefined') return;
    if (!this.overlayBehind && this.elevatedOverlayNodes.size === 0) return;
    const watchSet = new Set<HTMLElement>();
    for (const el of this.elevatedOverlayNodes) {
      if (el.isConnected) watchSet.add(el);
    }
    for (const el of targets) {
      if (el.isConnected) watchSet.add(el);
      const parent = el.parentElement;
      if (parent && parent !== document.body && parent !== document.documentElement && parent.isConnected) {
        watchSet.add(parent);
      }
    }
    if (watchSet.size === 0) return;
    if (!this.overlayAttrObserver) {
      this.overlayAttrObserver = new MutationObserver(() => {
        if (this.active && !this.disposed) this.scheduleOverlaySync();
      });
    }
    for (const node of watchSet) {
      try {
        this.overlayAttrObserver.observe(node, {
          attributes: true,
          attributeFilter: ['hidden', 'aria-hidden', 'data-closed', 'data-state', 'data-open', 'style', 'class']
        });
      } catch {
        // 忽略受限节点异常
      }
    }
  }

  private detachOverlayWatchers(): void {
    this.overlayAttrObserver?.disconnect();
    this.overlayAttrObserver = null;
    if (this.overlaySyncRaf !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(this.overlaySyncRaf);
      this.overlaySyncRaf = null;
    }
    if (this.overlayRecheckTimer !== null) {
      clearTimeout(this.overlayRecheckTimer);
      this.overlayRecheckTimer = null;
    }
    if (this.unsubDomBus) {
      this.unsubDomBus();
      this.unsubDomBus = null;
    }
    if (this.overlayWatchersAttached && typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('keydown', this.onOverlayInteraction, true);
      document.removeEventListener('keyup', this.onOverlayInteraction, true);
      document.removeEventListener('input', this.onOverlayInteraction, true);
      document.removeEventListener('pointerdown', this.onOverlayInteraction, true);
      document.removeEventListener('click', this.onOverlayInteraction, true);
    }
    this.overlayWatchersAttached = false;
  }

  private scheduleOverlaySync(): void {
    if (!this.active || this.disposed || this.overlaySyncRaf !== null) return;
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      this.overlaySyncRaf = window.requestAnimationFrame(() => {
        this.overlaySyncRaf = null;
        if (this.active && !this.disposed) this.syncOverlayAvoidance();
      });
    } else {
      this.syncOverlayAvoidance();
    }
  }

  /**
   * 实时扫描宿主可见弹出菜单（斜杠命令、提及列表、工作区/模型下拉框、模态框），
   * 优先将重叠弹层保持在工作台卡片上层而不隐藏卡片，同时关闭工作台热区防止拦截点击。
   */
  public syncOverlayAvoidance(): void {
    if (!this.active || this.disposed || !this.host || !this.shellEl) return;
    const scan = scanVisibleOverlayPortals({ includePluginOverlays: false });
    const decision = computeHomeStudioOverlayAvoidance(this.stageViewportRect, scan);
    const liftTargets = decision.shouldYieldHide
      ? []
      : collectHomeStudioOverlayLiftTargets(this.stageViewportRect, scan);
    this.syncElevatedOverlays(liftTargets);
    const nextZ = String(decision.zIndex);
    if (nextZ !== this.lastHostZIndex) {
      this.lastHostZIndex = nextZ;
      this.host.style.zIndex = nextZ;
    }
    if (decision.overlapsOverlay !== this.overlayBehind) {
      this.overlayBehind = decision.overlapsOverlay;
      this.shellEl.dataset.overlayBehind = decision.overlapsOverlay ? '1' : '0';
    }
    if (decision.shouldYieldHide !== this.overlayYieldHidden) {
      this.overlayYieldHidden = decision.shouldYieldHide;
      this.shellEl.dataset.overlayYield = decision.shouldYieldHide ? '1' : '0';
    }
    const watchedOverlayEls =
      this.overlayBehind || this.elevatedOverlayNodes.size > 0
        ? scan.hostOverlays.map((entry) => entry.element).filter((el): el is HTMLElement => Boolean(el))
        : [];
    this.syncOverlayAttrObserver(watchedOverlayEls);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.park();
    this.statsCache.clear();
  }

  public destroy(): void {
    this.dispose();
  }

  private ensureMounted(): void {
    if (this.host && this.host.isConnected) return;
    if (typeof document === 'undefined' || !document.body) return;
    document.getElementById(HOME_STUDIO_HOST_ID)?.remove();

    const host = document.createElement('div');
    host.id = HOME_STUDIO_HOST_ID;
    host.setAttribute('data-agy-prism-home-studio', '1');
    host.setAttribute('translate', 'no');
    host.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:2;pointer-events:none;overflow:hidden;';

    const shadow = host.attachShadow({ mode: 'open' });
    const pal = resolveLayer2SurfacePalette(this.opts.themeMode, this.opts.isDark, this.opts.accentPreset);
    const accent = resolveAccentPalette(this.opts.accentPreset, this.opts.isDark);

    const styleEl = document.createElement('style');
    styleEl.textContent = buildHomeStudioCss(pal, accent, this.opts.cornerStyle, this.ambientScale());

    const shell = document.createElement('section');
    shell.className = 'hs-shell';
    shell.setAttribute('aria-label', cdpT('新对话光学工作台', 'New Chat Optical Studio'));
    shell.innerHTML = this.buildStaticShellHtml(accent);

    shadow.appendChild(styleEl);
    shadow.appendChild(shell);
    // 优先挂在宿主顶层 Portal 之前，使同层叠下的宿主弹层天然位于工作台卡片上层
    const firstPortal = document.body.querySelector<HTMLElement>(
      ':scope > [data-base-ui-portal], :scope > [data-radix-portal], :scope > [data-floating-ui-portal], :scope > [data-radix-popper-content-wrapper]'
    );
    if (firstPortal && firstPortal.parentElement === document.body) {
      document.body.insertBefore(host, firstPortal);
    } else {
      document.body.appendChild(host);
    }

    this.host = host;
    this.shadow = shadow;
    this.styleEl = styleEl;
    this.shellEl = shell;
    this.cardEl = shadow.querySelector<HTMLElement>('.hs-card');
    this.ctxStripEl = shadow.querySelector<HTMLElement>('.hs-ctx-strip');
    this.bodySlotEl = shadow.querySelector<HTMLElement>('.hs-body-slot');
    this.footBookEl = shadow.querySelector<HTMLElement>('.hs-foot-book');
    this.modeBtnEl = shadow.querySelector<HTMLButtonElement>('.hs-mode-btn');
    this.refreshBtnEl = shadow.querySelector<HTMLButtonElement>('.hs-refresh-btn');
    this.rangesBoxEl = shadow.querySelector<HTMLElement>('.hs-ranges');

    this.bindShellControls();
  }

  private buildStaticShellHtml(accent: AccentPalette): string {
    const greeting = resolveTimeGreeting();
    const dateBadge = formatDateBadge();
    const isMinimal = this.viewMode === 'minimal';
    const hideRanges = this.activeTab === 'quotas' || this.activeTab === 'recent';
    return `
      <header class="hs-greeting">
        <div class="hs-greet-left">
          <span class="hs-logo" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M12 2.4L20.6 12L12 21.6L3.4 12L12 2.4Z" stroke="${accent.hex}" stroke-width="1.8" stroke-linejoin="round"/>
              <path d="M12 2.4V21.6M3.4 12H20.6" stroke="${accent.hex}" stroke-opacity="0.45" stroke-width="1.15"/>
              <circle cx="12" cy="12" r="2.2" fill="${accent.hex}"/>
            </svg>
          </span>
          <h1 class="hs-title">${escHtml(greeting)}</h1>
          <span class="hs-date-tag">${escHtml(dateBadge)}</span>
        </div>
        <div class="hs-greet-actions">
          <button type="button" class="hs-mode-btn" aria-pressed="${isMinimal ? 'true' : 'false'}" title="${escHtml(cdpT('切换展开或收起工作台卡片', 'Toggle Studio panel visibility'))}">
            ${escHtml(isMinimal ? cdpT('展开工作台', 'Show Studio') : cdpT('收起卡片', 'Hide Panel'))}
          </button>
        </div>
      </header>
      <div class="hs-ctx-strip" aria-label="${escHtml(cdpT('工作区与实时状态', 'Workspace & Live Status'))}"></div>
      <div class="hs-card">
        <div class="hs-head">
          <div class="hs-tabs" role="tablist" aria-label="${escHtml(cdpT('工作台视图', 'Studio Views'))}">
            <button type="button" class="hs-tab" role="tab" data-tab="overview" aria-selected="${this.activeTab === 'overview' ? 'true' : 'false'}">${escHtml(cdpT('概览', 'Overview'))}</button>
            <button type="button" class="hs-tab" role="tab" data-tab="models" aria-selected="${this.activeTab === 'models' ? 'true' : 'false'}">${escHtml(cdpT('模型', 'Models'))}</button>
            <button type="button" class="hs-tab" role="tab" data-tab="quotas" aria-selected="${this.activeTab === 'quotas' ? 'true' : 'false'}">${escHtml(cdpT('模型配额', 'Quotas'))}</button>
            <button type="button" class="hs-tab" role="tab" data-tab="recent" aria-selected="${this.activeTab === 'recent' ? 'true' : 'false'}">${escHtml(cdpT('最近会话', 'Recent'))}</button>
          </div>
          <div class="hs-head-right">
            <div class="hs-ranges" data-hidden="${hideRanges ? '1' : '0'}">
              <button type="button" class="hs-range-btn${this.activeRange === '7d' ? ' is-active' : ''}" data-range="7d">${escHtml(cdpT('7天', '7D'))}</button>
              <button type="button" class="hs-range-btn${this.activeRange === '30d' ? ' is-active' : ''}" data-range="30d">${escHtml(cdpT('30天', '30D'))}</button>
              <button type="button" class="hs-range-btn${this.activeRange === 'all' ? ' is-active' : ''}" data-range="all">${escHtml(cdpT('全部', 'All'))}</button>
            </div>
            <button type="button" class="hs-refresh-btn" aria-label="${escHtml(cdpT('刷新统计数据', 'Refresh stats'))}" title="${escHtml(cdpT('刷新数据', 'Refresh'))}">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-2.64-6.36"/>
                <polyline points="21 3 21 9 15 9"/>
              </svg>
            </button>
          </div>
        </div>
        <div class="hs-body-slot"></div>
        <footer class="hs-foot">
          <span class="hs-foot-book"></span>
          <span class="hs-foot-note">${escHtml(cdpT('⌘K 极速切话 · 本机统计', '⌘K Switcher · Local stats'))}</span>
        </footer>
      </div>
    `;
  }

  private switchTab(nextTab: HomeStudioTab): void {
    if (nextTab === this.activeTab) return;
    this.activeTab = nextTab;
    writeLocalPref(HOME_STUDIO_TAB_STORAGE_KEY, nextTab);
    for (const b of this.shadow?.querySelectorAll<HTMLButtonElement>('.hs-tab') ?? []) {
      b.setAttribute('aria-selected', b.dataset.tab === nextTab ? 'true' : 'false');
    }
    if (this.rangesBoxEl) {
      this.rangesBoxEl.dataset.hidden = nextTab === 'quotas' || nextTab === 'recent' ? '1' : '0';
    }
    this.renderDynamicContent();
    if (this.cardEl) this.cardEl.scrollTop = 0;
    if (this.bodySlotEl) this.bodySlotEl.scrollTop = 0;
    if (nextTab === 'quotas') this.opts.onRefreshQuota?.();
    else if (nextTab !== 'recent') void this.ensureStatsLoaded(false);
  }

  private bindShellControls(): void {
    if (!this.shadow) return;
    this.modeBtnEl?.addEventListener('click', () => {
      this.viewMode = this.viewMode === 'studio' ? 'minimal' : 'studio';
      writeLocalPref(HOME_STUDIO_MODE_STORAGE_KEY, this.viewMode);
      if (this.modeBtnEl) {
        const isMin = this.viewMode === 'minimal';
        this.modeBtnEl.setAttribute('aria-pressed', isMin ? 'true' : 'false');
        this.modeBtnEl.textContent = isMin ? cdpT('展开工作台', 'Show Studio') : cdpT('收起卡片', 'Hide Panel');
      }
      if (this.anchor) this.applyStageGeometry(this.anchor);
    });

    for (const tabBtn of this.shadow.querySelectorAll<HTMLButtonElement>('.hs-tab')) {
      tabBtn.addEventListener('click', () => {
        const nextTab = tabBtn.dataset.tab as HomeStudioTab | undefined;
        if (nextTab) this.switchTab(nextTab);
      });
    }

    for (const rangeBtn of this.shadow.querySelectorAll<HTMLButtonElement>('.hs-range-btn')) {
      rangeBtn.addEventListener('click', () => {
        const nextRange = rangeBtn.dataset.range as HomeStudioRange | undefined;
        if (!nextRange || nextRange === this.activeRange) return;
        this.activeRange = nextRange;
        writeLocalPref(HOME_STUDIO_RANGE_STORAGE_KEY, nextRange);
        for (const b of this.shadow?.querySelectorAll<HTMLButtonElement>('.hs-range-btn') ?? []) {
          b.classList.toggle('is-active', b.dataset.range === nextRange);
        }
        this.renderDynamicContent();
        void this.ensureStatsLoaded(false);
      });
    }

    this.refreshBtnEl?.addEventListener('click', () => {
      const now = Date.now();
      if (now - this.lastRefreshClickMs < 3500) return;
      this.lastRefreshClickMs = now;
      if (this.activeTab === 'quotas') {
        this.opts.onRefreshQuota?.();
      } else {
        void this.ensureStatsLoaded(true);
      }
    });

    // 语境胶囊与最近会话列表统一事件委托
    this.shellEl?.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement | null;
      const gotoTab = target?.closest?.<HTMLElement>('[data-goto-tab]')?.dataset.gotoTab as HomeStudioTab | undefined;
      if (gotoTab) {
        if (this.viewMode === 'minimal') {
          this.viewMode = 'studio';
          writeLocalPref(HOME_STUDIO_MODE_STORAGE_KEY, this.viewMode);
          if (this.modeBtnEl) {
            this.modeBtnEl.setAttribute('aria-pressed', 'false');
            this.modeBtnEl.textContent = cdpT('收起卡片', 'Hide Panel');
          }
          if (this.anchor) this.applyStageGeometry(this.anchor);
        }
        this.switchTab(gotoTab);
        return;
      }
      const sessionBtn = target?.closest?.<HTMLElement>('[data-open-session]');
      const cid = sessionBtn?.dataset.openSession;
      if (cid) {
        this.opts.onSwitchSession?.(cid);
        return;
      }
      if (target?.closest?.('[data-open-plugin-update]') && this.workspaceCtx.pluginUpdate) {
        this.opts.onOpenPluginUpdate?.(this.workspaceCtx.pluginUpdate);
      }
    });
  }

  private async ensureStatsLoaded(force: boolean): Promise<void> {
    const targetRange = this.activeRange;
    const cached = this.statsCache.get(targetRange);
    if (!force && cached && Date.now() - cached.fetchedAtMs < 45_000) {
      this.statsFailed = false;
      this.renderDynamicContent();
      return;
    }
    if (this.loadingStats && !force) return;
    this.loadingStats = true;
    this.statsFailed = false;
    this.refreshBtnEl?.classList.add('is-loading');
    try {
      const res = await this.opts.onRequestStats(targetRange);
      if (this.disposed) return;
      if (res && res.ok) {
        this.statsCache.set(targetRange, { data: res, fetchedAtMs: Date.now() });
        this.statsFailed = false;
      } else {
        this.statsFailed = true;
      }
    } catch {
      this.statsFailed = true;
    } finally {
      this.loadingStats = false;
      this.refreshBtnEl?.classList.remove('is-loading');
      if (this.active && !this.disposed) {
        this.renderDynamicContent();
      }
    }
  }

  private applyStageGeometry(anchor: HomeStageAnchorRect): void {
    if (!this.host || !this.shellEl) return;
    const sw = Math.max(1, Math.round(anchor.stageWidth));
    const sh = Math.max(1, Math.round(anchor.stageHeight));
    this.host.style.left = `${Math.round(anchor.stageLeft)}px`;
    this.host.style.top = `${Math.round(anchor.stageTop)}px`;
    this.host.style.width = `${sw}px`;
    this.host.style.height = `${sh}px`;

    const metrics = computeHomeStudioLayoutMetrics(anchor, this.viewMode);
    this.shellEl.dataset.hiddenCard = metrics.hideCard ? '1' : '0';
    this.shellEl.dataset.compact = metrics.compact ? '1' : '0';
    this.shellEl.dataset.short = metrics.cardHeight < 184 ? '1' : '0';
    this.shellEl.dataset.narrow = metrics.narrow ? '1' : '0';
    this.shellEl.dataset.nativeRestored = metrics.hideCard && anchor.hasNativeHomeGreeting ? '1' : '0';
    this.setNativeSuppressed(metrics.suppressNativeHome);

    if (!metrics.visible) {
      this.stageViewportRect = null;
      this.shellEl.style.display = 'none';
      this.syncOverlayAvoidance();
      return;
    }
    const viewLeft = Math.round(anchor.stageLeft) + metrics.shellLeft;
    const viewTop = Math.round(anchor.stageTop) + metrics.shellTop;
    let nextRect: HomeStudioViewportRect = {
      left: viewLeft,
      top: viewTop,
      right: viewLeft + metrics.cardWidth,
      bottom: viewTop + metrics.shellHeight
    };
    this.shellEl.style.display = 'flex';
    this.shellEl.style.width = `${metrics.cardWidth}px`;
    this.shellEl.style.left = `${metrics.shellLeft}px`;
    this.shellEl.style.top = `${metrics.shellTop}px`;
    if (this.cardEl && metrics.cardHeight > 0) {
      this.cardEl.style.height = `${metrics.cardHeight}px`;
    }
    // 仅在未处于隐匿避让态时合并实际 DOM 边界，防止语境胶囊换行撑高导致底边少算，且退让期尺寸稳定零抖动
    if (!this.overlayYieldHidden && typeof this.shellEl.getBoundingClientRect === 'function') {
      const dr = this.shellEl.getBoundingClientRect();
      if (dr.width > 0 && dr.height > 0) {
        nextRect = {
          left: Math.min(nextRect.left, dr.left),
          top: Math.min(nextRect.top, dr.top),
          right: Math.max(nextRect.right, dr.right),
          bottom: Math.max(nextRect.bottom, dr.bottom)
        };
      }
    }
    this.stageViewportRect = nextRect;
    this.syncOverlayAvoidance();
  }

  private renderContextStrip(): void {
    if (!this.ctxStripEl) return;
    const pills: string[] = [];
    const ws = (this.workspaceCtx.workspaceName || '').trim();
    if (ws) {
      pills.push(
        `<span class="hs-ctx-pill" title="${escHtml(cdpT(`当前工作区：${ws}`, `Workspace: ${ws}`))}"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg><span class="hs-ctx-label">${escHtml(ws)}</span></span>`
      );
    }
    const branch = (this.workspaceCtx.branch || '').trim();
    if (branch) {
      pills.push(
        `<span class="hs-ctx-pill is-mono" title="${escHtml(cdpT(`当前分支：${branch}`, `Branch: ${branch}`))}"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M6 8.5v7M18 8.5c0 4-6 3.5-12 7"/></svg><span class="hs-ctx-label">${escHtml(branch)}</span></span>`
      );
    }
    const primaryQuota = this.quotaGroups[0];
    if (primaryQuota) {
      const bucket = primaryQuota.primaryBucket ?? primaryQuota.buckets[0] ?? null;
      const hasPct = typeof bucket?.remainingPercent === 'number' && Number.isFinite(bucket.remainingPercent);
      const hasAmt = typeof bucket?.remainingAmount === 'number' && Number.isFinite(bucket.remainingAmount);
      const unitSuffix = bucket?.amountUnit ? ` ${bucket.amountUnit}` : '';
      const pct = hasPct ? Math.max(0, Math.min(100, Math.round(bucket!.remainingPercent!))) : null;
      const tone = pct !== null
        ? (pct <= 15 ? 'is-low' : pct <= 35 ? 'is-warn' : 'is-ok')
        : hasAmt
          ? (bucket!.remainingAmount! <= 0 ? 'is-low' : 'is-ok')
          : 'is-warn';
      const valLabel = pct !== null
        ? `${pct}%`
        : hasAmt
          ? (bucket!.remainingAmount! <= 0
              ? cdpT('已耗尽', 'Exhausted')
              : cdpT(`余 ${bucket!.remainingAmount}${unitSuffix}`, `${bucket!.remainingAmount}${unitSuffix} left`))
          : cdpT('暂不可用', 'N/A');
      pills.push(
        `<button type="button" class="hs-ctx-pill is-btn" data-goto-tab="quotas" title="${escHtml(cdpT('点击查看全部模型配额详情', 'View all model quotas'))}"><span class="hs-ctx-dot ${tone}" aria-hidden="true"></span><span class="hs-ctx-label">${escHtml(shortenModelName(primaryQuota.displayName))} · ${escHtml(valLabel)}</span></button>`
      );
    }
    if (typeof this.workspaceCtx.totalSessions === 'number' && this.workspaceCtx.totalSessions > 0) {
      pills.push(
        `<button type="button" class="hs-ctx-pill is-btn" data-goto-tab="recent" title="${escHtml(cdpT('查看最近会话并快速续聊', 'View recent chats'))}"><span class="hs-ctx-label">${escHtml(cdpT(`本地 ${this.workspaceCtx.totalSessions} 个会话`, `${this.workspaceCtx.totalSessions} local chats`))}</span></button>`
      );
    }
    const upd = this.workspaceCtx.pluginUpdate;
    if (upd && upd.latestVersion) {
      const verLabel = upd.latestVersion.startsWith('v') || upd.latestVersion.startsWith('main@')
        ? upd.latestVersion
        : `v${upd.latestVersion}`;
      const tipTitle = upd.highlights.length > 0
        ? cdpT(`发现 Agy Prism Suite 新版本 ${verLabel}（当前 v${upd.currentVersion}）：${upd.highlights[0]}`, `Update available ${verLabel} (current v${upd.currentVersion}): ${upd.highlights[0]}`)
        : cdpT(`发现 Agy Prism Suite 新版本 ${verLabel}（当前 v${upd.currentVersion}），点击查看详情`, `Agy Prism Suite ${verLabel} available (current v${upd.currentVersion}). Click to view.`);
      pills.push(
        `<button type="button" class="hs-ctx-pill is-btn is-update" data-open-plugin-update="1" title="${escHtml(tipTitle)}"><span class="hs-ctx-dot is-ok" aria-hidden="true"></span><span class="hs-ctx-label">${escHtml(cdpT(`新版本 ${verLabel}`, `Update ${verLabel}`))}</span></button>`
      );
    }
    this.ctxStripEl.innerHTML = pills.join('');
  }

  private renderDynamicContent(): void {
    this.renderContextStrip();
    if (!this.bodySlotEl) return;
    const stats = this.statsCache.get(this.activeRange)?.data ?? null;

    if (this.footBookEl) {
      this.footBookEl.textContent = stats
        ? formatTokenBookMetaphor(stats.totalTokens)
        : this.statsFailed
          ? cdpT('静候新对话，随时开启一次深度思考', 'Ready for your next deep session')
          : cdpT('正在聚合本机光学工作台指标…', 'Gathering local workspace telemetry…');
    }

    if (this.activeTab === 'overview') {
      this.bodySlotEl.innerHTML = this.renderOverviewHtml(stats);
      this.bindHeatmapHover();
    } else if (this.activeTab === 'models') {
      this.bodySlotEl.innerHTML = this.renderModelsHtml(stats);
    } else if (this.activeTab === 'quotas') {
      this.bodySlotEl.innerHTML = this.renderQuotasHtml();
    } else {
      this.bodySlotEl.innerHTML = this.renderRecentTabHtml();
    }
  }

  private resolveRecentTone(state?: string): string {
    if (state === 'running' || state === 'unread_done') return 'active';
    if (state === 'waiting_input' || state === 'stalled') return 'warn';
    if (state === 'error') return 'danger';
    return 'ok';
  }

  private renderRecentItemsHtml(items: readonly HomeStudioRecentSession[], compact: boolean): string {
    const nowMs = Date.now();
    return items
      .map((s) => {
        const tone = this.resolveRecentTone(s.state);
        const rel = formatRelativeBrief(s.updatedAtMs, nowMs);
        const badge = s.folderName || s.projectLabel || '';
        return `
          <button type="button" class="hs-recent-item${compact ? ' is-compact' : ''}" data-open-session="${escHtml(s.conversationId)}" title="${escHtml(s.title)}">
            <span class="hs-r-dot" data-tone="${tone}" aria-hidden="true"></span>
            <span class="hs-r-main">
              <span class="hs-r-title">${escHtml(s.title)}</span>
              ${!compact && s.summary ? `<span class="hs-r-sub">${escHtml(s.summary)}</span>` : ''}
            </span>
            <span class="hs-r-meta">
              ${badge ? `<span class="hs-r-badge">${escHtml(badge)}</span>` : ''}
              ${rel ? `<span class="hs-r-time">${escHtml(rel)}</span>` : ''}
            </span>
          </button>`;
      })
      .join('');
  }

  private renderOverviewHtml(stats: HomeStudioStatsPayload | null): string {
    const recentList = (this.workspaceCtx.recentSessions ?? []).slice(0, 3);
    const recentBlockHtml =
      recentList.length > 0
        ? `<div class="hs-recent-box">
            <div class="hs-recent-head">
              <span>${escHtml(cdpT('最近继续 · 一键续聊', 'Resume Recent'))}</span>
              <button type="button" class="hs-recent-more-btn" data-goto-tab="recent">${escHtml(cdpT('查看全部 →', 'All →'))}</button>
            </div>
            <div class="hs-recent-list">${this.renderRecentItemsHtml(recentList, true)}</div>
          </div>`
        : '';

    if (!stats && !this.statsFailed) {
      const skelCards = Array.from({ length: 6 })
        .map(
          () => `
          <div class="hs-kpi">
            <span class="hs-kpi-label"><span class="hs-skel" style="width:46%;height:10px"></span></span>
            <span class="hs-kpi-val"><span class="hs-skel"></span></span>
            <span class="hs-kpi-sub"><span class="hs-skel" style="width:55%;height:9px"></span></span>
          </div>`
        )
        .join('');
      return `<div class="hs-kpis">${skelCards}</div>${recentBlockHtml}`;
    }

    const safeStats: HomeStudioStatsPayload = stats ?? {
      ok: true,
      range: this.activeRange,
      generatedAtMs: Date.now(),
      activeSessions: this.workspaceCtx.totalSessions ?? 0,
      totalRequests: 0,
      totalTokens: 0,
      totalInputTokens: 0,
      totalCacheReadTokens: 0,
      totalOutputTokens: 0,
      overallCacheHitRate: 0,
      estimatedTotalCostUsd: 0,
      activeDaysCount: 0,
      currentStreakDays: 0,
      heatmap26w: [],
      trend14d: [],
      topModels: []
    };

    const topModel = safeStats.topModels[0];
    const kpis = [
      {
        label: cdpT('累计 Token', 'Total Tokens'),
        val: formatCompactTokens(safeStats.totalTokens),
        sub: `${cdpT('入', 'In')} ${formatCompactTokens(safeStats.totalInputTokens + safeStats.totalCacheReadTokens)} · ${cdpT('出', 'Out')} ${formatCompactTokens(safeStats.totalOutputTokens)}`,
        cls: 'is-accent'
      },
      {
        label: cdpT('对话 / 请求', 'Chats / Reqs'),
        val: `${safeStats.activeSessions} / ${safeStats.totalRequests}`,
        sub: `${cdpT('估算', 'Est.')} ${formatCompactCost(safeStats.estimatedTotalCostUsd)}`,
        cls: ''
      },
      {
        label: cdpT('缓存命中率', 'Cache Hit'),
        val: `${safeStats.overallCacheHitRate.toFixed(1)}%`,
        sub: `${cdpT('命中', 'Cached')} ${formatCompactTokens(safeStats.totalCacheReadTokens)}`,
        cls: safeStats.overallCacheHitRate >= 40 ? 'is-ok' : ''
      },
      {
        label: cdpT('活跃天数', 'Active Days'),
        val: `${safeStats.activeDaysCount}${cdpT(' 天', 'd')}`,
        sub: safeStats.currentStreakDays > 0 ? cdpT(`连续活跃 ${safeStats.currentStreakDays} 天`, `${safeStats.currentStreakDays}d streak`) : cdpT('保持节奏', 'Steady pace'),
        cls: ''
      },
      {
        label: cdpT('主力模型', 'Top Model'),
        val: topModel ? shortenModelName(topModel.modelName) : (this.workspaceCtx.activeModelName ? shortenModelName(this.workspaceCtx.activeModelName) : '—'),
        sub: topModel ? `${cdpT('占比', 'Share')} ${topModel.sharePercent.toFixed(0)}% · ${topModel.requests} req` : cdpT('就绪待命', 'Ready'),
        cls: ''
      },
      {
        label: cdpT('统计周期', 'Window'),
        val: this.activeRange === '7d' ? cdpT('近 7 天', 'Last 7d') : this.activeRange === '30d' ? cdpT('近 30 天', 'Last 30d') : cdpT('全部历史', 'All Time'),
        sub: safeStats.heatmap26w.length > 0 ? `${safeStats.heatmap26w[0].date.slice(5)} → ${safeStats.heatmap26w[safeStats.heatmap26w.length - 1].date.slice(5)}` : formatDateBadge(),
        cls: ''
      }
    ];

    const cellsHtml = safeStats.heatmap26w
      .map(
        (d) =>
          `<span class="hs-cell" data-lv="${d.level}" data-date="${escHtml(d.date)}" data-tok="${escHtml(formatCompactTokens(d.tokens))}" data-req="${d.requests}"></span>`
      )
      .join('');

    return `
      <div class="hs-kpis">
        ${kpis
          .map(
            (k) => `
          <div class="hs-kpi">
            <span class="hs-kpi-label">${escHtml(k.label)}</span>
            <span class="hs-kpi-val ${k.cls}" title="${escHtml(k.val)}">${escHtml(k.val)}</span>
            <span class="hs-kpi-sub" title="${escHtml(k.sub)}">${escHtml(k.sub)}</span>
          </div>`
          )
          .join('')}
      </div>
      ${
        safeStats.heatmap26w.length > 0
          ? `<div class="hs-heat-box">
              <div class="hs-heat-head">
                <span>${escHtml(cdpT('近 26 周活跃热力图', '26-Week Activity Heatmap'))}</span>
                <span class="hs-heat-tip">${escHtml(cdpT('悬停格子查看当日用量', 'Hover cell for daily usage'))}</span>
              </div>
              <div class="hs-heat-grid" role="img" aria-label="${escHtml(cdpT('26 周活跃热力图', '26-week activity heatmap'))}">${cellsHtml}</div>
            </div>`
          : ''
      }
      ${recentBlockHtml}
    `;
  }

  private renderRecentTabHtml(): string {
    const items = (this.workspaceCtx.recentSessions ?? []).slice(0, 6);
    if (items.length === 0) {
      return `<div class="hs-empty">${escHtml(cdpT('暂无最近历史会话，直接在下方开启全新对话吧', 'No recent chats yet — start a new conversation below'))}</div>`;
    }
    return `<div class="hs-recent-list">${this.renderRecentItemsHtml(items, false)}</div>`;
  }

  private bindHeatmapHover(): void {
    const grid = this.bodySlotEl?.querySelector<HTMLElement>('.hs-heat-grid');
    const tip = this.bodySlotEl?.querySelector<HTMLElement>('.hs-heat-tip');
    if (!grid || !tip) return;
    const defaultText = cdpT('悬停格子查看当日用量', 'Hover cell for daily usage');
    grid.addEventListener('pointerover', (ev) => {
      const cell = (ev.target as HTMLElement | null)?.closest?.<HTMLElement>('.hs-cell');
      if (!cell) return;
      const date = cell.dataset.date || '';
      const tok = cell.dataset.tok || '0';
      const req = cell.dataset.req || '0';
      tip.textContent = `${date} · ${tok} tokens · ${req} req`;
    });
    grid.addEventListener('pointerleave', () => {
      tip.textContent = defaultText;
    });
  }

  private renderModelsHtml(stats: HomeStudioStatsPayload | null): string {
    if (!stats) {
      return `<div class="hs-empty">${escHtml(cdpT('正在加载模型分布…', 'Loading model distribution…'))}</div>`;
    }
    const bars = stats.trend14d.slice(-14);
    const maxTok = Math.max(1, ...bars.map((b) => b.tokens));
    const barsHtml =
      bars.length > 0
        ? `<div class="hs-trend-bars" aria-label="${escHtml(cdpT('近 14 周期用量趋势', 'Recent usage trend'))}">
            ${bars
              .map((b) => {
                const hPct = b.tokens > 0 ? Math.max(8, Math.round((b.tokens / maxTok) * 100)) : 5;
                return `<div class="hs-bar-col" title="${escHtml(`${b.label}: ${formatCompactTokens(b.tokens)} (${b.requests} req)`)}"><span class="hs-bar-fill" style="height:${hPct}%"></span></div>`;
              })
              .join('')}
          </div>`
        : '';

    const colors = this.opts.isDark ? MODEL_SERIES_COLORS_DARK : MODEL_SERIES_COLORS_LIGHT;
    const rowsHtml =
      stats.topModels.length > 0
        ? `<div class="hs-model-list">
            ${stats.topModels
              .slice(0, 5)
              .map((m, idx) => {
                const color = colors[idx % colors.length];
                return `
                  <div class="hs-model-row">
                    <span class="hs-m-dot" style="background:${color}"></span>
                    <span class="hs-m-name" title="${escHtml(m.modelName)}">${escHtml(shortenModelName(m.modelName))}</span>
                    <span class="hs-m-bar" aria-hidden="true"><span class="hs-m-bar-fill" style="width:${Math.max(4, Math.min(100, Math.round(m.sharePercent)))}%;background:${color}"></span></span>
                    <span class="hs-m-meta">${escHtml(formatCompactTokens(m.totalTokens))} · ${m.cacheHitRate.toFixed(0)}% cache</span>
                    <span class="hs-m-pct">${m.sharePercent.toFixed(0)}%</span>
                  </div>`;
              })
              .join('')}
          </div>`
        : `<div class="hs-empty">${escHtml(cdpT('当前统计周期内暂无模型调用记录', 'No model calls in this range'))}</div>`;

    return `${barsHtml}${rowsHtml}`;
  }

  private renderQuotasHtml(): string {
    if (this.quotaGroups.length === 0) {
      return `<div class="hs-empty">${escHtml(cdpT('等待本机配额遥测同步中…', 'Waiting for local quota telemetry…'))}</div>`;
    }
    return `
      <div class="hs-quota-grid">
        ${this.quotaGroups
          .slice(0, 6)
          .map((g) => {
            const primary = g.primaryBucket ?? g.buckets[0] ?? null;
            const hasPct = typeof primary?.remainingPercent === 'number' && Number.isFinite(primary.remainingPercent);
            const hasAmt = typeof primary?.remainingAmount === 'number' && Number.isFinite(primary.remainingAmount);
            const unitSuffix = primary?.amountUnit ? ` ${primary.amountUnit}` : '';
            const pct = hasPct ? Math.max(0, Math.min(100, Math.round(primary!.remainingPercent!))) : null;
            const tone = pct !== null
              ? (pct <= 15 ? 'is-low' : pct <= 35 ? 'is-warn' : 'is-ok')
              : hasAmt
                ? (primary!.remainingAmount! <= 0 ? 'is-low' : 'is-ok')
                : 'is-warn';
            const badge = pct !== null
              ? (pct <= 15 ? cdpT('偏低', 'Low') : pct <= 35 ? cdpT('偏紧', 'Tight') : cdpT('充裕', 'Healthy'))
              : hasAmt
                ? (primary!.remainingAmount! <= 0 ? cdpT('已耗尽', 'Exhausted') : cdpT('计数', 'Counted'))
                : cdpT('暂不可用', 'Unavailable');
            const primaryMetricTxt = pct !== null
              ? `${badge} · ${pct}%`
              : hasAmt
                ? (primary!.remainingAmount! <= 0
                    ? badge
                    : `${badge} · ${cdpT(`剩余 ${primary!.remainingAmount}${unitSuffix}`, `${primary!.remainingAmount}${unitSuffix} left`)}`)
                : badge;
            const trackWidth = pct !== null ? pct : hasAmt && primary!.remainingAmount! > 0 ? 100 : 0;
            const eta = formatResetEta(primary?.resetAtMs, primary?.resetTime);
            const fmtBucketBrief = (b: typeof g.buckets[number]): string => {
              const w = b.window === 'weekly' ? cdpT('周', '7d') : b.window;
              if (typeof b.remainingPercent === 'number' && Number.isFinite(b.remainingPercent)) {
                return `${w} ${Math.round(b.remainingPercent)}%`;
              }
              if (typeof b.remainingAmount === 'number' && Number.isFinite(b.remainingAmount)) {
                const u = b.amountUnit ? ` ${b.amountUnit}` : '';
                return b.remainingAmount <= 0
                  ? `${w} ${cdpT('已耗尽', 'Exhausted')}`
                  : `${w} ${cdpT(`余 ${b.remainingAmount}${u}`, `${b.remainingAmount}${u} left`)}`;
              }
              return `${w} --`;
            };
            const winTags =
              g.buckets.length > 1
                ? g.buckets.slice(0, 2).map(fmtBucketBrief).join(' · ')
                : primary?.window
                  ? `${primary.window === 'weekly' ? cdpT('周窗口', 'Weekly') : primary.window}`
                  : cdpT('配额池', 'Pool');
            return `
              <div class="hs-quota-card">
                <div class="hs-q-top">
                  <span class="hs-q-name" title="${escHtml(g.displayName)}">${escHtml(g.displayName)}</span>
                  <span class="hs-q-pill ${tone}">${escHtml(primaryMetricTxt)}</span>
                </div>
                <div class="hs-q-track"><div class="hs-q-fill ${tone}" style="width:${trackWidth}%"></div></div>
                <div class="hs-q-foot">
                  <span>${escHtml(winTags)}</span>
                  <span>${escHtml(eta ? cdpT(`${eta} 后重置`, `Resets in ${eta}`) : cdpT('实时同步', 'Live'))}</span>
                </div>
              </div>`;
          })
          .join('')}
      </div>`;
  }
}
