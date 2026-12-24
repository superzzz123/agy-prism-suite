// 模型选择按钮悬停「长按弹出元素选择器」提示控制器
// 策略：原生 Tooltip（如「选择模型 ⌘/」）无缝融合优先，若宿主未弹出原生 Tooltip 则自动启用 Shadow DOM 轻量化兜底胶囊，
// 严格保证界面最多只有一个提示气泡、零重叠遮挡、遵守 prefers-reduced-motion 与 WCAG 1.4.13。

export const HOLD_HINT_ATTR = 'data-agy-prism-hold-hint';
export const HOLD_HINT_HOST_ID = 'agy-prism-l2-hold-hint-host';

export interface ModelHoldHintOptions {
  isEnabled: () => boolean;
  isDark: () => boolean;
  getLocale: () => string;
  isMotionEnabled: () => boolean;
  isBusyOrBlocked: () => boolean;
  findModelTrigger: (ev: Event) => HTMLElement | null;
}

const MODEL_TOOLTIP_TEXT_RE =
  /^(?:(?:select|switch)\s+model|选择模型|選擇模型|切换模型|切換模型|模型选择|模型選擇)(?:\s*(?:[⌘⌃⌥⇧/·•|+()（）-]|[a-z0-9]{1,6}))*$/i;

const NATIVE_TOOLTIP_SELECTOR = [
  '[role="tooltip"]',
  '[data-base-ui-portal] [data-popup]',
  '[data-base-ui-portal] [data-side] > [data-open]',
  '[data-floating-ui-portal] [role="tooltip"]',
  '[data-radix-popper-content-wrapper] [role="tooltip"]'
].join(',');

/** 判定气泡纯文本是否属于模型选择按钮的原生 Tooltip（如「选择模型 ⌘/」「Select model ⌘/」） */
export function isModelTooltipText(rawText: string): boolean {
  const normalized = rawText.replace(/\s+/g, ' ').trim();
  if (!normalized || normalized.length > 42) return false;
  return MODEL_TOOLTIP_TEXT_RE.test(normalized);
}

/** 结合原生气泡语言与插件语言配置生成紧凑的长按提示文案 */
export function resolveHoldHintText(nativeTooltipText: string, locale: string): string {
  const lc = (locale || '').toLowerCase();
  if (lc.startsWith('en')) {
    return 'Hold for Element Lab';
  }
  const text = nativeTooltipText.trim();
  if (/選擇模型|切換模型|模型選擇/.test(text)) return '長按元素選擇器';
  if (/选择模型|切换模型|模型选择/.test(text)) return '长按元素选择器';
  if (/^(?:select|switch)\s+model/i.test(text)) return 'Hold for Element Lab';

  if (lc.startsWith('zh-tw') || lc.startsWith('zh-hk') || lc.startsWith('zh-hant')) {
    return '長按打開元素選擇器';
  }
  return '长按打开元素选择器';
}

/** 定位原生 Tooltip 内部承载标题与快捷键的最内层行容器，确保附加徽标与「选择模型 ⌘/」同行垂直居中 */
export function resolveNativeTooltipInlineHost(tooltipEl: HTMLElement): HTMLElement {
  let cur: HTMLElement = tooltipEl;
  for (let depth = 0; depth < 3; depth++) {
    const childElements = Array.from(cur.children).filter(
      (n): n is HTMLElement => n instanceof HTMLElement && !n.hasAttribute(HOLD_HINT_ATTR)
    );
    const hasDirectNonEmptyText = Array.from(cur.childNodes).some(
      (n) => n.nodeType === 3 && Boolean((n.nodeValue || '').trim())
    );
    if (hasDirectNonEmptyText || childElements.length !== 1) break;
    const only = childElements[0];
    const tag = only.tagName.toUpperCase();
    if (tag === 'KBD' || tag === 'SVG' || tag === 'CODE') break;
    if (tag === 'SPAN' && only.childNodes.length <= 1) break;
    cur = only;
  }
  return cur;
}

/** 提取去除插件自身追加提示后的原生 Tooltip 文本 */
function readCleanNativeTooltipText(el: HTMLElement): string {
  const clone = el.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(`[${HOLD_HINT_ATTR}]`).forEach((n) => n.remove());
  return (clone.textContent || '').replace(/\s+/g, ' ').trim();
}

