// Layer 2 净室宿主页内运行客户端（100% Shadow DOM 物理隔离，零 GPL 源码、零布局重叠）
// 能力：
// 1. 安全克制的光学棱镜宿主配色（绝不注入 backdrop-filter/position/transform 劫持，绝不破坏宿主原生菜单定位）
// 2. 对话框模型选择正右侧独立 Shadow DOM 扁平 3 单元：上下文环（≥80% 自动显现压缩按钮）+ 吐字速度 + 本次会话总计
// 3. 三个完全独立、无标题栏的专属弹框（点击哪个弹出哪个）：
//    - 上下文弹框：7 种可自由切换可视化（试管/水晶球/晶格/仪表弧/棱镜柱/双环/沙漏）+ ≥80% 一键安全压缩
//    - 速度弹框：默认平滑趋势折线图（可切换柱状图）+ 逐轮性能明细
//    - 用量弹框：53 周三维度热力图 + 3 格筛选卡 + 11 列详细请求表 + 本会话拆解
// 4. 长按模型名称（1024ms，前 300ms 单击保护期防误判）弹出 100% 不透明 Shadow DOM 隔离的 118 格 Model Lab 元素周期表
// 5. Shadow DOM 隔离的右键 /btw 与快捷斜杠菜单

import {
  CONTEXT_VIZ_SPECS,
  ContextVisualController,
  type ContextVizStyle
} from '../app-ui/context-visuals.js';
import { resolveContextTone } from '../app-ui/flask-vial.js';
import {
  buildHostSelector,
  detectRestrictedModeBannerBottom,
  extractHostSidebarProjects,
  findNativeComposerIndicatorRect,
  hasNativeComposerIndicator,
  isFloatingComposerElement,
  isHostQuotaRefreshControl,
  queryAllHostSelector
} from './host-selectors.js';
import {
  ModelLabWidget,
  renderGeminiStarDepthSvg,
  renderGeminiStarSvg,
  type HostModelChoice
} from '../app-ui/model-lab.js';
import { HEAT_SPECS, type HeatLevel } from '../shared/elements-catalog.js';
import { normalizeWorkspacePathKey, parseFileUriToLocalPath, resolveCanonicalAliasFromMap } from '../shared/path-key.js';
import { isDarkPrismTheme, isLightPrismTheme } from '../shared/theme-catalog.js';
import type {
  AutoTitleEffort,
  ConversationRunState,
  FileQuickLookPayload,
  GitBranchFetchResult,
  GitBranchListResult,
  GitBranchSwitchResult,
  InlineBarItemsSettings,
  ModelQuotaItem,
  PerformanceSettings,
  PluginSettings,
  PluginUpdateNotice,
  PrismAccentPreset,
  PrismAuroraColorPreset,
  PrismThemeMode,
  ProjectFolderNode,
  QuoteChipItem,
  QuotaGroupItem,
  SessionGitContextPayload,
  SessionMetrics,
  SessionTagDef,
  SessionTaxonomyStore,
  TaskProgressSnapshot,
  WorkspaceUxSettings
} from '../shared/types.js';
import type { RadarSessionState, ThoughtSummaryResult } from '../shared/types.js';
import {
  buildCompactLayoutCss, ImeCompositionGuard, LongContentFoldController, LONG_CONTENT_FOLD_CSS,
  resolveBarDensity, ThoughtSummaryOverlay, THOUGHT_SUMMARY_HOST_ID
} from './ux-polish.js';
import { cdpT, detectNativeHostLocale, getCdpLocale, setCdpLocale, setRuntimeHostLocale } from '../i18n/cdp-i18n.js';
import {
  findMainComposerAndEditor,
  insertTextIntoLexicalEditor,
  triggerSafeCompact,
  type CompactTriggerResult
} from './compact-trigger.js';
import {
  PrismContextMenuController, extractCleanMessageMarkdown, extractConversationUrlAtPoint, formatUrlHostHint, normalizeHttpUrl,
  type ContextMenuSessionTaxonomyContext, type InstalledAppSummary
} from './context-menus.js';
import { DomTurboController } from './dom-turbo.js';
import { PathHoverPreviewController } from './path-hover-preview.js';
import { QuickLookPreviewController, escapeHtml, type QuickLookOpenRequest } from './quick-preview.js';
import { SidebarSwitcherController, SIDEBAR_TREE_HOST_ID, matchQuickSwitcherShortcut, type SidebarSwitcherDataPayload, type SidebarDropAction } from './sidebar-switcher.js';
import { MODEL_MENU_EFFORT_ATTR, ModelMenuEffortIntegrator } from './codex-effort-bar.js';
import { buildHostSurfacePolishCss } from './host-surface-polish.js';
import {
  detectHostComposerRunState,
  isRunningTaskPhase,
  resolveEffectiveExecutionState,
  type EffectiveExecutionState
} from './execution-state.js';
import { HostToastManager, TOAST_HOST_ID } from './host-toast.js';
import { ModelHoldGuard, type HoldBoundsRect } from './model-hold-guard.js';
import { ModelSwitchFocusGuard } from './model-focus-guard.js';
import {
  buildHoldHintHostCss,
  HOLD_HINT_HOST_ID,
  ModelHoldHintController
} from './model-hold-hint.js';
import {
  buildFullHostThemeCss,
  buildNativeSidebarRowCss,
  COMPOSER_AURORA_HOST_ID,
  CONVERSATION_AURORA_HOST_ID,
  detectHostPluginThemeOverlay,
  detectHostStrongContrast,
  findPrimaryConversationView,
  PrismInteractiveFx,
  resolveAccentPalette,
  resolveHostColorDarkness,
  resolveLayer2SurfacePalette,
  resolveOpaquePopupBg,
  sampleHostThemePrimaryRgb,
  syncHostBodyThemeClass
} from './prism-fx.js';
import { PrismMascotStage, type MascotMoodState } from './prism-mascot.js';
import { buildMotionSpringsCss, runRadialThemeTransition } from './motion-springs.js';
import { StreamInkHighlightController } from './stream-highlight.js';
import { AmbientWallpaperController } from './ambient-wallpaper.js';
import {
  HOME_STUDIO_HOST_ID,
  HOME_STUDIO_NATIVE_HIDDEN_ATTR,
  HOME_STUDIO_OVERLAY_RAISE_ATTR,
  PrismHomeStudioController,
  collectNativeHomeWelcomeTargets,
  isBlankNewConversationStage,
  isUntitledConversationTitle,
  resolveHomeStageHorizontalBounds,
  type HomeStageAnchorRect,
  type HomeStudioRecentSession,
  type HomeStudioStatsPayload
} from './home-studio.js';
import { PrismDomBus } from './dom-bus.js';
import { ScrollAffordanceController } from './scroll-affordance.js';
import { ContextAutoCompactGuard, resolveEffectiveContextUsagePercent } from './context-guard.js';
import {
  TURN_STATS_BADGE_ATTR,
  TURN_STATS_ROW_ATTR,
  TURN_STATS_ROW_WRAP_ATTR,
  TURN_STATS_STYLE_ID,
  TURN_STATS_TOOLTIP_HOST_ID,
  TurnStatsBadgeController,
  TurnStatsFlushRetryScheduler
} from './turn-stats-badge.js';
import {
  ComposerBranchPillController,
  ComposerDraftStore,
  normalizeDraftCompareText,
  resolveDraftRestorePreview
} from './composer-enhancements.js';
import {
  COMPACT_REPOS_POPOVER_MAX_HEIGHT,
  UNIFIED_POPOVER_HEIGHT,
  buildFallbackWorkspaces,
  buildStandalonePopoverCss,
  fmtCost,
  fmtNum,
  getPopoverWidth,
  renderBranchDetailOverlayHtml,
  renderBranchFooterInspectorHtml,
  renderBranchListContentHtml,
  renderPopoverBodyHtml,
  updatePopoverLiveCounters,
  type BranchDisplayRowItem,
  type BranchScopeFilter,
  type BranchSortMode,
  type BranchSubMenuKind,
  type HeatmapMetric,
  type PopKind,
  type RepoBranchViewState,
  type SpeedChartMode,
  type SubTrackMode,
  type TrendMode,
  type UsageDetailView,
  type UsageFilterScope
} from './popover-views.js';

// 仅在比较时消除 Chromium 编辑器的空白差异，保留正文与段落边界。
export function normalizeComposerCompareText(text: string): string {
  return text.replace(/\u200b/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/\n{2,}/g, '\n\n')
    .trim();
}

export interface Layer2BootConfig {
  docGen: string;
  customThemeEnabled?: boolean;
  themeMode: PluginSettings['appearance']['theme'];
  motionLevel?: PluginSettings['appearance']['motionLevel'];
  accentPreset?: PluginSettings['appearance']['accentPreset'];
  cornerStyle?: PluginSettings['appearance']['cornerStyle'];
  ambientIntensity?: PluginSettings['appearance']['ambientIntensity'];
  surfacePolish?: boolean;
  prismBubbleStyle?: PluginSettings['appearance']['prismBubbleStyle'];
  streamInkFade?: boolean;
  wallpaperPreset?: PluginSettings['appearance']['wallpaperPreset'];
  wallpaperOpacity?: number;
  auroraStrokeWidth?: number;
  vialAnimation: boolean;
  lowThresholdPercent?: number;
  flags: PluginSettings['layer2Cdp'];
  defaultModel?: PluginSettings['defaultModel'];
  installedApps?: InstalledAppSummary[];
  performance?: Partial<PerformanceSettings>;
  workspaceUx?: Partial<WorkspaceUxSettings>;
}

interface BridgeStatus { ok: boolean; error?: string }
interface TaxonomyBridgeData extends BridgeStatus {
  action?: string; store?: SessionTaxonomyStore; folder?: ProjectFolderNode; tag?: SessionTagDef;
  projectLabels?: Record<string, string>; projectAliases?: Record<string, string>; hostProjects?: string[];
}
interface Layer2BridgeResponses {
  file_quicklook_result: { payload: FileQuickLookPayload };
  session_taxonomy_result: { data: TaxonomyBridgeData };
  switcher_sessions_result: { data: SidebarSwitcherDataPayload & BridgeStatus };
  ack_radar_session_result: BridgeStatus & { conversationId?: string };
  add_antigravity_ignore_result: { result: BridgeStatus & { message?: string } };
  quote_session_summary_result: BridgeStatus & { chip?: QuoteChipItem };
  session_action_result: BridgeStatus;
  create_conversation_result: BridgeStatus & {
    conversationId?: string;
    reused?: boolean;
    relocated?: boolean;
    title?: string;
    folderId?: string | null;
    store?: SessionTaxonomyStore;
    syncWarning?: string;
  };
  delete_conversations_result: BridgeStatus & {
    deletedIds?: string[];
    archivedIds?: string[];
    failedIds?: string[];
    permissionDenied?: boolean;
    store?: SessionTaxonomyStore;
  };
  generate_folder_prompt_result: BridgeStatus & {
    mode?: 'flash' | 'offline';
    prompt?: string;
    sampledCount?: number;
    totalMatchingCount?: number;
    redacted?: boolean;
    fallbackReason?: string;
  };
  home_studio_stats_result: { data: HomeStudioStatsPayload };
  inline_bar_items_result: BridgeStatus & { inlineBarItems?: InlineBarItemsSettings };
  git_list_branches_result: GitBranchListResult;
  git_switch_branch_result: GitBranchSwitchResult & { branchList?: GitBranchListResult };
  git_fetch_branches_result: GitBranchFetchResult & { branchList?: GitBranchListResult };
}
type Layer2BridgeResponse = { [K in keyof Layer2BridgeResponses]: { type: K } & Layer2BridgeResponses[K] }[keyof Layer2BridgeResponses];
type Layer2Action = Record<string, unknown> & {
  docGen?: string; requestId?: string; message?: string; text?: string; dryRun?: boolean;
  summary?: ThoughtSummaryResult; reply?: string; partnerReply?: string; modelUsed?: string; model?: string; effort?: AutoTitleEffort;
} & (Layer2BridgeResponse | {
  type: 'theme_updated';
  customThemeEnabled?: boolean;
  themeMode?: PrismThemeMode;
  accentPreset?: PrismAccentPreset;
  cornerStyle?: PluginSettings['appearance']['cornerStyle'];
  ambientIntensity?: PluginSettings['appearance']['ambientIntensity'];
  surfacePolish?: boolean;
  prismBubbleStyle?: PluginSettings['appearance']['prismBubbleStyle'];
  streamInkFade?: boolean;
  wallpaperPreset?: PluginSettings['appearance']['wallpaperPreset'];
  wallpaperOpacity?: number;
  auroraStrokeWidth?: number;
}
  | { type: 'aurora_updated'; auroraBreathing?: boolean; auroraColorPreset?: PrismAuroraColorPreset; auroraCustomColors?: string[] }
  | { type: 'inline_bar_updated'; taskProgress?: boolean; inlineBarItems?: InlineBarItemsSettings }
  | { type: 'taxonomy_updated'; taxonomy?: SessionTaxonomyStore; projectLabels?: Record<string, string>; projectAliases?: Record<string, string>; hostProjects?: string[] }
  | { type: 'projects_updated'; hostProjects?: string[]; projectLabels?: Record<string, string>; projectAliases?: Record<string, string> }
  | { type: 'plugin_update_available'; notice?: PluginUpdateNotice | null; notifyToast?: boolean }
  | { type: 'thought_summary' | 'compact' | 'copy_clipboard_text' | 'mascot_stream' | 'mascot_reply' | 'mascot_model_updated' | 'toast' });

// 并行控制器尚未声明主题字段时仍保持结构兼容，构造选项继续按各自契约检查。
type WithLayer2Theme<T> = T & { themeMode?: PrismThemeMode; accentPreset?: PrismAccentPreset };

function syncControllerTheme<T extends boolean | (() => boolean)>(
  controller: { updateOptions: (options: { isDark?: T }) => void } | null,
  options: WithLayer2Theme<{ isDark: T }>
): void {
  controller?.updateOptions(options);
}

export interface Layer2TelemetryPayload {
  fetchedAtMs: number;
  quotaState: string;
  groups: QuotaGroupItem[];
  models: ModelQuotaItem[];
  conversationId?: string | null;
  runState?: ConversationRunState | null;
  session: SessionMetrics | null;
  taskProgress?: TaskProgressSnapshot | null;
  contextXray?: import('../shared/types.js').ContextXrayReport | null;
  subagentAttribution?: import('../shared/types.js').SubagentAttributionSummary | null;
  gitContext?: SessionGitContextPayload | null;
  telemetryFlags?: Partial<
    Pick<PluginSettings['telemetry'], 'cacheTtlEnabled' | 'contextXrayEnabled' | 'subagentAggregation' | 'modelConsistencyCheck'>
  >;
}

declare global {
  interface Window {
    electronNative?: { openExternal?: (url: string) => unknown };
    __AGY_PRISM_L2_CONFIG__?: Layer2BootConfig;
    __AGY_PRISM_L2_CFG__?: Layer2BootConfig;
    __agyPrismLayer2Bridge?: (payloadJson: string) => void;
    __agyPrismLayer2PushTelemetry?: (payload: Layer2TelemetryPayload) => void;
    __agyPrismLayer2RunAction?: (action: Layer2Action) =>
      | Promise<CompactTriggerResult | { ok: boolean; message: string } | void>
      | { ok: boolean; message: string }
      | void;
    __agyPrismLayer2Cleanup?: (expectedDocGen?: string) => void;
  }
}

/** 从就近宿主上下文读取浏览器能力，保留方法绑定并限制查找深度。 */
export function findBrowserPaneOpener(startEl?: HTMLElement | null): {
  openInBrowserPane?: (url: string) => unknown; openLinkTarget?: (url: string) => unknown;
} {
  type BrowserContext = {
    isBrowserPaneAvailable?: boolean; openUrlInBrowserPane?: (url: string) => unknown;
    openUrlInPreview?: (url: string) => unknown; openLinkTarget?: (url: string) => unknown;
  };
  type BrowserFiber = {
    memoizedProps?: BrowserContext & { value?: BrowserContext };
    pendingProps?: { value?: BrowserContext }; return?: BrowserFiber | null;
  };
  const result: { openInBrowserPane?: (url: string) => unknown; openLinkTarget?: (url: string) => unknown } = {};
  const anchors = new Set([startEl,
    document.querySelector<HTMLElement>('[data-testid="agent-response"]'),
    document.querySelector<HTMLElement>('[data-testid="agent-input-box"]'),
    document.querySelector<HTMLElement>('[data-testid="toggle-aux-sidebar"]'),
    document.querySelector<HTMLElement>('[data-testid="aux-pane-split"]')]);
  for (const anchor of anchors) {
    if (!anchor) continue;
    const key = Object.keys(anchor).find((name) => name.startsWith('__reactFiber$') || name.startsWith('__reactInternalInstance$'));
    if (!key) continue;
    let cur = (anchor as unknown as Record<string, BrowserFiber>)[key] as BrowserFiber | null | undefined;
    for (let step = 0; cur && step < 120; step++, cur = cur.return) {
      for (const value of [cur.memoizedProps?.value, cur.memoizedProps, cur.pendingProps?.value]) {
        if (!value || typeof value !== 'object') continue;
        // 显式关闭仅屏蔽该对象的内置浏览器，默认浏览器能力仍可独立使用。
        if (!result.openInBrowserPane && value.isBrowserPaneAvailable !== false) {
          const open = typeof value.openUrlInBrowserPane === 'function' ? value.openUrlInBrowserPane : value.openUrlInPreview;
          if (typeof open === 'function') result.openInBrowserPane = open.bind(value);
        }
        if (!result.openLinkTarget && typeof value.openLinkTarget === 'function') result.openLinkTarget = value.openLinkTarget.bind(value);
        if (result.openInBrowserPane && result.openLinkTarget) return result;
      }
    }
  }
  return result;
}

interface HostModelOption {
  label?: string;
  modelId?: string;
  [k: string]: unknown;
}

interface HostModelContext {
  modelOptions: HostModelOption[];
  selectedModel?: HostModelOption;
  conversationId?: string;
  setByLabel?: (label: string, conversationId?: string, keepOpen?: boolean) => void;
  setSelected?: (opt: HostModelOption) => void;
  outerSetSelected?: (opt: HostModelOption) => void;
  unwrappedSetSelected?: (opt: HostModelOption) => void;
  outerUnwrappedSetSelected?: (opt: HostModelOption) => void;
  setCurrentByLabel?: (label: string) => void;
}

const STYLE_ID = 'agy-prism-l2-style';
const INLINE_BAR_ATTR = 'data-agy-prism-inline-monitor';
const LONGPRESS_BOUND_ATTR = 'data-agy-prism-lp-bound';
const POPOVER_HOST_ID = 'agy-prism-l2-popover-host';
const MLAB_HOST_ID = 'agy-prism-l2-mlab-host';
const HOLD_HOST_ID = 'agy-prism-l2-hold-host';
const GEMINI_FLY_HOST_ID = 'agy-prism-l2-gemini-fly-host';
const MENU_HOST_ID = 'agy-prism-l2-ctxmenu-host';
const AURORA_LAYER_ID = 'agy-prism-l2-aurora-layer';
const MASCOT_HOST_ID = 'agy-prism-l2-mascot-host';

const LS_VIZ_KEY = 'agy-prism-ctx-viz-style-v2';
const LS_SPEED_CHART_KEY = 'agy-prism-speed-chart-mode';
const LS_HM_METRIC_KEY = 'agy-prism-heatmap-metric';
const SIDEBAR_SNAPSHOT_STORAGE_KEY = 'agy_prism_l2_sidebar_snapshot_v1';
const SIDEBAR_SNAPSHOT_TTL_MS = 5 * 60_000;

/** 模型按钮长按防误判策略常量：前 300ms 为纯净单击保护期，>= 480ms 才视为意图蓄能，1024ms 满格呼出实验台（较 1280ms 提速 20%） */
const MODEL_HOLD_VISUAL_DELAY_MS = 300;
const MODEL_HOLD_SUPPRESS_CLICK_MS = 480;
const MODEL_HOLD_TRIGGER_MS = 1024;
const MODEL_HOLD_MOVE_TOLERANCE_PX = 14;
const MODEL_HOLD_BOUNDS_MARGIN_PX = 10;
const MODEL_HOLD_SUPPRESS_WINDOW_MS = 480;
const MODEL_LAB_OPEN_DEBOUNCE_MS = 280;
const MODEL_LAB_NATIVE_MENU_GUARD_MS = 520;

const LEGACY_IDS = [
  STYLE_ID,
  POPOVER_HOST_ID,
  MLAB_HOST_ID,
  HOLD_HOST_ID,
  GEMINI_FLY_HOST_ID,
  HOLD_HINT_HOST_ID,
  MENU_HOST_ID,
  AURORA_LAYER_ID,
  COMPOSER_AURORA_HOST_ID,
  CONVERSATION_AURORA_HOST_ID,
  MASCOT_HOST_ID,
  HOME_STUDIO_HOST_ID,
  TOAST_HOST_ID,
  THOUGHT_SUMMARY_HOST_ID,
  SIDEBAR_TREE_HOST_ID,
  'agy-prism-l2-ctx-menu', 'agy-prism-l2-rename-dialog',
  'agy-prism-l2-quick-preview', 'agy-prism-l2-quick-switcher', 'agy-prism-l2-edge-dock',
  'agy-prism-l2-sidebar-hover-card', 'agy-prism-l2-native-row-tip', 'agy-prism-l2-drag-dropzone', 'agy-prism-l2-quote-tray',
  'agy-prism-l2-selection-pill', 'agy-prism-l2-quote-preview', 'agy-prism-l2-draft-queue',
  'agy-prism-l2-composer-dock', 'agy-prism-l2-snippets', 'agy-prism-l2-scroll-jump', 'agy-prism-l2-wal-history',
  'agy-prism-l2-dom-turbo-style',
  'agy-prism-l2-surface-polish',
  'agy-prism-l2-motion-springs',
  'agy-prism-l2-ambient-wallpaper',
  'agy-prism-l2-stream-highlight-style',
  'agy-prism-l2-fx-canvas',
  'agy-prism-l2-mascot-chat',
  'agy-prism-l2-branch-pill',
  TURN_STATS_STYLE_ID,
  TURN_STATS_TOOLTIP_HOST_ID,
  'agy-prism-l2-popover',
  'agy-prism-l2-mlab-popup',
  'agy-prism-l2-ctxmenu'
];

/** 只读提取原生虚拟列表的项目标题，不依赖当前视口是否渲染了分组头。 */
function extractHostProjectLabelsFromSidebar(): Record<string, string> {
  return extractHostSidebarProjects().labels;
}

function readPref<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const raw = window.localStorage?.getItem(key) as T | null;
    if (raw && allowed.includes(raw)) return raw;
  } catch {
    // 忽略沙箱或禁用存储异常
  }
  return fallback;
}

function writePref(key: string, value: string): void {
  try {
    window.localStorage?.setItem(key, value);
  } catch {
    // 忽略存储写入异常
  }
}

function readThemeClasses(el: Element | null | undefined): string[] {
  if (!el?.classList || typeof el.classList.contains !== 'function') return [];
  const out: string[] = [];
  for (const cls of ['theme-dark', 'theme-light', 'dark', 'light']) {
    if (el.classList.contains(cls)) out.push(cls);
  }
  return out;
}

function detectHostIsDark(): boolean {
  const body = document.body;
  const html = document.documentElement;
  const htmlStyle = typeof getComputedStyle === 'function' ? getComputedStyle(html) : null;
  const bodyStyle = body && typeof getComputedStyle === 'function' ? getComputedStyle(body) : null;
  const bgVar =
    htmlStyle && typeof htmlStyle.getPropertyValue === 'function'
      ? htmlStyle.getPropertyValue('--background') || ''
      : '';
  return resolveHostColorDarkness({
    bodyClasses: readThemeClasses(body),
    htmlClasses: readThemeClasses(html),
    htmlDataTheme: html.getAttribute('data-theme'),
    colorScheme: htmlStyle?.colorScheme || '',
    computedBgColor: bodyStyle?.backgroundColor || '',
    computedBgVar: bgVar,
    pluginOverlay: detectHostPluginThemeOverlay(document)
  });
}

function resolveIsDark(mode: PluginSettings['appearance']['theme']): boolean {
  if (isDarkPrismTheme(mode)) return true;
  if (isLightPrismTheme(mode)) return false;
  return detectHostIsDark();
}

function extractHostModelContext(triggerEl: HTMLElement | null): HostModelContext | null {
  if (!triggerEl) return null;
  const fiberKey = Object.keys(triggerEl).find((k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
  if (!fiberKey) return null;

  let cur = (triggerEl as unknown as Record<string, unknown>)[fiberKey] as Record<string, unknown> | null;
  let modelOptions: HostModelOption[] = [];
  let selectedModel: HostModelOption | undefined;
  let conversationId: string | undefined;
  let setByLabel: HostModelContext['setByLabel'];
  let setSelected: HostModelContext['setSelected'];
  let outerSetSelected: HostModelContext['outerSetSelected'];
  let unwrappedSetSelected: HostModelContext['unwrappedSetSelected'];
  let outerUnwrappedSetSelected: HostModelContext['outerUnwrappedSetSelected'];
  let setCurrentByLabel: HostModelContext['setCurrentByLabel'];

  let steps = 0;
  while (cur && steps < 420) {
    steps++;
    const props = (cur.memoizedProps ?? cur.pendingProps) as Record<string, unknown> | undefined;
    const state = cur.memoizedState as Record<string, unknown> | undefined;
    const candidates: Array<Record<string, unknown>> = [];
    if (props && typeof props === 'object') {
      candidates.push(props);
      if (props.value && typeof props.value === 'object') {
        candidates.push(props.value as Record<string, unknown>);
      }
    }
    if (state && typeof state === 'object' && state.memoizedState && typeof state.memoizedState === 'object') {
      candidates.push(state.memoizedState as Record<string, unknown>);
    }

    for (const val of candidates) {
      if (modelOptions.length === 0 && Array.isArray(val.modelOptions) && val.modelOptions.length > 0) {
        modelOptions = val.modelOptions as HostModelOption[];
        if (val.selectedModel && typeof val.selectedModel === 'object') {
          selectedModel = val.selectedModel as HostModelOption;
        }
      }
      if (!conversationId && typeof val.conversationId === 'string' && val.conversationId.length > 8) {
        conversationId = val.conversationId;
      }
      if (typeof val.setSelectedModel === 'function') {
        const bound = (val.setSelectedModel as HostModelContext['setSelected'])?.bind(val);
        if (!setSelected) setSelected = bound;
        // 持续向更外层 Provider 覆盖，确保拿到绕开 ModelSelector 关弹框包装的纯数据 setter
        outerSetSelected = bound;
      }
      if (typeof val.unwrappedSetSelectedModel === 'function') {
        const bound = (val.unwrappedSetSelectedModel as HostModelContext['unwrappedSetSelected'])?.bind(val);
        if (!unwrappedSetSelected) unwrappedSetSelected = bound;
        outerUnwrappedSetSelected = bound;
      }
      if (typeof val.setModelConfigByLabelForConversation === 'function') {
        setByLabel = (val.setModelConfigByLabelForConversation as HostModelContext['setByLabel'])?.bind(val);
      }
      if (typeof val.setCurrentModelConfigByLabel === 'function') {
        setCurrentByLabel = (val.setCurrentModelConfigByLabel as HostModelContext['setCurrentByLabel'])?.bind(val);
      }
    }

    cur = (cur.return as Record<string, unknown> | null) ?? null;
  }

  if (modelOptions.length === 0 && !setByLabel && !setSelected && !unwrappedSetSelected && !setCurrentByLabel) {
    return null;
  }
  return {
    modelOptions,
    selectedModel,
    conversationId,
    setByLabel,
    setSelected,
    outerSetSelected,
    unwrappedSetSelected,
    outerUnwrappedSetSelected,
    setCurrentByLabel
  };
}

function invokeKeepOpenSafely(fn: (...args: unknown[]) => unknown): void {
  try {
    fn(true);
  } catch {
    try {
      fn(true, { reason: 'none', event: new Event('change') });
    } catch {
      // 忽略签名不兼容回调
    }
  }
}

/** 从已展开菜单与触发按钮的 React Fiber 中捕获当前处于 open=true 的受控开关（兼容 Base UI v1 store、Floating UI 与 React useState） */
function extractOpenMenuControllers(elements: Array<HTMLElement | null | undefined>): Array<() => void> {
  const controllers: Array<() => void> = [];
  const seen = new Set<unknown>();
  const addController = (key: unknown, invoker: () => void) => {
    if (!key || seen.has(key)) return;
    seen.add(key);
    controllers.push(invoker);
  };

  for (const el of elements) {
    if (!el) continue;
    const fiberKey = Object.keys(el).find((k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
    if (!fiberKey) continue;
    let cur = (el as unknown as Record<string, unknown>)[fiberKey] as Record<string, unknown> | null;
    let steps = 0;
    while (cur && steps < 90) {
      steps++;
      const props = (cur.memoizedProps ?? cur.pendingProps) as Record<string, unknown> | undefined;
      const candidates: Array<Record<string, unknown>> = [];
      if (props && typeof props === 'object') {
        candidates.push(props);
        if (props.value && typeof props.value === 'object') {
          candidates.push(props.value as Record<string, unknown>);
        }
      }

      // 识别 Base UI / Floating UI / 业务受控组件 props & context.value
      for (const val of candidates) {
        const store = val.store as Record<string, unknown> | undefined;
        const storeState = store?.state as Record<string, unknown> | undefined;
        const storeIsOpen =
          storeState?.open === true ||
          (typeof store?.select === 'function' &&
            (() => {
              try {
                return (store.select as (k: string) => unknown)('open') === true;
              } catch {
                return false;
              }
            })());

        if ((val.open === true || storeIsOpen) && typeof val.setOpen === 'function') {
          const fn = (val.setOpen as (...args: unknown[]) => unknown).bind(val);
          addController(val.setOpen, () => invokeKeepOpenSafely(fn));
        }
        if ((val.open === true || storeIsOpen) && typeof val.onOpenChange === 'function') {
          const fn = (val.onOpenChange as (...args: unknown[]) => unknown).bind(val);
          addController(val.onOpenChange, () => invokeKeepOpenSafely(fn));
        }
        const floatingCtx = val.floatingRootContext as Record<string, unknown> | undefined;
        if (floatingCtx && floatingCtx.open === true && typeof floatingCtx.onOpenChange === 'function') {
          const fn = (floatingCtx.onOpenChange as (...args: unknown[]) => unknown).bind(floatingCtx);
          addController(floatingCtx.onOpenChange, () => invokeKeepOpenSafely(fn));
        }
        if (val.isOpen === true && typeof val.setIsOpen === 'function') {
          const fn = (val.setIsOpen as (...args: unknown[]) => unknown).bind(val);
          addController(val.setIsOpen, () => invokeKeepOpenSafely(fn));
        }
        if (val.menuOpen === true && typeof val.setMenuOpen === 'function') {
          const fn = (val.setMenuOpen as (...args: unknown[]) => unknown).bind(val);
          addController(val.setMenuOpen, () => invokeKeepOpenSafely(fn));
        }
      }

      // 仅对菜单/弹框/模型选择器相关组件遍历完整 useState hook 链表，精准捕获 [open=true, setOpen]
      const fiberType = cur.type as { displayName?: string; name?: string } | string | undefined;
      const compName = typeof fiberType === 'function' || typeof fiberType === 'object' ? String(fiberType?.displayName || fiberType?.name || '') : '';
      if (compName && /menu|popover|dropdown|model|select|floating/i.test(compName)) {
        let hook = cur.memoizedState as Record<string, unknown> | null | undefined;
        let hSteps = 0;
        while (hook && typeof hook === 'object' && hSteps < 20) {
          hSteps++;
          const queue = hook.queue as { dispatch?: unknown } | undefined;
          if (hook.memoizedState === true && typeof queue?.dispatch === 'function') {
            const dispatch = queue.dispatch as (v: boolean) => void;
            addController(dispatch, () => dispatch(true));
          }
          hook = hook.next as Record<string, unknown> | null | undefined;
        }
      }

      cur = (cur.return as Record<string, unknown> | null) ?? null;
    }
  }
  return controllers;
}

function invokeCloseMenuSafely(fn: (...args: unknown[]) => unknown): void {
  try {
    fn(false);
  } catch {
    try {
      fn(false, { reason: 'escape-key', event: new Event('change') });
    } catch {
      // 忽略签名不兼容回调
    }
  }
}

/** 从已展开原生菜单与触发按钮的 React Fiber 中提取受控关闭开关（供弹出元素选择器时静默收起宿主菜单） */
function extractCloseMenuControllers(elements: Array<HTMLElement | null | undefined>): Array<() => void> {
  const controllers: Array<() => void> = [];
  const seen = new Set<unknown>();
  const addController = (key: unknown, invoker: () => void) => {
    if (!key || seen.has(key)) return;
    seen.add(key);
    controllers.push(invoker);
  };

  for (const el of elements) {
    if (!el) continue;
    const fiberKey = Object.keys(el).find((k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
    if (!fiberKey) continue;
    let cur = (el as unknown as Record<string, unknown>)[fiberKey] as Record<string, unknown> | null;
    let steps = 0;
    while (cur && steps < 90) {
      steps++;
      const props = (cur.memoizedProps ?? cur.pendingProps) as Record<string, unknown> | undefined;
      const candidates: Array<Record<string, unknown>> = [];
      if (props && typeof props === 'object') {
        candidates.push(props);
        if (props.value && typeof props.value === 'object') {
          candidates.push(props.value as Record<string, unknown>);
        }
      }

      for (const val of candidates) {
        const store = val.store as Record<string, unknown> | undefined;
        const storeState = store?.state as Record<string, unknown> | undefined;
        const storeIsOpen =
          storeState?.open === true ||
          (typeof store?.select === 'function' &&
            (() => {
              try {
                return (store.select as (k: string) => unknown)('open') === true;
              } catch {
                return false;
              }
            })());

        if ((val.open === true || storeIsOpen) && typeof val.setOpen === 'function') {
          const fn = (val.setOpen as (...args: unknown[]) => unknown).bind(val);
          addController(val.setOpen, () => invokeCloseMenuSafely(fn));
        }
        if ((val.open === true || storeIsOpen) && typeof val.onOpenChange === 'function') {
          const fn = (val.onOpenChange as (...args: unknown[]) => unknown).bind(val);
          addController(val.onOpenChange, () => invokeCloseMenuSafely(fn));
        }
        const floatingCtx = val.floatingRootContext as Record<string, unknown> | undefined;
        if (floatingCtx && floatingCtx.open === true && typeof floatingCtx.onOpenChange === 'function') {
          const fn = (floatingCtx.onOpenChange as (...args: unknown[]) => unknown).bind(floatingCtx);
          addController(floatingCtx.onOpenChange, () => invokeCloseMenuSafely(fn));
        }
        if (val.isOpen === true && typeof val.setIsOpen === 'function') {
          const fn = (val.setIsOpen as (...args: unknown[]) => unknown).bind(val);
          addController(val.setIsOpen, () => invokeCloseMenuSafely(fn));
        }
        if (val.menuOpen === true && typeof val.setMenuOpen === 'function') {
          const fn = (val.setMenuOpen as (...args: unknown[]) => unknown).bind(val);
          addController(val.setMenuOpen, () => invokeCloseMenuSafely(fn));
        }
      }

      const fiberType = cur.type as { displayName?: string; name?: string } | string | undefined;
      const compName = typeof fiberType === 'function' || typeof fiberType === 'object' ? String(fiberType?.displayName || fiberType?.name || '') : '';
      if (compName && /menu|popover|dropdown|model|select|floating/i.test(compName)) {
        let hook = cur.memoizedState as Record<string, unknown> | null | undefined;
        let hSteps = 0;
        while (hook && typeof hook === 'object' && hSteps < 20) {
          hSteps++;
          const queue = hook.queue as { dispatch?: unknown } | undefined;
          if (hook.memoizedState === true && typeof queue?.dispatch === 'function') {
            const dispatch = queue.dispatch as (v: boolean) => void;
            addController(dispatch, () => dispatch(false));
          }
          hook = hook.next as Record<string, unknown> | null | undefined;
        }
      }

      cur = (cur.return as Record<string, unknown> | null) ?? null;
    }
  }
  return controllers;
}

/** 检测页面中是否已有展开态的原生模型选择下拉菜单（严格排除 Tooltip 与小型气泡，防止把悬停提示误判成菜单展开） */
function findVisibleNativeModelMenu(): HTMLElement | null {
  const effortHost = document.querySelector<HTMLElement>(`[${MODEL_MENU_EFFORT_ATTR}]`);
  const effortMenu = effortHost?.parentElement ?? null;
  if (
    effortMenu &&
    effortMenu.isConnected &&
    !effortMenu.hasAttribute('data-closed') &&
    !effortMenu.hasAttribute('data-ending-style') &&
    !effortMenu.hasAttribute('hidden') &&
    effortMenu.getBoundingClientRect().height > 100
  ) {
    return effortMenu;
  }

  const portals = document.querySelectorAll<HTMLElement>(
    '[data-testid="model-selector-menu"], [data-testid="model-selector-popover"], [data-base-ui-portal] [role="listbox"], [data-base-ui-portal] [role="menu"], [data-floating-ui-portal] [role="listbox"], [data-radix-popper-content-wrapper] [role="listbox"]'
  );
  for (const el of portals) {
    if (!el.isConnected) continue;
    if (el.hasAttribute('data-closed') || el.hasAttribute('data-ending-style') || el.hasAttribute('hidden')) continue;
    if (el.getAttribute('role') === 'tooltip' || el.querySelector('[role="tooltip"], [data-agy-prism-hold-hint]')) {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width < 180 || rect.height < 120) continue;
    const text = (el.textContent || '').toLowerCase();
    // 仅匹配真实模型家族名，绝不用泛词 model/模型，杜绝把「选择模型 ⌘/」等提示气泡误判为下拉菜单
    if (/gemini|claude|gpt|sonnet|opus|flash|orchestrator|编排器|編排器|neon|carbon|argon|hydrogen|helium/.test(text)) {
      return el;
    }
  }
  return null;
}

function isNativeModelMenuOpen(trigger: HTMLElement | null): boolean {
  if (!trigger) return false;
  // 严禁检查 data-popup-open / data-open：Base UI Tooltip.Trigger 悬停弹出「选择模型 ⌘/」时也会给按钮挂上 data-popup-open，
  // 若误判为菜单已展开会直接导致悬停后长按完全无反应！仅以 aria-expanded="true" 与真实可见列表菜单为准。
  if (trigger.getAttribute('aria-expanded') === 'true') {
    return true;
  }
  return Boolean(findVisibleNativeModelMenu());
}

function findLiveModelTrigger(preferred?: HTMLElement | null): HTMLElement | null {
  if (preferred && preferred.isConnected) return preferred;
  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>(buildHostSelector('modelSelectorTrigger'))
  ).filter((el) => !el.closest('[data-testid="subagent-tab-conversation"]'));
  return (
    candidates.find((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }) ||
    candidates[0] ||
    null
  );
}

function applyHostModelSwitch(
  triggerEl: HTMLElement | null,
  options: { targetLabel?: string; targetModelId?: string; targetEffort: HeatLevel; keepMenuOpen?: boolean }
): { ok: boolean; appliedLabel?: string } {
  const liveTrigger = findLiveModelTrigger(triggerEl);
  const ctx = extractHostModelContext(liveTrigger);
  if (!ctx || ctx.modelOptions.length === 0) return { ok: false };

  let best: HostModelOption | undefined;

  // 1. 优先按精确 modelId 或精确 label 命中宿主完整 option 对象
  if (options.targetModelId) {
    const idLower = options.targetModelId.toLowerCase();
    best = ctx.modelOptions.find((o) => String(o.modelId || '').toLowerCase() === idLower);
  }
  if (!best && options.targetLabel) {
    const lblLower = options.targetLabel.trim().toLowerCase();
    best = ctx.modelOptions.find((o) => String(o.label || '').trim().toLowerCase() === lblLower);
  }

  // 2. 若未精确命中则按模型族关键词 + 思考等级智能打分匹配
  if (!best) {
    const effortSpec = HEAT_SPECS.find((h) => h.id === options.targetEffort) || HEAT_SPECS[1];
    const currentBase = (
      options.targetLabel ||
      ctx.selectedModel?.label ||
      (triggerEl?.textContent || '').replace(/Extra\s*High|\bExtra\b|\bXHigh\b|High|Medium|Low|极高|極高|超高|高|中|低|∨/gi, '').trim()
    )
      .replace(/\(.*?\)|（.*?）|Extra\s*High|\bExtra\b|\bXHigh\b|High|Medium|Low|极高|極高|超高|高|中|低/gi, '')
      .trim();

    const baseWords = currentBase
      .toLowerCase()
      .split(/[\s·-]+/)
      .filter((w) => w.length >= 2);

    let bestScore = -1;
    for (const opt of ctx.modelOptions) {
      const label = String(opt.label || '');
      if (!label) continue;
      let score = 0;
      const lower = label.toLowerCase();
      for (const w of baseWords) {
        if (lower.includes(w)) score += 10;
      }
      if (effortSpec.matchRegex.test(label)) {
        score += 25;
      } else if (options.targetEffort === 'xhigh' && /\(extra\)|extra\s*high|\bextra\b|\bxhigh\b/i.test(label)) {
        score += 25;
      }
      if (score > bestScore) {
        bestScore = score;
        best = opt;
      }
    }
  }

  if (!best?.label) return { ok: false };

  try {
    // 在原生模型选择框内切档且要求保持展开时，优先调用最外层/底层无关闭菜单副作用的纯数据 setter
    if (options.keepMenuOpen) {
      if (ctx.outerUnwrappedSetSelected) {
        ctx.outerUnwrappedSetSelected(best);
        return { ok: true, appliedLabel: best.label };
      }
      if (ctx.setByLabel) {
        ctx.setByLabel(best.label, ctx.conversationId, true);
        return { ok: true, appliedLabel: best.label };
      }
      if (ctx.setCurrentByLabel) {
        ctx.setCurrentByLabel(best.label);
        return { ok: true, appliedLabel: best.label };
      }
      if (ctx.outerSetSelected) {
        ctx.outerSetSelected(best);
        return { ok: true, appliedLabel: best.label };
      }
    }
    // Antigravity 宿主真实 setter 为 setSelectedModel(optionObj)
    if (ctx.setSelected) {
      ctx.setSelected(best);
      return { ok: true, appliedLabel: best.label };
    }
    if (ctx.unwrappedSetSelected) {
      ctx.unwrappedSetSelected(best);
      return { ok: true, appliedLabel: best.label };
    }
    if (ctx.setByLabel) {
      ctx.setByLabel(best.label, ctx.conversationId, Boolean(options.keepMenuOpen));
      return { ok: true, appliedLabel: best.label };
    }
    if (ctx.setCurrentByLabel) {
      ctx.setCurrentByLabel(best.label);
      return { ok: true, appliedLabel: best.label };
    }
  } catch {
    return { ok: false };
  }
  return { ok: false };
}


/**
 * 宿主页面轻量非破坏式美化样式 + 全 Antigravity 客户端 5 套主题语义变量换肤：
 * 严格禁止设置 position / transform / backdrop-filter / animation / z-index / overflow 到宿主父容器，
 * 绝不创建新 Containing Block，绝不覆盖 Floating UI / Radix 原生弹出菜单坐标。
 */
function buildHostSafeCss(
  isDark: boolean,
  enableHostTheme: boolean,
  themeMode: PluginSettings['appearance']['theme'] = 'obsidian',
  accentPreset?: PluginSettings['appearance']['accentPreset'],
  cornerStyle?: PluginSettings['appearance']['cornerStyle'],
  ambientIntensity?: PluginSettings['appearance']['ambientIntensity'],
  enableDialogAndRowStyling = true,
  strongContrast = false
): string {
  const accentPalette = resolveAccentPalette(accentPreset, isDark);
  const accentRgb = accentPalette.rgb;
  const opaquePopupBg = resolveOpaquePopupBg(themeMode, isDark);
  const menuHoverBg = isDark ? `rgba(${accentRgb}, 0.26)` : `rgba(${accentRgb}, 0.15)`;
  const menuHoverRing = isDark ? `rgba(${accentRgb}, 0.52)` : `rgba(${accentRgb}, 0.36)`;
  const menuSelectedBg = isDark ? `rgba(${accentRgb}, 0.22)` : `rgba(${accentRgb}, 0.13)`;
  const menuSelectedRing = isDark ? `rgba(${accentRgb}, 0.44)` : `rgba(${accentRgb}, 0.30)`;
  const menuGhostHoverBg = isDark ? `rgba(${accentRgb}, 0.09)` : `rgba(${accentRgb}, 0.06)`;
  const menuHoverFg = isDark ? '#f8fafc' : '#0f172a';
  const menuDangerBg = isDark ? 'rgba(244, 63, 94, 0.22)' : 'rgba(225, 29, 72, 0.12)';
  const menuDangerRing = isDark ? 'rgba(251, 113, 133, 0.48)' : 'rgba(225, 29, 72, 0.34)';
  const emptyLeafShellSelector = ':is(div, span, ul, ol, section):empty';
  const visiblePopupGuard =
    `:not(:empty):not([hidden]):not([aria-hidden="true"]):not([data-closed]):not([data-state="closed"]):not([data-starting-style]):not([data-ending-style]):not([data-arrow]):not([data-focus-guard]):not(:has(> :only-child${emptyLeafShellSelector})):not(:has(> :only-child > :only-child${emptyLeafShellSelector}))`;
  const genericPortalDivContentGuard =
    ':not(:has([role="tooltip"])):has([role="menu"], [role="listbox"], [role="option"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="dialog"], button, input, textarea, a, li)';
  const dialogAndRowCss = enableDialogAndRowStyling
    ? `
  /* 模型选择弹框与原生菜单浮层强制 100% 不透明实底，完全遮挡背后对话与输入内容（绝不触碰定位/变换属性，并跳过空壳/隐藏/过渡锚点防止偶现白块） */
  [data-base-ui-portal],
  [data-floating-ui-portal],
  [data-radix-popper-content-wrapper],
  [data-radix-portal],
  [data-mention-menu],
  [data-testid="slash-command-menu"] {
    --glass: ${opaquePopupBg} !important;
    --popover: ${opaquePopupBg} !important;
    --card: ${opaquePopupBg} !important;
  }
  [data-base-ui-portal] [role="menu"]${visiblePopupGuard},
  [data-base-ui-portal] [role="listbox"]${visiblePopupGuard},
  [data-base-ui-portal] [role="dialog"]${visiblePopupGuard},
  [data-base-ui-portal] [data-side]:not([role="menu"]):not([role="listbox"]):not([role="dialog"]) > [data-open]:not([role="tooltip"]):not([role="menuitem"]):not([role="menuitemcheckbox"]):not([role="menuitemradio"]):not([role="option"]):not([role="separator"]):not([role="group"])${visiblePopupGuard}:not(:has([role="tooltip"])),
  [data-base-ui-portal] [data-side]:not([role="menu"]):not([role="listbox"]):not([role="dialog"]) > [tabindex]:not([role="tooltip"]):not([role="menuitem"]):not([role="menuitemcheckbox"]):not([role="menuitemradio"]):not([role="option"]):not([role="separator"]):not([role="group"])${visiblePopupGuard}:not(:has([role="tooltip"])),
  [data-base-ui-portal] [data-side]:not([role="menu"]):not([role="listbox"]):not([role="dialog"]) > div:not([role="tooltip"]):not([role="menuitem"]):not([role="menuitemcheckbox"]):not([role="menuitemradio"]):not([role="option"]):not([role="separator"]):not([role="group"])${visiblePopupGuard}${genericPortalDivContentGuard},
  [data-base-ui-portal] [data-popup]:not([role="tooltip"])${visiblePopupGuard}:not(:has([role="tooltip"])),
  [data-floating-ui-portal] [role="menu"]${visiblePopupGuard},
  [data-floating-ui-portal] [role="listbox"]${visiblePopupGuard},
  [data-floating-ui-portal] [role="dialog"]${visiblePopupGuard},
  [data-radix-popper-content-wrapper] [role="menu"]${visiblePopupGuard},
  [data-radix-popper-content-wrapper] [role="listbox"]${visiblePopupGuard},
  [data-radix-popper-content-wrapper] [data-state="open"]:not([role="menuitem"]):not([role="menuitemcheckbox"]):not([role="menuitemradio"]):not([role="option"])${visiblePopupGuard}:not(:has([role="tooltip"])),
  [data-radix-portal] [role="menu"]${visiblePopupGuard},
  [data-radix-portal] [role="listbox"]${visiblePopupGuard},
  [data-radix-portal] [role="dialog"]${visiblePopupGuard},
  [data-radix-menu-content]${visiblePopupGuard},
  [data-mention-menu]${visiblePopupGuard},
  [data-testid="slash-command-menu"]${visiblePopupGuard},
  body > [role="menu"]${visiblePopupGuard},
  body > [role="listbox"]${visiblePopupGuard},
  .context-view .monaco-menu-container${visiblePopupGuard},
  [data-testid*="model-selector"][role="menu"]${visiblePopupGuard},
  [data-testid*="model-selector"][role="listbox"]${visiblePopupGuard},
  [data-testid*="model-selector"][role="dialog"]${visiblePopupGuard},
  [data-testid="model-selector-menu"]${visiblePopupGuard},
  [data-testid="model-selector-popover"]${visiblePopupGuard} {
    --glass: ${opaquePopupBg} !important;
    --popover: ${opaquePopupBg} !important;
    background-color: ${opaquePopupBg} !important;
    background-image: none !important;
  }
  [data-base-ui-portal] [role="menu"]${visiblePopupGuard},
  [data-base-ui-portal] [role="listbox"]${visiblePopupGuard},
  [data-base-ui-portal] [data-side]:not([role="menu"]):not([role="listbox"]):not([role="dialog"]) > [data-open]:not([role="tooltip"]):not([role="menuitem"]):not([role="menuitemcheckbox"]):not([role="menuitemradio"]):not([role="option"]):not([role="separator"]):not([role="group"]):not([aria-disabled="true"]):not([data-disabled])${visiblePopupGuard}:not(:has([role="tooltip"])),
  [data-base-ui-portal] [data-side]:not([role="menu"]):not([role="listbox"]):not([role="dialog"]) > [tabindex]:not([role="tooltip"]):not([role="menuitem"]):not([role="menuitemcheckbox"]):not([role="menuitemradio"]):not([role="option"]):not([role="separator"]):not([role="group"]):not([aria-disabled="true"]):not([data-disabled])${visiblePopupGuard}:not(:has([role="tooltip"])),
  [data-base-ui-portal] [data-popup]:not([role="tooltip"])${visiblePopupGuard}:not(:has([role="tooltip"])),
  [data-floating-ui-portal] [role="menu"]${visiblePopupGuard},
  [data-floating-ui-portal] [role="listbox"]${visiblePopupGuard},
  [data-radix-popper-content-wrapper] [role="menu"]${visiblePopupGuard},
  [data-radix-popper-content-wrapper] [role="listbox"]${visiblePopupGuard},
  [data-radix-menu-content]${visiblePopupGuard},
  [data-mention-menu]${visiblePopupGuard},
  [data-testid="slash-command-menu"]${visiblePopupGuard},
  [data-testid="model-selector-menu"]${visiblePopupGuard},
  [data-testid="model-selector-popover"]${visiblePopupGuard} {
    opacity: 1 !important;
  }
  /* 彻底消隐输入框斜杠/提及补全及空菜单/列表在筛选无结果或切换瞬间残留的空白占位方块（仅针对空容器元素，绝不误伤单子项 input/img/canvas/iframe） */
  [data-mention-menu]:is(:empty, :has(> :only-child${emptyLeafShellSelector}), :has(> :only-child > :only-child${emptyLeafShellSelector})),
  [data-testid="slash-command-menu"]:is(:empty, :has(> :only-child${emptyLeafShellSelector}), :has(> :only-child > :only-child${emptyLeafShellSelector})),
  [data-testid*="typeahead"]:is(:empty, :has(> :only-child${emptyLeafShellSelector}), :has(> :only-child > :only-child${emptyLeafShellSelector})),
  [id^="typeahead-menu"]:is(:empty, :has(> :only-child${emptyLeafShellSelector}), :has(> :only-child > :only-child${emptyLeafShellSelector})),
  [data-base-ui-portal] [role="listbox"]:is(:empty, :has(> :only-child${emptyLeafShellSelector}), :has(> :only-child > :only-child${emptyLeafShellSelector})),
  [data-base-ui-portal] [role="menu"]:is(:empty, :has(> :only-child${emptyLeafShellSelector}), :has(> :only-child > :only-child${emptyLeafShellSelector})) {
    background-color: transparent !important;
    background-image: none !important;
    border-color: transparent !important;
    box-shadow: none !important;
    pointer-events: none !important;
  }
  [data-base-ui-portal] [data-popup]:not([role="tooltip"]):is(:empty, :has(> :only-child${emptyLeafShellSelector}), :has(> :only-child > :only-child${emptyLeafShellSelector})) {
    background-color: transparent !important;
    background-image: none !important;
    border-color: transparent !important;
    box-shadow: none !important;
  }
  /* 宿主原生菜单与选项列表（含斜杠/技能/@提及 Typeahead）高对比选中/悬停/展开高亮（清晰强调底色 + 1px 细描边，无左侧竖条、零重排） */
  [role="menu"] [role="menuitem"],
  [role="menu"] [role="menuitemcheckbox"],
  [role="menu"] [role="menuitemradio"],
  [role="listbox"] [role="option"],
  [data-mention-menu] [role="option"],
  [data-testid="slash-command-menu"] [role="option"],
  [id^="typeahead-item-"],
  [role="option"]:where(:not([data-testid="menu-category-row"]):not([data-testid*="question-option"])) {
    border-radius: 6px;
    transition: background-color 110ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 110ms ease, color 110ms ease;
  }
  /* Tier 1：通用已选中选项态（如选择框当前已选值、单选菜单项或无悬停键盘聚焦项） */
  [role="menu"] [role="menuitemradio"][aria-checked="true"]:not([aria-disabled="true"]):not([data-disabled]),
  [role="menu"] [role="menuitemradio"][data-checked]:not([aria-disabled="true"]):not([data-disabled]),
  [role="option"][aria-selected="true"]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])),
  [role="option"][data-selected="true"]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])),
  [role="option"][aria-current="true"]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])) {
    background-color: ${menuSelectedBg} !important;
    box-shadow: inset 0 0 0 1px ${menuSelectedRing} !important;
    color: ${menuHoverFg} !important;
  }
  /* Tier 2：活跃焦点态（悬停 / 键盘上下键选中 / 菜单展开 / Typeahead 当前候选焦点） */
  [role="menu"] [role="menuitem"]:not([aria-disabled="true"]):not([data-disabled]):hover,
  [role="menu"] [role="menuitem"]:not([aria-disabled="true"]):not([data-disabled])[data-highlighted],
  [role="menu"] [role="menuitem"]:not([aria-disabled="true"]):not([data-disabled])[data-active],
  [role="menu"] [role="menuitem"]:not([aria-disabled="true"]):not([data-disabled])[data-state="open"],
  [role="menu"] [role="menuitem"]:not([aria-disabled="true"]):not([data-disabled])[data-popup-open],
  [role="menu"] [role="menuitem"]:not([aria-disabled="true"]):not([data-disabled])[aria-expanded="true"],
  [role="menu"] [role="menuitem"]:not([aria-disabled="true"]):not([data-disabled]):focus-visible,
  [role="menu"] [role="menuitemcheckbox"]:not([aria-disabled="true"]):not([data-disabled]):hover,
  [role="menu"] [role="menuitemcheckbox"]:not([aria-disabled="true"]):not([data-disabled])[data-highlighted],
  [role="menu"] [role="menuitemcheckbox"]:not([aria-disabled="true"]):not([data-disabled])[data-active],
  [role="menu"] [role="menuitemcheckbox"]:not([aria-disabled="true"]):not([data-disabled]):focus-visible,
  [role="menu"] [role="menuitemradio"]:not([aria-disabled="true"]):not([data-disabled]):hover,
  [role="menu"] [role="menuitemradio"]:not([aria-disabled="true"]):not([data-disabled])[data-highlighted],
  [role="menu"] [role="menuitemradio"]:not([aria-disabled="true"]):not([data-disabled])[data-active],
  [role="menu"] [role="menuitemradio"]:not([aria-disabled="true"]):not([data-disabled]):focus-visible,
  [role="listbox"] [role="option"]:hover:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"])),
  [role="listbox"] [role="option"][data-highlighted]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"])),
  [role="listbox"] [role="option"][data-active]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"])),
  [role="listbox"] [role="option"]:focus-visible:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"])),
  [role="option"]:hover:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])),
  [role="option"][data-highlighted]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])),
  [role="option"][data-active]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])),
  [role="option"]:focus-visible:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])),
  [id^="typeahead-item-"][role="option"][aria-selected="true"]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"])),
  [id^="typeahead-item-"][aria-selected="true"]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"])),
  [id^="typeahead-item-"][data-selected="true"]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"])),
  [id^="typeahead-item-"][data-highlighted]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"])),
  [id^="typeahead-item-"][data-active]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"])),
  [data-mention-menu] [role="option"][aria-selected="true"]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"])),
  [data-testid="slash-command-menu"] [role="option"][aria-selected="true"]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"])),
  .agy-fastpick [role="option"][aria-selected="true"]:where(:not([aria-disabled="true"]):not([data-disabled])) {
    background-color: ${menuHoverBg} !important;
    box-shadow: inset 0 0 0 1px ${menuHoverRing} !important;
    color: ${menuHoverFg} !important;
    outline: none !important;
  }
  /* Tier 3：Typeahead 补全列表以 aria-selected="true" 作为唯一键盘/回车焦点：鼠标静置在未选中项上时仅给轻柔底色，避免双高亮混淆 */
  [id^="typeahead-item-"][role="option"][aria-selected="false"]:hover:where(:not([data-highlighted])),
  [id^="typeahead-item-"][aria-selected="false"]:hover:where(:not([data-highlighted])),
  [data-mention-menu] [role="option"][aria-selected="false"]:hover:where(:not([data-highlighted])),
  [data-testid="slash-command-menu"] [role="option"][aria-selected="false"]:hover:where(:not([data-highlighted])) {
    background-color: ${menuGhostHoverBg} !important;
    box-shadow: none !important;
  }
  /* 清除宿主 Typeahead/Option 内层整行包装元素（如 div.w-full.bg-secondary）的实色覆盖，确保外层高亮与左侧指示条清晰透出 */
  [role="option"][aria-selected="true"]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])) > div:only-child,
  [role="option"][aria-selected="true"]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])) > button:only-child,
  [role="option"][aria-selected="true"]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])) > a:only-child,
  [role="option"][aria-selected="true"]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])) > .w-full.bg-secondary,
  [role="option"][aria-selected="true"]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])) > .cursor-pointer.bg-secondary,
  [role="option"][data-selected="true"]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])) > div:only-child,
  [role="option"][data-highlighted]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])) > div:only-child,
  [role="option"][data-active]:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])) > div:only-child,
  [role="option"]:hover:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])) > div:only-child,
  [role="option"]:hover:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])) > button:only-child,
  [role="option"]:hover:where(:not([aria-disabled="true"]):not([data-disabled]):not([data-testid="menu-category-row"]):not([data-testid*="question-option"])) > a:only-child,
  [id^="typeahead-item-"][aria-selected="true"] > div:only-child,
  [id^="typeahead-item-"][aria-selected="true"] > div:only-child > div:only-child,
  [id^="typeahead-item-"][aria-selected="true"] > button:only-child,
  [id^="typeahead-item-"][aria-selected="true"] .w-full.bg-secondary,
  [id^="typeahead-item-"][aria-selected="true"] .cursor-pointer.bg-secondary,
  [id^="typeahead-item-"][aria-selected="true"] .w-full.bg-accent,
  [id^="typeahead-item-"][aria-selected="true"] .w-full.bg-muted,
  [data-mention-menu] [role="option"][aria-selected="true"] .w-full.bg-secondary,
  [data-testid="slash-command-menu"] [role="option"][aria-selected="true"] .w-full.bg-secondary {
    background-color: transparent !important;
    background-image: none !important;
  }
  @media (prefers-reduced-motion: reduce) {
    [role="menu"] [role="menuitem"],
    [role="menu"] [role="menuitemcheckbox"],
    [role="menu"] [role="menuitemradio"],
    [role="listbox"] [role="option"],
    [data-mention-menu] [role="option"],
    [data-testid="slash-command-menu"] [role="option"],
    [id^="typeahead-item-"],
    [role="option"]:where(:not([data-testid="menu-category-row"]):not([data-testid*="question-option"])) {
      transition: none !important;
    }
  }
  [role="menu"] [role="menuitem"][data-variant="destructive"]:not([aria-disabled="true"]):hover,
  [role="menu"] [role="menuitem"][data-variant="destructive"]:not([aria-disabled="true"])[data-highlighted],
  [role="menu"] [role="menuitem"].text-destructive:not([aria-disabled="true"]):hover,
  [role="menu"] [role="menuitem"].text-destructive:not([aria-disabled="true"])[data-highlighted] {
    background-color: ${menuDangerBg} !important;
    box-shadow: inset 0 0 0 1px ${menuDangerRing} !important;
  }
  ${buildNativeSidebarRowCss({ themeMode, isDark, accentPreset })}
  `
    : '';
  const pressGlow = `
  [data-agy-prism-pressing="1"] {
    box-shadow: 0 0 0 1.5px rgba(${accentRgb}, 0.42) !important;
  }
  ${dialogAndRowCss}
  /* 新建对话光学工作台展开期间对宿主原生欢迎语与引导列表做零重排可逆隐藏（收起/离场立即移除属性还原） */
  [${HOME_STUDIO_NATIVE_HIDDEN_ATTR}="1"] {
    visibility: hidden !important;
    opacity: 0 !important;
    pointer-events: none !important;
  }
  /* 与工作台卡片重叠的低层级非全局宿主弹层临时抬升至工作台上层，保留卡片可见不闪烁隐匿 */
  [${HOME_STUDIO_OVERLAY_RAISE_ATTR}="1"] {
    z-index: 40 !important;
  }
  .mlab-fly-drop {
    position: fixed; width: 26px; height: 26px; border-radius: 6px;
    background: var(--drop-color, #3cc69e); color: #0b0d12;
    font: 700 10.5px/1 -apple-system, BlinkMacSystemFont, "Inter", sans-serif;
    display: grid; place-items: center;
    box-shadow: 0 0 16px var(--drop-color, #3cc69e);
    pointer-events: none; z-index: 2147483600;
  }
  .mlab-boom-canvas {
    position: fixed; inset: 0; width: 100vw; height: 100vh;
    pointer-events: none; z-index: 2147483610;
  }
  ${buildHoldHintHostCss(isDark)}`;

  return `${pressGlow}\n${buildFullHostThemeCss(themeMode, accentPreset, enableHostTheme, { cornerStyle, ambientIntensity, isDark, strongContrast })}`;
}

function buildInlineBarShadowCss(isDark: boolean): string {
  const fg = isDark ? '#d4d7df' : '#334155';
  const fgStrong = isDark ? '#f1f5f9' : '#0f172a';
  const hoverBg = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.055)';
  const activeBg = isDark ? 'rgba(255, 255, 255, 0.13)' : 'rgba(15, 23, 42, 0.09)';
  const activeBorder = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(15, 23, 42, 0.12)';
  const ringTrack = isDark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(15, 23, 42, 0.14)';
  const purple = isDark ? '#a78bfa' : '#7c3aed';

  return `
    *, *::before, *::after { box-sizing: border-box; }
    :host {
      display: inline-flex;
      align-items: center;
      vertical-align: middle;
      flex-shrink: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      user-select: none;
    }
    .bar {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      line-height: 1;
    }
    .unit {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      height: 22px;
      padding: 0 5px;
      margin: 0;
      border: 1px solid transparent;
      border-radius: 6px;
      background: transparent;
      color: ${fg};
      font: 500 10.5px/1 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.01em;
      white-space: nowrap;
      cursor: pointer;
      transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
    }
    .unit:hover { background: ${hoverBg}; color: ${fgStrong}; }
    .unit.is-user-hidden { display: none !important; }
    .bar[data-density="compact"] .unit { padding: 0 3.5px; gap: 3px; }
    .bar[data-density="icons"] :is(.unit-speed, .unit-tokens, .unit-task) .val-soft { display:none; }
    .bar[data-density="minimal"] .val-soft { display:none; }
    .bar[data-density="icons"] .unit { padding:0 4px; gap:2px; }
    .bar[data-density="minimal"] .unit { padding:0 3px; gap:2px; }
    .unit[aria-expanded="true"] {
      background: ${activeBg};
      border-color: ${activeBorder};
      color: ${fgStrong};
    }
    .ring-svg { width: 14px; height: 14px; display: block; flex-shrink: 0; overflow: visible; }
    .ring-svg .tr { fill: none; stroke: ${ringTrack}; stroke-width: 2; }
    .ring-svg .fg {
      fill: none; stroke-width: 2; stroke-linecap: round;
    }
    .val-strong { font-weight: 600; color: ${fgStrong}; }
    .val-soft { font-weight: 500; color: ${fg}; }
    .ico { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .ico-purple { color: ${purple}; }
    .task-dot {
      width: 6.5px; height: 6.5px; border-radius: 50%; background: #94a3b8; flex-shrink: 0;
      transition: background 180ms ease;
    }
    .unit-task.is-running .task-dot {
      background: #38bdf8;
      box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.26);
      animation: taskPulse 1.5s ease-in-out infinite;
    }
    .unit-task.is-done .task-dot { background: #22c55e; }
    .unit-task.is-paused .task-dot { background: #f59e0b; }
    .unit-task.is-err .task-dot { background: #fb7185; }
    @keyframes taskPulse {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.25); opacity: 0.72; }
    }

    .bar[data-density="minimal"] .unit-speed,
    .bar[data-density="minimal"] .unit-tokens,
    .bar[data-density="minimal"] .unit-task,
    .bar[data-density="minimal"] .unit-git,
    .bar[data-density="icons"] .unit-git { display: none; }
    .unit-git { gap: 3px; max-width: 178px; }
    .unit-git.is-placeholder { opacity: 0.72; }
    .unit-git.is-placeholder:hover { opacity: 1; }
    .git-ico { color: ${isDark ? '#38bdf8' : '#0284c7'}; opacity: 0.92; }
    .folder-ico { color: ${isDark ? '#94a3b8' : '#475569'}; opacity: 0.92; }
    .git-branch {
      max-width: 110px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 10px;
    }
    .git-wt-badge, .git-count-badge {
      display: inline-flex;
      align-items: center;
      height: 14px;
      padding: 0 3.5px;
      border-radius: 4px;
      font-size: 8.5px;
      font-weight: 700;
      letter-spacing: 0.02em;
      font-variant-numeric: tabular-nums;
      background: ${isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(2, 132, 199, 0.12)'};
      color: ${isDark ? '#7dd3fc' : '#0369a1'};
      flex-shrink: 0;
    }
  `;
}

function buildHoldProgressShadowCss(isDark: boolean): string {
  const trackBg = isDark ? 'rgba(15, 23, 42, 0.22)' : 'rgba(99, 102, 241, 0.08)';
  const frameShadow = isDark
    ? 'inset 0 0 0 1px rgba(148, 163, 184, 0.22), 0 0 22px rgba(56, 189, 248, 0.34), 0 0 38px rgba(139, 92, 246, 0.22)'
    : 'inset 0 0 0 1px rgba(99, 102, 241, 0.28), 0 0 18px rgba(99, 102, 241, 0.26), 0 0 30px rgba(56, 189, 248, 0.16)';
  const hotShadow = isDark
    ? 'inset 0 0 0 1.5px rgba(244, 114, 182, 0.56), 0 0 28px rgba(139, 92, 246, 0.58), 0 0 48px rgba(236, 72, 153, 0.36)'
    : 'inset 0 0 0 1.5px rgba(236, 72, 153, 0.48), 0 0 24px rgba(139, 92, 246, 0.40), 0 0 40px rgba(236, 72, 153, 0.24)';
  const overchargeShadow = isDark
    ? 'inset 0 0 0 2px rgba(255, 255, 255, 0.72), 0 0 34px rgba(56, 189, 248, 0.78), 0 0 56px rgba(168, 85, 247, 0.56)'
    : 'inset 0 0 0 2px rgba(139, 92, 246, 0.72), 0 0 28px rgba(56, 189, 248, 0.56), 0 0 48px rgba(168, 85, 247, 0.40)';
  const burstShadow = isDark
    ? 'inset 0 0 0 2.5px rgba(255, 255, 255, 0.96), 0 0 46px rgba(56, 189, 248, 0.95), 0 0 72px rgba(168, 85, 247, 0.78)'
    : 'inset 0 0 0 2.5px rgba(56, 189, 248, 0.92), 0 0 38px rgba(139, 92, 246, 0.66), 0 0 60px rgba(236, 72, 153, 0.44)';
  const fillBg = isDark
    ? 'linear-gradient(180deg, rgba(255, 255, 255, 0.24) 0%, rgba(255, 255, 255, 0.04) 42%, rgba(0, 0, 0, 0.10) 100%), linear-gradient(90deg, rgba(56, 189, 248, 0.46) 0%, rgba(99, 102, 241, 0.52) 34%, rgba(168, 85, 247, 0.56) 68%, rgba(236, 72, 153, 0.58) 100%)'
    : 'linear-gradient(180deg, rgba(255, 255, 255, 0.40) 0%, rgba(255, 255, 255, 0) 46%, rgba(15, 23, 42, 0.04) 100%), linear-gradient(90deg, rgba(56, 189, 248, 0.36) 0%, rgba(99, 102, 241, 0.42) 36%, rgba(168, 85, 247, 0.46) 70%, rgba(236, 72, 153, 0.48) 100%)';
  const fillHotBg = isDark
    ? 'linear-gradient(180deg, rgba(255, 255, 255, 0.32) 0%, rgba(255, 255, 255, 0.06) 40%, rgba(0, 0, 0, 0.06) 100%), linear-gradient(90deg, rgba(34, 211, 238, 0.56) 0%, rgba(129, 140, 248, 0.60) 32%, rgba(192, 132, 252, 0.64) 64%, rgba(244, 114, 182, 0.68) 88%, rgba(251, 191, 36, 0.62) 100%)'
    : 'linear-gradient(180deg, rgba(255, 255, 255, 0.46) 0%, rgba(255, 255, 255, 0.04) 44%, rgba(15, 23, 42, 0.04) 100%), linear-gradient(90deg, rgba(14, 165, 233, 0.44) 0%, rgba(99, 102, 241, 0.50) 34%, rgba(168, 85, 247, 0.54) 66%, rgba(236, 72, 153, 0.56) 88%, rgba(245, 158, 11, 0.52) 100%)';
  const auraBg = isDark
    ? 'radial-gradient(ellipse at 50% 50%, rgba(139, 92, 246, 0.44) 0%, rgba(56, 189, 248, 0.28) 42%, rgba(236, 72, 153, 0.16) 70%, transparent 100%)'
    : 'radial-gradient(ellipse at 50% 50%, rgba(99, 102, 241, 0.34) 0%, rgba(56, 189, 248, 0.22) 45%, rgba(236, 72, 153, 0.12) 72%, transparent 100%)';
  const auraHotBg = isDark
    ? 'radial-gradient(ellipse at 50% 50%, rgba(56, 189, 248, 0.58) 0%, rgba(168, 85, 247, 0.46) 42%, rgba(236, 72, 153, 0.30) 70%, transparent 100%)'
    : 'radial-gradient(ellipse at 50% 50%, rgba(56, 189, 248, 0.44) 0%, rgba(139, 92, 246, 0.34) 45%, rgba(236, 72, 153, 0.20) 72%, transparent 100%)';

  return `
    *, *::before, *::after { box-sizing: border-box; }
    @keyframes holdRingOrbit {
      from { transform: translate(-50%, -50%) rotate(0deg); }
      to { transform: translate(-50%, -50%) rotate(360deg); }
    }
    @keyframes holdFillShimmer {
      0% { transform: translate3d(-135%, 0, 0) skewX(-24deg); opacity: 0; }
      22% { opacity: 0.92; }
      78% { opacity: 0.92; }
      100% { transform: translate3d(260%, 0, 0) skewX(-24deg); opacity: 0; }
    }
    @keyframes holdGridFlow {
      from { transform: translate3d(-24px, 0, 0); }
      to { transform: translate3d(0, 0, 0); }
    }
    @keyframes holdShockwavePrimary {
      0% { transform: translate(-50%, -50%) scale(0.32); opacity: 0.98; }
      45% { opacity: 0.84; }
      100% { transform: translate(-50%, -50%) scale(4.2); opacity: 0; }
    }
    @keyframes holdShockwaveSecondary {
      0% { transform: translate(-50%, -50%) scale(0.25) rotate(0deg); opacity: 0.90; }
      100% { transform: translate(-50%, -50%) scale(3.5) rotate(36deg); opacity: 0; }
    }
    @keyframes holdStarburst {
      0% { transform: translate(-50%, -50%) scale(0.25) rotate(0deg); opacity: 0.98; }
      45% { transform: translate(-50%, -50%) scale(1.22) rotate(24deg); opacity: 0.92; }
      100% { transform: translate(-50%, -50%) scale(1.85) rotate(52deg); opacity: 0; }
    }
    @keyframes holdFlashFade {
      0% { opacity: 0.92; }
      100% { opacity: 0; }
    }
    .hold-aura {
      position: fixed;
      pointer-events: none;
      border-radius: 14px;
      background: ${auraBg};
      opacity: 0;
      filter: blur(10px);
      will-change: transform, opacity;
      transition: opacity 160ms ease;
    }
    .hold-aura.is-hot {
      background: ${auraHotBg};
    }
    .hold-aura.is-burst {
      opacity: 0 !important;
      transition: opacity 280ms ease-out, transform 320ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold-aura:not([data-motion="off"]).is-burst {
        transform: scale(1.55) !important;
      }
    }
    .hold-frame {
      position: fixed;
      pointer-events: none;
      border-radius: 8px;
      overflow: clip;
      background: ${trackBg};
      box-shadow: ${frameShadow};
      will-change: transform, opacity;
      transition: opacity 220ms ease, box-shadow 150ms ease;
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold-frame {
        transition:
          transform 260ms cubic-bezier(0.22, 1, 0.36, 1),
          opacity 220ms ease,
          box-shadow 150ms ease;
      }
    }
    .hold-frame.is-hot {
      box-shadow: ${hotShadow};
    }
    .hold-frame.is-overcharge {
      box-shadow: ${overchargeShadow};
    }
    .hold-frame.is-burst {
      opacity: 0;
      box-shadow: ${burstShadow};
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold-frame:not([data-motion="off"]).is-burst {
        transform: scale(1.13);
        transition:
          transform 300ms cubic-bezier(0.16, 1, 0.3, 1),
          opacity 240ms ease-out,
          box-shadow 180ms ease;
        transition-timing-function:
          linear(0, 0.42 14%, 1.09 38%, 0.98 62%, 1.01 82%, 1),
          ease-out,
          ease;
      }
    }
    .hold-ring-spin {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      padding: 1.8px;
      overflow: hidden;
      pointer-events: none;
      -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
      -webkit-mask-composite: xor;
      mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
      mask-composite: exclude;
      opacity: 0.92;
      z-index: 4;
    }
    .hold-ring-spin::before {
      content: "";
      position: absolute;
      left: 50%;
      top: 50%;
      width: 240%;
      aspect-ratio: 1 / 1;
      transform: translate(-50%, -50%);
      background: conic-gradient(
        from 0deg,
        rgba(56, 189, 248, 0.12) 0deg,
        rgba(56, 189, 248, 0.98) 54deg,
        rgba(129, 140, 248, 0.95) 118deg,
        rgba(236, 72, 153, 0.98) 186deg,
        rgba(251, 191, 36, 0.94) 246deg,
        rgba(255, 255, 255, 0.96) 292deg,
        rgba(56, 189, 248, 0.12) 360deg
      );
      will-change: transform;
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold-frame:not([data-motion="off"]) .hold-ring-spin::before {
        animation: holdRingOrbit 1.15s linear infinite;
      }
      .hold-frame:not([data-motion="off"]).is-hot .hold-ring-spin::before {
        animation-duration: 0.74s;
      }
      .hold-frame:not([data-motion="off"]).is-overcharge .hold-ring-spin::before {
        animation-duration: 0.48s;
      }
    }
    .hold-fill-track {
      position: absolute;
      inset: 0;
      overflow: clip;
      border-radius: inherit;
    }
    .hold-fill {
      position: absolute;
      inset: 0;
      background: ${fillBg};
      box-shadow:
        inset 0 1px 0 ${isDark ? 'rgba(255, 255, 255, 0.30)' : 'rgba(255, 255, 255, 0.62)'},
        inset 0 -1px 0 ${isDark ? 'rgba(56, 189, 248, 0.22)' : 'rgba(99, 102, 241, 0.20)'};
      clip-path: inset(0 100% 0 0);
      will-change: clip-path;
    }
    .hold-frame.is-hot .hold-fill,
    .hold-frame.is-overcharge .hold-fill {
      background: ${fillHotBg};
    }
    .hold-fill-shimmer {
      position: absolute;
      inset: -10% auto -10% 0;
      width: 44%;
      background: linear-gradient(
        90deg,
        transparent 0%,
        rgba(255, 255, 255, ${isDark ? '0.32' : '0.52'}) 42%,
        rgba(125, 211, 252, ${isDark ? '0.46' : '0.42'}) 58%,
        transparent 100%
      );
      opacity: 0;
      pointer-events: none;
      will-change: transform, opacity;
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold-frame:not([data-motion="off"]) .hold-fill-shimmer {
        animation: holdFillShimmer 760ms cubic-bezier(0.22, 1, 0.36, 1) infinite;
      }
      .hold-frame:not([data-motion="off"]).is-hot .hold-fill-shimmer {
        animation-duration: 540ms;
      }
    }
    .hold-prism-grid {
      position: absolute;
      inset: 0 -24px 0 0;
      background-image: repeating-linear-gradient(
        -52deg,
        rgba(255, 255, 255, ${isDark ? '0.13' : '0.24'}) 0px,
        rgba(255, 255, 255, ${isDark ? '0.13' : '0.24'}) 1px,
        transparent 1px,
        transparent 8px
      );
      opacity: 0;
      pointer-events: none;
      will-change: transform, opacity;
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold-frame:not([data-motion="off"]) .hold-prism-grid {
        animation: holdGridFlow 460ms linear infinite;
      }
    }
    .hold-fill-edge {
      position: absolute;
      top: 0;
      bottom: 0;
      left: 0;
      width: 3px;
      background: linear-gradient(
        180deg,
        rgba(255, 255, 255, 0.98) 0%,
        rgba(125, 211, 252, 0.98) 38%,
        rgba(192, 132, 252, 0.98) 72%,
        rgba(244, 114, 182, 0.98) 100%
      );
      box-shadow:
        -6px 0 14px rgba(139, 92, 246, 0.88),
        0 0 12px rgba(56, 189, 248, 0.96),
        0 0 4px rgba(255, 255, 255, 0.95);
      opacity: 0;
      z-index: 3;
      will-change: transform, opacity;
    }
    .hold-fill-edge::before {
      content: "";
      position: absolute;
      top: 0;
      bottom: 0;
      right: 100%;
      width: 24px;
      background: linear-gradient(90deg, transparent, rgba(56, 189, 248, 0.30) 55%, rgba(255, 255, 255, 0.56));
      pointer-events: none;
    }
    .hold-edge-flare {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 14px;
      height: 14px;
      transform: translate(-50%, -50%) scale(0.75);
      background:
        radial-gradient(circle, rgba(255, 255, 255, 0.98) 0%, rgba(125, 211, 252, 0.82) 34%, transparent 72%);
      pointer-events: none;
      will-change: transform, opacity;
    }
    .hold-frame-flash {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      background: radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.95) 0%, rgba(125, 211, 252, 0.65) 48%, rgba(168, 85, 247, 0.42) 100%);
      opacity: 0;
      pointer-events: none;
      z-index: 5;
    }
    .hold-frame.is-burst .hold-frame-flash {
      animation: holdFlashFade 760ms ease-out forwards;
    }
    .hold-shockwave {
      position: fixed;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      pointer-events: none;
      opacity: 0;
      will-change: transform, opacity;
    }
    .hold-shockwave-primary {
      border: 2.5px solid #a855f7;
      box-shadow:
        0 0 28px rgba(168, 85, 247, 0.92),
        0 0 46px rgba(139, 92, 246, 0.78),
        inset 0 0 14px rgba(243, 232, 255, 0.78);
    }
    .hold-shockwave-secondary {
      width: 36px;
      height: 36px;
      border: 2px solid #c084fc;
      box-shadow:
        0 0 24px rgba(192, 132, 252, 0.85),
        0 0 40px rgba(99, 102, 241, 0.58),
        inset 0 0 10px rgba(233, 213, 255, 0.68);
    }
    .hold-starburst {
      position: fixed;
      width: 86px;
      height: 86px;
      pointer-events: none;
      opacity: 0;
      will-change: transform, opacity;
      background:
        radial-gradient(ellipse 50% 6% at 50% 50%, rgba(255, 255, 255, 0.96) 0%, rgba(192, 132, 252, 0.84) 44%, transparent 100%),
        radial-gradient(ellipse 6% 50% at 50% 50%, rgba(255, 255, 255, 0.96) 0%, rgba(147, 51, 234, 0.86) 44%, transparent 100%),
        radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.92) 0%, rgba(168, 85, 247, 0.56) 28%, transparent 62%);
    }
    .hold-gemini-star {
      position: fixed;
      left: 0;
      top: 0;
      width: 34px;
      height: 34px;
      pointer-events: none;
      opacity: 0;
      z-index: 8;
      will-change: transform, opacity;
      filter:
        drop-shadow(0 2px 6px rgba(88, 28, 135, 0.48))
        drop-shadow(0 0 12px rgba(168, 85, 247, 0.92))
        drop-shadow(0 0 22px rgba(192, 132, 252, 0.72));
    }
    .hold-gemini-star .hold-gemini-star-svg {
      width: 100%;
      height: 100%;
      display: block;
    }
    .hold-gemini-star.is-hot {
      filter:
        drop-shadow(0 2px 8px rgba(88, 28, 135, 0.56))
        drop-shadow(0 0 16px rgba(168, 85, 247, 0.96))
        drop-shadow(0 0 28px rgba(216, 180, 254, 0.84));
    }
    .hold-gemini-star.is-burst {
      opacity: 0 !important;
      transition: opacity 110ms ease-out;
    }
    .hold-gemini-sat {
      position: fixed;
      left: 0;
      top: 0;
      pointer-events: none;
      opacity: 0;
      z-index: 7;
      will-change: transform, opacity;
      filter:
        drop-shadow(0 1px 4px rgba(88, 28, 135, 0.42))
        drop-shadow(0 0 10px rgba(168, 85, 247, 0.85));
    }
    .hold-gemini-sat-1 { width: 15px; height: 15px; }
    .hold-gemini-sat-2 { width: 11px; height: 11px; }
    .hold-gemini-sat svg { width: 100%; height: 100%; display: block; }
    .hold-gemini-sat.is-burst {
      opacity: 0 !important;
      transition: opacity 120ms ease-out;
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold-shockwave-primary:not([data-motion="off"]).is-burst {
        animation: holdShockwavePrimary 1050ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      .hold-shockwave-secondary:not([data-motion="off"]).is-burst {
        animation: holdShockwaveSecondary 1280ms cubic-bezier(0.16, 1, 0.3, 1) 160ms forwards;
      }
      .hold-starburst:not([data-motion="off"]).is-burst {
        animation: holdStarburst 980ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
    }
  `;
}

function buildModelLabShadowCss(
  isDark: boolean,
  themeMode: PluginSettings['appearance']['theme'] = 'host'
): string {
  // 100% 不透明实色底，完全遮挡弹框背后所有内容
  const panelBg = resolveOpaquePopupBg(themeMode, isDark);
  const hudBg = isDark ? '#1a1d28' : '#f8fafc';
  const cardBg = isDark ? '#1a1d26' : '#f8fafc';
  const deckBg = isDark ? '#161923' : '#f8fafd';
  const trackBg = isDark ? '#242938' : '#e6eaf1';
  const cellBg = isDark ? '#1f222c' : '#f1f5f9';
  const cellHover = isDark ? '#2b3040' : '#e2e8f0';
  const cellBorder = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(148, 163, 184, 0.26)';
  const border = isDark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(148, 163, 184, 0.30)';
  const borderSub = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(148, 163, 184, 0.20)';
  const text = isDark ? '#eceef2' : '#0f172a';
  const muted = isDark ? '#949cad' : '#64748b';
  const dim = isDark ? '#666c7a' : '#94a3b8';
  const segBg = isDark ? 'rgba(0, 0, 0, 0.28)' : 'rgba(15, 23, 42, 0.055)';
  const rim = isDark
    ? 'linear-gradient(90deg, transparent 8%, rgba(167, 139, 250, 0.45) 50%, transparent 92%)'
    : 'linear-gradient(90deg, transparent 8%, rgba(99, 102, 241, 0.45) 50%, transparent 92%)';

  return `
    *, *::before, *::after { box-sizing: border-box; }
    [hidden] { display: none !important; }
    @keyframes mlabFadeOnly {
      0% { opacity: 0; }
      100% { opacity: 1; }
    }
    @keyframes mlabPrismReveal {
      0% {
        opacity: 0;
        transform: translateY(20px) scale(0.84);
      }
      100% {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }
    @keyframes mlabRevealSheen {
      0% { transform: translateX(-120%) skewX(-24deg); opacity: 0; }
      20% { opacity: 0.85; }
      100% { transform: translateX(220%) skewX(-24deg); opacity: 0; }
    }
    .mlab-popup {
      position: fixed;
      pointer-events: auto;
      width: 548px;
      max-width: calc(100vw - 24px);
      color: ${text};
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      animation: mlabFadeOnly 170ms ease-out forwards;
    }
    @media (prefers-reduced-motion: no-preference) {
      .mlab-popup {
        animation: mlabPrismReveal 380ms cubic-bezier(0.18, 1.24, 0.36, 1) forwards;
        animation-timing-function: linear(0, 0.38 12%, 1.07 34%, 0.98 58%, 1.01 78%, 1);
      }
    }
    .mlab-panel {
      position: relative;
      isolation: isolate;
      background: ${panelBg};
      opacity: 1;
      border: 1px solid ${border};
      border-radius: 13px;
      padding: 9px 11px 10px;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${isDark ? '0.09' : '0.96'}),
        0 20px 52px -12px rgba(15, 23, 42, ${isDark ? '0.74' : '0.20'}),
        0 0 28px rgba(139, 92, 246, ${isDark ? '0.24' : '0.12'});
      overflow: hidden;
      transition: border-color 220ms ease, box-shadow 240ms ease, opacity 220ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .mlab-panel::after {
      content: "";
      position: absolute;
      inset: 0;
      width: 42%;
      pointer-events: none;
      background: linear-gradient(90deg, transparent, rgba(125, 211, 252, ${isDark ? '0.22' : '0.32'}), rgba(167, 139, 250, ${isDark ? '0.24' : '0.26'}), transparent);
      opacity: 0;
      z-index: 9;
    }
    @media (prefers-reduced-motion: no-preference) {
      .mlab-panel::after {
        animation: mlabRevealSheen 620ms cubic-bezier(0.22, 1, 0.36, 1) 70ms both;
      }
    }
    .mlab-panel.is-switching {
      border-color: var(--sw-color, #6366f1);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${isDark ? '0.14' : '0.98'}),
        0 0 0 1px color-mix(in srgb, var(--sw-color, #6366f1) 36%, transparent),
        0 0 28px color-mix(in srgb, var(--sw-color, #6366f1) 28%, transparent),
        0 20px 52px -12px rgba(15, 23, 42, ${isDark ? '0.78' : '0.22'});
    }
    .mlab-panel.is-switch-done {
      border-color: #10b981;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${isDark ? '0.16' : '0.98'}),
        0 0 0 1.5px rgba(16, 185, 129, 0.42),
        0 0 30px rgba(16, 185, 129, 0.26),
        0 20px 52px -12px rgba(15, 23, 42, ${isDark ? '0.76' : '0.22'});
    }
    .mlab-panel.is-closing {
      opacity: 0;
      transform: translateY(6px) scale(0.975);
      pointer-events: none;
    }

    /* 顶部全宽光学棱镜流光进度条 */
    .mlab-top-progress {
      position: absolute;
      left: 0; right: 0; top: 0; height: 3.5px;
      background: ${isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.07)'};
      opacity: 0;
      transition: opacity 180ms ease;
      z-index: 6;
      pointer-events: none;
      overflow: hidden;
    }
    .mlab-top-progress.is-active { opacity: 1; }
    .mlab-top-progress-fill {
      position: relative;
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #38bdf8, var(--sw-color, #8b5cf6), var(--sw-accent, #ec4899));
      box-shadow: 0 0 12px var(--sw-color, #8b5cf6);
      border-radius: 0 99px 99px 0;
    }
    .mlab-top-progress-fill::after {
      content: "";
      position: absolute; right: 0; top: 0; bottom: 0; width: 22px;
      background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.92));
      filter: blur(0.6px);
    }
    .mlab-top-progress.is-done .mlab-top-progress-fill {
      background: linear-gradient(90deg, #10b981, #34d399, #5eead4);
      box-shadow: 0 0 14px rgba(16, 185, 129, 0.8);
    }
    .mlab-panel::before {
      content: "";
      position: absolute; left: 22px; right: 22px; top: 0; height: 1px;
      background: ${rim}; pointer-events: none; z-index: 3;
    }
    .mlab-panel[data-stability="critical"] {
      border-color: rgba(244, 63, 94, 0.52);
      box-shadow: 0 0 22px rgba(244, 63, 94, 0.22), 0 20px 52px -12px rgba(15, 23, 42, 0.72);
    }
    .mlab-panel.is-overload-shake { animation: apShake 80ms linear infinite; }
    .mlab-panel.is-detonating { overflow: visible; }
    .mlab-panel.is-detonating::after { animation: none; opacity: 0; }
    @keyframes apShake { 0%{transform:translate(0,0)} 25%{transform:translate(-2.5px,1.5px)} 50%{transform:translate(2.5px,-1.5px)} 75%{transform:translate(-1.5px,-1px)} 100%{transform:translate(1.5px,1.5px)} }
    @keyframes mlabFlaskDetonateShake {
      0%   { translate: 0 0; rotate: 0deg; scale: 1; }
      8%   { translate: -3px -1px; rotate: -8deg; scale: 1.02; }
      16%  { translate: 3.5px 1px; rotate: 9deg; scale: 1.01; }
      25%  { translate: -4.5px -2px; rotate: -11deg; scale: 1.04; }
      34%  { translate: 4.5px 1.5px; rotate: 12deg; scale: 1.02; }
      43%  { translate: -5.5px -2px; rotate: -14deg; scale: 1.05; }
      52%  { translate: 5.5px 2px; rotate: 15deg; scale: 1.04; }
      61%  { translate: -6.5px -2.5px; rotate: -16deg; scale: 1.07; }
      70%  { translate: 6.5px 2px; rotate: 17deg; scale: 1.06; }
      79%  { translate: -7px -3px; rotate: -18deg; scale: 1.09; }
      88%  { translate: 7px 2.5px; rotate: 18deg; scale: 1.08; }
      94%  { translate: -4.5px -2px; rotate: -12deg; scale: 1.1; }
      100% { translate: 0 -2px; rotate: 0deg; scale: 1.12; }
    }

    /* 极简首行 */
    .mlab-top-bar {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      margin-bottom: 7px;
    }
    .mlab-top-left { display: flex; align-items: center; gap: 5px; min-width: 0; }
    .mlab-top-right { display: flex; align-items: center; gap: 5px; flex-shrink: 0; }
    @keyframes mlabGeminiStarLand {
      0% { transform: perspective(220px) scale(2.0) rotateY(48deg); filter: drop-shadow(0 2px 10px rgba(88, 28, 135, 0.65)) drop-shadow(0 0 22px rgba(168, 85, 247, 0.98)) drop-shadow(0 0 32px rgba(216, 180, 254, 0.92)); }
      100% { transform: perspective(220px) scale(1) rotateY(0deg); filter: drop-shadow(0 1px 4px rgba(88, 28, 135, 0.42)) drop-shadow(0 0 9px rgba(168, 85, 247, 0.72)); }
    }
    @keyframes mlabGeminiStarTwinkle {
      0%, 100% {
        transform: perspective(220px) scale(0.94) rotateY(-20deg);
        opacity: 0.86;
        filter: drop-shadow(0 1px 4px rgba(88, 28, 135, 0.38)) drop-shadow(0 0 7px rgba(147, 51, 234, 0.56));
      }
      45% {
        transform: perspective(220px) scale(1.22) rotateY(22deg);
        opacity: 1;
        filter: drop-shadow(0 2px 8px rgba(88, 28, 135, 0.52)) drop-shadow(0 0 14px rgba(168, 85, 247, 0.98)) drop-shadow(0 0 22px rgba(216, 180, 254, 0.86));
      }
      72% {
        transform: perspective(220px) scale(1.02) rotateY(0deg);
        opacity: 0.95;
        filter: drop-shadow(0 1px 5px rgba(88, 28, 135, 0.42)) drop-shadow(0 0 9px rgba(147, 51, 234, 0.70));
      }
    }
    @keyframes mlabGeminiGlintPulse {
      0%, 100% { transform: scale(0.2); opacity: 0; }
      45% { transform: scale(1.25); opacity: 0.96; }
      75% { transform: scale(0.35); opacity: 0.25; }
    }
    @keyframes mlabGeminiLandingRing {
      0% { transform: translate(-50%, -50%) scale(0.28); opacity: 0.98; }
      100% { transform: translate(-50%, -50%) scale(2.65); opacity: 0; }
    }
    @keyframes mlabGeminiAuraBreathe {
      0%, 100% { transform: scale(0.86); opacity: 0.36; }
      45% { transform: scale(1.24); opacity: 0.86; }
      75% { transform: scale(0.98); opacity: 0.52; }
    }
    @keyframes mlabCellSheen {
      0%, 72% { transform: translate3d(-165%, 0, 0) skewX(-24deg); opacity: 0; }
      80% { opacity: 0.72; }
      94% { opacity: 0.55; }
      100% { transform: translate3d(245%, 0, 0) skewX(-24deg); opacity: 0; }
    }
    .mlab-ambient-glow,
    .mlab-spotlight,
    .mlab-burner-ring,
    .mlab-recess-legend,
    .mlab-cell-z,
    .mlab-cell-cur,
    .mlab-cell-bar,
    .mlab-slot-idx,
    .mlab-heat-chip-k { display: none; }
    .mlab-sparkle {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      flex-shrink: 0;
      cursor: pointer;
      background: radial-gradient(circle, rgba(168, 85, 247, 0.24) 0%, rgba(139, 92, 246, 0.10) 56%, transparent 100%);
      transition: opacity 100ms ease, background 260ms ease;
    }
    .mlab-sparkle::before {
      content: "";
      position: absolute;
      inset: -3px;
      border-radius: 50%;
      pointer-events: none;
      background: radial-gradient(circle, rgba(192, 132, 252, 0.42) 0%, rgba(139, 92, 246, 0.14) 54%, transparent 74%);
      opacity: 0.45;
      will-change: transform, opacity;
    }
    .mlab-sparkle.is-awaiting-landing {
      opacity: 0;
    }
    .mlab-sparkle.is-landed {
      background: radial-gradient(circle, rgba(168, 85, 247, 0.26) 0%, rgba(139, 92, 246, 0.12) 56%, transparent 100%);
    }
    .mlab-gemini-star {
      width: 22px;
      height: 22px;
      display: block;
      filter: drop-shadow(0 1px 4px rgba(88, 28, 135, 0.42)) drop-shadow(0 0 8px rgba(168, 85, 247, 0.68));
      will-change: transform, opacity;
    }
    .mlab-star-glint {
      position: absolute;
      right: -3px;
      top: -3px;
      width: 11px;
      height: 11px;
      pointer-events: none;
      opacity: 0;
      will-change: transform, opacity;
      background:
        radial-gradient(ellipse 50% 10% at 50% 50%, #ffffff 0%, #e9d5ff 52%, transparent 100%),
        radial-gradient(ellipse 10% 50% at 50% 50%, #ffffff 0%, #c084fc 52%, transparent 100%);
    }
    .mlab-star-landing-ring {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 52px;
      height: 52px;
      border-radius: 50%;
      border: 2.5px solid #a855f7;
      box-shadow:
        0 0 22px rgba(168, 85, 247, 0.94),
        0 0 34px rgba(192, 132, 252, 0.78),
        inset 0 0 12px rgba(250, 245, 255, 0.90);
      pointer-events: none;
      opacity: 0;
      transform: translate(-50%, -50%) scale(0.28);
      will-change: transform, opacity;
    }
    @media (prefers-reduced-motion: no-preference) {
      .mlab-sparkle:not(.is-awaiting-landing):not(.is-landed) .mlab-gemini-star {
        animation: mlabGeminiStarTwinkle 1.9s ease-in-out infinite;
      }
      .mlab-sparkle:not(.is-awaiting-landing):not(.is-landed) .mlab-star-glint {
        animation: mlabGeminiGlintPulse 1.9s ease-in-out infinite;
      }
      .mlab-sparkle:not(.is-awaiting-landing)::before {
        animation: mlabGeminiAuraBreathe 1.9s ease-in-out infinite;
      }
      .mlab-sparkle.is-landed .mlab-gemini-star {
        animation:
          mlabGeminiStarLand 520ms cubic-bezier(0.22, 1.38, 0.36, 1) forwards,
          mlabGeminiStarTwinkle 1.9s ease-in-out 520ms infinite;
        animation-timing-function:
          linear(0, 0.36 12%, 1.12 34%, 0.95 56%, 1.03 76%, 1),
          ease-in-out;
      }
      .mlab-sparkle.is-landed .mlab-star-glint {
        animation: mlabGeminiGlintPulse 1.9s ease-in-out 460ms infinite;
      }
      .mlab-sparkle.is-landed .mlab-star-landing-ring,
      .mlab-sparkle.is-pulse-ring .mlab-star-landing-ring {
        animation: mlabGeminiLandingRing 620ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
    }
    .mlab-panel.is-star-landed {
      border-color: rgba(168, 85, 247, 0.76);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${isDark ? '0.24' : '0.98'}),
        0 0 0 1.5px rgba(168, 85, 247, 0.48),
        0 20px 52px -12px rgba(15, 23, 42, ${isDark ? '0.78' : '0.22'}),
        0 0 48px rgba(147, 51, 234, ${isDark ? '0.52' : '0.34'});
    }
    .mlab-cur-pill {
      display: inline-flex; align-items: center; gap: 4.5px;
      padding: 2px 7px 2px 3px; border-radius: 7px;
      background: ${cardBg}; border: 1px solid ${borderSub};
      font-size: 10px; font-weight: 600; color: ${text};
      max-width: 210px; overflow: hidden;
    }
    .mlab-cur-sym {
      display: inline-grid; place-items: center;
      width: 17px; height: 17px; border-radius: 4.5px; flex-shrink: 0;
      background: rgba(20, 184, 166, 0.18); border: 1px solid #14b8a6;
      color: ${isDark ? '#5eead4' : '#0f766e'}; font-size: 9px; font-weight: 700;
    }
    .mlab-cur-sym.tone-coral { background: rgba(227,110,69,0.20); border-color: #e36e45; color: ${isDark ? '#ffedd5' : '#9a3412'}; }
    .mlab-cur-sym.tone-violet { background: rgba(168,85,247,0.20); border-color: #a855f7; color: ${isDark ? '#f3e8ff' : '#6b21a8'}; }
    .mlab-cur-sym.tone-sky { background: rgba(56,189,248,0.20); border-color: #38bdf8; color: ${isDark ? '#e0f2fe' : '#0369a1'}; }
    .mlab-cur-sym.tone-amber { background: rgba(245,158,11,0.20); border-color: #f59e0b; color: ${isDark ? '#fef3c7' : '#92400e'}; }
    .mlab-cur-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .mlab-stability-pill {
      font-size: 9px; font-weight: 600; padding: 1.5px 6px; border-radius: 999px;
      border: 1px solid ${borderSub}; background: ${cardBg}; color: ${muted}; white-space: nowrap;
    }
    .mlab-stability-pill.is-volatile { background: rgba(245,158,11,0.14); border-color: rgba(245,158,11,0.40); color: ${isDark ? '#fcd34d' : '#b45309'}; }
    .mlab-stability-pill.is-critical { background: rgba(244,63,94,0.16); border-color: rgba(244,63,94,0.48); color: ${isDark ? '#fda4af' : '#be123c'}; }
    .mlab-top-tip { font-size: 9px; color: ${dim}; white-space: nowrap; }
    .mlab-close-btn {
      display: inline-grid; place-items: center; width: 20px; height: 20px;
      border: 1px solid transparent; border-radius: 5px; background: transparent;
      color: ${muted}; font-size: 12px; cursor: pointer; padding: 0;
    }
    .mlab-close-btn:hover { background: ${cellHover}; color: ${text}; border-color: ${borderSub}; }

    /* 紧凑 18 列周期表（overflow: visible + 留白防止四周边缘元素 hover 放大或发光时被裁切） */
    .mlab-table-wrap { overflow: visible; padding: 3px 2px 2px; }
    .mlab-grid { display: grid; grid-template-columns: repeat(18, minmax(0, 1fr)); gap: 2.5px; }
    .mlab-f-grid { margin-top: 5.5px; }
    .mlab-recess {
      grid-column: 3 / 13; grid-row: 1 / 4;
      display: flex; flex-direction: column; justify-content: center;
      padding: 1px 6px 1px 8px; pointer-events: none; overflow: hidden;
    }
    .mlab-recess-idle { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .mlab-recess-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-width: 0; }
    .mlab-recess-brand { font-size: 15px; font-weight: 700; letter-spacing: -0.02em; color: ${text}; }
    .mlab-recess-heat-chip {
      font-size: 8.5px; font-weight: 650; padding: 1px 6px; border-radius: 999px;
      border: 1px solid ${borderSub}; background: ${cardBg}; color: ${muted}; white-space: nowrap; flex-shrink: 0;
    }
    .mlab-recess-heat-chip[data-heat="xhigh"] { border-color: rgba(168,85,247,0.45); color: ${isDark ? '#e9d5ff' : '#6d28d9'}; }
    .mlab-recess-sub { font-size: 9.5px; color: ${muted}; margin-top: 1px; line-height: 1.3; }
    .mlab-bio-card {
      display: flex; align-items: center; gap: 7px; padding: 4.5px 7px;
      border-radius: 8.5px; background: ${cardBg}; border: 1px solid ${border};
    }
    .mlab-bio-badge {
      width: 32px; height: 32px; border-radius: 7px;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      flex-shrink: 0; border: 1.5px solid ${border}; background: ${cellBg}; color: ${text};
    }
    .mlab-bio-badge.tone-mint { background: rgba(20,184,166,0.18); border-color: #14b8a6; }
    .mlab-bio-badge.tone-sky { background: rgba(56,189,248,0.18); border-color: #38bdf8; }
    .mlab-bio-badge.tone-violet { background: rgba(168,85,247,0.20); border-color: #a855f7; }
    .mlab-bio-badge.tone-coral { background: rgba(227,110,69,0.20); border-color: #e36e45; }
    .mlab-bio-badge.tone-amber { background: rgba(245,158,11,0.18); border-color: #f59e0b; }
    .mlab-bio-badge.tone-radio { background: rgba(200,201,70,0.20); border-color: #c8c946; }
    .mlab-bio-z { font-size: 7.5px; opacity: 0.72; line-height: 1; }
    .mlab-bio-sym { font-size: 12px; font-weight: 700; line-height: 1.1; }
    .mlab-bio-body { min-width: 0; flex: 1; }
    .mlab-bio-head { display: flex; align-items: baseline; gap: 4px; font-size: 10.5px; color: ${text}; }
    .mlab-bio-en { font-size: 9px; color: ${muted}; }
    .mlab-bio-tag { font-size: 8.5px; padding: 0.5px 4.5px; border-radius: 99px; background: ${segBg}; color: ${muted}; }
    .mlab-bio-mass { font-size: 8.5px; color: ${dim}; margin-left: auto; font-variant-numeric: tabular-nums; }
    .mlab-bio-intro {
      font-size: 9px; color: ${muted}; margin-top: 1.5px; line-height: 1.25;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }
    .mlab-bio-quota { font-size: 9px; font-weight: 600; color: ${isDark ? '#5eead4' : '#0f766e'}; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mlab-bio-quota.is-cat { color: ${isDark ? '#fcd34d' : '#b45309'}; }

    /* 中央凹槽：醒目切换进度仪表卡 */
    @keyframes mlabStripeMove {
      from { background-position: 0 0; }
      to { background-position: 28px 0; }
    }
    @keyframes mlabHudPulse {
      0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--sw-color, #8b5cf6) 45%, transparent); }
      50% { box-shadow: 0 0 0 5px color-mix(in srgb, var(--sw-color, #8b5cf6) 0%, transparent); }
    }
    .mlab-switch-hud {
      display: flex; align-items: center; gap: 9px;
      padding: 6.5px 10px; border-radius: 9.5px;
      background: ${hudBg};
      border: 1px solid color-mix(in srgb, var(--sw-color, #8b5cf6) 48%, ${border});
      box-shadow: 0 8px 22px rgba(15, 23, 42, ${isDark ? '0.42' : '0.10'}), 0 0 16px color-mix(in srgb, var(--sw-color, #8b5cf6) 18%, transparent);
    }
    .mlab-switch-hud.is-done {
      border-color: rgba(16, 185, 129, 0.65);
      box-shadow: 0 8px 22px rgba(16, 185, 129, 0.18);
    }
    .mlab-hud-badge {
      width: 34px; height: 34px; border-radius: 8px; flex-shrink: 0;
      display: grid; place-items: center; font-size: 13px; font-weight: 800;
      border: 1.5px solid var(--sw-color, #8b5cf6);
      background: color-mix(in srgb, var(--sw-color, #8b5cf6) 18%, ${cellBg});
      color: ${text};
      animation: mlabHudPulse 1.1s ease-in-out infinite;
    }
    .mlab-switch-hud.is-done .mlab-hud-badge {
      border-color: #10b981;
      background: rgba(16, 185, 129, 0.20);
      color: ${isDark ? '#6ee7b7' : '#047857'};
      animation: none;
    }
    .mlab-hud-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
    .mlab-hud-top { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
    .mlab-hud-name {
      font-size: 11px; font-weight: 700; color: ${text};
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .mlab-hud-stage {
      font-size: 9.5px; font-weight: 600;
      color: ${isDark ? '#cbd5e1' : '#475569'};
      white-space: nowrap; flex-shrink: 0;
    }
    .mlab-switch-hud.is-done .mlab-hud-stage { color: ${isDark ? '#34d399' : '#059669'}; }
    .mlab-hud-pct {
      margin-left: auto; font-size: 12px; font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: ${isDark ? '#f8fafc' : '#0f172a'};
      min-width: 34px; text-align: right; flex-shrink: 0;
    }
    .mlab-hud-track {
      position: relative; width: 100%; height: 8px; border-radius: 999px;
      background: ${isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.10)'};
      overflow: hidden;
    }
    .mlab-hud-fill {
      position: relative; height: 100%; width: 0%; border-radius: 999px;
      background-image:
        repeating-linear-gradient(-55deg, rgba(255,255,255,0.24) 0 7px, transparent 7px 14px),
        linear-gradient(90deg, #38bdf8, var(--sw-color, #8b5cf6), var(--sw-accent, #ec4899));
      background-size: 28px 100%, 100% 100%;
      animation: mlabStripeMove 0.65s linear infinite;
      box-shadow: 0 0 12px color-mix(in srgb, var(--sw-color, #8b5cf6) 72%, transparent);
    }
    .mlab-hud-fill::after {
      content: ""; position: absolute; right: 0; top: 0; bottom: 0; width: 14px;
      background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.92));
      border-radius: 999px;
    }
    .mlab-switch-hud.is-done .mlab-hud-fill {
      background-image: linear-gradient(90deg, #10b981, #34d399);
      box-shadow: 0 0 12px rgba(16, 185, 129, 0.65);
      animation: none;
    }
    .mlab-range-marker { display: grid; place-items: center; font-size: 7px; color: ${dim}; }

    .mlab-cell {
      position: relative;
      appearance: none; aspect-ratio: 1; border-radius: 4.5px;
      border: 1px solid ${cellBorder}; background: ${cellBg}; color: ${text};
      font-size: 9px; font-weight: 550; padding: 0;
      display: grid; place-items: center; cursor: pointer;
      transition: transform 120ms ease, background 120ms ease, border-color 120ms ease, box-shadow 130ms ease;
    }
    .mlab-cell:hover { transform: translateY(-1.5px) scale(1.12); background: ${cellHover}; border-color: ${isDark ? 'rgba(255,255,255,0.28)' : 'rgba(99,102,241,0.45)'}; z-index: 2; }
    .mlab-cell.is-picked-flash { opacity: 0.22; transform: scale(0.90); }
    .mlab-cell.is-ripple-pulse { transform: scale(1.08); border-color: rgba(56,189,248,0.65); box-shadow: 0 0 8px rgba(56,189,248,0.34); }
    .mlab-cell.is-catalyst::after {
      content: ""; position: absolute; right: 2px; top: 2px; width: 3px; height: 3px;
      border-radius: 50%; background: ${isDark ? '#fbbf24' : '#d97706'}; opacity: 0.72;
    }
    .mlab-cell.is-featured { font-weight: 700; overflow: hidden; }
    .mlab-cell.is-featured::before {
      content: ""; position: absolute; inset: -3px; width: 58%;
      background: linear-gradient(90deg, transparent, rgba(255,255,255,0.48), transparent);
      transform: translate3d(-165%, 0, 0) skewX(-24deg); opacity: 0; pointer-events: none; z-index: 2;
    }
    .mlab-cell.is-featured.tone-mint { background: rgba(20,184,166,0.20); border-color: #14b8a6; color: ${isDark ? '#ccfbf1' : '#0f766e'}; box-shadow: 0 0 8px rgba(20,184,166,0.25); }
    .mlab-cell.is-featured.tone-sky { background: rgba(56,189,248,0.20); border-color: #38bdf8; color: ${isDark ? '#e0f2fe' : '#0369a1'}; box-shadow: 0 0 8px rgba(56,189,248,0.25); }
    .mlab-cell.is-featured.tone-violet { background: rgba(168,85,247,0.22); border-color: #a855f7; color: ${isDark ? '#f3e8ff' : '#6b21a8'}; box-shadow: 0 0 8px rgba(168,85,247,0.26); }
    .mlab-cell.is-featured.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; color: ${isDark ? '#ffedd5' : '#9a3412'}; box-shadow: 0 0 8px rgba(227,110,69,0.26); }
    .mlab-cell.is-featured.tone-amber { background: rgba(245,158,11,0.20); border-color: #f59e0b; color: ${isDark ? '#fef3c7' : '#92400e'}; box-shadow: 0 0 8px rgba(245,158,11,0.24); }
    .mlab-cell.is-current-model { box-shadow: 0 0 0 1.5px rgba(168, 85, 247, 0.72), 0 0 10px rgba(168, 85, 247, 0.36); }
    .mlab-cell.is-in-slot { box-shadow: 0 0 0 1.5px rgba(56, 189, 248, 0.80); }
    @media (prefers-reduced-motion: no-preference) {
      .mlab-panel:not([data-fx-paused="true"]) .mlab-cell.is-featured::before {
        animation: mlabCellSheen 5.8s cubic-bezier(0.25, 0.1, 0.25, 1) var(--cell-phase, 0s) infinite;
      }
    }

    /* 底部紧凑控制台（烧瓶 / 两行规整工作区 / 主操作按钮三段垂直居中对称） */
    .mlab-console { display: flex; align-items: center; gap: 12px; margin-top: 8px; padding-top: 9px; border-top: 1px solid ${borderSub}; }
    .mlab-flask-slot {
      position: relative; width: 62px; height: 70px; flex-shrink: 0;
      translate: 0 0; rotate: 0deg; scale: 1;
      transition: scale 300ms cubic-bezier(0.22, 1, 0.36, 1), translate 300ms cubic-bezier(0.22, 1, 0.36, 1), filter 300ms ease;
      transform-origin: center bottom;
    }
    .mlab-flask-slot:hover { scale: 1.12; }
    .mlab-panel.is-switching .mlab-flask-slot,
    .mlab-panel[data-stability="volatile"] .mlab-flask-slot,
    .mlab-panel[data-stability="chaos"] .mlab-flask-slot { scale: 1.24; translate: 0 -4px; filter: drop-shadow(0 0 16px rgba(139, 92, 246, 0.45)); }
    .mlab-panel.is-detonating .mlab-flask-slot.is-detonating {
      z-index: 15;
      transform-origin: 42% 84%;
      scale: 1.52;
      translate: 6px -12px;
      transition: scale 440ms cubic-bezier(0.22, 1.4, 0.36, 1), translate 440ms cubic-bezier(0.22, 1.4, 0.36, 1), filter 260ms ease;
      transition-timing-function:
        linear(0, 0.08 4%, 0.34 11%, 0.78 20%, 1.09 30%, 1.18 37%, 1.15 44%, 1.03 55%, 0.96 64%, 0.98 73%, 1.02 83%, 1.005 92%, 1),
        linear(0, 0.08 4%, 0.34 11%, 0.78 20%, 1.09 30%, 1.18 37%, 1.15 44%, 1.03 55%, 0.96 64%, 0.98 73%, 1.02 83%, 1.005 92%, 1),
        ease;
      filter: drop-shadow(0 0 18px rgba(239, 68, 68, 0.85)) drop-shadow(0 0 34px rgba(250, 204, 21, 0.55));
    }
    .mlab-flask-mount {
      position: relative; z-index: 1; width: 100%; height: 100%;
      translate: 0 0; rotate: 0deg; scale: 1;
      transform-origin: 50% 78%;
    }
    .mlab-flask-slot.is-detonating .mlab-flask-mount {
      animation: mlabFlaskDetonateShake 840ms linear forwards;
    }
    .flask-svg { width: 100%; height: 100%; overflow: visible; }
    .flask-outline { stroke: ${isDark ? '#7a7e87' : '#94a3b8'}; }
    .mlab-burner-glow { position: absolute; left: 8px; right: 8px; bottom: -2px; height: 12px; border-radius: 50%; filter: blur(6px); opacity: 0; scale: 1; transition: opacity 200ms ease, scale 220ms ease; pointer-events: none; }
    .mlab-flask-slot[data-heat="medium"] .mlab-burner-glow { opacity: 0.45; background: radial-gradient(circle, rgba(244,200,106,0.82), transparent 72%); }
    .mlab-flask-slot[data-heat="high"] .mlab-burner-glow { opacity: 0.65; background: radial-gradient(circle, rgba(59,130,246,0.78), transparent 72%); }
    .mlab-flask-slot[data-heat="xhigh"] .mlab-burner-glow { opacity: 0.78; background: radial-gradient(circle, rgba(168,85,247,0.85), rgba(236,72,153,0.42), transparent 74%); }
    .mlab-flask-slot.is-detonating .mlab-burner-glow { opacity: 1; scale: 1.35; background: radial-gradient(circle, rgba(250, 204, 21, 0.98), rgba(239, 68, 68, 0.82), transparent 72%); }

    .mlab-controls { --mlab-pair-w: 229px; flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 7px; }
    .mlab-slots-line { display: flex; align-items: center; gap: 10px; min-width: 0; min-height: 26px; }
    .mlab-slots-row {
      box-sizing: border-box;
      width: var(--mlab-pair-w);
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 5px;
      flex-shrink: 0;
    }
    .mlab-slot {
      box-sizing: border-box;
      width: 100%; height: 26px; border-radius: 6.5px;
      border: 1px dashed ${border}; background: ${cardBg};
      display: grid; place-items: center; font-size: 10px; font-weight: 700; color: ${text};
    }
    .mlab-slot.is-filled { border-style: solid; cursor: pointer; transition: transform 180ms ease, box-shadow 180ms ease; }
    .mlab-slot.is-channeling {
      transform: translateY(-2px) scale(1.09);
      box-shadow: 0 0 12px var(--sw-color, #8b5cf6), inset 0 0 8px rgba(255, 255, 255, 0.25);
    }
    .mlab-slot.tone-neutral { background: ${cellHover}; border-color: ${border}; }
    .mlab-slot.tone-mint { background: rgba(20,184,166,0.22); border-color: #14b8a6; }
    .mlab-slot.tone-sky { background: rgba(56,189,248,0.22); border-color: #38bdf8; }
    .mlab-slot.tone-violet { background: rgba(168,85,247,0.24); border-color: #a855f7; }
    .mlab-slot.tone-coral { background: rgba(227,110,69,0.24); border-color: #e36e45; }
    .mlab-slot.tone-amber { background: rgba(245,158,11,0.22); border-color: #f59e0b; }
    .mlab-slot.tone-radio { background: rgba(200,201,70,0.24); border-color: #c8c946; }

    .mlab-target-preview {
      flex: 1; min-width: 0; display: flex; align-items: center; gap: 4px;
      font-size: 10px; color: ${muted}; overflow: hidden;
    }
    .mlab-target-preview strong {
      color: ${text}; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .mlab-prev-arrow { color: ${isDark ? '#5eead4' : '#0f766e'}; font-weight: 700; flex-shrink: 0; }
    .mlab-prev-warn { color: ${isDark ? '#fda4af' : '#be123c'}; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mlab-mini-prog { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
    .mlab-mini-prog-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 9.5px; }
    .mlab-mini-prog-lbl { color: ${text}; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .mlab-mini-prog-pct { color: var(--sw-color, #6366f1); font-weight: 800; font-variant-numeric: tabular-nums; flex-shrink: 0; }
    .mlab-mini-prog-track {
      width: 100%; height: 4.5px; border-radius: 999px;
      background: ${isDark ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.10)'}; overflow: hidden;
    }
    .mlab-mini-prog-fill {
      height: 100%; width: 0%; border-radius: 999px;
      background: linear-gradient(90deg, #38bdf8, var(--sw-color, #8b5cf6), var(--sw-accent, #ec4899));
      box-shadow: 0 0 8px color-mix(in srgb, var(--sw-color, #8b5cf6) 65%, transparent);
    }
    .mlab-panel.is-switch-done .mlab-mini-prog-fill {
      background: linear-gradient(90deg, #10b981, #34d399);
      box-shadow: 0 0 8px rgba(16, 185, 129, 0.65);
    }
    .mlab-panel.is-switch-done .mlab-mini-prog-pct { color: #10b981; }

    .mlab-heat-row {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: nowrap;
      min-width: 0;
    }

    /* 单行加宽 Codex 思考等级条 + 舒缓四档递增加速星云流光特效（高对比节点圆点 + 宽大点击热区） */
    @keyframes codexAuroraDrift {
      0% { transform: translate3d(-44%, 0, 0) scale(1); }
      50% { transform: translate3d(0%, 0, 0) scale(1.06); }
      100% { transform: translate3d(-44%, 0, 0) scale(1); }
    }
    @keyframes codexStreamFlow {
      0% { transform: translate3d(-50%, 0, 0); }
      100% { transform: translate3d(0%, 0, 0); }
    }
    @keyframes codexSheenSweep {
      0% { transform: translate3d(-140%, 0, 0) skewX(-24deg); opacity: 0; }
      20% { opacity: 0.78; }
      78% { opacity: 0.68; }
      100% { transform: translate3d(320%, 0, 0) skewX(-24deg); opacity: 0; }
    }
    @keyframes codexStarDrift {
      0% {
        transform: translate3d(calc(var(--sx, 12px) * -0.55), calc(var(--sy, -1.2px) * -0.5), 0) scale(0.55);
        opacity: 0.14;
      }
      35% {
        transform: translate3d(calc(var(--sx, 12px) * 0.15), var(--sy, -1.2px), 0) scale(1.22);
        opacity: 0.96;
      }
      72% {
        transform: translate3d(calc(var(--sx, 12px) * 0.72), calc(var(--sy, -1.2px) * -0.4), 0) scale(0.92);
        opacity: 0.76;
      }
      100% {
        transform: translate3d(var(--sx, 12px), calc(var(--sy, -1.2px) * 0.6), 0) scale(0.50);
        opacity: 0.12;
      }
    }
    @keyframes codexAuraPulse {
      0%, 100% { opacity: 0.22; transform: scale(0.98, 0.90); }
      50% { opacity: 0.58; transform: scale(1.02, 1.12); }
    }
    @keyframes codexBoltPulse {
      0%, 100% { opacity: 0.78; transform: scale(0.96); }
      50% { opacity: 1; transform: scale(1.12); }
    }
    @keyframes codexThumbPulse {
      0%, 100% { transform: translate(-50%, -50%) scale(1); }
      50% { transform: translate(-50%, -50%) scale(1.05); }
    }

    .mlab-effort-deck {
      --star-speed: 1.85;
      box-sizing: border-box;
      position: relative;
      flex: 0 0 var(--mlab-pair-w);
      width: var(--mlab-pair-w);
      display: flex;
      align-items: center;
      gap: 7px;
      height: 32px;
      padding: 0 9px 0 8px;
      border-radius: 9px;
      background: ${isDark ? 'rgba(255, 255, 255, 0.035)' : 'rgba(15, 23, 42, 0.032)'};
      border: 1px solid ${borderSub};
      transition: border-color 220ms ease, background 220ms ease;
    }
    .mlab-effort-deck[data-heat="low"] { --star-speed: 2.6; }
    .mlab-effort-deck[data-heat="medium"] { --star-speed: 1.85; }
    .mlab-effort-deck[data-heat="high"] {
      --star-speed: 1.3;
      border-color: ${isDark ? 'rgba(96, 165, 250, 0.24)' : 'rgba(37, 99, 235, 0.16)'};
    }
    .mlab-effort-deck[data-heat="xhigh"] {
      --star-speed: 0.92;
      border-color: ${isDark ? 'rgba(167, 139, 250, 0.28)' : 'rgba(124, 58, 237, 0.18)'};
    }

    .mlab-effort-bolt {
      display: inline-grid;
      place-items: center;
      width: 14px;
      height: 14px;
      flex-shrink: 0;
      color: ${muted};
      transition: color 200ms ease;
    }
    .mlab-effort-bolt svg { width: 12px; height: 12px; }
    .mlab-effort-deck[data-heat="low"] .mlab-effort-bolt { color: ${isDark ? '#38bdf8' : '#0284c7'}; }
    .mlab-effort-deck[data-heat="medium"] .mlab-effort-bolt { color: ${isDark ? '#60a5fa' : '#2563eb'}; }
    .mlab-effort-deck[data-heat="high"] .mlab-effort-bolt { color: ${isDark ? '#60a5fa' : '#1d6ef2'}; }
    .mlab-effort-deck[data-heat="xhigh"] .mlab-effort-bolt { color: ${isDark ? '#c084fc' : '#7c3aed'}; }

    .mlab-effort-name {
      appearance: none;
      border: 0;
      background: transparent;
      padding: 2px 3px;
      min-width: 38px;
      text-align: center;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: -0.01em;
      line-height: 1.1;
      color: ${isDark ? '#60a5fa' : '#2563eb'};
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
      transition: color 180ms ease, opacity 140ms ease;
    }
    .mlab-effort-name:hover { opacity: 0.80; }
    .mlab-effort-deck[data-heat="low"] .mlab-effort-name { color: ${isDark ? '#7dd3fc' : '#0284c7'}; }
    .mlab-effort-deck[data-heat="medium"] .mlab-effort-name { color: ${isDark ? '#60a5fa' : '#2563eb'}; }
    .mlab-effort-deck[data-heat="high"] .mlab-effort-name { color: ${isDark ? '#60a5fa' : '#1a6ce7'}; }
    .mlab-effort-deck[data-heat="xhigh"] .mlab-effort-name {
      background: linear-gradient(90deg, ${isDark ? '#818cf8, #c084fc, #f472b6' : '#4338ca, #7c3aed, #a855f7'});
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }
    .mlab-effort-name.is-fallback {
      background: none !important;
      color: ${isDark ? '#fbbf24' : '#b45309'} !important;
      font-size: 9.5px;
    }

    .mlab-codex-slider {
      --track-h: 14px;
      --thumb-size: 18px;
      --slider-ratio: 0.3333;
      --effort-accent: #2563eb;
      position: relative;
      flex: 1 1 auto;
      min-width: 0;
      height: 28px;
      display: flex;
      align-items: center;
      user-select: none;
    }
    .mlab-codex-slider.is-kb-focus .mlab-codex-track {
      box-shadow: 0 0 0 2px var(--effort-accent, #2563eb);
    }
    .mlab-codex-slider[data-heat="low"] { --effort-accent: #0ea5e9; }
    .mlab-codex-slider[data-heat="medium"] { --effort-accent: #2563eb; }
    .mlab-codex-slider[data-heat="high"] { --effort-accent: #1d6ef2; }
    .mlab-codex-slider[data-heat="xhigh"] { --effort-accent: #8b5cf6; }

    .mlab-codex-aura {
      position: absolute;
      left: 1px;
      right: 1px;
      top: 2px;
      bottom: 2px;
      border-radius: 999px;
      pointer-events: none;
      filter: blur(5px);
      opacity: 0.24;
      background: linear-gradient(90deg, rgba(56, 189, 248, 0.50), rgba(37, 99, 235, 0.44));
      transition: background 220ms ease, opacity 220ms ease;
    }
    .mlab-codex-slider[data-heat="low"] .mlab-codex-aura {
      background: linear-gradient(90deg, rgba(14, 165, 233, 0.45), rgba(56, 189, 248, 0.28));
      opacity: 0.22;
    }
    .mlab-codex-slider[data-heat="high"] .mlab-codex-aura {
      background: linear-gradient(90deg, rgba(29, 78, 216, 0.62), rgba(59, 130, 246, 0.56));
      opacity: 0.44;
    }
    .mlab-codex-slider[data-heat="xhigh"] .mlab-codex-aura {
      background: linear-gradient(90deg, rgba(37, 99, 235, 0.72), rgba(124, 58, 237, 0.82), rgba(236, 72, 153, 0.66));
      opacity: 0.64;
    }

    .mlab-codex-track {
      position: relative;
      width: 100%;
      height: var(--track-h);
      border-radius: 999px;
      background: ${trackBg};
      box-shadow: inset 0 1px 1.5px rgba(15, 23, 42, ${isDark ? '0.46' : '0.11'});
      pointer-events: none;
    }
    .mlab-codex-fill {
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: calc(var(--thumb-size) + (100% - var(--thumb-size)) * var(--slider-ratio));
      border-radius: 999px;
      overflow: hidden;
      background: linear-gradient(90deg, #1d4ed8 0%, #2563eb 54%, #38bdf8 100%);
      transition: width 220ms cubic-bezier(0.22, 1, 0.36, 1), background 220ms ease;
    }
    .mlab-codex-slider[data-heat="low"] .mlab-codex-fill {
      background: linear-gradient(90deg, #0284c7 0%, #0ea5e9 55%, #38bdf8 100%);
    }
    .mlab-codex-slider[data-heat="medium"] .mlab-codex-fill {
      background: linear-gradient(90deg, #1d4ed8 0%, #2563eb 52%, #3b82f6 100%);
    }
    .mlab-codex-slider[data-heat="high"] .mlab-codex-fill {
      background: linear-gradient(90deg, #1d4ed8 0%, #2563eb 42%, #3b82f6 76%, #60a5fa 100%);
    }
    .mlab-codex-slider[data-heat="xhigh"] .mlab-codex-fill {
      background: linear-gradient(90deg, #1d4ed8 0%, #4338ca 24%, #7c3aed 54%, #a855f7 80%, #c084fc 100%);
    }

    .mlab-codex-aurora {
      position: absolute;
      inset: 0;
      width: 210%;
      background: linear-gradient(90deg, rgba(125, 211, 252, 0.12) 0%, rgba(125, 211, 252, 0.46) 28%, rgba(56, 189, 248, 0.16) 52%, rgba(196, 181, 253, 0.46) 76%, rgba(125, 211, 252, 0.12) 100%);
      opacity: 0.54;
      will-change: transform;
    }
    .mlab-codex-slider[data-heat="high"] .mlab-codex-aurora {
      background: linear-gradient(90deg, rgba(96, 165, 250, 0.14) 0%, rgba(147, 197, 253, 0.58) 32%, rgba(59, 130, 246, 0.18) 58%, rgba(125, 211, 252, 0.56) 84%, rgba(96, 165, 250, 0.14) 100%);
      opacity: 0.76;
    }
    .mlab-codex-slider[data-heat="xhigh"] .mlab-codex-aurora {
      background: linear-gradient(90deg, rgba(59, 130, 246, 0.22) 0%, rgba(192, 132, 252, 0.68) 26%, rgba(244, 114, 182, 0.54) 52%, rgba(96, 165, 250, 0.62) 76%, rgba(192, 132, 252, 0.22) 100%);
      opacity: 0.96;
    }

    /* 柔和斜向能量流纹（随思考等级提升平缓提速） */
    .mlab-codex-stream {
      position: absolute;
      inset: 0;
      width: 200%;
      background: repeating-linear-gradient(
        -58deg,
        rgba(255, 255, 255, 0) 0 10px,
        rgba(255, 255, 255, 0.20) 10px 14px,
        rgba(255, 255, 255, 0) 14px 24px
      );
      opacity: 0.14;
      will-change: transform;
    }
    .mlab-codex-slider[data-heat="medium"] .mlab-codex-stream { opacity: 0.22; }
    .mlab-codex-slider[data-heat="high"] .mlab-codex-stream { opacity: 0.32; }
    .mlab-codex-slider[data-heat="xhigh"] .mlab-codex-stream {
      background: repeating-linear-gradient(
        -58deg,
        rgba(255, 255, 255, 0) 0 8px,
        rgba(255, 255, 255, 0.24) 8px 12px,
        rgba(244, 114, 182, 0.20) 12px 16px,
        rgba(255, 255, 255, 0) 16px 24px
      );
      opacity: 0.44;
    }

    .mlab-codex-flow {
      position: absolute;
      top: -1px;
      bottom: -1px;
      left: 0;
      width: 36%;
      background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.56), transparent);
      opacity: 0;
      will-change: transform, opacity;
    }
    .mlab-codex-flow-b {
      width: 24%;
      background: linear-gradient(90deg, transparent, rgba(224, 242, 254, 0.62), transparent);
    }

    .mlab-codex-stars {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }
    .mlab-codex-star {
      position: absolute;
      border-radius: 50%;
      background: #ffffff;
      box-shadow: 0 0 4px rgba(255, 255, 255, 0.95), 0 0 7px rgba(196, 181, 253, 0.82);
      opacity: 0.28;
      will-change: transform, opacity;
    }
    .mlab-codex-star.is-bright {
      box-shadow: 0 0 6px #ffffff, 0 0 11px rgba(216, 180, 254, 0.98);
    }
    .mlab-codex-slider[data-heat="low"] .mlab-codex-star:nth-child(n+5) { display: none; }
    .mlab-codex-slider[data-heat="low"] .mlab-codex-star { opacity: 0.48; }
    .mlab-codex-slider[data-heat="medium"] .mlab-codex-star:nth-child(n+9) { display: none; }
    .mlab-codex-slider[data-heat="medium"] .mlab-codex-star { opacity: 0.66; }
    .mlab-codex-slider[data-heat="high"] .mlab-codex-star:nth-child(n+13) { display: none; }
    .mlab-codex-slider[data-heat="high"] .mlab-codex-star { opacity: 0.84; }
    .mlab-codex-slider[data-heat="xhigh"] .mlab-codex-star { opacity: 1; }

    .mlab-codex-dots {
      position: absolute;
      inset: 0;
      z-index: 2;
      pointer-events: none;
    }
    .mlab-codex-dot {
      position: absolute;
      top: 50%;
      left: calc(var(--thumb-size) / 2 + (100% - var(--thumb-size)) * var(--stop-ratio));
      width: 5.5px;
      height: 5.5px;
      border-radius: 50%;
      transform: translate(-50%, -50%);
      background: ${isDark ? 'rgba(203, 213, 225, 0.62)' : 'rgba(100, 116, 139, 0.62)'};
      box-shadow: 0 0 0 1.5px ${isDark ? 'rgba(15, 23, 42, 0.42)' : 'rgba(255, 255, 255, 0.78)'};
      transition: background 160ms ease, opacity 160ms ease, transform 160ms ease, box-shadow 160ms ease;
    }
    .mlab-codex-slider:hover .mlab-codex-dot:not(.is-active) {
      transform: translate(-50%, -50%) scale(1.16);
    }
    .mlab-codex-dot.is-passed {
      background: rgba(255, 255, 255, 0.94);
      box-shadow: 0 0 0 1.5px rgba(15, 23, 42, 0.22), 0 0 6px rgba(255, 255, 255, 0.52);
    }
    .mlab-codex-slider[data-heat="xhigh"] .mlab-codex-dot.is-passed {
      background: rgba(255, 255, 255, 0.92);
      box-shadow: 0 0 0 1.5px rgba(49, 16, 94, 0.34), 0 0 6px rgba(255, 255, 255, 0.55);
    }
    .mlab-codex-dot.is-dim {
      background: transparent;
      border: 1.2px dashed ${isDark ? 'rgba(148, 163, 184, 0.52)' : 'rgba(100, 116, 139, 0.52)'};
      box-shadow: none;
    }
    .mlab-codex-dot.is-active { opacity: 0; }

    .mlab-codex-thumb {
      position: absolute;
      top: 50%;
      left: calc(var(--thumb-size) / 2 + (100% - var(--thumb-size)) * var(--slider-ratio));
      width: var(--thumb-size);
      height: var(--thumb-size);
      border-radius: 50%;
      background: #ffffff;
      z-index: 3;
      transform: translate(-50%, -50%) scale(1);
      box-shadow:
        0 1.5px 4px rgba(15, 23, 42, ${isDark ? '0.45' : '0.22'}),
        0 0 0 1px rgba(15, 23, 42, 0.08);
      transition: left 200ms cubic-bezier(0.22, 1, 0.36, 1), transform 160ms ease, box-shadow 200ms ease;
    }
    .mlab-codex-slider[data-heat="low"] .mlab-codex-thumb {
      box-shadow: 0 1.5px 5px rgba(14, 165, 233, 0.40), 0 0 8px rgba(56, 189, 248, 0.36), 0 0 0 1px rgba(255, 255, 255, 0.94);
    }
    .mlab-codex-slider[data-heat="high"] .mlab-codex-thumb {
      box-shadow: 0 1.5px 6px rgba(37, 99, 235, 0.46), 0 0 10px rgba(59, 130, 246, 0.38), 0 0 0 1px rgba(255, 255, 255, 0.94);
    }
    .mlab-codex-slider[data-heat="xhigh"] .mlab-codex-thumb {
      box-shadow: 0 1.5px 8px rgba(139, 92, 246, 0.64), 0 0 14px rgba(192, 132, 252, 0.56), 0 0 0 1.2px rgba(255, 255, 255, 0.98);
    }
    .mlab-codex-slider:hover .mlab-codex-thumb {
      transform: translate(-50%, -50%) scale(1.08);
    }
    .mlab-codex-thumb-ring {
      position: absolute;
      inset: 2.5px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 30%, rgba(255, 255, 255, 1), rgba(241, 245, 249, 0.72));
    }

    /* 原生 <input type="range"> 透明叠层（宽大 28px 点击热区 + WebKit/Firefox 伪元素独立分块） */
    .mlab-effort-range {
      --attr-min: 0;
      --attr-max: 3;
      --control-value: 1;
      --slider-progress: calc((var(--control-value) - var(--attr-min)) / (var(--attr-max) - var(--attr-min)) * 100%);
      position: absolute;
      inset: 0;
      z-index: 4;
      appearance: none;
      -webkit-appearance: none;
      width: 100%;
      height: 100%;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: 999px;
      background: transparent;
      cursor: pointer;
    }
    .mlab-effort-range:focus,
    .mlab-effort-range:focus-visible {
      outline: none;
    }
    .mlab-effort-range::-webkit-slider-runnable-track {
      height: var(--track-h);
      border: 0;
      border-radius: 999px;
      background: transparent;
    }
    .mlab-effort-range::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: var(--thumb-size);
      height: var(--thumb-size);
      margin-block-start: calc((var(--track-h) - var(--thumb-size)) / 2);
      border: 0;
      border-radius: 50%;
      background: transparent;
    }
    .mlab-effort-range::-moz-range-track {
      height: var(--track-h);
      border: 0;
      border-radius: 999px;
      background: transparent;
    }
    .mlab-effort-range::-moz-range-thumb {
      width: var(--thumb-size);
      height: var(--thumb-size);
      border: 0;
      border-radius: 50%;
      background: transparent;
    }

    /* 舒缓四档递进加速动效（Low -> Medium -> High -> XHigh 优雅逐级提速） */
    @media (prefers-reduced-motion: no-preference) {
      .mlab-effort-deck[data-fx-paused="false"] .mlab-codex-aurora {
        animation: codexAuroraDrift 14s ease-in-out infinite;
      }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="medium"] .mlab-codex-aurora { animation-duration: 10s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="high"] .mlab-codex-aurora { animation-duration: 6.8s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="xhigh"] .mlab-codex-aurora { animation-duration: 4.5s; }

      .mlab-effort-deck[data-fx-paused="false"] .mlab-codex-stream {
        animation: codexStreamFlow 11s linear infinite;
      }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="medium"] .mlab-codex-stream { animation-duration: 7.5s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="high"] .mlab-codex-stream { animation-duration: 5.0s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="xhigh"] .mlab-codex-stream { animation-duration: 3.2s; }

      .mlab-effort-deck[data-fx-paused="false"] .mlab-codex-flow {
        animation: codexSheenSweep 10.5s cubic-bezier(0.25, 0.1, 0.25, 1) infinite;
      }
      .mlab-effort-deck[data-fx-paused="false"] .mlab-codex-flow-b {
        animation: codexSheenSweep 10.5s cubic-bezier(0.25, 0.1, 0.25, 1) -5.25s infinite;
      }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="medium"] .mlab-codex-flow { animation-duration: 7.2s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="medium"] .mlab-codex-flow-b { animation-duration: 7.2s; animation-delay: -3.6s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="high"] .mlab-codex-flow { animation-duration: 4.8s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="high"] .mlab-codex-flow-b { animation-duration: 4.8s; animation-delay: -2.4s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="xhigh"] .mlab-codex-flow { animation-duration: 3.1s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="xhigh"] .mlab-codex-flow-b { animation-duration: 3.1s; animation-delay: -1.55s; }

      .mlab-effort-deck[data-fx-paused="false"] .mlab-codex-star {
        animation: codexStarDrift calc(var(--st, 2.6s) * var(--star-speed, 1.85)) linear calc(var(--sd, 0s) * var(--star-speed, 1.85)) infinite;
      }

      .mlab-effort-deck[data-fx-paused="false"] .mlab-codex-aura {
        animation: codexAuraPulse 8.5s ease-in-out infinite;
      }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="medium"] .mlab-codex-aura { animation-duration: 6.2s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="high"] .mlab-codex-aura { animation-duration: 4.4s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="xhigh"] .mlab-codex-aura { animation-duration: 3.0s; }

      .mlab-effort-deck[data-fx-paused="false"] .mlab-codex-thumb {
        animation: codexThumbPulse 7.5s ease-in-out infinite;
      }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="medium"] .mlab-codex-thumb { animation-duration: 5.5s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="high"] .mlab-codex-thumb { animation-duration: 4.0s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="xhigh"] .mlab-codex-thumb { animation-duration: 2.8s; }

      .mlab-effort-deck[data-fx-paused="false"][data-heat="medium"] .mlab-effort-bolt {
        animation: codexBoltPulse 6.0s ease-in-out infinite;
      }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="high"] .mlab-effort-bolt {
        animation: codexBoltPulse 4.2s ease-in-out infinite;
      }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="xhigh"] .mlab-effort-bolt {
        animation: codexBoltPulse 2.8s ease-in-out infinite;
      }
    }

    .mlab-utility-group {
      margin-left: auto;
      display: inline-flex;
      align-items: center;
      gap: 2px;
      flex-shrink: 0;
    }
    .mlab-utility-sep {
      width: 1px;
      height: 10px;
      background: ${borderSub};
      margin: 0 1px;
    }
    .mlab-chaos-btn,
    .mlab-clear-btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      height: 22px;
      padding: 0 6px;
      border-radius: 6px;
      border: 0;
      background: transparent;
      color: ${dim};
      font-size: 10px;
      font-weight: 550;
      cursor: pointer;
      white-space: nowrap;
      transition: background 140ms ease, color 140ms ease;
    }
    .mlab-chaos-btn:hover {
      background: rgba(244, 63, 94, ${isDark ? '0.14' : '0.08'});
      color: ${isDark ? '#fda4af' : '#be123c'};
    }
    .mlab-clear-btn:hover {
      background: ${cellHover};
      color: ${text};
    }

    .mlab-action-col { margin-left: auto; flex-shrink: 0; display: flex; align-items: center; }
    .mlab-brew-btn {
      position: relative; overflow: hidden;
      border: none; border-radius: 9px; height: 32px; padding: 0 18px; min-width: 76px;
      font-size: 11px; font-weight: 650; cursor: pointer; transition: all 180ms ease; white-space: nowrap;
    }
    .mlab-brew-btn:hover { filter: brightness(1.06); transform: translateY(-0.5px); }
    .mlab-brew-btn:active { transform: scale(0.97); }
    .mlab-brew-btn[data-heat="low"] { background: linear-gradient(135deg, #0ea5e9, #38bdf8); color: #ffffff; box-shadow: 0 2px 10px rgba(14, 165, 233, 0.28); }
    .mlab-brew-btn[data-heat="medium"] { background: linear-gradient(135deg, #2563eb, #3b82f6); color: #ffffff; box-shadow: 0 2px 10px rgba(37, 99, 235, 0.28); }
    .mlab-brew-btn[data-heat="high"] { background: linear-gradient(135deg, #1d4ed8, #3b82f6); color: #ffffff; box-shadow: 0 3px 12px rgba(37, 99, 235, 0.34); }
    .mlab-brew-btn[data-heat="xhigh"] { background: linear-gradient(135deg, #4f46e5, #7c3aed, #c026d3); color: #ffffff; box-shadow: 0 3px 14px rgba(124, 58, 237, 0.36); }
    .mlab-brew-btn.is-progressing {
      min-width: 82px; padding: 6.5px 12px;
      background: ${isDark ? '#1e2230' : '#1e293b'} !important;
      border: 1px solid color-mix(in srgb, var(--sw-color, #8b5cf6) 55%, transparent);
      color: #ffffff !important;
      box-shadow: 0 0 16px color-mix(in srgb, var(--sw-color, #8b5cf6) 28%, transparent);
    }
    .mlab-brew-btn.is-progressing .mlab-brew-fill {
      position: absolute; left: 0; top: 0; bottom: 0; width: 0%;
      background: linear-gradient(90deg, #38bdf8, var(--sw-color, #8b5cf6), var(--sw-accent, #ec4899));
      opacity: ${isDark ? '0.92' : '0.88'};
      z-index: 0;
    }
    .mlab-brew-btn.is-progressing .mlab-brew-lbl {
      position: relative; z-index: 1; font-variant-numeric: tabular-nums;
      color: #ffffff; text-shadow: 0 1px 2px rgba(15, 23, 42, 0.45);
    }
    .mlab-brew-btn.is-done {
      border-color: rgba(16, 185, 129, 0.72) !important;
      box-shadow: 0 0 18px rgba(16, 185, 129, 0.42) !important;
    }
    .mlab-brew-btn.is-done .mlab-brew-fill {
      background: linear-gradient(90deg, #10b981, #34d399) !important;
      width: 100% !important;
    }
    .mlab-brew-btn.is-danger { background: linear-gradient(135deg, #f43f5e, #f97316) !important; color: #fff !important; }

    .mlab-birth-toast {
      position: absolute; top: 8px; right: 10px;
      display: flex; align-items: center; gap: 8px;
      background: ${panelBg}; border: 1px solid ${border};
      border-radius: 10px; padding: 7px 10px;
      box-shadow: 0 14px 36px rgba(15, 23, 42, ${isDark ? '0.68' : '0.18'});
      color: ${text}; opacity: 0; transform: translateY(-5px);
      transition: all 200ms ease; z-index: 20;
    }
    .mlab-birth-toast.is-visible { opacity: 1; transform: translateY(0); }
    .mlab-toast-badge { width: 28px; height: 28px; border-radius: 7px; display: grid; place-items: center; font-size: 11px; font-weight: 700; border: 1.5px solid transparent; }
    .mlab-toast-badge.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; }
    .mlab-toast-badge.tone-violet { background: rgba(168,85,247,0.22); border-color: #a855f7; }
    .mlab-toast-badge.tone-mint { background: rgba(20,184,166,0.20); border-color: #14b8a6; }
    .mlab-toast-badge.tone-sky { background: rgba(56,189,248,0.20); border-color: #38bdf8; }
    .mlab-toast-badge.tone-amber { background: rgba(245,158,11,0.20); border-color: #f59e0b; }
    .mlab-toast-name { font-size: 11px; font-weight: 650; }
    .mlab-toast-sub { font-size: 9.5px; color: ${muted}; }
    @media (prefers-reduced-motion: reduce) {
      .mlab-panel.is-overload-shake,
      .mlab-flask-slot.is-detonating .mlab-flask-mount { animation: none; }
      .mlab-panel.is-detonating .mlab-flask-slot.is-detonating { transition: none; }
    }
  `;
}

function buildCtxMenuShadowCss(isDark: boolean): string {
  const bg = isDark ? 'rgba(20, 22, 29, 0.96)' : 'rgba(255, 255, 255, 0.98)';
  const border = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(148, 163, 184, 0.28)';
  const text = isDark ? '#eceef2' : '#0f172a';
  return `
    *, *::before, *::after { box-sizing: border-box; }
    .menu {
      position: fixed; pointer-events: auto; min-width: 184px; padding: 5px; border-radius: 12px;
      background: ${bg}; border: 1px solid ${border};
      box-shadow: 0 18px 44px rgba(0, 0, 0, ${isDark ? '0.58' : '0.16'});
      color: ${text};
      font: 500 11.5px/1.35 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    }
    button {
      width: 100%; text-align: left; border: none; background: transparent; color: ${text};
      padding: 6.5px 9.5px; border-radius: 7.5px; cursor: pointer;
      display: flex; justify-content: space-between; font: inherit;
    }
    button:hover { background: rgba(20, 184, 166, 0.15); color: ${isDark ? '#5eead4' : '#0f766e'}; }
    hr { border: none; border-top: 1px solid ${border}; margin: 4px 0; }
  `;
}

function purgeAllLegacyNodes(): void {
  for (const id of LEGACY_IDS) {
    for (const el of document.querySelectorAll(`#${id}`)) {
      el.remove();
    }
  }
  for (const bar of document.querySelectorAll(`[${INLINE_BAR_ATTR}]`)) {
    bar.remove();
  }
  for (const badge of document.querySelectorAll(`[${TURN_STATS_BADGE_ATTR}]`)) {
    badge.remove();
  }
  for (const row of document.querySelectorAll(`[${TURN_STATS_ROW_ATTR}]`)) {
    row.removeAttribute(TURN_STATS_ROW_ATTR);
  }
  for (const wrap of document.querySelectorAll(`[${TURN_STATS_ROW_WRAP_ATTR}]`)) {
    wrap.removeAttribute(TURN_STATS_ROW_WRAP_ATTR);
  }
  for (const node of document.querySelectorAll(`[${HOME_STUDIO_NATIVE_HIDDEN_ATTR}]`)) {
    node.removeAttribute(HOME_STUDIO_NATIVE_HIDDEN_ATTR);
  }
  for (const node of document.querySelectorAll(`[${HOME_STUDIO_OVERLAY_RAISE_ATTR}]`)) {
    node.removeAttribute(HOME_STUDIO_OVERLAY_RAISE_ATTR);
  }
  for (const node of document.querySelectorAll('[data-agy-prism-turbo-turn]')) {
    node.removeAttribute('data-agy-prism-turbo-turn');
    if (node instanceof HTMLElement && node.style) {
      node.style.removeProperty('contain-intrinsic-block-size');
    }
  }
  for (const node of document.querySelectorAll('[data-agy-prism-turbo-folded]')) {
    node.removeAttribute('data-agy-prism-turbo-folded');
  }
  for (const node of document.querySelectorAll('[data-agy-prism-sidebar-badge], [data-agy-prism-sidebar-status-style]')) {
    node.remove();
  }
  for (const attr of [
    'data-agy-prism-sidebar-active',
    'data-agy-prism-sidebar-managed',
    'data-agy-prism-sidebar-state',
    'data-agy-prism-sidebar-compact',
    'data-agy-prism-locate-pulse',
    'data-agy-prism-native-time',
    'data-agy-prism-native-time-hidden',
    'data-agy-prism-native-unread-hidden'
  ]) {
    for (const node of document.querySelectorAll(`[${attr}]`)) {
      node.removeAttribute(attr);
    }
  }
  document.documentElement?.removeAttribute?.('data-agy-prism-low-spec');
  document.documentElement?.removeAttribute?.('data-agy-prism-fork-probing');
}

function isTopLevelFrame(): boolean {
  try {
    const topWin = (window as unknown as { top?: Window | null }).top;
    return !topWin || topWin === window;
  } catch {
    return false;
  }
}

function bootstrapLayer2(): void {
  const CFG = window.__AGY_PRISM_L2_CONFIG__ ?? window.__AGY_PRISM_L2_CFG__;
  // 读取后立即清除全局引导配置，防止同源页面脚本读取 docGen 伪造桥接调用
  delete window.__AGY_PRISM_L2_CONFIG__;
  delete window.__AGY_PRISM_L2_CFG__;
  if (!CFG || !isTopLevelFrame()) return;
  let activeThemeMode: PluginSettings['appearance']['theme'] = CFG.themeMode;
  let activeAccentPreset: PluginSettings['appearance']['accentPreset'] | undefined = CFG.accentPreset;
  const isCustomThemeOn = () => CFG.customThemeEnabled !== false;
  const isHostThemeApplied = () => isCustomThemeOn() && Boolean(CFG.flags.theme);
  let hostOverlayYielded = false;
  let lastHostPrimaryKey = '';
  const resolveEffectiveThemeMode = (): PrismThemeMode =>
    isCustomThemeOn() && !hostOverlayYielded ? activeThemeMode : 'host';
  const resolveEffectiveDark = (): boolean => resolveIsDark(resolveEffectiveThemeMode());
  const syncCdpPluginLocale = (): string => {
    const effectiveLocale = detectNativeHostLocale();
    setRuntimeHostLocale(effectiveLocale);
    setCdpLocale(effectiveLocale);
    return effectiveLocale;
  };
  let lastAppliedPluginLocaleSig = syncCdpPluginLocale();
  // 与共享设置默认值保持一致；不引入包含桌面文件操作的设置运行模块。
  const perfCfg: PerformanceSettings = {
    domTurboEnabled: CFG.performance?.domTurboEnabled ?? true,
    antiScrollJumpEnabled: CFG.performance?.antiScrollJumpEnabled ?? true,
    lowSpecNoBlurMode: CFG.performance?.lowSpecNoBlurMode ?? false
  };
  const uxCfg: WorkspaceUxSettings = {
    quickLookEnabled: CFG.workspaceUx?.quickLookEnabled ?? true,
    pathHoverPreviewEnabled: CFG.workspaceUx?.pathHoverPreviewEnabled ?? true,
    quickLookSingleClickOpen: CFG.workspaceUx?.quickLookSingleClickOpen ?? false,
    quickSwitcherEnabled: CFG.workspaceUx?.quickSwitcherEnabled ?? true,
    quickSwitcherShortcut: CFG.workspaceUx?.quickSwitcherShortcut ?? 'mod+shift+k',
    sidebarBadgesEnabled: CFG.workspaceUx?.sidebarBadgesEnabled ?? true,
    edgeDockEnabled: CFG.workspaceUx?.edgeDockEnabled ?? false,
    taxonomyEnabled: CFG.workspaceUx?.taxonomyEnabled ?? true,
    sidebarTreeEnabled: CFG.workspaceUx?.sidebarTreeEnabled ?? true,
    dragDropEnabled: CFG.workspaceUx?.dragDropEnabled ?? true,
    forkInheritTaxonomy: CFG.workspaceUx?.forkInheritTaxonomy ?? true,
    sidebarForkTreeEnabled: CFG.workspaceUx?.sidebarForkTreeEnabled ?? true
  };
  // 旧引导配置可能省略默认开启项；显式全部关闭时才停止状态采样。
  const statusTelemetryEnabled =
    CFG.flags.vial !== false ||
    CFG.flags.taskProgress !== false ||
    CFG.flags.mascot !== false ||
    CFG.flags.turnStats !== false;

  if (typeof window.__agyPrismLayer2Cleanup === 'function') {
    try {
      window.__agyPrismLayer2Cleanup();
    } catch {
      // 忽略旧清理错误
    }
  }
  purgeAllLegacyNodes();

  const disposers: Array<() => void> = [];
  let disposed = false;
  // 尽早挂接全局清理入口，防止初始化中途抛错时已注册监听器、观察器或滚动锁脱离管控导致多实例叠加
  window.__agyPrismLayer2Cleanup = (expectedDocGen?: string) => {
    // 防止热重载期间旧 WebSocket 迟到的清理指令误杀新版实例
    if (expectedDocGen && expectedDocGen !== CFG.docGen) return;
    disposed = true;
    while (disposers.length > 0) {
      try {
        disposers.pop()?.();
      } catch {
        // 忽略清理异常
      }
    }
    purgeAllLegacyNodes();
    for (const el of document.querySelectorAll(`[${LONGPRESS_BOUND_ATTR}]`)) {
      el.removeAttribute(LONGPRESS_BOUND_ATTR);
    }
    for (const el of document.querySelectorAll(`[${MODEL_MENU_EFFORT_ATTR}]`)) {
      el.remove();
    }
    delete window.__agyPrismLayer2Cleanup;
  };
  let bridgeSequence = 0;
  const postBridge = (payload: Record<string, unknown>) => {
    if (!disposed) window.__agyPrismLayer2Bridge?.(JSON.stringify({ ...payload, docGen: CFG.docGen }));
  };
  const pendingBridgeRequests = new Map<string, {
    expectedTypes: Set<string>; resolve: (action: Record<string, unknown> | null) => void; timer: number;
  }>();
  const requestBridge = <T>(type: string, payload: Record<string, unknown>, expectedResponseType: string | string[], timeoutMs = 12_000): Promise<T | null> => {
    if (disposed || typeof window.__agyPrismLayer2Bridge !== 'function') return Promise.resolve(null);
    return new Promise((resolve) => {
      const requestId = `${CFG.docGen}:bridge:${++bridgeSequence}`;
      const finish = (action: Record<string, unknown> | null) => resolve(action as T | null);
      const timer = window.setTimeout(() => { pendingBridgeRequests.delete(requestId); finish(null); }, timeoutMs);
      pendingBridgeRequests.set(requestId, { expectedTypes: new Set(Array.isArray(expectedResponseType) ? expectedResponseType : [expectedResponseType]), resolve: finish, timer });
      try { postBridge({ ...payload, type, requestId }); }
      catch { window.clearTimeout(timer); pendingBridgeRequests.delete(requestId); finish(null); }
    });
  };
  disposers.push(() => {
    for (const pending of pendingBridgeRequests.values()) { window.clearTimeout(pending.timer); pending.resolve(null); }
    pendingBridgeRequests.clear();
  });
  let domTurboCtrl: DomTurboController | null = null;
  let pathHoverPreviewCtrl: PathHoverPreviewController | null = null;
  let quickLookCtrl: QuickLookPreviewController | null = null;
  let sidebarSwitcherCtrl: SidebarSwitcherController | null = null;
  let ctxMenuCtrl: PrismContextMenuController | null = null;
  let cachedSwitcherData: SidebarSwitcherDataPayload | null = null;
  const pendingTimeouts = new Set<number>();
  const scheduleOwnedTimeout = (fn: () => void, ms: number): number => {
    const id = window.setTimeout(() => {
      pendingTimeouts.delete(id);
      fn();
    }, ms);
    pendingTimeouts.add(id);
    return id;
  };
  disposers.push(() => {
    for (const id of pendingTimeouts) window.clearTimeout(id);
    pendingTimeouts.clear();
  });
  const imeGuard = new ImeCompositionGuard();
  disposers.push(imeGuard.attach(document));
  const thoughtOverlay = new ThoughtSummaryOverlay(() => resolveEffectiveDark());
  const longContentFold = new LongContentFoldController();
  let thoughtRequestId = '';
  let thoughtSequence = 0;
  disposers.push(() => { thoughtRequestId = ''; thoughtOverlay.destroy(); longContentFold.destroy(); });
  const addListener = <K extends keyof DocumentEventMap>(
    target: EventTarget,
    ev: K | string,
    fn: EventListenerOrEventListenerObject,
    opts?: AddEventListenerOptions | boolean
  ) => {
    target.addEventListener(ev, fn, opts);
    disposers.push(() => target.removeEventListener(ev, fn, opts));
  };

  addListener(window, 'blur', () => imeGuard.endComposition(), true);

  let telemetry: Layer2TelemetryPayload | null = null;
  let openPopoverHost: HTMLElement | null = null;
  let openPopoverAnchorBtn: HTMLElement | null = null;
  let openPopoverHostBar: HTMLElement | null = null;
  let openPopoverTrigger: HTMLElement | null = null;
  let openPopoverKind: PopKind | null = null;
  let popoverBarConfigOpen = false;
  const createDefaultBranchViewState = (): RepoBranchViewState => ({
    activeRepoPath: null,
    query: '',
    scope: 'all',
    sortMode: 'recent',
    openMenu: '',
    detailOpen: false,
    loading: false,
    fetching: false,
    switchingRef: null,
    selectedIndex: 1,
    renderLimit: 120,
    data: null,
    error: '',
    banner: null
  });
  let branchViewState: RepoBranchViewState = createDefaultBranchViewState();
  const branchListCache = new Map<string, GitBranchListResult>();
  let branchLoadSeq = 0;
  let branchAutoFocusPending = false;
  let lastAutoLoadedBranchKey = '';
  let refreshOpenPopover: (() => void) | null = null;
  let refreshOpenBarMenu: (() => void) | null = null;
  let popoverViz: ContextVisualController | null = null;
  let popoverCountdownTimer: number | null = null;
  const clearPopoverCountdownTimer = () => {
    if (popoverCountdownTimer !== null) {
      window.clearTimeout(popoverCountdownTimer);
      popoverCountdownTimer = null;
    }
  };
  disposers.push(clearPopoverCountdownTimer);

  // 弹框打开且页面可见时，按各秒级计时器的下一个跳秒边界精确调度原地更新，避免 3.5s 轮询滞后与全量重绘。
  const schedulePopoverLiveCounters = () => {
    clearPopoverCountdownTimer();
    if (disposed || !openPopoverHost?.shadowRoot) return;
    if (document.visibilityState === 'hidden' || document.hidden) return;
    const delayMs = updatePopoverLiveCounters(openPopoverHost.shadowRoot, Date.now());
    if (delayMs === null) return;
    popoverCountdownTimer = window.setTimeout(() => {
      popoverCountdownTimer = null;
      if (disposed || !openPopoverHost?.shadowRoot) return;
      if (document.visibilityState === 'hidden' || document.hidden) return;
      schedulePopoverLiveCounters();
    }, delayMs);
  };
  let openMlabHost: HTMLElement | null = null;
  let activeMlabWidget: ModelLabWidget | null = null;
  let openMenuHost: HTMLElement | null = null;
  let lastTrackedConversationId = '';
  let lastDomTurboConversationKey = '';
  const notifyDomTurboConversationChanged = (nextKey: string, force = false) => {
    // 显式切换传会话 ID，路由检测传带前缀的键；统一后避免重复打断冷静期。
    const key = /^(?:cid:|new:)/.test(nextKey) ? nextKey : `cid:${nextKey}`;
    const changed = key !== lastDomTurboConversationKey;
    lastDomTurboConversationKey = key;
    if (!lastTrackedConversationId && !force) return;
    if (force || changed) (domTurboCtrl as { onConversationChanged?: () => void } | null)?.onConversationChanged?.();
  };
  let compactNotice = '';
  let pendingCompactWatch: {
    conversationId: string;
    baselineCompactions: number;
    beforeUsed: number;
    startedAtMs: number;
  } | null = null;

  const beginCompactRefreshWatch = () => {
    // 无可视化消费者时不启动压缩后的加速追踪。
    if (!statusTelemetryEnabled) return;
    const convId = detectCurrentConversationState().conversationId || telemetry?.session?.conversationId || '';
    pendingCompactWatch = {
      conversationId: convId,
      baselineCompactions: telemetry?.session?.compactionCount ?? 0,
      beforeUsed: telemetry?.session?.contextUsedTokens ?? 0,
      startedAtMs: Date.now()
    };
    scheduleOwnedTimeout(() => pullTelemetry(false), 1800);
    scheduleOwnedTimeout(() => pullTelemetry(false), 4500);
  };

  const vizIds = CONTEXT_VIZ_SPECS.map((s) => s.id);
  let vizStyle: ContextVizStyle = readPref<ContextVizStyle>(LS_VIZ_KEY, vizIds, 'prism');
  let subTrack: SubTrackMode = 'comp';
  let trendMode: TrendMode = 'total';
  let speedChart: SpeedChartMode = readPref<SpeedChartMode>(LS_SPEED_CHART_KEY, ['line', 'bar'], 'line');
  let heatmapMetric: HeatmapMetric = readPref<HeatmapMetric>(LS_HM_METRIC_KEY, ['tokens', 'requests', 'cost'], 'tokens');
  let usageFilter: UsageFilterScope = 'all';
  let usageView: UsageDetailView = 'requests';

  const observedComposers = new WeakSet<HTMLElement>();
  let observedStageTarget: HTMLElement | null = null;
  let stageResizeObserver: ResizeObserver | null = null;
  let stageResizeDebounce: number | null = null;
  let lastObservedStageWidth = 0;
  disposers.push(() => {
    if (stageResizeDebounce !== null) {
      window.clearTimeout(stageResizeDebounce);
      stageResizeDebounce = null;
    }
    stageResizeObserver?.disconnect();
    stageResizeObserver = null;
    observedStageTarget = null;
  });

  // 1. 注入全 Antigravity 客户端换肤样式 + 同步宿主 body 深浅类（全局开关关闭时彻底停用配色与对话框/侧栏背景覆盖，自动交由宿主原生 /theme 接管；同时保留桌宠与流光特效）
  const initHostOverlay = detectHostPluginThemeOverlay(document);
  hostOverlayYielded = isHostThemeApplied() && activeThemeMode !== 'host' && initHostOverlay.active;
  let hostWallpaperYielded = Boolean(initHostOverlay.hasWallpaper);
  let lastStrongContrast = detectHostStrongContrast(document);
  let applyingPrismTheme = false;
  const effectiveInitThemeMode: PrismThemeMode = resolveEffectiveThemeMode();
  let restoreBodyTheme = syncHostBodyThemeClass(effectiveInitThemeMode, isHostThemeApplied());
  disposers.push(() => restoreBodyTheme());

  const isDarkInit = resolveIsDark(effectiveInitThemeMode);
  const styleEl = document.createElement('style');
  styleEl.id = STYLE_ID;
  const voiceHideCss = CFG.flags.hideVoiceButton
    ? `\n${buildHostSelector('nativeVoiceButton')} { display: none !important; }`
    : '';
  const polishCss = buildCompactLayoutCss(Boolean(CFG.flags.compactLayout)) + LONG_CONTENT_FOLD_CSS
    + '\n.agy-prism-tool-folded:not(details) { max-height: 32px; overflow: hidden; }' + voiceHideCss;
  styleEl.textContent =
    buildHostSafeCss(
      isDarkInit,
      isHostThemeApplied(),
      effectiveInitThemeMode,
      CFG.accentPreset,
      CFG.cornerStyle,
      CFG.ambientIntensity,
      isCustomThemeOn(),
      lastStrongContrast
    ) + polishCss;
  document.head.appendChild(styleEl);
  disposers.push(() => styleEl.remove());

  const surfacePolishEl = document.createElement('style');
  surfacePolishEl.id = 'agy-prism-l2-surface-polish';
  const refreshSurfacePolish = (dark: boolean) => {
    surfacePolishEl.textContent = buildHostSurfacePolishCss({
      enabled: isCustomThemeOn() && CFG.surfacePolish !== false,
      isDark: dark,
      accentPreset: activeAccentPreset,
      cornerStyle: CFG.cornerStyle,
      ambientIntensity: CFG.ambientIntensity,
      bubbleStyle: CFG.prismBubbleStyle,
      motionLevel: CFG.motionLevel,
      lowSpecNoBlurMode: perfCfg.lowSpecNoBlurMode,
      strongContrast: lastStrongContrast
    });
  };
  refreshSurfacePolish(isDarkInit);
  document.head.appendChild(surfacePolishEl);
  disposers.push(() => surfacePolishEl.remove());

  const motionSpringsEl = document.createElement('style');
  motionSpringsEl.id = 'agy-prism-l2-motion-springs';
  motionSpringsEl.textContent = buildMotionSpringsCss(CFG.motionLevel || 'full');
  document.head.appendChild(motionSpringsEl);
  disposers.push(() => motionSpringsEl.remove());

  const streamInkCtrl = new StreamInkHighlightController({
    enabled: CFG.streamInkFade !== false,
    isDark: isDarkInit,
    motionLevel: CFG.motionLevel || 'full'
  });
  disposers.push(() => streamInkCtrl.dispose());

  let observedAgentRespEl: Element | null = null;
  const streamCharObs = new MutationObserver((muts) => {
    if (!streamInkCtrl.isActive()) return;
    for (let i = 0; i < muts.length; i++) {
      const m = muts[i];
      if (m.type === 'characterData' && m.target.nodeType === Node.TEXT_NODE) {
        streamInkCtrl.notifyTextNodeAppended(m.target as Text);
      } else if (m.type === 'childList') {
        for (const added of m.addedNodes) {
          if (added.nodeType === Node.TEXT_NODE) {
            streamInkCtrl.notifyTextNodeAppended(added as Text);
          } else if (added instanceof Element) {
            const walker = document.createTreeWalker(added, NodeFilter.SHOW_TEXT);
            let tn = walker.nextNode() as Text | null;
            let count = 0;
            while (tn && count < 8) {
              streamInkCtrl.notifyTextNodeAppended(tn);
              tn = walker.nextNode() as Text | null;
              count += 1;
            }
          }
        }
      }
    }
  });
  const bindLatestAgentResponseForInk = () => {
    if (!streamInkCtrl.isActive()) {
      if (observedAgentRespEl) {
        streamCharObs.disconnect();
        observedAgentRespEl = null;
      }
      return;
    }
    const list = document.querySelectorAll('[data-testid="agent-response"], article');
    const latest = list.length > 0 ? list[list.length - 1] : null;
    if (latest === observedAgentRespEl) return;
    streamCharObs.disconnect();
    observedAgentRespEl = latest;
    if (latest) {
      streamCharObs.observe(latest, { childList: true, subtree: true, characterData: true });
    }
  };
  disposers.push(() => {
    streamCharObs.disconnect();
    observedAgentRespEl = null;
  });

  const wallpaperCtrl = new AmbientWallpaperController({
    preset: !isCustomThemeOn() || hostWallpaperYielded ? 'none' : CFG.wallpaperPreset || 'none',
    opacityPercent: CFG.wallpaperOpacity ?? 16,
    isDark: isDarkInit
  });
  disposers.push(() => wallpaperCtrl.dispose());

  // 1.16 新建对话空白页光学地平线与 Smoked Obsidian Studio 工作台（覆盖无 UUID 首页与带 UUID 的 Untitled Conversation 空会话，离场即 Park 并回收显存）
  const hiddenNativeHomeNodes = new Set<HTMLElement>();
  const restoreNativeHomeWelcome = () => {
    for (const node of hiddenNativeHomeNodes) {
      try {
        node.removeAttribute(HOME_STUDIO_NATIVE_HIDDEN_ATTR);
      } catch {
        // 忽略已卸载节点异常
      }
    }
    hiddenNativeHomeNodes.clear();
    try {
      const stale = document.querySelectorAll<HTMLElement>(`[${HOME_STUDIO_NATIVE_HIDDEN_ATTR}="1"]`);
      for (let i = 0; i < stale.length; i += 1) {
        stale[i].removeAttribute(HOME_STUDIO_NATIVE_HIDDEN_ATTR);
      }
    } catch {
      // 忽略异常
    }
  };
  const applyNativeHomeSuppression = (suppress: boolean, primaryComposer: HTMLElement | null) => {
    if (!suppress) {
      restoreNativeHomeWelcome();
      return;
    }
    const headerBottom = extractConversationHeaderInfo().headerBottom;
    const nextTargets = new Set(
      collectNativeHomeWelcomeTargets(findPrimaryConversationView(), primaryComposer, document, headerBottom)
    );
    for (const prev of [...hiddenNativeHomeNodes]) {
      if (!nextTargets.has(prev) || !prev.isConnected) {
        try {
          prev.removeAttribute(HOME_STUDIO_NATIVE_HIDDEN_ATTR);
        } catch {
          // 忽略已卸载节点异常
        }
        hiddenNativeHomeNodes.delete(prev);
      }
    }
    for (const target of nextTargets) {
      if (target.getAttribute(HOME_STUDIO_NATIVE_HIDDEN_ATTR) !== '1') {
        target.setAttribute(HOME_STUDIO_NATIVE_HIDDEN_ATTR, '1');
      }
      hiddenNativeHomeNodes.add(target);
    }
  };
  // 统一 DOM 观察总线提前初始化，供新建对话工作台弹层避让与回复底栏统计共享单一 MutationObserver
  const domBus = new PrismDomBus(document.body);
  disposers.push(() => domBus.dispose());

  const homeStudioCtrl = new PrismHomeStudioController({
    themeMode: effectiveInitThemeMode,
    isDark: isDarkInit,
    accentPreset: CFG.accentPreset,
    cornerStyle: CFG.cornerStyle,
    ambientIntensity: CFG.ambientIntensity,
    motionLevel: CFG.motionLevel || 'full',
    enabled: isCustomThemeOn() && !hostWallpaperYielded && Boolean(CFG.flags.theme !== false),
    domBus,
    onRequestStats: async (range) => {
      const res = await requestBridge<Layer2BridgeResponses['home_studio_stats_result']>(
        'home_studio_stats',
        { range },
        'home_studio_stats_result',
        8500
      );
      return res?.data?.ok ? res.data : null;
    },
    onRefreshQuota: () => {
      pullTelemetry(true);
    },
    onSwitchSession: (conversationId) => {
      switchSession(conversationId);
    },
    onOpenPluginUpdate: (notice) => {
      void openPluginUpdateDestination(notice);
    },
    onNativeOverlayStateChange: (suppress) => {
      const composer = findMainComposerAndEditor(null).composer;
      applyNativeHomeSuppression(suppress, composer);
    }
  });
  let homeStudioDeferredTimer: number | null = null;
  const scheduleHomeStudioSync = (delayMs = 180) => {
    if (homeStudioDeferredTimer !== null) {
      window.clearTimeout(homeStudioDeferredTimer);
      homeStudioDeferredTimer = null;
    }
    homeStudioDeferredTimer = window.setTimeout(() => {
      homeStudioDeferredTimer = null;
      if (!disposed) syncHomeStudioStage(null);
    }, delayMs);
  };
  disposers.push(() => {
    if (homeStudioDeferredTimer !== null) {
      window.clearTimeout(homeStudioDeferredTimer);
      homeStudioDeferredTimer = null;
    }
    homeStudioCtrl.dispose();
    restoreNativeHomeWelcome();
  });

  let latestPluginUpdateNotice: PluginUpdateNotice | null = null;
  let lastToastedUpdateVersionId = '';

  const openPluginUpdateDestination = async (notice: PluginUpdateNotice) => {
    const verLabel =
      notice.latestVersion.startsWith('v') || notice.latestVersion.startsWith('main@')
        ? notice.latestVersion
        : `v${notice.latestVersion}`;
    if (notice.releaseUrl) {
      await openUrlInDefaultBrowser(
        notice.releaseUrl,
        null,
        cdpT(
          '已打开 {ver} 更新详情；也可在 Prism 面板「偏好设置 → 关于」中一键升级',
          'Opened {ver} release notes. You can also update in Prism Preferences → About.',
          { ver: verLabel }
        )
      );
      return;
    }
    showHostToast(
      cdpT(
        '发现新版本 {ver}，请前往 Prism 面板「偏好设置 → 关于」一键升级',
        'Update {ver} available. Open Prism Preferences → About to update.',
        { ver: verLabel }
      )
    );
  };

  const dismissPluginUpdateNotice = (versionId: string) => {
    latestPluginUpdateNotice = null;
    syncHomeStudioWorkspaceContext();
    if (typeof window.__agyPrismLayer2Bridge === 'function' && versionId) {
      try {
        window.__agyPrismLayer2Bridge(
          JSON.stringify({
            docGen: CFG.docGen,
            type: 'dismiss_plugin_update',
            versionId
          })
        );
      } catch {
        // 忽略桥接瞬态异常
      }
    }
  };

  /** 从主窗口顶部标题栏提取面包屑中的工作区名、会话标题与顶栏底边高度。 */
  const extractConversationHeaderInfo = (): { workspaceName: string; headerTitle: string; headerBottom: number } => {
    const candidates = document.querySelectorAll<HTMLElement>(
      'header, [role="banner"], [data-testid*="header"], [data-testid*="topbar"], [data-testid*="titlebar"], [data-testid*="breadcrumb"], [data-testid="conversation-title"]'
    );
    let workspaceName = '';
    let headerTitle = '';
    let headerBottom = 42;
    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      if (el.closest('[data-testid="conversation-list-sidebar"], aside, [data-base-ui-portal], [role="dialog"]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 180 || r.height < 20 || r.height > 72 || r.top > 24) continue;
      if (r.bottom > headerBottom && r.bottom <= 84) headerBottom = Math.ceil(r.bottom);
      const raw = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!raw || raw.length > 180) continue;
      const slashIdx = raw.indexOf('/');
      if (slashIdx > 0 && slashIdx < raw.length - 1) {
        const left = raw.slice(0, slashIdx).trim();
        const right = raw.slice(slashIdx + 1).trim();
        if (left && right) {
          workspaceName = left;
          headerTitle = right;
          break;
        }
      } else if (!headerTitle && isUntitledConversationTitle(raw)) {
        headerTitle = raw;
      }
    }
    if (!headerTitle && typeof document.title === 'string' && document.title.trim()) {
      const parts = document.title.split(/\s*[—–\-|/]\s*/).map((s) => s.trim()).filter(Boolean);
      const hit = parts.find((p) => isUntitledConversationTitle(p));
      if (hit) headerTitle = hit;
    }
    return { workspaceName, headerTitle, headerBottom };
  };

  /** 汇总当前工作区、Git 分支、主力模型与最近活跃会话喂给新建会话光学工作台。 */
  const syncHomeStudioWorkspaceContext = () => {
    const headerInfo = extractConversationHeaderInfo();
    const sessions = cachedSwitcherData?.sessions ?? [];
    const activeProjectKey = cachedSwitcherData?.activeProject || '';
    const labels = cachedSwitcherData?.projectLabels ?? {};
    const folderNameById = new Map<string, string>();
    for (const f of cachedSwitcherData?.taxonomy?.folders ?? []) {
      folderNameById.set(f.id, f.name);
    }
    const resolveProjectLabel = (key?: string, ws?: string): string => {
      if (key && labels[key]) return labels[key];
      const raw = (ws || key || '').trim();
      if (!raw || raw === '__unassigned__') return '';
      const segs = raw.replace(/[\\/]+$/, '').split(/[\\/]/);
      return segs[segs.length - 1] || raw;
    };
    const workspaceName =
      headerInfo.workspaceName ||
      resolveProjectLabel(activeProjectKey, cachedSwitcherData?.rootDir) ||
      '';
    const currentUrlCid = location.pathname.match(/\/c\/([a-zA-Z0-9_-]{8,})/)?.[1] || '';
    const branchSession =
      (currentUrlCid ? sessions.find((s) => s.conversationId === currentUrlCid) : undefined) ||
      sessions.find((s) => s.worktreeBranch && (!activeProjectKey || s.projectKey === activeProjectKey));
    const branch = branchSession?.worktreeBranch || telemetry?.session?.forkMeta?.worktreeId || '';
    const trigger = document.querySelector<HTMLElement>(buildHostSelector('modelSelectorTrigger'));
    const activeModelName =
      extractHostModelContext(trigger)?.selectedModel?.label ||
      telemetry?.models?.[0]?.label ||
      '';

    const recentSessions: HomeStudioRecentSession[] = sessions
      .filter((s) => s.conversationId !== currentUrlCid && !isUntitledConversationTitle(s.title))
      .slice()
      .sort((a, b) => {
        const aSame = activeProjectKey && a.projectKey === activeProjectKey ? 1 : 0;
        const bSame = activeProjectKey && b.projectKey === activeProjectKey ? 1 : 0;
        if (aSame !== bSame) return bSame - aSame;
        return (b.updatedAtMs ?? b.lastModifiedMs ?? 0) - (a.updatedAtMs ?? a.lastModifiedMs ?? 0);
      })
      .slice(0, 6)
      .map((s) => {
        const folderId = cachedSwitcherData?.taxonomy?.sessions?.[s.conversationId]?.folderId ?? s.folderId ?? null;
        return {
          conversationId: s.conversationId,
          title: s.title,
          projectLabel: resolveProjectLabel(s.projectKey, s.workspace),
          folderName: folderId ? folderNameById.get(folderId) || '' : '',
          state: s.state,
          updatedAtMs: s.updatedAtMs ?? s.lastModifiedMs,
          summary: (s.headline || s.summary || s.preview || '').replace(/\s+/g, ' ').trim().slice(0, 96)
        };
      });

    homeStudioCtrl.updateWorkspaceContext({
      workspaceName,
      branch,
      totalSessions: sessions.length,
      activeModelName,
      recentSessions,
      pluginUpdate: latestPluginUpdateNotice
    });
  };

  const measureHomeStageAnchor = (primaryComposer: HTMLElement | null): HomeStageAnchorRect | null => {
    if (!primaryComposer || !primaryComposer.isConnected) return null;
    const cs = window.getComputedStyle(primaryComposer);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number.parseFloat(cs.opacity || '1') <= 0.05) return null;
    const cr = primaryComposer.getBoundingClientRect();
    if (cr.width < 220 || cr.height < 28 || cr.bottom <= 0 || cr.top >= window.innerHeight) return null;
    const convView = findPrimaryConversationView();
    const validConvView = convView && convView.contains(primaryComposer) ? convView.getBoundingClientRect() : null;
    const sidebar = validConvView ? null : document.querySelector<HTMLElement>('[data-testid="conversation-list-sidebar"], aside');
    const leftSidebarRect = sidebar ? sidebar.getBoundingClientRect() : null;
    const rightSidePanelRects: Array<{ left: number; width: number; height: number }> = [];
    for (const panelEl of queryAllHostSelector<HTMLElement>(document, 'sidePanelContainer', false)) {
      if (!panelEl.isConnected || panelEl.contains(primaryComposer)) continue;
      if (panelEl.closest('[data-testid="conversation-list-sidebar"], aside')) continue;
      const pcs = window.getComputedStyle(panelEl);
      if (pcs.display === 'none' || pcs.visibility === 'hidden' || Number.parseFloat(pcs.opacity || '1') <= 0.05) continue;
      const pr = panelEl.getBoundingClientRect();
      if (pr.width >= 160 && pr.height >= 160) {
        rightSidePanelRects.push({ left: pr.left, width: pr.width, height: pr.height });
      }
    }
    const { stageLeft, stageWidth } = resolveHomeStageHorizontalBounds({
      viewportWidth: window.innerWidth,
      composerRect: { left: cr.left, right: cr.right },
      convViewRect: validConvView ? { left: validConvView.left, width: validConvView.width, height: validConvView.height } : null,
      leftSidebarRect: leftSidebarRect ? { right: leftSidebarRect.right, width: leftSidebarRect.width } : null,
      rightSidePanelRects
    });
    let stageTop = validConvView && validConvView.width >= 260 && validConvView.height >= 220 ? validConvView.top : 0;
    let stageHeight = validConvView && validConvView.width >= 260 && validConvView.height >= 220 ? validConvView.height : window.innerHeight;
    // 顶部避开窗口栏、面包屑标题栏及 v2.42+ Restricted Mode 告警横幅
    const headerInfo = extractConversationHeaderInfo();
    const restrictedBottom = detectRestrictedModeBannerBottom(document);
    const minTop = Math.max(42, Math.min(72, headerInfo.headerBottom), restrictedBottom ? Math.min(188, Math.ceil(restrictedBottom) + 6) : 0);
    if (stageTop < minTop) {
      const delta = minTop - stageTop;
      stageTop = minTop;
      stageHeight = Math.max(0, stageHeight - delta);
    }
    // 探测宿主是否渲染了原生 home-greeting（工作台展开期以零重排属性隐藏，不再扣减 stageTop 挤压卡片高度）
    const nativeGreeting = document.querySelector<HTMLElement>('[data-testid="home-greeting"]');
    let hasNativeHomeGreeting = false;
    if (nativeGreeting && !nativeGreeting.closest('[data-testid="conversation-list-sidebar"], aside')) {
      const ncs = window.getComputedStyle(nativeGreeting);
      const nr = nativeGreeting.getBoundingClientRect();
      const hiddenByUs = Boolean(nativeGreeting.closest(`[${HOME_STUDIO_NATIVE_HIDDEN_ATTR}="1"]`));
      if (ncs.display !== 'none' && (hiddenByUs || ncs.visibility !== 'hidden') && nr.height > 12) {
        hasNativeHomeGreeting = true;
      }
    }
    return {
      stageLeft,
      stageTop,
      stageWidth,
      stageHeight,
      composerLeft: cr.left,
      composerTop: cr.top,
      composerWidth: cr.width,
      composerBottom: cr.bottom,
      hasNativeHomeGreeting
    };
  };

  /** 判断当前页面是否处于任意形态的空白新建会话（无 UUID 首页或带 `/c/<uuid>` 的 Untitled Conversation 空会话）。 */
  const isCurrentBlankHomeStage = (runningOverride?: boolean): boolean => {
    const urlCid = location.pathname.match(/\/c\/([a-zA-Z0-9_-]{8,})/)?.[1] || '';
    const hasTurns = Boolean(
      document.querySelector('[data-testid="user-message"], [data-testid="assistant-message"], [data-testid="agent-response"]')
    );
    const hasRichContent = Boolean(
      document.querySelector(
        '[data-testid="tool-group-collapsible"], [data-testid="worked-for-collapsible"], [data-testid="step-plan-chip"], [data-testid="changed-files-card"]'
      )
    );
    const hostRun = detectHostComposerRunState();
    const isRunning = Boolean(
      runningOverride ||
        hostRun.hasCancelButton ||
        hostRun.fiberIsRunning === true ||
        (urlCid && telemetry?.conversationId === urlCid && telemetry?.runState === 'RUN_STATE_RUNNING')
    );
    const headerInfo = extractConversationHeaderInfo();
    const known = urlCid ? cachedSwitcherData?.sessions?.find((s) => s.conversationId === urlCid) : undefined;
    const sameTelemetry = Boolean(
      urlCid &&
        (telemetry?.session?.conversationId === urlCid || telemetry?.conversationId === urlCid)
    );
    return isBlankNewConversationStage({
      urlConversationId: urlCid,
      hasTurns,
      hasRichContent,
      isRunning,
      headerTitle: headerInfo.headerTitle,
      hasNativeHomeGreeting: Boolean(document.querySelector('[data-testid="home-greeting"]')),
      knownSessionTitle: known?.title ?? null,
      knownSessionTokens: known?.totalTokens ?? null,
      knownSessionHasSummary: Boolean(known?.summary?.trim() || known?.preview?.trim()),
      telemetryGenerationCount: sameTelemetry
        ? Math.max(telemetry?.session?.generationCount ?? 0, telemetry?.session?.stepCount ?? 0)
        : null,
      telemetryTotalTokens: sameTelemetry && telemetry?.session
        ? telemetry.session.totalInputTokens +
          telemetry.session.totalCacheReadTokens +
          telemetry.session.totalOutputTokens
        : null
    });
  };

  const syncHomeStudioStage = (primaryComposer: HTMLElement | null) => {
    const composer = primaryComposer && primaryComposer.isConnected
      ? primaryComposer
      : findMainComposerAndEditor(null).composer;
    if (!composer || !isCurrentBlankHomeStage()) {
      homeStudioCtrl.sync(false, null);
      restoreNativeHomeWelcome();
      return;
    }
    syncHomeStudioWorkspaceContext();
    homeStudioCtrl.sync(true, measureHomeStageAnchor(composer));
    // 幂等补藏晚于首次渲染异步挂载出来的宿主原生快捷引导列表
    if (homeStudioCtrl.shouldSuppressNativeHome()) {
      applyNativeHomeSuppression(true, composer);
    }
  };

  // 1.18 回复底栏单轮耗时统计、临界自动压缩守卫与草稿/分支微胶囊
  const turnStatsCtrl = new TurnStatsBadgeController({
    enabled: CFG.flags.turnStats !== false,
    isDark: () => resolveEffectiveDark(),
    themeMode: effectiveInitThemeMode,
    accentPreset: activeAccentPreset,
    motionLevel: CFG.motionLevel || 'full',
    domBus
  });
  const turnStatsFlushRetry = new TurnStatsFlushRetryScheduler(() => {
    if (!disposed && !lastObservedRunning) pullTelemetry(false);
  });
  const scrollAffordanceCtrl = new ScrollAffordanceController({
    enabled: true,
    isDark: isDarkInit,
    bubbleStyle: isCustomThemeOn() ? CFG.prismBubbleStyle || 'subtle' : 'subtle',
    domBus
  });
  scrollAffordanceCtrl.start();
  disposers.push(() => {
    turnStatsFlushRetry.cancel();
    turnStatsCtrl.dispose();
    scrollAffordanceCtrl.dispose();
  });

  const contextGuard = new ContextAutoCompactGuard({
    enabled: Boolean(perfCfg.autoCompactGuardEnabled),
    thresholdPercent: perfCfg.autoCompactThresholdPercent ?? 85
  });

  const draftStore = new ComposerDraftStore();
  const draftPageSessionId = CFG.docGen || `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  let lastDraftSaveTimer: number | null = null;
  let lastBranchAnchor: HTMLElement | null = null;
  let lastDraftActiveCid = '';
  const leftDraftConversations = new Set<string>();
  const recentlySubmittedByCid = new Map<string, { text: string; atMs: number }>();

  const resolveDraftConversation = (): { cid: string; isNewChat: boolean } => {
    const st = detectCurrentConversationState();
    // 新建空白对话（含未发言的 Untitled 会话）严禁回退读取旧会话 telemetry，避免跨会话串台提示草稿
    if (st.isNewChat || isCurrentBlankHomeStage()) return { cid: '', isNewChat: true };
    const cid = st.conversationId || telemetry?.session?.conversationId || '';
    return { cid, isNewChat: !cid };
  };

  const readActiveEditorText = (): string => {
    const { editor } = findMainComposerAndEditor(null);
    if (!editor) return '';
    const tag = (editor.tagName || '').toUpperCase();
    if (tag === 'TEXTAREA' || tag === 'INPUT') {
      return (editor as HTMLInputElement | HTMLTextAreaElement).value || '';
    }
    return normalizeComposerCompareText(editor.textContent || '');
  };

  const readLatestSentUserMessageText = (): string => {
    const users = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="user-message"]'))
      .filter((el) => el.tagName !== 'BUTTON');
    const latest = users.length > 0 ? users[users.length - 1] : null;
    if (!latest) return '';
    const inner =
      latest.querySelector<HTMLElement>('[data-testid="user-message-content"]') ||
      latest.querySelector<HTMLElement>('[data-testid="user-message-bubble"]') ||
      latest;
    return normalizeComposerCompareText(inner.textContent || '');
  };

  const resolveEventElement = (target: EventTarget | null): HTMLElement | null => {
    if (!target || typeof target !== 'object') return null;
    const candidate = target as { closest?: unknown; parentElement?: HTMLElement | null };
    if (typeof candidate.closest === 'function') return candidate as unknown as HTMLElement;
    return candidate.parentElement ?? null;
  };

  const EXCLUDED_DRAFT_AND_SUBMIT_ANCESTORS = `[data-testid="side-question-panel"], [data-side-panel-focus-scope="true"], [data-testid="subagent-tab-conversation"], ${buildHostSelector('floatingComposer')}, [role="dialog"], dialog[open]`;

  const isDraftMainEditorTarget = (target: EventTarget | null): boolean => {
    const el = resolveEventElement(target);
    if (!el?.closest) return false;
    if (el.closest(EXCLUDED_DRAFT_AND_SUBMIT_ANCESTORS)) {
      return false;
    }
    const { editor } = findMainComposerAndEditor(null);
    if (editor) return el === editor || Boolean(editor.contains?.(el));
    return Boolean(el.closest('[data-lexical-editor="true"], [contenteditable="true"]'));
  };

  const isComposerTypeaheadMenuOpen = (): boolean => {
    const options = document.querySelectorAll<HTMLElement>(
      '[id^="typeahead-item-"][role="option"], [data-mention-menu] [role="option"], [data-testid="slash-command-menu"] [role="option"], [role="listbox"] [role="option"][aria-selected="true"], [data-testid*="typeahead"] [role="option"]'
    );
    for (const opt of options) {
      const r = opt.getBoundingClientRect?.();
      if (r && r.width > 0 && r.height > 0) return true;
    }
    return false;
  };

  const isComposerSendButtonClick = (target: EventTarget | null): boolean => {
    const el = resolveEventElement(target);
    if (!el?.closest) return false;
    const btn = el.closest<HTMLButtonElement>(
      'button[data-testid="send-button"], button[data-testid="input-send-button"], button[type="submit"], button[aria-label*="Send" i], button[aria-label*="发送"], button[aria-label*="傳送"]'
    );
    if (!btn || btn.disabled || btn.getAttribute('aria-disabled') === 'true') return false;
    if (btn.closest(EXCLUDED_DRAFT_AND_SUBMIT_ANCESTORS)) {
      return false;
    }
    const { composer } = findMainComposerAndEditor(null);
    return !composer || Boolean(composer.contains?.(btn));
  };

  const branchPillCtrl = new ComposerBranchPillController({
    onCopyBranch: (branch) => {
      try { void navigator.clipboard?.writeText(branch); } catch { /* 剪贴板不可用忽略 */ }
    },
    onRestoreDraft: () => {
      const { cid, isNewChat } = resolveDraftConversation();
      const rec = cid && !isNewChat ? draftStore.getDraft(cid) : null;
      const { editor } = findMainComposerAndEditor(null);
      if (rec && editor) {
        void insertTextIntoLexicalEditor(editor, rec.text).then((res) => {
          if (res?.ok) {
            draftStore.clearDraft(cid);
            leftDraftConversations.delete(cid);
            branchPillCtrl.update({ draftPreview: null }, lastBranchAnchor);
            showHostToast(cdpT('已恢复上次未发送草稿', 'Restored unsent draft'));
          }
        });
      }
    },
    onDismissDraft: () => {
      const { cid } = resolveDraftConversation();
      if (cid) {
        draftStore.clearDraft(cid);
        leftDraftConversations.delete(cid);
      }
      branchPillCtrl.update({ draftPreview: null }, lastBranchAnchor);
    }
  });
  disposers.push(() => {
    if (lastDraftSaveTimer !== null) window.clearTimeout(lastDraftSaveTimer);
    branchPillCtrl.dispose();
  });

  const markDraftSubmitted = () => {
    if (lastDraftSaveTimer !== null) {
      window.clearTimeout(lastDraftSaveTimer);
      lastDraftSaveTimer = null;
    }
    const { cid } = resolveDraftConversation();
    const curText = readActiveEditorText();
    if (cid) {
      if (curText) recentlySubmittedByCid.set(cid, { text: curText, atMs: Date.now() });
      draftStore.clearDraft(cid);
      leftDraftConversations.delete(cid);
    }
    branchPillCtrl.update({ draftPreview: null }, lastBranchAnchor);
  };

  const onGlobalDraftInput = (ev: Event) => {
    if (disposed || imeGuard.isComposing() || !isDraftMainEditorTarget(ev.target)) return;
    const { cid, isNewChat } = resolveDraftConversation();
    if (isNewChat || !cid) return;
    const immediateText = readActiveEditorText();
    if (immediateText) {
      // 用户一旦在主输入框继续输入，立即收起旧草稿提示条，避免 650ms 延迟闪烁
      leftDraftConversations.delete(cid);
      branchPillCtrl.update({ draftPreview: null }, lastBranchAnchor);
    } else {
      if (lastDraftSaveTimer !== null) {
        window.clearTimeout(lastDraftSaveTimer);
        lastDraftSaveTimer = null;
      }
      draftStore.clearDraft(cid);
      leftDraftConversations.delete(cid);
      return;
    }
    if (lastDraftSaveTimer !== null) window.clearTimeout(lastDraftSaveTimer);
    lastDraftSaveTimer = window.setTimeout(() => {
      lastDraftSaveTimer = null;
      if (disposed) return;
      const live = resolveDraftConversation();
      if (live.isNewChat || live.cid !== cid) return;
      const curText = readActiveEditorText();
      const recent = recentlySubmittedByCid.get(cid);
      if (
        recent &&
        Date.now() - recent.atMs < 4000 &&
        normalizeDraftCompareText(recent.text) === normalizeDraftCompareText(curText)
      ) {
        return;
      }
      draftStore.saveDraft(cid, curText, Date.now(), draftPageSessionId);
      if (curText) branchPillCtrl.update({ draftPreview: null }, lastBranchAnchor);
    }, 650);
  };
  const onGlobalDraftKeydown = (ev: KeyboardEvent) => {
    if (
      disposed ||
      ev.key !== 'Enter' ||
      ev.shiftKey ||
      ev.metaKey ||
      ev.ctrlKey ||
      ev.altKey ||
      ev.isComposing ||
      imeGuard.isComposing() ||
      !isDraftMainEditorTarget(ev.target) ||
      isComposerTypeaheadMenuOpen()
    ) {
      return;
    }
    if (readActiveEditorText()) markDraftSubmitted();
  };
  const onGlobalDraftSendClick = (ev: MouseEvent) => {
    if (disposed || ev.button !== 0 || !isComposerSendButtonClick(ev.target)) return;
    if (readActiveEditorText()) markDraftSubmitted();
  };
  document.addEventListener('input', onGlobalDraftInput, true);
  document.addEventListener('keydown', onGlobalDraftKeydown, true);
  document.addEventListener('click', onGlobalDraftSendClick, true);
  disposers.push(() => {
    document.removeEventListener('input', onGlobalDraftInput, true);
    document.removeEventListener('keydown', onGlobalDraftKeydown, true);
    document.removeEventListener('click', onGlobalDraftSendClick, true);
  });

  const syncComposerBranchAndDraftPill = (anchor?: HTMLElement | null) => {
    if (anchor) lastBranchAnchor = anchor;
    const { cid, isNewChat } = resolveDraftConversation();
    if (cid !== lastDraftActiveCid) {
      // 切离旧会话时，若旧会话仍保留未发送草稿，标记为“已离开”，后续切回时才允许提示恢复
      if (lastDraftActiveCid && draftStore.getDraft(lastDraftActiveCid)) {
        leftDraftConversations.add(lastDraftActiveCid);
      }
      lastDraftActiveCid = cid;
    }
    const sessionItem = cid && !isNewChat ? cachedSwitcherData?.sessions?.find((it) => it.conversationId === cid) : undefined;
    const branch = !isNewChat ? sessionItem?.worktreeBranch || telemetry?.session?.forkMeta?.worktreeId || '' : '';
    const isWt = Boolean(!isNewChat && (sessionItem?.worktreeBranch || telemetry?.session?.forkMeta?.worktreeId));
    const curEditorText = readActiveEditorText();
    const stored = cid && !isNewChat ? draftStore.getDraft(cid) : null;
    const recentEntry = cid ? recentlySubmittedByCid.get(cid) : undefined;
    const recentlySubmittedText = recentEntry && Date.now() - recentEntry.atMs < 60_000 ? recentEntry.text : null;
    if (recentEntry && !recentlySubmittedText && cid) recentlySubmittedByCid.delete(cid);
    const check = resolveDraftRestorePreview({
      conversationId: cid,
      isNewChat,
      currentEditorText: curEditorText,
      stored,
      currentPageSessionId: draftPageSessionId,
      hasLeftConversation: Boolean(cid && leftDraftConversations.has(cid)),
      latestSentUserMessageText: stored && !curEditorText ? readLatestSentUserMessageText() : null,
      recentlySubmittedText
    });
    if (check.shouldClearStored && cid) {
      draftStore.clearDraft(cid);
      leftDraftConversations.delete(cid);
    }
    const needPill = Boolean(branch.trim() || check.preview?.trim());
    const avoidRect = needPill && lastBranchAnchor
      ? findNativeComposerIndicatorRect(lastBranchAnchor.parentElement || lastBranchAnchor)
      : null;
    branchPillCtrl.update(
      {
        branch,
        isWorktree: isWt,
        draftPreview: check.preview,
        isDark: resolveEffectiveDark()
      },
      lastBranchAnchor,
      avoidRect
    );
  };

  // 1.2 净室鼠标互动特效 + Composer 外框极光（Aurora）任务运行态光晕（完全独立于插件自定义主题开关）
  const interactiveFx = new PrismInteractiveFx({
    themeMode: effectiveInitThemeMode,
    accentPreset: CFG.accentPreset,
    motionLevel: CFG.motionLevel || 'full',
    // 两个绘制层分别门控；禁用层的构造器不会挂载画布或启动监听。
    enabled: Boolean(CFG.flags.pointerFx !== false && CFG.motionLevel !== 'off'),
    auroraEnabled: Boolean(CFG.flags.composerAurora !== false && CFG.motionLevel !== 'off'),
    auroraPlacement: CFG.flags.auroraPlacement ?? 'composer',
    auroraBreathing: CFG.flags.auroraBreathing !== false,
    auroraColorPreset: CFG.flags.auroraColorPreset ?? 'follow',
    auroraCustomColors: CFG.flags.auroraCustomColors,
    auroraStrokeWidth: CFG.auroraStrokeWidth ?? 2
  });
  disposers.push(() => interactiveFx.destroy());

  // 1.25 顶部居中轻量 Shadow DOM + Top Layer 通知栏（避开顶栏与底部输入框工具栏，支持堆叠与同组升级）
  const hostToast = new HostToastManager({
    isDark: () => resolveEffectiveDark(),
    accentPreset: CFG.accentPreset,
    motionLevel: CFG.motionLevel || 'full',
    getComposerEl: () => findMainComposerAndEditor(null).composer
  });
  const showHostToast = (message: string) => { if (!disposed) hostToast.show(message); };
  disposers.push(() => hostToast.destroy());

  const openUrlInDefaultBrowser = async (rawUrl: string, startEl?: HTMLElement | null, customToast?: string): Promise<boolean> => {
    const url = normalizeHttpUrl(rawUrl); if (!url) return false;
    if (disposed) return false;
    const host = formatUrlHostHint(url) || url;
    const toastMsg = customToast || cdpT('已在默认浏览器打开 {host}', 'Opened {host} in default browser', { host });
    try {
      if (window.electronNative?.openExternal && await window.electronNative.openExternal(url) !== false) {
        showHostToast(toastMsg); return true;
      }
    } catch { /* 原生外部打开失败后继续尝试宿主能力。 */ }
    if (disposed) return false;
    try {
      const openLinkTarget = findBrowserPaneOpener(startEl).openLinkTarget;
      if (openLinkTarget && await openLinkTarget(url) !== false) {
        showHostToast(toastMsg); return true;
      }
    } catch { /* 宿主通道失败后保留窗口打开兜底。 */ }
    if (disposed) return false;
    try {
      if (window.open) {
        const result: unknown = await window.open(url, '_blank', 'noopener,noreferrer');
        // 部分桌面宿主成功时返回空值；只有明确拒绝或被拦截才算失败。
        if (result !== null && result !== false) { showHostToast(toastMsg); return true; }
      }
    } catch { /* 所有通道失败后统一提示手工访问。 */ }
    showHostToast(cdpT('无法打开外部链接，请复制后在浏览器访问', 'Unable to open link externally. Copy and open it in your browser.'));
    return false;
  };

  const openUrlInInternalBrowser = async (rawUrl: string, startEl?: HTMLElement | null): Promise<boolean> => {
    const url = normalizeHttpUrl(rawUrl); if (!url) return false;
    if (disposed) return false;
    const host = formatUrlHostHint(url) || url;
    const opener = findBrowserPaneOpener(startEl);
    if (opener.openInBrowserPane) {
      try {
        const result = await opener.openInBrowserPane(url);
        if (result !== false) { showHostToast(cdpT('已在内置浏览器打开 {host}', 'Opened {host} in built-in browser', { host })); return true; }
      } catch { /* 诚实回退默认浏览器，并在成功后说明实际去向。 */ }
    }
    return openUrlInDefaultBrowser(
      url,
      startEl,
      cdpT('内置浏览器暂不可用，已改用默认浏览器打开 {host}', 'Built-in browser unavailable; opened {host} in default browser', { host })
    );
  };

  // 在宿主导航前捕获对话链接；选区、修饰操作和本地文件仍由各自原生交互处理。
  if (CFG.flags.linkInterceptor !== false) {
    addListener(document, 'click', (event) => {
      const click = event as MouseEvent;
      if (disposed || click.defaultPrevented || click.button !== 0 || click.shiftKey || click.altKey || window.getSelection()?.toString().trim()) return;
      const target = click.target as Node | null;
      const startEl = target?.nodeType === 3 ? target.parentElement : target as HTMLElement | null;
      if (startEl?.closest?.('[data-uri], a[href^="file://"]')) return;
      const url = extractConversationUrlAtPoint(click.target, click.clientX, click.clientY, document, { allowSelectionFallback: false });
      if (!url) return;
      click.preventDefault(); click.stopImmediatePropagation();
      if (click.metaKey || click.ctrlKey) void openUrlInDefaultBrowser(url, startEl);
      else void openUrlInInternalBrowser(url, startEl);
    }, true);
  }

  let bypassModelHoldUntil = 0;

  // 1.28 原生「模型」选择弹框内嵌加宽版 Codex 思考等级拖动条（高对比节点 + 切档零自动关闭保活）
  if (CFG.flags.nativeEffortBar !== false) {
    const modelMenuEffort = new ModelMenuEffortIntegrator({
      isDark: () => resolveEffectiveDark(),
      getThemeMode: () => resolveEffectiveThemeMode(),
      isAnimated: () => CFG.motionLevel !== 'off',
      getHostModelContext: () => {
        const liveTrigger = findLiveModelTrigger(null);
        return extractHostModelContext(liveTrigger);
      },
      applyModelSwitch: (opts) => {
        const liveTrigger = findLiveModelTrigger(null);
        return applyHostModelSwitch(liveTrigger, opts);
      },
      captureOpenMenuControllers: (menuEl) => {
        const liveTrigger = findLiveModelTrigger(null);
        return extractOpenMenuControllers([menuEl, liveTrigger]);
      },
      captureTriggerOpenState: () => {
        const liveTrigger = findLiveModelTrigger(null);
        if (!liveTrigger) return () => false;
        const hadAriaExpanded = liveTrigger.getAttribute('aria-expanded') === 'true';
        const hadDataPopupOpen = liveTrigger.hasAttribute('data-popup-open');
        const hadDataOpen = liveTrigger.hasAttribute('data-open');
        // 仅当展开态确实存在的属性翻转成关闭态时，才判定触发器已关，杜绝无属性时的误判
        return () => {
          const cur = findLiveModelTrigger(liveTrigger);
          if (!cur) return false;
          if (hadAriaExpanded && cur.getAttribute('aria-expanded') === 'false') return true;
          if (hadDataPopupOpen && !cur.hasAttribute('data-popup-open')) return true;
          if (hadDataOpen && !cur.hasAttribute('data-open')) return true;
          return false;
        };
      },
      reopenModelMenu: () => {
        // 元素选择器处于打开态时，严禁任何保活逻辑把原生模型选择弹框重新顶出
        if (openMlabHost) return;
        // 安全铁律：若页面上仍有可见且未退场的原生模型选择框，绝对禁止误点触发器把菜单点关再点开
        const existingHost = document.querySelector<HTMLElement>(`[${MODEL_MENU_EFFORT_ATTR}]`);
        const existingMenu = existingHost?.parentElement;
        if (
          existingMenu &&
          existingMenu.isConnected &&
          !existingMenu.hasAttribute('data-closed') &&
          !existingMenu.hasAttribute('data-ending-style') &&
          !existingMenu.hasAttribute('hidden') &&
          existingMenu.getBoundingClientRect().height > 40
        ) {
          return;
        }
        const liveTrigger = findLiveModelTrigger(null);
        if (!liveTrigger || liveTrigger.getAttribute('aria-expanded') === 'true') return;
        bypassModelHoldUntil = performance.now() + 340;
        liveTrigger.click();
        scheduleOwnedTimeout(() => {
          if (disposed || !liveTrigger.isConnected || liveTrigger.getAttribute('aria-expanded') === 'true') return;
          const reopenedHost = document.querySelector<HTMLElement>(`[${MODEL_MENU_EFFORT_ATTR}]`);
          if (reopenedHost && reopenedHost.getBoundingClientRect().height > 10) return;
          bypassModelHoldUntil = performance.now() + 260;
          const rect = liveTrigger.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          liveTrigger.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, clientX: cx, clientY: cy }));
          liveTrigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX: cx, clientY: cy }));
          liveTrigger.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0, clientX: cx, clientY: cy }));
          liveTrigger.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0, clientX: cx, clientY: cy }));
          liveTrigger.click();
        }, 46);
      },
      onModelSwitched: () => {
        modelFocusGuardRef?.notifyModelSwitched({ menuStillOpen: true });
        scheduleOwnedTimeout(() => pullTelemetry(true), 120);
      }
    });
    modelMenuEffort.start();
    disposers.push(() => modelMenuEffort.destroy());
  }

  // 1.3 原创光学宠物伴侣舞台（停靠输入框上沿，最多 6 宠同台互动 + 36 种趣味剧本 + 任务期强制清醒 + 最低模型聊汇）
  let mascotStage: PrismMascotStage | null = null;
  if (CFG.flags.mascot) {
    mascotStage = new PrismMascotStage({
      species: CFG.flags.mascotSpecies || 'prism-sprite',
      duo: Boolean(CFG.flags.mascotDuo),
      roster: Array.isArray(CFG.flags.mascotRoster) ? CFG.flags.mascotRoster : undefined,
      model: CFG.flags.mascotModel || 'auto',
      effort: CFG.flags.mascotEffort || 'low',
      isDark: isDarkInit,
      animated: CFG.motionLevel !== 'off',
      hostAccentRgb: !isCustomThemeOn() && typeof sampleHostThemePrimaryRgb === 'function' ? sampleHostThemePrimaryRgb(document) : null,
      quickChatEnabled: CFG.flags.mascotQuickChat !== false,
      onWarmupAssistant: (req) => {
        if (!CFG.flags.mascot || CFG.flags.mascotPrewarm === false) return;
        if (typeof window.__agyPrismLayer2Bridge !== 'function') return;
        window.__agyPrismLayer2Bridge(
          JSON.stringify({
            docGen: CFG.docGen,
            type: 'mascot_warmup',
            model: req.model,
            effort: req.effort
          })
        );
      },
      onAskAssistant: (req) => {
        if (typeof window.__agyPrismLayer2Bridge !== 'function') {
          mascotStage?.receiveAssistantReply({
            requestId: req.requestId,
            reply: cdpT('宠物助理桥接暂未就绪，请稍后重试 ✦', 'Pet assistant bridge is not ready yet. Please retry ✦'),
            modelUsed: 'offline'
          });
          return;
        }
        const convState = detectCurrentConversationState();
        window.__agyPrismLayer2Bridge(
          JSON.stringify({
            docGen: CFG.docGen,
            type: 'mascot_ask',
            requestId: req.requestId,
            kind: req.kind,
            species: req.species,
            duo: req.duo,
            roster: req.roster,
            question: req.question,
            model: req.model,
            effort: req.effort,
            conversationId: convState.conversationId,
            isNewChat: convState.isNewChat
          })
        );
      }
    });
    disposers.push(() => {
      mascotStage?.destroy();
      mascotStage = null;
    });

    // 主对话编辑器轻量只读打字节律与发送共鸣（跳过侧边栏编辑器）
    const isMainEditorEvent = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      if (!el?.closest) return false;
      if (el.closest('[data-testid="side-question-panel"], [data-side-panel-focus-scope="true"], [data-testid="subagent-tab-conversation"]')) {
        return false;
      }
      return Boolean(el.closest('[data-lexical-editor="true"], [contenteditable="true"]'));
    };
    addListener(
      document,
      'input',
      (ev) => {
        if (isMainEditorEvent(ev.target)) mascotStage?.notifyUserTyping('type');
      },
      true
    );
    addListener(
      document,
      'keydown',
      (ev) => {
        const ke = ev as KeyboardEvent;
        if (
          ke.key === 'Enter' &&
          !ke.shiftKey &&
          !ke.metaKey &&
          !ke.ctrlKey &&
          !ke.altKey &&
          !ke.isComposing &&
          isMainEditorEvent(ke.target)
        ) {
          mascotStage?.notifyUserTyping('submit');
        }
      },
      true
    );
  }

  // 1.4 后台任务完成窗口标题 (N) 未读提醒与统一执行态追踪
  let unreadCompletedCount = 0;
  let lastObservedRunning = false;
  let lastEffectivePhase: TaskProgressSnapshot['phase'] = 'idle';
  let pendingEndTransition: { routeKey: string; atMs: number } | null = null;
  let lastEdgePullAtMs = 0;
  const syncWindowUnreadTitle = () => {
    const base = document.title.replace(/^\(\d+\)\s+/, '');
    document.title = unreadCompletedCount > 0 ? `(${unreadCompletedCount}) ${base}` : base;
  };
  const clearUnread = () => {
    if (unreadCompletedCount > 0) {
      unreadCompletedCount = 0;
      syncWindowUnreadTitle();
    }
  };
  addListener(window, 'focus', clearUnread);
  addListener(document, 'visibilitychange', () => {
    if (document.visibilityState === 'hidden' || document.hidden) {
      clearPopoverCountdownTimer();
    } else {
      clearUnread();
      if (openPopoverHost) schedulePopoverLiveCounters();
    }
  });
  disposers.push(() => {
    unreadCompletedCount = 0;
    syncWindowUnreadTitle();
  });

  // 1.5 自动跟随 Antigravity 宿主原生语言（Settings > Appearance > Language），不再改写宿主 DOM
  let lastReportedHostLocale = '';
  const syncNativeHostLocale = (initial = false) => {
    if (disposed) return;
    const nextLocale = syncCdpPluginLocale();
    const changed = !initial && nextLocale !== lastAppliedPluginLocaleSig;
    lastAppliedPluginLocaleSig = nextLocale;
    if (nextLocale !== lastReportedHostLocale && typeof window.__agyPrismLayer2Bridge === 'function') {
      lastReportedHostLocale = nextLocale;
      try {
        window.__agyPrismLayer2Bridge(
          JSON.stringify({ docGen: CFG.docGen, type: 'host_locale', locale: nextLocale })
        );
      } catch {
        // 忽略桥接初始化前异常
      }
    }
    if (changed) {
      sidebarSwitcherCtrl?.refreshLocale();
      mascotStage?.refreshLocale();
      turnStatsCtrl.refreshLocale();
      for (const bar of document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`)) {
        updateInlineMonitorVisual(bar);
      }
      if (openPopoverHost && refreshOpenPopover) {
        refreshOpenPopover();
      }
      syncLongCodeBlocks();
    }
  };
  syncNativeHostLocale(true);

  const detectCurrentConversationState = (): {
    conversationId?: string;
    isNewChat: boolean;
    routeKey: string;
  } => {
    const urlMatch = location.pathname.match(/\/c\/([a-zA-Z0-9_-]{8,})/);
    const urlCid = urlMatch?.[1];
    const trigger = document.querySelector<HTMLElement>(buildHostSelector('modelSelectorTrigger'));
    const fiberCid = extractHostModelContext(trigger)?.conversationId || detectHostComposerRunState().conversationId;
    const hasTurns = Boolean(
      document.querySelector('[data-testid="user-message"], [data-testid="assistant-message"], [data-testid="agent-response"]')
    );
    const cid = urlCid || fiberCid;
    const isNewChat = !urlCid && !hasTurns;
    const routeKey = isNewChat ? `new:${location.pathname}${location.search}` : `cid:${cid || location.pathname}`;
    return { conversationId: isNewChat ? undefined : cid, isNewChat, routeKey };
  };

  const evaluateCurrentExecutionState = (
    includeEndEdge: boolean
  ): {
    convState: { conversationId?: string; isNewChat: boolean; routeKey: string };
    resolved: EffectiveExecutionState;
  } => {
    const convState = detectCurrentConversationState();
    const host = detectHostComposerRunState();
    const pendingValid = Boolean(
      includeEndEdge &&
        pendingEndTransition &&
        pendingEndTransition.routeKey === convState.routeKey &&
        Date.now() - pendingEndTransition.atMs <= 6000
    );
    const payloadCid =
      telemetry?.conversationId ??
      telemetry?.session?.conversationId ??
      telemetry?.taskProgress?.conversationId ??
      null;
    const resolved = resolveEffectiveExecutionState({
      isNewChat: convState.isNewChat,
      currentConversationId: convState.conversationId,
      payloadConversationId: payloadCid,
      host,
      serverRunState: telemetry?.runState ?? telemetry?.taskProgress?.runState ?? null,
      taskProgress: telemetry?.taskProgress ?? null,
      activeSubagentCount:
        telemetry?.taskProgress?.activeSubagentCount ?? telemetry?.subagentAttribution?.activeSubagentCount ?? 0,
      previousRunning: includeEndEdge ? lastObservedRunning : false,
      pendingEndTransition: pendingValid
    });
    return { convState, resolved };
  };

  const isCompletedHeadlineText = (text?: string | null): boolean =>
    !text || text === '本轮响应已完成' || text === '本輪回應已完成' || text === 'Turn completed';

  const getEffectiveTaskProgressForUi = (): TaskProgressSnapshot | null => {
    const tp = telemetry?.taskProgress ?? null;
    if (!tp) return null;
    const { resolved } = evaluateCurrentExecutionState(false);
    if (tp.phase === resolved.phase) return tp;
    return {
      ...tp,
      phase: resolved.phase,
      headline:
        resolved.phase === 'paused'
          ? tp.totalSteps > 0
            ? cdpT('任务已暂停（{done}/{total}）', 'Task paused ({done}/{total})', { done: tp.completedSteps, total: tp.totalSteps })
            : cdpT('任务已暂停', 'Task paused')
          : resolved.phase === 'waiting_subagent'
            ? tp.headline && !isCompletedHeadlineText(tp.headline)
              ? tp.headline
              : tp.activeSubagentCount
                ? cdpT('等待子代理运行（{count} 个进行中）', 'Waiting for subagents ({count} active)', { count: tp.activeSubagentCount })
                : cdpT('等待子代理运行中', 'Waiting for subagent')
            : resolved.isRunning && !isRunningTaskPhase(tp.phase)
              ? tp.headline && !isCompletedHeadlineText(tp.headline)
                ? tp.headline
                : cdpT('模型思考与推演中', 'Model thinking & reasoning')
              : tp.headline
    };
  };

  const resetSessionTelemetryImmediately = () => {
    turnStatsFlushRetry.cancel();
    if (telemetry) {
      telemetry = {
        ...telemetry,
        conversationId: null,
        runState: null,
        session: null,
        taskProgress: null,
        contextXray: null,
        subagentAttribution: null,
        gitContext: null
      };
    }
    branchLoadSeq += 1;
    branchListCache.clear();
    branchViewState = createDefaultBranchViewState();
    branchAutoFocusPending = false;
    lastAutoLoadedBranchKey = '';
    lastObservedRunning = false;
    lastEffectivePhase = 'idle';
    pendingEndTransition = null;
    for (const bar of document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`)) {
      updateInlineMonitorVisual(bar);
    }
    if (openPopoverHost && refreshOpenPopover) {
      refreshOpenPopover();
    }
    mascotStage?.setTaskRunning(false);
    mascotStage?.setMood('idle');
    mascotStage?.syncConversationProgress({
      phase: 'idle',
      completedSteps: 0,
      totalSteps: 0,
      percent: null,
      toolCallCount: 0,
      isNewChat: true
    });
    interactiveFx.setHorizonState('idle', { immediate: true });
    interactiveFx.setStreamingTps(null);
  };

  const pullTelemetry = (forceRefresh = false) => {
    if (disposed) return;
    if (typeof window.__agyPrismLayer2Bridge === 'function') {
      try {
        const st = detectCurrentConversationState();
        if (st.routeKey !== lastTrackedConversationId) {
          notifyDomTurboConversationChanged(st.routeKey);
          lastTrackedConversationId = st.routeKey;
          if (st.isNewChat) syncActiveConversationId(undefined);
          else if (st.conversationId) syncActiveConversationId(st.conversationId);
          resetSessionTelemetryImmediately();
        }
        window.__agyPrismLayer2Bridge(
          JSON.stringify({
            docGen: CFG.docGen,
            type: 'pull_metrics',
            forceRefresh,
            conversationId: st.conversationId,
            isNewChat: st.isNewChat
          })
        );
      } catch {
        // 忽略桥接瞬态异常
      }
    }
  };

  const closePopover = () => {
    clearPopoverCountdownTimer();
    popoverViz?.destroy();
    popoverViz = null;
    refreshOpenPopover = null;
    compactNotice = '';
    if (openPopoverAnchorBtn) {
      openPopoverAnchorBtn.setAttribute('aria-expanded', 'false');
      openPopoverAnchorBtn = null;
    }
    openPopoverHostBar = null;
    openPopoverTrigger = null;
    openPopoverKind = null;
    popoverBarConfigOpen = false;
    branchLoadSeq += 1;
    branchViewState = createDefaultBranchViewState();
    branchAutoFocusPending = false;
    lastAutoLoadedBranchKey = '';
    if (openPopoverHost) {
      openPopoverHost.remove();
      openPopoverHost = null;
    }
  };

  let ignoreInternalEscapeForMlab = false;
  let stopNativeMenuGuard: (() => void) | null = null;
  let modelHoldGuardRef: ModelHoldGuard | null = null;
  let holdHintCtrlRef: ModelHoldHintController | null = null;
  let modelFocusGuardRef: ModelSwitchFocusGuard | null = null;
  let mlabDidSwitchModel = false;

  const dismissNativeModelMenuSilently = (triggerEl: HTMLElement | null) => {
    const visibleMenu = findVisibleNativeModelMenu();
    const isOpen = Boolean(visibleMenu) || isNativeModelMenuOpen(triggerEl);
    if (!isOpen) return;
    const closers = extractCloseMenuControllers([visibleMenu, triggerEl]);
    for (const closeFn of closers) {
      try {
        closeFn();
      } catch {
        // 忽略已卸载组件的回调异常
      }
    }
    if (isNativeModelMenuOpen(triggerEl)) {
      ignoreInternalEscapeForMlab = true;
      try {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
      } finally {
        ignoreInternalEscapeForMlab = false;
      }
    }
  };

  const armNativeMenuGuard = (triggerEl: HTMLElement) => {
    stopNativeMenuGuard?.();
    const timers: number[] = [];
    const checkAndDismiss = () => {
      if (!openMlabHost) {
        cleanup();
        return;
      }
      if (isNativeModelMenuOpen(triggerEl)) {
        dismissNativeModelMenuSilently(triggerEl);
      }
    };
    const triggerObs = new MutationObserver(() => checkAndDismiss());
    triggerObs.observe(triggerEl, {
      attributes: true,
      attributeFilter: ['aria-expanded']
    });
    const portalObs = new MutationObserver(() => checkAndDismiss());
    if (document.body) {
      portalObs.observe(document.body, { childList: true });
    }
    const cleanup = () => {
      triggerObs.disconnect();
      portalObs.disconnect();
      for (const id of timers) window.clearTimeout(id);
      timers.length = 0;
      if (stopNativeMenuGuard === cleanup) {
        stopNativeMenuGuard = null;
      }
    };
    timers.push(
      window.setTimeout(checkAndDismiss, 16),
      window.setTimeout(checkAndDismiss, 72),
      window.setTimeout(checkAndDismiss, 180),
      window.setTimeout(checkAndDismiss, 360),
      window.setTimeout(cleanup, MODEL_LAB_NATIVE_MENU_GUARD_MS)
    );
    stopNativeMenuGuard = cleanup;
  };

  let geminiFlyHost: HTMLElement | null = null;
  let geminiFlyRaf: number | null = null;
  let geminiLandClearTimer: number | null = null;
  let lastHoldStarOrigin: { x: number; y: number } | null = null;

  const cleanupGeminiStarFlight = () => {
    if (geminiFlyRaf !== null) {
      cancelAnimationFrame(geminiFlyRaf);
      geminiFlyRaf = null;
    }
    if (geminiLandClearTimer !== null) {
      window.clearTimeout(geminiLandClearTimer);
      geminiLandClearTimer = null;
    }
    if (geminiFlyHost) {
      geminiFlyHost.remove();
      geminiFlyHost = null;
    }
    for (const stale of document.querySelectorAll(`#${GEMINI_FLY_HOST_ID}`)) {
      stale.remove();
    }
  };
  disposers.push(cleanupGeminiStarFlight);

  /** 长按慢速爆炸后绽放一颗 3D 立体紫水晶 Gemini 四芒星，保持竖直状态绕 Y 轴立体自转两整圈，再优雅慢缩精准落到元素选择器顶栏星位持续闪烁 */
  const launchGeminiStarToModelLab = (
    start: { x: number; y: number },
    mount: HTMLElement,
    popupLeft: number,
    popupBottom: number
  ) => {
    cleanupGeminiStarFlight();
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    const sparkleEl = mount.querySelector<HTMLElement>('.mlab-sparkle');
    const panelEl = mount.querySelector<HTMLElement>('.mlab-panel');
    if (!sparkleEl) return;

    if (CFG.motionLevel === 'off' || reducedMotion) {
      sparkleEl.classList.remove('is-awaiting-landing');
      sparkleEl.classList.add('is-landed');
      return;
    }

    // 初算元素选择器顶栏星位静止坐标，并在面板展开完成后实时校准为 sparkleEl.getBoundingClientRect() 精确中心
    let relX = 0;
    let relY = 0;
    let cur: HTMLElement | null = sparkleEl;
    while (cur && cur !== mount) {
      relX += cur.offsetLeft;
      relY += cur.offsetTop;
      cur = cur.offsetParent as HTMLElement | null;
    }
    const mountW = mount.offsetWidth || 548;
    const mountH = mount.offsetHeight || 340;
    const popupTop = window.innerHeight - popupBottom - mountH;
    let targetX = popupLeft + relX + (sparkleEl.offsetWidth || 24) * 0.5;
    let targetY = popupTop + relY + (sparkleEl.offsetHeight || 24) * 0.5;

    // 爆炸后立体大四芒星绽放亮相的视觉黄金点（位于元素选择器中前上方）
    const heroX = Math.max(96, Math.min(window.innerWidth - 96, popupLeft + mountW * 0.5));
    const heroY = Math.max(96, Math.min(window.innerHeight - 120, popupTop + mountH * 0.44));

    sparkleEl.classList.add('is-awaiting-landing');

    const host = document.createElement('div');
    host.id = GEMINI_FLY_HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483090;pointer-events:none;';
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        *, *::before, *::after { box-sizing: border-box; }
        .gfly-halo {
          position: fixed;
          left: 0;
          top: 0;
          width: 210px;
          height: 210px;
          border-radius: 50%;
          pointer-events: none;
          opacity: 0;
          will-change: transform, opacity;
          background:
            radial-gradient(circle, rgba(250, 245, 255, 0.88) 0%, rgba(168, 85, 247, 0.48) 30%, rgba(124, 58, 237, 0.30) 58%, rgba(99, 102, 241, 0.14) 76%, transparent 100%);
          filter: blur(10px);
        }
        .gfly-rays {
          position: fixed;
          left: 0;
          top: 0;
          width: 240px;
          height: 240px;
          pointer-events: none;
          opacity: 0;
          will-change: transform, opacity;
          background:
            radial-gradient(ellipse 50% 2.6% at 50% 50%, rgba(255, 255, 255, 0.96) 0%, rgba(192, 132, 252, 0.78) 46%, transparent 100%),
            radial-gradient(ellipse 2.6% 50% at 50% 50%, rgba(255, 255, 255, 0.96) 0%, rgba(147, 51, 234, 0.78) 46%, transparent 100%);
        }
        /* 外层负责定位/缩放/透明度与 3D 透视，不放 filter 以免扁平化内部 preserve-3d */
        .gfly-stage {
          position: fixed;
          left: 0;
          top: 0;
          width: 140px;
          height: 140px;
          pointer-events: none;
          opacity: 0;
          perspective: 760px;
          will-change: transform, opacity;
        }
        .gfly-star-3d {
          position: relative;
          width: 100%;
          height: 100%;
          transform-style: preserve-3d;
          will-change: transform;
        }
        .gfly-layer {
          position: absolute;
          inset: 0;
          pointer-events: none;
        }
        /* 5 层真实 Z 轴厚度紫水晶实体堆叠：侧转至 90° 时依然呈现清晰 12px 紫晶厚壁而不成纸片 */
        .gfly-layer-back {
          transform: translateZ(-6px) rotateY(180deg);
          filter: drop-shadow(0 6px 16px rgba(59, 7, 100, 0.46));
        }
        .gfly-layer-d1 { transform: translateZ(-3.5px); }
        .gfly-layer-core { transform: translateZ(0px); }
        .gfly-layer-d2 { transform: translateZ(3.5px); }
        .gfly-layer-front {
          transform: translateZ(6px);
          filter:
            drop-shadow(0 0 14px rgba(168, 85, 247, 0.88))
            drop-shadow(0 0 28px rgba(192, 132, 252, 0.62));
        }
        .gfly-layer-glare {
          transform: translateZ(6.8px);
          opacity: 0;
          filter: drop-shadow(0 0 12px rgba(255, 255, 255, 0.95));
        }
        .gfly-trail {
          position: fixed;
          left: 0;
          top: 0;
          width: 140px;
          height: 140px;
          pointer-events: none;
          opacity: 0;
          perspective: 760px;
          will-change: transform, opacity;
          filter:
            drop-shadow(0 0 14px rgba(168, 85, 247, 0.78))
            drop-shadow(0 0 24px rgba(139, 92, 246, 0.52));
        }
        svg { width: 100%; height: 100%; display: block; }
      </style>
      <div class="gfly-halo"></div>
      <div class="gfly-rays"></div>
      <div class="gfly-trail gfly-trail-3">${renderGeminiStarSvg('gfly-svg-t3')}</div>
      <div class="gfly-trail gfly-trail-2">${renderGeminiStarSvg('gfly-svg-t2')}</div>
      <div class="gfly-trail gfly-trail-1">${renderGeminiStarSvg('gfly-svg-t1')}</div>
      <div class="gfly-stage">
        <div class="gfly-star-3d">
          <div class="gfly-layer gfly-layer-back">${renderGeminiStarSvg('gfly-svg-back')}</div>
          <div class="gfly-layer gfly-layer-d1">${renderGeminiStarDepthSvg('gfly-svg-d1', '#4C1D95')}</div>
          <div class="gfly-layer gfly-layer-core">${renderGeminiStarDepthSvg('gfly-svg-core', '#7E22CE')}</div>
          <div class="gfly-layer gfly-layer-d2">${renderGeminiStarDepthSvg('gfly-svg-d2', '#9333EA')}</div>
          <div class="gfly-layer gfly-layer-front">${renderGeminiStarSvg('gfly-svg-front')}</div>
          <div class="gfly-layer gfly-layer-glare">${renderGeminiStarDepthSvg('gfly-svg-glare', '#FAF5FF')}</div>
        </div>
      </div>
    `;
    document.body.appendChild(host);
    geminiFlyHost = host;

    const haloEl = shadow.querySelector<HTMLElement>('.gfly-halo');
    const raysEl = shadow.querySelector<HTMLElement>('.gfly-rays');
    const stageEl = shadow.querySelector<HTMLElement>('.gfly-stage');
    const star3dEl = shadow.querySelector<HTMLElement>('.gfly-star-3d');
    const glareEl = shadow.querySelector<HTMLElement>('.gfly-layer-glare');
    const trail1El = shadow.querySelector<HTMLElement>('.gfly-trail-1');
    const trail2El = shadow.querySelector<HTMLElement>('.gfly-trail-2');
    const trail3El = shadow.querySelector<HTMLElement>('.gfly-trail-3');

    // 三段慢镜头竖直 3D 立体演出（全程严格只转一整圈 0° -> 360°，全程 pointer-events:none 不阻挡操作）：
    // 1) 0 ~ 1200ms（1.2s 慢速炸出）：正面竖直从爆炸中心缓缓升腾舒展为 ~158px 立体紫水晶 Gemini 四芒星
    // 2) 1200 ~ 2500ms（1.3s）：保持竖直状态绕 Y 轴缓慢立体自转恰好一整圈（rotateY: 0° -> 360°）
    // 3) 2500 ~ 3700ms（1.2s）：不再继续旋转，保持竖直正面慢慢缩小（158px -> 22px）精准落到元素选择器顶栏星位
    const BLOOM_END_MS = 1200;
    const SPIN_ONE_TURN_END_MS = 2500;
    const TOTAL_MS = 3700;
    const startTs = performance.now();

    const evalState = (ms: number, endX: number, endY: number) => {
      const clampedMs = Math.max(0, Math.min(TOTAL_MS, ms));
      if (clampedMs <= BLOOM_END_MS) {
        const t = clampedMs / BLOOM_END_MS;
        // 慢镜头柔和绽放曲线：保持正面竖直浮现，不提前旋转
        const ease = 1 - Math.pow(1 - t, 3);
        const overshoot = Math.sin(t * Math.PI) * 0.08;
        const x = start.x + (heroX - start.x) * ease;
        const y = start.y + (heroY - start.y) * ease - Math.sin(t * Math.PI) * 30;
        const scale = 0.14 + ease * 0.99 + overshoot;
        const rotY = 0;
        const tiltX = 10 - ease * 2;
        const op = Math.min(1, t * 2.2);
        return { x, y, scale, rotY, tiltX, op, phase: 'bloom' as const, flyT: 0 };
      }

      if (clampedMs <= SPIN_ONE_TURN_END_MS) {
        const t = (clampedMs - BLOOM_END_MS) / (SPIN_ONE_TURN_END_MS - BLOOM_END_MS);
        const breathe = Math.sin(t * Math.PI * 2) * 0.04;
        const x = heroX;
        const y = heroY - Math.sin(t * Math.PI) * 5;
        const scale = 1.13 + breathe;
        // 竖直状态绕 Y 轴缓慢立体旋转恰好一整圈（360deg，耗时 1300ms）
        const rotProgress = t - Math.sin(t * Math.PI * 2) * 0.025;
        const rotY = rotProgress * 360;
        const tiltX = 8 + Math.sin(t * Math.PI * 2) * 3.5;
        return { x, y, scale, rotY, tiltX, op: 1, phase: 'spin' as const, flyT: 0 };
      }

      const rawFlyT = (clampedMs - SPIN_ONE_TURN_END_MS) / (TOTAL_MS - SPIN_ONE_TURN_END_MS);
      const t = Math.max(0, Math.min(1, rawFlyT));
      const u = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const inv = 1 - u;
      const ctrlX = (heroX + endX) * 0.5 - 48;
      const ctrlY = Math.min(heroY, endY) - 68;
      const x = inv * inv * heroX + 2 * inv * u * ctrlX + u * u * endX;
      const y = inv * inv * heroY + 2 * inv * u * ctrlY + u * u * endY;
      // 从 1.13（~158px）慢慢缩小至 0.16（~22.4px），不再多转圈（锁定 rotY = 360° 正面平稳落位）
      const scale = 1.13 * Math.pow(0.16 / 1.13, u);
      const rotY = 360;
      const tiltX = 8 * (1 - u);
      const op = t > 0.95 ? Math.max(0, 1 - (t - 0.95) / 0.05) : 1;
      return { x, y, scale, rotY, tiltX, op, phase: 'shrink' as const, flyT: t };
    };

    const step = () => {
      if (!openMlabHost || !geminiFlyHost) {
        cleanupGeminiStarFlight();
        return;
      }
      const elapsed = performance.now() - startTs;

      // 元素选择器弹入（380ms）结束后实时读取 sparkleEl 真实中心，确保 100% 像素级精准落位
      if (elapsed >= 360 && sparkleEl.isConnected) {
        const liveRect = sparkleEl.getBoundingClientRect();
        if (liveRect.width > 0 && liveRect.height > 0) {
          targetX = liveRect.left + liveRect.width * 0.5;
          targetY = liveRect.top + liveRect.height * 0.5;
        }
      }

      const main = evalState(elapsed, targetX, targetY);
      // 随 Y 轴立体转角动态折射镜面闪光（晶面掠过 45°/135°/225°/315° 受光角时高光微闪）
      const specFlash = Math.pow(Math.abs(Math.sin((main.rotY * Math.PI) / 90)), 3);

      if (haloEl) {
        const haloOp =
          main.phase === 'bloom'
            ? main.op * 0.80
            : main.phase === 'spin'
              ? 0.78 + specFlash * 0.18
              : Math.max(0, (1 - main.flyT * 1.05) * 0.78);
        const haloScale = main.scale * (1.14 + specFlash * 0.08);
        haloEl.style.opacity = haloOp.toFixed(2);
        haloEl.style.transform = `translate3d(${main.x.toFixed(1)}px, ${main.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${haloScale.toFixed(3)})`;
      }
      if (raysEl) {
        const raysOp =
          main.phase === 'bloom'
            ? main.op * 0.78
            : main.phase === 'spin'
              ? 0.58 + specFlash * 0.36
              : Math.max(0, (1 - main.flyT * 1.35) * 0.72);
        raysEl.style.opacity = raysOp.toFixed(2);
        // 十字射线同样保持竖直水平不打转，仅随立体镜面受光缩放呼吸
        raysEl.style.transform = `translate3d(${main.x.toFixed(1)}px, ${main.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${(main.scale * (0.98 + specFlash * 0.20)).toFixed(3)})`;
      }
      if (stageEl) {
        stageEl.style.opacity = main.op.toFixed(2);
        stageEl.style.transform = `translate3d(${main.x.toFixed(1)}px, ${main.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${main.scale.toFixed(3)})`;
      }
      if (star3dEl) {
        star3dEl.style.transform = `rotateX(${main.tiltX.toFixed(1)}deg) rotateY(${main.rotY.toFixed(1)}deg)`;
      }
      if (glareEl) {
        glareEl.style.opacity = (specFlash * 0.36).toFixed(2);
      }

      // 慢缩落位阶段拖拽 3 颗竖直 3D 紫晶残影
      const trails: Array<[HTMLElement | null, number, number]> = [
        [trail1El, 75, 0.48],
        [trail2El, 155, 0.30],
        [trail3El, 235, 0.18]
      ];
      for (const [el, lagMs, baseOp] of trails) {
        if (!el) continue;
        if (main.phase !== 'shrink' || elapsed - lagMs < SPIN_ONE_TURN_END_MS) {
          el.style.opacity = '0';
          continue;
        }
        const st = evalState(elapsed - lagMs, targetX, targetY);
        const fade = Math.max(0, 1 - main.flyT * 0.92);
        el.style.opacity = (baseOp * fade).toFixed(2);
        el.style.transform = `translate3d(${st.x.toFixed(1)}px, ${st.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${(st.scale * 0.86).toFixed(3)}) rotateY(${st.rotY.toFixed(1)}deg)`;
      }

      if (elapsed >= TOTAL_MS) {
        cleanupGeminiStarFlight();
        sparkleEl.classList.remove('is-awaiting-landing');
        sparkleEl.classList.add('is-landed');
        panelEl?.classList.add('is-star-landed');
        interactiveFx.triggerPrismBurst(targetX, targetY, 18);
        geminiLandClearTimer = window.setTimeout(() => {
          geminiLandClearTimer = null;
          panelEl?.classList.remove('is-star-landed');
        }, 760);
        return;
      }
      geminiFlyRaf = requestAnimationFrame(step);
    };
    geminiFlyRaf = requestAnimationFrame(step);
  };

  const closeModelLabPopup = () => {
    const wasOpen = Boolean(openMlabHost);
    const wasSwitched = mlabDidSwitchModel;
    mlabDidSwitchModel = false;
    cleanupGeminiStarFlight();
    stopNativeMenuGuard?.();
    activeMlabWidget?.destroy();
    activeMlabWidget = null;
    if (openMlabHost) {
      openMlabHost.remove();
      openMlabHost = null;
    }
    // 同时清理可能来自旧版热重载残留的孤儿元素选择器节点，杜绝双层叠盖
    for (const stale of document.querySelectorAll(`#${MLAB_HOST_ID}`)) {
      stale.remove();
    }
    if (wasOpen) {
      modelFocusGuardRef?.notifyModelLabClosed(wasSwitched);
    }
  };

  const closeCtxMenu = () => {
    refreshOpenBarMenu = null;
    if (openMenuHost) {
      openMenuHost.remove();
      openMenuHost = null;
    }
  };

  const resolveInlineBarItems = (): InlineBarItemsSettings => {
    const raw = CFG.flags.inlineBarItems;
    return {
      context: raw?.context !== false,
      speed: raw?.speed !== false,
      tokens: raw?.tokens !== false,
      task: typeof raw?.task === 'boolean' ? raw.task : CFG.flags.taskProgress !== false,
      repos: raw?.repos !== false
    };
  };

  const refreshAllInlineBars = () => {
    document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`).forEach((b) => {
      const comp = b.closest<HTMLElement>(buildHostSelector('composerCard'));
      applyBarDensity(b, comp);
      updateInlineMonitorVisual(b);
    });
    refreshOpenPopover?.();
    refreshOpenBarMenu?.();
  };

  const applyInlineBarItemToggle = (key: keyof InlineBarItemsSettings): boolean => {
    const cur = resolveInlineBarItems();
    const next: InlineBarItemsSettings = { ...cur, [key]: !cur[key] };
    if (!next.context && !next.speed && !next.tokens && !next.task && !next.repos) {
      showHostToast(
        cdpT(
          '至少保留 1 项显示；如需隐藏整条底栏请在设置中关闭「对话统计胶囊」',
          'Keep at least 1 item visible; disable "Chat telemetry pills" in Settings to hide the bar'
        )
      );
      return false;
    }
    CFG.flags.inlineBarItems = next;
    CFG.flags.taskProgress = next.task;
    refreshAllInlineBars();
    if (typeof window.__agyPrismLayer2Bridge === 'function') {
      window.__agyPrismLayer2Bridge(
        JSON.stringify({ docGen: CFG.docGen, type: 'update_inline_bar_items', items: next })
      );
    }
    return true;
  };

  const openInlineBarCustomizeMenu = (
    clientX: number,
    clientY: number,
    barHostEl: HTMLElement,
    triggerEl: HTMLElement | null
  ) => {
    closeCtxMenu();
    const isDark = resolveEffectiveDark();
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483060;pointer-events:none;';
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    openMenuHost = host;

    const menuBg = resolveOpaquePopupBg(CFG.themeMode, isDark);
    const border = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(15, 23, 42, 0.14)';
    const borderSub = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';
    const fg = isDark ? '#eceef2' : '#0f172a';
    const muted = isDark ? '#94a3b8' : '#64748b';
    const hoverBg = isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(15, 23, 42, 0.05)';
    const accentBg = isDark ? '#38bdf8' : '#0284c7';

    const specs: Array<{ key: keyof InlineBarItemsSettings; label: string; desc: string }> = [
      { key: 'context', label: cdpT('上下文占用', 'Context usage'), desc: cdpT('百分比圆环', 'Usage ring') },
      { key: 'speed', label: cdpT('输出速度', 'Output speed'), desc: 'tok/s' },
      { key: 'tokens', label: cdpT('会话总 Token', 'Session tokens'), desc: cdpT('累计用量', 'Total tokens') },
      { key: 'task', label: cdpT('实时任务进度', 'Task progress'), desc: cdpT('步骤与计时', 'Steps & timer') },
      { key: 'repos', label: cdpT('项目仓库与分支', 'Folders & branches'), desc: cdpT('多目录与 Git', 'Multi-repo Git') }
    ];

    const menuW = 224;
    const estH = 262;
    const left = Math.max(10, Math.min(window.innerWidth - menuW - 10, clientX - 16));
    let resolvedTop = clientY - estH - 8 >= 10
      ? clientY - estH - 8
      : Math.max(10, Math.min(window.innerHeight - estH - 10, clientY + 8));
    let calibratedTop = false;

    const renderMenu = () => {
      const items = resolveInlineBarItems();
      shadow.innerHTML = `
        <style>
          *, *::before, *::after { box-sizing: border-box; }
          .bm-panel {
            position: fixed;
            left: ${Math.round(left)}px;
            top: ${Math.round(resolvedTop)}px;
            width: ${menuW}px;
            pointer-events: auto;
            background: ${menuBg};
            border: 1px solid ${border};
            border-radius: 10px;
            box-shadow: 0 14px 36px rgba(0, 0, 0, ${isDark ? '0.52' : '0.16'});
            padding: 6px;
            color: ${fg};
            font: 11px/1.35 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
          }
          .bm-head {
            display: flex; align-items: center; justify-content: space-between;
            padding: 3px 6px 6px; border-bottom: 1px solid ${borderSub}; margin-bottom: 4px;
          }
          .bm-title { font-weight: 700; font-size: 11px; color: ${fg}; }
          .bm-sub { font-size: 9.5px; color: ${muted}; }
          .bm-item {
            appearance: none; width: 100%; border: 0; background: transparent;
            display: flex; align-items: center; gap: 8px;
            padding: 6px 7px; border-radius: 6.5px;
            color: ${fg}; font: inherit; text-align: left; cursor: pointer;
            transition: background-color 120ms ease;
          }
          .bm-item:hover { background: ${hoverBg}; }
          .bm-box {
            width: 14px; height: 14px; border-radius: 4px; flex-shrink: 0;
            display: inline-flex; align-items: center; justify-content: center;
            border: 1px solid ${border}; font-size: 9.5px; font-weight: 700; color: #fff;
          }
          .bm-item.is-on .bm-box { background: ${accentBg}; border-color: transparent; }
          .bm-copy { flex: 1; min-width: 0; display: flex; align-items: baseline; justify-content: space-between; gap: 6px; }
          .bm-lbl { font-weight: 500; white-space: nowrap; }
          .bm-desc { font-size: 9.5px; color: ${muted}; white-space: nowrap; }
          .bm-foot {
            border-top: 1px solid ${borderSub}; margin-top: 4px; padding-top: 4px;
          }
          .bm-action {
            appearance: none; width: 100%; border: 0; background: transparent;
            display: flex; align-items: center; justify-content: space-between;
            padding: 5.5px 7px; border-radius: 6.5px;
            color: ${isDark ? '#7dd3fc' : '#0369a1'}; font: 600 10.5px/1.3 inherit; cursor: pointer;
          }
          .bm-action:hover { background: ${hoverBg}; }
        </style>
        <div class="bm-panel" role="menu" aria-label="${escapeHtml(cdpT('自定义底栏展示项', 'Customize inline bar items'))}">
          <div class="bm-head">
            <span class="bm-title">${escapeHtml(cdpT('底栏展示项', 'Inline Bar Items'))}</span>
            <span class="bm-sub">${escapeHtml(cdpT('即时生效', 'Live'))}</span>
          </div>
          ${specs
            .map((sp) => {
              const checked = items[sp.key];
              return `<button type="button" class="bm-item${checked ? ' is-on' : ''}" role="menuitemcheckbox" aria-checked="${checked ? 'true' : 'false'}" data-bm-key="${sp.key}">
                <span class="bm-box" aria-hidden="true">${checked ? '✓' : ''}</span>
                <span class="bm-copy"><span class="bm-lbl">${escapeHtml(sp.label)}</span><span class="bm-desc">${escapeHtml(sp.desc)}</span></span>
              </button>`;
            })
            .join('')}
          <div class="bm-foot">
            <button type="button" class="bm-action" data-bm-open-repos="1">
              <span>${escapeHtml(cdpT('查看项目文件夹与分支', 'View project folders & branches'))}</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      `;
      for (const btn of shadow.querySelectorAll<HTMLButtonElement>('[data-bm-key]')) {
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const key = btn.dataset.bmKey as keyof InlineBarItemsSettings | undefined;
          if (key) applyInlineBarItemToggle(key);
        });
      }
      shadow.querySelector<HTMLButtonElement>('[data-bm-open-repos]')?.addEventListener('click', (ev) => {
        ev.stopPropagation();
        closeCtxMenu();
        const anchorBtn =
          barHostEl.shadowRoot?.querySelector<HTMLElement>('.unit-git:not(.is-user-hidden)') ||
          barHostEl.shadowRoot?.querySelector<HTMLElement>('.unit:not(.is-user-hidden)') ||
          barHostEl;
        toggleStandalonePopover(anchorBtn, barHostEl, triggerEl, 'repos');
      });
      if (!calibratedTop) {
        calibratedTop = true;
        const panelEl = shadow.querySelector<HTMLElement>('.bm-panel');
        const realH = panelEl?.getBoundingClientRect().height || 0;
        if (panelEl && realH > 0) {
          resolvedTop = clientY - realH - 8 >= 10
            ? clientY - realH - 8
            : Math.max(10, Math.min(window.innerHeight - realH - 10, clientY + 8));
          panelEl.style.top = `${Math.round(resolvedTop)}px`;
        }
      }
    };

    refreshOpenBarMenu = renderMenu;
    renderMenu();
  };

  disposers.push(closePopover, closeModelLabPopup, closeCtxMenu);

  // 2. 三个完全独立专属弹框（点击哪个弹出哪个，互不合并，无顶部标题栏）
  const toggleStandalonePopover = (
    anchorBtn: HTMLElement,
    anchorHostEl: HTMLElement,
    triggerEl: HTMLElement | null,
    kind: PopKind
  ) => {
    // 再次点击同一个按钮则收起
    if (openPopoverHost && openPopoverAnchorBtn === anchorBtn && openPopoverKind === kind) {
      closePopover();
      return;
    }
    // 切换到另外的按钮时彻底关闭前一个独立弹框，按新按钮坐标独立打开
    if (openPopoverHost) {
      closePopover();
    }

    closeModelLabPopup();
    closeCtxMenu();

    const host = document.createElement('div');
    host.id = POPOVER_HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none;';
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);

    openPopoverHost = host;
    openPopoverAnchorBtn = anchorBtn;
    openPopoverHostBar = anchorHostEl;
    openPopoverTrigger = triggerEl;
    openPopoverKind = kind;
    anchorBtn.setAttribute('aria-expanded', 'true');

    const resolveEffectiveBranchRepoPath = (): string | null => {
      const workspaces = buildFallbackWorkspaces(telemetry?.gitContext ?? null);
      const gitWorkspaces = workspaces.filter((w) => w.isGitRepo);
      if (branchViewState.activeRepoPath && gitWorkspaces.some((w) => w.path === branchViewState.activeRepoPath)) {
        return branchViewState.activeRepoPath;
      }
      if (workspaces.length === 1 && gitWorkspaces.length === 1) {
        return gitWorkspaces[0].path;
      }
      return null;
    };

    const loadBranchesForRepo = async (
      repoPath: string,
      opts?: { force?: boolean; preserveBanner?: boolean }
    ) => {
      const seq = ++branchLoadSeq;
      const cached = !opts?.force ? branchListCache.get(repoPath) ?? null : null;
      branchViewState = {
        ...branchViewState,
        data: cached ?? (branchViewState.data?.repoPath === repoPath ? branchViewState.data : null),
        loading: !cached && !(branchViewState.data?.repoPath === repoPath),
        error: '',
        ...(opts?.preserveBanner ? {} : { banner: null })
      };
      renderPop();

      const activeCid = detectCurrentConversationState().conversationId;
      const res = await requestBridge<GitBranchListResult>(
        'git_list_branches',
        { repoPath, ...(activeCid ? { conversationId: activeCid } : {}) },
        'git_list_branches_result',
        12_000
      );
      if (disposed || seq !== branchLoadSeq || !openPopoverHost || openPopoverKind !== 'repos') return;
      if (resolveEffectiveBranchRepoPath() !== repoPath) return;

      if (res?.ok) {
        branchListCache.set(repoPath, res);
        const hadData = branchViewState.data?.repoPath === repoPath;
        const defaultIdx = !branchViewState.query.trim() && res.branches.length > 1 && res.branches[0]?.isCurrent ? 1 : 0;
        branchViewState = {
          ...branchViewState,
          data: res,
          loading: false,
          error: '',
          ...(!hadData ? { selectedIndex: defaultIdx } : {})
        };
      } else {
        branchViewState = {
          ...branchViewState,
          loading: false,
          error: res?.error || cdpT('无法读取仓库分支列表', 'Failed to load repository branches')
        };
      }
      renderPop();
    };

    const openRepoBranchSwitcher = (repoPath: string) => {
      branchViewState = {
        ...createDefaultBranchViewState(),
        activeRepoPath: repoPath,
        data: branchListCache.get(repoPath) ?? null
      };
      branchAutoFocusPending = true;
      renderPop();
      void loadBranchesForRepo(repoPath, { force: true });
    };

    const applyOptimisticBranchUpdate = (repoPath: string, nextBranch: string) => {
      const gc = telemetry?.gitContext;
      if (!gc || !nextBranch) return;
      const updatedWorkspaces = Array.isArray(gc.workspaces)
        ? gc.workspaces.map((w) => (w.path === repoPath ? { ...w, branch: nextBranch } : w))
        : undefined;
      const primaryGit =
        updatedWorkspaces?.find((w) => w.isGitRepo && w.branch) ??
        updatedWorkspaces?.find((w) => w.isGitRepo);
      telemetry = {
        ...telemetry!,
        gitContext: {
          ...gc,
          ...(updatedWorkspaces ? { workspaces: updatedWorkspaces } : {}),
          branch:
            primaryGit?.branch ??
            (gc.worktreePath === repoPath ? nextBranch : gc.branch)
        }
      };
      for (const bar of document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`)) {
        updateInlineMonitorVisual(bar);
      }
    };

    const performBranchSwitch = async (params: {
      repoPath: string;
      target: string;
      kind: 'local' | 'remote' | 'create';
      autoStash?: boolean;
    }) => {
      if (branchViewState.switchingRef || branchViewState.fetching) return;
      branchViewState = {
        ...branchViewState,
        switchingRef: params.target,
        banner: null
      };
      renderPop();

      const activeCid = detectCurrentConversationState().conversationId;
      const res = await requestBridge<GitBranchSwitchResult & { branchList?: GitBranchListResult }>(
        'git_switch_branch',
        {
          repoPath: params.repoPath,
          target: params.target,
          kind: params.kind,
          ...(params.autoStash ? { autoStash: true } : {}),
          ...(activeCid ? { conversationId: activeCid } : {})
        },
        'git_switch_branch_result',
        22_000
      );
      if (disposed || !openPopoverHost || openPopoverKind !== 'repos') {
        branchViewState.switchingRef = null;
        if (res?.ok && res.branch) {
          applyOptimisticBranchUpdate(params.repoPath, res.branch);
          showHostToast(res.message);
        }
        return;
      }

      if (res?.ok) {
        if (res.branchList?.ok) {
          branchListCache.set(params.repoPath, res.branchList);
        }
        if (res.branch) {
          applyOptimisticBranchUpdate(params.repoPath, res.branch);
        }
        branchViewState = {
          ...branchViewState,
          query: '',
          scope: 'all',
          openMenu: '',
          detailOpen: false,
          selectedIndex: res.branchList?.branches && res.branchList.branches.length > 1 && res.branchList.branches[0]?.isCurrent ? 1 : 0,
          renderLimit: 120,
          switchingRef: null,
          data: res.branchList?.ok ? res.branchList : branchViewState.data,
          banner: {
            tone: 'ok',
            message: res.message || cdpT('已切换至 {branch}', 'Switched to {branch}', { branch: res.branch }),
            ...(res.stashed ? { stashPopHint: true } : {})
          }
        };
        showHostToast(branchViewState.banner!.message);
        renderPop();
        if (!res.branchList?.ok) {
          void loadBranchesForRepo(params.repoPath, { force: true, preserveBanner: true });
        }
      } else if (res?.code === 'dirty_conflict') {
        branchViewState = {
          ...branchViewState,
          switchingRef: null,
          banner: {
            tone: 'danger',
            message: res.message || cdpT('本地未提交改动与目标分支存在冲突', 'Uncommitted changes conflict with target branch'),
            conflictRetry: {
              repoPath: params.repoPath,
              target: params.target,
              kind: params.kind,
              files: res.conflictFiles ?? []
            }
          }
        };
        renderPop();
      } else {
        branchViewState = {
          ...branchViewState,
          switchingRef: null,
          banner: {
            tone: 'danger',
            message: res?.message || res?.error || cdpT('切换分支失败', 'Failed to switch branch')
          }
        };
        renderPop();
      }
    };

    const performBranchFetch = async (repoPath: string) => {
      if (branchViewState.fetching || branchViewState.switchingRef) return;
      branchViewState = {
        ...branchViewState,
        fetching: true,
        banner: null
      };
      renderPop();

      const activeCid = detectCurrentConversationState().conversationId;
      const res = await requestBridge<GitBranchFetchResult & { branchList?: GitBranchListResult }>(
        'git_fetch_branches',
        { repoPath, ...(activeCid ? { conversationId: activeCid } : {}) },
        'git_fetch_branches_result',
        30_000
      );
      if (disposed || !openPopoverHost || openPopoverKind !== 'repos') {
        branchViewState.fetching = false;
        return;
      }
      if (res?.ok) {
        if (res.branchList?.ok) branchListCache.set(repoPath, res.branchList);
        branchViewState = {
          ...branchViewState,
          fetching: false,
          data: res.branchList?.ok ? res.branchList : branchViewState.data,
          banner: {
            tone: 'ok',
            message: res.message || cdpT('已同步远端分支', 'Remote branches synced')
          }
        };
        renderPop();
        if (!res.branchList?.ok) {
          void loadBranchesForRepo(repoPath, { force: true, preserveBanner: true });
        }
      } else {
        branchViewState = {
          ...branchViewState,
          fetching: false,
          banner: {
            tone: 'danger',
            message: res?.message || res?.error || cdpT('拉取远端分支失败', 'Failed to fetch remote branches')
          }
        };
        renderPop();
      }
    };

    const renderPop = () => {
      if (!openPopoverKind) return;
      const isDark = resolveEffectiveDark();
      const s = telemetry?.session ?? null;
      const modelLabel =
        (s?.modelName && s.modelName !== 'Unknown' ? s.modelName : '') ||
        (openPopoverTrigger?.textContent || '').replace(/∨/g, '').trim() ||
        cdpT('当前模型', 'Current Model');

      const composerBox = anchorHostEl.closest<HTMLElement>(
        '.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'
      );
      const boxRect = composerBox ? composerBox.getBoundingClientRect() : anchorHostEl.getBoundingClientRect();
      const panelW = Math.min(getPopoverWidth(openPopoverKind), window.innerWidth - 24);

      const isCompactReposPop = openPopoverKind === 'repos';
      const gitPillEl = isCompactReposPop
        ? anchorHostEl.shadowRoot?.querySelector<HTMLElement>('.unit-git:not(.is-user-hidden)') || null
        : null;
      const gitPillRect = gitPillEl ? gitPillEl.getBoundingClientRect() : null;
      const useGitAnchor = Boolean(gitPillRect && gitPillRect.width > 0 && gitPillRect.height > 0);
      // 仓库与分支浮层（408×416）右对齐紧贴底栏 ⑂ main 胶囊上方 8px 并按结果数量自顶向下收缩；其余 4 弹框保持 616×560 居中对齐
      const desiredLeft = isCompactReposPop
        ? (useGitAnchor ? gitPillRect!.right : boxRect.right - 14) - panelW
        : boxRect.left + (boxRect.width - panelW) * 0.5;
      const left = Math.max(12, Math.min(window.innerWidth - panelW - 12, desiredLeft));
      const anchorTop = isCompactReposPop && useGitAnchor ? gitPillRect!.top : boxRect.top;
      const bottom = Math.max(12, window.innerHeight - anchorTop + (isCompactReposPop ? 8 : 10));
      const maxAvailH = Math.max(240, Math.min(window.innerHeight - 24, anchorTop - 14));
      const panelH = Math.min(
        isCompactReposPop ? COMPACT_REPOS_POPOVER_MAX_HEIGHT : UNIFIED_POPOVER_HEIGHT,
        maxAvailH
      );
      const panelHeightRule = isCompactReposPop ? `max-height:${panelH}px;` : `height:${panelH}px;`;

      const effectiveBranchRepoPath = openPopoverKind === 'repos' ? resolveEffectiveBranchRepoPath() : null;
      const bodyHtml = renderPopoverBodyHtml({
        kind: openPopoverKind,
        isDark,
        themeMode: CFG.themeMode,
        session: s,
        taskProgress: getEffectiveTaskProgressForUi(),
        gitContext: telemetry?.gitContext ?? null,
        branchView: effectiveBranchRepoPath ? { ...branchViewState, activeRepoPath: effectiveBranchRepoPath } : branchViewState,
        inlineBarItems: resolveInlineBarItems(),
        barConfigOpen: popoverBarConfigOpen,
        contextXray: telemetry?.contextXray ?? null,
        subagentAttribution: telemetry?.subagentAttribution ?? null,
        ...telemetry?.telemetryFlags,
        effortSliderEnabled: CFG.flags.effortSlider !== false,
        quotaGroups: telemetry?.groups ?? [],
        quotaState: telemetry?.quotaState ?? 'unknown',
        modelLabel,
        vizStyle,
        subTrack,
        trendMode,
        speedChart,
        heatmapMetric,
        usageFilter,
        usageView,
        compactNotice
      });

      const prevFilterEl = openPopoverKind === 'repos' ? shadow.querySelector<HTMLInputElement>('[data-repo-filter]') : null;
      const prevRepoFilterVal = prevFilterEl ? prevFilterEl.value : '';
      const prevRepoFilterFocused = Boolean(prevFilterEl && shadow.activeElement === prevFilterEl);
      const prevRepoSelStart = prevRepoFilterFocused ? prevFilterEl?.selectionStart ?? null : null;
      const prevRepoSelEnd = prevRepoFilterFocused ? prevFilterEl?.selectionEnd ?? null : null;
      const prevRepoScrollTop =
        openPopoverKind === 'repos' ? shadow.querySelector<HTMLElement>('.cv-repo-list')?.scrollTop ?? 0 : 0;
      const prevBranchSearchEl = openPopoverKind === 'repos' ? shadow.querySelector<HTMLInputElement>('[data-branch-search]') : null;
      const prevBranchSearchFocused = Boolean(prevBranchSearchEl && shadow.activeElement === prevBranchSearchEl);
      const prevBranchSelStart = prevBranchSearchFocused ? prevBranchSearchEl?.selectionStart ?? null : null;
      const prevBranchSelEnd = prevBranchSearchFocused ? prevBranchSearchEl?.selectionEnd ?? null : null;
      const prevBranchScrollTop =
        openPopoverKind === 'repos' ? shadow.querySelector<HTMLElement>('.cv-br-results')?.scrollTop ?? 0 : 0;

      popoverViz?.destroy();
      popoverViz = null;

      shadow.innerHTML = `
        <style>${buildStandalonePopoverCss(isDark, openPopoverKind, CFG.themeMode)}</style>
        <section class="cv-panel" data-pop-kind="${openPopoverKind}" style="left:${left}px;bottom:${bottom}px;${panelHeightRule}" role="dialog">
          <div class="cv-body">${bodyHtml}</div>
        </section>
      `;

      // 五弹框顶栏无缝直切
      for (const sw of shadow.querySelectorAll<HTMLButtonElement>('[data-pop-switch]')) {
        sw.addEventListener('click', () => {
          const targetKind = sw.dataset.popSwitch as PopKind | undefined;
          if (!targetKind || targetKind === openPopoverKind) return;
          openPopoverKind = targetKind;
          if (targetKind === 'repos') {
            branchAutoFocusPending = true;
          }
          renderPop();
          if (targetKind === 'repos') {
            const autoPath = resolveEffectiveBranchRepoPath();
            if (autoPath && branchViewState.data?.repoPath !== autoPath && !branchViewState.loading) {
              void loadBranchesForRepo(autoPath);
            }
          }
        });
      }

      // 速度弹框：平滑折线图 / 柱状图实时鼠标悬浮速率追踪气泡与垂直准星线
      if (openPopoverKind === 'speed') {
        const wrap = shadow.querySelector<HTMLElement>('[data-speed-interactive="1"]');
        const svg = wrap?.querySelector<SVGSVGElement>('svg');
        const tip = wrap?.querySelector<HTMLElement>('.cv-speed-tip');
        const cross = wrap?.querySelector<SVGLineElement>('.cv-crosshair');
        const hits = wrap ? [...wrap.querySelectorAll<SVGElement>('.cv-speed-hit')] : [];
        if (wrap && svg && tip && hits.length > 0) {
          const vbW = Number(wrap.dataset.vbW || '510');
          const vbH = Number(wrap.dataset.vbH || '78');
          let hoveredEl: SVGElement | null = null;
          const clearHover = () => {
            if (hoveredEl) {
              hoveredEl.classList.remove('is-hovered');
              hoveredEl = null;
            }
            if (cross) cross.style.display = 'none';
            tip.style.display = 'none';
          };
          wrap.addEventListener('pointermove', (ev) => {
            const rect = svg.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) return;
            const localX = ((ev.clientX - rect.left) / rect.width) * vbW;
            let best: SVGElement | null = null;
            let bestDist = Infinity;
            for (const el of hits) {
              const px = Number(el.dataset.ptX || '0');
              const d = Math.abs(px - localX);
              if (d < bestDist) {
                bestDist = d;
                best = el;
              }
            }
            if (!best) return;
            if (hoveredEl === best && tip.style.display === 'block') return;
            hoveredEl?.classList.remove('is-hovered');
            hoveredEl = best;
            hoveredEl.classList.add('is-hovered');
            const escTip = (v: string | undefined) => (v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
            const ptX = Number(best.dataset.ptX || '0');
            const ptY = Number(best.dataset.ptY || '20');
            if (cross) {
              cross.setAttribute('x1', ptX.toFixed(1));
              cross.setAttribute('x2', ptX.toFixed(1));
              cross.style.display = '';
            }
            const tipLeftPx = Math.max(82, Math.min(rect.width - 82, (ptX / vbW) * rect.width));
            const tipTopPx = Math.max(30, (ptY / vbH) * rect.height - 6);
            tip.innerHTML = `<div>${cdpT('第', 'Turn')} <strong>#${escTip(best.dataset.ptIdx)}</strong> ${cdpT('轮', '')} ${escTip(best.dataset.ptClock)} · <strong>${escTip(best.dataset.ptTps)} tok/s</strong></div><div>${cdpT('首字', 'TTFT')} ${escTip(best.dataset.ptTtft)} · ${cdpT('耗时', 'Dur')} ${escTip(best.dataset.ptDur)} · ${cdpT('输出', 'Out')} ${escTip(best.dataset.ptOut)}</div>`;
            tip.style.left = `${tipLeftPx.toFixed(1)}px`;
            tip.style.top = `${tipTopPx.toFixed(1)}px`;
            tip.style.display = 'block';
          });
          wrap.addEventListener('pointerleave', clearHover);
        }
      }

      // 上下文专属弹框挂载 8 种可切换可视化引擎 + 折线图实时追踪气泡
      if (openPopoverKind === 'context') {
        const ctxWrap = shadow.querySelector<HTMLElement>('[data-ctx-interactive="1"]');
        const ctxSvg = ctxWrap?.querySelector<SVGSVGElement>('svg');
        const ctxTip = ctxWrap?.querySelector<HTMLElement>('.cv-speed-tip');
        const ctxCross = ctxWrap?.querySelector<SVGLineElement>('.cv-crosshair');
        const ctxHits = ctxWrap ? [...ctxWrap.querySelectorAll<SVGElement>('.cv-ctx-hit')] : [];
        if (ctxWrap && ctxSvg && ctxTip && ctxHits.length > 0) {
          const vbW = Number(ctxWrap.dataset.vbW || '510');
          const vbH = Number(ctxWrap.dataset.vbH || '76');
          let hoveredEl: SVGElement | null = null;
          const clearCtxHover = () => {
            if (hoveredEl) {
              hoveredEl.classList.remove('is-hovered');
              hoveredEl = null;
            }
            if (ctxCross) ctxCross.style.display = 'none';
            ctxTip.style.display = 'none';
          };
          ctxWrap.addEventListener('pointermove', (ev) => {
            const rect = ctxSvg.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) return;
            const localX = ((ev.clientX - rect.left) / rect.width) * vbW;
            let best: SVGElement | null = null;
            let bestDist = Infinity;
            for (const el of ctxHits) {
              const px = Number(el.dataset.ptX || '0');
              const d = Math.abs(px - localX);
              if (d < bestDist) {
                bestDist = d;
                best = el;
              }
            }
            if (!best) return;
            if (hoveredEl === best && ctxTip.style.display === 'block') return;
            hoveredEl?.classList.remove('is-hovered');
            hoveredEl = best;
            hoveredEl.classList.add('is-hovered');
            const escTip = (v: string | undefined) => (v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
            const ptX = Number(best.dataset.ptX || '0');
            const ptY = Number(best.dataset.ptY || '20');
            if (ctxCross) {
              ctxCross.setAttribute('x1', ptX.toFixed(1));
              ctxCross.setAttribute('x2', ptX.toFixed(1));
              ctxCross.style.display = '';
            }
            const tipLeftPx = Math.max(88, Math.min(rect.width - 88, (ptX / vbW) * rect.width));
            const tipTopPx = Math.max(30, (ptY / vbH) * rect.height - 6);
            const pctPart = Number(best.dataset.ptPct || '0') > 0 ? ` (${escTip(best.dataset.ptPct)}%)` : '';
            const deltaLabel =
              best.dataset.ptDrop === '1'
                ? cdpT('压缩释放 {delta}', 'Compacted {delta}', { delta: escTip(best.dataset.ptDelta) })
                : cdpT('本轮变化 {delta}', 'Turn delta {delta}', { delta: escTip(best.dataset.ptDelta) });
            const tpsPart = best.dataset.ptTps ? ` · ${escTip(best.dataset.ptTps)}` : '';
            ctxTip.innerHTML = `<div>${cdpT('第', 'Turn')} <strong>#${escTip(best.dataset.ptIdx)}</strong> ${cdpT('轮', '')} ${escTip(best.dataset.ptClock)} · <strong>${escTip(best.dataset.ptUsed)}</strong>${pctPart}</div><div>${deltaLabel}${tpsPart}</div>`;
            ctxTip.style.left = `${tipLeftPx.toFixed(1)}px`;
            ctxTip.style.top = `${tipTopPx.toFixed(1)}px`;
            ctxTip.style.display = 'block';
          });
          ctxWrap.addEventListener('pointerleave', clearCtxHover);
        }

        const stage = shadow.querySelector<HTMLElement>('[data-viz-stage="1"]');
        if (stage) {
          popoverViz = new ContextVisualController(stage, vizStyle);
          popoverViz.update({
            pct: s?.contextUsagePercent ?? 0,
            usedTokens: s?.contextUsedTokens ?? 0,
            maxTokens: s?.contextMaxTokens ?? 0,
            cacheHitRate: s?.cacheHitRate ?? 0,
            categories: s?.categories ?? [],
            isDark,
            animated: CFG.vialAnimation,
            locale: getCdpLocale()
          });
        }
      }

      // 通用微按钮
      shadow.querySelector('[data-act="toggle-bar-config"]')?.addEventListener('click', () => {
        popoverBarConfigOpen = !popoverBarConfigOpen;
        renderPop();
      });
      for (const chip of shadow.querySelectorAll<HTMLButtonElement>('[data-bar-item-toggle]')) {
        chip.addEventListener('click', () => {
          const key = chip.dataset.barItemToggle as keyof InlineBarItemsSettings | undefined;
          if (key) applyInlineBarItemToggle(key);
        });
      }
      shadow.querySelector('[data-act="refresh"]')?.addEventListener('click', () => {
        pullTelemetry(true);
        if (openPopoverKind === 'repos') {
          const curPath = resolveEffectiveBranchRepoPath();
          if (curPath) {
            branchListCache.delete(curPath);
            void loadBranchesForRepo(curPath, { force: true });
          }
        }
      });
      shadow.querySelector('[data-act="close"]')?.addEventListener('click', () => closePopover());

      // 仓库与分支紧凑浮层（408×416）：悬停实时提交详情、单行高密度检索、收纳子菜单与全快捷键
      if (openPopoverKind === 'repos') {
        const copiedBtnTimers = new WeakMap<HTMLButtonElement, number>();
        const COPIED_CHECK_SVG =
          '<svg class="cv-br-svg" viewBox="0 0 24 24"><path d="m4 12 5 5L20 6"/></svg>';
        const flashCopiedBtn = (btn: HTMLButtonElement | null) => {
          if (!btn) return;
          const isIcon = btn.dataset.iconBtn === '1';
          const prevTimer = copiedBtnTimers.get(btn);
          if (prevTimer !== undefined) window.clearTimeout(prevTimer);
          if (isIcon) {
            const origHtml = btn.dataset.origHtml || btn.innerHTML;
            btn.dataset.origHtml = origHtml;
            btn.innerHTML = COPIED_CHECK_SVG;
          } else {
            const orig = btn.dataset.origLabel || btn.textContent || '';
            btn.dataset.origLabel = orig;
            btn.textContent = cdpT('已复制', 'Copied');
          }
          btn.classList.add('is-copied');
          const nextTimer = window.setTimeout(() => {
            copiedBtnTimers.delete(btn);
            if (!btn.isConnected) return;
            if (isIcon) {
              btn.innerHTML = btn.dataset.origHtml || btn.innerHTML;
            } else {
              btn.textContent = btn.dataset.origLabel || btn.textContent;
            }
            btn.classList.remove('is-copied');
          }, 1400);
          copiedBtnTimers.set(btn, nextTimer);
        };
        const copyWithFeedback = async (btn: HTMLButtonElement | null, text: string, message: string) => {
          const res = await window.__agyPrismLayer2RunAction?.({
            type: 'copy_clipboard_text',
            text,
            message
          });
          if (res && typeof res === 'object' && 'ok' in res && res.ok) {
            flashCopiedBtn(btn);
          }
        };

        const popupRoot = shadow.querySelector<HTMLElement>('.cv-br-popup');
        const syncMenuVisibility = () => {
          const openM = branchViewState.openMenu || '';
          for (const panel of shadow.querySelectorAll<HTMLElement>('[data-br-menu-panel]')) {
            panel.hidden = panel.dataset.brMenuPanel !== openM;
          }
          for (const trig of shadow.querySelectorAll<HTMLElement>('[data-branch-menu]')) {
            trig.classList.toggle('is-open', trig.dataset.branchMenu === openM);
          }
        };
        const dismissOverlays = () => {
          let changed = false;
          if (branchViewState.openMenu) {
            branchViewState.openMenu = '';
            syncMenuVisibility();
            changed = true;
          }
          if (branchViewState.detailOpen) {
            branchViewState.detailOpen = false;
            popupRoot?.classList.remove('has-detail');
            const slot = shadow.querySelector<HTMLElement>('[data-branch-detail-slot]');
            if (slot) slot.innerHTML = '';
            changed = true;
          }
          return changed;
        };

        for (const menuBtn of shadow.querySelectorAll<HTMLButtonElement>('[data-branch-menu]')) {
          menuBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const targetMenu = (menuBtn.dataset.branchMenu || '') as BranchSubMenuKind;
            const nextMenu: BranchSubMenuKind = branchViewState.openMenu === targetMenu ? '' : targetMenu;
            branchViewState.openMenu = nextMenu;
            if (nextMenu && branchViewState.detailOpen) {
              branchViewState.detailOpen = false;
              const slot = shadow.querySelector<HTMLElement>('[data-branch-detail-slot]');
              if (slot) slot.innerHTML = '';
            }
            syncMenuVisibility();
          });
        }

        popupRoot?.addEventListener('click', (ev) => {
          const targetEl = ev.target as HTMLElement | null;
          if (!targetEl) return;
          if (!targetEl.closest('[data-br-menu-panel], [data-branch-menu], .cv-br-detail-box, [data-branch-toggle-detail]')) {
            dismissOverlays();
          }
        });

        for (const btn of shadow.querySelectorAll<HTMLButtonElement>('[data-repo-copy-branch]')) {
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const branch = btn.dataset.repoCopyBranch || '';
            if (!branch) return;
            dismissOverlays();
            void copyWithFeedback(
              btn,
              branch,
              cdpT('已复制分支名：{branch}', 'Copied branch: {branch}', { branch })
            );
          });
        }
        for (const btn of shadow.querySelectorAll<HTMLButtonElement>('[data-repo-copy-path]')) {
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const filePath = btn.dataset.repoCopyPath || '';
            if (!filePath) return;
            dismissOverlays();
            void copyWithFeedback(
              btn,
              filePath,
              cdpT('已复制工作区路径：{path}', 'Copied workspace path: {path}', { path: filePath })
            );
          });
        }
        for (const btn of shadow.querySelectorAll<HTMLButtonElement>('[data-repo-reveal]')) {
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const filePath = btn.dataset.repoReveal || '';
            if (!filePath || typeof window.__agyPrismLayer2Bridge !== 'function') return;
            dismissOverlays();
            window.__agyPrismLayer2Bridge(
              JSON.stringify({ docGen: CFG.docGen, type: 'open_local_file', filePath, reveal: true })
            );
          });
        }
        for (const btn of shadow.querySelectorAll<HTMLElement>('[data-repo-open-branches]')) {
          btn.addEventListener('click', (ev) => {
            const targetEl = ev.target as HTMLElement | null;
            if (targetEl?.closest('[data-repo-copy-branch], [data-repo-copy-path], [data-repo-reveal]')) return;
            ev.stopPropagation();
            const repoPath = btn.dataset.repoOpenBranches || '';
            if (repoPath) openRepoBranchSwitcher(repoPath);
          });
        }
        shadow.querySelector<HTMLButtonElement>('[data-repo-copy-all]')?.addEventListener('click', (ev) => {
          const btn = ev.currentTarget as HTMLButtonElement;
          const list = buildFallbackWorkspaces(telemetry?.gitContext);
          if (list.length === 0) return;
          const lines = list.map((w) =>
            w.isGitRepo
              ? `- ${w.name}: ${w.branch || 'HEAD'}${w.isWorktree ? ' [WT]' : ''} (${w.path})`
              : `- ${w.name}: ${cdpT('非 Git 仓库', 'Not a Git repo')} (${w.path})`
          );
          void copyWithFeedback(
            btn,
            lines.join('\n'),
            cdpT('已复制 {n} 个文件夹与分支清单', 'Copied {n} folders & branches', { n: list.length })
          );
        });

        // 多仓库紧凑列表筛选与悬停实时路径预览
        const filterInput = shadow.querySelector<HTMLInputElement>('[data-repo-filter]');
        const repoListEl = shadow.querySelector<HTMLElement>('.cv-repo-list');
        const filterEmptyEl = shadow.querySelector<HTMLElement>('[data-repo-filter-empty]');
        const repoFootEl = shadow.querySelector<HTMLButtonElement>('[data-repo-foot]');
        const repoFootPathEl = shadow.querySelector<HTMLElement>('[data-repo-foot-path]');
        if (repoListEl) {
          const repoRows = [...repoListEl.querySelectorAll<HTMLElement>('.cv-repo-row')];
          const setActiveRepoRow = (targetRow: HTMLElement) => {
            for (const row of repoRows) {
              const on = row === targetRow;
              row.classList.toggle('is-selected', on);
              row.setAttribute('aria-selected', on ? 'true' : 'false');
            }
            const p = targetRow.dataset.repoPath || '';
            const openPath = targetRow.dataset.repoOpenBranches || '';
            if (repoFootPathEl && p) {
              repoFootPathEl.textContent = p
                .replace(/^\/Users\/[^/]+(?=\/|$)/, '~')
                .replace(/^\/home\/[^/]+(?=\/|$)/, '~')
                .replace(/^[A-Za-z]:\\Users\\[^\\]+(?=\\|$)/, '~');
            }
            if (repoFootEl) {
              if (openPath) {
                repoFootEl.dataset.repoOpenBranches = openPath;
                delete repoFootEl.dataset.repoReveal;
              } else if (p) {
                delete repoFootEl.dataset.repoOpenBranches;
                repoFootEl.dataset.repoReveal = p;
              }
            }
          };
          let lastRepoHoverX = -1;
          let lastRepoHoverY = -1;
          repoListEl.addEventListener('pointermove', (ev) => {
            if (ev.pointerType === 'touch' || ev.buttons) return;
            if (ev.clientX === lastRepoHoverX && ev.clientY === lastRepoHoverY) return;
            lastRepoHoverX = ev.clientX;
            lastRepoHoverY = ev.clientY;
            if (branchViewState.openMenu) return;
            const row = (ev.target as HTMLElement | null)?.closest<HTMLElement>('.cv-repo-row');
            if (row && row.style.display !== 'none') setActiveRepoRow(row);
          });
          if (filterInput) {
            const applyRepoFilter = () => {
              const q = filterInput.value.trim().toLowerCase();
              let visibleRows = 0;
              let firstVisible: HTMLElement | null = null;
              for (const row of repoRows) {
                const hay = row.dataset.repoSearch || '';
                const matched = !q || hay.includes(q);
                row.style.display = matched ? '' : 'none';
                if (matched) {
                  visibleRows += 1;
                  if (!firstVisible) firstVisible = row;
                }
              }
              if (firstVisible) setActiveRepoRow(firstVisible);
              if (filterEmptyEl) filterEmptyEl.style.display = q && visibleRows === 0 ? '' : 'none';
            };
            if (prevRepoFilterVal) {
              filterInput.value = prevRepoFilterVal;
              applyRepoFilter();
            }
            if (prevRepoFilterFocused || branchAutoFocusPending) {
              branchAutoFocusPending = false;
              filterInput.focus();
              if (prevRepoFilterFocused && prevRepoSelStart !== null && prevRepoSelEnd !== null) {
                try { filterInput.setSelectionRange(prevRepoSelStart, prevRepoSelEnd); } catch { /* ignore */ }
              }
            }
            filterInput.addEventListener('input', applyRepoFilter);
            filterInput.addEventListener('keydown', (ev) => {
              if (ev.isComposing) return;
              const visible = repoRows.filter((r) => r.style.display !== 'none');
              const curIdx = Math.max(0, visible.findIndex((r) => r.classList.contains('is-selected')));
              if (ev.key === 'ArrowDown' && visible.length > 0) {
                ev.preventDefault();
                const next = visible[(curIdx + 1) % visible.length];
                setActiveRepoRow(next);
                next.scrollIntoView({ block: 'nearest' });
              } else if (ev.key === 'ArrowUp' && visible.length > 0) {
                ev.preventDefault();
                const next = visible[(curIdx - 1 + visible.length) % visible.length];
                setActiveRepoRow(next);
                next.scrollIntoView({ block: 'nearest' });
              } else if (ev.key === 'Enter' && visible[curIdx]) {
                ev.preventDefault();
                const p = visible[curIdx].dataset.repoOpenBranches || '';
                if (p) openRepoBranchSwitcher(p);
              } else if (ev.key === 'Escape') {
                ev.preventDefault();
                ev.stopPropagation();
                if (dismissOverlays()) return;
                if (filterInput.value) {
                  filterInput.value = '';
                  applyRepoFilter();
                } else {
                  closePopover();
                }
              }
            });
          }
          if (prevRepoScrollTop > 0) repoListEl.scrollTop = prevRepoScrollTop;
        }

        // 28px 单行高密度分支切换器交互绑定
        const activeBranchRepoPath = effectiveBranchRepoPath;
        if (activeBranchRepoPath) {
          const branchListEl = shadow.querySelector<HTMLElement>('[data-branch-list]');
          const branchFooterEl = shadow.querySelector<HTMLElement>('[data-branch-footer]');
          const branchDetailSlotEl = shadow.querySelector<HTMLElement>('[data-branch-detail-slot]');
          const branchSearchBoxEl = shadow.querySelector<HTMLElement>('.cv-br-searchbox');
          const branchSearchEl = shadow.querySelector<HTMLInputElement>('[data-branch-search]');
          const branchClearBtn = shadow.querySelector<HTMLButtonElement>('[data-branch-clear-search]');
          const branchEscBtn = shadow.querySelector<HTMLButtonElement>('.cv-br-esc');

          const getCurrentRepoData = () =>
            branchViewState.data && branchViewState.data.repoPath === activeBranchRepoPath
              ? branchViewState.data
              : null;
          const getCurrentBranchFallback = () =>
            getCurrentRepoData()?.currentBranch ||
            buildFallbackWorkspaces(telemetry?.gitContext).find((w) => w.path === activeBranchRepoPath)?.branch ||
            'HEAD';

          let currentDisplayItems: BranchDisplayRowItem[] = [];

          const activateBranchDisplayItem = (item: BranchDisplayRowItem | undefined) => {
            if (!item) return;
            if (branchViewState.banner?.conflictRetry) {
              shadow.querySelector<HTMLButtonElement>('[data-branch-autostash-switch]')?.focus();
              return;
            }
            if (item.kind === 'create') {
              void performBranchSwitch({ repoPath: activeBranchRepoPath, target: item.name, kind: 'create' });
              return;
            }
            const b = item.branch;
            if (b.occupiedByWorktreePath) {
              if (typeof window.__agyPrismLayer2Bridge === 'function') {
                window.__agyPrismLayer2Bridge(
                  JSON.stringify({
                    docGen: CFG.docGen,
                    type: 'open_local_file',
                    filePath: b.occupiedByWorktreePath,
                    reveal: true
                  })
                );
              }
              return;
            }
            if (b.isCurrent) {
              showHostToast(cdpT('当前已在分支 {branch}', 'Already on branch {branch}', { branch: b.name }));
              return;
            }
            const data = getCurrentRepoData();
            if (data?.status?.inProgressOp) {
              showHostToast(
                cdpT('请先完成或中止当前 {op} 操作', 'Complete or abort {op} first', { op: data.status.inProgressOp })
              );
              return;
            }
            void performBranchSwitch({
              repoPath: activeBranchRepoPath,
              target: b.name,
              kind: b.kind
            });
          };

          const bindDetailAndFooterEvents = () => {
            branchFooterEl?.querySelector<HTMLButtonElement>('[data-branch-toggle-detail]')?.addEventListener('click', (ev) => {
              ev.stopPropagation();
              branchViewState.openMenu = '';
              syncMenuVisibility();
              branchViewState.detailOpen = !branchViewState.detailOpen;
              renderDetailBoxInPlace();
            });
            branchFooterEl?.querySelector<HTMLButtonElement>('[data-branch-create]')?.addEventListener('click', (ev) => {
              ev.stopPropagation();
              const newName = (ev.currentTarget as HTMLButtonElement).dataset.branchCreate || '';
              if (newName) void performBranchSwitch({ repoPath: activeBranchRepoPath, target: newName, kind: 'create' });
            });
            if (branchDetailSlotEl) {
              branchDetailSlotEl.querySelector<HTMLButtonElement>('[data-branch-close-detail]')?.addEventListener('click', (ev) => {
                ev.stopPropagation();
                branchViewState.detailOpen = false;
                branchDetailSlotEl.innerHTML = '';
                branchSearchEl?.focus();
              });
              for (const btn of branchDetailSlotEl.querySelectorAll<HTMLButtonElement>('[data-branch-copy]')) {
                btn.addEventListener('click', (ev) => {
                  ev.stopPropagation();
                  const text = btn.dataset.branchCopy || '';
                  if (text) void copyWithFeedback(btn, text, cdpT('已复制：{text}', 'Copied: {text}', { text }));
                });
              }
              for (const btn of branchDetailSlotEl.querySelectorAll<HTMLButtonElement>('[data-repo-reveal]')) {
                btn.addEventListener('click', (ev) => {
                  ev.stopPropagation();
                  const filePath = btn.dataset.repoReveal || '';
                  if (!filePath || typeof window.__agyPrismLayer2Bridge !== 'function') return;
                  window.__agyPrismLayer2Bridge(
                    JSON.stringify({ docGen: CFG.docGen, type: 'open_local_file', filePath, reveal: true })
                  );
                });
              }
            }
          };

          const renderDetailBoxInPlace = () => {
            if (!branchDetailSlotEl) return;
            const activeItem =
              branchViewState.selectedIndex >= 0 ? currentDisplayItems[branchViewState.selectedIndex] ?? null : null;
            popupRoot?.classList.toggle('has-detail', Boolean(branchViewState.detailOpen));
            branchDetailSlotEl.innerHTML = branchViewState.detailOpen
              ? renderBranchDetailOverlayHtml(activeItem, getCurrentBranchFallback())
              : '';
            bindDetailAndFooterEvents();
          };

          const bindBranchListItemEvents = (container: ParentNode) => {
            for (const row of container.querySelectorAll<HTMLElement>('.cv-br-row[data-branch-row-idx]')) {
              row.addEventListener('click', (ev) => {
                if (branchViewState.openMenu || branchViewState.detailOpen) {
                  dismissOverlays();
                  return;
                }
                const idx = Number(row.dataset.branchRowIdx ?? '-1');
                if (!Number.isInteger(idx) || idx < 0) return;
                ev.stopPropagation();
                branchViewState.selectedIndex = idx;
                activateBranchDisplayItem(currentDisplayItems[idx]);
              });
              row.addEventListener('contextmenu', (ev) => {
                const idx = Number(row.dataset.branchRowIdx ?? '-1');
                const item = idx >= 0 ? currentDisplayItems[idx] : undefined;
                if (!item || item.kind !== 'branch' || branchViewState.banner?.conflictRetry) return;
                ev.preventDefault();
                ev.stopPropagation();
                branchViewState.openMenu = '';
                syncMenuVisibility();
                setActiveBranchIndex(idx, false);
                branchViewState.detailOpen = true;
                renderDetailBoxInPlace();
              });
            }
            container.querySelector<HTMLButtonElement>('[data-branch-show-more]')?.addEventListener('click', () => {
              branchViewState.renderLimit += 120;
              updateBranchListInPlace(true);
            });
            container.querySelector<HTMLButtonElement>('[data-branch-reload]')?.addEventListener('click', () => {
              void loadBranchesForRepo(activeBranchRepoPath, { force: true });
            });
          };

          const syncCopySelectedMenuAttr = () => {
            const copySelBtn = shadow.querySelector<HTMLButtonElement>('[data-br-menu-panel="more"] [data-branch-copy]');
            const activeItem =
              branchViewState.selectedIndex >= 0 ? currentDisplayItems[branchViewState.selectedIndex] ?? null : null;
            if (copySelBtn) {
              copySelBtn.dataset.branchCopy =
                activeItem?.kind === 'branch' ? activeItem.branch.name : getCurrentBranchFallback();
            }
          };

          const updateBranchListInPlace = (keepScroll = false) => {
            if (!branchListEl) return;
            const prevScroll = keepScroll ? branchListEl.scrollTop : 0;
            const data = getCurrentRepoData();
            const rendered = renderBranchListContentHtml({
              data,
              query: branchViewState.query,
              scope: branchViewState.scope,
              sortMode: branchViewState.sortMode ?? 'recent',
              loading: branchViewState.loading,
              error: branchViewState.error,
              switchingRef: branchViewState.switchingRef,
              selectedIndex: branchViewState.selectedIndex,
              renderLimit: branchViewState.renderLimit,
              currentBranchFallback: getCurrentBranchFallback(),
              pendingConflictTarget: branchViewState.banner?.conflictRetry?.target ?? null,
              detailOpen: Boolean(branchViewState.detailOpen)
            });
            currentDisplayItems = rendered.displayItems;
            branchViewState.selectedIndex = rendered.resolvedActiveIndex >= 0 ? rendered.resolvedActiveIndex : 0;
            branchListEl.innerHTML = rendered.listHtml;
            if (keepScroll) branchListEl.scrollTop = prevScroll;
            bindBranchListItemEvents(branchListEl);
            if (branchFooterEl) branchFooterEl.innerHTML = rendered.footerHtml;
            if (branchDetailSlotEl) branchDetailSlotEl.innerHTML = rendered.detailBoxHtml;
            bindDetailAndFooterEvents();
            syncCopySelectedMenuAttr();

            // 同步范围 Tab 动态命中计数与搜索框清空/Esc 状态
            if (data) {
              const cAll = shadow.querySelector<HTMLElement>('[data-branch-count="all"]');
              const cLoc = shadow.querySelector<HTMLElement>('[data-branch-count="local"]');
              const cRem = shadow.querySelector<HTMLElement>('[data-branch-count="remote"]');
              if (cAll) cAll.textContent = String(rendered.scopeCounts.all);
              if (cLoc) cLoc.textContent = String(rendered.scopeCounts.local);
              if (cRem) cRem.textContent = String(rendered.scopeCounts.remote);
            }
            const hasQuery = Boolean(branchViewState.query);
            branchSearchBoxEl?.classList.toggle('is-filled', hasQuery);
            if (branchClearBtn) branchClearBtn.hidden = !hasQuery;
            if (branchEscBtn) branchEscBtn.hidden = hasQuery;
          };

          const setActiveBranchIndex = (nextIdx: number, scrollIntoView: boolean) => {
            if (!branchListEl || currentDisplayItems.length === 0) return;
            const clamped = Math.max(0, Math.min(currentDisplayItems.length - 1, nextIdx));
            if (clamped === branchViewState.selectedIndex) {
              if (scrollIntoView) {
                branchListEl.querySelector<HTMLElement>(`[data-branch-row-idx="${clamped}"]`)?.scrollIntoView({ block: 'nearest' });
              }
              return;
            }
            branchViewState.selectedIndex = clamped;
            updateBranchListInPlace(true);
            if (scrollIntoView) {
              branchListEl.querySelector<HTMLElement>(`[data-branch-row-idx="${clamped}"]`)?.scrollIntoView({ block: 'nearest' });
            }
          };

          // 初始化 currentDisplayItems 镜像并绑定当前已渲染元素
          {
            const initRendered = renderBranchListContentHtml({
              data: getCurrentRepoData(),
              query: branchViewState.query,
              scope: branchViewState.scope,
              sortMode: branchViewState.sortMode ?? 'recent',
              loading: branchViewState.loading,
              error: branchViewState.error,
              switchingRef: branchViewState.switchingRef,
              selectedIndex: branchViewState.selectedIndex,
              renderLimit: branchViewState.renderLimit,
              currentBranchFallback: getCurrentBranchFallback(),
              pendingConflictTarget: branchViewState.banner?.conflictRetry?.target ?? null,
              detailOpen: Boolean(branchViewState.detailOpen)
            });
            currentDisplayItems = initRendered.displayItems;
            if (initRendered.resolvedActiveIndex >= 0) {
              branchViewState.selectedIndex = initRendered.resolvedActiveIndex;
            }
          }
          if (branchListEl) {
            bindBranchListItemEvents(branchListEl);
            let lastBrHoverX = -1;
            let lastBrHoverY = -1;
            branchListEl.addEventListener('pointermove', (ev) => {
              if (ev.pointerType === 'touch' || ev.buttons) return;
              if (ev.clientX === lastBrHoverX && ev.clientY === lastBrHoverY) return;
              lastBrHoverX = ev.clientX;
              lastBrHoverY = ev.clientY;
              if (branchViewState.openMenu || branchViewState.detailOpen || branchViewState.banner?.conflictRetry) return;
              const row = (ev.target as HTMLElement | null)?.closest<HTMLElement>('.cv-br-row[data-branch-row-idx]');
              if (!row) return;
              const idx = Number(row.dataset.branchRowIdx ?? '-1');
              if (Number.isInteger(idx) && idx >= 0) setActiveBranchIndex(idx, false);
            });
          }
          bindDetailAndFooterEvents();

          for (const btn of shadow.querySelectorAll<HTMLButtonElement>('[data-branch-copy]')) {
            btn.addEventListener('click', (ev) => {
              ev.stopPropagation();
              const text = btn.dataset.branchCopy || '';
              if (!text) return;
              dismissOverlays();
              void copyWithFeedback(btn, text, cdpT('已复制：{text}', 'Copied: {text}', { text }));
            });
          }
          shadow.querySelector<HTMLButtonElement>('[data-branch-back]')?.addEventListener('click', () => {
            branchLoadSeq += 1;
            branchViewState = { ...createDefaultBranchViewState(), selectedIndex: 0 };
            branchAutoFocusPending = true;
            renderPop();
          });
          shadow.querySelector<HTMLButtonElement>('[data-branch-fetch]')?.addEventListener('click', () => {
            dismissOverlays();
            void performBranchFetch(activeBranchRepoPath);
          });
          for (const scopeBtn of shadow.querySelectorAll<HTMLButtonElement>('[data-branch-scope]')) {
            scopeBtn.addEventListener('click', () => {
              const nextScope = scopeBtn.dataset.branchScope as BranchScopeFilter | undefined;
              if (!nextScope || nextScope === branchViewState.scope) return;
              branchViewState = {
                ...branchViewState,
                scope: nextScope,
                openMenu: '',
                detailOpen: false,
                selectedIndex: 0,
                renderLimit: 120
              };
              renderPop();
              shadow.querySelector<HTMLInputElement>('[data-branch-search]')?.focus();
            });
          }
          for (const sortBtn of shadow.querySelectorAll<HTMLButtonElement>('[data-branch-sort]')) {
            sortBtn.addEventListener('click', (ev) => {
              ev.stopPropagation();
              const nextSort = sortBtn.dataset.branchSort as BranchSortMode | undefined;
              if (!nextSort) return;
              branchViewState = {
                ...branchViewState,
                sortMode: nextSort,
                openMenu: '',
                detailOpen: false,
                selectedIndex: 0
              };
              renderPop();
              shadow.querySelector<HTMLInputElement>('[data-branch-search]')?.focus();
            });
          }
          shadow.querySelector<HTMLButtonElement>('[data-branch-autostash-switch]')?.addEventListener('click', () => {
            const retry = branchViewState.banner?.conflictRetry;
            if (retry) {
              void performBranchSwitch({
                repoPath: retry.repoPath,
                target: retry.target,
                kind: retry.kind,
                autoStash: true
              });
            }
          });
          shadow.querySelector<HTMLButtonElement>('[data-branch-dismiss-banner]')?.addEventListener('click', () => {
            branchViewState = { ...branchViewState, banner: null };
            renderPop();
            shadow.querySelector<HTMLInputElement>('[data-branch-search]')?.focus();
          });
          if (branchClearBtn) {
            branchClearBtn.addEventListener('click', (ev) => {
              ev.stopPropagation();
              branchViewState.query = '';
              branchViewState.selectedIndex =
                getCurrentRepoData()?.branches && getCurrentRepoData()!.branches.length > 1 && getCurrentRepoData()!.branches[0]?.isCurrent
                  ? 1
                  : 0;
              branchViewState.renderLimit = 120;
              if (branchSearchEl) {
                branchSearchEl.value = '';
                branchSearchEl.focus();
              }
              updateBranchListInPlace(false);
            });
          }
          if (branchSearchEl) {
            branchSearchEl.addEventListener('input', () => {
              branchViewState.query = branchSearchEl.value;
              branchViewState.selectedIndex = 0;
              branchViewState.renderLimit = 120;
              branchViewState.banner = null;
              dismissOverlays();
              updateBranchListInPlace(false);
            });
            if (prevBranchSearchFocused || branchAutoFocusPending) {
              branchAutoFocusPending = false;
              branchSearchEl.focus();
              if (prevBranchSearchFocused && prevBranchSelStart !== null && prevBranchSelEnd !== null) {
                try { branchSearchEl.setSelectionRange(prevBranchSelStart, prevBranchSelEnd); } catch { /* ignore */ }
              } else if (branchSearchEl.value) {
                const len = branchSearchEl.value.length;
                try { branchSearchEl.setSelectionRange(len, len); } catch { /* ignore */ }
              }
            }
          }
          const panelEl = shadow.querySelector<HTMLElement>('.cv-panel');
          panelEl?.addEventListener('keydown', (ev) => {
            if (ev.isComposing) return;
            const key = ev.key;
            if (key === 'Escape') {
              ev.preventDefault();
              ev.stopPropagation();
              if (dismissOverlays()) {
                branchSearchEl?.focus();
              } else if (branchViewState.banner) {
                branchViewState = { ...branchViewState, banner: null };
                renderPop();
                shadow.querySelector<HTMLInputElement>('[data-branch-search]')?.focus();
              } else if (branchViewState.query) {
                if (branchSearchEl) branchSearchEl.value = '';
                branchViewState.query = '';
                branchViewState.selectedIndex = 0;
                branchViewState.renderLimit = 120;
                updateBranchListInPlace(false);
                branchSearchEl?.focus();
              } else if (buildFallbackWorkspaces(telemetry?.gitContext).length > 1) {
                branchLoadSeq += 1;
                branchViewState = { ...createDefaultBranchViewState(), selectedIndex: 0 };
                branchAutoFocusPending = true;
                renderPop();
              } else {
                closePopover();
              }
              return;
            }
            if (branchViewState.openMenu || branchViewState.detailOpen) return;
            if (ev.altKey && /^Digit[123]$/.test(ev.code)) {
              ev.preventDefault();
              const scopes: BranchScopeFilter[] = ['all', 'local', 'remote'];
              const nextScope = scopes[Number(ev.code.slice(-1)) - 1];
              if (nextScope && nextScope !== branchViewState.scope) {
                branchViewState = { ...branchViewState, scope: nextScope, selectedIndex: 0, renderLimit: 120 };
                renderPop();
                shadow.querySelector<HTMLInputElement>('[data-branch-search]')?.focus();
              }
              return;
            }
            if (ev.altKey && ev.code === 'KeyI') {
              ev.preventDefault();
              branchViewState.detailOpen = !branchViewState.detailOpen;
              renderDetailBoxInPlace();
              return;
            }
            if (
              (ev.metaKey || ev.ctrlKey) &&
              key.toLowerCase() === 'c' &&
              branchSearchEl &&
              ev.target === branchSearchEl &&
              branchSearchEl.selectionStart === branchSearchEl.selectionEnd
            ) {
              const activeItem = currentDisplayItems[branchViewState.selectedIndex];
              if (activeItem?.kind === 'branch') {
                ev.preventDefault();
                void copyWithFeedback(
                  null,
                  activeItem.branch.name,
                  cdpT('已复制分支名：{branch}', 'Copied branch: {branch}', { branch: activeItem.branch.name })
                );
                return;
              }
            }
            if (key === 'Enter') {
              if ((ev.target as HTMLElement | null)?.closest('button')) return;
              ev.preventDefault();
              if (ev.metaKey || ev.ctrlKey) {
                const createItem = currentDisplayItems.find((x) => x.kind === 'create');
                if (createItem) activateBranchDisplayItem(createItem);
                else showHostToast(cdpT('请输入未使用的合法分支名', 'Enter a valid unused branch name'));
                return;
              }
              activateBranchDisplayItem(currentDisplayItems[branchViewState.selectedIndex]);
              return;
            }
            const offsets: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10 };
            if (key in offsets) {
              ev.preventDefault();
              branchSearchEl?.focus();
              setActiveBranchIndex(branchViewState.selectedIndex + offsets[key], true);
            }
          });
          if (branchListEl && prevBranchScrollTop > 0) {
            branchListEl.scrollTop = prevBranchScrollTop;
          }

          // 若遥测在打开弹框后才就绪或外部终端切换了分支，自动触发一次分支列表拉取保持同步
          const wsBranch =
            buildFallbackWorkspaces(telemetry?.gitContext).find((w) => w.path === activeBranchRepoPath)?.branch ?? '';
          const syncKey = `${activeBranchRepoPath}::${wsBranch}`;
          const needsInitialLoad =
            branchViewState.data?.repoPath !== activeBranchRepoPath &&
            !branchViewState.loading &&
            !branchViewState.error;
          const externalBranchChanged =
            Boolean(wsBranch) &&
            branchViewState.data?.repoPath === activeBranchRepoPath &&
            branchViewState.data.currentBranch !== wsBranch &&
            !branchViewState.loading &&
            !branchViewState.switchingRef;
          if ((needsInitialLoad || externalBranchChanged) && lastAutoLoadedBranchKey !== syncKey) {
            lastAutoLoadedBranchKey = syncKey;
            queueMicrotask(() => {
              if (!disposed && openPopoverHost && openPopoverKind === 'repos' && resolveEffectiveBranchRepoPath() === activeBranchRepoPath) {
                void loadBranchesForRepo(activeBranchRepoPath, {
                  force: externalBranchChanged,
                  preserveBanner: externalBranchChanged
                });
              }
            });
          }
        }
      }
      shadow.querySelector('[data-act="open-lab"]')?.addEventListener('click', () => {
        const trig = openPopoverTrigger || openPopoverHostBar || anchorHostEl;
        closePopover();
        openModelLabPopup(trig);
      });

      // 上下文弹框：一键安全压缩（先收起浮层释放焦点与视野，避免遮挡原生斜杠菜单）
      shadow.querySelector('[data-act="compact"]')?.addEventListener('click', () => {
        const scopeTarget = openPopoverHostBar || anchorHostEl;
        closePopover();
        void triggerSafeCompact(scopeTarget).then((res) => {
          showHostToast(res.message);
          if (res.ok) beginCompactRefreshWatch();
        });
      });

      // 上下文弹框：一键复制 Smart Handoff 交接包
      shadow.querySelector('[data-act="handoff"]')?.addEventListener('click', () => {
        const cid = s?.conversationId || '';
        if (!cid) {
          showHostToast(cdpT('当前暂无可交接的会话记录', 'No session history available for handoff'));
          return;
        }
        closePopover();
        if (typeof window.__agyPrismLayer2Bridge === 'function') {
          window.__agyPrismLayer2Bridge(
            JSON.stringify({ docGen: CFG.docGen, type: 'copy_handoff', conversationId: cid, title: s?.title || '' })
          );
        }
      });

      // 上下文弹框：9 种可视化样式自由切换（同步刷新底栏迷你图标）
      for (const vb of shadow.querySelectorAll<HTMLButtonElement>('[data-viz]')) {
        vb.addEventListener('click', () => {
          const next = vb.dataset.viz as ContextVizStyle | undefined;
          if (!next || next === vizStyle) return;
          vizStyle = next;
          writePref(LS_VIZ_KEY, next);
          document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`).forEach((b) => updateInlineMonitorVisual(b));
          renderPop();
        });
      }

      // 双轨构成切换
      for (const sb of shadow.querySelectorAll<HTMLButtonElement>('[data-subtrack]')) {
        sb.addEventListener('click', () => {
          const mode = sb.dataset.subtrack as SubTrackMode | undefined;
          if (!mode || mode === subTrack) return;
          subTrack = mode;
          renderPop();
        });
      }

      // 上下文脉冲趋势模式
      for (const tb of shadow.querySelectorAll<HTMLButtonElement>('[data-trend]')) {
        tb.addEventListener('click', () => {
          const mode = tb.dataset.trend as TrendMode | undefined;
          if (!mode || mode === trendMode) return;
          trendMode = mode;
          renderPop();
        });
      }

      // 速度弹框：趋势图（默认） / 柱状图切换
      for (const scb of shadow.querySelectorAll<HTMLButtonElement>('[data-speedchart]')) {
        scb.addEventListener('click', () => {
          const mode = scb.dataset.speedchart as SpeedChartMode | undefined;
          if (!mode || mode === speedChart) return;
          speedChart = mode;
          writePref(LS_SPEED_CHART_KEY, mode);
          renderPop();
        });
      }

      // 用量弹框：53 周热力图维度（Token / 请求 / 费用）
      for (const hmb of shadow.querySelectorAll<HTMLButtonElement>('[data-hm]')) {
        hmb.addEventListener('click', () => {
          const m = hmb.dataset.hm as HeatmapMetric | undefined;
          if (!m || m === heatmapMetric) return;
          heatmapMetric = m;
          writePref(LS_HM_METRIC_KEY, m);
          renderPop();
        });
      }

      // 用量弹框：3 格筛选卡（全部 / 当前会话 / 其他历史会话）
      for (const fcb of shadow.querySelectorAll<HTMLButtonElement>('[data-ufilter]')) {
        fcb.addEventListener('click', () => {
          const f = fcb.dataset.ufilter as UsageFilterScope | undefined;
          if (!f || f === usageFilter) return;
          usageFilter = f;
          if (usageView !== 'requests') usageView = 'requests';
          renderPop();
        });
      }

      // 用量弹框：请求明细 / 本会话拆解切换
      for (const uvb of shadow.querySelectorAll<HTMLButtonElement>('[data-uview]')) {
        uvb.addEventListener('click', () => {
          const v = uvb.dataset.uview as UsageDetailView | undefined;
          if (!v || v === usageView) return;
          usageView = v;
          renderPop();
        });
      }

      schedulePopoverLiveCounters();
    };

    refreshOpenPopover = renderPop;
    if (kind === 'repos') {
      branchAutoFocusPending = true;
    }
    renderPop();
    if (kind === 'repos') {
      const autoPath = resolveEffectiveBranchRepoPath();
      if (autoPath) {
        void loadBranchesForRepo(autoPath, { force: true });
      }
    }
    pullTelemetry(false);
  };

  // 3. 长按模型按钮 / 点 ✦ 打开 Shadow DOM 隔离的紧凑版 118 格 Model Lab 元素选择器
  const openModelLabPopup = (triggerEl: HTMLElement) => {
    if (openMlabHost) {
      closeModelLabPopup();
      return;
    }
    closePopover();
    closeCtxMenu();

    // 若原生下拉菜单恰好处于展开态，先静默收起避免与元素选择器叠盖
    holdHintCtrlRef?.dismissTransientHint();
    dismissNativeModelMenuSilently(triggerEl);
    if (document.activeElement === triggerEl) {
      triggerEl.blur();
    }

    // 彻底清扫可能残留的历史孤儿元素选择器节点
    for (const stale of document.querySelectorAll(`#${MLAB_HOST_ID}`)) {
      stale.remove();
    }

    const isDark = resolveEffectiveDark();
    const host = document.createElement('div');
    host.id = MLAB_HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483050;pointer-events:none;';
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = buildModelLabShadowCss(isDark, CFG.themeMode);
    const mount = document.createElement('div');
    mount.className = 'mlab-popup';

    const composerBox = triggerEl.closest<HTMLElement>(
      '.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'
    );
    const r = triggerEl.getBoundingClientRect();
    const boxRect = composerBox ? composerBox.getBoundingClientRect() : r;
    const popupW = Math.min(548, window.innerWidth - 24);
    const desiredLeft = boxRect.left + (boxRect.width - popupW) * 0.5;
    const left = Math.max(12, Math.min(window.innerWidth - popupW - 12, desiredLeft));
    const bottom = Math.max(12, window.innerHeight - boxRect.top + 10);
    const originX = Math.max(24, Math.min(popupW - 24, r.left + r.width * 0.5 - left));
    mount.style.left = `${left}px`;
    mount.style.bottom = `${bottom}px`;
    mount.style.transformOrigin = `${Math.round(originX)}px bottom`;

    // 弹出瞬间在触发按钮处迸发棱镜星尘光爆特效（28 颗全向+升腾星尘与双层波纹）
    interactiveFx.triggerPrismBurst(r.left + r.width * 0.5, r.top + r.height * 0.35, 28);

    shadow.appendChild(style);
    shadow.appendChild(mount);
    document.body.appendChild(host);
    openMlabHost = host;
    mlabDidSwitchModel = false;
    modelHoldGuardRef?.markModelLabOpened(performance.now());
    // 弹出后短窗口内持续守护：绝不允许宿主异步事件把原生模型选择弹框顶出
    armNativeMenuGuard(triggerEl);

    activeMlabWidget = new ModelLabWidget(mount, {
      locale: getCdpLocale(),
      onModelPicked: (modelLabel, heat, _symbol, modelId) => {
        const res = applyHostModelSwitch(triggerEl, {
          targetLabel: modelLabel,
          targetModelId: modelId,
          targetEffort: heat
        });
        if (res.ok) {
          mlabDidSwitchModel = true;
          scheduleOwnedTimeout(() => pullTelemetry(true), 160);
        }
        return res;
      },
      onClose: () => closeModelLabPopup()
    });
    activeMlabWidget.setAnimated(true);

    // 同步本机真实宿主 modelOptions 与当前选中模型
    const hostCtx = extractHostModelContext(triggerEl);
    if (telemetry?.models) {
      activeMlabWidget.setModels(telemetry.models);
    }
    if (hostCtx && hostCtx.modelOptions.length > 0) {
      const choices: HostModelChoice[] = hostCtx.modelOptions
        .filter((o) => Boolean(o.label) && !o.disabled)
        .map((o) => {
          const qi = o.quotaInfo as {
            remainingFraction?: number;
            remaining_fraction?: number;
            remainingAmount?: number;
            remaining_amount?: number;
            totalAmount?: number;
            total_amount?: number;
            amountUnit?: string;
            unit?: string;
          } | undefined;
          const rawFrac = qi?.remainingFraction ?? qi?.remaining_fraction;
          const rawAmt = qi?.remainingAmount ?? qi?.remaining_amount;
          const rawTotal = qi?.totalAmount ?? qi?.total_amount;
          const validFrac = typeof rawFrac === 'number' && Number.isFinite(rawFrac) && rawFrac >= 0 ? rawFrac : null;
          const validAmt = typeof rawAmt === 'number' && Number.isFinite(rawAmt) && rawAmt >= 0 ? rawAmt : null;
          const validTotal = typeof rawTotal === 'number' && Number.isFinite(rawTotal) && rawTotal > 0 ? rawTotal : null;
          const unitRaw = typeof qi?.amountUnit === 'string' ? qi.amountUnit : typeof qi?.unit === 'string' ? qi.unit : '';
          const amountUnit = unitRaw.trim() ? unitRaw.trim().slice(0, 32) : undefined;
          const pct =
            validFrac !== null
              ? Number((Math.max(0, Math.min(1, validFrac)) * 100).toFixed(1))
              : validAmt !== null && validTotal !== null
                ? Number((Math.max(0, Math.min(1, validAmt / validTotal)) * 100).toFixed(1))
                : null;
          const quotaState: 'available' | 'low' | 'exhausted' | 'unknown' =
            pct !== null
              ? (pct <= 0.01 ? 'exhausted' : pct <= (CFG.lowThresholdPercent ?? 20) ? 'low' : 'available')
              : validAmt !== null
                ? (validAmt <= 0 ? 'exhausted' : 'available')
                : 'unknown';
          return {
            label: String(o.label || ''),
            modelId: o.modelId ? String(o.modelId) : undefined,
            tagTitle: o.tagTitle ? String(o.tagTitle) : undefined,
            remainingPercent: pct,
            ...(validAmt !== null ? { remainingAmount: validAmt } : {}),
            ...(amountUnit ? { amountUnit } : {}),
            quotaState
          };
        });
      const currentLbl =
        hostCtx.selectedModel?.label ||
        triggerEl.getAttribute('data-model-label') ||
        (triggerEl.textContent || '').trim();
      activeMlabWidget.setHostModelChoices(choices, currentLbl);
    }

    // 在最终模型列表与顶栏布局就绪后，发射 Gemini 标志四芒星沿弧线精准降落在元素选择器顶栏星位
    const launchOrigin = lastHoldStarOrigin;
    lastHoldStarOrigin = null;
    if (launchOrigin) {
      launchGeminiStarToModelLab(launchOrigin, mount, left, bottom);
    }
    pullTelemetry(false);
  };

  // 长按蓄能进度特效控制器（仅保留模型选择框整框棱镜聚能填充，填满后棱镜裂变爆发弹出元素选择器）
  let holdHost: HTMLElement | null = null;
  let holdRaf: number | null = null;
  const cleanupHoldOverlay = (withBurst = false) => {
    if (holdRaf !== null) {
      cancelAnimationFrame(holdRaf);
      holdRaf = null;
    }
    if (!holdHost) return;
    const dying = holdHost;
    holdHost = null;
    if (withBurst && dying.shadowRoot) {
      dying.shadowRoot.querySelector('.hold-aura')?.classList.add('is-burst');
      dying.shadowRoot.querySelector('.hold-frame')?.classList.add('is-burst');
      dying.shadowRoot.querySelector('.hold-gemini-star')?.classList.add('is-burst');
      dying.shadowRoot.querySelectorAll('.hold-gemini-sat').forEach((n) => n.classList.add('is-burst'));
      dying.shadowRoot.querySelector('.hold-shockwave-primary')?.classList.add('is-burst');
      dying.shadowRoot.querySelector('.hold-shockwave-secondary')?.classList.add('is-burst');
      dying.shadowRoot.querySelector('.hold-starburst')?.classList.add('is-burst');
      window.setTimeout(() => dying.remove(), 1520);
    } else {
      lastHoldStarOrigin = null;
      dying.remove();
    }
  };
  disposers.push(() => cleanupHoldOverlay(false));

  const createHoldOverlay = (triggerEl: HTMLElement) => {
    cleanupHoldOverlay(false);
    const isDark = resolveEffectiveDark();
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    const motionAttr = CFG.motionLevel === 'off' || reducedMotion ? 'off' : 'on';
    const rect = triggerEl.getBoundingClientRect();
    const rawRadius = getComputedStyle(triggerEl).borderRadius?.trim() || '';
    const frameRadius = !rawRadius || /^(?:0(?:px|%|em|rem)?\s*)+$/.test(rawRadius) ? '8px' : rawRadius;
    const host = document.createElement('div');
    host.id = HOLD_HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483080;pointer-events:none;';
    const shadow = host.attachShadow({ mode: 'open' });
    const centerX = rect.left + rect.width * 0.5;
    const centerY = rect.top + rect.height * 0.5;
    const halfHeight = rect.height * 0.5;

    shadow.innerHTML = `
      <style>${buildHoldProgressShadowCss(isDark)}</style>
      <div class="hold-aura" data-motion="${motionAttr}"></div>
      <div class="hold-frame" role="progressbar" aria-label="${cdpT('长按蓄能开启元素实验台', 'Hold to charge Element Lab')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-motion="${motionAttr}">
        <div class="hold-ring-spin" aria-hidden="true"></div>
        <div class="hold-fill-track">
          <div class="hold-fill">
            <div class="hold-fill-shimmer"></div>
            <div class="hold-prism-grid"></div>
          </div>
          <div class="hold-fill-edge">
            <div class="hold-edge-flare"></div>
          </div>
        </div>
        <div class="hold-frame-flash" aria-hidden="true"></div>
      </div>
      <div class="hold-shockwave hold-shockwave-primary" data-motion="${motionAttr}" style="left:${centerX}px;top:${centerY}px;"></div>
      <div class="hold-shockwave hold-shockwave-secondary" data-motion="${motionAttr}" style="left:${centerX}px;top:${centerY}px;"></div>
      <div class="hold-starburst" data-motion="${motionAttr}" style="left:${centerX}px;top:${centerY}px;"></div>
      <div class="hold-gemini-sat hold-gemini-sat-1" data-motion="${motionAttr}">${renderGeminiStarSvg('hold-gemini-sat-svg-1')}</div>
      <div class="hold-gemini-sat hold-gemini-sat-2" data-motion="${motionAttr}">${renderGeminiStarSvg('hold-gemini-sat-svg-2')}</div>
      <div class="hold-gemini-star" data-motion="${motionAttr}">${renderGeminiStarSvg('hold-gemini-star-svg')}</div>
    `;
    document.body.appendChild(host);
    holdHost = host;

    const auraEl = shadow.querySelector<HTMLElement>('.hold-aura');
    const frameEl = shadow.querySelector<HTMLElement>('.hold-frame');
    const fillEl = shadow.querySelector<HTMLElement>('.hold-fill');
    const gridEl = shadow.querySelector<HTMLElement>('.hold-prism-grid');
    const edgeEl = shadow.querySelector<HTMLElement>('.hold-fill-edge');
    const flareEl = shadow.querySelector<HTMLElement>('.hold-edge-flare');
    const geminiStarEl = shadow.querySelector<HTMLElement>('.hold-gemini-star');
    const geminiSat1El = shadow.querySelector<HTMLElement>('.hold-gemini-sat-1');
    const geminiSat2El = shadow.querySelector<HTMLElement>('.hold-gemini-sat-2');

    if (auraEl) {
      const pad = 6;
      auraEl.style.left = `${rect.left - pad}px`;
      auraEl.style.top = `${rect.top - pad}px`;
      auraEl.style.width = `${rect.width + pad * 2}px`;
      auraEl.style.height = `${rect.height + pad * 2}px`;
    }
    if (frameEl) {
      frameEl.style.left = `${rect.left}px`;
      frameEl.style.top = `${rect.top}px`;
      frameEl.style.width = `${rect.width}px`;
      frameEl.style.height = `${rect.height}px`;
      frameEl.style.borderRadius = frameRadius;
    }

    return (progress: number) => {
      const p = Math.max(0, Math.min(1, progress));
      const pct = Math.round(p * 100);
      if (fillEl) {
        fillEl.style.clipPath = `inset(0 ${((1 - p) * 100).toFixed(2)}% 0 0)`;
      }
      if (gridEl) {
        const gridOp = p < 0.35 ? 0 : Math.min(0.85, (p - 0.35) * 1.35);
        gridEl.style.opacity = gridOp.toFixed(2);
      }
      if (auraEl) {
        auraEl.style.opacity = (0.14 + p * 0.84).toFixed(2);
        auraEl.classList.toggle('is-hot', p >= 0.55);
        if (motionAttr !== 'off') {
          const auraScale = 0.96 + p * 0.11;
          auraEl.style.transform = `scale(${auraScale.toFixed(3)})`;
        }
      }
      if (edgeEl) {
        const showEdge = p > 0.01 && p < 0.99;
        edgeEl.style.opacity = showEdge ? '1' : '0';
        if (showEdge) {
          const edgeOffset = p * rect.width;
          edgeEl.style.transform = `translate3d(${edgeOffset.toFixed(1)}px, 0, 0) translateX(-100%)`;
          if (flareEl) {
            const flareScale = 0.72 + p * 0.68;
            flareEl.style.transform = `translate(-50%, -50%) scale(${flareScale.toFixed(2)})`;
          }
          if (motionAttr !== 'off') {
            interactiveFx.emitHoldChargeSpark(rect.left + edgeOffset, centerY, centerX, p, halfHeight);
          }
        }
      }
      if (geminiStarEl) {
        // 悬浮在模型按钮上沿干净视野区，保持竖直状态绕 Y 轴立体自转
        const starX = rect.left + Math.max(12, Math.min(rect.width - 8, p * rect.width));
        const starY = rect.top - 12 - Math.sin(p * Math.PI) * 6;
        lastHoldStarOrigin = { x: starX, y: starY };
        const starOp = p <= 0.01 ? 0 : Math.min(1, p * 5);
        const starScale = 0.56 + p * 0.72 + (p > 0.75 ? (p - 0.75) * 0.32 : 0);
        const starRotY = motionAttr === 'off' ? 0 : p * 360;
        geminiStarEl.style.opacity = starOp.toFixed(2);
        geminiStarEl.style.transform = `translate3d(${starX.toFixed(1)}px, ${starY.toFixed(1)}px, 0) translate(-50%, -50%) perspective(260px) scale(${starScale.toFixed(3)}) rotateY(${starRotY.toFixed(1)}deg)`;
        geminiStarEl.classList.toggle('is-hot', p >= 0.55);

        if (geminiSat1El) {
          const s1Op = p < 0.2 ? 0 : Math.min(0.92, (p - 0.2) * 1.4);
          const s1Scale = 0.55 + p * 0.55;
          geminiSat1El.style.opacity = s1Op.toFixed(2);
          geminiSat1El.style.transform = `translate3d(${(starX - 22).toFixed(1)}px, ${(starY - 12).toFixed(1)}px, 0) translate(-50%, -50%) perspective(220px) scale(${s1Scale.toFixed(2)}) rotateY(${(-starRotY * 0.75).toFixed(1)}deg)`;
        }
        if (geminiSat2El) {
          const s2Op = p < 0.42 ? 0 : Math.min(0.86, (p - 0.42) * 1.7);
          const s2Scale = 0.5 + p * 0.6;
          geminiSat2El.style.opacity = s2Op.toFixed(2);
          geminiSat2El.style.transform = `translate3d(${(starX + 20).toFixed(1)}px, ${(starY - 10).toFixed(1)}px, 0) translate(-50%, -50%) perspective(220px) scale(${s2Scale.toFixed(2)}) rotateY(${(starRotY * 0.9).toFixed(1)}deg)`;
        }
      }
      if (frameEl) {
        frameEl.setAttribute('aria-valuenow', String(pct));
        frameEl.classList.toggle('is-hot', p >= 0.55);
        frameEl.classList.toggle('is-overcharge', p >= 0.78);
        if (motionAttr !== 'off' && p > 0.62 && p < 1) {
          const chargeScale = 1 + (p - 0.62) * 0.085;
          frameEl.style.transform = `scale(${chargeScale.toFixed(4)})`;
        } else if (motionAttr !== 'off' && p <= 0.62) {
          frameEl.style.transform = '';
        }
      }
    };
  };

  // 4. 对话框模型选择正右侧内嵌 Shadow DOM 扁平 3 单元 + ≥80% 压缩微按钮
  const findHorizontalAnchor = (trigger: HTMLElement): { container: HTMLElement; anchorNode: HTMLElement } | null => {
    let node: HTMLElement = trigger;
    for (let depth = 0; depth < 5; depth++) {
      const parent = node.parentElement;
      if (!parent || parent === document.body) break;
      const cs = getComputedStyle(parent);
      const isRowFlex =
        (cs.display === 'flex' || cs.display === 'inline-flex') &&
        cs.flexDirection !== 'column' &&
        cs.flexDirection !== 'column-reverse';
      if (isRowFlex) {
        return { container: parent, anchorNode: node };
      }
      node = parent;
    }
    return trigger.parentElement ? { container: trigger.parentElement, anchorNode: trigger } : null;
  };

  const applyBarDensity = (barHost: HTMLElement, composerEl: HTMLElement | null, knownWidth?: number) => {
    if (imeGuard.isComposing()) { imeGuard.scheduleOrRun(syncComposerAnchors); return; }
    const inner = barHost.shadowRoot?.querySelector<HTMLElement>('.bar');
    if (!inner) return;
    // 离屏或布局过渡帧可能返回 0 宽度，须回退到窗口宽度避免宽屏底栏误塌缩为 minimal。
    const rectW = composerEl?.getBoundingClientRect().width ?? 0;
    const w = typeof knownWidth === 'number' && knownWidth > 0 ? knownWidth : rectW > 0 ? rectW : window.innerWidth;
    const nativeIndicatorActive = barHost.dataset.nativeIndicator === '1';
    const items = resolveInlineBarItems();
    const visibleCount = [items.context, items.speed, items.tokens, items.task, items.repos].filter(Boolean).length;
    const rawDensity = resolveBarDensity(w, { nativeIndicatorActive, visibleCount });
    // 若用户关闭了上下文项，超窄宽度不再降档到仅保留上下文的 minimal，避免整条底栏空白
    const nextDensity = !items.context && rawDensity === 'minimal' ? 'icons' : rawDensity;
    if (inner.dataset.density !== nextDensity) {
      inner.dataset.density = nextDensity;
    }
  };

  const updateInlineMonitorVisual = (barHost: HTMLElement) => {
    if (imeGuard.isComposing()) { imeGuard.scheduleOrRun(syncComposerAnchors); return; }
    const root = barHost.shadowRoot;
    if (!root) return;
    const isDark = resolveEffectiveDark();
    const s = telemetry?.session;
    const barItems = resolveInlineBarItems();
    const hasCtx = Boolean(s && s.contextMaxTokens > 0);
    const pct = s?.contextUsagePercent ?? 0;
    const used = s?.contextUsedTokens ?? 0;
    const max = s?.contextMaxTokens ?? 0;
    const tps = s?.streamingTps ?? null;

    const r = 6.5;
    const circ = 2 * Math.PI * r;

    // 单元 1：上下文圆环 / 四芒星（随 vizStyle 自动联动，正常水位下可融入原生 /theme 主色，高水位保持语义警示色）
    const ctxBtn = root.querySelector<HTMLElement>('.unit-ctx');
    const ctxRingGroup = root.querySelector<SVGGElement>('.ctx-ring-group');
    const ctxStarGroup = root.querySelector<SVGGElement>('.ctx-star-group');
    const ctxFg = root.querySelector<SVGCircleElement>('.ctx-ring-fg');
    const ctxStarOutline = root.querySelector<SVGPathElement>('.ctx-star-outline');
    const ctxStarFill = root.querySelector<SVGRectElement>('.ctx-star-fill-rect');
    const ctxVal = root.querySelector<HTMLElement>('.ctx-val');
    const useStarIcon = vizStyle === 'star';
    const hostPrimaryForVial =
      !isCustomThemeOn() && hasCtx && pct < 65 && typeof sampleHostThemePrimaryRgb === 'function'
        ? sampleHostThemePrimaryRgb(document)
        : null;
    const hostVialColor =
      Array.isArray(hostPrimaryForVial) && hostPrimaryForVial.length === 3
        ? `rgb(${hostPrimaryForVial[0]}, ${hostPrimaryForVial[1]}, ${hostPrimaryForVial[2]})`
        : null;
    if (ctxRingGroup) ctxRingGroup.style.display = useStarIcon ? 'none' : '';
    if (ctxStarGroup) ctxStarGroup.style.display = useStarIcon ? '' : 'none';
    if (ctxFg) {
      if (!hasCtx) {
        ctxFg.setAttribute('stroke-dasharray', '3.4 3.41');
        ctxFg.setAttribute('stroke-dashoffset', '0');
        ctxFg.setAttribute('stroke', isDark ? '#d4d4d8' : '#64748b');
      } else {
        const frac = Math.max(0.02, Math.min(1, pct / 100));
        const col = hostVialColor ?? resolveContextTone(pct).mid;
        ctxFg.setAttribute('stroke-dasharray', circ.toFixed(2));
        ctxFg.setAttribute('stroke-dashoffset', (circ * (1 - frac)).toFixed(2));
        ctxFg.setAttribute('stroke', col);
      }
    }
    if (ctxStarOutline && ctxStarFill) {
      if (!hasCtx) {
        ctxStarFill.setAttribute('y', '16.6');
        ctxStarFill.setAttribute('height', '0');
        ctxStarOutline.setAttribute('stroke-dasharray', '2.4 2.1');
        ctxStarOutline.setAttribute('stroke', isDark ? '#d4d4d8' : '#64748b');
      } else {
        const tone = resolveContextTone(pct);
        const frac = Math.max(0.08, Math.min(1, pct / 100));
        const fillH = 15.2 * frac;
        const fillY = 16.6 - fillH;
        ctxStarFill.setAttribute('y', fillY.toFixed(2));
        ctxStarFill.setAttribute('height', fillH.toFixed(2));
        ctxStarFill.setAttribute('fill', hostVialColor ?? tone.mid);
        ctxStarOutline.removeAttribute('stroke-dasharray');
        ctxStarOutline.setAttribute('stroke', hostVialColor ?? (isDark ? tone.light : tone.mid));
      }
    }
    if (ctxVal) {
      ctxVal.textContent = s?.compactingInProgress
        ? cdpT('压缩中', 'Compacting')
        : hasCtx
          ? `${Math.round(pct)}%`
          : '0%';
    }
    if (ctxBtn) {
      ctxBtn.classList.toggle('is-user-hidden', !barItems.context);
      ctxBtn.setAttribute('aria-label', cdpT('当前会话上下文占用', 'Current session context usage'));
      const estTag = s?.contextEstimatedAfterCompaction
        ? cdpT('（压缩后实时估算，已释放 ~{freed}，下轮对话自动校准）', ' (live post-compact estimate, freed ~{freed}, auto-calibrated next turn)', { freed: fmtNum(s.lastCompactionFreedTokens ?? 0) })
        : s?.compactingInProgress
          ? cdpT('（正在执行原生上下文压缩…）', ' (running native context compaction…)')
          : '';
      const routedHint = s?.routedModel && s.routedModel !== s.modelName
        ? cdpT(' · ⚡ 实际路由：{rm}', ' · ⚡ Routed: {rm}', { rm: s.routedModel })
        : '';
      const routedBolt = root.querySelector<HTMLElement>('.routed-bolt');
      if (routedBolt) {
        const showBolt = Boolean(s?.routedModel && s.routedModel !== s.modelName);
        routedBolt.style.display = showBolt ? 'inline' : 'none';
        if (showBolt) routedBolt.title = cdpT(`后台实际路由：${s!.routedModel}`, `Backend routed: ${s!.routedModel}`);
      }
      ctxBtn.title = hasCtx
        ? cdpT(
            '当前上下文：{pct}%（{used} / {max}）{est}{routed} · 缓存命中 {hit}% · 点击展开上下文监控',
            'Context: {pct}% ({used} / {max}){est}{routed} · Cache hit {hit}% · Click for context monitor',
            { pct, used: fmtNum(used), max: fmtNum(max), est: estTag, routed: routedHint, hit: s?.cacheHitRate ?? 0 }
          )
        : cdpT('新会话上下文 0% · 发送首条消息后实时统计', 'New session context 0% · Live stats start after first message');
    }

    // 单元 2：输出速度
    const speedBtn = root.querySelector<HTMLElement>('.unit-speed');
    const speedVal = root.querySelector<HTMLElement>('.speed-val');
    if (speedVal) speedVal.textContent = tps !== null ? `${tps} tok/s` : '-- tok/s';
    if (speedBtn) {
      speedBtn.classList.toggle('is-user-hidden', !barItems.speed);
      speedBtn.setAttribute('aria-label', cdpT('模型输出速度', 'Model output speed'));
      speedBtn.title =
        tps !== null
          ? cdpT(
              '输出速度：{tps} tok/s{peak}{ttft} · 点击查看趋势图',
              'Speed: {tps} tok/s{peak}{ttft} · Click for trend chart',
              {
                tps,
                peak: s?.peakTps ? cdpT('（峰值 {peak} tok/s）', ' (peak {peak} tok/s)', { peak: s.peakTps }) : '',
                ttft: s?.avgTtftMs ? cdpT(' · 首字 {ms}ms', ' · TTFT {ms}ms', { ms: s.avgTtftMs }) : ''
              }
            )
          : cdpT('等待流式输出以统计速度 · 点击查看速度面板', 'Waiting for streaming output · Click for speed panel');
    }

    // 单元 3：本次会话总计
    const tokBtn = root.querySelector<HTMLElement>('.unit-tokens');
    const tokVal = root.querySelector<HTMLElement>('.tokens-val');
    const sessionTokens = s ? s.totalInputTokens + s.totalCacheReadTokens + s.totalOutputTokens : 0;
    if (tokVal) tokVal.textContent = sessionTokens > 0 ? fmtNum(sessionTokens) : '0';
    if (tokBtn) {
      tokBtn.classList.toggle('is-user-hidden', !barItems.tokens);
      tokBtn.setAttribute('aria-label', cdpT('用量热力图与明细', 'Usage heatmap & details'));
      tokBtn.title =
        s && sessionTokens > 0
          ? cdpT(
              '本次会话总计：{total}（估 {cost}）· 点击查看当前会话时段热力图与请求明细',
              'Session total: {total} (est. {cost}) · Click for heatmap & request breakdown',
              { total: fmtNum(sessionTokens), cost: fmtCost(s.estimatedCostUsd) }
            )
          : cdpT('点击查看当前会话用量热力图与请求明细', 'Click for session usage heatmap & details');
    }
    // 单元 4：实时任务进度胶囊（与权威宿主/服务端执行态严格一致，支持运行/暂停/完成/异常四态区分）
    const taskBtn = root.querySelector<HTMLElement>('.unit-task');
    const taskVal = root.querySelector<HTMLElement>('.task-val');
    const tp = telemetry?.taskProgress ?? null;
    if (taskBtn) {
      taskBtn.setAttribute('aria-label', cdpT('实时任务进度', 'Live task progress'));
      taskBtn.classList.toggle('is-user-hidden', !barItems.task);
      taskBtn.style.display = barItems.task ? '' : 'none';
      const { resolved } = evaluateCurrentExecutionState(false);
      const effectivePhase = resolved.phase;
      const isRun = resolved.isRunning;
      const isPaused = effectivePhase === 'paused';
      const isDone = effectivePhase === 'completed';
      const isErr = effectivePhase === 'error';
      taskBtn.classList.toggle('is-running', isRun);
      taskBtn.classList.toggle('is-paused', isPaused);
      taskBtn.classList.toggle('is-done', isDone);
      taskBtn.classList.toggle('is-err', isErr);
      const liveElapsedSec = tp
        ? Math.max(0, Math.floor((isRun ? Math.max(tp.elapsedMs, Date.now() - tp.startedAtMs) : tp.elapsedMs) / 1000))
        : 0;
      const mmss = `${Math.floor(liveElapsedSec / 60)}:${String(liveElapsedSec % 60).padStart(2, '0')}`;
      if (taskVal) {
        if (!isRun && !isPaused && !isErr && (!tp || (effectivePhase === 'idle' && tp.totalSteps === 0 && tp.toolCallCount === 0))) {
          taskVal.textContent = cdpT('待命', 'Idle');
        } else if (isPaused) {
          taskVal.textContent = tp && tp.totalSteps > 0
            ? cdpT('已暂停 {done}/{total}', 'Paused {done}/{total}', { done: tp.completedSteps, total: tp.totalSteps })
            : cdpT('已暂停', 'Paused');
        } else if (tp && tp.totalSteps > 0) {
          taskVal.textContent = isRun ? `${tp.completedSteps}/${tp.totalSteps} · ${mmss}` : `${tp.completedSteps}/${tp.totalSteps}`;
        } else if (isRun) {
          taskVal.textContent = tp
            ? `${tp.toolCallCount > 0 ? cdpT('{n}步', '{n} steps', { n: tp.toolCallCount }) : cdpT('思考', 'Thinking')} · ${mmss}`
            : cdpT('执行中', 'Running');
        } else if (isErr) {
          taskVal.textContent = cdpT('异常', 'Error');
        } else {
          taskVal.textContent = tp && tp.toolCallCount > 0
            ? cdpT('完成 {n}步', 'Done · {n}', { n: tp.toolCallCount })
            : cdpT('已完成', 'Done');
        }
      }
      const pausedTitle = tp && tp.totalSteps > 0
        ? cdpT('任务已暂停（{done}/{total}）', 'Task paused ({done}/{total})', { done: tp.completedSteps, total: tp.totalSteps })
        : cdpT('任务已暂停', 'Task paused');
      taskBtn.title = tp
        ? cdpT(
            '任务进度：{head}{sub} · 点击查看完整清单与步骤时间轴',
            'Task progress: {head}{sub} · Click for full checklist & timeline',
            { head: isPaused ? pausedTitle : tp.headline, sub: tp.subline ? ` (${tp.subline})` : '' }
          )
        : isRun
          ? cdpT('任务正在执行中 · 点击查看任务进度与步骤时间轴', 'Task running · Click for task progress & timeline')
          : cdpT('点击查看当前对话任务进度与步骤时间轴', 'Click for task progress & step timeline');
    }

    // 单元 5：当前项目文件夹（仓库）与 Git 分支胶囊（左键展开完整项目仓库列表弹框，Shift+点击复制工作区路径，右键自定义底栏项）
    const gitBtn = root.querySelector<HTMLElement>('.unit-git');
    const gitIcoEl = root.querySelector<HTMLElement>('.git-ico');
    const folderIcoEl = root.querySelector<HTMLElement>('.folder-ico');
    const gitBranchEl = root.querySelector<HTMLElement>('.git-branch');
    const gitWtBadge = root.querySelector<HTMLElement>('.git-wt-badge');
    const gitCountBadge = root.querySelector<HTMLElement>('.git-count-badge');
    const gc = telemetry?.gitContext ?? null;
    if (gitBtn) {
      gitBtn.classList.toggle('is-user-hidden', !barItems.repos);
      const workspaces = gc?.workspaces ?? [];
      const totalCount = gc?.totalCount ?? workspaces.length;
      const gitRepoCount = gc?.gitRepoCount ?? (gc?.branch ? 1 : 0);
      const hasWorkspaceInfo = Boolean(gc && (gc.branch || totalCount > 0));
      const onlyReposEnabled =
        barItems.repos && !barItems.context && !barItems.speed && !barItems.tokens && !barItems.task;
      if (barItems.repos && hasWorkspaceInfo && gc) {
        gitBtn.classList.remove('is-placeholder');
        gitBtn.style.display = '';
        const primaryLabel = gc.branch || workspaces[0]?.name || gc.repoName || '';
        if (gitIcoEl) gitIcoEl.style.display = gitRepoCount > 0 ? 'inline-flex' : 'none';
        if (folderIcoEl) folderIcoEl.style.display = gitRepoCount > 0 ? 'none' : 'inline-flex';
        if (gitBranchEl) gitBranchEl.textContent = primaryLabel;
        if (gitWtBadge) gitWtBadge.style.display = gc.isWorktree && totalCount <= 1 ? 'inline-flex' : 'none';
        if (gitCountBadge) {
          gitCountBadge.style.display = totalCount > 1 ? 'inline-flex' : 'none';
          if (totalCount > 1) gitCountBadge.textContent = `+${totalCount - 1}`;
        }
        gitBtn.setAttribute(
          'aria-label',
          totalCount > 1
            ? cdpT('查看当前项目 {n} 个文件夹与 Git 分支', 'View {n} project folders and Git branches', { n: totalCount })
            : cdpT('查看当前项目仓库与分支 {branch}', 'View project repository and branch {branch}', { branch: primaryLabel })
        );
        const previewLines = workspaces.slice(0, 6).map((w) =>
          w.isGitRepo
            ? `• ${w.name}: ${w.branch || 'HEAD'}${w.isWorktree ? ' [WT]' : ''}`
            : `• ${w.name}: ${cdpT('非 Git 仓库', 'Not a Git repo')}`
        );
        if (workspaces.length > 6) {
          previewLines.push(cdpT('… 共 {n} 个目录', '… {n} folders total', { n: workspaces.length }));
        }
        const wtLabel = gc.isWorktree && totalCount <= 1
          ? cdpT(' · Worktree: {wt}', ' · Worktree: {wt}', { wt: gc.worktreeName || gc.worktreePath })
          : '';
        gitBtn.title = previewLines.length > 1
          ? `${cdpT('项目：{proj}（{n} 个目录，{g} 个 Git 仓库）', 'Project: {proj} ({n} folders, {g} Git repos)', {
              proj: gc.projectName || gc.repoName,
              n: totalCount,
              g: gitRepoCount
            })}\n${previewLines.join('\n')}\n${cdpT('点击展开完整清单 · Shift+点击复制主路径 · 右键配置底栏项', 'Click for full list · Shift+Click to copy path · Right-click to customize bar')}`
          : cdpT(
              '仓库：{repo} · 分支：{branch}{wt} · 点击检索并切换分支 · Shift+点击复制路径 · Alt+点击复制分支 · 右键配置底栏项',
              'Repo: {repo} · Branch: {branch}{wt} · Click to search & switch branches · Shift+Click to copy path · Alt+Click to copy branch · Right-click to customize bar',
              {
                repo: gc.repoName || gc.projectName || primaryLabel,
                branch: gc.branch || cdpT('非 Git 仓库', 'Not a Git repo'),
                wt: wtLabel
              }
            );
      } else if (onlyReposEnabled) {
        // 用户仅保留“项目仓库与分支”一项且当前会话尚无工作区数据时，保留轻量占位胶囊防止整条底栏隐形并保住右键/刷新入口
        gitBtn.classList.add('is-placeholder');
        gitBtn.style.display = '';
        if (gitIcoEl) gitIcoEl.style.display = 'none';
        if (folderIcoEl) folderIcoEl.style.display = 'inline-flex';
        if (gitBranchEl) gitBranchEl.textContent = cdpT('项目', 'Repos');
        if (gitWtBadge) gitWtBadge.style.display = 'none';
        if (gitCountBadge) gitCountBadge.style.display = 'none';
        gitBtn.setAttribute('aria-label', cdpT('查看当前项目文件夹与分支', 'View current project folders and branches'));
        gitBtn.title = cdpT(
          '当前会话尚未关联本地项目目录 · 点击打开仓库面板或刷新 · 右键配置底栏项',
          'No local project folders linked yet · Click to open repos popover or refresh · Right-click to customize bar'
        );
      } else {
        gitBtn.classList.remove('is-placeholder');
        gitBtn.style.display = 'none';
      }
    }
  };

  const syncLongCodeBlocks = () => {
    if (!CFG.flags.codeFold) return;
    longContentFold.sync();
  };

  const syncComposerAnchors = () => {
    // 同一个补刷入口涵盖锚点与全部底栏，组合期间的遥测不会覆盖掉锚点刷新任务。
    if (imeGuard.isComposing()) { imeGuard.scheduleOrRun(syncComposerAnchors); return; }
    const triggers = document.querySelectorAll<HTMLElement>(buildHostSelector('modelSelectorTrigger'));
    const isDark = resolveEffectiveDark();
    let primaryComposer: HTMLElement | null = null;

    // 实时监测会话切换或新建空白对话：一旦变化立刻清零并重新拉取
    const convState = detectCurrentConversationState();
    if (lastTrackedConversationId && convState.routeKey !== lastTrackedConversationId) {
      notifyDomTurboConversationChanged(convState.routeKey);
      lastTrackedConversationId = convState.routeKey;
      if (convState.isNewChat) syncActiveConversationId(undefined);
      else if (convState.conversationId) syncActiveConversationId(convState.conversationId);
      resetSessionTelemetryImmediately();
      pullTelemetry(false);
    } else if (!lastTrackedConversationId) {
      notifyDomTurboConversationChanged(convState.routeKey);
      lastTrackedConversationId = convState.routeKey;
      if (convState.isNewChat) syncActiveConversationId(undefined);
      else if (convState.conversationId) syncActiveConversationId(convState.conversationId);
    }

    for (const trigger of triggers) {
      // 跳过子代理标签页与 /btw 侧栏追问面板，避免监控条误挂或抢占 primaryComposer；
      // 注意：aux-pane-split 是包裹主对话区与右侧辅助栏的外层分栏容器，绝不可排除。
      if (
        trigger.closest(
          buildHostSelector('sideQuestionPanel') ||
            '[data-testid="side-question-panel"], [data-side-panel-focus-scope="true"], [data-testid="subagent-tab-conversation"]'
        )
      ) {
        continue;
      }
      const trRect = trigger.getBoundingClientRect();
      if (trRect.width === 0 && trRect.height === 0) continue;

      const composer = trigger.closest<HTMLElement>(buildHostSelector('composerCard'));
      const isFloating = isFloatingComposerElement(composer || trigger);
      if (composer && !isFloating && !primaryComposer) primaryComposer = composer;

      if (!CFG.flags.vial) continue;
      const found = findHorizontalAnchor(trigger);
      if (!found) continue;
      const { container, anchorNode } = found;
      const nativeIndicatorActive = hasNativeComposerIndicator(composer || container);

      let barHost = container.querySelector<HTMLElement>(`:scope > [${INLINE_BAR_ATTR}]`);
      if (!barHost) {
        composer?.querySelectorAll(`[${INLINE_BAR_ATTR}]`).forEach((old) => old.remove());

        barHost = document.createElement('span');
        barHost.setAttribute(INLINE_BAR_ATTR, '1');
        barHost.style.cssText = 'display:inline-flex;align-items:center;vertical-align:middle;flex-shrink:0;margin-left:6px;line-height:normal;';
        const shadow = barHost.attachShadow({ mode: 'open' });
        shadow.innerHTML = `
          <style>${buildInlineBarShadowCss(isDark)}</style>
          <span class="bar" data-density="full">
            <button type="button" class="unit unit-ctx" aria-label="${escapeHtml(cdpT('当前会话上下文占用', 'Current session context usage'))}" aria-expanded="false">
              <svg class="ring-svg" viewBox="0 0 18 18" aria-hidden="true">
                <defs>
                  <clipPath id="agy-ctx-star-clip">
                    <path d="M9 1.4Q10.8 7.2 16.6 9Q10.8 10.8 9 16.6Q7.2 10.8 1.4 9Q7.2 7.2 9 1.4Z"/>
                  </clipPath>
                </defs>
                <g class="ctx-ring-group">
                  <circle class="tr" cx="9" cy="9" r="6.5"/>
                  <circle class="fg ctx-ring-fg" cx="9" cy="9" r="6.5" transform="rotate(-90 9 9)"/>
                </g>
                <g class="ctx-star-group" style="display:none">
                  <path class="tr" style="stroke-width:1.35" d="M9 1.4Q10.8 7.2 16.6 9Q10.8 10.8 9 16.6Q7.2 10.8 1.4 9Q7.2 7.2 9 1.4Z"/>
                  <rect class="ctx-star-fill-rect" x="0" y="16.6" width="18" height="0" clip-path="url(#agy-ctx-star-clip)"/>
                  <path class="ctx-star-outline" d="M9 1.4Q10.8 7.2 16.6 9Q10.8 10.8 9 16.6Q7.2 10.8 1.4 9Q7.2 7.2 9 1.4Z" fill="none" stroke-width="1.35" stroke-linejoin="round"/>
                </g>
              </svg>
              <span class="val-strong ctx-val">--%</span>
              <span class="routed-bolt" style="display:none;margin-left:2px;font-size:10px;color:#f59e0b;" aria-hidden="true">⚡</span>
            </button>
            <button type="button" class="unit unit-speed" aria-label="${escapeHtml(cdpT('模型输出速度', 'Model output speed'))}" aria-expanded="false">
              <span class="ico" aria-hidden="true">
                <svg width="11.5" height="11.5" viewBox="0 0 16 16" fill="none">
                  <path d="M9.6 1.2L3.5 9.1h4.1L6.4 14.8l6.1-7.9H8.4l1.2-5.7z" fill="#f97316"/>
                  <path d="M9.1 2.2L4.7 8.4h3.2L7.1 13.4l3.6-5.1H7.9l1.2-6.1z" fill="#fbbf24" opacity="0.88"/>
                </svg>
              </span>
              <span class="val-soft speed-val">-- tok/s</span>
            </button>
            <button type="button" class="unit unit-tokens" aria-label="${escapeHtml(cdpT('用量热力图与明细', 'Usage heatmap & details'))}" aria-expanded="false">
              <span class="ico ico-purple" aria-hidden="true">
                <svg width="11.5" height="11.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                  <path d="M3.2 13V9.2M8 13V3.8M12.8 13V6.8"/>
                </svg>
              </span>
              <span class="val-soft tokens-val">--</span>
            </button>
            <button type="button" class="unit unit-task" aria-label="${escapeHtml(cdpT('实时任务进度', 'Live task progress'))}" aria-expanded="false">
              <span class="task-dot" aria-hidden="true"></span>
              <span class="val-soft task-val">${escapeHtml(cdpT('待命', 'Idle'))}</span>
            </button>
            <button type="button" class="unit unit-git" style="display:none" aria-label="${escapeHtml(cdpT('查看项目仓库与 Git 分支', 'View project repositories & Git branches'))}" aria-expanded="false">
              <span class="ico git-ico" aria-hidden="true">
                <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="4.5" cy="3.5" r="1.75"/>
                  <circle cx="4.5" cy="12.5" r="1.75"/>
                  <circle cx="11.5" cy="6.5" r="1.75"/>
                  <path d="M4.5 5.25v5.5M11.5 8.25c0 2-1.8 2.75-4.5 2.75H4.5"/>
                </svg>
              </span>
              <span class="ico folder-ico" style="display:none" aria-hidden="true">
                <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h3l1.4 1.6h4.6A1.5 1.5 0 0 1 14 6.1v5.4a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11.5v-7Z"/>
                </svg>
              </span>
              <span class="val-soft git-branch"></span>
              <span class="git-wt-badge" style="display:none">WT</span>
              <span class="git-count-badge" style="display:none"></span>
            </button>
          </span>
        `;
        anchorNode.insertAdjacentElement('afterend', barHost);

        const hostRef = barHost;
        const bindUnit = (cls: string, kind: PopKind) => {
          const btn = shadow.querySelector<HTMLElement>(cls);
          btn?.addEventListener('click', (ev) => {
            ev.stopPropagation();
            toggleStandalonePopover(btn, hostRef, trigger, kind);
          });
        };
        bindUnit('.unit-ctx', 'context');
        bindUnit('.unit-speed', 'speed');
        bindUnit('.unit-tokens', 'usage');
        bindUnit('.unit-task', 'task');
        const gitBtnEl = shadow.querySelector<HTMLElement>('.unit-git');
        gitBtnEl?.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const me = ev as MouseEvent;
          const gc = telemetry?.gitContext;
          if (me.shiftKey && gc?.worktreePath) {
            void window.__agyPrismLayer2RunAction?.({
              type: 'copy_clipboard_text',
              text: gc.worktreePath,
              message: cdpT('已复制工作区路径：{path}', 'Copied workspace path: {path}', { path: gc.worktreePath })
            });
            return;
          }
          if (me.altKey && gc?.branch) {
            void window.__agyPrismLayer2RunAction?.({
              type: 'copy_clipboard_text',
              text: gc.branch,
              message: cdpT('已复制分支名：{branch}', 'Copied branch: {branch}', { branch: gc.branch })
            });
            return;
          }
          toggleStandalonePopover(gitBtnEl, hostRef, trigger, 'repos');
        });
        shadow.querySelector<HTMLElement>('.bar')?.addEventListener('contextmenu', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          const me = ev as MouseEvent;
          openInlineBarCustomizeMenu(me.clientX, me.clientY, hostRef, trigger);
        });

        if (composer && typeof ResizeObserver !== 'undefined' && !observedComposers.has(composer)) {
          observedComposers.add(composer);
          let lastW = composer.getBoundingClientRect().width;
          let anchorDebounce: number | null = null;
          const ro = new ResizeObserver((entries) => {
            const w = entries[0]?.contentRect?.width ?? 0;
            // 右侧代码分栏/左侧栏展开收起引发宽度变化时，瞬时退让全屏 FX 合成层 480ms 杜绝白闪
            if (w > 0 && Math.abs(w - lastW) >= 20) {
              lastW = w;
              interactiveFx.pauseForLayoutShift(480);
            }
            const curBar = container.querySelector<HTMLElement>(`:scope > [${INLINE_BAR_ATTR}]`);
            if (curBar) applyBarDensity(curBar, composer, w);
            // 动画期间防抖合并宠物 elementsFromPoint 探测与 Toast 定位，避免 60fps 同步回流风暴
            if (anchorDebounce !== null) window.clearTimeout(anchorDebounce);
            anchorDebounce = window.setTimeout(() => {
              anchorDebounce = null;
              mascotStage?.syncAnchor(composer);
              hostToast.syncPosition();
              syncHomeStudioStage(composer);
            }, 110);
          });
          ro.observe(composer);
          disposers.push(() => {
            if (anchorDebounce !== null) window.clearTimeout(anchorDebounce);
            ro.disconnect();
          });
        }
      }
      barHost.dataset.nativeIndicator = nativeIndicatorActive ? '1' : '0';
      applyBarDensity(barHost, composer);
      updateInlineMonitorVisual(barHost);
    }

    // 监听主舞台容器尺寸变化（单实例复用 ResizeObserver，切换舞台时主动 unobserve 旧节点防止泄漏）：宽屏下展开右侧 Side Panel 时居中输入框宽度不变仅水平左移，借此零轮询同步工作台坐标
    const stageTarget =
      findPrimaryConversationView() ||
      primaryComposer?.closest<HTMLElement>('[data-testid="aux-pane-split"], main') ||
      null;
    if (typeof ResizeObserver !== 'undefined' && stageTarget !== observedStageTarget) {
      if (observedStageTarget) {
        try {
          stageResizeObserver?.unobserve(observedStageTarget);
        } catch {
          // 忽略已卸载节点异常
        }
      }
      observedStageTarget = stageTarget;
      if (stageTarget) {
        if (!stageResizeObserver) {
          stageResizeObserver = new ResizeObserver((entries) => {
            const w = entries[0]?.contentRect?.width ?? 0;
            if (w > 0 && Math.abs(w - lastObservedStageWidth) < 8) return;
            if (w > 0 && lastObservedStageWidth > 0 && Math.abs(w - lastObservedStageWidth) >= 20) {
              interactiveFx.pauseForLayoutShift(480);
            }
            if (w > 0) lastObservedStageWidth = w;
            if (stageResizeDebounce !== null) window.clearTimeout(stageResizeDebounce);
            stageResizeDebounce = window.setTimeout(() => {
              stageResizeDebounce = null;
              if (disposed) return;
              const liveComposer = findMainComposerAndEditor(null).composer;
              mascotStage?.syncAnchor(liveComposer);
              hostToast.syncPosition();
              syncHomeStudioStage(liveComposer);
            }, 110);
          });
        }
        stageResizeObserver.observe(stageTarget);
      }
    }

    mascotStage?.syncAnchor(primaryComposer);
    syncHomeStudioStage(primaryComposer);
    syncComposerBranchAndDraftPill(primaryComposer);
    hostToast.syncPosition();
    syncLongCodeBlocks();
    maybeApplyDefaultModelForNewChat(primaryComposer);
    syncExecutionVisualState('dom');
  };

  // 4.0 新建空白对话自动应用全局默认模型与思考强度（每个全新空白对话仅应用一次，绝不覆盖老对话）
  let appliedBlankChatRoute = '';
  const maybeApplyDefaultModelForNewChat = (primaryComposer: HTMLElement | null) => {
    const dm = CFG.defaultModel;
    if (!dm || !dm.enabled || !dm.modelLabel) return;
    const path = `${location.pathname}${location.search}`;
    const hasConversationUuid = /\/c\/[a-zA-Z0-9_-]{8,}/.test(path);
    const hasExistingTurns = Boolean(
      document.querySelector('[data-testid="user-message"], [data-testid="assistant-message"], [data-testid="agent-response"]')
    );
    if (hasExistingTurns) {
      appliedBlankChatRoute = '';
      return;
    }
    const routeKey = hasConversationUuid ? path : `blank:${path}`;
    if (appliedBlankChatRoute === routeKey) return;
    const trigger = findLiveModelTrigger(
      primaryComposer?.querySelector<HTMLElement>(buildHostSelector('modelSelectorTrigger') || '[data-testid="model-selector-trigger"]') || null
    );
    if (!trigger) return;
    const effort: HeatLevel =
      dm.effort === 'low' || dm.effort === 'high' || dm.effort === 'xhigh' ? dm.effort : 'medium';
    const ctx = extractHostModelContext(trigger);
    if (!ctx || ctx.modelOptions.length === 0) return;
    appliedBlankChatRoute = routeKey;
    const curLabel = String(ctx.selectedModel?.label || '').trim().toLowerCase();
    if (curLabel && curLabel === dm.modelLabel.trim().toLowerCase()) return;
    const res = applyHostModelSwitch(trigger, { targetLabel: dm.modelLabel, targetEffort: effort });
    if (res.ok && res.appliedLabel) {
      showHostToast(cdpT('新建对话已应用默认模型：{label}', 'Applied default model for new chat: {label}', { label: res.appliedLabel }));
    }
  };

  // 4. 全局文档捕获阶段委托：模型按钮长按蓄能呼出 Model Lab + 点击外部自动关闭浮层
  //    通过 document capture 统一托管并纳入 disposers，彻底避免热重载残留监听器并避免短按单击与长按误判冲突
  {
    const HOLD_MS = MODEL_HOLD_TRIGGER_MS;
    const holdGuard = new ModelHoldGuard({
      visualDelayMs: MODEL_HOLD_VISUAL_DELAY_MS,
      suppressClickMs: MODEL_HOLD_SUPPRESS_CLICK_MS,
      triggerMs: MODEL_HOLD_TRIGGER_MS,
      moveTolerancePx: MODEL_HOLD_MOVE_TOLERANCE_PX,
      boundsMarginPx: MODEL_HOLD_BOUNDS_MARGIN_PX,
      suppressWindowMs: MODEL_HOLD_SUPPRESS_WINDOW_MS,
      openDebounceMs: MODEL_LAB_OPEN_DEBOUNCE_MS
    });
    modelHoldGuardRef = holdGuard;

    let activeTrigger: HTMLElement | null = null;
    let holdTimer: number | null = null;
    let updateVisual: ((p: number) => void) | null = null;

    const MODEL_TRIGGER_SELECTOR = buildHostSelector('modelSelectorTrigger');

    const findModelTrigger = (ev: Event): HTMLElement | null => {
      const target = ev.target;
      const startEl =
        target instanceof Element ? target : target instanceof Node ? target.parentElement : null;
      let btn = startEl?.closest<HTMLElement>(MODEL_TRIGGER_SELECTOR) ?? null;
      if (!btn && typeof ev.composedPath === 'function') {
        for (const node of ev.composedPath()) {
          if (node instanceof HTMLElement && node.matches(MODEL_TRIGGER_SELECTOR)) {
            btn = node;
            break;
          }
        }
      }
      if (!btn || btn.closest('[data-testid="subagent-tab-conversation"]')) return null;
      // 放行嵌套在模型触发器内部的独立子按钮（如 v2.41.1 新增的配额/模型刷新图标），杜绝长按误拦
      const innerBtn = startEl?.closest<HTMLElement>('button, [role="button"]') ?? null;
      if (innerBtn && innerBtn !== btn && btn.contains(innerBtn)) return null;
      return btn;
    };

    const modelFocusGuard = new ModelSwitchFocusGuard({
      domBus,
      findModelTrigger: () => findLiveModelTrigger(null),
      findVisibleNativeModelMenu,
      isNativeModelMenuOpen,
      isModelLabOpen: () => Boolean(openMlabHost),
      getComposerEditor: () => findMainComposerAndEditor(null).editor,
      isEffortBarElement: (el) => Boolean(el?.closest?.(`[${MODEL_MENU_EFFORT_ATTR}]`))
    });
    modelFocusGuardRef = modelFocusGuard;
    modelFocusGuard.start();
    disposers.push(() => {
      modelFocusGuard.dispose();
      if (modelFocusGuardRef === modelFocusGuard) modelFocusGuardRef = null;
    });

    if (CFG.flags.effortSlider && CFG.flags.modelHoldHint !== false) {
      const holdHintCtrl = new ModelHoldHintController({
        isEnabled: () => Boolean(CFG.flags.effortSlider),
        isDark: () => resolveEffectiveDark(),
        getLocale: () => getCdpLocale(),
        isMotionEnabled: () => CFG.motionLevel !== 'off',
        isBusyOrBlocked: () =>
          Boolean(openMlabHost) ||
          holdGuard.isPressing() ||
          holdGuard.isTriggeredHeld() ||
          Boolean(findVisibleNativeModelMenu()),
        findModelTrigger
      });
      holdHintCtrlRef = holdHintCtrl;
      holdHintCtrl.start();
      disposers.push(() => {
        holdHintCtrl.destroy();
        if (holdHintCtrlRef === holdHintCtrl) holdHintCtrlRef = null;
      });
    }

    const isEventInsideModelLab = (ev: Event): boolean => {
      if (!openMlabHost) return false;
      const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [ev.target];
      return path.includes(openMlabHost);
    };

    const swallowEvent = (ev: Event) => {
      ev.preventDefault();
      ev.stopImmediatePropagation();
    };

    const cancelHold = (burst = false) => {
      if (holdTimer !== null) {
        window.clearTimeout(holdTimer);
        holdTimer = null;
      }
      updateVisual = null;
      if (activeTrigger) {
        activeTrigger.removeAttribute('data-agy-prism-pressing');
        activeTrigger = null;
      }
      cleanupHoldOverlay(burst);
    };

    const completeHold = () => {
      if (!activeTrigger) return;
      if (!holdGuard.triggerIfPressing(performance.now())) return;
      const targetTrigger = activeTrigger;
      if (!lastHoldStarOrigin) {
        const r = targetTrigger.getBoundingClientRect();
        lastHoldStarOrigin = { x: r.right - 6, y: r.top + r.height * 0.5 };
      }
      updateVisual?.(1);
      cancelHold(true);
      openModelLabPopup(targetTrigger);
    };

    disposers.push(() => {
      cancelHold(false);
      holdGuard.resetAll();
      if (modelHoldGuardRef === holdGuard) {
        modelHoldGuardRef = null;
      }
    });

    // 在 window 捕获阶段先于 document / React / Base UI 拦截模型按钮 mousedown，
    // 防止蓄能期间或元素选择器打开态提前把原生模型下拉菜单顶出
    addListener(
      window,
      'mousedown',
      (ev) => {
        if (!CFG.flags.effortSlider) return;
        const me = ev as MouseEvent;
        const trigger = findModelTrigger(ev);
        const decision = holdGuard.onMouseDown({
          button: me.button,
          hasModifier: me.metaKey || me.ctrlKey || me.altKey || me.shiftKey,
          isModelTrigger: Boolean(trigger),
          isNativeMenuOpen: isNativeModelMenuOpen(trigger),
          isModelLabOpen: Boolean(openMlabHost),
          isBypassed: performance.now() < bypassModelHoldUntil,
          isEnabled: Boolean(CFG.flags.effortSlider),
          isImeComposing: false
        });
        if (decision.swallow) {
          swallowEvent(ev);
        } else if (decision.stopPropagation) {
          ev.stopPropagation();
        }
      },
      true
    );

    // window 捕获阶段处理：点击外部自动关闭浮层 + 模型按钮长按蓄能与防误触状态机
    addListener(
      window,
      'pointerdown',
      (ev) => {
        const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [ev.target];
        const inPop = openPopoverHost ? path.includes(openPopoverHost) : false;
        const inBar = path.some((n) => n instanceof HTMLElement && n.hasAttribute(INLINE_BAR_ATTR));
        const inMlab = openMlabHost ? path.includes(openMlabHost) : false;
        const inMenu = openMenuHost ? path.includes(openMenuHost) : false;
        const trigger = findModelTrigger(ev);
        const wasMlabOpen = Boolean(openMlabHost);

        if (openPopoverHost && !inPop && !inBar) closePopover();
        if (openMenuHost && !inMenu) closeCtxMenu();
        // 点击元素选择器外部且非模型按钮时正常关闭；点在模型按钮上由状态机统一做防抖与吞 click 处理
        if (openMlabHost && !inMlab && !trigger) {
          closeModelLabPopup();
        }

        if (!CFG.flags.effortSlider) {
          if (openMlabHost && !inMlab) closeModelLabPopup();
          return;
        }

        const pe = ev as PointerEvent;
        const rect = trigger ? trigger.getBoundingClientRect() : null;
        const triggerRect: HoldBoundsRect | null = rect
          ? { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
          : null;

        const decision = holdGuard.onPointerDown({
          now: performance.now(),
          pointerId: pe.pointerId,
          isPrimary: pe.isPrimary !== false,
          button: pe.button,
          hasModifier: pe.metaKey || pe.ctrlKey || pe.altKey || pe.shiftKey,
          isModelTrigger: Boolean(trigger),
          isNativeMenuOpen: isNativeModelMenuOpen(trigger),
          isModelLabOpen: wasMlabOpen,
          isInModelLab: inMlab,
          isBypassed: performance.now() < bypassModelHoldUntil,
          isEnabled: Boolean(CFG.flags.effortSlider),
          isImeComposing: false,
          clientX: pe.clientX,
          clientY: pe.clientY,
          triggerRect
        });

        if (decision.action === 'absorb_while_mlab_open') {
          if (decision.closeModelLab) {
            closeModelLabPopup();
          }
          swallowEvent(ev);
          return;
        }

        if (decision.action === 'release_native_menu') {
          cancelHold(false);
          return;
        }

        if (decision.action !== 'start_hold' || !trigger) {
          return;
        }

        // 拦截 pointerdown 传播：避免蓄能期间顶出原生菜单，同时保留正常单击的合成 click
        ev.stopPropagation();
        imeGuard.endComposition();
        holdHintCtrlRef?.dismissTransientHint();
        cancelHold(false);
        activeTrigger = trigger;

        holdTimer = window.setTimeout(() => completeHold(), HOLD_MS);

        const tick = () => {
          if (!activeTrigger || !holdGuard.isPressing()) return;
          const step = holdGuard.onTick(performance.now());
          // 前 MODEL_HOLD_VISUAL_DELAY_MS（300ms）为纯净单击保护期，不渲染蓄能层、不闪烁按压描边
          if (step.showVisual && !updateVisual) {
            activeTrigger.setAttribute('data-agy-prism-pressing', '1');
            updateVisual = createHoldOverlay(activeTrigger);
          }
          updateVisual?.(step.progress);
          if (step.triggered) {
            const targetTrigger = activeTrigger;
            if (!lastHoldStarOrigin) {
              const r = targetTrigger.getBoundingClientRect();
              lastHoldStarOrigin = { x: r.right - 6, y: r.top + r.height * 0.5 };
            }
            updateVisual?.(1);
            cancelHold(true);
            openModelLabPopup(targetTrigger);
            return;
          }
          if (step.active) {
            holdRaf = requestAnimationFrame(tick);
          }
        };
        holdRaf = requestAnimationFrame(tick);
      },
      true
    );

    addListener(
      window,
      'pointermove',
      (ev) => {
        if (!holdGuard.isPressing()) return;
        const pe = ev as PointerEvent;
        const res = holdGuard.onPointerMove({
          now: performance.now(),
          pointerId: pe.pointerId,
          clientX: pe.clientX,
          clientY: pe.clientY
        });
        if (res.cancelled) {
          cancelHold(false);
        }
      },
      true
    );

    addListener(
      window,
      'pointerup',
      (ev) => {
        const pe = ev as PointerEvent;
        const res = holdGuard.onPointerUp({
          now: performance.now(),
          pointerId: pe.pointerId,
          isModelTrigger: Boolean(findModelTrigger(ev))
        });
        if (res.cancelHold) {
          cancelHold(false);
        }
        if (res.swallow) {
          swallowEvent(ev);
        }
      },
      true
    );

    addListener(
      window,
      'mouseup',
      (ev) => {
        const res = holdGuard.onMouseUp({
          now: performance.now(),
          isModelTrigger: Boolean(findModelTrigger(ev))
        });
        if (res.cancelHold) {
          cancelHold(false);
        }
        if (res.swallow) {
          swallowEvent(ev);
        }
      },
      true
    );

    addListener(
      window,
      'pointercancel',
      () => {
        const res = holdGuard.onInterrupt('pointercancel', performance.now());
        if (res.cancelHold) cancelHold(false);
      },
      true
    );

    addListener(window, 'blur', () => {
      const res = holdGuard.onInterrupt('blur', performance.now());
      if (res.cancelHold) cancelHold(false);
    });

    addListener(document, 'visibilitychange', () => {
      if (!document.hidden) return;
      const res = holdGuard.onInterrupt('visibilityhidden', performance.now());
      if (res.cancelHold) cancelHold(false);
    });

    addListener(
      window,
      'wheel',
      () => {
        const res = holdGuard.onInterrupt('wheel', performance.now());
        if (res.cancelHold) cancelHold(false);
      },
      { capture: true, passive: true }
    );

    addListener(
      window,
      'contextmenu',
      () => {
        const res = holdGuard.onInterrupt('contextmenu', performance.now());
        if (res.cancelHold) cancelHold(false);
      },
      true
    );

    addListener(
      window,
      'click',
      (ev) => {
        const res = holdGuard.onClick({
          now: performance.now(),
          isModelTrigger: Boolean(findModelTrigger(ev)),
          isInModelLab: isEventInsideModelLab(ev),
          isModelLabOpen: Boolean(openMlabHost)
        });
        if (res.swallow) {
          swallowEvent(ev);
        }
      },
      true
    );

    addListener(
      window,
      'auxclick',
      (ev) => {
        if (holdGuard.isTriggeredHeld(performance.now()) || (Boolean(openMlabHost) && Boolean(findModelTrigger(ev)))) {
          swallowEvent(ev);
        }
      },
      true
    );

    addListener(
      window,
      'keydown',
      (ev) => {
        if (ignoreInternalEscapeForMlab) return;
        const ke = ev as KeyboardEvent;
        if (holdGuard.isPressing()) {
          const res = holdGuard.onInterrupt('keydown', performance.now());
          if (res.cancelHold) cancelHold(false);
        }
        if (ke.key === 'Escape') {
          closePopover();
          closeModelLabPopup();
          closeCtxMenu();
        }
      },
      true
    );
  }

  // 新模块只接入页面编辑事务与既有桌面桥接，统一沿用本次文档的生命周期。
  const getComposerEditor = () => findMainComposerAndEditor(null).editor;
  const currentConversation = () => {
    const state = detectCurrentConversationState();
    return state.conversationId || (state.isNewChat ? '' : telemetry?.session?.conversationId) || '';
  };
  const getConversationKey = () => { const state = detectCurrentConversationState(); return state.conversationId || state.routeKey; };
  const fillComposer = (text: string, mode: 'append' | 'replace_if_empty' = 'append'): boolean => {
    const editor = getComposerEditor();
    if (!editor || disposed) { showHostToast(cdpT('未定位到主对话输入框', 'Main chat composer not found')); return false; }
    void insertTextIntoLexicalEditor(editor, text, mode).then((result) => {
      if (!disposed && !result.ok) showHostToast(result.skippedForDraft
        ? cdpT('输入框已有草稿，为防覆盖未替换', 'Draft already present; skipped replacing to avoid data loss')
        : cdpT('未能写入输入框，请重试', 'Failed to write to composer, please retry'));
    });
    return true;
  };
  const addQuote = (chip: Pick<QuoteChipItem, 'content'> & Partial<QuoteChipItem>) => {
    if (disposed) return;
    fillComposer(`\n${chip.content}\n`);
  };
  const normalizeFilePath = (raw: string): string => {
    if (!/^file:\/\//i.test(raw)) return raw.replace(/#L?\d+(?:(?:C|:)\d+)?(?:-L?\d+)?$/i, '');
    const platform =
      typeof navigator !== 'undefined' && /win/i.test(navigator.platform || navigator.userAgent || '')
        ? 'win32'
        : 'posix';
    const parsed = parseFileUriToLocalPath(raw, { platform });
    return parsed ? parsed.path : raw;
  };
  const previewRequest = async (req: QuickLookOpenRequest): Promise<FileQuickLookPayload | void> => {
    const activeCid = currentConversation() || cachedSwitcherData?.activeConversationId || undefined;
    const result = await requestBridge<Layer2BridgeResponses['file_quicklook_result']>('file_quicklook', {
      rootDir: req.rootDir, relPath: req.relPath, startLine: req.line, mode: req.mode || 'source', includeDiff: true,
      ...(req.compareWithMain ? { compareWithMain: true } : {}),
      ...(activeCid ? { conversationId: activeCid } : {})
    }, 'file_quicklook_result');
    if (disposed) return;
    const payload = result?.payload;
    if (!payload) { showHostToast(cdpT('文件预览超时，请重试', 'File preview timed out, please retry')); return; }
    // 关联请求已核验；回显请求路径避免桌面 realpath 规范化造成同一文件的误判。
    return { ...payload, rootDir: req.rootDir, relPath: req.relPath };
  };
  let absolutePreviewSequence = 0;
  const openQuickLook = async (raw: string, line?: number, mode: 'source' | 'diff' = 'source', compareWithMain = false) => {
    if (!uxCfg.quickLookEnabled || !quickLookCtrl) { showHostToast(cdpT('请先开启文件快览', 'Enable File Quick Look first')); return; }
    const sequence = ++absolutePreviewSequence;
    const filePath = normalizeFilePath(raw);
    const activeCid = currentConversation() || cachedSwitcherData?.activeConversationId || undefined;
    const rootDir = cachedSwitcherData?.rootDir || '';
    const slashPath = filePath.replace(/\\/g, '/');
    const slashRoot = rootDir.replace(/\\/g, '/').replace(/\/$/, '');
    const relPath = slashRoot && slashPath.startsWith(`${slashRoot}/`) ? slashPath.slice(slashRoot.length + 1)
      : !/^(?:\/|[A-Za-z]:)/.test(slashPath) ? slashPath : '';
    if (relPath) { await quickLookCtrl.openFile({ rootDir, relPath, line, mode, ...(compareWithMain ? { compareWithMain: true } : {}) }); return; }
    const result = await requestBridge<Layer2BridgeResponses['file_quicklook_result']>('file_quicklook', {
      filePath, startLine: line, mode, includeDiff: true,
      ...(compareWithMain ? { compareWithMain: true } : {}),
      ...(activeCid ? { conversationId: activeCid } : {})
    }, 'file_quicklook_result');
    if (disposed || sequence !== absolutePreviewSequence) return;
    if (result?.payload && (result.payload.ok || result.payload.blocked || result.payload.mode === 'locked')) quickLookCtrl?.renderPayload(result.payload);
    else showHostToast(result?.payload?.error || cdpT('文件预览失败，请重试', 'File preview failed, please retry'));
  };
  const switcherSequences = new Map<string, number>();
  const ackedRadarMap = new Map<string, number>();
  disposers.push(() => ackedRadarMap.clear());
  let lastSidebarRefresh = 0;
  function readSidebarSnapshot(): SidebarSwitcherDataPayload | undefined {
    try {
      const raw = window.sessionStorage?.getItem?.(SIDEBAR_SNAPSHOT_STORAGE_KEY);
      if (!raw) return undefined;
      const parsed = JSON.parse(raw) as { savedAtMs?: unknown; data?: SidebarSwitcherDataPayload } | null;
      if (!parsed || typeof parsed.savedAtMs !== 'number' || Date.now() - parsed.savedAtMs > SIDEBAR_SNAPSHOT_TTL_MS) return undefined;
      const snapshot = parsed.data;
      if (!snapshot || !Array.isArray(snapshot.sessions)) return undefined;
      const convState = detectCurrentConversationState();
      // 空白新对话页恢复快照时必须丢弃旧会话高亮，避免误高亮旧会话并误发 ack_radar_session 消除未读提示。
      const activeConversationId = convState.isNewChat
        ? undefined
        : (convState.conversationId || telemetry?.session?.conversationId || snapshot.activeConversationId || undefined);
      const hostSidebar = extractHostSidebarProjects();
      const hostProjects = Array.from(
        new Set([...(snapshot.hostProjects ?? []), ...hostSidebar.projectKeys])
      );
      return {
        ...snapshot,
        projectLabels: { ...hostSidebar.labels, ...snapshot.projectLabels },
        ...(hostProjects.length ? { hostProjects } : {}),
        activeConversationId
      };
    } catch {
      return undefined;
    }
  }
  function persistSidebarSnapshot(data: SidebarSwitcherDataPayload) {
    try {
      const storage = window.sessionStorage;
      if (!storage || typeof storage.setItem !== 'function') return;
      const sessions = Array.isArray(data.sessions) ? data.sessions : [];
      const folders = data.taxonomy?.folders ?? [];
      const hostProjects = Array.isArray(data.hostProjects) ? data.hostProjects : [];
      if (sessions.length === 0 && folders.length === 0 && hostProjects.length === 0) {
        storage.removeItem?.(SIDEBAR_SNAPSHOT_STORAGE_KEY);
        return;
      }
      const buildCompact = (limit: number) =>
        sessions.slice(0, limit).map((item) => ({
          conversationId: item.conversationId,
          title: item.title,
          projectKey: item.projectKey,
          projectId: item.projectId,
          workspace: item.workspace,
          folderId: item.folderId,
          tags: item.tags,
          pinned: item.pinned,
          starred: item.starred,
          state: item.state,
          headline: typeof item.headline === 'string' && item.headline.length > 64 ? item.headline.slice(0, 64) : item.headline,
          updatedAtMs: item.updatedAtMs,
          lastModifiedMs: item.lastModifiedMs,
          activeSubagentCount: item.activeSubagentCount,
          thinkingActive: item.thinkingActive
        }));
      const saveWithLimit = (limit: number) => {
        const snapshot: SidebarSwitcherDataPayload = {
          sessions: buildCompact(limit),
          ...(data.taxonomy ? { taxonomy: data.taxonomy } : {}),
          ...(data.activeProject ? { activeProject: data.activeProject } : {}),
          ...(data.projectLabels ? { projectLabels: data.projectLabels } : {}),
          ...(data.projectAliases ? { projectAliases: data.projectAliases } : {}),
          ...(hostProjects.length ? { hostProjects } : {}),
          ...(data.rootDir ? { rootDir: data.rootDir } : {}),
          ...(data.activeConversationId ? { activeConversationId: data.activeConversationId } : {})
        };
        storage.setItem(SIDEBAR_SNAPSHOT_STORAGE_KEY, JSON.stringify({ savedAtMs: Date.now(), data: snapshot }));
      };
      try {
        saveWithLimit(1200);
      } catch {
        // sessionStorage 空间紧张时回退到 120 条轻量快照
        saveWithLimit(120);
      }
    } catch { /* 存储受限或超限时静默降级，不影响主流程。 */ }
  }
  function resolveActiveSessionWorktree(): { worktreePath: string; mainRepoPath: string; branch?: string } | null {
    const activeCid = currentConversation() || cachedSwitcherData?.activeConversationId || '';
    if (!activeCid || !cachedSwitcherData?.sessions?.length) return null;
    const activeSession = cachedSwitcherData.sessions.find((s) => s.conversationId === activeCid);
    if (activeSession?.worktreePath && activeSession?.mainRepoPath) {
      return {
        worktreePath: activeSession.worktreePath,
        mainRepoPath: activeSession.mainRepoPath,
        ...(activeSession.worktreeBranch ? { branch: activeSession.worktreeBranch } : {})
      };
    }
    return null;
  }
  function syncActiveConversationId(nextId: string | undefined) {
    const cleanId = nextId?.trim() || '';
    let rootDirChanged = false;
    if (cachedSwitcherData) {
      const targetSession = cleanId
        ? cachedSwitcherData.sessions?.find((item) => item.conversationId === cleanId)
        : undefined;
      const targetRoot = targetSession?.worktreePath || targetSession?.mainRepoPath || '';
      const nextRootDir = targetRoot && targetRoot !== cachedSwitcherData.rootDir ? targetRoot : cachedSwitcherData.rootDir;
      rootDirChanged = Boolean(targetRoot && targetRoot !== cachedSwitcherData.rootDir);
      cachedSwitcherData = {
        ...cachedSwitcherData,
        activeConversationId: cleanId,
        ...(nextRootDir ? { rootDir: nextRootDir } : {})
      };
      persistSidebarSnapshot(cachedSwitcherData);
    }
    sidebarSwitcherCtrl?.setData({
      activeConversationId: cleanId,
      ...(rootDirChanged && cachedSwitcherData?.rootDir ? { rootDir: cachedSwitcherData.rootDir } : {})
    });
    if (rootDirChanged) {
      void refreshSwitcher();
    }
  }
  const applySwitcherData = (data: SidebarSwitcherDataPayload) => {
    const convState = detectCurrentConversationState();
    const detectedConversationId =
      convState.conversationId || (convState.isNewChat ? '' : telemetry?.session?.conversationId) || '';
    // 空白新对话页（isNewChat）不得沿用缓存旧会话 ID，且显式写入 activeConversationId 以清除侧栏旧高亮；
    // 仅在已有消息的非 /c/ 路由页面保留缓存高亮，避免 taxonomy_updated 等局部推送抹掉当前会话。
    const activeConversationId = convState.isNewChat
      ? (data.activeConversationId || undefined)
      : (detectedConversationId || data.activeConversationId || cachedSwitcherData?.activeConversationId || undefined);
    // 服务端下发的 projectAliases 为全量权威映射：收到新映射时整体替换而非浅合并，避免撤回的共享目录别名永久滞留。
    const nextProjectAliases = data.projectAliases !== undefined ? { ...data.projectAliases } : cachedSwitcherData?.projectAliases;
    const hostSidebar = extractHostSidebarProjects();
    // 服务端下发的 hostProjects 来自官方磁盘项目清单，具有权威性；局部更新未携带 hostProjects 时必须保留已缓存清单，避免被不完整的原生 DOM 列表覆写抹除 0 会话项目。
    const nextHostProjects =
      data.hostProjects !== undefined
        ? [...data.hostProjects]
        : cachedSwitcherData?.hostProjects !== undefined
          ? cachedSwitcherData.hostProjects
          : hostSidebar.projectKeys.length > 0
            ? hostSidebar.projectKeys
            : undefined;
    // DOM 标签仅作缺省兜底，绝不覆盖已缓存或服务端下发的官方磁盘项目名。
    const rawNextLabels: Record<string, string> = {
      ...hostSidebar.labels,
      ...cachedSwitcherData?.projectLabels,
      ...data.projectLabels
    };
    // 若历史路径已归并进最新 projectAliases，按精确键与归一化路径键一并清理，防止尾斜杠/大小写变体残留诱发误判。
    if (nextProjectAliases) {
      const normalizedAliasPaths = new Set(
        Object.keys(nextProjectAliases)
          .map((k) => normalizeWorkspacePathKey(k))
          .filter(Boolean)
      );
      for (const aliasKey of Object.keys(nextProjectAliases)) {
        if (Object.hasOwn(rawNextLabels, aliasKey)) delete rawNextLabels[aliasKey];
      }
      if (normalizedAliasPaths.size > 0) {
        for (const labelKey of Object.keys(rawNextLabels)) {
          const norm = normalizeWorkspacePathKey(labelKey);
          if (norm && normalizedAliasPaths.has(norm)) delete rawNextLabels[labelKey];
        }
      }
    }
    const nextData: SidebarSwitcherDataPayload = {
      ...data,
      projectLabels: rawNextLabels,
      ...(nextProjectAliases !== undefined ? { projectAliases: nextProjectAliases } : {}),
      ...(nextHostProjects !== undefined ? { hostProjects: nextHostProjects } : {}),
      activeConversationId
    };
    cachedSwitcherData = { ...cachedSwitcherData, ...nextData };
    persistSidebarSnapshot(cachedSwitcherData);
    sidebarSwitcherCtrl?.setData(nextData);
    syncHomeStudioWorkspaceContext();
    syncHomeStudioStage(null);
  };
  const refreshSwitcher = async (files?: { rootDir: string; relDir: string }, opts?: { includeFiles?: boolean }) => {
    if (!sidebarSwitcherCtrl || disposed) return;
    const key = files ? `${files.rootDir}\n${files.relDir}` : 'sessions';
    const sequence = (switcherSequences.get(key) || 0) + 1;
    switcherSequences.set(key, sequence);
    lastSidebarRefresh = Date.now();
    const activeConversationId = currentConversation();
    const skipFiles = !(files || opts?.includeFiles);
    const result = await requestBridge<Layer2BridgeResponses['switcher_sessions_result']>('list_switcher_sessions', {
      ...files, skipFiles, ...(activeConversationId ? { activeConversationId } : {})
    }, 'switcher_sessions_result');
    if (disposed || sequence !== switcherSequences.get(key)) return;
    if (files && cachedSwitcherData?.rootDir && files.rootDir !== cachedSwitcherData.rootDir) return;
    if (result?.data?.ok) {
      const data = { ...result.data };
      // 子目录只合并 fileTree；全量 files 会让控制器清掉其他已展开目录。
      if (files?.relDir) delete data.files;
      applySwitcherData(data);
    }
    else showHostToast(result?.data?.error || cdpT('会话列表暂不可用，请重试', 'Session list unavailable, please retry'));
  };
  const toggleProjectFoldersInTree = (projectKey: string, expand: boolean) => {
    const controller = sidebarSwitcherCtrl as {
      setAllFoldersOpen?: (projectKey: string, open: boolean) => void;
      setProjectFoldersExpanded?: (projectKey: string, expand: boolean) => void;
    } | null;
    if (controller?.setAllFoldersOpen) {
      controller.setAllFoldersOpen(projectKey, expand);
      return;
    }
    if (controller?.setProjectFoldersExpanded) {
      controller.setProjectFoldersExpanded(projectKey, expand);
      return;
    }
    // 兼容尚未升级的控制器，不将项目键拼进选择器，避免特殊字符误匹配。
    const root = document.getElementById(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    const projectDetails = Array.from(root?.querySelectorAll<HTMLDetailsElement>('details[data-project-group]') ?? [])
      .find((node) => node.getAttribute('data-project-group') === projectKey);
    if (!projectDetails) { void refreshSwitcher(); return; }
    if (expand) { projectDetails.open = true; projectDetails.dispatchEvent(new Event('toggle')); }
    for (const folder of projectDetails.querySelectorAll<HTMLDetailsElement>('details.folder, details.ungrouped')) {
      folder.open = expand;
      folder.dispatchEvent(new Event('toggle'));
    }
    sidebarSwitcherCtrl?.syncSidebarTreeGeometry?.();
  };
  const ackRadarSession = (conversationId: string, updatedAtMs?: number) => {
    if (disposed || typeof conversationId !== 'string' || /[\/\\\u0000-\u001f\u007f]/.test(conversationId)) return;
    const cid = conversationId.trim();
    if (!cid || cid === '.' || cid === '..') return;
    const session = cachedSwitcherData?.sessions?.find((item) => item.conversationId === cid);
    const effectiveTs = typeof updatedAtMs === 'number' && Number.isFinite(updatedAtMs) && updatedAtMs > 0
      ? updatedAtMs : session?.updatedAtMs || session?.lastModifiedMs || Date.now();
    // 控制器已更新自身状态；同步缓存时替换数组和会话，避免改写共享回包或再次触发回执。
    if (cachedSwitcherData?.sessions && session?.state === 'unread_done') {
      cachedSwitcherData = { ...cachedSwitcherData, sessions: cachedSwitcherData.sessions.map((item) =>
        item.conversationId === cid && item.state === 'unread_done' ? { ...item, state: 'idle' } : item) };
    }
    // 同一会话只确认更晚的完成时间，重复回调仍可先修正缓存中的未读状态。
    const lastAckTs = ackedRadarMap.get(cid) ?? 0;
    if (!disposed && effectiveTs > lastAckTs) {
      ackedRadarMap.set(cid, effectiveTs);
      postBridge({ type: 'ack_radar_session', conversationId: cid, updatedAtMs: effectiveTs });
    }
  };
  const taxonomyContext = (conversationId: string): ContextMenuSessionTaxonomyContext => {
    const data = cachedSwitcherData;
    const session = data?.sessions?.find((item) => item.conversationId === conversationId);
    const store = data?.taxonomy;
    const meta = store?.sessions[conversationId];
    const aliases = data?.projectAliases;
    const resolveCanonicalKey = (rawKey?: string): string => resolveCanonicalAliasFromMap(rawKey || '', aliases);
    const projectKey = resolveCanonicalKey(session?.projectKey || session?.projectId || session?.workspace || data?.activeProject);
    // 同项目同级分区按手动 sortOrder 稳定排列（未设置或相等时保持原顺序），使右键「移动到分区」与手动排序一致。
    const rawFolders = store?.folders ?? [];
    const origIndex = new Map(rawFolders.map((item, idx) => [item.id, idx]));
    const compareMenuFolders = (left: (typeof rawFolders)[number], right: (typeof rawFolders)[number]) =>
      ((left.sortOrder ?? 0) - (right.sortOrder ?? 0)) || ((origIndex.get(left.id) ?? 0) - (origIndex.get(right.id) ?? 0));
    const byProjectId = new Map<string, Map<string, (typeof rawFolders)[number]>>();
    for (const folder of rawFolders) {
      const canonicalFolderProject = resolveCanonicalKey(folder.projectKey);
      const map = byProjectId.get(canonicalFolderProject) ?? new Map<string, (typeof rawFolders)[number]>();
      map.set(folder.id, folder);
      byProjectId.set(canonicalFolderProject, map);
    }
    const validParentOf = new Map<string, string | null>();
    const childrenByParent = new Map<string, (typeof rawFolders)[number][]>();
    const rootOrder: (typeof rawFolders)[number][] = [];
    for (const item of rawFolders) {
      const sameProjMap = byProjectId.get(resolveCanonicalKey(item.projectKey))!;
      let validParent: string | null = item.parentId && sameProjMap.has(item.parentId) ? item.parentId : null;
      const seen = new Set([item.id]);
      let cur = validParent;
      while (cur) {
        if (seen.has(cur)) { validParent = null; break; }
        seen.add(cur);
        const next = sameProjMap.get(cur)?.parentId ?? null;
        cur = next && sameProjMap.has(next) ? next : null;
      }
      validParentOf.set(item.id, validParent);
      if (validParent) {
        const list = childrenByParent.get(validParent) ?? [];
        list.push(item);
        childrenByParent.set(validParent, list);
      } else {
        rootOrder.push(item);
      }
    }
    // 顶级分区按同项目槽位重排：同项目顶级分区按 sortOrder 排序后填回各自原槽位，不打乱不同项目的既有交错顺序。
    const projectRootSlots = new Map<string, number[]>();
    rootOrder.forEach((item, idx) => {
      const canonicalFolderProject = resolveCanonicalKey(item.projectKey);
      const slots = projectRootSlots.get(canonicalFolderProject) ?? [];
      slots.push(idx);
      projectRootSlots.set(canonicalFolderProject, slots);
    });
    const sortedRoots = [...rootOrder];
    for (const slots of projectRootSlots.values()) {
      if (slots.length <= 1) continue;
      const sorted = slots.map((slot) => rootOrder[slot]).sort(compareMenuFolders);
      slots.forEach((slot, i) => { sortedRoots[slot] = sorted[i]; });
    }
    const folders: ContextMenuSessionTaxonomyContext['folders'] = [];
    const visit = (folder: (typeof rawFolders)[number], names: string[]) => {
      const nextNames = [...names, folder.name];
      folders.push({ id: folder.id, projectKey: resolveCanonicalKey(folder.projectKey), path: nextNames.join(' / '), color: folder.color, depth: nextNames.length - 1 });
      const children = [...(childrenByParent.get(folder.id) ?? [])].sort(compareMenuFolders);
      for (const child of children) visit(child, nextNames);
    };
    for (const rootFolder of sortedRoots) visit(rootFolder, []);
    return { projectKey, folders: uxCfg.taxonomyEnabled ? folders : [], tags: uxCfg.taxonomyEnabled ? store?.tags ?? [] : [],
      session: { ...session, ...meta, conversationId, projectKey, tags: [...(meta?.tags ?? session?.tags ?? [])] } };
  };
  const mutateTaxonomy = async (payload: Record<string, unknown>) => {
    if (!uxCfg.taxonomyEnabled) { showHostToast(cdpT('请先开启会话分类', 'Enable Session Taxonomy first')); return null; }
    const result = await requestBridge<Layer2BridgeResponses['session_taxonomy_result']>('session_taxonomy', payload, 'session_taxonomy_result');
    if (disposed) return null;
    if (!result?.data?.ok) { showHostToast(result?.data?.error || cdpT('分类操作失败，请重试', 'Taxonomy action failed, please retry')); return null; }
    if (result.data.store) {
      applySwitcherData({
        taxonomy: result.data.store,
        ...(result.data.projectLabels ? { projectLabels: result.data.projectLabels } : {}),
        ...(result.data.projectAliases ? { projectAliases: result.data.projectAliases } : {}),
        ...(Array.isArray(result.data.hostProjects) ? { hostProjects: result.data.hostProjects } : {})
      });
    }
    return result.data;
  };
  const sessionAction = async (payload: { conversationId: string; title?: string; pinned?: boolean; starred?: boolean; archived?: boolean }) => {
    const result = await requestBridge<Layer2BridgeResponses['session_action_result']>('session_action', payload, 'session_action_result');
    if (disposed) return;
    if (result?.ok) await refreshSwitcher();
    else showHostToast(result?.error || cdpT('会话操作失败，请重试', 'Session action failed, please retry'));
  };
  const quoteSession = async (payload: { conversationId: string; title?: string }) => {
    const recipient = getConversationKey();
    const result = await requestBridge<Layer2BridgeResponses['quote_session_summary_result']>('quote_session_summary', payload, 'quote_session_summary_result');
    if (disposed) return;
    if (recipient !== getConversationKey()) { showHostToast(cdpT('当前会话已切换，请重新引用摘要', 'Active session changed; please re-quote summary')); return; }
    if (result?.ok && result.chip) addQuote(result.chip);
    else showHostToast(result?.error || cdpT('会话摘要暂不可用，请重试', 'Session summary unavailable, please retry'));
  };
  const switchSession = (conversationId: string) => {
    if (disposed || typeof conversationId !== 'string' || !conversationId.trim() || /[\/\\\u0000-\u001f\u007f]/.test(conversationId)
      || conversationId === '.' || conversationId === '..') return;
    const finishSwitch = () => {
      notifyDomTurboConversationChanged(conversationId, true);
      syncActiveConversationId(conversationId);
      scheduleOwnedTimeout(() => pullTelemetry(false), 60);
    };
    try {
      const targetPath = '/c/' + encodeURIComponent(conversationId);
      const links = Array.from(document.querySelectorAll<HTMLAnchorElement>(
        '[data-testid="conversation-row-sidebar"] a[href*="/c/"], [data-cascade-id] a[href*="/c/"], a[href^="/c/"]'
      )).flatMap((link) => {
        try {
          const url = new URL(link.getAttribute('href') || '', window.location.href);
          return url.origin === window.location.origin && url.pathname.startsWith('/c/') ? [{ link, path: url.pathname }] : [];
        } catch { return []; }
      });
      const visible = links.find(({ link }) => link.closest('[data-cascade-id]')?.getAttribute('data-cascade-id') === conversationId)
        ?? links.find(({ path }) => path === targetPath);
      if (visible) { visible.link.click(); finishSwitch(); return; }

      // 虚拟列表视口外没有可点行，只调用携带目标路径的路由函数，并保留接收者绑定。
      const tried = new Set<unknown>();
      const tryNavigate = (props: Record<string, unknown> | undefined): boolean => {
        for (const [owner, key] of [[props, 'navigate'], [props?.router, 'push'], [props?.history, 'push'], [props, 'onNavigate']] as const) {
          if (!owner || typeof owner !== 'object') continue;
          const navigate = (owner as Record<string, unknown>)[key];
          if (typeof navigate !== 'function' || tried.has(navigate)) continue;
          tried.add(navigate);
          try { void Promise.resolve(navigate.call(owner, targetPath)).catch(() => {}); }
          catch { /* 当前组件的路由已卸载时继续尝试其他入口。 */ }
          if (window.location.pathname === targetPath) return true;
        }
        return false;
      };
      for (const { link } of links) {
        const record = link as unknown as Record<string, unknown>;
        const propsKey = Object.keys(link).find((key) => key.startsWith('__reactProps$'));
        if (propsKey && tryNavigate(record[propsKey] as Record<string, unknown>)) { finishSwitch(); return; }
        const fiberKey = Object.keys(link).find((key) => key.startsWith('__reactFiber$'));
        let fiber = fiberKey ? record[fiberKey] as Record<string, unknown> | null : null;
        for (let depth = 0; fiber && depth < 24; depth++) {
          if (tryNavigate(fiber.memoizedProps as Record<string, unknown>)) { finishSwitch(); return; }
          fiber = fiber.return as Record<string, unknown> | null;
        }
      }
      // 同源相对路径通知宿主路由器，不新建文档，也不离开当前客户端。
      const target = new URL(targetPath, window.location.href);
      if (typeof window.history?.pushState !== 'function' || !targetPath.startsWith('/c/')
        || target.origin !== window.location.origin || target.pathname !== targetPath) return;
      window.history.pushState(null, '', targetPath);
      window.dispatchEvent(typeof PopStateEvent === 'function' ? new PopStateEvent('popstate') : new Event('popstate'));
      finishSwitch();
    } catch {
      showHostToast(cdpT('无法切换会话，请重试', 'Unable to switch session, please retry'));
    }
  };
  const copyHandoff = (payload: { conversationId: string; title: string; upToTurn?: number }) => {
    const conversationId = payload.conversationId || currentConversation();
    if (!conversationId) { showHostToast(cdpT('当前未定位到有效会话', 'No active session detected')); return; }
    if (!payload.upToTurn) { postBridge({ type: 'copy_handoff', ...payload, conversationId }); return; }
    // 既有桌面交接接口只支持整会话；指定轮次在可见消息中生成，明确标注来源范围。
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="agent-response"], [data-testid="assistant-message"], [data-testid="user-message"]'))
      .filter((el) => el.tagName !== 'BUTTON');
    let turn = 0;
    const messages: string[] = [];
    for (const node of nodes.filter((el) => !nodes.some((other) => other !== el && other.contains(el)))) {
      const user = (node.getAttribute('data-testid') || '').includes('user');
      if (user) turn++;
      if (turn > payload.upToTurn) break;
      messages.push(`### ${user ? cdpT('用户', 'User') : cdpT('助手', 'Assistant')}\n${extractCleanMessageMarkdown(node)}`);
    }
    if (!messages.length) { showHostToast(cdpT('当前没有可用于交接的可见消息', 'No visible messages available for handoff')); return; }
    const handoffTitle = payload.title || cdpT('会话交接', 'Session Handoff');
    const handoffHeader = cdpT(
      '来源：当前页面可见消息，截至第 {turn} 轮。\n请据此继续处理，核实未完成事项。',
      'Source: visible messages on current page up to turn {turn}.\nContinue from here and verify any pending items.',
      { turn: payload.upToTurn }
    );
    void window.__agyPrismLayer2RunAction?.({
      type: 'copy_clipboard_text',
      text: `# ${handoffTitle}\n\n${handoffHeader}\n\n${messages.join('\n\n')}`,
      message: cdpT('已复制截至此轮的可见消息交接包', 'Copied visible-message handoff up to this turn')
    });
  };
  const handleDropAction = async (action: SidebarDropAction) => {
    if (!uxCfg.dragDropEnabled) return;
    if (action.type === 'add_quote_chip') { if (action.chip) addQuote(action.chip); return; }
    if (action.type === 'reorder_sessions') {
      await mutateTaxonomy({ action: 'reorder', folderKey: action.folderId || '', orderedConversationIds: action.orderedIds || action.conversationIds });
      return;
    }
    if (action.type === 'reorder_folders' && action.projectKey && action.orderedIds?.length) {
      await mutateTaxonomy({ action: 'reorder_folders', projectKey: action.projectKey, parentId: action.parentId ?? null, orderedFolderIds: action.orderedIds });
      return;
    }
    if (action.type === 'move_folder' && action.folderId) {
      await mutateTaxonomy({
        action: 'move_folder',
        folderId: action.folderId,
        parentId: action.parentId ?? null,
        ...(action.orderedIds?.length ? { orderedFolderIds: action.orderedIds } : {})
      });
      return;
    }
    for (const conversationId of action.conversationIds) {
      if (disposed) return;
      const session = taxonomyContext(conversationId).session;
      if (action.type === 'move_sessions') await mutateTaxonomy({ action: 'assign', conversationId, folderId: action.folderId ?? null, projectKey: action.projectKey });
      else if (action.type === 'add_tag' && action.tagId) await mutateTaxonomy({ action: 'assign', conversationId, tags: [...new Set([...(session?.tags || []), action.tagId])] });
      else if (action.type === 'quote_summary') await quoteSession({ conversationId });
      else if (action.type === 'pin_or_archive') await sessionAction({ conversationId, ...(action.archive ? { archived: true } : { pinned: !session?.pinned }) });
      else if (action.type === 'export_md') postBridge({ type: 'export_markdown', conversationId });
    }
  };
  if (perfCfg.domTurboEnabled || perfCfg.antiScrollJumpEnabled || perfCfg.lowSpecNoBlurMode) {
    const domTurboOptions: WithLayer2Theme<ConstructorParameters<typeof DomTurboController>[0]> = {
      ...perfCfg, document, themeMode: effectiveInitThemeMode, ...(activeAccentPreset ? { accentPreset: activeAccentPreset } : {}),
      isDark: () => resolveEffectiveDark(), getThemeMode: () => resolveEffectiveThemeMode(), motionLevel: CFG.motionLevel };
    domTurboCtrl = new DomTurboController(domTurboOptions);
    disposers.push(() => { domTurboCtrl?.dispose(); domTurboCtrl = null; });
  }
  if (uxCfg.quickLookEnabled && uxCfg.pathHoverPreviewEnabled !== false) {
    pathHoverPreviewCtrl = new PathHoverPreviewController({
      themeMode: effectiveInitThemeMode, ...(activeAccentPreset ? { accentPreset: activeAccentPreset } : {}),
      isDark: () => resolveEffectiveDark(), getThemeMode: () => resolveEffectiveThemeMode(), motionLevel: CFG.motionLevel,
      onPathLineQuickLook: async (match) => {
        const filePath = normalizeFilePath(match.path);
        const startLine = Math.max(1, match.line - 3);
        const endLine = match.endLine ? Math.max(match.endLine + 2, match.line + 4) : match.line + 8;
        const activeCid = currentConversation() || cachedSwitcherData?.activeConversationId || undefined;
        const result = await requestBridge<Layer2BridgeResponses['file_quicklook_result']>('file_quicklook', {
          ...(/^(?:\/|[A-Za-z]:)/.test(filePath) ? { filePath } : { rootDir: cachedSwitcherData?.rootDir, relPath: filePath }),
          startLine, endLine, mode: 'source',
          ...(activeCid ? { conversationId: activeCid } : {})
        }, 'file_quicklook_result');
        if (disposed) return null;
        const payload = result?.payload;
        const lineSuffix = match.endLine && match.endLine > match.line ? `#L${match.line}-L${match.endLine}` : `#L${match.line}`;
        return payload ? { ...payload, sourcePath: match.path, label: payload.fileName ? `${payload.fileName}${lineSuffix}` : match.raw } : { ok: false, content: '', error: cdpT('预览超时', 'Preview timed out') };
      },
      onOpenQuickLook: (match) => openQuickLook(match.path, match.line),
      onAddQuote: (match, result) => {
        addQuote({
          kind: 'file_lines',
          label: result.label || match.raw,
          sourcePath: result.sourcePath || match.path,
          content: result.content
        });
      },
      onError: showHostToast
    });
    disposers.push(() => { pathHoverPreviewCtrl?.dispose(); pathHoverPreviewCtrl = null; });
  }
  const joinWorkspaceFile = (rootDir: string, relPath: string): string => {
    if (!rootDir || /^(?:\/|[A-Za-z]:[\\/])/.test(relPath)) return relPath;
    return `${rootDir.replace(/[\\/]$/, '')}/${relPath.replace(/^[\\/]+/, '')}`;
  };
  if (uxCfg.quickLookEnabled) {
    const quickLookOptions: WithLayer2Theme<ConstructorParameters<typeof QuickLookPreviewController>[0]> = {
      themeMode: effectiveInitThemeMode, ...(activeAccentPreset ? { accentPreset: activeAccentPreset } : {}),
      isDark: () => resolveEffectiveDark(), motionLevel: CFG.motionLevel,
      onRequestPreview: previewRequest, onAddQuoteChip: addQuote,
      onOpenExternal: (req) => {
        if (req.rootDir === 'snippet') { showHostToast(cdpT('临时代码块未对应本地文件', 'Temporary code block has no local file')); return; }
        const activeCid = currentConversation() || cachedSwitcherData?.activeConversationId || undefined;
        postBridge({
          type: 'open_local_file',
          filePath: joinWorkspaceFile(req.rootDir, req.relPath),
          line: req.line,
          action: 'default',
          ...(activeCid ? { conversationId: activeCid } : {})
        });
      },
      onOpenMainFile: (req) => {
        void quickLookCtrl?.openFile({ rootDir: req.mainRepoPath, relPath: req.relPath, line: req.line, mode: 'source' });
      },
      onClose: () => { absolutePreviewSequence++; }, onShowToast: showHostToast };
    quickLookCtrl = new QuickLookPreviewController(quickLookOptions);
    addListener(document, 'click', (event) => {
      const click = event as MouseEvent; const target = event.target as HTMLElement | null;
      if (!target || click.button !== 0 || click.ctrlKey || click.metaKey || click.shiftKey || (!click.altKey && !uxCfg.quickLookSingleClickOpen)
        || window.getSelection()?.toString().trim() || target.closest('input,textarea,[contenteditable="true"],.surface-composer-card,[data-testid="agent-input-box"],[id^="agy-prism-"]')) return;
      const capsule = target.closest<HTMLElement>('[data-uri], a[href^="file://"]');
      const raw = capsule?.getAttribute('data-uri') || capsule?.getAttribute('href') || '';
      if (!/^(?:file:\/\/|\/|[A-Za-z]:[\\/])/.test(raw)) return;
      click.preventDefault(); click.stopImmediatePropagation();
      const line = raw.match(/#L?(\d+)/i)?.[1];
      void openQuickLook(raw, line ? Number(line) : undefined);
    }, true);
    disposers.push(() => { quickLookCtrl?.dispose(); quickLookCtrl = null; });
  }
  let createSessionInFlight = false;
  const createSessionInScope = async (payload: {
    projectKey?: string;
    folderId?: string | null;
    folderName?: string;
    initialPrompt?: string;
  }) => {
    if (createSessionInFlight) return;
    createSessionInFlight = true;
    try {
      const projectKey = (payload.projectKey ?? cachedSwitcherData?.activeProject ?? '').trim();
      const canonicalProjectKey = resolveCanonicalAliasFromMap(projectKey, cachedSwitcherData?.projectAliases);
      const matchedSession = canonicalProjectKey
        ? cachedSwitcherData?.sessions?.find((item) =>
            (item.projectKey === canonicalProjectKey || item.projectId === canonicalProjectKey || item.projectKey === projectKey || item.workspace === projectKey) && item.projectId)
        : undefined;
      const candidateProjectId = matchedSession?.projectId?.trim()
        || (canonicalProjectKey && canonicalProjectKey !== '__unassigned__' && !/[\\/]/.test(canonicalProjectKey) ? canonicalProjectKey : '');
      const cachedActiveKey = resolveCanonicalAliasFromMap(cachedSwitcherData?.activeProject ?? '', cachedSwitcherData?.projectAliases);
      const isSameAsActiveProject = !candidateProjectId || !cachedActiveKey || candidateProjectId === cachedActiveKey;
      const targetWorkspace = matchedSession?.workspace?.trim() || (isSameAsActiveProject ? cachedSwitcherData?.rootDir : undefined);
      const activeCid = currentConversation() || cachedSwitcherData?.activeConversationId || '';
      const result = await requestBridge<Layer2BridgeResponses['create_conversation_result']>('create_conversation', {
        ...(candidateProjectId ? { projectId: candidateProjectId } : {}),
        ...(projectKey ? { projectKey } : {}),
        ...(payload.folderId ? { folderId: payload.folderId } : {}),
        ...(payload.initialPrompt ? { initialPrompt: payload.initialPrompt } : {}),
        ...(activeCid ? { activeConversationId: activeCid } : {}),
        ...(targetWorkspace ? { workspaceUri: targetWorkspace } : {})
      }, 'create_conversation_result');
      if (disposed) return;
      if (result?.ok && result.conversationId) {
        if (result.store) applySwitcherData({ taxonomy: result.store, activeConversationId: result.conversationId });
        else syncActiveConversationId(result.conversationId);
        switchSession(result.conversationId);
        void refreshSwitcher();
        scheduleHomeStudioSync(180);
        const activeStore = result.store ?? cachedSwitcherData?.taxonomy;
        const targetFolderId = result.folderId ?? payload.folderId ?? null;
        let folderHasPrompt = false;
        if (targetFolderId && activeStore?.folders?.length) {
          const byId = new Map(activeStore.folders.map((f) => [f.id, f]));
          const seen = new Set<string>();
          let cur = byId.get(targetFolderId);
          while (cur && !seen.has(cur.id)) {
            seen.add(cur.id);
            if (cur.customPrompt?.trim()) { folderHasPrompt = true; break; }
            cur = cur.parentId ? byId.get(cur.parentId) : undefined;
          }
        }
        const promptSuffix = folderHasPrompt ? cdpT('（已关联分区提示词）', ' (folder prompt active)') : '';
        if (result.relocated) {
          showHostToast(payload.folderName
            ? cdpT('已将当前空白会话移至「{name}」', 'Moved current blank session to "{name}"', { name: payload.folderName }) + promptSuffix
            : cdpT('已将当前空白会话移至未分组', 'Moved current blank session to Ungrouped'));
        } else if (result.reused) {
          showHostToast(payload.folderName
            ? cdpT('「{name}」已有空白会话，已直接切换', 'Switched to existing blank session in "{name}"', { name: payload.folderName }) + promptSuffix
            : cdpT('已有空白会话，已直接切换', 'Switched to existing blank session'));
        } else if (payload.folderName) {
          showHostToast(cdpT('已在「{name}」新建会话', 'Created new session in "{name}"', { name: payload.folderName }) + promptSuffix);
        }
      } else {
        showHostToast(result?.error || cdpT('新建会话未完成，请重试', 'Failed to create session, please retry'));
      }
    } finally {
      createSessionInFlight = false;
    }
  };
  const deleteConversations = async (payload: { conversationIds: string[]; titles: string[] }) => {
    const ids = [...new Set((payload.conversationIds ?? []).map((id) => id.trim()).filter(Boolean))];
    if (!ids.length) return;
    const result = await requestBridge<Layer2BridgeResponses['delete_conversations_result']>(
      'delete_conversations',
      { conversationIds: ids },
      'delete_conversations_result'
    );
    if (disposed) return;
    const deleted = result?.deletedIds ?? [];
    const archived = result?.archivedIds ?? [];
    const failed = result?.failedIds ?? [];
    const removed = [...deleted, ...archived];
    const removedSet = new Set(removed);
    if (removed.length > 0 && cachedSwitcherData) {
      const nextSessions = (cachedSwitcherData.sessions ?? []).filter((s) => !removedSet.has(s.conversationId));
      applySwitcherData({
        sessions: nextSessions,
        ...(result?.store ? { taxonomy: result.store } : {})
      });
    } else if (result?.store) {
      applySwitcherData({ taxonomy: result.store });
    }
    if (removed.length > 0) {
      const activeCid = currentConversation() || cachedSwitcherData?.activeConversationId || '';
      if (activeCid && removedSet.has(activeCid)) {
        const remaining = (cachedSwitcherData?.sessions ?? []).find((s) => !removedSet.has(s.conversationId) && !s.archived);
        if (remaining) switchSession(remaining.conversationId);
      }
      void refreshSwitcher();
    }
    // 统一在前端按 deleted / archived / failed / permissionDenied 组合输出单条提示，杜绝双弹或漏报
    if (deleted.length > 0 && archived.length === 0 && failed.length === 0) {
      showHostToast(
        deleted.length === 1
          ? cdpT('已永久删除对话', 'Chat permanently deleted')
          : cdpT('已永久删除 {n} 条对话', 'Permanently deleted {n} chats', { n: deleted.length })
      );
    } else if (result?.permissionDenied && archived.length > 0 && failed.length === 0 && deleted.length === 0) {
      showHostToast(cdpT(
        '宿主安全策略禁止插件侧边服务永久删除，已自动归档 {n} 条对话；如需彻底删除请使用原生菜单',
        'Host policy blocks permanent delete from plugin sidecars; archived {n} chat(s). Use native menu to permanently delete.',
        { n: archived.length }
      ));
    } else if (result?.permissionDenied && archived.length > 0 && failed.length > 0) {
      showHostToast(cdpT(
        '宿主策略禁止永久删除：已自动归档 {ok} 条，另有 {fail} 条失败，请在原生菜单执行删除',
        'Host policy blocks permanent delete: archived {ok}, {fail} failed. Delete via native menu.',
        { ok: archived.length, fail: failed.length }
      ));
    } else if (result?.permissionDenied && archived.length === 0 && deleted.length === 0) {
      showHostToast(cdpT(
        '宿主安全策略已禁止插件侧边服务永久删除对话，请在原生菜单（更多原生选项）中执行删除',
        'Host security policy blocks permanent delete from plugin sidecars; please delete via More Native Options.'
      ));
    } else if (failed.length > 0 || (deleted.length > 0 && archived.length > 0)) {
      const parts: string[] = [];
      if (deleted.length > 0) parts.push(cdpT('删除 {n} 条', 'deleted {n}', { n: deleted.length }));
      if (archived.length > 0) parts.push(cdpT('自动归档 {n} 条', 'archived {n}', { n: archived.length }));
      if (failed.length > 0) parts.push(cdpT('失败 {n} 条', '{n} failed', { n: failed.length }));
      const suffix = result?.error ? `：${result.error}` : '';
      showHostToast(`${parts.join('，')}${suffix}`);
    } else if (result?.error) {
      showHostToast(result.error);
    }
  };
  if (uxCfg.quickSwitcherEnabled || uxCfg.sidebarBadgesEnabled || uxCfg.edgeDockEnabled || uxCfg.taxonomyEnabled || uxCfg.dragDropEnabled) {
    const restoredSnapshot = readSidebarSnapshot();
    if (restoredSnapshot) cachedSwitcherData = restoredSnapshot;
    const effectiveInitAccent = isCustomThemeOn() ? activeAccentPreset : undefined;
    const sidebarSwitcherOptions: WithLayer2Theme<ConstructorParameters<typeof SidebarSwitcherController>[0]> = {
      ...uxCfg, themeMode: effectiveInitThemeMode, ...(effectiveInitAccent ? { accentPreset: effectiveInitAccent } : {}),
      isDark: () => resolveEffectiveDark(), motionLevel: CFG.motionLevel,
      ...(restoredSnapshot ? { initialData: restoredSnapshot } : {}),
      sidebarTreeEnabled: Boolean(uxCfg.taxonomyEnabled && uxCfg.sidebarTreeEnabled !== false),
      sidebarForkTreeEnabled: uxCfg.sidebarForkTreeEnabled !== false,
      onSwitchSession: switchSession, onCopyHandoff: copyHandoff,
      onAcknowledgeSession: (conversationId, updatedAtMs) => ackRadarSession(conversationId, updatedAtMs),
      onExportMarkdown: (ids) => { for (const conversationId of ids) postBridge({ type: 'export_markdown', conversationId }); },
      onAddQuoteChip: (chip) => {
        if (chip.kind === 'session_summary' && chip.conversationId) {
          void quoteSession({ conversationId: chip.conversationId, title: chip.label });
          return;
        }
        addQuote(chip);
      },
      onSessionAction: sessionAction, onDropAction: handleDropAction,
      onNewSession: createSessionInScope,
      onDeleteConversations: deleteConversations,
      onCreateFolder: async (folder) => { const res = await mutateTaxonomy({ action: 'create_folder', ...folder }); if (!res) return false; await refreshSwitcher(); return true; },
      onRenameFolder: async ({ folderId, name, color, icon }) => { const res = await mutateTaxonomy({ action: 'rename_folder', folderId, name, ...(color !== undefined ? { color } : {}), ...(icon !== undefined ? { icon } : {}) }); if (!res) return false; await refreshSwitcher(); return true; },
      onSetFolderPrompt: async ({ folderId, customPrompt }) => {
        const res = await mutateTaxonomy({ action: 'set_folder_prompt', folderId, customPrompt });
        if (!res) return false;
        await refreshSwitcher();
        showHostToast(customPrompt.trim() ? cdpT('已保存分区提示词', 'Saved folder prompt') : cdpT('已清空分区提示词', 'Cleared folder prompt'));
        return true;
      },
      onSetFoldersCollapsed: async (collapsedById) => {
        if (!uxCfg.taxonomyEnabled || !collapsedById || Object.keys(collapsedById).length === 0) return false;
        const result = await requestBridge<Layer2BridgeResponses['session_taxonomy_result']>(
          'session_taxonomy',
          { action: 'set_folders_collapsed', collapsedById },
          'session_taxonomy_result'
        );
        if (disposed || !result?.data?.ok) return false;
        if (result.data.store && cachedSwitcherData) {
          cachedSwitcherData = { ...cachedSwitcherData, taxonomy: result.data.store };
          persistSidebarSnapshot(cachedSwitcherData);
        }
        return true;
      },
      onGenerateFolderPrompt: async ({ folderId, conversationIds }) => {
        const res = await requestBridge<Layer2BridgeResponses['generate_folder_prompt_result']>(
          'generate_folder_prompt',
          { folderId, conversationIds },
          'generate_folder_prompt_result',
          35_000
        );
        return res ?? { ok: false, error: cdpT('AI 提炼超时或服务暂不可用，请重试', 'AI draft timed out or unavailable, please retry') };
      },
      onUpdateProjectStyle: async ({ projectKey, icon, color }) => { const res = await mutateTaxonomy({ action: 'set_project_style', projectKey, ...(icon !== undefined ? { icon } : {}), ...(color !== undefined ? { color } : {}) }); if (!res) return false; await refreshSwitcher(); return true; },
      onDeleteFolder: async ({ folderId }) => { const res = await mutateTaxonomy({ action: 'delete_folder', folderId }); if (!res) return false; await refreshSwitcher(); return true; },
      onReorderFolders: async ({ projectKey, parentId, orderedFolderIds }) => { const res = await mutateTaxonomy({ action: 'reorder_folders', projectKey, parentId, orderedFolderIds }); if (!res) return false; await refreshSwitcher(); return true; },
      onMoveFolder: async ({ folderId, parentId, orderedFolderIds }) => {
        const res = await mutateTaxonomy({
          action: 'move_folder',
          folderId,
          parentId: parentId ?? null,
          ...(orderedFolderIds?.length ? { orderedFolderIds } : {})
        });
        if (!res) return false;
        await refreshSwitcher();
        return true;
      },
      onOpenSessionContextMenu: ({ conversationId, title, selectedConversationIds, selectedTitles, clientX, clientY }) => {
        ctxMenuCtrl?.openSidebarConversationMenuAt(
          {
            conversationId,
            title,
            ...(selectedConversationIds && selectedConversationIds.length > 1
              ? { selectedConversationIds, ...(selectedTitles ? { selectedTitles } : {}) }
              : {})
          },
          clientX,
          clientY
        );
      },
      onOpenFolderContextMenu: ({ folderId, folderName, projectKey, color, icon, customPrompt, parentId, siblingIds, reorderProjectKey, moveTargets, clientX, clientY }) => {
        ctxMenuCtrl?.openFolderContextMenuAt({ folderId, folderName, projectKey, color, icon, customPrompt, parentId, siblingIds, reorderProjectKey, moveTargets }, clientX, clientY);
      },
      onOpenUngroupedContextMenu: ({ projectKey, projectLabel, clientX, clientY }) => {
        ctxMenuCtrl?.openUngroupedContextMenuAt({ projectKey, projectLabel }, clientX, clientY);
      },
      onOpenProjectContextMenu: ({ projectKey, projectLabel, color, icon, clientX, clientY }) => {
        ctxMenuCtrl?.openProjectContextMenuAt({ projectKey, projectLabel, color, icon }, clientX, clientY);
      },
      onRequestRefresh: async () => { await refreshSwitcher(); },
      onOpenFile: (req) => openQuickLook(joinWorkspaceFile(req.rootDir, req.relPath), req.line, req.mode === 'diff' ? 'diff' : 'source'),
      onRequestFiles: refreshSwitcher,
      onShowToast: showHostToast };
    sidebarSwitcherCtrl = new SidebarSwitcherController(sidebarSwitcherOptions);
    addListener(document, 'keydown', (event) => {
      if (uxCfg.quickSwitcherEnabled && matchQuickSwitcherShortcut(event as KeyboardEvent, uxCfg.quickSwitcherShortcut, /Mac|iPhone|iPad/.test(navigator.platform))) void refreshSwitcher();
    }, true);
    addListener(document, 'click', (event) => {
      if (uxCfg.edgeDockEnabled && event.composedPath().some((node) => node instanceof HTMLElement
        && node.dataset.action === 'toggle-edge' && node.getAttribute('aria-expanded') !== 'true')) void refreshSwitcher(undefined, { includeFiles: true });
      const row = (event.target as HTMLElement | null)?.closest?.<HTMLElement>('[data-testid="conversation-row-sidebar"]');
      if (row) {
        const href = row.querySelector<HTMLAnchorElement>('a[href*="/c/"]')?.getAttribute('href') || '';
        const cid = href.match(/\/c\/([a-zA-Z0-9_-]+)/)?.[1] || row.getAttribute('data-cascade-id') || row.getAttribute('data-conversation-id') || '';
        if (cid) {
          ackRadarSession(cid);
          syncActiveConversationId(cid);
        }
      }
    }, true);
    const warmSidebar = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (Date.now() - lastSidebarRefresh >= 5000 && target?.closest('[data-testid="conversation-row-sidebar"], [data-testid="sidebar"], aside')) void refreshSwitcher();
    };
    addListener(document, 'pointerover', warmSidebar, true);
    addListener(document, 'contextmenu', warmSidebar, true);
    if (uxCfg.taxonomyEnabled || uxCfg.sidebarBadgesEnabled || uxCfg.quickSwitcherEnabled || uxCfg.edgeDockEnabled) {
      scheduleOwnedTimeout(() => { void refreshSwitcher(); }, 300);
    }
    // 后台隐藏时暂停拉取，复用最近刷新时间避开首屏、手动刷新与目录请求。
    const sidebarPollTimer = window.setInterval(() => {
      if (!disposed && document.visibilityState !== 'hidden' && !document.hidden && Date.now() - lastSidebarRefresh >= 10_000) {
        void refreshSwitcher();
      }
    }, 15_000);
    disposers.push(() => window.clearInterval(sidebarPollTimer));
    addListener(document, 'visibilitychange', () => {
      if (!disposed && (document.visibilityState === 'visible' || (document.visibilityState === undefined && !document.hidden))
        && Date.now() - lastSidebarRefresh >= 5_000) {
        void refreshSwitcher();
      }
    });
    disposers.push(() => { sidebarSwitcherCtrl?.dispose(); sidebarSwitcherCtrl = null; });
  }

  let lastThemeDark = isDarkInit;
  const syncLayer2ThemeState = (
    nextThemeMode?: PluginSettings['appearance']['theme'],
    nextAccentPreset?: PluginSettings['appearance']['accentPreset'],
    force = false,
    nextCornerStyle?: PluginSettings['appearance']['cornerStyle'],
    nextAmbientIntensity?: PluginSettings['appearance']['ambientIntensity'],
    nextSurfacePolish?: boolean,
    nextBubbleStyle?: PluginSettings['appearance']['prismBubbleStyle'],
    nextStreamInkFade?: boolean,
    nextWallpaperPreset?: PluginSettings['appearance']['wallpaperPreset'],
    nextWallpaperOpacity?: number,
    nextAuroraStrokeWidth?: number,
    nextCustomThemeEnabled?: boolean
  ) => {
    if (disposed) return;
    const customThemeChanged =
      nextCustomThemeEnabled !== undefined && Boolean(nextCustomThemeEnabled) !== Boolean(CFG.customThemeEnabled);
    const themeChanged = nextThemeMode !== undefined && nextThemeMode !== activeThemeMode;
    const accentChanged = nextAccentPreset !== undefined && nextAccentPreset !== activeAccentPreset;
    const cornerChanged = nextCornerStyle !== undefined && nextCornerStyle !== CFG.cornerStyle;
    const ambientChanged = nextAmbientIntensity !== undefined && nextAmbientIntensity !== CFG.ambientIntensity;
    const polishChanged = nextSurfacePolish !== undefined && nextSurfacePolish !== CFG.surfacePolish;
    const bubbleChanged = nextBubbleStyle !== undefined && nextBubbleStyle !== CFG.prismBubbleStyle;
    const inkChanged = nextStreamInkFade !== undefined && nextStreamInkFade !== CFG.streamInkFade;
    const wallpaperChanged =
      (nextWallpaperPreset !== undefined && nextWallpaperPreset !== CFG.wallpaperPreset) ||
      (nextWallpaperOpacity !== undefined && nextWallpaperOpacity !== CFG.wallpaperOpacity);
    const strokeChanged = nextAuroraStrokeWidth !== undefined && nextAuroraStrokeWidth !== CFG.auroraStrokeWidth;
    if (nextCustomThemeEnabled !== undefined) CFG.customThemeEnabled = Boolean(nextCustomThemeEnabled);
    if (nextThemeMode !== undefined) activeThemeMode = nextThemeMode;
    if (nextAccentPreset !== undefined) activeAccentPreset = nextAccentPreset;
    if (nextCornerStyle !== undefined) CFG.cornerStyle = nextCornerStyle;
    if (nextAmbientIntensity !== undefined) CFG.ambientIntensity = nextAmbientIntensity;
    if (nextSurfacePolish !== undefined) CFG.surfacePolish = nextSurfacePolish;
    if (nextBubbleStyle !== undefined) CFG.prismBubbleStyle = nextBubbleStyle;
    if (nextStreamInkFade !== undefined) CFG.streamInkFade = nextStreamInkFade;
    if (nextWallpaperPreset !== undefined) CFG.wallpaperPreset = nextWallpaperPreset;
    if (nextWallpaperOpacity !== undefined) CFG.wallpaperOpacity = nextWallpaperOpacity;
    if (nextAuroraStrokeWidth !== undefined) CFG.auroraStrokeWidth = nextAuroraStrokeWidth;
    CFG.themeMode = activeThemeMode;
    CFG.accentPreset = activeAccentPreset;
    const applyCoreThemeUpdate = () => {
      const hostOverlay = detectHostPluginThemeOverlay(document);
      const customOn = isCustomThemeOn();
      const hostThemeApplied = isHostThemeApplied();
      const overlayActive = hostThemeApplied && activeThemeMode !== 'host' && hostOverlay.active;
      const overlayYieldChanged = overlayActive !== hostOverlayYielded;
      hostOverlayYielded = overlayActive;
      const nextHostWallpaper = Boolean(hostOverlay.hasWallpaper);
      const hostWallpaperChanged = nextHostWallpaper !== hostWallpaperYielded;
      hostWallpaperYielded = nextHostWallpaper;
      const nextStrongContrast = detectHostStrongContrast(document);
      const strongContrastChanged = nextStrongContrast !== lastStrongContrast;
      lastStrongContrast = nextStrongContrast;
      const effectiveThemeMode: PrismThemeMode = resolveEffectiveThemeMode();

      // 先还原上次覆盖，再采集新主题的恢复快照；关掉自定义主题或礼让官方主题覆盖层时不残留旧暗亮类。
      if (customThemeChanged || themeChanged || overlayYieldChanged || force) {
        applyingPrismTheme = true;
        try {
          restoreBodyTheme();
          restoreBodyTheme = syncHostBodyThemeClass(effectiveThemeMode, hostThemeApplied);
        } finally {
          applyingPrismTheme = false;
        }
      }
      const nextDark = resolveIsDark(effectiveThemeMode);
      if (
        !force &&
        !customThemeChanged &&
        !themeChanged &&
        !overlayYieldChanged &&
        !hostWallpaperChanged &&
        !strongContrastChanged &&
        !accentChanged &&
        !cornerChanged &&
        !ambientChanged &&
        !polishChanged &&
        !bubbleChanged &&
        !inkChanged &&
        !wallpaperChanged &&
        !strokeChanged &&
        nextDark === lastThemeDark
      ) {
        return;
      }
      lastThemeDark = nextDark;
      styleEl.textContent =
        buildHostSafeCss(
          nextDark,
          hostThemeApplied,
          effectiveThemeMode,
          activeAccentPreset,
          CFG.cornerStyle,
          CFG.ambientIntensity,
          customOn,
          lastStrongContrast
        ) + polishCss;
      refreshSurfacePolish(nextDark);
      streamInkCtrl.updateOptions({
        enabled: CFG.streamInkFade !== false,
        isDark: nextDark,
        motionLevel: CFG.motionLevel || 'full'
      });
      bindLatestAgentResponseForInk();
      wallpaperCtrl.updateOptions({
        preset: !customOn || hostOverlay.hasWallpaper ? 'none' : CFG.wallpaperPreset || 'none',
        opacityPercent: CFG.wallpaperOpacity ?? 16,
        isDark: nextDark
      });
      homeStudioCtrl.updateAppearance({
        themeMode: effectiveThemeMode,
        isDark: nextDark,
        accentPreset: activeAccentPreset,
        cornerStyle: CFG.cornerStyle,
        ambientIntensity: CFG.ambientIntensity,
        motionLevel: CFG.motionLevel || 'full',
        enabled: customOn && !hostOverlay.hasWallpaper && Boolean(CFG.flags.theme !== false)
      });
      if (!customOn || hostOverlay.hasWallpaper) restoreNativeHomeWelcome();
      for (const bar of document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`)) {
        const style = bar.shadowRoot?.querySelector('style');
        if (style) style.textContent = buildInlineBarShadowCss(nextDark);
      }
      hostToast.refreshTheme(nextDark);
      scrollAffordanceCtrl.updateOptions({
        enabled: true,
        isDark: nextDark,
        bubbleStyle: customOn ? CFG.prismBubbleStyle || 'subtle' : 'subtle'
      });
      mascotStage?.updateOptions({ isDark: nextDark });
      const sampledHostPrimary =
        !customOn && typeof sampleHostThemePrimaryRgb === 'function' ? sampleHostThemePrimaryRgb(document) : null;
      mascotStage?.setHostAccentRgb?.(Array.isArray(sampledHostPrimary) ? sampledHostPrimary : null);
      interactiveFx.updateTheme({
        themeMode: effectiveThemeMode,
        accentPreset: activeAccentPreset,
        ...(CFG.auroraStrokeWidth !== undefined ? { auroraStrokeWidth: CFG.auroraStrokeWidth } : {})
      });
      for (const bar of document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`)) {
        updateInlineMonitorVisual(bar);
      }
      const effectiveAccent = customOn ? activeAccentPreset : undefined;
      const themeOptions = { themeMode: effectiveThemeMode, ...(effectiveAccent !== undefined ? { accentPreset: effectiveAccent } : { accentPreset: undefined }) };
      syncControllerTheme(domTurboCtrl, { ...themeOptions, isDark: () => nextDark });
      syncControllerTheme(turnStatsCtrl, { ...themeOptions, isDark: () => nextDark });
      syncControllerTheme(pathHoverPreviewCtrl, { ...themeOptions, isDark: nextDark });
      syncControllerTheme(quickLookCtrl, { ...themeOptions, isDark: nextDark });
      syncControllerTheme(sidebarSwitcherCtrl, { ...themeOptions, isDark: nextDark });
      ctxMenuCtrl?.updateTheme({ themeMode: effectiveThemeMode, isDark: nextDark, accentPreset: effectiveAccent });
      if (openPopoverHost && refreshOpenPopover) refreshOpenPopover();
    };
    if (themeChanged || customThemeChanged) {
      runRadialThemeTransition(applyCoreThemeUpdate, { motionLevel: CFG.motionLevel || 'full' });
    } else {
      applyCoreThemeUpdate();
    }
  };

  // 监听器全程保留：关闭自定义主题或宿主模式下即时同步宿主原生 /theme 深浅与主色变化，非宿主模式遇到官方覆盖层时自动礼让。
  const syncHostDarkTheme = () => {
    if (disposed || applyingPrismTheme) return;
    syncNativeHostLocale(false);
    const overlayNow = detectHostPluginThemeOverlay(document);
    const strongContrastNow = detectHostStrongContrast(document);
    if (!isCustomThemeOn() || activeThemeMode === 'host' || hostOverlayYielded || overlayNow.active || hostWallpaperYielded || overlayNow.hasWallpaper || strongContrastNow !== lastStrongContrast) {
      syncLayer2ThemeState();
      if (resolveEffectiveThemeMode() === 'host') {
        const sampledPrimary = typeof sampleHostThemePrimaryRgb === 'function' ? sampleHostThemePrimaryRgb(document) : null;
        const nextPrimaryKey = Array.isArray(sampledPrimary) ? sampledPrimary.join(',') : '';
        if (nextPrimaryKey !== lastHostPrimaryKey) {
          lastHostPrimaryKey = nextPrimaryKey;
          interactiveFx.updateTheme({ themeMode: 'host', accentPreset: activeAccentPreset });
          mascotStage?.setHostAccentRgb?.(Array.isArray(sampledPrimary) ? sampledPrimary : null);
          for (const bar of document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`)) {
            updateInlineMonitorVisual(bar);
          }
        }
      }
    }
  };
  const themeObs = new MutationObserver(syncHostDarkTheme);
  const rootThemeAttrs = ['class', 'lang', 'data-theme', 'data-plugin-theme', 'data-theme-overlay', 'data-theme-preview', 'data-wallpaper', 'data-contrast', 'data-strong-contrast'];
  if (document.body) themeObs.observe(document.body, { attributes: true, attributeFilter: rootThemeAttrs });
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: [...rootThemeAttrs, 'style'] });
  const headThemeObs = new MutationObserver((records) => {
    if (disposed || applyingPrismTheme) return;
    for (let i = 0; i < records.length; i += 1) {
      const rec = records[i];
      if (rec.type === 'characterData' || rec.type === 'attributes') {
        const targetEl = rec.target instanceof Element ? rec.target : rec.target.parentElement;
        if (targetEl && targetEl.tagName === 'STYLE' && !(targetEl.id || '').startsWith('agy-prism-')) {
          syncHostDarkTheme();
          return;
        }
        continue;
      }
      const nodes = [...Array.from(rec.addedNodes), ...Array.from(rec.removedNodes)];
      for (const node of nodes) {
        if (node instanceof Element && node.tagName === 'STYLE' && !(node.id || '').startsWith('agy-prism-')) {
          syncHostDarkTheme();
          return;
        }
      }
    }
  });
  if (document.head) {
    headThemeObs.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['data-theme', 'data-plugin-theme', 'data-theme-overlay', 'data-theme-preview', 'data-mode', 'data-theme-mode', 'media']
    });
  }
  const schemeMql = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  schemeMql?.addEventListener?.('change', syncHostDarkTheme);
  disposers.push(() => {
    themeObs.disconnect();
    headThemeObs.disconnect();
    schemeMql?.removeEventListener?.('change', syncHostDarkTheme);
  });

  // 5. Shadow DOM 隔离的右键菜单（双区增强关闭时，仍保留侧边栏分区树显式右键菜单）
  if (CFG.flags.contextMenuBtw || uxCfg.taxonomyEnabled) {
    ctxMenuCtrl = new PrismContextMenuController({
      isDark: () => resolveEffectiveDark(),
      themeMode: () => resolveEffectiveThemeMode(),
      accentPreset: () => activeAccentPreset,
      installedApps: CFG.installedApps ?? [],
      // 在每次打开菜单时读取配置，兼容旧客户端未提供能力标志的情况。
      quickLookEnabled: () => uxCfg.quickLookEnabled !== false,
      taxonomyEnabled: () => uxCfg.taxonomyEnabled !== false,
      codeFoldEnabled: () => CFG.flags.codeFold !== false,
      resolveWorkspaceRoot: () => cachedSwitcherData?.rootDir || '',
      resolveWorktreeContext: resolveActiveSessionWorktree,
      interceptDocumentContextMenu: CFG.flags.contextMenuBtw !== false,
      onNewSession: createSessionInScope,
      onCreateFolder: async (folder) => { const res = await mutateTaxonomy({ action: 'create_folder', ...folder }); if (!res) return false; await refreshSwitcher(); return true; },
      onRenameFolder: async ({ folderId, name, color, icon }) => { const res = await mutateTaxonomy({ action: 'rename_folder', folderId, name, ...(color !== undefined ? { color } : {}), ...(icon !== undefined ? { icon } : {}) }); if (!res) return false; await refreshSwitcher(); return true; },
      onEditFolderPrompt: ({ folderId }) => { sidebarSwitcherCtrl?.openFolderPromptModal(folderId); },
      onUpdateProjectStyle: async ({ projectKey, icon, color }) => { const res = await mutateTaxonomy({ action: 'set_project_style', projectKey, ...(icon !== undefined ? { icon } : {}), ...(color !== undefined ? { color } : {}) }); if (!res) return false; await refreshSwitcher(); return true; },
      onOpenIconPicker: ({ kind, projectKey, folderId, clientX, clientY }) => { sidebarSwitcherCtrl?.openIconPicker({ kind, projectKey, folderId, clientX, clientY }); },
      onDeleteFolder: async ({ folderId }) => { const res = await mutateTaxonomy({ action: 'delete_folder', folderId }); if (!res) return false; await refreshSwitcher(); return true; },
      onReorderFolders: async ({ projectKey, parentId, orderedFolderIds }) => { const res = await mutateTaxonomy({ action: 'reorder_folders', projectKey, parentId, orderedFolderIds }); if (!res) return false; await refreshSwitcher(); return true; },
      onMoveFolder: async ({ folderId, parentId }) => { const res = await mutateTaxonomy({ action: 'move_folder', folderId, parentId: parentId ?? null }); if (!res) return false; await refreshSwitcher(); return true; },
      onToggleProjectFolders: ({ projectKey, expand }) => { toggleProjectFoldersInTree(projectKey, expand); },
      onFillComposer: fillComposer,
      onTriggerCompact: () => {
        void triggerSafeCompact(null).then((res) => {
          showHostToast(res.message);
          if (res.ok) beginCompactRefreshWatch();
        });
      },
      onSessionAction: sessionAction,
      onAutoTitleAction: (payload) => postBridge({ type: 'auto_title_action', ...payload }),
      onFileAction: (payload) => {
        const activeCid = currentConversation() || cachedSwitcherData?.activeConversationId || undefined;
        postBridge({ type: 'open_local_file', ...payload, ...(activeCid ? { conversationId: activeCid } : {}) });
      },
      onOpenUrlInInternalBrowser: ({ url, target }) => { void openUrlInInternalBrowser(url, target); },
      onOpenUrlInDefaultBrowser: ({ url, target }) => { void openUrlInDefaultBrowser(url, target); },
      onCopyUrl: ({ url }) => {
        const safe = normalizeHttpUrl(url); if (!safe) return;
        const shortUrl = safe.length > 52 ? `${safe.slice(0, 51)}…` : safe;
        void window.__agyPrismLayer2RunAction?.({ type: 'copy_clipboard_text', text: safe, message: cdpT('已复制链接：{url}', 'Copied link: {url}', { url: shortUrl }) });
      },
      getSessionTaxonomyContext: taxonomyContext,
      onMoveToFolder: async (payload) => { const res = await mutateTaxonomy({ action: 'assign', ...payload }); if (res) await refreshSwitcher(); },
      onMoveManyToFolder: async ({ conversationIds, folderId, projectKey }) => {
        let moved = 0;
        for (const conversationId of conversationIds) {
          const res = await mutateTaxonomy({ action: 'assign', conversationId, folderId, projectKey });
          if (res) moved++;
        }
        if (moved > 0) {
          await refreshSwitcher();
          showHostToast(cdpT(`已移动 ${moved} 条对话至目标分区`, `Moved ${moved} chats to target folder`));
        }
      },
      onCreateFolderAndMove: async ({ conversationId, name, projectKey }) => {
        const result = await mutateTaxonomy({ action: 'create_folder', name, projectKey });
        if (result?.folder) {
          const res = await mutateTaxonomy({ action: 'assign', conversationId, folderId: result.folder.id, projectKey });
          if (res) await refreshSwitcher();
        }
      },
      onCreateFolderAndMoveMany: async ({ conversationIds, name, projectKey }) => {
        const result = await mutateTaxonomy({ action: 'create_folder', name, projectKey });
        if (result?.folder) {
          let moved = 0;
          for (const conversationId of conversationIds) {
            const res = await mutateTaxonomy({ action: 'assign', conversationId, folderId: result.folder.id, projectKey });
            if (res) moved++;
          }
          await refreshSwitcher();
          if (moved > 0) showHostToast(cdpT(`已新建「${name}」并移入 ${moved} 条对话`, `Created "${name}" and moved ${moved} chats`));
        }
      },
      onDeleteConversations: deleteConversations,
      onJumpToSession: switchSession,
      onToggleTag: async ({ conversationId, nextTags }) => {
        const res = await mutateTaxonomy({ action: 'assign', conversationId, tags: nextTags }); if (res) await refreshSwitcher();
      },
      onCreateTagAndApply: async ({ conversationId, name, currentTags }) => {
        const result = await mutateTaxonomy({ action: 'upsert_tag', name });
        if (result?.tag) {
          const res = await mutateTaxonomy({ action: 'assign', conversationId, tags: [...new Set([...currentTags, result.tag.id])] });
          if (res) await refreshSwitcher();
        }
      },
      onCopyHandoff: copyHandoff,
      onQuoteSessionSummary: quoteSession,
      onExportSessionMarkdown: (payload) => postBridge({ type: 'export_markdown', ...payload }),
      onQuickLookFile: ({ filePath, line, mode }) => { void openQuickLook(filePath, line, mode); },
      onAddAntigravityIgnore: async ({ filePath }) => {
        const result = await requestBridge<Layer2BridgeResponses['add_antigravity_ignore_result']>('add_antigravity_ignore', { filePath }, 'add_antigravity_ignore_result');
        if (!disposed && !result) showHostToast(cdpT('添加忽略规则超时，请重试', 'Timed out adding ignore rule, please retry'));
      },
      onQuoteFilePathOnly: ({ filePath, fileName, line }) => {
        const slashRoot = cachedSwitcherData?.rootDir?.replace(/\\/g, '/').replace(/\/$/, '') || '';
        const slashPath = filePath.replace(/\\/g, '/');
        const path = slashRoot && slashPath.startsWith(`${slashRoot}/`) ? slashPath.slice(slashRoot.length + 1) : filePath;
        addQuote({ kind: 'file_path', label: fileName, sourcePath: filePath, content: `@${path}${line ? `#L${line}` : ''}` });
      },
      onAddQuoteChip: addQuote,
      onNewConversationWithPrompt: (initialPrompt) => createSessionInScope({
        projectKey: cachedSwitcherData?.activeProject,
        initialPrompt
      }),
      onQuickLookCodeBlock: ({ code, language, title }) => {
        if (!quickLookCtrl) { showHostToast(cdpT('请先开启文件快览', 'Enable File Quick Look first')); return; }
        absolutePreviewSequence++;
        quickLookCtrl.renderPayload({ ok: true, rootDir: 'snippet', relPath: `${Date.now()}/${title}`, fileName: title, extension: language,
          language, mode: 'source', availableModes: ['source'], sizeBytes: new TextEncoder().encode(code).length, mtimeMs: Date.now(),
          startLine: 1, endLine: code.split('\n').length, totalLines: code.split('\n').length, truncated: false, redacted: false, content: code, symbols: [] });
      },
      onExportMarkdownUpTo: ({ upToTurn }) => {
        const cid = detectCurrentConversationState().conversationId || telemetry?.session?.conversationId || '';
        if (!cid) {
          showHostToast(cdpT('当前未定位到有效会话，无法导出 Markdown', 'No active session detected; unable to export Markdown'));
          return;
        }
        postBridge({
          type: 'export_markdown',
          conversationId: cid,
          title: telemetry?.session?.title || '',
          upToTurn
        });
      },
      thoughtSummaryEnabled: () => CFG.flags.thoughtSummary !== false,
      onSummarizeThought: (text) => {
        thoughtRequestId = `${CFG.docGen}:${++thoughtSequence}`;
        thoughtOverlay.showLoading();
        if (!window.__agyPrismLayer2Bridge) {
          thoughtOverlay.showResult({ ok: false, mode: 'offline', cached: false, redacted: false, headline: '', bullets: [], conclusion: '', sourceChars: text.length, durationMs: 0, error: cdpT('桌面连接暂不可用，请重试', 'Desktop bridge unavailable, please retry') });
          return;
        }
        postBridge({ type: 'summarize_thought', requestId: thoughtRequestId, text });
      },
      onShowToast: (msg) => showHostToast(msg)
    });
    disposers.push(() => {
      ctxMenuCtrl?.destroy();
      ctxMenuCtrl = null;
    });
  }

  // 供 Sidecar / 侧边栏工作舱派发安全动作（压缩指令、宠物回复、Toast 等）
  window.__agyPrismLayer2RunAction = async (action) => {
    if (!action?.type) return;
    if (action.docGen !== undefined && action.docGen !== CFG.docGen) return;
    if (disposed) return;
    if (action.type === 'theme_updated') {
      syncLayer2ThemeState(
        action.themeMode,
        action.accentPreset,
        true,
        action.cornerStyle,
        action.ambientIntensity,
        action.surfacePolish,
        action.prismBubbleStyle,
        action.streamInkFade,
        action.wallpaperPreset,
        action.wallpaperOpacity,
        action.auroraStrokeWidth,
        action.customThemeEnabled
      );
      return { ok: true, message: 'theme_updated' };
    }
    if (action.type === 'aurora_updated') {
      if (typeof action.auroraBreathing === 'boolean') CFG.flags.auroraBreathing = action.auroraBreathing;
      if (typeof action.auroraColorPreset === 'string') CFG.flags.auroraColorPreset = action.auroraColorPreset;
      if (Array.isArray(action.auroraCustomColors)) CFG.flags.auroraCustomColors = action.auroraCustomColors;
      interactiveFx.updateTheme({
        auroraBreathing: CFG.flags.auroraBreathing,
        auroraColorPreset: CFG.flags.auroraColorPreset,
        auroraCustomColors: CFG.flags.auroraCustomColors
      });
      return { ok: true, message: 'aurora_updated' };
    }
    if (action.type === 'inline_bar_updated') {
      if (action.inlineBarItems && typeof action.inlineBarItems === 'object') {
        CFG.flags.inlineBarItems = {
          context: action.inlineBarItems.context !== false,
          speed: action.inlineBarItems.speed !== false,
          tokens: action.inlineBarItems.tokens !== false,
          task: action.inlineBarItems.task !== false,
          repos: action.inlineBarItems.repos !== false
        };
        CFG.flags.taskProgress = CFG.flags.inlineBarItems.task;
      } else if (typeof action.taskProgress === 'boolean') {
        CFG.flags.taskProgress = action.taskProgress;
        CFG.flags.inlineBarItems = { ...resolveInlineBarItems(), task: action.taskProgress };
      }
      refreshAllInlineBars();
      return { ok: true, message: 'inline_bar_updated' };
    }
    if (action.type === 'inline_bar_items_result') {
      if (action.inlineBarItems && typeof action.inlineBarItems === 'object') {
        CFG.flags.inlineBarItems = { ...action.inlineBarItems };
        CFG.flags.taskProgress = action.inlineBarItems.task !== false;
        refreshAllInlineBars();
      }
      return { ok: Boolean(action.ok), message: action.error || 'inline_bar_items_result' };
    }
    if (action.type === 'plugin_update_available') {
      const nextNotice = (action.notice as PluginUpdateNotice | null | undefined) ?? null;
      latestPluginUpdateNotice = nextNotice;
      syncHomeStudioWorkspaceContext();
      if (nextNotice && action.notifyToast && lastToastedUpdateVersionId !== nextNotice.versionId) {
        lastToastedUpdateVersionId = nextNotice.versionId;
        const verLabel =
          nextNotice.latestVersion.startsWith('v') || nextNotice.latestVersion.startsWith('main@')
            ? nextNotice.latestVersion
            : `v${nextNotice.latestVersion}`;
        hostToast.show(
          cdpT(
            'Agy Prism Suite 发现新版本 {latest}（当前 v{cur}）',
            'Agy Prism Suite {latest} available (current v{cur})',
            { latest: verLabel, cur: nextNotice.currentVersion }
          ),
          {
            tone: 'info',
            groupKey: 'plugin-update',
            durationMs: 10_000,
            actions: [
              {
                label: cdpT('查看更新', 'View'),
                primary: true,
                onClick: () => {
                  void openPluginUpdateDestination(nextNotice);
                }
              },
              {
                label: cdpT('忽略此版', 'Ignore'),
                onClick: () => {
                  dismissPluginUpdateNotice(nextNotice.versionId);
                }
              }
            ]
          }
        );
      }
      return { ok: true, message: 'plugin_update_notified' };
    }
    if (action.type === 'projects_updated') {
      applySwitcherData({
        ...(Array.isArray(action.hostProjects) ? { hostProjects: action.hostProjects } : {}),
        ...(action.projectLabels ? { projectLabels: action.projectLabels } : {}),
        ...(action.projectAliases ? { projectAliases: action.projectAliases } : {})
      });
      return { ok: true, message: 'projects_updated' };
    }
    if (action.type === 'taxonomy_updated') {
      if (action.taxonomy) {
        applySwitcherData({
          taxonomy: action.taxonomy,
          ...(action.projectLabels ? { projectLabels: action.projectLabels } : {}),
          ...(action.projectAliases ? { projectAliases: action.projectAliases } : {}),
          ...(Array.isArray(action.hostProjects) ? { hostProjects: action.hostProjects } : {})
        });
      }
      if (!cachedSwitcherData?.sessions?.length) void refreshSwitcher();
      return { ok: true, message: 'taxonomy_updated' };
    }
    switch (action.type) {
      case 'file_quicklook_result':
      case 'session_taxonomy_result':
      case 'switcher_sessions_result':
      case 'ack_radar_session_result':
      case 'add_antigravity_ignore_result':
      case 'quote_session_summary_result':
      case 'session_action_result':
      case 'create_conversation_result':
      case 'delete_conversations_result':
      case 'generate_folder_prompt_result':
      case 'home_studio_stats_result':
      case 'git_list_branches_result':
      case 'git_switch_branch_result':
      case 'git_fetch_branches_result': {
        const pending = action.requestId ? pendingBridgeRequests.get(action.requestId) : undefined;
        if (pending?.expectedTypes.has(action.type)) {
          window.clearTimeout(pending.timer);
          pendingBridgeRequests.delete(action.requestId!);
          pending.resolve(action);
        } else if (!action.requestId) {
          if (action.type === 'switcher_sessions_result' && action.data.ok) applySwitcherData(action.data);
          if (action.type === 'file_quicklook_result' && action.payload && (action.payload.ok || action.payload.blocked || action.payload.mode === 'locked')) quickLookCtrl?.renderPayload(action.payload);
        }
        return;
      }
    }
    if (action.type === 'thought_summary') {
      if (action.docGen === CFG.docGen && action.requestId === thoughtRequestId && action.summary) thoughtOverlay.showResult(action.summary);
      return;
    }
    if (action.type === 'compact') {
      const targetCid = typeof action.conversationId === 'string' ? action.conversationId.trim() : '';
      const activeCid = currentConversation();
      // 若指定了目标会话 ID，当前窗口为空白新对话或处于其他会话时一律拒绝误压缩
      if (targetCid && (!activeCid || targetCid !== activeCid)) {
        return { ok: false, message: 'conversation_mismatch' };
      }
      const res = await triggerSafeCompact(null, {
        dryRun: Boolean(action.dryRun)
      });
      if (!action.dryRun) {
        showHostToast(res.message);
        if (res.ok) beginCompactRefreshWatch();
      }
      return res;
    }
    if (action.type === 'copy_clipboard_text') {
      const text = typeof action.text === 'string' ? action.text : '';
      let copied = false;
      if (text) {
        try {
          await navigator.clipboard.writeText(text);
          copied = true;
        } catch {
          try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.readOnly = true;
            ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
            document.body.appendChild(ta);
            ta.focus();
            ta.select();
            copied = typeof document.execCommand === 'function' && document.execCommand('copy');
            ta.remove();
          } catch {
            copied = false;
          }
        }
      }
      if (copied) {
        if (action.message) showHostToast(action.message);
      } else {
        showHostToast(text
          ? cdpT('写入剪贴板失败（WebView 权限限制），请在 Prism 面板导出', 'Clipboard write failed (WebView restriction). Export from Prism Dashboard instead.')
          : (action.message || cdpT('无可复制内容', 'Nothing to copy')));
      }
      return { ok: copied, message: copied ? (action.message || 'copied') : 'copy_failed' };
    }
    if (action.type === 'mascot_stream') {
      mascotStage?.receiveAssistantStream({
        requestId: action.requestId,
        reply: action.reply || '',
        partnerReply: action.partnerReply,
        modelUsed: action.modelUsed
      });
      return { ok: true, message: 'mascot_stream_delivered' };
    }
    if (action.type === 'mascot_reply' && action.reply) {
      mascotStage?.receiveAssistantReply({
        requestId: action.requestId,
        reply: action.reply,
        partnerReply: action.partnerReply,
        modelUsed: action.modelUsed
      });
      return { ok: true, message: 'mascot_reply_delivered' };
    }
    if (action.type === 'mascot_model_updated' && action.model) {
      CFG.flags.mascotModel = action.model;
      if (action.effort) CFG.flags.mascotEffort = action.effort;
      mascotStage?.setModelSelection(action.model, action.effort || CFG.flags.mascotEffort || 'low');
      if (CFG.flags.mascot && CFG.flags.mascotPrewarm !== false && typeof window.__agyPrismLayer2Bridge === 'function') {
        window.__agyPrismLayer2Bridge(
          JSON.stringify({
            docGen: CFG.docGen,
            type: 'mascot_warmup',
            model: action.model,
            effort: action.effort || CFG.flags.mascotEffort || 'low'
          })
        );
      }
      return { ok: true, message: 'mascot_model_updated' };
    }
    if (action.type === 'toast' && action.message) {
      showHostToast(action.message);
      return { ok: true, message: action.message };
    }
  };
  disposers.push(() => {
    delete window.__agyPrismLayer2RunAction;
  });

  const syncExecutionVisualState = (source: 'telemetry' | 'dom' | 'tick') => {
    const { convState, resolved } = evaluateCurrentExecutionState(source === 'telemetry');
    const tp = telemetry?.taskProgress ?? null;

    if (source !== 'telemetry') {
      const runningFlipped = resolved.isRunning !== lastObservedRunning;
      const phaseChanged = resolved.phase !== lastEffectivePhase;
      mascotStage?.setTaskRunning(resolved.isRunning);

      if (runningFlipped) {
        lastObservedRunning = resolved.isRunning;
        lastEffectivePhase = resolved.phase;
        if (resolved.isRunning) {
          pendingEndTransition = null;
          interactiveFx.setHorizonState('working');
        } else {
          pendingEndTransition = { routeKey: convState.routeKey, atMs: Date.now() };
          interactiveFx.setHorizonState('idle');
        }
        for (const bar of document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`)) {
          updateInlineMonitorVisual(bar);
        }
        if (openPopoverHost && openPopoverKind === 'task' && refreshOpenPopover) {
          refreshOpenPopover();
        }
        const now = Date.now();
        if (now - lastEdgePullAtMs >= 300) {
          lastEdgePullAtMs = now;
          pullTelemetry(false);
        }
      } else {
        if (resolved.isRunning) {
          // 运行中保持 working（且在布局退避/可见性恢复后确保循环自愈）
          interactiveFx.setHorizonState('working');
        }
        if (phaseChanged) {
          lastEffectivePhase = resolved.phase;
          for (const bar of document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`)) {
            updateInlineMonitorVisual(bar);
          }
        }
      }
      return;
    }

    // 权威遥测到达：统一驱动 Composer Aurora、监控胶囊、宠物状态机与后台完成未读提醒
    mascotStage?.setTaskRunning(resolved.isRunning);
    interactiveFx.setStreamingTps(telemetry?.session?.streamingTps ?? null);

    // 临界上下文自动 /compact 守卫（默认关闭；对齐 CLI v1.5.30 自动压缩上限口径，仅空闲且无未发送草稿且超冷却窗时安全触发）
    const effectiveCtxPct = resolveEffectiveContextUsagePercent(telemetry?.session, telemetry?.contextXray, {
      contextXrayEnabled: telemetry?.telemetryFlags?.contextXrayEnabled !== false
    });
    if (telemetry?.session && convState.conversationId) {
      const guardDecision = contextGuard.evaluate({
        conversationId: convState.conversationId,
        usagePercent: effectiveCtxPct,
        isRunning: resolved.isRunning,
        compactingInProgress: Boolean(telemetry.session.compactingInProgress),
        hasUnsentDraft: readActiveEditorText().length > 0
      });
      if (guardDecision === 'trigger') {
        void triggerSafeCompact(null).then((res) => {
          if (res?.ok) {
            beginCompactRefreshWatch();
            showHostToast(cdpT('临界上下文守卫已自动执行安全 /compact', 'Context guard auto-triggered safe /compact'));
          }
        });
      }
    }
    syncComposerBranchAndDraftPill(findMainComposerAndEditor(null).composer);

    if (resolved.isRunning || resolved.didJustComplete || resolved.didJustError || resolved.didJustPause) {
      pendingEndTransition = null;
    } else if (pendingEndTransition && Date.now() - pendingEndTransition.atMs > 6000) {
      pendingEndTransition = null;
    }

    // 将当前会话的权威运行态（含思考与子代理活跃态）与结束态实时同步至侧栏列表，避免等待轮询滞后
    if (convState.conversationId && cachedSwitcherData?.sessions?.length) {
      const targetState: RadarSessionState = resolved.isRunning
        ? 'running'
        : resolved.phase === 'error'
          ? 'error'
          : 'idle';
      const targetHeadline = resolved.isRunning ? tp?.headline : undefined;
      const curSession = cachedSwitcherData.sessions.find((s) => s.conversationId === convState.conversationId);
      const stateChanged = Boolean(
        curSession &&
          curSession.state !== targetState &&
          !(curSession.state === 'waiting_input' || curSession.state === 'waiting_approval')
      );
      const headlineChanged = Boolean(
        curSession &&
          targetState === 'running' &&
          targetHeadline &&
          curSession.headline !== targetHeadline
      );
      if (stateChanged || headlineChanged) {
        applySwitcherData({
          sessions: cachedSwitcherData.sessions.map((s) =>
            s.conversationId === convState.conversationId
              ? { ...s, ...(stateChanged ? { state: targetState } : {}), ...(targetHeadline ? { headline: targetHeadline } : {}) }
              : s
          )
        });
      }
      // 运行态发生边沿切换时防抖补刷一次全量侧栏状态，确保子代理与其他会话及时收敛
      if (resolved.isRunning !== lastObservedRunning && Date.now() - lastSidebarRefresh >= 1500) {
        void refreshSwitcher();
      }
    }

    if (resolved.didJustComplete) {
      if (CFG.flags.unreadBadge && (document.hidden || !document.hasFocus())) {
        unreadCompletedCount++;
        syncWindowUnreadTitle();
      } else if (convState.conversationId) {
        ackRadarSession(convState.conversationId);
      }
      mascotStage?.setMood('celebrate', cdpT('任务大功告成 ✦', 'Task complete ✦'));
      interactiveFx.setHorizonState('success');
      if (CFG.flags.turnStats !== false && convState.conversationId) {
        turnStatsFlushRetry.arm(convState.conversationId, telemetry?.session?.turnSummaries ?? null);
      }
    } else if (resolved.isRunning) {
      turnStatsFlushRetry.cancel();
      const stepTag = tp && tp.totalSteps > 0 ? `${tp.completedSteps}/${tp.totalSteps} ` : '';
      if (resolved.phase === 'waiting_subagent') {
        mascotStage?.setMood('waiting_subagent', `${stepTag}${cdpT('等子代理回报', 'Waiting on subagent')}`);
      } else if (resolved.phase === 'running_tool') {
        const toolLabel = tp?.recentTimeline?.[0]?.label || tp?.headline || cdpT('执行工具中', 'Running tool');
        mascotStage?.setMood('running_tool', `${stepTag}${toolLabel}`);
      } else {
        mascotStage?.setMood('thinking', `${stepTag}${tp?.headline || cdpT('思考推演中…', 'Thinking…')}`);
      }
      interactiveFx.setHorizonState('working');
    } else if (resolved.phase === 'error') {
      mascotStage?.setMood('error', cdpT('任务遇到异常', 'Task hit an error'));
      // 仅在真实“运行中 -> 异常”边沿点亮一次红光余晖，空闲轮询绝不反复重燃
      interactiveFx.setHorizonState(resolved.didJustError ? 'error' : 'idle');
    } else if (resolved.phase === 'paused') {
      const pausedNote = tp && tp.totalSteps > 0
        ? cdpT('已暂停 {done}/{total}', 'Paused {done}/{total}', { done: tp.completedSteps, total: tp.totalSteps })
        : '';
      mascotStage?.setMood('idle', pausedNote);
      interactiveFx.setHorizonState('idle');
    } else {
      const lowTh = CFG.lowThresholdPercent ?? 20;
      let minPoolPct: number | null = null;
      let hasExhaustedPool = false;
      for (const g of telemetry?.groups ?? []) {
        if (g.state === 'exhausted') hasExhaustedPool = true;
        const p = g.primaryBucket?.remainingPercent;
        if (typeof p === 'number' && Number.isFinite(p) && (minPoolPct === null || p < minPoolPct)) {
          minPoolPct = p;
        }
      }
      const ctxPct = effectiveCtxPct;
      const rawCtxPct = telemetry?.session?.contextUsagePercent ?? 0;
      let nextMood: MascotMoodState = 'idle';
      let note = '';
      if (minPoolPct !== null && minPoolPct <= lowTh) {
        nextMood = 'low_quota';
        note = cdpT('⚡ 额度仅剩 {pct}%', '⚡ Quota left {pct}%', { pct: Math.round(minPoolPct) });
      } else if (hasExhaustedPool) {
        nextMood = 'low_quota';
        note = cdpT('⚡ 配额池已耗尽', '⚡ Quota pool exhausted');
      } else if (ctxPct >= 80) {
        nextMood = 'high_ctx';
        note = ctxPct - rawCtxPct >= 5
          ? cdpT('🧪 逼近压缩线 {pct}%（窗口 {raw}%）', '🧪 Near compact limit {pct}% (window {raw}%)', { pct: Math.round(ctxPct), raw: Math.round(rawCtxPct) })
          : cdpT('🧪 上下文 {pct}% 建议压缩', '🧪 Context {pct}% — compact soon', { pct: Math.round(ctxPct) });
      }
      // 非执行态绝不保留或反复闪烁输入框极光
      interactiveFx.setHorizonState('idle');
      mascotStage?.setMood(nextMood, note);
    }

    mascotStage?.syncConversationProgress({
      phase: resolved.phase,
      completedSteps: tp?.completedSteps ?? 0,
      totalSteps: tp?.totalSteps ?? 0,
      percent: tp?.percent ?? null,
      toolCallCount: tp?.toolCallCount ?? 0,
      toolName: tp?.recentTimeline?.[0]?.toolName,
      headline: tp?.recentTimeline?.[0]?.label || tp?.headline,
      streamingTps: telemetry?.session?.streamingTps ?? null,
      contextUsagePercent: effectiveCtxPct,
      cacheHitRate: telemetry?.session?.cacheHitRate ?? 0,
      generationCount: telemetry?.session?.generationCount ?? 0,
      isNewChat: !telemetry?.session && convState.isNewChat
    });
    if (resolved.isRunning || !isCurrentBlankHomeStage(resolved.isRunning)) {
      homeStudioCtrl.sync(false, null);
      restoreNativeHomeWelcome();
    } else {
      syncHomeStudioStage(null);
    }
    lastObservedRunning = resolved.isRunning;
    lastEffectivePhase = resolved.phase;
  };

  const computeGitContextStamp = (gc: SessionGitContextPayload | null | undefined): string => {
    if (!gc) return '';
    const list = buildFallbackWorkspaces(gc);
    return `${gc.projectName || ''}|${gc.branch || ''}|${list.map((w) => `${w.path}:${w.branch}:${w.isGitRepo ? 1 : 0}`).join(';')}`;
  };

  // 接收只读遥测：驱动统计栏 4 单元 + 4 弹框 + 光学宠物细粒度共情状态机 + 后台完成未读提醒
  window.__agyPrismLayer2PushTelemetry = (payload: Layer2TelemetryPayload) => {
    const prevGitStamp = computeGitContextStamp(telemetry?.gitContext);
    const convState = detectCurrentConversationState();
    const payloadCid =
      payload.conversationId ?? payload.session?.conversationId ?? payload.taskProgress?.conversationId ?? null;
    const isStaleConvPayload =
      (convState.isNewChat && Boolean(payloadCid)) ||
      Boolean(!convState.isNewChat && convState.conversationId && !payloadCid) ||
      Boolean(convState.conversationId && payloadCid && convState.conversationId !== payloadCid);

    if (isStaleConvPayload) {
      if (telemetry) {
        // 仅更新全局配额信息，忽略切会话后迟到的旧会话遥测
        telemetry = {
          ...telemetry,
          fetchedAtMs: payload.fetchedAtMs,
          quotaState: payload.quotaState,
          groups: payload.groups,
          models: payload.models
        };
      } else {
        // 首包即过期会话遥测时仅保留全局配额与模型，不写入旧会话执行态与旧项目仓库上下文
        telemetry = {
          ...payload,
          conversationId: null,
          runState: null,
          session: null,
          taskProgress: null,
          contextXray: null,
          subagentAttribution: null,
          gitContext: null
        };
      }
    } else {
      telemetry = payload;
    }

    // 监测原生压缩完成并即时播报释放后的最新上下文水位
    if (pendingCompactWatch) {
      const s = telemetry?.session ?? null;
      const elapsed = Date.now() - pendingCompactWatch.startedAtMs;
      if (elapsed > 95_000) {
        pendingCompactWatch = null;
      } else if (
        s &&
        (!pendingCompactWatch.conversationId || s.conversationId === pendingCompactWatch.conversationId) &&
        !s.compactingInProgress &&
        s.compactionCount > pendingCompactWatch.baselineCompactions
      ) {
        const before = pendingCompactWatch.beforeUsed;
        const after = s.contextUsedTokens;
        const freed = Math.max(0, before > 0 ? before - after : s.lastCompactionFreedTokens ?? 0);
        pendingCompactWatch = null;
        if (before > 0 && after < before) {
          showHostToast(
            cdpT(
              '上下文压缩完成：{before} → {after}（{pct}%，释放 {freed}）',
              'Context compacted: {before} → {after} ({pct}%, freed {freed})',
              { before: fmtNum(before), after: fmtNum(after), pct: s.contextUsagePercent, freed: fmtNum(freed) }
            )
          );
        } else {
          showHostToast(
            cdpT(
              '上下文压缩完成，当前占用 {pct}%（{after}）',
              'Context compacted, currently {pct}% ({after})',
              { pct: s.contextUsagePercent, after: fmtNum(after) }
            )
          );
        }
      }
    }

    syncExecutionVisualState('telemetry');
    const latestCid = telemetry?.session?.conversationId ?? null;
    const latestSummaries = telemetry?.session?.turnSummaries ?? null;
    turnStatsFlushRetry.notifyTelemetry(latestCid, latestSummaries);
    turnStatsCtrl.updateData(latestCid, latestSummaries);

    for (const bar of document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`)) {
      updateInlineMonitorVisual(bar);
    }
    if (openPopoverHost && refreshOpenPopover) {
      if (openPopoverKind === 'repos') {
        // 仓库/分支弹框开启时，无关配额/速度遥测跳动不重绘 DOM，避免打断分支检索输入与中文输入法组合；
        // 仅当工作区或当前分支真正发生变化时再刷新弹框。
        const nextGitStamp = computeGitContextStamp(telemetry?.gitContext);
        if (nextGitStamp !== prevGitStamp) {
          refreshOpenPopover();
        }
      } else {
        refreshOpenPopover();
      }
    }
    if (activeMlabWidget && payload.models) {
      activeMlabWidget.setModels(payload.models);
    }
    if (telemetry?.groups) {
      homeStudioCtrl.updateQuotas(telemetry.groups);
    }
    syncHomeStudioStage(null);
  };
  disposers.push(() => {
    delete window.__agyPrismLayer2PushTelemetry;
  });

  // 防抖 MutationObserver 守护内嵌监控条与宠物锚点（跳过代码编辑器与插件自身节点噪声）
  let syncScheduled = false;
  const observer = new MutationObserver((records) => {
    if (syncScheduled) return;
    let relevant = false;
    for (let i = 0; i < records.length; i++) {
      const target = records[i].target as Element | null;
      if (target && target.nodeType === Node.ELEMENT_NODE) {
        const isPluginOwnedNode = (n: Node): boolean =>
          n instanceof Element &&
          (n.id?.startsWith('agy-prism-') ||
            n.hasAttribute('data-agy-prism-fold-btn') ||
            n.hasAttribute(TURN_STATS_BADGE_ATTR) ||
            n.hasAttribute(INLINE_BAR_ATTR) ||
            n.hasAttribute('data-agy-prism-sidebar-status-style') ||
            n.hasAttribute('data-agy-prism-sidebar-badge'));
        const added = records[i].addedNodes ?? [];
        const removed = records[i].removedNodes ?? [];
        if (
          (added.length > 0 || removed.length > 0) &&
          Array.from(added).every(isPluginOwnedNode) &&
          Array.from(removed).every(isPluginOwnedNode)
        ) {
          continue;
        }
        if (
          target.id?.startsWith('agy-prism-') ||
          target.hasAttribute?.('data-agy-prism-fold-btn') ||
          target.hasAttribute?.(TURN_STATS_BADGE_ATTR) ||
          target.closest?.('.monaco-editor, .view-lines, .cm-editor, .xterm, #agy-prism-l2-popover-host, #agy-prism-l2-mascot-host, #agy-prism-l2-home-stage, #agy-prism-l2-turn-stats-tooltip')
        ) {
          continue;
        }
      }
      relevant = true;
      break;
    }
    if (!relevant) return;
    syncScheduled = true;
    scheduleOwnedTimeout(() => {
      syncScheduled = false;
      syncComposerAnchors();
      bindLatestAgentResponseForInk();
    }, 260);
  });
  observer.observe(document.body, { childList: true, subtree: true });
  disposers.push(() => observer.disconnect());

  // 可见时每两秒更新运行计时与即时宿主执行态校准，隐藏时跳过本地检查；弹框内秒级倒计时由独立精准调度器驱动。
  const tickTimer = window.setInterval(() => {
    if (document.visibilityState === 'hidden' || document.hidden) return;
    mascotStage?.recheckAnchor();
    syncExecutionVisualState('tick');
    if (!lastObservedRunning) return;
    for (const bar of document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`)) {
      updateInlineMonitorVisual(bar);
    }
  }, 2000);
  disposers.push(() => window.clearInterval(tickTimer));

  if (statusTelemetryEnabled) {
    let fastPollCounter = 0;
    const pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'hidden' || document.hidden) return;
      fastPollCounter++;
      const { resolved } = evaluateCurrentExecutionState(false);
      const compactWatching =
        Boolean(telemetry?.session?.compactingInProgress) ||
        Boolean(pendingCompactWatch && Date.now() - pendingCompactWatch.startedAtMs < 95_000);
      const isActive = resolved.isRunning || compactWatching;
      mascotStage?.setTaskRunning(isActive);
      if (isActive || fastPollCounter >= 15) {
        fastPollCounter = 0;
        pullTelemetry(false);
      }
    }, 3500);
    disposers.push(() => window.clearInterval(pollTimer));
  }

  let winResizeTimer: number | null = null;
  addListener(window, 'resize', () => {
    interactiveFx.pauseForLayoutShift(460);
    if (winResizeTimer !== null) window.clearTimeout(winResizeTimer);
    winResizeTimer = window.setTimeout(() => {
      winResizeTimer = null;
      const { composer } = findMainComposerAndEditor(null);
      mascotStage?.syncAnchor(composer);
      syncHomeStudioStage(composer);
      hostToast.syncPosition();
    }, 140);
  });
  disposers.push(() => {
    if (winResizeTimer !== null) window.clearTimeout(winResizeTimer);
  });

  // 联动 Antigravity v2.41.1 宿主手动刷新套餐/配额按钮（被动点击委托，零轮询，2s 节流后穿透缓存拉取最新配额）
  let lastHostQuotaSyncAtMs = 0;
  let hostQuotaSyncTimer1: number | null = null;
  let hostQuotaSyncTimer2: number | null = null;
  const onHostQuotaRefreshClick = (ev: Event) => {
    if (disposed || !statusTelemetryEnabled) return;
    const rawTarget = ev.target;
    const targetEl = rawTarget instanceof Element ? rawTarget : rawTarget instanceof Node ? rawTarget.parentElement : null;
    if (!isHostQuotaRefreshControl(targetEl)) return;
    const now = Date.now();
    if (now - lastHostQuotaSyncAtMs < 2000) return;
    lastHostQuotaSyncAtMs = now;
    const baselineFetchedAtMs = telemetry?.fetchedAtMs ?? 0;
    if (hostQuotaSyncTimer1 !== null) window.clearTimeout(hostQuotaSyncTimer1);
    if (hostQuotaSyncTimer2 !== null) window.clearTimeout(hostQuotaSyncTimer2);
    hostQuotaSyncTimer1 = window.setTimeout(() => {
      hostQuotaSyncTimer1 = null;
      if (!disposed) pullTelemetry(true);
    }, 650);
    hostQuotaSyncTimer2 = window.setTimeout(() => {
      hostQuotaSyncTimer2 = null;
      if (disposed) return;
      // 若首次 650ms 强刷已拿到更新后的配额快照，跳过二次重复强刷避免双倍 RPC
      if ((telemetry?.fetchedAtMs ?? 0) > baselineFetchedAtMs) return;
      pullTelemetry(true);
    }, 2200);
  };
  addListener(document, 'click', onHostQuotaRefreshClick, { capture: true, passive: true });
  disposers.push(() => {
    if (hostQuotaSyncTimer1 !== null) { window.clearTimeout(hostQuotaSyncTimer1); hostQuotaSyncTimer1 = null; }
    if (hostQuotaSyncTimer2 !== null) { window.clearTimeout(hostQuotaSyncTimer2); hostQuotaSyncTimer2 = null; }
  });

  syncComposerAnchors();
  scheduleOwnedTimeout(() => pullTelemetry(false), 120);
}

bootstrapLayer2();
