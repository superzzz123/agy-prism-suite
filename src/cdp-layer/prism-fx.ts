// 全 Antigravity 客户端安全光学主题换肤引擎 + 净室鼠标互动特效 v2
// 严守 Containing Block 安全铁律：
// 1. 绝不对 html / body / 主壳 / 侧栏 / 对话流祖先设置 transform / filter / backdrop-filter / perspective / contain；
// 2. 绝不触碰 Floating UI / Radix / Base UI Portal 弹出菜单坐标；
// 3. 鼠标特效运行在独立 fixed pointer-events:none 画布，支持：
//    - 彗星折射双色拖尾 + 速度感知微星尘
//    - 近场卡片 1px 棱镜边框扫光 + 极柔和径向玻璃内晕
//    - 局部微光学点阵 + 点击双环波纹 & 菱形星芒迸发 + 按住聚能旋转光环
//    - 围绕主输入框（Composer）外框的极光（Aurora）任务运行态光晕与三态余晖
//    - 空闲 1.2s 自动停表真 0fps，失焦 0ms 冻结。

import { isLightPrismTheme } from '../shared/theme-catalog.js';
import { resolveAuroraHexColors } from '../shared/aurora-preset-core.js';
import { CanvasVramReclaimer } from './dom-bus.js';
import type {
  PrismAccentPreset,
  PrismAmbientIntensity,
  PrismAuroraColorPreset,
  PrismAuroraPlacement,
  PrismCornerStyle,
  PrismMotionLevel,
  PrismThemeMode
} from '../shared/types.js';

export type HorizonGlowState = 'idle' | 'working' | 'success' | 'warning' | 'error';

export const COMPOSER_AURORA_HOST_ID = 'agy-prism-l2-composer-aurora';
export const CONVERSATION_AURORA_HOST_ID = 'agy-prism-l2-conversation-aurora';

interface AuroraSpectrum {
  primary: string;
  secondary: string;
  tertiary: string;
  quaternary: string;
  highlight: string;
}

const AURORA_SPECTRUM_MAP: Record<PrismAccentPreset, AuroraSpectrum> = {
  prism: {
    primary: '#34d399',
    secondary: '#2dd4bf',
    tertiary: '#38bdf8',
    quaternary: '#818cf8',
    highlight: '#c084fc'
  },
  iris: {
    primary: '#a78bfa',
    secondary: '#ec4899',
    tertiary: '#38bdf8',
    quaternary: '#6366f1',
    highlight: '#f472b6'
  },
  amber: {
    primary: '#fbbf24',
    secondary: '#fb7185',
    tertiary: '#2dd4bf',
    quaternary: '#f59e0b',
    highlight: '#fdba74'
  },
  cobalt: {
    primary: '#3b82f6',
    secondary: '#22d3ee',
    tertiary: '#818cf8',
    quaternary: '#2dd4bf',
    highlight: '#93c5fd'
  },
  mono: {
    primary: '#e2e8f0',
    secondary: '#cbd5e1',
    tertiary: '#94a3b8',
    quaternary: '#e5e7eb',
    highlight: '#f8fafc'
  },
  model: {
    primary: '#14b8a6',
    secondary: '#38bdf8',
    tertiary: '#a78bfa',
    quaternary: '#f472b6',
    highlight: '#34d399'
  }
};

export function resolveAuroraSpectrum(preset?: PrismAccentPreset): AuroraSpectrum {
  return AURORA_SPECTRUM_MAP[preset || 'prism'] || AURORA_SPECTRUM_MAP.prism;
}

export const AURORA_DEFAULT_TPS = 100;
export const AURORA_BASE_LAP_SEC_FULL = 14;
export const AURORA_BASE_LAP_SEC_SUBTLE = 21;
export const AURORA_BREATH_CYCLE_SEC_FULL = 3.8;
export const AURORA_BREATH_CYCLE_SEC_SUBTLE = 5.2;
const AURORA_CANVAS_BLEED = 64;
const AURORA_PERIMETER_SAMPLES = 200;
const AURORA_MIN_FRAME_MS = 16;

export interface AuroraBreathingSample {
  level: number;
  opacityScale: number;
  spreadScale: number;
  blurScale: number;
}

/** 计算对话任务流光的有机呼吸调制系数（恒定舒缓节律 ~0.26Hz / ~0.19Hz，避免随高 TPS 急促频闪） */
export function evalAuroraBreathing(timeSec: number, subtle: boolean, enabled = true): AuroraBreathingSample {
  if (!enabled) {
    return { level: 0.5, opacityScale: 1, spreadScale: 1, blurScale: 1 };
  }
  const cycle = subtle ? AURORA_BREATH_CYCLE_SEC_SUBTLE : AURORA_BREATH_CYCLE_SEC_FULL;
  const normalized = ((timeSec / cycle) % 1 + 1) % 1;
  // 余弦基波叠加轻微幂次塑形，使吸气圆润舒展、呼气轻盈回落
  const level = Math.pow(0.5 - 0.5 * Math.cos(normalized * Math.PI * 2), 1.15);
  if (subtle) {
    return {
      level,
      opacityScale: 0.78 + level * 0.28,
      spreadScale: 0.86 + level * 0.26,
      blurScale: 0.92 + level * 0.16
    };
  }
  return {
    level,
    opacityScale: 0.64 + level * 0.48,
    spreadScale: 0.74 + level * 0.52,
    blurScale: 0.84 + level * 0.34
  };
}

type RgbTriplet = readonly [number, number, number];
type OklabTriplet = readonly [number, number, number];

