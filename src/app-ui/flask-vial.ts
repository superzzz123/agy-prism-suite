// 净室 2D 动态浅水物理引擎：锥形烧瓶（SVG + 粒子）与光学上下文水瓶（2D Canvas）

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

    // 气泡粒子更新
    if (this.state.bubbleRate > 0.05 && this.bubbles.length < 18 && Math.random() < this.state.bubbleRate * 0.45) {
      this.bubbles.push({
        x: 28 + Math.random() * 54,
        y: 110,
        r: 1.2 + Math.random() * 2.1,
        vy: 18 + Math.random() * 26 + this.state.agitation * 20,
        alpha: 0.45 + Math.random() * 0.4
      });
    }
    const surfaceY = 112 - this.currentLevel * 64;
    this.bubbles = this.bubbles.filter((b) => {
      b.y -= b.vy * dt;
      b.x += Math.sin(this.phase + b.y * 0.15) * 6 * dt;
      return b.y > surfaceY + 2;
    });

    // 瓶口蒸汽粒子更新
    if (this.state.steamRate > 0.05 && this.puffs.length < 16 && Math.random() < this.state.steamRate * 0.5) {
      this.puffs.push({
        x: 55 + (Math.random() - 0.5) * 14,
        y: 23,
        vx: (Math.random() - 0.5) * 14,
        vy: 18 + Math.random() * 18,
        r: 3.5 + Math.random() * 4.5,
        alpha: 0.55 + Math.random() * 0.3
      });
    }
    this.puffs = this.puffs.filter((p) => {
      p.x += p.vx * dt;
      p.y -= p.vy * dt;
      p.r += 7 * dt;
      p.alpha -= 0.48 * dt;
      return p.alpha > 0.02 && p.y > -18;
    });

    this.drawFrame(surfaceY);
  }

  private drawFrame(explicitSurfaceY: number): void {
    const surfaceY = explicitSurfaceY || 112 - this.currentLevel * 64;
    const amp = 1.4 + this.energy * 3.2 + this.state.agitation * 2.2;
    const buildWave = (offsetPhase: number, ampScale: number): string => {
      const pts: string[] = [];
      for (let x = 10; x <= 100; x += 6) {
        const y =
          surfaceY +
          Math.sin(x * 0.095 + this.phase + offsetPhase) * amp * ampScale +
          Math.cos(x * 0.17 - this.phase * 0.7 + offsetPhase) * (amp * 0.42 * ampScale);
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

export class ContextVialCanvas {
  private readonly ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private currentPct = 0;
  private targetPct = 0;
  private phase = 0;
  private energy = 0.25;
  private animated = true;
  private destroyed = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('2D canvas unavailable');
    }
    this.ctx = context;
    canvas.addEventListener('click', () => this.ripple(0.9));
    canvas.addEventListener('mouseenter', () => this.ripple(0.35));
    this.render();
  }

  setPercent(pct: number, animated: boolean): void {
    this.targetPct = Math.max(0, Math.min(100, pct));
    this.animated = animated;
    this.energy = Math.min(1.2, this.energy + 0.45);
    if (!animated) {
      this.currentPct = this.targetPct;
      this.stop();
      this.render();
      return;
    }
    this.wake();
  }

  ripple(amount = 0.6): void {
    if (!this.animated) return;
    this.energy = Math.min(1.4, this.energy + amount);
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
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.currentPct += (this.targetPct - this.currentPct) * Math.min(1, dt * 6);
      this.energy = Math.max(0.05, this.energy * Math.pow(0.32, dt));
      this.phase += dt * (2.2 + this.energy * 3.5);
      this.render();
      if (Math.abs(this.targetPct - this.currentPct) > 0.15 || this.energy > 0.08) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private pickPalette(pct: number): { top: string; bottom: string; glow: string } {
    if (pct >= 80) {
      return { top: '#fb7185', bottom: '#e11d48', glow: 'rgba(251, 113, 133, 0.35)' };
    }
    if (pct >= 58) {
      return { top: '#fbbf24', bottom: '#d97706', glow: 'rgba(251, 191, 36, 0.32)' };
    }
    return { top: '#3cc69e', bottom: '#0ea5e9', glow: 'rgba(60, 198, 158, 0.32)' };
  }

  private render(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.canvas.clientWidth || 72;
    const h = this.canvas.clientHeight || 112;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const pad = 4;
    const innerW = w - pad * 2;
    const innerH = h - pad * 2;
    const radius = 16;

    // 裁切至光学玻璃瓶身
    ctx.beginPath();
    ctx.roundRect(pad, pad, innerW, innerH, radius);
    ctx.save();
    ctx.clip();

    // 瓶内暗底
    ctx.fillStyle = 'rgba(15, 18, 26, 0.55)';
    ctx.fillRect(pad, pad, innerW, innerH);

    const fillRatio = Math.max(0.05, Math.min(0.97, this.currentPct / 100));
    const surfaceY = pad + innerH * (1 - fillRatio);
    const amp = 1.6 + this.energy * 3.4;
    const palette = this.pickPalette(this.currentPct);

    // 后层浅波
    ctx.beginPath();
    ctx.moveTo(pad, h);
    for (let x = pad; x <= pad + innerW; x += 4) {
      const y = surfaceY + Math.sin(x * 0.09 + this.phase + 1.5) * (amp * 0.75);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(pad + innerW, h);
    ctx.closePath();
    ctx.fillStyle = palette.glow;
    ctx.fill();

    // 前层渐变水体
    const grad = ctx.createLinearGradient(0, surfaceY, 0, pad + innerH);
    grad.addColorStop(0, palette.top);
    grad.addColorStop(1, palette.bottom);

    ctx.beginPath();
    ctx.moveTo(pad, h);
    for (let x = pad; x <= pad + innerW; x += 3) {
      const y =
        surfaceY +
        Math.sin(x * 0.085 + this.phase) * amp +
        Math.cos(x * 0.16 - this.phase * 0.65) * (amp * 0.38);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(pad + innerW, h);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // 左侧光学玻璃高光条
    const gloss = ctx.createLinearGradient(pad, 0, pad + 14, 0);
    gloss.addColorStop(0, 'rgba(255,255,255,0.22)');
    gloss.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gloss;
    ctx.fillRect(pad + 3, pad + 6, 10, innerH - 12);

    // 右侧微刻度线
    ctx.strokeStyle = 'rgba(255,255,255,0.24)';
    ctx.lineWidth = 1;
    for (const ratio of [0.25, 0.5, 0.75]) {
      const y = pad + innerH * ratio;
      ctx.beginPath();
      ctx.moveTo(pad + innerW - 9, y);
      ctx.lineTo(pad + innerW - 3, y);
      ctx.stroke();
    }

    ctx.restore();

    // 外玻璃切面描边
    ctx.beginPath();
    ctx.roundRect(pad, pad, innerW, innerH, radius);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.20)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 中央水位百分比字
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 6;
    ctx.fillText(`${Math.round(this.currentPct)}%`, w / 2, h / 2);

    ctx.restore();
  }
}
