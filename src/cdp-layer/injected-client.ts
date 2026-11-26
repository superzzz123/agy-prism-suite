// Layer 2 净室宿主页内运行客户端（100% Shadow DOM 物理隔离，零 GPL 源码、零布局重叠）
// 能力：
// 1. 安全克制的光学棱镜宿主配色（绝不注入 backdrop-filter/position/transform 劫持，绝不破坏宿主原生菜单定位）
// 2. 对话框模型选择正右侧独立 Shadow DOM 扁平 3 单元：上下文环 + 吐字速度 + 本次会话总计（不含周额度）
// 3. 参考 antigravity-context-viewer 的 Shadow DOM 三页签驾驶舱弹出面板 + 美化动态硼硅玻璃试管 + 全景脉冲趋势 + 4 档切工滑轨
// 4. 长按模型名称（340ms）或点面板 ✦ 弹出 Shadow DOM 隔离的 118 格 Model Lab 元素周期表
// 5. Shadow DOM 隔离的右键 /btw 与快捷斜杠菜单

import { ContextVialCanvas } from '../app-ui/flask-vial.js';
import { ModelLabWidget } from '../app-ui/model-lab.js';
import { HEAT_SPECS, type HeatLevel } from '../shared/elements-catalog.js';
import type { ModelQuotaItem, PluginSettings, QuotaGroupItem, SessionMetrics } from '../shared/types.js';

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

type PopTab = 'session' | 'speed' | 'tokens';
type SubTrackMode = 'comp' | 'cache';
type TrendMode = 'total' | 'delta';

const STYLE_ID = 'agy-prism-l2-style';
const INLINE_BAR_ATTR = 'data-agy-prism-inline-monitor';
const LONGPRESS_BOUND_ATTR = 'data-agy-prism-lp-bound';
const POPOVER_HOST_ID = 'agy-prism-l2-popover-host';
const MLAB_HOST_ID = 'agy-prism-l2-mlab-host';
const MENU_HOST_ID = 'agy-prism-l2-ctxmenu-host';

const LEGACY_IDS = [
  STYLE_ID,
  POPOVER_HOST_ID,
  MLAB_HOST_ID,
  MENU_HOST_ID,
  'agy-prism-l2-popover',
  'agy-prism-l2-mlab-popup',
  'agy-prism-l2-ctxmenu'
];

const CAT_COLORS = ['#38bdf8', '#a78bfa', '#14b8a6', '#f59e0b', '#fb7185', '#60a5fa'];