function parseHexToRgb(hex: string): RgbTriplet {
  const clean = hex.replace('#', '');
  const n = Number.parseInt(clean, 16);
  if (!Number.isFinite(n)) return [45, 212, 191];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function srgbChannelToLinear(v: number): number {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgbChannel(v: number): number {
  const c = Math.max(0, Math.min(1, v));
  const s = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(Math.max(0, Math.min(1, s)) * 255);
}

function rgbToOklab(rgb: RgbTriplet): OklabTriplet {
  const r = srgbChannelToLinear(rgb[0]);
  const g = srgbChannelToLinear(rgb[1]);
  const b = srgbChannelToLinear(rgb[2]);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
  ];
}

function oklabToRgb(lab: OklabTriplet): RgbTriplet {
  const [L, A, B] = lab;
  const l_ = L + 0.3963377774 * A + 0.2158037573 * B;
  const m_ = L - 0.1055613458 * A - 0.0638541728 * B;
  const s_ = L - 0.0894841775 * A - 1.2914855480 * B;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  return [
    linearToSrgbChannel(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    linearToSrgbChannel(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    linearToSrgbChannel(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)
  ];
}

function buildSpectrumRgbStops(sp: AuroraSpectrum): readonly RgbTriplet[] {
  return [
    parseHexToRgb(sp.primary),
    parseHexToRgb(sp.tertiary),
    parseHexToRgb(sp.quaternary),
    parseHexToRgb(sp.highlight),
    parseHexToRgb(sp.secondary)
  ];
}

/** 解析 #rgb/#rrggbb/#rrggbbaa 或 rgb()/rgba() 为 RGB 三元组，供读取宿主原生 /theme 变量。 */
export function parseCssColorToRgb(raw: string | null | undefined): RgbTriplet | null {
  const s = (raw || '').trim();
  if (!s || s === 'transparent') return null;
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(s);
  if (hex) {
    const h = hex[1];
    if (h.length === 3) {
      return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
    }
    if (h.length === 8 && parseInt(h.slice(6, 8), 16) < 24) return null;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  const rgb =
    /^rgba?\(\s*(\d+(?:\.\d+)?)\s*(?:,\s*|\s+)(\d+(?:\.\d+)?)\s*(?:,\s*|\s+)(\d+(?:\.\d+)?)(?:\s*(?:,|\/)\s*(\d*(?:\.\d+)?)(%?))?\s*\)$/i.exec(
      s
    );
  if (!rgb) return null;
  if (rgb[4] !== undefined && rgb[4] !== '') {
    const alpha = rgb[5] === '%' ? Number(rgb[4]) / 100 : Number(rgb[4]);
    if (Number.isFinite(alpha) && alpha <= 0.08) return null;
  }
  return [
    Math.max(0, Math.min(255, Math.round(Number(rgb[1])))),
    Math.max(0, Math.min(255, Math.round(Number(rgb[2])))),
    Math.max(0, Math.min(255, Math.round(Number(rgb[3]))))
  ];
}

function isChromaticHostPrimary(rgb: RgbTriplet): boolean {
  const max = Math.max(rgb[0], rgb[1], rgb[2]);
  const min = Math.min(rgb[0], rgb[1], rgb[2]);
  // 跳过中性灰/纯黑/纯白，避免原生默认主题把流光变成无趣灰条
  return max >= 28 && max - min >= 26;
}

/** 采样 Antigravity 原生 /theme 注入的 --primary 鲜明主色（灰阶/极低饱和或无 DOM 时返回 null）。 */
export function sampleHostThemePrimaryRgb(
  doc: Document | null | undefined = typeof document !== 'undefined' ? document : null
): RgbTriplet | null {
  if (!doc?.documentElement || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return null;
  }
  try {
    const raw = window.getComputedStyle(doc.documentElement).getPropertyValue('--primary').trim();
    const rgb = parseCssColorToRgb(raw);
    if (!rgb || !isChromaticHostPrimary(rgb)) return null;
    return rgb;
  } catch {
    return null;
  }
}

/** 基于宿主原生 /theme 主色派生 5 色和谐极光光谱（围绕主色微偏色相与明度，自然融入宿主主题）。 */
export function buildHostHarmonizedAuroraStops(primary: RgbTriplet): readonly RgbTriplet[] {
  const [L, A, B] = rgbToOklab(primary);
  const clampL = (v: number) => Math.max(0.42, Math.min(0.88, v));
  const rot = (deg: number, lDelta: number, cScale: number): RgbTriplet => {
    const rad = (deg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    return oklabToRgb([clampL(L + lDelta), (A * cos - B * sin) * cScale, (A * sin + B * cos) * cScale]);
  };
  return [
    primary,
    rot(28, 0.04, 1.05),
    rot(-24, 0.08, 0.95),
    rot(12, 0.14, 0.78),
    rot(-42, -0.04, 1.0)
  ];
}

/** 结合预设/自定义色标解析极光 RGB 色带（支持 2~5 色周期 OKLab 平滑插值，宿主主题模式下可自动取色和谐联动） */
export function resolveAuroraRgbStops(opts?: {
  themeMode?: PrismThemeMode;
  accentPreset?: PrismAccentPreset;
  colorPreset?: PrismAuroraColorPreset;
  customColors?: readonly string[];
  hostPrimaryRgb?: RgbTriplet | null;
}): readonly RgbTriplet[] {
  const preset = opts?.colorPreset ?? 'follow';
  if (preset === 'follow' && opts?.themeMode === 'host') {
    const hostRgb = opts.hostPrimaryRgb !== undefined ? opts.hostPrimaryRgb : sampleHostThemePrimaryRgb();
    if (hostRgb && isChromaticHostPrimary(hostRgb)) return buildHostHarmonizedAuroraStops(hostRgb);
  }
  const hexColors = resolveAuroraHexColors(opts);
  if (hexColors.length >= 2) {
    return hexColors.map(parseHexToRgb);
  }
  return buildSpectrumRgbStops(resolveAuroraSpectrum(opts?.accentPreset));
}

const STATE_RGB_STOPS: Record<'success' | 'warning' | 'error', readonly RgbTriplet[]> = {
  success: [
    [16, 185, 129],
    [45, 212, 191],
    [52, 211, 153],
    [110, 231, 183],
    [5, 150, 105]
  ],
  warning: [
    [245, 158, 11],
    [251, 191, 36],
    [251, 146, 60],
    [253, 230, 138],
    [217, 119, 6]
  ],
  error: [
    [225, 29, 72],
    [244, 63, 94],
    [251, 113, 133],
    [253, 164, 175],
    [190, 18, 60]
  ]
};

/** 均匀周期性采样 5 色极光光谱（采用 OKLab 感知均匀插值，消除互补色过渡发灰并保证整圈 0~1 无接缝） */
function samplePeriodicSpectrum(stops: readonly RgbTriplet[], tRaw: number): RgbTriplet {
  const n = stops.length;
  const t = ((tRaw % 1) + 1) % 1;
  const scaled = t * n;
  const idx0 = Math.floor(scaled) % n;
  const idx1 = (idx0 + 1) % n;
  const frac = scaled - Math.floor(scaled);
  // 余弦平滑插值进一步消除色带拐点
  const smooth = 0.5 - 0.5 * Math.cos(frac * Math.PI);
  const a = rgbToOklab(stops[idx0]);
  const b = rgbToOklab(stops[idx1]);
  return oklabToRgb([
    a[0] + (b[0] - a[0]) * smooth,
    a[1] + (b[1] - a[1]) * smooth,
    a[2] + (b[2] - a[2]) * smooth
  ]);
}

/** 主传播波浪包络函数（三组整数空间波数 + 柔和色散相速顺向行波，整圈首尾无缝，随 TPS 基准速度流畅滚涌） */
export function evalAuroraWaveCrest(u: number, phase: number): number {
  const tau = Math.PI * 2;
  const p1 = 3 * (u - phase * 0.95);
  const p2 = 5 * (u - phase * 1.08) + 0.27;
  const p3 = 7 * (u - phase * 1.22) + 0.61;
  const w1 = Math.pow(0.5 + 0.5 * Math.sin(p1 * tau), 1.85);
  const w2 = Math.pow(0.5 + 0.5 * Math.sin(p2 * tau), 2.15);
  const w3 = Math.pow(0.5 + 0.5 * Math.sin(p3 * tau), 2.45);
  return Math.min(1.2, w1 * 0.48 + w2 * 0.46 + w3 * 0.22);
}

/** 叠层二次传播波浪包络函数（与主波略微错速，交织形成舒缓的丝绸叠浪层次） */
export function evalAuroraSecondaryWave(u: number, phase: number): number {
  const tau = Math.PI * 2;
  const p1 = 3 * (u - phase * 0.72) + 0.42;
  const p2 = 5 * (u - phase * 0.88) + 0.13;
  const w1 = Math.pow(0.5 + 0.5 * Math.sin(p1 * tau), 1.9);
  const w2 = Math.pow(0.5 + 0.5 * Math.sin(p2 * tau), 2.25);
  return Math.min(1.15, w1 * 0.56 + w2 * 0.50);
}

/** 根据当前对话平均 TPS 计算极光流转与波峰移动倍率（100 tps = 1x，50 tps = 0.5x，200 tps = 2x） */
export function computeAuroraSpeedRate(tps: number | null | undefined): number {
  if (typeof tps !== 'number' || !Number.isFinite(tps) || tps <= 0) {
    return 1;
  }
  return Math.max(0.2, Math.min(5, Math.round((tps / AURORA_DEFAULT_TPS) * 1000) / 1000));
}

function isSidePanelComposer(el: HTMLElement): boolean {
  return Boolean(
    el.closest(
      '[data-testid="side-question-panel"], [data-side-panel-focus-scope="true"], [data-testid="subagent-tab-conversation"], [data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"]'
    )
  );
}

function findPrimaryComposerCard(): HTMLElement | null {
  const candidates = document.querySelectorAll<HTMLElement>(
    '.surface-composer-card, [data-testid="agent-input-box"], .surface-composer'
  );
  let fallback: HTMLElement | null = null;
  for (let i = 0; i < candidates.length; i++) {
    const el = candidates[i];
    if (isSidePanelComposer(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 120 || r.height < 36) continue;
    if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) continue;
    if (el.classList.contains('surface-composer-card')) return el;
    if (!fallback) fallback = el;
  }
  return fallback;
}

/** 定位当前活跃的对话任务详情主容器（优先 `[data-testid="conversation-view"]`，避开侧栏与子代理面板）。 */
export function findPrimaryConversationView(): HTMLElement | null {
  const composer = findPrimaryComposerCard();
  const activeEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const views = document.querySelectorAll<HTMLElement>('[data-testid="conversation-view"]');
  let fallback: HTMLElement | null = null;
  for (let i = 0; i < views.length; i++) {
    const el = views[i];
    if (isSidePanelComposer(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 220 || r.height < 160) continue;
    if (r.bottom <= 0 || r.top >= window.innerHeight || r.right <= 0 || r.left >= window.innerWidth) continue;
    if (composer && el.contains(composer)) return el;
    if (activeEl && el.contains(activeEl)) fallback = el;
    else if (!fallback) fallback = el;
  }
  if (fallback) return fallback;
  if (!composer) return null;
  const scrollViewport = composer.closest<HTMLElement>('main, [role="main"]');
  if (scrollViewport && !isSidePanelComposer(scrollViewport)) {
    const r = scrollViewport.getBoundingClientRect();
    if (r.width >= 220 && r.height >= 160) return scrollViewport;
  }
  let cur: HTMLElement | null = composer.parentElement;
  while (cur && cur !== document.body && cur !== document.documentElement) {
    if (!isSidePanelComposer(cur)) {
      const r = cur.getBoundingClientRect();
      if (r.width >= 260 && r.height >= window.innerHeight * 0.55) return cur;
    }
    cur = cur.parentElement;
  }
  return composer.parentElement;
}

interface ComposerFrameGeometry {
  outer: { x: number; y: number; w: number; h: number; r: number };
  inner: { x: number; y: number; w: number; h: number; r: number };
  gapWidth: number;
}

interface PerimeterSample {
  x: number;
  y: number;
  nx: number;
  ny: number;
  u: number;
}

function sampleRoundedRectPerimeter(
  x: number,
  y: number,
  w: number,
  h: number,
  rRaw: number,
  count: number
): PerimeterSample[] {
  const r = Math.max(0, Math.min(rRaw, w / 2, h / 2));
  const straightW = Math.max(0, w - 2 * r);
  const straightH = Math.max(0, h - 2 * r);
  const arcLen = (Math.PI * r) / 2;
  const totalLen = 2 * straightW + 2 * straightH + 4 * arcLen;
  if (totalLen <= 0) return [];

  const segEnds = [
    straightW,
    straightW + arcLen,
    straightW + arcLen + straightH,
    straightW + 2 * arcLen + straightH,
    2 * straightW + 2 * arcLen + straightH,
    2 * straightW + 3 * arcLen + straightH,
    2 * straightW + 3 * arcLen + 2 * straightH,
    totalLen
  ];

  const out: PerimeterSample[] = [];
  for (let i = 0; i < count; i++) {
    const u = i / count;
    const d = u * totalLen;
    let px = x;
    let py = y;
    let nx = 0;
    let ny = -1;

    if (d < segEnds[0]) {
      px = x + r + d;
      py = y;
      nx = 0;
      ny = -1;
    } else if (d < segEnds[1]) {
      const a = -Math.PI / 2 + ((d - segEnds[0]) / Math.max(1e-4, arcLen)) * (Math.PI / 2);
      nx = Math.cos(a);
      ny = Math.sin(a);
      px = x + w - r + nx * r;
      py = y + r + ny * r;
    } else if (d < segEnds[2]) {
      px = x + w;
      py = y + r + (d - segEnds[1]);
      nx = 1;
      ny = 0;
    } else if (d < segEnds[3]) {
      const a = ((d - segEnds[2]) / Math.max(1e-4, arcLen)) * (Math.PI / 2);
      nx = Math.cos(a);
      ny = Math.sin(a);
      px = x + w - r + nx * r;
      py = y + h - r + ny * r;
    } else if (d < segEnds[4]) {
      px = x + w - r - (d - segEnds[3]);
      py = y + h;
      nx = 0;
      ny = 1;
    } else if (d < segEnds[5]) {
      const a = Math.PI / 2 + ((d - segEnds[4]) / Math.max(1e-4, arcLen)) * (Math.PI / 2);
      nx = Math.cos(a);
      ny = Math.sin(a);
      px = x + r + nx * r;
      py = y + h - r + ny * r;
    } else if (d < segEnds[6]) {
      px = x;
      py = y + h - r - (d - segEnds[5]);
      nx = -1;
      ny = 0;
    } else {
      const a = Math.PI + ((d - segEnds[6]) / Math.max(1e-4, arcLen)) * (Math.PI / 2);
      nx = Math.cos(a);
      ny = Math.sin(a);
      px = x + r + nx * r;
      py = y + r + ny * r;
    }

    out.push({ x: px, y: py, nx, ny, u });
  }
  return out;
}

interface WavePoint {
  x: number;
  y: number;
}

/** 追加首尾 C1 平滑闭合的二次贝塞尔中点样条子路径（用于无缝液态波浪轮廓与 evenodd 波脊环） */
function appendClosedSmoothWaveSubpath(ctx: CanvasRenderingContext2D, pts: readonly WavePoint[]): void {
  const n = pts.length;
  if (n < 3) return;
  const last = pts[n - 1];
  const first = pts[0];
  ctx.moveTo((last.x + first.x) * 0.5, (last.y + first.y) * 0.5);
  for (let i = 0; i < n; i++) {
    const cur = pts[i];
    const next = pts[(i + 1) % n];
    ctx.quadraticCurveTo(cur.x, cur.y, (cur.x + next.x) * 0.5, (cur.y + next.y) * 0.5);
  }
  ctx.closePath();
}

function traceRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rRaw: number): void {
  const r = Math.max(0, Math.min(rRaw, w / 2, h / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function measureComposerFrameGeometry(innerEl: HTMLElement): ComposerFrameGeometry | null {
  const ir = innerEl.getBoundingClientRect();
  if (ir.width < 120 || ir.height < 36) return null;

  const rawInnerR = Number.parseFloat(window.getComputedStyle(innerEl).borderTopLeftRadius || '');
  const innerR = Number.isFinite(rawInnerR) ? Math.max(8, Math.min(28, Math.round(rawInnerR))) : 16;

  let outerRect: { x: number; y: number; w: number; h: number; r: number } | null = null;
  let cur: HTMLElement | null = innerEl.parentElement;
  for (let depth = 0; depth < 3 && cur && cur !== document.body; depth++) {
    const pr = cur.getBoundingClientRect();
    const padL = ir.left - pr.left;
    const padR = pr.right - ir.right;
    const padT = ir.top - pr.top;
    const padB = pr.bottom - ir.bottom;
    const minPad = Math.min(padL, padR, padT, padB);
    const maxPad = Math.max(padL, padR, padT, padB);
    if (minPad >= 2 && maxPad <= 16) {
      const rawOuterR = Number.parseFloat(window.getComputedStyle(cur).borderTopLeftRadius || '');
      const outerR =
        Number.isFinite(rawOuterR) && rawOuterR > 0
          ? Math.max(innerR + 2, Math.min(36, Math.round(rawOuterR)))
          : Math.round(innerR + (padL + padT) / 2);
      outerRect = { x: pr.left, y: pr.top, w: pr.width, h: pr.height, r: outerR };
      break;
    }
    cur = cur.parentElement;
  }

  if (!outerRect) {
    const fallbackGap = 6;
    outerRect = {
      x: ir.left - fallbackGap,
      y: ir.top - fallbackGap,
      w: ir.width + fallbackGap * 2,
      h: ir.height + fallbackGap * 2,
      r: innerR + fallbackGap
    };
  }

  const ox = Math.round(outerRect.x * 2) / 2;
  const oy = Math.round(outerRect.y * 2) / 2;
  const ow = Math.round(outerRect.w * 2) / 2;
  const oh = Math.round(outerRect.h * 2) / 2;
  const ix = Math.round(ir.left * 2) / 2;
  const iy = Math.round(ir.top * 2) / 2;
  const iw = Math.round(ir.width * 2) / 2;
  const ih = Math.round(ir.height * 2) / 2;
  const avgGap = Math.max(
    3,
    ((ix - ox) + (ox + ow - (ix + iw)) + (iy - oy) + (oy + oh - (iy + ih))) / 4
  );

  return {
    outer: { x: ox, y: oy, w: ow, h: oh, r: outerRect.r },
    inner: { x: ix, y: iy, w: iw, h: ih, r: innerR },
    gapWidth: Math.round(avgGap * 2) / 2
  };
}

/** 单个可见宿主原生弹层的几何与根层叠信息（供工作台与桌宠精准避让）。@author wangrong */
export interface VisibleHostOverlayEntry {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** 该弹层在根层叠上下文中的有效数值 z-index（auto/0 或被低层级祖先层叠上下文封死时为 null） */
  rootZ: number | null;
  /** 是否属于输入框斜杠命令 / @提及 / Lexical Typeahead 补全浮层 */
  isTypeahead: boolean;
  /** 命中的宿主弹层元素引用（用于按需临时抬升层叠，不触碰全局容器） */
  element?: HTMLElement;
  /** 可安全施加 z-index 抬升的非全局层叠根节点；若被全局容器封死或无法响应 z-index 则为 null */
  liftTarget?: HTMLElement | null;
  /** 是否允许通过抬升宿主非全局弹层层级使其居于工作台之上而无需隐藏卡片 */
  canElevate?: boolean;
}

/** 可见弹出层扫描结果（供特效层、桌宠层与新建对话工作台统一退让，防止遮挡宿主菜单/模型选择器）。@author wangrong */
export interface VisibleOverlayScanResult {
  hasActiveOverlay: boolean;
  /** 所有可见宿主/插件弹层在根层叠上下文中对应的最小数值 z-index（未命中有效正数时为 null） */
  minOverlayZ: number | null;
  /** 是否存在处在根层叠上下文 auto/0 层（无正数 z-index）的可见弹层 */
  hasZeroOrAutoOverlay: boolean;
  overlayRects: Array<{ left: number; top: number; right: number; bottom: number }>;
  /** 仅包含宿主原生可见弹层的条目列表（含各自根层叠 z-index 与 Typeahead 标记） */
  hostOverlays: VisibleHostOverlayEntry[];
}

const OVERLAY_PANEL_SCAN_SELECTOR = [
  '[data-base-ui-portal] [role="menu"]',
  '[data-base-ui-portal] [role="listbox"]',
  '[data-base-ui-portal] [role="dialog"]',
  '[data-base-ui-portal] [data-popup]:not([role="tooltip"])',
  '[data-base-ui-portal] [data-side] > [data-open]:not([role="tooltip"])',
  '[data-base-ui-portal] [data-side] > [tabindex]:not([role="tooltip"])',
  '[data-base-ui-portal] [data-side] > div:not([role="tooltip"])',
  '[data-floating-ui-portal] [role="menu"]',
  '[data-floating-ui-portal] [role="listbox"]',
  '[data-floating-ui-portal] [role="dialog"]',
  '[data-radix-popper-content-wrapper]',
  '[data-radix-portal] [role="menu"]',
  '[data-radix-portal] [role="listbox"]',
  '[data-radix-portal] [role="dialog"]',
  '[data-radix-menu-content]',
  '[role="menu"]',
  '[role="listbox"]',
  '[role="dialog"][aria-modal="true"]',
  'dialog[open]',
  '[data-mention-menu]',
  '[data-testid="slash-command-menu"]',
  '[data-testid*="typeahead"]',
  '[id^="typeahead-menu"]',
  '[data-popup]:not([role="tooltip"])',
  '[data-testid="model-selector-menu"]',
  '[data-testid="model-selector-popover"]',
  '.context-view .monaco-menu-container',
  '#agy-prism-l2-ctx-menu',
  '#agy-prism-l2-popover-host',
  '#agy-prism-l2-mlab-host',
  '#agy-prism-l2-mascot-chat'
].join(', ');

const TYPEAHEAD_CONTAINER_SELECTOR =
  '[data-mention-menu], [data-testid="slash-command-menu"], [data-testid*="typeahead"], [id^="typeahead-menu"]';
const TYPEAHEAD_OPTION_FALLBACK_SELECTOR =
  '[id^="typeahead-item-"], [data-testid="slash-command-menu"] [role="option"], [data-mention-menu] [role="option"], [data-testid*="typeahead"] [role="option"]';
const GENERIC_ACTIVE_OPTION_FALLBACK_SELECTOR =
  '[role="option"][aria-selected="true"]:not([data-testid="menu-category-row"]):not([data-testid*="question-option"])';
const GENERIC_OPTION_EXCLUDED_ANCESTOR =
  '[data-agy-prism-mascot="1"], [data-agy-prism-home-studio="1"], [data-testid="conversation-list-sidebar"], aside, [data-testid="user-message"], [data-testid="assistant-message"], [data-testid="agent-response"]';
const TYPEAHEAD_BOUNDARY_SELECTOR =
  '#root, #app, [data-testid="conversation-view"], [data-testid="agent-input-box"], .surface-composer-card';

/** 判断祖先节点在 z-index 为 auto 时是否仍会创建独立的 CSS 层叠上下文（封死内层 z-index）。 */
function createsIsolatedStackingContext(cs: CSSStyleDeclaration | null | undefined): boolean {
  if (!cs) return false;
  if (cs.isolation === 'isolate') return true;
  if (cs.position === 'fixed' || cs.position === 'sticky') return true;
  if (cs.transform && cs.transform !== 'none') return true;
  if (cs.filter && cs.filter !== 'none') return true;
  const backdrop = cs.backdropFilter || (cs as unknown as Record<string, string | undefined>).webkitBackdropFilter;
  if (backdrop && backdrop !== 'none') return true;
  if (cs.perspective && cs.perspective !== 'none') return true;
  if (cs.clipPath && cs.clipPath !== 'none') return true;
  if (cs.mixBlendMode && cs.mixBlendMode !== 'normal') return true;
  if (cs.opacity) {
    const op = Number.parseFloat(cs.opacity);
    if (Number.isFinite(op) && op < 1) return true;
  }
  if (cs.contain && /\b(?:layout|paint|strict|content)\b/.test(cs.contain)) return true;
  const containerType = (cs as unknown as Record<string, string | undefined>).containerType;
  if (containerType && /\b(?:size|inline-size)\b/.test(containerType)) return true;
  if (
    cs.willChange &&
    /\b(?:transform|opacity|filter|isolation|z-index|perspective|clip-path|backdrop-filter)\b/.test(cs.willChange)
  ) {
    return true;
  }
  const viewTransitionName = (cs as unknown as Record<string, string | undefined>).viewTransitionName;
  if (viewTransitionName && viewTransitionName !== 'none') return true;
  return false;
}

const PROTECTED_LIFT_TAGS = new Set(['HTML', 'BODY', 'MAIN', 'ASIDE', 'HEADER', 'NAV']);
const PROTECTED_LIFT_SELECTOR =
  '#root, #app, [data-testid="conversation-view"], [data-testid="conversation-list-sidebar"]';

function isProtectedOverlayLiftNode(el: HTMLElement): boolean {
  const tag = el.tagName?.toUpperCase?.() || '';
  if (PROTECTED_LIFT_TAGS.has(tag)) return true;
  if (el.id === 'root' || el.id === 'app' || (el.id && el.id.startsWith('agy-prism-'))) return true;
  try {
    if (typeof el.matches === 'function' && el.matches(PROTECTED_LIFT_SELECTOR)) return true;
  } catch {
    return true;
  }
  return false;
}

/**
 * 定位可将宿主弹层安全抬升至新建对话工作台之上的最高非全局层叠节点：
 * 1. 严禁触碰 html/body/main/aside/header/nav/#root/#app/conversation-view/sidebar 等全局容器；
 * 2. 绝不改写目标 position/transform，仅接受本身已支持 z-index 生效的定位节点或 flex/grid 子项。
 */
export function resolveOverlayLiftTarget(el: HTMLElement): HTMLElement | null {
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') return null;
  let topStackNode: HTMLElement = el;
  let cur: HTMLElement | null = el;
  while (cur && cur !== document.body && cur !== document.documentElement) {
    const cs = window.getComputedStyle(cur);
    const z = Number.parseInt(cs?.zIndex ?? '', 10);
    const createsContext = Number.isFinite(z) || createsIsolatedStackingContext(cs);
    if (createsContext) {
      topStackNode = cur;
    }
    cur = cur.parentElement;
  }
  if (isProtectedOverlayLiftNode(topStackNode)) return null;
  const targetCs = window.getComputedStyle(topStackNode);
  if (!targetCs) return null;
  const pos = targetCs.position || 'static';
  if (pos !== 'static') return topStackNode;
  const parentEl = topStackNode.parentElement;
  if (parentEl && parentEl !== document.documentElement) {
    const parentDisplay = window.getComputedStyle(parentEl)?.display || '';
    if (/\b(?:flex|inline-flex|grid|inline-grid)\b/.test(parentDisplay)) {
      return topStackNode;
    }
  }
  return null;
}

/** 计算节点在根层叠上下文（document.body 直接子层）中的实际比较 z-index。 */
export function resolveRootStackingZIndex(el: HTMLElement): number | null {
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') return null;
  let rootZ: number | null = null;
  let cur: HTMLElement | null = el;
  while (cur && cur !== document.body && cur !== document.documentElement) {
    const cs = window.getComputedStyle(cur);
    const raw = cs?.zIndex ?? '';
    const z = Number.parseInt(raw, 10);
    const pos = (cs?.position || '').trim().toLowerCase();
    const isExplicitStatic = pos === 'static';
    const isFlexOrGridChild =
      isExplicitStatic &&
      Boolean(
        cur.parentElement &&
          cur.parentElement !== document.documentElement &&
          /\b(?:flex|inline-flex|grid|inline-grid)\b/.test(window.getComputedStyle(cur.parentElement)?.display || '')
      );
    const zApplies = !isExplicitStatic || isFlexOrGridChild;
    if (Number.isFinite(z) && zApplies) {
      rootZ = z;
    } else if (cur !== el && createsIsolatedStackingContext(cs)) {
      // 祖先在 z-index: auto 下建立了新层叠上下文，内层 z-index 已被封印，根层等效为 auto/0
      rootZ = null;
    }
    cur = cur.parentElement;
  }
  return rootZ;
}

function isTypeaheadOverlayNode(el: HTMLElement): boolean {
  try {
    if (typeof el.matches === 'function' && el.matches(TYPEAHEAD_CONTAINER_SELECTOR)) return true;
    if (typeof el.querySelector === 'function' && el.querySelector('[id^="typeahead-item-"]')) return true;
  } catch {
    // 忽略受限 DOM 环境匹配异常
  }
  return false;
}

function findEnclosingTypeaheadPanel(opt: HTMLElement): HTMLElement | null {
  let cur: HTMLElement | null = opt.parentElement;
  let depth = 0;
  let bestPosPanel: HTMLElement | null = null;
  while (cur && depth < 6) {
    if (cur === document.body || cur === document.documentElement) break;
    const tag = cur.tagName?.toUpperCase?.() || '';
    if (tag === 'MAIN' || tag === 'ASIDE' || tag === 'HTML' || tag === 'BODY') break;
    try {
      if (typeof cur.matches === 'function' && cur.matches(TYPEAHEAD_BOUNDARY_SELECTOR)) break;
    } catch {
      break;
    }
    const cs = window.getComputedStyle(cur);
    const r = cur.getBoundingClientRect?.();
    if (
      cs &&
      cs.display !== 'none' &&
      cs.visibility !== 'hidden' &&
      Number.parseFloat(cs.opacity || '1') > 0.02 &&
      r &&
      r.width >= 28 &&
      r.height >= 22 &&
      !(r.width >= window.innerWidth * 0.96 && r.height >= window.innerHeight * 0.96)
    ) {
      const role = cur.getAttribute?.('role');
      let isExplicit = role === 'listbox' || role === 'menu';
      if (!isExplicit) {
        try {
          isExplicit = typeof cur.matches === 'function' && cur.matches(TYPEAHEAD_CONTAINER_SELECTOR);
        } catch {
          isExplicit = false;
        }
      }
      if (isExplicit) return cur;
      if (!bestPosPanel && (cs.position === 'fixed' || cs.position === 'absolute')) {
        bestPosPanel = cur;
      }
    }
    cur = cur.parentElement;
    depth += 1;
  }
  return bestPosPanel;
}

/**
 * 扫描当前视口内所有可见的宿主弹出菜单、斜杠/提及 Typeahead 补全列表、模型/思考强度选择器、对话框与插件弹层。
 * 排除 tooltip 与插件桌宠/工作台自身节点；用于让鼠标光学层、桌宠与新建对话工作台自动退让。
 */
export function scanVisibleOverlayPortals(options?: { includePluginOverlays?: boolean }): VisibleOverlayScanResult {
  const result: VisibleOverlayScanResult = {
    hasActiveOverlay: false,
    minOverlayZ: null,
    hasZeroOrAutoOverlay: false,
    overlayRects: [],
    hostOverlays: []
  };
  if (
    typeof document === 'undefined' ||
    typeof document.querySelectorAll !== 'function' ||
    typeof window === 'undefined' ||
    typeof window.getComputedStyle !== 'function'
  ) {
    return result;
  }
  const includePlugin = options?.includePluginOverlays !== false;
  const scannedHostEls: HTMLElement[] = [];

  const recordHostOverlay = (
    el: HTMLElement,
    rect: { left: number; top: number; right: number; bottom: number },
    isTypeahead: boolean
  ) => {
    result.hasActiveOverlay = true;
    result.overlayRects.push(rect);
    const rootZ = resolveRootStackingZIndex(el);
    const liftTarget = resolveOverlayLiftTarget(el);
    result.hostOverlays.push({
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      rootZ,
      isTypeahead,
      element: el,
      liftTarget,
      canElevate: Boolean(liftTarget)
    });
    if (rootZ !== null && rootZ > 0) {
      result.minOverlayZ = result.minOverlayZ === null ? rootZ : Math.min(result.minOverlayZ, rootZ);
    } else {
      result.hasZeroOrAutoOverlay = true;
    }
  };

  const nodes = document.querySelectorAll<HTMLElement>(OVERLAY_PANEL_SCAN_SELECTOR);
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i];
    if (el.closest?.('[data-agy-prism-mascot="1"], [data-agy-prism-home-studio="1"]')) continue;
    const isPluginOverlay =
      el.id === 'agy-prism-l2-ctx-menu' ||
      el.id === 'agy-prism-l2-popover-host' ||
      el.id === 'agy-prism-l2-mlab-host' ||
      el.id === 'agy-prism-l2-mascot-chat';
    if (isPluginOverlay && !includePlugin) continue;
    if (el.getAttribute?.('role') === 'tooltip' || el.closest?.('[role="tooltip"]')) continue;
    if (
      !isPluginOverlay &&
      (el.hasAttribute?.('hidden') ||
        el.hasAttribute?.('data-closed') ||
        el.hasAttribute?.('data-ending-style') ||
        el.getAttribute?.('aria-hidden') === 'true' ||
        el.getAttribute?.('data-state') === 'closed')
    ) {
      continue;
    }

    // Shadow DOM 宿主（如自建右键菜单容器）自身可能无宽高，检查其 Shadow 内首个可见浮层节点
    let rectEl: HTMLElement = el;
    if (isPluginOverlay && el.shadowRoot) {
      const inner = el.shadowRoot.querySelector<HTMLElement>('.menu, .submenu, .rename-box, .pop, .card, .panel, .chat-card');
      if (!inner) continue;
      rectEl = inner;
    }

    const cs = window.getComputedStyle(rectEl);
    if (!cs || cs.display === 'none' || cs.visibility === 'hidden' || Number.parseFloat(cs.opacity || '1') <= 0.02) {
      continue;
    }
    const r = rectEl.getBoundingClientRect?.();
    if (!r || r.width < 28 || r.height < 22) continue;

    // 过滤纯容器壳（如整屏空 div 或无任何子节点的空占位盒），保留显式模态 dialog[open] / aria-modal="true"
    const isExplicitModal = el.tagName === 'DIALOG' || el.getAttribute?.('aria-modal') === 'true';
    if (!isPluginOverlay && !isExplicitModal && el.childNodes && el.childNodes.length === 0) {
      continue;
    }
    if (!isPluginOverlay && !isExplicitModal && r.width >= window.innerWidth * 0.96 && r.height >= window.innerHeight * 0.96) {
      continue;
    }

    const rect = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    if (isPluginOverlay) {
      result.hasActiveOverlay = true;
      result.overlayRects.push(rect);
    } else {
      scannedHostEls.push(el);
      recordHostOverlay(el, rect, isTypeaheadOverlayNode(el));
    }
  }

  // 兜底探测无标准 listbox/mention-menu 外壳的 Lexical 斜杠/提及 Typeahead 弹出列表
  const fallbackOptions = document.querySelectorAll<HTMLElement>(TYPEAHEAD_OPTION_FALLBACK_SELECTOR);
  let orphanFirstEl: HTMLElement | null = null;
  let orphanMinLeft = Number.POSITIVE_INFINITY;
  let orphanMinTop = Number.POSITIVE_INFINITY;
  let orphanMaxRight = Number.NEGATIVE_INFINITY;
  let orphanMaxBottom = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < fallbackOptions.length; i++) {
    const opt = fallbackOptions[i];
    if (opt.closest?.('[data-agy-prism-mascot="1"], [data-agy-prism-home-studio="1"]')) continue;
    if (scannedHostEls.some((box) => box === opt || Boolean(box.contains?.(opt)))) continue;
    const cs = window.getComputedStyle(opt);
    if (!cs || cs.display === 'none' || cs.visibility === 'hidden' || Number.parseFloat(cs.opacity || '1') <= 0.02) {
      continue;
    }
    const or = opt.getBoundingClientRect?.();
    if (!or || or.width < 24 || or.height < 14) continue;

    const panel = findEnclosingTypeaheadPanel(opt);
    if (panel) {
      if (!scannedHostEls.includes(panel)) {
        scannedHostEls.push(panel);
        const pr = panel.getBoundingClientRect();
        recordHostOverlay(panel, { left: pr.left, top: pr.top, right: pr.right, bottom: pr.bottom }, true);
      }
      continue;
    }

    if (!orphanFirstEl) orphanFirstEl = opt;
    if (or.left < orphanMinLeft) orphanMinLeft = or.left;
    if (or.top < orphanMinTop) orphanMinTop = or.top;
    if (or.right > orphanMaxRight) orphanMaxRight = or.right;
    if (or.bottom > orphanMaxBottom) orphanMaxBottom = or.bottom;
  }
  if (orphanFirstEl && orphanMaxRight > orphanMinLeft && orphanMaxBottom > orphanMinTop) {
    recordHostOverlay(
      orphanFirstEl,
      {
        left: orphanMinLeft - 8,
        top: orphanMinTop - 8,
        right: orphanMaxRight + 8,
        bottom: orphanMaxBottom + 8
      },
      true
    );
  }

  // 兜底探测无 typeahead-* ID 且无标准 listbox 外壳、但通过定位浮层承载活跃 role="option" 的斜杠/命令/下拉面板
  const genericActiveOpts = document.querySelectorAll<HTMLElement>(GENERIC_ACTIVE_OPTION_FALLBACK_SELECTOR);
  for (let i = 0; i < genericActiveOpts.length; i++) {
    const opt = genericActiveOpts[i];
    if (opt.closest?.(GENERIC_OPTION_EXCLUDED_ANCESTOR)) continue;
    if (scannedHostEls.some((box) => box === opt || Boolean(box.contains?.(opt)))) continue;
    const cs = window.getComputedStyle(opt);
    if (!cs || cs.display === 'none' || cs.visibility === 'hidden' || Number.parseFloat(cs.opacity || '1') <= 0.02) {
      continue;
    }
    const or = opt.getBoundingClientRect?.();
    if (!or || or.width < 24 || or.height < 14) continue;
    const panel = findEnclosingTypeaheadPanel(opt);
    if (panel && !scannedHostEls.includes(panel)) {
      scannedHostEls.push(panel);
      const pr = panel.getBoundingClientRect();
      recordHostOverlay(panel, { left: pr.left, top: pr.top, right: pr.right, bottom: pr.bottom }, true);
    }
  }
  return result;
}

function resolveSafeOverlayZIndex(composerEl: HTMLElement): number {
  let maxComposerZ = 0;
  let cur: HTMLElement | null = composerEl;
  while (cur && cur !== document.body) {
    const raw = window.getComputedStyle(cur).zIndex;
    const z = Number.parseInt(raw, 10);
    if (Number.isFinite(z) && z > maxComposerZ) maxComposerZ = z;
    cur = cur.parentElement;
  }

  let minPortalZ = 2147482360;
  const portals = document.querySelectorAll<HTMLElement>(
    '[data-base-ui-portal], [data-floating-ui-portal], [data-radix-popper-content-wrapper], [role="menu"], [role="listbox"], [role="dialog"], dialog[open]'
  );
  for (let i = 0; i < portals.length; i++) {
    const r = portals[i].getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    const z = resolveRootStackingZIndex(portals[i]);
    if (z !== null && z > 0 && z < minPortalZ) minPortalZ = z;
  }

  const desired = Math.max(15, maxComposerZ + 1);
  return Math.max(1, Math.min(desired, minPortalZ - 1));
}

export interface ComposerAuroraOptions {
  themeMode: PrismThemeMode;
  accentPreset?: PrismAccentPreset;
  auroraBreathing?: boolean;
  auroraColorPreset?: PrismAuroraColorPreset;
  auroraCustomColors?: readonly string[];
  /** 流光边框粗细（1..4，默认 2） */
  auroraStrokeWidth?: number;
  motionLevel: PrismMotionLevel;
  enabled: boolean;
}

/** 双层极光覆盖层共享的生命周期、状态机、布局退让与画布同步基类。@author wangrong */
abstract class BaseAuroraOverlay {
  protected canvas: HTMLCanvasElement | null = null;
  protected ctx: CanvasRenderingContext2D | null = null;
  protected waveCanvas: HTMLCanvasElement | null = null;
  protected waveCtx: CanvasRenderingContext2D | null = null;
  protected observedEl: HTMLElement | null = null;
  protected resizeObserver: ResizeObserver | null = null;
  protected rafId: number | null = null;
  protected layoutResumeTimer: number | null = null;
  protected layoutPauseUntilMs = 0;
  protected state: HorizonGlowState = 'idle';
  protected visualStage = 'idle';
  protected fadeStartMs = 0;
  protected holdUntilMs = 0;
  protected fadeDurationMs = 1500;
  protected masterOpacity = 0;
  protected phase = 0;
  protected breathTimeSec = 0;
  protected lastTickMs = 0;
  protected lastGeomCheckMs = 0;
  protected geomDirty = true;
  protected targetSpeedRate = 1;
  protected currentSpeedRate = 1;
  protected destroyed = false;
  protected lastGeomKey = '';
  protected lastZIndex = -1;
  protected canvasW = 0;
  protected canvasH = 0;
  protected isDark: boolean;
  protected breathing: boolean;
  protected strokeScale: number;
  protected readonly subtle: boolean;
  protected readonly baseLapSec: number;
  protected workingStops: readonly RgbTriplet[];
  protected activeStops: readonly RgbTriplet[];
  protected readonly vramReclaimer: CanvasVramReclaimer;
  protected readonly disposers: Array<() => void> = [];

  constructor(
    protected opts: ComposerAuroraOptions,
    hostId: string,
    defaultZIndex: number,
    protected readonly geomCheckIntervalMs: number
  ) {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    this.isDark =
      opts.themeMode === 'host'
        ? resolveLiveHostDarkness(document)
        : !isLightPrismTheme(opts.themeMode);
    this.breathing = opts.auroraBreathing !== false;
    this.strokeScale = Math.max(0.5, Math.min(2, (typeof opts.auroraStrokeWidth === 'number' && Number.isFinite(opts.auroraStrokeWidth) ? opts.auroraStrokeWidth : 2) / 2));
    this.subtle = opts.motionLevel === 'subtle';
    this.baseLapSec = this.subtle ? AURORA_BASE_LAP_SEC_SUBTLE : AURORA_BASE_LAP_SEC_FULL;
    this.workingStops = resolveAuroraRgbStops({
      themeMode: opts.themeMode,
      accentPreset: opts.accentPreset,
      colorPreset: opts.auroraColorPreset,
      customColors: opts.auroraCustomColors
    });
    this.activeStops = this.workingStops;
    this.vramReclaimer = new CanvasVramReclaimer(
      () => [this.canvas, this.waveCanvas],
      {
        idleMs: 15_000,
        onReclaim: () => {
          // 物理显存收缩至 0x0 后清空几何指纹，下次唤醒按需原位重建
          this.lastGeomKey = '';
          this.canvasW = 0;
          this.canvasH = 0;
        }
      }
    );
    this.disposers.push(() => this.vramReclaimer.dispose());

    if (!opts.enabled || opts.motionLevel === 'off' || reducedMotion) {
      return;
    }

    document.getElementById(hostId)?.remove();
    const canvas = document.createElement('canvas');
    canvas.id = hostId;
    canvas.dataset.state = 'idle';
    canvas.dataset.breathing = this.breathing ? 'on' : 'off';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
      `position:fixed;left:0;top:0;pointer-events:none;z-index:${defaultZIndex};display:none;will-change:transform;`;
    canvas.style.setProperty('--aurora-speed-rate', '1');
    document.body.appendChild(canvas);

    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    const waveCanvas = document.createElement('canvas');
    this.waveCanvas = waveCanvas;
    this.waveCtx = waveCanvas.getContext('2d');

    const markDirty = () => {
      // rAF 运行期合并到下一帧统一测量，避免连续滚动触发高频同步强回流
      this.geomDirty = true;
      if (this.isActive() && this.rafId === null && performance.now() >= this.layoutPauseUntilMs) {
        this.syncGeometry();
      }
    };

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(markDirty);
    }

    const onVisChange = () => {
      if (document.hidden) {
        this.suspendVisual();
      } else if (this.state === 'working') {
        this.ensureLoop();
      }
    };

    const bind = (t: EventTarget, name: string, fn: EventListener, options?: AddEventListenerOptions | boolean) => {
      t.addEventListener(name, fn, options);
      this.disposers.push(() => t.removeEventListener(name, fn, options));
    };
    bind(window, 'resize', markDirty, { passive: true });
    bind(window, 'scroll', markDirty, { passive: true, capture: true });
    bind(document, 'visibilitychange', onVisChange);
  }

  updateTheme(opts: {
    themeMode?: PrismThemeMode;
    accentPreset?: PrismAccentPreset;
    auroraBreathing?: boolean;
    auroraColorPreset?: PrismAuroraColorPreset;
    auroraCustomColors?: readonly string[];
    auroraStrokeWidth?: number;
  }): void {
    if (this.destroyed) return;
    this.opts = { ...this.opts, ...opts };
    this.isDark =
      this.opts.themeMode === 'host'
        ? resolveLiveHostDarkness(document)
        : !isLightPrismTheme(this.opts.themeMode);
    if (opts.auroraBreathing !== undefined) {
      this.breathing = opts.auroraBreathing !== false;
      if (this.canvas) this.canvas.dataset.breathing = this.breathing ? 'on' : 'off';
    }
    if (typeof opts.auroraStrokeWidth === 'number' && Number.isFinite(opts.auroraStrokeWidth)) {
      this.strokeScale = Math.max(0.5, Math.min(2, opts.auroraStrokeWidth / 2));
    }
    const previousStops = this.workingStops;
    this.workingStops = resolveAuroraRgbStops({
      themeMode: this.opts.themeMode,
      accentPreset: this.opts.accentPreset,
      colorPreset: this.opts.auroraColorPreset,
      customColors: this.opts.auroraCustomColors
    });
    // 原位替换工作色带，保留成功/警告/错误语义色、动画相位与已有画布。
    if (this.activeStops === previousStops) this.activeStops = this.workingStops;
  }

  protected isActive(): boolean {
    return this.state !== 'idle' || this.masterOpacity > 0.004;
  }

  protected setVisualStage(stage: string): void {
    this.visualStage = stage;
    if (this.canvas) this.canvas.dataset.state = stage;
  }

  /** 根据当前对话平均 TPS 无跳变调节极光轮转与波峰移速（100 tps = 1x，50 tps = 0.5x，200 tps = 2x） */
  public setStreamingTps(tps: number | null | undefined): void {
    if (this.destroyed || !this.canvas) return;
    const nextRate = computeAuroraSpeedRate(tps);
    this.targetSpeedRate = nextRate;
    this.canvas.style.setProperty('--aurora-speed-rate', String(nextRate));
  }

  public getSpeedRate(): number {
    return this.targetSpeedRate;
  }

  public setState(next: HorizonGlowState, options?: { immediate?: boolean }): void {
    if (this.destroyed || !this.canvas) return;
    const immediate = Boolean(options?.immediate);

    if (next === 'idle' && immediate) {
      this.state = 'idle';
      this.masterOpacity = 0;
      this.holdUntilMs = 0;
      this.fadeStartMs = 0;
      this.setVisualStage('idle');
      this.stopLoop();
      return;
    }

    const isFadingOut =
      this.visualStage.startsWith('fading-') ||
      this.visualStage === 'success' ||
      this.visualStage === 'warning' ||
      this.visualStage === 'error';
    // 正在自然渐隐结束态时，忽略后续例行 idle 轮询，不打断退场渐隐
    if (next === 'idle' && isFadingOut) return;
    if (next === this.state && next !== 'success' && next !== 'error') {
      if (next === 'working' && this.rafId === null) {
        this.ensureLoop();
      }
      return;
    }

    const now = performance.now();
    this.state = next;

    if (next === 'idle') {
      if (this.masterOpacity <= 0.004 && this.canvas.style.display === 'none') {
        this.setVisualStage('idle');
        this.stopLoop();
        return;
      }
      this.holdUntilMs = 0;
      this.fadeStartMs = now;
      this.fadeDurationMs = 1100;
      this.setVisualStage('fading-idle');
      this.ensureLoop();
      return;
    }

    if (next === 'working') {
      this.activeStops = this.workingStops;
      this.holdUntilMs = 0;
      this.fadeStartMs = 0;
      this.setVisualStage('working');
      this.ensureLoop();
      return;
    }

    // success / warning / error：保持顺滑轮转并过渡到语义色，短暂停留后 1.8s/1.65s 柔和渐隐
    this.activeStops = STATE_RGB_STOPS[next];
    this.holdUntilMs = now + (this.masterOpacity > 0.2 ? 260 : 400);
    this.fadeStartMs = 0;
    this.fadeDurationMs = next === 'success' ? 1800 : 1650;
    this.setVisualStage(next);
    this.ensureLoop();
  }

  public pauseForLayoutShift(durationMs = 460): void {
    if (this.destroyed || !this.canvas) return;
    const now = performance.now();
    this.layoutPauseUntilMs = Math.max(this.layoutPauseUntilMs, now + durationMs);
    this.suspendVisual();
    if (this.layoutResumeTimer !== null) window.clearTimeout(this.layoutResumeTimer);
    this.layoutResumeTimer = window.setTimeout(() => {
      this.layoutResumeTimer = null;
      if (this.destroyed || document.hidden) return;
      if (this.isActive()) {
        this.ensureLoop();
      }
    }, durationMs + 40);
  }

  protected suspendVisual(): void {
    this.stopLoop();
  }

  protected stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.lastTickMs = 0;
    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.canvasW, this.canvasH);
    }
    if (this.canvas && this.canvas.style.display !== 'none') {
      this.canvas.style.display = 'none';
    }
    this.vramReclaimer.scheduleReclaim();
  }

  protected ensureLoop(): void {
    if (this.destroyed || !this.canvas || !this.ctx || document.hidden) return;
    if (performance.now() < this.layoutPauseUntilMs) return;
    this.vramReclaimer.markActive();
    this.geomDirty = false;
    this.lastGeomCheckMs = performance.now();
    const synced = this.syncGeometry();
    if (synced && this.canvas.style.display === 'none') {
      this.canvas.style.display = 'block';
    }
    if (this.rafId !== null) return;
    this.lastTickMs = performance.now();
    const loop = (now: number) => {
      this.rafId = null;
      if (this.destroyed || document.hidden || now < this.layoutPauseUntilMs) {
        this.stopLoop();
        return;
      }
      if (now - this.lastTickMs < AURORA_MIN_FRAME_MS) {
        this.rafId = window.requestAnimationFrame(loop);
        return;
      }
      const dt = Math.min(0.06, Math.max(0.001, (now - this.lastTickMs) / 1000));
      this.lastTickMs = now;
      if (this.geomDirty || now - this.lastGeomCheckMs >= this.geomCheckIntervalMs) {
        this.geomDirty = false;
        this.lastGeomCheckMs = now;
        this.syncGeometry();
      }
      const alive = this.renderFrame(now, dt);
      if (alive) {
        this.rafId = window.requestAnimationFrame(loop);
      } else {
        this.state = 'idle';
        this.setVisualStage('idle');
        this.stopLoop();
      }
    };
    this.rafId = window.requestAnimationFrame(loop);
  }

  protected observeTarget(el: HTMLElement): void {
    if (el === this.observedEl) return;
    if (this.observedEl && this.resizeObserver) {
      try {
        this.resizeObserver.unobserve(this.observedEl);
      } catch {
        // 忽略节点卸载异常
      }
    }
    this.observedEl = el;
    this.resizeObserver?.observe(el);
  }

  protected hideCanvas(): false {
    if (this.canvas && this.canvas.style.display !== 'none') {
      this.canvas.style.display = 'none';
    }
    return false;
  }

  protected applyCanvasSurface(cw: number, ch: number, tx: number, ty: number): void {
    if (!this.canvas || !this.ctx) return;
    const nextDpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 1.5));
    this.canvasW = cw;
    this.canvasH = ch;
    this.canvas.style.width = `${cw}px`;
    this.canvas.style.height = `${ch}px`;
    this.canvas.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
    const pw = Math.round(cw * nextDpr);
    const ph = Math.round(ch * nextDpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    this.ctx.setTransform(nextDpr, 0, 0, nextDpr, 0, 0);
    if (this.waveCanvas && this.waveCtx) {
      if (this.waveCanvas.width !== pw || this.waveCanvas.height !== ph) {
        this.waveCanvas.width = pw;
        this.waveCanvas.height = ph;
      }
      this.waveCtx.setTransform(nextDpr, 0, 0, nextDpr, 0, 0);
    }
  }

  protected finalizeGeometryOverlay(targetEl: HTMLElement): true {
    if (!this.canvas) return true;
    const nextZ = resolveSafeOverlayZIndex(targetEl);
    if (nextZ !== this.lastZIndex) {
      this.lastZIndex = nextZ;
      this.canvas.style.zIndex = String(nextZ);
    }
    if (this.canvas.style.display !== 'block' && this.isActive() && performance.now() >= this.layoutPauseUntilMs) {
      this.canvas.style.display = 'block';
    }
    return true;
  }

  /** 推进速度倍率、连续相位、呼吸时钟与淡入/渐隐包络；完全退场时清空画布并返回 false。 */
  protected advanceEnvelope(now: number, dt: number): boolean {
    this.currentSpeedRate += (this.targetSpeedRate - this.currentSpeedRate) * Math.min(1, dt * 6);
    this.phase += (dt * this.currentSpeedRate) / this.baseLapSec;
    this.breathTimeSec += dt;

    if (this.state === 'working') {
      this.masterOpacity = Math.min(1, this.masterOpacity + dt * 2.4);
      return true;
    }
    if (this.holdUntilMs > 0 && now < this.holdUntilMs) {
      this.masterOpacity = Math.min(1, this.masterOpacity + dt * 3.2);
      return true;
    }
    if (this.fadeStartMs === 0) {
      this.fadeStartMs = now;
      if (this.state === 'success' || this.state === 'warning' || this.state === 'error') {
        this.setVisualStage(`fading-${this.state}`);
      }
    }
    const progress = Math.min(1, (now - this.fadeStartMs) / Math.max(200, this.fadeDurationMs));
    this.masterOpacity = Math.pow(1 - progress, 2.2);
    if (progress >= 1 || this.masterOpacity <= 0.004) {
      this.masterOpacity = 0;
      this.ctx?.clearRect(0, 0, this.canvasW, this.canvasH);
      return false;
    }
    return true;
  }

  protected abstract syncGeometry(): boolean;
  protected abstract renderFrame(now: number, dt: number): boolean;
  protected onDestroy(): void { /* 子类按需清理额外缓存 */ }

  public destroy(): void {
    this.destroyed = true;
    this.stopLoop();
    if (this.layoutResumeTimer !== null) {
      window.clearTimeout(this.layoutResumeTimer);
      this.layoutResumeTimer = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.observedEl = null;
    while (this.disposers.length > 0) {
      try {
        this.disposers.pop()?.();
      } catch {
        // 忽略清理异常
      }
    }
    this.canvas?.remove();
    this.canvas = null;
    this.ctx = null;
    this.waveCanvas = null;
    this.waveCtx = null;
    this.onDestroy();
  }
}

export class ComposerAuroraOverlay extends BaseAuroraOverlay {
  private geom: ComposerFrameGeometry | null = null;
  private outerSamples: PerimeterSample[] = [];
  private waveOuterPts: WavePoint[] = [];
  private waveMidPts: WavePoint[] = [];
  private wavePrimaryPts: WavePoint[] = [];
  private waveRimInnerPts: WavePoint[] = [];

  constructor(opts: ComposerAuroraOptions) {
    super(opts, COMPOSER_AURORA_HOST_ID, 18, 140);
  }

  protected syncGeometry(): boolean {
    if (!this.canvas || !this.ctx) return false;
    const el = findPrimaryComposerCard();
    if (!el) {
      this.geom = null;
      return this.hideCanvas();
    }
    this.observeTarget(el);

    const geom = measureComposerFrameGeometry(el);
    if (!geom) {
      this.geom = null;
      return this.hideCanvas();
    }

    this.geom = geom;
    const { outer, inner } = geom;
    const geomKey = `${outer.x}|${outer.y}|${outer.w}|${outer.h}|${outer.r}|${inner.x}|${inner.y}|${inner.w}|${inner.h}|${inner.r}`;
    if (geomKey !== this.lastGeomKey) {
      this.lastGeomKey = geomKey;
      const cw = Math.ceil(outer.w + AURORA_CANVAS_BLEED * 2);
      const ch = Math.ceil(outer.h + AURORA_CANVAS_BLEED * 2);
      this.applyCanvasSurface(cw, ch, outer.x - AURORA_CANVAS_BLEED, outer.y - AURORA_CANVAS_BLEED);

      const ox = AURORA_CANVAS_BLEED;
      const oy = AURORA_CANVAS_BLEED;
      this.outerSamples = sampleRoundedRectPerimeter(ox, oy, outer.w, outer.h, outer.r, AURORA_PERIMETER_SAMPLES);
      const allocPts = () => this.outerSamples.map((pt) => ({ x: pt.x, y: pt.y }));
      this.waveOuterPts = allocPts();
      this.waveMidPts = allocPts();
      this.wavePrimaryPts = allocPts();
      this.waveRimInnerPts = allocPts();
    }

    return this.finalizeGeometryOverlay(el);
  }

  protected renderFrame(now: number, dt: number): boolean {
    const ctx = this.ctx;
    const geom = this.geom;
    if (!ctx || !geom || this.outerSamples.length === 0) {
      return this.state === 'working';
    }
    if (!this.advanceEnvelope(now, dt)) return false;

    const op = this.masterOpacity;
    const stops = this.activeStops;
    const phase = this.phase;
    const conicPhase = ((phase % 1) + 1) % 1;
    const { outer, inner } = geom;
    const ox = AURORA_CANVAS_BLEED;
    const oy = AURORA_CANVAS_BLEED;
    const ix = AURORA_CANVAS_BLEED + (inner.x - outer.x);
    const iy = AURORA_CANVAS_BLEED + (inner.y - outer.y);
    const cxBox = ox + outer.w / 2;
    const cyBox = oy + outer.h / 2;
    const halfW = Math.max(1, outer.w / 2);
    const halfH = Math.max(1, outer.h / 2);
    const fillSpanX = (halfW + AURORA_CANVAS_BLEED) / halfW;
    const fillSpanY = (halfH + AURORA_CANVAS_BLEED) / halfH;

    ctx.clearRect(0, 0, this.canvasW, this.canvasH);

    // 3. 单次采样 24 段 OKLab 色带并复用于主画布与离屏波浪画布，减少 50% 色带采样开销
    const stepCount = 24;
    const sampledColors: string[] = [];
    for (let i = 0; i <= stepCount; i++) {
      const [r, gr, b] = samplePeriodicSpectrum(stops, i / stepCount);
      sampledColors.push(`rgb(${r},${gr},${b})`);
    }
    const buildConicFill = (targetCtx: CanvasRenderingContext2D): CanvasGradient | string => {
      if (typeof targetCtx.createConicGradient === 'function') {
        const g = targetCtx.createConicGradient(conicPhase * Math.PI * 2, 0, 0);
        for (let i = 0; i <= stepCount; i++) {
          g.addColorStop(i / stepCount, sampledColors[i]);
        }
        return g;
      }
      return sampledColors[0];
    };

    const mainConicFill = buildConicFill(ctx);
    const waveCtx = this.waveCtx;
    const waveCanvas = this.waveCanvas;
    const waveConicFill = waveCtx ? buildConicFill(waveCtx) : mainConicFill;

    // 4. 采样多列顺向行波位移点集 + 有机呼吸节律（外层漫射波浪晕 + 叠层二次浪带 + 主传播液态浪带 + 波峰流光脊）
    const breath = evalAuroraBreathing(this.breathTimeSec, this.subtle, this.breathing);
    const breathOp = op * breath.opacityScale;
    const strokeK = this.strokeScale;
    const outerAmp = (this.subtle ? 10 : 16.5) * breath.spreadScale * (0.72 + strokeK * 0.28);
    const midAmp = (this.subtle ? 7.5 : 12.2) * breath.spreadScale * (0.72 + strokeK * 0.28);
    const primaryAmp = (this.subtle ? 6.5 : 10.8) * (0.85 + (breath.spreadScale - 1) * 0.65 + 0.15) * (0.7 + strokeK * 0.3);
    const maxRidgeThick = (this.subtle ? 1.8 : 2.8) * (0.9 + breath.level * 0.22) * strokeK;
    const sampleCount = this.outerSamples.length;
    for (let i = 0; i < sampleCount; i++) {
      const pt = this.outerSamples[i];
      const crest = evalAuroraWaveCrest(pt.u, phase);
      const secondary = evalAuroraSecondaryWave(pt.u, phase);

      const dispOuter = 1.5 + (crest * 0.68 + secondary * 0.42) * outerAmp;
      const dispMid = 0.5 + secondary * midAmp;
      const dispPrimary = crest * primaryAmp;
      const ridgeWeight = Math.max(0, (crest - 0.24) / 0.76);
      const dispRimInner = Math.max(0, dispPrimary - ridgeWeight * maxRidgeThick);

      this.waveOuterPts[i].x = pt.x + pt.nx * dispOuter;
      this.waveOuterPts[i].y = pt.y + pt.ny * dispOuter;
      this.waveMidPts[i].x = pt.x + pt.nx * dispMid;
      this.waveMidPts[i].y = pt.y + pt.ny * dispMid;
      this.wavePrimaryPts[i].x = pt.x + pt.nx * dispPrimary;
      this.wavePrimaryPts[i].y = pt.y + pt.ny * dispPrimary;
      this.waveRimInnerPts[i].x = pt.x + pt.nx * dispRimInner;
      this.waveRimInnerPts[i].y = pt.y + pt.ny * dispRimInner;
    }

    // 离屏绘制单层平滑波浪并以各向同性高斯羽化合成到主画布（避免 scale 缩放拉伸模糊核或裁剪硬边）
    const compositeWaveLayer = (
      outerPts: readonly WavePoint[],
      innerCutPts: readonly WavePoint[] | null,
      alpha: number,
      blurPx: number,
      blendMode: GlobalCompositeOperation = 'source-over'
    ): void => {
      if (alpha <= 0.002) return;
      if (waveCtx && waveCanvas) {
        waveCtx.clearRect(0, 0, this.canvasW, this.canvasH);
        waveCtx.save();
        waveCtx.beginPath();
        appendClosedSmoothWaveSubpath(waveCtx, outerPts);
        if (innerCutPts) {
          appendClosedSmoothWaveSubpath(waveCtx, innerCutPts);
          waveCtx.clip('evenodd');
        } else {
          waveCtx.clip();
        }
        waveCtx.translate(cxBox, cyBox);
        waveCtx.scale(halfW, halfH);
        waveCtx.fillStyle = waveConicFill;
        waveCtx.fillRect(-fillSpanX, -fillSpanY, fillSpanX * 2, fillSpanY * 2);
        waveCtx.restore();

        ctx.save();
        ctx.globalCompositeOperation = blendMode;
        ctx.globalAlpha = Math.min(1, alpha);
        if (blurPx > 0 && 'filter' in ctx) {
          ctx.filter = `blur(${blurPx.toFixed(2)}px)`;
        }
        ctx.drawImage(waveCanvas, 0, 0, this.canvasW, this.canvasH);
        ctx.restore();
        return;
      }

      ctx.save();
      ctx.globalCompositeOperation = blendMode;
      ctx.beginPath();
      appendClosedSmoothWaveSubpath(ctx, outerPts);
      if (innerCutPts) {
        appendClosedSmoothWaveSubpath(ctx, innerCutPts);
        ctx.clip('evenodd');
      } else {
        ctx.clip();
      }
      ctx.translate(cxBox, cyBox);
      ctx.scale(halfW, halfH);
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.fillStyle = mainConicFill;
      ctx.fillRect(-fillSpanX, -fillSpanY, fillSpanX * 2, fillSpanY * 2);
      ctx.restore();
    };

    // 5. Pass 1: 多层传播波浪带（外层羽化浪晕 -> 叠层二次丝绸波 -> 主传播液态波 -> 游走波峰亮脊）
    const outerHaloAlpha = Math.min(1, (this.isDark ? (this.subtle ? 0.28 : 0.42) : this.subtle ? 0.24 : 0.36) * breathOp);
    compositeWaveLayer(this.waveOuterPts, null, outerHaloAlpha, (this.subtle ? 7.5 : 10.5) * breath.blurScale);

    const midWaveAlpha = Math.min(1, (this.isDark ? (this.subtle ? 0.34 : 0.48) : this.subtle ? 0.28 : 0.42) * breathOp);
    compositeWaveLayer(this.waveMidPts, null, midWaveAlpha, (this.subtle ? 3.2 : 4.4) * breath.blurScale);

    const primaryWaveAlpha = Math.min(1, (this.isDark ? (this.subtle ? 0.44 : 0.62) : this.subtle ? 0.36 : 0.54) * breathOp);
    compositeWaveLayer(this.wavePrimaryPts, null, primaryWaveAlpha, (this.subtle ? 1.5 : 2.0) * breath.blurScale);

    const crestRidgeAlpha = Math.min(1, (this.isDark ? (this.subtle ? 0.28 : 0.40) : this.subtle ? 0.34 : 0.48) * breathOp);
    compositeWaveLayer(
      this.wavePrimaryPts,
      this.waveRimInnerPts,
      crestRidgeAlpha,
      (this.subtle ? 0.8 : 1.1) * breath.blurScale,
      this.isDark ? 'lighter' : 'source-over'
    );

    // 6. Pass 2: 单次连续圆锥渐变铺满整圈内外框间隙 + 内侧柔亮光缘（槽内亮度使用更克制的呼吸调制保持清晰边界）
    const channelBreathOp = op * (0.78 + (breath.opacityScale - 0.78) * 0.68);
    const channelAlpha = Math.min(1, (this.isDark ? (this.subtle ? 0.58 : 0.82) : this.subtle ? 0.46 : 0.66) * channelBreathOp);
    ctx.save();
    traceRoundedRect(ctx, ox, oy, outer.w, outer.h, outer.r);
    ctx.clip();
    ctx.translate(cxBox, cyBox);
    ctx.scale(halfW, halfH);
    ctx.globalAlpha = channelAlpha;
    ctx.fillStyle = mainConicFill;
    ctx.fillRect(-fillSpanX, -fillSpanY, fillSpanX * 2, fillSpanY * 2);
    ctx.restore();

    const rimBoostAlpha = Math.min(1, (this.isDark ? (this.subtle ? 0.28 : 0.40) : this.subtle ? 0.24 : 0.34) * breathOp);
    const rimPad = 1.5 * strokeK;
    ctx.save();
    traceRoundedRect(ctx, ix - rimPad, iy - rimPad, inner.w + rimPad * 2, inner.h + rimPad * 2, inner.r + rimPad);
    ctx.clip();
    ctx.translate(cxBox, cyBox);
    ctx.scale(halfW, halfH);
    ctx.globalAlpha = rimBoostAlpha;
    ctx.fillStyle = mainConicFill;
    ctx.fillRect(-fillSpanX, -fillSpanY, fillSpanX * 2, fillSpanY * 2);
    ctx.restore();

    // 7. Pass 3: 精准镂空内输入框内部，确保文本与控件区 100% 清澈零蒙雾
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    traceRoundedRect(ctx, ix + 0.5, iy + 0.5, inner.w - 1, inner.h - 1, Math.max(0, inner.r - 0.5));
    ctx.fill();
    ctx.restore();

    return true;
  }

  protected override onDestroy(): void {
    this.waveOuterPts = [];
    this.waveMidPts = [];
    this.wavePrimaryPts = [];
    this.waveRimInnerPts = [];
  }
}

interface ConversationBottomGeometry {
  left: number;
  top: number;
  width: number;
  height: number;
  composerCutout: { x: number; y: number; w: number; h: number; r: number } | null;
}

function measureConversationBottomGeometry(viewEl: HTMLElement): ConversationBottomGeometry | null {
  const r = viewEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const left = Math.max(0, Math.round(r.left));
  const right = Math.min(vw, Math.round(r.right));
  const bottom = Math.min(vh, Math.round(r.bottom));
  const width = right - left;
  if (width < 200 || bottom < 120) return null;

  const visibleViewH = Math.max(120, bottom - Math.max(0, r.top));
  const height = Math.max(108, Math.min(240, Math.round(visibleViewH * 0.28)));
  const top = Math.max(0, bottom - height);

  let composerCutout: ConversationBottomGeometry['composerCutout'] = null;
  const composer = findPrimaryComposerCard();
  if (composer && (viewEl.contains(composer) || composer.closest('[data-testid="conversation-view"]') === viewEl)) {
    const cr = composer.getBoundingClientRect();
    if (cr.width >= 120 && cr.height >= 36 && cr.bottom > top && cr.top < bottom) {
      const rawR = Number.parseFloat(window.getComputedStyle(composer).borderTopLeftRadius || '');
      const radius = Number.isFinite(rawR) ? Math.max(8, Math.min(28, Math.round(rawR))) : 16;
      composerCutout = {
        x: cr.left - left,
        y: cr.top - top,
        w: cr.width,
        h: cr.height,
        r: radius
      };
    }
  }

  return { left, top, width, height, composerCutout };
}

/**
 * 贴合对话任务详情视口底边的流光极光地平线覆盖层（净室独立 fixed canvas，不侵入宿主 DOM 与 Containing Block）。
 * @author wangrong
 */
export class ConversationBottomAuroraOverlay extends BaseAuroraOverlay {
  private geom: ConversationBottomGeometry | null = null;

  constructor(opts: ComposerAuroraOptions) {
    super(opts, CONVERSATION_AURORA_HOST_ID, 16, 160);
  }

  protected syncGeometry(): boolean {
    if (!this.canvas || !this.ctx) return false;
    const viewEl = findPrimaryConversationView();
    if (!viewEl) {
      this.geom = null;
      return this.hideCanvas();
    }
    this.observeTarget(viewEl);

    const geom = measureConversationBottomGeometry(viewEl);
    if (!geom) {
      this.geom = null;
      return this.hideCanvas();
    }

    this.geom = geom;
    const cut = geom.composerCutout;
    const geomKey = `${geom.left}|${geom.top}|${geom.width}|${geom.height}|${cut ? `${Math.round(cut.x)}:${Math.round(cut.y)}:${Math.round(cut.w)}:${Math.round(cut.h)}` : 'none'}`;
    if (geomKey !== this.lastGeomKey) {
      this.lastGeomKey = geomKey;
      this.applyCanvasSurface(geom.width, geom.height, geom.left, geom.top);
    }

    return this.finalizeGeometryOverlay(viewEl);
  }

  protected renderFrame(now: number, dt: number): boolean {
    const ctx = this.ctx;
    const geom = this.geom;
    if (!ctx || !geom || this.canvasW <= 0 || this.canvasH <= 0) {
      return this.state === 'working';
    }
    if (!this.advanceEnvelope(now, dt)) return false;

    const w = this.canvasW;
    const h = this.canvasH;
    const op = this.masterOpacity;
    const stops = this.activeStops;
    const phase = this.phase;
    const shift = ((phase % 1) + 1) % 1;

    ctx.clearRect(0, 0, w, h);

    // 单次采样横向 20 段 OKLab 色带并复用于 3 层波浪渐变与底边脊线，削减 66% 每帧色带计算与渐变分配
    const samples = 20;
    const sampledStops: Array<{ t: number; rgb: RgbTriplet; smoothEdge: number }> = [];
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const edgeFade = t < 0.07 ? t / 0.07 : t > 0.93 ? (1 - t) / 0.07 : 1;
      sampledStops.push({
        t,
        rgb: samplePeriodicSpectrum(stops, t - shift),
        smoothEdge: edgeFade * edgeFade * (3 - 2 * edgeFade)
      });
    }
    const buildHorizonGradient = (targetCtx: CanvasRenderingContext2D, alphaScale: number): CanvasGradient => {
      const grad = targetCtx.createLinearGradient(0, 0, w, 0);
      for (const s of sampledStops) {
        const [r, g, b] = s.rgb;
        grad.addColorStop(s.t, `rgba(${r},${g},${b},${(alphaScale * s.smoothEdge).toFixed(4)})`);
      }
      return grad;
    };

    // 1. 底部广域极光漫射幕（由下至上平滑羽化衰减，并叠加有机呼吸起伏）
    const breath = evalAuroraBreathing(this.breathTimeSec, this.subtle, this.breathing);
    const breathOp = op * breath.opacityScale;
    const washAlpha = Math.min(1, (this.isDark ? (this.subtle ? 0.24 : 0.34) : this.subtle ? 0.16 : 0.24) * breathOp);
    const waveCtx = this.waveCtx;
    const waveCanvas = this.waveCanvas;
    const ribbonTargetCtx = waveCtx ?? ctx;
    const waveHorizonGrad = buildHorizonGradient(ribbonTargetCtx, 1);

    const drawRibbonWave = (
      baseHeightRatio: number,
      ampRatio: number,
      phaseOffset: number,
      useSecondary: boolean,
      alpha: number,
      blurPx: number,
      blendMode: GlobalCompositeOperation = 'source-over'
    ): void => {
      if (alpha <= 0.002) return;
      if (waveCtx && waveCanvas) {
        waveCtx.clearRect(0, 0, w, h);
      }
      ribbonTargetCtx.save();
      const segs = 48;
      ribbonTargetCtx.beginPath();
      ribbonTargetCtx.moveTo(0, h);
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const x = u * w;
        const env = Math.sin(u * Math.PI);
        const edge = Math.pow(Math.max(0, env), 0.38);
        const wave = useSecondary
          ? evalAuroraSecondaryWave(u, phase + phaseOffset)
          : evalAuroraWaveCrest(u, phase + phaseOffset);
        const lift = (baseHeightRatio + wave * ampRatio) * h * edge;
        ribbonTargetCtx.lineTo(x, Math.max(4, h - lift));
      }
      ribbonTargetCtx.lineTo(w, h);
      ribbonTargetCtx.closePath();
      ribbonTargetCtx.fillStyle = waveHorizonGrad;
      ribbonTargetCtx.fill();

      // 垂直方向顶部自然衰减，使极光幕柔顺融入对话区
      ribbonTargetCtx.globalCompositeOperation = 'destination-in';
      const vMask = ribbonTargetCtx.createLinearGradient(0, h, 0, Math.max(0, h * (1 - baseHeightRatio - ampRatio - 0.15)));
      vMask.addColorStop(0, 'rgba(0,0,0,1)');
      vMask.addColorStop(0.42, 'rgba(0,0,0,0.62)');
      vMask.addColorStop(0.78, 'rgba(0,0,0,0.18)');
      vMask.addColorStop(1, 'rgba(0,0,0,0)');
      ribbonTargetCtx.fillStyle = vMask;
      ribbonTargetCtx.fillRect(0, 0, w, h);
      ribbonTargetCtx.restore();

      if (waveCtx && waveCanvas) {
        ctx.save();
        ctx.globalCompositeOperation = blendMode;
        ctx.globalAlpha = Math.min(1, alpha);
        if (blurPx > 0 && 'filter' in ctx) {
          ctx.filter = `blur(${blurPx.toFixed(2)}px)`;
        }
        ctx.drawImage(waveCanvas, 0, 0, w, h);
        ctx.restore();
      }
    };

    // Pass 1: 外层广域极光幕 + 双层游走液态极光波浪带（呼吸时控制抬升上限防止顶部裁边）
    const washLiftScale = 0.84 + (breath.spreadScale - 0.74) * 0.5;
    drawRibbonWave(
      0.40 * washLiftScale,
      0.32 * washLiftScale,
      0,
      false,
      washAlpha,
      (this.subtle ? 12 : 18) * breath.blurScale
    );
    const midAlpha = Math.min(1, (this.isDark ? (this.subtle ? 0.28 : 0.42) : this.subtle ? 0.20 : 0.30) * breathOp);
    drawRibbonWave(
      0.24 * breath.spreadScale,
      0.26 * breath.spreadScale,
      0.23,
      true,
      midAlpha,
      (this.subtle ? 6 : 9) * breath.blurScale
    );
    const coreAlpha = Math.min(1, (this.isDark ? (this.subtle ? 0.34 : 0.50) : this.subtle ? 0.24 : 0.36) * breathOp);
    drawRibbonWave(
      0.12 * breath.spreadScale,
      0.18 * breath.spreadScale,
      0.55,
      false,
      coreAlpha,
      (this.subtle ? 2.5 : 4) * breath.blurScale,
      this.isDark ? 'lighter' : 'source-over'
    );

    // Pass 2: 贴紧对话任务详情最底边的 2.5px 液态棱镜流光脊与呼吸游走亮核
    const ridgeAlpha = Math.min(1, (this.isDark ? (this.subtle ? 0.72 : 0.92) : this.subtle ? 0.58 : 0.78) * breathOp);
    ctx.save();
    ctx.fillStyle = buildHorizonGradient(ctx, ridgeAlpha);
    ctx.fillRect(0, h - 2.5, w, 2.5);
    const glowBarH = (this.subtle ? 7 : 11) * breath.spreadScale;
    const glowBarGrad = ctx.createLinearGradient(0, h, 0, h - glowBarH);
    const [hr, hg, hb] = sampledStops[samples / 2].rgb;
    glowBarGrad.addColorStop(0, `rgba(${hr},${hg},${hb},${Math.min(1, ridgeAlpha * (0.36 + breath.level * 0.16)).toFixed(4)})`);
    glowBarGrad.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
    ctx.fillStyle = glowBarGrad;
    ctx.fillRect(0, h - glowBarH, w, glowBarH);
    ctx.restore();

    // Pass 3: 若主输入框位于极光漫射区内，轻柔镂空输入框正文区域，保持输入文本 100% 锐利清澈
    const cut = geom.composerCutout;
    if (cut) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#000';
      traceRoundedRect(ctx, cut.x + 1, cut.y + 1, Math.max(0, cut.w - 2), Math.max(0, cut.h - 2), Math.max(0, cut.r - 1));
      ctx.fill();
      ctx.restore();
    }

    return true;
  }
}

