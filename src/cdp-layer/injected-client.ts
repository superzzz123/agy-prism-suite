// Layer 2 净室宿主页内运行客户端（100% Shadow DOM 物理隔离，零 GPL 源码、零布局重叠）
// 能力：
// 1. 安全克制的光学棱镜宿主配色（绝不注入 backdrop-filter/position/transform 劫持，绝不破坏宿主原生菜单定位）
// 2. 对话框模型选择正右侧独立 Shadow DOM 扁平 3 单元：上下文环（≥80% 自动显现压缩按钮）+ 吐字速度 + 本次会话总计
// 3. 三个完全独立、无标题栏的专属弹框（点击哪个弹出哪个）：
//    - 上下文弹框：7 种可自由切换可视化（试管/水晶球/晶格/仪表弧/棱镜柱/双环/沙漏）+ ≥80% 一键安全压缩
//    - 速度弹框：默认平滑趋势折线图（可切换柱状图）+ 逐轮性能明细
//    - 用量弹框：53 周三维度热力图 + 3 格筛选卡 + 11 列详细请求表 + 本会话拆解
// 4. 长按模型名称（340ms）或点 ✦ 弹出 Shadow DOM 隔离的 118 格 Model Lab 元素周期表
// 5. Shadow DOM 隔离的右键 /btw 与快捷斜杠菜单

import {
  CONTEXT_VIZ_SPECS,
  ContextVisualController,
  type ContextVizStyle
} from '../app-ui/context-visuals.js';
import { resolveContextTone } from '../app-ui/flask-vial.js';
import { ModelLabWidget, type HostModelChoice } from '../app-ui/model-lab.js';
import { HEAT_SPECS, type HeatLevel } from '../shared/elements-catalog.js';
import type {
  ModelQuotaItem,
  PluginSettings,
  QuotaGroupItem,
  SessionMetrics,
  TaskProgressSnapshot
} from '../shared/types.js';
import { getLocalePack, registerLocalePack } from '../i18n/registry.js';
import type { LocalePack } from '../i18n/types.js';
import { PrismContextMenuController, type InstalledAppSummary } from './context-menus.js';
import { HostDomTranslator, type DomI18nStats } from './dom-i18n.js';
import { buildFullHostThemeCss, PrismInteractiveFx, resolveAccentPalette, syncHostBodyThemeClass } from './prism-fx.js';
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
    }) =>
      | Promise<{ ok: boolean; message: string; typeaheadFound?: boolean; sendBtnReady?: boolean } | void>
      | { ok: boolean; message: string }
      | void;
    __agyPrismLayer2Cleanup?: () => void;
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
  setCurrentByLabel?: (label: string) => void;
}

const STYLE_ID = 'agy-prism-l2-style';
const INLINE_BAR_ATTR = 'data-agy-prism-inline-monitor';
const LONGPRESS_BOUND_ATTR = 'data-agy-prism-lp-bound';
const POPOVER_HOST_ID = 'agy-prism-l2-popover-host';
const MLAB_HOST_ID = 'agy-prism-l2-mlab-host';
const HOLD_HOST_ID = 'agy-prism-l2-hold-host';
const MENU_HOST_ID = 'agy-prism-l2-ctxmenu-host';
const AURORA_LAYER_ID = 'agy-prism-l2-aurora-layer';
const MASCOT_HOST_ID = 'agy-prism-l2-mascot-host';

const LS_VIZ_KEY = 'agy-prism-ctx-viz-style-v2';
const LS_SPEED_CHART_KEY = 'agy-prism-speed-chart-mode';
const LS_HM_METRIC_KEY = 'agy-prism-heatmap-metric';

const LEGACY_IDS = [
  STYLE_ID,
  POPOVER_HOST_ID,
  MLAB_HOST_ID,
  HOLD_HOST_ID,
  MENU_HOST_ID,
  AURORA_LAYER_ID,
  MASCOT_HOST_ID,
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
  if (mode === 'obsidian' || mode === 'pine' || mode === 'aurora') return true;
  if (mode === 'crystal') return false;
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
      if (!setSelected && typeof val.setSelectedModel === 'function') {
        setSelected = (val.setSelectedModel as HostModelContext['setSelected'])?.bind(val);
      }
      if (!setSelected && typeof val.unwrappedSetSelectedModel === 'function') {
        setSelected = (val.unwrappedSetSelectedModel as HostModelContext['setSelected'])?.bind(val);
      }
      if (!setByLabel && typeof val.setModelConfigByLabelForConversation === 'function') {
        setByLabel = (val.setModelConfigByLabelForConversation as HostModelContext['setByLabel'])?.bind(val);
      }
      if (!setCurrentByLabel && typeof val.setCurrentModelConfigByLabel === 'function') {
        setCurrentByLabel = (val.setCurrentModelConfigByLabel as HostModelContext['setCurrentByLabel'])?.bind(val);
      }
    }

    if (modelOptions.length > 0 && (setSelected || setByLabel || setCurrentByLabel)) {
      break;
    }
    cur = (cur.return as Record<string, unknown> | null) ?? null;
  }

  if (modelOptions.length === 0 && !setByLabel && !setSelected && !setCurrentByLabel) return null;
  return { modelOptions, selectedModel, conversationId, setByLabel, setSelected, setCurrentByLabel };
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
  options: { targetLabel?: string; targetModelId?: string; targetEffort: HeatLevel }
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
    // Antigravity 宿主真实 setter 为 setSelectedModel(optionObj)
    if (ctx.setSelected) {
      ctx.setSelected(best);
      return { ok: true, appliedLabel: best.label };
    }
    if (ctx.setByLabel) {
      ctx.setByLabel(best.label, ctx.conversationId, false);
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

/** 定位主对话 Lexical 编辑器（严格排除侧边追问面板 / 子代理面板） */
function findMainComposerAndEditor(scopeEl: HTMLElement | null): { composer: HTMLElement | null; editor: HTMLElement | null } {
  const isSidePanel = (el: HTMLElement | null): boolean =>
    Boolean(el?.closest('[data-testid="side-question-panel"], [data-side-panel-focus-scope="true"], [data-testid="subagent-tab-conversation"]'));

  const scopeComposer = scopeEl?.closest<HTMLElement>('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]') || null;
  const composers = Array.from(
    document.querySelectorAll<HTMLElement>('.surface-composer-card, [data-testid="agent-input-box"]')
  ).filter((el) => !isSidePanel(el));

  const composer = (scopeComposer && !isSidePanel(scopeComposer) ? scopeComposer : null) || composers[0] || null;
  const editorSelectors = [
    '[data-lexical-editor="true"][contenteditable="true"]',
    '[data-lexical-editor="true"]',
    '[contenteditable="true"][role="combobox"]',
    '[contenteditable="true"][role="textbox"]',
    '[contenteditable="true"]'
  ].join(', ');

  const editor =
    composer?.querySelector<HTMLElement>(editorSelectors) ||
    Array.from(document.querySelectorAll<HTMLElement>(editorSelectors)).find((el) => !isSidePanel(el)) ||
    null;

  return { composer, editor };
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** 稳健向 Antigravity Lexical 编辑器异步写入文本（Lexical 更新 DOM 为异步，每步等待确认绝不重复叠写！） */
async function insertTextIntoLexicalEditor(
  editor: HTMLElement,
  text: string,
  mode: 'append' | 'replace_if_empty' = 'append'
): Promise<{ ok: boolean; skippedForDraft?: boolean }> {
  const existing = (editor.textContent || '').replace(/\u200b/g, '').trim();
  const needle = text.trim();
  if (mode === 'replace_if_empty' && existing.length > 0 && existing !== needle) {
    return { ok: false, skippedForDraft: true };
  }
  if (mode === 'replace_if_empty' && existing === needle) {
    return { ok: true };
  }

  editor.focus();
  try {
    const sel = window.getSelection();
    if (sel) {
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  } catch {
    // 忽略选区初始化异常
  }

  const beforeLen = existing.length;
  const verifyWritten = () => {
    const nowText = (editor.textContent || '').replace(/\u200b/g, '').trim();
    return nowText.includes(needle) && (mode === 'replace_if_empty' || nowText.length >= beforeLen + needle.length);
  };

  // 路径 1：document.execCommand('insertText')（Lexical 同步/微任务接管最干净，且会触发 Typeahead 斜杠菜单）
  try {
    document.execCommand('insertText', false, text);
    await waitMs(65);
    if (verifyWritten()) return { ok: true };
  } catch {
    // 继续下一回退
  }

  // 路径 2：模拟 DataTransfer 粘贴事件
  try {
    if (typeof ClipboardEvent === 'function' && typeof DataTransfer === 'function') {
      const dt = new DataTransfer();
      dt.setData('text/plain', text);
      editor.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
      await waitMs(65);
      if (verifyWritten()) return { ok: true };
    }
  } catch {
    // 继续下一回退
  }

  // 路径 3：标准 beforeinput(insertText)
  try {
    editor.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, cancelable: true, data: text, inputType: 'insertText' }));
    await waitMs(65);
    if (verifyWritten()) return { ok: true };
  } catch {
    // 忽略
  }

  return { ok: verifyWritten() };
}

