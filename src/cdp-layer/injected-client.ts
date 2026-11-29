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
  ModelLabWidget,
  renderGeminiStarDepthSvg,
  renderGeminiStarSvg,
  type HostModelChoice
} from '../app-ui/model-lab.js';
import { HEAT_SPECS, type HeatLevel } from '../shared/elements-catalog.js';
import { isDarkPrismTheme, isLightPrismTheme } from '../shared/themes.js';
import type {
  AutoTitleEffort,
  ConversationRunState,
  ModelQuotaItem,
  PluginSettings,
  QuotaGroupItem,
  SessionMetrics,
  TaskProgressSnapshot
} from '../shared/types.js';
import { getLocalePack, registerLocalePack } from '../i18n/registry.js';
import type { LocalePack } from '../i18n/types.js';
import {
  findMainComposerAndEditor,
  insertTextIntoLexicalEditor,
  triggerSafeCompact,
  type CompactTriggerResult
} from './compact-trigger.js';
import { PrismContextMenuController, type InstalledAppSummary } from './context-menus.js';
import { MODEL_MENU_EFFORT_ATTR, ModelMenuEffortIntegrator } from './codex-effort-bar.js';
import { HostDomTranslator, type DomI18nStats } from './dom-i18n.js';
import {
  detectHostComposerRunState,
  isRunningTaskPhase,
  resolveEffectiveExecutionState,
  type EffectiveExecutionState
} from './execution-state.js';
import { HostToastManager, TOAST_HOST_ID } from './host-toast.js';
import { ModelHoldGuard, type HoldBoundsRect } from './model-hold-guard.js';
import {
  buildHoldHintHostCss,
  HOLD_HINT_HOST_ID,
  ModelHoldHintController
} from './model-hold-hint.js';
import {
  buildFullHostThemeCss,
  COMPOSER_AURORA_HOST_ID,
  PrismInteractiveFx,
  resolveAccentPalette,
  resolveOpaquePopupBg,
  syncHostBodyThemeClass
} from './prism-fx.js';
import { PrismMascotStage, type MascotMoodState } from './prism-mascot.js';
import {
  UNIFIED_POPOVER_HEIGHT,
  buildStandalonePopoverCss,
  fmtCost,
  fmtNum,
  getPopoverWidth,
  renderPopoverBodyHtml,
  type HeatmapMetric,
  type PopKind,
  type SpeedChartMode,
  type SubTrackMode,
  type TrendMode,
  type UsageDetailView,
  type UsageFilterScope
} from './popover-views.js';

export interface Layer2BootConfig {
  docGen: string;
  themeMode: PluginSettings['appearance']['theme'];
  motionLevel?: PluginSettings['appearance']['motionLevel'];
  accentPreset?: PluginSettings['appearance']['accentPreset'];
  vialAnimation: boolean;
  lowThresholdPercent?: number;
  flags: PluginSettings['layer2Cdp'];
  localization?: PluginSettings['localization'];
  defaultModel?: PluginSettings['defaultModel'];
  installedApps?: InstalledAppSummary[];
  customLocalePack?: LocalePack | null;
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
}

declare global {
  interface Window {
    __AGY_PRISM_L2_CONFIG__?: Layer2BootConfig;
    __agyPrismLayer2Bridge?: (payloadJson: string) => void;
    __agyPrismLayer2PushTelemetry?: (payload: Layer2TelemetryPayload) => void;
    __agyPrismLayer2RunAction?: (action: {
      type: string;
      message?: string;
      dryRun?: boolean;
      requestId?: string;
      reply?: string;
      partnerReply?: string;
      modelUsed?: string;
      model?: string;
      effort?: AutoTitleEffort;
    }) =>
      | Promise<CompactTriggerResult | { ok: boolean; message: string } | void>
      | { ok: boolean; message: string }
      | void;
    __agyPrismLayer2Cleanup?: (expectedDocGen?: string) => void;
    __agyPrismLayer2GetI18nStats?: () => DomI18nStats;
  }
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
  MASCOT_HOST_ID,
  TOAST_HOST_ID,
  'agy-prism-l2-popover',
  'agy-prism-l2-mlab-popup',
  'agy-prism-l2-ctxmenu'
];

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

