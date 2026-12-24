import type { PrismAccentPreset, PrismMotionLevel, PrismThemeMode } from '../shared/types.js';
import { cdpT } from '../i18n/cdp-i18n.js';
import { buildHostSelector } from './host-selectors.js';
import { resolveLayer2SurfacePalette } from './prism-fx.js';
import { ImeCompositionGuard } from './ux-polish.js';
import { opaqueColor, resolveHostDark } from './l2-utils.js';

export const DOM_TURBO_STYLE_ID = 'agy-prism-l2-dom-turbo-style';
export const DOM_TURBO_JUMP_HOST_ID = 'agy-prism-l2-scroll-jump';
export const DOM_TURBO_TURN_ATTR = 'data-agy-prism-turbo-turn';
export const DOM_TURBO_FOLD_ATTR = 'data-agy-prism-turbo-folded';
export const DOM_TURBO_PRESERVE_RECENT_TURNS = 6;
export const DOM_TURBO_COOLDOWN_MS = 1200;
export const DOM_TURBO_SYNC_DEBOUNCE_MS = 120;
export const LOW_SPEC_ATTR = 'data-agy-prism-low-spec';

export interface JumpButtonRect {
  top: number;
  bottom: number;
  right: number;
  width: number;
  height: number;
}
export interface JumpPositionInput {
  viewportWidth: number;
  viewportHeight: number;
  scrollerRect?: JumpButtonRect | null;
  obstacleRects: JumpButtonRect[];
  gapPx?: number;
  minMarginPx?: number;
}

/** 按障碍物上沿避让，极小视口优先保证按钮不越过顶部。 */
export function computeJumpButtonPosition({ viewportWidth, viewportHeight, scrollerRect, obstacleRects,
  gapPx = 12, minMarginPx = 12 }: JumpPositionInput): { right: number; bottom: number } {
  const right = Math.max(minMarginPx, viewportWidth - Math.min(viewportWidth, scrollerRect?.right ?? viewportWidth) + minMarginPx);
  let bottom = Math.max(minMarginPx, viewportHeight - Math.min(viewportHeight, scrollerRect?.bottom ?? viewportHeight) + minMarginPx);
  for (const rect of obstacleRects) {
    if (rect.width > 0 && rect.height > 0 && rect.top < viewportHeight && rect.bottom > 0) {
      bottom = Math.max(bottom, viewportHeight - rect.top + gapPx);
    }
  }
  return { right, bottom: Math.min(Math.max(minMarginPx, viewportHeight - 48), Math.max(minMarginPx, bottom)) };
}

export interface ScrollAnchorOptions {
  lockThresholdPx?: number;
  unlockThresholdPx?: number;
  restoreTolerancePx?: number;
  enabled?: boolean;
}
export interface ScrollMetrics {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  isUserIntent: boolean;
}
export interface ScrollAnchorResult {
  action: 'none' | 'locked' | 'unlocked' | 'restore';
  restoreScrollTop?: number;
}
export interface ScrollLockState {
  enabled: boolean;
  locked: boolean;
  anchorScrollTop: number | null;
  anchorScrollHeight: number | null;
  suppressedJumpCount: number;
}
export interface DomTurboOptions extends ScrollAnchorOptions {
  domTurboEnabled?: boolean;
  lowSpecNoBlurMode?: boolean;
  antiScrollJumpEnabled?: boolean;
  document?: Document;
  findTurnElements?: () => Iterable<HTMLElement>;
  findScrollContainer?: () => HTMLElement | null;
  resolveBg?: () => string;
  isDark?: boolean | (() => boolean);
  getThemeMode?: () => PrismThemeMode;
  accentPreset?: PrismAccentPreset;
  getAccentPreset?: () => PrismAccentPreset | undefined;
  themeMode?: PrismThemeMode;
  motionLevel?: PrismMotionLevel;
  onLockStateChange?: (state: ScrollLockState) => void;
}

export function buildDomTurboCss(opts: { domTurboEnabled: boolean; lowSpecNoBlurMode: boolean }): string {
  return [opts.domTurboEnabled ? `
[data-agy-prism-turbo-turn="1"] { content-visibility: auto; contain-intrinsic-size: auto 240px; contain: layout style; }
[data-agy-prism-turbo-folded="1"] { max-height: 44px !important; overflow: hidden !important; opacity: 0.88; }` : '',
  opts.lowSpecNoBlurMode ? `
html[data-agy-prism-low-spec="1"] * {
  backdrop-filter: none !important; -webkit-backdrop-filter: none !important;
  animation-duration: 0.001ms !important; transition-duration: 0.001ms !important;
}` : ''].filter(Boolean).join('\n');
}

/** 阅读锚点只接受用户意图更新，流式重绘不能覆盖阅读位置。@author wangrong */
export class ScrollAnchorGuard {
  private state: ScrollLockState;
  private previousTop: number | null = null;
  private readonly lockThreshold: number;
  private readonly unlockThreshold: number;
  private readonly tolerance: number;

