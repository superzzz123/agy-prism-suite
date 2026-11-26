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
import { ModelLabWidget } from '../app-ui/model-lab.js';
import { HEAT_SPECS, type HeatLevel } from '../shared/elements-catalog.js';
import type {
  DetailedUsageBundle,
  ModelQuotaItem,
  PluginSettings,
  QuotaGroupItem,
  SessionMetrics
} from '../shared/types.js';
import {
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
  vialAnimation: boolean;
  flags: PluginSettings['layer2Cdp'];
}

export interface Layer2TelemetryPayload {
  fetchedAtMs: number;
  quotaState: string;
  groups: QuotaGroupItem[];
  models: ModelQuotaItem[];
  session: SessionMetrics | null;
  totals?: {
    totalTokens: number;
    scannedSessions: number;
    estimatedTotalCostUsd: number;
  };
  usageBundle?: DetailedUsageBundle;
}

declare global {
  interface Window {
    __AGY_PRISM_L2_CONFIG__?: Layer2BootConfig;
    __agyPrismLayer2Bridge?: (payloadJson: string) => void;
    __agyPrismLayer2PushTelemetry?: (payload: Layer2TelemetryPayload) => void;
    __agyPrismLayer2Cleanup?: () => void;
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
const MENU_HOST_ID = 'agy-prism-l2-ctxmenu-host';

const LS_VIZ_KEY = 'agy-prism-ctx-viz-style';
const LS_SPEED_CHART_KEY = 'agy-prism-speed-chart-mode';
const LS_HM_METRIC_KEY = 'agy-prism-heatmap-metric';

const LEGACY_IDS = [
  STYLE_ID,
  POPOVER_HOST_ID,
  MLAB_HOST_ID,
  MENU_HOST_ID,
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
  const html = document.documentElement;
  if (html.classList.contains('dark') || html.getAttribute('data-theme') === 'dark') return true;
  if (html.classList.contains('light') || html.getAttribute('data-theme') === 'light') return false;
  const bg = getComputedStyle(document.body).backgroundColor || '';
  const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return true;
  const lum = 0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]);
  return lum < 135;
}

function resolveIsDark(mode: PluginSettings['appearance']['theme']): boolean {
  if (mode === 'obsidian') return true;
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
      if (!setByLabel && typeof val.setModelConfigByLabelForConversation === 'function') {
        setByLabel = (val.setModelConfigByLabelForConversation as HostModelContext['setByLabel'])?.bind(val);
      }
      if (!setSelected && typeof val.unwrappedSetSelectedModel === 'function') {
        setSelected = (val.unwrappedSetSelectedModel as HostModelContext['setSelected'])?.bind(val);
      }
      if (!setCurrentByLabel && typeof val.setCurrentModelConfigByLabel === 'function') {
        setCurrentByLabel = (val.setCurrentModelConfigByLabel as HostModelContext['setCurrentByLabel'])?.bind(val);
      }
    }

    if (modelOptions.length > 0 && (setByLabel || setSelected || setCurrentByLabel)) {
      break;
    }
    cur = (cur.return as Record<string, unknown> | null) ?? null;
  }

  if (modelOptions.length === 0 && !setByLabel && !setSelected && !setCurrentByLabel) return null;
  return { modelOptions, selectedModel, conversationId, setByLabel, setSelected, setCurrentByLabel };
}

function applyHostModelSwitch(
  triggerEl: HTMLElement | null,
  options: { targetModelHint?: string; targetEffort: HeatLevel }
): { ok: boolean; appliedLabel?: string } {
  const ctx = extractHostModelContext(triggerEl);
  if (!ctx || ctx.modelOptions.length === 0) return { ok: false };

  const effortSpec = HEAT_SPECS.find((h) => h.id === options.targetEffort) || HEAT_SPECS[0];
  const currentBase = (
    options.targetModelHint ||
    ctx.selectedModel?.label ||
    (triggerEl?.textContent || '').replace(/Extra High|High|Medium|Low|∨/gi, '').trim()
  )
    .replace(/\(.*?\)|Extra High|High|Medium|Low/gi, '')
    .trim();

  const baseWords = currentBase
    .toLowerCase()
    .split(/[\s·-]+/)
    .filter((w) => w.length >= 2);

  let best: HostModelOption | undefined;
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

  if (!best?.label) return { ok: false };

  try {
    if (ctx.setByLabel) {
      ctx.setByLabel(best.label, ctx.conversationId, false);
      return { ok: true, appliedLabel: best.label };
    }
    if (ctx.setCurrentByLabel) {
      ctx.setCurrentByLabel(best.label);
      return { ok: true, appliedLabel: best.label };
    }
    if (ctx.setSelected) {
      ctx.setSelected(best);
      return { ok: true, appliedLabel: best.label };
    }
  } catch {
    return { ok: false };
  }
  return { ok: false };
}

/**
 * 安全触发原生 /compact（100% 模拟用户 UI 输入，绝不覆盖用户未发送草稿，绝不拦截出站载荷）
 */