interface AccentPalette {
  rgb: string;
  hex: string;
  hex2: string;
  rgb2: string;
  fg: string;
}

const ACCENT_MAP: Record<PrismAccentPreset, AccentPalette> = {
  prism: { rgb: '45, 212, 191', hex: '#2dd4bf', hex2: '#38bdf8', rgb2: '56, 189, 248', fg: '#042f2e' },
  iris: { rgb: '139, 92, 246', hex: '#8b5cf6', hex2: '#ec4899', rgb2: '236, 72, 153', fg: '#ffffff' },
  amber: { rgb: '245, 158, 11', hex: '#f59e0b', hex2: '#fb7185', rgb2: '251, 113, 133', fg: '#1c1917' },
  cobalt: { rgb: '59, 130, 246', hex: '#3b82f6', hex2: '#22d3ee', rgb2: '34, 211, 238', fg: '#ffffff' },
  // 银钛单色：极低彩度冷银/石墨，零彩色干扰（浅色模式下由 resolveAccentPalette 按 isDark 自适应反相）
  mono: { rgb: '212, 220, 232', hex: '#d4dce8', hex2: '#94a3b8', rgb2: '148, 163, 184', fg: '#111318' },
  model: { rgb: '20, 184, 166', hex: '#14b8a6', hex2: '#a78bfa', rgb2: '167, 139, 250', fg: '#042f2e' }
};

