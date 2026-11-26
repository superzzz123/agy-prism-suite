// 原创桌面光学宠物伴侣（Prism Mascot v2）
// 100% 独立原创 2D Canvas 角色绘制（4 物种 + 单/双宠深度社交互动），Shadow DOM 物理隔离，停靠输入框正上沿安全区
// 升级亮点：
// 1. 任务运行期间（thinking / running_tool / waiting_subagent / working）强制保持清醒、绝不进入睡眠！
// 2. 细粒度会话任务状态实时可视化回馈（思考轨道、工具火花、雷达信号、庆祝高跳礼花、低额度/高上下文预警、报错安抚）
// 3. 多宠真社交互动：靠近贴贴碰头、空中抛接光学能量球、追逐玩耍、工作态协同打气与双宠接力对白
// 4. 内置轻量宠物聊汇微窗（双击或点 💬 按钮/右键菜单唤起）：支持调用最低成本默认模型汇总当前进度、今日用量快报或自由互动对话

import type { MascotSpecies } from '../shared/types.js';

export type MascotMoodState =
  | 'idle'
  | 'thinking'
  | 'running_tool'
  | 'waiting_subagent'
  | 'working'
  | 'celebrate'
  | 'low_quota'
  | 'high_ctx'
  | 'error';

export type MascotQuickAskKind = 'session_summary' | 'today_brief' | 'cheer' | 'custom';

export interface MascotOptions {
  species: MascotSpecies;
  duo: boolean;
  isDark: boolean;
  animated: boolean;
  onAskAssistant?: (payload: {
    requestId: string;
    kind: MascotQuickAskKind;
    species: MascotSpecies;
    duo: boolean;
    question?: string;
  }) => void;
}

interface PetActor {
  id: number;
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
  kind: 'star' | 'heart' | 'zzz' | 'bubble' | 'spark' | 'confetti' | 'sweat';
}

interface EnergyOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetActorIdx: number;
  bouncesLeft: number;
  color: string;
  trail: Array<{ x: number; y: number }>;
}

interface SocialScript {
  kind: 'boop' | 'toss' | 'chase' | 'cheer_duo';
  untilMs: number;
  phase: number;
  spoken: boolean;
}

const ALL_SPECIES: MascotSpecies[] = ['prism-sprite', 'quantum-fox', 'astro-owl', 'crystal-slime'];
const MASCOT_HOST_ID = 'agy-prism-l2-mascot-host';
const MASCOT_CHAT_HOST_ID = 'agy-prism-l2-mascot-chat';
const STAGE_W = 264;
const STAGE_H = 68;
const GROUND_Y = 58;

const DUO_BANTER_PAIRS: Array<[string, string]> = [
  ['贴贴充电 ✦', '能量 +100%!'],
  ['今天手感真好', '缓存也拉满啦~'],
  ['来接光球！', '稳稳接住 ✦'],
  ['思路超顺畅', '一起冲冲冲!'],
  ['喝口水吧 ☕', '护眼最重要~']
];

