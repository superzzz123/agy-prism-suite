// 净室 2D 动态浅水物理引擎：锥形烧瓶（SVG + 粒子）与光学上下文水瓶（2D Canvas）

import { pickLocaleText } from '../i18n/locale-utils.js';
import { isDarkPrismTheme, isLightPrismTheme } from '../shared/theme-catalog.js';

export interface FlaskRenderState {
  level: number;        // 0..1 液面高度
  color: string;        // 液体主色
  accentColor: string;  // 液面高光色
  agitation: number;    // 0..1 晃动剧烈度
  bubbleRate: number;   // 0..1 气泡密度
  steamRate: number;    // 0..1 瓶口蒸汽浓度
}

interface BubbleParticle {
  x: number;
  y: number;
  r: number;
  vy: number;
  alpha: number;
}

interface SteamPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

export class ErlenmeyerFlaskController {
  private readonly wavePath: SVGPathElement;
  private readonly waveBackPath: SVGPathElement;
  private readonly bubbleGroup: SVGGElement;
  private readonly steamGroup: SVGGElement;
  private rafId: number | null = null;
  private phase = 0;
  private currentLevel = 0.22;
  private targetLevel = 0.22;
  private energy = 0.2;
  private animated = true;
  private state: FlaskRenderState = {
    level: 0.22,
    color: '#3cc69e',
    accentColor: '#7be8c7',
    agitation: 0.15,
    bubbleRate: 0.15,
    steamRate: 0
  };
  private bubbles: BubbleParticle[] = [];
  private puffs: SteamPuff[] = [];
  private destroyed = false;

  constructor(private readonly container: HTMLElement, idSuffix: string) {
    const clipId = `flask-clip-${idSuffix}`;
    const gradId = `flask-grad-${idSuffix}`;
    container.innerHTML = `
      <svg class="flask-svg" viewBox="0 0 110 124" aria-hidden="true">
        <defs>
          <clipPath id="${clipId}">
            <path d="M44 28 L44 50 L17 104 Q14 111 22 112 L88 112 Q96 111 93 104 L66 50 L66 28 Z" />
          </clipPath>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--flask-accent, #7be8c7)" stop-opacity="0.92" />
            <stop offset="100%" stop-color="var(--flask-color, #3cc69e)" stop-opacity="0.96" />
          </linearGradient>
        </defs>
        <g class="flask-steam-layer"></g>
        <g clip-path="url(#${clipId})">
          <path class="flask-wave-back" fill="var(--flask-accent, #7be8c7)" opacity="0.34" d="" />
          <path class="flask-wave-front" fill="url(#${gradId})" d="" />
          <g class="flask-bubble-layer"></g>
        </g>
        <path class="flask-outline" d="M40 24 L70 24 M44 24 L44 50 L16 105 Q13 113 22 114 L88 114 Q97 113 94 105 L66 50 L66 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        <path class="flask-gloss" d="M47 54 L27 98" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" stroke-linecap="round" />
      </svg>
    `;

    this.wavePath = container.querySelector('.flask-wave-front') as SVGPathElement;
    this.waveBackPath = container.querySelector('.flask-wave-back') as SVGPathElement;
    this.bubbleGroup = container.querySelector('.flask-bubble-layer') as SVGGElement;
    this.steamGroup = container.querySelector('.flask-steam-layer') as SVGGElement;
    this.applyColors();
    this.drawFrame(0);
    this.wake();
  }

  setAnimated(enabled: boolean): void {
    this.animated = enabled;
    if (!enabled) {
      this.stopLoop();
      this.currentLevel = this.targetLevel;
      this.drawFrame(0);
    } else {
      this.wake();
    }
  }

  update(patch: Partial<FlaskRenderState>, pulse = 0): void {
    this.state = { ...this.state, ...patch };
    this.targetLevel = Math.max(0.06, Math.min(0.86, this.state.level));
    this.energy = Math.min(1.5, this.energy + pulse + this.state.agitation * 0.5);
    this.applyColors();
    if (!this.animated) {
      this.currentLevel = this.targetLevel;
      this.drawFrame(0);
      return;
    }
    this.wake();
  }