function detectHostIsDark(): boolean {
  const body = document.body;
  const html = document.documentElement;
  if (body?.classList.contains('theme-dark')) return true;
  if (body?.classList.contains('theme-light')) return false;
  if (html.classList.contains('dark') || html.getAttribute('data-theme') === 'dark') return true;
  if (html.classList.contains('light') || html.getAttribute('data-theme') === 'light') return false;
  const scheme = getComputedStyle(html).colorScheme || '';
  if (scheme === 'dark') return true;
  if (scheme === 'light') return false;
  const bg = body ? getComputedStyle(body).backgroundColor || '' : '';
  const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return true;
  const lum = 0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]);
  return lum < 135;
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
    if (/gemini|claude|gpt|sonnet|opus|flash/.test(text)) {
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
    document.querySelectorAll<HTMLElement>(
      '[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="选择模型"], button[aria-label^="選擇模型"]'
    )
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
      (triggerEl?.textContent || '').replace(/Extra High|High|Medium|Low|∨/gi, '').trim()
    )
      .replace(/\(.*?\)|Extra High|High|Medium|Low/gi, '')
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
      } else if (options.targetEffort === 'xhigh' && /\(extra\)|extra\s*high|xhigh/i.test(label)) {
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
  accentPreset?: PluginSettings['appearance']['accentPreset']
): string {
  const accentRgb = resolveAccentPalette(accentPreset).rgb;
  const opaquePopupBg = resolveOpaquePopupBg(themeMode, isDark);
  const pressGlow = `
  [data-agy-prism-pressing="1"] {
    box-shadow: 0 0 0 1.5px rgba(${accentRgb}, 0.42) !important;
  }
  /* 模型选择弹框与原生菜单浮层强制 100% 不透明实底，完全遮挡背后对话与输入内容（绝不触碰定位/变换属性） */
  [data-base-ui-portal],
  [data-floating-ui-portal],
  [data-radix-popper-content-wrapper] {
    --glass: ${opaquePopupBg} !important;
    --popover: ${opaquePopupBg} !important;
    --card: ${opaquePopupBg} !important;
  }
  [data-base-ui-portal] [role="menu"],
  [data-base-ui-portal] [role="listbox"],
  [data-base-ui-portal] [role="dialog"],
  [data-base-ui-portal] [data-side] > [data-open]:not([role="tooltip"]),
  [data-base-ui-portal] [data-side] > [tabindex]:not([role="tooltip"]),
  [data-base-ui-portal] [data-side] > div:not([role="tooltip"]),
  [data-base-ui-portal] [data-popup]:not([role="tooltip"]),
  [data-floating-ui-portal] [role="menu"],
  [data-floating-ui-portal] [role="listbox"],
  [data-floating-ui-portal] [role="dialog"],
  [data-radix-popper-content-wrapper] [role="menu"],
  [data-radix-popper-content-wrapper] [role="listbox"],
  [data-radix-popper-content-wrapper] [data-state="open"],
  [data-testid*="model-selector"][role="menu"],
  [data-testid*="model-selector"][role="listbox"],
  [data-testid*="model-selector"][role="dialog"],
  [data-testid="model-selector-menu"],
  [data-testid="model-selector-popover"] {
    --glass: ${opaquePopupBg} !important;
    background-color: ${opaquePopupBg} !important;
    background-image: none !important;
  }
  [data-base-ui-portal] [role="menu"]:not([data-starting-style]):not([data-ending-style]),
  [data-base-ui-portal] [role="listbox"]:not([data-starting-style]):not([data-ending-style]),
  [data-base-ui-portal] [data-side] > [data-open]:not([role="tooltip"]):not([data-starting-style]):not([data-ending-style]),
  [data-base-ui-portal] [data-side] > [tabindex]:not([role="tooltip"]):not([data-starting-style]):not([data-ending-style]),
  [data-base-ui-portal] [data-popup]:not([role="tooltip"]):not([data-starting-style]):not([data-ending-style]),
  [data-testid="model-selector-menu"],
  [data-testid="model-selector-popover"] {
    opacity: 1 !important;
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

  return `${pressGlow}\n${buildFullHostThemeCss(themeMode, accentPreset, enableHostTheme)}`;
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

    .bar[data-density="compact"] .unit { padding: 0 3.5px; gap: 3px; }
    .bar[data-density="minimal"] .unit-speed,
    .bar[data-density="minimal"] .unit-tokens,
    .bar[data-density="minimal"] .unit-task { display: none; }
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
    .mlab-sparkle {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      flex-shrink: 0;
      transition: opacity 100ms ease, background 260ms ease;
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
      .mlab-sparkle.is-landed .mlab-star-landing-ring {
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
    .mlab-recess-brand { font-size: 15px; font-weight: 700; letter-spacing: -0.02em; color: ${text}; }
    .mlab-recess-sub { font-size: 9.5px; color: ${muted}; margin-top: 2px; line-height: 1.3; }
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
    .mlab-cell.is-featured { font-weight: 700; }
    .mlab-cell.is-featured.tone-mint { background: rgba(20,184,166,0.20); border-color: #14b8a6; color: ${isDark ? '#ccfbf1' : '#0f766e'}; box-shadow: 0 0 8px rgba(20,184,166,0.25); }
    .mlab-cell.is-featured.tone-sky { background: rgba(56,189,248,0.20); border-color: #38bdf8; color: ${isDark ? '#e0f2fe' : '#0369a1'}; box-shadow: 0 0 8px rgba(56,189,248,0.25); }
    .mlab-cell.is-featured.tone-violet { background: rgba(168,85,247,0.22); border-color: #a855f7; color: ${isDark ? '#f3e8ff' : '#6b21a8'}; box-shadow: 0 0 8px rgba(168,85,247,0.26); }
    .mlab-cell.is-featured.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; color: ${isDark ? '#ffedd5' : '#9a3412'}; box-shadow: 0 0 8px rgba(227,110,69,0.26); }
    .mlab-cell.is-featured.tone-amber { background: rgba(245,158,11,0.20); border-color: #f59e0b; color: ${isDark ? '#fef3c7' : '#92400e'}; box-shadow: 0 0 8px rgba(245,158,11,0.24); }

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
}

function bootstrapLayer2(): void {
  const CFG = window.__AGY_PRISM_L2_CONFIG__;
  if (!CFG) return;

  if (typeof window.__agyPrismLayer2Cleanup === 'function') {
    try {
      window.__agyPrismLayer2Cleanup();
    } catch {
      // 忽略旧清理错误
    }
  }
  purgeAllLegacyNodes();

  const disposers: Array<() => void> = [];
  const addListener = <K extends keyof DocumentEventMap>(
    target: EventTarget,
    ev: K | string,
    fn: EventListenerOrEventListenerObject,
    opts?: AddEventListenerOptions | boolean
  ) => {
    target.addEventListener(ev, fn, opts);
    disposers.push(() => target.removeEventListener(ev, fn, opts));
  };

  let telemetry: Layer2TelemetryPayload | null = null;
  let openPopoverHost: HTMLElement | null = null;
  let openPopoverAnchorBtn: HTMLElement | null = null;
  let openPopoverHostBar: HTMLElement | null = null;
  let openPopoverTrigger: HTMLElement | null = null;
  let openPopoverKind: PopKind | null = null;
  let refreshOpenPopover: (() => void) | null = null;
  let popoverViz: ContextVisualController | null = null;
  let openMlabHost: HTMLElement | null = null;
  let activeMlabWidget: ModelLabWidget | null = null;
  let openMenuHost: HTMLElement | null = null;
  let lastTrackedConversationId = '';
  let compactNotice = '';
  let pendingCompactWatch: {
    conversationId: string;
    baselineCompactions: number;
    beforeUsed: number;
    startedAtMs: number;
  } | null = null;

  const beginCompactRefreshWatch = () => {
    const convId = detectCurrentConversationState().conversationId || telemetry?.session?.conversationId || '';
    pendingCompactWatch = {
      conversationId: convId,
      baselineCompactions: telemetry?.session?.compactionCount ?? 0,
      beforeUsed: telemetry?.session?.contextUsedTokens ?? 0,
      startedAtMs: Date.now()
    };
    window.setTimeout(() => pullTelemetry(false), 1800);
    window.setTimeout(() => pullTelemetry(false), 4500);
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

  // 1. 注入全 Antigravity 客户端换肤样式 + 同步宿主 body 深浅类（卸载或切回 host 时 100% 还原）
  const restoreBodyTheme = syncHostBodyThemeClass(CFG.themeMode, CFG.flags.theme);
  disposers.push(restoreBodyTheme);

  const isDarkInit = resolveIsDark(CFG.themeMode);
  const styleEl = document.createElement('style');
  styleEl.id = STYLE_ID;
  styleEl.textContent = buildHostSafeCss(isDarkInit, CFG.flags.theme, CFG.themeMode, CFG.accentPreset);
  document.head.appendChild(styleEl);
  disposers.push(() => styleEl.remove());

  // 1.2 净室鼠标互动特效 + Composer 外框极光（Aurora）任务运行态光晕
  const interactiveFx = new PrismInteractiveFx({
    themeMode: CFG.themeMode,
    accentPreset: CFG.accentPreset,
    motionLevel: CFG.motionLevel || 'full',
    enabled: Boolean(CFG.flags.theme),
    auroraEnabled: Boolean(CFG.flags.theme || CFG.flags.taskProgress)
  });
  disposers.push(() => interactiveFx.destroy());

  // 1.25 顶部居中轻量 Shadow DOM + Top Layer 通知栏（避开顶栏与底部输入框工具栏，支持堆叠与同组升级）
  const hostToast = new HostToastManager({
    isDark: () => resolveIsDark(CFG.themeMode),
    accentPreset: CFG.accentPreset,
    motionLevel: CFG.motionLevel || 'full',
    getComposerEl: () => findMainComposerAndEditor(null).composer
  });
  const showHostToast = (message: string) => hostToast.show(message);
  disposers.push(() => hostToast.destroy());

  let bypassModelHoldUntil = 0;

  // 1.28 原生「模型」选择弹框内嵌加宽版 Codex 思考等级拖动条（高对比节点 + 切档零自动关闭保活）
  const modelMenuEffort = new ModelMenuEffortIntegrator({
    isDark: () => resolveIsDark(CFG.themeMode),
    getThemeMode: () => CFG.themeMode,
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
      window.setTimeout(() => {
        if (!liveTrigger.isConnected || liveTrigger.getAttribute('aria-expanded') === 'true') return;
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
      window.setTimeout(() => pullTelemetry(true), 120);
    }
  });
  modelMenuEffort.start();
  disposers.push(() => modelMenuEffort.destroy());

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
      onWarmupAssistant: (req) => {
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
            reply: '宠物助理桥接暂未就绪，请稍后重试 ✦',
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
    if (!document.hidden) clearUnread();
  });
  disposers.push(() => {
    unreadCompletedCount = 0;
    syncWindowUnreadTitle();
  });

  // 1.5 全局非侵入可逆宿主 UI 国际化引擎（支持简/繁/英及外挂 JSON 语言包，关闭即 100% 还原）
  const domTranslator = new HostDomTranslator();
  if (CFG.customLocalePack) {
    registerLocalePack(CFG.customLocalePack);
  }
  if (CFG.localization?.enabled && CFG.localization.translateHostUi && CFG.localization.locale !== 'en') {
    const activePack = CFG.customLocalePack && CFG.customLocalePack.code.toLowerCase() === CFG.localization.locale.toLowerCase()
      ? CFG.customLocalePack
      : getLocalePack(CFG.localization.locale);
    domTranslator.apply(activePack);
  }
  window.__agyPrismLayer2GetI18nStats = () => domTranslator.getStats();
  disposers.push(() => {
    domTranslator.destroy();
    delete window.__agyPrismLayer2GetI18nStats;
  });

  const detectCurrentConversationState = (): {
    conversationId?: string;
    isNewChat: boolean;
    routeKey: string;
  } => {
    const urlMatch = location.pathname.match(/\/c\/([a-zA-Z0-9_-]{8,})/);
    const urlCid = urlMatch?.[1];
    const trigger = document.querySelector<HTMLElement>(
      '[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="选择模型"], button[aria-label^="選擇模型"]'
    );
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
      previousRunning: includeEndEdge ? lastObservedRunning : false,
      pendingEndTransition: pendingValid
    });
    return { convState, resolved };
  };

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
            ? `任务已暂停（${tp.completedSteps}/${tp.totalSteps}）`
            : '任务已暂停'
          : resolved.isRunning && !isRunningTaskPhase(tp.phase)
            ? tp.headline && tp.headline !== '本轮响应已完成'
              ? tp.headline
              : '模型思考与推演中'
            : tp.headline
    };
  };

  const resetSessionTelemetryImmediately = () => {
    if (telemetry) {
      telemetry = { ...telemetry, conversationId: null, runState: null, session: null, taskProgress: null };
    }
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
    if (typeof window.__agyPrismLayer2Bridge === 'function') {
      try {
        const st = detectCurrentConversationState();
        if (st.routeKey !== lastTrackedConversationId) {
          lastTrackedConversationId = st.routeKey;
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
    if (openPopoverHost) {
      openPopoverHost.remove();
      openPopoverHost = null;
    }
  };

  let ignoreInternalEscapeForMlab = false;
  let stopNativeMenuGuard: (() => void) | null = null;
  let modelHoldGuardRef: ModelHoldGuard | null = null;
  let holdHintCtrlRef: ModelHoldHintController | null = null;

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
  };

  const closeCtxMenu = () => {
    if (openMenuHost) {
      openMenuHost.remove();
      openMenuHost = null;
    }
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

    const renderPop = () => {
      if (!openPopoverKind) return;
      const isDark = resolveIsDark(CFG.themeMode);
      const s = telemetry?.session ?? null;
      const modelLabel =
        (s?.modelName && s.modelName !== 'Unknown' ? s.modelName : '') ||
        (openPopoverTrigger?.textContent || '').replace(/∨/g, '').trim() ||
        '当前模型';

      const composerBox = anchorHostEl.closest<HTMLElement>(
        '.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'
      );
      const boxRect = composerBox ? composerBox.getBoundingClientRect() : anchorHostEl.getBoundingClientRect();
      const panelW = Math.min(getPopoverWidth(openPopoverKind), window.innerWidth - 24);

      // 三个独立弹框统一等宽、等高且水平统一对齐对话框居中，切换时外框尺寸与位置零跳动，高度足以容纳全部内容且零外层上下滚动条
      const desiredLeft = boxRect.left + (boxRect.width - panelW) * 0.5;
      const left = Math.max(12, Math.min(window.innerWidth - panelW - 12, desiredLeft));
      const bottom = Math.max(12, window.innerHeight - boxRect.top + 10);
      const maxAvailH = Math.max(320, Math.min(window.innerHeight - 24, boxRect.top - 14));
      const panelH = Math.min(UNIFIED_POPOVER_HEIGHT, maxAvailH);

      const bodyHtml = renderPopoverBodyHtml({
        kind: openPopoverKind,
        isDark,
        themeMode: CFG.themeMode,
        session: s,
        taskProgress: getEffectiveTaskProgressForUi(),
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

      popoverViz?.destroy();
      popoverViz = null;

      shadow.innerHTML = `
        <style>${buildStandalonePopoverCss(isDark, openPopoverKind, CFG.themeMode)}</style>
        <section class="cv-panel" data-pop-kind="${openPopoverKind}" style="left:${left}px;bottom:${bottom}px;height:${panelH}px;" role="dialog">
          <div class="cv-body">${bodyHtml}</div>
        </section>
      `;

      // 四弹框顶栏无缝直切
      for (const sw of shadow.querySelectorAll<HTMLButtonElement>('[data-pop-switch]')) {
        sw.addEventListener('click', () => {
          const targetKind = sw.dataset.popSwitch as PopKind | undefined;
          if (!targetKind || targetKind === openPopoverKind) return;
          openPopoverKind = targetKind;
          renderPop();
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
            if (hoveredEl !== best) {
              hoveredEl?.classList.remove('is-hovered');
              hoveredEl = best;
              hoveredEl.classList.add('is-hovered');
            }
            const ptX = Number(best.dataset.ptX || '0');
            const ptY = Number(best.dataset.ptY || '20');
            if (cross) {
              cross.setAttribute('x1', ptX.toFixed(1));
              cross.setAttribute('x2', ptX.toFixed(1));
              cross.style.display = '';
            }
            const tipLeftPx = Math.max(82, Math.min(rect.width - 82, (ptX / vbW) * rect.width));
            const tipTopPx = Math.max(30, (ptY / vbH) * rect.height - 6);
            tip.innerHTML = `<div>第 <strong>#${best.dataset.ptIdx}</strong> 轮 ${best.dataset.ptClock || ''} · <strong>${best.dataset.ptTps} tok/s</strong></div><div>首字 ${best.dataset.ptTtft} · 耗时 ${best.dataset.ptDur} · 输出 ${best.dataset.ptOut}</div>`;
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
            if (hoveredEl !== best) {
              hoveredEl?.classList.remove('is-hovered');
              hoveredEl = best;
              hoveredEl.classList.add('is-hovered');
            }
            const ptX = Number(best.dataset.ptX || '0');
            const ptY = Number(best.dataset.ptY || '20');
            if (ctxCross) {
              ctxCross.setAttribute('x1', ptX.toFixed(1));
              ctxCross.setAttribute('x2', ptX.toFixed(1));
              ctxCross.style.display = '';
            }
            const tipLeftPx = Math.max(88, Math.min(rect.width - 88, (ptX / vbW) * rect.width));
            const tipTopPx = Math.max(30, (ptY / vbH) * rect.height - 6);
            const pctPart = Number(best.dataset.ptPct || '0') > 0 ? ` (${best.dataset.ptPct}%)` : '';
            const deltaLabel =
              best.dataset.ptDrop === '1'
                ? `压缩释放 ${best.dataset.ptDelta}`
                : `本轮变化 ${best.dataset.ptDelta}`;
            const tpsPart = best.dataset.ptTps ? ` · ${best.dataset.ptTps}` : '';
            ctxTip.innerHTML = `<div>第 <strong>#${best.dataset.ptIdx}</strong> 轮 ${best.dataset.ptClock || ''} · <strong>${best.dataset.ptUsed}</strong>${pctPart}</div><div>${deltaLabel}${tpsPart}</div>`;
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
            animated: CFG.vialAnimation
          });
        }
      }

      // 通用微按钮
      shadow.querySelector('[data-act="refresh"]')?.addEventListener('click', () => pullTelemetry(true));
      shadow.querySelector('[data-act="close"]')?.addEventListener('click', () => closePopover());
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

      // 上下文弹框：7 种可视化样式自由切换
      for (const vb of shadow.querySelectorAll<HTMLButtonElement>('[data-viz]')) {
        vb.addEventListener('click', () => {
          const next = vb.dataset.viz as ContextVizStyle | undefined;
          if (!next || next === vizStyle) return;
          vizStyle = next;
          writePref(LS_VIZ_KEY, next);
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
    };

    refreshOpenPopover = renderPop;
    renderPop();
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

    const isDark = resolveIsDark(CFG.themeMode);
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
    modelHoldGuardRef?.markModelLabOpened(performance.now());
    // 弹出后短窗口内持续守护：绝不允许宿主异步事件把原生模型选择弹框顶出
    armNativeMenuGuard(triggerEl);

    activeMlabWidget = new ModelLabWidget(mount, {
      onModelPicked: (modelLabel, heat, _symbol, modelId) => {
        const res = applyHostModelSwitch(triggerEl, {
          targetLabel: modelLabel,
          targetModelId: modelId,
          targetEffort: heat
        });
        if (res.ok) {
          window.setTimeout(() => pullTelemetry(true), 160);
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
          const qi = o.quotaInfo as { remainingFraction?: number } | undefined;
          const pct =
            typeof qi?.remainingFraction === 'number'
              ? Number((Math.max(0, Math.min(1, qi.remainingFraction)) * 100).toFixed(1))
              : null;
          return {
            label: String(o.label || ''),
            modelId: o.modelId ? String(o.modelId) : undefined,
            tagTitle: o.tagTitle ? String(o.tagTitle) : undefined,
            remainingPercent: pct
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
    const isDark = resolveIsDark(CFG.themeMode);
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
      <div class="hold-frame" role="progressbar" aria-label="长按蓄能开启元素实验台" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-motion="${motionAttr}">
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
    const inner = barHost.shadowRoot?.querySelector<HTMLElement>('.bar');
    if (!inner) return;
    const w =
      typeof knownWidth === 'number' && knownWidth > 0
        ? knownWidth
        : composerEl?.getBoundingClientRect().width || window.innerWidth;
    const nextDensity = w < 420 ? 'minimal' : w < 520 ? 'compact' : 'full';
    if (inner.dataset.density !== nextDensity) {
      inner.dataset.density = nextDensity;
    }
  };

  const updateInlineMonitorVisual = (barHost: HTMLElement) => {
    const root = barHost.shadowRoot;
    if (!root) return;
    const isDark = resolveIsDark(CFG.themeMode);
    const s = telemetry?.session;
    const hasCtx = Boolean(s && s.contextMaxTokens > 0);
    const pct = s?.contextUsagePercent ?? 0;
    const used = s?.contextUsedTokens ?? 0;
    const max = s?.contextMaxTokens ?? 0;
    const tps = s?.streamingTps ?? null;

    const r = 6.5;
    const circ = 2 * Math.PI * r;

    // 单元 1：上下文圆环
    const ctxBtn = root.querySelector<HTMLElement>('.unit-ctx');
    const ctxFg = root.querySelector<SVGCircleElement>('.ctx-ring-fg');
    const ctxVal = root.querySelector<HTMLElement>('.ctx-val');
    if (ctxFg) {
      if (!hasCtx) {
        ctxFg.setAttribute('stroke-dasharray', '3.4 3.41');
        ctxFg.setAttribute('stroke-dashoffset', '0');
        ctxFg.setAttribute('stroke', isDark ? '#d4d4d8' : '#64748b');
      } else {
        const frac = Math.max(0.02, Math.min(1, pct / 100));
        const col = resolveContextTone(pct).mid;
        ctxFg.setAttribute('stroke-dasharray', circ.toFixed(2));
        ctxFg.setAttribute('stroke-dashoffset', (circ * (1 - frac)).toFixed(2));
        ctxFg.setAttribute('stroke', col);
      }
    }
    if (ctxVal) {
      ctxVal.textContent = s?.compactingInProgress
        ? '压缩中'
        : hasCtx
          ? `${Math.round(pct)}%`
          : '0%';
    }
    if (ctxBtn) {
      const estTag = s?.contextEstimatedAfterCompaction
        ? `（压缩后实时估算，已释放 ~${fmtNum(s.lastCompactionFreedTokens ?? 0)}，下轮对话自动校准）`
        : s?.compactingInProgress
          ? '（正在执行原生上下文压缩…）'
          : '';
      ctxBtn.title = hasCtx
        ? `当前上下文：${pct}%（${fmtNum(used)} / ${fmtNum(max)}）${estTag} · 缓存命中 ${s?.cacheHitRate ?? 0}% · 点击展开上下文监控`
        : '新会话上下文 0% · 发送首条消息后实时统计';
    }

    // 单元 2：输出速度
    const speedBtn = root.querySelector<HTMLElement>('.unit-speed');
    const speedVal = root.querySelector<HTMLElement>('.speed-val');
    if (speedVal) speedVal.textContent = tps !== null ? `${tps} tok/s` : '-- tok/s';
    if (speedBtn) {
      speedBtn.title =
        tps !== null
          ? `输出速度：${tps} tok/s${s?.peakTps ? `（峰值 ${s.peakTps} tok/s）` : ''}${s?.avgTtftMs ? ` · 首字 ${s.avgTtftMs}ms` : ''} · 点击查看趋势图`
          : '等待流式输出以统计速度 · 点击查看速度面板';
    }

    // 单元 3：本次会话总计
    const tokBtn = root.querySelector<HTMLElement>('.unit-tokens');
    const tokVal = root.querySelector<HTMLElement>('.tokens-val');
    const sessionTokens = s ? s.totalInputTokens + s.totalCacheReadTokens + s.totalOutputTokens : 0;
    if (tokVal) tokVal.textContent = sessionTokens > 0 ? fmtNum(sessionTokens) : '0';
    if (tokBtn) {
      tokBtn.title =
        s && sessionTokens > 0
          ? `本次会话总计：${fmtNum(sessionTokens)}（估 ${fmtCost(s.estimatedCostUsd)}）· 点击查看当前会话时段热力图与请求明细`
          : '点击查看当前会话用量热力图与请求明细';
    }
    // 单元 4：实时任务进度胶囊（与权威宿主/服务端执行态严格一致，支持运行/暂停/完成/异常四态区分）
    const taskBtn = root.querySelector<HTMLElement>('.unit-task');
    const taskVal = root.querySelector<HTMLElement>('.task-val');
    const tp = telemetry?.taskProgress ?? null;
    if (taskBtn) {
      taskBtn.style.display = CFG.flags.taskProgress === false ? 'none' : '';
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
          taskVal.textContent = '待命';
        } else if (isPaused) {
          taskVal.textContent = tp && tp.totalSteps > 0 ? `已暂停 ${tp.completedSteps}/${tp.totalSteps}` : '已暂停';
        } else if (tp && tp.totalSteps > 0) {
          taskVal.textContent = isRun ? `${tp.completedSteps}/${tp.totalSteps} · ${mmss}` : `${tp.completedSteps}/${tp.totalSteps}`;
        } else if (isRun) {
          taskVal.textContent = tp
            ? `${tp.toolCallCount > 0 ? `${tp.toolCallCount}步` : '思考'} · ${mmss}`
            : '执行中';
        } else if (isErr) {
          taskVal.textContent = '异常';
        } else {
          taskVal.textContent = tp && tp.toolCallCount > 0 ? `完成 ${tp.toolCallCount}步` : '已完成';
        }
      }
      taskBtn.title = tp
        ? `任务进度：${isPaused ? (tp.totalSteps > 0 ? `任务已暂停（${tp.completedSteps}/${tp.totalSteps}）` : '任务已暂停') : tp.headline}${tp.subline ? `（${tp.subline}）` : ''} · 点击查看完整清单与步骤时间轴`
        : isRun
          ? '任务正在执行中 · 点击查看任务进度与步骤时间轴'
          : '点击查看当前对话任务进度与步骤时间轴';
    }
  };

  const syncLongCodeBlocks = () => {
    if (!CFG.flags.codeFold) return;
    for (const pre of document.querySelectorAll<HTMLElement>('[data-testid="agent-response"] pre')) {
      if (pre.dataset.agyFoldBound === '1') continue;
      const lines = (pre.textContent || '').split('\n').length;
      if (lines < 36) continue;
      pre.dataset.agyFoldBound = '1';
      const header = pre.previousElementSibling as HTMLElement | null;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'agy-prism-code-fold-btn';
      btn.textContent = `折叠 (${lines}行)`;
      btn.addEventListener('click', () => {
        const folded = pre.classList.toggle('agy-prism-code-folded');
        btn.textContent = folded ? `展开 (${lines}行)` : `折叠 (${lines}行)`;
      });
      if (header && header.tagName !== 'PRE' && header.clientHeight > 0 && header.clientHeight < 48) {
        header.appendChild(btn);
      } else {
        pre.parentElement?.insertBefore(btn, pre);
      }
    }
  };

  const syncComposerAnchors = () => {
    const triggers = document.querySelectorAll<HTMLElement>(
      '[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="选择模型"], button[aria-label^="選擇模型"]'
    );
    const isDark = resolveIsDark(CFG.themeMode);
    let primaryComposer: HTMLElement | null = null;

    // 实时监测会话切换或新建空白对话：一旦变化立刻清零并重新拉取
    const convState = detectCurrentConversationState();
    if (lastTrackedConversationId && convState.routeKey !== lastTrackedConversationId) {
      lastTrackedConversationId = convState.routeKey;
      resetSessionTelemetryImmediately();
      pullTelemetry(false);
    } else if (!lastTrackedConversationId) {
      lastTrackedConversationId = convState.routeKey;
    }

    for (const trigger of triggers) {
      if (trigger.closest('[data-testid="subagent-tab-conversation"]')) continue;
      const trRect = trigger.getBoundingClientRect();
      if (trRect.width === 0 && trRect.height === 0) continue;

      const composer = trigger.closest<HTMLElement>('.surface-composer-card, [data-testid="agent-input-box"]');
      if (composer && !primaryComposer) primaryComposer = composer;

      if (!CFG.flags.vial) continue;
      const found = findHorizontalAnchor(trigger);
      if (!found) continue;
      const { container, anchorNode } = found;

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
            <button type="button" class="unit unit-ctx" aria-label="当前会话上下文占用" aria-expanded="false">
              <svg class="ring-svg" viewBox="0 0 18 18" aria-hidden="true">
                <circle class="tr" cx="9" cy="9" r="6.5"/>
                <circle class="fg ctx-ring-fg" cx="9" cy="9" r="6.5" transform="rotate(-90 9 9)"/>
              </svg>
              <span class="val-strong ctx-val">--%</span>
            </button>
            <button type="button" class="unit unit-speed" aria-label="模型输出速度" aria-expanded="false">
              <span class="ico" aria-hidden="true">
                <svg width="11.5" height="11.5" viewBox="0 0 16 16" fill="none">
                  <path d="M9.6 1.2L3.5 9.1h4.1L6.4 14.8l6.1-7.9H8.4l1.2-5.7z" fill="#f97316"/>
                  <path d="M9.1 2.2L4.7 8.4h3.2L7.1 13.4l3.6-5.1H7.9l1.2-6.1z" fill="#fbbf24" opacity="0.88"/>
                </svg>
              </span>
              <span class="val-soft speed-val">-- tok/s</span>
            </button>
            <button type="button" class="unit unit-tokens" aria-label="用量热力图与明细" aria-expanded="false">
              <span class="ico ico-purple" aria-hidden="true">
                <svg width="11.5" height="11.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                  <path d="M3.2 13V9.2M8 13V3.8M12.8 13V6.8"/>
                </svg>
              </span>
              <span class="val-soft tokens-val">--</span>
            </button>
            <button type="button" class="unit unit-task" aria-label="实时任务进度" aria-expanded="false">
              <span class="task-dot" aria-hidden="true"></span>
              <span class="val-soft task-val">待命</span>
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
            }, 110);
          });
          ro.observe(composer);
          disposers.push(() => {
            if (anchorDebounce !== null) window.clearTimeout(anchorDebounce);
            ro.disconnect();
          });
        }
      }
      applyBarDensity(barHost, composer);
      updateInlineMonitorVisual(barHost);
    }

    mascotStage?.syncAnchor(primaryComposer);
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
      primaryComposer?.querySelector<HTMLElement>('[data-testid="model-selector-trigger"]') || null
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
      showHostToast(`新建对话已应用默认模型：${res.appliedLabel}`);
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

    const MODEL_TRIGGER_SELECTOR =
      '[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="选择模型"], button[aria-label^="選擇模型"]';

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
      return btn;
    };

    const holdHintCtrl = new ModelHoldHintController({
      isEnabled: () => Boolean(CFG.flags.effortSlider),
      isDark: () => resolveIsDark(CFG.themeMode),
      getLocale: () => CFG.localization?.locale || 'zh-CN',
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
        holdHintCtrl.dismissTransientHint();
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
        if (holdGuard.isTriggeredHeld() || (Boolean(openMlabHost) && Boolean(findModelTrigger(ev)))) {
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

  // 监听宿主深浅色 class 与系统 prefers-color-scheme 切换（在 host 跟随模式下实时同步样式与宠物舞台）
  if (CFG.themeMode === 'host') {
    let lastDark = resolveIsDark(CFG.themeMode);
    const syncHostDarkTheme = () => {
      const nextDark = resolveIsDark(CFG.themeMode);
      if (nextDark === lastDark) return;
      lastDark = nextDark;
      styleEl.textContent = buildHostSafeCss(nextDark, CFG.flags.theme, CFG.themeMode, CFG.accentPreset);
      for (const bar of document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`)) {
        const s = bar.shadowRoot?.querySelector('style');
        if (s) s.textContent = buildInlineBarShadowCss(nextDark);
      }
      hostToast.refreshTheme(nextDark);
      mascotStage?.updateOptions({ isDark: nextDark });
      if (openPopoverHost && refreshOpenPopover) refreshOpenPopover();
    };
    const themeObs = new MutationObserver(syncHostDarkTheme);
    if (document.body) themeObs.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });
    const schemeMql = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    schemeMql?.addEventListener?.('change', syncHostDarkTheme);
    disposers.push(() => {
      themeObs.disconnect();
      schemeMql?.removeEventListener?.('change', syncHostDarkTheme);
    });
  }

  // 5. Shadow DOM 隔离的「对话列表 + 对话内容」双区右键增强菜单
  let ctxMenuCtrl: PrismContextMenuController | null = null;
  if (CFG.flags.contextMenuBtw) {
    const postBridge = (payload: Record<string, unknown>) => {
      if (typeof window.__agyPrismLayer2Bridge === 'function') {
        window.__agyPrismLayer2Bridge(JSON.stringify({ docGen: CFG.docGen, ...payload }));
      }
    };
    ctxMenuCtrl = new PrismContextMenuController({
      isDark: () => resolveIsDark(CFG.themeMode),
      installedApps: CFG.installedApps ?? [],
      onFillComposer: (text, mode = 'append') => {
        const { editor } = findMainComposerAndEditor(null);
        if (!editor) {
          showHostToast('未定位到主对话输入框');
          return false;
        }
        void insertTextIntoLexicalEditor(editor, text, mode).then((r) => {
          if (r.skippedForDraft) {
            showHostToast('输入框已有草稿，为防覆盖未替换');
          }
        });
        return true;
      },
      onTriggerCompact: () => {
        void triggerSafeCompact(null).then((res) => {
          showHostToast(res.message);
          if (res.ok) beginCompactRefreshWatch();
        });
      },
      onSessionAction: (payload) => postBridge({ type: 'session_action', ...payload }),
      onAutoTitleAction: (payload) => postBridge({ type: 'auto_title_action', ...payload }),
      onFileAction: (payload) => postBridge({ type: 'open_local_file', ...payload }),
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
    if (action.type === 'compact') {
      const res = await triggerSafeCompact(null, {
        dryRun: Boolean(action.dryRun)
      });
      if (!action.dryRun) {
        showHostToast(res.message);
        if (res.ok) beginCompactRefreshWatch();
      }
      return res;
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
      if (CFG.flags.mascot && typeof window.__agyPrismLayer2Bridge === 'function') {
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

    if (resolved.isRunning || resolved.didJustComplete || resolved.didJustError || resolved.didJustPause) {
      pendingEndTransition = null;
    } else if (pendingEndTransition && Date.now() - pendingEndTransition.atMs > 6000) {
      pendingEndTransition = null;
    }

    if (resolved.didJustComplete) {
      if (CFG.flags.unreadBadge && (document.hidden || !document.hasFocus())) {
        unreadCompletedCount++;
        syncWindowUnreadTitle();
      }
      mascotStage?.setMood('celebrate', '任务大功告成 ✦');
      interactiveFx.setHorizonState('success');
    } else if (resolved.isRunning) {
      const stepTag = tp && tp.totalSteps > 0 ? `${tp.completedSteps}/${tp.totalSteps} ` : '';
      if (resolved.phase === 'waiting_subagent') {
        mascotStage?.setMood('waiting_subagent', `${stepTag}等子代理回报`);
      } else if (resolved.phase === 'running_tool') {
        const toolLabel = tp?.recentTimeline?.[0]?.label || tp?.headline || '执行工具中';
        mascotStage?.setMood('running_tool', `${stepTag}${toolLabel}`);
      } else {
        mascotStage?.setMood('thinking', `${stepTag}${tp?.headline || '思考推演中…'}`);
      }
      interactiveFx.setHorizonState('working');
    } else if (resolved.phase === 'error') {
      mascotStage?.setMood('error', '任务遇到异常');
      // 仅在真实“运行中 -> 异常”边沿点亮一次红光余晖，空闲轮询绝不反复重燃
      interactiveFx.setHorizonState(resolved.didJustError ? 'error' : 'idle');
    } else if (resolved.phase === 'paused') {
      const pausedNote = tp && tp.totalSteps > 0 ? `已暂停 ${tp.completedSteps}/${tp.totalSteps}` : '';
      mascotStage?.setMood('idle', pausedNote);
      interactiveFx.setHorizonState('idle');
    } else {
      const lowTh = CFG.lowThresholdPercent ?? 20;
      const minPoolPct = (telemetry?.groups ?? []).reduce((mn, g) => {
        const p = g.primaryBucket?.remainingPercent;
        return typeof p === 'number' && p < mn ? p : mn;
      }, 100);
      const ctxPct = telemetry?.session?.contextUsagePercent ?? 0;
      let nextMood: MascotMoodState = 'idle';
      let note = '';
      if (minPoolPct <= lowTh) {
        nextMood = 'low_quota';
        note = `⚡ 额度仅剩 ${Math.round(minPoolPct)}%`;
      } else if (ctxPct >= 80) {
        nextMood = 'high_ctx';
        note = `🧪 上下文 ${Math.round(ctxPct)}% 建议压缩`;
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
      contextUsagePercent: telemetry?.session?.contextUsagePercent ?? 0,
      cacheHitRate: telemetry?.session?.cacheHitRate ?? 0,
      generationCount: telemetry?.session?.generationCount ?? 0,
      isNewChat: !telemetry?.session && convState.isNewChat
    });
    lastObservedRunning = resolved.isRunning;
    lastEffectivePhase = resolved.phase;
  };

  // 接收只读遥测：驱动统计栏 4 单元 + 4 弹框 + 光学宠物细粒度共情状态机 + 后台完成未读提醒
  window.__agyPrismLayer2PushTelemetry = (payload: Layer2TelemetryPayload) => {
    const convState = detectCurrentConversationState();
    const payloadCid =
      payload.conversationId ?? payload.session?.conversationId ?? payload.taskProgress?.conversationId ?? null;
    const isStaleConvPayload =
      (convState.isNewChat && Boolean(payloadCid)) ||
      Boolean(convState.conversationId && payloadCid && convState.conversationId !== payloadCid);

    if (isStaleConvPayload && telemetry) {
      // 仅更新全局配额信息，忽略切会话后迟到的旧会话遥测
      telemetry = {
        ...telemetry,
        fetchedAtMs: payload.fetchedAtMs,
        quotaState: payload.quotaState,
        groups: payload.groups,
        models: payload.models
      };
    } else if (!isStaleConvPayload) {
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
            `上下文压缩完成：${fmtNum(before)} → ${fmtNum(after)}（${s.contextUsagePercent}%，释放 ${fmtNum(freed)}）`
          );
        } else {
          showHostToast(`上下文压缩完成，当前占用 ${s.contextUsagePercent}%（${fmtNum(after)}）`);
        }
      }
    }

    syncExecutionVisualState('telemetry');

    for (const bar of document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`)) {
      updateInlineMonitorVisual(bar);
    }
    if (openPopoverHost && refreshOpenPopover) {
      refreshOpenPopover();
    }
    if (activeMlabWidget && payload.models) {
      activeMlabWidget.setModels(payload.models);
    }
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
        if (
          target.id?.startsWith('agy-prism-') ||
          target.closest?.('.monaco-editor, .view-lines, .cm-editor, .xterm, #agy-prism-l2-popover-host, #agy-prism-l2-mascot-host')
        ) {
          continue;
        }
      }
      relevant = true;
      break;
    }
    if (!relevant) return;
    syncScheduled = true;
    window.setTimeout(() => {
      syncScheduled = false;
      syncComposerAnchors();
    }, 260);
  });
  observer.observe(document.body, { childList: true, subtree: true });
  disposers.push(() => observer.disconnect());

  // 1 秒本地轻量跳秒 + 即时宿主执行态校准（启动/停止秒级响应，空闲零额外遥测）
  const tickTimer = window.setInterval(() => {
    mascotStage?.recheckAnchor();
    syncExecutionVisualState('tick');
    const tp = telemetry?.taskProgress;
    if (!lastObservedRunning) return;
    for (const bar of document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`)) {
      updateInlineMonitorVisual(bar);
    }
    if (openPopoverHost && openPopoverKind === 'task' && tp) {
      const el = openPopoverHost.shadowRoot?.querySelector<HTMLElement>('[data-task-elapsed-start]');
      const startMs = Number(el?.dataset.taskElapsedStart || '0');
      if (el && startMs > 0) {
        const sec = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
        el.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      }
    }
  }, 1000);
  disposers.push(() => window.clearInterval(tickTimer));

  let fastPollCounter = 0;
  const pollTimer = window.setInterval(() => {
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

  let winResizeTimer: number | null = null;
  addListener(window, 'resize', () => {
    interactiveFx.pauseForLayoutShift(460);
    if (winResizeTimer !== null) window.clearTimeout(winResizeTimer);
    winResizeTimer = window.setTimeout(() => {
      winResizeTimer = null;
      const { composer } = findMainComposerAndEditor(null);
      mascotStage?.syncAnchor(composer);
      hostToast.syncPosition();
    }, 140);
  });
  disposers.push(() => {
    if (winResizeTimer !== null) window.clearTimeout(winResizeTimer);
  });

  syncComposerAnchors();
  window.setTimeout(() => pullTelemetry(false), 120);

  window.__agyPrismLayer2Cleanup = (expectedDocGen?: string) => {
    // 防止热重载期间旧 WebSocket 迟到的清理指令误杀新版实例
    if (expectedDocGen && expectedDocGen !== CFG.docGen) return;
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
}

bootstrapLayer2();
