// 模型按钮长按防误触与弹出防冲突纯状态机
// 负责在零 DOM 依赖下严格管理长按蓄能、松手抑制、多指隔离与元素选择器开启期间防误弹原生菜单。

export interface HoldBoundsRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface ModelHoldGuardConfig {
  /** 单击宽限保护期：在此之前不渲染蓄能视觉，防止普通单击闪烁或误判 */
  visualDelayMs: number;
  /** 中途放弃长按时开始吞掉 click 的门槛，必须大于 visualDelayMs */
  suppressClickMs: number;
  /** 触发元素选择器的总长按时长 */
  triggerMs: number;
  /** 指针位移容差（px） */
  moveTolerancePx: number;
  /** 模型按钮包围盒外扩容差（px），防止移出按钮边界后继续蓄能 */
  boundsMarginPx: number;
  /** 真正松手后的 click 抑制清理窗（ms） */
  suppressWindowMs: number;
  /** 元素选择器弹出后的极短防抖期（ms），防止手抖连点瞬间误关 */
  openDebounceMs: number;
}

export interface HoldPointerDownInput {
  now: number;
  pointerId: number;
  isPrimary: boolean;
  button: number;
  hasModifier: boolean;
  isModelTrigger: boolean;
  isNativeMenuOpen: boolean;
  isModelLabOpen: boolean;
  isInModelLab: boolean;
  isBypassed: boolean;
  isEnabled: boolean;
  isImeComposing: boolean;
  clientX: number;
  clientY: number;
  triggerRect: HoldBoundsRect | null;
}

export type HoldPointerDownDecision =
  | { action: 'passthrough' }
  | { action: 'absorb_while_mlab_open'; closeModelLab: boolean; swallow: true }
  | { action: 'release_native_menu' }
  | { action: 'start_hold'; stopPropagation: true };

export interface HoldMouseDownInput {
  button: number;
  hasModifier: boolean;
  isModelTrigger: boolean;
  isNativeMenuOpen: boolean;
  isModelLabOpen: boolean;
  isBypassed: boolean;
  isEnabled: boolean;
  isImeComposing: boolean;
}

export interface HoldMouseDownDecision {
  stopPropagation: boolean;
  swallow: boolean;
}

export interface HoldPointerMoveInput {
  now: number;
  pointerId: number;
  clientX: number;
  clientY: number;
}

export interface HoldPointerMoveDecision {
  cancelled: boolean;
  armedSuppress: boolean;
}

export interface HoldTickResult {
  active: boolean;
  showVisual: boolean;
  progress: number;
  triggered: boolean;
}

export interface HoldReleaseInput {
  now: number;
  pointerId?: number | null;
  isModelTrigger: boolean;
}

export interface HoldReleaseDecision {
  cancelHold: boolean;
  swallow: boolean;
}

export interface HoldClickInput {
  now: number;
  isModelTrigger: boolean;
  isInModelLab: boolean;
  isModelLabOpen: boolean;
}

export type HoldInterruptKind = 'pointercancel' | 'wheel' | 'keydown' | 'blur' | 'visibilityhidden' | 'contextmenu';

/** 元素选择器已弹出但手指未松开时的防死锁兜底时长（ms） */
const HELD_SAFETY_LOCK_MS = 15_000;
/** pointerup 到紧随其后的合成 mouseup 之间的隔离窗（ms） */
const RELEASE_MOUSEUP_GRACE_MS = 180;
/** 长按触发后松手瞬间，吸收因微移落到父容器上的幽灵 click 的短窗（ms） */
const POST_TRIGGER_GHOST_CLICK_MS = 120;

export class ModelHoldGuard {
  private phase: 'idle' | 'pressing' | 'triggered_held' | 'absorbing_release' = 'idle';
  private activePointerId: number | null = null;
  private downX = 0;
  private downY = 0;
  private startMs = 0;
  private triggerRect: HoldBoundsRect | null = null;
  private visualShown = false;
  private suppressClickUntilMs = 0;
  private suppressMouseUpUntilMs = 0;
  private suppressAnyNonMlabClickUntilMs = 0;
  private heldSafetyDeadlineMs = 0;
  private mlabOpenedAtMs = -1;

  constructor(private readonly cfg: ModelHoldGuardConfig) {}

  private expireStaleLock(now?: number): void {
    if (typeof now !== 'number') return;
    if (
      (this.phase === 'triggered_held' || this.phase === 'absorbing_release') &&
      this.heldSafetyDeadlineMs > 0 &&
      now > this.heldSafetyDeadlineMs
    ) {
      this.resetAll();
    }
  }