  splash(intensity = 0.85): void {
    this.energy = Math.min(1.6, this.energy + intensity);
    for (let i = 0; i < 4; i++) {
      this.bubbles.push({
        x: 34 + Math.random() * 42,
        y: 108 - Math.random() * 12,
        r: 1.5 + Math.random() * 2.2,
        vy: 0.7 + Math.random() * 0.9,
        alpha: 0.75
      });
    }
    this.wake();
  }

  getMouthClientPoint(): { x: number; y: number } {
    const rect = this.container.getBoundingClientRect();
    return {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.22
    };
  }

  destroy(): void {
    this.destroyed = true;
    this.stopLoop();
  }

  private applyColors(): void {
    this.container.style.setProperty('--flask-color', this.state.color);
    this.container.style.setProperty('--flask-accent', this.state.accentColor);
  }

  private wake(): void {
    if (this.destroyed || !this.animated || this.rafId !== null) return;
    let lastTs = performance.now();
    const tick = (now: number) => {
      if (this.destroyed || !this.animated) {
        this.rafId = null;
        return;
      }
      if (document.hidden) {
        this.rafId = null;
        return;
      }
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      this.step(dt);
      const shouldContinue =
        Math.abs(this.targetLevel - this.currentLevel) > 0.002 ||
        this.energy > 0.06 ||
        this.state.agitation > 0.1 ||
        this.state.bubbleRate > 0.05 ||
        this.state.steamRate > 0.02 ||
        this.bubbles.length > 0 ||
        this.puffs.length > 0;
      if (shouldContinue) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private step(dt: number): void {
    this.currentLevel += (this.targetLevel - this.currentLevel) * Math.min(1, dt * 6);
    this.energy = Math.max(this.state.agitation * 0.4, this.energy * Math.pow(0.28, dt));
    this.phase += dt * (2.6 + this.energy * 3.8 + this.state.agitation * 3.2);

    // 强化气泡粒子与放大烧瓶沸腾质感
    if (this.state.bubbleRate > 0.05 && this.bubbles.length < 28 && Math.random() < this.state.bubbleRate * 0.65) {
      this.bubbles.push({
        x: 24 + Math.random() * 62,
        y: 111,
        r: 1.6 + Math.random() * 2.8,
        vy: 22 + Math.random() * 32 + this.state.agitation * 26,
        alpha: 0.52 + Math.random() * 0.42
      });
    }
    const surfaceY = 112 - this.currentLevel * 64;
    this.bubbles = this.bubbles.filter((b) => {
      b.y -= b.vy * dt;
      b.x += Math.sin(this.phase + b.y * 0.14) * 7.5 * dt;
      return b.y > surfaceY + 2;
    });

    // 强化瓶口蒸汽与星光溢出粒子
    if (this.state.steamRate > 0.05 && this.puffs.length < 22 && Math.random() < this.state.steamRate * 0.68) {
      this.puffs.push({
        x: 55 + (Math.random() - 0.5) * 18,
        y: 22,
        vx: (Math.random() - 0.5) * 18,
        vy: 22 + Math.random() * 24,
        r: 4.5 + Math.random() * 6.2,
        alpha: 0.62 + Math.random() * 0.32
      });
    }
    this.puffs = this.puffs.filter((p) => {
      p.x += p.vx * dt;
      p.y -= p.vy * dt;
      p.r += 9.5 * dt;
      p.alpha -= 0.44 * dt;
      return p.alpha > 0.02 && p.y > -26;
    });

    this.drawFrame(surfaceY);
  }

  private drawFrame(explicitSurfaceY: number): void {
    const surfaceY = explicitSurfaceY || 112 - this.currentLevel * 64;
    const amp = 2.1 + this.energy * 4.6 + this.state.agitation * 3.1;
    const buildWave = (offsetPhase: number, ampScale: number): string => {
      const pts: string[] = [];
      for (let x = 10; x <= 100; x += 6) {
        const y =
          surfaceY +
          Math.sin(x * 0.095 + this.phase + offsetPhase) * amp * ampScale +
          Math.cos(x * 0.17 - this.phase * 0.7 + offsetPhase) * (amp * 0.45 * ampScale);
        pts.push(`${x === 10 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      pts.push('L 100 116 L 10 116 Z');
      return pts.join(' ');
    };

    this.wavePath.setAttribute('d', buildWave(0, 1));
    this.waveBackPath.setAttribute('d', buildWave(1.8, 0.8));

    this.bubbleGroup.innerHTML = this.bubbles
      .map(
        (b) =>
          `<circle cx="${b.x.toFixed(1)}" cy="${b.y.toFixed(1)}" r="${b.r.toFixed(1)}" fill="rgba(255,255,255,${b.alpha.toFixed(2)})" />`
      )
      .join('');

    this.steamGroup.innerHTML = this.puffs
      .map(
        (p) =>
          `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.r.toFixed(1)}" fill="rgba(236,242,250,${p.alpha.toFixed(2)})" />`
      )
      .join('');
  }
}

interface VialBubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
  alpha: number;
}

export interface ContextTone {
  light: string;
  mid: string;
  deep: string;
  rim: string;
  backWave: string;
  glow: string;
  accent: string;
  statusText: string;
}

/**
 * 全部 7 种上下文占比可视化及底栏圆环的唯一权威调色盘（60% 偏高 / 80% 临界严格对齐）
 */
export function resolveContextTone(pct: number, locale?: string | null): ContextTone {
  if (pct >= 80) {
    return {
      light: '#fda4af',
      mid: '#f43f5e',
      deep: '#be123c',
      rim: '#ffe4e6',
      backWave: 'rgba(251, 113, 133, 0.36)',
      glow: 'rgba(244, 63, 94, 0.36)',
      accent: '#fb7185',
      statusText: pickLocaleText(locale, '临界', '臨界', 'Critical')
    };
  }
  if (pct >= 60) {
    return {
      light: '#fde68a',
      mid: '#f59e0b',
      deep: '#b45309',
      rim: '#fef3c7',
      backWave: 'rgba(251, 191, 36, 0.34)',
      glow: 'rgba(245, 158, 11, 0.34)',
      accent: '#fbbf24',
      statusText: pickLocaleText(locale, '偏高', '偏高', 'Elevated')
    };
  }
  return {
    light: '#67e8f9',
    mid: '#14b8a6',
    deep: '#0284c7',
    rim: '#cffafe',
    backWave: 'rgba(56, 189, 248, 0.32)',
    glow: 'rgba(20, 184, 166, 0.34)',
    accent: '#2dd4bf',
    statusText: pickLocaleText(locale, '充裕', '充裕', 'Healthy')
  };
}

export interface ContextVialOptions {
  isDark?: boolean;
}

export class ContextVialCanvas {
  private readonly ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private currentPct = 0;
  private targetPct = 0;
  private initialized = false;
  private phase = 0;
  private energy = 0.28;
  private tilt = 0;
  private tiltVel = 0;
  private targetTilt = 0;
  private bubbles: VialBubble[] = [];
  private animated = true;
  private destroyed = false;
  private isDark: boolean;

  constructor(private readonly canvas: HTMLCanvasElement, options?: ContextVialOptions) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('2D canvas unavailable');
    }
    this.ctx = context;
    this.isDark = options?.isDark ?? this.detectDark();

    canvas.style.cursor = 'pointer';
    canvas.addEventListener('click', this.onClick);
    canvas.addEventListener('mouseenter', this.onEnter);
    canvas.addEventListener('mousemove', this.onMove);
    canvas.addEventListener('mouseleave', this.onLeave);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.render();
  }