function esc(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtNum(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(1)}K`;
  return `${sign}${Math.round(abs)}`;
}

function fmtCost(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0) return '$0.00';
  if (usd < 0.01) return `$${usd.toFixed(4)}`;
  return `$${usd.toFixed(2)}`;
}

function fmtSec(ms: number | null): string {
  if (!ms || ms <= 0) return '--';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function fmtAgo(tsMs: number | undefined): string {
  if (!tsMs) return '';
  const diff = Math.max(0, Date.now() - tsMs);
  if (diff < 15_000) return '刚刚';
  if (diff < 60_000) return `${Math.floor(diff / 1000)}秒前`;
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}分前`;
  return `${Math.floor(diff / 3_600_000)}时前`;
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
    /* 光学切面对话框与消息气泡（零布局属性干预，绝不破坏原生菜单定位） */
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
  /* 白昼冷晶对话框与消息气泡（零布局属性干预，绝不破坏原生菜单定位） */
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
      height: 23px;
      padding: 0 5px;
      margin: 0;
      border: 1px solid transparent;
      border-radius: 6px;
      background: transparent;
      color: ${fg};
      font: 500 11px/1 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.01em;
      white-space: nowrap;
      cursor: pointer;
      transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
    }
    .unit:hover {
      background: ${hoverBg};
      color: ${fgStrong};
    }
    .unit[aria-expanded="true"] {
      background: ${activeBg};
      border-color: ${activeBorder};
      color: ${fgStrong};
    }
    .ring-svg {
      width: 15px;
      height: 15px;
      display: block;
      flex-shrink: 0;
      overflow: visible;
    }
    .ring-svg .tr { fill: none; stroke: ${ringTrack}; stroke-width: 2; }
    .ring-svg .fg {
      fill: none; stroke-width: 2; stroke-linecap: round;
      transition: stroke-dashoffset 240ms ease, stroke 160ms ease;
    }
    .val-strong { font-weight: 600; color: ${fgStrong}; }
    .val-soft { font-weight: 500; color: ${fg}; }
    .ico { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .ico-purple { color: ${purple}; }

    .bar[data-density="compact"] .unit { padding: 0 3.5px; gap: 3px; }
    .bar[data-density="minimal"] .unit-speed,
    .bar[data-density="minimal"] .unit-tokens { display: none; }
  `;
}

function buildPopoverShadowCss(isDark: boolean): string {
  const panelBg = isDark ? 'rgba(18, 20, 27, 0.98)' : 'rgba(255, 255, 255, 0.98)';
  const cardBg = isDark ? 'rgba(255, 255, 255, 0.036)' : '#f8fafc';
  const subCardBg = isDark ? 'rgba(255, 255, 255, 0.032)' : '#ffffff';
  const border = isDark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(148, 163, 184, 0.26)';
  const borderSub = isDark ? 'rgba(255, 255, 255, 0.075)' : 'rgba(148, 163, 184, 0.17)';
  const text = isDark ? '#eceef2' : '#0f172a';
  const muted = isDark ? '#989fae' : '#64748b';
  const hoverBg = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.055)';
  const trackBg = isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(15, 23, 42, 0.08)';
  const rim = isDark
    ? 'linear-gradient(90deg, transparent 8%, rgba(147, 197, 253, 0.42) 50%, transparent 92%)'
    : 'linear-gradient(90deg, transparent 8%, rgba(56, 189, 248, 0.48) 50%, transparent 92%)';

  return `
    *, *::before, *::after { box-sizing: border-box; }
    .cv-panel {
      position: fixed;
      pointer-events: auto;
      width: 456px;
      max-width: calc(100vw - 24px);
      display: flex;
      flex-direction: column;
      background: ${panelBg};
      border: 1px solid ${border};
      border-radius: 13px;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${isDark ? '0.10' : '0.96'}),
        0 20px 50px -10px rgba(15, 23, 42, ${isDark ? '0.72' : '0.19'}),
        0 3px 12px rgba(15, 23, 42, ${isDark ? '0.32' : '0.05'});
      color: ${text};
      font: 11px/1.4 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      overflow: hidden;
    }
    .cv-panel::before {
      content: "";
      position: absolute;
      left: 22px;
      right: 22px;
      top: 0;
      height: 1px;
      background: ${rim};
      pointer-events: none;
      z-index: 3;
    }

    /* 固定顶栏 */
    .cv-header {
      flex: 0 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 9px 12px 7px;
      border-bottom: 1px solid ${borderSub};
    }
    .cv-head-left {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      flex: 1;
    }
    .cv-head-title {
      font-size: 12px;
      font-weight: 650;
      letter-spacing: -0.01em;
      color: ${text};
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .cv-pill {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      flex-shrink: 0;
      font-size: 9.5px;
      font-weight: 600;
      line-height: 1.2;
      padding: 1.5px 6px;
      border-radius: 999px;
      border: 1px solid ${borderSub};
      background: ${cardBg};
      color: ${muted};
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .cv-pill.is-ok {
      background: rgba(16, 185, 129, 0.14);
      border-color: rgba(16, 185, 129, 0.34);
      color: ${isDark ? '#6ee7b7' : '#047857'};
    }
    .cv-pill.is-warn {
      background: rgba(245, 158, 11, 0.14);
      border-color: rgba(245, 158, 11, 0.38);
      color: ${isDark ? '#fcd34d' : '#b45309'};
    }
    .cv-pill.is-danger {
      background: rgba(244, 63, 94, 0.14);
      border-color: rgba(244, 63, 94, 0.40);
      color: ${isDark ? '#fda4af' : '#be123c'};
    }
    .cv-head-actions {
      display: flex;
      align-items: center;
      gap: 3px;
      flex-shrink: 0;
    }
    .cv-icon-btn {
      display: inline-grid;
      place-items: center;
      width: 22px;
      height: 22px;
      padding: 0;
      margin: 0;
      border-radius: 6px;
      border: 1px solid transparent;
      background: transparent;
      color: ${muted};
      font-size: 12px;
      line-height: 1;
      cursor: pointer;
      transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
    }
    .cv-icon-btn:hover {
      background: ${hoverBg};
      color: ${text};
      border-color: ${borderSub};
    }

    /* 3 分页标签条 */
    .cv-tabs {
      flex: 0 0 auto;
      display: flex;
      align-items: center;
      gap: 2px;
      padding: 4px 12px 0;
      border-bottom: 1px solid ${borderSub};
    }
    .cv-tab {
      position: relative;
      border: none;
      margin: 0;
      background: transparent;
      color: ${muted};
      font: 600 10.5px/1.2 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      padding: 5px 9px 7px;
      cursor: pointer;
      transition: color 140ms ease;
    }
    .cv-tab:hover { color: ${text}; }
    .cv-tab.is-active { color: ${text}; }
    .cv-tab.is-active::after {
      content: "";
      position: absolute;
      left: 7px;
      right: 7px;
      bottom: -1px;
      height: 2px;
      border-radius: 2px;
      background: linear-gradient(90deg, #14b8a6, #38bdf8);
    }
    .cv-tabs-meta {
      margin-left: auto;
      font-size: 9.5px;
      color: ${muted};
      padding-bottom: 5px;
      font-variant-numeric: tabular-nums;
    }

    /* 主体区正常块级流，绝对零重叠 */
    .cv-body {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overflow-x: hidden;
      display: block;
      padding: 10px 12px 11px;
    }
    .cv-body::-webkit-scrollbar { width: 4px; }
    .cv-body::-webkit-scrollbar-thumb { background: ${border}; border-radius: 99px; }

    .cv-card {
      display: block;
      background: ${cardBg};
      border: 1px solid ${borderSub};
      border-radius: 10px;
      padding: 9px 11px;
      margin-bottom: 8px;
    }
    .cv-card:last-child { margin-bottom: 0; }

    .cv-sec-title {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 6px;
      font-size: 10px;
      font-weight: 600;
      color: ${muted};
    }
    .cv-meta-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 5px;
      margin-bottom: 8px;
    }
    .cv-model-badge {
      display: inline-block;
      font-size: 9.5px;
      font-weight: 600;
      line-height: 1.25;
      padding: 1.5px 7px;
      border-radius: 5px;
      background: ${isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(14, 165, 233, 0.11)'};
      border: 1px solid ${isDark ? 'rgba(56, 189, 248, 0.34)' : 'rgba(14, 165, 233, 0.28)'};
      color: ${isDark ? '#7dd3fc' : '#0369a1'};
    }

    /* 左侧光学玻璃试管 + 右侧核心指标双列 Grid */
    .cv-hero-grid {
      display: grid;
      grid-template-columns: 66px minmax(0, 1fr);
      gap: 11px;
      align-items: center;
    }
    .cv-vial-col {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }
    canvas.cv-vial-canvas {
      width: 64px;
      height: 122px;
      display: block;
    }
    .cv-vial-caption {
      font-size: 9px;
      color: ${muted};
      margin-top: 2px;
      line-height: 1.2;
      white-space: nowrap;
    }
    .cv-hero-right { min-width: 0; display: block; }
    .cv-nums-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 2px;
    }
    .cv-used-big {
      font-size: 17.5px;
      font-weight: 700;
      line-height: 1.15;
      letter-spacing: -0.025em;
      font-variant-numeric: tabular-nums;
      color: ${text};
    }
    .cv-limit-sub {
      font-size: 10.5px;
      font-weight: 500;
      color: ${muted};
      font-variant-numeric: tabular-nums;
    }
    .cv-rem-line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 10px;
      font-weight: 600;
      color: ${isDark ? '#5eead4' : '#0f766e'};
      font-variant-numeric: tabular-nums;
      margin-bottom: 8px;
    }
    .cv-eta-hint {
      font-size: 9.5px;
      font-weight: 500;
      color: ${muted};
    }

    /* 双轨进度条与小分段切换 */
    .cv-track-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 4px;
    }
    .cv-lbl { font-size: 9.5px; color: ${muted}; }
    .cv-seg {
      display: inline-flex;
      align-items: center;
      padding: 1.5px;
      border-radius: 5px;
      gap: 1.5px;
      background: ${isDark ? 'rgba(0, 0, 0, 0.28)' : 'rgba(15, 23, 42, 0.06)'};
      border: 1px solid ${borderSub};
      flex-shrink: 0;
    }
    .cv-seg button {
      border: none;
      margin: 0;
      background: transparent;
      color: ${muted};
      font: 600 9.5px/1.2 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      padding: 1.5px 5.5px;
      border-radius: 3.5px;
      cursor: pointer;
      white-space: nowrap;
    }
    .cv-seg button.is-active {
      background: ${isDark ? 'rgba(255, 255, 255, 0.14)' : '#ffffff'};
      color: ${text};
      box-shadow: 0 1px 2px rgba(15, 23, 42, ${isDark ? '0.35' : '0.08'});
    }
    .cv-main-track {
      position: relative;
      height: 8px;
      border-radius: 999px;
      overflow: hidden;
      background: ${trackBg};
      display: flex;
      width: 100%;
    }
    .cv-zone-warn {
      position: absolute; left: 60%; width: 20%; top: 0; bottom: 0;
      background: rgba(245, 158, 11, 0.16); pointer-events: none;
    }
    .cv-zone-crit {
      position: absolute; left: 80%; width: 20%; top: 0; bottom: 0;
      background: rgba(244, 63, 94, 0.20); pointer-events: none;
    }
    .cv-seg-bar { position: relative; z-index: 1; display: block; height: 100%; flex-shrink: 0; }
    .cv-sub-track {
      height: 5px;
      border-radius: 999px;
      overflow: hidden;
      display: flex;
      gap: 1.5px;
      background: ${trackBg};
      margin-top: 4px;
      width: 100%;
    }
    .cv-legend {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 8px;
      margin-top: 6px;
    }
    .cv-legend-item {
      display: inline-flex;
      align-items: center;
      gap: 3.5px;
      font-size: 9.5px;
      color: ${muted};
      font-variant-numeric: tabular-nums;
      line-height: 1.25;
    }
    .cv-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; display: inline-block; }

    /* Bento KPI 网格（4 格 / 3 格 / 2 格） */
    .cv-kpi-4 {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 6px;
      margin-bottom: 8px;
    }
    .cv-kpi-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px;
    }
    .cv-kpi {
      background: ${subCardBg};
      border: 1px solid ${borderSub};
      border-radius: 9px;
      padding: 6.5px 8px;
      min-width: 0;
    }
    .cv-kpi-lbl { font-size: 9.5px; color: ${muted}; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .cv-kpi-val {
      font-size: 13px;
      font-weight: 700;
      color: ${text};
      line-height: 1.25;
      margin-top: 2px;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.02em;
    }
    .cv-kpi-val.is-speed { color: ${isDark ? '#fbbf24' : '#d97706'}; }
    .cv-kpi-val.is-save { color: ${isDark ? '#34d399' : '#059669'}; }
    .cv-kpi-sub {
      font-size: 9px;
      color: ${muted};
      line-height: 1.25;
      margin-top: 1.5px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* 全景脉冲趋势图 */
    .cv-trend-svg { width: 100%; height: 52px; display: block; }
    .cv-trend-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 4px;
      font-size: 9.5px;
      color: ${muted};
      font-variant-numeric: tabular-nums;
    }

    /* 最新一轮调用明细条（参考 antigravity-context-viewer #latest-call-card） */
    .cv-latest-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 6px;
      margin-top: 5px;
    }
    .cv-latest-cell {
      background: ${subCardBg};
      border: 1px solid ${borderSub};
      border-radius: 7px;
      padding: 5px 7px;
      min-width: 0;
    }
    .cv-latest-k { font-size: 9px; color: ${muted}; line-height: 1.2; }
    .cv-latest-v {
      font-size: 11px;
      font-weight: 650;
      color: ${text};
      margin-top: 1.5px;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cv-latest-v.is-up { color: ${isDark ? '#fbbf24' : '#d97706'}; }
    .cv-latest-v.is-down { color: ${isDark ? '#34d399' : '#059669'}; }

    /* 逐轮性能明细微表 */
    .cv-tbl {
      width: 100%;
      border-collapse: collapse;
      font-size: 10px;
      font-variant-numeric: tabular-nums;
    }
    .cv-tbl th {
      text-align: left;
      font-size: 9px;
      font-weight: 600;
      color: ${muted};
      padding: 0 4px 5px;
      border-bottom: 1px solid ${borderSub};
    }
    .cv-tbl th.r, .cv-tbl td.r { text-align: right; }
    .cv-tbl td {
      padding: 4.5px 4px;
      border-bottom: 1px solid ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.05)'};
      color: ${text};
      white-space: nowrap;
    }
    .cv-tbl tr:last-child td { border-bottom: none; }
    .cv-tbl .fast { color: ${isDark ? '#4ade80' : '#16a34a'}; font-weight: 600; }
    .cv-tbl .mid { color: ${isDark ? '#fbbf24' : '#d97706'}; font-weight: 600; }
    .cv-tbl .slow { color: ${isDark ? '#fb7185' : '#e11d48'}; font-weight: 600; }

    /* Token 甜甜圈与分类解剖台 */
    .cv-donut-grid {
      display: grid;
      grid-template-columns: 82px minmax(0, 1fr);
      gap: 12px;
      align-items: center;
    }
    .cv-donut-svg { width: 80px; height: 80px; display: block; }
    .cv-donut-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 10.5px;
      line-height: 1.35;
      margin-bottom: 4px;
      font-variant-numeric: tabular-nums;
    }
    .cv-donut-row:last-child { margin-bottom: 0; }
    .cv-save-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-top: 8px;
      padding: 5.5px 8px;
      border-radius: 7px;
      background: rgba(16, 185, 129, 0.10);
      border: 1px solid rgba(16, 185, 129, 0.24);
      font-size: 9.5px;
      color: ${isDark ? '#6ee7b7' : '#047857'};
      font-variant-numeric: tabular-nums;
    }
    .cv-cat-item { margin-bottom: 7.5px; }
    .cv-cat-item:last-child { margin-bottom: 0; }
    .cv-cat-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 10px;
      font-variant-numeric: tabular-nums;
    }
    .cv-bar-track {
      height: 4.5px;
      border-radius: 99px;
      background: ${trackBg};
      overflow: hidden;
      margin-top: 3px;
    }
    .cv-bar-fill { height: 100%; border-radius: 99px; }
    .cv-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 3.5px;
      margin-top: 4px;
    }
    .cv-chip {
      font-size: 9px;
      line-height: 1.25;
      padding: 1px 5.5px;
      border-radius: 4px;
      background: ${isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.05)'};
      color: ${muted};
    }
    .cv-foot-note {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 2px 2px 0;
      font-size: 9.5px;
      color: ${muted};
      font-variant-numeric: tabular-nums;
    }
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
      position: fixed;
      pointer-events: auto;
      min-width: 184px;
      padding: 5px;
      border-radius: 12px;
      background: ${bg};
      border: 1px solid ${border};
      box-shadow: 0 18px 44px rgba(0, 0, 0, ${isDark ? '0.58' : '0.16'});
      color: ${text};
      font: 500 12px/1.35 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    }
    button {
      width: 100%; text-align: left; border: none; background: transparent; color: ${text};
      padding: 7px 10px; border-radius: 8px; cursor: pointer;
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
  let openPopoverTrigger: HTMLElement | null = null;
  let refreshOpenPopover: (() => void) | null = null;
  let popoverVial: ContextVialCanvas | null = null;
  let openMlabHost: HTMLElement | null = null;
  let activeMlabWidget: ModelLabWidget | null = null;
  let openMenuHost: HTMLElement | null = null;
  let lastTrackedConversationId = '';
  let activePopTab: PopTab = 'session';
  let activeSubTrack: SubTrackMode = 'comp';
  let activeTrendMode: TrendMode = 'total';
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
    popoverVial?.destroy();
    popoverVial = null;
    refreshOpenPopover = null;
    if (openPopoverAnchorBtn) {
      openPopoverAnchorBtn.setAttribute('aria-expanded', 'false');
      openPopoverAnchorBtn = null;
    }
    openPopoverTrigger = null;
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

  // 2. Shadow DOM 隔离的弹出驾驶舱（底部 bottom 锚定在触发条上方 10px，永不向下撞框重叠）
  const toggleMonitorPopover = (
    anchorBtn: HTMLElement,
    anchorHostEl: HTMLElement,
    triggerEl: HTMLElement | null,
    initialTab: PopTab = 'session'
  ) => {
    if (openPopoverHost && openPopoverAnchorBtn === anchorBtn) {
      closePopover();
      return;
    }
    if (openPopoverHost) {
      openPopoverAnchorBtn?.setAttribute('aria-expanded', 'false');
      openPopoverAnchorBtn = anchorBtn;
      openPopoverTrigger = triggerEl;
      anchorBtn.setAttribute('aria-expanded', 'true');
      activePopTab = initialTab;
      refreshOpenPopover?.();
      return;
    }

    closeModelLabPopup();
    closeCtxMenu();
    activePopTab = initialTab;

    const host = document.createElement('div');
    host.id = POPOVER_HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none;';
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);

    openPopoverHost = host;
    openPopoverAnchorBtn = anchorBtn;
    openPopoverTrigger = triggerEl;
    anchorBtn.setAttribute('aria-expanded', 'true');

    const buildTrendSvg = (s: SessionMetrics | null, isDark: boolean): string => {
      const turns = s?.recentTurns ?? [];
      if (turns.length === 0) {
        return `<div class="cv-lbl" style="padding:8px 0;text-align:center;">等待本会话产生轮次记录后自动绘制脉冲趋势</div>`;
      }
      const w = 408;
      const h = 52;
      const padX = 4;
      const barGap = 4;
      const barW = Math.max(7, Math.min(18, Math.floor((w - padX * 2 - barGap * (turns.length - 1)) / turns.length)));
      const totalDrawW = turns.length * barW + (turns.length - 1) * barGap;
      const startX = Math.max(padX, w - padX - totalDrawW);

      const vals = turns.map((t) => (activeTrendMode === 'total' ? t.usedTokens : Math.abs(t.deltaTokens)));
      const maxVal = Math.max(1, ...vals);

      const bars = turns
        .map((t, i) => {
          const v = activeTrendMode === 'total' ? t.usedTokens : Math.abs(t.deltaTokens);
          const bh = Math.max(4, Math.round((v / maxVal) * (h - 12)));
          const x = startX + i * (barW + barGap);
          const y = h - 4 - bh;
          const isDrop = activeTrendMode === 'delta' && t.deltaTokens < 0;
          const isLast = i === turns.length - 1;
          const fill = isDrop
            ? '#10b981'
            : isLast
              ? '#38bdf8'
              : isDark
                ? 'rgba(56, 189, 248, 0.48)'
                : 'rgba(14, 165, 233, 0.45)';
          const tip = `第 ${t.idx} 轮 · 上下文 ${fmtNum(t.usedTokens)} · 变化 ${t.deltaTokens >= 0 ? '+' : ''}${fmtNum(t.deltaTokens)}${t.tps ? ` · ${t.tps} tok/s` : ''}`;
          return `<rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="2.5" fill="${fill}"><title>${esc(tip)}</title></rect>`;
        })
        .join('');

      const last = turns[turns.length - 1];
      const deltaTxt = `${last.deltaTokens >= 0 ? '+' : ''}${fmtNum(last.deltaTokens)}`;
      return `
        <svg class="cv-trend-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
          <line x1="0" y1="${h - 4}" x2="${w}" y2="${h - 4}" stroke="${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)'}" stroke-width="1" />
          ${bars}
        </svg>
        <div class="cv-trend-foot">
          <span>近 ${turns.length} 轮上下文轨迹</span>
          <span>最新第 ${last.idx} 轮：${fmtNum(last.usedTokens)}（Δ ${deltaTxt}）</span>
        </div>
      `;
    };

    const buildSpeedBarsSvg = (s: SessionMetrics | null, isDark: boolean): string => {
      const pts = (s?.recentTurns ?? []).filter((t) => t.tps !== null && t.tps > 0);
      if (pts.length === 0) {
        return `<div class="cv-lbl" style="padding:8px 0;text-align:center;">等待流式生成完成后显示各轮速率对比</div>`;
      }
      const w = 408;
      const h = 50;
      const barGap = 4;
      const barW = Math.max(7, Math.min(20, Math.floor((w - 8 - barGap * (pts.length - 1)) / pts.length)));
      const totalDrawW = pts.length * barW + (pts.length - 1) * barGap;
      const startX = Math.max(4, w - 4 - totalDrawW);
      const maxTps = Math.max(10, ...pts.map((p) => p.tps || 0));

      const bars = pts
        .map((p, i) => {
          const tps = p.tps || 0;
          const bh = Math.max(4, Math.round((tps / maxTps) * (h - 10)));
          const x = startX + i * (barW + barGap);
          const y = h - 4 - bh;
          const fill = tps >= 95 ? '#22c55e' : tps >= 50 ? '#f59e0b' : '#f97316';
          return `<rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="2.5" fill="${fill}" opacity="${i === pts.length - 1 ? '1' : '0.68'}"><title>第 ${p.idx} 轮 · ${tps} tok/s · 输出 ${fmtNum(p.outputTokens)}</title></rect>`;
        })
        .join('');

      return `
        <svg class="cv-trend-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
          <line x1="0" y1="${h - 4}" x2="${w}" y2="${h - 4}" stroke="${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)'}" stroke-width="1" />
          ${bars}
        </svg>
        <div class="cv-trend-foot">
          <span>近 ${pts.length} 次有效流式生成</span>
          <span>峰值 ${maxTps} tok/s</span>
        </div>
      `;
    };

    const renderPop = () => {
      const isDark = resolveIsDark(CFG.themeMode);
      const s = telemetry?.session ?? null;
      const totals = telemetry?.totals;

      const used = s?.contextUsedTokens ?? 0;
      const max = s?.contextMaxTokens ?? 0;
      const pct = s?.contextUsagePercent ?? 0;
      const rem = Math.max(0, max - used);
      const freshTok = s?.totalInputTokens ?? 0;
      const cacheTok = s?.totalCacheReadTokens ?? 0;
      const outTok = s?.totalOutputTokens ?? 0;
      const thinkTok = s?.totalThinkingTokens ?? 0;
      const sessionTotal = freshTok + cacheTok + outTok;
      const turns = s?.recentTurns ?? [];
      const latestTurn = turns.length > 0 ? turns[turns.length - 1] : null;

      // 估算距离 80% 建议压缩线剩余大约可对话轮数
      const posDeltas = turns.filter((t) => t.deltaTokens > 0).map((t) => t.deltaTokens);
      const avgStepGrow = posDeltas.length > 0 ? posDeltas.reduce((a, b) => a + b, 0) / posDeltas.length : 0;
      const safeCap = max * 0.8;
      const etaTurnsTxt =
        max <= 0
          ? ''
          : used >= safeCap
            ? '建议 /compact 压缩'
            : avgStepGrow > 500
              ? `距 80% 约剩 ~${Math.max(1, Math.floor((safeCap - used) / avgStepGrow))} 轮`
              : `距 80% 尚余 ${fmtNum(safeCap - used)}`;

      // 估算缓存读相对原价输入节省比例（以标准 10:1 缓存读折扣估算）
      const uncachedPromptEq = freshTok + cacheTok;
      const cacheSavePct = uncachedPromptEq > 0 ? Math.round(((cacheTok * 0.9) / uncachedPromptEq) * 100) : 0;
      const estSavedUsd =
        s && s.estimatedCostUsd > 0 && cacheSavePct > 0
          ? s.estimatedCostUsd * (cacheSavePct / Math.max(12, 100 - cacheSavePct))
          : 0;

      const statusMeta = !s || max <= 0
        ? { cls: '', txt: '读取中' }
        : pct >= 80
          ? { cls: 'is-danger', txt: '临界警戒' }
          : pct >= 58
            ? { cls: 'is-warn', txt: '水位偏高' }
            : { cls: 'is-ok', txt: '健康充裕' };

      const cats = s?.categories ?? [];
      const catSum = cats.reduce((acc, c) => acc + c.tokens, 0) || used || 1;
      const modelLabel =
        (s?.modelName && s.modelName !== 'Unknown' ? s.modelName : '') ||
        (openPopoverTrigger?.textContent || '').replace(/∨/g, '').trim() ||
        '当前模型';
      const hasSplitRole =
        Boolean(s?.plannerModelName && s?.executionModelName && s.plannerModelName !== s.executionModelName);

      let bodyHtml = '';

      if (activePopTab === 'session') {
        const mainSegsHtml =
          cats.length > 0 && max > 0
            ? cats
                .map((c, idx) => {
                  const wPct = Math.max(0.8, Math.min(100, (c.tokens / max) * 100));
                  return `<span class="cv-seg-bar" style="width:${wPct.toFixed(2)}%;background:${CAT_COLORS[idx % CAT_COLORS.length]}" title="${esc(c.label)}: ${fmtNum(c.tokens)} (${c.percent}%)"></span>`;
                })
                .join('')
            : `<span class="cv-seg-bar" style="width:${Math.min(100, pct).toFixed(1)}%;background:${pct >= 80 ? '#f43f5e' : pct >= 58 ? '#f59e0b' : 'linear-gradient(90deg,#14b8a6,#38bdf8)'}"></span>`;

        const cacheBase = Math.max(1, freshTok + cacheTok + outTok);
        const subSegsHtml =
          activeSubTrack === 'comp'
            ? cats.length > 0
              ? cats
                  .map((c, idx) => {
                    const wPct = Math.max(1.2, (c.tokens / catSum) * 100);
                    return `<span class="cv-seg-bar" style="width:${wPct.toFixed(2)}%;background:${CAT_COLORS[idx % CAT_COLORS.length]}" title="${esc(c.label)}: ${fmtNum(c.tokens)}"></span>`;
                  })
                  .join('')
              : `<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.28)"></span>`
            : [
                { lbl: '新增输入', val: freshTok, col: '#38bdf8' },
                { lbl: '缓存读取', val: cacheTok, col: '#10b981' },
                { lbl: '模型输出', val: outTok, col: '#a78bfa' }
              ]
                .filter((x) => x.val > 0)
                .map(
                  (x) =>
                    `<span class="cv-seg-bar" style="width:${((x.val / cacheBase) * 100).toFixed(2)}%;background:${x.col}" title="${x.lbl}: ${fmtNum(x.val)}"></span>`
                )
                .join('') || `<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.28)"></span>`;

        const legendHtml =
          activeSubTrack === 'comp'
            ? cats.length > 0
              ? cats
                  .slice(0, 4)
                  .map(
                    (c, idx) =>
                      `<span class="cv-legend-item"><span class="cv-dot" style="background:${CAT_COLORS[idx % CAT_COLORS.length]}"></span>${esc(c.label)} ${fmtNum(c.tokens)}</span>`
                  )
                  .join('')
              : '<span class="cv-legend-item">等待本会话产生上下文分类明细</span>'
            : `
              <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>新增 ${fmtNum(freshTok)}</span>
              <span class="cv-legend-item"><span class="cv-dot" style="background:#10b981"></span>缓存读 ${fmtNum(cacheTok)}</span>
              <span class="cv-legend-item"><span class="cv-dot" style="background:#a78bfa"></span>输出 ${fmtNum(outTok)}</span>
            `;

        bodyHtml = `
          <div class="cv-card">
            <div class="cv-meta-row">
              <span class="cv-model-badge">${esc(modelLabel)}</span>
              <span class="cv-pill">${s ? `${s.generationCount} 轮 · ${s.stepCount} 步` : '等待读取'}</span>
              ${s && s.compactionCount > 0 ? `<span class="cv-pill is-warn">压缩 ${s.compactionCount} 次</span>` : ''}
              ${s && s.subagentCount > 0 ? `<span class="cv-pill">子代理 ${s.subagentCount}</span>` : ''}
              ${hasSplitRole ? `<span class="cv-pill">双模型协同</span>` : ''}
            </div>
            <div class="cv-hero-grid">
              <div class="cv-vial-col">
                <canvas class="cv-vial-canvas" title="移动鼠标轻晃试管，点击激起气泡"></canvas>
                <div class="cv-vial-caption">上下文试管</div>
              </div>
              <div class="cv-hero-right">
                <div class="cv-nums-row">
                  <div>
                    <span class="cv-used-big">${max > 0 ? fmtNum(used) : '--'}</span>
                    <span class="cv-limit-sub"> / ${max > 0 ? fmtNum(max) : '--'}</span>
                  </div>
                  <span class="cv-eta-hint">${esc(etaTurnsTxt)}</span>
                </div>
                <div class="cv-rem-line">
                  <span>${max > 0 ? `已占 ${pct}% · 剩余 ${fmtNum(rem)}` : '当前会话上下文尚未就绪'}</span>
                </div>

                <div class="cv-track-head">
                  <span class="cv-lbl">上下文双轨结构</span>
                  <div class="cv-seg">
                    <button type="button" class="${activeSubTrack === 'comp' ? 'is-active' : ''}" data-subtrack="comp">已用构成</button>
                    <button type="button" class="${activeSubTrack === 'cache' ? 'is-active' : ''}" data-subtrack="cache">缓存结构</button>
                  </div>
                </div>
                <div class="cv-main-track" title="主轨：当前占用占模型窗口上限比例（60% 偏高 / 80% 警戒）">
                  <div class="cv-zone-warn"></div>
                  <div class="cv-zone-crit"></div>
                  ${mainSegsHtml}
                </div>
                <div class="cv-sub-track" title="副轨：已用内部构成放大至 100%">
                  ${subSegsHtml}
                </div>
                <div class="cv-legend">${legendHtml}</div>
              </div>
            </div>
          </div>

          <div class="cv-kpi-4">
            <div class="cv-kpi">
              <div class="cv-kpi-lbl">缓存命中</div>
              <div class="cv-kpi-val is-save">${s ? `${s.cacheHitRate}%` : '--'}</div>
              <div class="cv-kpi-sub">读 ${fmtNum(cacheTok)}</div>
            </div>
            <div class="cv-kpi">
              <div class="cv-kpi-lbl">本次会话总计</div>
              <div class="cv-kpi-val">${sessionTotal > 0 ? fmtNum(sessionTotal) : '--'}</div>
              <div class="cv-kpi-sub">出 ${fmtNum(outTok)}</div>
            </div>
            <div class="cv-kpi">
              <div class="cv-kpi-lbl">流式 / 首字</div>
              <div class="cv-kpi-val is-speed">${s?.streamingTps ? `${s.streamingTps}` : '--'}</div>
              <div class="cv-kpi-sub">${s?.avgTtftMs ? `TTFT ${s.avgTtftMs}ms` : 'tok/s'}</div>
            </div>
            <div class="cv-kpi">
              <div class="cv-kpi-lbl">参考估算</div>
              <div class="cv-kpi-val">${s ? fmtCost(s.estimatedCostUsd) : '--'}</div>
              <div class="cv-kpi-sub">${estSavedUsd > 0.005 ? `省约 ${fmtCost(estSavedUsd)}` : '本地测算'}</div>
            </div>
          </div>

          <div class="cv-card">
            <div class="cv-sec-title">
              <span>全景脉冲趋势</span>
              <div class="cv-seg">
                <button type="button" class="${activeTrendMode === 'total' ? 'is-active' : ''}" data-trend="total">总量</button>
                <button type="button" class="${activeTrendMode === 'delta' ? 'is-active' : ''}" data-trend="delta">增量 Δ</button>
              </div>
            </div>
            ${buildTrendSvg(s, isDark)}
          </div>

          ${
            latestTurn
              ? `
          <div class="cv-card">
            <div class="cv-sec-title" style="margin-bottom:4px;">
              <span>最新第 ${latestTurn.idx} 轮调用明细</span>
              <span>${esc(latestTurn.modelName !== 'Unknown' ? latestTurn.modelName : modelLabel)}</span>
            </div>
            <div class="cv-latest-grid">
              <div class="cv-latest-cell">
                <div class="cv-latest-k">上下文增量</div>
                <div class="cv-latest-v ${latestTurn.deltaTokens < 0 ? 'is-down' : 'is-up'}">${latestTurn.deltaTokens >= 0 ? '+' : ''}${fmtNum(latestTurn.deltaTokens)}</div>
              </div>
              <div class="cv-latest-cell">
                <div class="cv-latest-k">本轮输入/缓读</div>
                <div class="cv-latest-v">${fmtNum(latestTurn.inputTokens)} / ${fmtNum(latestTurn.cacheReadTokens)}</div>
              </div>
              <div class="cv-latest-cell">
                <div class="cv-latest-k">本轮产出</div>
                <div class="cv-latest-v">${fmtNum(latestTurn.outputTokens)}${latestTurn.thinkingTokens > 0 ? ` (思${fmtNum(latestTurn.thinkingTokens)})` : ''}</div>
              </div>
              <div class="cv-latest-cell">
                <div class="cv-latest-k">速率 / 耗时</div>
                <div class="cv-latest-v">${latestTurn.tps ? `${latestTurn.tps} t/s` : '--'} · ${fmtSec(latestTurn.streamingMs)}</div>
              </div>
            </div>
          </div>`
              : ''
          }
        `;
      } else if (activePopTab === 'speed') {
        const avgTps = s?.streamingTps ?? null;
        const peakTps = s?.peakTps ?? null;
        const ttftMs = s?.avgTtftMs ?? null;
        const respTok = Math.max(0, outTok - thinkTok);
        const outSum = Math.max(1, respTok + thinkTok);
        const respPct = Math.round((respTok / outSum) * 100);
        const thinkPct = 100 - respPct;
        const speedTone =
          avgTps === null
            ? { cls: '', txt: '待生成' }
            : avgTps >= 95
              ? { cls: 'is-ok', txt: '极速流畅' }
              : avgTps >= 50
                ? { cls: 'is-warn', txt: '高效稳健' }
                : { cls: 'is-danger', txt: '深度思考 / 偏慢' };
        const recentRows = [...turns].reverse().slice(0, 6);

        bodyHtml = `
          <div class="cv-card">
            <div class="cv-meta-row" style="justify-content:space-between;">
              <span class="cv-model-badge">${esc(modelLabel)}</span>
              <span class="cv-pill ${speedTone.cls}">⚡ ${speedTone.txt}</span>
            </div>
            <div class="cv-kpi-2">
              <div class="cv-kpi">
                <div class="cv-kpi-lbl">会话平均流式速率</div>
                <div class="cv-kpi-val is-speed">${avgTps !== null ? `${avgTps} tok/s` : '-- tok/s'}</div>
                <div class="cv-kpi-sub">基于 ${s?.generationCount ?? 0} 轮输出统计</div>
              </div>
              <div class="cv-kpi">
                <div class="cv-kpi-lbl">峰值流式速率</div>
                <div class="cv-kpi-val">${peakTps !== null ? `${peakTps} tok/s` : '-- tok/s'}</div>
                <div class="cv-kpi-sub">单轮最高纯流式吞吐</div>
              </div>
            </div>
          </div>

          <div class="cv-kpi-4">
            <div class="cv-kpi">
              <div class="cv-kpi-lbl">平均首字</div>
              <div class="cv-kpi-val">${ttftMs !== null ? `${ttftMs}ms` : '--'}</div>
              <div class="cv-kpi-sub">TTFT 耗时</div>
            </div>
            <div class="cv-kpi">
              <div class="cv-kpi-lbl">总输出</div>
              <div class="cv-kpi-val">${outTok > 0 ? fmtNum(outTok) : '--'}</div>
              <div class="cv-kpi-sub">正文 ${fmtNum(respTok)}</div>
            </div>
            <div class="cv-kpi">
              <div class="cv-kpi-lbl">深度思考</div>
              <div class="cv-kpi-val">${thinkTok > 0 ? fmtNum(thinkTok) : '--'}</div>
              <div class="cv-kpi-sub">占 ${outTok > 0 ? `${thinkPct}%` : '--'}</div>
            </div>
            <div class="cv-kpi">
              <div class="cv-kpi-lbl">有效轮次</div>
              <div class="cv-kpi-val">${turns.filter((t) => t.tps).length} / ${s?.generationCount ?? 0}</div>
              <div class="cv-kpi-sub">步数 ${s?.stepCount ?? 0}</div>
            </div>
          </div>

          <div class="cv-card">
            <div class="cv-sec-title">
              <span>各轮吞吐速率走势</span>
              <span>${outTok > 0 ? `正文 ${respPct}% / 思考 ${thinkPct}%` : ''}</span>
            </div>
            ${buildSpeedBarsSvg(s, isDark)}
            <div class="cv-sub-track" style="height:6px;margin-top:6px;">
              <span class="cv-seg-bar" style="width:${outTok > 0 ? respPct : 0}%;background:#38bdf8"></span>
              <span class="cv-seg-bar" style="width:${outTok > 0 ? thinkPct : 0}%;background:#f59e0b"></span>
            </div>
            <div class="cv-legend">
              <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>正文响应 ${fmtNum(respTok)}</span>
              <span class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>深度思考 ${fmtNum(thinkTok)}</span>
            </div>
          </div>

          <div class="cv-card">
            <div class="cv-sec-title">
              <span>近期逐轮性能明细</span>
              <span>最新 6 轮</span>
            </div>
            ${
              recentRows.length > 0
                ? `<table class="cv-tbl">
                    <thead>
                      <tr>
                        <th>轮次</th>
                        <th class="r">首字 TTFT</th>
                        <th class="r">速率</th>
                        <th class="r">流式耗时</th>
                        <th class="r">产出 / 上下文 Δ</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${recentRows
                        .map((r) => {
                          const spCls = !r.tps ? '' : r.tps >= 95 ? 'fast' : r.tps >= 50 ? 'mid' : 'slow';
                          return `<tr>
                            <td>#${r.idx}</td>
                            <td class="r">${r.ttftMs ? `${r.ttftMs}ms` : '--'}</td>
                            <td class="r ${spCls}">${r.tps ? `${r.tps} t/s` : '--'}</td>
                            <td class="r">${fmtSec(r.streamingMs)}</td>
                            <td class="r">${fmtNum(r.outputTokens)} / ${r.deltaTokens >= 0 ? '+' : ''}${fmtNum(r.deltaTokens)}</td>
                          </tr>`;
                        })
                        .join('')}
                    </tbody>
                  </table>`
                : '<div class="cv-lbl">尚无逐轮性能明细记录。</div>'
            }
          </div>
        `;
      } else {
        const donutParts = [
          { lbl: '新增输入', val: freshTok, col: '#38bdf8' },
          { lbl: '缓存读取', val: cacheTok, col: '#10b981' },
          { lbl: '模型输出', val: outTok, col: '#a78bfa' }
        ];
        const donutTotal = Math.max(1, freshTok + cacheTok + outTok);
        const dr = 31;
        const dCirc = 2 * Math.PI * dr;
        let accFrac = 0;
        const donutRings = donutParts
          .map((p) => {
            if (p.val <= 0) return '';
            const frac = p.val / donutTotal;
            const dash = frac * dCirc;
            const offset = -accFrac * dCirc;
            accFrac += frac;
            return `<circle cx="40" cy="40" r="${dr}" fill="none" stroke="${p.col}" stroke-width="9" stroke-dasharray="${dash.toFixed(2)} ${(dCirc - dash).toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" transform="rotate(-90 40 40)" />`;
          })
          .join('');

        bodyHtml = `
          <div class="cv-card">
            <div class="cv-sec-title">
              <span>Token 构成与费用</span>
              <span>会话参考估算 ${s ? fmtCost(s.estimatedCostUsd) : '$0.00'}</span>
            </div>
            <div class="cv-donut-grid">
              <svg class="cv-donut-svg" viewBox="0 0 80 80" aria-hidden="true">
                <circle cx="40" cy="40" r="${dr}" fill="none" stroke="${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)'}" stroke-width="9" />
                ${donutRings}
                <text x="40" y="38" text-anchor="middle" fill="${isDark ? '#f1f5f9' : '#0f172a'}" font-size="11.5" font-weight="700">${sessionTotal > 0 ? fmtNum(sessionTotal) : '--'}</text>
                <text x="40" y="50" text-anchor="middle" fill="${isDark ? '#989fae' : '#64748b'}" font-size="8">会话总计</text>
              </svg>
              <div>
                ${donutParts
                  .map(
                    (p) => `
                  <div class="cv-donut-row">
                    <span class="cv-legend-item"><span class="cv-dot" style="background:${p.col}"></span>${p.lbl}</span>
                    <span><strong>${fmtNum(p.val)}</strong> <span class="cv-lbl">(${sessionTotal > 0 ? Math.round((p.val / donutTotal) * 100) : 0}%)</span></span>
                  </div>`
                  )
                  .join('')}
                <div class="cv-donut-row">
                  <span class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>含深度思考</span>
                  <span><strong>${fmtNum(thinkTok)}</strong></span>
                </div>
              </div>
            </div>
            ${
              cacheTok > 0
                ? `<div class="cv-save-strip">
                    <span>✦ 提示词缓存命中率 ${s?.cacheHitRate ?? 0}%</span>
                    <span>等效节省约 ${cacheSavePct}% 输入成本${estSavedUsd > 0.005 ? `（≈ ${fmtCost(estSavedUsd)}）` : ''}</span>
                  </div>`
                : ''
            }
          </div>

          <div class="cv-card">
            <div class="cv-sec-title">
              <span>上下文解剖台 · 分类清单</span>
              <span>${cats.length > 0 ? `共 ${cats.length} 类 · 已用 ${fmtNum(used)}` : '暂无明细'}</span>
            </div>
            ${
              cats.length > 0
                ? cats
                    .map(
                      (c, idx) => `
                    <div class="cv-cat-item">
                      <div class="cv-cat-head">
                        <span class="cv-legend-item" style="color:${isDark ? '#e2e8f0' : '#1e293b'};">
                          <span class="cv-dot" style="background:${CAT_COLORS[idx % CAT_COLORS.length]}"></span>
                          <span>${esc(c.label)}</span>
                        </span>
                        <span><strong>${fmtNum(c.tokens)}</strong> <span class="cv-lbl">(${c.percent}%)</span></span>
                      </div>
                      <div class="cv-bar-track">
                        <div class="cv-bar-fill" style="width:${Math.min(100, c.percent)}%;background:${CAT_COLORS[idx % CAT_COLORS.length]}"></div>
                      </div>
                      ${
                        c.children && c.children.length > 0
                          ? `<div class="cv-chips">${c.children
                              .slice(0, 6)
                              .map((ch) => `<span class="cv-chip">${esc(ch.label)} · ${fmtNum(ch.tokens)}</span>`)
                              .join('')}</div>`
                          : ''
                      }
                    </div>`
                    )
                    .join('')
                : '<div class="cv-lbl">当前会话尚未记录上下文分类拆解。</div>'
            }
          </div>

          ${
            totals && totals.totalTokens > 0
              ? `<div class="cv-foot-note">
                  <span>本机历史累计（${totals.scannedSessions} 个会话）</span>
                  <span>${fmtNum(totals.totalTokens)} Tokens · 估 ${fmtCost(totals.estimatedTotalCostUsd)}</span>
                </div>`
              : ''
          }
        `;
      }

      // 以整个对话框顶边为基准向上弹出，绝不覆盖输入框打字区
      const composerBox = anchorHostEl.closest<HTMLElement>(
        '.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'
      );
      const anchorRect = anchorHostEl.getBoundingClientRect();
      const boxRect = composerBox ? composerBox.getBoundingClientRect() : anchorRect;
      const panelW = Math.min(456, window.innerWidth - 24);
      const left = Math.max(12, Math.min(window.innerWidth - panelW - 12, anchorRect.left - 8));
      const bottom = Math.max(12, window.innerHeight - boxRect.top + 10);
      const maxH = Math.max(260, Math.min(window.innerHeight - 36, boxRect.top - 20));

      shadow.innerHTML = `
        <style>${buildPopoverShadowCss(isDark)}</style>
        <section class="cv-panel" style="left:${left}px;bottom:${bottom}px;max-height:${maxH}px;" role="dialog" aria-label="当前会话上下文详情">
          <div class="cv-header">
            <div class="cv-head-left">
              <span class="cv-head-title" title="${esc(s?.title || '当前会话上下文')}">${esc(s?.title || '当前会话上下文')}</span>
              <span class="cv-pill ${statusMeta.cls}">${statusMeta.txt}</span>
            </div>
            <div class="cv-head-actions">
              <button type="button" class="cv-icon-btn" data-act="refresh" title="刷新本地会话数据">↻</button>
              <button type="button" class="cv-icon-btn" data-act="open-lab" title="打开 118 格 Model Lab 元素周期表">✦</button>
              <button type="button" class="cv-icon-btn" data-act="close" title="收起">×</button>
            </div>
          </div>
          <div class="cv-tabs" role="tablist">
            <button type="button" class="cv-tab ${activePopTab === 'session' ? 'is-active' : ''}" data-tab="session" role="tab">当前会话</button>
            <button type="button" class="cv-tab ${activePopTab === 'speed' ? 'is-active' : ''}" data-tab="speed" role="tab">速度与耗时</button>
            <button type="button" class="cv-tab ${activePopTab === 'tokens' ? 'is-active' : ''}" data-tab="tokens" role="tab">Token 构成</button>
            <span class="cv-tabs-meta">${s?.lastModifiedMs ? `更新于 ${fmtAgo(s.lastModifiedMs)}` : ''}</span>
          </div>
          <div class="cv-body">${bodyHtml}</div>
        </section>
      `;

      // 挂载美化动态硼硅玻璃试管
      popoverVial?.destroy();
      popoverVial = null;
      const canvas = shadow.querySelector('canvas.cv-vial-canvas') as HTMLCanvasElement | null;
      if (canvas) {
        popoverVial = new ContextVialCanvas(canvas, { isDark });
        popoverVial.setPercent(pct, true);
      }

      shadow.querySelector('[data-act="refresh"]')?.addEventListener('click', () => pullTelemetry(true));
      shadow.querySelector('[data-act="close"]')?.addEventListener('click', () => closePopover());
      shadow.querySelector('[data-act="open-lab"]')?.addEventListener('click', () => {
        const trig = openPopoverTrigger || anchorHostEl;
        closePopover();
        openModelLabPopup(trig);
      });
      for (const tabBtn of shadow.querySelectorAll<HTMLButtonElement>('.cv-tab')) {
        tabBtn.addEventListener('click', () => {
          const next = tabBtn.dataset.tab as PopTab | undefined;
          if (!next || next === activePopTab) return;
          activePopTab = next;
          renderPop();
        });
      }
      for (const subBtn of shadow.querySelectorAll<HTMLButtonElement>('[data-subtrack]')) {
        subBtn.addEventListener('click', () => {
          const mode = subBtn.dataset.subtrack as SubTrackMode | undefined;
          if (!mode || mode === activeSubTrack) return;
          activeSubTrack = mode;
          renderPop();
        });
      }
      for (const tBtn of shadow.querySelectorAll<HTMLButtonElement>('[data-trend]')) {
        tBtn.addEventListener('click', () => {
          const mode = tBtn.dataset.trend as TrendMode | undefined;
          if (!mode || mode === activeTrendMode) return;
          activeTrendMode = mode;
          renderPop();
        });
      }
    };

    refreshOpenPopover = renderPop;
    renderPop();
    pullTelemetry(false);
  };

  // 3. 长按模型按钮 / 点面板 ✦ 打开 Shadow DOM 隔离的 118 格 Model Lab 元素周期表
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

  // 4. 对话框模型选择正右侧内嵌 Shadow DOM 扁平 3 单元（上下文 + 速度 + 本次会话总计）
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
        const col =
          pct >= 80
            ? '#f43f5e'
            : pct >= 58
              ? '#f59e0b'
              : isDark
                ? '#22c55e'
                : '#16a34a';
        ctxFg.setAttribute('stroke-dasharray', circ.toFixed(2));
        ctxFg.setAttribute('stroke-dashoffset', (circ * (1 - frac)).toFixed(2));
        ctxFg.setAttribute('stroke', col);
      }
    }
    if (ctxVal) ctxVal.textContent = hasCtx ? `${Math.round(pct)}%` : '--%';
    if (ctxBtn) {
      ctxBtn.title = hasCtx
        ? `当前上下文：${pct}%（${fmtNum(used)} / ${fmtNum(max)}）· 缓存命中 ${s?.cacheHitRate ?? 0}% · 点击展开上下文试管与详单`
        : '当前会话上下文尚未就绪 · 点击展开详单';
    }

    // 单元 2：输出速度
    const speedBtn = root.querySelector<HTMLElement>('.unit-speed');
    const speedVal = root.querySelector<HTMLElement>('.speed-val');
    if (speedVal) speedVal.textContent = tps !== null ? `${tps} tok/s` : '-- tok/s';
    if (speedBtn) {
      speedBtn.title =
        tps !== null
          ? `当前会话输出速度：${tps} tok/s${s?.peakTps ? `（峰值 ${s.peakTps} tok/s）` : ''}${s?.avgTtftMs ? ` · 首字延迟 ${s.avgTtftMs}ms` : ''}`
          : '等待模型流式输出以统计速度 (tok/s)';
    }

    // 单元 3：本次会话总计
    const tokBtn = root.querySelector<HTMLElement>('.unit-tokens');
    const tokVal = root.querySelector<HTMLElement>('.tokens-val');
    const sessionTokens = s ? s.totalInputTokens + s.totalCacheReadTokens + s.totalOutputTokens : 0;
    if (tokVal) tokVal.textContent = sessionTokens > 0 ? fmtNum(sessionTokens) : '--';
    if (tokBtn) {
      tokBtn.title =
        s && sessionTokens > 0
          ? `本次会话总计：${fmtNum(sessionTokens)}（输入 ${fmtNum(s.totalInputTokens)} · 缓存读 ${fmtNum(s.totalCacheReadTokens)} · 输出 ${fmtNum(s.totalOutputTokens)} · 估 ${fmtCost(s.estimatedCostUsd)}）`
          : '本次会话累计 Token 总计 · 点击查看构成明细';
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

      // 切换会话时即时刷新遥测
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
            <button type="button" class="unit unit-speed" aria-label="模型输出速度" aria-expanded="false">
              <span class="ico" aria-hidden="true">
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
                  <path d="M9.6 1.2L3.5 9.1h4.1L6.4 14.8l6.1-7.9H8.4l1.2-5.7z" fill="#f97316"/>
                  <path d="M9.1 2.2L4.7 8.4h3.2L7.1 13.4l3.6-5.1H7.9l1.2-6.1z" fill="#fbbf24" opacity="0.88"/>
                </svg>
              </span>
              <span class="val-soft speed-val">-- tok/s</span>
            </button>
            <button type="button" class="unit unit-tokens" aria-label="本次会话总计 Token" aria-expanded="false">
              <span class="ico ico-purple" aria-hidden="true">
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                  <path d="M3.2 13V9.2M8 13V3.8M12.8 13V6.8"/>
                </svg>
              </span>
              <span class="val-soft tokens-val">--</span>
            </button>
          </span>
        `;
        anchorNode.insertAdjacentElement('afterend', barHost);

        const hostRef = barHost;
        const bindUnit = (cls: string, tab: PopTab) => {
          const btn = shadow.querySelector<HTMLElement>(cls);
          btn?.addEventListener('click', (ev) => {
            ev.stopPropagation();
            toggleMonitorPopover(btn, hostRef, trigger, tab);
          });
        };
        bindUnit('.unit-ctx', 'session');
        bindUnit('.unit-speed', 'speed');
        bindUnit('.unit-tokens', 'tokens');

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