const MONO_LIGHT_ACCENT: AccentPalette = {
  rgb: '39, 39, 46',
  hex: '#27272e',
  hex2: '#52525b',
  rgb2: '82, 82, 91',
  fg: '#fafafa'
};

export interface CornerRadiusTokens {
  xs: string;
  sm: string;
  md: string;
  lg: string;
  xl: string;
}

const CORNER_RADIUS_MAP: Record<PrismCornerStyle, CornerRadiusTokens> = {
  sharp: { xs: '3px', sm: '4px', md: '6px', lg: '8px', xl: '12px' },
  balanced: { xs: '4px', sm: '6px', md: '10px', lg: '12px', xl: '16px' },
  soft: { xs: '6px', sm: '9px', md: '14px', lg: '16px', xl: '20px' }
};

/** 洁净室 OKLCH 极低彩度（C = 0.005~0.009）旗舰 4 套 5 阶光学表面梯队（支持 APCA 高对比与现代 Chromium OKLCH）。 */
export const FLAGSHIP_OKLCH_SURFACES: Partial<
  Record<Exclude<PrismThemeMode, 'host'>, readonly [string, string, string, string, string]>
> = {
  // 深空冷曜（冷青石墨，低彩度 0.006~0.009）
  obsidian: [
    'oklch(0.145 0.006 258)',
    'oklch(0.175 0.007 258)',
    'oklch(0.205 0.008 258)',
    'oklch(0.242 0.009 258)',
    'oklch(0.285 0.009 258)'
  ],
  // 暖炭玄岩（低蓝光暖岩，低彩度 0.005~0.008）
  pine: [
    'oklch(0.165 0.006 168)',
    'oklch(0.195 0.007 168)',
    'oklch(0.225 0.008 168)',
    'oklch(0.262 0.008 168)',
    'oklch(0.305 0.009 168)'
  ],
  // 白昼冷瓷（极浅冷雾瓷白，拒绝刺眼纯白）
  crystal: [
    'oklch(0.956 0.006 248)',
    'oklch(0.974 0.005 248)',
    'oklch(0.992 0.004 248)',
    'oklch(0.938 0.008 248)',
    'oklch(0.912 0.009 248)'
  ],
  // 暖白手账（柔和纸感暖白）
  paper: [
    'oklch(0.958 0.008 82)',
    'oklch(0.974 0.007 82)',
    'oklch(0.990 0.005 82)',
    'oklch(0.936 0.009 82)',
    'oklch(0.908 0.009 82)'
  ]
};

export function resolveCornerRadiusTokens(style?: PrismCornerStyle): CornerRadiusTokens {
  return CORNER_RADIUS_MAP[style || 'balanced'] || CORNER_RADIUS_MAP.balanced;
}