  private readonly onVisibility = () => {
    if (!document.hidden && this.animated && !this.destroyed) {
      this.wake();
    }
  };

  private readonly onClick = () => {
    this.ripple(1.05, 6);
  };

  private readonly onEnter = () => {
    this.ripple(0.45, 2);
  };

  private pointerNormX = 0;
  private hovering = false;
  private clickRing = 0;

  private readonly onMove = (ev: MouseEvent) => {
    if (!this.animated) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const norm = ((ev.clientX - rect.left) / rect.width - 0.5) * 2;
    this.pointerNormX = Math.max(-1, Math.min(1, norm));
    this.hovering = true;
    this.targetTilt = this.pointerNormX * 0.25;
    this.energy = Math.min(1.35, this.energy + 0.055);
    this.wake();
  };

  private readonly onLeave = () => {
    this.hovering = false;
    this.targetTilt = 0;
    this.wake();
  };

  private detectDark(): boolean {
    const html = document.documentElement;
    const scheme = html.getAttribute('data-prism-scheme');
    if (scheme === 'light') return false;
    if (scheme === 'dark') return true;
    const prismTheme = html.getAttribute('data-prism-theme');
    if (isLightPrismTheme(prismTheme)) {
      return false;
    }
    if (isDarkPrismTheme(prismTheme)) {
      return true;
    }
    const attr = html.getAttribute('data-theme');
    if (html.classList.contains('dark') || attr === 'dark' || attr === 'obsidian') return true;
    if (html.classList.contains('light') || attr === 'light' || attr === 'crystal') return false;
    return true;
  }