function triggerSafeCompact(scopeEl: HTMLElement | null): { ok: boolean; message: string } {
  const composer =
    scopeEl?.closest<HTMLElement>('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]') ||
    document.querySelector<HTMLElement>('.surface-composer-card, [data-testid="agent-input-box"]');

  const editor =
    composer?.querySelector<HTMLElement>('[data-lexical-editor="true"][contenteditable="true"], [contenteditable="true"][role="textbox"], [contenteditable="true"]') ||
    document.querySelector<HTMLElement>('[data-lexical-editor="true"][contenteditable="true"], [data-testid="agent-input-box"] [contenteditable="true"]');

  if (!editor) {
    navigator.clipboard?.writeText('/compact').catch(() => {});
    return { ok: false, message: '未定位到输入框，已复制 /compact 到剪贴板' };
  }

  const existing = (editor.textContent || '').replace(/\u200b/g, '').trim();
  if (existing.length > 0 && existing !== '/compact') {
    navigator.clipboard?.writeText('/compact').catch(() => {});
    return { ok: false, message: '输入框已有草稿未覆盖，已复制 /compact' };
  }

  editor.focus();
  if (existing !== '/compact') {
    try {
      document.execCommand('insertText', false, '/compact');
    } catch {
      editor.textContent = '/compact';
      editor.dispatchEvent(new InputEvent('input', { bubbles: true, data: '/compact', inputType: 'insertText' }));
    }
  }

  // 轮询选择原生斜杠命令候选并点击原生发送按钮
  let attempts = 0;
  const maxAttempts = 12;
  const tryCommit = () => {
    attempts++;
    const menuItems = Array.from(
      document.querySelectorAll<HTMLElement>('[role="option"], [role="menuitem"], [data-testid*="slash"], [data-testid*="command"]')
    );
    const compactOption = menuItems.find((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return false;
      const t = (el.textContent || '').toLowerCase();
      return t.includes('/compact') || /^\s*compact\b/.test(t);
    });
    if (compactOption) {
      compactOption.click();
    }

    const sendBtn =
      composer?.querySelector<HTMLButtonElement>('button[data-testid="send-button"], button[aria-label*="Send"], button[aria-label*="发送"]') ||
      document.querySelector<HTMLButtonElement>('button[data-testid="send-button"]');

    if (sendBtn && !sendBtn.disabled) {
      window.setTimeout(() => {
        if (!sendBtn.disabled) sendBtn.click();
      }, 60);
      return;
    }

    if (attempts < maxAttempts) {
      window.setTimeout(tryCommit, 75);
    } else {
      editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
    }
  };

  window.setTimeout(tryCommit, 110);
  return { ok: true, message: '已触发 /compact 压缩指令' };
}

/**
 * 宿主页面轻量非破坏式美化样式：
 * 严格禁止设置 position / transform / backdrop-filter / animation / z-index / overflow，
 * 绝不创建新 Containing Block，绝不覆盖 Floating UI / Radix 原生弹出菜单坐标。
 */