/** 基于宿主原生 /theme 主色派生双色棱镜交互粒子/拖尾色板（自动保证深浅模式前景对比度） */
export function resolveHostHarmonizedAccentPalette(primary: RgbTriplet, isDark = true): AccentPalette {
  const [L, A, B] = rgbToOklab(primary);
  const rad = (30 * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const nextL = Math.max(0.45, Math.min(0.86, isDark ? L + 0.08 : L - 0.04));
  const alt = oklabToRgb([nextL, (A * cos - B * sin) * 1.04, (A * sin + B * cos) * 1.04]);
  const toHex = (c: RgbTriplet) =>
    `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
  const lum = 0.2126 * primary[0] + 0.7152 * primary[1] + 0.0722 * primary[2];
  return {
    rgb: `${primary[0]}, ${primary[1]}, ${primary[2]}`,
    hex: toHex(primary),
    hex2: toHex(alt),
    rgb2: `${alt[0]}, ${alt[1]}, ${alt[2]}`,
    fg: lum >= 150 ? '#0f172a' : '#ffffff'
  };
}

export function resolveAccentPalette(preset?: PrismAccentPreset, isDark = true): AccentPalette {
  if (preset === 'mono' && !isDark) return MONO_LIGHT_ACCENT;
  return ACCENT_MAP[preset || 'prism'] || ACCENT_MAP.prism;
}

interface HostThemePalette {
  isDark: boolean;
  /** 扁平精简主题：取消输入框与面板的多余弥散阴影与玻璃内高光 */
  flat?: boolean;
  background: string;
  foreground: string;
  secondary: string;
  secondaryFg: string;
  muted: string;
  mutedFg: string;
  placeholder: string;
  sidebar: string;
  sidebarSecondary: string;
  sidebarMuted: string;
  content: string;
  card: string;
  cardBorder: string;
  border: string;
  shell: string;
  glass: string;
  glassBorder: string;
  glassHighlight: string;
  scrim: string;
  onyxFrame: string;
  onyxWell: string;
  onyxRaised: string;
  onyxSelected: string;
  onyxKey: string;
  codeBlockBg: string;
  homeGlow: string;
  composerBg: string;
  composerBorder: string;
  composerFocusBorder: string;
  scrollThumb: string;
  scrollThumbHover: string;
}

const HOST_THEMES: Record<Exclude<PrismThemeMode, 'host'>, HostThemePalette> = {
  obsidian: {
    isDark: true,
    background: '#08090d',
    foreground: '#eceff6',
    secondary: '#1a2030',
    secondaryFg: '#dfe5f2',
    muted: '#171b26',
    mutedFg: '#96a0b5',
    placeholder: '#636d83',
    sidebar: '#0c0e14',
    sidebarSecondary: '#141824',
    sidebarMuted: '#151926',
    content: '#08090d',
    card: '#11141d',
    cardBorder: 'rgba(255, 255, 255, 0.085)',
    border: 'rgba(255, 255, 255, 0.09)',
    shell: '#0a0c12',
    glass: '#11141d',
    glassBorder: 'rgba(255, 255, 255, 0.11)',
    glassHighlight: 'rgba(255, 255, 255, 0.06)',
    scrim: 'rgba(4, 6, 10, 0.72)',
    onyxFrame: '#0f121a',
    onyxWell: '#0a0c11',
    onyxRaised: '#181c28',
    onyxSelected: '#1f2536',
    onyxKey: '#1d2230',
    codeBlockBg: '#0d1018',
    homeGlow: 'radial-gradient(ellipse 68% 42% at 50% 0%, rgba(139, 92, 246, 0.14), transparent 72%)',
    composerBg: '#12151f',
    composerBorder: 'rgba(255, 255, 255, 0.11)',
    composerFocusBorder: 'rgba(139, 92, 246, 0.58)',
    scrollThumb: 'rgba(148, 163, 184, 0.24)',
    scrollThumbHover: 'rgba(148, 163, 184, 0.42)'
  },
  pine: {
    isDark: true,
    background: '#0b1211',
    foreground: '#e4f0ec',
    secondary: '#192a26',
    secondaryFg: '#d6e7e1',
    muted: '#172623',
    mutedFg: '#8ba89f',
    placeholder: '#5c7870',
    sidebar: '#0e1715',
    sidebarSecondary: '#162421',
    sidebarMuted: '#152420',
    content: '#0b1211',
    card: '#111c1a',
    cardBorder: 'rgba(94, 234, 212, 0.12)',
    border: 'rgba(94, 234, 212, 0.11)',
    shell: '#0c1413',
    glass: '#101c19',
    glassBorder: 'rgba(94, 234, 212, 0.15)',
    glassHighlight: 'rgba(94, 234, 212, 0.06)',
    scrim: 'rgba(4, 11, 10, 0.72)',
    onyxFrame: '#101b19',
    onyxWell: '#09100f',
    onyxRaised: '#182825',
    onyxSelected: '#1d332e',
    onyxKey: '#1a2c28',
    codeBlockBg: '#0d1715',
    homeGlow: 'radial-gradient(ellipse 68% 42% at 50% 0%, rgba(45, 212, 191, 0.14), transparent 72%)',
    composerBg: '#121f1c',
    composerBorder: 'rgba(94, 234, 212, 0.16)',
    composerFocusBorder: 'rgba(45, 212, 191, 0.56)',
    scrollThumb: 'rgba(94, 234, 212, 0.22)',
    scrollThumbHover: 'rgba(94, 234, 212, 0.40)'
  },
  aurora: {
    isDark: true,
    background: '#090d1b',
    foreground: '#edf2ff',
    secondary: '#1a2546',
    secondaryFg: '#dce6ff',
    muted: '#182240',
    mutedFg: '#96a8cf',
    placeholder: '#63769f',
    sidebar: '#0c1224',
    sidebarSecondary: '#15203b',
    sidebarMuted: '#15203b',
    content: '#090d1b',
    card: '#111930',
    cardBorder: 'rgba(125, 211, 252, 0.14)',
    border: 'rgba(139, 92, 246, 0.16)',
    shell: '#0b1020',
    glass: '#111930',
    glassBorder: 'rgba(125, 211, 252, 0.18)',
    glassHighlight: 'rgba(167, 139, 250, 0.08)',
    scrim: 'rgba(5, 8, 20, 0.74)',
    onyxFrame: '#10182e',
    onyxWell: '#080c19',
    onyxRaised: '#182342',
    onyxSelected: '#202e56',
    onyxKey: '#1b2749',
    codeBlockBg: '#0d1428',
    homeGlow:
      'radial-gradient(ellipse 55% 44% at 32% 0%, rgba(56, 189, 248, 0.16), transparent 68%), radial-gradient(ellipse 55% 44% at 72% 0%, rgba(167, 139, 250, 0.16), transparent 68%)',
    composerBg: '#121b35',
    composerBorder: 'rgba(125, 211, 252, 0.20)',
    composerFocusBorder: 'rgba(56, 189, 248, 0.62)',
    scrollThumb: 'rgba(125, 211, 252, 0.25)',
    scrollThumbHover: 'rgba(167, 139, 250, 0.44)'
  },
  crystal: {
    isDark: false,
    background: '#f5f8fc',
    foreground: '#0f172a',
    secondary: '#ebf1f8',
    secondaryFg: '#1e293b',
    muted: '#e4ecf6',
    mutedFg: '#475569',
    placeholder: '#94a3b8',
    sidebar: '#eef3f9',
    sidebarSecondary: '#e4ecf6',
    sidebarMuted: '#e6edf6',
    content: '#f5f8fc',
    card: '#ffffff',
    cardBorder: 'rgba(15, 23, 42, 0.09)',
    border: 'rgba(15, 23, 42, 0.09)',
    shell: '#eff4fa',
    glass: '#ffffff',
    glassBorder: 'rgba(15, 23, 42, 0.10)',
    glassHighlight: 'rgba(255, 255, 255, 0.72)',
    scrim: 'rgba(15, 23, 42, 0.24)',
    onyxFrame: '#edf2f8',
    onyxWell: '#e4ebf4',
    onyxRaised: '#ffffff',
    onyxSelected: '#dbeafe',
    onyxKey: '#e9eff7',
    codeBlockBg: '#eff4fa',
    homeGlow: 'radial-gradient(ellipse 68% 40% at 50% 0%, rgba(56, 189, 248, 0.14), transparent 72%)',
    composerBg: '#ffffff',
    composerBorder: 'rgba(15, 23, 42, 0.12)',
    composerFocusBorder: 'rgba(14, 165, 233, 0.54)',
    scrollThumb: 'rgba(100, 116, 139, 0.26)',
    scrollThumbHover: 'rgba(100, 116, 139, 0.46)'
  },
  paper: {
    isDark: false,
    background: '#faf7f0',
    foreground: '#23201c',
    secondary: '#f2ece0',
    secondaryFg: '#3a342c',
    muted: '#ebe3d3',
    mutedFg: '#665e52',
    placeholder: '#968d7f',
    sidebar: '#f4efe4',
    sidebarSecondary: '#ebe4d5',
    sidebarMuted: '#ede6d8',
    content: '#faf7f0',
    card: '#fffdf8',
    cardBorder: 'rgba(65, 53, 36, 0.11)',
    border: 'rgba(65, 53, 36, 0.11)',
    shell: '#f5f0e5',
    glass: '#fffdf8',
    glassBorder: 'rgba(65, 53, 36, 0.12)',
    glassHighlight: 'rgba(255, 255, 255, 0.78)',
    scrim: 'rgba(35, 32, 28, 0.22)',
    onyxFrame: '#f2ece0',
    onyxWell: '#e8e0cf',
    onyxRaised: '#fffdf8',
    onyxSelected: '#e2efe9',
    onyxKey: '#ece5d6',
    codeBlockBg: '#f3ede0',
    homeGlow: 'radial-gradient(ellipse 68% 40% at 50% 0%, rgba(188, 82, 21, 0.10), transparent 72%)',
    composerBg: '#fffdf8',
    composerBorder: 'rgba(65, 53, 36, 0.14)',
    composerFocusBorder: 'rgba(36, 131, 123, 0.56)',
    scrollThumb: 'rgba(110, 100, 84, 0.28)',
    scrollThumbHover: 'rgba(110, 100, 84, 0.48)'
  },
  latte: {
    isDark: false,
    background: '#eff1f5',
    foreground: '#4c4f69',
    secondary: '#e6e9ef',
    secondaryFg: '#4c4f69',
    muted: '#dce0e8',
    mutedFg: '#6c6f85',
    placeholder: '#8c8fa1',
    sidebar: '#e6e9ef',
    sidebarSecondary: '#dce0e8',
    sidebarMuted: '#dfe3ec',
    content: '#eff1f5',
    card: '#fafbfd',
    cardBorder: 'rgba(76, 79, 105, 0.12)',
    border: 'rgba(76, 79, 105, 0.12)',
    shell: '#e8ebf1',
    glass: '#fafbfd',
    glassBorder: 'rgba(76, 79, 105, 0.13)',
    glassHighlight: 'rgba(255, 255, 255, 0.75)',
    scrim: 'rgba(76, 79, 105, 0.24)',
    onyxFrame: '#e6e9ef',
    onyxWell: '#dce0e8',
    onyxRaised: '#fafbfd',
    onyxSelected: '#dbe6ff',
    onyxKey: '#e2e6ee',
    codeBlockBg: '#e8ebf1',
    homeGlow:
      'radial-gradient(ellipse 56% 38% at 32% 0%, rgba(30, 102, 245, 0.11), transparent 70%), radial-gradient(ellipse 56% 38% at 72% 0%, rgba(136, 57, 239, 0.10), transparent 70%)',
    composerBg: '#fafbfd',
    composerBorder: 'rgba(76, 79, 105, 0.15)',
    composerFocusBorder: 'rgba(30, 102, 245, 0.54)',
    scrollThumb: 'rgba(108, 111, 133, 0.28)',
    scrollThumbHover: 'rgba(108, 111, 133, 0.48)'
  },
  dawn: {
    isDark: false,
    background: '#faf4ed',
    foreground: '#464164',
    secondary: '#f2e9e1',
    secondaryFg: '#575279',
    muted: '#eae0d7',
    mutedFg: '#6e6987',
    placeholder: '#9893a5',
    sidebar: '#f4ede8',
    sidebarSecondary: '#ebe2da',
    sidebarMuted: '#ede4dc',
    content: '#faf4ed',
    card: '#fffaf3',
    cardBorder: 'rgba(87, 82, 121, 0.12)',
    border: 'rgba(87, 82, 121, 0.12)',
    shell: '#f5eee6',
    glass: '#fffaf3',
    glassBorder: 'rgba(87, 82, 121, 0.13)',
    glassHighlight: 'rgba(255, 255, 255, 0.78)',
    scrim: 'rgba(70, 65, 100, 0.22)',
    onyxFrame: '#f2e9e1',
    onyxWell: '#e8ded5',
    onyxRaised: '#fffaf3',
    onyxSelected: '#f3dfe6',
    onyxKey: '#ede3da',
    codeBlockBg: '#f3ebe2',
    homeGlow:
      'radial-gradient(ellipse 62% 38% at 40% 0%, rgba(180, 99, 122, 0.12), transparent 70%), radial-gradient(ellipse 52% 34% at 74% 4%, rgba(144, 122, 169, 0.10), transparent 70%)',
    composerBg: '#fffaf3',
    composerBorder: 'rgba(87, 82, 121, 0.14)',
    composerFocusBorder: 'rgba(180, 99, 122, 0.54)',
    scrollThumb: 'rgba(121, 117, 147, 0.28)',
    scrollThumbHover: 'rgba(121, 117, 147, 0.48)'
  },
  sage: {
    isDark: false,
    background: '#f2f6ee',
    foreground: '#27372d',
    secondary: '#e7efe1',
    secondaryFg: '#314438',
    muted: '#dce7d4',
    mutedFg: '#53675b',
    placeholder: '#829689',
    sidebar: '#ebf2e5',
    sidebarSecondary: '#e1ebd9',
    sidebarMuted: '#e3ecd9',
    content: '#f2f6ee',
    card: '#fafdf7',
    cardBorder: 'rgba(39, 55, 45, 0.11)',
    border: 'rgba(39, 55, 45, 0.11)',
    shell: '#ecf3e6',
    glass: '#fafdf7',
    glassBorder: 'rgba(39, 55, 45, 0.12)',
    glassHighlight: 'rgba(255, 255, 255, 0.78)',
    scrim: 'rgba(39, 55, 45, 0.22)',
    onyxFrame: '#e7efe1',
    onyxWell: '#dce6d4',
    onyxRaised: '#fafdf7',
    onyxSelected: '#d6ecdf',
    onyxKey: '#e2ebdb',
    codeBlockBg: '#e9f0e2',
    homeGlow: 'radial-gradient(ellipse 68% 40% at 50% 0%, rgba(45, 134, 89, 0.12), transparent 72%)',
    composerBg: '#fafdf7',
    composerBorder: 'rgba(39, 55, 45, 0.14)',
    composerFocusBorder: 'rgba(45, 134, 89, 0.54)',
    scrollThumb: 'rgba(83, 103, 91, 0.28)',
    scrollThumbHover: 'rgba(83, 103, 91, 0.48)'
  },
  nord: {
    isDark: true,
    background: '#242933',
    foreground: '#eceff4',
    secondary: '#394152',
    secondaryFg: '#e5e9f0',
    muted: '#3b4252',
    mutedFg: '#aeb9cc',
    placeholder: '#7b88a1',
    sidebar: '#282e39',
    sidebarSecondary: '#323946',
    sidebarMuted: '#343b49',
    content: '#242933',
    card: '#2e3440',
    cardBorder: 'rgba(216, 222, 233, 0.11)',
    border: 'rgba(216, 222, 233, 0.12)',
    shell: '#262c36',
    glass: '#2e3440',
    glassBorder: 'rgba(216, 222, 233, 0.15)',
    glassHighlight: 'rgba(236, 239, 244, 0.06)',
    scrim: 'rgba(20, 24, 31, 0.70)',
    onyxFrame: '#2b313c',
    onyxWell: '#20252e',
    onyxRaised: '#3b4252',
    onyxSelected: '#434c5e',
    onyxKey: '#384050',
    codeBlockBg: '#272d38',
    homeGlow: 'radial-gradient(ellipse 66% 42% at 50% 0%, rgba(136, 192, 208, 0.15), transparent 72%)',
    composerBg: '#2e3440',
    composerBorder: 'rgba(216, 222, 233, 0.16)',
    composerFocusBorder: 'rgba(136, 192, 208, 0.58)',
    scrollThumb: 'rgba(216, 222, 233, 0.24)',
    scrollThumbHover: 'rgba(216, 222, 233, 0.42)'
  },
  'github-light': {
    isDark: false,
    flat: true,
    background: '#f6f8fa',
    foreground: '#1f2328',
    secondary: '#eef2f6',
    secondaryFg: '#1f2328',
    muted: '#e4eaf1',
    mutedFg: '#59636e',
    placeholder: '#6e7781',
    sidebar: '#f0f3f6',
    sidebarSecondary: '#e6ebf1',
    sidebarMuted: '#e9eef4',
    content: '#f6f8fa',
    card: '#ffffff',
    cardBorder: 'rgba(31, 35, 40, 0.14)',
    border: 'rgba(31, 35, 40, 0.14)',
    shell: '#f0f3f6',
    glass: '#ffffff',
    glassBorder: 'rgba(31, 35, 40, 0.15)',
    glassHighlight: 'transparent',
    scrim: 'rgba(31, 35, 40, 0.24)',
    onyxFrame: '#eef2f6',
    onyxWell: '#e4eaf1',
    onyxRaised: '#ffffff',
    onyxSelected: '#ddf4ff',
    onyxKey: '#e8edf3',
    codeBlockBg: '#f3f6f9',
    homeGlow: 'none',
    composerBg: '#ffffff',
    composerBorder: 'rgba(31, 35, 40, 0.16)',
    composerFocusBorder: 'rgba(9, 105, 218, 0.65)',
    scrollThumb: 'rgba(89, 99, 110, 0.26)',
    scrollThumbHover: 'rgba(89, 99, 110, 0.44)'
  },
  snow: {
    isDark: false,
    flat: true,
    background: '#eceff4',
    foreground: '#2e3440',
    secondary: '#e5e9f0',
    secondaryFg: '#2e3440',
    muted: '#d8dee9',
    mutedFg: '#4c566a',
    placeholder: '#6c778c',
    sidebar: '#eaedf3',
    sidebarSecondary: '#dfe5ee',
    sidebarMuted: '#e2e7f0',
    content: '#eceff4',
    card: '#f8fafc',
    cardBorder: 'rgba(46, 52, 64, 0.14)',
    border: 'rgba(46, 52, 64, 0.14)',
    shell: '#eaedf3',
    glass: '#f8fafc',
    glassBorder: 'rgba(46, 52, 64, 0.15)',
    glassHighlight: 'transparent',
    scrim: 'rgba(46, 52, 64, 0.24)',
    onyxFrame: '#e5e9f0',
    onyxWell: '#d8dee9',
    onyxRaised: '#f8fafc',
    onyxSelected: '#d4e2f0',
    onyxKey: '#dfe5ee',
    codeBlockBg: '#e5e9f0',
    homeGlow: 'none',
    composerBg: '#f8fafc',
    composerBorder: 'rgba(46, 52, 64, 0.16)',
    composerFocusBorder: 'rgba(67, 101, 140, 0.64)',
    scrollThumb: 'rgba(76, 86, 106, 0.26)',
    scrollThumbHover: 'rgba(76, 86, 106, 0.44)'
  },
  'solarized-light': {
    isDark: false,
    flat: true,
    background: '#fdf6e3',
    foreground: '#2f454c',
    secondary: '#f3ecd9',
    secondaryFg: '#2f454c',
    muted: '#e8e0c9',
    mutedFg: '#52676f',
    placeholder: '#73888f',
    sidebar: '#f3ecd9',
    sidebarSecondary: '#e8e0c9',
    sidebarMuted: '#ece5d1',
    content: '#fdf6e3',
    card: '#fffcf2',
    cardBorder: 'rgba(47, 69, 76, 0.15)',
    border: 'rgba(47, 69, 76, 0.15)',
    shell: '#f3ecd9',
    glass: '#fffcf2',
    glassBorder: 'rgba(47, 69, 76, 0.16)',
    glassHighlight: 'transparent',
    scrim: 'rgba(47, 69, 76, 0.22)',
    onyxFrame: '#f3ecd9',
    onyxWell: '#e8e0c9',
    onyxRaised: '#fffcf2',
    onyxSelected: '#dbeaf0',
    onyxKey: '#ece5d1',
    codeBlockBg: '#f3ecd9',
    homeGlow: 'none',
    composerBg: '#fffcf2',
    composerBorder: 'rgba(47, 69, 76, 0.18)',
    composerFocusBorder: 'rgba(22, 104, 158, 0.62)',
    scrollThumb: 'rgba(82, 103, 111, 0.26)',
    scrollThumbHover: 'rgba(82, 103, 111, 0.46)'
  },
  'stone-light': {
    isDark: false,
    flat: true,
    background: '#f5f4f0',
    foreground: '#262421',
    secondary: '#eceae4',
    secondaryFg: '#262421',
    muted: '#e2dfd7',
    mutedFg: '#5f5a53',
    placeholder: '#7c766e',
    sidebar: '#efede7',
    sidebarSecondary: '#e6e3db',
    sidebarMuted: '#e9e6df',
    content: '#f5f4f0',
    card: '#ffffff',
    cardBorder: 'rgba(38, 36, 33, 0.13)',
    border: 'rgba(38, 36, 33, 0.13)',
    shell: '#efede7',
    glass: '#ffffff',
    glassBorder: 'rgba(38, 36, 33, 0.14)',
    glassHighlight: 'transparent',
    scrim: 'rgba(38, 36, 33, 0.22)',
    onyxFrame: '#eceae4',
    onyxWell: '#e2dfd7',
    onyxRaised: '#ffffff',
    onyxSelected: '#f2e3dc',
    onyxKey: '#e7e4dc',
    codeBlockBg: '#f0eee8',
    homeGlow: 'none',
    composerBg: '#ffffff',
    composerBorder: 'rgba(38, 36, 33, 0.16)',
    composerFocusBorder: 'rgba(179, 74, 39, 0.60)',
    scrollThumb: 'rgba(95, 90, 83, 0.26)',
    scrollThumbHover: 'rgba(95, 90, 83, 0.45)'
  },
  'mono-light': {
    isDark: false,
    flat: true,
    background: '#fafafa',
    foreground: '#09090b',
    secondary: '#f4f4f5',
    secondaryFg: '#18181b',
    muted: '#e4e4e7',
    mutedFg: '#52525b',
    placeholder: '#71717a',
    sidebar: '#f4f4f5',
    sidebarSecondary: '#e4e4e7',
    sidebarMuted: '#ececef',
    content: '#fafafa',
    card: '#ffffff',
    cardBorder: 'rgba(24, 24, 27, 0.12)',
    border: 'rgba(24, 24, 27, 0.12)',
    shell: '#f4f4f5',
    glass: '#ffffff',
    glassBorder: 'rgba(24, 24, 27, 0.14)',
    glassHighlight: 'transparent',
    scrim: 'rgba(9, 9, 11, 0.24)',
    onyxFrame: '#f4f4f5',
    onyxWell: '#e4e4e7',
    onyxRaised: '#ffffff',
    onyxSelected: '#e4e4e7',
    onyxKey: '#ececef',
    codeBlockBg: '#f4f4f5',
    homeGlow: 'none',
    composerBg: '#ffffff',
    composerBorder: 'rgba(24, 24, 27, 0.16)',
    composerFocusBorder: 'rgba(24, 24, 27, 0.56)',
    scrollThumb: 'rgba(82, 82, 91, 0.25)',
    scrollThumbHover: 'rgba(82, 82, 91, 0.45)'
  },
  mocha: {
    isDark: true,
    background: '#181825',
    foreground: '#cdd6f4',
    secondary: '#2b2c40',
    secondaryFg: '#cdd6f4',
    muted: '#313244',
    mutedFg: '#a6adc8',
    placeholder: '#7f849c',
    sidebar: '#181825',
    sidebarSecondary: '#242436',
    sidebarMuted: '#252538',
    content: '#181825',
    card: '#1e1e2e',
    cardBorder: 'rgba(205, 214, 244, 0.11)',
    border: 'rgba(205, 214, 244, 0.12)',
    shell: '#161622',
    glass: '#1e1e2e',
    glassBorder: 'rgba(205, 214, 244, 0.15)',
    glassHighlight: 'rgba(205, 214, 244, 0.05)',
    scrim: 'rgba(11, 11, 18, 0.68)',
    onyxFrame: '#1e1e2e',
    onyxWell: '#11111b',
    onyxRaised: '#313244',
    onyxSelected: '#3b3c52',
    onyxKey: '#2b2c3e',
    codeBlockBg: '#181825',
    homeGlow: 'radial-gradient(ellipse 62% 38% at 50% 0%, rgba(203, 166, 247, 0.11), transparent 72%)',
    composerBg: '#1e1e2e',
    composerBorder: 'rgba(205, 214, 244, 0.15)',
    composerFocusBorder: 'rgba(203, 166, 247, 0.56)',
    scrollThumb: 'rgba(166, 173, 200, 0.24)',
    scrollThumbHover: 'rgba(166, 173, 200, 0.42)'
  },
  'rose-pine': {
    isDark: true,
    background: '#191724',
    foreground: '#e0def4',
    secondary: '#2c2940',
    secondaryFg: '#e0def4',
    muted: '#26233a',
    mutedFg: '#9e9ab8',
    placeholder: '#74708f',
    sidebar: '#191724',
    sidebarSecondary: '#232034',
    sidebarMuted: '#26233a',
    content: '#191724',
    card: '#1f1d2e',
    cardBorder: 'rgba(224, 222, 244, 0.11)',
    border: 'rgba(224, 222, 244, 0.12)',
    shell: '#161420',
    glass: '#1f1d2e',
    glassBorder: 'rgba(224, 222, 244, 0.14)',
    glassHighlight: 'rgba(235, 188, 186, 0.05)',
    scrim: 'rgba(13, 11, 20, 0.68)',
    onyxFrame: '#1f1d2e',
    onyxWell: '#14121e',
    onyxRaised: '#2a273f',
    onyxSelected: '#393552',
    onyxKey: '#26233a',
    codeBlockBg: '#191724',
    homeGlow: 'radial-gradient(ellipse 62% 38% at 50% 0%, rgba(235, 188, 186, 0.10), transparent 72%)',
    composerBg: '#1f1d2e',
    composerBorder: 'rgba(224, 222, 244, 0.15)',
    composerFocusBorder: 'rgba(235, 188, 186, 0.54)',
    scrollThumb: 'rgba(158, 154, 184, 0.24)',
    scrollThumbHover: 'rgba(158, 154, 184, 0.42)'
  },
  tokyo: {
    isDark: true,
    background: '#16161e',
    foreground: '#c0caf5',
    secondary: '#262a3e',
    secondaryFg: '#c0caf5',
    muted: '#24283b',
    mutedFg: '#9aa5ce',
    placeholder: '#69739c',
    sidebar: '#16161e',
    sidebarSecondary: '#1f2335',
    sidebarMuted: '#222536',
    content: '#16161e',
    card: '#1a1b26',
    cardBorder: 'rgba(192, 202, 245, 0.11)',
    border: 'rgba(192, 202, 245, 0.12)',
    shell: '#14141c',
    glass: '#1a1b26',
    glassBorder: 'rgba(192, 202, 245, 0.15)',
    glassHighlight: 'rgba(122, 162, 247, 0.05)',
    scrim: 'rgba(10, 11, 18, 0.70)',
    onyxFrame: '#1a1b26',
    onyxWell: '#13141c',
    onyxRaised: '#292e42',
    onyxSelected: '#333952',
    onyxKey: '#24283b',
    codeBlockBg: '#16161e',
    homeGlow: 'radial-gradient(ellipse 62% 38% at 50% 0%, rgba(122, 162, 247, 0.11), transparent 72%)',
    composerBg: '#1a1b26',
    composerBorder: 'rgba(192, 202, 245, 0.15)',
    composerFocusBorder: 'rgba(122, 162, 247, 0.56)',
    scrollThumb: 'rgba(154, 165, 206, 0.24)',
    scrollThumbHover: 'rgba(154, 165, 206, 0.42)'
  },
  'one-dark': {
    isDark: true,
    flat: true,
    background: '#21252b',
    foreground: '#dce1ea',
    secondary: '#333945',
    secondaryFg: '#dce1ea',
    muted: '#2f343f',
    mutedFg: '#9da5b4',
    placeholder: '#737b8a',
    sidebar: '#21252b',
    sidebarSecondary: '#2c313a',
    sidebarMuted: '#2d323b',
    content: '#21252b',
    card: '#282c34',
    cardBorder: 'rgba(220, 225, 234, 0.11)',
    border: 'rgba(220, 225, 234, 0.12)',
    shell: '#1e2227',
    glass: '#282c34',
    glassBorder: 'rgba(220, 225, 234, 0.14)',
    glassHighlight: 'transparent',
    scrim: 'rgba(18, 21, 26, 0.68)',
    onyxFrame: '#262a32',
    onyxWell: '#1b1f25',
    onyxRaised: '#323844',
    onyxSelected: '#3b4252',
    onyxKey: '#2f343f',
    codeBlockBg: '#21252b',
    homeGlow: 'none',
    composerBg: '#282c34',
    composerBorder: 'rgba(220, 225, 234, 0.15)',
    composerFocusBorder: 'rgba(97, 175, 239, 0.60)',
    scrollThumb: 'rgba(157, 165, 180, 0.24)',
    scrollThumbHover: 'rgba(157, 165, 180, 0.42)'
  },
  'github-dark': {
    isDark: true,
    flat: true,
    background: '#0d1117',
    foreground: '#e6edf3',
    secondary: '#212832',
    secondaryFg: '#e6edf3',
    muted: '#1c2128',
    mutedFg: '#8d96a0',
    placeholder: '#656d76',
    sidebar: '#0d1117',
    sidebarSecondary: '#161b22',
    sidebarMuted: '#1a1f27',
    content: '#0d1117',
    card: '#161b22',
    cardBorder: 'rgba(240, 246, 252, 0.12)',
    border: 'rgba(240, 246, 252, 0.12)',
    shell: '#090c10',
    glass: '#161b22',
    glassBorder: 'rgba(240, 246, 252, 0.14)',
    glassHighlight: 'transparent',
    scrim: 'rgba(4, 7, 11, 0.72)',
    onyxFrame: '#161b22',
    onyxWell: '#090c10',
    onyxRaised: '#21262d',
    onyxSelected: '#1f334d',
    onyxKey: '#21262d',
    codeBlockBg: '#161b22',
    homeGlow: 'none',
    composerBg: '#161b22',
    composerBorder: 'rgba(240, 246, 252, 0.15)',
    composerFocusBorder: 'rgba(88, 166, 255, 0.62)',
    scrollThumb: 'rgba(141, 150, 160, 0.24)',
    scrollThumbHover: 'rgba(141, 150, 160, 0.42)'
  },
  'mono-dark': {
    isDark: true,
    flat: true,
    background: '#09090b',
    foreground: '#fafafa',
    secondary: '#1d1d22',
    secondaryFg: '#f4f4f5',
    muted: '#18181b',
    mutedFg: '#a1a1aa',
    placeholder: '#71717a',
    sidebar: '#09090b',
    sidebarSecondary: '#141417',
    sidebarMuted: '#18181b',
    content: '#09090b',
    card: '#111113',
    cardBorder: 'rgba(255, 255, 255, 0.11)',
    border: 'rgba(255, 255, 255, 0.11)',
    shell: '#070709',
    glass: '#111113',
    glassBorder: 'rgba(255, 255, 255, 0.13)',
    glassHighlight: 'transparent',
    scrim: 'rgba(0, 0, 0, 0.74)',
    onyxFrame: '#111113',
    onyxWell: '#070709',
    onyxRaised: '#1e1e22',
    onyxSelected: '#27272a',
    onyxKey: '#1c1c20',
    codeBlockBg: '#111113',
    homeGlow: 'none',
    composerBg: '#111113',
    composerBorder: 'rgba(255, 255, 255, 0.14)',
    composerFocusBorder: 'rgba(212, 212, 216, 0.56)',
    scrollThumb: 'rgba(161, 161, 170, 0.24)',
    scrollThumbHover: 'rgba(161, 161, 170, 0.42)'
  },
  // 以下三套配色致敬 OrangeOrcaDraws/gemini-chan-theme（MIT 配置部分，不含 CC BY-NC-SA 4.0 角色原画）
  'gemini-helium': {
    isDark: false,
    background: '#c4cddb',
    foreground: '#262d40',
    secondary: '#b8c4d6',
    secondaryFg: '#262d40',
    muted: '#bcc6d6',
    mutedFg: '#3b465e',
    placeholder: '#55617a',
    sidebar: '#c6cfdd',
    sidebarSecondary: '#b8c4d6',
    sidebarMuted: '#bcc6d6',
    content: '#c4cddb',
    card: '#d8dfe9',
    cardBorder: 'rgba(53, 95, 168, 0.31)',
    border: 'rgba(53, 95, 168, 0.23)',
    shell: '#cdd5e2',
    glass: '#d8dfe9',
    glassBorder: 'rgba(53, 95, 168, 0.30)',
    glassHighlight: 'rgba(255, 255, 255, 0.45)',
    scrim: 'rgba(38, 45, 64, 0.28)',
    onyxFrame: '#c6cfdd',
    onyxWell: '#b8c4d6',
    onyxRaised: '#dee4ee',
    onyxSelected: '#adc1de',
    onyxKey: '#bcc6d6',
    codeBlockBg: '#bcc6d6',
    homeGlow: 'radial-gradient(ellipse 62% 38% at 50% 0%, rgba(122, 140, 168, 0.28), transparent 72%)',
    composerBg: '#d8dfe9',
    composerBorder: 'rgba(53, 95, 168, 0.32)',
    composerFocusBorder: 'rgba(59, 113, 220, 0.65)',
    scrollThumb: 'rgba(59, 70, 94, 0.28)',
    scrollThumbHover: 'rgba(59, 70, 94, 0.48)'
  },
  'gemini-carbon': {
    isDark: true,
    background: '#1b1c20',
    foreground: '#c6c8ce',
    secondary: '#2b2f3b',
    secondaryFg: '#d4d7df',
    muted: '#242730',
    mutedFg: '#9fa5b4',
    placeholder: '#707687',
    sidebar: '#1c1d22',
    sidebarSecondary: '#252730',
    sidebarMuted: '#24262f',
    content: '#1b1c20',
    card: '#212329',
    cardBorder: 'rgba(226, 192, 125, 0.15)',
    border: 'rgba(200, 208, 224, 0.10)',
    shell: '#191a1f',
    glass: '#212329',
    glassBorder: 'rgba(226, 192, 125, 0.20)',
    glassHighlight: 'rgba(226, 192, 125, 0.06)',
    scrim: 'rgba(11, 12, 16, 0.72)',
    onyxFrame: '#1f2127',
    onyxWell: '#141519',
    onyxRaised: '#2a2d36',
    onyxSelected: '#313749',
    onyxKey: '#262830',
    codeBlockBg: '#191a1f',
    homeGlow:
      'radial-gradient(ellipse 62% 38% at 50% 0%, rgba(226, 192, 125, 0.10), rgba(61, 108, 212, 0.08) 54%, transparent 76%)',
    composerBg: '#212329',
    composerBorder: 'rgba(226, 192, 125, 0.18)',
    composerFocusBorder: 'rgba(61, 108, 212, 0.62)',
    scrollThumb: 'rgba(159, 165, 180, 0.24)',
    scrollThumbHover: 'rgba(159, 165, 180, 0.42)'
  },
  'gemini-neon': {
    isDark: true,
    background: '#1a1c25',
    foreground: '#c6c8d2',
    secondary: '#2c3044',
    secondaryFg: '#d6d8e4',
    muted: '#252838',
    mutedFg: '#a1a4bc',
    placeholder: '#727591',
    sidebar: '#1b1d27',
    sidebarSecondary: '#252838',
    sidebarMuted: '#242736',
    content: '#1a1c25',
    card: '#202330',
    cardBorder: 'rgba(235, 124, 142, 0.17)',
    border: 'rgba(184, 156, 245, 0.11)',
    shell: '#181a23',
    glass: '#202330',
    glassBorder: 'rgba(235, 124, 142, 0.22)',
    glassHighlight: 'rgba(184, 156, 245, 0.06)',
    scrim: 'rgba(11, 12, 20, 0.72)',
    onyxFrame: '#1e212e',
    onyxWell: '#14161f',
    onyxRaised: '#2a2e3f',
    onyxSelected: '#3a2d44',
    onyxKey: '#262938',
    codeBlockBg: '#181a23',
    homeGlow:
      'radial-gradient(ellipse 62% 38% at 50% 0%, rgba(235, 124, 142, 0.11), rgba(184, 156, 245, 0.08) 54%, transparent 76%)',
    composerBg: '#202330',
    composerBorder: 'rgba(235, 124, 142, 0.20)',
    composerFocusBorder: 'rgba(235, 124, 142, 0.60)',
    scrollThumb: 'rgba(161, 164, 188, 0.24)',
    scrollThumbHover: 'rgba(161, 164, 188, 0.42)'
  }
};

/** 返回 100% 不透明实色弹框底色（完全遮挡背后内容，绝不透底） */
export function resolveOpaquePopupBg(themeMode: PrismThemeMode, isDark: boolean): string {
  if (themeMode !== 'host') {
    const pal = HOST_THEMES[themeMode];
    if (pal?.glass) return pal.glass;
  }
  return isDark ? '#11131a' : '#ffffff';
}

/** Layer 2 悬浮面板与侧栏覆盖层的统一实底语义色板。 */
export interface Layer2SurfacePalette {
  isDark: boolean;
  sidebarBg: string;
  panelBg: string;
  surfaceRaised: string;
  surfaceSelected: string;
  surfaceWell: string;
  border: string;
  borderStrong: string;
  scrim: string;
  shadow: string;
  text: string;
  muted: string;
  accent: string;
  accentFg: string;
  accentSoft: string;
  ok: string;
  warn: string;
  danger: string;
}

type Layer2AccentPalette = Pick<Layer2SurfacePalette, 'accent' | 'accentFg' | 'accentSoft'>;

// 强调色分别适配深浅实底，避免沿用装饰色时降低文字对比度。
const LAYER2_DARK_ACCENTS: Record<PrismAccentPreset, Layer2AccentPalette> = {
  prism: { accent: '#2dd4bf', accentFg: '#04131c', accentSoft: 'rgba(45, 212, 191, 0.15)' },
  iris: { accent: '#a78bfa', accentFg: '#0d061f', accentSoft: 'rgba(167, 139, 250, 0.16)' },
  amber: { accent: '#fbbf24', accentFg: '#1c1404', accentSoft: 'rgba(251, 191, 36, 0.16)' },
  cobalt: { accent: '#60a5fa', accentFg: '#041326', accentSoft: 'rgba(96, 165, 250, 0.16)' },
  mono: { accent: '#d4dce8', accentFg: '#0c0e14', accentSoft: 'rgba(212, 220, 232, 0.14)' },
  model: { accent: '#2dd4bf', accentFg: '#04131c', accentSoft: 'rgba(45, 212, 191, 0.15)' }
};

// 中灰抬升底色较亮的暗色主题（北欧、摩卡、玫瑰月夜、东京夜色、原子暗夜、双子碳墨/霓虹），提亮紫/蓝强调色与状态色确保 >= 4.5:1。
const LAYER2_MID_DARK_THEMES = new Set<Exclude<PrismThemeMode, 'host'>>([
  'nord',
  'mocha',
  'rose-pine',
  'tokyo',
  'one-dark',
  'gemini-carbon',
  'gemini-neon'
]);

const LAYER2_NORD_ACCENTS: Record<PrismAccentPreset, Layer2AccentPalette> = {
  ...LAYER2_DARK_ACCENTS,
  iris: { accent: '#b8a0ff', accentFg: '#0d061f', accentSoft: 'rgba(184, 160, 255, 0.16)' },
  cobalt: { accent: '#7bb8ff', accentFg: '#041326', accentSoft: 'rgba(123, 184, 255, 0.16)' }
};

// 低眩光柔雾浅底主题（如双子氦雾 #c4cddb），加深强调色与状态色确保在侧栏/抬升底上 >= 4.5:1。
const LAYER2_SOFT_LIGHT_THEMES = new Set<Exclude<PrismThemeMode, 'host'>>(['gemini-helium']);

const LAYER2_SOFT_LIGHT_ACCENTS: Record<PrismAccentPreset, Layer2AccentPalette> = {
  prism: { accent: '#0a5a54', accentFg: '#ffffff', accentSoft: 'rgba(10, 90, 84, 0.13)' },
  iris: { accent: '#5b21b6', accentFg: '#ffffff', accentSoft: 'rgba(91, 33, 182, 0.13)' },
  amber: { accent: '#7c3904', accentFg: '#ffffff', accentSoft: 'rgba(124, 57, 4, 0.14)' },
  cobalt: { accent: '#1d49ad', accentFg: '#ffffff', accentSoft: 'rgba(29, 73, 173, 0.13)' },
  mono: { accent: '#1f2430', accentFg: '#ffffff', accentSoft: 'rgba(31, 36, 48, 0.12)' },
  model: { accent: '#0a5a54', accentFg: '#ffffff', accentSoft: 'rgba(10, 90, 84, 0.13)' }
};

const LAYER2_LIGHT_ACCENTS: Record<PrismAccentPreset, Layer2AccentPalette> = {
  prism: { accent: '#0f766e', accentFg: '#ffffff', accentSoft: 'rgba(15, 118, 110, 0.11)' },
  iris: { accent: '#6d28d9', accentFg: '#ffffff', accentSoft: 'rgba(109, 40, 217, 0.11)' },
  amber: { accent: '#9a4a06', accentFg: '#ffffff', accentSoft: 'rgba(154, 74, 6, 0.12)' },
  cobalt: { accent: '#1d4ed8', accentFg: '#ffffff', accentSoft: 'rgba(29, 78, 216, 0.11)' },
  mono: { accent: '#27272e', accentFg: '#ffffff', accentSoft: 'rgba(39, 39, 46, 0.10)' },
  model: { accent: '#0f766e', accentFg: '#ffffff', accentSoft: 'rgba(15, 118, 110, 0.11)' }
};

type Layer2ThemeDetails = Layer2AccentPalette & Pick<Layer2SurfacePalette, 'border' | 'borderStrong' | 'scrim' | 'shadow' | 'muted'>;

// 仅补充悬浮层的描边、柔和阴影与可读前景，实底颜色始终复用宿主主题。
const LAYER2_THEME_DETAILS: Record<Exclude<PrismThemeMode, 'host'>, Layer2ThemeDetails> = {
  obsidian: {
    ...LAYER2_DARK_ACCENTS.prism,
    border: 'rgba(148, 163, 184, 0.16)',
    borderStrong: 'rgba(148, 163, 184, 0.24)',
    scrim: 'rgba(4, 6, 10, 0.58)',
    shadow: '0 24px 64px rgba(2, 4, 10, 0.46), 0 8px 24px rgba(2, 4, 10, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.04)',
    muted: '#96a0b5'
  },
  pine: {
    ...LAYER2_DARK_ACCENTS.prism,
    accentFg: '#041714',
    border: 'rgba(94, 234, 212, 0.14)',
    borderStrong: 'rgba(94, 234, 212, 0.22)',
    scrim: 'rgba(4, 11, 10, 0.58)',
    shadow: '0 24px 64px rgba(2, 12, 9, 0.46), 0 8px 24px rgba(2, 12, 9, 0.28), inset 0 1px 0 rgba(94, 234, 212, 0.04)',
    muted: '#8ba89f'
  },
  aurora: {
    accent: '#38bdf8',
    accentFg: '#04131c',
    accentSoft: 'rgba(56, 189, 248, 0.15)',
    border: 'rgba(125, 211, 252, 0.16)',
    borderStrong: 'rgba(125, 211, 252, 0.24)',
    scrim: 'rgba(5, 8, 20, 0.58)',
    shadow: '0 24px 64px rgba(3, 7, 24, 0.48), 0 8px 24px rgba(5, 12, 36, 0.32), inset 0 1px 0 rgba(125, 211, 252, 0.05)',
    muted: '#96a8cf'
  },
  nord: {
    accent: '#88c0d0',
    accentFg: '#0d1820',
    accentSoft: 'rgba(136, 192, 208, 0.16)',
    border: 'rgba(216, 222, 233, 0.16)',
    borderStrong: 'rgba(216, 222, 233, 0.24)',
    scrim: 'rgba(20, 24, 31, 0.54)',
    shadow: '0 24px 64px rgba(14, 19, 28, 0.42), 0 8px 24px rgba(14, 19, 28, 0.26), inset 0 1px 0 rgba(216, 222, 233, 0.05)',
    muted: '#b8c3d6'
  },
  crystal: {
    ...LAYER2_LIGHT_ACCENTS.prism,
    border: 'rgba(15, 23, 42, 0.12)',
    borderStrong: 'rgba(15, 23, 42, 0.20)',
    scrim: 'rgba(15, 23, 42, 0.24)',
    shadow: '0 24px 64px rgba(30, 58, 95, 0.14), 0 8px 24px rgba(30, 58, 95, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.65)',
    muted: '#475569'
  },
  paper: {
    accent: '#1d6f68',
    accentFg: '#ffffff',
    accentSoft: 'rgba(29, 111, 104, 0.11)',
    border: 'rgba(65, 53, 36, 0.12)',
    borderStrong: 'rgba(65, 53, 36, 0.20)',
    scrim: 'rgba(35, 32, 28, 0.22)',
    shadow: '0 24px 64px rgba(65, 53, 36, 0.14), 0 8px 24px rgba(65, 53, 36, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.65)',
    muted: '#5c5449'
  },
  latte: {
    accent: '#1d5ce0',
    accentFg: '#ffffff',
    accentSoft: 'rgba(29, 92, 224, 0.11)',
    border: 'rgba(76, 79, 105, 0.13)',
    borderStrong: 'rgba(76, 79, 105, 0.21)',
    scrim: 'rgba(76, 79, 105, 0.24)',
    shadow: '0 24px 64px rgba(76, 79, 105, 0.14), 0 8px 24px rgba(76, 79, 105, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.65)',
    muted: '#545770'
  },
  dawn: {
    accent: '#9d465f',
    accentFg: '#ffffff',
    accentSoft: 'rgba(157, 70, 95, 0.12)',
    border: 'rgba(87, 82, 121, 0.13)',
    borderStrong: 'rgba(87, 82, 121, 0.21)',
    scrim: 'rgba(70, 65, 100, 0.22)',
    shadow: '0 24px 64px rgba(87, 62, 78, 0.14), 0 8px 24px rgba(87, 62, 78, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.65)',
    muted: '#575279'
  },
  sage: {
    accent: '#246f49',
    accentFg: '#ffffff',
    accentSoft: 'rgba(36, 111, 73, 0.11)',
    border: 'rgba(39, 55, 45, 0.12)',
    borderStrong: 'rgba(39, 55, 45, 0.20)',
    scrim: 'rgba(39, 55, 45, 0.22)',
    shadow: '0 24px 64px rgba(39, 65, 45, 0.14), 0 8px 24px rgba(39, 65, 45, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.65)',
    muted: '#43574b'
  },
  'github-light': {
    accent: '#0969da',
    accentFg: '#ffffff',
    accentSoft: 'rgba(9, 105, 218, 0.10)',
    border: 'rgba(31, 35, 40, 0.14)',
    borderStrong: 'rgba(31, 35, 40, 0.24)',
    scrim: 'rgba(31, 35, 40, 0.24)',
    shadow: '0 12px 32px rgba(31, 35, 40, 0.12), 0 2px 6px rgba(31, 35, 40, 0.06)',
    muted: '#59636e'
  },
  snow: {
    accent: '#43658c',
    accentFg: '#ffffff',
    accentSoft: 'rgba(67, 101, 140, 0.11)',
    border: 'rgba(46, 52, 64, 0.14)',
    borderStrong: 'rgba(46, 52, 64, 0.24)',
    scrim: 'rgba(46, 52, 64, 0.24)',
    shadow: '0 12px 32px rgba(46, 52, 64, 0.12), 0 2px 6px rgba(46, 52, 64, 0.06)',
    muted: '#4c566a'
  },
  'solarized-light': {
    accent: '#16689e',
    accentFg: '#ffffff',
    accentSoft: 'rgba(22, 104, 158, 0.11)',
    border: 'rgba(47, 69, 76, 0.15)',
    borderStrong: 'rgba(47, 69, 76, 0.25)',
    scrim: 'rgba(47, 69, 76, 0.22)',
    shadow: '0 12px 32px rgba(47, 69, 76, 0.12), 0 2px 6px rgba(47, 69, 76, 0.06)',
    muted: '#52676f'
  },
  'stone-light': {
    accent: '#b34a27',
    accentFg: '#ffffff',
    accentSoft: 'rgba(179, 74, 39, 0.10)',
    border: 'rgba(38, 36, 33, 0.13)',
    borderStrong: 'rgba(38, 36, 33, 0.23)',
    scrim: 'rgba(38, 36, 33, 0.22)',
    shadow: '0 12px 32px rgba(38, 36, 33, 0.11), 0 2px 6px rgba(38, 36, 33, 0.05)',
    muted: '#5f5a53'
  },
  'mono-light': {
    accent: '#18181b',
    accentFg: '#ffffff',
    accentSoft: 'rgba(24, 24, 27, 0.08)',
    border: 'rgba(24, 24, 27, 0.13)',
    borderStrong: 'rgba(24, 24, 27, 0.24)',
    scrim: 'rgba(9, 9, 11, 0.24)',
    shadow: '0 12px 32px rgba(9, 9, 11, 0.10), 0 2px 6px rgba(9, 9, 11, 0.05)',
    muted: '#52525b'
  },
  mocha: {
    accent: '#cba6f7',
    accentFg: '#11111b',
    accentSoft: 'rgba(203, 166, 247, 0.16)',
    border: 'rgba(205, 214, 244, 0.15)',
    borderStrong: 'rgba(205, 214, 244, 0.24)',
    scrim: 'rgba(11, 11, 18, 0.56)',
    shadow: '0 20px 52px rgba(10, 10, 18, 0.44), 0 6px 18px rgba(10, 10, 18, 0.26)',
    muted: '#a6adc8'
  },
  'rose-pine': {
    accent: '#ebbcba',
    accentFg: '#191724',
    accentSoft: 'rgba(235, 188, 186, 0.15)',
    border: 'rgba(224, 222, 244, 0.15)',
    borderStrong: 'rgba(224, 222, 244, 0.24)',
    scrim: 'rgba(13, 11, 20, 0.56)',
    shadow: '0 20px 52px rgba(10, 9, 18, 0.44), 0 6px 18px rgba(10, 9, 18, 0.26)',
    muted: '#9e9ab8'
  },
  tokyo: {
    accent: '#7aa2f7',
    accentFg: '#0d1324',
    accentSoft: 'rgba(122, 162, 247, 0.16)',
    border: 'rgba(192, 202, 245, 0.15)',
    borderStrong: 'rgba(192, 202, 245, 0.24)',
    scrim: 'rgba(10, 11, 18, 0.58)',
    shadow: '0 20px 52px rgba(9, 10, 18, 0.46), 0 6px 18px rgba(9, 10, 18, 0.28)',
    muted: '#9aa5ce'
  },
  'one-dark': {
    accent: '#61afef',
    accentFg: '#0c1926',
    accentSoft: 'rgba(97, 175, 239, 0.15)',
    border: 'rgba(220, 225, 234, 0.14)',
    borderStrong: 'rgba(220, 225, 234, 0.24)',
    scrim: 'rgba(18, 21, 26, 0.56)',
    shadow: '0 14px 36px rgba(14, 17, 22, 0.42), 0 2px 8px rgba(14, 17, 22, 0.24)',
    muted: '#9da5b4'
  },
  'github-dark': {
    accent: '#58a6ff',
    accentFg: '#071526',
    accentSoft: 'rgba(88, 166, 255, 0.15)',
    border: 'rgba(240, 246, 252, 0.14)',
    borderStrong: 'rgba(240, 246, 252, 0.24)',
    scrim: 'rgba(4, 7, 11, 0.58)',
    shadow: '0 14px 36px rgba(1, 4, 9, 0.48), 0 2px 8px rgba(1, 4, 9, 0.28)',
    muted: '#8d96a0'
  },
  'mono-dark': {
    accent: '#d4d4d8',
    accentFg: '#09090b',
    accentSoft: 'rgba(255, 255, 255, 0.10)',
    border: 'rgba(255, 255, 255, 0.13)',
    borderStrong: 'rgba(255, 255, 255, 0.24)',
    scrim: 'rgba(0, 0, 0, 0.60)',
    shadow: '0 14px 36px rgba(0, 0, 0, 0.50), 0 2px 8px rgba(0, 0, 0, 0.28)',
    muted: '#a1a1aa'
  },
  'gemini-helium': {
    accent: '#1f4ea8',
    accentFg: '#ffffff',
    accentSoft: 'rgba(59, 113, 220, 0.14)',
    border: 'rgba(53, 95, 168, 0.24)',
    borderStrong: 'rgba(53, 95, 168, 0.38)',
    scrim: 'rgba(38, 45, 64, 0.26)',
    shadow: '0 20px 52px rgba(38, 45, 64, 0.16), 0 6px 18px rgba(38, 45, 64, 0.09), inset 0 1px 0 rgba(255, 255, 255, 0.55)',
    muted: '#3b465e'
  },
  'gemini-carbon': {
    accent: '#7aa4ff',
    accentFg: '#0b1220',
    accentSoft: 'rgba(61, 108, 212, 0.18)',
    border: 'rgba(226, 192, 125, 0.18)',
    borderStrong: 'rgba(226, 192, 125, 0.30)',
    scrim: 'rgba(11, 12, 16, 0.58)',
    shadow: '0 20px 52px rgba(9, 10, 14, 0.48), 0 6px 18px rgba(9, 10, 14, 0.28)',
    muted: '#9fa5b4'
  },
  'gemini-neon': {
    accent: '#f0829a',
    accentFg: '#1b0b12',
    accentSoft: 'rgba(235, 124, 142, 0.18)',
    border: 'rgba(235, 124, 142, 0.20)',
    borderStrong: 'rgba(235, 124, 142, 0.32)',
    scrim: 'rgba(11, 12, 20, 0.58)',
    shadow: '0 20px 52px rgba(10, 10, 20, 0.48), 0 6px 18px rgba(10, 10, 20, 0.28)',
    muted: '#a1a4bc'
  }
};

/** 解析统一实底色板；明确主题决定明暗，宿主及未知主题按当前明暗回退。 */
export function resolveLayer2SurfacePalette(
  themeMode: PrismThemeMode,
  isDark: boolean,
  accentPreset?: PrismAccentPreset
): Layer2SurfacePalette {
  const theme = themeMode !== 'host' && Object.hasOwn(HOST_THEMES, themeMode)
    ? themeMode
    : isDark ? 'obsidian' : 'crystal';
  const t = HOST_THEMES[theme];
  const effectiveDark = t.isDark;
  const midDark = LAYER2_MID_DARK_THEMES.has(theme);
  const softLight = LAYER2_SOFT_LIGHT_THEMES.has(theme);
  const accentPresets = midDark
    ? LAYER2_NORD_ACCENTS
    : effectiveDark
      ? LAYER2_DARK_ACCENTS
      : softLight
        ? LAYER2_SOFT_LIGHT_ACCENTS
        : LAYER2_LIGHT_ACCENTS;
  const accent = accentPreset && Object.hasOwn(accentPresets, accentPreset) ? accentPresets[accentPreset] : {};
  const status = midDark
    ? { ok: '#4ade80', warn: '#fcd34d', danger: '#fda4af' }
    : effectiveDark
      ? { ok: '#34d399', warn: '#fbbf24', danger: '#fb7185' }
      : softLight
        ? { ok: '#065f46', warn: '#7c3a04', danger: '#9f1239' }
        : { ok: '#047857', warn: '#9a4a06', danger: '#be123c' };
  return {
    isDark: effectiveDark,
    sidebarBg: t.sidebar,
    // 宿主及未知主题保留弹框专用回退色，避免被曜石主题的实底色替换。
    panelBg: resolveOpaquePopupBg(themeMode === theme ? theme : 'host', effectiveDark),
    // 浅色控件使用略深的壳层实底，与洁白面板保持清晰层次。
    surfaceRaised: effectiveDark ? t.onyxRaised : t.shell,
    surfaceSelected: t.onyxSelected,
    surfaceWell: t.onyxWell,
    text: t.foreground,
    ...LAYER2_THEME_DETAILS[theme],
    ...accent,
    ...status
  };
}

/** 原生会话列表与分区树共享的侧栏视觉色板（分别传入 Shadow DOM 顶栏/提示与宿主原生行）。 */
export interface NativeSidebarPalette {
  isDark: boolean;
  useDefaultLight: boolean;
  isNeutralLight: boolean;
  paper: string;
  ink: string;
  muted: string;
  icon: string;
  line: string;
  accent: string;
  tabLine: string;
  activeBg: string;
  activeHoverBg: string;
  activeFg: string;
  activeTime: string;
  marker: string;
  hoverBg: string;
  focusRing: string;
  running: string;
  waiting: string;
  issue: string;
  popBg: string;
  popBorder: string;
  popShadow: string;
}

/** 统一计算原生侧栏、页签顶栏与悬停提示色板，随宿主、Prism 主题、自定义强调色与深浅态自适应。 */
export function resolveNativeSidebarPalette(
  themeMode: PrismThemeMode = 'host',
  isDark = false,
  accentPreset?: PrismAccentPreset,
  overridePalette?: Layer2SurfacePalette
): NativeSidebarPalette {
  const pal = overridePalette ?? resolveLayer2SurfacePalette(themeMode, isDark, accentPreset);
  const effectiveDark = pal.isDark;
  const useDefaultLight = !effectiveDark && !accentPreset && (themeMode === 'host' || themeMode === 'crystal');
  const useDefaultDark = effectiveDark && !accentPreset && themeMode === 'host';
  const isNeutralLight = !effectiveDark && (themeMode === 'host' || themeMode === 'crystal');

  if (useDefaultLight) {
    return {
      isDark: false,
      useDefaultLight: true,
      isNeutralLight: true,
      paper: themeMode === 'host' ? 'var(--sidebar, #f4f4f5)' : pal.sidebarBg,
      ink: '#24252d',
      muted: '#646773',
      icon: '#525764',
      line: '#dedfe3',
      accent: '#4555c7',
      tabLine: '#5966d6',
      activeBg: '#e5eaff',
      activeHoverBg: '#dee5ff',
      activeFg: '#3547af',
      activeTime: '#505f9c',
      marker: '#5965d0',
      hoverBg: 'rgba(18, 24, 44, 0.052)',
      focusRing: '#4555c7',
      running: '#03664f',
      waiting: '#8b4e00',
      issue: '#a5273b',
      popBg: '#ffffff',
      popBorder: 'rgba(18, 24, 44, 0.10)',
      popShadow: '0 2px 6px rgb(18 24 44 / 5%), 0 10px 26px rgb(18 24 44 / 11%)'
    };
  }

  if (useDefaultDark) {
    return {
      isDark: true,
      useDefaultLight: false,
      isNeutralLight: false,
      paper: 'var(--sidebar, #202126)',
      ink: 'var(--foreground, #e4e6ed)',
      muted: 'var(--secondary-foreground, #abb0bf)',
      icon: '#bdc1ce',
      line: 'rgba(228, 230, 237, 0.12)',
      accent: '#b0bcff',
      tabLine: '#94a4ff',
      activeBg: 'rgba(100, 144, 255, 0.24)',
      activeHoverBg: 'rgba(106, 150, 255, 0.31)',
      activeFg: '#d3dbff',
      activeTime: '#b6c3ee',
      marker: '#99aeff',
      hoverBg: 'rgba(255, 255, 255, 0.058)',
      focusRing: '#b0bcff',
      running: '#61dcbc',
      waiting: '#f4bd74',
      issue: '#ff99a2',
      popBg: '#2c2e36',
      popBorder: 'rgba(228, 230, 237, 0.12)',
      popShadow: '0 3px 9px rgba(0, 0, 0, 0.24), 0 10px 24px rgba(0, 0, 0, 0.38)'
    };
  }

  const accent = pal.accent;
  return {
    isDark: effectiveDark,
    useDefaultLight: false,
    isNeutralLight,
    paper: themeMode === 'host' ? `var(--sidebar, ${pal.sidebarBg})` : pal.sidebarBg,
    ink: isNeutralLight ? '#24252d' : (themeMode === 'host' ? `var(--foreground, ${pal.text})` : pal.text),
    muted: isNeutralLight ? '#646773' : (themeMode === 'host' ? `var(--secondary-foreground, ${pal.muted})` : pal.muted),
    icon: isNeutralLight
      ? '#525764'
      : (effectiveDark ? `color-mix(in srgb, ${pal.text} 74%, ${pal.sidebarBg})` : `color-mix(in srgb, ${pal.text} 68%, ${pal.sidebarBg})`),
    line: effectiveDark ? `color-mix(in srgb, ${pal.text} 12%, transparent)` : 'rgba(18, 24, 44, 0.095)',
    accent,
    tabLine: accent,
    activeBg: effectiveDark
      ? `color-mix(in srgb, ${accent} 22%, transparent)`
      : `color-mix(in srgb, ${accent} 13%, transparent)`,
    activeHoverBg: effectiveDark
      ? `color-mix(in srgb, ${accent} 30%, transparent)`
      : `color-mix(in srgb, ${accent} 19%, transparent)`,
    activeFg: effectiveDark
      ? `color-mix(in srgb, ${accent} 44%, #ffffff)`
      : `color-mix(in srgb, ${accent} 82%, #111827)`,
    activeTime: effectiveDark
      ? `color-mix(in srgb, ${accent} 32%, ${pal.muted})`
      : `color-mix(in srgb, ${accent} 60%, ${pal.muted})`,
    marker: effectiveDark ? `color-mix(in srgb, ${accent} 78%, #ffffff)` : accent,
    hoverBg: effectiveDark ? 'rgba(255, 255, 255, 0.062)' : 'rgba(18, 24, 44, 0.052)',
    focusRing: accent,
    running: effectiveDark ? '#61dcbc' : '#03664f',
    waiting: effectiveDark ? '#f4bd74' : '#8b4e00',
    issue: effectiveDark ? '#ff99a2' : '#a5273b',
    popBg: effectiveDark ? pal.panelBg : '#ffffff',
    popBorder: effectiveDark ? pal.border : 'rgba(18, 24, 44, 0.10)',
    popShadow: effectiveDark
      ? '0 3px 9px rgba(0, 0, 0, 0.24), 0 10px 24px rgba(0, 0, 0, 0.38)'
      : '0 2px 6px rgb(18 24 44 / 5%), 0 10px 26px rgb(18 24 44 / 11%)'
  };
}

export interface NativeSidebarRowCssOptions {
  themeMode?: PrismThemeMode;
  isDark: boolean;
  accentPreset?: PrismAccentPreset;
  palette?: Layer2SurfacePalette;
  activeAttr?: string;
  locatePulseAttr?: string;
}

/**
 * 原生会话行统一视觉样式真源（仅作用于 [data-testid="conversation-row-sidebar"]）：
 * - 统一当前、悬停、焦点与短时定位脉冲规则，彻底消除三处样式渐变/描边互盖；
 * - 严禁写入 position !important / transform / z-index / 固定行高，保护宿主虚拟滚动与原生交互。
 */
export function buildNativeSidebarRowCss(opts: NativeSidebarRowCssOptions): string {
  const p = resolveNativeSidebarPalette(opts.themeMode ?? 'host', opts.isDark, opts.accentPreset, opts.palette);
  const activeAttr = opts.activeAttr ?? 'data-agy-prism-sidebar-active';
  const locatePulseAttr = opts.locatePulseAttr ?? 'data-agy-prism-locate-pulse';
  const row = '[data-testid="conversation-row-sidebar"]';
  const activeSelectors = [
    `${row}[aria-current="page"]`,
    `${row}[aria-current="true"]`,
    `${row}[data-active="true"]`,
    `${row}[aria-selected="true"]`,
    `${row}[data-selected="true"]`,
    `${row}[${activeAttr}="1"]`
  ];
  const activeSel = activeSelectors.join(',\n');
  const activeHoverSel = activeSelectors.map((s) => `${s}:hover`).join(',\n');
  const activeNoPulseSel = activeSelectors.map((s) => `${s}:not([${locatePulseAttr}="1"])`).join(',\n');
  const activeNoPulseHoverSel = activeSelectors.map((s) => `${s}:not([${locatePulseAttr}="1"]):hover`).join(',\n');
  const activeTitleSel = activeSelectors
    .map((s) => `${s} [data-testid="conversation-title"], ${s} > a, ${s} span.truncate, ${s} p.truncate`)
    .join(',\n');
  const activeTimeSel = activeSelectors
    .map((s) => `${s} time, ${s} [data-testid*="time"], ${s} [data-agy-prism-native-time="1"]`)
    .join(',\n');

  return `
  /* 原生会话行统一平实视觉（无渐变、无描边、无阴影；当前 / 悬停 / 键盘焦点分层清晰；放行定位脉冲阴影动效） */
  ${row} {
    border-radius: 7px !important;
    background-image: none !important;
    border-color: transparent !important;
    transition: background-color 120ms ease, color 120ms ease !important;
  }
  ${row}:not([${locatePulseAttr}="1"]),
  ${row}:not([${locatePulseAttr}="1"]):hover,
  ${activeNoPulseSel},
  ${activeNoPulseHoverSel} {
    box-shadow: none !important;
  }
  ${row}:hover {
    background-color: ${p.hoverBg} !important;
    background-image: none !important;
  }
  ${row}:focus-visible,
  ${row} > a:focus-visible,
  ${row} > button:focus-visible {
    outline: 2px solid ${p.focusRing} !important;
    outline-offset: -2px !important;
    border-radius: 7px !important;
  }
  ${activeSel} {
    background-color: ${p.activeBg} !important;
    background-image: none !important;
    border-color: transparent !important;
    color: ${p.activeFg} !important;
  }
  ${activeTitleSel} {
    color: ${p.activeFg} !important;
    font-weight: 500 !important;
  }
  ${activeTimeSel} {
    color: ${p.activeTime} !important;
  }
  ${activeHoverSel} {
    background-color: ${p.activeHoverBg} !important;
    background-image: none !important;
  }
  ${row}[${locatePulseAttr}="1"],
  [${locatePulseAttr}="1"] {
    outline: 2px solid ${p.accent} !important;
    outline-offset: -2px !important;
    border-radius: 7px !important;
    animation: agy-prism-sidebar-locate-pulse 1.25s ease-out;
  }
  @keyframes agy-prism-sidebar-locate-pulse {
    0% { box-shadow: 0 0 0 0 color-mix(in srgb, ${p.accent} 55%, transparent); }
    40% { box-shadow: 0 0 0 4px color-mix(in srgb, ${p.accent} 32%, transparent); }
    100% { box-shadow: 0 0 0 0 transparent; }
  }
  @media (prefers-reduced-motion: reduce) {
    ${row} { transition: none !important; }
    [${locatePulseAttr}="1"] { animation: none !important; }
  }`;
}

/** 宿主官方插件主题覆盖层（v2.38+ overlay / preview）探测结果。@author wangrong */
export interface HostPluginThemeOverlayState {
  active: boolean;
  mode: 'dark' | 'light' | null;
  hasWallpaper?: boolean;
}

/** 解析 #rgb/#rrggbb/#rrggbbaa 或 rgb()/rgba() 颜色亮度（透明色返回 null，避免 rgba(0,0,0,0) 被误判成纯黑）。 */
export function parseCssColorLuminance(raw: string | null | undefined): number | null {
  const s = (raw || '').trim();
  if (!s || s === 'transparent') return null;
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(s);
  if (hex) {
    const h = hex[1];
    if (h.length === 3) {
      const r = parseInt(h[0] + h[0], 16);
      const g = parseInt(h[1] + h[1], 16);
      const b = parseInt(h[2] + h[2], 16);
      return 0.299 * r + 0.587 * g + 0.114 * b;
    }
    if (h.length === 8 && parseInt(h.slice(6, 8), 16) < 16) return null;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return 0.299 * r + 0.587 * g + 0.114 * b;
  }
  const rgb =
    /^rgba?\(\s*(\d+(?:\.\d+)?)\s*(?:,\s*|\s+)(\d+(?:\.\d+)?)\s*(?:,\s*|\s+)(\d+(?:\.\d+)?)(?:\s*(?:,|\/)\s*(\d*(?:\.\d+)?)(%?))?\s*\)$/i.exec(
      s
    );
  if (!rgb) return null;
  if (rgb[4] !== undefined && rgb[4] !== '') {
    const alpha = rgb[5] === '%' ? Number(rgb[4]) / 100 : Number(rgb[4]);
    if (Number.isFinite(alpha) && alpha <= 0.05) return null;
  }
  return 0.299 * Number(rgb[1]) + 0.587 * Number(rgb[2]) + 0.114 * Number(rgb[3]);
}

function inferThemeModeFromCssText(cssText: string): 'dark' | 'light' | null {
  const scheme = /color-scheme\s*:\s*([^;!}]+)/i.exec(cssText);
  if (scheme) {
    const val = scheme[1].toLowerCase();
    const hasDark = /\bdark\b/.test(val);
    const hasLight = /\blight\b/.test(val);
    if (hasDark && !hasLight) return 'dark';
    if (hasLight && !hasDark) return 'light';
    if (hasDark && hasLight) return null;
  }
  // 同时包含浅色 :root 与 .dark / [data-theme="dark"] / prefers-color-scheme: dark 块的双模样式表不可盲取首个 --background
  const hasDualBlocks =
    /:root\b/i.test(cssText) &&
    /(?:\.dark\b|\.theme-dark\b|\[data-theme\s*=\s*["']?dark["']?\]|prefers-color-scheme\s*:\s*dark)/i.test(cssText);
  if (hasDualBlocks) return null;
  const bgVar = /--background\s*:\s*([^;!}]+)/i.exec(cssText);
  if (bgVar) {
    const lum = parseCssColorLuminance(bgVar[1]);
    if (lum !== null) return lum < 135 ? 'dark' : 'light';
  }
  return null;
}

/**
 * 只读探测 Antigravity v2.38–v2.41.2 官方插件主题覆盖层（overlay / preview）及官方 Theme Plugins 壁纸：
 * 仅扫描根属性、<head> 直接子 <style>（严格排除 agy-prism-* 自身节点）与轻量壁纸锚点，零重排、零全树遍历。
 */
export function detectHostPluginThemeOverlay(doc: Document | null | undefined = typeof document !== 'undefined' ? document : null): HostPluginThemeOverlayState {
  if (!doc) return { active: false, mode: null };
  const detectHostWallpaper = (): boolean => {
    const sel = [
      '[data-testid*="wallpaper"]:not([id^="agy-prism-"])',
      '[data-wallpaper]:not([id^="agy-prism-"])',
      'img[class*="wallpaper"]:not([id^="agy-prism-"])',
      'img[src*="wallpaper" i]:not([id^="agy-prism-"])',
      '[style*="background-image"][class*="wallpaper" i]:not([id^="agy-prism-"])',
      'img[src^="data:image/"][class*="object-cover"]:not([id^="agy-prism-"])',
      'img[src^="blob:"][class*="object-cover"]:not([id^="agy-prism-"])',
      'img[src^="file://"][class*="object-cover"]:not([id^="agy-prism-"])'
    ].join(', ');
    const isMessageContentImg = (el: Element): boolean =>
      Boolean(el.closest?.('[data-testid="user-message"], [data-testid="assistant-message"], [data-testid="agent-response"], article'));
    try {
      if (typeof doc.querySelectorAll === 'function') {
        const list = doc.querySelectorAll(sel);
        for (let i = 0; i < list.length; i += 1) {
          const el = list[i];
          if (el && !el.closest?.('[id^="agy-prism-"]') && !isMessageContentImg(el)) return true;
        }
        return false;
      }
      if (typeof doc.querySelector === 'function') {
        const el = doc.querySelector(sel);
        return Boolean(el && !el.closest?.('[id^="agy-prism-"]') && !isMessageContentImg(el));
      }
      return false;
    } catch {
      return false;
    }
  };
  const roots = [doc.documentElement, doc.body].filter(Boolean) as Element[];
  for (const root of roots) {
    for (const attr of ['data-plugin-theme', 'data-theme-overlay', 'data-theme-preview', 'data-wallpaper']) {
      const val = (root.getAttribute?.(attr) || '').trim().toLowerCase();
      if (val && val !== 'none' && val !== 'false' && val !== '0' && val !== 'off') {
        const modeAttr = (root.getAttribute?.('data-plugin-theme-mode') || root.getAttribute?.('data-theme-overlay-mode') || '').trim().toLowerCase();
        const mode = modeAttr === 'dark' || modeAttr === 'light' ? modeAttr : null;
        return { active: true, mode, ...(attr === 'data-wallpaper' || detectHostWallpaper() ? { hasWallpaper: true } : {}) };
      }
    }
  }
  const head = doc.head;
  if (head && head.children) {
    for (let i = 0; i < head.children.length; i += 1) {
      const node = head.children[i] as Element | undefined;
      if (!node || node.tagName !== 'STYLE') continue;
      const id = (node.id || '').toLowerCase();
      if (id.startsWith('agy-prism-') || node.hasAttribute?.('data-agy-prism-style')) continue;
      const overlayAttr = (
        node.getAttribute?.('data-plugin-theme') ||
        node.getAttribute?.('data-theme-overlay') ||
        node.getAttribute?.('data-theme-preview') ||
        ''
      ).trim().toLowerCase();
      const text = node.textContent || '';
      const idMatches = /(?:plugin[-_]?theme|theme[-_]?overlay|theme[-_]?preview)/i.test(id);
      const isOfficialThemeSeedStyle =
        !idMatches &&
        text.length > 0 &&
        text.length < 48_000 &&
        /--background\s*:/.test(text) &&
        /--(?:home-glow|foreground|primary|card|sidebar)\s*:/.test(text);
      if (idMatches || isOfficialThemeSeedStyle || (overlayAttr && overlayAttr !== 'false' && overlayAttr !== '0')) {
        const modeAttr = (node.getAttribute?.('data-mode') || node.getAttribute?.('data-theme-mode') || '').trim().toLowerCase();
        const mode =
          modeAttr === 'dark' || modeAttr === 'light'
            ? modeAttr
            : inferThemeModeFromCssText(text);
        return { active: true, mode, ...(detectHostWallpaper() ? { hasWallpaper: true } : {}) };
      }
    }
  }
  if (detectHostWallpaper()) {
    return { active: true, mode: null, hasWallpaper: true };
  }
  return { active: false, mode: null };
}

/** 探测宿主是否开启 Strong Contrast / 高对比度模式（含根属性、类名与 prefers-contrast: more）。 */
export function detectHostStrongContrast(doc: Document | null | undefined = typeof document !== 'undefined' ? document : null): boolean {
  if (doc) {
    const roots = [doc.documentElement, doc.body].filter(Boolean) as Element[];
    for (const root of roots) {
      const strongAttr = (root.getAttribute?.('data-strong-contrast') || '').trim().toLowerCase();
      if (strongAttr === 'true' || strongAttr === '1' || strongAttr === 'on' || strongAttr === 'strong') return true;
      const contrastAttr = (root.getAttribute?.('data-contrast') || '').trim().toLowerCase();
      if (contrastAttr === 'strong' || contrastAttr === 'high' || contrastAttr === 'more') return true;
      const cls = typeof root.className === 'string' ? root.className : '';
      if (/\b(?:strong-contrast|high-contrast|theme-strong-contrast|contrast-more)\b/i.test(cls)) return true;
    }
  }
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      if (window.matchMedia('(prefers-contrast: more)').matches) return true;
    }
  } catch {
    // 忽略测试环境 matchMedia 缺失
  }
  return false;
}