  setTheme(isDark: boolean): void {
    this.isDark = isDark;
    this.render();
  }

  setPercent(pct: number, animated: boolean): void {
    const next = Math.max(0, Math.min(100, pct));
    const delta = Math.abs(next - this.targetPct);
    this.targetPct = next;
    this.animated = animated;
    if (!this.initialized) {
      this.initialized = true;
      // 首次打开直接对齐真实水位并给予轻柔波纹能量，确保首帧读数与颜色 100% 准确
      this.currentPct = next;
      this.energy = animated ? 0.68 : 0;
    } else {
      this.energy = Math.min(1.3, this.energy + (delta > 1 ? 0.55 : 0.22));
    }
    if (!animated) {
      this.currentPct = this.targetPct;
      this.bubbles = [];
      this.stop();
      this.render();
      return;
    }
    if (this.bubbles.length < 5 && next > 6) {
      this.spawnBubbles(5);
    }
    this.render();
    this.wake();
  }

  ripple(amount = 0.65, burstBubbles = 5): void {
    if (!this.animated) return;
    this.energy = Math.min(1.65, this.energy + amount);
    this.clickRing = 1;
    this.tiltVel += (Math.random() > 0.5 ? 1 : -1) * amount * 1.65;
    if (this.currentPct > 4) {
      this.spawnBubbles(burstBubbles);
    }
    this.wake();
  }