function buildHostSafeCss(isDark: boolean, enableHostTheme: boolean): string {
  const pressGlow = `
  [data-agy-prism-pressing="1"] {
    box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.55), 0 0 14px rgba(56, 189, 248, 0.30) !important;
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

  if (!enableHostTheme) return pressGlow;

  if (isDark) {
    return `${pressGlow}
    .surface-composer-card {
      border-radius: 18px !important;
      background: linear-gradient(180deg, rgba(24, 26, 33, 0.96) 0%, rgba(16, 17, 22, 0.98) 100%) !important;
      border: 1px solid rgba(255, 255, 255, 0.11) !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 12px 32px -8px rgba(0, 0, 0, 0.52) !important;
    }
    .surface-composer-card:focus-within {
      border-color: rgba(96, 165, 250, 0.44) !important;
      box-shadow: inset 0 1px 0 rgba(186, 224, 255, 0.18), 0 0 0 2px rgba(96, 165, 250, 0.14), 0 14px 36px -8px rgba(0, 0, 0, 0.62) !important;
    }
    .surface-composer-card [data-testid="agent-input-box"] {
      border-color: transparent !important;
      box-shadow: none !important;
      background: transparent !important;
    }
    [data-testid="user-message-bubble"] {
      border-radius: 14px !important;
      border: 1px solid rgba(255, 255, 255, 0.08) !important;
    }
    [data-testid="agent-response"] pre {
      border-radius: 12px !important;
      border: 1px solid rgba(255, 255, 255, 0.08) !important;
    }
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.24); border-radius: 999px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(96, 165, 250, 0.48); }`;
  }

  return `${pressGlow}
  .surface-composer-card {
    border-radius: 18px !important;
    background: linear-gradient(180deg, #ffffff 0%, #f7faff 100%) !important;
    border: 1px solid rgba(148, 163, 184, 0.28) !important;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.98), 0 10px 28px -8px rgba(15, 23, 42, 0.08), 0 2px 6px rgba(15, 23, 42, 0.03) !important;
  }
  .surface-composer-card:focus-within {
    border-color: rgba(59, 130, 246, 0.44) !important;
    box-shadow: inset 0 1px 0 #ffffff, 0 0 0 3px rgba(59, 130, 246, 0.09), 0 12px 32px -8px rgba(15, 23, 42, 0.11) !important;
  }
  .surface-composer-card [data-testid="agent-input-box"] {
    border-color: transparent !important;
    box-shadow: none !important;
    background: transparent !important;
  }
  [data-testid="user-message-bubble"] {
    border-radius: 14px !important;
    border: 1px solid rgba(148, 163, 184, 0.22) !important;
  }
  [data-testid="agent-response"] pre {
    border-radius: 12px !important;
    border: 1px solid rgba(148, 163, 184, 0.20) !important;
  }
  ::-webkit-scrollbar { width: 6px; height: 6px; }
  ::-webkit-scrollbar-thumb { background: rgba(100, 116, 139, 0.24); border-radius: 999px; }
  ::-webkit-scrollbar-thumb:hover { background: rgba(59, 130, 246, 0.46); }`;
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

    .unit-compact {
      display: none;
      align-items: center;
      gap: 2.5px;
      height: 19px;
      padding: 0 6px;
      margin: 0 1px;
      border-radius: 999px;
      border: 1px solid rgba(244, 63, 94, 0.45);
      background: linear-gradient(135deg, rgba(244, 63, 94, 0.22), rgba(249, 115, 22, 0.18));
      color: ${isDark ? '#fecdd3' : '#be123c'};
      font: 650 9.5px/1 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      white-space: nowrap;
      cursor: pointer;
      transition: filter 140ms ease;
    }
    .unit-compact.is-show { display: inline-flex; }
    .unit-compact:hover { filter: brightness(1.12); }

    .bar[data-density="compact"] .unit { padding: 0 3.5px; gap: 3px; }
    .bar[data-density="minimal"] .unit-speed,
    .bar[data-density="minimal"] .unit-tokens { display: none; }
  `;
}