/** 结合当前实时 DOM、插件主题覆盖层与计算样式判断宿主实际暗亮态，取代裸 `.theme-light` 判断。 */
function resolveLiveHostDarkness(doc: Document | null | undefined = typeof document !== 'undefined' ? document : null): boolean {
  if (!doc) return true;
  const htmlEl = doc.documentElement;
  const bodyEl = doc.body;
  let computedBgColor: string | null = null;
  let colorScheme: string | null = null;
  let computedBgVar: string | null = null;
  try {
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      if (bodyEl) {
        const bcs = window.getComputedStyle(bodyEl);
        computedBgColor = bcs?.backgroundColor || null;
        colorScheme = bcs?.colorScheme || null;
      }
      if (htmlEl) {
        const hcs = window.getComputedStyle(htmlEl);
        computedBgVar = hcs?.getPropertyValue?.('--background')?.trim() || null;
      }
    }
  } catch {
    // 忽略测试环境 getComputedStyle 异常
  }
  return resolveHostColorDarkness({
    bodyClasses: bodyEl?.classList ? Array.from(bodyEl.classList) : [],
    htmlClasses: htmlEl?.classList ? Array.from(htmlEl.classList) : [],
    htmlDataTheme: htmlEl?.getAttribute?.('data-theme') || null,
    colorScheme,
    computedBgColor,
    computedBgVar,
    pluginOverlay: detectHostPluginThemeOverlay(doc)
  });
}