  destroy(): void {
    this.destroyed = true;
    this.stop();
    this.canvas.removeEventListener('click', this.onClick);
    this.canvas.removeEventListener('mouseenter', this.onEnter);
    this.canvas.removeEventListener('mousemove', this.onMove);
    this.canvas.removeEventListener('mouseleave', this.onLeave);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  private spawnBubbles(count: number): void {
    const w = this.canvas.clientWidth || 72;
    const h = this.canvas.clientHeight || 136;
    const tubeW = Math.max(28, w - 22);
    const tubeLeft = (w - tubeW) / 2;
    const tubeBottom = h - 10;
    for (let i = 0; i < count; i++) {
      if (this.bubbles.length >= 18) break;
      this.bubbles.push({
        x: tubeLeft + 7 + Math.random() * Math.max(8, tubeW - 14),
        y: tubeBottom - 6 - Math.random() * 14,
        r: 1.1 + Math.random() * 1.9,
        vy: 16 + Math.random() * 24,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.42 + Math.random() * 0.42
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

      this.currentPct += (this.targetPct - this.currentPct) * Math.min(1, dt * 5.2);
      // 无交互时保持轻盈自然的呼吸微澜与缓慢晃动，绝不静止僵硬
      const baseEnergy = this.currentPct > 1 ? 0.28 : 0.14;
      this.energy = Math.max(baseEnergy, this.energy * Math.pow(0.38, dt));

      const idleTargetTilt = this.targetTilt === 0 ? Math.sin(this.phase * 0.24) * 0.045 : this.targetTilt;
      const springForce = (idleTargetTilt - this.tilt) * 24;
      this.tiltVel = (this.tiltVel + springForce * dt) * Math.pow(0.16, dt);
      this.tilt += this.tiltVel * dt;

      this.phase += dt * (2.5 + this.energy * 3.0);
      if (this.clickRing > 0) {
        this.clickRing = Math.max(0, this.clickRing - dt * 1.9);
      }

      const h = this.canvas.clientHeight || 136;
      const tubeTop = 14;
      const tubeBottom = h - 10;
      const innerH = Math.max(40, tubeBottom - tubeTop);
      const fillRatio = Math.max(0.03, Math.min(0.95, this.currentPct / 100));
      const surfaceY = tubeBottom - innerH * fillRatio;

      // 无交互时也持续稳定补给上浮微气泡
      if (this.currentPct > 4 && this.bubbles.length < 11 && Math.random() < dt * (2.2 + this.energy * 2.5)) {
        this.spawnBubbles(1);
      }
      this.bubbles = this.bubbles.filter((b) => {
        b.y -= (b.vy + this.energy * 14) * dt;
        b.x += Math.sin(this.phase * 1.4 + b.phase) * 7 * dt;
        return b.y > surfaceY + 3;
      });

      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private pickPalette(pct: number): {
    top: string;
    mid: string;
    bottom: string;
    backWave: string;
    meniscus: string;
    halo: string;
  } {
    const tone = resolveContextTone(pct);
    return {
      top: tone.light,
      mid: tone.mid,
      bottom: tone.deep,
      backWave: tone.backWave,
      meniscus: tone.rim,
      halo: tone.glow
    };
  }

  private traceTestTube(
    ctx: CanvasRenderingContext2D,
    left: number,
    top: number,
    width: number,
    bottom: number
  ): void {
    const r = width / 2;
    const straightBottom = Math.max(top + 8, bottom - r);
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(left, straightBottom);
    ctx.arc(left + r, straightBottom, r, Math.PI, 0, true);
    ctx.lineTo(left + width, top);
    ctx.closePath();
  }

  private render(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.canvas.clientWidth || 72;
    const h = this.canvas.clientHeight || 136;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const tubeW = Math.max(30, Math.min(w - 20, 48));
    const tubeLeft = (w - tubeW) / 2;
    const tubeRight = tubeLeft + tubeW;
    const tubeTop = 14;
    const tubeBottom = h - 10;
    const innerH = Math.max(40, tubeBottom - tubeTop);
    const cx = w / 2;

    const palette = this.pickPalette(this.currentPct);
    const fillRatio = Math.max(0.03, Math.min(0.95, this.currentPct / 100));
    const surfaceY = tubeBottom - innerH * fillRatio;

    // 1. 管外底部柔和环境辉光（光晕随当前液位颜色联动）
    const haloGrad = ctx.createRadialGradient(
      cx,
      Math.max(surfaceY + 12, tubeBottom - tubeW * 0.45),
      2,
      cx,
      tubeBottom - tubeW * 0.3,
      tubeW * 0.95
    );
    haloGrad.addColorStop(0, palette.halo);
    haloGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.save();
    ctx.globalAlpha = this.isDark ? 0.95 : 0.45;
    ctx.fillStyle = haloGrad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    // 2. 裁切到硼硅玻璃圆底试管内部
    this.traceTestTube(ctx, tubeLeft, tubeTop, tubeW, tubeBottom);
    ctx.save();
    ctx.clip();

    // 玻璃内腔通透基底
    const bgGrad = ctx.createLinearGradient(tubeLeft, 0, tubeRight, 0);
    if (this.isDark) {
      bgGrad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
      bgGrad.addColorStop(0.28, 'rgba(13, 18, 30, 0.62)');
      bgGrad.addColorStop(0.76, 'rgba(10, 14, 24, 0.72)');
      bgGrad.addColorStop(1, 'rgba(255, 255, 255, 0.09)');
    } else {
      bgGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      bgGrad.addColorStop(0.28, 'rgba(226, 236, 248, 0.62)');
      bgGrad.addColorStop(0.78, 'rgba(214, 226, 242, 0.56)');
      bgGrad.addColorStop(1, 'rgba(255, 255, 255, 0.88)');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(tubeLeft - 2, tubeTop - 2, tubeW + 4, innerH + 6);

    const amp = 1.5 + this.energy * 3.1;
    const sloshOffset = (x: number) => (x - cx) * this.tilt;

    // 2a. 后层浅波（景深层）
    ctx.beginPath();
    ctx.moveTo(tubeLeft - 2, tubeBottom + 4);
    for (let x = tubeLeft - 2; x <= tubeRight + 2; x += 2.5) {
      const y =
        surfaceY -
        1.2 +
        sloshOffset(x) * -0.65 +
        Math.sin(x * 0.13 + this.phase + 1.8) * (amp * 0.72);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(tubeRight + 2, tubeBottom + 4);
    ctx.closePath();
    ctx.fillStyle = palette.backWave;
    ctx.fill();

    // 2b. 前层三段光学折射液柱
    const liqGrad = ctx.createLinearGradient(0, surfaceY - 4, 0, tubeBottom);
    liqGrad.addColorStop(0, palette.top);
    liqGrad.addColorStop(0.42, palette.mid);
    liqGrad.addColorStop(1, palette.bottom);

    const wavePts: Array<{ x: number; y: number }> = [];
    ctx.beginPath();
    ctx.moveTo(tubeLeft - 2, tubeBottom + 4);
    for (let x = tubeLeft - 2; x <= tubeRight + 2; x += 2) {
      const y =
        surfaceY +
        sloshOffset(x) +
        Math.sin(x * 0.115 + this.phase) * amp +
        Math.cos(x * 0.21 - this.phase * 0.72) * (amp * 0.34);
      wavePts.push({ x, y });
      ctx.lineTo(x, y);
    }
    ctx.lineTo(tubeRight + 2, tubeBottom + 4);
    ctx.closePath();
    ctx.fillStyle = liqGrad;
    ctx.fill();

    // 2c. 底部光学焦散光斑（增强通透液体质感）
    const caustic = ctx.createRadialGradient(cx - 2, tubeBottom - 7, 1, cx, tubeBottom - 6, tubeW * 0.56);
    caustic.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
    caustic.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = caustic;
    ctx.fillRect(tubeLeft, tubeBottom - tubeW, tubeW, tubeW);

    // 2d. 弯月面（Meniscus）液面高光折射弧线
    if (wavePts.length > 2) {
      ctx.beginPath();
      ctx.moveTo(wavePts[0].x, wavePts[0].y + 0.4);
      for (let i = 1; i < wavePts.length; i++) {
        ctx.lineTo(wavePts[i].x, wavePts[i].y + 0.4);
      }
      ctx.strokeStyle = palette.meniscus;
      ctx.lineWidth = 1.65;
      ctx.stroke();
    }

    // 2e. 上浮微气泡（高光空心质感）
    for (const b of this.bubbles) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${(b.alpha * 0.42).toFixed(2)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 255, 255, ${b.alpha.toFixed(2)})`;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // 2f. 左侧光学玻璃主高光带 + 右侧镜面高光细丝
    const leftGloss = ctx.createLinearGradient(tubeLeft + 3, 0, tubeLeft + 13, 0);
    leftGloss.addColorStop(0, this.isDark ? 'rgba(255,255,255,0.30)' : 'rgba(255,255,255,0.72)');
    leftGloss.addColorStop(0.55, this.isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.22)');
    leftGloss.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = leftGloss;
    ctx.fillRect(tubeLeft + 3, tubeTop + 4, 10, innerH - 12);

    ctx.beginPath();
    ctx.moveTo(tubeRight - 4.2, tubeTop + 6);
    ctx.lineTo(tubeRight - 4.2, tubeBottom - tubeW * 0.48);
    ctx.strokeStyle = this.isDark ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.15;
    ctx.lineCap = 'round';
    ctx.stroke();

    // 2f-extra. 待机棱镜柔光扫掠带 + 鼠标悬停追踪折射高光 + 点击扩散星环
    if (this.animated) {
      const scanPos = ((Math.sin(this.phase * 0.42) + 1) * 0.5) * innerH;
      const shimmerGrad = ctx.createLinearGradient(tubeLeft, tubeTop + scanPos - 18, tubeRight, tubeTop + scanPos + 18);
      shimmerGrad.addColorStop(0, 'rgba(255,255,255,0)');
      shimmerGrad.addColorStop(0.5, this.hovering ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.11)');
      shimmerGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = shimmerGrad;
      ctx.fillRect(tubeLeft, tubeTop + scanPos - 18, tubeW, 36);

      if (this.hovering) {
        const hx = cx + this.pointerNormX * (tubeW * 0.34);
        const hGlow = ctx.createRadialGradient(hx, surfaceY, 1, hx, surfaceY, 16);
        hGlow.addColorStop(0, 'rgba(255,255,255,0.52)');
        hGlow.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = hGlow;
        ctx.beginPath();
        ctx.arc(hx, surfaceY, 16, 0, Math.PI * 2);
        ctx.fill();
      }
      if (this.clickRing > 0.02) {
        ctx.save();
        ctx.globalAlpha = this.clickRing * 0.72;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(cx, surfaceY + 4, (1 - this.clickRing) * tubeW * 0.6 + 4, 4.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2g. 激光蚀刻精密水位刻度（25% / 50% / 75%）
    ctx.strokeStyle = this.isDark ? 'rgba(226, 232, 240, 0.32)' : 'rgba(51, 65, 85, 0.26)';
    ctx.lineWidth = 1;
    for (const ratio of [0.25, 0.5, 0.75]) {
      const y = Math.round(tubeBottom - innerH * ratio) + 0.5;
      const tickLen = ratio === 0.5 ? 9 : 5.5;
      ctx.beginPath();
      ctx.moveTo(tubeRight - tickLen - 2, y);
      ctx.lineTo(tubeRight - 2, y);
      ctx.stroke();
    }

    ctx.restore();

    // 3. 试管外壁玻璃描边
    this.traceTestTube(ctx, tubeLeft, tubeTop, tubeW, tubeBottom);
    ctx.strokeStyle = this.isDark ? 'rgba(226, 232, 240, 0.26)' : 'rgba(100, 116, 139, 0.34)';
    ctx.lineWidth = 1.45;
    ctx.stroke();

    // 4. 吹制玻璃外翻管口唇环（真实试管灵魂）
    const lipW = tubeW + 7;
    const lipLeft = cx - lipW / 2;
    ctx.beginPath();
    ctx.roundRect(lipLeft, tubeTop - 4.5, lipW, 5.5, 2.8);
    const lipGrad = ctx.createLinearGradient(lipLeft, 0, lipLeft + lipW, 0);
    if (this.isDark) {
      lipGrad.addColorStop(0, 'rgba(226, 232, 240, 0.32)');
      lipGrad.addColorStop(0.32, 'rgba(255, 255, 255, 0.55)');
      lipGrad.addColorStop(0.72, 'rgba(148, 163, 184, 0.22)');
      lipGrad.addColorStop(1, 'rgba(226, 232, 240, 0.36)');
    } else {
      lipGrad.addColorStop(0, 'rgba(148, 163, 184, 0.38)');
      lipGrad.addColorStop(0.32, 'rgba(255, 255, 255, 0.95)');
      lipGrad.addColorStop(0.72, 'rgba(148, 163, 184, 0.32)');
      lipGrad.addColorStop(1, 'rgba(148, 163, 184, 0.42)');
    }
    ctx.fillStyle = lipGrad;
    ctx.fill();
    ctx.strokeStyle = this.isDark ? 'rgba(255, 255, 255, 0.28)' : 'rgba(100, 116, 139, 0.36)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 5. 居中高对比度磨砂读数胶囊
    const label = `${Math.round(this.currentPct)}%`;
    ctx.font = '700 10.5px -apple-system, BlinkMacSystemFont, "Inter", ui-monospace, monospace';
    const textW = ctx.measureText(label).width;
    const pillW = Math.max(30, textW + 9);
    const pillH = 17;
    const pillY = tubeTop + innerH * 0.46 - pillH / 2;

    ctx.beginPath();
    ctx.roundRect(cx - pillW / 2, pillY, pillW, pillH, 8.5);
    ctx.fillStyle = this.isDark ? 'rgba(11, 14, 22, 0.64)' : 'rgba(255, 255, 255, 0.82)';
    ctx.fill();
    ctx.strokeStyle = this.isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(15, 23, 42, 0.12)';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    ctx.fillStyle = this.isDark ? '#f8fafc' : '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, pillY + pillH / 2 + 0.5);

    ctx.restore();
  }
}
