// Layer 2 净室宿主页内运行客户端（TypeScript 编为独立极简 IIFE，零 GPL 源码、零右下角悬浮物）
// 能力：
// 1. 亮/暗自适应光学棱镜全局主题（Daylight Crystal + Smoked Obsidian）
// 2. 对话框底栏内嵌 antigravity-context-viewer 风格紧凑监控胶囊 + 顶部展开详单浮层（含水瓶、5h/7d 共享池、4 档力度切换）
// 3. 长按模型切换按钮（340ms）或点 ✦ 弹出完整 118 格 Model Lab 元素周期表（含中文元素百科、4 档 Extra High、真实切模型、乱选炸炉）
// 4. 亮/暗自适应右键 /btw 与快捷斜杠菜单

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

const STYLE_ID = 'agy-prism-l2-style';
const INLINE_BAR_ATTR = 'data-agy-prism-inline-monitor';
const LONGPRESS_BOUND_ATTR = 'data-agy-prism-lp-bound';
const POPOVER_ID = 'agy-prism-l2-popover';
const MLAB_POPUP_ID = 'agy-prism-l2-mlab-popup';
const MENU_ID = 'agy-prism-l2-ctxmenu';

function esc(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtNum(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}

function fmtCountdown(resetAtMs: number | null): string {
  if (!resetAtMs) return '未计重置';
  const diff = resetAtMs - Date.now();
  if (diff <= 0) return '即将重置';
  const sec = Math.floor(diff / 1000);
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (d > 0) return `${d}天${h}时`;
  if (h > 0) return `${h}时${m}分`;
  return `${m}分`;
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

function detectCurrentEffortFromTrigger(triggerEl: HTMLElement | null): HeatLevel {
  const txt = (triggerEl?.textContent || '').trim();
  if (/extra\s*high|\bxhigh\b/i.test(txt)) return 'xhigh';
  if (/\bhigh\b/i.test(txt)) return 'high';
  if (/\bmedium\b|\bmed\b/i.test(txt)) return 'medium';
  return 'low';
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

  // 1. 精准匹配：同模型基名 + 目标推理等级（支持 Extra High / xhigh）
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

function buildInjectedCss(themeMode: PluginSettings['appearance']['theme'], enableHostTheme: boolean): string {
  const isDark = themeMode === 'obsidian' ? true : themeMode === 'crystal' ? false : detectHostIsDark();

  const hostThemeCss = enableHostTheme
    ? isDark
      ? `
    /* 净室光学棱镜视觉体系 · Smoked Obsidian 深空黑曜（100% 独立编写） */
    :root {
      --ap-canvas: #0e0e11;
      --ap-sidebar: #09090b;
      --ap-glass: linear-gradient(180deg, rgba(24, 26, 33, 0.94) 0%, rgba(16, 17, 22, 0.96) 100%);
      --ap-rim-top: linear-gradient(90deg, transparent 8%, rgba(165, 205, 255, 0.34) 50%, transparent 92%);
      --ap-spring: cubic-bezier(0.22, 1, 0.36, 1);
    }
    body::before {
      content: "";
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 0;
      background:
        radial-gradient(ellipse 56% 30% at 50% -4%, rgba(36, 82, 184, 0.28) 0%, rgba(18, 40, 96, 0.1) 52%, transparent 100%),
        radial-gradient(ellipse 34% 24% at 86% 10%, rgba(139, 92, 246, 0.13) 0%, transparent 72%);
    }
    /* 对话框单层光学切面玻璃容器（严格避免内外双重边框套娃） */
    .surface-composer-card,
    [data-testid="agent-input-box"]:not(.surface-composer-card *) {
      position: relative;
      border-radius: 20px !important;
      background: var(--ap-glass) !important;
      backdrop-filter: blur(20px) saturate(145%) !important;
      border: 1px solid rgba(255, 255, 255, 0.1) !important;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.11),
        inset 0 -1px 0 rgba(0, 0, 0, 0.35),
        0 14px 38px -8px rgba(0, 0, 0, 0.56),
        0 2px 8px rgba(0, 0, 0, 0.3) !important;
      transition: border-color 240ms var(--ap-spring), box-shadow 260ms var(--ap-spring), transform 220ms var(--ap-spring) !important;
    }
    .surface-composer-card::before,
    [data-testid="agent-input-box"]:not(.surface-composer-card *)::before {
      content: "";
      position: absolute;
      left: 18px;
      right: 18px;
      top: 0;
      height: 1px;
      background: var(--ap-rim-top);
      pointer-events: none;
      opacity: 0.72;
    }
    .surface-composer-card:focus-within,
    [data-testid="agent-input-box"]:not(.surface-composer-card *):focus-within {
      border-color: rgba(96, 165, 250, 0.42) !important;
      box-shadow:
        inset 0 1px 0 rgba(186, 224, 255, 0.2),
        0 0 0 1px rgba(96, 165, 250, 0.2),
        0 18px 46px -8px rgba(0, 0, 0, 0.66),
        0 0 28px -4px rgba(56, 189, 248, 0.18) !important;
    }
    .surface-composer-card [data-testid="agent-input-box"] {
      border-color: transparent !important;
      box-shadow: none !important;
      background: transparent !important;
    }
    /* 用户消息切面气泡与回复代码块 */
    [data-testid="user-message-bubble"] {
      border-radius: 16px !important;
      background: linear-gradient(180deg, rgba(30, 33, 44, 0.92), rgba(22, 24, 32, 0.94)) !important;
      border: 1px solid rgba(255, 255, 255, 0.09) !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 6px 18px rgba(0, 0, 0, 0.24) !important;
    }
    [data-testid="agent-response"] pre {
      border-radius: 13px !important;
      border: 1px solid rgba(255, 255, 255, 0.08) !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05) !important;
    }
    /* 宿主原生弹出菜单与对话框统一光学玻璃质感 */
    [data-testid="model-selector-panel"],
    [role="menu"],
    .surface-menu {
      border-radius: 16px !important;
      background: rgba(18, 20, 27, 0.93) !important;
      backdrop-filter: blur(22px) saturate(150%) !important;
      border: 1px solid rgba(255, 255, 255, 0.11) !important;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.12),
        0 22px 54px -10px rgba(0, 0, 0, 0.72) !important;
      animation: apPrismSpringIn 230ms cubic-bezier(0.22, 1, 0.36, 1) !important;
    }
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.22); border-radius: 999px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(96, 165, 250, 0.48); }
    `
      : `
    /* 净室光学棱镜视觉体系 · Daylight Crystal 白昼冷晶（100% 独立编写） */
    :root {
      --ap-canvas: #f4f7fb;
      --ap-sidebar: #e8eef6;
      --ap-glass: linear-gradient(180deg, rgba(255, 255, 255, 0.97) 0%, rgba(246, 249, 255, 0.93) 100%);
      --ap-rim-top: linear-gradient(90deg, transparent 8%, rgba(255, 255, 255, 0.98) 50%, transparent 92%);
      --ap-spring: cubic-bezier(0.22, 1, 0.36, 1);
    }
    body::before {
      content: "";
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 0;
      background:
        radial-gradient(ellipse 62% 32% at 50% -4%, rgba(56, 189, 248, 0.14) 0%, rgba(99, 102, 241, 0.05) 54%, transparent 100%),
        radial-gradient(ellipse 32% 24% at 88% 8%, rgba(167, 139, 250, 0.1) 0%, transparent 72%);
    }
    /* 对话框单层白昼冷晶切面卡片（清除重复内层灰框） */
    .surface-composer-card,
    [data-testid="agent-input-box"]:not(.surface-composer-card *) {
      position: relative;
      border-radius: 20px !important;
      background: var(--ap-glass) !important;
      backdrop-filter: blur(20px) saturate(160%) !important;
      border: 1px solid rgba(148, 163, 184, 0.26) !important;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.98),
        inset 0 -1px 0 rgba(148, 163, 184, 0.12),
        0 12px 32px -8px rgba(15, 23, 42, 0.09),
        0 2px 6px rgba(15, 23, 42, 0.04) !important;
      transition: border-color 240ms var(--ap-spring), box-shadow 260ms var(--ap-spring) !important;
    }
    .surface-composer-card::before,
    [data-testid="agent-input-box"]:not(.surface-composer-card *)::before {
      content: "";
      position: absolute;
      left: 20px;
      right: 20px;
      top: 0;
      height: 1px;
      background: linear-gradient(90deg, transparent 6%, rgba(56, 189, 248, 0.35) 50%, transparent 94%);
      pointer-events: none;
      opacity: 0.65;
    }
    .surface-composer-card:focus-within,
    [data-testid="agent-input-box"]:not(.surface-composer-card *):focus-within {
      border-color: rgba(59, 130, 246, 0.42) !important;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 1),
        0 0 0 3px rgba(59, 130, 246, 0.09),
        0 16px 38px -8px rgba(15, 23, 42, 0.12),
        0 4px 16px -4px rgba(56, 189, 248, 0.16) !important;
    }
    .surface-composer-card [data-testid="agent-input-box"] {
      border-color: transparent !important;
      box-shadow: none !important;
      background: transparent !important;
    }
    /* 用户消息冷晶切面气泡与代码块 */
    [data-testid="user-message-bubble"] {
      border-radius: 16px !important;
      background: linear-gradient(180deg, rgba(241, 246, 253, 0.95), rgba(232, 239, 249, 0.92)) !important;
      border: 1px solid rgba(148, 163, 184, 0.24) !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 4px 14px -4px rgba(15, 23, 42, 0.06) !important;
    }
    [data-testid="agent-response"] pre {
      border-radius: 13px !important;
      border: 1px solid rgba(148, 163, 184, 0.22) !important;
      box-shadow: 0 2px 10px -4px rgba(15, 23, 42, 0.05) !important;
    }
    /* 宿主原生弹出菜单与模型面板：白昼冷晶磨砂玻璃 */
    [data-testid="model-selector-panel"],
    [role="menu"],
    .surface-menu {
      border-radius: 16px !important;
      background: rgba(252, 253, 255, 0.94) !important;
      backdrop-filter: blur(24px) saturate(165%) !important;
      border: 1px solid rgba(148, 163, 184, 0.26) !important;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.96),
        0 20px 48px -10px rgba(15, 23, 42, 0.16),
        0 4px 12px rgba(15, 23, 42, 0.05) !important;
      animation: apPrismSpringIn 230ms cubic-bezier(0.22, 1, 0.36, 1) !important;
    }
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-thumb { background: rgba(100, 116, 139, 0.24); border-radius: 999px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(59, 130, 246, 0.45); }
    `
    : '';

  const surfaceBg = isDark
    ? 'linear-gradient(180deg, rgba(22, 24, 32, 0.95) 0%, rgba(14, 15, 21, 0.96) 100%)'
    : 'linear-gradient(180deg, rgba(255, 255, 255, 0.96) 0%, rgba(244, 248, 255, 0.94) 100%)';
  const surface2 = isDark ? 'rgba(255, 255, 255, 0.045)' : 'rgba(232, 238, 246, 0.65)';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(148, 163, 184, 0.28)';
  const rimHighlight = isDark
    ? 'linear-gradient(90deg, transparent 8%, rgba(147, 197, 253, 0.44) 50%, transparent 92%)'
    : 'linear-gradient(90deg, transparent 8%, rgba(56, 189, 248, 0.48) 50%, transparent 92%)';
  const textCol = isDark ? '#eceef2' : '#0f172a';
  const mutedCol = isDark ? '#989fae' : '#64748b';

  const unitFg = isDark ? '#d4d7df' : '#334155';
  const unitFgStrong = isDark ? '#f1f5f9' : '#0f172a';
  const unitHoverBg = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.055)';
  const unitActiveBg = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.09)';
  const unitRingTrack = isDark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(15, 23, 42, 0.14)';
  const unitPurple = isDark ? '#a78bfa' : '#7c3aed';

  return `${hostThemeCss}
  @keyframes apPrismSpringIn {
    0% { opacity: 0; transform: translateY(10px) scale(0.955); }
    72% { opacity: 1; transform: translateY(-1.5px) scale(1.006); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
  }

  /* 对话框模型选择正右侧：扁平无框 5 单元遥测信息条（严格适配深/浅双主题） */
  [${INLINE_BAR_ATTR}] {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    margin-left: 8px;
    flex-shrink: 1;
    min-width: 0;
    vertical-align: middle;
    font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    user-select: none;
  }
  .ap-unit {
    position: relative;
    isolation: isolate;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 26px;
    padding: 0 6px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: ${unitFg};
    font-size: 12px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.01em;
    white-space: nowrap;
    cursor: pointer;
    flex-shrink: 0;
    transition: color 140ms ease, opacity 140ms ease;
  }
  .ap-unit > * { position: relative; z-index: 1; }
  .ap-unit::before {
    content: "";
    position: absolute;
    inset: 1px 0;
    border-radius: 6px;
    border: 1px solid transparent;
    background: transparent;
    pointer-events: none;
    z-index: 0;
    transition: background-color 140ms ease, border-color 140ms ease;
  }
  .ap-unit:hover,
  .ap-unit[aria-expanded="true"] {
    color: ${unitFgStrong};
  }
  .ap-unit:hover::before { background: ${unitHoverBg}; }
  .ap-unit[aria-expanded="true"]::before {
    background: ${unitActiveBg};
    border-color: ${borderCol};
  }
  .ap-unit:active::before { background: ${unitActiveBg}; }

  .ap-mini-ring {
    width: 17px;
    height: 17px;
    display: block;
    flex-shrink: 0;
    overflow: visible;
  }
  .ap-mini-ring .tr {
    fill: none;
    stroke: ${unitRingTrack};
    stroke-width: 2.1;
  }
  .ap-mini-ring .fg {
    fill: none;
    stroke-width: 2.1;
    stroke-linecap: round;
    transition: stroke-dashoffset 280ms cubic-bezier(0.22, 1, 0.36, 1), stroke-dasharray 240ms ease, stroke 180ms ease;
  }
  .ap-quota-metric {
    display: inline-flex;
    align-items: flex-start;
    gap: 1.5px;
    line-height: 1;
  }
  .ap-val-strong {
    font-size: 12px;
    font-weight: 600;
    color: ${unitFgStrong};
    line-height: 1.05;
  }
  .ap-quota-sup {
    font-size: 8.5px;
    font-weight: 700;
    color: ${mutedCol};
    line-height: 1;
    margin-top: -1px;
    letter-spacing: -0.02em;
  }
  .ap-val-soft {
    font-size: 12px;
    font-weight: 500;
    color: ${unitFg};
    line-height: 1.05;
  }
  .ap-unit-ico {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .ap-unit-ico-purple { color: ${unitPurple}; }
  .ap-lab-glyph {
    font-size: 12.5px;
    font-weight: 700;
    line-height: 1;
    color: ${unitPurple};
  }

  /* 窄窗口渐进折叠，防止挤压输入框右侧按钮 */
  [${INLINE_BAR_ATTR}][data-density="compact"] .ap-unit { padding: 0 4.5px; gap: 4px; }
  [${INLINE_BAR_ATTR}][data-density="compact"] .ap-lab-txt { display: none; }
  [${INLINE_BAR_ATTR}][data-density="minimal"] .ap-unit-speed,
  [${INLINE_BAR_ATTR}][data-density="minimal"] .ap-unit-tokens,
  [${INLINE_BAR_ATTR}][data-density="minimal"] .ap-lab-txt { display: none; }

  /* 长按蓄力棱镜光环反馈 */
  [data-agy-prism-pressing="1"] {
    box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.55), 0 0 18px rgba(56, 189, 248, 0.34) !important;
    border-radius: 10px !important;
    transition: box-shadow 160ms ease !important;
  }

  /* 展开的光学切面监控详单浮层（阻尼弹簧入场 + 顶光折射边 + 4 档切工滑轨） */
  #${POPOVER_ID} {
    position: fixed;
    z-index: 10030;
    width: 416px;
    max-width: calc(100vw - 24px);
    background: ${surfaceBg};
    border: 1px solid ${borderCol};
    border-radius: 20px;
    padding: 15px 17px 16px;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, ${isDark ? '0.12' : '0.96'}),
      0 26px 60px -12px rgba(15, 23, 42, ${isDark ? '0.72' : '0.2'}),
      0 4px 14px rgba(15, 23, 42, ${isDark ? '0.35' : '0.06'});
    backdrop-filter: blur(26px) saturate(165%);
    color: ${textCol};
    font: 12.5px/1.45 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    transform-origin: bottom center;
    animation: apPrismSpringIn 260ms cubic-bezier(0.22, 1, 0.36, 1);
    overflow: hidden;
  }
  #${POPOVER_ID}::before {
    content: "";
    position: absolute;
    left: 22px;
    right: 22px;
    top: 0;
    height: 1px;
    background: ${rimHighlight};
    pointer-events: none;
  }
  #${POPOVER_ID} .ap-pop-head {
    display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;
  }
  #${POPOVER_ID} .ap-pop-title {
    display: flex; align-items: center; gap: 6px; font-weight: 600; font-size: 13px; letter-spacing: -0.01em;
  }
  #${POPOVER_ID} .ap-pop-hero {
    display: flex; align-items: center; gap: 14px; margin-bottom: 12px;
    padding: 10px 12px; border-radius: 14px; background: ${surface2}; border: 1px solid ${borderCol};
  }
  #${POPOVER_ID} canvas.ap-pop-vial { width: 60px; height: 94px; flex-shrink: 0; }
  #${POPOVER_ID} .ap-pop-grid {
    display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 12px;
  }
  #${POPOVER_ID} .ap-pop-tile {
    display: flex; align-items: center; gap: 9px;
    background: ${surface2}; border: 1px solid ${borderCol}; border-radius: 13px; padding: 8px 10px;
  }
  #${POPOVER_ID} .ap-pop-ring-sm { width: 32px; height: 32px; transform: rotate(-90deg); flex-shrink: 0; }
  #${POPOVER_ID} .ap-pop-ring-sm circle { fill: none; stroke-width: 3; }
  #${POPOVER_ID} .ap-pop-lbl { font-size: 10.5px; color: ${mutedCol}; }
  #${POPOVER_ID} .ap-pop-val { font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; margin-top: 1px; }
  #${POPOVER_ID} .ap-eff-row {
    display: flex; flex-direction: column; gap: 7px;
    padding-top: 10px; border-top: 1px solid ${borderCol};
  }
  #${POPOVER_ID} .ap-eff-top { display: flex; align-items: center; justify-content: space-between; }
  #${POPOVER_ID} .ap-eff-seg {
    display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px;
    background: ${surface2}; padding: 3px; border-radius: 12px; border: 1px solid ${borderCol};
  }
  #${POPOVER_ID} .ap-eff-btn {
    border: 1px solid transparent; background: transparent; color: ${mutedCol}; font-size: 11px; font-weight: 600;
    padding: 5px 4px; border-radius: 9px; cursor: pointer; transition: all 180ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  #${POPOVER_ID} .ap-eff-btn:hover { color: ${textCol}; background: rgba(148,163,184,0.12); }
  #${POPOVER_ID} .ap-eff-btn.is-active[data-lv="low"] {
    background: linear-gradient(135deg, rgba(59,130,246,0.22), rgba(56,189,248,0.18));
    border-color: rgba(96,165,250,0.48); color: ${isDark ? '#93c5fd' : '#1d4ed8'};
    box-shadow: 0 2px 10px rgba(59,130,246,0.2);
  }
  #${POPOVER_ID} .ap-eff-btn.is-active[data-lv="medium"] {
    background: linear-gradient(135deg, rgba(245,158,11,0.22), rgba(251,191,36,0.18));
    border-color: rgba(245,158,11,0.48); color: ${isDark ? '#fcd34d' : '#b45309'};
    box-shadow: 0 2px 10px rgba(245,158,11,0.2);
  }
  #${POPOVER_ID} .ap-eff-btn.is-active[data-lv="high"] {
    background: linear-gradient(135deg, rgba(249,115,22,0.22), rgba(244,63,94,0.18));
    border-color: rgba(249,115,22,0.48); color: ${isDark ? '#fdba74' : '#c2410c'};
    box-shadow: 0 2px 10px rgba(249,115,22,0.22);
  }
  #${POPOVER_ID} .ap-eff-btn.is-active[data-lv="xhigh"] {
    background: linear-gradient(135deg, rgba(168,85,247,0.26), rgba(236,72,153,0.2));
    border-color: rgba(192,132,252,0.58); color: ${isDark ? '#e9d5ff' : '#7e22ce'};
    box-shadow: 0 2px 12px rgba(168,85,247,0.28);
  }
  #${POPOVER_ID} .ap-pop-btn {
    border: 1px solid ${borderCol}; background: ${surface2}; color: ${textCol};
    border-radius: 9px; padding: 3px 9px; font-size: 11px; font-weight: 500; cursor: pointer;
    transition: all 140ms ease;
  }
  #${POPOVER_ID} .ap-pop-btn:hover { border-color: rgba(56, 189, 248, 0.55); transform: translateY(-1px); }
  #${POPOVER_ID} .ap-bar-track { height: 5px; border-radius: 99px; background: rgba(148,163,184,0.2); overflow: hidden; margin-top: 3px; }
  #${POPOVER_ID} .ap-bar-fill { height: 100%; border-radius: 99px; background: linear-gradient(90deg, #10b981, #38bdf8); }

  /* 长按弹出的 118 格 Model Lab 光学黑曜实验室浮层 */
  #${MLAB_POPUP_ID} {
    position: fixed;
    z-index: 10040;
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
    --p-shadow: 0 28px 72px -12px rgba(0, 0, 0, 0.78);
    --p-cell-bg: #1e2026;
    --p-cell-hover: #2a2d37;
    --p-cell-text: #e1e3e8;
    color: #eceef2;
    font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    transform-origin: bottom center;
    animation: apPrismSpringIn 270ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  #${MLAB_POPUP_ID} .mlab-panel::before {
    content: "";
    position: absolute;
    left: 28px;
    right: 28px;
    top: 0;
    height: 1px;
    background: linear-gradient(90deg, transparent 5%, rgba(147, 197, 253, 0.45) 50%, transparent 95%);
    pointer-events: none;
  }
  #${MLAB_POPUP_ID} .mlab-shell { position: relative; }
  #${MLAB_POPUP_ID} .mlab-trigger-bar {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    background: #18191f; border: 1px solid rgba(255,255,255,0.1); border-radius: 14px;
    padding: 7px 11px; margin-bottom: 7px; color: #eceef2; box-shadow: 0 10px 26px rgba(0,0,0,0.45);
  }
  #${MLAB_POPUP_ID} .mlab-trigger-left { display: flex; align-items: center; gap: 7px; font-size: 12px; color: #989fae; }
  #${MLAB_POPUP_ID} .mlab-trigger-right { display: flex; align-items: center; gap: 7px; }
  #${MLAB_POPUP_ID} .mlab-stability-pill { font-size: 10.5px; font-weight: 600; padding: 2px 8px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.1); color: #989fae; }
  #${MLAB_POPUP_ID} .mlab-stability-pill.is-volatile { background: rgba(244,200,106,0.15); border-color: rgba(244,200,106,0.42); color: #f4c86a; }
  #${MLAB_POPUP_ID} .mlab-stability-pill.is-critical { background: rgba(251,113,133,0.2); border-color: rgba(251,113,133,0.55); color: #fda4af; }
  #${MLAB_POPUP_ID} .mlab-active-pill { display: inline-flex; align-items: center; gap: 5px; background: #25272e; border: 1px solid rgba(255,255,255,0.12); color: #f3f4f6; border-radius: 9px; padding: 3px 9px; font-size: 11.5px; cursor: pointer; }
  #${MLAB_POPUP_ID} .mlab-pill-sym { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 5px; background: rgba(60,198,158,0.2); border: 1px solid #3cc69e; color: #7be8c7; font-size: 10px; font-weight: 700; }
  #${MLAB_POPUP_ID} .mlab-panel { position: relative; background: #141519; border: 1px solid rgba(255,255,255,0.1); border-radius: 20px; padding: 13px 15px 15px; box-shadow: 0 26px 68px rgba(0,0,0,0.72); overflow: hidden; }
  #${MLAB_POPUP_ID} .mlab-panel[data-stability="critical"] { border-color: rgba(251,113,133,0.5); box-shadow: 0 0 28px rgba(251,113,133,0.2), 0 26px 68px rgba(0,0,0,0.72); }
  #${MLAB_POPUP_ID} .mlab-panel.is-overload-shake { animation: apShake 85ms linear infinite; }
  @keyframes apShake { 0%{transform:translate(0,0)} 25%{transform:translate(-3px,2px)} 50%{transform:translate(3px,-2px)} 75%{transform:translate(-2px,-1px)} 100%{transform:translate(2px,2px)} }
  #${MLAB_POPUP_ID} .mlab-panel-head { display: flex; align-items: center; gap: 7px; margin-bottom: 9px; }
  #${MLAB_POPUP_ID} .mlab-head-title { font-size: 13.5px; font-weight: 600; }
  #${MLAB_POPUP_ID} .mlab-head-hint { font-size: 10.5px; color: #666c7a; margin-left: auto; }
  #${MLAB_POPUP_ID} .mlab-table-wrap { overflow-x: auto; }
  #${MLAB_POPUP_ID} .mlab-grid { display: grid; grid-template-columns: repeat(18, minmax(22px, 1fr)); gap: 3px; }
  #${MLAB_POPUP_ID} .mlab-f-grid { margin-top: 8px; }
  #${MLAB_POPUP_ID} .mlab-recess { grid-column: 3 / 13; grid-row: 1 / 4; display: flex; flex-direction: column; justify-content: center; padding: 2px 8px 2px 10px; pointer-events: none; }
  #${MLAB_POPUP_ID} .mlab-recess-brand { font-size: 19px; font-weight: 600; letter-spacing: -0.02em; }
  #${MLAB_POPUP_ID} .mlab-recess-sub { font-size: 10.5px; color: #989fae; margin-top: 2px; }
  #${MLAB_POPUP_ID} .mlab-bio-card { display: flex; align-items: center; gap: 9px; padding: 5px 9px; border-radius: 11px; background: #1c1e25; border: 1px solid rgba(255,255,255,0.16); }
  #${MLAB_POPUP_ID} .mlab-bio-badge { width: 38px; height: 38px; border-radius: 9px; display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0; border: 1.5px solid rgba(255,255,255,0.2); background: #252832; }
  #${MLAB_POPUP_ID} .mlab-bio-badge.tone-mint { background: rgba(60,198,158,0.2); border-color: #3cc69e; }
  #${MLAB_POPUP_ID} .mlab-bio-badge.tone-violet { background: rgba(164,111,242,0.22); border-color: #a46ff2; }
  #${MLAB_POPUP_ID} .mlab-bio-badge.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; }
  #${MLAB_POPUP_ID} .mlab-bio-badge.tone-amber { background: rgba(244,200,106,0.2); border-color: #f4c86a; }
  #${MLAB_POPUP_ID} .mlab-bio-badge.tone-radio { background: rgba(200,201,70,0.22); border-color: #c8c946; }
  #${MLAB_POPUP_ID} .mlab-bio-z { font-size: 8px; opacity: 0.72; line-height: 1; }
  #${MLAB_POPUP_ID} .mlab-bio-sym { font-size: 14px; font-weight: 700; line-height: 1.1; }
  #${MLAB_POPUP_ID} .mlab-bio-body { min-width: 0; flex: 1; }
  #${MLAB_POPUP_ID} .mlab-bio-head { display: flex; align-items: baseline; gap: 5px; font-size: 11.5px; }
  #${MLAB_POPUP_ID} .mlab-bio-en { font-size: 10px; color: #989fae; }
  #${MLAB_POPUP_ID} .mlab-bio-tag { font-size: 9.5px; padding: 1px 5px; border-radius: 99px; background: rgba(148,163,184,0.16); color: #cbd5e1; }
  #${MLAB_POPUP_ID} .mlab-bio-mass { font-size: 9.5px; color: #666c7a; margin-left: auto; }
  #${MLAB_POPUP_ID} .mlab-bio-intro { font-size: 10.5px; color: #cbd5e1; margin-top: 2px; line-height: 1.3; }
  #${MLAB_POPUP_ID} .mlab-bio-quota { font-size: 10px; color: #4ee2b5; margin-top: 2px; }
  #${MLAB_POPUP_ID} .mlab-range-marker { display: grid; place-items: center; font-size: 8px; color: #5e626c; }
  #${MLAB_POPUP_ID} .mlab-cell { appearance: none; aspect-ratio: 1; border-radius: 6px; border: 1px solid rgba(255,255,255,0.05); background: #1e2026; color: #e1e3e8; font-size: 10px; font-weight: 500; padding: 0; display: grid; place-items: center; cursor: pointer; transition: transform 130ms ease, background 130ms ease, border-color 130ms ease, box-shadow 140ms ease; }
  #${MLAB_POPUP_ID} .mlab-cell:hover { transform: translateY(-2px) scale(1.1); background: #2a2d37; border-color: rgba(255,255,255,0.22); z-index: 2; }
  #${MLAB_POPUP_ID} .mlab-cell.is-picked-flash { opacity: 0.22; transform: scale(0.92); }
  #${MLAB_POPUP_ID} .mlab-cell.is-ripple-pulse { transform: scale(1.08); border-color: rgba(125,211,252,0.58); box-shadow: 0 0 10px rgba(56,189,248,0.34); }
  #${MLAB_POPUP_ID} .mlab-cell.is-featured.tone-mint { background: rgba(60,198,158,0.18); border-color: #3cc69e; color: #ecfff9; box-shadow: 0 0 10px rgba(60,198,158,0.24); }
  #${MLAB_POPUP_ID} .mlab-cell.is-featured.tone-violet { background: rgba(164,111,242,0.22); border-color: #a46ff2; color: #f7f0ff; box-shadow: 0 0 10px rgba(164,111,242,0.28); }
  #${MLAB_POPUP_ID} .mlab-cell.is-featured.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; color: #fff5f0; box-shadow: 0 0 10px rgba(227,110,69,0.26); }
  #${MLAB_POPUP_ID} .mlab-console { display: flex; align-items: flex-end; gap: 12px; margin-top: 12px; flex-wrap: wrap; }
  #${MLAB_POPUP_ID} .mlab-flask-slot { position: relative; width: 70px; height: 80px; flex-shrink: 0; }
  #${MLAB_POPUP_ID} .mlab-flask-mount { position: relative; z-index: 1; width: 100%; height: 100%; }
  #${MLAB_POPUP_ID} .flask-svg { width: 100%; height: 100%; overflow: visible; }
  #${MLAB_POPUP_ID} .flask-outline { stroke: #7a7e87; }
  #${MLAB_POPUP_ID} .mlab-burner-glow { position: absolute; left: 8px; right: 8px; bottom: -2px; height: 14px; border-radius: 50%; filter: blur(7px); opacity: 0; transition: opacity 220ms ease; pointer-events: none; }
  #${MLAB_POPUP_ID} .mlab-flask-slot[data-heat="medium"] .mlab-burner-glow { opacity: 0.55; background: radial-gradient(circle, rgba(244,200,106,0.9), transparent 70%); }
  #${MLAB_POPUP_ID} .mlab-flask-slot[data-heat="high"] .mlab-burner-glow { opacity: 0.85; background: radial-gradient(circle, rgba(249,115,22,0.95), transparent 72%); }
  #${MLAB_POPUP_ID} .mlab-flask-slot[data-heat="xhigh"] .mlab-burner-glow { opacity: 0.96; background: radial-gradient(circle, rgba(192,132,252,0.98), rgba(244,114,182,0.55), transparent 72%); }
  #${MLAB_POPUP_ID} .mlab-controls { flex: 1; min-width: 240px; display: flex; flex-direction: column; gap: 8px; }
  #${MLAB_POPUP_ID} .mlab-slots-row { display: flex; gap: 6px; }
  #${MLAB_POPUP_ID} .mlab-slot { width: 32px; height: 32px; border-radius: 8px; border: 1px dashed rgba(255,255,255,0.18); background: rgba(255,255,255,0.02); display: grid; place-items: center; font-size: 11.5px; font-weight: 600; color: #fff; }
  #${MLAB_POPUP_ID} .mlab-slot.is-filled { border-style: solid; cursor: pointer; }
  #${MLAB_POPUP_ID} .mlab-slot.tone-neutral { background: #262830; border-color: #4a4e5a; }
  #${MLAB_POPUP_ID} .mlab-slot.tone-mint { background: rgba(60,198,158,0.22); border-color: #3cc69e; }
  #${MLAB_POPUP_ID} .mlab-slot.tone-violet { background: rgba(164,111,242,0.24); border-color: #a46ff2; }
  #${MLAB_POPUP_ID} .mlab-slot.tone-coral { background: rgba(227,110,69,0.24); border-color: #e36e45; }
  #${MLAB_POPUP_ID} .mlab-slot.tone-amber { background: rgba(244,200,106,0.22); border-color: #f4c86a; }
  #${MLAB_POPUP_ID} .mlab-slot.tone-radio { background: rgba(200,201,70,0.22); border-color: #c8c946; color: #f6fbab; }
  #${MLAB_POPUP_ID} .mlab-heat-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  #${MLAB_POPUP_ID} .mlab-heat-label { font-size: 11px; color: #989fae; font-weight: 600; }
  #${MLAB_POPUP_ID} .mlab-heat-seg { display: inline-flex; background: #1c1e25; border: 1px solid rgba(255,255,255,0.09); border-radius: 9px; padding: 2px; gap: 2px; }
  #${MLAB_POPUP_ID} .mlab-heat-btn { border: 1px solid transparent; background: transparent; color: #989fae; border-radius: 7px; padding: 3px 8px; font-size: 11px; font-weight: 600; cursor: pointer; transition: all 160ms ease; }
  #${MLAB_POPUP_ID} .mlab-heat-btn.is-active[data-heat="low"] { background: #21324b; border-color: rgba(138,180,248,0.38); color: #94bff9; }
  #${MLAB_POPUP_ID} .mlab-heat-btn.is-active[data-heat="medium"] { background: #3f331e; border-color: rgba(244,200,106,0.42); color: #f4c86a; }
  #${MLAB_POPUP_ID} .mlab-heat-btn.is-active[data-heat="high"] { background: #4a291f; border-color: rgba(242,155,126,0.42); color: #f29b7e; }
  #${MLAB_POPUP_ID} .mlab-heat-btn.is-active[data-heat="xhigh"] { background: #3b1d52; border-color: rgba(192,132,252,0.55); color: #e9d5ff; }
  #${MLAB_POPUP_ID} .mlab-chaos-btn { border: 1px solid rgba(251,113,133,0.38); background: rgba(251,113,133,0.14); color: #fda4af; border-radius: 7px; padding: 3px 7px; font-size: 11px; font-weight: 600; cursor: pointer; }
  #${MLAB_POPUP_ID} .mlab-clear-btn { border: none; background: transparent; color: #666c7a; font-size: 11px; cursor: pointer; padding: 3px 5px; }
  #${MLAB_POPUP_ID} .mlab-action-col { margin-left: auto; }
  #${MLAB_POPUP_ID} .mlab-brew-btn { border: none; border-radius: 999px; padding: 8px 18px; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: all 200ms ease; }
  #${MLAB_POPUP_ID} .mlab-brew-btn[data-heat="low"] { background: linear-gradient(135deg, #93bef6, #a4c8f9); color: #0d1829; }
  #${MLAB_POPUP_ID} .mlab-brew-btn[data-heat="medium"] { background: linear-gradient(135deg, #ebc372, #f5d38c); color: #241a08; }
  #${MLAB_POPUP_ID} .mlab-brew-btn[data-heat="high"] { background: linear-gradient(135deg, #e6a896, #f0b6a5); color: #26110b; }
  #${MLAB_POPUP_ID} .mlab-brew-btn[data-heat="xhigh"] { background: linear-gradient(135deg, #c084fc, #f472b6); color: #1c0826; }
  #${MLAB_POPUP_ID} .mlab-brew-btn.is-danger { background: linear-gradient(135deg, #fb7185, #f97316) !important; color: #fff !important; }
  #${MLAB_POPUP_ID} .mlab-birth-toast { position: absolute; top: 10px; right: 12px; display: flex; align-items: center; gap: 10px; background: #18191e; border: 1px solid #353740; border-radius: 13px; padding: 9px 12px; box-shadow: 0 16px 40px rgba(0,0,0,0.65); color: #f8fafc; opacity: 0; transform: translateY(-6px); transition: all 220ms ease; z-index: 20; }
  #${MLAB_POPUP_ID} .mlab-birth-toast.is-visible { opacity: 1; transform: translateY(0); }
  #${MLAB_POPUP_ID} .mlab-toast-badge { width: 34px; height: 34px; border-radius: 9px; display: grid; place-items: center; font-weight: 700; border: 1.5px solid transparent; }
  #${MLAB_POPUP_ID} .mlab-toast-badge.tone-coral { background: #462218; border-color: #e36e45; }
  #${MLAB_POPUP_ID} .mlab-toast-badge.tone-violet { background: #35234e; border-color: #a478f0; }
  #${MLAB_POPUP_ID} .mlab-toast-badge.tone-mint { background: #143831; border-color: #3cc69e; }
  #${MLAB_POPUP_ID} .mlab-toast-badge.tone-amber { background: #3f331e; border-color: #f4c86a; }
  #${MLAB_POPUP_ID} .mlab-toast-name { font-size: 12.5px; font-weight: 600; }
  #${MLAB_POPUP_ID} .mlab-toast-sub { font-size: 10.5px; color: #9ca3af; }
  .mlab-fly-drop { position: fixed; width: 26px; height: 26px; border-radius: 6px; background: var(--drop-color, #3cc69e); color: #0b0d12; font-size: 10.5px; font-weight: 700; display: grid; place-items: center; box-shadow: 0 0 16px var(--drop-color, #3cc69e); pointer-events: none; z-index: 10050; }
  .mlab-boom-canvas { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 10060; }

  /* 右键 /btw 与快捷斜杠自适应玻璃菜单 */
  #${MENU_ID} {
    position: fixed;
    z-index: 10050;
    min-width: 184px;
    padding: 5px;
    border-radius: 13px;
    background: ${surfaceBg};
    border: 1px solid ${borderCol};
    box-shadow: 0 18px 44px rgba(0, 0, 0, ${isDark ? '0.6' : '0.16'});
    backdrop-filter: blur(18px);
    color: ${textCol};
    font: 500 12px/1.35 -apple-system, BlinkMacSystemFont, "Inter", sans-serif;
  }
  #${MENU_ID} button {
    width: 100%; text-align: left; border: none; background: transparent; color: ${textCol};
    padding: 7px 10px; border-radius: 8px; cursor: pointer; display: flex; justify-content: space-between; font-size: 12px;
  }
  #${MENU_ID} button:hover { background: rgba(60, 198, 158, 0.16); color: ${isDark ? '#7be8c7' : '#0f766e'}; }
  #${MENU_ID} hr { border: none; border-top: 1px solid ${borderCol}; margin: 4px 0; }
  `;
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
  let openPopoverEl: HTMLElement | null = null;
  let openPopoverAnchorBtn: HTMLElement | null = null;
  let refreshOpenPopover: (() => void) | null = null;
  let popoverVial: ContextVialCanvas | null = null;
  let openMlabEl: HTMLElement | null = null;
  let activeMlabWidget: ModelLabWidget | null = null;
  let activeMenuEl: HTMLElement | null = null;
  let lastTrackedConversationId = '';
  const observedComposers = new WeakSet<HTMLElement>();

  // 1. 注入全局光学主题与内嵌组件样式
  const styleEl = document.createElement('style');
  styleEl.id = STYLE_ID;
  styleEl.textContent = buildInjectedCss(CFG.themeMode, CFG.flags.theme);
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
    if (openPopoverEl) {
      openPopoverEl.remove();
      openPopoverEl = null;
    }
  };

  const closeModelLabPopup = () => {
    activeMlabWidget?.destroy();
    activeMlabWidget = null;
    if (openMlabEl) {
      openMlabEl.remove();
      openMlabEl = null;
    }
  };

  const closeCtxMenu = () => {
    if (activeMenuEl) {
      activeMenuEl.remove();
      activeMenuEl = null;
    }
  };

  disposers.push(closePopover, closeModelLabPopup, closeCtxMenu);

  // 2. 打开监控详情浮层（锚定在输入框胶囊正上方）
  const toggleMonitorPopover = (anchorEl: HTMLElement, triggerEl: HTMLElement | null) => {
    if (openPopoverEl && openPopoverAnchorBtn === anchorEl) {
      closePopover();
      return;
    }
    if (openPopoverEl) closePopover();
    closeModelLabPopup();
    closeCtxMenu();

    const pop = document.createElement('div');
    pop.id = POPOVER_ID;
    document.body.appendChild(pop);
    openPopoverEl = pop;
    openPopoverAnchorBtn = anchorEl;
    anchorEl.setAttribute('aria-expanded', 'true');

    const renderPop = () => {
      const s = telemetry?.session;
      const totals = telemetry?.totals;
      const groups = telemetry?.groups ?? [];
      const curEffort = detectCurrentEffortFromTrigger(triggerEl);

      pop.innerHTML = `
        <div class="ap-pop-head">
          <div class="ap-pop-title"><span>✦</span><span>Prism 光学遥测 · 5h / 7d 额度</span></div>
          <div style="display:flex;gap:5px;">
            <button type="button" class="ap-pop-btn" data-act="refresh">刷新</button>
            <button type="button" class="ap-pop-btn" data-act="copy-cli" title="复制终端启动命令">>_ CLI</button>
            <button type="button" class="ap-pop-btn" data-act="open-lab">元素台 ✦</button>
          </div>
        </div>
        <div class="ap-pop-hero">
          <canvas class="ap-pop-vial"></canvas>
          <div style="flex:1;min-width:0;">
            <div style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(s?.title || '当前对话')}</div>
            <div class="ap-pop-lbl" style="margin-top:2px;">
              ${s ? `${fmtNum(s.contextUsedTokens)} / ${s.contextMaxTokens > 0 ? fmtNum(s.contextMaxTokens) : '—'} · 压缩 ${s.compactionCount} 次 · 缓存 ${s.cacheHitRate}%` : '等待读取本机只读数据库...'}
            </div>
            <div class="ap-pop-lbl" style="margin-top:2px;">
              速度：${s?.streamingTps ? `${s.streamingTps} tok/s` : '—'} · TTFT：${s?.avgTtftMs ? `${s.avgTtftMs}ms` : '—'}
              ${totals ? ` · 累计 ${fmtNum(totals.totalTokens)}（${totals.scannedSessions} 会话）` : ''}
            </div>
            ${(s?.categories ?? [])
              .slice(0, 3)
              .map(
                (c) => `
              <div style="margin-top:4px;">
                <div style="display:flex;justify-content:space-between;font-size:10.5px;"><span>${esc(c.label)}</span><span>${fmtNum(c.tokens)} (${c.percent}%)</span></div>
                <div class="ap-bar-track"><div class="ap-bar-fill" style="width:${Math.min(100, c.percent)}%"></div></div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="ap-pop-grid">
          ${groups
            .flatMap((g) =>
              g.buckets.map((b) => {
                const rr = 12;
                const cc = 2 * Math.PI * rr;
                const off = cc * (1 - b.remainingFraction);
                const col = b.remainingPercent <= 15 ? '#f43f5e' : b.remainingPercent <= 35 ? '#f59e0b' : '#22c55e';
                return `
            <div class="ap-pop-tile">
              <svg class="ap-pop-ring-sm" viewBox="0 0 32 32">
                <circle cx="16" cy="16" r="${rr}" stroke="rgba(148,163,184,0.22)" />
                <circle cx="16" cy="16" r="${rr}" stroke="${col}" stroke-linecap="round" stroke-dasharray="${cc.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" />
              </svg>
              <div style="min-width:0;flex:1;">
                <div class="ap-pop-lbl" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(g.displayName)} · ${b.window === '5h' ? '5h' : '7d'}</div>
                <div class="ap-pop-val">${b.remainingPercent}% <span class="ap-pop-lbl">${fmtCountdown(b.resetAtMs)}</span></div>
              </div>
            </div>`;
              })
            )
            .slice(0, 4)
            .join('') || '<div class="ap-pop-lbl">正在读取本机只读额度...</div>'}
        </div>

        <div class="ap-eff-row">
          <div class="ap-eff-top">
            <span class="ap-pop-lbl">推理等级切工滑轨</span>
            <span class="ap-pop-lbl">支持 Low / Med / High / Extra High</span>
          </div>
          <div class="ap-eff-seg">
            ${HEAT_SPECS.map(
              (h) =>
                `<button type="button" class="ap-eff-btn ${curEffort === h.id ? 'is-active' : ''}" data-lv="${h.id}" title="${h.desc}">${h.label}</button>`
            ).join('')}
          </div>
        </div>
      `;

      const canvas = pop.querySelector('canvas.ap-pop-vial') as HTMLCanvasElement | null;
      if (canvas) {
        popoverVial?.destroy();
        popoverVial = new ContextVialCanvas(canvas);
        popoverVial.setPercent(s?.contextUsagePercent ?? 0, CFG.vialAnimation);
      }

      pop.querySelector('[data-act="refresh"]')?.addEventListener('click', () => pullTelemetry(true));
      pop.querySelector('[data-act="copy-cli"]')?.addEventListener('click', (ev) => {
        const btn = ev.currentTarget as HTMLButtonElement;
        navigator.clipboard?.writeText('agy').catch(() => {});
        btn.textContent = '已复制 agy';
        window.setTimeout(() => {
          btn.textContent = '>_ CLI';
        }, 1400);
      });
      pop.querySelector('[data-act="open-lab"]')?.addEventListener('click', () => {
        closePopover();
        openModelLabPopup(triggerEl || anchorEl);
      });
      for (const btn of pop.querySelectorAll<HTMLButtonElement>('.ap-eff-btn')) {
        btn.addEventListener('click', () => {
          const lv = (btn.dataset.lv as HeatLevel) || 'medium';
          const switched = applyHostModelSwitch(triggerEl, { targetEffort: lv });
          for (const b of pop.querySelectorAll('.ap-eff-btn')) b.classList.toggle('is-active', b === btn);
          if (!switched.ok) {
            btn.title = '未在当前模型下找到该档位，请点模型名确认';
          }
        });
      }
    };

    refreshOpenPopover = renderPop;
    renderPop();
    const r = anchorEl.getBoundingClientRect();
    const popRect = pop.getBoundingClientRect();
    const left = Math.max(12, Math.min(window.innerWidth - popRect.width - 12, r.left - 40));
    const top = Math.max(12, r.top - popRect.height - 12);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
    pullTelemetry(false);
  };

  // 3. 长按模型按钮 / 点 ✦ Lab 弹出完整 118 格 Model Lab 元素周期表
  const openModelLabPopup = (triggerEl: HTMLElement) => {
    if (openMlabEl) {
      closeModelLabPopup();
      return;
    }
    closePopover();
    closeCtxMenu();

    const popup = document.createElement('div');
    popup.id = MLAB_POPUP_ID;
    document.body.appendChild(popup);
    openMlabEl = popup;

    activeMlabWidget = new ModelLabWidget(popup, {
      onModelPicked: (modelName, heat) => {
        applyHostModelSwitch(triggerEl, { targetModelHint: modelName, targetEffort: heat });
      }
    });
    activeMlabWidget.setAnimated(CFG.vialAnimation);
    if (telemetry?.models) {
      activeMlabWidget.setModels(telemetry.models);
    }

    const r = triggerEl.getBoundingClientRect();
    const box = popup.getBoundingClientRect();
    const left = Math.max(12, Math.min(window.innerWidth - box.width - 12, r.left - 24));
    const top = Math.max(12, r.top - box.height - 12);
    popup.style.left = `${left}px`;
    popup.style.top = `${top}px`;
    pullTelemetry(false);
  };

  // 4. 在对话框底栏模型选择按钮右侧内嵌扁平 5 单元遥测条 + 长按手势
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

  const applyBarDensity = (barEl: HTMLElement, composerEl: HTMLElement | null) => {
    const w = composerEl?.getBoundingClientRect().width || window.innerWidth;
    barEl.dataset.density = w < 470 ? 'minimal' : w < 590 ? 'compact' : 'full';
  };

  const updateInlineMonitorVisual = (barEl: HTMLElement) => {
    const isDark = CFG.themeMode === 'obsidian' ? true : CFG.themeMode === 'crystal' ? false : detectHostIsDark();
    const s = telemetry?.session;
    const totals = telemetry?.totals;
    const hasCtx = Boolean(s && s.contextMaxTokens > 0);
    const pct = s?.contextUsagePercent ?? 0;
    const used = s?.contextUsedTokens ?? 0;
    const max = s?.contextMaxTokens ?? 0;
    const tps = s?.streamingTps ?? null;
    const primaryBucket = telemetry?.groups?.[0]?.primaryBucket;
    const quotaPct = primaryBucket ? primaryBucket.remainingPercent : null;
    const quotaWin = primaryBucket?.window === 'weekly' ? '7d' : '5h';

    const r = 6.5;
    const circ = 2 * Math.PI * r; // ~40.84

    // 单元 1：5h / 7d 额度圆环 + 加粗百分比 + 上标窗口标签
    const quotaBtn = barEl.querySelector<HTMLElement>('.ap-unit-quota');
    const quotaFg = barEl.querySelector<SVGCircleElement>('.ap-quota-ring-fg');
    const quotaVal = barEl.querySelector<HTMLElement>('.ap-quota-val');
    const quotaSup = barEl.querySelector<HTMLElement>('.ap-quota-sup');
    if (quotaFg) {
      if (quotaPct === null) {
        quotaFg.style.strokeDasharray = `10 ${(circ - 10).toFixed(2)}`;
        quotaFg.style.strokeDashoffset = '0';
        quotaFg.style.stroke = isDark ? '#71717a' : '#94a3b8';
      } else {
        const frac = Math.max(0, Math.min(1, quotaPct / 100));
        quotaFg.style.strokeDasharray = circ.toFixed(2);
        quotaFg.style.strokeDashoffset = (circ * (1 - frac)).toFixed(2);
        quotaFg.style.stroke =
          quotaPct <= 15
            ? '#ef4444'
            : quotaPct <= 35
              ? '#f59e0b'
              : isDark
                ? '#22c55e'
                : '#16a34a';
      }
    }
    if (quotaVal) quotaVal.textContent = quotaPct !== null ? `${Math.round(quotaPct)}%` : '--%';
    if (quotaSup) {
      quotaSup.textContent = quotaPct !== null ? quotaWin : '';
      quotaSup.hidden = quotaPct === null;
    }
    if (quotaBtn) {
      const resetTxt = primaryBucket ? fmtCountdown(primaryBucket.resetAtMs) : '未知';
      quotaBtn.title =
        quotaPct !== null
          ? `模型剩余额度 (${quotaWin})：${quotaPct}%（重置：${resetTxt}）· 点击展开详单`
          : '正在读取模型剩余额度...';
    }

    // 单元 2：上下文窗口圆环（未就绪时呈 6 段虚线圆环 + --%，有数据时为实线进度环）
    const ctxBtn = barEl.querySelector<HTMLElement>('.ap-unit-ctx');
    const ctxFg = barEl.querySelector<SVGCircleElement>('.ap-ctx-ring-fg');
    const ctxVal = barEl.querySelector<HTMLElement>('.ap-ctx-val');
    if (ctxFg) {
      if (!hasCtx) {
        ctxFg.style.strokeDasharray = '3.4 3.41';
        ctxFg.style.strokeDashoffset = '0';
        ctxFg.style.stroke = isDark ? '#d4d4d8' : '#64748b';
      } else {
        const frac = Math.max(0.02, Math.min(1, pct / 100));
        ctxFg.style.strokeDasharray = circ.toFixed(2);
        ctxFg.style.strokeDashoffset = (circ * (1 - frac)).toFixed(2);
        ctxFg.style.stroke =
          pct >= 80
            ? '#f43f5e'
            : pct >= 58
              ? '#f59e0b'
              : isDark
                ? '#38bdf8'
                : '#0284c7';
      }
    }
    if (ctxVal) ctxVal.textContent = hasCtx ? `${Math.round(pct)}%` : '--%';
    if (ctxBtn) {
      ctxBtn.title = hasCtx
        ? `当前上下文窗口：${pct}%（${fmtNum(used)} / ${fmtNum(max)}）· 缓存命中 ${s?.cacheHitRate ?? 0}% · 点击展开详单`
        : '当前会话上下文数据尚未就绪 · 点击展开详单';
    }

    // 单元 3：输出速度 ⚡ -- tok/s
    const speedBtn = barEl.querySelector<HTMLElement>('.ap-unit-speed');
    const speedVal = barEl.querySelector<HTMLElement>('.ap-speed-val');
    if (speedVal) speedVal.textContent = tps !== null ? `${tps} tok/s` : '-- tok/s';
    if (speedBtn) {
      speedBtn.title =
        tps !== null
          ? `当前会话输出速度：${tps} tok/s${s?.peakTps ? `（峰值 ${s.peakTps} tok/s）` : ''}${s?.avgTtftMs ? ` · 首字延迟 ${s.avgTtftMs}ms` : ''}`
          : '等待模型流式输出以统计速度 (tok/s)';
    }

    // 单元 4：累计 Token 总量 ||| 6.36B
    const tokBtn = barEl.querySelector<HTMLElement>('.ap-unit-tokens');
    const tokVal = barEl.querySelector<HTMLElement>('.ap-tokens-val');
    const allTokens = totals?.totalTokens ?? 0;
    const sessionTokens = s ? s.totalInputTokens + s.totalCacheReadTokens + s.totalOutputTokens : 0;
    const displayTokens = allTokens > 0 ? allTokens : sessionTokens;
    if (tokVal) tokVal.textContent = displayTokens > 0 ? fmtNum(displayTokens) : '--';
    if (tokBtn) {
      tokBtn.title =
        totals && totals.totalTokens > 0
          ? `本机累计 Token：${fmtNum(totals.totalTokens)}（${totals.scannedSessions} 个会话 · 估算 $${totals.estimatedTotalCostUsd.toFixed(2)}）· 当前会话 ${fmtNum(sessionTokens)}`
          : '本机累计 Token 用量 · 点击展开详单';
    }
  };

  const syncComposerAnchors = () => {
    const triggers = document.querySelectorAll<HTMLElement>(
      '[data-testid="model-selector-trigger"], button[aria-label^="Select model"]'
    );

    for (const trigger of triggers) {
      if (trigger.closest('[data-testid="subagent-tab-conversation"]')) continue;

      // 会话切换检测：若窗口切换到另一会话则立刻刷新对应遥测
      const cid = extractHostModelContext(trigger)?.conversationId;
      if (cid && lastTrackedConversationId && cid !== lastTrackedConversationId) {
        lastTrackedConversationId = cid;
        pullTelemetry(false);
      }

      // 绑定长按手势弹出 Model Lab 元素周期表（短按完全保留原生行为）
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

      // 精准查找模型选择按钮所在的横向 Flex 行，把 5 单元扁平信息条放在模型选择正右侧
      if (!CFG.flags.vial) continue;
      const found = findHorizontalAnchor(trigger);
      if (!found) continue;
      const { container, anchorNode } = found;
      const composer = trigger.closest<HTMLElement>('.surface-composer-card, [data-testid="agent-input-box"]');

      let bar = container.querySelector<HTMLElement>(`:scope > [${INLINE_BAR_ATTR}]`);
      if (!bar) {
        composer?.querySelectorAll(`[${INLINE_BAR_ATTR}]`).forEach((old) => old.remove());

        bar = document.createElement('span');
        bar.setAttribute(INLINE_BAR_ATTR, '1');
        bar.innerHTML = `
          <button type="button" class="ap-unit ap-unit-quota" aria-label="模型剩余额度" aria-expanded="false">
            <svg class="ap-mini-ring" viewBox="0 0 18 18" aria-hidden="true">
              <circle class="tr" cx="9" cy="9" r="6.5"/>
              <circle class="fg ap-quota-ring-fg" cx="9" cy="9" r="6.5" transform="rotate(-90 9 9)"/>
            </svg>
            <span class="ap-quota-metric">
              <span class="ap-val-strong ap-quota-val">--%</span>
              <span class="ap-quota-sup" hidden>5h</span>
            </span>
          </button>
          <button type="button" class="ap-unit ap-unit-ctx" aria-label="当前会话上下文占用" aria-expanded="false">
            <svg class="ap-mini-ring" viewBox="0 0 18 18" aria-hidden="true">
              <circle class="tr" cx="9" cy="9" r="6.5"/>
              <circle class="fg ap-ctx-ring-fg" cx="9" cy="9" r="6.5" transform="rotate(-90 9 9)"/>
            </svg>
            <span class="ap-val-strong ap-ctx-val">--%</span>
          </button>
          <button type="button" class="ap-unit ap-unit-speed" aria-label="模型输出速度" aria-expanded="false">
            <span class="ap-unit-ico" aria-hidden="true">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                <path d="M9.6 1.2L3.5 9.1h4.1L6.4 14.8l6.1-7.9H8.4l1.2-5.7z" fill="#f97316"/>
                <path d="M9.1 2.2L4.7 8.4h3.2L7.1 13.4l3.6-5.1H7.9l1.2-6.1z" fill="#fbbf24" opacity="0.88"/>
              </svg>
            </span>
            <span class="ap-val-soft ap-speed-val">-- tok/s</span>
          </button>
          <button type="button" class="ap-unit ap-unit-tokens" aria-label="累计 Token 用量" aria-expanded="false">
            <span class="ap-unit-ico ap-unit-ico-purple" aria-hidden="true">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                <path d="M3.2 13V9.2M8 13V3.8M12.8 13V6.8"/>
              </svg>
            </span>
            <span class="ap-val-soft ap-tokens-val">--</span>
          </button>
          <button type="button" class="ap-unit ap-unit-lab" aria-label="打开 Model Lab 元素周期表" title="打开 Model Lab 元素周期表（亦支持长按模型名称打开）">
            <span class="ap-lab-glyph" aria-hidden="true">✦</span>
            <span class="ap-val-soft ap-lab-txt">Lab</span>
          </button>
        `;
        anchorNode.insertAdjacentElement('afterend', bar);

        const openFromBtn = (btn: HTMLElement) => (ev: Event) => {
          ev.stopPropagation();
          toggleMonitorPopover(btn, trigger);
        };
        for (const cls of ['.ap-unit-quota', '.ap-unit-ctx', '.ap-unit-speed', '.ap-unit-tokens']) {
          const btn = bar.querySelector<HTMLElement>(cls);
          if (btn) btn.addEventListener('click', openFromBtn(btn));
        }
        const labBtn = bar.querySelector<HTMLElement>('.ap-unit-lab');
        labBtn?.addEventListener('click', (ev) => {
          ev.stopPropagation();
          openModelLabPopup(trigger);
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
      applyBarDensity(bar, composer);
      updateInlineMonitorVisual(bar);
    }
  };

  // 点击外部或按 Escape 关闭浮层
  addListener(document, 'mousedown', (ev) => {
    const target = ev.target as Node | null;
    if (openPopoverEl && target && !openPopoverEl.contains(target) && !(target as HTMLElement).closest?.(`[${INLINE_BAR_ATTR}]`)) {
      closePopover();
    }
    if (openMlabEl && target && !openMlabEl.contains(target) && !(target as HTMLElement).closest?.('.ap-unit-lab')) {
      closeModelLabPopup();
    }
    if (activeMenuEl && target && !activeMenuEl.contains(target)) {
      closeCtxMenu();
    }
  });
  addListener(document, 'keydown', (ev) => {
    if ((ev as KeyboardEvent).key === 'Escape') {
      closePopover();
      closeModelLabPopup();
      closeCtxMenu();
    }
  });

  // 5. 右键 /btw 与快捷斜杠自适应玻璃菜单
  if (CFG.flags.contextMenuBtw) {
    const fillSlash = (cmd: string) => {
      const box = document.querySelector<HTMLElement>('[data-testid="agent-input-box"] [contenteditable="true"], [contenteditable="true"][role="textbox"]');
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
      const menu = document.createElement('div');
      menu.id = MENU_ID;
      menu.style.left = `${Math.min(window.innerWidth - 200, me.clientX)}px`;
      menu.style.top = `${Math.min(window.innerHeight - 210, me.clientY)}px`;
      menu.innerHTML = [
        '<button data-act="copy"><span>复制选中文本</span><span>⌘C</span></button>',
        '<button data-act="btw"><span>用 /btw 侧边追问</span><span>✦</span></button>',
        '<hr/>',
        '<button data-act="/plan"><span>填入 /plan</span><span>规划</span></button>',
        '<button data-act="/compact"><span>填入 /compact</span><span>压缩</span></button>',
        '<button data-act="/learn"><span>填入 /learn</span><span>沉淀</span></button>',
        '<button data-act="/grill-me"><span>填入 /grill-me</span><span>评审</span></button>'
      ].join('');
      document.body.appendChild(menu);
      activeMenuEl = menu;

      menu.addEventListener('click', (cev) => {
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
    if (openPopoverEl && refreshOpenPopover) {
      refreshOpenPopover();
    }
    if (activeMlabWidget && payload.models) {
      activeMlabWidget.setModels(payload.models);
    }
  };
  disposers.push(() => {
    delete window.__agyPrismLayer2PushTelemetry;
  });

  // 轻量防抖 MutationObserver 守护内嵌监控胶囊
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

  // 定时静默拉取本机只读额度与上下文
  const pollTimer = window.setInterval(() => pullTelemetry(false), 60_000);
  disposers.push(() => window.clearInterval(pollTimer));

  syncComposerAnchors();
  window.setTimeout(() => pullTelemetry(false), 500);

  window.__agyPrismLayer2Cleanup = () => {
    while (disposers.length > 0) {
      try {
        disposers.pop()?.();
      } catch {
        // 忽略清理异常
      }
    }
    for (const bar of document.querySelectorAll(`[${INLINE_BAR_ATTR}]`)) bar.remove();
    for (const el of document.querySelectorAll(`[${LONGPRESS_BOUND_ATTR}]`)) el.removeAttribute(LONGPRESS_BOUND_ATTR);
    delete window.__agyPrismLayer2Cleanup;
  };
}

bootstrapLayer2();
