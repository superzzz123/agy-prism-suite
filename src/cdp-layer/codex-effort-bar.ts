// 原生「模型」选择弹框内嵌单行纤巧 Codex 思考等级切换条（Shadow DOM 物理隔离，与原生菜单项等高 + 四档递进加速流光星云特效）
// 职责：
// 1. 精准识别 Antigravity 原生模型选择主弹框（多重特征交叉校验，绝不误插至工作区/分支/二级子菜单）
// 2. 在模型列表底部（View Usage 分割线上方）无缝嵌入单行纤巧 Codex 思考等级拖动条（高度约 32px，绝不突兀或撑大版面）
// 3. 实时同步当前选中模型族与真实支持的思考档位，拖动/点选/键盘切换即时落盘宿主模型，且动效强度与速度随思考等级阶梯提升

import type { HeatLevel } from '../shared/elements-catalog.js';
import type { PrismThemeMode } from '../shared/types.js';
import { cdpT, isCdpEnglish } from '../i18n/cdp-i18n.js';

export const MODEL_MENU_EFFORT_ATTR = 'data-agy-prism-model-menu-effort';

function escAttr(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface EffortHostModelOption {
  label?: string;
  modelId?: string;
  disabled?: unknown;
  [k: string]: unknown;
}

export interface EffortHostModelContext {
  modelOptions: EffortHostModelOption[];
  selectedModel?: EffortHostModelOption;
}

export interface ResolvedModelEffortGroup {
  familyLabel: string;
  currentHeat: HeatLevel;
  supportedHeats: HeatLevel[];
  variantByHeat: Partial<Record<HeatLevel, EffortHostModelOption>>;
}

interface MiniStarSpec {
  left: string;
  top: string;
  size: number;
  delay: string;
  dur: string;
  dx: number;
  dy: number;
  bright?: boolean;
}

const HEAT_ORDER: readonly HeatLevel[] = ['low', 'medium', 'high', 'xhigh'];

const HEAT_META: Record<HeatLevel, { zh: string; en: string; shortEn: string; desc: string; descEn: string }> = {
  low: { zh: '低', en: 'Low', shortEn: 'Low', desc: '极速低延迟', descEn: 'Ultra-fast low latency' },
  medium: { zh: '中', en: 'Medium', shortEn: 'Med', desc: '均衡日常思考', descEn: 'Balanced everyday reasoning' },
  high: { zh: '高', en: 'High', shortEn: 'High', desc: '深度复杂推理', descEn: 'Deep complex reasoning' },
  xhigh: { zh: '极高', en: 'Extra High', shortEn: 'Max', desc: '极限星云推导', descEn: 'Maximum depth reasoning' }
};

function heatLabel(heat: HeatLevel): string {
  const m = HEAT_META[heat];
  return isCdpEnglish() ? m.shortEn : cdpT(m.zh, m.shortEn);
}

function heatDesc(heat: HeatLevel): string {
  const m = HEAT_META[heat];
  return cdpT(m.desc, m.descEn);
}

/** 16 颗纤巧星河漂流粒子（速度通过 --star-speed 随 Low → Medium → High → Extra High 逐档加快） */
export const CODEX_COMPACT_STARS: readonly MiniStarSpec[] = [
  { left: '6%', top: '32%', size: 1.5, delay: '-0.2s', dur: '2.4s', dx: 12, dy: -1.4 },
  { left: '12%', top: '66%', size: 2.2, delay: '-1.1s', dur: '2.9s', dx: 15, dy: 1.4, bright: true },
  { left: '18%', top: '42%', size: 1.3, delay: '-0.6s', dur: '2.1s', dx: 11, dy: -1.1 },
  { left: '24%', top: '60%', size: 1.8, delay: '-1.6s', dur: '2.6s', dx: 16, dy: 1.3 },
  { left: '30%', top: '34%', size: 2.3, delay: '-0.4s', dur: '3.1s', dx: 14, dy: -1.5, bright: true },
  { left: '37%', top: '66%', size: 1.5, delay: '-1.3s', dur: '2.2s', dx: 13, dy: 1.2 },
  { left: '43%', top: '46%', size: 1.9, delay: '-0.9s', dur: '2.7s', dx: 15, dy: -1.3 },
  { left: '49%', top: '56%', size: 1.5, delay: '-1.8s', dur: '2.3s', dx: 16, dy: 1.4 },
  { left: '56%', top: '36%', size: 2.3, delay: '-0.5s', dur: '3.0s', dx: 15, dy: -1.4, bright: true },
  { left: '62%', top: '64%', size: 1.6, delay: '-1.4s', dur: '2.5s', dx: 13, dy: 1.2 },
  { left: '68%', top: '42%', size: 2.0, delay: '-0.3s', dur: '2.8s', dx: 14, dy: -1.3 },
  { left: '74%', top: '58%', size: 1.4, delay: '-1.2s', dur: '2.2s', dx: 12, dy: 1.1 },
  { left: '80%', top: '38%', size: 2.4, delay: '-0.8s', dur: '3.1s', dx: 13, dy: -1.4, bright: true },
  { left: '86%', top: '62%', size: 1.6, delay: '-1.5s', dur: '2.5s', dx: 11, dy: 1.2 },
  { left: '91%', top: '46%', size: 1.5, delay: '-0.7s', dur: '2.3s', dx: 10, dy: -1.0 },
  { left: '95%', top: '54%', size: 2.0, delay: '-1.9s', dur: '2.7s', dx: 9, dy: 1.0, bright: true }
];

export function detectHeatLevelFromLabel(label: string): HeatLevel | null {
  const s = String(label || '').trim();
  if (!s) return null;
  if (/\bxhigh\b|extra\s*high|\bextra\b|\bmax\b|极高|極高|超高/i.test(s)) return 'xhigh';
  if (/(?<!extra\s)\bhigh\b|(?<![极極超])高(?:\s*$|\s*[)）])/i.test(s)) return 'high';
  if (/\bmedium\b|\bmed\b|(?:\s|[（(])中(?:\s*$|\s*[)）])/i.test(s)) return 'medium';
  if (/\blow\b|minimal|(?:\s|[（(])低(?:\s*$|\s*[)）])/i.test(s)) return 'low';
  return null;
}

