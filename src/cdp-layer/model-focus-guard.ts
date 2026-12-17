// 切换模型后的焦点释放与防误触守卫
// 解决切换模型（原生下拉菜单、思考等级条、Model Lab 元素选择器）后焦点仍滞留在模型按钮上，
// 导致用户继续敲键盘（Space/Enter/方向键/打字）误触发再次打开或切换模型的问题。
// 严格保留用户主动按 Tab 键盘导航至模型按钮的无障碍可达性，且绝不抢占其他输入框或模态弹窗焦点。

import type { PrismDomBus } from './dom-bus.js';

export interface ModelTriggerKeydownDecisionInput {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  isTriggerFocused: boolean;
  isMenuOpen: boolean;
  isModelLabOpen: boolean;
  isWithinReleaseWindow: boolean;
  isRecentTabNav: boolean;
  wasMouseOrSwitchFocus: boolean;
}

export type ModelTriggerKeydownDecision =
  | 'passthrough'
  | 'block_and_focus_composer'
  | 'focus_composer_only';

export interface FocusTransferDecisionInput {
  activeIsModelTrigger: boolean;
  activeIsBodyOrNull: boolean;
  hasBlockingModalOrOverlay: boolean;
  isMenuOpen: boolean;
  isModelLabOpen: boolean;
  isRecentTabNav: boolean;
}

export interface FocusTransferDecision {
  shouldBlurTrigger: boolean;
  shouldFocusComposer: boolean;
}

export interface ModelSwitchFocusGuardOptions {
  domBus?: PrismDomBus | null;
  findModelTrigger: () => HTMLElement | null;
  findVisibleNativeModelMenu: () => HTMLElement | null;
  isNativeModelMenuOpen: (trigger: HTMLElement | null) => boolean;
  isModelLabOpen: () => boolean;
  getComposerEditor: () => HTMLElement | null;
  isEffortBarElement?: (el: Element | null) => boolean;
}

const TRIGGER_ACTIVATE_KEYS = new Set([
  'Enter',
  ' ',
  'Spacebar',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight'
]);

const RELEASE_WINDOW_MS = 780;
const TAB_NAV_GRACE_MS = 180;
const RELEASE_SWEEP_DELAYS_MS = [0, 32, 96, 180, 320] as const;

/** 判断模型按钮滞留焦点时对键盘事件的拦截与转发策略（纯函数，便于单测）。 */
export function shouldBlockModelTriggerKeydown(
  input: ModelTriggerKeydownDecisionInput
): ModelTriggerKeydownDecision {
  if (!input.isTriggerFocused || input.isMenuOpen || input.isModelLabOpen) {
    return 'passthrough';
  }
  if (input.metaKey || input.ctrlKey || input.altKey) {
    return 'passthrough';
  }
  if (input.key === 'Tab' || input.key === 'Escape' || input.key === 'Shift') {
    return 'passthrough';
  }
  if (input.isRecentTabNav) {
    return 'passthrough';
  }
  if (!input.isWithinReleaseWindow && !input.wasMouseOrSwitchFocus) {
    return 'passthrough';
  }
  if (TRIGGER_ACTIVATE_KEYS.has(input.key)) {
    return 'block_and_focus_composer';
  }
  if (input.key.length === 1) {
    return 'focus_composer_only';
  }
  return 'passthrough';
}

/** 判断在释放保护窗内是否应模糊模型按钮并把焦点安全归还主输入框。 */
export function shouldTransferFocusToComposer(
  input: FocusTransferDecisionInput
): FocusTransferDecision {
  if (input.isMenuOpen || input.isModelLabOpen || input.isRecentTabNav) {
    return { shouldBlurTrigger: false, shouldFocusComposer: false };
  }
  if (input.activeIsModelTrigger) {
    return {
      shouldBlurTrigger: true,
      shouldFocusComposer: !input.hasBlockingModalOrOverlay
    };
  }
  if (input.activeIsBodyOrNull) {
    return {
      shouldBlurTrigger: false,
      shouldFocusComposer: !input.hasBlockingModalOrOverlay
    };
  }
  return { shouldBlurTrigger: false, shouldFocusComposer: false };
}

