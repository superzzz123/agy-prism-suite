// 上下文占比 7 种光学可视化渲染引擎（净室自研，零外部依赖）
// 支持自由切换：光学试管 / 流体水晶球 / 10×10 晶格矩阵 / 240° 精密仪表弧 / 棱镜能量柱 / 同心双环雷达 / 折光沙漏

import type { ContextCategoryItem } from '../shared/types.js';
import { ContextVialCanvas } from './flask-vial.js';

export type ContextVizStyle =
  | 'vial'
  | 'orb'
  | 'grid'
  | 'gauge'
  | 'prism'
  | 'rings'
  | 'hourglass';

export interface ContextVizSpec {
  id: ContextVizStyle;
  label: string;
  short: string;
  desc: string;
}

export const CONTEXT_VIZ_SPECS: readonly ContextVizSpec[] = [
  { id: 'vial', label: '光学试管', short: '试管', desc: '硼硅圆底玻璃试管与实时液面波动' },
  { id: 'orb', label: '流体水晶球', short: '水球', desc: '球形玻璃罩内双层流体波与焦散光晕' },
  { id: 'grid', label: '10×10 晶格', short: '晶格', desc: '100 颗分类分色发光微晶格，每格代表 1%' },
  { id: 'gauge', label: '精密仪表弧', short: '仪表', desc: '240° 刻度仪表盘与 60%/80% 警戒区弧' },
  { id: 'prism', label: '棱镜能量柱', short: '棱镜', desc: '12 节多面体切面分段折射能量柱' },
  { id: 'rings', label: '同心双环', short: '双环', desc: '外环上下文分类占比 + 内环缓存命中率' },
  { id: 'hourglass', label: '折光沙漏', short: '沙漏', desc: '上腔剩余空间与下腔已占微光流沙' }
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

const CAT_COLORS = ['#38bdf8', '#a78bfa', '#14b8a6', '#f59e0b', '#fb7185', '#60a5fa'];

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

interface Palette {
  top: string;
  mid: string;
  bottom: string;
  glow: string;
  rim: string;
  accent: string;
  statusText: string;
}

function resolvePalette(pct: number): Palette {
  if (pct >= 80) {
    return {
      top: '#fda4af',
      mid: '#f43f5e',
      bottom: '#be123c',
      glow: 'rgba(244, 63, 94, 0.36)',
      rim: '#ffe4e6',
      accent: '#fb7185',
      statusText: '临界'
    };
  }
  if (pct >= 60) {
    return {
      top: '#fde68a',
      mid: '#f59e0b',
      bottom: '#b45309',
      glow: 'rgba(245, 158, 11, 0.34)',
      rim: '#fef3c7',
      accent: '#fbbf24',
      statusText: '偏高'
    };
  }
  return {
    top: '#67e8f9',
    mid: '#14b8a6',
    bottom: '#0284c7',
    glow: 'rgba(20, 184, 166, 0.32)',
    rim: '#cffafe',
    accent: '#2dd4bf',
    statusText: '充裕'
  };
}

// ---------------------------------------------------------------------------
// 方案 2：2D Canvas 流体水晶球（双层液波 + 倾斜重力 + 菲涅耳球面高光 + 焦散 + 气泡）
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
  private energy = 0.35;
  private tilt = 0;
  private tiltVel = 0;
  private targetTilt = 0;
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
    this.render();
  }

  private readonly onMove = (ev: MouseEvent) => {
    if (!this.animated) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const norm = ((ev.clientX - rect.left) / rect.width - 0.5) * 2;
    this.targetTilt = clamp(norm, -1, 1) * 0.24;
    this.energy = Math.min(1.2, this.energy + 0.04);
    this.wake();
  };

  private readonly onLeave = () => {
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
      this.energy = animated ? 0.65 : 0;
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
    if (this.bubbles.length < 6 && next > 6) {
      this.spawnBubbles(6);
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
  }

  private spawnBubbles(count: number): void {
    for (let i = 0; i < count; i++) {
      if (this.bubbles.length >= 16) break;
      this.bubbles.push({
        x: 34 + Math.random() * 44,
        y: 88 - Math.random() * 14,
        r: 1 + Math.random() * 1.8,
        vy: 14 + Math.random() * 20,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.4 + Math.random() * 0.45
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
    this.energy = Math.max(0.18, this.energy * Math.exp(-dt * 1.3));

    const acc = (this.targetTilt - this.tilt) * 26 - this.tiltVel * 5.2;
    this.tiltVel += acc * dt;
    this.tilt += this.tiltVel * dt;

    const r = 44;
    const cy = 56;
    const frac = clamp(this.currentPct / 100, 0, 1);
    const surfaceY = cy + r - frac * (r * 2);

    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.y -= b.vy * dt;
      b.x += Math.sin(this.phase * 1.5 + b.phase) * 5 * dt;
      if (b.y < surfaceY + 4 || b.y < cy - r + 4) {
        this.bubbles.splice(i, 1);
      }
    }
    if (this.currentPct > 8 && this.bubbles.length < 7 && Math.random() < dt * 2.5) {
      this.spawnBubbles(1);
    }
  }

  private render(): void {
    const w = 112;
    const h = 112;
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
    const r = 45;
    const pal = resolvePalette(this.currentPct);
    const frac = clamp(this.currentPct / 100, 0, 1);

    // 底部柔和环境光晕
    const aura = ctx.createRadialGradient(cx, cy + r - 4, 4, cx, cy + r - 2, r * 0.9);
    aura.addColorStop(0, pal.glow);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r + 1, r * 0.78, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // 玻璃球内腔底色
    const innerBg = ctx.createRadialGradient(cx - 12, cy - 14, 6, cx, cy, r);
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
    const amp = this.animated ? (1.8 + this.energy * 2.4) * Math.sin(Math.min(1, frac * 2.2) * Math.PI * 0.5) : 0.8;

    const drawWave = (phaseShift: number, ampScale: number, fill: string | CanvasGradient, yBias: number) => {
      ctx.beginPath();
      ctx.moveTo(cx - r - 4, cy + r + 6);
      for (let x = cx - r - 2; x <= cx + r + 2; x += 3) {
        const normX = (x - cx) / r;
        const slope = normX * this.tilt * 14;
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
      // 后层远景波
      drawWave(1.9, 0.75, this.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(148,163,184,0.26)', -1.5);

      // 前层主流体渐变
      const liqGrad = ctx.createLinearGradient(cx, surfaceBaseY - 4, cx, cy + r);
      liqGrad.addColorStop(0, pal.top);
      liqGrad.addColorStop(0.42, pal.mid);
      liqGrad.addColorStop(1, pal.bottom);
      drawWave(0, 1, liqGrad, 0);

      // 液面高光边沿
      ctx.beginPath();
      for (let x = cx - r; x <= cx + r; x += 3) {
        const normX = (x - cx) / r;
        const slope = normX * this.tilt * 14;
        const wave =
          Math.sin(normX * 3.4 + this.phase) * amp +
          Math.cos(normX * 5.6 - this.phase * 0.72) * amp * 0.38;
        const y = surfaceBaseY + slope + wave;
        if (x === cx - r) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = pal.rim;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // 底部折射焦散亮斑
      const caustic = ctx.createRadialGradient(cx, cy + r - 8, 2, cx, cy + r - 6, r * 0.56);
      caustic.addColorStop(0, 'rgba(255,255,255,0.42)');
      caustic.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = caustic;
      ctx.beginPath();
      ctx.ellipse(cx, cy + r - 8, r * 0.45, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // 微气泡
      for (const b of this.bubbles) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${b.alpha.toFixed(2)})`;
        ctx.fill();
      }
    }

    ctx.restore();

    // 菲涅耳球面高光弧（左上主反光 + 右下极细回光）
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 3.5, Math.PI * 1.08, Math.PI * 1.46);
    ctx.strokeStyle = this.isDark ? 'rgba(255,255,255,0.46)' : 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r - 4, Math.PI * 0.14, Math.PI * 0.38);
    ctx.strokeStyle = this.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.52)';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.stroke();

    // 外玻璃壳描边
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = this.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(100,116,139,0.34)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 居中磨砂读数胶囊
    const pillW = 46;
    const pillH = 22;
    const px = cx - pillW / 2;
    const py = cy - pillH / 2;
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, pillH, 11);
    ctx.fillStyle = this.isDark ? 'rgba(15, 18, 26, 0.72)' : 'rgba(255, 255, 255, 0.84)';
    ctx.fill();
    ctx.strokeStyle = this.isDark ? 'rgba(255,255,255,0.18)' : 'rgba(148,163,184,0.34)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = this.isDark ? '#f8fafc' : '#0f172a';
    ctx.font = '700 12px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(this.currentPct)}%`, cx, cy + 0.5);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// 方案 7：2D Canvas 折光沙漏（上腔剩余晶沙 + 下腔已占沙堆 + 细颈落沙流）
// ---------------------------------------------------------------------------
interface SandGrain {
  y: number;
  xOff: number;
  vy: number;
  r: number;
  alpha: number;
}

class RefractionHourglassCanvas {
  private readonly ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private currentPct = 0;
  private targetPct = 0;
  private initialized = false;
  private grains: SandGrain[] = [];
  private isDark: boolean;
  private animated = true;
  private destroyed = false;

  constructor(private readonly canvas: HTMLCanvasElement, isDark: boolean) {
    const c = canvas.getContext('2d');
    if (!c) throw new Error('2D canvas unavailable');
    this.ctx = c;
    this.isDark = isDark;
    this.render();
  }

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
    this.currentPct += (this.targetPct - this.currentPct) * Math.min(1, dt * 6);
    const neckY = 58;
    const frac = clamp(this.currentPct / 100, 0, 1);
    const botTopY = 104 - Math.sqrt(frac) * 38;

    if (frac < 0.99 && this.grains.length < 11 && Math.random() < dt * 16) {
      this.grains.push({
        y: neckY,
        xOff: (Math.random() - 0.5) * 2.2,
        vy: 38 + Math.random() * 26,
        r: 0.9 + Math.random() * 0.7,
        alpha: 0.65 + Math.random() * 0.35
      });
    }
    for (let i = this.grains.length - 1; i >= 0; i--) {
      const g = this.grains[i];
      g.y += g.vy * dt;
      if (g.y >= botTopY) {
        this.grains.splice(i, 1);
      }
    }
  }

  private render(): void {
    const w = 108;
    const h = 116;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const topY = 12;
    const midY = 58;
    const botY = 104;
    const halfW = 30;
    const neckHalf = 3.2;
    const frac = clamp(this.currentPct / 100, 0, 1);
    const remFrac = 1 - frac;
    const pal = resolvePalette(this.currentPct);

    const traceUpper = () => {
      ctx.beginPath();
      ctx.moveTo(cx - halfW, topY);
      ctx.lineTo(cx + halfW, topY);
      ctx.bezierCurveTo(cx + halfW, topY + 22, cx + neckHalf, midY - 12, cx + neckHalf, midY);
      ctx.lineTo(cx - neckHalf, midY);
      ctx.bezierCurveTo(cx - neckHalf, midY - 12, cx - halfW, topY + 22, cx - halfW, topY);
      ctx.closePath();
    };

    const traceLower = () => {
      ctx.beginPath();
      ctx.moveTo(cx - neckHalf, midY);
      ctx.lineTo(cx + neckHalf, midY);
      ctx.bezierCurveTo(cx + neckHalf, midY + 12, cx + halfW, botY - 22, cx + halfW, botY);
      ctx.lineTo(cx - halfW, botY);
      ctx.bezierCurveTo(cx - halfW, botY - 22, cx - neckHalf, midY + 12, cx - neckHalf, midY);
      ctx.closePath();
    };

    // 玻璃腔体底色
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
      ctx.quadraticCurveTo(cx, sandTop + 3.5, cx + halfW, sandTop);
      ctx.lineTo(cx + halfW, midY);
      ctx.lineTo(cx - halfW, midY);
      ctx.closePath();
      ctx.fillStyle = gTop;
      ctx.fill();
      ctx.restore();
    }

    // 下腔已占彩沙堆 + 下落细沙流
    ctx.save();
    traceLower();
    ctx.clip();
    if (frac > 0.01) {
      const moundH = Math.sqrt(frac) * (botY - midY - 4);
      const peakY = botY - moundH;
      const sideY = botY - moundH * 0.56;
      const gBot = ctx.createLinearGradient(cx, peakY, cx, botY);
      gBot.addColorStop(0, pal.top);
      gBot.addColorStop(0.5, pal.mid);
      gBot.addColorStop(1, pal.bottom);
      ctx.beginPath();
      ctx.moveTo(cx - halfW - 2, botY + 2);
      ctx.lineTo(cx - halfW - 2, sideY);
      ctx.quadraticCurveTo(cx, peakY - 4, cx + halfW + 2, sideY);
      ctx.lineTo(cx + halfW + 2, botY + 2);
      ctx.closePath();
      ctx.fillStyle = gBot;
      ctx.fill();

      // 沙堆高光顶脊
      ctx.beginPath();
      ctx.moveTo(cx - 12, sideY + 1);
      ctx.quadraticCurveTo(cx, peakY - 2, cx + 12, sideY + 1);
      ctx.strokeStyle = pal.rim;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 细沙流柱与离散闪亮沙粒
    if (frac < 0.99) {
      const streamEnd = botY - Math.sqrt(frac) * (botY - midY - 6);
      ctx.strokeStyle = pal.top;
      ctx.globalAlpha = 0.34;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cx, midY);
      ctx.lineTo(cx, streamEnd);
      ctx.stroke();
      ctx.globalAlpha = 1;

      for (const g of this.grains) {
        ctx.beginPath();
        ctx.arc(cx + g.xOff, g.y, g.r, 0, Math.PI * 2);
        ctx.fillStyle = pal.top;
        ctx.globalAlpha = g.alpha;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // 玻璃轮廓线与左侧反光条
    const strokeCol = this.isDark ? 'rgba(255,255,255,0.24)' : 'rgba(100,116,139,0.38)';
    traceUpper();
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    traceLower();
    ctx.stroke();

    // 顶/底金属端盖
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

    // 底部中央读数微丸
    ctx.beginPath();
    ctx.roundRect(cx - 21, midY - 9, 42, 18, 9);
    ctx.fillStyle = this.isDark ? 'rgba(15, 18, 26, 0.84)' : 'rgba(255, 255, 255, 0.90)';
    ctx.fill();
    ctx.strokeStyle = this.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(148,163,184,0.32)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = this.isDark ? '#f8fafc' : '#0f172a';
    ctx.font = '700 10.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(this.currentPct)}%`, cx, midY + 0.4);
  }
}

// ---------------------------------------------------------------------------
// 静态/SVG 方案渲染器（晶格 / 仪表弧 / 棱镜柱 / 同心双环）
// ---------------------------------------------------------------------------
function renderGridHtml(data: ContextVizData): string {
  const pct = clamp(data.pct, 0, 100);
  const filledCount = Math.round(pct);
  const pal = resolvePalette(pct);
  const cats = data.categories;
  const max = data.maxTokens || 1;

  // 按分类比例给已点亮格子分配颜色与悬停说明
  const cellColors: Array<{ col: string; tip: string }> = [];
  if (cats.length > 0 && filledCount > 0) {
    for (let ci = 0; ci < cats.length; ci++) {
      const c = cats[ci];
      const count = Math.max(1, Math.round((c.tokens / max) * 100));
      const col = CAT_COLORS[ci % CAT_COLORS.length];
      for (let k = 0; k < count && cellColors.length < filledCount; k++) {
        cellColors.push({ col, tip: `${c.label} · ${fmtShort(c.tokens)} (${c.percent}%)` });
      }
    }
  }
  while (cellColors.length < filledCount) {
    cellColors.push({ col: pal.mid, tip: `已占用 ${Math.round(pct)}%` });
  }

  const emptyBg = data.isDark ? 'rgba(255,255,255,0.075)' : 'rgba(15,23,42,0.075)';
  const cells = Array.from({ length: 100 }, (_, i) => {
    const active = i < filledCount;
    const isTip = active && i === filledCount - 1;
    const bg = active ? cellColors[i].col : emptyBg;
    const title = active ? cellColors[i].tip : `空闲格 #${i + 1}`;
    const glow = isTip ? `box-shadow:0 0 6px ${cellColors[i].col};` : '';
    return `<span class="cviz-cell${isTip ? ' is-pulse' : ''}" style="background:${bg};${glow}" title="${esc(title)}"></span>`;
  }).join('');

  return `
    <div class="cviz-grid-box" title="10×10 光学晶格 · 每格代表 1% 上下文">
      <div class="cviz-grid-10">${cells}</div>
      <div class="cviz-mini-foot">
        <span style="color:${pal.accent};font-weight:700;">${Math.round(pct)}%</span>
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
  const pal = resolvePalette(pct);
  const cx = 56;
  const cy = 60;
  const r = 42;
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
    const p1 = polarToCartesian(cx, cy, r - (major ? 9.5 : 7), a);
    const p2 = polarToCartesian(cx, cy, r - 4.5, a);
    const col = i === 16 ? '#fb7185' : i === 12 ? '#fbbf24' : tickCol;
    return `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${col}" stroke-width="${major ? 1.3 : 0.8}" stroke-linecap="round" />`;
  }).join('');

  const knob = polarToCartesian(cx, cy, r, Math.max(startAng + 2, endAng));

  return `
    <svg class="cviz-svg" viewBox="0 0 112 110" aria-hidden="true">
      <defs>
        <linearGradient id="cvizGaugeGrad" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="${pal.bottom}" />
          <stop offset="55%" stop-color="${pal.mid}" />
          <stop offset="100%" stop-color="${pal.top}" />
        </linearGradient>
      </defs>
      <path d="${describeArc(cx, cy, r, startAng, startAng + totalSpan)}" fill="none" stroke="${trackCol}" stroke-width="7.5" stroke-linecap="round" />
      <path d="${describeArc(cx, cy, r, startAng + totalSpan * 0.6, startAng + totalSpan * 0.8)}" fill="none" stroke="rgba(245,158,11,0.24)" stroke-width="7.5" />
      <path d="${describeArc(cx, cy, r, startAng + totalSpan * 0.8, startAng + totalSpan)}" fill="none" stroke="rgba(244,63,94,0.28)" stroke-width="7.5" stroke-linecap="round" />
      ${ticks}
      ${pct > 0.5 ? `<path d="${describeArc(cx, cy, r, startAng, Math.max(startAng + 2, endAng))}" fill="none" stroke="url(#cvizGaugeGrad)" stroke-width="7.5" stroke-linecap="round" />` : ''}
      ${pct > 0.5 ? `<circle cx="${knob.x.toFixed(1)}" cy="${knob.y.toFixed(1)}" r="4.2" fill="${pal.rim}" stroke="${pal.mid}" stroke-width="1.8" />` : ''}
      <text x="${cx}" y="${cy + 1}" text-anchor="middle" fill="${txtCol}" font-size="18" font-weight="700">${Math.round(pct)}%</text>
      <text x="${cx}" y="${cy + 16}" text-anchor="middle" fill="${pal.accent}" font-size="9" font-weight="600">${pal.statusText}</text>
      <text x="19" y="99" text-anchor="middle" fill="${mutCol}" font-size="8">0</text>
      <text x="93" y="99" text-anchor="middle" fill="${mutCol}" font-size="8">100</text>
    </svg>
  `;
}

function renderPrismHtml(data: ContextVizData): string {
  const pct = clamp(data.pct, 0, 100);
  const segCount = 12;
  const filled = Math.round((pct / 100) * segCount);
  const pal = resolvePalette(pct);
  const emptyBg = data.isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.07)';

  const segColors = [
    '#06b6d4', '#14b8a6', '#10b981', '#22c55e',
    '#38bdf8', '#60a5fa', '#818cf8', '#a78bfa',
    '#f59e0b', '#fb923c', '#f43f5e', '#e11d48'
  ];

  // 从顶部(11)到底部(0)排列
  const bars = Array.from({ length: segCount }, (_, idxFromTop) => {
    const segIdx = segCount - 1 - idxFromTop;
    const active = segIdx < filled;
    const isTopActive = active && segIdx === filled - 1;
    const col = segColors[segIdx];
    const style = active
      ? `background:linear-gradient(90deg, ${col}, ${col}cc);box-shadow:inset 0 1px 0 rgba(255,255,255,0.45)${isTopActive ? `, 0 0 8px ${col}aa` : ''};`
      : `background:${emptyBg};`;
    return `<div class="cviz-prism-seg${isTopActive ? ' is-top' : ''}" style="${style}"></div>`;
  }).join('');

  return `
    <div class="cviz-prism-wrap" title="12 节光学棱镜切面能量柱">
      <div class="cviz-prism-col">${bars}</div>
      <div class="cviz-prism-scale">
        <span>100%</span>
        <span style="color:#fb7185;">80%</span>
        <span class="cviz-prism-pct" style="color:${pal.accent};">${Math.round(pct)}%</span>
        <span>0%</span>
      </div>
    </div>
  `;
}

function renderRingsHtml(data: ContextVizData): string {
  const pct = clamp(data.pct, 0, 100);
  const hit = clamp(data.cacheHitRate, 0, 100);
  const pal = resolvePalette(pct);
  const cx = 56;
  const cy = 56;
  const rOut = 43;
  const rIn = 31;
  const cOut = 2 * Math.PI * rOut;
  const cIn = 2 * Math.PI * rIn;
  const trackCol = data.isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)';
  const txtCol = data.isDark ? '#f8fafc' : '#0f172a';
  const mutCol = data.isDark ? '#989fae' : '#64748b';

  let outArcs = '';
  const cats = data.categories;
  if (cats.length > 0 && data.maxTokens > 0) {
    let accFrac = 0;
    outArcs = cats
      .map((c, idx) => {
        const frac = clamp(c.tokens / data.maxTokens, 0, 1 - accFrac);
        if (frac <= 0.002) return '';
        const dash = frac * cOut;
        const offset = -accFrac * cOut;
        accFrac += frac;
        const col = CAT_COLORS[idx % CAT_COLORS.length];
        return `<circle cx="${cx}" cy="${cy}" r="${rOut}" fill="none" stroke="${col}" stroke-width="7.5" stroke-dasharray="${dash.toFixed(2)} ${(cOut - dash).toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"><title>${esc(c.label)}: ${fmtShort(c.tokens)}</title></circle>`;
      })
      .join('');
  } else if (pct > 0) {
    const dash = (pct / 100) * cOut;
    outArcs = `<circle cx="${cx}" cy="${cy}" r="${rOut}" fill="none" stroke="${pal.mid}" stroke-width="7.5" stroke-linecap="round" stroke-dasharray="${dash.toFixed(2)} ${(cOut - dash).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})" />`;
  }

  const inDash = (hit / 100) * cIn;

  return `
    <svg class="cviz-svg" viewBox="0 0 112 112" aria-hidden="true">
      <circle cx="${cx}" cy="${cy}" r="${rOut}" fill="none" stroke="${trackCol}" stroke-width="7.5" />
      ${outArcs}
      <circle cx="${cx}" cy="${cy}" r="${rIn}" fill="none" stroke="${trackCol}" stroke-width="5" />
      ${hit > 0 ? `<circle cx="${cx}" cy="${cy}" r="${rIn}" fill="none" stroke="#10b981" stroke-width="5" stroke-linecap="round" stroke-dasharray="${inDash.toFixed(2)} ${(cIn - inDash).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})" />` : ''}
      <text x="${cx}" y="${cy - 1}" text-anchor="middle" fill="${txtCol}" font-size="15.5" font-weight="700">${Math.round(pct)}%</text>
      <text x="${cx}" y="${cy + 13}" text-anchor="middle" fill="#10b981" font-size="8.5" font-weight="600">缓存 ${Math.round(hit)}%</text>
      <text x="${cx}" y="${cy + 23}" text-anchor="middle" fill="${mutCol}" font-size="7.5">外占/内缓</text>
    </svg>
  `;
}

// ---------------------------------------------------------------------------
// 统一控制器：挂载、更新与销毁 7 种样式
// ---------------------------------------------------------------------------
export class ContextVisualController {
  private style: ContextVizStyle;
  private vial: ContextVialCanvas | null = null;
  private orb: LiquidOrbCanvas | null = null;
  private hourglass: RefractionHourglassCanvas | null = null;
  private lastData: ContextVizData | null = null;

  constructor(private readonly container: HTMLElement, initialStyle: ContextVizStyle) {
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
        this.container.innerHTML = `<canvas class="cviz-hg-canvas" title="折光沙漏：上腔剩余空间，下腔已占流沙"></canvas>`;
        const canvas = this.container.querySelector('canvas') as HTMLCanvasElement | null;
        if (canvas) {
          this.hourglass = new RefractionHourglassCanvas(canvas, data.isDark);
        }
      }
      this.hourglass?.update(data.pct, data.isDark, data.animated);
      return;
    }

    // SVG / CSS 静态渲染方案
    this.teardownActive();
    if (this.style === 'grid') {
      this.container.innerHTML = renderGridHtml(data);
    } else if (this.style === 'gauge') {
      this.container.innerHTML = renderGaugeHtml(data);
    } else if (this.style === 'prism') {
      this.container.innerHTML = renderPrismHtml(data);
    } else if (this.style === 'rings') {
      this.container.innerHTML = renderRingsHtml(data);
    }
  }

  destroy(): void {
    this.teardownActive();
    this.container.innerHTML = '';
  }

  private teardownActive(): void {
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
      width: 118px;
      height: 118px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    canvas.cviz-vial-canvas { width: 64px; height: 116px; display: block; }
    canvas.cviz-orb-canvas { width: 112px; height: 112px; display: block; }
    canvas.cviz-hg-canvas { width: 108px; height: 116px; display: block; }
    .cviz-svg { width: 112px; height: 112px; display: block; overflow: visible; }

    .cviz-grid-box {
      width: 112px;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 4px;
    }
    .cviz-grid-10 {
      display: grid;
      grid-template-columns: repeat(10, 1fr);
      gap: 2.2px;
      padding: 5px;
      border-radius: 9px;
      background: ${isDark ? 'rgba(0,0,0,0.26)' : 'rgba(241,245,249,0.9)'};
      border: 1px solid ${borderSub};
    }
    .cviz-cell {
      aspect-ratio: 1;
      border-radius: 2px;
      display: block;
    }
    .cviz-cell.is-pulse {
      animation: cvizPulse 1.8s ease-in-out infinite;
    }
    @keyframes cvizPulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.45; }
    }
    .cviz-mini-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 9px;
      color: ${mut};
      padding: 0 2px;
      font-variant-numeric: tabular-nums;
    }

    .cviz-prism-wrap {
      width: 108px;
      height: 112px;
      display: flex;
      align-items: stretch;
      justify-content: center;
      gap: 8px;
      padding: 3px 0;
    }
    .cviz-prism-col {
      width: 44px;
      display: flex;
      flex-direction: column;
      gap: 2.5px;
      padding: 4px;
      border-radius: 8px;
      background: ${isDark ? 'rgba(0,0,0,0.28)' : 'rgba(241,245,249,0.92)'};
      border: 1px solid ${borderSub};
    }
    .cviz-prism-seg {
      flex: 1;
      border-radius: 2.5px;
      min-height: 5px;
    }
    .cviz-prism-scale {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: flex-start;
      font-size: 8.5px;
      color: ${mut};
      font-variant-numeric: tabular-nums;
      padding: 2px 0;
    }
    .cviz-prism-pct {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
  `;
}