/** 结合宿主类名、插件主题覆盖层与计算背景亮度判定当前实际暗亮态，防止覆盖层只改变量不改类导致浮层反色。 */
export function resolveHostColorDarkness(input: {
  bodyClasses?: readonly string[];
  htmlClasses?: readonly string[];
  htmlDataTheme?: string | null;
  colorScheme?: string | null;
  computedBgColor?: string | null;
  computedBgVar?: string | null;
  pluginOverlay?: HostPluginThemeOverlayState | null;
}): boolean {
  const overlay = input.pluginOverlay;
  if (overlay?.active) {
    if (overlay.mode === 'dark') return true;
    if (overlay.mode === 'light') return false;
    const varLum = parseCssColorLuminance(input.computedBgVar);
    if (varLum !== null) return varLum < 135;
    const bgLum = parseCssColorLuminance(input.computedBgColor);
    if (bgLum !== null) return bgLum < 135;
  }

  const bodySet = new Set(input.bodyClasses ?? []);
  const htmlSet = new Set(input.htmlClasses ?? []);
  const dataTheme = (input.htmlDataTheme || '').trim().toLowerCase();
  if (bodySet.has('theme-dark')) return true;
  if (bodySet.has('theme-light')) return false;
  if (bodySet.has('dark') || htmlSet.has('dark') || dataTheme === 'dark') return true;
  if (htmlSet.has('light') || dataTheme === 'light') return false;

  const scheme = (input.colorScheme || '').trim().toLowerCase();
  if (scheme === 'dark') return true;
  if (scheme === 'light') return false;

  const varLum = parseCssColorLuminance(input.computedBgVar);
  if (varLum !== null) return varLum < 135;
  const bgLum = parseCssColorLuminance(input.computedBgColor);
  if (bgLum !== null) return bgLum < 135;
  return true;
}

export function syncHostBodyThemeClass(themeMode: PrismThemeMode, enableHostTheme: boolean): () => void {
  const htmlEl = document.documentElement;
  const bodyEl = document.body;
  const origHadDark = bodyEl.classList.contains('theme-dark');
  const origHadLight = bodyEl.classList.contains('theme-light');
  const origHadBodyDark = bodyEl.classList.contains('dark');
  const origHadHtmlDark = htmlEl.classList.contains('dark');
  const origHtmlTheme = htmlEl.getAttribute('data-agy-prism-host-theme');
  const origColorScheme = htmlEl.style.colorScheme;

  if (!enableHostTheme || themeMode === 'host') {
    htmlEl.removeAttribute('data-agy-prism-host-theme');
    return () => {};
  }

  const pal = HOST_THEMES[themeMode];
  if (pal) {
    htmlEl.setAttribute('data-agy-prism-host-theme', themeMode);
    htmlEl.style.colorScheme = pal.isDark ? 'dark' : 'light';
    htmlEl.classList.toggle('dark', pal.isDark);
    bodyEl.classList.toggle('dark', pal.isDark);
    bodyEl.classList.toggle('theme-dark', pal.isDark);
    bodyEl.classList.toggle('theme-light', !pal.isDark);
  }

  return () => {
    if (origHtmlTheme !== null) htmlEl.setAttribute('data-agy-prism-host-theme', origHtmlTheme);
    else htmlEl.removeAttribute('data-agy-prism-host-theme');
    htmlEl.style.colorScheme = origColorScheme;
    htmlEl.classList.toggle('dark', origHadHtmlDark);
    bodyEl.classList.toggle('dark', origHadBodyDark);
    bodyEl.classList.toggle('theme-dark', origHadDark);
    bodyEl.classList.toggle('theme-light', origHadLight);
  };
}

export function buildFullHostThemeCss(
  themeMode: PrismThemeMode,
  accentPreset: PrismAccentPreset | undefined,
  enableHostTheme: boolean,
  visualOpts?: { cornerStyle?: PrismCornerStyle; ambientIntensity?: PrismAmbientIntensity; isDark?: boolean; strongContrast?: boolean }
): string {
  const strongContrast = Boolean(visualOpts?.strongContrast);
  const effectiveDark = themeMode === 'host'
    ? (visualOpts?.isDark ?? true)
    : (HOST_THEMES[themeMode]?.isDark ?? true);
  const accent = resolveAccentPalette(accentPreset, effectiveDark);
  const corners = resolveCornerRadiusTokens(visualOpts?.cornerStyle);
  const ambientRaw = typeof visualOpts?.ambientIntensity === 'number' ? visualOpts.ambientIntensity : 70;
  const ambientScale = Math.max(0, Math.min(1, ambientRaw / 100));
  const foldCss = `
    ${enableHostTheme ? `:root {
      --prism-radius-xs: ${corners.xs};
      --prism-radius-sm: ${corners.sm};
      --prism-radius-md: ${corners.md};
      --prism-radius-lg: ${corners.lg};
      --prism-radius-xl: ${corners.xl};
      --prism-ambient-scale: ${ambientScale.toFixed(2)};
      --nux-radius-sm: ${corners.sm};
      --nux-radius-md: ${corners.md};
      --nux-radius-lg: ${corners.lg};
    }` : ''}
    .agy-prism-code-folded pre {
      max-height: 156px !important;
      overflow: hidden !important;
    }
    .agy-prism-code-fold-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin: 4px 0 2px;
      padding: 2px 9px;
      border-radius: 999px;
      border: 1px solid rgba(${accent.rgb}, 0.35);
      background: rgba(${accent.rgb}, 0.10);
      color: inherit;
      font-size: 11px;
      cursor: pointer;
    }
    .agy-prism-code-fold-btn:hover {
      background: rgba(${accent.rgb}, 0.22);
    }
    /* 修复 Antigravity v2.39 Forked from 29px 顶栏将下方 h-full 滚动区压沉溢出的原生布局缺陷（仅限对话区内部子容器，全主题生效） */
    [data-testid="conversation-view"] > div.self-stretch.min-h-0 {
      display: flex !important;
      flex-direction: column !important;
      overflow: hidden !important;
    }
    [data-testid="conversation-view"] > div.self-stretch.min-h-0 > div.h-full {
      flex: 1 1 0% !important;
      min-height: 0 !important;
      height: auto !important;
    }
  `;

  if (!enableHostTheme || themeMode === 'host') {
    return foldCss;
  }

  const t = HOST_THEMES[themeMode];
  if (!t) return foldCss;

  const oklchLadder = FLAGSHIP_OKLCH_SURFACES[themeMode];
  const s0 = oklchLadder?.[0] ?? t.shell;
  const s1 = oklchLadder?.[1] ?? t.background;
  const s2 = oklchLadder?.[2] ?? t.card;
  const s3 = oklchLadder?.[3] ?? t.onyxRaised;
  const s4 = oklchLadder?.[4] ?? t.onyxSelected;
  const diffAddBg = t.isDark ? 'rgba(16, 185, 129, 0.14)' : 'rgba(16, 185, 129, 0.12)';
  const diffDelBg = t.isDark ? 'rgba(244, 63, 94, 0.15)' : 'rgba(244, 63, 94, 0.11)';
  const ambientGlow = ambientScale <= 0.01 ? 'none' : t.homeGlow;
  const focusAlpha = (0.14 + 0.18 * ambientScale).toFixed(2);

  return `
    ${foldCss}
    :root,
    html,
    body {
      color-scheme: ${t.isDark ? 'dark' : 'light'} !important;
      --prism-surface-0: ${s0};
      --prism-surface-1: ${s1};
      --prism-surface-2: ${s2};
      --prism-surface-3: ${s3};
      --prism-surface-4: ${s4};
      --background: ${t.background} !important;
      --foreground: ${t.foreground} !important;
      --primary: ${accent.hex} !important;
      --primary-foreground: ${accent.fg} !important;
      --secondary: ${t.secondary} !important;
      --secondary-foreground: ${t.secondaryFg} !important;
      --muted: ${t.muted} !important;
      --muted-foreground: ${t.mutedFg} !important;
      --placeholder: ${t.placeholder} !important;
      --sidebar: ${t.sidebar} !important;
      --color-sidebar: ${t.sidebar} !important;
      --sidebar-secondary: ${t.sidebarSecondary} !important;
      --sidebar-muted: ${t.sidebarMuted} !important;
      --content: ${t.content} !important;
      --card: ${t.card} !important;
      ${strongContrast ? '' : `--card-border: ${t.cardBorder} !important;`}
      ${strongContrast ? '' : `--border: ${t.border} !important;`}
      --shell: ${t.shell} !important;
      --glass: ${t.glass} !important;
      --popover: ${t.glass} !important;
      --popover-foreground: ${t.foreground} !important;
      --accent: ${t.isDark ? t.onyxRaised : t.secondary} !important;
      --accent-foreground: ${t.foreground} !important;
      ${strongContrast ? '' : `--glass-border: ${t.glassBorder} !important;`}
      --glass-highlight: ${t.glassHighlight} !important;
      --scrim: ${t.scrim} !important;
      --onyx-frame: ${t.onyxFrame} !important;
      --onyx-well: ${t.onyxWell} !important;
      --onyx-raised: ${t.onyxRaised} !important;
      --onyx-selected: ${t.onyxSelected} !important;
      --onyx-key: ${t.onyxKey} !important;
      --editor-code-block-background: ${t.codeBlockBg} !important;
      --home-glow: ${ambientGlow} !important;
      --link: ${accent.hex} !important;
      --ring: ${accent.hex} !important;
      --agy-prism-accent-rgb: ${accent.rgb};
      /* 宿主编辑器、Diff、Sash 与 Antigravity SDK 全套 CSS 变量桥接 */
      --vscode-editor-background: ${t.background};
      --vscode-editor-foreground: ${t.foreground};
      --vscode-sideBar-background: ${t.sidebar};
      --vscode-panel-background: ${t.card};
      --vscode-editorGroupHeader-tabsBackground: ${t.shell};
      --vscode-focusBorder: rgba(${accent.rgb}, ${focusAlpha});
      --vscode-widget-border: ${t.border};
      --vscode-list-activeSelectionBackground: ${t.onyxSelected};
      --vscode-list-hoverBackground: ${t.isDark ? t.onyxRaised : t.secondary};
      --editor-diff-insertedLineBackground: ${diffAddBg};
      --editor-diff-removedLineBackground: ${diffDelBg};
      --sash-hover-border: ${accent.hex};
      --sash-active-border: ${accent.hex};
      --sdk-color-surface: ${t.card};
      --sdk-color-border: ${t.border};
      --sdk-color-accent: ${accent.hex};
    }

    html,
    body {
      background-color: ${t.background} !important;
      color: ${t.foreground} !important;
    }

    .surface-composer-card {
      background-color: ${t.composerBg} !important;
      ${strongContrast ? '' : `border-color: ${t.composerBorder} !important;`}
      border-radius: ${corners.xl} !important;
      box-shadow: ${t.flat || ambientScale <= 0.01 ? 'none' : `0 10px 28px rgba(0, 0, 0, ${t.isDark ? (0.32 * ambientScale).toFixed(2) : (0.07 * ambientScale).toFixed(2)}), inset 0 1px 0 rgba(255, 255, 255, ${t.isDark ? (0.06 * ambientScale).toFixed(3) : (0.65 * ambientScale).toFixed(2)})`} !important;
      transition: border-color 180ms ease, box-shadow 200ms ease !important;
    }
    .surface-composer-card:focus-within {
      ${strongContrast ? '' : `border-color: ${t.composerFocusBorder} !important;`}
      box-shadow: ${t.flat || ambientScale <= 0.01 ? `0 0 0 1px ${t.composerFocusBorder}` : `0 0 0 1px rgba(${accent.rgb}, ${focusAlpha}), 0 12px 32px rgba(${accent.rgb}, ${t.isDark ? (0.16 * ambientScale).toFixed(3) : (0.10 * ambientScale).toFixed(3)})`} !important;
    }

    pre {
      background-color: ${t.codeBlockBg} !important;
      ${strongContrast ? '' : `border-color: ${t.cardBorder} !important;`}
      border-radius: ${corners.md} !important;
    }

    body[data-agy-theme] .agy-sidebar-raised,
    .agy-sidebar-raised {
      background-color: transparent !important;
      box-shadow: none !important;
    }
    body[data-agy-theme] .agy-sidebar-raised:hover,
    .agy-sidebar-raised:hover {
      background-color: ${t.sidebarMuted} !important;
      box-shadow: none !important;
    }

    /* 兼容 Antigravity v2.37+ 自绘窗口控制栏与 v2.38–v2.40+ 侧栏内联插件项色彩衔接 */
    [data-testid="custom-window-controls"],
    .custom-window-controls {
      color: ${t.foreground} !important;
    }
    [data-testid="custom-window-controls"] button:hover,
    .custom-window-controls button:hover {
      background-color: ${t.muted} !important;
    }
    [class*="group/plugin-row"],
    [data-testid="sidebar-plugins-section"],
    [data-testid="sidebar-plugins-item"] {
      color: ${t.foreground};
    }

    [data-testid="forked-from-banner"],
    [data-testid="conversation-fork-banner"],
    .agy-forked-banner {
      background-color: ${t.card} !important;
      color: ${t.mutedFg} !important;
      border-bottom: 1px solid ${t.border} !important;
    }
    [data-testid="forked-from-banner"] a,
    [data-testid="forked-from-banner"] button,
    [data-testid="conversation-fork-banner"] a,
    [data-testid="conversation-fork-banner"] button,
    .agy-forked-banner a,
    .agy-forked-banner button {
      color: ${accent.hex} !important;
    }
    .agy-scroll-bottom,
    [data-testid="scroll-to-bottom"],
    .agy-scroll-top,
    [data-testid="scroll-to-top"] {
      background-color: ${t.card} !important;
      color: ${t.foreground} !important;
      border-color: ${t.border} !important;
    }

    ::selection {
      background: rgba(${accent.rgb}, ${t.isDark ? '0.34' : '0.24'});
    }

    ::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }
    ::-webkit-scrollbar-track {
      background: transparent;
    }
    ::-webkit-scrollbar-thumb {
      background: ${t.scrollThumb};
      border-radius: 999px;
    }
    ::-webkit-scrollbar-thumb:hover {
      background: ${t.scrollThumbHover};
    }
  `;
}

interface CachedTargetRect {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}

interface ClickRipple {
  x: number;
  y: number;
  startMs: number;
  durationMs: number;
  maxRadius: number;
}

interface TrailPoint {
  x: number;
  y: number;
  ts: number;
}

interface FxDustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  bornMs: number;
  ttlMs: number;
  useAlt: boolean;
  diamond: boolean;
}

export interface PrismFxOptions {
  themeMode: PrismThemeMode;
  accentPreset?: PrismAccentPreset;
  motionLevel: PrismMotionLevel;
  enabled: boolean;
  auroraEnabled?: boolean;
  auroraPlacement?: PrismAuroraPlacement;
  auroraBreathing?: boolean;
  auroraColorPreset?: PrismAuroraColorPreset;
  auroraCustomColors?: readonly string[];
  auroraStrokeWidth?: number;
  /** 可选：宿主原生 /theme --primary 采色（未传时在 host 模式下自动读取） */
  hostPrimaryRgb?: RgbTriplet | null;
}

const FX_CANVAS_ID = 'agy-prism-l2-fx-canvas';
const FX_IDLE_SLEEP_MS = 1200;
const FX_MAX_PIXEL_BUDGET = 2_000_000;
const FX_MIN_FRAME_MS = 24;

export class PrismInteractiveFx {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private rafId: number | null = null;
  private rectRefreshTimer: number | null = null;
  private resizeDebounceTimer: number | null = null;
  private layoutResumeTimer: number | null = null;
  private destroyed = false;

  private width = 0;
  private height = 0;
  private dpr = 1;
  private lastFrameMs = 0;
  private lastRectRefreshMs = 0;
  private lastOverlayScanMs = 0;
  private overlayActiveCached = false;
  private lastHoldSparkMs = 0;
  private layoutPauseUntilMs = 0;

  private pointerX = -9999;
  private pointerY = -9999;
  private prevPointerX = -9999;
  private prevPointerY = -9999;
  private pointerActive = false;
  private pointerDown = false;
  private pointerOpacity = 0;
  private lastActivityMs = 0;

  private cachedRects: CachedTargetRect[] = [];
  private ripples: ClickRipple[] = [];
  private trail: TrailPoint[] = [];
  private dust: FxDustParticle[] = [];
  private readonly composerAurora: ComposerAuroraOverlay;
  private readonly conversationAurora: ConversationBottomAuroraOverlay;

  private readonly disposers: Array<() => void> = [];
  private accent: AccentPalette;
  private isDark: boolean;
  private readonly fullMotion: boolean;
  private readonly reducedMotion: boolean;

  private resolveInteractiveAccent(
    opts: Pick<PrismFxOptions, 'themeMode' | 'accentPreset' | 'hostPrimaryRgb'>,
    isDark: boolean
  ): AccentPalette {
    if (opts.themeMode === 'host') {
      const hostRgb = opts.hostPrimaryRgb !== undefined ? opts.hostPrimaryRgb : sampleHostThemePrimaryRgb();
      if (hostRgb && isChromaticHostPrimary(hostRgb)) {
        return resolveHostHarmonizedAccentPalette(hostRgb, isDark);
      }
    }
    return resolveAccentPalette(opts.accentPreset, isDark);
  }