  public isPressing(): boolean {
    return this.phase === 'pressing';
  }

  public isTriggeredHeld(now?: number): boolean {
    this.expireStaleLock(now);
    return this.phase === 'triggered_held';
  }

  public hasVisualShown(): boolean {
    return this.visualShown;
  }

  /** 记录元素选择器打开时刻（支持经非长按入口打开时同步防抖） */
  public markModelLabOpened(now: number): void {
    this.mlabOpenedAtMs = now;
  }

  public resetAll(): void {
    this.phase = 'idle';
    this.activePointerId = null;
    this.triggerRect = null;
    this.visualShown = false;
    this.suppressClickUntilMs = 0;
    this.suppressMouseUpUntilMs = 0;
    this.suppressAnyNonMlabClickUntilMs = 0;
    this.heldSafetyDeadlineMs = 0;
  }

  private clearSuppressWindows(): void {
    this.suppressClickUntilMs = 0;
    this.suppressMouseUpUntilMs = 0;
    this.suppressAnyNonMlabClickUntilMs = 0;
    this.heldSafetyDeadlineMs = 0;
  }

  public onMouseDown(input: HoldMouseDownInput): HoldMouseDownDecision {
    if (!input.isEnabled || input.isBypassed) {
      return { stopPropagation: false, swallow: false };
    }
    if (input.button !== 0 || input.hasModifier || !input.isModelTrigger) {
      return { stopPropagation: false, swallow: false };
    }
    // 元素选择器打开期间或刚吸收过同一手势释放期，彻底吸收模型按钮上的 mousedown
    if (input.isModelLabOpen || this.phase === 'triggered_held' || this.phase === 'absorbing_release') {
      return { stopPropagation: true, swallow: true };
    }
    if (input.isNativeMenuOpen || input.isImeComposing) {
      return { stopPropagation: false, swallow: false };
    }
    return { stopPropagation: true, swallow: false };
  }

  public onPointerDown(input: HoldPointerDownInput): HoldPointerDownDecision {
    this.expireStaleLock(input.now);
    if (!input.isEnabled || input.isBypassed) {
      return { action: 'passthrough' };
    }

    // 元素选择器已打开且点击落在模型按钮上：吸收本次整条点击链，绝不顺手弹出原生模型框
    if (input.isModelLabOpen && !input.isInModelLab && input.isModelTrigger) {
      if (input.button !== 0 || input.hasModifier || !input.isPrimary) {
        return { action: 'passthrough' };
      }
      // 进入显式吸收释放态：无论用户在按钮内还是移出按钮外松手，都能在松手瞬间精准收紧保护窗并吞掉 click
      this.phase = 'absorbing_release';
      this.activePointerId = input.pointerId;
      this.triggerRect = null;
      this.visualShown = false;
      this.heldSafetyDeadlineMs = input.now + HELD_SAFETY_LOCK_MS;
      this.suppressMouseUpUntilMs = input.now + HELD_SAFETY_LOCK_MS;
      this.suppressClickUntilMs = input.now + HELD_SAFETY_LOCK_MS;
      const withinDebounce = this.mlabOpenedAtMs >= 0 && input.now - this.mlabOpenedAtMs < this.cfg.openDebounceMs;
      return {
        action: 'absorb_while_mlab_open',
        closeModelLab: !withinDebounce,
        swallow: true
      };
    }

    if (!input.isModelTrigger || input.button !== 0 || input.hasModifier || !input.isPrimary) {
      // 用户在页面其他位置开启了全新的主指针按压，说明旧长按手势的 pointerup 已经丢失，必须立刻复位防死锁
      if (input.isPrimary && !input.isModelTrigger) {
        if (this.phase === 'triggered_held' || this.phase === 'absorbing_release') {
          this.resetAll();
        } else if (this.phase === 'idle') {
          this.suppressMouseUpUntilMs = 0;
          this.suppressAnyNonMlabClickUntilMs = 0;
        }
      }
      return { action: 'passthrough' };
    }

    // 输入法拼字期间不启动长按，防止误触
    if (input.isImeComposing) {
      return { action: 'passthrough' };
    }

    // 原生模型菜单已展开时，本次点击意在收起菜单，直接放行
    if (input.isNativeMenuOpen) {
      this.resetAll();
      return { action: 'release_native_menu' };
    }

    // 开启全新一次蓄能按压，同时清掉旧手势残留的抑制窗口
    this.clearSuppressWindows();
    this.phase = 'pressing';
    this.activePointerId = input.pointerId;
    this.downX = input.clientX;
    this.downY = input.clientY;
    this.startMs = input.now;
    this.triggerRect = input.triggerRect;
    this.visualShown = false;

    return { action: 'start_hold', stopPropagation: true };
  }

