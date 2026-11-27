// 上下文占比 7 种光学可视化渲染引擎（净室自研，零外部依赖）
// 1. 全部 7 种样式共享唯一权威水位调色盘 resolveContextTone(pct)（<60% 青蓝 / 60-79% 琥珀 / ≥80% 珊瑚玫红）
// 2. 全部 7 种样式均支持无交互时持续自动播放的细腻光学动效（Canvas 持续微澜/流沙 + SVG/CSS 流光/波扫/脉动）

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
  | 'hourglass';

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
  { id: 'hourglass', label: '折光沙漏', short: '沙漏', desc: '上腔剩余空间与下腔持续下落微光流沙' }
] as const;

export interface ContextVizData {
  pct: number;
  usedTokens: number;
  maxTokens: number;
  cacheHitRate: number;
  categories: ContextCategoryItem[];
  isDark: boolean;
  animated: boolean;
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

class LiquidOrbCanvas {
  private readonly ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private currentPct = 0;
  private targetPct = 0;
  private initialized = false;
  private phase = 0;
  private energy = 0.4;
  private tilt = 0;
  private tiltVel = 0;
  private targetTilt = 0;
  private hovering = false;
  private bubbles: OrbBubble[] = [];
  private isDark: boolean;
  private animated = true;
  private destroyed = false;

  constructor(private readonly canvas: HTMLCanvasElement, isDark: boolean) {
    const c = canvas.getContext('2d');
    if (!c) throw new Error('2D canvas unavailable');
    this.ctx = c;
    this.isDark = isDark;
    canvas.style.cursor = 'pointer';
    canvas.addEventListener('mousemove', this.onMove);
    canvas.addEventListener('mouseleave', this.onLeave);
    canvas.addEventListener('click', this.onClick);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.render();
  }

  private readonly onVisibility = () => {
    if (!document.hidden && this.animated && !this.destroyed) this.wake();
  };

  private readonly onMove = (ev: MouseEvent) => {
    if (!this.animated) return;
    this.hovering = true;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const norm = ((ev.clientX - rect.left) / rect.width - 0.5) * 2;
    this.targetTilt = clamp(norm, -1, 1) * 0.24;
    this.energy = Math.min(1.2, this.energy + 0.04);
    this.wake();
  };

  private readonly onLeave = () => {
    this.hovering = false;
    this.targetTilt = 0;
    this.wake();
  };

  private readonly onClick = () => {
    if (!this.animated) return;
    this.energy = Math.min(1.4, this.energy + 0.8);
    this.tiltVel += (Math.random() > 0.5 ? 1 : -1) * 1.4;
    this.spawnBubbles(5);
    this.wake();
  };

  update(pct: number, isDark: boolean, animated: boolean): void {
    this.isDark = isDark;
    const next = clamp(pct, 0, 100);
    this.targetPct = next;
    this.animated = animated;
    if (!this.initialized) {
      this.initialized = true;
      this.currentPct = next;
      this.energy = animated ? 0.62 : 0;
    } else {
      this.energy = Math.min(1.2, this.energy + 0.25);
    }
    if (!animated) {
      this.currentPct = next;
      this.bubbles = [];
      this.stop();
      this.render();
      return;
    }
    if (this.bubbles.length < 7 && next > 4) {
      this.spawnBubbles(7);
    }
    this.render();
    this.wake();
  }