  constructor(opts: ScrollAnchorOptions = {}) {
    this.lockThreshold = opts.lockThresholdPx ?? 160;
    this.unlockThreshold = opts.unlockThresholdPx ?? 40;
    this.tolerance = opts.restoreTolerancePx ?? 24;
    this.state = { enabled: opts.enabled ?? true, locked: false, anchorScrollTop: null, anchorScrollHeight: null, suppressedJumpCount: 0 };
  }
  setEnabled(enabled: boolean): void {
    this.state.enabled = enabled;
    if (!enabled) this.jumpToBottom();
  }
  getState(): ScrollLockState { return { ...this.state }; }
  onScroll(metrics: ScrollMetrics): ScrollAnchorResult {
    const previousTop = this.previousTop;
    this.previousTop = metrics.scrollTop;
    if (previousTop === null || !this.state.enabled) return { action: 'none' };
    const distance = Math.max(0, metrics.scrollHeight - metrics.clientHeight - metrics.scrollTop);
    if (!metrics.isUserIntent) {
      const result = this.onContentMutated(metrics);
      return result.shouldRestore ? { action: 'restore', restoreScrollTop: result.restoreScrollTop } : { action: 'none' };
    }
    if (distance < this.unlockThreshold && this.state.locked) {
      this.jumpToBottom();
      return { action: 'unlocked' };
    }
    if (this.state.locked || (distance > this.lockThreshold && metrics.scrollTop < previousTop - 8)) {
      const newlyLocked = !this.state.locked;
      this.state.locked = true;
      this.state.anchorScrollTop = Math.max(0, metrics.scrollTop);
      this.state.anchorScrollHeight = metrics.scrollHeight;
      return { action: newlyLocked ? 'locked' : 'none' };
    }
    return { action: 'none' };
  }
  onContentMutated(metrics: Omit<ScrollMetrics, 'isUserIntent'>): { shouldRestore: boolean; restoreScrollTop?: number } {
    if (!this.state.enabled || !this.state.locked || this.state.anchorScrollTop === null) return { shouldRestore: false };
    // 内容变短时夹紧锚点，避免向不可达位置反复恢复。
    const anchor = Math.min(this.state.anchorScrollTop, Math.max(0, metrics.scrollHeight - metrics.clientHeight));
    if (metrics.scrollTop - anchor <= this.tolerance) return { shouldRestore: false };
    this.state.suppressedJumpCount++;
    this.previousTop = anchor;
    return { shouldRestore: true, restoreScrollTop: anchor };
  }
  jumpToBottom(): void {
    this.state.locked = false;
    this.state.anchorScrollTop = null;
    this.state.anchorScrollHeight = null;
    this.previousTop = null;
  }
  reset(): void { this.jumpToBottom(); this.state.suppressedJumpCount = 0; }
}

const EXCLUDED = '[id^="agy-prism-"], input, textarea, [contenteditable], [data-lexical-editor], [data-testid="agent-input-box"], .surface-composer-card';
const INLINE_WIDGET_PROTECTED_SELECTOR =
  'iframe, agent-embed, [data-testid*="inline-widget"], [data-testid*="interactive-widget"], [data-testid*="mcp-app"], [data-testid*="inline-app"], [data-testid*="agent-embed"], [data-testid*="plugin-card"], [data-testid*="elicitation"], [data-testid*="ask-question"], [data-testid*="question-card"], [data-testid*="tool-approval"], [data-testid*="external-image"], [data-testid*="image-placeholder"], [data-testid*="click-to-load"], [data-external-image]';
const NATIVE_SCROLL_BOTTOM_SELECTOR = buildHostSelector('scrollBottomButton');
const NATIVE_SCROLL_TOP_SELECTOR = buildHostSelector('scrollTopButton');
const HOST_STRICT_MODAL_SELECTOR = 'dialog[open], [aria-modal="true"], [data-testid*="command-palette"], [data-testid*="settings-dialog"]';
const HOST_MODAL_OVERLAY_SELECTOR = `${HOST_STRICT_MODAL_SELECTOR}, [role="dialog"]`;
const JUMP_REPOSITION_DEBOUNCE_MS = 40;
const TURN_SELECTOR = '[data-testid="agent-response"], [data-testid="user-message"], main article';

/** 只标记历史消息本身；所有浮层和监听均由本实例负责卸载。@author wangrong */
export class DomTurboController {
  private opts: DomTurboOptions;
  private readonly doc: Document | undefined;
  private guard: ScrollAnchorGuard;
  private readonly ime = new ImeCompositionGuard();
  private unbindIme: (() => void) | null = null;
  private readonly marked = new Map<HTMLElement, string | null>();
  private lastTurns = new Set<HTMLElement>();
  private cooldownUntil = 0;
  private userScrolledDuringCooldown = false;
  private cooldownTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly cooldownAnchorTimers = new Set<ReturnType<typeof setTimeout>>();
  private dockAttrObserver: MutationObserver | null = null;
  private dockAttrTargets: Element[] = [];
  private folded = new Map<HTMLElement, { open?: boolean; attr: string | null }>();
  private style: HTMLStyleElement | null = null;
  private jumpHost: HTMLElement | null = null;
  private observer: MutationObserver | null = null;
  private dockResizeObserver: ResizeObserver | null = null;
  private observedDock: HTMLElement | null = null;
  private jumpPositionTimer: ReturnType<typeof setTimeout> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private scroller: HTMLElement | null = null;
  private scrollTarget: EventTarget | null = null;
  private intentUntil = 0;
  private pointerScrollActive = false;
  private pointerDragSelecting = false;
  private lowSpecOriginal: string | null | undefined;
  private suppressingScroll = false;
  private suppressScrollUntil = 0;
  private suppressScrollTimer: ReturnType<typeof setTimeout> | null = null;
  private lastJumpThemeKey = '';
  private lastVisibleJumpRect: { left: number; right: number; top: number; bottom: number; width: number; height: number } | null = null;
  private lastNotifiedLocked: boolean | null = null;
  private disposed = false;