  public onPointerMove(input: HoldPointerMoveInput): HoldPointerMoveDecision {
    if (this.phase !== 'pressing') {
      return { cancelled: false, armedSuppress: false };
    }
    // 忽略非主触发指针的移动，防触控板多指误碰中断蓄能
    if (this.activePointerId !== null && input.pointerId !== this.activePointerId) {
      return { cancelled: false, armedSuppress: false };
    }

    const dist = Math.hypot(input.clientX - this.downX, input.clientY - this.downY);
    const r = this.triggerRect;
    const m = this.cfg.boundsMarginPx;
    const outOfBounds =
      r !== null &&
      (input.clientX < r.left - m ||
        input.clientX > r.right + m ||
        input.clientY < r.top - m ||
        input.clientY > r.bottom + m);

    if (dist <= this.cfg.moveTolerancePx && !outOfBounds) {
      return { cancelled: false, armedSuppress: false };
    }

    const elapsed = input.now - this.startMs;
    const shouldSuppress = this.visualShown && elapsed >= this.cfg.suppressClickMs;
    this.phase = 'idle';
    this.activePointerId = null;
    this.triggerRect = null;
    this.visualShown = false;
    if (shouldSuppress) {
      this.suppressMouseUpUntilMs = input.now + RELEASE_MOUSEUP_GRACE_MS;
      this.suppressClickUntilMs = input.now + this.cfg.suppressWindowMs;
    }
    return { cancelled: true, armedSuppress: shouldSuppress };
  }

  public onTick(now: number): HoldTickResult {
    if (this.phase !== 'pressing') {
      return { active: false, showVisual: false, progress: 0, triggered: false };
    }
    const elapsed = now - this.startMs;
    if (elapsed >= this.cfg.visualDelayMs) {
      this.visualShown = true;
    }
    const denom = Math.max(1, this.cfg.triggerMs - this.cfg.visualDelayMs);
    const progress = Math.min(1, Math.max(0, (elapsed - this.cfg.visualDelayMs) / denom));
    if (elapsed >= this.cfg.triggerMs) {
      this.markTriggered(now);
      return { active: false, showVisual: true, progress: 1, triggered: true };
    }
    return { active: true, showVisual: this.visualShown, progress, triggered: false };
  }

  /** 定时器提前到期时与 rAF 共享同一幂等触发入口 */
  public triggerIfPressing(now: number): boolean {
    if (this.phase !== 'pressing') return false;
    this.markTriggered(now);
    return true;
  }

  private markTriggered(now: number): void {
    // 进入 triggered_held 锁态：在安全超时上限内稳定拦截松手后的 click/mouseup，超期自动复位防死锁
    this.phase = 'triggered_held';
    this.visualShown = true;
    this.triggerRect = null;
    this.mlabOpenedAtMs = now;
    this.heldSafetyDeadlineMs = now + HELD_SAFETY_LOCK_MS;
    this.suppressMouseUpUntilMs = now + HELD_SAFETY_LOCK_MS;
    this.suppressClickUntilMs = now + HELD_SAFETY_LOCK_MS;
  }

  public onPointerUp(input: HoldReleaseInput): HoldReleaseDecision {
    this.expireStaleLock(input.now);
    if (this.phase === 'triggered_held' || this.phase === 'absorbing_release') {
      if (this.activePointerId !== null && typeof input.pointerId === 'number' && input.pointerId !== this.activePointerId) {
        return { cancelHold: false, swallow: false };
      }
      const wasTriggered = this.phase === 'triggered_held';
      // 真正松手后才开始倒计时收尾，完整吞掉随后的 mouseup 和 click
      this.phase = 'idle';
      this.activePointerId = null;
      this.visualShown = false;
      this.heldSafetyDeadlineMs = 0;
      this.suppressMouseUpUntilMs = input.now + RELEASE_MOUSEUP_GRACE_MS;
      this.suppressClickUntilMs = input.now + this.cfg.suppressWindowMs;
      if (wasTriggered) {
        this.suppressAnyNonMlabClickUntilMs = input.now + POST_TRIGGER_GHOST_CLICK_MS;
      }
      return { cancelHold: false, swallow: true };
    }

    if (this.phase === 'pressing') {
      if (this.activePointerId !== null && typeof input.pointerId === 'number' && input.pointerId !== this.activePointerId) {
        return { cancelHold: false, swallow: false };
      }
      const elapsed = input.now - this.startMs;
      const enteredIntentionalHold = this.visualShown && elapsed >= this.cfg.suppressClickMs;
      this.phase = 'idle';
      this.activePointerId = null;
      this.triggerRect = null;
      this.visualShown = false;
      if (enteredIntentionalHold) {
        this.suppressMouseUpUntilMs = input.now + RELEASE_MOUSEUP_GRACE_MS;
        this.suppressClickUntilMs = input.now + this.cfg.suppressWindowMs;
        return { cancelHold: true, swallow: true };
      }
      return { cancelHold: true, swallow: false };
    }

    return { cancelHold: false, swallow: false };
  }