/**
 * 彻底修复的安全 /compact 触发器：
 * 100% 走真实 Lexical 异步输入校验 + 原生斜杠菜单项匹配 + 原生发送按钮解锁提交，
 * 绝不叠写重复文本、绝不覆盖用户未发送草稿、绝不触碰底层出站载荷。
 */
async function triggerSafeCompact(
  scopeEl: HTMLElement | null,
  options?: { dryRun?: boolean; onStatus?: (msg: string) => void }
): Promise<{ ok: boolean; message: string; typeaheadFound?: boolean; sendBtnReady?: boolean }> {
  const { composer, editor } = findMainComposerAndEditor(scopeEl);

  if (!editor) {
    navigator.clipboard?.writeText('/compact').catch(() => {});
    return { ok: false, message: '未定位到主对话输入框，已复制 /compact 到剪贴板' };
  }

  const existing = (editor.textContent || '').replace(/\u200b/g, '').trim();
  if (existing.length > 0 && existing !== '/compact') {
    navigator.clipboard?.writeText('/compact').catch(() => {});
    return { ok: false, message: '输入框已有草稿未覆盖，已复制 /compact' };
  }

  if (existing !== '/compact') {
    const wrote = await insertTextIntoLexicalEditor(editor, '/compact', 'replace_if_empty');
    if (!wrote.ok) {
      navigator.clipboard?.writeText('/compact').catch(() => {});
      return { ok: false, message: '编辑器未接受自动写入，已复制 /compact，请粘贴发送' };
    }
  }

  const findCompactOption = (): HTMLElement | null => {
    const optionsNodes = Array.from(
      document.querySelectorAll<HTMLElement>(
        '[id^="typeahead-item-"][role="option"], [role="option"], [role="menuitem"]'
      )
    );
    return (
      optionsNodes.find((el) => {
        if (el.getAttribute('aria-disabled') === 'true' || el.matches('[data-testid="menu-category-row"]')) return false;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        const labelEl = el.querySelector<HTMLElement>('[data-testid="menu-option-label"]');
        const raw = (labelEl?.textContent || el.textContent || '').trim().toLowerCase();
        return raw === 'compact' || raw === '/compact' || /^\s*\/?compact\b/.test(raw);
      }) || null
    );
  };

  const findEnabledSendBtn = (): HTMLButtonElement | null => {
    const btnSelectors = [
      'button[data-testid="send-button"]',
      'button[data-testid="input-send-button"]',
      '[data-testid="agent-input-box"] button[type="submit"]',
      'button[aria-label*="Send"]',
      'button[aria-label*="发送"]',
      'button[aria-label*="傳送"]'
    ].join(', ');
    const btns = Array.from((composer || document).querySelectorAll<HTMLButtonElement>(btnSelectors));
    return (
      btns.find((b) => {
        if (b.disabled || b.getAttribute('aria-disabled') === 'true') return false;
        const r = b.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      }) || null
    );
  };

  // dryRun 仅用于自测：验证单次写入精准为 '/compact'、检测斜杠菜单与发送按钮就绪，然后彻底清空复原绝不提交
  if (options?.dryRun) {
    await waitMs(200);
    const exactText = (editor.textContent || '').replace(/\u200b/g, '').trim();
    const typeaheadFound = Boolean(findCompactOption());
    const sendBtnReady = Boolean(findEnabledSendBtn());
    editor.focus();
    document.execCommand('selectAll', false);
    document.execCommand('delete', false);
    await waitMs(70);
    return {
      ok: exactText === '/compact',
      message: exactText === '/compact' ? 'dryRun 写入精确为 /compact 且已清空复原' : `dryRun 写入异常: ${exactText}`,
      typeaheadFound,
      sendBtnReady
    };
  }

  const dispatchEnter = (target: HTMLElement) => {
    const init: KeyboardEventInit = {
      key: 'Enter',
      code: 'Enter',
      keyCode: 13,
      which: 13,
      bubbles: true,
      cancelable: true
    };
    target.dispatchEvent(new KeyboardEvent('keydown', init));
    target.dispatchEvent(new KeyboardEvent('keypress', init));
    target.dispatchEvent(new KeyboardEvent('keyup', init));
  };

  // 1. 等待原生斜杠命令 Typeahead 出现并选中 compact 项（最长 ~600ms）
  let optionClicked = false;
  for (let i = 0; i < 8; i++) {
    await waitMs(75);
    const compactOption = findCompactOption();
    if (compactOption) {
      optionClicked = true;
      compactOption.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      compactOption.click();
      await waitMs(120);
      break;
    }
  }

  // 2. 等待原生发送按钮解锁并点击（若选择菜单项已自动提交则输入框会变空，立刻结束）
  for (let i = 0; i < 12; i++) {
    const curText = (editor.textContent || '').replace(/\u200b/g, '').trim();
    if (optionClicked && curText.length === 0) {
      options?.onStatus?.('已向当前对话发送 /compact 压缩指令');
      return { ok: true, message: '已触发 /compact 上下文压缩' };
    }
    const sendBtn = findEnabledSendBtn();
    if (sendBtn) {
      sendBtn.click();
      await waitMs(140);
      const afterText = (editor.textContent || '').replace(/\u200b/g, '').trim();
      if (afterText.includes('/compact')) {
        editor.focus();
        dispatchEnter(editor);
      }
      options?.onStatus?.('已向当前对话发送 /compact 压缩指令');
      return { ok: true, message: '已触发 /compact 上下文压缩' };
    }
    await waitMs(80);
  }

  // 3. 最终标准 Enter 兜底提交
  editor.focus();
  dispatchEnter(editor);
  options?.onStatus?.('已触发 /compact 压缩指令');
  return { ok: true, message: '已触发 /compact 上下文压缩' };
}