function readNormalizedTriggerLabel(trigger: HTMLElement | null): string {
  if (!trigger || !trigger.isConnected) return '';
  return (trigger.textContent || '').replace(/\s+/g, ' ').trim();
}

function isBlockingModalVisible(): boolean {
  if (typeof document === 'undefined') return false;
  const dialogs = document.querySelectorAll<HTMLElement>(
    'dialog[open], [role="dialog"][aria-modal="true"], #agy-prism-l2-rename-dialog, #agy-prism-l2-quick-switcher, #agy-prism-l2-quick-look'
  );
  for (let i = 0; i < dialogs.length; i += 1) {
    const el = dialogs[i];
    if (!el.isConnected || el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true') continue;
    const r = el.getBoundingClientRect?.();
    if (!r || (r.width > 0 && r.height > 0)) return true;
  }
  return false;
}

function isTargetOnModelTrigger(trigger: HTMLElement | null, el: Element | null): boolean {
  if (!trigger || !el) return false;
  if (el === trigger) return true;
  if (!trigger.contains(el)) return false;
  // 若焦点或点击落在模型触发器内部嵌套的子按钮（如配额刷新/配置小图标）上，不视作点击模型选择器本身
  const nestedBtn = el.closest?.('button, [role="button"]');
  if (nestedBtn && nestedBtn !== trigger && trigger.contains(nestedBtn)) return false;
  return true;
}

const TRIGGER_INTERACTION_WINDOW_MS = 2500;

/**
 * 切换模型后的焦点释放守卫控制器：覆盖原生模型下拉菜单、内嵌思考等级条与 Model Lab 全部切模路径。
 * @author wangrong
 */
export class ModelSwitchFocusGuard {
  private lastTriggerLabel = '';
  private wasMenuOpen = false;
  private pendingMenuSelection = false;
  private pendingSwitchWhileMenuOpen = false;
  private nonTabTriggerFocus = false;
  private lastTabKeyAtMs = -1;
  private lastTriggerInteractionAtMs = -1;
  private releaseWindowUntilMs = 0;
  private domBusRaf: number | null = null;
  private domBusQueued = false;
  private readonly sweepTimers = new Set<ReturnType<typeof setTimeout>>();
  private unsubDomBus: (() => void) | null = null;
  private readonly disposers: Array<() => void> = [];
  private disposed = false;

  constructor(private readonly opts: ModelSwitchFocusGuardOptions) {}

  public start(): void {
    if (this.disposed || typeof document === 'undefined' || typeof window === 'undefined') return;

    const initialTrigger = this.opts.findModelTrigger();
    this.lastTriggerLabel = readNormalizedTriggerLabel(initialTrigger);
    this.wasMenuOpen = this.opts.isNativeModelMenuOpen(initialTrigger);

    const onKeyDown = (ev: Event) => {
      if (this.disposed) return;
      const ke = ev as KeyboardEvent;
      const now = performance.now();
      if (ke.key === 'Tab') {
        this.lastTabKeyAtMs = now;
        this.nonTabTriggerFocus = false;
        this.cancelReleaseSweeps();
        return;
      }

      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      // 常规打字热路径快速放行：当前无待释放窗口、菜单未展开且焦点位于编辑器/body 时，零 DOM 查询直接返回
      if (
        !this.wasMenuOpen &&
        !this.pendingMenuSelection &&
        !this.pendingSwitchWhileMenuOpen &&
        !this.nonTabTriggerFocus &&
        now > this.releaseWindowUntilMs &&
        (!active ||
          active === document.body ||
          active === document.documentElement ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'INPUT' ||
          active.getAttribute?.('contenteditable') === 'true' ||
          active.hasAttribute?.('data-lexical-editor') ||
          Boolean(active.closest?.('[data-lexical-editor], [contenteditable="true"]')))
      ) {
        return;
      }

      const trigger = this.opts.findModelTrigger();
      const menuOpen = this.opts.isNativeModelMenuOpen(trigger);
      const modelLabOpen = this.opts.isModelLabOpen();

      // 在原生模型菜单内通过键盘回车/空格选定模型项时，记录待关闭后的焦点归还
      if (menuOpen && (ke.key === 'Enter' || ke.key === ' ' || ke.key === 'Spacebar')) {
        const menuEl = this.opts.findVisibleNativeModelMenu();
        const targetEl = ke.target instanceof Element ? ke.target : null;
        if (menuEl && (!targetEl || menuEl.contains(targetEl)) && !this.opts.isEffortBarElement?.(targetEl)) {
          this.pendingMenuSelection = true;
          this.nonTabTriggerFocus = true;
          this.lastTriggerInteractionAtMs = now;
        }
        return;
      }

      const isTriggerFocused = isTargetOnModelTrigger(trigger, active);
      const decision = shouldBlockModelTriggerKeydown({
        key: ke.key,
        metaKey: ke.metaKey,
        ctrlKey: ke.ctrlKey,
        altKey: ke.altKey,
        isTriggerFocused,
        isMenuOpen: menuOpen,
        isModelLabOpen: modelLabOpen,
        isWithinReleaseWindow: now <= this.releaseWindowUntilMs,
        isRecentTabNav: this.isRecentTabNav(now),
        wasMouseOrSwitchFocus: this.nonTabTriggerFocus
      });

      if (decision === 'block_and_focus_composer') {
        ke.preventDefault();
        ke.stopImmediatePropagation();
        this.nonTabTriggerFocus = false;
        this.releaseFocusToComposer(true);
      } else if (decision === 'focus_composer_only') {
        this.nonTabTriggerFocus = false;
        this.releaseFocusToComposer(true);
      }
    };

    const onPointerDown = (ev: Event) => {
      if (this.disposed) return;
      const targetEl = ev.target instanceof Element ? ev.target : null;
      const trigger = this.opts.findModelTrigger();
      if (isTargetOnModelTrigger(trigger, targetEl)) {
        this.nonTabTriggerFocus = true;
        this.lastTriggerInteractionAtMs = performance.now();
        return;
      }
      const menuEl = this.opts.findVisibleNativeModelMenu();
      if (menuEl && targetEl && menuEl.contains(targetEl)) {
        if (!this.opts.isEffortBarElement?.(targetEl)) {
          const item = targetEl.closest('[role="menuitem"], [role="menuitemradio"], [role="option"], button');
          if (item) {
            this.pendingMenuSelection = true;
            this.nonTabTriggerFocus = true;
            this.lastTriggerInteractionAtMs = performance.now();
          }
        }
        return;
      }
      // 用户主动点击了页面其他可聚焦控件，尊重其新焦点目标，停止本次自动归还
      if (targetEl?.closest('input, textarea, select, [contenteditable="true"], [data-lexical-editor], button, a, [role="button"]')) {
        this.cancelReleaseSweeps();
        this.nonTabTriggerFocus = false;
      }
    };

    const onFocusIn = (ev: Event) => {
      if (this.disposed) return;
      const now = performance.now();
      if (now > this.releaseWindowUntilMs || this.isRecentTabNav(now)) return;
      const trigger = this.opts.findModelTrigger();
      if (!trigger) return;
      const target = ev.target instanceof Element ? ev.target : null;
      if (!isTargetOnModelTrigger(trigger, target)) return;
      if (this.opts.isNativeModelMenuOpen(trigger) || this.opts.isModelLabOpen()) return;
      // 宿主 Popover/Menu 退场动画完成后若异步将焦点拉回模型按钮，立即平稳转交给主输入框
      this.releaseFocusToComposer(false);
    };

    const add = (target: EventTarget, type: string, fn: EventListener) => {
      target.addEventListener(type, fn, true);
      this.disposers.push(() => target.removeEventListener(type, fn, true));
    };

    add(window, 'keydown', onKeyDown);
    add(window, 'pointerdown', onPointerDown);
    add(document, 'focusin', onFocusIn);

    if (this.opts.domBus) {
      this.unsubDomBus = this.opts.domBus.subscribe(() => {
        if (this.disposed) return;
        const now = performance.now();
        const recentlyInteracted =
          this.lastTriggerInteractionAtMs >= 0 && now - this.lastTriggerInteractionAtMs <= TRIGGER_INTERACTION_WINDOW_MS;
        if (
          !this.wasMenuOpen &&
          !this.pendingMenuSelection &&
          !this.pendingSwitchWhileMenuOpen &&
          !this.nonTabTriggerFocus &&
          !recentlyInteracted &&
          now > this.releaseWindowUntilMs
        ) {
          return;
        }
        this.scheduleObserveTransitions();
      });
    }
  }

  private scheduleObserveTransitions(): void {
    if (this.disposed || this.domBusQueued) return;
    this.domBusQueued = true;
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      this.domBusRaf = window.requestAnimationFrame(() => {
        this.domBusRaf = null;
        this.domBusQueued = false;
        if (!this.disposed) this.observeHostModelTransitions();
      });
    } else {
      queueMicrotask(() => {
        this.domBusQueued = false;
        if (!this.disposed) this.observeHostModelTransitions();
      });
    }
  }

  /** 由插件内部模型切换路径（Model Lab、思考条、默认模型等）显式通知。 */
  public notifyModelSwitched(options?: { menuStillOpen?: boolean }): void {
    if (this.disposed) return;
    this.nonTabTriggerFocus = true;
    this.lastTriggerInteractionAtMs = performance.now();
    const trigger = this.opts.findModelTrigger();
    const label = readNormalizedTriggerLabel(trigger);
    if (label) this.lastTriggerLabel = label;
    if (options?.menuStillOpen) {
      this.pendingSwitchWhileMenuOpen = true;
      return;
    }
    this.pendingSwitchWhileMenuOpen = false;
    this.pendingMenuSelection = false;
    this.armReleaseWindow();
  }

  /** Model Lab 关闭时若之前进行过模型切换，则立即确保焦点不在模型按钮上并回到主输入框。 */
  public notifyModelLabClosed(switched: boolean): void {
    if (this.disposed) return;
    if (switched) {
      this.nonTabTriggerFocus = true;
      this.lastTriggerInteractionAtMs = performance.now();
      this.armReleaseWindow();
      return;
    }
    const trigger = this.opts.findModelTrigger();
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (isTargetOnModelTrigger(trigger, active)) {
      this.releaseFocusToComposer(false);
    }
  }

  public observeHostModelTransitions(): void {
    if (this.disposed) return;
    const now = performance.now();
    const trigger = this.opts.findModelTrigger();
    const menuOpen = this.opts.isNativeModelMenuOpen(trigger);
    const nextLabel = readNormalizedTriggerLabel(trigger);
    const labelChanged = Boolean(nextLabel && this.lastTriggerLabel && nextLabel !== this.lastTriggerLabel);
    if (nextLabel) {
      this.lastTriggerLabel = nextLabel;
    }

    const menuJustClosed = this.wasMenuOpen && !menuOpen;
    this.wasMenuOpen = menuOpen;

    if (menuOpen) return;

    if (
      menuJustClosed &&
      (this.pendingMenuSelection || this.pendingSwitchWhileMenuOpen || labelChanged || this.nonTabTriggerFocus)
    ) {
      this.pendingMenuSelection = false;
      this.pendingSwitchWhileMenuOpen = false;
      this.armReleaseWindow();
      return;
    }

    // 仅在近期确实与模型选择器/菜单产生交互时才将文案变化视作切模（避免切换历史对话时模型名变化误夺焦点）
    const hasRecentModelIntent =
      this.pendingMenuSelection ||
      this.pendingSwitchWhileMenuOpen ||
      this.nonTabTriggerFocus ||
      (this.lastTriggerInteractionAtMs >= 0 && now - this.lastTriggerInteractionAtMs <= TRIGGER_INTERACTION_WINDOW_MS);
    if (labelChanged && hasRecentModelIntent && !this.opts.isModelLabOpen()) {
      this.pendingMenuSelection = false;
      this.pendingSwitchWhileMenuOpen = false;
      this.nonTabTriggerFocus = true;
      this.armReleaseWindow();
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cancelReleaseSweeps();
    if (this.domBusRaf !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(this.domBusRaf);
      this.domBusRaf = null;
    }
    this.domBusQueued = false;
    this.unsubDomBus?.();
    this.unsubDomBus = null;
    while (this.disposers.length > 0) {
      try {
        this.disposers.pop()?.();
      } catch {
        // 忽略清理异常
      }
    }
  }

  private isRecentTabNav(now: number): boolean {
    return this.lastTabKeyAtMs >= 0 && now - this.lastTabKeyAtMs <= TAB_NAV_GRACE_MS;
  }

  private cancelReleaseSweeps(): void {
    this.releaseWindowUntilMs = 0;
    for (const timer of this.sweepTimers) {
      clearTimeout(timer);
    }
    this.sweepTimers.clear();
  }

  private armReleaseWindow(): void {
    this.cancelReleaseSweeps();
    this.releaseWindowUntilMs = performance.now() + RELEASE_WINDOW_MS;
    for (const delay of RELEASE_SWEEP_DELAYS_MS) {
      const timer = setTimeout(() => {
        this.sweepTimers.delete(timer);
        if (this.disposed) return;
        this.releaseFocusToComposer(false);
      }, delay);
      this.sweepTimers.add(timer);
    }
  }

  private releaseFocusToComposer(forceFocusComposer: boolean): void {
    if (this.disposed || typeof document === 'undefined') return;
    const now = performance.now();
    const trigger = this.opts.findModelTrigger();
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const activeIsModelTrigger = isTargetOnModelTrigger(trigger, active);
    const activeIsBodyOrNull = !active || active === document.body || active === document.documentElement;
    const hasBlockingModal = isBlockingModalVisible();
    const decision = shouldTransferFocusToComposer({
      activeIsModelTrigger,
      activeIsBodyOrNull,
      hasBlockingModalOrOverlay: hasBlockingModal,
      isMenuOpen: this.opts.isNativeModelMenuOpen(trigger),
      isModelLabOpen: this.opts.isModelLabOpen(),
      isRecentTabNav: !forceFocusComposer && this.isRecentTabNav(now)
    });

    if (decision.shouldBlurTrigger && active) {
      try {
        active.blur();
      } catch {
        // 忽略受限焦点异常
      }
      if (trigger && trigger !== active) {
        try {
          trigger.blur();
        } catch {
          // 忽略
        }
      }
      this.nonTabTriggerFocus = false;
    }

    if ((decision.shouldFocusComposer || forceFocusComposer) && !hasBlockingModal) {
      const editor = this.opts.getComposerEditor();
      if (editor && editor.isConnected) {
        const rect = editor.getBoundingClientRect?.();
        if (!rect || (rect.width > 0 && rect.height > 0)) {
          try {
            editor.focus({ preventScroll: true });
          } catch {
            try {
              editor.focus();
            } catch {
              // 忽略受限焦点异常
            }
          }
          this.nonTabTriggerFocus = false;
        }
      }
    }
  }
}
