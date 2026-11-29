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

import { isLightPrismTheme } from '../shared/themes.js';
import type { PrismAccentPreset, PrismMotionLevel, PrismThemeMode } from '../shared/types.js';

export type HorizonGlowState = 'idle' | 'working' | 'success' | 'warning' | 'error';

export const COMPOSER_AURORA_HOST_ID = 'agy-prism-l2-composer-aurora';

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
const AURORA_CANVAS_BLEED = 64;
const AURORA_PERIMETER_SAMPLES = 200;
const AURORA_MIN_FRAME_MS = 16;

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
    '[data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"]'
  );
  for (let i = 0; i < portals.length; i++) {
    const r = portals[i].getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    const z = Number.parseInt(window.getComputedStyle(portals[i]).zIndex, 10);
    if (Number.isFinite(z) && z > 0 && z < minPortalZ) minPortalZ = z;
  }

  const desired = Math.max(15, maxComposerZ + 1);
  return Math.max(1, Math.min(desired, minPortalZ - 1));
}

export interface ComposerAuroraOptions {
  themeMode: PrismThemeMode;
  accentPreset?: PrismAccentPreset;
  motionLevel: PrismMotionLevel;
  enabled: boolean;
}

export class ComposerAuroraOverlay {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private waveCanvas: HTMLCanvasElement | null = null;
  private waveCtx: CanvasRenderingContext2D | null = null;
  private observedEl: HTMLElement | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private rafId: number | null = null;
  private layoutResumeTimer: number | null = null;
  private layoutPauseUntilMs = 0;
  private state: HorizonGlowState = 'idle';
  private visualStage = 'idle';
  private fadeStartMs = 0;
  private holdUntilMs = 0;
  private fadeDurationMs = 1500;
  private masterOpacity = 0;
  private phase = 0;
  private lastTickMs = 0;
  private lastGeomCheckMs = 0;
  private targetSpeedRate = 1;
  private currentSpeedRate = 1;
  private destroyed = false;
  private lastGeomKey = '';
  private lastZIndex = -1;
  private canvasW = 0;
  private canvasH = 0;
  private geom: ComposerFrameGeometry | null = null;
  private outerSamples: PerimeterSample[] = [];
  private waveOuterPts: WavePoint[] = [];
  private waveMidPts: WavePoint[] = [];
  private wavePrimaryPts: WavePoint[] = [];
  private waveRimInnerPts: WavePoint[] = [];
  private readonly isDark: boolean;
  private readonly subtle: boolean;
  private readonly baseLapSec: number;
  private readonly workingStops: readonly RgbTriplet[];
  private activeStops: readonly RgbTriplet[];
  private readonly disposers: Array<() => void> = [];