/**
 * 宿主页面轻量非破坏式美化样式 + 全 Antigravity 客户端 5 套主题语义变量换肤：
 * 严格禁止设置 position / transform / backdrop-filter / animation / z-index / overflow 到宿主父容器，
 * 绝不创建新 Containing Block，绝不覆盖 Floating UI / Radix 原生弹出菜单坐标。
 */
function buildHostSafeCss(
  _isDark: boolean,
  enableHostTheme: boolean,
  themeMode: PluginSettings['appearance']['theme'] = 'obsidian',
  accentPreset?: PluginSettings['appearance']['accentPreset']
): string {
  const accentRgb = resolveAccentPalette(accentPreset).rgb;
  const pressGlow = `
  [data-agy-prism-pressing="1"] {
    box-shadow: 0 0 0 2px rgba(${accentRgb}, 0.58), 0 0 14px rgba(56, 189, 248, 0.30) !important;
    border-radius: 10px !important;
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
  }`;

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
  const pillBg = isDark ? 'rgba(13, 16, 25, 0.96)' : 'rgba(255, 255, 255, 0.985)';
  const pillBorder = isDark ? 'rgba(139, 92, 246, 0.56)' : 'rgba(99, 102, 241, 0.48)';
  const fg = isDark ? '#f8fafc' : '#0f172a';
  const mut = isDark ? '#7dd3fc' : '#4f46e5';
  return `
    *, *::before, *::after { box-sizing: border-box; }
    @keyframes holdSpinOrbit {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    @keyframes holdShockwave {
      0% { transform: translate(-50%, -50%) scale(0.4); opacity: 0.95; }
      100% { transform: translate(-50%, -50%) scale(3.4); opacity: 0; }
    }
    .hold-frame {
      position: fixed;
      pointer-events: none;
      border-radius: 10px;
      overflow: hidden;
      box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.65), 0 0 22px rgba(56, 189, 248, 0.36);
      transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease, box-shadow 180ms ease;
    }
    .hold-frame.is-hot {
      box-shadow: 0 0 0 2.5px rgba(236, 72, 153, 0.82), 0 0 32px rgba(139, 92, 246, 0.62);
    }
    .hold-frame.is-burst {
      transform: scale(1.16);
      opacity: 0;
      box-shadow: 0 0 0 3.5px rgba(56, 189, 248, 0.95), 0 0 40px rgba(168, 85, 247, 0.85);
    }
    .hold-bar-track {
      position: absolute;
      left: 0; right: 0; bottom: 0; height: 4.5px;
      background: ${isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.10)'};
    }
    .hold-bar-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #38bdf8, #8b5cf6, #ec4899);
      box-shadow: 0 0 12px rgba(139, 92, 246, 0.85);
    }
    .hold-pill {
      position: fixed;
      pointer-events: none;
      display: inline-flex;
      flex-direction: column;
      gap: 5px;
      min-width: 158px;
      padding: 7px 12px 7px 9px;
      border-radius: 13px;
      background: ${pillBg};
      border: 1.5px solid ${pillBorder};
      box-shadow: 0 14px 36px rgba(15, 23, 42, ${isDark ? '0.68' : '0.18'}), 0 0 22px rgba(139, 92, 246, 0.28);
      color: ${fg};
      font: 600 11px/1.15 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      white-space: nowrap;
      transform: translate(-50%, 0);
      transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease, border-color 180ms ease;
    }
    .hold-pill.is-hot {
      border-color: rgba(236, 72, 153, 0.72);
      box-shadow: 0 16px 40px rgba(139, 92, 246, 0.36), 0 0 26px rgba(56, 189, 248, 0.32);
    }
    .hold-pill.is-burst {
      transform: translate(-50%, -10px) scale(1.12);
      opacity: 0;
    }
    .hold-pill-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .hold-ring-box {
      position: relative;
      width: 24px;
      height: 24px;
      flex-shrink: 0;
    }
    .hold-ring { width: 24px; height: 24px; display: block; }
    .hold-ring .tr { fill: none; stroke: ${isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.12)'}; stroke-width: 2.6; }
    .hold-ring .fg { fill: none; stroke-width: 2.8; stroke-linecap: round; }
    .hold-orbit {
      position: absolute; inset: -2px;
      border-radius: 50%;
      border: 1px dashed rgba(56, 189, 248, 0.55);
      animation: holdSpinOrbit 1.4s linear infinite;
    }
    .hold-stage { flex: 1; font-size: 11px; letter-spacing: -0.01em; }
    .hold-pct { font-variant-numeric: tabular-nums; font-weight: 800; font-size: 12px; color: ${mut}; min-width: 34px; text-align: right; }
    .hold-pill-bar {
      width: 100%; height: 4px; border-radius: 999px; overflow: hidden;
      background: ${isDark ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.09)'};
    }
    .hold-pill-fill {
      height: 100%; width: 0%; border-radius: 999px;
      background: linear-gradient(90deg, #38bdf8, #8b5cf6, #ec4899);
    }
    .hold-shockwave {
      position: fixed;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      border: 2.5px solid #38bdf8;
      box-shadow: 0 0 22px rgba(139, 92, 246, 0.85), inset 0 0 12px rgba(56, 189, 248, 0.65);
      pointer-events: none;
      opacity: 0;
    }
    .hold-shockwave.is-burst {
      animation: holdShockwave 360ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
  `;
}

