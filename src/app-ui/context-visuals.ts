// 上下文占比 9 种光学可视化渲染引擎（净室自研，零外部依赖）
// 1. 全部 9 种样式共享唯一权威水位调色盘 resolveContextTone(pct)（<60% 青蓝 / 60-79% 琥珀 / ≥80% 珊瑚玫红）
// 2. 全部 9 种样式均支持无交互时持续自动播放的细腻光学动效（Canvas 持续微澜/流沙 + SVG/CSS 流光/波扫/脉动）

import { normalizePluginLocale, pickLocaleText } from '../i18n/locale-utils.js';
import type { ContextCategoryItem } from '../shared/types.js';
import { ContextVialCanvas, resolveContextTone, type ContextTone } from './flask-vial.js';

export type ContextVizStyle =
  | 'prism'
  | 'vial'
  | 'orb'
  | 'grid'
  | 'gauge'
  | 'bars'
  | 'rings'
  | 'hourglass'
  | 'star';

export interface ContextVizSpec {
  id: ContextVizStyle;
  label: string;
  short: string;
  desc: string;
}

export const CONTEXT_VIZ_SPECS: readonly ContextVizSpec[] = [
  { id: 'prism', label: '品牌三棱镜', short: '棱镜', desc: '与插件图标一致的多面折射晶体，内部液面实时呼吸并折射光谱' },
  { id: 'vial', label: '光学试管', short: '试管', desc: '硼硅圆底玻璃试管与实时液面微澜' },
  { id: 'orb', label: '流体水球', short: '水球', desc: '球形玻璃罩内双层流体波与焦散光晕' },
  { id: 'grid', label: '晶格矩阵', short: '晶格', desc: '10×10 光学微晶格波扫矩阵，每格代表 1%' },
  { id: 'gauge', label: '精密仪表', short: '仪表', desc: '240° 刻度仪表弧与脉冲游标流光' },
  { id: 'bars', label: '光谱阶梯', short: '光阶', desc: '12 节同色系持续充能阶梯能量柱' },
  { id: 'rings', label: '同心双环', short: '双环', desc: '外环上下文占比与扫描光环 + 内环缓存命中' },
  { id: 'hourglass', label: '折光沙漏', short: '沙漏', desc: '上腔剩余空间与下腔持续下落微光流沙' },
  { id: 'star', label: '四芒星晶', short: '四芒星', desc: '3D 刻面光学四芒星晶体，内部液面随上下文余量实时充能并折射星芒' }
] as const;

const CONTEXT_VIZ_I18N: Record<
  ContextVizStyle,
  readonly [string, string, string, string, string, string]
> = {
  // [labelTw, shortTw, descTw, labelEn, shortEn, descEn]
  prism: ['品牌三稜鏡', '稜鏡', '與外掛圖示一致的多面折射晶體，內部液面即時呼吸並折射光譜', 'Brand Prism', 'Prism', 'Faceted crystal prism with live liquid level and spectrum refraction'],
  vial: ['光學試管', '試管', '硼矽圓底玻璃試管與即時液面微瀾', 'Optical Vial', 'Vial', 'Borosilicate glass vial with live liquid ripples'],
  orb: ['流體水球', '水球', '球形玻璃罩內雙層流體波與焦散光暈', 'Fluid Orb', 'Orb', 'Glass sphere with dual fluid waves and caustic glow'],
  grid: ['晶格矩陣', '晶格', '10×10 光學微晶格波掃矩陣，每格代表 1%', 'Lattice Grid', 'Grid', '10×10 optical lattice matrix, 1% per cell'],
  gauge: ['精密儀表', '儀表', '240° 刻度儀表弧與脈衝游標流光', 'Precision Gauge', 'Gauge', '240° dial arc with animated pulse cursor'],
  bars: ['光譜階梯', '光階', '12 節同色系持續充能階梯能量柱', 'Spectrum Bars', 'Bars', '12-step monochrome charging energy bars'],
  rings: ['同心雙環', '雙環', '外環上下文占比與掃描光環 + 內環快取命中', 'Dual Rings', 'Rings', 'Outer context ring with scanner + inner cache hit ring'],
  hourglass: ['折光沙漏', '沙漏', '上腔剩餘空間與下腔持續下落微光流沙', 'Refraction Hourglass', 'Hourglass', 'Remaining space above with glowing falling sand below'],
  star: ['四芒星晶', '四芒星', '3D 刻面光學四芒星晶體，內部液面隨上下文餘量即時充能並折射星芒', 'Four-Point Star', 'Star', '3D faceted star crystal refracting live context capacity']
};

export function getContextVizLocalized(
  spec: ContextVizSpec,
  locale?: string | null
): { label: string; short: string; desc: string } {
  const norm = normalizePluginLocale(locale);
  const row = CONTEXT_VIZ_I18N[spec.id];
  if (norm === 'en') return { label: row[3], short: row[4], desc: row[5] };
  if (norm === 'zh-TW') return { label: row[0], short: row[1], desc: row[2] };
  return { label: spec.label, short: spec.short, desc: spec.desc };
}

export interface ContextVizData {
  pct: number;
  usedTokens: number;
  maxTokens: number;
  cacheHitRate: number;
  categories: ContextCategoryItem[];
  isDark: boolean;
  animated: boolean;
  locale?: string;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function esc(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtShort(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(abs / 1_000).toFixed(1)}K`;
  return `${Math.round(abs)}`;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = Number.parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a: string, b: string, t: number): string {
  const k = clamp(t, 0, 1);
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const r = Math.round(r1 + (r2 - r1) * k);
  const g = Math.round(g1 + (g2 - g1) * k);
  const bl = Math.round(b1 + (b2 - b1) * k);
  return `rgb(${r}, ${g}, ${bl})`;
}

/** 根据统一水位色盘生成平滑的同色系三段插值颜色（0 = 深部，0.5 = 主色，1 = 亮部） */
function sampleToneGradient(tone: ContextTone, t: number): string {
  const k = clamp(t, 0, 1);
  if (k <= 0.5) return mixHex(tone.deep, tone.mid, k * 2);
  return mixHex(tone.mid, tone.light, (k - 0.5) * 2);
}

// ---------------------------------------------------------------------------
// 方案 2：2D Canvas 流体水晶球（持续无交互缓波 + 重力呼吸摇曳 + 焦散脉动 + 气泡）
// ---------------------------------------------------------------------------
interface OrbBubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
  alpha: number;
}

/** 交互式 2D Canvas 水位可视化基类：统一事件、rAF 调度、断开自清理、减少动效与 DPR 同步。@author wangrong */
abstract class BaseInteractiveCanvas {
  protected readonly ctx: CanvasRenderingContext2D;
  protected rafId: number | null = null;
  protected currentPct = 0;
  protected targetPct = 0;
  protected initialized = false;
  protected phase = 0;
  protected isDark: boolean;
  protected animated = true;
  protected destroyed = false;

  constructor(
    protected readonly canvas: HTMLCanvasElement,
    isDark: boolean,
    opts?: { cursorPointer?: boolean; trackEnter?: boolean }
  ) {
    const c = canvas.getContext('2d');
    if (!c) throw new Error('2D canvas unavailable');
    this.ctx = c;
    this.isDark = isDark;
    if (opts?.cursorPointer) canvas.style.cursor = 'pointer';
    if (opts?.trackEnter) canvas.addEventListener('mouseenter', this.boundEnter);
    canvas.addEventListener('mousemove', this.boundMove);
    canvas.addEventListener('mouseleave', this.boundLeave);
    canvas.addEventListener('click', this.boundClick);
    document.addEventListener('visibilitychange', this.boundVisibility);
  }

  private readonly boundVisibility = () => {
    if (!document.hidden && this.animated && !this.destroyed) this.wake();
  };
  private readonly boundEnter = () => { this.onPointerEnter(); };
  private readonly boundMove = (ev: MouseEvent) => { this.onPointerMove(ev); };
  private readonly boundLeave = () => { this.onPointerLeave(); };
  private readonly boundClick = () => { this.onPointerClick(); };

  protected onPointerEnter(): void { /* 子类按需覆写 */ }
  protected abstract onPointerMove(ev: MouseEvent): void;
  protected abstract onPointerLeave(): void;
  protected abstract onPointerClick(): void;
  protected onUpdate(_prevPct: number, _nextPct: number, _wasInitialized: boolean): void { /* 子类按需覆写 */ }
  protected onAnimationDisabled(): void { /* 子类按需清理粒子 */ }
  protected isIdleFrame(): boolean { return false; }
  protected abstract step(dt: number): void;
  protected abstract render(): void;

  protected prepareCanvas(w: number, h: number): CanvasRenderingContext2D {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return ctx;
  }

  protected stepSparksAndRings(sparks: PrismSpark[], rings: PrismPulseRing[], dt: number, damping: number): void {
    const damp = Math.exp(-dt * damping);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= damp;
      sp.vy *= damp;
      sp.life -= dt * 1.35;
      if (sp.life <= 0) sparks.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.r += (rg.maxR - rg.r) * Math.min(1, dt * 5.2);
      rg.life -= dt * 1.65;
      if (rg.life <= 0) rings.splice(i, 1);
    }
  }

  update(pct: number, isDark: boolean, animated: boolean): void {
    this.isDark = isDark;
    const prev = this.currentPct;
    const next = clamp(pct, 0, 100);
    this.targetPct = next;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    this.animated = animated && !reduced;
    const wasInit = this.initialized;
    if (!wasInit) {
      this.initialized = true;
      this.currentPct = next;
    }
    this.onUpdate(prev, next, wasInit);
    if (!this.animated) {
      this.currentPct = next;
      this.onAnimationDisabled();
      this.stop();
      this.render();
      return;
    }
    this.render();
    this.wake();
  }

  destroy(): void {
    this.destroyed = true;
    this.stop();
    this.canvas.removeEventListener('mouseenter', this.boundEnter);
    this.canvas.removeEventListener('mousemove', this.boundMove);
    this.canvas.removeEventListener('mouseleave', this.boundLeave);
    this.canvas.removeEventListener('click', this.boundClick);
    document.removeEventListener('visibilitychange', this.boundVisibility);
  }

  protected stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  protected wake(): void {
    if (this.destroyed || !this.animated || this.rafId !== null) return;
    let last = performance.now();
    const tick = (now: number) => {
      if (this.destroyed || !this.animated || document.hidden) {
        this.rafId = null;
        return;
      }
      // 宿主 DOM 若意外卸载 canvas 而未调 destroy，自动断开避免 rAF 与 visibilitychange 永久泄漏
      if (!this.canvas.isConnected) {
        this.destroy();
        return;
      }
      const elapsedMs = now - last;
      if (this.isIdleFrame() && elapsedMs < 32) {
        this.rafId = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.004, elapsedMs / 1000));
      last = now;
      this.step(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }
}

class LiquidOrbCanvas extends BaseInteractiveCanvas {
  private energy = 0.4;
  private tilt = 0;
  private tiltVel = 0;
  private targetTilt = 0;
  private hovering = false;
  private bubbles: OrbBubble[] = [];

  constructor(canvas: HTMLCanvasElement, isDark: boolean) {
    super(canvas, isDark, { cursorPointer: true });
    this.render();
  }

  protected onPointerMove(ev: MouseEvent): void {
    if (!this.animated) return;
    this.hovering = true;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const norm = ((ev.clientX - rect.left) / rect.width - 0.5) * 2;
    this.targetTilt = clamp(norm, -1, 1) * 0.24;
    this.energy = Math.min(1.2, this.energy + 0.04);
    this.wake();
  }

  protected onPointerLeave(): void {
    this.hovering = false;
    this.targetTilt = 0;
    this.wake();
  }

  protected onPointerClick(): void {
    if (!this.animated) return;
    this.energy = Math.min(1.4, this.energy + 0.8);
    this.tiltVel += (Math.random() > 0.5 ? 1 : -1) * 1.4;
    this.spawnBubbles(5);
    this.wake();
  }

  protected override onUpdate(_prev: number, next: number, wasInit: boolean): void {
    if (!wasInit) {
      this.energy = this.animated ? 0.62 : 0;
    } else {
      this.energy = Math.min(1.2, this.energy + 0.25);
    }
    if (this.animated && this.bubbles.length < 7 && next > 4) {
      this.spawnBubbles(7);
    }
  }

  protected override onAnimationDisabled(): void {
    this.bubbles = [];
  }

  private spawnBubbles(count: number): void {
    for (let i = 0; i < count; i++) {
      if (this.bubbles.length >= 18) break;
      this.bubbles.push({
        x: 38 + Math.random() * 52,
        y: 102 - Math.random() * 16,
        r: 1.1 + Math.random() * 1.9,
        vy: 16 + Math.random() * 22,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.42 + Math.random() * 0.45
      });
    }
  }

  protected step(dt: number): void {
    this.currentPct += (this.targetPct - this.currentPct) * Math.min(1, dt * 6.5);
    this.phase += dt * (2.6 + this.energy * 2.2);
    // 无交互时保持明显且优雅的波浪与轻柔重力摇曳
    this.energy = Math.max(0.32, this.energy * Math.exp(-dt * 1.1));

    const goalTilt = this.hovering ? this.targetTilt : Math.sin(this.phase * 0.28) * 0.065;
    const acc = (goalTilt - this.tilt) * 24 - this.tiltVel * 4.8;
    this.tiltVel += acc * dt;
    this.tilt += this.tiltVel * dt;

    const r = 52;
    const cy = 64;
    const frac = clamp(this.currentPct / 100, 0, 1);
    const surfaceY = cy + r - frac * (r * 2);

    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.y -= b.vy * dt;
      b.x += Math.sin(this.phase * 1.5 + b.phase) * 6 * dt;
      if (b.y < surfaceY + 4 || b.y < cy - r + 4) {
        this.bubbles.splice(i, 1);
      }
    }
    if (this.currentPct > 4 && this.bubbles.length < 9 && Math.random() < dt * 3.0) {
      this.spawnBubbles(1);
    }
  }

  protected render(): void {
    const w = 128;
    const h = 128;
    const ctx = this.prepareCanvas(w, h);

    const cx = w / 2;
    const cy = h / 2;
    const r = 52;
    const tone = resolveContextTone(this.currentPct);
    const frac = clamp(this.currentPct / 100, 0, 1);
    const breathe = 0.82 + Math.sin(this.phase * 0.8) * 0.18;

    // 底部柔和呼吸光晕
    const aura = ctx.createRadialGradient(cx, cy + r - 4, 4, cx, cy + r - 2, r * 0.92);
    aura.addColorStop(0, tone.glow);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = breathe;
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r + 1, r * 0.78, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 玻璃球内腔底色
    const innerBg = ctx.createRadialGradient(cx - 14, cy - 16, 6, cx, cy, r);
    if (this.isDark) {
      innerBg.addColorStop(0, 'rgba(255,255,255,0.08)');
      innerBg.addColorStop(0.7, 'rgba(15,23,42,0.48)');
      innerBg.addColorStop(1, 'rgba(2,6,23,0.72)');
    } else {
      innerBg.addColorStop(0, 'rgba(255,255,255,0.96)');
      innerBg.addColorStop(0.7, 'rgba(226,232,240,0.52)');
      innerBg.addColorStop(1, 'rgba(148,163,184,0.28)');
    }
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = innerBg;
    ctx.fill();

    // 球内裁切并绘制双层液面与气泡
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
    ctx.clip();

    const surfaceBaseY = cy + r - 2 - frac * (r * 2 - 4);
    const amp = this.animated
      ? (2.2 + this.energy * 2.6) * Math.sin(Math.min(1, frac * 2.2) * Math.PI * 0.5)
      : 0.8;

    const drawWave = (phaseShift: number, ampScale: number, fill: string | CanvasGradient, yBias: number) => {
      ctx.beginPath();
      ctx.moveTo(cx - r - 4, cy + r + 6);
      for (let x = cx - r - 2; x <= cx + r + 2; x += 3) {
        const normX = (x - cx) / r;
        const slope = normX * this.tilt * 16;
        const wave =
          Math.sin(normX * 3.4 + this.phase + phaseShift) * amp * ampScale +
          Math.cos(normX * 5.6 - this.phase * 0.72 + phaseShift) * amp * 0.38 * ampScale;
        const y = surfaceBaseY + yBias + slope + wave;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(cx + r + 4, cy + r + 6);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };

    if (frac > 0.005) {
      drawWave(1.9, 0.78, tone.backWave, -1.8);

      const liqGrad = ctx.createLinearGradient(cx, surfaceBaseY - 4, cx, cy + r);
      liqGrad.addColorStop(0, tone.light);
      liqGrad.addColorStop(0.45, tone.mid);
      liqGrad.addColorStop(1, tone.deep);
      drawWave(0, 1, liqGrad, 0);

      // 液面高光边沿
      ctx.beginPath();
      for (let x = cx - r; x <= cx + r; x += 3) {
        const normX = (x - cx) / r;
        const slope = normX * this.tilt * 16;
        const wave =
          Math.sin(normX * 3.4 + this.phase) * amp +
          Math.cos(normX * 5.6 - this.phase * 0.72) * amp * 0.38;
        const y = surfaceBaseY + slope + wave;
        if (x === cx - r) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = tone.rim;
      ctx.globalAlpha = 0.76;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // 底部呼吸焦散亮斑
      const caustic = ctx.createRadialGradient(
        cx + Math.sin(this.phase * 0.5) * 6,
        cy + r - 9,
        2,
        cx,
        cy + r - 7,
        r * 0.58
      );
      caustic.addColorStop(0, `rgba(255,255,255,${(0.32 + breathe * 0.16).toFixed(2)})`);
      caustic.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = caustic;
      ctx.beginPath();
      ctx.ellipse(cx, cy + r - 9, r * 0.46, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      for (const b of this.bubbles) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${b.alpha.toFixed(2)})`;
        ctx.fill();
      }
    }

    ctx.restore();

    // 菲涅耳球面高光弧
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 3.8, Math.PI * 1.08, Math.PI * 1.46);
    ctx.strokeStyle = this.isDark ? 'rgba(255,255,255,0.48)' : 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r - 4.5, Math.PI * 0.14, Math.PI * 0.38);
    ctx.strokeStyle = this.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.52)';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = this.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(100,116,139,0.34)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 居中磨砂读数胶囊
    const pillW = 50;
    const pillH = 23;
    ctx.beginPath();
    ctx.roundRect(cx - pillW / 2, cy - pillH / 2, pillW, pillH, 11.5);
    ctx.fillStyle = this.isDark ? 'rgba(15, 18, 26, 0.74)' : 'rgba(255, 255, 255, 0.86)';
    ctx.fill();
    ctx.strokeStyle = this.isDark ? 'rgba(255,255,255,0.18)' : 'rgba(148,163,184,0.34)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = this.isDark ? '#f8fafc' : '#0f172a';
    ctx.font = '700 12.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(this.currentPct)}%`, cx, cy + 0.5);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// 方案 7：2D Canvas 折光沙漏（持续落沙 + 顶点溅落光尘 + 沙体辉光呼吸）