const WORK_DUO_LINES: Array<[string, string]> = [
  ['正在冲刺中⚡', '我来递咖啡 ☕'],
  ['专注推演中…', '稳住，能搞定!'],
  ['代码飞速产出', '加油加油 ✦']
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function escHtml(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function pickCompanionSpecies(primary: MascotSpecies): MascotSpecies {
  const idx = ALL_SPECIES.indexOf(primary);
  return ALL_SPECIES[(idx + 1) % ALL_SPECIES.length];
}

function isWorkingMood(m: MascotMoodState): boolean {
  return m === 'working' || m === 'thinking' || m === 'running_tool' || m === 'waiting_subagent';
}

export class PrismMascotStage {
  private host: HTMLElement | null = null;
  private shadow: ShadowRoot | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private chatBtn: HTMLButtonElement | null = null;
  private chatHost: HTMLElement | null = null;
  private menuHost: HTMLElement | null = null;
  private rafId: number | null = null;
  private destroyed = false;

  private opts: MascotOptions;
  private mood: MascotMoodState = 'idle';
  private moodNote = '';
  private forceAwakeTaskRunning = false;
  private actors: PetActor[] = [];
  private sparks: SparkParticle[] = [];
  private orb: EnergyOrb | null = null;
  private social: SocialScript | null = null;
  private nextSocialAt = Date.now() + 5500;
  private lastInteractAt = Date.now();
  private hovering = false;
  private pointerX = STAGE_W * 0.5;
  private pointerY = STAGE_H * 0.5;
  private draggingActor: PetActor | null = null;
  private dragStartX = 0;
  private dragMoved = false;
  private lastClickAt = 0;
  private celebrateUntil = 0;
  private anchorRect: DOMRect | null = null;

  // 聊汇微窗状态
  private chatLoading = false;
  private pendingReqId = '';
  private chatHistory: Array<{ role: 'user' | 'pet' | 'partner'; text: string; meta?: string }> = [];

  constructor(opts: MascotOptions) {
    this.opts = { ...opts };
    this.initActors();
    this.mount();
    document.addEventListener('visibilitychange', this.onVisibility);
    document.addEventListener('pointerdown', this.onGlobalPointerDown, true);
    if (this.opts.animated) this.wake();
    else this.render();
  }

  private initActors(): void {
    const mk = (id: number, species: MascotSpecies, x: number, scale: number): PetActor => ({
      id,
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
    this.actors = [mk(0, this.opts.species, this.opts.duo ? 176 : 196, 1.04)];
    if (this.opts.duo) {
      this.actors.push(mk(1, pickCompanionSpecies(this.opts.species), 92, 0.90));
    }
    this.orb = null;
    this.social = null;
  }

  private mount(): void {
    document.getElementById(MASCOT_HOST_ID)?.remove();
    const host = document.createElement('div');
    host.id = MASCOT_HOST_ID;
    host.style.cssText = `position:fixed;z-index:2147482600;pointer-events:none;width:${STAGE_W}px;height:${STAGE_H}px;transition:opacity 180ms ease;`;
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        :host { display:block; user-select:none; position:relative; }
        canvas {
          width: ${STAGE_W}px;
          height: ${STAGE_H}px;
          display: block;
          pointer-events: auto;
          cursor: grab;
          background: transparent;
        }
        canvas:active { cursor: grabbing; }
        .chat-fab {
          position: absolute;
          right: 2px;
          bottom: 4px;
          width: 20px;
          height: 20px;
          border-radius: 999px;
          border: 1px solid ${this.opts.isDark ? 'rgba(148,187,255,0.36)' : 'rgba(15,23,42,0.16)'};
          background: ${this.opts.isDark ? 'rgba(17,22,34,0.88)' : 'rgba(255,255,255,0.92)'};
          color: ${this.opts.isDark ? '#7dd3fc' : '#0284c7'};
          font-size: 10px;
          line-height: 1;
          display: grid;
          place-items: center;
          cursor: pointer;
          pointer-events: auto;
          opacity: 0.72;
          transition: transform 150ms ease, opacity 150ms ease, box-shadow 150ms ease;
          box-shadow: 0 3px 10px rgba(0,0,0,${this.opts.isDark ? '0.42' : '0.12'});
          padding: 0;
        }
        .chat-fab:hover {
          opacity: 1;
          transform: scale(1.14);
          box-shadow: 0 0 12px rgba(56,189,248,0.45);
        }
      </style>
      <canvas width="${STAGE_W * 2}" height="${STAGE_H * 2}" title="左键戳一戳 · 双击打开宠物问答/汇总 · 右键菜单（投喂/互动/速报） · 按住可拖拽"></canvas>
      <button type="button" class="chat-fab" title="唤醒宠物小聊 & 最低模型快捷汇总">✦</button>
    `;
    document.body.appendChild(host);
    this.host = host;
    this.shadow = shadow;
    this.canvas = shadow.querySelector('canvas');
    this.ctx = this.canvas?.getContext('2d') ?? null;
    this.chatBtn = shadow.querySelector('.chat-fab');

    if (this.canvas) {
      this.canvas.addEventListener('pointerenter', this.onEnter);
      this.canvas.addEventListener('pointermove', this.onMove);
      this.canvas.addEventListener('pointerleave', this.onLeave);
      this.canvas.addEventListener('pointerdown', this.onDown);
      this.canvas.addEventListener('contextmenu', this.onContextMenu);
      window.addEventListener('pointerup', this.onUp);
    }
    this.chatBtn?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.toggleChatPopup();
    });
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
    const left = clamp(r.right - STAGE_W - 14, 12, window.innerWidth - STAGE_W - 12);
    const top = Math.max(4, r.top - STAGE_H + 10);
    this.host.style.left = `${Math.round(left)}px`;
    this.host.style.top = `${Math.round(top)}px`;
    this.host.style.opacity = '1';
  }

  /** 同步页面任务运行状态（运行期间强制清醒、绝不进入睡眠） */
  public setTaskRunning(running: boolean): void {
    this.forceAwakeTaskRunning = running;
    if (running) {
      this.lastInteractAt = Date.now();
      this.wake();
    }
  }

  public setMood(next: MascotMoodState, note = ''): void {
    const prev = this.mood;
    const prevNote = this.moodNote;
    this.mood = next;
    this.moodNote = note;
    const now = Date.now();

    if (isWorkingMood(next)) {
      // 任务运行中：严禁睡眠，立刻唤醒并实时更新轻量工作气泡
      this.lastInteractAt = now;
      const lead = this.actors[0];
      if (lead && note && (note !== prevNote || prev !== next)) {
        lead.bubbleText = note.length > 18 ? `${note.slice(0, 17)}…` : note;
        lead.bubbleUntil = now + 3400;
        if (next === 'running_tool') {
          this.emitSparks(lead.x, lead.y - 18, 4, 'spark');
        }
      }
      if (this.actors.length >= 2 && prev !== next && Math.random() < 0.65) {
        const partner = this.actors[1];
        const pair = WORK_DUO_LINES[Math.floor(Math.random() * WORK_DUO_LINES.length)];
        partner.bubbleText = pair[1];
        partner.bubbleUntil = now + 2600;
        partner.vy = -80;
      }
      this.wake();
      return;
    }

    if (next === 'celebrate' && prev !== 'celebrate') {
      this.celebrateUntil = now + 4200;
      this.lastInteractAt = now;
      this.actors.forEach((a, idx) => {
        a.vy = idx === 0 ? -160 : -145;
        a.happyUntil = now + 3800;
        a.bubbleText = idx === 0 ? note || '大功告成 ✦' : '太棒啦！击掌 🙌';
        a.bubbleUntil = now + 3200;
        this.emitSparks(a.x, a.y - 22, 9, 'confetti');
      });
      if (this.actors.length >= 2) {
        this.triggerSocialInteraction('boop');
      }
      this.wake();
    } else if ((next === 'low_quota' || next === 'high_ctx') && (prev !== next || note !== prevNote)) {
      const lead = this.actors[0];
      if (lead) {
        lead.bubbleText = note || (next === 'high_ctx' ? '🧪 建议压缩' : '⚡ 额度偏低');
        lead.bubbleUntil = now + 4500;
        lead.vy = -85;
      }
      this.wake();
    } else if (next === 'error' && prev !== 'error') {
      const lead = this.actors[0];
      if (lead) {
        lead.bubbleText = note || '出错啦，一起排查';
        lead.bubbleUntil = now + 4000;
        this.emitSparks(lead.x, lead.y - 22, 4, 'sweat');
      }
      if (this.actors[1]) {
        this.actors[1].bubbleText = '别急，稳住！';
        this.actors[1].bubbleUntil = now + 3200;
      }
      this.wake();
    }
  }

  /** 接收来自 Sidecar 最低成本模型的回复，更新聊汇窗并在宠物头顶冒泡展示 */
  public receiveAssistantReply(payload: {
    requestId?: string;
    reply: string;
    partnerReply?: string;
    modelUsed?: string;
  }): void {
    if (payload.requestId && this.pendingReqId && payload.requestId !== this.pendingReqId) return;
    this.chatLoading = false;
    this.pendingReqId = '';
    const now = Date.now();
    this.lastInteractAt = now;

    if (payload.reply) {
      this.chatHistory.push({ role: 'pet', text: payload.reply, meta: payload.modelUsed });
      const lead = this.actors[0];
      if (lead) {
        lead.vy = -110;
        lead.happyUntil = now + 3000;
        lead.bubbleText = payload.reply.length > 18 ? `${payload.reply.slice(0, 17)}…` : payload.reply;
        lead.bubbleUntil = now + 4800;
        this.emitSparks(lead.x, lead.y - 22, 6, 'star');
      }
    }
    if (payload.partnerReply && this.actors[1]) {
      this.chatHistory.push({ role: 'partner', text: payload.partnerReply });
      const partner = this.actors[1];
      window.setTimeout(() => {
        if (this.destroyed) return;
        partner.vy = -95;
        partner.happyUntil = Date.now() + 2600;
        partner.bubbleText = payload.partnerReply!.length > 16 ? `${payload.partnerReply!.slice(0, 15)}…` : payload.partnerReply!;
        partner.bubbleUntil = Date.now() + 4200;
        this.emitSparks(partner.x, partner.y - 20, 4, 'heart');
        this.wake();
      }, 420);
    }
    if (this.chatHistory.length > 14) {
      this.chatHistory = this.chatHistory.slice(-14);
    }
    this.renderChatPopup();
    this.wake();
  }

  /** 手动或定时触发双宠互动剧本 */
  public triggerSocialInteraction(kind?: SocialScript['kind']): void {
    if (this.actors.length < 2) {
      const a = this.actors[0];
      if (a) {
        a.vy = -135;
        a.happyUntil = Date.now() + 2400;
        a.bubbleText = '转圈圈 ✦';
        a.bubbleUntil = Date.now() + 2200;
        this.emitSparks(a.x, a.y - 22, 7, 'star');
      }
      this.wake();
      return;
    }
    const now = Date.now();
    const choices: SocialScript['kind'][] = ['boop', 'toss', 'chase', 'cheer_duo'];
    const chosen = kind || choices[Math.floor(Math.random() * choices.length)];
    this.social = {
      kind: chosen,
      untilMs: now + (chosen === 'toss' ? 4200 : 3400),
      phase: 0,
      spoken: false
    };
    this.nextSocialAt = now + 7500 + Math.random() * 5500;

    if (chosen === 'toss') {
      const from = this.actors[0];
      const to = this.actors[1];
      const dx = to.x - from.x;
      this.orb = {
        x: from.x,
        y: from.y - 20,
        vx: dx / 0.72,
        vy: -135,
        targetActorIdx: 1,
        bouncesLeft: 3,
        color: '#38bdf8',
        trail: []
      };
      from.dir = dx >= 0 ? 1 : -1;
      to.dir = dx >= 0 ? -1 : 1;
      from.bubbleText = '接住光球！';
      from.bubbleUntil = now + 1900;
    } else if (chosen === 'cheer_duo') {
      const pair = WORK_DUO_LINES[Math.floor(Math.random() * WORK_DUO_LINES.length)];
      this.actors[0].bubbleText = pair[0];
      this.actors[0].bubbleUntil = now + 2200;
      this.actors[0].vy = -105;
      window.setTimeout(() => {
        if (this.destroyed || this.actors.length < 2) return;
        this.actors[1].bubbleText = pair[1];
        this.actors[1].bubbleUntil = Date.now() + 2400;
        this.actors[1].vy = -115;
        this.emitSparks(this.actors[1].x, this.actors[1].y - 20, 5, 'heart');
      }, 420);
    }
    this.wake();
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
    this.closeChatPopup();
    this.closeMiniMenu();
    document.removeEventListener('visibilitychange', this.onVisibility);
    document.removeEventListener('pointerdown', this.onGlobalPointerDown, true);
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
    this.shadow = null;
    this.canvas = null;
    this.ctx = null;
  }

  private readonly onGlobalPointerDown = (ev: PointerEvent) => {
    const t = ev.target as Node | null;
    if (this.menuHost && t !== this.menuHost && !this.menuHost.contains(t)) {
      this.closeMiniMenu();
    }
    if (
      this.chatHost &&
      t !== this.chatHost &&
      !this.chatHost.contains(t) &&
      t !== this.host &&
      !(this.host && this.host.contains(t))
    ) {
      this.closeChatPopup();
    }
  };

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
      if (Math.hypot(localX - a.x, localY - (a.y - 16)) <= 24 * a.scale) {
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
      this.draggingActor.x = clamp(pt.x, 24, STAGE_W - 28);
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
    this.closeMiniMenu();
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
    const now = Date.now();

    if (!this.dragMoved) {
      // 双击直接唤起宠物聊汇微窗
      if (now - this.lastClickAt < 320) {
        this.lastClickAt = 0;
        this.openChatPopup();
        return;
      }
      this.lastClickAt = now;

      // 单击戳一戳 + 若有伙伴则在旁搭腔互动
      actor.pokeCount++;
      actor.vy = -135;
      const other = this.actors.find((p) => p.id !== actor.id);
      if (actor.pokeCount >= 4) {
        actor.sulkUntil = now + 7000;
        actor.bubbleText = '哼！右键投喂我';
        actor.bubbleUntil = now + 3200;
        if (other) {
          other.dir = actor.x >= other.x ? 1 : -1;
          other.bubbleText = '别气啦摸摸头~';
          other.bubbleUntil = now + 2600;
        }
      } else {
        actor.happyUntil = now + 2000;
        const lines = ['在呢 ✦', '灵感满满!', '双击找我聊天~'];
        actor.bubbleText = lines[(actor.pokeCount - 1) % lines.length];
        actor.bubbleUntil = now + 1900;
        this.emitSparks(actor.x, actor.y - 22, 5, 'star');
        if (other && Math.random() < 0.7) {
          other.dir = actor.x >= other.x ? 1 : -1;
          other.vy = -85;
          other.bubbleText = '我也在哦 ✦';
          other.bubbleUntil = now + 1700;
        }
      }
    } else {
      actor.vy = -75;
      this.emitSparks(actor.x, actor.y - 16, 4, 'star');
    }
    this.wake();
  };

  private closeMiniMenu(): void {
    this.menuHost?.remove();
    this.menuHost = null;
  }

  private readonly onContextMenu = (ev: MouseEvent) => {
    ev.preventDefault();
    ev.stopPropagation();
    const pt = this.toLocal(ev);
    const target = this.hitActor(pt.x, pt.y) ?? this.actors[0];
    if (!target) return;
    this.lastInteractAt = Date.now();
    this.openMiniMenu(target, ev.clientX, ev.clientY);
  };

  private openMiniMenu(target: PetActor, clientX: number, clientY: number): void {
    this.closeMiniMenu();
    const dark = this.opts.isDark;
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483615;';
    const sh = host.attachShadow({ mode: 'open' });
    const left = clamp(clientX, 10, window.innerWidth - 210);
    const top = clamp(clientY - 190, 10, window.innerHeight - 210);
    sh.innerHTML = `
      <style>
        .m {
          position:fixed;left:${left}px;top:${top}px;pointer-events:auto;min-width:194px;padding:5px;border-radius:12px;
          background:${dark ? 'rgba(18,21,30,0.96)' : 'rgba(255,255,255,0.98)'};
          border:1px solid ${dark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.14)'};
          box-shadow:0 18px 44px rgba(0,0,0,${dark ? '0.60' : '0.18'});
          color:${dark ? '#eceff6' : '#0f172a'};
          font:500 12px/1.35 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;
        }
        button {
          width:100%;border:none;background:transparent;color:inherit;text-align:left;
          padding:6.5px 9px;border-radius:8px;cursor:pointer;display:flex;justify-content:space-between;font:inherit;
        }
        button:hover { background:${dark ? 'rgba(45,212,191,0.16)' : 'rgba(13,148,136,0.10)'}; color:${dark ? '#5eead4' : '#0f766e'}; }
        hr { border:none;border-top:1px solid ${dark ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.10)'}; margin:4px 2px; }
      </style>
      <div class="m">
        <button type="button" data-a="feed"><span>🍬 投喂星糖 / 咖啡</span><span>消气</span></button>
        <button type="button" data-a="play"><span>🎮 ${this.actors.length >= 2 ? '双宠贴贴 / 抛光球' : '原地开心转圈'}</span><span>互动</span></button>
        <hr />
        <button type="button" data-a="summary"><span>📊 总结当前会话进度</span><span>Flash</span></button>
        <button type="button" data-a="today"><span>📈 今日用量与额度快报</span><span>Flash</span></button>
        <button type="button" data-a="chat"><span>💬 打开宠物小聊窗口…</span><span>问答</span></button>
      </div>
    `;
    document.body.appendChild(host);
    this.menuHost = host;
    sh.querySelector('.m')?.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-a]');
      if (!btn) return;
      const act = btn.dataset.a;
      this.closeMiniMenu();
      if (act === 'feed') {
        const now = Date.now();
        for (const a of this.actors) {
          a.pokeCount = 0;
          a.sulkUntil = 0;
          a.happyUntil = now + 3600;
          a.vy = -125;
          this.emitSparks(a.x, a.y - 22, 6, 'heart');
        }
        target.bubbleText = Math.random() > 0.5 ? '☕ 真香~' : '🍬 满血复活!';
        target.bubbleUntil = now + 2600;
        if (this.actors.length >= 2) {
          const other = this.actors.find((a) => a.id !== target.id);
          if (other) {
            other.bubbleText = '分我一颗~ ♥';
            other.bubbleUntil = now + 2400;
          }
        }
        this.wake();
      } else if (act === 'play') {
        this.triggerSocialInteraction(this.actors.length >= 2 ? (Math.random() > 0.45 ? 'toss' : 'boop') : undefined);
      } else if (act === 'summary') {
        this.openChatPopup();
        this.dispatchAsk('session_summary');
      } else if (act === 'today') {
        this.openChatPopup();
        this.dispatchAsk('today_brief');
      } else if (act === 'chat') {
        this.openChatPopup();
      }
    });
  }

  private toggleChatPopup(): void {
    if (this.chatHost) this.closeChatPopup();
    else this.openChatPopup();
  }

  private closeChatPopup(): void {
    this.chatHost?.remove();
    this.chatHost = null;
  }

  private openChatPopup(): void {
    if (this.chatHost) {
      this.renderChatPopup();
      return;
    }
    const host = document.createElement('div');
    host.id = MASCOT_CHAT_HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483608;';
    host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    this.chatHost = host;
    this.renderChatPopup();
  }

  private dispatchAsk(kind: MascotQuickAskKind, question?: string): void {
    if (this.chatLoading) return;
    const reqId = `mreq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.pendingReqId = reqId;
    this.chatLoading = true;
    this.lastInteractAt = Date.now();

    const userLabel =
      kind === 'session_summary'
        ? '帮我总结一下当前会话进度'
        : kind === 'today_brief'
          ? '播报一下今天的用量与额度'
          : kind === 'cheer'
            ? '给我打打气聊两句'
            : question || '';
    if (userLabel) {
      this.chatHistory.push({ role: 'user', text: userLabel });
    }
    const lead = this.actors[0];
    if (lead) {
      lead.bubbleText = '思考回答中…';
      lead.bubbleUntil = Date.now() + 8000;
      lead.vy = -80;
    }
    this.renderChatPopup();
    this.wake();

    if (this.opts.onAskAssistant) {
      this.opts.onAskAssistant({
        requestId: reqId,
        kind,
        species: this.opts.species,
        duo: this.opts.duo,
        question
      });
    } else {
      window.setTimeout(() => {
        this.receiveAssistantReply({
          requestId: reqId,
          reply: '宠物助理通道未连接，打开增强模式后即可使用最低成本模型汇总问答 ✦',
          modelUsed: 'offline'
        });
      }, 240);
    }
  }

  private renderChatPopup(): void {
    if (!this.chatHost?.shadowRoot) return;
    const dark = this.opts.isDark;
    const anchor = this.anchorRect;
    const popW = 320;
    const left = anchor
      ? clamp(anchor.right - popW - 10, 12, window.innerWidth - popW - 12)
      : Math.max(12, window.innerWidth - popW - 24);
    const bottom = anchor ? Math.max(76, window.innerHeight - anchor.top + 66) : 96;

    const msgsHtml =
      this.chatHistory.length > 0
        ? this.chatHistory
            .slice(-6)
            .map((m) => {
              const cls = m.role === 'user' ? 'msg-u' : m.role === 'partner' ? 'msg-p2' : 'msg-p';
              const tag = m.role === 'user' ? '你' : m.role === 'partner' ? '伙伴' : '主宠';
              return `<div class="msg ${cls}"><span class="tag">${tag}</span><span class="txt">${escHtml(m.text)}</span>${m.meta ? `<div class="meta">${escHtml(m.meta)}</div>` : ''}</div>`;
            })
            .join('')
        : `<div class="empty">点下方快捷按钮，或输入一句话直接让宠物调用最低成本模型帮你汇总与陪聊 ✦</div>`;

    this.chatHost.shadowRoot.innerHTML = `
      <style>
        *, *::before, *::after { box-sizing: border-box; }
        .card {
          position: fixed; left: ${left}px; bottom: ${bottom}px; width: ${popW}px; pointer-events: auto;
          border-radius: 14px; padding: 10px 11px;
          background: ${dark ? 'rgba(15, 18, 28, 0.96)' : 'rgba(255, 255, 255, 0.98)'};
          border: 1px solid ${dark ? 'rgba(125, 211, 252, 0.25)' : 'rgba(15, 23, 42, 0.14)'};
          box-shadow: 0 22px 52px rgba(0, 0, 0, ${dark ? '0.62' : '0.18'});
          color: ${dark ? '#e2e8f0' : '#0f172a'};
          font: 500 12px/1.45 -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
          backdrop-filter: blur(16px);
        }
        .head { display:flex; align-items:center; justify-content:space-between; margin-bottom:8px; }
        .title { font-weight:700; font-size:12.5px; display:flex; align-items:center; gap:5px; }
        .sub { font-size:10px; color:${dark ? '#94a3b8' : '#64748b'}; }
        .x { border:none; background:transparent; color:inherit; cursor:pointer; font-size:15px; opacity:0.7; padding:0 4px; }
        .x:hover { opacity:1; }
        .chips { display:flex; gap:5px; flex-wrap:wrap; margin-bottom:8px; }
        .chip {
          border:1px solid ${dark ? 'rgba(56,189,248,0.30)' : 'rgba(14,165,233,0.32)'};
          background:${dark ? 'rgba(56,189,248,0.12)' : 'rgba(14,165,233,0.08)'};
          color:${dark ? '#7dd3fc' : '#0369a1'};
          border-radius:999px; padding:3.5px 9px; font-size:11px; font-weight:600; cursor:pointer;
        }
        .chip:hover { filter:brightness(1.12); }
        .chip:disabled { opacity:0.5; cursor:wait; }
        .msgs { max-height:172px; overflow-y:auto; display:flex; flex-direction:column; gap:6px; margin-bottom:8px; padding-right:2px; }
        .empty { font-size:11px; color:${dark ? '#94a3b8' : '#64748b'}; padding:10px 6px; text-align:center; }
        .msg { padding:6px 8.5px; border-radius:9px; font-size:11.5px; word-break:break-word; }
        .msg-u { align-self:flex-end; background:${dark ? 'rgba(139,92,246,0.22)' : 'rgba(99,102,241,0.12)'}; max-width:86%; }
        .msg-p { align-self:flex-start; background:${dark ? 'rgba(255,255,255,0.06)' : '#f1f5f9'}; max-width:92%; }
        .msg-p2 { align-self:flex-start; background:${dark ? 'rgba(45,212,191,0.12)' : 'rgba(20,184,166,0.10)'}; max-width:88%; }
        .tag { font-size:9.5px; font-weight:700; opacity:0.7; margin-right:5px; }
        .meta { font-size:9.5px; opacity:0.58; margin-top:2px; }
        .loading { font-size:11px; color:#38bdf8; padding:4px 2px; }
        .form { display:flex; gap:6px; }
        .inp {
          flex:1; min-width:0; border-radius:8px; padding:6px 9px; font:inherit; font-size:11.5px; outline:none;
          border:1px solid ${dark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.15)'};
          background:${dark ? 'rgba(255,255,255,0.06)' : '#f8fafc'}; color:inherit;
        }
        .inp:focus { border-color:#38bdf8; }
        .send {
          border:none; border-radius:8px; padding:0 11px; font-weight:600; font-size:11.5px; cursor:pointer;
          background:linear-gradient(135deg,#0ea5e9,#8b5cf6); color:#fff;
        }
        .send:disabled { opacity:0.5; cursor:wait; }
      </style>
      <div class="card">
        <div class="head">
          <div>
            <div class="title">✦ 宠物伴侣快聊</div>
            <div class="sub">自动使用最低成本快速模型汇总与互动</div>
          </div>
          <button type="button" class="x" aria-label="关闭">×</button>
        </div>
        <div class="chips">
          <button type="button" class="chip" data-k="session_summary" ${this.chatLoading ? 'disabled' : ''}>📊 总结当前进度</button>
          <button type="button" class="chip" data-k="today_brief" ${this.chatLoading ? 'disabled' : ''}>📈 今日用量快报</button>
          <button type="button" class="chip" data-k="cheer" ${this.chatLoading ? 'disabled' : ''}>✨ 打气互动</button>
        </div>
        <div class="msgs">
          ${msgsHtml}
          ${this.chatLoading ? '<div class="loading">✦ 宠物正在调用极速小模型整理中…</div>' : ''}
        </div>
        <div class="form">
          <input class="inp" type="text" placeholder="问宠物进度、用量或随便聊一句…" ${this.chatLoading ? 'disabled' : ''} />
          <button type="button" class="send" ${this.chatLoading ? 'disabled' : ''}>发送</button>
        </div>
      </div>
    `;

    const sh = this.chatHost.shadowRoot;
    sh.querySelector('.x')?.addEventListener('click', () => this.closeChatPopup());
    for (const chip of sh.querySelectorAll<HTMLButtonElement>('.chip')) {
      chip.addEventListener('click', () => {
        const k = chip.dataset.k as MascotQuickAskKind | undefined;
        if (k) this.dispatchAsk(k);
      });
    }
    const inp = sh.querySelector<HTMLInputElement>('.inp');
    const submit = () => {
      const q = inp?.value.trim() || '';
      if (!q) return;
      this.dispatchAsk('custom', q);
    };
    sh.querySelector('.send')?.addEventListener('click', submit);
    inp?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submit();
      } else if (e.key === 'Escape') {
        this.closeChatPopup();
      }
    });
    const msgsEl = sh.querySelector<HTMLElement>('.msgs');
    if (msgsEl) msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  private emitSparks(x: number, y: number, count: number, kind: SparkParticle['kind']): void {
    const palette =
      kind === 'heart'
        ? ['#fb7185', '#f472b6']
        : kind === 'spark'
          ? ['#fbbf24', '#f97316', '#fde047']
          : kind === 'sweat'
            ? ['#38bdf8', '#93c5fd']
            : kind === 'confetti'
              ? ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#f472b6']
              : ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24'];
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= 42) break;
      this.sparks.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * (kind === 'confetti' ? 85 : 52),
        vy: -(28 + Math.random() * (kind === 'confetti' ? 68 : 38)),
        color: palette[i % palette.length],
        r: 1.9 + Math.random() * 1.5,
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

  /** 任务运行时（无论白天还是深夜）绝对禁止进入睡眠！ */
  private isSleeping(now: number): boolean {
    if (
      this.forceAwakeTaskRunning ||
      isWorkingMood(this.mood) ||
      this.chatLoading ||
      Boolean(this.chatHost) ||
      this.hovering ||
      Boolean(this.draggingActor) ||
      now < this.celebrateUntil ||
      Boolean(this.social) ||
      Boolean(this.orb)
    ) {
      return false;
    }
    const hour = new Date(now).getHours();
    const idleLimit = hour >= 23 || hour < 5 ? 60_000 : 95_000;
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
    const working = this.forceAwakeTaskRunning || isWorkingMood(this.mood) || this.chatLoading;
    const sleeping = this.isSleeping(now);
    const isNight = (() => {
      const h = new Date(now).getHours();
      return h >= 23 || h < 5;
    })();

    // 双宠自动周期性触发社交互动（非睡眠、非拖拽状态）
    if (
      this.actors.length >= 2 &&
      !sleeping &&
      !this.draggingActor &&
      !this.social &&
      !this.orb &&
      now >= this.nextSocialAt
    ) {
      this.triggerSocialInteraction(working ? 'cheer_duo' : undefined);
    }
    if (this.social && now >= this.social.untilMs) {
      this.social = null;
    }

    // 执行双宠社交脚本运动
    if (this.social && this.actors.length >= 2 && !this.actors[0].dragging && !this.actors[1].dragging) {
      const [a0, a1] = this.actors;
      this.social.phase += dt;
      if (this.social.kind === 'boop') {
        const midX = (a0.x + a1.x) * 0.5;
        const dx = a1.x - a0.x;
        const dist = Math.abs(dx);
        if (dist > 30) {
          const sign = dx >= 0 ? 1 : -1;
          a0.vx = sign * 48;
          a1.vx = -sign * 48;
          a0.dir = sign;
          a1.dir = -sign as 1 | -1;
        } else {
          a0.vx = 0;
          a1.vx = 0;
          if (!this.social.spoken) {
            this.social.spoken = true;
            a0.vy = -115;
            a1.vy = -115;
            a0.happyUntil = now + 2600;
            a1.happyUntil = now + 2600;
            const pair = DUO_BANTER_PAIRS[Math.floor(Math.random() * DUO_BANTER_PAIRS.length)];
            a0.bubbleText = pair[0];
            a0.bubbleUntil = now + 2200;
            window.setTimeout(() => {
              if (!this.destroyed && this.actors[1]) {
                this.actors[1].bubbleText = pair[1];
                this.actors[1].bubbleUntil = Date.now() + 2300;
              }
            }, 340);
            this.emitSparks(midX, GROUND_Y - 24, 8, 'heart');
          }
        }
      } else if (this.social.kind === 'chase') {
        const chaseDir = Math.sin(this.social.phase * 1.4) >= 0 ? 1 : -1;
        a0.vx = chaseDir * 56;
        a0.dir = chaseDir;
        const followDir = a0.x >= a1.x ? 1 : -1;
        a1.vx = followDir * 50;
        a1.dir = followDir;
        if (Math.random() < dt * 2.5) {
          this.emitSparks(a0.x - chaseDir * 8, GROUND_Y - 4, 1, 'star');
        }
      }
    }

    // 更新抛接光学能量球物理
    if (this.orb && this.actors.length >= 2) {
      const o = this.orb;
      o.trail.push({ x: o.x, y: o.y });
      if (o.trail.length > 10) o.trail.shift();
      o.vy += 380 * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      const catcher = this.actors[o.targetActorIdx];
      if (catcher && Math.hypot(o.x - catcher.x, o.y - (catcher.y - 16)) <= 22) {
        catcher.vy = -105;
        catcher.happyUntil = now + 1800;
        this.emitSparks(o.x, o.y, 6, 'star');
        if (o.bouncesLeft > 0) {
          const nextIdx = o.targetActorIdx === 0 ? 1 : 0;
          const nextTarget = this.actors[nextIdx];
          const dx = nextTarget.x - catcher.x;
          o.vx = dx / 0.72;
          o.vy = -135;
          o.targetActorIdx = nextIdx;
          o.bouncesLeft--;
          o.color = nextIdx === 0 ? '#a78bfa' : '#34d399';
          catcher.dir = dx >= 0 ? 1 : -1;
          catcher.bubbleText = o.bouncesLeft === 0 ? '漂亮！✦' : '接招~';
          catcher.bubbleUntil = now + 1500;
        } else {
          this.orb = null;
        }
      } else if (o.y > GROUND_Y + 6 || o.x < 4 || o.x > STAGE_W - 4) {
        this.orb = null;
      }
    }

    for (const a of this.actors) {
      a.phase += dt * (working ? 6.4 : sleeping ? 1.4 : 3.5);
      a.blinkTimer -= dt;
      if (a.blinkTimer <= -0.14) {
        a.blinkTimer = 2.2 + Math.random() * 3.6;
      }

      if (a.dragging) continue;

      // 重力与地面弹跳
      if (a.y < GROUND_Y || a.vy < 0) {
        a.vy += 440 * dt;
        a.y += a.vy * dt;
        if (a.y >= GROUND_Y) {
          a.y = GROUND_Y;
          if (Math.abs(a.vy) > 55) a.vy = -a.vy * 0.30;
          else a.vy = 0;
        }
      }

      if (!this.social || this.social.kind === 'toss' || this.social.kind === 'cheer_duo') {
        if (sleeping) {
          a.vx *= Math.pow(0.1, dt);
          if (Math.random() < dt * 0.85) {
            this.sparks.push({
              x: a.x + 8,
              y: a.y - 24,
              vx: 6,
              vy: -14,
              color: this.opts.isDark ? '#93c5fd' : '#6366f1',
              r: 2.2,
              life: 1,
              kind: isNight ? 'bubble' : 'zzz'
            });
          }
        } else if (working) {
          a.vx *= Math.pow(0.1, dt);
          // 工具运行/思考中持续发射轻量动态粒子
          if (this.mood === 'running_tool' && Math.random() < dt * 3.2) {
            this.emitSparks(a.x + a.dir * 8, a.y - 18, 1, 'spark');
          } else if (this.mood === 'thinking' && Math.random() < dt * 1.4) {
            this.emitSparks(a.x, a.y - 28, 1, 'star');
          }
        } else if (this.hovering) {
          a.dir = this.pointerX >= a.x ? 1 : -1;
          a.vx *= Math.pow(0.15, dt);
        } else {
          if (Math.random() < dt * 0.48) {
            const roll = Math.random();
            if (roll < 0.45) {
              a.vx = (Math.random() > 0.5 ? 1 : -1) * (16 + Math.random() * 16);
              a.dir = a.vx >= 0 ? 1 : -1;
            } else {
              a.vx = 0;
            }
          }
        }
      }

      a.x += a.vx * dt;
      if (a.x < 24) {
        a.x = 24;
        a.vx = Math.abs(a.vx);
        a.dir = 1;
      } else if (a.x > STAGE_W - 30) {
        a.x = STAGE_W - 30;
        a.vx = -Math.abs(a.vx);
        a.dir = -1;
      }
    }

    // 双宠轻量刚体防重叠（贴贴态允许更亲密距离 28px，其余保持 38px）
    if (this.actors.length === 2 && !this.actors[0].dragging && !this.actors[1].dragging) {
      const minGap = this.social?.kind === 'boop' ? 28 : 38;
      const dx = this.actors[1].x - this.actors[0].x;
      if (Math.abs(dx) < minGap) {
        const push = (minGap - Math.abs(dx)) * 0.5 * (dx >= 0 ? 1 : -1);
        this.actors[0].x = clamp(this.actors[0].x - push, 24, STAGE_W - 30);
        this.actors[1].x = clamp(this.actors[1].x + push, 24, STAGE_W - 30);
      }
    }

    // 更新全部粒子物理
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      if (sp.kind === 'star' || sp.kind === 'confetti' || sp.kind === 'spark') sp.vy += 85 * dt;
      if (sp.kind === 'sweat') sp.vy += 120 * dt;
      sp.life -= dt * (sp.kind === 'zzz' || sp.kind === 'bubble' ? 0.55 : sp.kind === 'confetti' ? 0.95 : 1.45);
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }
  }

  private render(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);

    const now = Date.now();
    const sleeping = this.isSleeping(now);

    for (const a of this.actors) {
      this.drawActor(ctx, a, now, sleeping);
    }

    // 绘制双宠抛接的光学能量球及流光尾迹
    if (this.orb) {
      const o = this.orb;
      ctx.save();
      for (let i = 0; i < o.trail.length; i++) {
        const t = (i + 1) / o.trail.length;
        ctx.fillStyle = o.color;
        ctx.globalAlpha = t * 0.35;
        ctx.beginPath();
        ctx.arc(o.trail[i].x, o.trail[i].y, 1.5 + t * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(o.x - 1, o.y - 1, 0.5, o.x, o.y, 5.5);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.55, o.color);
      g.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(o.x, o.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 绘制粒子
    for (const sp of this.sparks) {
      ctx.save();
      ctx.globalAlpha = clamp(sp.life, 0, 1);
      ctx.fillStyle = sp.color;
      if (sp.kind === 'zzz') {
        ctx.font = '700 9px -apple-system, sans-serif';
        ctx.fillText('z', sp.x, sp.y);
      } else if (sp.kind === 'bubble') {
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r + 0.8, 0, Math.PI * 2);
        ctx.stroke();
      } else if (sp.kind === 'heart') {
        ctx.font = '700 10px -apple-system, sans-serif';
        ctx.fillText('♥', sp.x - 3, sp.y + 3);
      } else if (sp.kind === 'confetti') {
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.life * 6);
        ctx.fillRect(-sp.r, -sp.r * 0.55, sp.r * 2, sp.r * 1.1);
      } else if (sp.kind === 'sweat') {
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, 1.6, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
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
    const working = this.forceAwakeTaskRunning || isWorkingMood(this.mood) || this.chatLoading;
    const bob = a.dragging
      ? Math.sin(a.phase * 2) * 1.6
      : sleeping
        ? Math.sin(a.phase) * 0.6
        : Math.abs(Math.sin(a.phase)) * (working ? -4.2 : a.vx !== 0 ? -2.8 : -1.3);

    ctx.save();
    ctx.translate(a.x, a.y + bob);
    ctx.scale(a.scale, a.scale);

    // 落地投影
    ctx.fillStyle = this.opts.isDark ? 'rgba(0,0,0,0.36)' : 'rgba(15,23,42,0.14)';
    ctx.beginPath();
    ctx.ellipse(0, 2 - bob * 0.4, 11.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // 细粒度任务态专属光环视觉反馈
    if (working) {
      ctx.save();
      if (this.mood === 'waiting_subagent') {
        // 子代理等待雷达脉冲弧
        const pulse = (a.phase * 0.45) % 1;
        ctx.strokeStyle = `rgba(167, 139, 250, ${(1 - pulse) * 0.85})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, -25, 5 + pulse * 10, Math.PI * 1.18, Math.PI * 1.82);
        ctx.stroke();
      } else if (this.mood === 'running_tool') {
        // 工具执行态：金色高速充能环
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.ellipse(0, -26, 10, 3.2, a.phase * 0.6, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // 思考态 / 通用工作态：天青棱镜环
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.ellipse(0, -26, 9.5, 3, a.phase * 0.4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (this.mood === 'low_quota' || this.mood === 'high_ctx') {
      // 低额度 / 高上下文琥珀色提示灯
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, -28 + Math.sin(a.phase * 2) * 1.5, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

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

    // 清晰高对比情绪与状态气泡
    if (a.bubbleText && now < a.bubbleUntil) {
      ctx.save();
      ctx.font = '600 9.5px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      const tw = ctx.measureText(a.bubbleText).width;
      const bw = Math.min(STAGE_W - 10, tw + 12);
      const bh = 17;
      const bx = clamp(a.x - bw / 2, 4, STAGE_W - bw - 4);
      const by = Math.max(2, a.y - 49);
      ctx.fillStyle = this.opts.isDark ? 'rgba(17, 22, 34, 0.94)' : 'rgba(255, 255, 255, 0.96)';
      ctx.strokeStyle = this.opts.isDark ? 'rgba(125, 211, 252, 0.42)' : 'rgba(15, 23, 42, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 8.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = this.opts.isDark ? '#e2e8f0' : '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(a.bubbleText, bx + bw / 2, by + bh / 2 + 0.5, bw - 8);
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
    const wing = Math.sin(a.phase * 2.2) * 3.2;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.58)';
    ctx.beginPath();
    ctx.moveTo(-10, -13);
    ctx.lineTo(-18, -19 + wing);
    ctx.lineTo(-12, -8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(167, 139, 250, 0.58)';
    ctx.beginPath();
    ctx.moveTo(10, -13);
    ctx.lineTo(18, -19 - wing);
    ctx.lineTo(12, -8);
    ctx.closePath();
    ctx.fill();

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
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    this.drawEyes(ctx, blink, sulk, happy, -11);
  }

  private drawQuantumFox(ctx: CanvasRenderingContext2D, a: PetActor, blink: boolean, sulk: boolean, happy: boolean): void {
    const wag = Math.sin(a.phase * 1.9) * 3.8;
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.ellipse(-10 * a.dir, -7 + wag * 0.4, 7.2, 4.3, -0.4 * a.dir, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(-15.2 * a.dir, -8 + wag * 0.5, 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.roundRect(-9, -15, 18, 14, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-8, -14);
    ctx.lineTo(-10, -23);
    ctx.lineTo(-2, -16);
    ctx.moveTo(8, -14);
    ctx.lineTo(10, -23);
    ctx.lineTo(2, -16);
    ctx.fill();
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.ellipse(0, -6.5, 7, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();

    this.drawEyes(ctx, blink, sulk, happy, -10.5);
  }

  private drawAstroOwl(ctx: CanvasRenderingContext2D, a: PetActor, blink: boolean, sulk: boolean, happy: boolean): void {
    const g = ctx.createLinearGradient(0, -23, 0, -1);
    g.addColorStop(0, '#6366f1');
    g.addColorStop(1, '#312e81');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, -11, 10.5, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-7, -19);
    ctx.lineTo(-10, -24);
    ctx.lineTo(-3, -21);
    ctx.moveTo(7, -19);
    ctx.lineTo(10, -24);
    ctx.lineTo(3, -21);
    ctx.fill();
    ctx.fillStyle = '#e0e7ff';
    ctx.beginPath();
    ctx.ellipse(0, -6.5, 6.2, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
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
    const squish = Math.sin(a.phase * 1.6) * 0.085;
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
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.beginPath();
    ctx.ellipse(-4.5, -14, 2.5, 1.4, -0.5, 0, Math.PI * 2);
    ctx.fill();
    this.drawEyes(ctx, blink, sulk, happy, -9.5);
    ctx.restore();
  }
}
