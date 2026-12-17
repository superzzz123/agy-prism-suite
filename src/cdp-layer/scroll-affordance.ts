// 用户消息框与主对话输入框的可滚动隐藏内容浅层提示控制器
// 设计遵循 frontend-ui-craft.md 与 Modern Web Guidance（scrollability-affordance-hints）：
// 1. 仅在容器真实存在纵向隐藏内容（scrollHeight > clientHeight + 4）时动态显现，无溢出时零残留；
// 2. 不向宿主 React / Lexical 节点注入任何子 DOM，绝不破坏 contenteditable 选区或 prism 气泡 ::before 细描边；
// 3. 亮暗双态自适应、零背景色块硬边、兼顾可感知细滚动条滑块与 prefers-reduced-motion，dispose() 100% 可逆。

import type { PrismBubbleStyle } from '../shared/types.js';
import type { PrismDomBus } from './dom-bus.js';

export const SCROLL_AFFORDANCE_STYLE_ID = 'agy-prism-l2-scroll-affordance-style';
export const SCROLL_AFFORDANCE_ATTR = 'data-agy-prism-scroll-affordance';
export const SCROLL_AFFORDANCE_MODE_ATTR = 'data-agy-prism-scroll-mode';
export const SCROLL_AFFORDANCE_BEFORE_ATTR = 'data-agy-prism-scroll-before';
export const SCROLL_AFFORDANCE_ROLE_ATTR = 'data-agy-prism-scroll-role';

export type ScrollOverflowEdge = '' | 'top' | 'bottom' | 'both';
export type ScrollAffordanceMode = 'sticky-hint' | 'inset-hint' | 'scrollbar-only';
export type ScrollAffordanceRole = 'composer' | 'user-message';

export interface ScrollOverflowMetrics {
  scrollTop: number;
  clientHeight: number;
  scrollHeight: number;
  thresholdPx?: number;
  paddingTop?: number;
  paddingBottom?: number;
}

export interface ScrollAffordanceStrategyInput {
  role?: ScrollAffordanceRole;
  isContentEditable: boolean;
  isTextarea: boolean;
  display: string;
  flexDirection: string;
  hasFlexGap?: boolean;
  hasBorderY: boolean;
  hasBoxShadow?: boolean;
  isComposerCardRoot?: boolean;
  isPrismBubbleHost: boolean;
}

export interface ScrollAffordanceStrategy {
  mode: ScrollAffordanceMode;
  allowBeforePseudo: boolean;
  allowInsetHint: boolean;
}

export interface ScrollAffordanceOptions {
  enabled: boolean;
  isDark: boolean;
  bubbleStyle?: PrismBubbleStyle;
  domBus?: PrismDomBus | null;
}

const USER_MESSAGE_ROOT_SELECTOR =
  '[data-testid="user-message"], [data-testid="user-message-bubble"], [data-testid="user-message-content"]';
const COMPOSER_ROOT_SELECTOR =
  '.surface-composer-card, [data-testid="agent-input-box"], [data-testid="floating-composer"]';
const EXCLUDED_ANCESTOR_SELECTOR =
  '[id^="agy-prism-"], [data-agy-prism-inline-bar], [data-agy-prism-inline-monitor], [role="menu"], [role="listbox"], [role="dialog"], pre';
const SCROLLABLE_OVERFLOW_RE = /^(?:auto|scroll|overlay)$/i;