  constructor(opts: DomTurboOptions = {}) {
    this.opts = { domTurboEnabled: true, antiScrollJumpEnabled: true, ...opts };
    this.doc = opts.document ?? (typeof document === 'undefined' ? undefined : document);
    this.guard = new ScrollAnchorGuard({ ...opts, enabled: this.opts.antiScrollJumpEnabled });
    if (!this.doc) return;
    this.unbindIme = this.ime.attach(this.doc);
    const Observer = this.doc.defaultView?.MutationObserver;
    if (Observer && this.doc.body) {
      this.observer = new Observer((records) => {
        if (this.jumpHost && records.some((record) => this.isDockMutation(record))) this.scheduleJumpPosition();
        if (records.some((r) => r.type !== 'attributes' && !this.isOwnedMutation(r))) this.scheduleSync();
      });
      this.observer.observe(this.doc.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['open', 'aria-modal', 'data-open', 'hidden']
      });
    }
    this.doc.defaultView?.addEventListener('resize', this.onResize);
    if (typeof this.doc.addEventListener === 'function') {
      this.doc.addEventListener('click', this.onFoldedCardClick as EventListener, { capture: true, passive: true });
    }
    this.sync();
  }
  private isOwnedMutation(record: MutationRecord): boolean {
    const element = record.target.nodeType === 1 ? record.target as Element : record.target.parentElement;
    if (element?.closest?.('[id^="agy-prism-"]')) return true;
    const mutated = [...record.addedNodes, ...record.removedNodes];
    return record.type === 'childList' && mutated.length > 0 && mutated.every((n) => n.nodeType === 1 && String((n as Element).id || '').startsWith('agy-prism-'));
  }
  private scheduleSync(): void {
    if (this.timer !== null || this.disposed) return;
    // 定时器只合并实际 DOM 变化，静止页面不产生帧或轮询。
    this.timer = setTimeout(() => { this.timer = null; this.sync(); }, DOM_TURBO_SYNC_DEBOUNCE_MS);
  }
  private turns(): HTMLElement[] {
    const candidates = [...(this.opts.findTurnElements?.() ?? this.doc?.querySelectorAll<HTMLElement>(TURN_SELECTOR) ?? [])]
      .filter((el) => el.tagName !== 'BUTTON' && el.getAttribute?.('data-testid') !== 'conversation-navigator-turn' && el.isConnected !== false && !el.closest?.(EXCLUDED) && !el.querySelector?.('input, textarea, [contenteditable], [data-lexical-editor]'));
    // 容器可能同时命中 article 和测试标识，只保留最外层，避免把尾轮的子卡误认成历史。
    return [...new Set(candidates)]
      .filter((el) => !candidates.some((parent) => parent !== el && typeof parent.contains === 'function' && parent.contains(el)))
      .sort((a, b) => {
        if (a === b || typeof a.compareDocumentPosition !== 'function') return 0;
        const pos = a.compareDocumentPosition(b);
        return pos & 2 ? 1 : pos & 4 ? -1 : 0;
      });
  }
  updateOptions(opts: Partial<DomTurboOptions>): void {
    if (this.disposed) return;
    const appearanceOnly = Object.entries(opts).every(([key, value]) => ['themeMode', 'accentPreset', 'isDark'].includes(key) || this.opts[key as keyof DomTurboOptions] === value);
    this.opts = { ...this.opts, ...opts };
    // 换色不重新扫描历史轮次或读取 offsetHeight，保留滚动锚点与按钮焦点。
    if (appearanceOnly) { if (this.jumpHost) this.renderJump(false); return; }
    if (opts.lockThresholdPx !== undefined || opts.unlockThresholdPx !== undefined || opts.restoreTolerancePx !== undefined) {
      this.guard = new ScrollAnchorGuard(this.opts);
    }
    this.guard.setEnabled(this.opts.antiScrollJumpEnabled !== false);
    this.sync();
  }
  sync(): void {
    if (this.disposed || !this.doc) return;
    const turns = this.turns();
    if (this.lastTurns.size > 0 && [...this.lastTurns].every((el) => el.isConnected === false) && turns.length > 0) {
      this.onConversationChanged();
      return;
    }
    // 宿主切换可能先清空再挂载新轮次，空白过渡不能抹掉上一次有效会话。
    if (turns.length > 0) this.lastTurns = new Set(turns);
    const history = new Set(!this.opts.domTurboEnabled || Date.now() < this.cooldownUntil
      || turns.length <= DOM_TURBO_PRESERVE_RECENT_TURNS ? [] : turns.slice(0, -DOM_TURBO_PRESERVE_RECENT_TURNS));
    for (const el of this.marked.keys()) if (!history.has(el)) this.unmarkTurn(el);
    // 划词拖选期间暂缓对历史轮次新加 content-visibility: auto，避免选区断裂或折叠
    const deferNewMark = this.pointerDragSelecting || this.hasActiveSelection();
    // 先批量测量未标记轮次高度，再批量写入样式与属性，消除 N 次读写交替强制回流
    const pendingMeasure: Array<{ el: HTMLElement; height: number }> = [];
    if (!deferNewMark) {
      for (const el of history) {
        if (!this.marked.has(el)) {
          pendingMeasure.push({ el, height: el.offsetHeight });
        }
      }
    }
    for (const { el, height } of pendingMeasure) {
      this.marked.set(el, el.style?.containIntrinsicBlockSize || null);
      if (Number.isFinite(height) && height > 0 && el.style) el.style.containIntrinsicBlockSize = `auto ${Math.round(height)}px`;
    }
    for (const el of history) {
      if (deferNewMark && !this.marked.has(el)) continue;
      if (el.getAttribute(DOM_TURBO_TURN_ATTR) !== '1') el.setAttribute(DOM_TURBO_TURN_ATTR, '1');
    }
    if (this.folded.size > 0) {
      const historyList = [...history];
      for (const el of this.folded.keys()) {
        if (!historyList.some((turn) => turn === el || turn.contains(el))) this.restoreCard(el);
      }
    }
    this.syncStyles();
    this.bindScroller(turns.at(-1));
    if (this.scroller && !this.isUserIntentActive()) {
      const result = this.guard.onContentMutated(this.metrics(false));
      if (result.shouldRestore) this.restoreScrollTop(result.restoreScrollTop!);
    }
    this.notifyLockStateIfChanged();
    // 已挂载期间不随 120ms 流式 DOM 变更反复同步重算坐标，消除回流风暴
    this.renderJump(!this.jumpHost);
  }
  private unmarkTurn(el: HTMLElement): void {
    const original = this.marked.get(el);
    el.removeAttribute(DOM_TURBO_TURN_ATTR);
    if (el.style) {
      if (!original) el.style.removeProperty('contain-intrinsic-block-size');
      else el.style.containIntrinsicBlockSize = original;
    }
    this.marked.delete(el);
  }
  private unmarkAllTurns(): void {
    for (const el of this.marked.keys()) this.unmarkTurn(el);
  }
  private cancelCooldownAnchorTimers(): void {
    for (const timer of this.cooldownAnchorTimers) clearTimeout(timer);
    this.cooldownAnchorTimers.clear();
  }
  onConversationChanged(): void {
    if (this.disposed) return;
    if (this.cooldownTimer !== null) clearTimeout(this.cooldownTimer);
    this.cancelCooldownAnchorTimers();
    this.userScrolledDuringCooldown = false;
    this.intentUntil = 0;
    this.pointerScrollActive = false;
    this.pointerDragSelecting = false;
    this.clearSuppressScroll();
    this.lastTurns.clear();
    this.guard.reset();
    this.notifyLockStateIfChanged();
    this.removeJump();
    this.unmarkAllTurns();
    this.expandAllHistoryCards();
    this.cooldownUntil = Date.now() + DOM_TURBO_COOLDOWN_MS;
    this.cooldownTimer = setTimeout(() => {
      this.cooldownTimer = null;
      this.sync();
    }, DOM_TURBO_COOLDOWN_MS);
    // 切换后立即接管新容器的意图监听；有限次校正让异步布局稳定，不持续追底。
    this.bindScroller(this.turns().at(-1));
    for (const delay of [80, 280, 600]) {
      const timer = setTimeout(() => {
        this.cooldownAnchorTimers.delete(timer);
        if (this.disposed || this.userScrolledDuringCooldown || this.guard.getState().locked || this.opts.antiScrollJumpEnabled === false) return;
        this.bindScroller(this.turns().at(-1));
        if (!this.scroller) return;
        const bottomTop = this.scroller.scrollHeight - this.scroller.clientHeight;
        if (bottomTop > 0 && bottomTop - this.scroller.scrollTop > 40) {
          this.restoreScrollTop(bottomTop);
          this.guard.onScroll(this.metrics(false));
        }
      }, delay);
      this.cooldownAnchorTimers.add(timer);
    }
  }
  private syncStyles(): void {
    if (!this.doc) return;
    const css = buildDomTurboCss({ domTurboEnabled: !!this.opts.domTurboEnabled, lowSpecNoBlurMode: !!this.opts.lowSpecNoBlurMode });
    if (css) {
      if (!this.style) {
        this.style = this.doc.createElement('style');
        this.style.id = DOM_TURBO_STYLE_ID;
        (this.doc.head ?? this.doc.documentElement).appendChild(this.style);
      }
      if (this.style.textContent !== css) this.style.textContent = css;
    } else { this.style?.remove(); this.style = null; }
    if (this.opts.lowSpecNoBlurMode) {
      if (this.lowSpecOriginal === undefined) this.lowSpecOriginal = this.doc.documentElement.getAttribute(LOW_SPEC_ATTR);
      this.doc.documentElement.setAttribute(LOW_SPEC_ATTR, '1');
    } else this.restoreLowSpec();
  }
  private restoreLowSpec(): void {
    if (!this.doc || this.lowSpecOriginal === undefined) return;
    if (this.lowSpecOriginal === null) this.doc.documentElement.removeAttribute(LOW_SPEC_ATTR);
    else this.doc.documentElement.setAttribute(LOW_SPEC_ATTR, this.lowSpecOriginal);
    this.lowSpecOriginal = undefined;
  }
  collapseAllHistoryCards(): number {
    if (this.disposed || !this.opts.domTurboEnabled) return 0;
    this.sync();
    let count = 0;
    for (const turn of this.marked.keys()) {
      const cards = turn.querySelectorAll<HTMLElement>('details, pre, [data-testid*="tool"], [data-testid*="thinking"], [data-testid*="card"], [data-testid="worked-for-collapsible"]');
      for (const card of cards) {
        if (this.folded.has(card) || card.closest(EXCLUDED)) continue;
        // 保护 v2.41 对话内联交互式 Widget / MCP App / 插件卡片 / MCP 询问表单不被历史卡片批量折叠误伤
        if (
          card.matches?.(INLINE_WIDGET_PROTECTED_SELECTOR) ||
          card.closest?.(INLINE_WIDGET_PROTECTED_SELECTOR) ||
          card.querySelector?.(`${INLINE_WIDGET_PROTECTED_SELECTOR}, select, form, [role="radio"], [role="checkbox"], [role="combobox"], [role="switch"]`)
        ) {
          continue;
        }
        const details = card.tagName === 'DETAILS';
        if (!details && card.scrollHeight <= 240 && (card.textContent?.length ?? 0) <= 800) continue;
        this.folded.set(card, { open: details ? (card as HTMLDetailsElement).open : undefined, attr: card.getAttribute(DOM_TURBO_FOLD_ATTR) });
        if (details) (card as HTMLDetailsElement).open = false;
        card.setAttribute(DOM_TURBO_FOLD_ATTR, '1');
        count++;
      }
    }
    return count;
  }
  private restoreCard(card: HTMLElement): void {
    const original = this.folded.get(card);
    if (!original) return;
    if (original.open !== undefined) (card as HTMLDetailsElement).open = original.open;
    if (original.attr === null) card.removeAttribute(DOM_TURBO_FOLD_ATTR);
    else card.setAttribute(DOM_TURBO_FOLD_ATTR, original.attr);
    this.folded.delete(card);
  }
  expandAllHistoryCards(): number {
    const count = this.folded.size;
    for (const el of this.folded.keys()) this.restoreCard(el);
    return count;
  }
  private findScroller(last?: HTMLElement): HTMLElement | null {
    if (this.opts.findScrollContainer) return this.opts.findScrollContainer();
    for (let el = last?.parentElement; el; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight && /auto|scroll/.test(this.doc?.defaultView?.getComputedStyle(el).overflowY ?? '')) return el;
    }
    return this.doc?.scrollingElement as HTMLElement | null;
  }
  private bindScroller(last?: HTMLElement): void {
    const next = this.opts.antiScrollJumpEnabled ? this.findScroller(last) : null;
    if (next === this.scroller) return;
    this.unbindScroller();
    this.guard.reset();
    this.scroller = next;
    if (!next) return;
    this.scrollTarget = next === this.doc?.scrollingElement ? this.doc! : next;
    this.scrollTarget.addEventListener('scroll', this.onScroll as EventListener, { passive: true });
    for (const event of ['wheel', 'touchmove', 'pointerdown', 'keydown']) {
      this.scrollTarget.addEventListener(event, this.onIntent as EventListener, { capture: true, passive: true });
    }
    if (this.doc && typeof this.doc.addEventListener === 'function') {
      this.doc.addEventListener('pointerdown', this.onNativeScrollControlIntent as EventListener, { capture: true, passive: true });
      this.doc.addEventListener('click', this.onNativeScrollControlIntent as EventListener, { capture: true, passive: true });
    }
    const win = this.doc?.defaultView;
    const pointerReleaseTarget: EventTarget | undefined = win ?? this.doc;
    if (pointerReleaseTarget && typeof pointerReleaseTarget.addEventListener === 'function') {
      pointerReleaseTarget.addEventListener('pointermove', this.onPointerMove as EventListener, { capture: true, passive: true });
      pointerReleaseTarget.addEventListener('pointerup', this.onPointerRelease as EventListener, { capture: true, passive: true });
      pointerReleaseTarget.addEventListener('pointercancel', this.onPointerRelease as EventListener, { capture: true, passive: true });
      pointerReleaseTarget.addEventListener('blur', this.onPointerRelease as EventListener);
    }
    this.guard.onScroll(this.metrics(false));
  }
  private unbindScroller(): void {
    this.scrollTarget?.removeEventListener('scroll', this.onScroll as EventListener);
    for (const event of ['wheel', 'touchmove', 'pointerdown', 'keydown']) this.scrollTarget?.removeEventListener(event, this.onIntent as EventListener, true);
    if (this.doc && typeof this.doc.removeEventListener === 'function') {
      this.doc.removeEventListener('pointerdown', this.onNativeScrollControlIntent as EventListener, true);
      this.doc.removeEventListener('click', this.onNativeScrollControlIntent as EventListener, true);
    }
    const win = this.doc?.defaultView;
    const pointerReleaseTarget: EventTarget | undefined = win ?? this.doc;
    if (pointerReleaseTarget && typeof pointerReleaseTarget.removeEventListener === 'function') {
      pointerReleaseTarget.removeEventListener('pointermove', this.onPointerMove as EventListener, true);
      pointerReleaseTarget.removeEventListener('pointerup', this.onPointerRelease as EventListener, true);
      pointerReleaseTarget.removeEventListener('pointercancel', this.onPointerRelease as EventListener, true);
      pointerReleaseTarget.removeEventListener('blur', this.onPointerRelease as EventListener);
    }
    this.clearSuppressScroll();
    this.scrollTarget = null;
    this.scroller = null;
    this.intentUntil = 0;
    this.pointerScrollActive = false;
    this.pointerDragSelecting = false;
  }
  private hasActiveSelection(): boolean {
    try {
      const sel = this.doc?.defaultView?.getSelection?.() ?? (typeof window !== 'undefined' ? window.getSelection?.() : null);
      return Boolean(sel && !sel.isCollapsed && sel.toString().length > 0);
    } catch {
      return false;
    }
  }
  private isUserIntentActive(): boolean {
    return this.pointerScrollActive || this.pointerDragSelecting || Date.now() < this.intentUntil;
  }
  private clearSuppressScroll(): void {
    this.suppressingScroll = false;
    this.suppressScrollUntil = 0;
    if (this.suppressScrollTimer !== null) {
      clearTimeout(this.suppressScrollTimer);
      this.suppressScrollTimer = null;
    }
  }
  private beginSuppressScroll(durationMs: number): void {
    this.clearSuppressScroll();
    this.suppressingScroll = true;
    this.suppressScrollUntil = Date.now() + durationMs;
    this.suppressScrollTimer = setTimeout(() => {
      this.suppressScrollTimer = null;
      this.suppressingScroll = false;
      this.suppressScrollUntil = 0;
    }, durationMs);
  }
  private metrics(isUserIntent: boolean): ScrollMetrics {
    return { scrollTop: this.scroller!.scrollTop, scrollHeight: this.scroller!.scrollHeight, clientHeight: this.scroller!.clientHeight, isUserIntent };
  }
  /** 用户手动点击已折叠的历史卡片（如 Worked for / thinking / details）时立即解除 44px 裁切锁死 */
  private readonly onFoldedCardClick = (event: Event): void => {
    if (this.disposed || this.folded.size === 0) return;
    const raw = event.target as Node | null;
    const el = raw?.nodeType === 3 ? raw.parentElement : raw as Element | null;
    const foldedCard = el?.closest?.<HTMLElement>(`[${DOM_TURBO_FOLD_ATTR}="1"]`);
    if (!foldedCard || !this.folded.has(foldedCard)) return;
    // 若用户直接点击折叠 <details> 的直属 <summary>，交由浏览器原生单击展开，仅清除 44px 裁切标记，避免捕获阶段先置 open=true 后被原生事件再次翻回 false
    const clickedSummary = foldedCard.tagName === 'DETAILS' ? el?.closest?.('summary') : null;
    if (clickedSummary && clickedSummary.parentElement === foldedCard) {
      const original = this.folded.get(foldedCard)!;
      if (original.attr === null) foldedCard.removeAttribute(DOM_TURBO_FOLD_ATTR);
      else foldedCard.setAttribute(DOM_TURBO_FOLD_ATTR, original.attr);
      this.folded.delete(foldedCard);
      return;
    }
    this.restoreCard(foldedCard);
  };
  private readonly onPointerMove = (event: Event): void => {
    if (!this.pointerScrollActive && !this.pointerDragSelecting) return;
    const pe = event as PointerEvent;
    // 主按键已释放却遗漏 pointerup 时立刻解除拖动状态，避免永久粘滞
    if (typeof pe.buttons === 'number' && (pe.buttons & 1) === 0) {
      this.onPointerRelease();
      return;
    }
    this.intentUntil = Math.max(this.intentUntil, Date.now() + 750);
  };
  private readonly onPointerRelease = (): void => {
    if (!this.pointerScrollActive && !this.pointerDragSelecting) return;
    this.pointerScrollActive = false;
    this.pointerDragSelecting = false;
    // 松手后保留短暂尾帧意图窗口，承接拖选滚屏或拖动滑块的惯性尾帧
    this.intentUntil = Math.max(this.intentUntil, Date.now() + 250);
  };
  /** 兼容 Antigravity v2.40 原生悬浮回顶/回底按钮：用户点击原生滚动按钮时放行意图并同步锚点守卫，避免强行拽回 */
  private readonly onNativeScrollControlIntent = (event: Event): void => {
    if (!this.scroller) return;
    const rawTarget = event.target as Node | null;
    const el = rawTarget?.nodeType === 3 ? rawTarget.parentElement : rawTarget as Element | null;
    if (!el || typeof el.closest !== 'function' || el.closest('[id^="agy-prism-"]')) return;
    if (el.closest(NATIVE_SCROLL_BOTTOM_SELECTOR)) {
      this.clearSuppressScroll();
      this.cancelCooldownAnchorTimers();
      this.guard.jumpToBottom();
      this.intentUntil = Math.max(this.intentUntil, Date.now() + 1200);
      this.renderJump(false);
      this.notifyLockStateIfChanged();
      return;
    }
    if (el.closest(NATIVE_SCROLL_TOP_SELECTOR)) {
      this.clearSuppressScroll();
      this.cancelCooldownAnchorTimers();
      this.userScrolledDuringCooldown = true;
      this.intentUntil = Math.max(this.intentUntil, Date.now() + 1200);
    }
  };
  private readonly onIntent = (event: Event): void => {
    const key = event as KeyboardEvent;
    const locked = this.guard.getState().locked;
    if (event.type === 'wheel') {
      const deltaY = (event as WheelEvent).deltaY;
      if (typeof deltaY !== 'number' || !(locked ? deltaY !== 0 : deltaY < 0)) return;
    } else if (event.type === 'keydown') {
      // 仅键盘滚动意图避让中文输入法组合态，绝不封杀鼠标滚轮与滚动条拖动
      if (this.ime.isComposing() || key.isComposing || key.keyCode === 229) return;
      const keys = locked ? ['PageUp', 'ArrowUp', 'Home', 'PageDown', 'ArrowDown', 'End', ' '] : ['PageUp', 'ArrowUp', 'Home'];
      if (!keys.includes(key.key) || (event.target as Element | null)?.closest?.('input,textarea,[contenteditable],[data-lexical-editor]')) return;
    } else if (event.type === 'pointerdown') {
      if (!this.scroller) return;
      const pe = event as PointerEvent;
      if (typeof pe.button === 'number' && pe.button !== 0) return;
      const rect = this.scroller.getBoundingClientRect();
      const { clientX, clientY } = pe;
      const onScrollbar = rect.width > 0 && clientX >= rect.right - 22 && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
      if (onScrollbar) {
        this.pointerScrollActive = true;
      } else {
        // 正文左键按下可能是拖选跨屏自动滚屏起点；不提前刷新 intentUntil 干扰点击，但标记拖选态放行拖选期间的自动滚屏
        const target = event.target as Element | null;
        if (!target?.closest?.('input,textarea,[contenteditable],[data-lexical-editor],button,a,[role="button"]')) {
          this.pointerDragSelecting = true;
        }
        return;
      }
    } else if (event.type !== 'touchmove') return;
    if (Date.now() < this.cooldownUntil) {
      this.cancelCooldownAnchorTimers();
      this.userScrolledDuringCooldown = true;
    }
    this.clearSuppressScroll();
    this.intentUntil = Date.now() + 750;
  };
  private restoreScrollTop(top: number): void {
    if (!this.scroller) return;
    this.beginSuppressScroll(80);
    this.scroller.scrollTop = top;
  }
  private notifyLockStateIfChanged(): void {
    const state = this.guard.getState();
    if (this.lastNotifiedLocked !== state.locked) {
      this.lastNotifiedLocked = state.locked;
      this.opts.onLockStateChange?.(state);
    }
  }
  private readonly onScroll = (): void => {
    if (!this.scroller) return;
    if (this.suppressingScroll && Date.now() < this.suppressScrollUntil) {
      return;
    }
    if (this.suppressingScroll) {
      this.clearSuppressScroll();
    }
    const result = this.guard.onScroll(this.metrics(this.isUserIntentActive()));
    if (result.action === 'restore') this.restoreScrollTop(result.restoreScrollTop!);
    this.notifyLockStateIfChanged();
    // jumpHost 为 fixed 定位，已挂载期间正文滚动不改变底部输入框/停靠条位置，避免每帧 10+ 次回流
    this.renderJump(!this.jumpHost);
  };
  private readonly onResize = (): void => { this.scheduleJumpPosition(); };
  private readonly onJumpClick = (): void => { this.jumpToBottom(); };
  jumpToBottom(): boolean {
    if (this.disposed) return false;
    this.guard.jumpToBottom();
    const target = this.scroller ?? this.findScroller(this.turns().at(-1));
    if (target) {
      const bottomTop = Math.max(0, target.scrollHeight - target.clientHeight);
      const reduced = this.opts.motionLevel === 'off' || !!this.doc?.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (!reduced && typeof target.scrollTo === 'function') {
        this.beginSuppressScroll(420);
        target.scrollTo({ top: bottomTop, behavior: 'smooth' });
      } else {
        this.beginSuppressScroll(80);
        target.scrollTop = bottomTop;
      }
    }
    this.notifyLockStateIfChanged();
    this.renderJump();
    return !!target;
  }
  getScrollLockState(): ScrollLockState { return this.guard.getState(); }
  private renderJump(reposition = true): void {
    if (!this.doc?.body || !this.guard.getState().locked) { this.removeJump(); return; }
    const created = !this.jumpHost;
    if (!this.jumpHost) {
      this.jumpHost = this.doc.createElement('div');
      this.jumpHost.id = DOM_TURBO_JUMP_HOST_ID;
      this.jumpHost.style.cssText = 'position:fixed;z-index:2147483600;pointer-events:auto;';
      this.jumpHost.attachShadow({ mode: 'open' });
      this.doc.body.appendChild(this.jumpHost);
      this.jumpHost.shadowRoot!.addEventListener('click', this.onJumpClick);
    }
    const mode = this.opts.getThemeMode?.() ?? this.opts.themeMode ?? 'host';
    const hostDark = resolveHostDark(this.opts.isDark, this.doc);
    const pal = resolveLayer2SurfacePalette(mode, hostDark, this.opts.getAccentPreset?.() ?? this.opts.accentPreset);
    const dark = pal.isDark;
    const bg = opaqueColor(this.opts.resolveBg?.(), pal.panelBg);
    const motionOff = this.opts.motionLevel === 'off';
    const themeKey = `${dark}|${bg}|${pal.text}|${pal.borderStrong}|${pal.accent}|${pal.shadow}|${motionOff}`;
    if (created || themeKey !== this.lastJumpThemeKey) {
      this.lastJumpThemeKey = themeKey;
      const css = `
      :host{font:500 12px/1.4 -apple-system,BlinkMacSystemFont,"PingFang SC","Inter",sans-serif;color-scheme:${dark ? 'dark' : 'light'}}
      button{height:30px;display:inline-flex;align-items:center;gap:6px;padding:0 13px;border-radius:999px;
      background:${bg};color:${pal.text};border:1px solid ${pal.borderStrong};box-shadow:${pal.shadow};cursor:pointer;
      font:inherit;font-variant-numeric:tabular-nums;animation:enter 120ms cubic-bezier(0.2,0,0,1);transition:transform 120ms cubic-bezier(0.2,0,0,1),opacity 120ms cubic-bezier(0.2,0,0,1)}
      button:hover{border-color:${pal.accent};transform:translateY(-1px)}
      button:active{transform:translateY(0)}button:focus-visible{outline:2px solid ${pal.accent};outline-offset:2px}
      svg{width:13px;height:13px;flex-shrink:0}@keyframes enter{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}
      @media(prefers-reduced-motion:reduce){button{animation:none;transition:none}}
      ${motionOff ? 'button{animation:none;transition:none}' : ''}
      `;
      const style = this.jumpHost.shadowRoot!.querySelector?.('style');
      const jumpLabel = cdpT('回到底部', 'Back to bottom');
      const safeJumpLabel = jumpLabel.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      // 首次挂载才创建按钮；已有样式原位替换，避免换肤中丢失焦点和指针目标。
      if (style) {
        style.textContent = css;
        const btn = this.jumpHost.shadowRoot!.querySelector?.('button');
        if (btn) {
          btn.setAttribute('aria-label', jumpLabel);
          const span = btn.querySelector?.('span');
          if (span) span.textContent = jumpLabel;
        }
      }
      else this.jumpHost.shadowRoot!.innerHTML = `<style>${css}</style><button type="button" aria-label="${safeJumpLabel}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v13m-5-5 5 5 5-5"/></svg><span>${safeJumpLabel}</span></button>`;
    }
    if (reposition) this.positionJump();
  }
  private isDockMutation(record: MutationRecord): boolean {
    const element = record.target.nodeType === 1 ? record.target as Element : record.target.parentElement;
    if (element?.closest?.(`#${DOM_TURBO_JUMP_HOST_ID}`)) return false;
    if (record.type === 'attributes') {
      if (!element) return false;
      if (
        record.attributeName === 'open' ||
        record.attributeName === 'aria-modal' ||
        record.attributeName === 'data-open' ||
        element.tagName === 'DIALOG'
      ) {
        return true;
      }
      return Boolean(element.matches?.(HOST_MODAL_OVERLAY_SELECTOR) || element.closest?.(HOST_MODAL_OVERLAY_SELECTOR));
    }
    const selector = `#agy-prism-l2-composer-dock, #agy-prism-l2-mascot-host, ${HOST_MODAL_OVERLAY_SELECTOR}, ${NATIVE_SCROLL_TOP_SELECTOR}, ${NATIVE_SCROLL_BOTTOM_SELECTOR}`;
    if (element?.closest?.(selector)) return true;
    return [...record.addedNodes, ...record.removedNodes].some((node) => node.nodeType === 1
      && ((node as Element).matches?.(selector) || !!(node as Element).querySelector?.(selector)));
  }
  private scheduleJumpPosition(): void {
    if (this.disposed || !this.jumpHost || this.jumpPositionTimer !== null) return;
    // 仅合并实际布局与弹层事件，轻量防抖避免同步布局风暴。
    this.jumpPositionTimer = setTimeout(() => { this.jumpPositionTimer = null; this.positionJump(); }, JUMP_REPOSITION_DEBOUNCE_MS);
  }
  private positionJump(): void {
    if (this.disposed || !this.jumpHost || !this.doc?.defaultView) return;
    const win = this.doc.defaultView;
    const dock = this.doc.getElementById('agy-prism-l2-composer-dock');
    if (dock !== this.observedDock) {
      this.dockResizeObserver?.disconnect();
      this.dockResizeObserver = null;
      this.observedDock = dock;
      if (dock && win.ResizeObserver) {
        this.dockResizeObserver = new win.ResizeObserver(() => this.scheduleJumpPosition());
        this.dockResizeObserver.observe(dock);
      }
    }
    const visibleRect = (element: Element): DOMRect | null => {
      if ((element as HTMLElement).hidden) return null;
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const style = win.getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden'
        || (style.opacity !== '' && Number(style.opacity) <= 0.05)) return null;
      return rect;
    };
    const rawJumpRect = this.jumpHost.getBoundingClientRect?.();
    if (rawJumpRect && rawJumpRect.width > 0 && rawJumpRect.height > 0) {
      this.lastVisibleJumpRect = {
        left: rawJumpRect.left,
        right: rawJumpRect.right,
        top: rawJumpRect.top,
        bottom: rawJumpRect.bottom,
        width: rawJumpRect.width,
        height: rawJumpRect.height
      };
    }
    const jumpRect =
      rawJumpRect && rawJumpRect.width > 0 && rawJumpRect.height > 0
        ? rawJumpRect
        : this.lastVisibleJumpRect;
    // 当宿主打开 Settings / Command Palette 等模态弹窗时隐藏自绘回底按钮，杜绝 2147483600 压盖弹窗；
    // 对无 aria-modal="true" 的普通 [role="dialog"] 仅在对话框尺寸量级或几何重叠时隐藏，避免误伤小型非模态气泡。
    for (const modal of this.doc.querySelectorAll(HOST_MODAL_OVERLAY_SELECTOR)) {
      if (modal.closest('[id^="agy-prism-"]')) continue;
      const mRect = visibleRect(modal);
      if (!mRect) continue;
      const isStrictModal =
        modal.tagName === 'DIALOG'
        || modal.getAttribute('aria-modal') === 'true'
        || Boolean(modal.matches?.('[data-testid*="command-palette"], [data-testid*="settings-dialog"]'));
      const overlapsJump = Boolean(
        jumpRect && jumpRect.width > 0 && jumpRect.height > 0
        && mRect.left < jumpRect.right && mRect.right > jumpRect.left
        && mRect.top < jumpRect.bottom && mRect.bottom > jumpRect.top
      );
      if (isStrictModal || (mRect.width >= 320 && mRect.height >= 220) || overlapsJump) {
        this.jumpHost.style.display = 'none';
        return;
      }
    }
    // 当宿主原生回底按钮（.agy-scroll-bottom）当前已可见时，主动隐藏自绘回底按钮以消除双回底视觉重叠
    const nativeScrollBottom = this.doc.querySelector(NATIVE_SCROLL_BOTTOM_SELECTOR);
    if (nativeScrollBottom && !nativeScrollBottom.closest('[id^="agy-prism-"]') && visibleRect(nativeScrollBottom)) {
      this.jumpHost.style.display = 'none';
      return;
    }
    if (this.jumpHost.style.display === 'none') {
      this.jumpHost.style.display = '';
    }
    const obstacles: JumpButtonRect[] = [];
    const excluded = 'aside, [id^="agy-prism-"], [data-testid="side-question-panel"], [data-side-panel-focus-scope="true"], [data-testid="subagent-tab-conversation"], [role="dialog"], dialog[open], [role="menu"], [role="listbox"], [data-base-ui-portal], [data-floating-ui-portal], [data-radix-portal], [data-radix-popper-content-wrapper], .context-view, .monaco-menu-container';
    const scrollerRect = this.scroller?.getBoundingClientRect?.() ?? null;
    const baseJumpPos = computeJumpButtonPosition({
      viewportWidth: win.innerWidth,
      viewportHeight: win.innerHeight,
      scrollerRect,
      obstacleRects: []
    });
    const jumpRightEdge = win.innerWidth - baseJumpPos.right;
    const jumpLaneWidth = (jumpRect?.width || 120) + 16;
    // 探测 v2.40 原生悬浮回顶按钮并纳入障碍物避让；仅避让位于下半视口且与回底按钮同列重叠的按钮，避免顶部/侧栏按钮把回底按钮顶飞到标题栏
    for (const nativeTop of this.doc.querySelectorAll(NATIVE_SCROLL_TOP_SELECTOR)) {
      if (nativeTop.closest(excluded)) continue;
      const topRect = visibleRect(nativeTop);
      if (!topRect) continue;
      const inLowerViewport = topRect.top >= win.innerHeight * 0.5;
      const overlapsJumpLane = topRect.right > jumpRightEdge - jumpLaneWidth && topRect.left < jumpRightEdge + 16;
      if (inLowerViewport && overlapsJumpLane) obstacles.push(topRect);
    }
    const dockRect = dock ? visibleRect(dock) : null;
    if (dock && dockRect && Array.from(dock.children).some((c) => Boolean(visibleRect(c)))) obstacles.push(dockRect);
    for (const card of this.doc.querySelectorAll('[data-testid="agent-input-box"], .surface-composer-card, .surface-composer')) {
      if (card.closest(excluded)) continue;
      const cardRect = visibleRect(card);
      if (cardRect) obstacles.push(cardRect);
    }
    const mascot = this.doc.getElementById('agy-prism-l2-mascot-host');
    // 仅在观察目标引用发生变化时重绑属性观察器，避免每次定位都 disconnect + observe 抖动
    if (win.MutationObserver) {
      const nextTargets: Element[] = [];
      if (dock) {
        nextTargets.push(dock);
        for (const child of Array.from(dock.children)) nextTargets.push(child);
      }
      if (mascot) nextTargets.push(mascot);
      const targetsChanged = nextTargets.length !== this.dockAttrTargets.length
        || nextTargets.some((el, i) => el !== this.dockAttrTargets[i]);
      if (targetsChanged) {
        this.dockAttrObserver?.disconnect();
        this.dockAttrTargets = nextTargets;
        if (nextTargets.length > 0) {
          this.dockAttrObserver ??= new win.MutationObserver(() => this.scheduleJumpPosition());
          if (dock) {
            const options = { attributes: true, attributeFilter: ['hidden', 'style'] };
            this.dockAttrObserver.observe(dock, options);
            for (const child of Array.from(dock.children)) this.dockAttrObserver.observe(child, options);
          }
          if (mascot) this.dockAttrObserver.observe(mascot, { attributes: true, attributeFilter: ['hidden', 'style', 'data-hidden'] });
        }
      }
    }
    const mascotRect = mascot && mascot.getAttribute('data-hidden') !== '1' ? visibleRect(mascot) : null;
    if (mascot && mascotRect) {
      const style = win.getComputedStyle(mascot);
      const base = computeJumpButtonPosition({ viewportWidth: win.innerWidth, viewportHeight: win.innerHeight,
        scrollerRect: this.scroller?.getBoundingClientRect(), obstacleRects: [] });
      const right = win.innerWidth - base.right;
      const width = this.jumpHost.getBoundingClientRect().width || 120;
      if (!(Number(style.opacity) <= 0.05 && style.opacity !== '') && !style.transform?.includes('-9999')
        && mascotRect.right > right - width && mascotRect.right - mascotRect.width < right) obstacles.push(mascotRect);
    }
    const position = computeJumpButtonPosition({ viewportWidth: win.innerWidth, viewportHeight: win.innerHeight,
      scrollerRect: this.scroller?.getBoundingClientRect(), obstacleRects: obstacles, gapPx: 13 });
    // 多留一个像素，避免缩放或小数坐标导致视觉压边。
    this.jumpHost.style.right = `${position.right}px`;
    this.jumpHost.style.bottom = `${position.bottom}px`;
  }
  private removeJump(): void {
    if (this.jumpPositionTimer !== null) clearTimeout(this.jumpPositionTimer);
    this.jumpPositionTimer = null;
    this.dockResizeObserver?.disconnect();
    this.dockResizeObserver = null;
    this.observedDock = null;
    this.dockAttrTargets = [];
    this.dockAttrObserver?.disconnect();
    this.dockAttrObserver = null;
    this.jumpHost?.shadowRoot?.removeEventListener('click', this.onJumpClick);
    this.jumpHost?.remove();
    this.jumpHost = null;
    this.lastJumpThemeKey = '';
    this.lastVisibleJumpRect = null;
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.observer?.disconnect();
    this.observer = null;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    if (this.cooldownTimer !== null) clearTimeout(this.cooldownTimer);
    this.cooldownTimer = null;
    this.cooldownUntil = 0;
    this.cancelCooldownAnchorTimers();
    this.lastTurns.clear();
    this.unbindScroller();
    this.unbindIme?.();
    this.unbindIme = null;
    this.doc?.defaultView?.removeEventListener('resize', this.onResize);
    if (this.doc && typeof this.doc.removeEventListener === 'function') {
      this.doc.removeEventListener('click', this.onFoldedCardClick as EventListener, true);
    }
    this.expandAllHistoryCards();
    this.unmarkAllTurns();
    this.restoreLowSpec();
    this.style?.remove();
    this.style = null;
    this.removeJump();
    this.guard.reset();
  }
}