  constructor(opts: ComposerAuroraOptions) {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    this.isDark =
      opts.themeMode === 'host'
        ? !document.body.classList.contains('theme-light')
        : !isLightPrismTheme(opts.themeMode);
    this.subtle = opts.motionLevel === 'subtle';
    this.baseLapSec = this.subtle ? AURORA_BASE_LAP_SEC_SUBTLE : AURORA_BASE_LAP_SEC_FULL;
    this.workingStops = buildSpectrumRgbStops(resolveAuroraSpectrum(opts.accentPreset));
    this.activeStops = this.workingStops;

    if (!opts.enabled || opts.motionLevel === 'off' || reducedMotion) {
      return;
    }

    document.getElementById(COMPOSER_AURORA_HOST_ID)?.remove();
    const canvas = document.createElement('canvas');
    canvas.id = COMPOSER_AURORA_HOST_ID;
    canvas.dataset.state = 'idle';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
      'position:fixed;left:0;top:0;pointer-events:none;z-index:18;display:none;will-change:transform;';
    canvas.style.setProperty('--aurora-speed-rate', '1');
    document.body.appendChild(canvas);

    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    const waveCanvas = document.createElement('canvas');
    this.waveCanvas = waveCanvas;
    this.waveCtx = waveCanvas.getContext('2d');

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        if (this.isActive()) this.syncGeometry();
      });
    }

    const onViewportChange = () => {
      if (this.isActive()) this.syncGeometry();
    };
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
    bind(window, 'resize', onViewportChange, { passive: true });
    bind(window, 'scroll', onViewportChange, { passive: true, capture: true });
    bind(document, 'visibilitychange', onVisChange);
  }

  private isActive(): boolean {
    return this.state !== 'idle' || this.masterOpacity > 0.004;
  }

  private setVisualStage(stage: string): void {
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
      // 运行中若因布局退避或可见性切换导致 rAF 暂停，再次收到 working 信号时自愈拉起循环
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

  private suspendVisual(): void {
    this.stopLoop();
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.canvasW, this.canvasH);
    }
    if (this.canvas && this.canvas.style.display !== 'none') {
      this.canvas.style.display = 'none';
    }
  }

  private ensureLoop(): void {
    if (this.destroyed || !this.canvas || !this.ctx || document.hidden) return;
    if (performance.now() < this.layoutPauseUntilMs) return;
    const synced = this.syncGeometry();
    if (synced && this.canvas.style.display === 'none') {
      this.canvas.style.display = 'block';
    }
    if (this.rafId !== null) return;
    this.lastTickMs = performance.now();
    const loop = (now: number) => {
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
      if (now - this.lastGeomCheckMs >= 140) {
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

  private syncGeometry(): boolean {
    if (!this.canvas || !this.ctx) return false;
    const el = findPrimaryComposerCard();
    if (!el) {
      if (this.canvas.style.display !== 'none') this.canvas.style.display = 'none';
      this.geom = null;
      return false;
    }
    if (el !== this.observedEl) {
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

    const geom = measureComposerFrameGeometry(el);
    if (!geom) {
      if (this.canvas.style.display !== 'none') this.canvas.style.display = 'none';
      this.geom = null;
      return false;
    }

    this.geom = geom;
    const { outer, inner } = geom;
    const geomKey = `${outer.x}|${outer.y}|${outer.w}|${outer.h}|${outer.r}|${inner.x}|${inner.y}|${inner.w}|${inner.h}|${inner.r}`;
    if (geomKey !== this.lastGeomKey) {
      this.lastGeomKey = geomKey;
      const cw = Math.ceil(outer.w + AURORA_CANVAS_BLEED * 2);
      const ch = Math.ceil(outer.h + AURORA_CANVAS_BLEED * 2);
      const nextDpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 1.5));
      this.canvasW = cw;
      this.canvasH = ch;
      this.canvas.style.width = `${cw}px`;
      this.canvas.style.height = `${ch}px`;
      this.canvas.style.transform = `translate3d(${outer.x - AURORA_CANVAS_BLEED}px, ${outer.y - AURORA_CANVAS_BLEED}px, 0)`;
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

      const ox = AURORA_CANVAS_BLEED;
      const oy = AURORA_CANVAS_BLEED;
      this.outerSamples = sampleRoundedRectPerimeter(ox, oy, outer.w, outer.h, outer.r, AURORA_PERIMETER_SAMPLES);
      const allocPts = () => this.outerSamples.map((pt) => ({ x: pt.x, y: pt.y }));
      this.waveOuterPts = allocPts();
      this.waveMidPts = allocPts();
      this.wavePrimaryPts = allocPts();
      this.waveRimInnerPts = allocPts();
    }

    const nextZ = resolveSafeOverlayZIndex(el);
    if (nextZ !== this.lastZIndex) {
      this.lastZIndex = nextZ;
      this.canvas.style.zIndex = String(nextZ);
    }

    if (this.canvas.style.display !== 'block' && this.isActive() && performance.now() >= this.layoutPauseUntilMs) {
      this.canvas.style.display = 'block';
    }
    return true;
  }

  private renderFrame(now: number, dt: number): boolean {
    const ctx = this.ctx;
    const geom = this.geom;
    if (!ctx || !geom || this.outerSamples.length === 0) {
      return this.state === 'working';
    }

    // 1. 顺滑追踪当前对话 TPS 速度倍率，相位单调连续递增（消除整圈取模导致的波浪相位跳变）
    this.currentSpeedRate += (this.targetSpeedRate - this.currentSpeedRate) * Math.min(1, dt * 6);
    this.phase += (dt * this.currentSpeedRate) / this.baseLapSec;

    // 2. 更新整体淡入 / 渐隐透明度状态机
    if (this.state === 'working') {
      this.masterOpacity = Math.min(1, this.masterOpacity + dt * 2.4);
    } else if (this.holdUntilMs > 0 && now < this.holdUntilMs) {
      this.masterOpacity = Math.min(1, this.masterOpacity + dt * 3.2);
    } else {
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
        ctx.clearRect(0, 0, this.canvasW, this.canvasH);
        return false;
      }
    }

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

    // 3. 构建单次连续圆锥渐变（复用于波浪离屏缓冲与主画布，零分段线段、零竖纹）
    const buildConicFill = (targetCtx: CanvasRenderingContext2D): CanvasGradient | string => {
      if (typeof targetCtx.createConicGradient === 'function') {
        const g = targetCtx.createConicGradient(conicPhase * Math.PI * 2, 0, 0);
        const stepCount = 24;
        for (let i = 0; i <= stepCount; i++) {
          const t = i / stepCount;
          const [r, gr, b] = samplePeriodicSpectrum(stops, t);
          g.addColorStop(t, `rgb(${r},${gr},${b})`);
        }
        return g;
      }
      const [r, gr, b] = stops[0];
      return `rgb(${r},${gr},${b})`;
    };

    const mainConicFill = buildConicFill(ctx);
    const waveCtx = this.waveCtx;
    const waveCanvas = this.waveCanvas;
    const waveConicFill = waveCtx ? buildConicFill(waveCtx) : mainConicFill;

    // 4. 采样多列顺向行波位移点集（外层漫射波浪晕 + 叠层二次浪带 + 主传播液态浪带 + 波峰流光脊）
    const outerAmp = this.subtle ? 10 : 16.5;
    const midAmp = this.subtle ? 7.5 : 12.2;
    const primaryAmp = this.subtle ? 6.5 : 10.8;
    const maxRidgeThick = this.subtle ? 1.8 : 2.8;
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
        ctx.globalAlpha = alpha;
        if (blurPx > 0 && 'filter' in ctx) {
          ctx.filter = `blur(${blurPx}px)`;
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
      ctx.globalAlpha = alpha;
      ctx.fillStyle = mainConicFill;
      ctx.fillRect(-fillSpanX, -fillSpanY, fillSpanX * 2, fillSpanY * 2);
      ctx.restore();
    };

    // 5. Pass 1: 多层传播波浪带（外层羽化浪晕 -> 叠层二次丝绸波 -> 主传播液态波 -> 游走波峰亮脊）
    const outerHaloAlpha = (this.isDark ? (this.subtle ? 0.28 : 0.42) : this.subtle ? 0.24 : 0.36) * op;
    compositeWaveLayer(this.waveOuterPts, null, outerHaloAlpha, this.subtle ? 7.5 : 10.5);

    const midWaveAlpha = (this.isDark ? (this.subtle ? 0.34 : 0.48) : this.subtle ? 0.28 : 0.42) * op;
    compositeWaveLayer(this.waveMidPts, null, midWaveAlpha, this.subtle ? 3.2 : 4.4);

    const primaryWaveAlpha = (this.isDark ? (this.subtle ? 0.44 : 0.62) : this.subtle ? 0.36 : 0.54) * op;
    compositeWaveLayer(this.wavePrimaryPts, null, primaryWaveAlpha, this.subtle ? 1.5 : 2.0);

    const crestRidgeAlpha = (this.isDark ? (this.subtle ? 0.28 : 0.40) : this.subtle ? 0.34 : 0.48) * op;
    compositeWaveLayer(
      this.wavePrimaryPts,
      this.waveRimInnerPts,
      crestRidgeAlpha,
      this.subtle ? 0.8 : 1.1,
      this.isDark ? 'lighter' : 'source-over'
    );

    // 6. Pass 2: 单次连续圆锥渐变铺满整圈内外框间隙 + 内侧柔亮光缘
    const channelAlpha = (this.isDark ? (this.subtle ? 0.58 : 0.82) : this.subtle ? 0.46 : 0.66) * op;
    ctx.save();
    traceRoundedRect(ctx, ox, oy, outer.w, outer.h, outer.r);
    ctx.clip();
    ctx.translate(cxBox, cyBox);
    ctx.scale(halfW, halfH);
    ctx.globalAlpha = channelAlpha;
    ctx.fillStyle = mainConicFill;
    ctx.fillRect(-fillSpanX, -fillSpanY, fillSpanX * 2, fillSpanY * 2);
    ctx.restore();

    const rimBoostAlpha = (this.isDark ? (this.subtle ? 0.28 : 0.40) : this.subtle ? 0.24 : 0.34) * op;
    ctx.save();
    traceRoundedRect(ctx, ix - 1.5, iy - 1.5, inner.w + 3, inner.h + 3, inner.r + 1.5);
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
    this.waveOuterPts = [];
    this.waveMidPts = [];
    this.wavePrimaryPts = [];
    this.waveRimInnerPts = [];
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
  model: { rgb: '20, 184, 166', hex: '#14b8a6', hex2: '#a78bfa', rgb2: '167, 139, 250', fg: '#042f2e' }
};

export function resolveAccentPalette(preset?: PrismAccentPreset): AccentPalette {
  return ACCENT_MAP[preset || 'prism'] || ACCENT_MAP.prism;
}

interface HostThemePalette {
  isDark: boolean;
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
    secondary: '#12151e',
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
    secondary: '#121d1b',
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
    secondary: '#121932',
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
    secondary: '#2e3440',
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

export function syncHostBodyThemeClass(themeMode: PrismThemeMode, enableHostTheme: boolean): () => void {
  const htmlEl = document.documentElement;
  const bodyEl = document.body;
  const origHadDark = bodyEl.classList.contains('theme-dark');
  const origHadLight = bodyEl.classList.contains('theme-light');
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
    bodyEl.classList.toggle('theme-dark', pal.isDark);
    bodyEl.classList.toggle('theme-light', !pal.isDark);
  }

  return () => {
    if (origHtmlTheme !== null) htmlEl.setAttribute('data-agy-prism-host-theme', origHtmlTheme);
    else htmlEl.removeAttribute('data-agy-prism-host-theme');
    htmlEl.style.colorScheme = origColorScheme;
    bodyEl.classList.toggle('theme-dark', origHadDark);
    bodyEl.classList.toggle('theme-light', origHadLight);
  };
}

export function buildFullHostThemeCss(
  themeMode: PrismThemeMode,
  accentPreset: PrismAccentPreset | undefined,
  enableHostTheme: boolean
): string {
  const accent = resolveAccentPalette(accentPreset);
  const foldCss = `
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
  `;

  if (!enableHostTheme || themeMode === 'host') {
    return foldCss;
  }

  const t = HOST_THEMES[themeMode];
  if (!t) return foldCss;

  return `
    ${foldCss}
    :root,
    html,
    body {
      color-scheme: ${t.isDark ? 'dark' : 'light'} !important;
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
      --card-border: ${t.cardBorder} !important;
      --border: ${t.border} !important;
      --shell: ${t.shell} !important;
      --glass: ${t.glass} !important;
      --glass-border: ${t.glassBorder} !important;
      --glass-highlight: ${t.glassHighlight} !important;
      --scrim: ${t.scrim} !important;
      --onyx-frame: ${t.onyxFrame} !important;
      --onyx-well: ${t.onyxWell} !important;
      --onyx-raised: ${t.onyxRaised} !important;
      --onyx-selected: ${t.onyxSelected} !important;
      --onyx-key: ${t.onyxKey} !important;
      --editor-code-block-background: ${t.codeBlockBg} !important;
      --home-glow: ${t.homeGlow} !important;
      --link: ${accent.hex} !important;
      --ring: ${accent.hex} !important;
      --agy-prism-accent-rgb: ${accent.rgb};
    }

    html,
    body {
      background-color: ${t.background} !important;
      color: ${t.foreground} !important;
    }

    .surface-composer-card {
      background-color: ${t.composerBg} !important;
      border-color: ${t.composerBorder} !important;
      box-shadow: 0 10px 28px rgba(0, 0, 0, ${t.isDark ? '0.32' : '0.07'}), inset 0 1px 0 rgba(255, 255, 255, ${t.isDark ? '0.05' : '0.65'}) !important;
      transition: border-color 180ms ease, box-shadow 200ms ease !important;
    }
    .surface-composer-card:focus-within {
      border-color: ${t.composerFocusBorder} !important;
      box-shadow: 0 0 0 1px rgba(${accent.rgb}, 0.28), 0 12px 32px rgba(${accent.rgb}, ${t.isDark ? '0.16' : '0.10'}) !important;
    }

    pre {
      background-color: ${t.codeBlockBg} !important;
      border-color: ${t.cardBorder} !important;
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

  private readonly disposers: Array<() => void> = [];
  private readonly accent: AccentPalette;
  private readonly isDark: boolean;
  private readonly fullMotion: boolean;
  private readonly reducedMotion: boolean;

  constructor(private readonly opts: PrismFxOptions) {
    this.accent = resolveAccentPalette(opts.accentPreset);
    this.isDark =
      opts.themeMode === 'host'
        ? !document.body.classList.contains('theme-light')
        : !isLightPrismTheme(opts.themeMode);
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    this.fullMotion = opts.motionLevel === 'full' && !this.reducedMotion;
    this.composerAurora = new ComposerAuroraOverlay({
      themeMode: opts.themeMode,
      accentPreset: opts.accentPreset,
      motionLevel: opts.motionLevel,
      enabled: opts.auroraEnabled ?? opts.enabled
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
      this.lastActivityMs = now;
      if (now < this.layoutPauseUntilMs) return;
      if (now - this.lastRectRefreshMs > 2600) {
        this.lastRectRefreshMs = now;
        scheduleRectRefresh();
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

    const bind = (t: EventTarget, name: string, fn: EventListener, options?: AddEventListenerOptions | boolean) => {
      t.addEventListener(name, fn, options);
      this.disposers.push(() => t.removeEventListener(name, fn, options));
    };

    bind(window, 'pointermove', onPointerMove as EventListener, { passive: true });
    bind(document, 'pointerleave', onPointerLeave as EventListener, { passive: true });
    bind(window, 'pointerdown', onPointerDown as EventListener, { passive: true });
    bind(window, 'pointerup', onPointerUp as EventListener, { passive: true });
    bind(window, 'resize', onResize as EventListener, { passive: true });
    bind(window, 'scroll', scheduleRectRefresh as EventListener, { passive: true, capture: true });
    bind(document, 'visibilitychange', onVisChange as EventListener);
    bind(window, 'blur', onBlur as EventListener);
  }

  /** 分栏展开/收起或窗口缩放期间瞬时退让全屏 FX 合成层，彻底避免 Chromium 瓦片重建白闪 */
  public pauseForLayoutShift(durationMs = 460): void {
    if (this.destroyed) return;
    this.composerAurora.pauseForLayoutShift(durationMs);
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
  }

  public setStreamingTps(tps: number | null | undefined): void {
    if (this.destroyed) return;
    this.composerAurora.setStreamingTps(tps);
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
      '[data-testid="conversation-row-sidebar"]',
      'pre',
      '[data-testid="assistant-message"]',
      '[data-testid="user-message"]'
    ].join(',');
    const nodes = document.querySelectorAll<HTMLElement>(selectors);
    const out: CachedTargetRect[] = [];
    for (let i = 0; i < nodes.length && out.length < 48; i++) {
      const el = nodes[i];
      if (el.closest('[data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"]')) continue;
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

  private drawFrame(now: number): boolean {
    const ctx = this.ctx;
    if (!ctx) return false;
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. 更新指针淡入淡出
    const targetOp = this.pointerActive && (this.pointerDown || now - this.lastActivityMs < FX_IDLE_SLEEP_MS) ? 1 : 0;
    this.pointerOpacity += (targetOp - this.pointerOpacity) * (targetOp > this.pointerOpacity ? 0.30 : 0.14);
    if (this.pointerOpacity < 0.008) this.pointerOpacity = 0;

    // 2. 局部低对比度微光学点阵（full 档位）
    if (this.fullMotion && this.pointerOpacity > 0.02) {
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

    // 3. 近场指针卡片 1px 棱镜边框扫光 + 极柔和径向玻璃内晕
    if (this.pointerOpacity > 0.02 && this.cachedRects.length > 0) {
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

    // 4. 彗星折射双色光带拖尾（full 档位）
    let trailActive = false;
    if (this.fullMotion && this.trail.length > 1) {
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

    // 5. 按住聚能旋转光环（按下鼠标时围绕光标流转）
    if (this.pointerDown && this.pointerActive && this.fullMotion) {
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

    return this.pointerOpacity > 0.008 || this.pointerDown || trailActive || dustActive || activeRipples;
  }

  public destroy(): void {
    this.destroyed = true;
    this.composerAurora.destroy();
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