/** 计算容器在顶部与底部方向是否仍有被隐藏的可滚动内容（过滤亚像素舍入误差与首尾内边距余量）。 */
export function computeScrollOverflowEdge(metrics: ScrollOverflowMetrics): ScrollOverflowEdge {
  const threshold = Math.max(4, metrics.thresholdPx ?? 6);
  const { scrollTop, clientHeight, scrollHeight } = metrics;
  if (!Number.isFinite(scrollTop) || !Number.isFinite(clientHeight) || !Number.isFinite(scrollHeight)) {
    return '';
  }
  const padTop = Number.isFinite(metrics.paddingTop) ? Math.max(0, metrics.paddingTop as number) : 0;
  const padBottom = Number.isFinite(metrics.paddingBottom) ? Math.max(0, metrics.paddingBottom as number) : 0;
  const topTolerance = Math.max(4, Math.min(16, Math.ceil(padTop) + 4));
  const bottomTolerance = Math.max(4, Math.min(16, Math.ceil(padBottom) + 4));
  const minOverflow = Math.max(threshold, Math.min(16, Math.ceil(padTop + padBottom) + 4));
  if (clientHeight < 24 || scrollHeight - clientHeight <= minOverflow) {
    return '';
  }
  const canUp = scrollTop > topTolerance;
  const canDown = scrollHeight - (scrollTop + clientHeight) > bottomTolerance;
  if (canUp && canDown) return 'both';
  if (canUp) return 'top';
  if (canDown) return 'bottom';
  return '';
}

/**
 * 结合宿主容器角色、布局与编辑态选择零冲突且绝不虚化文字的溢出提示模式：
 * 1. 主输入框与富文本/文本框编辑区禁用 mask-image 渐隐，避免底部/顶部正在阅读或输入的文字被虚化发灰；
 * 2. 无边框无原生投影的编辑/非垂直流容器使用位于文字下方的极浅 inset-hint 内沿微影，否则退回 scrollbar-only；
 * 3. 用户已发送消息等垂直流只读块容器继续使用 sticky-hint 柔和弧影 + 微箭头，并在 prism 气泡下避让 ::before。
 */
export function resolveScrollAffordanceStrategy(
  input: ScrollAffordanceStrategyInput
): ScrollAffordanceStrategy {
  const canUseInsetHint = !input.hasBorderY && !input.hasBoxShadow && !input.isComposerCardRoot;
  if (input.role === 'composer' || input.isContentEditable || input.isTextarea) {
    return {
      mode: canUseInsetHint ? 'inset-hint' : 'scrollbar-only',
      allowBeforePseudo: false,
      allowInsetHint: canUseInsetHint
    };
  }
  const disp = (input.display || '').toLowerCase();
  const dir = (input.flexDirection || '').toLowerCase();
  const isFlexColumn = (disp === 'flex' || disp === 'inline-flex') && dir.startsWith('column');
  const verticalFlow =
    disp === 'block' ||
    disp === 'flow-root' ||
    (isFlexColumn && !input.hasFlexGap);
  if (verticalFlow) {
    return {
      mode: 'sticky-hint',
      allowBeforePseudo: !input.isPrismBubbleHost,
      allowInsetHint: false
    };
  }
  return {
    mode: canUseInsetHint ? 'inset-hint' : 'scrollbar-only',
    allowBeforePseudo: false,
    allowInsetHint: canUseInsetHint
  };
}