export function buildHoldHintHostCss(isDark: boolean): string {
  const divider = isDark ? 'rgba(148, 163, 184, 0.34)' : 'rgba(100, 116, 139, 0.30)';
  const fg = isDark ? '#c4b5fd' : '#6366f1';
  const star = isDark ? '#38bdf8' : '#7c3aed';
  return `
  [${HOLD_HINT_ATTR}="1"] {
    display: inline-flex !important;
    align-items: center !important;
    gap: 3px !important;
    margin-left: 7px !important;
    padding-left: 7px !important;
    border-left: 1px solid ${divider} !important;
    color: ${fg} !important;
    font-size: 0.92em !important;
    font-weight: 500 !important;
    line-height: 1.2 !important;
    white-space: nowrap !important;
    letter-spacing: 0.01em !important;
    vertical-align: middle !important;
  }
  [${HOLD_HINT_ATTR}="1"] .agy-prism-hold-hint-star {
    color: ${star} !important;
    font-size: 0.9em !important;
    line-height: 1 !important;
  }`;
}

function buildFallbackTooltipShadowCss(isDark: boolean, motionEnabled: boolean): string {
  const bg = isDark ? '#1e2230' : '#ffffff';
  const border = isDark ? 'rgba(148, 163, 184, 0.24)' : 'rgba(148, 163, 184, 0.32)';
  const shadow = isDark
    ? '0 8px 24px -6px rgba(0, 0, 0, 0.60), 0 0 0 1px rgba(139, 92, 246, 0.16)'
    : '0 8px 22px -6px rgba(15, 23, 42, 0.16), 0 0 0 1px rgba(99, 102, 241, 0.10)';
  const text = isDark ? '#e2e8f0' : '#334155';
  const accent = isDark ? '#c4b5fd' : '#6366f1';
  const star = isDark ? '#38bdf8' : '#7c3aed';

  return `
    *, *::before, *::after { box-sizing: border-box; }
    @keyframes hintFadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes hintFloatIn {
      from { opacity: 0; transform: translate(-50%, 4px) scale(0.96); }
      to { opacity: 1; transform: translate(-50%, 0) scale(1); }
    }
    .hold-hint-pop {
      position: fixed;
      inset: auto;
      margin: 0;
      padding: 5px 11px;
      border-radius: 9999px;
      background: ${bg};
      border: 1px solid ${border};
      box-shadow: ${shadow};
      color: ${text};
      font: 500 12px/1.25 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      white-space: nowrap;
      pointer-events: auto;
      transform: translate(-50%, 0);
      z-index: 2147483040;
      animation: hintFadeIn 130ms ease-out forwards;
    }
    ${
      motionEnabled
        ? `@media (prefers-reduced-motion: no-preference) {
      .hold-hint-pop {
        animation: hintFloatIn 170ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
    }`
        : ''
    }
    .hold-hint-pop .star {
      color: ${star};
      font-size: 11px;
      line-height: 1;
    }
    .hold-hint-pop .accent {
      color: ${accent};
    }
  `;
}

export class ModelHoldHintController {
  private hoveredTrigger: HTMLElement | null = null;
  private hoveringFallback = false;
  private fallbackHost: HTMLElement | null = null;
  private fallbackShowTimer: ReturnType<typeof setTimeout> | null = null;
  private fallbackHideTimer: ReturnType<typeof setTimeout> | null = null;
  private portalObserver: MutationObserver | null = null;
  private scanScheduled = false;
  private readonly enhancedTooltips = new Set<HTMLElement>();
  private readonly disposers: Array<() => void> = [];
  private destroyed = false;

  constructor(private readonly opts: ModelHoldHintOptions) {}

  public start(): void {
    if (this.destroyed || typeof document === 'undefined' || typeof window === 'undefined') return;

    const onPointerOver = (ev: Event) => {
      if (!this.opts.isEnabled() || this.opts.isBusyOrBlocked()) return;
      const trigger = this.opts.findModelTrigger(ev);
      if (!trigger) return;
      this.enterTrigger(trigger);
    };

    const onPointerOut = (ev: Event) => {
      if (!this.hoveredTrigger) return;
      const pe = ev as PointerEvent;
      const target = pe.target instanceof Element ? pe.target : null;
      if (!target || !this.hoveredTrigger.contains(target)) return;
      const related = pe.relatedTarget instanceof Node ? pe.relatedTarget : null;
      if (related && this.hoveredTrigger.contains(related)) return;
      if (related && this.fallbackHost && this.fallbackHost.contains(related)) return;
      this.leaveTrigger();
    };

    const onFocusIn = (ev: Event) => {
      if (!this.opts.isEnabled() || this.opts.isBusyOrBlocked()) return;
      const trigger = this.opts.findModelTrigger(ev);
      if (!trigger) return;
      // 仅对键盘聚焦（:focus-visible）自动展示提示，避免鼠标点击释放后的焦点误弹
      let focusVisible = false;
      try {
        focusVisible = trigger.matches(':focus-visible');
      } catch {
        focusVisible = false;
      }
      if (!focusVisible) return;
      this.enterTrigger(trigger);
    };

    const onFocusOut = (ev: Event) => {
      if (!this.hoveredTrigger) return;
      const target = ev.target instanceof Element ? ev.target : null;
      if (target && this.hoveredTrigger.contains(target)) {
        this.leaveTrigger();
      }
    };

    const onKeyDown = (ev: Event) => {
      if ((ev as KeyboardEvent).key === 'Escape') {
        this.hideFallbackTooltip();
      }
    };

    const onTransientDismiss = () => {
      if (this.fallbackHost || this.fallbackShowTimer !== null) {
        this.dismissTransientHint();
      }
    };

    const onPointerDown = (ev: Event) => {
      if (!this.fallbackHost && this.fallbackShowTimer === null) return;
      const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [];
      if (this.fallbackHost && path.includes(this.fallbackHost)) return;
      this.dismissTransientHint();
    };

    const add = (target: EventTarget, type: string, fn: EventListener, options: boolean | AddEventListenerOptions = true) => {
      target.addEventListener(type, fn, options);
      const capture = typeof options === 'boolean' ? options : Boolean(options.capture);
      this.disposers.push(() => target.removeEventListener(type, fn, capture));
    };

    add(document, 'pointerover', onPointerOver, true);
    add(document, 'pointerout', onPointerOut, true);
    add(document, 'pointerdown', onPointerDown, true);
    add(document, 'focusin', onFocusIn, true);
    add(document, 'focusout', onFocusOut, true);
    add(window, 'keydown', onKeyDown, true);
    add(window, 'scroll', onTransientDismiss, { capture: true, passive: true });
    add(window, 'wheel', onTransientDismiss, { capture: true, passive: true });
    add(window, 'blur', onTransientDismiss, false);

    if (typeof MutationObserver !== 'undefined' && document.body) {
      this.portalObserver = new MutationObserver(() => {
        if (!this.opts.isEnabled()) {
          this.removeAllNativeBadges();
          this.hideFallbackTooltip();
          return;
        }
        if (this.fallbackHost && (!this.hoveredTrigger || !this.hoveredTrigger.isConnected)) {
          this.dismissTransientHint();
        }
        this.scheduleNativeTooltipScan();
      });
      this.portalObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-open', 'data-closed', 'hidden', 'aria-hidden']
      });
    }
  }

  /** 开始按压、打开菜单或打开元素选择器时立刻收起兜底提示，避免视觉干扰 */
  public dismissTransientHint(): void {
    this.clearTimers();
    this.hideFallbackTooltip();
  }

  /** 扫描页面中当前可见的模型按钮原生 Tooltip 并无缝融合长按提示 */
  public scanNativeTooltips(): number {
    if (this.destroyed || typeof document === 'undefined') return 0;
    if (!this.opts.isEnabled() || this.opts.isBusyOrBlocked()) {
      this.removeAllNativeBadges();
      this.hideFallbackTooltip();
      return 0;
    }

    this.pruneDisconnectedBadges();
    const candidates = Array.from(document.querySelectorAll<HTMLElement>(NATIVE_TOOLTIP_SELECTOR)).filter((el) =>
      this.isValidModelTooltipElement(el)
    );
    // 若存在嵌套命中（如 [data-open] 内嵌 [role="tooltip"]），只增强最内层候选，绝不重复注入双徽标
    const innermost = candidates.filter((el) => !candidates.some((other) => other !== el && el.contains(other)));
    let matchedCount = 0;

    for (const el of innermost) {
      matchedCount++;
      this.enhanceNativeTooltip(el);
    }

    // 原生 Tooltip 已经出现时立即隐藏兜底气泡，确保界面永远只有单个提示气泡
    if (matchedCount > 0) {
      this.clearShowTimer();
      this.hideFallbackTooltip();
    }
    return matchedCount;
  }

  public destroy(): void {
    this.destroyed = true;
    this.clearTimers();
    this.hideFallbackTooltip();
    this.removeAllNativeBadges();
    this.portalObserver?.disconnect();
    this.portalObserver = null;
    while (this.disposers.length > 0) {
      try {
        this.disposers.pop()?.();
      } catch {
        // 忽略清理异常
      }
    }
    this.hoveredTrigger = null;
  }

  private enterTrigger(trigger: HTMLElement): void {
    this.clearHideTimer();
    this.hoveredTrigger = trigger;
    const nativeMatched = this.scanNativeTooltips();
    if (nativeMatched > 0) return;

    // 等待宿主原生 Tooltip 先行出现（约 420ms）；若宿主未弹出，则展示 Shadow DOM 轻量兜底胶囊
    this.clearShowTimer();
    this.fallbackShowTimer = setTimeout(() => {
      this.fallbackShowTimer = null;
      if (this.destroyed || !this.hoveredTrigger || !this.hoveredTrigger.isConnected) return;
      if (!this.opts.isEnabled() || this.opts.isBusyOrBlocked()) return;
      if (this.scanNativeTooltips() > 0) return;
      this.showFallbackTooltip(this.hoveredTrigger);
    }, 420);
  }

  private leaveTrigger(): void {
    this.clearShowTimer();
    this.hoveredTrigger = null;
    this.clearHideTimer();
    this.fallbackHideTimer = setTimeout(() => {
      this.fallbackHideTimer = null;
      if (!this.hoveringFallback && !this.hoveredTrigger) {
        this.hideFallbackTooltip();
      }
    }, 120);
  }

  private scheduleNativeTooltipScan(): void {
    if (this.scanScheduled || this.destroyed) return;
    this.scanScheduled = true;
    queueMicrotask(() => {
      this.scanScheduled = false;
      if (!this.destroyed) {
        this.scanNativeTooltips();
      }
    });
  }

  private isValidModelTooltipElement(el: HTMLElement): boolean {
    if (!el.isConnected) return false;
    if (el.hasAttribute('data-closed') || el.hasAttribute('data-ending-style') || el.hasAttribute('hidden')) {
      return false;
    }
    if (el.getAttribute('aria-hidden') === 'true') return false;
    const role = el.getAttribute('role') || '';
    if (role === 'menu' || role === 'listbox' || role === 'dialog') return false;
    if (el.closest(`#${HOLD_HINT_HOST_ID}, [data-agy-prism-inline-monitor], [data-agy-prism-model-menu-effort]`)) {
      return false;
    }
    if (el.querySelector('[role="option"], [role="menuitem"], [data-agy-prism-model-menu-effort]')) {
      return false;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      if (rect.height < 14 || rect.height > 68 || rect.width < 36 || rect.width > 520) {
        return false;
      }
    }

    const cleanText = readCleanNativeTooltipText(el);
    if (!isModelTooltipText(cleanText)) return false;

    // 避免同时命中嵌套的父/子候选节点，保留最具体的那个
    if (el.querySelector(`[${HOLD_HINT_ATTR}]`)) {
      return true;
    }
    return true;
  }

  private enhanceNativeTooltip(el: HTMLElement): void {
    const cleanText = readCleanNativeTooltipText(el);
    const label = resolveHoldHintText(cleanText, this.opts.getLocale());
    const existing = el.querySelector<HTMLElement>(`[${HOLD_HINT_ATTR}="1"]`);
    if (existing) {
      const txtNode = existing.querySelector<HTMLElement>('.agy-prism-hold-hint-text');
      if (txtNode && txtNode.textContent !== label) {
        txtNode.textContent = label;
      }
      this.enhancedTooltips.add(el);
      return;
    }

    const container = resolveNativeTooltipInlineHost(el);
    const badge = document.createElement('span');
    badge.setAttribute(HOLD_HINT_ATTR, '1');
    badge.innerHTML = `<span class="agy-prism-hold-hint-star" aria-hidden="true">✦</span><span class="agy-prism-hold-hint-text"></span>`;
    const txtSpan = badge.querySelector<HTMLElement>('.agy-prism-hold-hint-text');
    if (txtSpan) txtSpan.textContent = label;
    container.appendChild(badge);
    this.enhancedTooltips.add(el);
  }

  private showFallbackTooltip(triggerEl: HTMLElement): void {
    this.hideFallbackTooltip();
    const rect = triggerEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const host = document.createElement('div');
    host.id = HOLD_HINT_HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483040;pointer-events:none;';
    const shadow = host.attachShadow({ mode: 'open' });
    const label = resolveHoldHintText('', this.opts.getLocale());
    const cx = Math.max(88, Math.min(window.innerWidth - 88, rect.left + rect.width * 0.5));
    const top = Math.max(10, rect.top - 34);

    shadow.innerHTML = `
      <style>${buildFallbackTooltipShadowCss(this.opts.isDark(), this.opts.isMotionEnabled())}</style>
      <div class="hold-hint-pop" role="tooltip" style="left:${Math.round(cx)}px;top:${Math.round(top)}px;">
        <span class="star" aria-hidden="true">✦</span>
        <span class="accent"></span>
      </div>
    `;
    const popEl = shadow.querySelector<HTMLElement>('.hold-hint-pop');
    const accentEl = shadow.querySelector<HTMLElement>('.accent');
    if (accentEl) accentEl.textContent = label;

    // 遵守 WCAG 1.4.13 Hoverable：允许鼠标移到提示气泡上阅读而不立即消失
    if (popEl) {
      popEl.addEventListener('pointerenter', () => {
        this.hoveringFallback = true;
        this.clearHideTimer();
      });
      popEl.addEventListener('pointerleave', () => {
        this.hoveringFallback = false;
        if (!this.hoveredTrigger) {
          this.leaveTrigger();
        }
      });
      // 渐进增强：支持原生 popover="hint" 时提升至 Top Layer（仅使用 setAttribute 不触碰 IDL 属性）
      if (typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover')) {
        try {
          const probe = document.createElement('div');
          probe.setAttribute('popover', 'hint');
          if ((probe as HTMLElement & { popover?: string }).popover === 'hint') {
            popEl.setAttribute('popover', 'hint');
          }
        } catch {
          // 回退标准 fixed 定位
        }
      }
    }

    document.body.appendChild(host);
    if (popEl && popEl.getAttribute('popover') === 'hint') {
      try {
        (popEl as HTMLElement & { showPopover?: () => void }).showPopover?.();
      } catch {
        // 回退标准 fixed 定位
      }
    }
    this.fallbackHost = host;
  }

  private hideFallbackTooltip(): void {
    this.hoveringFallback = false;
    if (this.fallbackHost) {
      this.fallbackHost.remove();
      this.fallbackHost = null;
    }
    if (typeof document !== 'undefined') {
      for (const stale of document.querySelectorAll(`#${HOLD_HINT_HOST_ID}`)) {
        stale.remove();
      }
    }
  }

  private removeAllNativeBadges(): void {
    for (const el of this.enhancedTooltips) {
      el.querySelectorAll(`[${HOLD_HINT_ATTR}]`).forEach((n) => n.remove());
    }
    this.enhancedTooltips.clear();
    if (typeof document !== 'undefined') {
      for (const badge of document.querySelectorAll(`[${HOLD_HINT_ATTR}]`)) {
        badge.remove();
      }
    }
  }

  private pruneDisconnectedBadges(): void {
    for (const el of Array.from(this.enhancedTooltips)) {
      if (!el.isConnected) {
        this.enhancedTooltips.delete(el);
      }
    }
  }

  private clearShowTimer(): void {
    if (this.fallbackShowTimer !== null) {
      clearTimeout(this.fallbackShowTimer);
      this.fallbackShowTimer = null;
    }
  }

  private clearHideTimer(): void {
    if (this.fallbackHideTimer !== null) {
      clearTimeout(this.fallbackHideTimer);
      this.fallbackHideTimer = null;
    }
  }

  private clearTimers(): void {
    this.clearShowTimer();
    this.clearHideTimer();
  }
}