  constructor(private opts: PrismFxOptions) {
    this.isDark =
      opts.themeMode === 'host'
        ? resolveLiveHostDarkness(document)
        : !isLightPrismTheme(opts.themeMode);
    this.accent = this.resolveInteractiveAccent(opts, this.isDark);
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    this.fullMotion = opts.motionLevel === 'full' && !this.reducedMotion;
    const auroraMaster = opts.auroraEnabled ?? opts.enabled;
    const placement: PrismAuroraPlacement = opts.auroraPlacement ?? 'composer';
    this.composerAurora = new ComposerAuroraOverlay({
      themeMode: opts.themeMode,
      accentPreset: opts.accentPreset,
      auroraBreathing: opts.auroraBreathing,
      auroraColorPreset: opts.auroraColorPreset,
      auroraCustomColors: opts.auroraCustomColors,
      auroraStrokeWidth: opts.auroraStrokeWidth,
      motionLevel: opts.motionLevel,
      enabled: auroraMaster && (placement === 'composer' || placement === 'both')
    });
    this.conversationAurora = new ConversationBottomAuroraOverlay({
      themeMode: opts.themeMode,
      accentPreset: opts.accentPreset,
      auroraBreathing: opts.auroraBreathing,
      auroraColorPreset: opts.auroraColorPreset,
      auroraCustomColors: opts.auroraCustomColors,
      auroraStrokeWidth: opts.auroraStrokeWidth,
      motionLevel: opts.motionLevel,
      enabled: auroraMaster && (placement === 'conversation_bottom' || placement === 'both')
    });

    if (!opts.enabled || opts.motionLevel === 'off' || this.reducedMotion) {
      return;
    }

    document.getElementById(FX_CANVAS_ID)?.remove();
    const canvas = document.createElement('canvas');
    canvas.id = FX_CANVAS_ID;
    canvas.setAttribute('aria-hidden', 'true');
    // 空闲时保持 display:none，避免常驻 4K 全屏 GPU 合成层导致宿主分栏切换掉瓦片白闪
    canvas.style.cssText =
      'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147482380;display:none;';
    document.body.appendChild(canvas);
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    this.resize();
    this.refreshTargetRects();

    const onPointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      const nx = ev.clientX;
      const ny = ev.clientY;
      const dx = this.prevPointerX > -5000 ? nx - this.prevPointerX : 0;
      const dy = this.prevPointerY > -5000 ? ny - this.prevPointerY : 0;
      const speed = Math.hypot(dx, dy);

      this.prevPointerX = nx;
      this.prevPointerY = ny;
      this.pointerX = nx;
      this.pointerY = ny;
      this.pointerActive = true;
      if (this.pointerDown && typeof ev.buttons === 'number' && (ev.buttons & 1) === 0) {
        this.pointerDown = false;
      }
      this.lastActivityMs = now;
      if (now < this.layoutPauseUntilMs) return;
      if (now - this.lastRectRefreshMs > 2600) {
        this.lastRectRefreshMs = now;
        scheduleRectRefresh();
      }
      if (this.isOverlaySuppressed(now)) {
        this.trail = [];
        return;
      }

      if (this.fullMotion) {
        this.trail.push({ x: nx, y: ny, ts: now });
        if (this.trail.length > 18) this.trail.shift();

        // 速度感知星尘：较快滑动时沿法向洒出极细棱镜光尘
        if (speed > 7 && this.dust.length < 48) {
          const spawnCount = speed > 24 ? 2 : 1;
          for (let i = 0; i < spawnCount; i++) {
            const angle = Math.atan2(dy, dx) + Math.PI + (Math.random() - 0.5) * 1.4;
            const spd = 14 + Math.random() * 28;
            this.dust.push({
              x: nx + (Math.random() - 0.5) * 6,
              y: ny + (Math.random() - 0.5) * 6,
              vx: Math.cos(angle) * spd,
              vy: Math.sin(angle) * spd - 8,
              size: 1.5 + Math.random() * 1.6,
              rot: Math.random() * Math.PI,
              vrot: (Math.random() - 0.5) * 4,
              bornMs: now,
              ttlMs: 420 + Math.random() * 260,
              useAlt: Math.random() > 0.45,
              diamond: Math.random() > 0.35
            });
          }
        }
      }
      this.ensureRunning();
    };

    const onPointerLeave = () => {
      this.pointerActive = false;
      this.pointerDown = false;
      this.lastActivityMs = performance.now();
      this.ensureRunning();
    };

    const onPointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      const now = performance.now();
      this.pointerX = ev.clientX;
      this.pointerY = ev.clientY;
      this.pointerActive = true;
      this.pointerDown = true;
      this.lastActivityMs = now;
      this.lastOverlayScanMs = 0;
      if (this.isOverlaySuppressed(now)) {
        return;
      }

      if (this.fullMotion) {
        if (this.ripples.length >= 6) this.ripples.shift();
        this.ripples.push({
          x: ev.clientX,
          y: ev.clientY,
          startMs: now,
          durationMs: 660,
          maxRadius: 108
        });
        // 左键点击星芒迸发（10 颗放射棱镜微粒）
        const burstCount = 10;
        for (let i = 0; i < burstCount && this.dust.length < 64; i++) {
          const ang = (Math.PI * 2 * i) / burstCount + (Math.random() - 0.5) * 0.3;
          const spd = 42 + Math.random() * 64;
          this.dust.push({
            x: ev.clientX,
            y: ev.clientY,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: 2.0 + Math.random() * 1.8,
            rot: ang,
            vrot: (Math.random() - 0.5) * 6,
            bornMs: now,
            ttlMs: 460 + Math.random() * 240,
            useAlt: i % 2 === 1,
            diamond: true
          });
        }
      }
      this.ensureRunning();
    };

    const onPointerUp = () => {
      this.pointerDown = false;
      this.lastActivityMs = performance.now();
    };

    const scheduleRectRefresh = () => {
      if (this.rectRefreshTimer !== null) window.clearTimeout(this.rectRefreshTimer);
      this.rectRefreshTimer = window.setTimeout(() => {
        this.rectRefreshTimer = null;
        if (performance.now() >= this.layoutPauseUntilMs) {
          this.refreshTargetRects();
        }
      }, 180);
    };
    const onResize = () => {
      // 窗口/分栏缩放期间瞬时退让全屏合成层，防止重分配 GPU 纹理引发主界面闪白
      this.pauseForLayoutShift(420);
      if (this.resizeDebounceTimer !== null) window.clearTimeout(this.resizeDebounceTimer);
      this.resizeDebounceTimer = window.setTimeout(() => {
        this.resizeDebounceTimer = null;
        this.resize();
        this.refreshTargetRects();
      }, 220);
    };
    const onVisChange = () => {
      if (document.hidden) {
        this.stopLoop();
      } else {
        this.refreshTargetRects();
      }
    };
    const onBlur = () => {
      this.pointerActive = false;
      this.pointerDown = false;
      this.stopLoop();
    };

    const onContextMenu = () => {
      // 右键唤起菜单时立即失效浮层缓存，首帧即退让背后卡片边框与点阵
      this.lastOverlayScanMs = 0;
      this.overlayActiveCached = true;
      this.pointerOpacity = 0;
      this.trail = [];
      if (this.ctx) this.ctx.clearRect(0, 0, this.width, this.height);
    };

    const bind = (t: EventTarget, name: string, fn: EventListener, options?: AddEventListenerOptions | boolean) => {
      t.addEventListener(name, fn, options);
      this.disposers.push(() => t.removeEventListener(name, fn, options));
    };

    bind(window, 'pointermove', onPointerMove as EventListener, { passive: true });
    bind(document, 'pointerleave', onPointerLeave as EventListener, { passive: true });
    bind(window, 'pointerdown', onPointerDown as EventListener, { passive: true });
    bind(window, 'pointerup', onPointerUp as EventListener, { passive: true, capture: true });
    bind(window, 'pointercancel', onPointerUp as EventListener, { passive: true, capture: true });
    bind(window, 'contextmenu', onContextMenu as EventListener, { passive: true, capture: true });
    bind(window, 'resize', onResize as EventListener, { passive: true });
    bind(window, 'scroll', scheduleRectRefresh as EventListener, { passive: true, capture: true });
    bind(document, 'visibilitychange', onVisChange as EventListener);
    bind(window, 'blur', onBlur as EventListener);
  }

  updateTheme(opts: {
    themeMode?: PrismThemeMode;
    accentPreset?: PrismAccentPreset;
    auroraBreathing?: boolean;
    auroraColorPreset?: PrismAuroraColorPreset;
    auroraCustomColors?: readonly string[];
    auroraStrokeWidth?: number;
    hostPrimaryRgb?: RgbTriplet | null;
  }): void {
    if (this.destroyed) return;
    this.opts = { ...this.opts, ...opts };
    this.isDark = this.opts.themeMode === 'host' ? resolveLiveHostDarkness(document) : !isLightPrismTheme(this.opts.themeMode);
    this.accent = this.resolveInteractiveAccent(this.opts, this.isDark);
    // 后续动画帧直接读取新配色与呼吸开关，不清空粒子、不重绑监听器，也不重建 Canvas。
    this.composerAurora.updateTheme(opts);
    this.conversationAurora.updateTheme(opts);
  }

  /** 分栏展开/收起或窗口缩放期间瞬时退让全屏 FX 合成层，彻底避免 Chromium 瓦片重建白闪 */
  public pauseForLayoutShift(durationMs = 460): void {
    if (this.destroyed) return;
    this.composerAurora.pauseForLayoutShift(durationMs);
    this.conversationAurora.pauseForLayoutShift(durationMs);
    if (!this.canvas) return;
    const now = performance.now();
    this.layoutPauseUntilMs = Math.max(this.layoutPauseUntilMs, now + durationMs);
    this.ripples = [];
    this.trail = [];
    this.dust = [];
    this.pointerOpacity = 0;
    this.stopLoop();
    if (this.layoutResumeTimer !== null) window.clearTimeout(this.layoutResumeTimer);
    this.layoutResumeTimer = window.setTimeout(() => {
      this.layoutResumeTimer = null;
      if (this.destroyed || document.hidden) return;
      this.refreshTargetRects();
    }, durationMs + 40);
  }

  /** 长按蓄能推进期间持续发射光锋火星与向心聚能棱镜粒子（自动节流并遵守粒子预算） */
  public emitHoldChargeSpark(
    edgeX: number,
    centerY: number,
    centerX: number,
    progress: number,
    halfHeight: number
  ): void {
    if (this.destroyed || !this.canvas || !this.fullMotion) return;
    const now = performance.now();
    const minGap = progress >= 0.72 ? 26 : 42;
    if (now - this.lastHoldSparkMs < minGap) return;
    this.lastHoldSparkMs = now;
    this.lastActivityMs = now;

    // 1. 沿光锋前沿向后飘散的细密菱形火花
    const sparkCount = progress >= 0.7 ? 2 : 1;
    for (let i = 0; i < sparkCount && this.dust.length < 86; i++) {
      const sy = centerY + (Math.random() - 0.5) * Math.max(12, halfHeight * 1.65);
      const speed = 28 + progress * 68 + Math.random() * 34;
      const angle = Math.PI + (Math.random() - 0.5) * 1.15;
      this.dust.push({
        x: edgeX,
        y: sy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 10,
        size: 1.5 + progress * 1.4 + Math.random() * 0.9,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 9,
        bornMs: now,
        ttlMs: 260 + Math.random() * 190,
        useAlt: Math.random() > 0.45,
        diamond: true
      });
    }

    // 2. 中后段（p >= 0.36）外围聚能吸积粒子：从按钮外环 40~76px 处向中心汇聚
    if (progress >= 0.36 && this.dust.length < 86) {
      const pullCount = progress >= 0.76 ? 2 : 1;
      for (let i = 0; i < pullCount && this.dust.length < 86; i++) {
        const theta = Math.random() * Math.PI * 2;
        const dist = 42 + Math.random() * 36;
        const sx = centerX + Math.cos(theta) * dist;
        const sy = centerY + Math.sin(theta) * dist;
        const inwardSpeed = 95 + progress * 95;
        this.dust.push({
          x: sx,
          y: sy,
          vx: -Math.cos(theta) * inwardSpeed,
          vy: -Math.sin(theta) * inwardSpeed,
          size: 1.4 + progress * 1.2,
          rot: theta,
          vrot: (Math.random() - 0.5) * 6,
          bornMs: now,
          ttlMs: 290 + Math.random() * 140,
          useAlt: i % 2 === 1,
          diamond: progress >= 0.65
        });
      }
    }
    this.ensureRunning();
  }

  /** 在指定屏幕坐标发射一束慢舒展紫晶棱镜星尘爆发（如弹出元素实验台时联动调用） */
  public triggerPrismBurst(x: number, y: number, count = 28): void {
    if (this.destroyed || !this.canvas || !this.fullMotion) return;
    const now = performance.now();
    this.lastActivityMs = now;
    // 进一步放慢爆炸波纹扩散与星尘飘散节奏，与慢镜头紫水晶四芒星同步舒展
    this.ripples.push({ x, y, startMs: now, durationMs: 1280, maxRadius: 185 });
    this.ripples.push({ x, y, startMs: now + 160, durationMs: 1500, maxRadius: 138 });
    for (let i = 0; i < count && this.dust.length < 92; i++) {
      const isRadial = i % 3 === 0;
      const ang = isRadial
        ? (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.22
        : -Math.PI * 0.92 + (Math.PI * 0.84 * i) / Math.max(1, count - 1) + (Math.random() - 0.5) * 0.24;
      const spd = (isRadial ? 58 : 54) + Math.random() * 82;
      this.dust.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (isRadial ? 12 : 30),
        size: 2.3 + Math.random() * 2.5,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 4.5,
        bornMs: now,
        ttlMs: 1050 + Math.random() * 520,
        useAlt: i % 2 === 0,
        diamond: true
      });
    }
    this.ensureRunning();
  }

  public setHorizonState(state: HorizonGlowState, options?: { immediate?: boolean }): void {
    if (this.destroyed) return;
    this.composerAurora.setState(state, options);
    this.conversationAurora.setState(state, options);
  }

  public setStreamingTps(tps: number | null | undefined): void {
    if (this.destroyed) return;
    this.composerAurora.setStreamingTps(tps);
    this.conversationAurora.setStreamingTps(tps);
  }

  private resize(): void {
    if (!this.canvas || !this.ctx) return;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    // 像素总量硬预算封顶（<=2M 像素），防止 4K Retina 全屏 30MB+ 纹理拖垮 Chromium 合成器
    const rawDpr = window.devicePixelRatio || 1;
    const budgetDpr = Math.sqrt(FX_MAX_PIXEL_BUDGET / Math.max(1, this.width * this.height));
    const nextDpr = Math.max(0.75, Math.min(rawDpr, 1.25, budgetDpr));
    const nextW = Math.max(1, Math.round(this.width * nextDpr));
    const nextH = Math.max(1, Math.round(this.height * nextDpr));
    this.dpr = nextDpr;
    if (this.canvas.width !== nextW || this.canvas.height !== nextH) {
      this.canvas.width = nextW;
      this.canvas.height = nextH;
    }
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private refreshTargetRects(): void {
    if (this.destroyed || !this.canvas) return;
    this.lastRectRefreshMs = performance.now();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const selectors = [
      '.surface-composer-card',
      'pre',
      '[data-testid="assistant-message"]'
    ].join(',');
    const nodes = document.querySelectorAll<HTMLElement>(selectors);
    const out: CachedTargetRect[] = [];
    for (let i = 0; i < nodes.length && out.length < 48; i++) {
      const el = nodes[i];
      if (
        el.closest(
          '[data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"], [data-testid="conversation-list-sidebar"], aside'
        )
      ) {
        continue;
      }
      const r = el.getBoundingClientRect();
      if (r.width < 36 || r.height < 22) continue;
      if (r.bottom < -40 || r.top > vh + 40 || r.right < -40 || r.left > vw + 40) continue;
      const radius = el.classList.contains('surface-composer-card') ? 16 : el.tagName === 'PRE' ? 10 : 8;
      out.push({ x: r.left, y: r.top, w: r.width, h: r.height, r: radius });
    }
    this.cachedRects = out;
  }

  private ensureRunning(): void {
    if (this.destroyed || !this.ctx || !this.canvas || document.hidden || this.rafId !== null) return;
    if (performance.now() < this.layoutPauseUntilMs) return;
    if (this.canvas.style.display === 'none') {
      this.canvas.style.display = 'block';
    }
    const loop = (now: number) => {
      if (this.destroyed || document.hidden || now < this.layoutPauseUntilMs) {
        this.stopLoop();
        return;
      }
      if (now - this.lastFrameMs < FX_MIN_FRAME_MS) {
        this.rafId = window.requestAnimationFrame(loop);
        return;
      }
      this.lastFrameMs = now;
      const keepAlive = this.drawFrame(now);
      if (keepAlive) {
        this.rafId = window.requestAnimationFrame(loop);
      } else {
        this.stopLoop();
      }
    };
    this.rafId = window.requestAnimationFrame(loop);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
    if (this.canvas && this.canvas.style.display !== 'none') {
      this.canvas.style.display = 'none';
    }
  }

  private drawRoundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  private isOverlaySuppressed(now: number): boolean {
    if (now - this.lastOverlayScanMs >= 90) {
      this.lastOverlayScanMs = now;
      const scan = scanVisibleOverlayPortals({ includePluginOverlays: true });
      this.overlayActiveCached = scan.hasActiveOverlay;
    }
    return this.overlayActiveCached;
  }

  private drawFrame(now: number): boolean {
    const ctx = this.ctx;
    if (!ctx) return false;
    ctx.clearRect(0, 0, this.width, this.height);

    // 0. 当宿主或插件弹出菜单/选择框打开时，严禁在其上方叠加局部点阵与背后卡片边框扫光（防止“菜单透明穿透”错觉）
    const overlaySuppressed = this.isOverlaySuppressed(now);

    // 1. 更新指针淡入淡出
    const targetOp =
      !overlaySuppressed && this.pointerActive && (this.pointerDown || now - this.lastActivityMs < FX_IDLE_SLEEP_MS)
        ? 1
        : 0;
    this.pointerOpacity += (targetOp - this.pointerOpacity) * (targetOp > this.pointerOpacity ? 0.30 : 0.24);
    if (overlaySuppressed || this.pointerOpacity < 0.008) this.pointerOpacity = 0;

    // 2. 局部低对比度微光学点阵（full 档位；弹层展开时彻底退让）
    if (!overlaySuppressed && this.fullMotion && this.pointerOpacity > 0.02) {
      const spacing = 26;
      const radius = 148;
      const minX = Math.max(0, Math.floor((this.pointerX - radius) / spacing) * spacing);
      const maxX = Math.min(this.width, Math.ceil((this.pointerX + radius) / spacing) * spacing);
      const minY = Math.max(0, Math.floor((this.pointerY - radius) / spacing) * spacing);
      const maxY = Math.min(this.height, Math.ceil((this.pointerY + radius) / spacing) * spacing);
      const maxAlpha = this.isDark ? 0.19 : 0.15;
      for (let gx = minX; gx <= maxX; gx += spacing) {
        for (let gy = minY; gy <= maxY; gy += spacing) {
          const dist = Math.hypot(gx - this.pointerX, gy - this.pointerY);
          if (dist >= radius) continue;
          const falloff = 1 - dist / radius;
          const alpha = falloff * falloff * maxAlpha * this.pointerOpacity;
          if (alpha < 0.006) continue;
          ctx.fillStyle = `rgba(${this.accent.rgb}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(gx, gy, 1.15 + falloff * 0.72, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 3. 近场指针卡片 1px 棱镜边框扫光 + 极柔和径向玻璃内晕（弹层打开时禁止透画背后侧栏卡片边框）
    if (!overlaySuppressed && this.pointerOpacity > 0.02 && this.cachedRects.length > 0) {
      const prox = 112;
      const glowRadius = 170;
      for (let i = 0; i < this.cachedRects.length; i++) {
        const rc = this.cachedRects[i];
        const cx = Math.max(rc.x, Math.min(this.pointerX, rc.x + rc.w));
        const cy = Math.max(rc.y, Math.min(this.pointerY, rc.y + rc.h));
        const dist = Math.hypot(this.pointerX - cx, this.pointerY - cy);
        if (dist > prox) continue;
        const strength = (1 - dist / prox) * this.pointerOpacity;

        ctx.save();
        this.drawRoundedRectPath(ctx, rc.x + 0.5, rc.y + 0.5, rc.w - 1, rc.h - 1, rc.r);

        // 当指针就在卡片内时叠加极淡径向玻璃内晕（不遮挡阅读）
        if (dist <= 2 && this.fullMotion) {
          const innerGrad = ctx.createRadialGradient(this.pointerX, this.pointerY, 2, this.pointerX, this.pointerY, 130);
          innerGrad.addColorStop(0, `rgba(${this.accent.rgb}, ${(this.isDark ? 0.065 : 0.045) * strength})`);
          innerGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = innerGrad;
          ctx.fill();
        }

        const grad = ctx.createRadialGradient(this.pointerX, this.pointerY, 4, this.pointerX, this.pointerY, glowRadius);
        const coreAlpha = (this.isDark ? 0.62 : 0.46) * strength;
        const midAlpha = (this.isDark ? 0.28 : 0.20) * strength;
        grad.addColorStop(0, `rgba(${this.accent.rgb}, ${coreAlpha.toFixed(3)})`);
        grad.addColorStop(0.5, `rgba(${this.accent.rgb2}, ${midAlpha.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = grad;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. 彗星折射双色光带拖尾（full 档位；弹层打开时暂停）
    let trailActive = false;
    if (!overlaySuppressed && this.fullMotion && this.trail.length > 1) {
      const cutoff = now - 190;
      while (this.trail.length > 0 && this.trail[0].ts < cutoff) {
        this.trail.shift();
      }
      if (this.trail.length > 1) {
        trailActive = true;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < this.trail.length; i++) {
          const p0 = this.trail[i - 1];
          const p1 = this.trail[i];
          const ageRatio = Math.max(0, 1 - (now - p1.ts) / 190);
          const posRatio = i / this.trail.length;
          const alpha = ageRatio * posRatio * (this.isDark ? 0.42 : 0.30);
          if (alpha < 0.01) continue;
          ctx.strokeStyle = i % 2 === 0
            ? `rgba(${this.accent.rgb}, ${alpha.toFixed(3)})`
            : `rgba(${this.accent.rgb2}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 0.6 + posRatio * 2.4;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 5. 按住聚能旋转光环（按下鼠标时围绕光标流转；弹层打开时退让）
    if (!overlaySuppressed && this.pointerDown && this.pointerActive && this.fullMotion) {
      ctx.save();
      ctx.translate(this.pointerX, this.pointerY);
      ctx.rotate(now * 0.0045);
      ctx.strokeStyle = `rgba(${this.accent.rgb}, ${this.isDark ? 0.55 : 0.42})`;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. 速度星尘与点击菱形星芒碎片
    let dustActive = false;
    if (this.dust.length > 0) {
      const alive: FxDustParticle[] = [];
      for (const p of this.dust) {
        const elapsed = now - p.bornMs;
        if (elapsed >= p.ttlMs) continue;
        alive.push(p);
        dustActive = true;
        const t = elapsed / p.ttlMs;
        const dtSec = 0.016;
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.rot += p.vrot * dtSec;
        const alpha = (1 - t) * (1 - t) * (this.isDark ? 0.62 : 0.48);
        const rgb = p.useAlt ? this.accent.rgb2 : this.accent.rgb;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
        if (p.diamond) {
          const s = p.size * (1 - t * 0.35);
          ctx.beginPath();
          ctx.moveTo(0, -s * 1.4);
          ctx.lineTo(s * 0.65, 0);
          ctx.lineTo(0, s * 1.4);
          ctx.lineTo(-s * 0.65, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * (1 - t * 0.4), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      this.dust = alive;
    }

    // 7. 点击棱镜双环波纹
    let activeRipples = false;
    if (this.ripples.length > 0) {
      const nextRipples: ClickRipple[] = [];
      for (const rp of this.ripples) {
        const elapsed = now - rp.startMs;
        if (elapsed < 0) {
          nextRipples.push(rp);
          activeRipples = true;
          continue;
        }
        if (elapsed >= rp.durationMs) continue;
        nextRipples.push(rp);
        activeRipples = true;
        const t = elapsed / rp.durationMs;
        const eased = 1 - Math.pow(1 - t, 3);
        const rad = 6 + eased * rp.maxRadius;
        const alpha = (1 - t) * (1 - t) * (this.isDark ? 0.48 : 0.36);
        ctx.save();
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rad, 0, Math.PI * 2);
        ctx.lineWidth = 1.6 - t * 0.8;
        ctx.strokeStyle = `rgba(${this.accent.rgb}, ${alpha.toFixed(3)})`;
        ctx.stroke();
        if (t < 0.72) {
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rad * 0.60, 0, Math.PI * 2);
          ctx.lineWidth = 0.9;
          ctx.strokeStyle = `rgba(${this.accent.rgb2}, ${(alpha * 0.72).toFixed(3)})`;
          ctx.stroke();
        }
        ctx.restore();
      }
      this.ripples = nextRipples;
    }

    return (
      (!overlaySuppressed && (this.pointerOpacity > 0.008 || this.pointerDown)) ||
      trailActive ||
      dustActive ||
      activeRipples
    );
  }

  public destroy(): void {
    this.destroyed = true;
    this.composerAurora.destroy();
    this.conversationAurora.destroy();
    this.stopLoop();
    if (this.rectRefreshTimer !== null) {
      window.clearTimeout(this.rectRefreshTimer);
      this.rectRefreshTimer = null;
    }
    if (this.resizeDebounceTimer !== null) {
      window.clearTimeout(this.resizeDebounceTimer);
      this.resizeDebounceTimer = null;
    }
    if (this.layoutResumeTimer !== null) {
      window.clearTimeout(this.layoutResumeTimer);
      this.layoutResumeTimer = null;
    }
    while (this.disposers.length > 0) {
      try {
        this.disposers.pop()?.();
      } catch {
        // 忽略清理异常
      }
    }
    this.canvas?.remove();
    this.canvas = null;
    this.ctx = null;
  }
}