  public onMouseUp(input: HoldReleaseInput): HoldReleaseDecision {
    this.expireStaleLock(input.now);
    if (this.phase === 'triggered_held' || this.phase === 'absorbing_release') {
      const wasTriggered = this.phase === 'triggered_held';
      this.phase = 'idle';
      this.activePointerId = null;
      this.visualShown = false;
      this.heldSafetyDeadlineMs = 0;
      this.suppressMouseUpUntilMs = 0;
      this.suppressClickUntilMs = input.now + this.cfg.suppressWindowMs;
      if (wasTriggered) {
        this.suppressAnyNonMlabClickUntilMs = input.now + POST_TRIGGER_GHOST_CLICK_MS;
      }
      return { cancelHold: false, swallow: true };
    }

    if (this.phase === 'pressing') {
      const res = this.onPointerUp(input);
      if (res.swallow) {
        this.suppressMouseUpUntilMs = 0;
      }
      return res;
    }

    if (input.now <= this.suppressMouseUpUntilMs) {
      // 消耗紧随 pointerup 的 mouseup，保留 suppressClickUntilMs 用于拦截紧随其后的 click
      this.suppressMouseUpUntilMs = 0;
      if (input.isModelTrigger && this.suppressClickUntilMs > input.now + this.cfg.suppressWindowMs) {
        this.suppressClickUntilMs = input.now + this.cfg.suppressWindowMs;
      }
      return { cancelHold: false, swallow: true };
    }

    return { cancelHold: false, swallow: false };
  }

  public onClick(input: HoldClickInput): { swallow: boolean } {
    this.expireStaleLock(input.now);
    // 元素选择器内部所有点击永远无条件放行
    if (input.isInModelLab) {
      return { swallow: false };
    }
    if (this.phase === 'triggered_held' || this.phase === 'absorbing_release') {
      return { swallow: true };
    }
    // 只要元素选择器已弹出，模型按钮上的 click 绝不允许穿透弹出原生模型选择弹框
    if (input.isModelLabOpen && input.isModelTrigger) {
      return { swallow: true };
    }
    if (input.isModelTrigger && input.now <= this.suppressClickUntilMs) {
      return { swallow: true };
    }
    if (input.now <= this.suppressAnyNonMlabClickUntilMs) {
      return { swallow: true };
    }
    return { swallow: false };
  }

  public onInterrupt(kind: HoldInterruptKind, now: number): { cancelHold: boolean } {
    if (this.phase === 'pressing') {
      const elapsed = now - this.startMs;
      const shouldSuppress =
        (kind === 'pointercancel' || kind === 'wheel') &&
        this.visualShown &&
        elapsed >= this.cfg.suppressClickMs;
      this.phase = 'idle';
      this.activePointerId = null;
      this.triggerRect = null;
      this.visualShown = false;
      if (shouldSuppress) {
        this.suppressMouseUpUntilMs = now + RELEASE_MOUSEUP_GRACE_MS;
        this.suppressClickUntilMs = now + this.cfg.suppressWindowMs;
      }
      return { cancelHold: true };
    }

    if (
      (this.phase === 'triggered_held' || this.phase === 'absorbing_release') &&
      (kind === 'pointercancel' || kind === 'blur' || kind === 'visibilityhidden')
    ) {
      const wasTriggered = this.phase === 'triggered_held';
      this.phase = 'idle';
      this.activePointerId = null;
      this.visualShown = false;
      this.heldSafetyDeadlineMs = 0;
      this.suppressMouseUpUntilMs = now + RELEASE_MOUSEUP_GRACE_MS;
      this.suppressClickUntilMs = now + this.cfg.suppressWindowMs;
      if (wasTriggered) {
        this.suppressAnyNonMlabClickUntilMs = now + POST_TRIGGER_GHOST_CLICK_MS;
      }
    }
    return { cancelHold: false };
  }
}
