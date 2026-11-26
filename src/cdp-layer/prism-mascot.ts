// 原创桌面光学宠物伴侣（Prism Mascot）
// 100% 独立原创 2D Canvas 角色绘制（4 物种 + 单/双宠同台），Shadow DOM 物理隔离，停靠输入框正上沿安全区
// 支持：任务运行/完成庆祝/低额度预警/昼夜入睡/失焦 0fps 停表 + 连戳气鼓鼓/右键投喂消气/按住拖拽弹跳

import type { MascotSpecies } from '../shared/types.js';

export type MascotMoodState = 'idle' | 'working' | 'celebrate' | 'low_quota' | 'error';

export interface MascotOptions {
  species: MascotSpecies;
  duo: boolean;
  isDark: boolean;
  animated: boolean;
}

interface PetActor {
  species: MascotSpecies;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: 1 | -1;
  phase: number;
  blinkTimer: number;
  pokeCount: number;
  sulkUntil: number;
  happyUntil: number;
  dragging: boolean;
  bubbleText: string;
  bubbleUntil: number;
  scale: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  r: number;
  life: number;
  kind: 'star' | 'heart' | 'zzz' | 'bubble';
}

const ALL_SPECIES: MascotSpecies[] = ['prism-sprite', 'quantum-fox', 'astro-owl', 'crystal-slime'];
const MASCOT_HOST_ID = 'agy-prism-l2-mascot-host';
const STAGE_W = 228;
const STAGE_H = 52;
const GROUND_Y = 44;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function pickCompanionSpecies(primary: MascotSpecies): MascotSpecies {
  const idx = ALL_SPECIES.indexOf(primary);
  return ALL_SPECIES[(idx + 1) % ALL_SPECIES.length];
}

export class PrismMascotStage {
  private host: HTMLElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private rafId: number | null = null;
  private destroyed = false;

  private opts: MascotOptions;
  private mood: MascotMoodState = 'idle';
  private moodNote = '';
  private actors: PetActor[] = [];
  private sparks: SparkParticle[] = [];
  private lastInteractAt = Date.now();
  private hovering = false;
  private pointerX = STAGE_W * 0.5;
  private pointerY = STAGE_H * 0.5;
  private draggingActor: PetActor | null = null;
  private dragStartX = 0;
  private dragMoved = false;
  private celebrateUntil = 0;
  private anchorRect: DOMRect | null = null;

  constructor(opts: MascotOptions) {
    this.opts = { ...opts };
    this.initActors();
    this.mount();
    document.addEventListener('visibilitychange', this.onVisibility);
    if (this.opts.animated) this.wake();
    else this.render();
  }

  private initActors(): void {
    const mk = (species: MascotSpecies, x: number, scale: number): PetActor => ({
      species,
      x,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      dir: 1,
      phase: Math.random() * Math.PI * 2,
      blinkTimer: 2 + Math.random() * 3,
      pokeCount: 0,
      sulkUntil: 0,
      happyUntil: 0,
      dragging: false,
      bubbleText: '',
      bubbleUntil: 0,
      scale
    });
    this.actors = [mk(this.opts.species, this.opts.duo ? 148 : 172, 1)];
    if (this.opts.duo) {
      this.actors.push(mk(pickCompanionSpecies(this.opts.species), 86, 0.84));
    }
  }