// ---------------------------------------------------------------------------
interface SandGrain {
  y: number;
  xOff: number;
  vy: number;
  r: number;
  alpha: number;
}

interface SandSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  r: number;
}

class RefractionHourglassCanvas extends BaseInteractiveCanvas {
  private grains: SandGrain[] = [];
  private sparks: SandSpark[] = [];
  private hovering = false;
  private pointerNormX = 0;
  private pulseRing = 0;

  constructor(canvas: HTMLCanvasElement, isDark: boolean) {
    super(canvas, isDark, { trackEnter: true });
    this.render();
  }

  protected override onPointerEnter(): void {
    this.hovering = true;
    this.wake();
  }

  protected onPointerMove(ev: MouseEvent): void {
    const r = this.canvas.getBoundingClientRect();
    if (r.width > 0) {
      this.pointerNormX = clamp(((ev.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
    }
    this.hovering = true;
    this.wake();
  }

  protected onPointerLeave(): void {
    this.hovering = false;
    this.pointerNormX = 0;
  }

  protected onPointerClick(): void {
    if (!this.animated) return;
    this.pulseRing = 1;
    for (let i = 0; i < 8; i++) {
      this.sparks.push({
        x: 62 + (Math.random() - 0.5) * 8,
        y: 66 + Math.random() * 14,
        vx: (Math.random() - 0.5) * 62,
        vy: -(18 + Math.random() * 26),
        life: 1,
        r: 1 + Math.random() * 1.1
      });
    }
    this.wake();
  }

  protected override onAnimationDisabled(): void {
    this.grains = [];
    this.sparks = [];
  }

  protected step(dt: number): void {
    const speedBoost = this.hovering ? 1.85 : 1;
    this.phase += dt * 3.0 * speedBoost;
    if (this.pulseRing > 0) this.pulseRing = Math.max(0, this.pulseRing - dt * 1.8);
    this.currentPct += (this.targetPct - this.currentPct) * Math.min(1, dt * 6);
    const neckY = 64;
    const botY = 115;
    const frac = clamp(this.currentPct / 100, 0, 1);
    const botTopY = botY - Math.sqrt(frac) * 42;

    const maxGrains = this.hovering ? 22 : 14;
    if (frac < 0.99 && this.grains.length < maxGrains && Math.random() < dt * (20 * speedBoost)) {
      this.grains.push({
        y: neckY,
        xOff: (Math.random() - 0.5) * 2.6 + this.pointerNormX * 1.6,
        vy: (44 + Math.random() * 28) * speedBoost,
        r: 0.9 + Math.random() * 0.9,
        alpha: 0.65 + Math.random() * 0.35
      });
    }
    for (let i = this.grains.length - 1; i >= 0; i--) {
      const g = this.grains[i];
      g.y += g.vy * dt;
      g.xOff += this.pointerNormX * 8 * dt;
      if (g.y >= botTopY) {
        this.grains.splice(i, 1);
        if (this.sparks.length < 18) {
          this.sparks.push({
            x: 62 + g.xOff * 0.5 + (Math.random() - 0.5) * 4,
            y: botTopY,
            vx: (Math.random() - 0.5) * (this.hovering ? 36 : 26),
            vy: -(10 + Math.random() * 16),
            life: 1,
            r: 0.8 + Math.random() * 0.8
          });
        }
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 46 * dt;
      sp.life -= dt * 2.2;
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }
  }

  protected render(): void {
    const w = 124;
    const h = 128;
    const ctx = this.prepareCanvas(w, h);

    const cx = w / 2;
    const topY = 13;
    const midY = 64;
    const botY = 115;
    const halfW = 34;
    const neckHalf = 3.4;
    const frac = clamp(this.currentPct / 100, 0, 1);
    const remFrac = 1 - frac;
    const tone = resolveContextTone(this.currentPct);
    const shimmer = 0.75 + Math.sin(this.phase) * 0.25;

    const traceUpper = () => {
      ctx.beginPath();
      ctx.moveTo(cx - halfW, topY);
      ctx.lineTo(cx + halfW, topY);
      ctx.bezierCurveTo(cx + halfW, topY + 24, cx + neckHalf, midY - 13, cx + neckHalf, midY);
      ctx.lineTo(cx - neckHalf, midY);
      ctx.bezierCurveTo(cx - neckHalf, midY - 13, cx - halfW, topY + 24, cx - halfW, topY);
      ctx.closePath();
    };

    const traceLower = () => {
      ctx.beginPath();
      ctx.moveTo(cx - neckHalf, midY);
      ctx.lineTo(cx + neckHalf, midY);
      ctx.bezierCurveTo(cx + neckHalf, midY + 13, cx + halfW, botY - 24, cx + halfW, botY);
      ctx.lineTo(cx - halfW, botY);
      ctx.bezierCurveTo(cx - halfW, botY - 24, cx - neckHalf, midY + 13, cx - neckHalf, midY);
      ctx.closePath();
    };

    // 底部柔和呼吸光晕 + 鼠标聚焦偏折辉光 + 点击流沙星环
    const aura = ctx.createRadialGradient(cx + this.pointerNormX * 8, botY - 6, 4, cx, botY - 4, this.hovering ? 44 : 38);
    aura.addColorStop(0, tone.glow);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = (this.hovering ? 0.78 : 0.55) + shimmer * 0.35;
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(cx, botY - 2, this.hovering ? 38 : 34, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    if (this.pulseRing > 0.02) {
      ctx.globalAlpha = this.pulseRing * 0.75;
      ctx.strokeStyle = tone.light;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, midY, (1 - this.pulseRing) * 46 + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    const glassFill = this.isDark ? 'rgba(255,255,255,0.045)' : 'rgba(241,245,249,0.72)';
    traceUpper();
    ctx.fillStyle = glassFill;
    ctx.fill();
    traceLower();
    ctx.fillStyle = glassFill;
    ctx.fill();

    // 上腔剩余晶沙
    if (remFrac > 0.01) {
      ctx.save();
      traceUpper();
      ctx.clip();
      const sandH = Math.pow(remFrac, 0.72) * (midY - topY - 4);
      const sandTop = midY - sandH;
      const gTop = ctx.createLinearGradient(cx, sandTop, cx, midY);
      gTop.addColorStop(0, this.isDark ? 'rgba(148,163,184,0.44)' : 'rgba(148,163,184,0.52)');
      gTop.addColorStop(1, this.isDark ? 'rgba(100,116,139,0.22)' : 'rgba(100,116,139,0.26)');
      ctx.beginPath();
      ctx.moveTo(cx - halfW, sandTop);
      ctx.quadraticCurveTo(cx, sandTop + 3.5 + Math.sin(this.phase) * 0.6, cx + halfW, sandTop);
      ctx.lineTo(cx + halfW, midY);
      ctx.lineTo(cx - halfW, midY);
      ctx.closePath();
      ctx.fillStyle = gTop;
      ctx.fill();
      ctx.restore();
    }

    // 下腔已占同色系流沙堆 + 细沙流 + 溅落微粒
    ctx.save();
    traceLower();
    ctx.clip();
    if (frac > 0.01) {
      const moundH = Math.sqrt(frac) * (botY - midY - 4);
      const peakY = botY - moundH;
      const sideY = botY - moundH * 0.56;
      const gBot = ctx.createLinearGradient(cx, peakY, cx, botY);
      gBot.addColorStop(0, tone.light);
      gBot.addColorStop(0.48, tone.mid);
      gBot.addColorStop(1, tone.deep);
      ctx.beginPath();
      ctx.moveTo(cx - halfW - 2, botY + 2);
      ctx.lineTo(cx - halfW - 2, sideY);
      ctx.quadraticCurveTo(cx, peakY - 4, cx + halfW + 2, sideY);
      ctx.lineTo(cx + halfW + 2, botY + 2);
      ctx.closePath();
      ctx.fillStyle = gBot;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx - 14, sideY + 1);
      ctx.quadraticCurveTo(cx, peakY - 2, cx + 14, sideY + 1);
      ctx.strokeStyle = tone.rim;
      ctx.globalAlpha = 0.48 + shimmer * 0.32;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (frac < 0.99) {
      const streamEnd = botY - Math.sqrt(frac) * (botY - midY - 6);
      ctx.strokeStyle = tone.light;
      ctx.globalAlpha = 0.36 + shimmer * 0.16;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, midY);
      ctx.lineTo(cx, streamEnd);
      ctx.stroke();
      ctx.globalAlpha = 1;

      for (const g of this.grains) {
        ctx.beginPath();
        ctx.arc(cx + g.xOff, g.y, g.r, 0, Math.PI * 2);
        ctx.fillStyle = tone.rim;
        ctx.globalAlpha = g.alpha;
        ctx.fill();
      }
      for (const sp of this.sparks) {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fillStyle = tone.rim;
        ctx.globalAlpha = clamp(sp.life, 0, 1) * 0.85;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    const strokeCol = this.isDark ? 'rgba(255,255,255,0.24)' : 'rgba(100,116,139,0.38)';
    traceUpper();
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    traceLower();
    ctx.stroke();

    const capGrad = ctx.createLinearGradient(cx - halfW - 5, 0, cx + halfW + 5, 0);
    if (this.isDark) {
      capGrad.addColorStop(0, '#475569');
      capGrad.addColorStop(0.5, '#cbd5e1');
      capGrad.addColorStop(1, '#475569');
    } else {
      capGrad.addColorStop(0, '#94a3b8');
      capGrad.addColorStop(0.5, '#e2e8f0');
      capGrad.addColorStop(1, '#94a3b8');
    }
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.roundRect(cx - halfW - 4, topY - 4, (halfW + 4) * 2, 4, 2);
    ctx.roundRect(cx - halfW - 4, botY, (halfW + 4) * 2, 4, 2);
    ctx.fill();

    // 居中读数微丸
    ctx.beginPath();
    ctx.roundRect(cx - 22, midY - 10, 44, 20, 10);
    ctx.fillStyle = this.isDark ? 'rgba(15, 18, 26, 0.86)' : 'rgba(255, 255, 255, 0.92)';
    ctx.fill();
    ctx.strokeStyle = this.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(148,163,184,0.34)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = this.isDark ? '#f8fafc' : '#0f172a';
    ctx.font = '700 11px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(this.currentPct)}%`, cx, midY + 0.5);
  }
}

// ---------------------------------------------------------------------------
// 方案 3/4/5/6：统一权威配色 + 无交互持续光学动效（晶格 / 仪表弧 / 棱镜柱 / 同心双环）
// ---------------------------------------------------------------------------
function renderGridHtml(data: ContextVizData): string {
  const pct = clamp(data.pct, 0, 100);
  const filledCount = Math.round(pct);
  const tone = resolveContextTone(pct);
  const cats = data.categories;
  const max = data.maxTokens || 1;

  // 悬停仍展示对应分类明细，但所有激活晶格严格统一为权威水位同色系深→亮平滑渐变
  const cellTips: string[] = [];
  if (cats.length > 0 && filledCount > 0) {
    for (const c of cats) {
      const count = Math.max(1, Math.round((c.tokens / max) * 100));
      for (let k = 0; k < count && cellTips.length < filledCount; k++) {
        cellTips.push(`${c.label} · ${fmtShort(c.tokens)} (${c.percent}%)`);
      }
    }
  }
  while (cellTips.length < filledCount) {
    cellTips.push(pickLocaleText(data.locale, `已占用 ${Math.round(pct)}%`, `Used ${Math.round(pct)}%`));
  }

  const emptyBg = data.isDark ? 'rgba(255,255,255,0.075)' : 'rgba(15,23,42,0.075)';
  const cells = Array.from({ length: 100 }, (_, i) => {
    const active = i < filledCount;
    const isTip = active && i === filledCount - 1;
    const row = Math.floor(i / 10);
    const col = i % 10;
    const gradT = filledCount > 1 ? i / (filledCount - 1) : 0.5;
    const colRgb = active ? sampleToneGradient(tone, gradT) : emptyBg;
    const title = active ? cellTips[i] : pickLocaleText(data.locale, `空闲格 #${i + 1}`, `Free cell #${i + 1}`);
    const delaySec = ((row + col) * 0.14).toFixed(2);
    const animStyle =
      active && data.animated
        ? isTip
          ? `box-shadow:0 0 7px ${tone.light};`
          : `animation-delay:${delaySec}s;`
        : '';
    const cls = active
      ? isTip
        ? 'cviz-cell is-tip'
        : data.animated
          ? 'cviz-cell is-wave'
          : 'cviz-cell'
      : 'cviz-cell';
    return `<span class="${cls}" style="background:${colRgb};${animStyle}" title="${esc(title)}"></span>`;
  }).join('');

  const gridTitle = pickLocaleText(
    data.locale,
    '10×10 光学晶格 · 每格代表 1% 上下文',
    '10×10 optical lattice · 1% context per cell'
  );
  const gridCellsUnit = pickLocaleText(data.locale, `${filledCount}/100 格`, `${filledCount}/100 cells`);
  return `
    <div class="cviz-grid-box" title="${esc(gridTitle)}">
      <div class="cviz-grid-10">${cells}</div>
      <div class="cviz-mini-foot">
        <span style="color:${tone.accent};font-weight:700;">${Math.round(pct)}%</span>
        <span>${gridCellsUnit}</span>
      </div>
    </div>
  `;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const sweep = endAngle - startAngle;
  const largeArc = sweep > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function renderGaugeHtml(data: ContextVizData): string {
  const pct = clamp(data.pct, 0, 100);
  const tone = resolveContextTone(pct, data.locale);
  const cx = 64;
  const cy = 68;
  const r = 48;
  const startAng = -120;
  const totalSpan = 240;
  const endAng = startAng + (pct / 100) * totalSpan;
  const trackCol = data.isDark ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.09)';
  const tickCol = data.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.22)';
  const txtCol = data.isDark ? '#f8fafc' : '#0f172a';
  const mutCol = data.isDark ? '#989fae' : '#64748b';

  const ticks = Array.from({ length: 21 }, (_, i) => {
    const a = startAng + (i / 20) * totalSpan;
    const major = i % 5 === 0 || i === 12 || i === 16;
    const p1 = polarToCartesian(cx, cy, r - (major ? 10.5 : 7.5), a);
    const p2 = polarToCartesian(cx, cy, r - 5, a);
    const col = i === 16 ? '#fb7185' : i === 12 ? '#fbbf24' : tickCol;
    return `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${col}" stroke-width="${major ? 1.4 : 0.85}" stroke-linecap="round" />`;
  }).join('');

  const activeEnd = Math.max(startAng + 2, endAng);
  const activePath = describeArc(cx, cy, r, startAng, activeEnd);
  const knob = polarToCartesian(cx, cy, r, activeEnd);

  return `
    <svg class="cviz-svg" viewBox="0 0 128 124" aria-hidden="true">
      <defs>
        <linearGradient id="cvizGaugeGrad" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="${tone.deep}" />
          <stop offset="55%" stop-color="${tone.mid}" />
          <stop offset="100%" stop-color="${tone.light}" />
        </linearGradient>
      </defs>
      <path d="${describeArc(cx, cy, r, startAng, startAng + totalSpan)}" fill="none" stroke="${trackCol}" stroke-width="8.5" stroke-linecap="round" />
      <path d="${describeArc(cx, cy, r, startAng + totalSpan * 0.6, startAng + totalSpan * 0.8)}" fill="none" stroke="rgba(245,158,11,0.22)" stroke-width="8.5" />
      <path d="${describeArc(cx, cy, r, startAng + totalSpan * 0.8, startAng + totalSpan)}" fill="none" stroke="rgba(244,63,94,0.26)" stroke-width="8.5" stroke-linecap="round" />
      ${ticks}
      ${pct > 0.5 ? `<path d="${activePath}" fill="none" stroke="url(#cvizGaugeGrad)" stroke-width="8.5" stroke-linecap="round" />` : ''}
      ${
        pct > 2 && data.animated
          ? `<path class="cviz-arc-flow" d="${activePath}" fill="none" stroke="${tone.rim}" stroke-width="3" stroke-linecap="round" opacity="0.65" />`
          : ''
      }
      ${
        pct > 0.5
          ? `${data.animated ? `<circle class="cviz-knob-ping" cx="${knob.x.toFixed(1)}" cy="${knob.y.toFixed(1)}" r="5" fill="none" stroke="${tone.light}" stroke-width="1.6" />` : ''}
             <circle cx="${knob.x.toFixed(1)}" cy="${knob.y.toFixed(1)}" r="4.8" fill="${tone.rim}" stroke="${tone.mid}" stroke-width="2" />`
          : ''
      }
      <text x="${cx}" y="${cy + 2}" text-anchor="middle" fill="${txtCol}" font-size="20" font-weight="700">${Math.round(pct)}%</text>
      <text x="${cx}" y="${cy + 18}" text-anchor="middle" fill="${tone.accent}" font-size="9.5" font-weight="600">${tone.statusText}</text>
      <text x="22" y="112" text-anchor="middle" fill="${mutCol}" font-size="8.5">0</text>
      <text x="106" y="112" text-anchor="middle" fill="${mutCol}" font-size="8.5">100</text>
    </svg>
  `;
}

// ---------------------------------------------------------------------------
// 方案 0（默认）：光学多面水晶三棱镜 v2（2D Canvas 3D 环绕双星轨 + 内部折射光锥 + 6 色色散扇面 + 水晶焦散流体 + 扫光 + 点击折射爆裂）
// ---------------------------------------------------------------------------
interface PrismBubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  wobble: number;
  alpha: number;
}

interface PrismSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  r: number;
  life: number;
  diamond: boolean;
}

interface PrismPulseRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
}

class BrandPrismCanvas extends BaseInteractiveCanvas {
  private energy = 0.45;
  private hoverBoost = 0;
  private targetHover = 0;
  private pointerNormX = 0;
  private pointerNormY = 0;
  private sparks: PrismSpark[] = [];
  private rings: PrismPulseRing[] = [];
  private bubbles: PrismBubble[] = [];

  constructor(canvas: HTMLCanvasElement, isDark: boolean) {
    super(canvas, isDark, { cursorPointer: true });
    this.seedBubbles();
    this.render();
  }

  private seedBubbles(): void {
    this.bubbles = Array.from({ length: 12 }, (_, idx) => ({
      x: 52 + ((idx * 17) % 40),
      y: 78 + ((idx * 13) % 40),
      r: 1.0 + (idx % 3) * 0.65,
      vy: 8 + (idx % 4) * 4.5,
      wobble: idx * 0.9,
      alpha: 0.35 + (idx % 4) * 0.14
    }));
  }

  protected onPointerMove(ev: MouseEvent): void {
    if (!this.animated) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointerNormX = clamp(((ev.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1);
    this.pointerNormY = clamp(((ev.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1);
    this.targetHover = 1;
    this.energy = Math.min(1.35, this.energy + 0.045);
    this.wake();
  }

  protected onPointerLeave(): void {
    this.targetHover = 0;
    this.pointerNormX = 0;
    this.pointerNormY = 0;
  }

  protected onPointerClick(): void {
    if (!this.animated) return;
    this.energy = Math.min(1.8, this.energy + 1.05);
    const cols = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#fb7185', '#60a5fa'];
    for (let i = 0; i < 16 && this.sparks.length < 36; i++) {
      const ang = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.25;
      const spd = 30 + Math.random() * 54;
      this.sparks.push({
        x: 72,
        y: 66,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 6,
        color: cols[i % cols.length],
        r: 1.5 + Math.random() * 1.7,
        life: 1,
        diamond: i % 2 === 0
      });
    }
    const tone = resolveContextTone(this.currentPct);
    this.rings.push(
      { x: 72, y: 68, r: 10, maxR: 62, color: tone.light, life: 1 },
      { x: 72, y: 68, r: 6, maxR: 46, color: '#a78bfa', life: 0.92 }
    );
    if (this.rings.length > 6) this.rings.splice(0, this.rings.length - 6);
    this.wake();
  }

  protected override onUpdate(prev: number, next: number, wasInit: boolean): void {
    if (wasInit && Math.abs(next - prev) > 0.5) {
      this.energy = Math.min(1.35, this.energy + 0.32);
    }
  }

  protected override isIdleFrame(): boolean {
    return this.targetHover === 0 && this.hoverBoost < 0.02 && this.sparks.length === 0
      && this.rings.length === 0 && Math.abs(this.targetPct - this.currentPct) < 0.1;
  }

  protected step(dt: number): void {
    this.currentPct += (this.targetPct - this.currentPct) * Math.min(1, dt * 6.5);
    this.phase += dt * (2.1 + this.energy * 1.45);
    this.energy = Math.max(0.32, this.energy * Math.exp(-dt * 1.15));
    this.hoverBoost += (this.targetHover - this.hoverBoost) * Math.min(1, dt * 8);

    // 更新内部上升微气泡
    const frac = clamp(this.currentPct / 100, 0, 1);
    const fillY = 119 - frac * 98;
    for (const b of this.bubbles) {
      b.y -= b.vy * (1 + this.hoverBoost * 0.45 + this.energy * 0.3) * dt;
      b.wobble += dt * 3.1;
      if (b.y < fillY + 3 || b.y > 119) {
        b.y = 114 + Math.random() * 5;
        b.x = 50 + Math.random() * 44;
      }
    }

    this.stepSparksAndRings(this.sparks, this.rings, dt, 1.4);
  }

  private drawDiamondStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, outerR: number, innerR: number): void {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / 4;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  protected render(): void {
    const w = 144;
    const h = 144;
    const ctx = this.prepareCanvas(w, h);

    const tone = resolveContextTone(this.currentPct);
    const frac = clamp(this.currentPct / 100, 0, 1);
    const isCritical = this.currentPct >= 80;
    const isHigh = this.currentPct >= 60;
    const sway = Math.sin(this.phase * 0.65) * 2.4 + this.pointerNormX * 5.2;
    const tiltY = this.pointerNormY * 3.2;
    const pulse = 0.5 + 0.5 * Math.sin(this.phase * 1.15);

    // 棱镜顶点坐标（居中大气 3D 刻面三棱镜）
    const apexX = 72 + this.pointerNormX * 1.6;
    const apexY = 17 + tiltY * 0.35;
    const leftX = 27;
    const leftY = 104;
    const rightX = 117;
    const rightY = 104;
    const botX = 72;
    const botY = 120;
    const centerRidgeX = 72 + this.pointerNormX * 3.2;
    const centerRidgeY = 89 + tiltY * 0.5;

    const drawPrismPath = () => {
      ctx.beginPath();
      ctx.moveTo(apexX, apexY);
      ctx.lineTo(rightX, rightY);
      ctx.lineTo(botX, botY);
      ctx.lineTo(leftX, leftY);
      ctx.closePath();
    };

    // 1. 柔和能量背景光场（随水位状态渐变呼吸，临界态增柔光脉动）
    ctx.save();
    const auraR = 54 + pulse * 5 + this.hoverBoost * 8;
    const auraGrad = ctx.createRadialGradient(72, 74, 6, 72, 74, auraR);
    const auraRgb = hexToRgb(tone.mid);
    const auraAlpha = this.isDark
      ? (isCritical ? 0.28 : 0.20) + this.hoverBoost * 0.10 + pulse * 0.05
      : (isCritical ? 0.20 : 0.14) + this.hoverBoost * 0.08 + pulse * 0.04;
    auraGrad.addColorStop(0, `rgba(${auraRgb[0]},${auraRgb[1]},${auraRgb[2]},${auraAlpha.toFixed(3)})`);
    auraGrad.addColorStop(0.55, `rgba(139,92,246,${(auraAlpha * 0.42).toFixed(3)})`);
    auraGrad.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(72, 74, auraR, 0, Math.PI * 2);
    ctx.fill();

    // 底部透射焦散投影（棱镜悬浮立体底座感）
    const baseShadow = ctx.createRadialGradient(72 + sway * 0.4, 129, 4, 72 + sway * 0.4, 129, 42);
    baseShadow.addColorStop(0, `rgba(${auraRgb[0]},${auraRgb[1]},${auraRgb[2]},${this.isDark ? 0.34 : 0.24})`);
    baseShadow.addColorStop(0.6, this.isDark ? 'rgba(15,23,42,0.32)' : 'rgba(15,23,42,0.10)');
    baseShadow.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = baseShadow;
    ctx.beginPath();
    ctx.ellipse(72 + sway * 0.4, 129, 40, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. 3D 环绕双层光学轨道 —— 后半弧（在棱镜后方穿过）
    const orbitTilt = -0.22 + Math.sin(this.phase * 0.42) * 0.035 + this.pointerNormY * 0.04;
    const drawOrbitHalf = (front: boolean) => {
      ctx.save();
      ctx.translate(72, 80);
      ctx.rotate(orbitTilt);
      ctx.beginPath();
      if (front) ctx.ellipse(0, 0, 58, 19, 0, 0, Math.PI);
      else ctx.ellipse(0, 0, 58, 19, 0, Math.PI, Math.PI * 2);
      ctx.strokeStyle = this.isDark
        ? `rgba(148,187,255,${front ? 0.42 : 0.20})`
        : `rgba(71,85,105,${front ? 0.32 : 0.16})`;
      ctx.lineWidth = front ? 1.55 : 1.15;
      ctx.setLineDash([4.5, 4]);
      ctx.lineDashOffset = -this.phase * 6.5;
      ctx.stroke();

      // 内层细星环
      ctx.setLineDash([]);
      ctx.beginPath();
      if (front) ctx.ellipse(0, 0, 48, 13.5, 0, 0.1, Math.PI - 0.1);
      else ctx.ellipse(0, 0, 48, 13.5, 0, Math.PI + 0.1, Math.PI * 2 - 0.1);
      ctx.strokeStyle = this.isDark
        ? `rgba(${auraRgb[0]},${auraRgb[1]},${auraRgb[2]},${front ? 0.30 : 0.14})`
        : `rgba(${auraRgb[0]},${auraRgb[1]},${auraRgb[2]},${front ? 0.26 : 0.12})`;
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // 轨道上运行的光子卫星（根据 sin(angle) 判断位于前半弧还是后半弧）
      const satellites = [
        { ang: this.phase * 0.85, rx: 58, ry: 19, col: '#38bdf8', r: 2.3 },
        { ang: this.phase * 0.85 + Math.PI * 0.72, rx: 58, ry: 19, col: '#a78bfa', r: 2.0 },
        { ang: -this.phase * 0.62 + 1.4, rx: 48, ry: 13.5, col: tone.light, r: 1.8 }
      ];
      for (const sat of satellites) {
        const sSin = Math.sin(sat.ang);
        const isFrontSat = sSin >= 0;
        if (isFrontSat !== front) continue;
        const sx = Math.cos(sat.ang) * sat.rx;
        const sy = sSin * sat.ry;
        // 微弱彗星尾迹
        for (let t = 1; t <= 3; t++) {
          const prevAng = sat.ang - (sat.rx === 58 ? 0.11 : -0.11) * t;
          const tx = Math.cos(prevAng) * sat.rx;
          const ty = Math.sin(prevAng) * sat.ry;
          ctx.fillStyle = sat.col;
          ctx.globalAlpha = (front ? 0.36 : 0.18) * (1 - t * 0.26);
          ctx.beginPath();
          ctx.arc(tx, ty, Math.max(0.7, sat.r - t * 0.45), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = front ? 0.95 : 0.48;
        ctx.fillStyle = sat.col;
        ctx.beginPath();
        ctx.arc(sx, sy, sat.r + this.hoverBoost * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };
    drawOrbitHalf(false);

    // 3. 左侧准直入射光束 + 右侧连续 6 色光谱折射扇面（与棱镜实时联动）
    const entryX = 48;
    const entryY = 63;
    const exitTopY = 56;
    const exitBotY = 78;
    const beamAlpha = clamp(0.68 + this.hoverBoost * 0.24 + pulse * 0.08, 0.5, 0.98);

    // 3a. 左侧入射白光（外柔晕 + 核心亮束 + 沿光束流动光点）
    ctx.save();
    ctx.lineCap = 'round';
    const inStartX = 6;
    const inStartY = 74 + sway * 0.36;
    const inGlowGrad = ctx.createLinearGradient(inStartX, inStartY, entryX, entryY);
    inGlowGrad.addColorStop(0, this.isDark ? 'rgba(226,232,240,0.08)' : 'rgba(51,65,85,0.08)');
    inGlowGrad.addColorStop(0.6, this.isDark ? 'rgba(226,232,240,0.52)' : 'rgba(51,65,85,0.42)');
    inGlowGrad.addColorStop(1, this.isDark ? 'rgba(255,255,255,0.92)' : 'rgba(15,23,42,0.72)');
    ctx.strokeStyle = inGlowGrad;
    ctx.lineWidth = 5.4;
    ctx.globalAlpha = 0.28 + this.hoverBoost * 0.16;
    ctx.beginPath();
    ctx.moveTo(inStartX, inStartY);
    ctx.lineTo(entryX, entryY);
    ctx.stroke();

    ctx.lineWidth = 2.1 + this.hoverBoost * 0.45;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(inStartX, inStartY);
    ctx.lineTo(entryX, entryY);
    ctx.stroke();

    // 沿入射光束推进的光脉冲粒子
    const inPulseT = (this.phase * 0.42) % 1;
    const ipx = inStartX + (entryX - inStartX) * inPulseT;
    const ipy = inStartY + (entryY - inStartY) * inPulseT;
    ctx.fillStyle = this.isDark ? '#ffffff' : '#0ea5e9';
    ctx.globalAlpha = Math.sin(inPulseT * Math.PI) * 0.9;
    ctx.beginPath();
    ctx.arc(ipx, ipy, 2.0, 0, Math.PI * 2);
    ctx.fill();

    // 3b. 右侧连续彩虹色散光雾扇面（Dispersion Wash）
    const fanTopEndY = 39 - sway * 0.55;
    const fanBotEndY = 93 + sway * 0.65;
    const fanGrad = ctx.createLinearGradient(96, 65, 138, 66);
    fanGrad.addColorStop(0, `rgba(255,255,255,${this.isDark ? 0.20 : 0.16})`);
    fanGrad.addColorStop(0.35, `rgba(56,189,248,${this.isDark ? 0.16 : 0.13})`);
    fanGrad.addColorStop(0.7, `rgba(167,139,250,${this.isDark ? 0.11 : 0.09})`);
    fanGrad.addColorStop(1, 'rgba(52,211,153,0)');
    ctx.fillStyle = fanGrad;
    ctx.globalAlpha = 0.72 + this.hoverBoost * 0.28;
    ctx.beginPath();
    ctx.moveTo(93, exitTopY);
    ctx.lineTo(138, fanTopEndY);
    ctx.lineTo(138, fanBotEndY);
    ctx.lineTo(100, exitBotY);
    ctx.closePath();
    ctx.fill();

    // 3c. 右侧 5 道精锐折射彩虹光束（红橙 → 金 → 碧绿 → 天青 → 紫罗兰）
    const rays: Array<{ sx: number; sy: number; ey: number; col: string; w: number }> = [
      { sx: 92, sy: 57, ey: 41 - sway * 0.62, col: '#fb7185', w: 1.75 },
      { sx: 94, sy: 61, ey: 53 - sway * 0.30, col: '#fbbf24', w: 1.9 },
      { sx: 96, sy: 66, ey: 66 + sway * 0.05, col: '#34d399', w: 2.05 },
      { sx: 98, sy: 71, ey: 79 + sway * 0.35, col: '#38bdf8', w: 2.0 },
      { sx: 100, sy: 76, ey: 91 + sway * 0.65, col: '#a78bfa', w: 1.8 }
    ];
    for (let i = 0; i < rays.length; i++) {
      const r = rays[i];
      const rg = ctx.createLinearGradient(r.sx, r.sy, 138, r.ey);
      rg.addColorStop(0, r.col);
      rg.addColorStop(0.75, r.col);
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = rg;
      ctx.globalAlpha = beamAlpha * (0.86 + 0.14 * Math.sin(this.phase * 1.3 + i * 0.9));
      ctx.lineWidth = r.w + this.hoverBoost * 0.65;
      ctx.beginPath();
      ctx.moveTo(r.sx, r.sy);
      ctx.lineTo(138, r.ey);
      ctx.stroke();

      // 沿彩虹光束飘出的微光尘
      const moteT = (this.phase * 0.34 + i * 0.21) % 1;
      const mx = r.sx + (136 - r.sx) * moteT;
      const my = r.sy + (r.ey - r.sy) * moteT;
      ctx.fillStyle = r.col;
      ctx.globalAlpha = Math.sin(moteT * Math.PI) * (0.72 + this.hoverBoost * 0.22);
      ctx.beginPath();
      ctx.arc(mx, my, 1.35 + (i % 2) * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 4. 棱镜多面体玻璃底壳 + 内部折射光锥 + 三层物理流体 + 微气泡 + 焦散 + 玻璃扫光
    ctx.save();
    drawPrismPath();
    const glassBg = ctx.createLinearGradient(leftX, apexY, rightX, botY);
    if (this.isDark) {
      glassBg.addColorStop(0, 'rgba(186, 230, 253, 0.19)');
      glassBg.addColorStop(0.45, 'rgba(167, 139, 250, 0.13)');
      glassBg.addColorStop(1, 'rgba(15, 23, 42, 0.62)');
    } else {
      glassBg.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
      glassBg.addColorStop(0.48, 'rgba(224, 242, 254, 0.66)');
      glassBg.addColorStop(1, 'rgba(226, 232, 240, 0.78)');
    }
    ctx.fillStyle = glassBg;
    ctx.fill();

    // 裁切在棱镜玻璃内部绘制光学与流体内容
    ctx.clip();

    // 4a. 内部折射光锥（从左侧入射点向右侧出射面散开）
    const innerCone = ctx.createLinearGradient(entryX, entryY, 100, 66);
    innerCone.addColorStop(0, this.isDark ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.75)');
    innerCone.addColorStop(0.55, 'rgba(125,211,252,0.22)');
    innerCone.addColorStop(1, 'rgba(196,181,253,0.16)');
    ctx.fillStyle = innerCone;
    ctx.beginPath();
    ctx.moveTo(entryX - 2, entryY);
    ctx.lineTo(95, exitTopY - 2);
    ctx.lineTo(103, exitBotY + 2);
    ctx.closePath();
    ctx.fill();

    // 4b. 三层物理水位液体（远景波 + 主梯度波 + 半月液面高光线）
    const topY = 21;
    const fillY = botY - frac * (botY - topY);
    const waveScale = Math.sin(Math.min(1, frac * 2.5) * Math.PI * 0.5);
    const amp = this.animated ? (1.8 + this.energy * 2.2) * waveScale : 0.7 * waveScale;

    if (frac > 0.004) {
      // 后层景深波
      ctx.beginPath();
      ctx.moveTo(22, botY + 8);
      for (let x = 22; x <= 122; x += 4) {
        const y = fillY - 1.2 + Math.sin(x * 0.075 + this.phase * 0.85 + 1.5) * amp * 0.85;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(122, botY + 8);
      ctx.closePath();
      ctx.fillStyle = tone.light;
      ctx.globalAlpha = 0.42;
      ctx.fill();

      // 主液面主体
      ctx.globalAlpha = 0.90;
      const liqGrad = ctx.createLinearGradient(72, fillY - 6, 72, botY);
      liqGrad.addColorStop(0, tone.light);
      liqGrad.addColorStop(0.42, tone.mid);
      liqGrad.addColorStop(1, tone.deep);
      ctx.beginPath();
      ctx.moveTo(22, botY + 8);
      const crestPts: Array<[number, number]> = [];
      for (let x = 22; x <= 122; x += 4) {
        const y =
          fillY +
          Math.sin(x * 0.088 + this.phase + this.pointerNormX * 1.7) * amp +
          Math.cos(x * 0.045 - this.phase * 0.6) * amp * 0.28;
        ctx.lineTo(x, y);
        crestPts.push([x, y]);
      }
      ctx.lineTo(122, botY + 8);
      ctx.closePath();
      ctx.fillStyle = liqGrad;
      ctx.fill();

      // 液下焦散折射光带（随相位柔和摆动）
      ctx.save();
      ctx.globalAlpha = this.isDark ? 0.24 : 0.28;
      const caustX = 72 + Math.sin(this.phase * 0.9) * 14;
      const caustGrad = ctx.createLinearGradient(caustX - 18, fillY, caustX + 18, botY);
      caustGrad.addColorStop(0, 'rgba(255,255,255,0.65)');
      caustGrad.addColorStop(0.5, 'rgba(255,255,255,0.12)');
      caustGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = caustGrad;
      ctx.beginPath();
      ctx.moveTo(caustX - 10, fillY);
      ctx.lineTo(caustX + 8, fillY);
      ctx.lineTo(caustX + 22, botY);
      ctx.lineTo(caustX - 18, botY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 液面高光半月弯月线（Meniscus Rim）
      if (crestPts.length > 1) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(crestPts[0][0], crestPts[0][1]);
        for (let i = 1; i < crestPts.length; i++) {
          ctx.lineTo(crestPts[i][0], crestPts[i][1]);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.82)';
        ctx.lineWidth = 1.45;
        ctx.stroke();
        ctx.restore();
      }

      // 液体内部晶莹微气泡
      for (const b of this.bubbles) {
        if (b.y < fillY + 4) continue;
        const bx = b.x + Math.sin(b.wobble) * 2.2;
        const depthFade = clamp((b.y - fillY) / 14, 0, 1);
        ctx.save();
        ctx.globalAlpha = b.alpha * depthFade;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 4c. 3D 三面玻璃刻面明暗叠层（左面晶蓝高光、右面深紫折射、底面翡翠棱台）
    ctx.globalAlpha = 1;
    const leftFacet = ctx.createLinearGradient(leftX, apexY, centerRidgeX, centerRidgeY);
    leftFacet.addColorStop(0, 'rgba(255,255,255,0.28)');
    leftFacet.addColorStop(0.5, 'rgba(125,211,252,0.14)');
    leftFacet.addColorStop(1, 'rgba(56,189,248,0.04)');
    ctx.fillStyle = leftFacet;
    ctx.beginPath();
    ctx.moveTo(apexX, apexY);
    ctx.lineTo(leftX, leftY);
    ctx.lineTo(centerRidgeX, centerRidgeY);
    ctx.closePath();
    ctx.fill();

    const rightFacet = ctx.createLinearGradient(centerRidgeX, apexY, rightX, rightY);
    rightFacet.addColorStop(0, 'rgba(196,181,253,0.14)');
    rightFacet.addColorStop(1, this.isDark ? 'rgba(15,23,42,0.28)' : 'rgba(99,102,241,0.10)');
    ctx.fillStyle = rightFacet;
    ctx.beginPath();
    ctx.moveTo(apexX, apexY);
    ctx.lineTo(rightX, rightY);
    ctx.lineTo(centerRidgeX, centerRidgeY);
    ctx.closePath();
    ctx.fill();

    const botFacet = ctx.createLinearGradient(leftX, centerRidgeY, rightX, botY);
    botFacet.addColorStop(0, 'rgba(52,211,153,0.18)');
    botFacet.addColorStop(0.5, 'rgba(255,255,255,0.12)');
    botFacet.addColorStop(1, 'rgba(56,189,248,0.16)');
    ctx.fillStyle = botFacet;
    ctx.beginPath();
    ctx.moveTo(leftX, leftY);
    ctx.lineTo(centerRidgeX, centerRidgeY);
    ctx.lineTo(rightX, rightY);
    ctx.lineTo(botX, botY);
    ctx.closePath();
    ctx.fill();

    // 4d. 动态斜向玻璃镜面扫光（Specular Sheen，周期掠过 + 指针交互追踪）
    const sheenCycle = ((this.phase * 0.22) % 2.4) - 0.6;
    const sheenPos = this.hoverBoost > 0.2 ? 0.5 + this.pointerNormX * 0.36 : sheenCycle;
    if (sheenPos > -0.35 && sheenPos < 1.35) {
      const sx = 24 + sheenPos * 96;
      const sheenGrad = ctx.createLinearGradient(sx - 18, 16, sx + 18, 118);
      sheenGrad.addColorStop(0, 'rgba(255,255,255,0)');
      sheenGrad.addColorStop(0.48, `rgba(255,255,255,${this.isDark ? 0.22 : 0.38})`);
      sheenGrad.addColorStop(0.52, `rgba(255,255,255,${this.isDark ? 0.30 : 0.48})`);
      sheenGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheenGrad;
      ctx.fillRect(20, 14, 108, 112);
    }
    ctx.restore();

    // 5. 棱镜清晰晶边轮廓 + 内部 3D 主棱脊与次棱线 + 临界警戒柔和呼吸光边
    ctx.save();
    if (isCritical || isHigh) {
      drawPrismPath();
      ctx.strokeStyle = isCritical
        ? `rgba(244,63,94,${(0.32 + pulse * 0.34).toFixed(3)})`
        : `rgba(245,158,11,${(0.22 + pulse * 0.22).toFixed(3)})`;
      ctx.lineWidth = isCritical ? 4.4 : 3.2;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    drawPrismPath();
    const borderGrad = ctx.createLinearGradient(leftX, apexY, rightX, botY);
    if (this.isDark) {
      borderGrad.addColorStop(0, 'rgba(224,242,254,0.88)');
      borderGrad.addColorStop(0.5, 'rgba(167,139,250,0.68)');
      borderGrad.addColorStop(1, 'rgba(94,234,212,0.75)');
    } else {
      borderGrad.addColorStop(0, 'rgba(30,41,59,0.58)');
      borderGrad.addColorStop(0.5, 'rgba(79,70,229,0.52)');
      borderGrad.addColorStop(1, 'rgba(13,148,136,0.58)');
    }
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 2.0;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 内部 3D 刻面棱线（顶→中脊、左→中脊、右→中脊、中脊→底）
    ctx.lineCap = 'round';
    ctx.strokeStyle = this.isDark ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(apexX, apexY + 1.5);
    ctx.lineTo(centerRidgeX, centerRidgeY);
    ctx.stroke();

    ctx.strokeStyle = this.isDark ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.18)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(leftX + 1.5, leftY - 0.5);
    ctx.lineTo(centerRidgeX, centerRidgeY);
    ctx.lineTo(rightX - 1.5, rightY - 0.5);
    ctx.moveTo(centerRidgeX, centerRidgeY);
    ctx.lineTo(botX, botY - 1.5);
    ctx.stroke();

    // 左侧入射点折射焦斑
    const hitR = 2.6 + pulse * 0.7 + this.hoverBoost * 0.8;
    const hitGlow = ctx.createRadialGradient(entryX, entryY, 0.5, entryX, entryY, hitR * 2.4);
    hitGlow.addColorStop(0, '#ffffff');
    hitGlow.addColorStop(0.5, 'rgba(125,211,252,0.55)');
    hitGlow.addColorStop(1, 'rgba(125,211,252,0)');
    ctx.fillStyle = hitGlow;
    ctx.beginPath();
    ctx.arc(entryX, entryY, hitR * 2.4, 0, Math.PI * 2);
    ctx.fill();

    // 顶角精致四角菱形星芒
    const starOuter = 6.2 + pulse * 1.4 + this.hoverBoost * 1.8;
    const starInner = 1.7 + this.hoverBoost * 0.35;
    const starGlow = ctx.createRadialGradient(apexX, apexY, 0.5, apexX, apexY, starOuter * 1.4);
    starGlow.addColorStop(0, '#ffffff');
    starGlow.addColorStop(0.45, 'rgba(125,211,252,0.62)');
    starGlow.addColorStop(1, 'rgba(125,211,252,0)');
    ctx.fillStyle = starGlow;
    ctx.beginPath();
    ctx.arc(apexX, apexY, starOuter * 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    this.drawDiamondStar(ctx, apexX, apexY, starOuter, starInner);
    ctx.fill();
    ctx.restore();

    // 6. 3D 环绕双层光学轨道 —— 前半弧（横跨棱镜前方形成真 3D 立体纵深）
    drawOrbitHalf(true);

    // 7. 百分比毛玻璃微边框胶囊（高对比度、深浅色皆锐利清晰）
    ctx.save();
    const pctText = `${Math.round(this.currentPct)}%`;
    ctx.font = '800 15px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    const tw = ctx.measureText(pctText).width;
    const pw = Math.max(46, tw + 16);
    const ph = 23;
    const px = 72 - pw / 2;
    const py = 72 - ph / 2 + 6;

    ctx.fillStyle = this.isDark ? 'rgba(12, 16, 28, 0.84)' : 'rgba(255, 255, 255, 0.92)';
    ctx.shadowColor = this.isDark ? 'rgba(2, 6, 23, 0.55)' : 'rgba(15, 23, 42, 0.14)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 11.5);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = isCritical
      ? 'rgba(244, 63, 94, 0.65)'
      : isHigh
        ? 'rgba(245, 158, 11, 0.55)'
        : this.isDark
          ? 'rgba(125, 211, 252, 0.42)'
          : 'rgba(15, 23, 42, 0.16)';
    ctx.lineWidth = 1.15;
    ctx.stroke();

    ctx.fillStyle = this.isDark ? '#f8fafc' : '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pctText, 72, py + ph / 2 + 0.5);
    ctx.restore();

    // 8. 点击脉冲光环与菱形光谱星尘
    for (const rg of this.rings) {
      ctx.save();
      ctx.globalAlpha = clamp(rg.life * 0.72, 0, 1);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const sp of this.sparks) {
      ctx.save();
      ctx.globalAlpha = clamp(sp.life, 0, 1);
      ctx.fillStyle = sp.color;
      if (sp.diamond) {
        this.drawDiamondStar(ctx, sp.x, sp.y, sp.r * 1.9, sp.r * 0.6);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------------------
// 方案 9：2D Canvas 四芒星光学晶体（立体刻面 + 内部物理液面 + 星轨流光 + 点击星爆）
// ---------------------------------------------------------------------------
class FourPointStarCanvas extends BaseInteractiveCanvas {
  private energy = 0.42;
  private hoverBoost = 0;
  private targetHover = 0;
  private pointerNormX = 0;
  private pointerNormY = 0;
  private sparks: PrismSpark[] = [];
  private rings: PrismPulseRing[] = [];
  private bubbles: PrismBubble[] = [];

  constructor(canvas: HTMLCanvasElement, isDark: boolean) {
    super(canvas, isDark, { cursorPointer: true });
    this.seedBubbles();
    this.render();
  }

  private seedBubbles(): void {
    this.bubbles = Array.from({ length: 12 }, (_, idx) => ({
      x: 56 + ((idx * 13) % 32),
      y: 78 + ((idx * 11) % 44),
      r: 0.95 + (idx % 3) * 0.55,
      vy: 8.5 + (idx % 4) * 4.2,
      wobble: idx * 0.85,
      alpha: 0.34 + (idx % 4) * 0.14
    }));
  }

  protected onPointerMove(ev: MouseEvent): void {
    if (!this.animated) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointerNormX = clamp(((ev.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1);
    this.pointerNormY = clamp(((ev.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1);
    this.targetHover = 1;
    this.energy = Math.min(1.35, this.energy + 0.045);
    this.wake();
  }

  protected onPointerLeave(): void {
    this.targetHover = 0;
    this.pointerNormX = 0;
    this.pointerNormY = 0;
  }

  protected onPointerClick(): void {
    if (!this.animated) return;
    this.energy = Math.min(1.8, this.energy + 1.05);
    const tone = resolveContextTone(this.currentPct);
    const cols = [tone.light, tone.mid, '#60a5fa', '#a78bfa', '#38bdf8', '#fde047'];
    for (let i = 0; i < 16 && this.sparks.length < 36; i++) {
      const ang = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.22;
      const spd = 28 + Math.random() * 52;
      this.sparks.push({
        x: 72,
        y: 72,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: cols[i % cols.length],
        r: 1.5 + Math.random() * 1.6,
        life: 1,
        diamond: i % 2 === 0
      });
    }
    this.rings.push(
      { x: 72, y: 72, r: 10, maxR: 62, color: tone.light, life: 1 },
      { x: 72, y: 72, r: 6, maxR: 46, color: '#818cf8', life: 0.9 }
    );
    if (this.rings.length > 6) this.rings.splice(0, this.rings.length - 6);
    this.wake();
  }

  protected override onUpdate(prev: number, next: number, wasInit: boolean): void {
    if (wasInit && Math.abs(next - prev) > 0.5) {
      this.energy = Math.min(1.35, this.energy + 0.32);
    }
  }

  protected override isIdleFrame(): boolean {
    return this.targetHover === 0 && this.hoverBoost < 0.02 && this.sparks.length === 0
      && this.rings.length === 0 && Math.abs(this.targetPct - this.currentPct) < 0.1;
  }

  protected step(dt: number): void {
    this.currentPct += (this.targetPct - this.currentPct) * Math.min(1, dt * 6.5);
    this.phase += dt * (2.05 + this.energy * 1.4);
    this.energy = Math.max(0.32, this.energy * Math.exp(-dt * 1.15));
    this.hoverBoost += (this.targetHover - this.hoverBoost) * Math.min(1, dt * 8);

    const frac = clamp(this.currentPct / 100, 0, 1);
    const fillY = 127 - frac * 110;
    for (const b of this.bubbles) {
      b.y -= b.vy * (1 + this.hoverBoost * 0.45 + this.energy * 0.3) * dt;
      b.wobble += dt * 3.0;
      if (b.y < fillY + 3 || b.y > 127) {
        b.y = 118 + Math.random() * 8;
        b.x = 58 + Math.random() * 28;
      }
    }

    this.stepSparksAndRings(this.sparks, this.rings, dt, 1.45);
  }

  private drawMiniSpark(ctx: CanvasRenderingContext2D, cx: number, cy: number, outerR: number, innerR: number): void {
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    ctx.quadraticCurveTo(cx + innerR, cy - innerR, cx + outerR, cy);
    ctx.quadraticCurveTo(cx + innerR, cy + innerR, cx, cy + outerR);
    ctx.quadraticCurveTo(cx - innerR, cy + innerR, cx - outerR, cy);
    ctx.quadraticCurveTo(cx - innerR, cy - innerR, cx, cy - outerR);
    ctx.closePath();
  }

  protected render(): void {
    const w = 144;
    const h = 144;
    const ctx = this.prepareCanvas(w, h);

    const tone = resolveContextTone(this.currentPct);
    const frac = clamp(this.currentPct / 100, 0, 1);
    const isCritical = this.currentPct >= 80;
    const isHigh = this.currentPct >= 60;
    const pulse = 0.5 + 0.5 * Math.sin(this.phase * 1.15);
    const hoverShiftX = this.pointerNormX * 2.2;
    const hoverShiftY = this.pointerNormY * 2.2;

    const cx = 72 + hoverShiftX * 0.45;
    const cy = 72 + Math.sin(this.phase * 0.72) * 1.4 + hoverShiftY * 0.45;
    const outerR = 56 + pulse * 1.0 + this.hoverBoost * 1.6;
    const ctrl = 13.5 + this.hoverBoost * 0.6;
    const topY = cy - outerR;
    const botY = cy + outerR;
    const leftX = cx - outerR;
    const rightX = cx + outerR;

    const drawStarPath = () => {
      ctx.beginPath();
      ctx.moveTo(cx, topY);
      ctx.quadraticCurveTo(cx + ctrl, cy - ctrl, rightX, cy);
      ctx.quadraticCurveTo(cx + ctrl, cy + ctrl, cx, botY);
      ctx.quadraticCurveTo(cx - ctrl, cy + ctrl, leftX, cy);
      ctx.quadraticCurveTo(cx - ctrl, cy - ctrl, cx, topY);
      ctx.closePath();
    };

    // 1. 柔和能量背景星辉光场 + 底部悬浮焦散阴影
    ctx.save();
    const auraR = 56 + pulse * 5 + this.hoverBoost * 7;
    const auraGrad = ctx.createRadialGradient(cx, cy, 5, cx, cy, auraR);
    const auraRgb = hexToRgb(tone.mid);
    const auraAlpha = this.isDark
      ? (isCritical ? 0.30 : 0.22) + this.hoverBoost * 0.10 + pulse * 0.05
      : (isCritical ? 0.22 : 0.15) + this.hoverBoost * 0.08 + pulse * 0.04;
    auraGrad.addColorStop(0, `rgba(${auraRgb[0]},${auraRgb[1]},${auraRgb[2]},${auraAlpha.toFixed(3)})`);
    auraGrad.addColorStop(0.55, `rgba(129,140,248,${(auraAlpha * 0.48).toFixed(3)})`);
    auraGrad.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
    ctx.fill();

    const baseShadow = ctx.createRadialGradient(cx, 134, 3, cx, 134, 34);
    baseShadow.addColorStop(0, `rgba(${auraRgb[0]},${auraRgb[1]},${auraRgb[2]},${this.isDark ? 0.32 : 0.22})`);
    baseShadow.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = baseShadow;
    ctx.beginPath();
    ctx.ellipse(cx, 134, 32, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. 3D 立体倾斜星轨（前半弧与后半弧分绘，营造失重纵深）
    const orbitTilt = -0.34 + Math.sin(this.phase * 0.4) * 0.035 + this.pointerNormY * 0.04;
    const drawOrbitHalf = (front: boolean) => {
      ctx.save();
      ctx.translate(cx, cy + 4);
      ctx.rotate(orbitTilt);
      ctx.beginPath();
      if (front) ctx.ellipse(0, 0, 56, 17.5, 0, 0, Math.PI);
      else ctx.ellipse(0, 0, 56, 17.5, 0, Math.PI, Math.PI * 2);
      ctx.strokeStyle = this.isDark
        ? `rgba(148,187,255,${front ? 0.40 : 0.18})`
        : `rgba(71,85,105,${front ? 0.30 : 0.14})`;
      ctx.lineWidth = front ? 1.45 : 1.05;
      ctx.setLineDash([4, 4]);
      ctx.lineDashOffset = -this.phase * 6.2;
      ctx.stroke();

      const sats = [
        { ang: this.phase * 0.85, rx: 56, ry: 17.5, col: tone.light, r: 2.2 },
        { ang: this.phase * 0.85 + Math.PI, rx: 56, ry: 17.5, col: '#a78bfa', r: 1.9 }
      ];
      for (const sat of sats) {
        const sSin = Math.sin(sat.ang);
        if ((sSin >= 0) !== front) continue;
        const sx = Math.cos(sat.ang) * sat.rx;
        const sy = sSin * sat.ry;
        ctx.globalAlpha = front ? 0.94 : 0.45;
        ctx.fillStyle = sat.col;
        ctx.beginPath();
        ctx.arc(sx, sy, sat.r + this.hoverBoost * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };
    drawOrbitHalf(false);

    // 3. 四芒星玻璃晶壳底面 + 裁切内部物理流体 + 微气泡 + 立体四象限刻面 + 扫光
    ctx.save();
    drawStarPath();
    const glassBg = ctx.createLinearGradient(leftX, topY, rightX, botY);
    if (this.isDark) {
      glassBg.addColorStop(0, 'rgba(186, 230, 253, 0.20)');
      glassBg.addColorStop(0.5, 'rgba(129, 140, 248, 0.14)');
      glassBg.addColorStop(1, 'rgba(15, 23, 42, 0.64)');
    } else {
      glassBg.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      glassBg.addColorStop(0.5, 'rgba(224, 242, 254, 0.72)');
      glassBg.addColorStop(1, 'rgba(226, 232, 240, 0.82)');
    }
    ctx.fillStyle = glassBg;
    ctx.fill();
    ctx.clip();

    // 3a. 双层物理液面填充（随百分比从南尖平滑升至北尖）
    const fillY = botY - frac * (botY - topY);
    const waveScale = Math.sin(Math.min(1, frac * 2.4) * Math.PI * 0.5);
    const amp = this.animated ? (1.8 + this.energy * 2.1) * waveScale : 0.65 * waveScale;

    if (frac > 0.004) {
      // 后层景深波
      ctx.beginPath();
      ctx.moveTo(leftX - 4, botY + 8);
      for (let x = leftX - 4; x <= rightX + 4; x += 4) {
        const y = fillY - 1.2 + Math.sin(x * 0.08 + this.phase * 0.88 + 1.4) * amp * 0.85;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(rightX + 4, botY + 8);
      ctx.closePath();
      ctx.fillStyle = tone.light;
      ctx.globalAlpha = 0.42;
      ctx.fill();

      // 主液面主体
      ctx.globalAlpha = 0.92;
      const liqGrad = ctx.createLinearGradient(cx, fillY - 6, cx, botY);
      liqGrad.addColorStop(0, tone.light);
      liqGrad.addColorStop(0.45, tone.mid);
      liqGrad.addColorStop(1, tone.deep);
      ctx.beginPath();
      ctx.moveTo(leftX - 4, botY + 8);
      const crestPts: Array<[number, number]> = [];
      for (let x = leftX - 4; x <= rightX + 4; x += 4) {
        const y =
          fillY +
          Math.sin(x * 0.09 + this.phase + this.pointerNormX * 1.6) * amp +
          Math.cos(x * 0.048 - this.phase * 0.6) * amp * 0.28;
        ctx.lineTo(x, y);
        crestPts.push([x, y]);
      }
      ctx.lineTo(rightX + 4, botY + 8);
      ctx.closePath();
      ctx.fillStyle = liqGrad;
      ctx.fill();

      // 液下焦散折射光带
      ctx.save();
      ctx.globalAlpha = this.isDark ? 0.22 : 0.26;
      const caustX = cx + Math.sin(this.phase * 0.85) * 12;
      const caustGrad = ctx.createLinearGradient(caustX - 14, fillY, caustX + 14, botY);
      caustGrad.addColorStop(0, 'rgba(255,255,255,0.68)');
      caustGrad.addColorStop(0.55, 'rgba(255,255,255,0.12)');
      caustGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = caustGrad;
      ctx.beginPath();
      ctx.moveTo(caustX - 8, fillY);
      ctx.lineTo(caustX + 8, fillY);
      ctx.lineTo(caustX + 18, botY);
      ctx.lineTo(caustX - 16, botY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 液面高光半月弯月线
      if (crestPts.length > 1) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(crestPts[0][0], crestPts[0][1]);
        for (let i = 1; i < crestPts.length; i++) {
          ctx.lineTo(crestPts[i][0], crestPts[i][1]);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.45;
        ctx.stroke();
        ctx.restore();
      }

      // 内部上升微气泡
      for (const b of this.bubbles) {
        if (b.y < fillY + 4) continue;
        const bx = b.x + Math.sin(b.wobble) * 2.0;
        const depthFade = clamp((b.y - fillY) / 14, 0, 1);
        ctx.save();
        ctx.globalAlpha = b.alpha * depthFade;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 3b. 四象限 3D 光学刻面明暗叠层（珠宝级棱面折射感）
    ctx.globalAlpha = 1;
    const ridgeX = cx + this.pointerNormX * 3.0;
    const ridgeY = cy + this.pointerNormY * 3.0;

    // 左上高光刻面
    const qTL = ctx.createLinearGradient(leftX, topY, ridgeX, ridgeY);
    qTL.addColorStop(0, 'rgba(255,255,255,0.34)');
    qTL.addColorStop(1, 'rgba(125,211,252,0.06)');
    ctx.fillStyle = qTL;
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.quadraticCurveTo(cx - ctrl, cy - ctrl, leftX, cy);
    ctx.lineTo(ridgeX, ridgeY);
    ctx.closePath();
    ctx.fill();

    // 右上星紫刻面
    const qTR = ctx.createLinearGradient(ridgeX, topY, rightX, cy);
    qTR.addColorStop(0, 'rgba(196,181,253,0.18)');
    qTR.addColorStop(1, this.isDark ? 'rgba(30,27,75,0.22)' : 'rgba(99,102,241,0.08)');
    ctx.fillStyle = qTR;
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.quadraticCurveTo(cx + ctrl, cy - ctrl, rightX, cy);
    ctx.lineTo(ridgeX, ridgeY);
    ctx.closePath();
    ctx.fill();

    // 左下碧青刻面
    const qBL = ctx.createLinearGradient(leftX, cy, ridgeX, botY);
    qBL.addColorStop(0, 'rgba(56,189,248,0.14)');
    qBL.addColorStop(1, 'rgba(52,211,153,0.16)');
    ctx.fillStyle = qBL;
    ctx.beginPath();
    ctx.moveTo(leftX, cy);
    ctx.quadraticCurveTo(cx - ctrl, cy + ctrl, cx, botY);
    ctx.lineTo(ridgeX, ridgeY);
    ctx.closePath();
    ctx.fill();

    // 右下深幽刻面
    const qBR = ctx.createLinearGradient(ridgeX, ridgeY, rightX, botY);
    qBR.addColorStop(0, 'rgba(129,140,248,0.08)');
    qBR.addColorStop(1, this.isDark ? 'rgba(15,23,42,0.34)' : 'rgba(51,65,85,0.12)');
    ctx.fillStyle = qBR;
    ctx.beginPath();
    ctx.moveTo(rightX, cy);
    ctx.quadraticCurveTo(cx + ctrl, cy + ctrl, cx, botY);
    ctx.lineTo(ridgeX, ridgeY);
    ctx.closePath();
    ctx.fill();

    // 3c. 动态斜向玻璃镜面扫光
    const sheenCycle = ((this.phase * 0.22) % 2.4) - 0.6;
    const sheenPos = this.hoverBoost > 0.2 ? 0.5 + this.pointerNormX * 0.36 : sheenCycle;
    if (sheenPos > -0.35 && sheenPos < 1.35) {
      const sx = 18 + sheenPos * 108;
      const sheenGrad = ctx.createLinearGradient(sx - 18, 14, sx + 18, 128);
      sheenGrad.addColorStop(0, 'rgba(255,255,255,0)');
      sheenGrad.addColorStop(0.5, `rgba(255,255,255,${this.isDark ? 0.28 : 0.46})`);
      sheenGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheenGrad;
      ctx.fillRect(14, 12, 116, 120);
    }
    ctx.restore();

    // 4. 外晶边渐变星廓 + 警戒呼吸边 + 内部十字晶脊 + 四尖微芒
    ctx.save();
    if (isCritical || isHigh) {
      drawStarPath();
      ctx.strokeStyle = isCritical
        ? `rgba(244,63,94,${(0.32 + pulse * 0.34).toFixed(3)})`
        : `rgba(245,158,11,${(0.22 + pulse * 0.22).toFixed(3)})`;
      ctx.lineWidth = isCritical ? 4.4 : 3.2;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    drawStarPath();
    const borderGrad = ctx.createLinearGradient(leftX, topY, rightX, botY);
    if (this.isDark) {
      borderGrad.addColorStop(0, 'rgba(224,242,254,0.92)');
      borderGrad.addColorStop(0.5, 'rgba(167,139,250,0.74)');
      borderGrad.addColorStop(1, 'rgba(94,234,212,0.78)');
    } else {
      borderGrad.addColorStop(0, 'rgba(30,41,59,0.58)');
      borderGrad.addColorStop(0.5, 'rgba(79,70,229,0.54)');
      borderGrad.addColorStop(1, 'rgba(13,148,136,0.58)');
    }
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 1.95;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 内部十字立体星脊高光线
    ctx.lineCap = 'round';
    ctx.strokeStyle = this.isDark ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.86)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(cx, topY + 2.5);
    ctx.lineTo(ridgeX, ridgeY);
    ctx.lineTo(cx, botY - 2.5);
    ctx.moveTo(leftX + 2.5, cy);
    ctx.lineTo(ridgeX, ridgeY);
    ctx.lineTo(rightX - 2.5, cy);
    ctx.stroke();

    // 北尖璀璨主星芒 + 其余三尖柔光微点
    const tipSparkR = 6.0 + pulse * 1.4 + this.hoverBoost * 1.6;
    const tipGlow = ctx.createRadialGradient(cx, topY, 0.4, cx, topY, tipSparkR * 1.45);
    tipGlow.addColorStop(0, '#ffffff');
    tipGlow.addColorStop(0.45, 'rgba(125,211,252,0.65)');
    tipGlow.addColorStop(1, 'rgba(125,211,252,0)');
    ctx.fillStyle = tipGlow;
    ctx.beginPath();
    ctx.arc(cx, topY, tipSparkR * 1.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    this.drawMiniSpark(ctx, cx, topY, tipSparkR, tipSparkR * 0.26);
    ctx.fill();

    for (const [tx, ty] of [[rightX, cy], [leftX, cy], [cx, botY]] as const) {
      ctx.fillStyle = this.isDark ? 'rgba(224,242,254,0.85)' : 'rgba(99,102,241,0.55)';
      ctx.beginPath();
      ctx.arc(tx, ty, 1.55 + pulse * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5. 3D 倾斜星轨前半弧
    drawOrbitHalf(true);

    // 6. 居中毛玻璃高对比度百分比胶囊
    ctx.save();
    const pctText = `${Math.round(this.currentPct)}%`;
    ctx.font = '800 15px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    const tw = ctx.measureText(pctText).width;
    const pw = Math.max(46, tw + 16);
    const ph = 23;
    const px = 72 - pw / 2;
    const py = 72 - ph / 2;

    // 使用轻量偏移外底替代高耗 2D Canvas 软件 shadowBlur=8 模糊通道
    ctx.fillStyle = this.isDark ? 'rgba(2, 6, 23, 0.36)' : 'rgba(15, 23, 42, 0.10)';
    ctx.beginPath();
    ctx.roundRect(px, py + 2, pw, ph, 11.5);
    ctx.fill();
    ctx.fillStyle = this.isDark ? 'rgba(12, 16, 28, 0.84)' : 'rgba(255, 255, 255, 0.93)';
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 11.5);
    ctx.fill();
    ctx.strokeStyle = isCritical
      ? 'rgba(244, 63, 94, 0.65)'
      : isHigh
        ? 'rgba(245, 158, 11, 0.55)'
        : this.isDark
          ? 'rgba(125, 211, 252, 0.44)'
          : 'rgba(15, 23, 42, 0.16)';
    ctx.lineWidth = 1.15;
    ctx.stroke();

    ctx.fillStyle = this.isDark ? '#f8fafc' : '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pctText, 72, py + ph / 2 + 0.5);
    ctx.restore();

    // 7. 点击扩散脉冲环与四芒星尘
    for (const rg of this.rings) {
      ctx.save();
      ctx.globalAlpha = clamp(rg.life * 0.72, 0, 1);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const sp of this.sparks) {
      ctx.save();
      ctx.globalAlpha = clamp(sp.life, 0, 1);
      ctx.fillStyle = sp.color;
      if (sp.diamond) {
        this.drawMiniSpark(ctx, sp.x, sp.y, sp.r * 2.1, sp.r * 0.55);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

function renderBarsHtml(data: ContextVizData): string {
  const pct = clamp(data.pct, 0, 100);
  const segCount = 12;
  const filled = Math.round((pct / 100) * segCount);
  const tone = resolveContextTone(pct);
  const emptyBg = data.isDark ? 'rgba(255,255,255,0.075)' : 'rgba(15,23,42,0.075)';

  // 全部激活节严格统一使用权威水位同色系（由底深到顶亮）+ 自底向上持续充能流光
  const bars = Array.from({ length: segCount }, (_, idxFromTop) => {
    const segIdx = segCount - 1 - idxFromTop;
    const active = segIdx < filled;
    const isTopActive = active && segIdx === filled - 1;
    const t = segCount > 1 ? segIdx / (segCount - 1) : 0.5;
    const segCol = sampleToneGradient(tone, t);
    const delaySec = (segIdx * 0.13).toFixed(2);
    const style = active
      ? `background:linear-gradient(90deg, ${segCol}, ${mixHex(segCol, tone.rim, 0.25)});box-shadow:inset 0 1px 0 rgba(255,255,255,0.42)${isTopActive ? `, 0 0 9px ${tone.mid}` : ''};${data.animated ? `animation-delay:${delaySec}s;` : ''}`
      : `background:${emptyBg};`;
    const cls = active
      ? isTopActive && data.animated
        ? 'cviz-prism-seg is-top-glow'
        : data.animated
          ? 'cviz-prism-seg is-charge'
          : 'cviz-prism-seg'
      : 'cviz-prism-seg';
    return `<div class="${cls}" style="${style}"></div>`;
  }).join('');

  const barsTitle = pickLocaleText(
    data.locale,
    '12 节同色系光谱阶梯持续充能柱',
    '12-step monochrome charging energy bars'
  );
  return `
    <div class="cviz-prism-wrap" title="${esc(barsTitle)}">
      <div class="cviz-prism-col">${bars}</div>
      <div class="cviz-prism-scale">
        <span>100%</span>
        <span style="color:#fb7185;">80%</span>
        <span class="cviz-prism-pct" style="color:${tone.accent};">${Math.round(pct)}%</span>
        <span>0%</span>
      </div>
    </div>
  `;
}

function renderRingsHtml(data: ContextVizData): string {
  const pct = clamp(data.pct, 0, 100);
  const hit = clamp(data.cacheHitRate, 0, 100);
  const tone = resolveContextTone(pct);
  const cx = 64;
  const cy = 64;
  const rOut = 49;
  const rIn = 35;
  const cOut = 2 * Math.PI * rOut;
  const cIn = 2 * Math.PI * rIn;
  const trackCol = data.isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)';
  const txtCol = data.isDark ? '#f8fafc' : '#0f172a';
  const mutCol = data.isDark ? '#989fae' : '#64748b';

  // 外环严格统一为权威水位同色系分段（分类之间保留 1.6px 精细光学切口，悬停可读具体分类）
  let outArcs = '';
  const cats = data.categories;
  if (cats.length > 0 && data.maxTokens > 0) {
    let accFrac = 0;
    const validCats = cats.filter((c) => c.tokens > 0);
    outArcs = validCats
      .map((c, idx) => {
        const frac = clamp(c.tokens / data.maxTokens, 0, 1 - accFrac);
        if (frac <= 0.003) return '';
        const segLen = Math.max(2, frac * cOut - (validCats.length > 1 ? 1.8 : 0));
        const offset = -accFrac * cOut;
        accFrac += frac;
        const t = validCats.length > 1 ? idx / (validCats.length - 1) : 0.5;
        const segCol = sampleToneGradient(tone, 0.15 + t * 0.75);
        return `<circle cx="${cx}" cy="${cy}" r="${rOut}" fill="none" stroke="${segCol}" stroke-width="8.5" stroke-dasharray="${segLen.toFixed(2)} ${(cOut - segLen).toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"><title>${esc(c.label)}: ${fmtShort(c.tokens)} (${c.percent}%)</title></circle>`;
      })
      .join('');
  } else if (pct > 0) {
    const dash = (pct / 100) * cOut;
    outArcs = `<circle cx="${cx}" cy="${cy}" r="${rOut}" fill="none" stroke="${tone.mid}" stroke-width="8.5" stroke-linecap="round" stroke-dasharray="${dash.toFixed(2)} ${(cOut - dash).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})" />`;
  }

  const inDash = (hit / 100) * cIn;
  const endAng = (pct / 100) * 360;
  const tipPt = polarToCartesian(cx, cy, rOut, endAng);

  return `
    <svg class="cviz-svg" viewBox="0 0 128 128" aria-hidden="true">
      <circle cx="${cx}" cy="${cy}" r="${rOut}" fill="none" stroke="${trackCol}" stroke-width="8.5" />
      ${outArcs}
      ${
        data.animated
          ? `<g class="cviz-orbit-spin" style="transform-origin:${cx}px ${cy}px;">
               <circle cx="${cx}" cy="${cy}" r="${rOut}" fill="none" stroke="${tone.rim}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="22 ${(cOut - 22).toFixed(1)}" opacity="0.62" />
             </g>`
          : ''
      }
      ${
        pct > 1 && data.animated
          ? `<circle class="cviz-knob-ping" cx="${tipPt.x.toFixed(1)}" cy="${tipPt.y.toFixed(1)}" r="4.5" fill="none" stroke="${tone.light}" stroke-width="1.4" />`
          : ''
      }
      <circle cx="${cx}" cy="${cy}" r="${rIn}" fill="none" stroke="${trackCol}" stroke-width="5.5" />
      ${
        hit > 0
          ? `<circle class="${data.animated ? 'cviz-ring-breathe' : ''}" cx="${cx}" cy="${cy}" r="${rIn}" fill="none" stroke="${tone.light}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${inDash.toFixed(2)} ${(cIn - inDash).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})" opacity="0.72" />`
          : ''
      }
      <text x="${cx}" y="${cy - 1}" text-anchor="middle" fill="${txtCol}" font-size="17" font-weight="700">${Math.round(pct)}%</text>
      <text x="${cx}" y="${cy + 14}" text-anchor="middle" fill="${tone.accent}" font-size="9" font-weight="600">${pickLocaleText(data.locale, `缓存 ${Math.round(hit)}%`, `Cache ${Math.round(hit)}%`)}</text>
      <text x="${cx}" y="${cy + 25}" text-anchor="middle" fill="${mutCol}" font-size="8">${pickLocaleText(data.locale, '外占 / 内缓', 'Ctx / Cache')}</text>
    </svg>
  `;
}

// ---------------------------------------------------------------------------
// 统一控制器：挂载、更新与销毁 9 种样式
// ---------------------------------------------------------------------------
export class ContextVisualController {
  private style: ContextVizStyle;
  private brandPrism: BrandPrismCanvas | null = null;
  private fourStar: FourPointStarCanvas | null = null;
  private vial: ContextVialCanvas | null = null;
  private orb: LiquidOrbCanvas | null = null;
  private hourglass: RefractionHourglassCanvas | null = null;
  private lastData: ContextVizData | null = null;

  constructor(private readonly container: HTMLElement, initialStyle: ContextVizStyle = 'prism') {
    this.style = initialStyle;
  }

  getStyle(): ContextVizStyle {
    return this.style;
  }

  setStyle(next: ContextVizStyle, data?: ContextVizData): void {
    if (next !== this.style) {
      this.teardownActive();
      this.style = next;
    }
    const d = data ?? this.lastData;
    if (d) this.update(d);
  }

  update(data: ContextVizData): void {
    this.lastData = data;
    const setCanvasTitle = (title: string) => {
      const cv = this.container.querySelector('canvas');
      if (cv && typeof cv.setAttribute === 'function') cv.setAttribute('title', title);
    };
    if (this.style === 'prism') {
      const prismTitle = pickLocaleText(data.locale, '移动鼠标偏折棱镜光谱，点击迸发折射星尘', 'Move pointer to bend prism spectrum; click for stardust burst');
      if (!this.brandPrism) {
        this.container.innerHTML = `<canvas class="cviz-prism-canvas" title="${esc(prismTitle)}"></canvas>`;
        const canvas = this.container.querySelector('canvas') as HTMLCanvasElement | null;
        if (canvas) {
          this.brandPrism = new BrandPrismCanvas(canvas, data.isDark);
        }
      } else {
        setCanvasTitle(prismTitle);
      }
      this.brandPrism?.update(data.pct, data.isDark, data.animated);
      return;
    }

    if (this.style === 'vial') {
      const vialTitle = pickLocaleText(data.locale, '移动鼠标轻晃试管，点击激起气泡', 'Move pointer to tilt vial; click for bubbles');
      if (!this.vial) {
        this.container.innerHTML = `<canvas class="cviz-vial-canvas" title="${esc(vialTitle)}"></canvas>`;
        const canvas = this.container.querySelector('canvas') as HTMLCanvasElement | null;
        if (canvas) {
          this.vial = new ContextVialCanvas(canvas, { isDark: data.isDark });
        }
      } else {
        setCanvasTitle(vialTitle);
        this.vial.setTheme(data.isDark);
      }
      this.vial?.setPercent(data.pct, data.animated);
      return;
    }

    if (this.style === 'orb') {
      const orbTitle = pickLocaleText(data.locale, '移动鼠标晃动水晶球，点击激起流体波', 'Move pointer to swirl crystal orb; click for waves');
      if (!this.orb) {
        this.container.innerHTML = `<canvas class="cviz-orb-canvas" title="${esc(orbTitle)}"></canvas>`;
        const canvas = this.container.querySelector('canvas') as HTMLCanvasElement | null;
        if (canvas) {
          this.orb = new LiquidOrbCanvas(canvas, data.isDark);
        }
      } else {
        setCanvasTitle(orbTitle);
      }
      this.orb?.update(data.pct, data.isDark, data.animated);
      return;
    }

    if (this.style === 'hourglass') {
      const hgTitle = pickLocaleText(data.locale, '移动鼠标加速并偏折流沙，点击激发流沙星爆', 'Move pointer to tilt sandflow; click for starburst');
      if (!this.hourglass) {
        this.container.innerHTML = `<canvas class="cviz-hg-canvas" style="cursor:pointer;" title="${esc(hgTitle)}"></canvas>`;
        const canvas = this.container.querySelector('canvas') as HTMLCanvasElement | null;
        if (canvas) {
          this.hourglass = new RefractionHourglassCanvas(canvas, data.isDark);
        }
      } else {
        setCanvasTitle(hgTitle);
      }
      this.hourglass?.update(data.pct, data.isDark, data.animated);
      return;
    }

    if (this.style === 'star') {
      const starTitle = pickLocaleText(data.locale, '移动鼠标偏折四芒星折射面，点击迸发星芒光环', 'Move pointer to tilt star facets; click for aura burst');
      if (!this.fourStar) {
        this.container.innerHTML = `<canvas class="cviz-star-canvas" title="${esc(starTitle)}"></canvas>`;
        const canvas = this.container.querySelector('canvas') as HTMLCanvasElement | null;
        if (canvas) {
          this.fourStar = new FourPointStarCanvas(canvas, data.isDark);
        }
      } else {
        setCanvasTitle(starTitle);
      }
      this.fourStar?.update(data.pct, data.isDark, data.animated);
      return;
    }

    // SVG / CSS 方案（内置无交互持续动效）
    this.teardownActive();
    if (this.style === 'grid') {
      this.container.innerHTML = renderGridHtml(data);
    } else if (this.style === 'gauge') {
      this.container.innerHTML = renderGaugeHtml(data);
    } else if (this.style === 'bars') {
      this.container.innerHTML = renderBarsHtml(data);
    } else if (this.style === 'rings') {
      this.container.innerHTML = renderRingsHtml(data);
    }
  }

  destroy(): void {
    this.teardownActive();
    this.container.innerHTML = '';
  }

  private teardownActive(): void {
    if (this.brandPrism) {
      this.brandPrism.destroy();
      this.brandPrism = null;
    }
    if (this.fourStar) {
      this.fourStar.destroy();
      this.fourStar = null;
    }
    if (this.vial) {
      this.vial.destroy();
      this.vial = null;
    }
    if (this.orb) {
      this.orb.destroy();
      this.orb = null;
    }
    if (this.hourglass) {
      this.hourglass.destroy();
      this.hourglass = null;
    }
  }
}

export function buildContextVisualsCss(isDark: boolean): string {
  const mut = isDark ? '#989fae' : '#64748b';
  const borderSub = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(148,163,184,0.22)';
  return `
    .cviz-stage {
      width: 122px;
      height: 122px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    canvas.cviz-prism-canvas { width: 122px; height: 122px; display: block; }
    canvas.cviz-star-canvas { width: 122px; height: 122px; display: block; }
    canvas.cviz-vial-canvas { width: 62px; height: 114px; display: block; }
    canvas.cviz-orb-canvas { width: 112px; height: 112px; display: block; }
    canvas.cviz-hg-canvas { width: 108px; height: 114px; display: block; }
    .cviz-svg { width: 112px; height: 112px; display: block; overflow: visible; }

    /* 10x10 晶格波扫与末端脉冲 */
    .cviz-grid-box {
      width: 102px;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 3px;
    }
    .cviz-grid-10 {
      display: grid;
      grid-template-columns: repeat(10, 1fr);
      gap: 2px;
      padding: 4.5px;
      border-radius: 8px;
      background: ${isDark ? 'rgba(0,0,0,0.26)' : 'rgba(241,245,249,0.9)'};
      border: 1px solid ${borderSub};
    }
    .cviz-cell { aspect-ratio: 1; border-radius: 2.2px; display: block; }
    .cviz-cell.is-wave { animation: cvizGridWave 3.2s ease-in-out infinite; }
    .cviz-cell.is-tip { animation: cvizTipPulse 1.5s ease-in-out infinite; }
    @keyframes cvizGridWave {
      0%, 100% { opacity: 0.78; filter: brightness(0.96); }
      50% { opacity: 1; filter: brightness(1.24); }
    }
    @keyframes cvizTipPulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.45; transform: scale(0.84); }
    }
    .cviz-mini-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 9.5px;
      color: ${mut};
      padding: 0 2px;
      font-variant-numeric: tabular-nums;
    }

    /* 仪表弧与同心双环持续无交互光学动效 */
    .cviz-arc-flow {
      stroke-dasharray: 22 180;
      animation: cvizArcFlow 2.8s linear infinite;
    }
    @keyframes cvizArcFlow {
      from { stroke-dashoffset: 202; }
      to { stroke-dashoffset: 0; }
    }
    .cviz-knob-ping {
      transform-box: fill-box;
      transform-origin: center;
      animation: cvizKnobPing 2.1s ease-out infinite;
    }
    @keyframes cvizKnobPing {
      0% { opacity: 0.85; transform: scale(0.85); }
      100% { opacity: 0; transform: scale(2.15); }
    }
    .cviz-orbit-spin {
      animation: cvizOrbitSpin 6.5s linear infinite;
    }
    @keyframes cvizOrbitSpin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    .cviz-ring-breathe {
      animation: cvizRingBreathe 2.8s ease-in-out infinite;
    }
    @keyframes cvizRingBreathe {
      0%, 100% { opacity: 0.56; }
      50% { opacity: 0.92; }
    }

    /* 12 节棱镜持续充能波动效 */
    .cviz-prism-wrap {
      width: 98px;
      height: 104px;
      display: flex;
      align-items: stretch;
      justify-content: center;
      gap: 7px;
      padding: 2px 0;
    }
    .cviz-prism-col {
      width: 42px;
      display: flex;
      flex-direction: column;
      gap: 2.2px;
      padding: 3.5px;
      border-radius: 7.5px;
      background: ${isDark ? 'rgba(0,0,0,0.28)' : 'rgba(241,245,249,0.92)'};
      border: 1px solid ${borderSub};
    }
    .cviz-prism-seg { flex: 1; border-radius: 2px; min-height: 4.5px; }
    .cviz-prism-seg.is-charge { animation: cvizPrismCharge 2.4s ease-in-out infinite; }
    .cviz-prism-seg.is-top-glow { animation: cvizTopGlow 1.8s ease-in-out infinite; }
    @keyframes cvizPrismCharge {
      0%, 100% { opacity: 0.80; filter: brightness(0.95); }
      45% { opacity: 1; filter: brightness(1.28); }
    }
    @keyframes cvizTopGlow {
      0%, 100% { opacity: 0.88; filter: brightness(1.0); }
      50% { opacity: 1; filter: brightness(1.36); }
    }
    .cviz-prism-scale {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: flex-start;
      font-size: 9px;
      color: ${mut};
      font-variant-numeric: tabular-nums;
      padding: 2px 0;
    }
    .cviz-prism-pct { font-size: 14px; font-weight: 700; letter-spacing: -0.02em; }
    .cviz-grid-cell {
      transition: transform 140ms ease, filter 140ms ease;
    }
    .cviz-grid-cell:hover {
      transform: scale(1.38);
      filter: brightness(1.32);
      z-index: 2;
    }
    .cviz-prism-seg {
      transition: transform 140ms ease, filter 140ms ease;
    }
    .cviz-prism-seg:hover {
      transform: scaleX(1.09);
      filter: brightness(1.26);
    }
    .cviz-svg-gauge, .cviz-svg-rings {
      transition: transform 200ms ease, filter 200ms ease;
      cursor: pointer;
    }
    .cviz-svg-gauge:hover, .cviz-svg-rings:hover {
      transform: scale(1.035);
      filter: drop-shadow(0 0 10px rgba(56, 189, 248, 0.28));
    }
  `;
}