function buildChevronSvgDataUri(direction: 'up' | 'down', strokeColor: string): string {
  const path = direction === 'down' ? 'M3 4.5L8 9L13 4.5' : 'M3 9.5L8 5L13 9.5';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="12" viewBox="0 0 16 12" fill="none"><path d="${path}" stroke="${strokeColor}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** 构建克制柔和的可滚动隐藏内容提示 CSS（浅色/深色双态自适应，零文字虚化，尊重减弱动态效果）。 */
export function buildScrollAffordanceCss(isDark: boolean): string {
  const shadowSoft = isDark ? 'rgba(0, 0, 0, 0.34)' : 'rgba(15, 23, 42, 0.085)';
  const shadowTail = isDark ? 'rgba(0, 0, 0, 0.14)' : 'rgba(15, 23, 42, 0.032)';
  const edgeLine = isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(100, 116, 139, 0.20)';
  const insetEdgeLine = isDark ? 'rgba(148, 163, 184, 0.18)' : 'rgba(100, 116, 139, 0.14)';
  const insetShadow = isDark ? 'rgba(0, 0, 0, 0.32)' : 'rgba(15, 23, 42, 0.085)';
  const chevronColor = isDark ? 'rgba(226, 232, 240, 0.56)' : 'rgba(71, 85, 105, 0.48)';
  const thumbBg = isDark ? 'rgba(203, 213, 225, 0.22)' : 'rgba(71, 85, 105, 0.19)';
  const thumbHoverBg = isDark ? 'rgba(226, 232, 240, 0.40)' : 'rgba(51, 65, 85, 0.36)';
  const downChevron = buildChevronSvgDataUri('down', chevronColor);
  const upChevron = buildChevronSvgDataUri('up', chevronColor);

  return `
    /* ===== 可滚动输入与用户消息内容框：浅层隐藏内容提示 ===== */
    [${SCROLL_AFFORDANCE_ATTR}] {
      scrollbar-width: thin;
      scrollbar-color: ${thumbBg} transparent;
    }
    [${SCROLL_AFFORDANCE_ATTR}]::-webkit-scrollbar {
      width: 5px;
      height: 5px;
    }
    [${SCROLL_AFFORDANCE_ATTR}]::-webkit-scrollbar-track {
      background: transparent;
    }
    [${SCROLL_AFFORDANCE_ATTR}]::-webkit-scrollbar-thumb {
      background-color: ${thumbBg};
      border-radius: 999px;
    }
    [${SCROLL_AFFORDANCE_ATTR}]:hover::-webkit-scrollbar-thumb {
      background-color: ${thumbHoverBg};
    }

    /* 主输入框编辑区与非垂直流内层滚动容器：仅在背景层绘制极浅内沿景深，文字保持 100% 锐利零虚化 */
    [${SCROLL_AFFORDANCE_ATTR}="bottom"][${SCROLL_AFFORDANCE_MODE_ATTR}="inset-hint"] {
      box-shadow: inset 0 -1px 0 ${insetEdgeLine}, inset 0 -10px 10px -10px ${insetShadow};
    }
    [${SCROLL_AFFORDANCE_ATTR}="top"][${SCROLL_AFFORDANCE_MODE_ATTR}="inset-hint"] {
      box-shadow: inset 0 1px 0 ${insetEdgeLine}, inset 0 10px 10px -10px ${insetShadow};
    }
    [${SCROLL_AFFORDANCE_ATTR}="both"][${SCROLL_AFFORDANCE_MODE_ATTR}="inset-hint"] {
      box-shadow:
        inset 0 1px 0 ${insetEdgeLine},
        inset 0 10px 10px -10px ${insetShadow},
        inset 0 -1px 0 ${insetEdgeLine},
        inset 0 -10px 10px -10px ${insetShadow};
    }

    /* 块级/纵向滚动容器（含用户消息框与外层滚动盒）：sticky 柔和边缘弧影 + 居中极淡方向微指示，零占位、不拦截点击 */
    [${SCROLL_AFFORDANCE_MODE_ATTR}="sticky-hint"][${SCROLL_AFFORDANCE_ATTR}="bottom"]::after,
    [${SCROLL_AFFORDANCE_MODE_ATTR}="sticky-hint"][${SCROLL_AFFORDANCE_ATTR}="both"]::after {
      content: "";
      display: block;
      flex: 0 0 auto;
      align-self: stretch;
      width: 100%;
      position: sticky;
      bottom: 0;
      left: 0;
      right: 0;
      height: 22px;
      margin-top: -22px;
      pointer-events: none;
      z-index: 2;
      background-image:
        url("${downChevron}"),
        linear-gradient(90deg, transparent 22%, ${edgeLine} 50%, transparent 78%),
        radial-gradient(ellipse 78% 100% at 50% 100%, ${shadowSoft} 0%, ${shadowTail} 56%, transparent 100%);
      background-repeat: no-repeat, no-repeat, no-repeat;
      background-position: center bottom 2px, center bottom 0px, center bottom;
      background-size: 14px 10px, 44% 1px, 100% 100%;
      opacity: 1;
      transition: opacity 160ms ease-out;
    }

    [${SCROLL_AFFORDANCE_MODE_ATTR}="sticky-hint"][${SCROLL_AFFORDANCE_BEFORE_ATTR}="1"][${SCROLL_AFFORDANCE_ATTR}="top"]::before,
    [${SCROLL_AFFORDANCE_MODE_ATTR}="sticky-hint"][${SCROLL_AFFORDANCE_BEFORE_ATTR}="1"][${SCROLL_AFFORDANCE_ATTR}="both"]::before {
      content: "";
      display: block;
      flex: 0 0 auto;
      align-self: stretch;
      width: 100%;
      position: sticky;
      top: 0;
      left: 0;
      right: 0;
      height: 18px;
      margin-bottom: -18px;
      pointer-events: none;
      z-index: 2;
      background-image:
        url("${upChevron}"),
        linear-gradient(90deg, transparent 26%, ${edgeLine} 50%, transparent 74%),
        radial-gradient(ellipse 74% 100% at 50% 0%, ${shadowSoft} 0%, ${shadowTail} 52%, transparent 100%);
      background-repeat: no-repeat, no-repeat, no-repeat;
      background-position: center top 1px, center top 0px, center top;
      background-size: 13px 9px, 38% 1px, 100% 100%;
      opacity: 0.92;
      transition: opacity 160ms ease-out;
    }

    @media (prefers-reduced-motion: reduce) {
      [${SCROLL_AFFORDANCE_MODE_ATTR}="sticky-hint"]::after,
      [${SCROLL_AFFORDANCE_MODE_ATTR}="sticky-hint"]::before {
        transition: none !important;
      }
    }
  `;
}

/**
 * 可滚动用户消息框与主输入框的隐藏内容浅层提示控制器（零子节点侵入、被动滚动同步、100% 可逆）。
 * @author wangrong
 */
export class ScrollAffordanceController {
  private opts: ScrollAffordanceOptions;
  private styleEl: HTMLStyleElement | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private unsubDomBus: (() => void) | null = null;
  private scanTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingScrollTargets = new Set<HTMLElement>();
  private scrollRaf: number | null = null;
  private readonly tracked = new Map<HTMLElement, ScrollAffordanceRole>();
  private readonly hostShadowCache = new WeakMap<HTMLElement, boolean>();
  private readonly disposers: Array<() => void> = [];
  private started = false;
  private disposed = false;

  constructor(opts: ScrollAffordanceOptions) {
    this.opts = { ...opts };
  }

  public start(): void {
    if (this.disposed || this.started || typeof document === 'undefined') return;
    if (!this.opts.enabled) return;
    this.started = true;
    this.ensureStyle();

    const onScroll = (ev: Event) => {
      if (this.disposed || !this.opts.enabled) return;
      const target = ev.target;
      if (!(target instanceof HTMLElement)) return;
      if (this.tracked.has(target)) {
        this.queueTargetRefresh(target);
        return;
      }
      const role = this.resolveElementRole(target);
      if (role) {
        this.trackElement(target, role);
        this.queueTargetRefresh(target);
      }
    };

    const onInput = (ev: Event) => {
      if (this.disposed || !this.opts.enabled) return;
      const target = ev.target;
      if (!(target instanceof Element)) return;
      if (target.closest(COMPOSER_ROOT_SELECTOR)) {
        this.scheduleScan(60);
      }
    };

    const onKeyUp = (ev: KeyboardEvent) => {
      if (this.disposed || !this.opts.enabled) return;
      if (ev.isComposing || ev.keyCode === 229) return;
      if (
        ev.key !== 'ArrowUp' &&
        ev.key !== 'ArrowDown' &&
        ev.key !== 'PageUp' &&
        ev.key !== 'PageDown' &&
        ev.key !== 'Home' &&
        ev.key !== 'End' &&
        ev.key !== 'Enter' &&
        ev.key !== 'Backspace' &&
        ev.key !== 'Delete'
      ) {
        return;
      }
      const target = ev.target;
      if (!(target instanceof Element)) return;
      if (target.closest(COMPOSER_ROOT_SELECTOR)) {
        this.scheduleScan(50);
      }
    };

    const onResize = () => {
      if (!this.disposed && this.opts.enabled) {
        this.scheduleScan(140);
      }
    };

    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    document.addEventListener('input', onInput, { capture: true, passive: true });
    document.addEventListener('keyup', onKeyUp, { capture: true, passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    this.disposers.push(() => {
      document.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('input', onInput, true);
      document.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('resize', onResize);
    });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        if (this.disposed || !this.opts.enabled) return;
        for (const entry of entries) {
          if (entry.target instanceof HTMLElement && this.tracked.has(entry.target)) {
            this.queueTargetRefresh(entry.target);
          }
        }
      });
    }

    if (this.opts.domBus) {
      this.unsubDomBus = this.opts.domBus.subscribe((records) => {
        if (this.disposed || !this.opts.enabled) return;
        let relevant = false;
        for (let i = 0; i < records.length; i += 1) {
          const rec = records[i];
          const target = rec.target instanceof Element ? rec.target : rec.target.parentElement;
          if (!target) continue;
          if (target.closest?.('[id^="agy-prism-"], [data-testid="agent-response"]')) continue;
          if (rec.type === 'attributes' && rec.attributeName?.startsWith('data-agy-prism-scroll-')) continue;
          relevant = true;
          break;
        }
        if (relevant) this.scheduleScan(180);
      });
    }

    this.scan();
  }

  private detachRuntime(): void {
    this.started = false;
    if (this.scanTimer !== null) {
      clearTimeout(this.scanTimer);
      this.scanTimer = null;
    }
    if (this.scrollRaf !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(this.scrollRaf);
      this.scrollRaf = null;
    }
    this.pendingScrollTargets.clear();
    this.unsubDomBus?.();
    this.unsubDomBus = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    while (this.disposers.length > 0) {
      try {
        this.disposers.pop()?.();
      } catch {
        // 忽略清理异常
      }
    }
    this.clearAllAttributes();
    this.tracked.clear();
    this.styleEl?.remove();
    this.styleEl = null;
  }

  public updateOptions(next: Partial<ScrollAffordanceOptions>): void {
    if (this.disposed) return;
    const prevBubble = this.opts.bubbleStyle;
    const prevDark = this.opts.isDark;
    const prevEnabled = this.opts.enabled;
    this.opts = { ...this.opts, ...next };
    if (!this.opts.enabled) {
      this.detachRuntime();
      return;
    }
    if (!this.started) {
      this.start();
      return;
    }
    if (!prevEnabled || prevDark !== this.opts.isDark || !this.styleEl?.isConnected) {
      this.ensureStyle();
    }
    if (prevBubble !== this.opts.bubbleStyle || !prevEnabled) {
      this.scheduleScan(40);
    }
  }

  public scan(): void {
    if (this.disposed || !this.opts.enabled || typeof document === 'undefined') return;
    this.pruneDisconnected();

    const activeFound = new Map<HTMLElement, ScrollAffordanceRole>();
    this.collectFromRoots(USER_MESSAGE_ROOT_SELECTOR, 'user-message', activeFound);
    this.collectFromRoots(COMPOSER_ROOT_SELECTOR, 'composer', activeFound);

    const refreshList: Array<{ el: HTMLElement; role: ScrollAffordanceRole; isActive: boolean }> = [];
    for (const [el, role] of activeFound) {
      this.trackElement(el, role);
      refreshList.push({ el, role, isActive: true });
    }
    for (const [el, role] of Array.from(this.tracked.entries())) {
      if (!activeFound.has(el)) {
        refreshList.push({ el, role, isActive: false });
      }
    }
    this.refreshBatch(refreshList);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.detachRuntime();
    if (typeof document !== 'undefined') {
      document.getElementById(SCROLL_AFFORDANCE_STYLE_ID)?.remove();
    }
  }

  private ensureStyle(): void {
    if (typeof document === 'undefined' || !document.head) return;
    let el = this.styleEl && this.styleEl.isConnected
      ? this.styleEl
      : (document.getElementById(SCROLL_AFFORDANCE_STYLE_ID) as HTMLStyleElement | null);
    if (!el) {
      el = document.createElement('style');
      el.id = SCROLL_AFFORDANCE_STYLE_ID;
      el.setAttribute('data-agy-prism-style', '1');
      document.head.appendChild(el);
    }
    el.textContent = buildScrollAffordanceCss(this.opts.isDark);
    this.styleEl = el;
  }

  private scheduleScan(delayMs: number): void {
    if (this.scanTimer !== null || this.disposed) return;
    this.scanTimer = setTimeout(() => {
      this.scanTimer = null;
      this.scan();
    }, delayMs);
  }

  private queueTargetRefresh(el: HTMLElement): void {
    this.pendingScrollTargets.add(el);
    if (this.scrollRaf !== null) return;
    const flushBatch = () => {
      const batch = Array.from(this.pendingScrollTargets);
      this.pendingScrollTargets.clear();
      const items: Array<{ el: HTMLElement; role: ScrollAffordanceRole; isActive: boolean }> = [];
      for (const node of batch) {
        if (!node.isConnected) {
          this.untrackElement(node);
          continue;
        }
        const role = this.tracked.get(node);
        if (role) items.push({ el: node, role, isActive: true });
      }
      if (items.length > 0) this.refreshBatch(items);
    };
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      this.scrollRaf = window.requestAnimationFrame(() => {
        this.scrollRaf = null;
        flushBatch();
      });
    } else {
      flushBatch();
    }
  }

  private resolveElementRole(el: HTMLElement): ScrollAffordanceRole | null {
    if (el.closest(EXCLUDED_ANCESTOR_SELECTOR)) return null;
    if (el.closest(USER_MESSAGE_ROOT_SELECTOR)) return 'user-message';
    if (el.closest(COMPOSER_ROOT_SELECTOR)) {
      if (
        el.matches('[data-lexical-editor], [contenteditable="true"], textarea') ||
        Boolean(el.querySelector('[data-lexical-editor], [contenteditable="true"], textarea'))
      ) {
        return 'composer';
      }
    }
    return null;
  }

  private isEligibleScroller(el: HTMLElement, role: ScrollAffordanceRole): boolean {
    if (!el.isConnected) return false;
    if (el.closest(EXCLUDED_ANCESTOR_SELECTOR)) return false;
    if (el.scrollHeight - el.clientHeight <= 4 || el.clientHeight < 24) return false;
    if (role === 'composer') {
      const hasEditor =
        el.matches('[data-lexical-editor], [contenteditable="true"], textarea') ||
        Boolean(el.querySelector('[data-lexical-editor], [contenteditable="true"], textarea'));
      if (!hasEditor) return false;
    }
    if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') return false;
    const cs = window.getComputedStyle(el);
    if (!cs || cs.display === 'none' || cs.visibility === 'hidden') return false;
    return SCROLLABLE_OVERFLOW_RE.test(cs.overflowY || '');
  }

  private collectFromRoots(
    rootSelector: string,
    role: ScrollAffordanceRole,
    out: Map<HTMLElement, ScrollAffordanceRole>
  ): void {
    const roots = document.querySelectorAll<HTMLElement>(rootSelector);
    for (let i = 0; i < roots.length; i += 1) {
      const root = roots[i];
      if (root.closest(EXCLUDED_ANCESTOR_SELECTOR)) continue;
      // 检查根自身及内部常见滚动子节点，避免对整页全树扫描
      const candidates: HTMLElement[] = [root];
      const descendants = root.querySelectorAll<HTMLElement>(
        'div, section, textarea, [data-lexical-editor], [contenteditable="true"]'
      );
      for (let j = 0; j < descendants.length; j += 1) {
        candidates.push(descendants[j]);
      }
      const matched: HTMLElement[] = [];
      for (const cand of candidates) {
        if (this.isEligibleScroller(cand, role)) {
          matched.push(cand);
        }
      }
      // 同一消息框或输入框内若父子同时命中，仅标记最内层实际滚动容器，防止双层叠影
      const innermost = matched.filter((el) => !matched.some((other) => other !== el && el.contains(other)));
      for (const el of innermost) {
        out.set(el, role);
      }
    }
  }

  private trackElement(el: HTMLElement, role: ScrollAffordanceRole): void {
    if (!this.tracked.has(el)) {
      this.tracked.set(el, role);
      try {
        this.resizeObserver?.observe(el);
      } catch {
        // 忽略受限环境观察异常
      }
    }
  }

  private untrackElement(el: HTMLElement): void {
    this.tracked.delete(el);
    try {
      this.resizeObserver?.unobserve(el);
    } catch {
      // 忽略清理异常
    }
    this.clearElementAttributes(el);
  }

  private pruneDisconnected(): void {
    for (const el of Array.from(this.tracked.keys())) {
      if (!el.isConnected) {
        this.untrackElement(el);
      }
    }
  }

  private readRefreshPlan(
    el: HTMLElement,
    role: ScrollAffordanceRole
  ): { el: HTMLElement; edge: ScrollOverflowEdge; finalMode: ScrollAffordanceMode; allowBeforePseudo: boolean; role: ScrollAffordanceRole } | null {
    if (!el.isConnected) return null;
    if (el.closest(EXCLUDED_ANCESTOR_SELECTOR)) return null;
    if (el.scrollHeight - el.clientHeight <= 4 || el.clientHeight < 24) return null;
    if (role === 'composer') {
      const hasEditor =
        el.matches('[data-lexical-editor], [contenteditable="true"], textarea') ||
        Boolean(el.querySelector('[data-lexical-editor], [contenteditable="true"], textarea'));
      if (!hasEditor) return null;
    }
    if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') return null;
    const cs = window.getComputedStyle(el);
    if (!cs || cs.display === 'none' || cs.visibility === 'hidden') return null;
    if (!SCROLLABLE_OVERFLOW_RE.test(cs.overflowY || '')) return null;
    const paddingTop = Number.parseFloat(cs.paddingTop || '0') || 0;
    const paddingBottom = Number.parseFloat(cs.paddingBottom || '0') || 0;
    const edge = computeScrollOverflowEdge({
      scrollTop: el.scrollTop,
      clientHeight: el.clientHeight,
      scrollHeight: el.scrollHeight,
      paddingTop,
      paddingBottom
    });
    if (!edge) return null;
    const borderTop = Number.parseFloat(cs.borderTopWidth || '0') || 0;
    const borderBottom = Number.parseFloat(cs.borderBottomWidth || '0') || 0;
    const isAlreadyInsetHint = el.getAttribute(SCROLL_AFFORDANCE_MODE_ATTR) === 'inset-hint';
    let hasNativeBoxShadow: boolean;
    if (isAlreadyInsetHint) {
      hasNativeBoxShadow = this.hostShadowCache.get(el) ?? false;
    } else {
      hasNativeBoxShadow = Boolean(cs.boxShadow && cs.boxShadow !== 'none');
      this.hostShadowCache.set(el, hasNativeBoxShadow);
    }
    const rowGapPx = Number.parseFloat(cs.rowGap || cs.gap || '0') || 0;
    const isComposerCardRoot = el.matches(COMPOSER_ROOT_SELECTOR);
    const isPrismBubbleHost =
      this.opts.bubbleStyle === 'prism' && el.getAttribute('data-testid') === 'user-message-bubble';
    const strategy = resolveScrollAffordanceStrategy({
      role,
      isContentEditable: el.isContentEditable || el.getAttribute('contenteditable') === 'true',
      isTextarea: el.tagName === 'TEXTAREA',
      display: cs.display || 'block',
      flexDirection: cs.flexDirection || 'row',
      hasFlexGap: rowGapPx > 0,
      hasBorderY: borderTop > 0 || borderBottom > 0,
      hasBoxShadow: hasNativeBoxShadow,
      isComposerCardRoot,
      isPrismBubbleHost
    });
    const finalMode: ScrollAffordanceMode =
      strategy.mode === 'sticky-hint'
        ? 'sticky-hint'
        : strategy.allowInsetHint
          ? 'inset-hint'
          : 'scrollbar-only';
    return { el, edge, finalMode, allowBeforePseudo: strategy.allowBeforePseudo, role };
  }

  /** 先统一读布局/样式、再统一写属性，消除 N 次读写交替强制回流。 */
  private refreshBatch(items: ReadonlyArray<{ el: HTMLElement; role: ScrollAffordanceRole; isActive: boolean }>): void {
    const plans = items.map((item) => ({
      el: item.el,
      isActive: item.isActive,
      plan: this.readRefreshPlan(item.el, item.role)
    }));
    for (const { el, isActive, plan } of plans) {
      if (!plan) {
        if (!isActive) this.untrackElement(el);
        else this.clearElementAttributes(el);
        continue;
      }
      if (el.getAttribute(SCROLL_AFFORDANCE_ATTR) !== plan.edge) {
        el.setAttribute(SCROLL_AFFORDANCE_ATTR, plan.edge);
      }
      if (el.getAttribute(SCROLL_AFFORDANCE_MODE_ATTR) !== plan.finalMode) {
        el.setAttribute(SCROLL_AFFORDANCE_MODE_ATTR, plan.finalMode);
      }
      if (el.getAttribute(SCROLL_AFFORDANCE_ROLE_ATTR) !== plan.role) {
        el.setAttribute(SCROLL_AFFORDANCE_ROLE_ATTR, plan.role);
      }
      if (plan.finalMode === 'sticky-hint' && plan.allowBeforePseudo) {
        if (el.getAttribute(SCROLL_AFFORDANCE_BEFORE_ATTR) !== '1') {
          el.setAttribute(SCROLL_AFFORDANCE_BEFORE_ATTR, '1');
        }
      } else if (el.hasAttribute(SCROLL_AFFORDANCE_BEFORE_ATTR)) {
        el.removeAttribute(SCROLL_AFFORDANCE_BEFORE_ATTR);
      }
    }
  }

  private clearElementAttributes(el: HTMLElement): void {
    el.removeAttribute(SCROLL_AFFORDANCE_ATTR);
    el.removeAttribute(SCROLL_AFFORDANCE_MODE_ATTR);
    el.removeAttribute(SCROLL_AFFORDANCE_BEFORE_ATTR);
    el.removeAttribute(SCROLL_AFFORDANCE_ROLE_ATTR);
  }

  private clearAllAttributes(): void {
    for (const el of this.tracked.keys()) {
      this.clearElementAttributes(el);
    }
    if (typeof document !== 'undefined') {
      for (const stale of document.querySelectorAll<HTMLElement>(`[${SCROLL_AFFORDANCE_ATTR}]`)) {
        this.clearElementAttributes(stale);
      }
    }
  }
}