function buildModelLabShadowCss(): string {
  return `
    *, *::before, *::after { box-sizing: border-box; }
    .mlab-popup {
      position: fixed;
      pointer-events: auto;
      width: 676px;
      max-width: calc(100vw - 24px);
      --p-surface: #141519;
      --p-surface-2: #1c1e25;
      --p-surface-3: #252832;
      --p-border: rgba(255, 255, 255, 0.11);
      --p-border-strong: rgba(255, 255, 255, 0.19);
      --p-text: #eceef2;
      --p-text-muted: #989fae;
      --p-text-dim: #666c7a;
      --p-accent: #3cc69e;
      color: #eceef2;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    }
    .mlab-shell { position: relative; }
    .mlab-trigger-bar {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      background: #18191f; border: 1px solid rgba(255,255,255,0.1); border-radius: 13px;
      padding: 7px 11px; margin-bottom: 7px; color: #eceef2; box-shadow: 0 10px 26px rgba(0,0,0,0.45);
    }
    .mlab-trigger-left { display: flex; align-items: center; gap: 7px; font-size: 12px; color: #989fae; }
    .mlab-trigger-right { display: flex; align-items: center; gap: 7px; }
    .mlab-stability-pill { font-size: 10.5px; font-weight: 600; padding: 2px 8px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.1); color: #989fae; }
    .mlab-stability-pill.is-volatile { background: rgba(244,200,106,0.15); border-color: rgba(244,200,106,0.42); color: #f4c86a; }
    .mlab-stability-pill.is-critical { background: rgba(251,113,133,0.2); border-color: rgba(251,113,133,0.55); color: #fda4af; }
    .mlab-active-pill { display: inline-flex; align-items: center; gap: 5px; background: #25272e; border: 1px solid rgba(255,255,255,0.12); color: #f3f4f6; border-radius: 9px; padding: 3px 9px; font-size: 11.5px; cursor: pointer; }
    .mlab-pill-sym { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 5px; background: rgba(60,198,158,0.2); border: 1px solid #3cc69e; color: #7be8c7; font-size: 10px; font-weight: 700; }
    .mlab-panel { position: relative; background: #141519; border: 1px solid rgba(255,255,255,0.11); border-radius: 18px; padding: 13px 15px 15px; box-shadow: 0 26px 68px rgba(0,0,0,0.72); overflow: hidden; }
    .mlab-panel[data-stability="critical"] { border-color: rgba(251,113,133,0.5); box-shadow: 0 0 28px rgba(251,113,133,0.2), 0 26px 68px rgba(0,0,0,0.72); }
    .mlab-panel.is-overload-shake { animation: apShake 85ms linear infinite; }
    @keyframes apShake { 0%{transform:translate(0,0)} 25%{transform:translate(-3px,2px)} 50%{transform:translate(3px,-2px)} 75%{transform:translate(-2px,-1px)} 100%{transform:translate(2px,2px)} }
    .mlab-panel-head { display: flex; align-items: center; gap: 7px; margin-bottom: 9px; }
    .mlab-head-title { font-size: 13.5px; font-weight: 600; }
    .mlab-head-hint { font-size: 10.5px; color: #666c7a; margin-left: auto; }
    .mlab-table-wrap { overflow-x: auto; }
    .mlab-grid { display: grid; grid-template-columns: repeat(18, minmax(22px, 1fr)); gap: 3px; }
    .mlab-f-grid { margin-top: 8px; }
    .mlab-recess { grid-column: 3 / 13; grid-row: 1 / 4; display: flex; flex-direction: column; justify-content: center; padding: 2px 8px 2px 10px; pointer-events: none; }
    .mlab-recess-brand { font-size: 19px; font-weight: 600; letter-spacing: -0.02em; }
    .mlab-recess-sub { font-size: 10.5px; color: #989fae; margin-top: 2px; }
    .mlab-bio-card { display: flex; align-items: center; gap: 9px; padding: 5px 9px; border-radius: 11px; background: #1c1e25; border: 1px solid rgba(255,255,255,0.16); }
    .mlab-bio-badge { width: 38px; height: 38px; border-radius: 9px; display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0; border: 1.5px solid rgba(255,255,255,0.2); background: #252832; }
    .mlab-bio-badge.tone-mint { background: rgba(60,198,158,0.2); border-color: #3cc69e; }
    .mlab-bio-badge.tone-violet { background: rgba(164,111,242,0.22); border-color: #a46ff2; }
    .mlab-bio-badge.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; }
    .mlab-bio-badge.tone-amber { background: rgba(244,200,106,0.2); border-color: #f4c86a; }
    .mlab-bio-badge.tone-radio { background: rgba(200,201,70,0.22); border-color: #c8c946; }
    .mlab-bio-z { font-size: 8px; opacity: 0.72; line-height: 1; }
    .mlab-bio-sym { font-size: 14px; font-weight: 700; line-height: 1.1; }
    .mlab-bio-body { min-width: 0; flex: 1; }
    .mlab-bio-head { display: flex; align-items: baseline; gap: 5px; font-size: 11.5px; }
    .mlab-bio-en { font-size: 10px; color: #989fae; }
    .mlab-bio-tag { font-size: 9.5px; padding: 1px 5px; border-radius: 99px; background: rgba(148,163,184,0.16); color: #cbd5e1; }
    .mlab-bio-mass { font-size: 9.5px; color: #666c7a; margin-left: auto; }
    .mlab-bio-intro { font-size: 10.5px; color: #cbd5e1; margin-top: 2px; line-height: 1.3; }
    .mlab-bio-quota { font-size: 10px; color: #4ee2b5; margin-top: 2px; }
    .mlab-range-marker { display: grid; place-items: center; font-size: 8px; color: #5e626c; }
    .mlab-cell { appearance: none; aspect-ratio: 1; border-radius: 6px; border: 1px solid rgba(255,255,255,0.05); background: #1e2026; color: #e1e3e8; font-size: 10px; font-weight: 500; padding: 0; display: grid; place-items: center; cursor: pointer; transition: transform 130ms ease, background 130ms ease, border-color 130ms ease, box-shadow 140ms ease; }
    .mlab-cell:hover { transform: translateY(-2px) scale(1.1); background: #2a2d37; border-color: rgba(255,255,255,0.22); z-index: 2; }
    .mlab-cell.is-picked-flash { opacity: 0.22; transform: scale(0.92); }
    .mlab-cell.is-ripple-pulse { transform: scale(1.08); border-color: rgba(125,211,252,0.58); box-shadow: 0 0 10px rgba(56,189,248,0.34); }
    .mlab-cell.is-featured.tone-mint { background: rgba(60,198,158,0.18); border-color: #3cc69e; color: #ecfff9; box-shadow: 0 0 10px rgba(60,198,158,0.24); }
    .mlab-cell.is-featured.tone-violet { background: rgba(164,111,242,0.22); border-color: #a46ff2; color: #f7f0ff; box-shadow: 0 0 10px rgba(164,111,242,0.28); }
    .mlab-cell.is-featured.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; color: #fff5f0; box-shadow: 0 0 10px rgba(227,110,69,0.26); }
    .mlab-console { display: flex; align-items: flex-end; gap: 12px; margin-top: 12px; flex-wrap: wrap; }
    .mlab-flask-slot { position: relative; width: 70px; height: 80px; flex-shrink: 0; }
    .mlab-flask-mount { position: relative; z-index: 1; width: 100%; height: 100%; }
    .flask-svg { width: 100%; height: 100%; overflow: visible; }
    .flask-outline { stroke: #7a7e87; }
    .mlab-burner-glow { position: absolute; left: 8px; right: 8px; bottom: -2px; height: 14px; border-radius: 50%; filter: blur(7px); opacity: 0; transition: opacity 220ms ease; pointer-events: none; }
    .mlab-flask-slot[data-heat="medium"] .mlab-burner-glow { opacity: 0.55; background: radial-gradient(circle, rgba(244,200,106,0.9), transparent 70%); }
    .mlab-flask-slot[data-heat="high"] .mlab-burner-glow { opacity: 0.85; background: radial-gradient(circle, rgba(249,115,22,0.95), transparent 72%); }
    .mlab-flask-slot[data-heat="xhigh"] .mlab-burner-glow { opacity: 0.96; background: radial-gradient(circle, rgba(192,132,252,0.98), rgba(244,114,182,0.55), transparent 72%); }
    .mlab-controls { flex: 1; min-width: 240px; display: flex; flex-direction: column; gap: 8px; }
    .mlab-slots-row { display: flex; gap: 6px; }
    .mlab-slot { width: 32px; height: 32px; border-radius: 8px; border: 1px dashed rgba(255,255,255,0.18); background: rgba(255,255,255,0.02); display: grid; place-items: center; font-size: 11.5px; font-weight: 600; color: #fff; }
    .mlab-slot.is-filled { border-style: solid; cursor: pointer; }
    .mlab-slot.tone-neutral { background: #262830; border-color: #4a4e5a; }
    .mlab-slot.tone-mint { background: rgba(60,198,158,0.22); border-color: #3cc69e; }
    .mlab-slot.tone-violet { background: rgba(164,111,242,0.24); border-color: #a46ff2; }
    .mlab-slot.tone-coral { background: rgba(227,110,69,0.24); border-color: #e36e45; }
    .mlab-slot.tone-amber { background: rgba(244,200,106,0.22); border-color: #f4c86a; }
    .mlab-slot.tone-radio { background: rgba(200,201,70,0.22); border-color: #c8c946; color: #f6fbab; }
    .mlab-heat-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .mlab-heat-label { font-size: 11px; color: #989fae; font-weight: 600; }
    .mlab-heat-seg { display: inline-flex; background: #1c1e25; border: 1px solid rgba(255,255,255,0.09); border-radius: 9px; padding: 2px; gap: 2px; }
    .mlab-heat-btn { border: 1px solid transparent; background: transparent; color: #989fae; border-radius: 7px; padding: 3px 8px; font-size: 11px; font-weight: 600; cursor: pointer; transition: all 160ms ease; }
    .mlab-heat-btn.is-active[data-heat="low"] { background: #21324b; border-color: rgba(138,180,248,0.38); color: #94bff9; }
    .mlab-heat-btn.is-active[data-heat="medium"] { background: #3f331e; border-color: rgba(244,200,106,0.42); color: #f4c86a; }
    .mlab-heat-btn.is-active[data-heat="high"] { background: #4a291f; border-color: rgba(242,155,126,0.42); color: #f29b7e; }
    .mlab-heat-btn.is-active[data-heat="xhigh"] { background: #3b1d52; border-color: rgba(192,132,252,0.55); color: #e9d5ff; }
    .mlab-chaos-btn { border: 1px solid rgba(251,113,133,0.38); background: rgba(251,113,133,0.14); color: #fda4af; border-radius: 7px; padding: 3px 7px; font-size: 11px; font-weight: 600; cursor: pointer; }
    .mlab-clear-btn { border: none; background: transparent; color: #666c7a; font-size: 11px; cursor: pointer; padding: 3px 5px; }
    .mlab-action-col { margin-left: auto; }
    .mlab-brew-btn { border: none; border-radius: 999px; padding: 8px 18px; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: all 200ms ease; }
    .mlab-brew-btn[data-heat="low"] { background: linear-gradient(135deg, #93bef6, #a4c8f9); color: #0d1829; }
    .mlab-brew-btn[data-heat="medium"] { background: linear-gradient(135deg, #ebc372, #f5d38c); color: #241a08; }
    .mlab-brew-btn[data-heat="high"] { background: linear-gradient(135deg, #e6a896, #f0b6a5); color: #26110b; }
    .mlab-brew-btn[data-heat="xhigh"] { background: linear-gradient(135deg, #c084fc, #f472b6); color: #1c0826; }
    .mlab-brew-btn.is-danger { background: linear-gradient(135deg, #fb7185, #f97316) !important; color: #fff !important; }
    .mlab-birth-toast { position: absolute; top: 10px; right: 12px; display: flex; align-items: center; gap: 10px; background: #18191e; border: 1px solid #353740; border-radius: 13px; padding: 9px 12px; box-shadow: 0 16px 40px rgba(0,0,0,0.65); color: #f8fafc; opacity: 0; transform: translateY(-6px); transition: all 220ms ease; z-index: 20; }
    .mlab-birth-toast.is-visible { opacity: 1; transform: translateY(0); }
    .mlab-toast-badge { width: 34px; height: 34px; border-radius: 9px; display: grid; place-items: center; font-weight: 700; border: 1.5px solid transparent; }
    .mlab-toast-badge.tone-coral { background: #462218; border-color: #e36e45; }
    .mlab-toast-badge.tone-violet { background: #35234e; border-color: #a478f0; }
    .mlab-toast-badge.tone-mint { background: #143831; border-color: #3cc69e; }
    .mlab-toast-badge.tone-amber { background: #3f331e; border-color: #f4c86a; }
    .mlab-toast-name { font-size: 12.5px; font-weight: 600; }
    .mlab-toast-sub { font-size: 10.5px; color: #9ca3af; }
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
  let vizStyle: ContextVizStyle = readPref<ContextVizStyle>(LS_VIZ_KEY, vizIds, 'vial');
  let subTrack: SubTrackMode = 'comp';
  let trendMode: TrendMode = 'total';
  let speedChart: SpeedChartMode = readPref<SpeedChartMode>(LS_SPEED_CHART_KEY, ['line', 'bar'], 'line');
  let heatmapMetric: HeatmapMetric = readPref<HeatmapMetric>(LS_HM_METRIC_KEY, ['tokens', 'requests', 'cost'], 'tokens');
  let usageFilter: UsageFilterScope = 'all';
  let usageView: UsageDetailView = 'requests';

  const observedComposers = new WeakSet<HTMLElement>();

  // 1. 注入轻量安全宿主样式（零布局/定位污染）
  const styleEl = document.createElement('style');
  styleEl.id = STYLE_ID;
  styleEl.textContent = buildHostSafeCss(resolveIsDark(CFG.themeMode), CFG.flags.theme);
  document.head.appendChild(styleEl);
  disposers.push(() => styleEl.remove());

  const readActiveConversationId = (): string | undefined => {
    const trigger = document.querySelector<HTMLElement>(
      '[data-testid="model-selector-trigger"], button[aria-label^="Select model"]'
    );
    return extractHostModelContext(trigger)?.conversationId;
  };

  const pullTelemetry = (forceRefresh = false) => {
    if (typeof window.__agyPrismLayer2Bridge === 'function') {
      try {
        const conversationId = readActiveConversationId();
        if (conversationId) lastTrackedConversationId = conversationId;
        window.__agyPrismLayer2Bridge(
          JSON.stringify({ docGen: CFG.docGen, type: 'pull_metrics', forceRefresh, conversationId })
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
      const btnRect = anchorBtn.getBoundingClientRect();
      const boxRect = composerBox ? composerBox.getBoundingClientRect() : anchorHostEl.getBoundingClientRect();
      const panelW = Math.min(getPopoverWidth(openPopoverKind), window.innerWidth - 24);

      // 水平对齐：优先贴近被点按钮（宽屏用量弹框向对话框中心居中对齐且绝不越界）
      const desiredLeft =
        openPopoverKind === 'usage'
          ? boxRect.left + (boxRect.width - panelW) * 0.5
          : btnRect.left - 14;
      const left = Math.max(12, Math.min(window.innerWidth - panelW - 12, desiredLeft));
      const bottom = Math.max(12, window.innerHeight - boxRect.top + 10);
      const maxH = Math.max(260, Math.min(window.innerHeight - 32, boxRect.top - 18));

      const bodyHtml = renderPopoverBodyHtml({
        kind: openPopoverKind,
        isDark,
        session: s,
        usageBundle: telemetry?.usageBundle ?? null,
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
        <section class="cv-panel" data-pop-kind="${openPopoverKind}" style="left:${left}px;bottom:${bottom}px;max-height:${maxH}px;" role="dialog">
          <div class="cv-body">${bodyHtml}</div>
        </section>
      `;

      // 上下文专属弹框挂载 7 种可切换可视化引擎
      if (openPopoverKind === 'context') {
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

      // 上下文弹框：≥80% 一键安全压缩
      shadow.querySelector('[data-act="compact"]')?.addEventListener('click', () => {
        const res = triggerSafeCompact(openPopoverHostBar || anchorHostEl);
        if (res.ok) {
          closePopover();
        } else {
          compactNotice = res.message;
          renderPop();
        }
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

  // 3. 长按模型按钮 / 点 ✦ 打开 Shadow DOM 隔离的 118 格 Model Lab 元素周期表
  const openModelLabPopup = (triggerEl: HTMLElement) => {
    if (openMlabHost) {
      closeModelLabPopup();
      return;
    }
    closePopover();
    closeCtxMenu();

    const host = document.createElement('div');
    host.id = MLAB_HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483050;pointer-events:none;';
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = buildModelLabShadowCss();
    const mount = document.createElement('div');
    mount.className = 'mlab-popup';

    const composerBox = triggerEl.closest<HTMLElement>(
      '.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'
    );
    const r = triggerEl.getBoundingClientRect();
    const boxRect = composerBox ? composerBox.getBoundingClientRect() : r;
    const popupW = Math.min(676, window.innerWidth - 24);
    const left = Math.max(12, Math.min(window.innerWidth - popupW - 12, r.left - 16));
    const bottom = Math.max(12, window.innerHeight - boxRect.top + 10);
    mount.style.left = `${left}px`;
    mount.style.bottom = `${bottom}px`;

    shadow.appendChild(style);
    shadow.appendChild(mount);
    document.body.appendChild(host);
    openMlabHost = host;

    activeMlabWidget = new ModelLabWidget(mount, {
      onModelPicked: (modelName, heat) => {
        applyHostModelSwitch(triggerEl, { targetModelHint: modelName, targetEffort: heat });
      }
    });
    activeMlabWidget.setAnimated(true);
    if (telemetry?.models) {
      activeMlabWidget.setModels(telemetry.models);
    }
    pullTelemetry(false);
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
        const col = pct >= 80 ? '#f43f5e' : pct >= 60 ? '#f59e0b' : isDark ? '#22c55e' : '#16a34a';
        ctxFg.setAttribute('stroke-dasharray', circ.toFixed(2));
        ctxFg.setAttribute('stroke-dashoffset', (circ * (1 - frac)).toFixed(2));
        ctxFg.setAttribute('stroke', col);
      }
    }
    if (ctxVal) ctxVal.textContent = hasCtx ? `${Math.round(pct)}%` : '--%';
    if (ctxBtn) {
      ctxBtn.title = hasCtx
        ? `当前上下文：${pct}%（${fmtNum(used)} / ${fmtNum(max)}）· 缓存命中 ${s?.cacheHitRate ?? 0}% · 点击展开上下文监控`
        : '当前会话上下文尚未就绪 · 点击查看';
    }

    // 超过 80% 时紧邻上下文显现「压缩」微按钮
    const compactBtn = root.querySelector<HTMLButtonElement>('.unit-compact');
    if (compactBtn) {
      const show = hasCtx && pct >= 80;
      compactBtn.classList.toggle('is-show', show);
      if (show) {
        compactBtn.title = `上下文已达 ${pct}%，点击安全触发 /compact 压缩`;
      }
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
    if (tokVal) tokVal.textContent = sessionTokens > 0 ? fmtNum(sessionTokens) : '--';
    if (tokBtn) {
      tokBtn.title =
        s && sessionTokens > 0
          ? `本次会话总计：${fmtNum(sessionTokens)}（估 ${fmtCost(s.estimatedCostUsd)}）· 点击查看 53 周热力图与请求明细`
          : '点击查看 53 周用量热力图与请求明细';
    }
  };

  const syncComposerAnchors = () => {
    const triggers = document.querySelectorAll<HTMLElement>(
      '[data-testid="model-selector-trigger"], button[aria-label^="Select model"]'
    );
    const isDark = resolveIsDark(CFG.themeMode);

    for (const trigger of triggers) {
      if (trigger.closest('[data-testid="subagent-tab-conversation"]')) continue;
      const trRect = trigger.getBoundingClientRect();
      if (trRect.width === 0 && trRect.height === 0) continue;

      const cid = extractHostModelContext(trigger)?.conversationId;
      if (cid && lastTrackedConversationId && cid !== lastTrackedConversationId) {
        lastTrackedConversationId = cid;
        pullTelemetry(false);
      }

      // 绑定长按弹出 Model Lab（短按完全保留原生菜单）
      if (CFG.flags.effortSlider && !trigger.hasAttribute(LONGPRESS_BOUND_ATTR)) {
        trigger.setAttribute(LONGPRESS_BOUND_ATTR, '1');
        let pressTimer: number | null = null;
        let suppressNextClick = false;

        const clearPress = () => {
          if (pressTimer !== null) {
            window.clearTimeout(pressTimer);
            pressTimer = null;
          }
          trigger.removeAttribute('data-agy-prism-pressing');
        };

        trigger.addEventListener('pointerdown', (ev) => {
          if ((ev as PointerEvent).button !== 0) return;
          suppressNextClick = false;
          trigger.setAttribute('data-agy-prism-pressing', '1');
          pressTimer = window.setTimeout(() => {
            pressTimer = null;
            suppressNextClick = true;
            trigger.removeAttribute('data-agy-prism-pressing');
            openModelLabPopup(trigger);
          }, 340);
        });
        trigger.addEventListener('pointerup', clearPress);
        trigger.addEventListener('pointerleave', clearPress);
        trigger.addEventListener('pointercancel', clearPress);
        trigger.addEventListener(
          'click',
          (ev) => {
            if (suppressNextClick) {
              suppressNextClick = false;
              ev.preventDefault();
              ev.stopPropagation();
            }
          },
          true
        );
      }

      if (!CFG.flags.vial) continue;
      const found = findHorizontalAnchor(trigger);
      if (!found) continue;
      const { container, anchorNode } = found;
      const composer = trigger.closest<HTMLElement>('.surface-composer-card, [data-testid="agent-input-box"]');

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
            <button type="button" class="unit-compact" aria-label="压缩上下文">⚡ 压缩</button>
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

        const compactBtn = shadow.querySelector<HTMLButtonElement>('.unit-compact');
        compactBtn?.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const res = triggerSafeCompact(hostRef);
          const orig = compactBtn.textContent || '⚡ 压缩';
          compactBtn.textContent = res.ok ? '✓ 已发' : '有草稿';
          compactBtn.title = res.message;
          window.setTimeout(() => {
            compactBtn.textContent = orig;
          }, 1800);
        });

        if (composer && typeof ResizeObserver !== 'undefined' && !observedComposers.has(composer)) {
          observedComposers.add(composer);
          const ro = new ResizeObserver(() => {
            const curBar = container.querySelector<HTMLElement>(`:scope > [${INLINE_BAR_ATTR}]`);
            if (curBar) applyBarDensity(curBar, composer);
          });
          ro.observe(composer);
          disposers.push(() => ro.disconnect());
        }
      }
      applyBarDensity(barHost, composer);
      updateInlineMonitorVisual(barHost);
    }
  };

  // 点击外部或按 Escape 关闭浮层（兼容 Shadow DOM composedPath）
  addListener(document, 'mousedown', (ev) => {
    const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [ev.target];
    const inPop = openPopoverHost ? path.includes(openPopoverHost) : false;
    const inBar = path.some((n) => n instanceof HTMLElement && n.hasAttribute(INLINE_BAR_ATTR));
    const inMlab = openMlabHost ? path.includes(openMlabHost) : false;
    const inMenu = openMenuHost ? path.includes(openMenuHost) : false;

    if (openPopoverHost && !inPop && !inBar) closePopover();
    if (openMlabHost && !inMlab) closeModelLabPopup();
    if (openMenuHost && !inMenu) closeCtxMenu();
  });
  addListener(document, 'keydown', (ev) => {
    if ((ev as KeyboardEvent).key === 'Escape') {
      closePopover();
      closeModelLabPopup();
      closeCtxMenu();
    }
  });

  // 5. Shadow DOM 隔离的右键 /btw 与快捷斜杠菜单
  if (CFG.flags.contextMenuBtw) {
    const fillSlash = (cmd: string) => {
      const box = document.querySelector<HTMLElement>(
        '[data-testid="agent-input-box"] [contenteditable="true"], [contenteditable="true"][role="textbox"]'
      );
      if (!box) return;
      box.focus();
      try {
        document.execCommand('insertText', false, `${cmd} `);
      } catch {
        box.textContent = `${cmd} `;
        box.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };

    addListener(document, 'contextmenu', (ev) => {
      const me = ev as MouseEvent;
      const sel = window.getSelection ? String(window.getSelection() || '').trim() : '';
      if (!sel) return;
      me.preventDefault();
      closeCtxMenu();

      const host = document.createElement('div');
      host.id = MENU_HOST_ID;
      host.style.cssText = 'position:fixed;inset:0;z-index:2147483100;pointer-events:none;';
      const shadow = host.attachShadow({ mode: 'open' });
      const left = Math.min(window.innerWidth - 200, me.clientX);
      const top = Math.min(window.innerHeight - 210, me.clientY);
      shadow.innerHTML = `
        <style>${buildCtxMenuShadowCss(resolveIsDark(CFG.themeMode))}</style>
        <div class="menu" style="left:${left}px;top:${top}px;">
          <button type="button" data-act="copy"><span>复制选中文本</span><span>⌘C</span></button>
          <button type="button" data-act="btw"><span>用 /btw 侧边追问</span><span>✦</span></button>
          <hr/>
          <button type="button" data-act="/plan"><span>填入 /plan</span><span>规划</span></button>
          <button type="button" data-act="/compact"><span>填入 /compact</span><span>压缩</span></button>
          <button type="button" data-act="/learn"><span>填入 /learn</span><span>沉淀</span></button>
          <button type="button" data-act="/grill-me"><span>填入 /grill-me</span><span>评审</span></button>
        </div>
      `;
      document.body.appendChild(host);
      openMenuHost = host;

      shadow.querySelector('.menu')?.addEventListener('click', (cev) => {
        const btn = (cev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-act]');
        if (!btn) return;
        const act = btn.dataset.act || '';
        if (act === 'copy') navigator.clipboard?.writeText(sel).catch(() => {});
        else if (act === 'btw') {
          const nativeBtw = document.querySelector<HTMLElement>('[data-testid="selection-btw-button"]');
          if (nativeBtw) nativeBtw.click();
          else fillSlash(`/btw 关于「${sel.slice(0, 120)}」：`);
        } else if (act.startsWith('/')) {
          fillSlash(act);
        }
        closeCtxMenu();
      });
    });
  }

  // 接收 Sidecar 推送的完整只读遥测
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
  };
  disposers.push(() => {
    delete window.__agyPrismLayer2PushTelemetry;
  });

  // 防抖 MutationObserver 守护内嵌监控条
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

  const pollTimer = window.setInterval(() => pullTelemetry(false), 60_000);
  disposers.push(() => window.clearInterval(pollTimer));

  syncComposerAnchors();
  window.setTimeout(() => pullTelemetry(false), 100);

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