function buildModelLabShadowCss(isDark: boolean): string {
  const panelBg = isDark ? 'rgba(17, 19, 26, 0.98)' : 'rgba(255, 255, 255, 0.985)';
  const cardBg = isDark ? '#1a1d26' : '#f8fafc';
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
    @keyframes mlabPrismReveal {
      0% {
        opacity: 0;
        transform: translateY(24px) scale(0.80);
        filter: blur(4px);
      }
      65% {
        opacity: 1;
        transform: translateY(-4px) scale(1.022);
        filter: blur(0px);
      }
      100% {
        opacity: 1;
        transform: translateY(0) scale(1);
        filter: blur(0px);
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
      animation: mlabPrismReveal 360ms cubic-bezier(0.18, 1.24, 0.36, 1) forwards;
    }
    .mlab-panel {
      position: relative;
      background: ${panelBg};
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
      animation: mlabRevealSheen 620ms cubic-bezier(0.22, 1, 0.36, 1) 70ms both;
      z-index: 9;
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
    @keyframes apShake { 0%{transform:translate(0,0)} 25%{transform:translate(-2.5px,1.5px)} 50%{transform:translate(2.5px,-1.5px)} 75%{transform:translate(-1.5px,-1px)} 100%{transform:translate(1.5px,1.5px)} }

    /* 极简首行 */
    .mlab-top-bar {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      margin-bottom: 7px;
    }
    .mlab-top-left { display: flex; align-items: center; gap: 5px; min-width: 0; }
    .mlab-top-right { display: flex; align-items: center; gap: 5px; flex-shrink: 0; }
    .mlab-sparkle { font-size: 11px; color: ${isDark ? '#c4b5fd' : '#6366f1'}; }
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
      background: ${isDark ? 'rgba(26, 29, 40, 0.94)' : 'rgba(248, 250, 252, 0.98)'};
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

    /* 底部紧凑控制台（放大烧瓶尺寸并在悬停/反应态放大突出视觉冲击力） */
    .mlab-console { display: flex; align-items: flex-end; gap: 11px; margin-top: 8px; padding-top: 8px; border-top: 1px solid ${borderSub}; }
    .mlab-flask-slot { position: relative; width: 76px; height: 88px; flex-shrink: 0; transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1), filter 300ms ease; transform-origin: center bottom; }
    .mlab-flask-slot:hover { transform: scale(1.12); }
    .mlab-panel.is-switching .mlab-flask-slot,
    .mlab-panel[data-stability="volatile"] .mlab-flask-slot,
    .mlab-panel[data-stability="chaos"] .mlab-flask-slot { transform: scale(1.25) translateY(-4px); filter: drop-shadow(0 0 18px rgba(139, 92, 246, 0.52)); }
    .mlab-flask-mount { position: relative; z-index: 1; width: 100%; height: 100%; }
    .flask-svg { width: 100%; height: 100%; overflow: visible; }
    .flask-outline { stroke: ${isDark ? '#7a7e87' : '#94a3b8'}; }
    .mlab-burner-glow { position: absolute; left: 6px; right: 6px; bottom: -4px; height: 16px; border-radius: 50%; filter: blur(7px); opacity: 0; transition: opacity 200ms ease; pointer-events: none; }
    .mlab-flask-slot[data-heat="medium"] .mlab-burner-glow { opacity: 0.65; background: radial-gradient(circle, rgba(244,200,106,0.92), transparent 70%); }
    .mlab-flask-slot[data-heat="high"] .mlab-burner-glow { opacity: 0.90; background: radial-gradient(circle, rgba(249,115,22,0.96), transparent 72%); }
    .mlab-flask-slot[data-heat="xhigh"] .mlab-burner-glow { opacity: 1.0; background: radial-gradient(circle, rgba(192,132,252,1), rgba(244,114,182,0.62), transparent 72%); }

    .mlab-controls { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
    .mlab-slots-line { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .mlab-slots-row { display: flex; gap: 4.5px; flex-shrink: 0; }
    .mlab-slot {
      width: 26px; height: 26px; border-radius: 6.5px;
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

    .mlab-heat-row { display: flex; align-items: center; gap: 5px; flex-wrap: nowrap; }
    .mlab-heat-label { font-size: 9.5px; color: ${muted}; font-weight: 600; flex-shrink: 0; }
    .mlab-heat-seg { display: inline-flex; background: ${segBg}; border: 1px solid ${borderSub}; border-radius: 7px; padding: 1.5px; gap: 1.5px; }
    .mlab-heat-btn {
      border: 1px solid transparent; background: transparent; color: ${muted};
      border-radius: 5.5px; padding: 2.5px 7px; font-size: 9.5px; font-weight: 600;
      cursor: pointer; transition: all 140ms ease; white-space: nowrap;
    }
    .mlab-heat-btn.is-dim { opacity: 0.42; border-style: dashed; }
    .mlab-heat-btn.is-active[data-heat="low"] { background: ${isDark ? '#1e3a5f' : '#e0f2fe'}; border-color: rgba(56,189,248,0.45); color: ${isDark ? '#7dd3fc' : '#0369a1'}; opacity: 1; }
    .mlab-heat-btn.is-active[data-heat="medium"] { background: ${isDark ? '#3f331e' : '#fef3c7'}; border-color: rgba(245,158,11,0.45); color: ${isDark ? '#fcd34d' : '#b45309'}; opacity: 1; }
    .mlab-heat-btn.is-active[data-heat="high"] { background: ${isDark ? '#4a291f' : '#ffedd5'}; border-color: rgba(249,115,22,0.45); color: ${isDark ? '#fdba74' : '#c2410c'}; opacity: 1; }
    .mlab-heat-btn.is-active[data-heat="xhigh"] { background: ${isDark ? '#3b1d52' : '#f3e8ff'}; border-color: rgba(168,85,247,0.52); color: ${isDark ? '#e9d5ff' : '#7e22ce'}; opacity: 1; }
    .mlab-chaos-btn {
      border: 1px solid rgba(244,63,94,0.34); background: rgba(244,63,94,0.10);
      color: ${isDark ? '#fda4af' : '#be123c'}; border-radius: 6px; padding: 2.5px 6px;
      font-size: 9.5px; font-weight: 600; cursor: pointer; white-space: nowrap;
    }
    .mlab-clear-btn { border: none; background: transparent; color: ${dim}; font-size: 9.5px; cursor: pointer; padding: 2px 4px; white-space: nowrap; }
    .mlab-clear-btn:hover { color: ${text}; }

    .mlab-action-col { flex-shrink: 0; }
    .mlab-brew-btn {
      position: relative; overflow: hidden;
      border: none; border-radius: 999px; padding: 6.5px 15px; min-width: 66px;
      font-size: 11px; font-weight: 700; cursor: pointer; transition: all 180ms ease; white-space: nowrap;
    }
    .mlab-brew-btn[data-heat="low"] { background: linear-gradient(135deg, #38bdf8, #60a5fa); color: #082f49; }
    .mlab-brew-btn[data-heat="medium"] { background: linear-gradient(135deg, #f59e0b, #fbbf24); color: #271704; }
    .mlab-brew-btn[data-heat="high"] { background: linear-gradient(135deg, #fb923c, #f97316); color: #2a0d04; }
    .mlab-brew-btn[data-heat="xhigh"] { background: linear-gradient(135deg, #a855f7, #ec4899); color: #ffffff; }
    .mlab-brew-btn.is-progressing {
      min-width: 82px; padding: 6.5px 12px;
      background: ${isDark ? 'rgba(30, 34, 48, 0.96)' : 'rgba(30, 41, 59, 0.84)'} !important;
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

  // 1.2 净室鼠标互动特效 + 地平线流光画布（近场卡片棱镜扫光 + 局部微点阵 + 点击波纹，空闲 1.2s 自动真 0fps）
  const interactiveFx = new PrismInteractiveFx({
    themeMode: CFG.themeMode,
    accentPreset: CFG.accentPreset,
    motionLevel: CFG.motionLevel || 'full',
    enabled: Boolean(CFG.flags.theme)
  });
  disposers.push(() => interactiveFx.destroy());

  // 1.25 轻量 Shadow DOM 浮窗提示 Toast
  let toastTimer: number | null = null;
  let toastHost: HTMLElement | null = null;
  const showHostToast = (message: string) => {
    if (!message) return;
    toastHost?.remove();
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    const dark = resolveIsDark(CFG.themeMode);
    const h = document.createElement('div');
    h.id = 'agy-prism-l2-toast';
    h.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);pointer-events:none;z-index:2147483620;';
    const sh = h.attachShadow({ mode: 'open' });
    sh.innerHTML = `<div style="padding:7px 14px;border-radius:999px;background:${dark ? 'rgba(17,20,29,0.94)' : 'rgba(255,255,255,0.96)'};color:${dark ? '#eceff6' : '#0f172a'};border:1px solid ${dark ? 'rgba(94,234,212,0.35)' : 'rgba(13,148,136,0.32)'};box-shadow:0 12px 30px rgba(0,0,0,${dark ? '0.5' : '0.16'});font:600 12px/1.3 -apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;white-space:nowrap;">✦ ${message.replace(/</g, '&lt;')}</div>`;
    document.body.appendChild(h);
    toastHost = h;
    toastTimer = window.setTimeout(() => {
      toastHost?.remove();
      toastHost = null;
      toastTimer = null;
    }, 2600);
  };
  disposers.push(() => {
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastHost?.remove();
  });

  // 1.3 原创光学宠物伴侣舞台（停靠输入框上沿，多宠社交互动 + 任务期强制清醒 + 最低模型聊汇）
  let mascotStage: PrismMascotStage | null = null;
  if (CFG.flags.mascot) {
    mascotStage = new PrismMascotStage({
      species: CFG.flags.mascotSpecies || 'prism-sprite',
      duo: Boolean(CFG.flags.mascotDuo),
      isDark: isDarkInit,
      animated: CFG.motionLevel !== 'off',
      onAskAssistant: (req) => {
        if (typeof window.__agyPrismLayer2Bridge !== 'function') return;
        const convState = detectCurrentConversationState();
        window.__agyPrismLayer2Bridge(
          JSON.stringify({
            docGen: CFG.docGen,
            type: 'mascot_ask',
            requestId: req.requestId,
            kind: req.kind,
            species: req.species,
            duo: req.duo,
            question: req.question,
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
  }

  // 1.4 后台任务完成窗口标题 (N) 未读提醒
  let unreadCompletedCount = 0;
  let lastTaskPhase: TaskProgressSnapshot['phase'] | null = null;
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
    const fiberCid = extractHostModelContext(trigger)?.conversationId;
    const hasTurns = Boolean(
      document.querySelector('[data-testid="user-message"], [data-testid="assistant-message"], [data-testid="agent-response"]')
    );
    const cid = urlCid || fiberCid;
    const isNewChat = !urlCid && !hasTurns;
    const routeKey = isNewChat ? `new:${location.pathname}${location.search}` : `cid:${cid || location.pathname}`;
    return { conversationId: isNewChat ? undefined : cid, isNewChat, routeKey };
  };

  const resetSessionTelemetryImmediately = () => {
    if (telemetry) {
      telemetry = { ...telemetry, session: null, taskProgress: null };
    }
    lastTaskPhase = null;
    for (const bar of document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`)) {
      updateInlineMonitorVisual(bar);
    }
    if (openPopoverHost && refreshOpenPopover) {
      refreshOpenPopover();
    }
    mascotStage?.setTaskRunning(false);
    mascotStage?.setMood('idle');
    interactiveFx.setHorizonState('idle');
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

  const closeModelLabPopup = () => {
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

      // 三个独立弹框统一等宽、等高且水平统一对齐对话框居中，切换时外框尺寸与位置零跳动
      const desiredLeft = boxRect.left + (boxRect.width - panelW) * 0.5;
      const left = Math.max(12, Math.min(window.innerWidth - panelW - 12, desiredLeft));
      const bottom = Math.max(12, window.innerHeight - boxRect.top + 10);
      const panelH = Math.max(280, Math.min(UNIFIED_POPOVER_HEIGHT, window.innerHeight - 32, boxRect.top - 18));

      const bodyHtml = renderPopoverBodyHtml({
        kind: openPopoverKind,
        isDark,
        session: s,
        taskProgress: telemetry?.taskProgress ?? null,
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
        <style>${buildStandalonePopoverCss(isDark, openPopoverKind)}</style>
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

      // 上下文弹框：一键安全压缩
      shadow.querySelector('[data-act="compact"]')?.addEventListener('click', () => {
        void triggerSafeCompact(openPopoverHostBar || anchorHostEl, {
          onStatus: (msg) => showHostToast(msg)
        }).then((res) => {
          if (res.ok) {
            showHostToast(res.message);
            closePopover();
          } else {
            compactNotice = res.message;
            renderPop();
          }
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

    // 若原生下拉菜单恰好处于展开态，先发 Escape 收起避免遮挡
    if (triggerEl.getAttribute('aria-expanded') === 'true') {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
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
    style.textContent = buildModelLabShadowCss(isDark);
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

    // 弹出瞬间在触发按钮处迸发棱镜星尘光爆特效
    interactiveFx.triggerPrismBurst(r.left + r.width * 0.5, r.top + r.height * 0.35, 18);

    shadow.appendChild(style);
    shadow.appendChild(mount);
    document.body.appendChild(host);
    openMlabHost = host;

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
    pullTelemetry(false);
  };

  // 长按蓄能进度特效浮标控制器（按钮周圈流光进度条 + 正上方圆环百分比胶囊）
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
      dying.shadowRoot.querySelector('.hold-frame')?.classList.add('is-burst');
      dying.shadowRoot.querySelector('.hold-pill')?.classList.add('is-burst');
      dying.shadowRoot.querySelector('.hold-shockwave')?.classList.add('is-burst');
      window.setTimeout(() => dying.remove(), 380);
    } else {
      dying.remove();
    }
  };
  disposers.push(() => cleanupHoldOverlay(false));

  const createHoldOverlay = (triggerEl: HTMLElement) => {
    cleanupHoldOverlay(false);
    const isDark = resolveIsDark(CFG.themeMode);
    const rect = triggerEl.getBoundingClientRect();
    const host = document.createElement('div');
    host.id = HOLD_HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483080;pointer-events:none;';
    const shadow = host.attachShadow({ mode: 'open' });
    const ringR = 9.2;
    const ringCirc = 2 * Math.PI * ringR;
    const centerX = rect.left + rect.width * 0.5;
    const centerY = rect.top + rect.height * 0.5;
    const pillCenterX = Math.max(94, Math.min(window.innerWidth - 94, centerX));
    const pillTop = Math.max(8, rect.top - 56);

    shadow.innerHTML = `
      <style>${buildHoldProgressShadowCss(isDark)}</style>
      <div class="hold-frame" style="left:${rect.left - 3}px;top:${rect.top - 3}px;width:${rect.width + 6}px;height:${rect.height + 6}px;">
        <div class="hold-bar-track"><div class="hold-bar-fill"></div></div>
      </div>
      <div class="hold-shockwave" style="left:${centerX}px;top:${centerY}px;"></div>
      <div class="hold-pill" style="left:${pillCenterX}px;top:${pillTop}px;">
        <div class="hold-pill-row">
          <div class="hold-ring-box">
            <div class="hold-orbit"></div>
            <svg class="hold-ring" viewBox="0 0 24 24" aria-hidden="true">
              <defs>
                <linearGradient id="holdGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#38bdf8" />
                  <stop offset="50%" stop-color="#8b5cf6" />
                  <stop offset="100%" stop-color="#ec4899" />
                </linearGradient>
              </defs>
              <circle class="tr" cx="12" cy="12" r="${ringR}" />
              <circle class="fg" cx="12" cy="12" r="${ringR}" stroke="url(#holdGrad)" stroke-dasharray="${ringCirc.toFixed(2)}" stroke-dashoffset="${ringCirc.toFixed(2)}" transform="rotate(-90 12 12)" />
            </svg>
          </div>
          <span class="hold-stage">元素实验台蓄能中…</span>
          <span class="hold-pct">0%</span>
        </div>
        <div class="hold-pill-bar"><div class="hold-pill-fill"></div></div>
      </div>
    `;
    document.body.appendChild(host);
    holdHost = host;

    const frameEl = shadow.querySelector<HTMLElement>('.hold-frame');
    const pillEl = shadow.querySelector<HTMLElement>('.hold-pill');
    const fillEl = shadow.querySelector<HTMLElement>('.hold-bar-fill');
    const pillFillEl = shadow.querySelector<HTMLElement>('.hold-pill-fill');
    const ringFg = shadow.querySelector<SVGCircleElement>('.hold-ring .fg');
    const stageEl = shadow.querySelector<HTMLElement>('.hold-stage');
    const pctEl = shadow.querySelector<HTMLElement>('.hold-pct');

    return (progress: number) => {
      const p = Math.max(0, Math.min(1, progress));
      const pct = Math.round(p * 100);
      if (fillEl) fillEl.style.width = `${(p * 100).toFixed(1)}%`;
      if (pillFillEl) pillFillEl.style.width = `${(p * 100).toFixed(1)}%`;
      if (ringFg) ringFg.setAttribute('stroke-dashoffset', (ringCirc * (1 - p)).toFixed(2));
      if (pctEl) pctEl.textContent = `${pct}%`;
      if (stageEl) {
        stageEl.textContent = pct >= 98 ? '能量满载 · 展开 ✦' : pct >= 65 ? '即将开启元素实验台…' : '元素实验台蓄能中…';
      }
      const isHot = p >= 0.65;
      frameEl?.classList.toggle('is-hot', isHot);
      pillEl?.classList.toggle('is-hot', isHot);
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

  const applyBarDensity = (barHost: HTMLElement, composerEl: HTMLElement | null) => {
    const inner = barHost.shadowRoot?.querySelector<HTMLElement>('.bar');
    if (!inner) return;
    const w = composerEl?.getBoundingClientRect().width || window.innerWidth;
    inner.dataset.density = w < 420 ? 'minimal' : w < 520 ? 'compact' : 'full';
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
    if (ctxVal) ctxVal.textContent = hasCtx ? `${Math.round(pct)}%` : '0%';
    if (ctxBtn) {
      ctxBtn.title = hasCtx
        ? `当前上下文：${pct}%（${fmtNum(used)} / ${fmtNum(max)}）· 缓存命中 ${s?.cacheHitRate ?? 0}% · 点击展开上下文监控`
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
    // 单元 4：实时任务进度胶囊
    const taskBtn = root.querySelector<HTMLElement>('.unit-task');
    const taskVal = root.querySelector<HTMLElement>('.task-val');
    const tp = telemetry?.taskProgress ?? null;
    if (taskBtn) {
      taskBtn.style.display = CFG.flags.taskProgress === false ? 'none' : '';
      const isRun = Boolean(tp && (tp.phase === 'thinking' || tp.phase === 'running_tool' || tp.phase === 'waiting_subagent'));
      taskBtn.classList.toggle('is-running', isRun);
      taskBtn.classList.toggle('is-done', tp?.phase === 'completed');
      taskBtn.classList.toggle('is-err', tp?.phase === 'error');
      const liveElapsedSec = tp ? Math.max(0, Math.floor((isRun ? Math.max(tp.elapsedMs, Date.now() - tp.startedAtMs) : tp.elapsedMs) / 1000)) : 0;
      const mmss = `${Math.floor(liveElapsedSec / 60)}:${String(liveElapsedSec % 60).padStart(2, '0')}`;
      if (taskVal) {
        if (!tp || (tp.phase === 'idle' && tp.totalSteps === 0 && tp.toolCallCount === 0)) {
          taskVal.textContent = '待命';
        } else if (tp.totalSteps > 0) {
          taskVal.textContent = isRun ? `${tp.completedSteps}/${tp.totalSteps} · ${mmss}` : `${tp.completedSteps}/${tp.totalSteps}`;
        } else if (isRun) {
          taskVal.textContent = `${tp.toolCallCount > 0 ? `${tp.toolCallCount}步` : '思考'} · ${mmss}`;
        } else if (tp.phase === 'error') {
          taskVal.textContent = '异常';
        } else {
          taskVal.textContent = tp.toolCallCount > 0 ? `完成 ${tp.toolCallCount}步` : '已完成';
        }
      }
      taskBtn.title = tp
        ? `任务进度：${tp.headline}${tp.subline ? `（${tp.subline}）` : ''} · 点击查看完整清单与步骤时间轴`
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
          const ro = new ResizeObserver(() => {
            const curBar = container.querySelector<HTMLElement>(`:scope > [${INLINE_BAR_ATTR}]`);
            if (curBar) applyBarDensity(curBar, composer);
            mascotStage?.syncAnchor(composer);
          });
          ro.observe(composer);
          disposers.push(() => ro.disconnect());
        }
      }
      applyBarDensity(barHost, composer);
      updateInlineMonitorVisual(barHost);
    }

    mascotStage?.syncAnchor(primaryComposer);
    syncLongCodeBlocks();
    maybeApplyDefaultModelForNewChat(primaryComposer);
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
  //    通过 document capture 统一托管并纳入 disposers，彻底避免热重载残留监听器并物理拦截历史旧版监听器
  {
    const HOLD_MS = 920;
    const VISUAL_DELAY_MS = 85;
    let activeTrigger: HTMLElement | null = null;
    let pressing = false;
    let visualShown = false;
    let triggered = false;
    let suppressNextClick = false;
    let suppressClickTimer: number | null = null;
    let downX = 0;
    let downY = 0;
    let startTs = 0;
    let holdTimer: number | null = null;
    let updateVisual: ((p: number) => void) | null = null;

    const findModelTrigger = (ev: Event): HTMLElement | null => {
      const target = ev.target;
      if (!(target instanceof Element)) return null;
      const btn = target.closest<HTMLElement>(
        '[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="选择模型"], button[aria-label^="選擇模型"]'
      );
      if (!btn || btn.closest('[data-testid="subagent-tab-conversation"]')) return null;
      return btn;
    };

    const armSuppressClick = () => {
      suppressNextClick = true;
      if (suppressClickTimer !== null) window.clearTimeout(suppressClickTimer);
      suppressClickTimer = window.setTimeout(() => {
        suppressNextClick = false;
        suppressClickTimer = null;
      }, 450);
    };

    const cancelHold = (burst = false) => {
      pressing = false;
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
      if (!pressing || triggered || !activeTrigger) return;
      const targetTrigger = activeTrigger;
      triggered = true;
      armSuppressClick();
      updateVisual?.(1);
      cancelHold(true);
      openModelLabPopup(targetTrigger);
    };

    disposers.push(() => {
      cancelHold(false);
      if (suppressClickTimer !== null) {
        window.clearTimeout(suppressClickTimer);
        suppressClickTimer = null;
      }
    });

    // 捕获阶段屏蔽 mousedown 传播至模型按钮，彻底哑火历史未刷新窗口可能残留的旧版冒泡监听器（不影响浏览器自然派发短按 click）
    addListener(
      document,
      'mousedown',
      (ev) => {
        const trigger = findModelTrigger(ev);
        if (trigger) {
          ev.stopPropagation();
        }
      },
      true
    );

    // 捕获阶段处理：点击外部自动关闭全部浮层 + 模型按钮长按蓄能状态机
    addListener(
      document,
      'pointerdown',
      (ev) => {
        const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [ev.target];
        const inPop = openPopoverHost ? path.includes(openPopoverHost) : false;
        const inBar = path.some((n) => n instanceof HTMLElement && n.hasAttribute(INLINE_BAR_ATTR));
        const inMlab = openMlabHost ? path.includes(openMlabHost) : false;
        const inMenu = openMenuHost ? path.includes(openMenuHost) : false;
        const trigger = findModelTrigger(ev);

        if (openPopoverHost && !inPop && !inBar) closePopover();
        if (openMlabHost && !inMlab) closeModelLabPopup();
        if (openMenuHost && !inMenu) closeCtxMenu();

        const pe = ev as PointerEvent;
        if (!trigger || pe.button !== 0) return;

        // 拦截 pointerdown 传播：避免蓄能期间顶出原生菜单，并物理屏蔽按钮上可能残留的旧监听器
        ev.stopPropagation();
        cancelHold(false);

        activeTrigger = trigger;
        pressing = true;
        visualShown = false;
        triggered = false;
        suppressNextClick = false;
        downX = pe.clientX;
        downY = pe.clientY;
        startTs = performance.now();
        trigger.setAttribute('data-agy-prism-pressing', '1');

        holdTimer = window.setTimeout(() => completeHold(), HOLD_MS);

        const tick = (now: number) => {
          if (!pressing || !activeTrigger) return;
          const elapsed = now - startTs;
          if (elapsed >= VISUAL_DELAY_MS && !updateVisual) {
            visualShown = true;
            updateVisual = createHoldOverlay(activeTrigger);
          }
          const progress = Math.min(1, Math.max(0, (elapsed - VISUAL_DELAY_MS) / (HOLD_MS - VISUAL_DELAY_MS)));
          updateVisual?.(progress);
          if (elapsed >= HOLD_MS) {
            completeHold();
            return;
          }
          holdRaf = requestAnimationFrame(tick);
        };
        holdRaf = requestAnimationFrame(tick);
      },
      true
    );

    addListener(
      window,
      'pointermove',
      (ev) => {
        if (!pressing) return;
        const pe = ev as PointerEvent;
        if (Math.hypot(pe.clientX - downX, pe.clientY - downY) > 10) {
          if (visualShown) armSuppressClick();
          cancelHold(false);
        }
      },
      true
    );

    const handleRelease = (ev: Event) => {
      if (!pressing && !triggered) return;
      if (pressing && !triggered) {
        const elapsed = performance.now() - startTs;
        const wasVisual = visualShown || elapsed >= VISUAL_DELAY_MS + 40;
        cancelHold(false);
        // 已进入蓄能视觉阶段后中途松手：自动取消且拦截紧随其后的 click，绝不误弹原生菜单；
        // 若为快速短按轻点：不拦截随后的原生 click，Base UI 原生模型菜单自然丝滑展开
        if (wasVisual) {
          armSuppressClick();
        }
      } else if (triggered) {
        triggered = false;
        ev.preventDefault();
        ev.stopPropagation();
      }
    };

    addListener(window, 'pointerup', handleRelease, true);
    addListener(window, 'mouseup', handleRelease, true);
    addListener(window, 'pointercancel', () => {
      if (pressing) {
        if (visualShown) armSuppressClick();
        cancelHold(false);
      }
    }, true);
    addListener(window, 'blur', () => {
      if (pressing) cancelHold(false);
    });
    addListener(
      window,
      'wheel',
      () => {
        if (pressing) {
          if (visualShown) armSuppressClick();
          cancelHold(false);
        }
      },
      { capture: true, passive: true }
    );
    addListener(
      document,
      'contextmenu',
      () => {
        if (pressing) cancelHold(false);
      },
      true
    );

    addListener(
      document,
      'click',
      (ev) => {
        if (!suppressNextClick) return;
        const trigger = findModelTrigger(ev);
        if (trigger) {
          suppressNextClick = false;
          if (suppressClickTimer !== null) {
            window.clearTimeout(suppressClickTimer);
            suppressClickTimer = null;
          }
          ev.preventDefault();
          ev.stopPropagation();
        }
      },
      true
    );

    addListener(
      document,
      'keydown',
      (ev) => {
        if ((ev as KeyboardEvent).key === 'Escape') {
          if (pressing) cancelHold(false);
          closePopover();
          closeModelLabPopup();
          closeCtxMenu();
        }
      },
      true
    );
  }

  // 监听宿主深浅色 class 切换（在 host 跟随模式下实时同步样式）
  if (CFG.themeMode === 'host') {
    let lastDark = resolveIsDark(CFG.themeMode);
    const themeObs = new MutationObserver(() => {
      const nextDark = resolveIsDark(CFG.themeMode);
      if (nextDark === lastDark) return;
      lastDark = nextDark;
      styleEl.textContent = buildHostSafeCss(nextDark, CFG.flags.theme);
      for (const bar of document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`)) {
        const s = bar.shadowRoot?.querySelector('style');
        if (s) s.textContent = buildInlineBarShadowCss(nextDark);
      }
      if (openPopoverHost && refreshOpenPopover) refreshOpenPopover();
    });
    if (document.body) themeObs.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });
    disposers.push(() => themeObs.disconnect());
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
        void triggerSafeCompact(null, { onStatus: (msg) => showHostToast(msg) }).then((res) => {
          showHostToast(res.message);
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
        dryRun: Boolean(action.dryRun),
        onStatus: (msg) => showHostToast(msg)
      });
      if (!action.dryRun) showHostToast(res.message);
      return res;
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
    if (action.type === 'toast' && action.message) {
      showHostToast(action.message);
      return { ok: true, message: action.message };
    }
  };
  disposers.push(() => {
    delete window.__agyPrismLayer2RunAction;
  });

  // 接收只读遥测：驱动统计栏 4 单元 + 4 弹框 + 光学宠物细粒度共情状态机 + 后台完成未读提醒
  window.__agyPrismLayer2PushTelemetry = (payload: Layer2TelemetryPayload) => {
    telemetry = payload;
    for (const bar of document.querySelectorAll<HTMLElement>(`[${INLINE_BAR_ATTR}]`)) {
      updateInlineMonitorVisual(bar);
    }
    if (openPopoverHost && refreshOpenPopover) {
      refreshOpenPopover();
    }
    if (activeMlabWidget && payload.models) {
      activeMlabWidget.setModels(payload.models);
    }

    const tp = payload.taskProgress ?? null;
    const domRunning = Boolean(document.querySelector('button[aria-label*="Stop"], [data-testid="stop-button"]'));
    const isNowRunning =
      domRunning ||
      Boolean(tp && (tp.phase === 'thinking' || tp.phase === 'running_tool' || tp.phase === 'waiting_subagent'));
    const wasRunning = lastTaskPhase === 'thinking' || lastTaskPhase === 'running_tool' || lastTaskPhase === 'waiting_subagent';

    // 同步任务运行态给宠物：任务进行期间绝对禁止进入睡眠！
    mascotStage?.setTaskRunning(isNowRunning);

    if (wasRunning && tp?.phase === 'completed' && !domRunning) {
      if (CFG.flags.unreadBadge && (document.hidden || !document.hasFocus())) {
        unreadCompletedCount++;
        syncWindowUnreadTitle();
      }
      mascotStage?.setMood('celebrate', '任务大功告成 ✦');
      interactiveFx.setHorizonState('success');
    } else if (isNowRunning) {
      const stepTag = tp && tp.totalSteps > 0 ? `${tp.completedSteps}/${tp.totalSteps} ` : '';
      if (tp?.phase === 'waiting_subagent') {
        mascotStage?.setMood('waiting_subagent', `${stepTag}等子代理回报`);
      } else if (tp?.phase === 'running_tool') {
        const toolLabel = tp.recentTimeline?.[0]?.label || tp.headline || '执行工具中';
        mascotStage?.setMood('running_tool', `${stepTag}${toolLabel}`);
      } else {
        mascotStage?.setMood('thinking', `${stepTag}${tp?.headline || '思考推演中…'}`);
      }
      interactiveFx.setHorizonState('working');
    } else if (tp?.phase === 'error') {
      mascotStage?.setMood('error', '任务遇到异常');
      interactiveFx.setHorizonState('error');
    } else {
      const lowTh = CFG.lowThresholdPercent ?? 20;
      const minPoolPct = (payload.groups ?? []).reduce((mn, g) => {
        const p = g.primaryBucket?.remainingPercent;
        return typeof p === 'number' && p < mn ? p : mn;
      }, 100);
      const ctxPct = payload.session?.contextUsagePercent ?? 0;
      let nextMood: MascotMoodState = 'idle';
      let note = '';
      if (minPoolPct <= lowTh) {
        nextMood = 'low_quota';
        note = `⚡ 额度仅剩 ${Math.round(minPoolPct)}%`;
        interactiveFx.setHorizonState('warning');
      } else if (ctxPct >= 80) {
        nextMood = 'high_ctx';
        note = `🧪 上下文 ${Math.round(ctxPct)}% 建议压缩`;
        interactiveFx.setHorizonState('warning');
      } else {
        interactiveFx.setHorizonState('idle');
      }
      mascotStage?.setMood(nextMood, note);
    }
    lastTaskPhase = tp?.phase ?? (domRunning ? 'thinking' : null);
  };
  disposers.push(() => {
    delete window.__agyPrismLayer2PushTelemetry;
  });

  // 防抖 MutationObserver 守护内嵌监控条与宠物锚点
  let syncScheduled = false;
  const observer = new MutationObserver(() => {
    if (syncScheduled) return;
    syncScheduled = true;
    window.setTimeout(() => {
      syncScheduled = false;
      syncComposerAnchors();
    }, 180);
  });
  observer.observe(document.body, { childList: true, subtree: true });
  disposers.push(() => observer.disconnect());

  // 1 秒本地轻量跳秒（仅任务运行中更新计时文案，空闲零开销）+ 运行态 3.5 秒自动增量拉取进度
  const tickTimer = window.setInterval(() => {
    const tp = telemetry?.taskProgress;
    const domRunning = Boolean(document.querySelector('button[aria-label*="Stop"], [data-testid="stop-button"]'));
    const isRun =
      domRunning ||
      Boolean(tp && (tp.phase === 'thinking' || tp.phase === 'running_tool' || tp.phase === 'waiting_subagent'));
    mascotStage?.setTaskRunning(isRun);
    if (!isRun) return;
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
    const tp = telemetry?.taskProgress;
    const domRunning = Boolean(document.querySelector('button[aria-label*="Stop"], [data-testid="stop-button"]'));
    const isActive =
      domRunning ||
      Boolean(tp && (tp.phase === 'thinking' || tp.phase === 'running_tool' || tp.phase === 'waiting_subagent'));
    mascotStage?.setTaskRunning(isActive);
    if (isActive || fastPollCounter >= 15) {
      fastPollCounter = 0;
      pullTelemetry(false);
    }
  }, 3500);
  disposers.push(() => window.clearInterval(pollTimer));

  addListener(window, 'resize', () => {
    const comp = document.querySelector<HTMLElement>('.surface-composer-card, [data-testid="agent-input-box"]');
    mascotStage?.syncAnchor(comp);
  });

  syncComposerAnchors();
  window.setTimeout(() => pullTelemetry(false), 120);

  window.__agyPrismLayer2Cleanup = () => {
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
    delete window.__agyPrismLayer2Cleanup;
  };
}

bootstrapLayer2();