export function normalizeModelFamilyKey(label: string): string {
  return String(label || '')
    .replace(/\((?:extra(?:\s*high)?|xhigh|high|medium|med|low|minimal|max|极高|極高|超高|高|中|低)\)/gi, '')
    .replace(/\b(?:extra(?:\s*high)?|xhigh|high|medium|med|low|minimal|max)\b/gi, '')
    .replace(/(?:极高|極高|超高)\s*$/g, '')
    .replace(/\s+(?:高|中|低)\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 从宿主全部真实 modelOptions 中解析当前选中模型族的思考等级映射 */
export function resolveCurrentModelEffortGroup(
  modelOptions: readonly EffortHostModelOption[],
  selectedLabel: string
): ResolvedModelEffortGroup | null {
  const enabledOptions = modelOptions.filter((o) => Boolean(o.label) && !o.disabled);
  if (enabledOptions.length === 0) return null;

  const cleanSelected = String(selectedLabel || '').trim();
  const exactCurrent =
    enabledOptions.find((o) => String(o.label || '').trim().toLowerCase() === cleanSelected.toLowerCase()) ||
    enabledOptions[0];
  const baseLabel = cleanSelected || String(exactCurrent.label || '');
  const targetFamily = normalizeModelFamilyKey(baseLabel) || baseLabel;
  const targetFamilyLower = targetFamily.toLowerCase();

  const familyMatches = enabledOptions.filter((o) => {
    const fam = normalizeModelFamilyKey(String(o.label || '')).toLowerCase();
    return fam === targetFamilyLower;
  });

  const pool = familyMatches.length > 0 ? familyMatches : [exactCurrent];
  const variantByHeat: Partial<Record<HeatLevel, EffortHostModelOption>> = {};
  for (const opt of pool) {
    const h = detectHeatLevelFromLabel(String(opt.label || ''));
    if (h && !variantByHeat[h]) {
      variantByHeat[h] = opt;
    }
  }

  const supportedHeats = HEAT_ORDER.filter((h) => Boolean(variantByHeat[h]));
  const currentHeat =
    detectHeatLevelFromLabel(baseLabel) ||
    detectHeatLevelFromLabel(String(exactCurrent.label || '')) ||
    supportedHeats[Math.min(1, Math.max(0, supportedHeats.length - 1))] ||
    'medium';

  return {
    familyLabel: targetFamily,
    currentHeat,
    supportedHeats,
    variantByHeat
  };
}

function pickNearestSupportedHeat(supported: readonly HeatLevel[], desired: HeatLevel): HeatLevel {
  if (supported.length === 0 || supported.includes(desired)) return desired;
  const wantIdx = HEAT_ORDER.indexOf(desired);
  let best = supported[0];
  let bestDist = 99;
  for (const h of supported) {
    const d = Math.abs(HEAT_ORDER.indexOf(h) - wantIdx);
    if (d < bestDist) {
      bestDist = d;
      best = h;
    }
  }
  return best;
}

function buildCompactCodexBarCss(isDark: boolean): string {
  const divider = isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(15, 23, 42, 0.08)';
  const text = isDark ? '#e6eaf2' : '#1e293b';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const dim = isDark ? '#64748b' : '#94a3b8';
  const hoverBg = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.06)';
  const trackBg = isDark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(15, 23, 42, 0.09)';

  return `
    *, *::before, *::after { box-sizing: border-box; }
    :host {
      display: block;
      width: 100%;
    }
    @keyframes cmAuroraDrift {
      0% { transform: translate3d(-44%, 0, 0) scale(1); }
      50% { transform: translate3d(0%, 0, 0) scale(1.08); }
      100% { transform: translate3d(-44%, 0, 0) scale(1); }
    }
    @keyframes cmStreamFlow {
      0% { transform: translate3d(-50%, 0, 0); }
      100% { transform: translate3d(0%, 0, 0); }
    }
    @keyframes cmSheenSweep {
      0% { transform: translate3d(-140%, 0, 0) skewX(-24deg); opacity: 0; }
      18% { opacity: 0.96; }
      78% { opacity: 0.85; }
      100% { transform: translate3d(320%, 0, 0) skewX(-24deg); opacity: 0; }
    }
    @keyframes cmStarDrift {
      0% {
        transform: translate3d(calc(var(--sx, 12px) * -0.55), calc(var(--sy, -1.2px) * -0.5), 0) scale(0.55);
        opacity: 0.14;
      }
      35% {
        transform: translate3d(calc(var(--sx, 12px) * 0.15), var(--sy, -1.2px), 0) scale(1.28);
        opacity: 1;
      }
      72% {
        transform: translate3d(calc(var(--sx, 12px) * 0.72), calc(var(--sy, -1.2px) * -0.4), 0) scale(0.95);
        opacity: 0.82;
      }
      100% {
        transform: translate3d(var(--sx, 12px), calc(var(--sy, -1.2px) * 0.6), 0) scale(0.50);
        opacity: 0.12;
      }
    }
    @keyframes cmAuraPulse {
      0%, 100% { opacity: 0.28; transform: scale(0.98, 0.88); }
      50% { opacity: 0.80; transform: scale(1.03, 1.18); }
    }
    @keyframes cmThumbPulse {
      0%, 100% { transform: translate(-50%, -50%) scale(1); }
      50% { transform: translate(-50%, -50%) scale(1.08); }
    }
    @keyframes cmBoltPulse {
      0%, 100% { opacity: 0.72; transform: scale(0.95); }
      50% { opacity: 1; transform: scale(1.18); }
    }

    /* 上下结构嵌入式思考等级条：上方紧凑小字（思考 + 当前级别），下方全宽 24px 高饱满光学切换条 */
    .cm-wrap {
      --star-speed: 1.85;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 6px;
      min-height: 58px;
      padding: 8px 12px 10px;
      border-top: 1px solid ${divider};
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      color: ${text};
      user-select: none;
    }
    .cm-wrap[data-heat="low"] { --star-speed: 2.6; }
    .cm-wrap[data-heat="medium"] { --star-speed: 1.85; }
    .cm-wrap[data-heat="high"] { --star-speed: 1.3; }
    .cm-wrap[data-heat="xhigh"] { --star-speed: 0.92; }

    .cm-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-height: 16px;
      padding: 0 1px;
    }

    .cm-left {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }
    .cm-bolt {
      display: inline-grid;
      place-items: center;
      width: 12px;
      height: 12px;
      color: ${muted};
      transition: color 180ms ease;
    }
    .cm-wrap[data-heat="low"] .cm-bolt { color: ${isDark ? '#38bdf8' : '#0284c7'}; }
    .cm-wrap[data-heat="medium"] .cm-bolt { color: ${isDark ? '#60a5fa' : '#2563eb'}; }
    .cm-wrap[data-heat="high"] .cm-bolt { color: ${isDark ? '#60a5fa' : '#1a6ce7'}; }
    .cm-wrap[data-heat="xhigh"] .cm-bolt { color: ${isDark ? '#c084fc' : '#7c3aed'}; }

    .cm-label {
      font-size: 10.5px;
      font-weight: 560;
      letter-spacing: 0.02em;
      line-height: 14px;
      color: ${muted};
      white-space: nowrap;
    }

    .cm-slider {
      --track-h: 24px;
      --thumb-size: 26px;
      --slider-ratio: 0.3333;
      --effort-accent: #2563eb;
      position: relative;
      width: 100%;
      min-width: 140px;
      height: 32px;
      display: flex;
      align-items: center;
    }
    .cm-slider.is-kb-focus .cm-track {
      box-shadow: 0 0 0 2px var(--effort-accent, #2563eb);
    }
    .cm-slider[data-heat="low"] { --effort-accent: #0ea5e9; }
    .cm-slider[data-heat="medium"] { --effort-accent: #2563eb; }
    .cm-slider[data-heat="high"] { --effort-accent: #1a6ce7; }
    .cm-slider[data-heat="xhigh"] { --effort-accent: #8b5cf6; }

    .cm-aura {
      position: absolute;
      left: 1px;
      right: 1px;
      top: 2px;
      bottom: 2px;
      border-radius: 999px;
      pointer-events: none;
      filter: blur(5px);
      opacity: 0.24;
      background: linear-gradient(90deg, rgba(56, 189, 248, 0.48), rgba(37, 99, 235, 0.42));
      transition: background 220ms ease, opacity 220ms ease;
    }
    .cm-slider[data-heat="high"] .cm-aura {
      background: linear-gradient(90deg, rgba(29, 78, 216, 0.62), rgba(59, 130, 246, 0.56));
      opacity: 0.44;
    }
    .cm-slider[data-heat="xhigh"] .cm-aura {
      background: linear-gradient(90deg, rgba(37, 99, 235, 0.72), rgba(124, 58, 237, 0.82), rgba(236, 72, 153, 0.66));
      opacity: 0.64;
    }

    .cm-track {
      position: relative;
      width: 100%;
      height: var(--track-h);
      border-radius: 999px;
      background: ${trackBg};
      box-shadow:
        inset 0 1px 2px rgba(15, 23, 42, ${isDark ? '0.52' : '0.11'}),
        inset 0 0 0 1px ${isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.07)'};
      pointer-events: none;
    }
    .cm-fill {
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: calc(var(--thumb-size) + (100% - var(--thumb-size)) * var(--slider-ratio));
      border-radius: 999px;
      overflow: hidden;
      background: linear-gradient(90deg, #1d4ed8 0%, #2563eb 54%, #38bdf8 100%);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28);
      transition: width 200ms cubic-bezier(0.22, 1, 0.36, 1), background 200ms ease;
    }
    .cm-slider[data-heat="low"] .cm-fill {
      background: linear-gradient(90deg, #0284c7 0%, #0ea5e9 55%, #38bdf8 100%);
    }
    .cm-slider[data-heat="medium"] .cm-fill {
      background: linear-gradient(90deg, #1d4ed8 0%, #2563eb 52%, #3b82f6 100%);
    }
    .cm-slider[data-heat="high"] .cm-fill {
      background: linear-gradient(90deg, #1d4ed8 0%, #2563eb 42%, #3b82f6 76%, #60a5fa 100%);
    }
    .cm-slider[data-heat="xhigh"] .cm-fill {
      background: linear-gradient(90deg, #1d4ed8 0%, #4338ca 24%, #7c3aed 54%, #a855f7 80%, #c084fc 100%);
    }

    .cm-aurora {
      position: absolute;
      inset: 0;
      width: 210%;
      background: linear-gradient(90deg, rgba(125, 211, 252, 0.12) 0%, rgba(125, 211, 252, 0.46) 28%, rgba(56, 189, 248, 0.16) 52%, rgba(196, 181, 253, 0.46) 76%, rgba(125, 211, 252, 0.12) 100%);
      opacity: 0.54;
      will-change: transform;
    }
    .cm-slider[data-heat="high"] .cm-aurora {
      background: linear-gradient(90deg, rgba(96, 165, 250, 0.14) 0%, rgba(147, 197, 253, 0.58) 32%, rgba(59, 130, 246, 0.18) 58%, rgba(125, 211, 252, 0.56) 84%, rgba(96, 165, 250, 0.14) 100%);
      opacity: 0.76;
    }
    .cm-slider[data-heat="xhigh"] .cm-aurora {
      background: linear-gradient(90deg, rgba(59, 130, 246, 0.22) 0%, rgba(192, 132, 252, 0.68) 26%, rgba(244, 114, 182, 0.54) 52%, rgba(96, 165, 250, 0.62) 76%, rgba(192, 132, 252, 0.22) 100%);
      opacity: 0.96;
    }

    .cm-stream {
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
    .cm-slider[data-heat="medium"] .cm-stream { opacity: 0.22; }
    .cm-slider[data-heat="high"] .cm-stream { opacity: 0.32; }
    .cm-slider[data-heat="xhigh"] .cm-stream {
      background: repeating-linear-gradient(
        -58deg,
        rgba(255, 255, 255, 0) 0 8px,
        rgba(255, 255, 255, 0.24) 8px 12px,
        rgba(244, 114, 182, 0.20) 12px 16px,
        rgba(255, 255, 255, 0) 16px 24px
      );
      opacity: 0.44;
    }

    .cm-flow {
      position: absolute;
      top: -1px;
      bottom: -1px;
      left: 0;
      width: 36%;
      background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.56), transparent);
      opacity: 0;
      will-change: transform, opacity;
    }
    .cm-flow-b {
      width: 24%;
      background: linear-gradient(90deg, transparent, rgba(224, 242, 254, 0.62), transparent);
    }

    .cm-stars {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }
    .cm-star {
      position: absolute;
      border-radius: 50%;
      background: #ffffff;
      box-shadow: 0 0 4px rgba(255, 255, 255, 0.95), 0 0 7px rgba(196, 181, 253, 0.82);
      opacity: 0.28;
      will-change: transform, opacity;
    }
    .cm-star.is-bright {
      box-shadow: 0 0 6px #ffffff, 0 0 11px rgba(216, 180, 254, 0.98);
    }
    .cm-slider[data-heat="low"] .cm-star:nth-child(n+5) { display: none; }
    .cm-slider[data-heat="low"] .cm-star { opacity: 0.48; }
    .cm-slider[data-heat="medium"] .cm-star:nth-child(n+9) { display: none; }
    .cm-slider[data-heat="medium"] .cm-star { opacity: 0.66; }
    .cm-slider[data-heat="high"] .cm-star:nth-child(n+13) { display: none; }
    .cm-slider[data-heat="high"] .cm-star { opacity: 0.84; }
    .cm-slider[data-heat="xhigh"] .cm-star { opacity: 1; }

    .cm-dots {
      position: absolute;
      inset: 0;
      z-index: 2;
      pointer-events: none;
    }
    .cm-dot {
      position: absolute;
      top: 50%;
      left: calc(var(--thumb-size) / 2 + (100% - var(--thumb-size)) * var(--stop-ratio));
      width: 6.5px;
      height: 6.5px;
      border-radius: 50%;
      transform: translate(-50%, -50%);
      background: ${isDark ? 'rgba(203, 213, 225, 0.64)' : 'rgba(100, 116, 139, 0.62)'};
      box-shadow: 0 0 0 1.5px ${isDark ? 'rgba(15, 23, 42, 0.42)' : 'rgba(255, 255, 255, 0.80)'};
      transition: background 160ms ease, opacity 160ms ease, transform 160ms ease, box-shadow 160ms ease;
    }
    .cm-slider:hover .cm-dot:not(.is-active) {
      transform: translate(-50%, -50%) scale(1.16);
    }
    .cm-dot.is-passed {
      background: rgba(255, 255, 255, 0.94);
      box-shadow: 0 0 0 1.5px rgba(15, 23, 42, 0.22), 0 0 6px rgba(255, 255, 255, 0.52);
    }
    .cm-slider[data-heat="xhigh"] .cm-dot.is-passed {
      background: rgba(255, 255, 255, 0.92);
      box-shadow: 0 0 0 1.5px rgba(49, 16, 94, 0.34), 0 0 6px rgba(255, 255, 255, 0.55);
    }
    .cm-dot.is-dim {
      background: transparent;
      border: 1.2px dashed ${isDark ? 'rgba(148, 163, 184, 0.52)' : 'rgba(100, 116, 139, 0.52)'};
      box-shadow: none;
    }
    .cm-dot.is-active { opacity: 0; }

    .cm-thumb {
      position: absolute;
      top: 50%;
      left: calc(var(--thumb-size) / 2 + (100% - var(--thumb-size)) * var(--slider-ratio));
      width: var(--thumb-size);
      height: var(--thumb-size);
      border-radius: 50%;
      background: #ffffff;
      z-index: 3;
      transform: translate(-50%, -50%) scale(1);
      box-shadow: 0 1.5px 4px rgba(15, 23, 42, ${isDark ? '0.46' : '0.22'}), 0 0 0 1px rgba(15, 23, 42, 0.08);
      transition: left 200ms cubic-bezier(0.22, 1, 0.36, 1), transform 160ms ease, box-shadow 200ms ease;
    }
    .cm-slider[data-heat="low"] .cm-thumb {
      box-shadow: 0 1.5px 5px rgba(14, 165, 233, 0.40), 0 0 8px rgba(56, 189, 248, 0.36), 0 0 0 1px rgba(255, 255, 255, 0.94);
    }
    .cm-slider[data-heat="high"] .cm-thumb {
      box-shadow: 0 1.5px 6px rgba(37, 99, 235, 0.46), 0 0 10px rgba(59, 130, 246, 0.38), 0 0 0 1px rgba(255, 255, 255, 0.94);
    }
    .cm-slider[data-heat="xhigh"] .cm-thumb {
      box-shadow: 0 1.5px 8px rgba(139, 92, 246, 0.64), 0 0 14px rgba(192, 132, 252, 0.56), 0 0 0 1.2px rgba(255, 255, 255, 0.98);
    }
    .cm-slider:hover .cm-thumb {
      transform: translate(-50%, -50%) scale(1.08);
    }

    .cm-range {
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
    .cm-range:focus,
    .cm-range:focus-visible {
      outline: none;
    }
    .cm-range::-webkit-slider-runnable-track {
      height: var(--track-h);
      border: 0;
      border-radius: 999px;
      background: transparent;
    }
    .cm-range::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: var(--thumb-size);
      height: var(--thumb-size);
      margin-block-start: calc((var(--track-h) - var(--thumb-size)) / 2);
      border: 0;
      border-radius: 50%;
      background: transparent;
    }
    .cm-range::-moz-range-track {
      height: var(--track-h);
      border: 0;
      border-radius: 999px;
      background: transparent;
    }
    .cm-range::-moz-range-thumb {
      width: var(--thumb-size);
      height: var(--thumb-size);
      border: 0;
      border-radius: 50%;
      background: transparent;
    }

    .cm-right {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      flex-shrink: 0;
    }
    .cm-level {
      appearance: none;
      border: 1px solid ${isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.09)'};
      background: ${isDark ? 'rgba(255, 255, 255, 0.045)' : 'rgba(15, 23, 42, 0.04)'};
      border-radius: 999px;
      padding: 1px 7px;
      min-width: 28px;
      text-align: center;
      font-size: 10.5px;
      font-weight: 700;
      line-height: 15px;
      letter-spacing: 0.01em;
      color: ${isDark ? '#60a5fa' : '#2563eb'};
      cursor: pointer;
      white-space: nowrap;
      transition: color 180ms ease, background 160ms ease, border-color 160ms ease, opacity 140ms ease;
    }
    .cm-level:hover {
      background: ${hoverBg};
      opacity: 0.94;
    }
    .cm-wrap[data-heat="low"] .cm-level {
      color: ${isDark ? '#7dd3fc' : '#0284c7'};
      border-color: ${isDark ? 'rgba(56, 189, 248, 0.28)' : 'rgba(2, 132, 199, 0.22)'};
      background: ${isDark ? 'rgba(14, 165, 233, 0.12)' : 'rgba(14, 165, 233, 0.08)'};
    }
    .cm-wrap[data-heat="medium"] .cm-level {
      color: ${isDark ? '#60a5fa' : '#2563eb'};
      border-color: ${isDark ? 'rgba(96, 165, 250, 0.28)' : 'rgba(37, 99, 235, 0.22)'};
      background: ${isDark ? 'rgba(37, 99, 235, 0.13)' : 'rgba(37, 99, 235, 0.08)'};
    }
    .cm-wrap[data-heat="high"] .cm-level {
      color: ${isDark ? '#93c5fd' : '#1d4ed8'};
      border-color: ${isDark ? 'rgba(96, 165, 250, 0.36)' : 'rgba(29, 78, 216, 0.26)'};
      background: ${isDark ? 'rgba(37, 99, 235, 0.17)' : 'rgba(29, 78, 216, 0.10)'};
    }
    .cm-wrap[data-heat="xhigh"] .cm-level {
      border-color: ${isDark ? 'rgba(192, 132, 252, 0.38)' : 'rgba(124, 58, 237, 0.28)'};
      background: ${isDark ? 'rgba(168, 85, 247, 0.16)' : 'rgba(124, 58, 237, 0.10)'};
    }
    .cm-wrap[data-heat="xhigh"] .cm-level-text {
      background: linear-gradient(90deg, ${isDark ? '#818cf8, #c084fc, #f472b6' : '#4338ca, #7c3aed, #a855f7'});
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }
    .cm-level.is-fallback {
      background: ${isDark ? 'rgba(245, 158, 11, 0.12)' : 'rgba(217, 119, 6, 0.08)'} !important;
      border-color: ${isDark ? 'rgba(251, 191, 36, 0.30)' : 'rgba(180, 83, 9, 0.22)'} !important;
      color: ${isDark ? '#fbbf24' : '#b45309'} !important;
      font-size: 9.5px;
    }
    .cm-level.is-fallback .cm-level-text {
      background: none !important;
      color: inherit !important;
    }

    @media (prefers-reduced-motion: no-preference) {
      .cm-wrap[data-fx-paused="false"] .cm-aurora {
        animation: cmAuroraDrift 14s ease-in-out infinite;
      }
      .cm-wrap[data-fx-paused="false"][data-heat="medium"] .cm-aurora { animation-duration: 10s; }
      .cm-wrap[data-fx-paused="false"][data-heat="high"] .cm-aurora { animation-duration: 6.8s; }
      .cm-wrap[data-fx-paused="false"][data-heat="xhigh"] .cm-aurora { animation-duration: 4.5s; }

      .cm-wrap[data-fx-paused="false"] .cm-stream {
        animation: cmStreamFlow 11s linear infinite;
      }
      .cm-wrap[data-fx-paused="false"][data-heat="medium"] .cm-stream { animation-duration: 7.5s; }
      .cm-wrap[data-fx-paused="false"][data-heat="high"] .cm-stream { animation-duration: 5.0s; }
      .cm-wrap[data-fx-paused="false"][data-heat="xhigh"] .cm-stream { animation-duration: 3.2s; }

      .cm-wrap[data-fx-paused="false"] .cm-flow {
        animation: cmSheenSweep 10.5s cubic-bezier(0.25, 0.1, 0.25, 1) infinite;
      }
      .cm-wrap[data-fx-paused="false"] .cm-flow-b {
        animation: cmSheenSweep 10.5s cubic-bezier(0.25, 0.1, 0.25, 1) -5.25s infinite;
      }
      .cm-wrap[data-fx-paused="false"][data-heat="medium"] .cm-flow { animation-duration: 7.2s; }
      .cm-wrap[data-fx-paused="false"][data-heat="medium"] .cm-flow-b { animation-duration: 7.2s; animation-delay: -3.6s; }
      .cm-wrap[data-fx-paused="false"][data-heat="high"] .cm-flow { animation-duration: 4.8s; }
      .cm-wrap[data-fx-paused="false"][data-heat="high"] .cm-flow-b { animation-duration: 4.8s; animation-delay: -2.4s; }
      .cm-wrap[data-fx-paused="false"][data-heat="xhigh"] .cm-flow { animation-duration: 3.1s; }
      .cm-wrap[data-fx-paused="false"][data-heat="xhigh"] .cm-flow-b { animation-duration: 3.1s; animation-delay: -1.55s; }

      .cm-wrap[data-fx-paused="false"] .cm-star {
        animation: cmStarDrift calc(var(--st, 2.6s) * var(--star-speed, 1.85)) linear calc(var(--sd, 0s) * var(--star-speed, 1.85)) infinite;
      }

      .cm-wrap[data-fx-paused="false"] .cm-aura {
        animation: cmAuraPulse 8.5s ease-in-out infinite;
      }
      .cm-wrap[data-fx-paused="false"][data-heat="medium"] .cm-aura { animation-duration: 6.2s; }
      .cm-wrap[data-fx-paused="false"][data-heat="high"] .cm-aura { animation-duration: 4.4s; }
      .cm-wrap[data-fx-paused="false"][data-heat="xhigh"] .cm-aura { animation-duration: 3.0s; }

      .cm-wrap[data-fx-paused="false"] .cm-thumb {
        animation: cmThumbPulse 7.5s ease-in-out infinite;
      }
      .cm-wrap[data-fx-paused="false"][data-heat="medium"] .cm-thumb { animation-duration: 5.5s; }
      .cm-wrap[data-fx-paused="false"][data-heat="high"] .cm-thumb { animation-duration: 4.0s; }
      .cm-wrap[data-fx-paused="false"][data-heat="xhigh"] .cm-thumb { animation-duration: 2.8s; }

      .cm-wrap[data-fx-paused="false"][data-heat="medium"] .cm-bolt { animation: cmBoltPulse 6.0s ease-in-out infinite; }
      .cm-wrap[data-fx-paused="false"][data-heat="high"] .cm-bolt { animation: cmBoltPulse 4.2s ease-in-out infinite; }
      .cm-wrap[data-fx-paused="false"][data-heat="xhigh"] .cm-bolt { animation: cmBoltPulse 2.8s ease-in-out infinite; }
    }
  `;
}

export interface ModelMenuEffortIntegratorOptions {
  isDark: () => boolean;
  getThemeMode: () => PrismThemeMode;
  isAnimated: () => boolean;
  getHostModelContext: () => EffortHostModelContext | null;
  applyModelSwitch: (opts: {
    targetLabel?: string;
    targetModelId?: string;
    targetEffort: HeatLevel;
    keepMenuOpen?: boolean;
  }) => { ok: boolean; appliedLabel?: string };
  captureOpenMenuControllers?: (menuEl: HTMLElement) => Array<() => void>;
  captureTriggerOpenState?: () => () => boolean;
  reopenModelMenu?: () => void;
  onModelSwitched?: () => void;
}

/** 监听宿主原生模型选择弹框展开，并在其内容底部和谐集成加宽版 Codex 思考等级拖动条 */
export class ModelMenuEffortIntegrator {
  private observer: MutationObserver | null = null;
  private scanTimer: number | null = null;
  private mountedHosts = new Set<HTMLElement>();
  private hostCleanups = new Map<HTMLElement, () => void>();
  private keepAliveTimers: number[] = [];
  private keepAliveCleanup: (() => void) | null = null;

  constructor(private readonly opts: ModelMenuEffortIntegratorOptions) {}

  start(): void {
    this.scheduleScan(40);
    if (typeof MutationObserver === 'undefined' || !document.body) return;
    this.observer = new MutationObserver(() => {
      this.scheduleScan(16);
    });
    this.observer.observe(document.body, { childList: true, subtree: true });
  }

  private clearKeepAliveGuard(): void {
    for (const t of this.keepAliveTimers) {
      window.clearTimeout(t);
    }
    this.keepAliveTimers = [];
    this.keepAliveCleanup?.();
    this.keepAliveCleanup = null;
  }

  destroy(): void {
    if (this.scanTimer !== null) {
      window.clearTimeout(this.scanTimer);
      this.scanTimer = null;
    }
    this.clearKeepAliveGuard();
    this.observer?.disconnect();
    this.observer = null;
    for (const cleanup of this.hostCleanups.values()) {
      cleanup();
    }
    this.hostCleanups.clear();
    for (const host of this.mountedHosts) {
      host.remove();
    }
    this.mountedHosts.clear();
    for (const stale of document.querySelectorAll(`[${MODEL_MENU_EFFORT_ATTR}]`)) {
      stale.remove();
    }
  }

  private scheduleScan(delayMs: number): void {
    if (this.scanTimer !== null) return;
    this.scanTimer = window.setTimeout(() => {
      this.scanTimer = null;
      this.scanOpenModelMenus();
    }, delayMs);
  }

  private isModelSelectorMenuCandidate(el: HTMLElement): boolean {
    if (el.closest('[id^="agy-prism-l2-"], [data-agy-prism-inline-monitor], [' + MODEL_MENU_EFFORT_ATTR + ']')) {
      return false;
    }
    if (el.getAttribute('role') === 'tooltip') return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 200 || rect.height < 140) return false;

    const text = (el.textContent || '').trim();
    if (!text || text.length < 24) return false;

    const familyTokens = ['gemini', 'claude', 'gpt-', 'orchestrator', '任务编排器', '任務編排器', '编排器', '編排器'];
    let hitCount = 0;
    const lower = text.toLowerCase();
    for (const tok of familyTokens) {
      if (lower.includes(tok)) hitCount++;
    }
    const hasUsageFooter = /view\s+usage|select\s+plan|查看用量|查看使用|查看配额|查看额度|使用情况|使用情況|用量统计|选择套餐|檢視用量|檢視使用|檢視配額|檢視額度|選擇方案|refresh\s+(?:plan|quota)|刷新(?:套餐|计划|配额|额度)|重新整理(?:方案|配額|額度)/i.test(text);
    const hasModelHeader = /(?:^|\s)(?:模型|模型列表|可用模型|models?)(?:\s|$)/i.test(text.slice(0, 48));

    return hitCount >= 2 || (hitCount >= 1 && (hasUsageFooter || hasModelHeader));
  }

  private findUsageFooterDirectChild(menuEl: HTMLElement): HTMLElement | null {
    const walker = document.createTreeWalker(menuEl, NodeFilter.SHOW_TEXT);
    let node: Node | null = walker.nextNode();
    let fallbackChild: HTMLElement | null = null;
    while (node) {
      const val = (node.nodeValue || '').trim();
      const isPrimaryUsage = /^(?:View Usage|查看用量|查看使用情况|查看配额|查看额度|用量统计|使用情况|檢視用量|檢視使用情況|檢視配額|檢視額度|使用情況)$/i.test(val);
      const isSecondaryFooter =
        !isPrimaryUsage &&
        /^(?:Refresh\s+(?:plan|quota)|Refresh\s+plan\s+and\s+quota|Select\s+plan|Upgrade(?:\s+plan)?|刷新(?:套餐|计划|配额|额度)|选择套餐|重新整理(?:方案|配額|額度)|選擇方案)$/i.test(val);
      if (isPrimaryUsage || isSecondaryFooter) {
        let cur = node.parentElement;
        while (cur && cur.parentElement && cur.parentElement !== menuEl) {
          cur = cur.parentElement;
        }
        if (cur && cur.parentElement === menuEl) {
          if (isPrimaryUsage) return cur;
          if (!fallbackChild) fallbackChild = cur;
        }
      }
      node = walker.nextNode();
    }
    return fallbackChild;
  }

  private findBestMenuContainer(portal: HTMLElement): HTMLElement | null {
    const candidates = Array.from(
      portal.querySelectorAll<HTMLElement>(
        '[role="menu"], [role="listbox"], [data-side] > [data-open], [data-side] > [tabindex], [data-side] > div'
      )
    );
    const matched = candidates.filter((el) => this.isModelSelectorMenuCandidate(el));
    if (matched.length === 0) return null;
    matched.sort((a, b) => {
      const aHasUsage = this.findUsageFooterDirectChild(a) ? 1 : 0;
      const bHasUsage = this.findUsageFooterDirectChild(b) ? 1 : 0;
      if (aHasUsage !== bHasUsage) return bHasUsage - aHasUsage;
      return a.contains(b) ? 1 : b.contains(a) ? -1 : 0;
    });
    return matched[0] || null;
  }

  private scanOpenModelMenus(): void {
    for (const h of Array.from(this.mountedHosts)) {
      if (!h.isConnected) {
        this.hostCleanups.get(h)?.();
        this.hostCleanups.delete(h);
        this.mountedHosts.delete(h);
      }
    }

    const portals = document.querySelectorAll<HTMLElement>(
      '[data-base-ui-portal], [data-floating-ui-portal], [data-radix-popper-content-wrapper]'
    );
    for (const portal of portals) {
      if (portal.querySelector(`[${MODEL_MENU_EFFORT_ATTR}]`)) continue;
      const menuEl = this.findBestMenuContainer(portal);
      if (!menuEl) continue;
      this.mountEffortSection(menuEl);
    }
  }

  private mountEffortSection(menuEl: HTMLElement): void {
    const ctx = this.opts.getHostModelContext();
    if (!ctx || ctx.modelOptions.length === 0) return;

    const initialGroup = resolveCurrentModelEffortGroup(ctx.modelOptions, String(ctx.selectedModel?.label || ''));
    if (!initialGroup) return;

    const host = document.createElement('div');
    host.setAttribute(MODEL_MENU_EFFORT_ATTR, '1');
    host.style.cssText = 'display:block;width:100%;flex-shrink:0;';

    const stopBubble = (ev: Event) => {
      ev.stopPropagation();
    };
    const stopKeyExceptEsc = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') ev.stopPropagation();
    };
    host.addEventListener('pointerdown', stopBubble);
    host.addEventListener('mousedown', stopBubble);
    host.addEventListener('pointerup', stopBubble);
    host.addEventListener('mouseup', stopBubble);
    host.addEventListener('click', stopBubble);
    host.addEventListener('input', stopBubble);
    host.addEventListener('change', stopBubble);
    host.addEventListener('keydown', stopKeyExceptEsc);

    const shadow = host.attachShadow({ mode: 'open' });
    const isDark = this.opts.isDark();
    const initIdx = Math.max(0, HEAT_ORDER.indexOf(initialGroup.currentHeat));
    const initRatio = initIdx / (HEAT_ORDER.length - 1);

    shadow.innerHTML = `
      <style>${buildCompactCodexBarCss(isDark)}</style>
      <div class="cm-wrap" data-heat="${initialGroup.currentHeat}" data-fx-paused="${!this.opts.isAnimated() ? 'true' : 'false'}">
        <div class="cm-head">
          <div class="cm-left" title="${escAttr(initialGroup.familyLabel)}">
            <span class="cm-bolt" aria-hidden="true">
              <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9.4 1.6L3.6 9h4.1l-1.1 5.4L12.4 7H8.3l1.1-5.4z"/>
              </svg>
            </span>
            <span class="cm-label">${escAttr(cdpT('思考', 'Effort'))}</span>
          </div>
          <div class="cm-right">
            <button type="button" class="cm-level" title="${cdpT('点击切换下一思考等级', 'Click to cycle reasoning effort')}"><span class="cm-level-text"></span></button>
          </div>
        </div>
        <div class="cm-slider" data-heat="${initialGroup.currentHeat}" style="--slider-ratio:${initRatio.toFixed(4)};">
          <div class="cm-aura" aria-hidden="true"></div>
          <div class="cm-track" aria-hidden="true">
            <div class="cm-fill">
              <div class="cm-aurora"></div>
              <div class="cm-stream"></div>
              <div class="cm-flow"></div>
              <div class="cm-flow cm-flow-b"></div>
              <div class="cm-stars">
                ${CODEX_COMPACT_STARS.map(
                  (s) =>
                    `<span class="cm-star${s.bright ? ' is-bright' : ''}" style="left:${s.left};top:${s.top};width:${s.size}px;height:${s.size}px;--sd:${s.delay};--st:${s.dur};--sx:${s.dx}px;--sy:${s.dy}px;"></span>`
                ).join('')}
              </div>
            </div>
            <div class="cm-dots">
              ${HEAT_ORDER.map(
                (h, idx) =>
                  `<span class="cm-dot" data-heat="${h}" style="--stop-ratio:${(idx / (HEAT_ORDER.length - 1)).toFixed(4)};"></span>`
              ).join('')}
            </div>
            <div class="cm-thumb"></div>
          </div>
          <input
            type="range"
            class="cm-range"
            min="0"
            max="${HEAT_ORDER.length - 1}"
            step="1"
            value="${initIdx}"
            aria-label="${cdpT('思考等级', 'Reasoning effort')}"
            aria-valuetext="${heatLabel(initialGroup.currentHeat)}: ${heatDesc(initialGroup.currentHeat)}"
          />
        </div>
      </div>
    `;

    const wrapEl = shadow.querySelector<HTMLElement>('.cm-wrap')!;
    const leftEl = shadow.querySelector<HTMLElement>('.cm-left')!;
    const sliderEl = shadow.querySelector<HTMLElement>('.cm-slider')!;
    const rangeEl = shadow.querySelector<HTMLInputElement>('.cm-range')!;
    const levelBtnEl = shadow.querySelector<HTMLButtonElement>('.cm-level')!;
    const levelTextEl = shadow.querySelector<HTMLElement>('.cm-level-text')!;

    let currentGroup = initialGroup;
    let activeHeat: HeatLevel = initialGroup.currentHeat;

    const syncFxState = () => {
      wrapEl.dataset.fxPaused = this.opts.isAnimated() ? 'false' : 'true';
    };

    const renderState = (heat: HeatLevel, fallbackText = '') => {
      activeHeat = heat;
      const idx = Math.max(0, HEAT_ORDER.indexOf(heat));
      const maxIdx = HEAT_ORDER.length - 1;
      const ratio = idx / maxIdx;
      const meta = HEAT_META[heat];

      wrapEl.dataset.heat = heat;
      sliderEl.dataset.heat = heat;
      sliderEl.style.setProperty('--slider-ratio', ratio.toFixed(4));

      rangeEl.value = String(idx);
      const dispLabel = heatLabel(heat);
      const dispDesc = heatDesc(heat);
      rangeEl.setAttribute('aria-valuetext', isCdpEnglish() ? `${meta.en}: ${dispDesc}` : `${dispLabel} (${meta.en})：${dispDesc}`);
      rangeEl.style.setProperty('--attr-min', '0');
      rangeEl.style.setProperty('--attr-max', String(maxIdx));
      rangeEl.style.setProperty('--control-value', String(idx));

      leftEl.title = cdpT(`当前模型：${currentGroup.familyLabel}`, `Current model: ${currentGroup.familyLabel}`);
      if (fallbackText) {
        levelTextEl.textContent = fallbackText;
        levelBtnEl.classList.add('is-fallback');
        levelBtnEl.title = `${currentGroup.familyLabel} · ${fallbackText}`;
      } else {
        levelTextEl.textContent = dispLabel;
        levelBtnEl.classList.remove('is-fallback');
        levelBtnEl.title = cdpT(
          `${currentGroup.familyLabel} · ${dispLabel}（${dispDesc}）· 点击切换下一档`,
          `${currentGroup.familyLabel} · ${meta.en} (${dispDesc}) · Click to cycle`
        );
      }

      const supported = currentGroup.supportedHeats;
      for (const dot of shadow.querySelectorAll<HTMLElement>('.cm-dot')) {
        const dh = dot.dataset.heat as HeatLevel;
        const dIdx = HEAT_ORDER.indexOf(dh);
        const isSup = supported.length === 0 || supported.includes(dh);
        dot.classList.toggle('is-passed', dIdx <= idx);
        dot.classList.toggle('is-active', dh === heat);
        dot.classList.toggle('is-dim', !isSup);
      }
      syncFxState();
    };

    let draggingRange = false;
    let suppressOutsideClickUntil = 0;

    const onWindowCaptureClick = (ev: MouseEvent) => {
      if (performance.now() > suppressOutsideClickUntil) return;
      const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [ev.target];
      if (path.includes(host)) return;
      // 拖动滑块越过菜单边界松手后，拦截浏览器派发到菜单外部的幽灵合成 click，避免触发 Popover dismiss
      ev.stopImmediatePropagation();
      ev.preventDefault();
    };
    window.addEventListener('click', onWindowCaptureClick, true);

    this.hostCleanups.set(host, () => {
      window.removeEventListener('click', onWindowCaptureClick, true);
    });

    const armMenuKeepAliveGuard = (
      openControllers: Array<() => void>,
      hasTriggerFlippedClosed: () => boolean
    ) => {
      this.clearKeepAliveGuard();
      const hadDataOpen = menuEl.hasAttribute('data-open');
      let userDismissed = false;
      let fiberAttempts = 0;
      let reopenAttempts = 0;

      const onUserPointerDown = (ev: PointerEvent) => {
        const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [ev.target];
        // 一旦用户点击思考条之外的任意区域（含菜单内其他模型项或菜单外部），立即停止保活尊重用户意图
        if (!path.includes(host)) {
          userDismissed = true;
          this.clearKeepAliveGuard();
        }
      };
      const onUserKeyDown = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') {
          userDismissed = true;
          this.clearKeepAliveGuard();
        }
      };
      window.addEventListener('pointerdown', onUserPointerDown, true);
      window.addEventListener('keydown', onUserKeyDown, true);

      const isClosingOrClosed = (): boolean => {
        if (!menuEl.isConnected) return true;
        if (menuEl.hasAttribute('data-closed') || menuEl.hasAttribute('data-ending-style') || menuEl.hasAttribute('hidden')) {
          return true;
        }
        if (hadDataOpen && !menuEl.hasAttribute('data-open')) return true;
        if (hasTriggerFlippedClosed()) return true;
        return false;
      };

      const forceKeepOpenViaFiber = () => {
        if (userDismissed || openControllers.length === 0) return;
        for (const keepOpen of openControllers) {
          try {
            keepOpen();
          } catch {
            // 忽略已卸载组件的回调异常
          }
        }
      };

      const checkAndRestore = (allowDomReopen: boolean) => {
        if (userDismissed) return;
        if (!isClosingOrClosed()) return;
        // 优先用捕获到的 React 受控开关回调直接把菜单拉回 open=true（打断退场动画、零闪烁）
        if (openControllers.length > 0 && fiberAttempts < 3) {
          fiberAttempts++;
          forceKeepOpenViaFiber();
          if (!allowDomReopen) return;
        }
        // 仅在菜单确实已卸载/退场且 Fiber 未能拉住时，才兜底重开，避免对着开着的菜单误点导致闪烁刷新
        if (allowDomReopen && reopenAttempts < 1 && isClosingOrClosed()) {
          reopenAttempts++;
          this.opts.reopenModelMenu?.();
        }
      };

      const attrObserver = new MutationObserver(() => {
        checkAndRestore(false);
      });
      attrObserver.observe(menuEl, {
        attributes: true,
        attributeFilter: ['data-open', 'data-closed', 'data-ending-style', 'hidden']
      });

      this.keepAliveCleanup = () => {
        attrObserver.disconnect();
        window.removeEventListener('pointerdown', onUserPointerDown, true);
        window.removeEventListener('keydown', onUserKeyDown, true);
      };

      // 覆盖微任务 + 同步关闭 + Base UI 退场过渡动画全周期（420ms 后自动释放）
      queueMicrotask(() => checkAndRestore(false));
      this.keepAliveTimers.push(
        window.setTimeout(() => checkAndRestore(false), 16),
        window.setTimeout(() => checkAndRestore(true), 90),
        window.setTimeout(() => checkAndRestore(true), 210),
        window.setTimeout(() => checkAndRestore(true), 330),
        window.setTimeout(() => this.clearKeepAliveGuard(), 420)
      );

      return forceKeepOpenViaFiber;
    };

    const commitHeat = (desired: HeatLevel) => {
      const latestCtx = this.opts.getHostModelContext();
      if (latestCtx && latestCtx.modelOptions.length > 0) {
        const refreshed = resolveCurrentModelEffortGroup(
          latestCtx.modelOptions,
          String(latestCtx.selectedModel?.label || '')
        );
        if (refreshed) currentGroup = refreshed;
      }
      const supported = currentGroup.supportedHeats;
      const actual = pickNearestSupportedHeat(supported, desired);
      const variant = currentGroup.variantByHeat[actual];
      const fallbackNote = supported.length === 1 ? cdpT('固定', 'Fixed') : '';

      renderState(actual, fallbackNote);
      if (!variant?.label) return;

      // 切换前先快照展开态触发器属性与 React 受控开关，用于切档后零闪烁阻止自动关闭
      const openControllers = this.opts.captureOpenMenuControllers?.(menuEl) || [];
      const hasTriggerFlippedClosed = this.opts.captureTriggerOpenState?.() || (() => false);
      const forceKeepOpenViaFiber = armMenuKeepAliveGuard(openControllers, hasTriggerFlippedClosed);
      const res = this.opts.applyModelSwitch({
        targetLabel: String(variant.label),
        targetModelId: variant.modelId ? String(variant.modelId) : undefined,
        targetEffort: actual,
        keepMenuOpen: true
      });
      // 在同一个 React 18 批处理周期内同步重申 open=true，直接抵消 setter 内可能排队的 setOpen(false)，零卸载零刷新
      forceKeepOpenViaFiber();
      if (res.ok) {
        this.opts.onModelSwitched?.();
      }
    };

    rangeEl.addEventListener('pointerdown', (ev) => {
      sliderEl.classList.remove('is-kb-focus');
      draggingRange = true;
      try {
        rangeEl.setPointerCapture(ev.pointerId);
      } catch {
        // 忽略合成事件或不支持 pointer capture 的场景
      }
    });
    rangeEl.addEventListener('keydown', () => {
      sliderEl.classList.add('is-kb-focus');
    });
    rangeEl.addEventListener('blur', () => {
      sliderEl.classList.remove('is-kb-focus');
    });

    const finishRangeDrag = (ev: PointerEvent) => {
      if (!draggingRange) return;
      draggingRange = false;
      suppressOutsideClickUntil = performance.now() + 180;
      try {
        if (rangeEl.hasPointerCapture(ev.pointerId)) {
          rangeEl.releasePointerCapture(ev.pointerId);
        }
      } catch {
        // 忽略已释放状态
      }
    };
    rangeEl.addEventListener('pointerup', finishRangeDrag);
    rangeEl.addEventListener('pointercancel', finishRangeDrag);

    rangeEl.addEventListener('input', () => {
      const rawIdx = Number(rangeEl.value);
      const next = HEAT_ORDER[Math.max(0, Math.min(HEAT_ORDER.length - 1, Math.round(rawIdx)))] || 'medium';
      const supported = currentGroup.supportedHeats;
      const previewNote =
        supported.length > 0 && !supported.includes(next)
          ? `→${heatLabel(pickNearestSupportedHeat(supported, next))}`
          : '';
      renderState(next, previewNote);
    });

    rangeEl.addEventListener('change', () => {
      commitHeat(activeHeat);
    });

    // 防止点击档位文字按钮抢占焦点导致原生菜单 focusout 自动收起
    levelBtnEl.addEventListener('mousedown', (ev) => {
      ev.preventDefault();
    });

    levelBtnEl.addEventListener('click', () => {
      const pool = currentGroup.supportedHeats.length > 0 ? currentGroup.supportedHeats : HEAT_ORDER;
      const curIdx = pool.indexOf(activeHeat);
      const next = pool[(curIdx + 1) % pool.length] || 'medium';
      commitHeat(next);
    });

    renderState(initialGroup.currentHeat, initialGroup.supportedHeats.length === 1 ? cdpT('固定', 'Fixed') : '');

    const usageRow = this.findUsageFooterDirectChild(menuEl);
    if (usageRow && usageRow.parentElement === menuEl) {
      const prev = usageRow.previousElementSibling as HTMLElement | null;
      const prevIsSep =
        prev &&
        (prev.getAttribute('role') === 'separator' ||
          prev.tagName === 'HR' ||
          (prev.textContent?.trim() === '' && prev.getBoundingClientRect().height <= 4));
      menuEl.insertBefore(host, prevIsSep && prev ? prev : usageRow);
    } else {
      menuEl.appendChild(host);
    }
    this.mountedHosts.add(host);
  }
}