  destroy(): void {
    this.destroyed = true;
    this.stop();
    this.canvas.removeEventListener('mousemove', this.onMove);
    this.canvas.removeEventListener('mouseleave', this.onLeave);
    this.canvas.removeEventListener('click', this.onClick);
    document.removeEventListener('visibilitychange', this.onVisibility);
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

  private stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private wake(): void {
    if (this.destroyed || !this.animated || this.rafId !== null) return;
    let last = performance.now();
    const tick = (now: number) => {
      if (this.destroyed || !this.animated || document.hidden) {
        this.rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.004, (now - last) / 1000));
      last = now;
      this.step(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private step(dt: number): void {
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

  private render(): void {
    const w = 128;
    const h = 128;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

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

class RefractionHourglassCanvas {
  private readonly ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private currentPct = 0;
  private targetPct = 0;
  private initialized = false;
  private phase = 0;
  private grains: SandGrain[] = [];
  private sparks: SandSpark[] = [];
  private isDark: boolean;
  private animated = true;
  private destroyed = false;
  private hovering = false;
  private pointerNormX = 0;
  private pulseRing = 0;

  constructor(private readonly canvas: HTMLCanvasElement, isDark: boolean) {
    const c = canvas.getContext('2d');
    if (!c) throw new Error('2D canvas unavailable');
    this.ctx = c;
    this.isDark = isDark;
    canvas.addEventListener('mouseenter', this.onEnter);
    canvas.addEventListener('mousemove', this.onMove);
    canvas.addEventListener('mouseleave', this.onLeave);
    canvas.addEventListener('click', this.onClick);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.render();
  }

  private readonly onEnter = () => {
    this.hovering = true;
    this.wake();
  };

  private readonly onMove = (ev: MouseEvent) => {
    const r = this.canvas.getBoundingClientRect();
    if (r.width > 0) {
      this.pointerNormX = clamp(((ev.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
    }
    this.hovering = true;
    this.wake();
  };

  private readonly onLeave = () => {
    this.hovering = false;
    this.pointerNormX = 0;
  };

  private readonly onClick = () => {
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
  };

  private readonly onVisibility = () => {
    if (!document.hidden && this.animated && !this.destroyed) this.wake();
  };

  update(pct: number, isDark: boolean, animated: boolean): void {
    this.isDark = isDark;
    const next = clamp(pct, 0, 100);
    this.targetPct = next;
    this.animated = animated;
    if (!this.initialized) {
      this.initialized = true;
      this.currentPct = next;
    }
    if (!animated) {
      this.currentPct = next;
      this.grains = [];
      this.sparks = [];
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
    this.canvas.removeEventListener('mouseenter', this.onEnter);
    this.canvas.removeEventListener('mousemove', this.onMove);
    this.canvas.removeEventListener('mouseleave', this.onLeave);
    this.canvas.removeEventListener('click', this.onClick);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  private stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private wake(): void {
    if (this.destroyed || !this.animated || this.rafId !== null) return;
    let last = performance.now();
    const tick = (now: number) => {
      if (this.destroyed || !this.animated || document.hidden) {
        this.rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.004, (now - last) / 1000));
      last = now;
      this.step(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private step(dt: number): void {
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

  private render(): void {
    const w = 124;
    const h = 128;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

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
    cellTips.push(`已占用 ${Math.round(pct)}%`);
  }

  const emptyBg = data.isDark ? 'rgba(255,255,255,0.075)' : 'rgba(15,23,42,0.075)';
  const cells = Array.from({ length: 100 }, (_, i) => {
    const active = i < filledCount;
    const isTip = active && i === filledCount - 1;
    const row = Math.floor(i / 10);
    const col = i % 10;
    const gradT = filledCount > 1 ? i / (filledCount - 1) : 0.5;
    const colRgb = active ? sampleToneGradient(tone, gradT) : emptyBg;
    const title = active ? cellTips[i] : `空闲格 #${i + 1}`;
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

  return `
    <div class="cviz-grid-box" title="10×10 光学晶格 · 每格代表 1% 上下文">
      <div class="cviz-grid-10">${cells}</div>
      <div class="cviz-mini-foot">
        <span style="color:${tone.accent};font-weight:700;">${Math.round(pct)}%</span>
        <span>${filledCount}/100 格</span>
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
  const tone = resolveContextTone(pct);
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
// 方案 0（默认）：与插件品牌图标一致的多面三棱镜晶体（2D Canvas 实时波浪 + 折射光谱 + 鼠标互动）
// ---------------------------------------------------------------------------
class BrandPrismCanvas {
  private readonly ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private currentPct = 0;
  private targetPct = 0;
  private initialized = false;
  private phase = 0;
  private energy = 0.42;
  private hoverBoost = 0;
  private targetHover = 0;
  private pointerNormX = 0;
  private sparks: Array<{ x: number; y: number; vx: number; vy: number; color: string; r: number; life: number }> = [];
  private isDark: boolean;
  private animated = true;
  private destroyed = false;

  constructor(private readonly canvas: HTMLCanvasElement, isDark: boolean) {
    const c = canvas.getContext('2d');
    if (!c) throw new Error('2D canvas unavailable');
    this.ctx = c;
    this.isDark = isDark;
    canvas.style.cursor = 'pointer';
    canvas.addEventListener('mousemove', this.onMove);
    canvas.addEventListener('mouseleave', this.onLeave);
    canvas.addEventListener('click', this.onClick);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.render();
  }

  private readonly onVisibility = () => {
    if (!document.hidden && this.animated && !this.destroyed) this.wake();
  };

  private readonly onMove = (ev: MouseEvent) => {
    if (!this.animated) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    this.pointerNormX = clamp(((ev.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1);
    this.targetHover = 1;
    this.energy = Math.min(1.25, this.energy + 0.04);
    this.wake();
  };

  private readonly onLeave = () => {
    this.targetHover = 0;
    this.pointerNormX = 0;
  };

  private readonly onClick = () => {
    if (!this.animated) return;
    this.energy = Math.min(1.5, this.energy + 0.85);
    const cols = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24'];
    for (let i = 0; i < 10 && this.sparks.length < 24; i++) {
      const ang = -Math.PI * 0.9 + (Math.PI * 1.8 * i) / 10;
      const spd = 24 + Math.random() * 44;
      this.sparks.push({
        x: 64,
        y: 22,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: cols[i % cols.length],
        r: 1.4 + Math.random() * 1.4,
        life: 1
      });
    }
    this.wake();
  };

  update(pct: number, isDark: boolean, animated: boolean): void {
    this.isDark = isDark;
    const next = clamp(pct, 0, 100);
    this.targetPct = next;
    this.animated = animated;
    if (!this.initialized) {
      this.initialized = true;
      this.currentPct = next;
    } else {
      this.energy = Math.min(1.2, this.energy + 0.25);
    }
    if (!animated) {
      this.currentPct = next;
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
    this.canvas.removeEventListener('mousemove', this.onMove);
    this.canvas.removeEventListener('mouseleave', this.onLeave);
    this.canvas.removeEventListener('click', this.onClick);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  private stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private wake(): void {
    if (this.destroyed || !this.animated || this.rafId !== null) return;
    let last = performance.now();
    const tick = (now: number) => {
      if (this.destroyed || !this.animated || document.hidden) {
        this.rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.004, (now - last) / 1000));
      last = now;
      this.currentPct += (this.targetPct - this.currentPct) * Math.min(1, dt * 6.5);
      this.phase += dt * (2.4 + this.energy * 1.8);
      this.energy = Math.max(0.32, this.energy * Math.exp(-dt * 1.2));
      this.hoverBoost += (this.targetHover - this.hoverBoost) * Math.min(1, dt * 8);
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const sp = this.sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt * 1.65;
        if (sp.life <= 0) this.sparks.splice(i, 1);
      }
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private render(): void {
    const w = 128;
    const h = 128;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const tone = resolveContextTone(this.currentPct);
    const frac = clamp(this.currentPct / 100, 0, 1);
    const sway = Math.sin(this.phase * 0.7) * 2.2 + this.pointerNormX * 4;
    const strokeBase = this.isDark ? 'rgba(226,232,240,0.58)' : 'rgba(15,23,42,0.46)';

    // 1. 外部倾斜虚线光学轨道环（复刻品牌图标基因）
    ctx.save();
    ctx.translate(64, 70);
    ctx.rotate(-0.21 + Math.sin(this.phase * 0.45) * 0.03);
    ctx.strokeStyle = this.isDark ? 'rgba(148,163,184,0.28)' : 'rgba(71,85,105,0.24)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.lineDashOffset = -this.phase * 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 48, 16.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 2. 左侧入射白光 + 右侧三道折射彩虹光束（随鼠标与动画灵动呼吸）
    const beamAlpha = 0.68 + this.hoverBoost * 0.28 + Math.sin(this.phase) * 0.10;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = this.isDark ? `rgba(226,232,240,${(0.45 + this.hoverBoost * 0.25).toFixed(2)})` : `rgba(51,65,85,${(0.36 + this.hoverBoost * 0.22).toFixed(2)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(10, 68 + sway * 0.3);
    ctx.lineTo(42, 59);
    ctx.stroke();

    const rays: Array<[number, number, string]> = [
      [58, 46 - sway * 0.5, '#38bdf8'],
      [63, 61 + sway * 0.15, '#a78bfa'],
      [68, 76 + sway * 0.6, '#34d399']
    ];
    for (const [sy, ey, col] of rays) {
      ctx.strokeStyle = col;
      ctx.globalAlpha = clamp(beamAlpha, 0.4, 0.98);
      ctx.lineWidth = 2.4 + this.hoverBoost * 0.8;
      ctx.beginPath();
      ctx.moveTo(82, sy);
      ctx.lineTo(118, ey);
      ctx.stroke();
    }
    ctx.restore();

    // 3. 棱镜多面体玻璃底壳（顶 64,18 / 左 26,92 / 底 64,105 / 右 102,92）
    const drawPrismPath = () => {
      ctx.beginPath();
      ctx.moveTo(64, 18);
      ctx.lineTo(102, 92);
      ctx.lineTo(64, 105);
      ctx.lineTo(26, 92);
      ctx.closePath();
    };

    ctx.save();
    drawPrismPath();
    const glassBg = ctx.createLinearGradient(28, 20, 100, 104);
    if (this.isDark) {
      glassBg.addColorStop(0, 'rgba(125,211,252,0.12)');
      glassBg.addColorStop(0.55, 'rgba(167,139,250,0.10)');
      glassBg.addColorStop(1, 'rgba(15,23,42,0.52)');
    } else {
      glassBg.addColorStop(0, 'rgba(241,245,249,0.92)');
      glassBg.addColorStop(0.6, 'rgba(224,242,254,0.55)');
      glassBg.addColorStop(1, 'rgba(226,232,240,0.68)');
    }
    ctx.fillStyle = glassBg;
    ctx.fill();

    // 4. 在棱镜内部裁切绘制水位液体（权威色盘 + 轻柔波面）
    ctx.clip();
    const topY = 20;
    const botY = 105;
    const fillY = botY - frac * (botY - topY);
    const amp = this.animated ? (1.6 + this.energy * 1.9) * Math.sin(Math.min(1, frac * 2.4) * Math.PI * 0.5) : 0.6;

    if (frac > 0.005) {
      // 后层柔和波
      ctx.beginPath();
      ctx.moveTo(20, botY + 6);
      for (let x = 22; x <= 106; x += 4) {
        const y = fillY + Math.sin(x * 0.085 + this.phase * 0.9 + 1.4) * amp * 0.85;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(108, botY + 6);
      ctx.closePath();
      ctx.fillStyle = tone.light;
      ctx.globalAlpha = 0.45;
      ctx.fill();

      // 主液面波
      ctx.globalAlpha = 0.88;
      const liqGrad = ctx.createLinearGradient(64, fillY - 4, 64, botY);
      liqGrad.addColorStop(0, tone.light);
      liqGrad.addColorStop(0.45, tone.mid);
      liqGrad.addColorStop(1, tone.deep);
      ctx.beginPath();
      ctx.moveTo(20, botY + 6);
      for (let x = 22; x <= 106; x += 4) {
        const y = fillY + Math.sin(x * 0.095 + this.phase + this.pointerNormX * 1.4) * amp;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(108, botY + 6);
      ctx.closePath();
      ctx.fillStyle = liqGrad;
      ctx.fill();
    }

    // 三面刻面玻璃叠加质感（左面微青、右面微紫、底面折射棱面）
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(125,211,252,0.14)';
    ctx.beginPath();
    ctx.moveTo(64, 18);
    ctx.lineTo(26, 92);
    ctx.lineTo(64, 79);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(196,181,253,0.12)';
    ctx.beginPath();
    ctx.moveTo(64, 18);
    ctx.lineTo(102, 92);
    ctx.lineTo(64, 79);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(52,211,153,0.14)';
    ctx.beginPath();
    ctx.moveTo(26, 92);
    ctx.lineTo(64, 79);
    ctx.lineTo(102, 92);
    ctx.lineTo(64, 105);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 5. 棱镜清晰轮廓 + 中央白色高光棱脊 + 顶部折射光点
    ctx.save();
    drawPrismPath();
    ctx.strokeStyle = strokeBase;
    ctx.lineWidth = 2.1;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 19);
    ctx.lineTo(64, 79);
    ctx.stroke();

    // 顶角星光圆点
    const glowR = 3.2 + Math.sin(this.phase * 1.5) * 0.7 + this.hoverBoost * 1.1;
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.arc(64, 18, glowR, 0, Math.PI * 2);
    ctx.fill();

    // 百分比居中徽章（高对比度，清晰可读）
    const pctText = `${Math.round(this.currentPct)}%`;
    ctx.font = '800 14px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    const tw = ctx.measureText(pctText).width;
    const pw = tw + 12;
    ctx.fillStyle = this.isDark ? 'rgba(15,23,42,0.78)' : 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    ctx.roundRect(64 - pw / 2, 62, pw, 20, 10);
    ctx.fill();
    ctx.fillStyle = this.isDark ? '#f8fafc' : '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pctText, 64, 72.5);
    ctx.restore();

    // 点击星尘
    for (const sp of this.sparks) {
      ctx.save();
      ctx.globalAlpha = clamp(sp.life, 0, 1);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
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

  return `
    <div class="cviz-prism-wrap" title="12 节同色系光谱阶梯持续充能柱">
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
      <text x="${cx}" y="${cy + 14}" text-anchor="middle" fill="${tone.accent}" font-size="9" font-weight="600">缓存 ${Math.round(hit)}%</text>
      <text x="${cx}" y="${cy + 25}" text-anchor="middle" fill="${mutCol}" font-size="8">外占 / 内缓</text>
    </svg>
  `;
}

// ---------------------------------------------------------------------------
// 统一控制器：挂载、更新与销毁 7 种样式
// ---------------------------------------------------------------------------
export class ContextVisualController {
  private style: ContextVizStyle;
  private brandPrism: BrandPrismCanvas | null = null;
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
    if (this.style === 'prism') {
      if (!this.brandPrism) {
        this.container.innerHTML = `<canvas class="cviz-prism-canvas" title="移动鼠标偏折棱镜光谱，点击迸发折射星尘"></canvas>`;
        const canvas = this.container.querySelector('canvas') as HTMLCanvasElement | null;
        if (canvas) {
          this.brandPrism = new BrandPrismCanvas(canvas, data.isDark);
        }
      }
      this.brandPrism?.update(data.pct, data.isDark, data.animated);
      return;
    }

    if (this.style === 'vial') {
      if (!this.vial) {
        this.container.innerHTML = `<canvas class="cviz-vial-canvas" title="移动鼠标轻晃试管，点击激起气泡"></canvas>`;
        const canvas = this.container.querySelector('canvas') as HTMLCanvasElement | null;
        if (canvas) {
          this.vial = new ContextVialCanvas(canvas, { isDark: data.isDark });
        }
      } else {
        this.vial.setTheme(data.isDark);
      }
      this.vial?.setPercent(data.pct, data.animated);
      return;
    }

    if (this.style === 'orb') {
      if (!this.orb) {
        this.container.innerHTML = `<canvas class="cviz-orb-canvas" title="移动鼠标晃动水晶球，点击激起流体波"></canvas>`;
        const canvas = this.container.querySelector('canvas') as HTMLCanvasElement | null;
        if (canvas) {
          this.orb = new LiquidOrbCanvas(canvas, data.isDark);
        }
      }
      this.orb?.update(data.pct, data.isDark, data.animated);
      return;
    }

    if (this.style === 'hourglass') {
      if (!this.hourglass) {
        this.container.innerHTML = `<canvas class="cviz-hg-canvas" style="cursor:pointer;" title="移动鼠标加速并偏折流沙，点击激发流沙星爆"></canvas>`;
        const canvas = this.container.querySelector('canvas') as HTMLCanvasElement | null;
        if (canvas) {
          this.hourglass = new RefractionHourglassCanvas(canvas, data.isDark);
        }
      }
      this.hourglass?.update(data.pct, data.isDark, data.animated);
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
      width: 108px;
      height: 108px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    canvas.cviz-prism-canvas { width: 108px; height: 108px; display: block; }
    canvas.cviz-vial-canvas { width: 58px; height: 106px; display: block; }
    canvas.cviz-orb-canvas { width: 104px; height: 104px; display: block; }
    canvas.cviz-hg-canvas { width: 100px; height: 106px; display: block; }
    .cviz-svg { width: 104px; height: 104px; display: block; overflow: visible; }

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