  private mount(): void {
    document.getElementById(MASCOT_HOST_ID)?.remove();
    const host = document.createElement('div');
    host.id = MASCOT_HOST_ID;
    host.style.cssText = 'position:fixed;z-index:2147482600;pointer-events:none;width:228px;height:52px;transition:opacity 180ms ease;';
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        :host { display:block; user-select:none; }
        canvas {
          width: ${STAGE_W}px;
          height: ${STAGE_H}px;
          display: block;
          pointer-events: auto;
          cursor: grab;
          background: transparent;
        }
        canvas:active { cursor: grabbing; }
      </style>
      <canvas width="${STAGE_W * 2}" height="${STAGE_H * 2}" title="左键戳一戳互动 · 右键投喂消气 · 按住可拖拽抛起"></canvas>
    `;
    document.body.appendChild(host);
    this.host = host;
    this.canvas = shadow.querySelector('canvas');
    this.ctx = this.canvas?.getContext('2d') ?? null;

    if (this.canvas) {
      this.canvas.addEventListener('pointerenter', this.onEnter);
      this.canvas.addEventListener('pointermove', this.onMove);
      this.canvas.addEventListener('pointerleave', this.onLeave);
      this.canvas.addEventListener('pointerdown', this.onDown);
      this.canvas.addEventListener('contextmenu', this.onContextMenu);
      window.addEventListener('pointerup', this.onUp);
    }
  }

  public syncAnchor(composerEl: HTMLElement | null): void {
    if (!this.host) return;
    if (!composerEl || !composerEl.isConnected) {
      this.host.style.opacity = '0';
      this.host.style.pointerEvents = 'none';
      return;
    }
    const r = composerEl.getBoundingClientRect();
    if (r.width < 160 || r.height < 24) {
      this.host.style.opacity = '0';
      return;
    }
    this.anchorRect = r;
    const left = clamp(r.right - STAGE_W - 18, 12, window.innerWidth - STAGE_W - 12);
    const top = Math.max(6, r.top - STAGE_H + 8);
    this.host.style.left = `${Math.round(left)}px`;
    this.host.style.top = `${Math.round(top)}px`;
    this.host.style.opacity = '1';
  }

  public setMood(next: MascotMoodState, note = ''): void {
    const prev = this.mood;
    this.mood = next;
    this.moodNote = note;
    if (next === 'celebrate' && prev !== 'celebrate') {
      this.celebrateUntil = Date.now() + 3600;
      this.lastInteractAt = Date.now();
      for (const a of this.actors) {
        a.vy = -130;
        a.happyUntil = Date.now() + 3200;
        a.bubbleText = note || '完成啦 ✦';
        a.bubbleUntil = Date.now() + 2800;
        this.emitSparks(a.x, a.y - 20, 7, 'star');
      }
      this.wake();
    } else if (next === 'low_quota' && prev !== 'low_quota') {
      const lead = this.actors[0];
      if (lead) {
        lead.bubbleText = note || '⚡ 额度偏低';
        lead.bubbleUntil = Date.now() + 4200;
      }
      this.wake();
    } else if (next === 'working') {
      this.lastInteractAt = Date.now();
      this.wake();
    }
  }

  public updateOptions(next: Partial<MascotOptions>): void {
    const needRebuildActors =
      (next.species && next.species !== this.opts.species) ||
      (typeof next.duo === 'boolean' && next.duo !== this.opts.duo);
    this.opts = { ...this.opts, ...next };
    if (needRebuildActors) {
      this.initActors();
    }
    if (!this.opts.animated) {
      this.stop();
      this.render();
    } else {
      this.wake();
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.stop();
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('pointerup', this.onUp);
    if (this.canvas) {
      this.canvas.removeEventListener('pointerenter', this.onEnter);
      this.canvas.removeEventListener('pointermove', this.onMove);
      this.canvas.removeEventListener('pointerleave', this.onLeave);
      this.canvas.removeEventListener('pointerdown', this.onDown);
      this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    }
    this.host?.remove();
    this.host = null;
    this.canvas = null;
    this.ctx = null;
  }

  private readonly onVisibility = () => {
    if (document.hidden) {
      this.stop();
    } else if (this.opts.animated && !this.destroyed) {
      this.wake();
    }
  };

  private hitActor(localX: number, localY: number): PetActor | null {
    for (let i = this.actors.length - 1; i >= 0; i--) {
      const a = this.actors[i];
      if (Math.hypot(localX - a.x, localY - (a.y - 14)) <= 20 * a.scale) {
        return a;
      }
    }
    return null;
  }

  private toLocal(ev: PointerEvent | MouseEvent): { x: number; y: number } {
    const r = this.canvas?.getBoundingClientRect();
    if (!r) return { x: STAGE_W / 2, y: STAGE_H / 2 };
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  }

  private readonly onEnter = () => {
    this.hovering = true;
    this.lastInteractAt = Date.now();
    this.wake();
  };

  private readonly onLeave = () => {
    this.hovering = false;
  };

  private readonly onMove = (ev: PointerEvent) => {
    const pt = this.toLocal(ev);
    this.pointerX = pt.x;
    this.pointerY = pt.y;
    this.lastInteractAt = Date.now();
    if (this.draggingActor) {
      if (Math.abs(pt.x - this.dragStartX) > 4) this.dragMoved = true;
      this.draggingActor.vx = (pt.x - this.draggingActor.x) * 8;
      this.draggingActor.x = clamp(pt.x, 22, STAGE_W - 22);
      this.draggingActor.y = clamp(pt.y + 10, 18, GROUND_Y);
    }
    this.wake();
  };

  private readonly onDown = (ev: PointerEvent) => {
    if (ev.button !== 0) return;
    const pt = this.toLocal(ev);
    const target = this.hitActor(pt.x, pt.y) ?? this.actors[0];
    if (!target) return;
    ev.stopPropagation();
    this.lastInteractAt = Date.now();
    this.draggingActor = target;
    this.dragStartX = pt.x;
    this.dragMoved = false;
    target.dragging = true;
    this.wake();
  };

  private readonly onUp = () => {
    if (!this.draggingActor) return;
    const actor = this.draggingActor;
    actor.dragging = false;
    this.draggingActor = null;
    if (!this.dragMoved) {
      // 点击戳一戳：递进情绪（开心 -> 连戳 4 次气鼓鼓）
      actor.pokeCount++;
      actor.vy = -125;
      if (actor.pokeCount >= 4) {
        actor.sulkUntil = Date.now() + 7000;
        actor.bubbleText = '哼！右键投喂我';
        actor.bubbleUntil = Date.now() + 3000;
      } else {
        actor.happyUntil = Date.now() + 1800;
        const lines = ['在呢 ✦', '灵感满满!', '继续冲~'];
        actor.bubbleText = lines[(actor.pokeCount - 1) % lines.length];
        actor.bubbleUntil = Date.now() + 1600;
        this.emitSparks(actor.x, actor.y - 20, 4, 'star');
      }
    } else {
      // 抛掷回弹
      actor.vy = -65;
      this.emitSparks(actor.x, actor.y - 14, 3, 'star');
    }
    this.wake();
  };

  private readonly onContextMenu = (ev: MouseEvent) => {
    ev.preventDefault();
    ev.stopPropagation();
    const pt = this.toLocal(ev);
    const target = this.hitActor(pt.x, pt.y) ?? this.actors[0];
    if (!target) return;
    // 右键投喂星糖/咖啡：瞬间消气 + 冒爱心
    this.lastInteractAt = Date.now();
    target.pokeCount = 0;
    target.sulkUntil = 0;
    target.happyUntil = Date.now() + 3400;
    target.vy = -115;
    target.bubbleText = Math.random() > 0.5 ? '☕ 真香~' : '🍬 开心!';
    target.bubbleUntil = Date.now() + 2400;
    this.emitSparks(target.x, target.y - 20, 6, 'heart');
    this.wake();
  };

  private emitSparks(x: number, y: number, count: number, kind: SparkParticle['kind']): void {
    const colors = kind === 'heart' ? ['#fb7185', '#f472b6'] : ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24'];
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= 26) break;
      this.sparks.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 44,
        vy: -(24 + Math.random() * 34),
        color: colors[i % colors.length],
        r: 1.8 + Math.random() * 1.4,
        life: 1,
        kind
      });
    }
  }

  private stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private isSleeping(now: number): boolean {
    if (this.mood === 'working' || this.hovering || this.draggingActor || now < this.celebrateUntil) return false;
    const hour = new Date(now).getHours();
    const idleLimit = hour >= 23 || hour < 5 ? 30_000 : 45_000;
    return now - this.lastInteractAt > idleLimit;
  }

  private wake(): void {
    if (this.destroyed || !this.opts.animated || document.hidden || this.rafId !== null) return;
    let last = performance.now();
    const tick = (nowPerf: number) => {
      if (this.destroyed || !this.opts.animated || document.hidden) {
        this.rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.004, (nowPerf - last) / 1000));
      last = nowPerf;
      this.step(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private step(dt: number): void {
    const now = Date.now();
    const sleeping = this.isSleeping(now);
    const isNight = (() => {
      const h = new Date(now).getHours();
      return h >= 23 || h < 5;
    })();

    for (const a of this.actors) {
      a.phase += dt * (this.mood === 'working' ? 5.6 : sleeping ? 1.5 : 3.2);
      a.blinkTimer -= dt;
      if (a.blinkTimer <= -0.14) {
        a.blinkTimer = 2.4 + Math.random() * 3.8;
      }

      if (a.dragging) continue;

      // 重力与地面回弹
      if (a.y < GROUND_Y || a.vy < 0) {
        a.vy += 420 * dt;
        a.y += a.vy * dt;
        if (a.y >= GROUND_Y) {
          a.y = GROUND_Y;
          if (Math.abs(a.vy) > 55) {
            a.vy = -a.vy * 0.28;
          } else {
            a.vy = 0;
          }
        }
      }

      if (sleeping) {
        a.vx *= Math.pow(0.1, dt);
        if (Math.random() < dt * 0.9) {
          this.sparks.push({
            x: a.x + 8,
            y: a.y - 20,
            vx: 6,
            vy: -14,
            color: this.opts.isDark ? '#93c5fd' : '#6366f1',
            r: 2.2,
            life: 1,
            kind: isNight ? 'bubble' : 'zzz'
          });
        }
      } else if (this.mood === 'working') {
        // 专注态停驻轻跃
        a.vx *= Math.pow(0.1, dt);
      } else if (this.hovering) {
        // 注视鼠标方向
        a.dir = this.pointerX >= a.x ? 1 : -1;
        a.vx *= Math.pow(0.15, dt);
      } else {
        // 悠闲巡游漫步
        if (Math.random() < dt * 0.45) {
          const roll = Math.random();
          if (roll < 0.42) {
            a.vx = (Math.random() > 0.5 ? 1 : -1) * (14 + Math.random() * 14);
            a.dir = a.vx >= 0 ? 1 : -1;
          } else {
            a.vx = 0;
          }
        }
      }

      a.x += a.vx * dt;
      if (a.x < 24) {
        a.x = 24;
        a.vx = Math.abs(a.vx);
        a.dir = 1;
      } else if (a.x > STAGE_W - 24) {
        a.x = STAGE_W - 24;
        a.vx = -Math.abs(a.vx);
        a.dir = -1;
      }
    }

    // 双宠轻量刚体防重叠
    if (this.actors.length === 2 && !this.actors[0].dragging && !this.actors[1].dragging) {
      const dx = this.actors[1].x - this.actors[0].x;
      if (Math.abs(dx) < 34) {
        const push = (34 - Math.abs(dx)) * 0.5 * (dx >= 0 ? 1 : -1);
        this.actors[0].x = clamp(this.actors[0].x - push, 24, STAGE_W - 24);
        this.actors[1].x = clamp(this.actors[1].x + push, 24, STAGE_W - 24);
      }
    }

    // 更新星尘/爱心/睡眠粒子
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      if (sp.kind === 'star') sp.vy += 60 * dt;
      sp.life -= dt * (sp.kind === 'zzz' || sp.kind === 'bubble' ? 0.6 : 1.45);
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }
  }

  private render(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const dpr = 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);

    const now = Date.now();
    const sleeping = this.isSleeping(now);

    for (const a of this.actors) {
      this.drawActor(ctx, a, now, sleeping);
    }

    // 绘制粒子
    for (const sp of this.sparks) {
      ctx.save();
      ctx.globalAlpha = clamp(sp.life, 0, 1);
      ctx.fillStyle = sp.color;
      if (sp.kind === 'zzz') {
        ctx.font = '700 8.5px -apple-system, sans-serif';
        ctx.fillText('z', sp.x, sp.y);
      } else if (sp.kind === 'bubble') {
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r + 0.8, 0, Math.PI * 2);
        ctx.stroke();
      } else if (sp.kind === 'heart') {
        ctx.font = '700 9px -apple-system, sans-serif';
        ctx.fillText('♥', sp.x - 3, sp.y + 3);
      } else {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawActor(ctx: CanvasRenderingContext2D, a: PetActor, now: number, sleeping: boolean): void {
    const isSulking = now < a.sulkUntil;
    const isHappy = now < a.happyUntil || now < this.celebrateUntil;
    const isWorking = this.mood === 'working';
    const bob = a.dragging
      ? Math.sin(a.phase * 2) * 1.5
      : sleeping
        ? Math.sin(a.phase) * 0.6
        : Math.abs(Math.sin(a.phase)) * (isWorking ? -3.4 : a.vx !== 0 ? -2.4 : -1.2);

    ctx.save();
    ctx.translate(a.x, a.y + bob);
    ctx.scale(a.scale, a.scale);

    // 柔和落地投影
    ctx.fillStyle = this.opts.isDark ? 'rgba(0,0,0,0.34)' : 'rgba(15,23,42,0.14)';
    ctx.beginPath();
    ctx.ellipse(0, 2 - bob * 0.4, 11, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // 工作态头顶流光充能环
    if (isWorking) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.ellipse(0, -24, 9, 3, a.phase * 0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 按物种绘制原创形象
    const blink = a.blinkTimer <= 0 || sleeping;
    if (a.species === 'prism-sprite') {
      this.drawPrismSprite(ctx, a, blink, isSulking, isHappy);
    } else if (a.species === 'quantum-fox') {
      this.drawQuantumFox(ctx, a, blink, isSulking, isHappy);
    } else if (a.species === 'astro-owl') {
      this.drawAstroOwl(ctx, a, blink, isSulking, isHappy);
    } else {
      this.drawCrystalSlime(ctx, a, blink, isSulking, isHappy);
    }

    ctx.restore();

    // 迷你情绪气泡
    if (a.bubbleText && now < a.bubbleUntil) {
      ctx.save();
      ctx.font = '600 9.5px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      const tw = ctx.measureText(a.bubbleText).width;
      const bw = tw + 11;
      const bh = 16;
      const bx = clamp(a.x - bw / 2, 4, STAGE_W - bw - 4);
      const by = Math.max(2, a.y - 42);
      ctx.fillStyle = this.opts.isDark ? 'rgba(17, 22, 34, 0.92)' : 'rgba(255, 255, 255, 0.95)';
      ctx.strokeStyle = this.opts.isDark ? 'rgba(148, 187, 255, 0.35)' : 'rgba(15, 23, 42, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = this.opts.isDark ? '#e2e8f0' : '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(a.bubbleText, bx + bw / 2, by + bh / 2 + 0.5);
      ctx.restore();
    }
  }

  private drawEyes(ctx: CanvasRenderingContext2D, blink: boolean, sulk: boolean, happy: boolean, yOff: number): void {
    ctx.strokeStyle = '#0f172a';
    ctx.fillStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    for (const sx of [-3.6, 3.6]) {
      if (blink) {
        ctx.beginPath();
        ctx.moveTo(sx - 2, yOff);
        ctx.lineTo(sx + 2, yOff);
        ctx.stroke();
      } else if (happy) {
        ctx.beginPath();
        ctx.arc(sx, yOff + 1, 2, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(sx, yOff, 1.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx + 0.45, yOff - 0.5, 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
      }
    }
    if (sulk) {
      ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
      ctx.beginPath();
      ctx.arc(-6.5, yOff + 2.5, 2, 0, Math.PI * 2);
      ctx.arc(6.5, yOff + 2.5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawPrismSprite(ctx: CanvasRenderingContext2D, a: PetActor, blink: boolean, sulk: boolean, happy: boolean): void {
    const wing = Math.sin(a.phase * 2.2) * 3;
    // 折射小光翼
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-10, -13);
    ctx.lineTo(-17, -18 + wing);
    ctx.lineTo(-12, -8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(167, 139, 250, 0.55)';
    ctx.beginPath();
    ctx.moveTo(10, -13);
    ctx.lineTo(17, -18 - wing);
    ctx.lineTo(12, -8);
    ctx.closePath();
    ctx.fill();

    // 菱形多面晶体身躯
    const g = ctx.createLinearGradient(-10, -24, 10, -2);
    g.addColorStop(0, '#7dd3fc');
    g.addColorStop(0.55, '#a78bfa');
    g.addColorStop(1, '#34d399');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.lineTo(11, -12);
    ctx.lineTo(7, -2);
    ctx.lineTo(-7, -2);
    ctx.lineTo(-11, -12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    this.drawEyes(ctx, blink, sulk, happy, -11);
  }

  private drawQuantumFox(ctx: CanvasRenderingContext2D, a: PetActor, blink: boolean, sulk: boolean, happy: boolean): void {
    const wag = Math.sin(a.phase * 1.8) * 3.5;
    // 蓬松星尘尾巴
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.ellipse(-10 * a.dir, -7 + wag * 0.4, 7, 4.2, -0.4 * a.dir, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(-15 * a.dir, -8 + wag * 0.5, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 圆润身躯
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.roundRect(-9, -15, 18, 14, 7);
    ctx.fill();
    // 尖耳
    ctx.beginPath();
    ctx.moveTo(-8, -14);
    ctx.lineTo(-10, -23);
    ctx.lineTo(-2, -16);
    ctx.moveTo(8, -14);
    ctx.lineTo(10, -23);
    ctx.lineTo(2, -16);
    ctx.fill();
    // 白色小脸颊
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.ellipse(0, -6.5, 7, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();

    this.drawEyes(ctx, blink, sulk, happy, -10.5);
  }

  private drawAstroOwl(ctx: CanvasRenderingContext2D, a: PetActor, blink: boolean, sulk: boolean, happy: boolean): void {
    // 圆滚滚夜航蓝紫猫头鹰
    const g = ctx.createLinearGradient(0, -23, 0, -1);
    g.addColorStop(0, '#6366f1');
    g.addColorStop(1, '#312e81');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, -11, 10.5, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // 耳羽
    ctx.beginPath();
    ctx.moveTo(-7, -19);
    ctx.lineTo(-10, -24);
    ctx.lineTo(-3, -21);
    ctx.moveTo(7, -19);
    ctx.lineTo(10, -24);
    ctx.lineTo(3, -21);
    ctx.fill();
    // 淡月白小肚皮
    ctx.fillStyle = '#e0e7ff';
    ctx.beginPath();
    ctx.ellipse(0, -6.5, 6.2, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // 大眼圈 + 喙
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-3.6, -13, 3.2, 0, Math.PI * 2);
    ctx.arc(3.6, -13, 3.2, 0, Math.PI * 2);
    ctx.fill();
    this.drawEyes(ctx, blink, sulk, happy, -13);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(-1.8, -10.5);
    ctx.lineTo(1.8, -10.5);
    ctx.lineTo(0, -8.2);
    ctx.closePath();
    ctx.fill();
  }

  private drawCrystalSlime(ctx: CanvasRenderingContext2D, a: PetActor, blink: boolean, sulk: boolean, happy: boolean): void {
    const squish = Math.sin(a.phase * 1.6) * 0.08;
    ctx.save();
    ctx.scale(1 + squish, 1 - squish);
    const g = ctx.createRadialGradient(-3, -15, 2, 0, -9, 13);
    g.addColorStop(0, '#a5f3fc');
    g.addColorStop(0.55, '#2dd4bf');
    g.addColorStop(1, '#0284c7');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-11, -3);
    ctx.quadraticCurveTo(-12, -16, 0, -21);
    ctx.quadraticCurveTo(12, -16, 11, -3);
    ctx.quadraticCurveTo(0, 0, -11, -3);
    ctx.closePath();
    ctx.fill();
    // 高光水滴
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.beginPath();
    ctx.ellipse(-4.5, -14, 2.5, 1.4, -0.5, 0, Math.PI * 2);
    ctx.fill();
    this.drawEyes(ctx, blink, sulk, happy, -9.5);
    ctx.restore();
  }
}
