// Layer 2 宿主页轻量通知栏管理器（Shadow DOM + Top Layer Popover 物理隔离）
// 定位策略：锚定主对话区顶部居中、自动避让顶部窗口标题栏与底部输入框工具栏/宠物伴侣，
// 支持多条平滑堆叠、同组状态原地升级（如 AI 起名进行中 -> 已更新标题）、悬停/聚焦暂停与可访问手动关闭。

import type { PrismAccentPreset, PrismMotionLevel } from '../shared/types.js';
import { resolveAccentPalette } from './prism-fx.js';
import { buildHostSelector, detectForkedBannerBottom, detectRestrictedModeBannerBottom } from './host-selectors.js';
import { cdpT } from '../i18n/cdp-i18n.js';

export const TOAST_HOST_ID = 'agy-prism-l2-toast';
const MAX_VISIBLE_TOASTS = 3;
const DEFAULT_HEADER_BOTTOM = 44;
const HEADER_GAP_PX = 10;
const VIEWPORT_MARGIN_PX = 16;
const MAX_TOAST_WIDTH_PX = 520;
const MIN_TOAST_WIDTH_PX = 220;

export type HostToastTone = 'info' | 'loading' | 'success' | 'warning';

export interface RectLike {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

export interface HostToastAnchor {
  top: number;
  left: number;
  maxWidth: number;
}

export interface HostToastAction {
  label: string;
  primary?: boolean;
  closeOnClick?: boolean;
  onClick: () => void;
}

export interface HostToastShowOptions {
  tone?: HostToastTone;
  groupKey?: string | null;
  durationMs?: number;
  actions?: readonly HostToastAction[];
}

export interface HostToastOptions {
  isDark: () => boolean;
  accentPreset?: PrismAccentPreset;
  motionLevel?: PrismMotionLevel;
  getComposerEl: () => HTMLElement | null;
}

interface ToastEntry {
  id: number;
  groupKey: string | null;
  message: string;
  tone: HostToastTone;
  el: HTMLDivElement;
  timer: number | null;
  remainingMs: number;
  startedAtMs: number;
  paused: boolean;
  closing: boolean;
  previousFocus: HTMLElement | null;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function escHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 识别通知语义色调，用于匹配视觉状态点与描边 */
export function classifyToastTone(message: string): HostToastTone {
  const text = message.trim();
  if (
    /(未生效|失败|失敗|未定位|无法|無法|错误|錯誤|异常|異常|未替换|未替換)/.test(text) ||
    /\b(?:failed|error|unable|cannot|not found|not applied|invalid|timed? ?out|blocked|denied|rejected|missing|skipped)\b/i.test(text)
  ) {
    return 'warning';
  }
  if (
    /(正在.*(?:生成|压缩|壓縮|处理|處理|加载|載入|扫描|掃描|导出|匯出|发送|發送)|请稍候|請稍候|…$|\.\.\.$)/.test(text) ||
    /\b(?:generating|compacting|loading|processing|please wait|exporting|scanning|sending|working)\b/i.test(text)
  ) {
    return 'loading';
  }
  if (
    /(已更新标题|已更新標題|已锁定|已鎖定|已解锁|已解鎖|已应用|已套用|已置顶|已置頂|已取消置顶|已取消置頂|已添加星标|已新增星標|已归档|已歸檔|已复制|已複製|已提交|已打开|已開啟|已显示|已顯示|已发送|已發送|已触发|已觸發|已保存|已儲存|已创建|已建立|已删除|已刪除|已重命名|已加入)/.test(text) ||
    /\b(?:updated|locked|unlocked|applied|pinned|unpinned|starred|unstarred|archived|copied|submitted|opened|revealed|sent|triggered|saved|created|deleted|renamed|added|inserted|cleared|restored|done|ready)\b/i.test(text)
  ) {
    return 'success';
  }
  return 'info';
}

/** 为同一异步流程的状态流转分配复用组键，避免「进行中」与「已完成」重复叠卡 */
export function resolveToastGroupKey(message: string): string | null {
  const text = message.trim();
  if (
    /^(正在使用 AI 生成标题|AI 已更新标题|AI 起名未生效|正在使用 AI 產生標題|AI 已更新標題|AI 命名未生效)/.test(text) ||
    /^(?:Generating title with AI|AI updated title|AI title not applied)/i.test(text)
  ) {
    return 'auto-title';
  }
  if (
    /^(已切换自动标题锁|已锁定自动标题|已解锁自动标题|已切換自動標題鎖|已鎖定自動標題|已解鎖自動標題)/.test(text) ||
    /^(?:Toggled auto-title lock|Auto-title locked|Auto-title unlocked)/i.test(text)
  ) {
    return 'auto-title-lock';
  }
  if (
    text.includes('压缩') ||
    text.includes('壓縮') ||
    /^(未定位到主对话输入框|输入框已有草稿|未定位到主對話輸入框|輸入框已有草稿)/.test(text) ||
    /\b(?:compact|compacting)\b/i.test(text) ||
    /^(?:Main chat input not found|Composer already has a draft)/i.test(text)
  ) {
    return 'composer-action';
  }
  return null;
}

/** 根据通知语义与内容长度决定自动停留时长（毫秒） */
export function resolveToastDurationMs(message: string, tone: HostToastTone): number {
  if (tone === 'loading') return 12_000;
  if (tone === 'warning') return 4_200;
  if (tone === 'success' && message.trim().length > 18) return 3_800;
  return 2_800;
}

/** 计算宿主顶部居中通知栏坐标：始终避开顶栏与底部输入区，对齐主对话区水平中轴且绝不溢出视口 */
export function computeHostToastAnchor(params: {
  composerRect: RectLike | null;
  headerBottom: number | null;
  viewportWidth: number;
}): HostToastAnchor {
  const vw = Math.max(320, Math.round(params.viewportWidth || 1024));
  const safeHeaderBottom =
    params.headerBottom !== null && Number.isFinite(params.headerBottom) && params.headerBottom >= 24 && params.headerBottom <= 128
      ? params.headerBottom
      : DEFAULT_HEADER_BOTTOM;
  const top = Math.round(clamp(safeHeaderBottom + HEADER_GAP_PX, 44, 136));

  const vwMaxWidth = Math.max(MIN_TOAST_WIDTH_PX, Math.min(MAX_TOAST_WIDTH_PX, vw - VIEWPORT_MARGIN_PX * 2));
  let maxWidth = vwMaxWidth;
  let desiredCenter = vw / 2;

  const r = params.composerRect;
  if (r && r.width >= 200 && r.height >= 20 && r.right > VIEWPORT_MARGIN_PX && r.left < vw - VIEWPORT_MARGIN_PX) {
    const areaLeft = clamp(r.left, VIEWPORT_MARGIN_PX, Math.max(VIEWPORT_MARGIN_PX, vw - VIEWPORT_MARGIN_PX));
    const areaRight = clamp(r.right, areaLeft, Math.max(areaLeft, vw - VIEWPORT_MARGIN_PX));
    const areaWidth = areaRight - areaLeft;
    if (areaWidth >= 260) {
      maxWidth = Math.max(MIN_TOAST_WIDTH_PX, Math.min(vwMaxWidth, Math.round(areaWidth - VIEWPORT_MARGIN_PX)));
      desiredCenter = (areaLeft + areaRight) / 2;
    }
  }

  const half = maxWidth / 2;
  const minCenter = Math.min(vw / 2, VIEWPORT_MARGIN_PX + half);
  const maxCenter = Math.max(vw / 2, vw - VIEWPORT_MARGIN_PX - half);
  const left = Math.round(clamp(desiredCenter, minCenter, maxCenter));

  return { top, left, maxWidth };
}

/** 探测宿主顶部标题栏及 v2.39 Forked from 横幅底边位置，避免 Toast 压住顶栏标题、分支提示与右上角操作按钮 */
function detectHostHeaderBottom(): number | null {
  const vw = window.innerWidth || 1024;
  const minWidth = Math.min(240, vw * 0.35);
  const candidates = document.querySelectorAll<HTMLElement>(buildHostSelector('headerBar'));
  let bestBottom: number | null = null;
  for (const el of candidates) {
    const r = el.getBoundingClientRect();
    if (r.width < minWidth || r.height < 26 || r.height > 72) continue;
    if (r.top < -4 || r.top > 16) continue;
    if (r.bottom < 28 || r.bottom > 80) continue;
    if (bestBottom === null || r.bottom > bestBottom) {
      bestBottom = r.bottom;
    }
  }
  const forkedBottom = detectForkedBannerBottom(document);
  if (forkedBottom !== null && (bestBottom === null || forkedBottom > bestBottom)) {
    bestBottom = forkedBottom;
  }
  const restrictedBottom = detectRestrictedModeBannerBottom(document);
  if (restrictedBottom !== null && (bestBottom === null || restrictedBottom > bestBottom)) {
    bestBottom = restrictedBottom;
  }
  return bestBottom;
}

let cachedDisplayTransitionSupport: boolean | undefined;
function canTransitionDisplay(): boolean {
  if (cachedDisplayTransitionSupport !== undefined) return cachedDisplayTransitionSupport;
  if (typeof window === 'undefined' || !window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  void getComputedStyle(probe).display;
  probe.style.display = 'none';
  cachedDisplayTransitionSupport = getComputedStyle(probe).display === 'block';
  probe.remove();
  return cachedDisplayTransitionSupport;
}

function supportsTopLayerExit(): boolean {
  return Boolean(typeof window !== 'undefined' && window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

function supportsNativePopover(): boolean {
  return typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover');
}

function buildToastShadowCss(isDark: boolean, accentPreset?: PrismAccentPreset, motionOff?: boolean): string {
  const accent = resolveAccentPalette(accentPreset);
  const bg = isDark ? 'rgba(17, 21, 31, 0.94)' : 'rgba(255, 255, 255, 0.96)';
  const fg = isDark ? '#edf2f7' : '#0f172a';
  const muted = isDark ? 'rgba(203, 213, 225, 0.72)' : 'rgba(51, 65, 85, 0.68)';
  const borderBase = isDark ? `rgba(${accent.rgb}, 0.34)` : `rgba(${accent.rgb}, 0.30)`;
  const borderSuccess = isDark ? 'rgba(45, 212, 191, 0.42)' : 'rgba(13, 148, 136, 0.34)';
  const borderWarn = isDark ? 'rgba(251, 146, 60, 0.48)' : 'rgba(234, 88, 12, 0.36)';
  const shadow = isDark
    ? '0 14px 34px rgba(0, 0, 0, 0.52), 0 2px 8px rgba(0, 0, 0, 0.32)'
    : '0 12px 30px rgba(15, 23, 42, 0.14), 0 2px 8px rgba(15, 23, 42, 0.06)';
  const closeHoverBg = isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.08)';
  const dur = motionOff ? '100ms' : '220ms';

  return `
    *, *::before, *::after { box-sizing: border-box; }

    .sr-only {
      position: fixed;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
      border: 0;
      pointer-events: none;
    }

    @supports not selector(:popover-open) {
      .toast-stack[popover]:not(.\\:popover-open) {
        display: none;
      }
    }

    .toast-stack {
      display: none;
      position: fixed;
      inset: auto;
      top: var(--toast-top, 54px);
      left: var(--toast-left, 50%);
      transform: translateX(-50%);
      margin: 0;
      padding: 0;
      border: 0;
      background: transparent;
      color: ${fg};
      overflow: visible;
      pointer-events: none;
      width: max-content;
      max-width: var(--toast-max-w, min(520px, calc(100vw - 32px)));
      z-index: 2147483620;
      opacity: 0;
      transition-property: opacity, display, overlay;
      transition-duration: ${dur};
      transition-timing-function: ease-out;
      transition-behavior: allow-discrete;
    }

    .toast-stack:is(:popover-open, .\\:popover-open) {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }

    .toast-stack:is(:popover-open, .\\:popover-open):where(:not([data-closing])) {
      opacity: 1;
    }

    @starting-style {
      .toast-stack:is(:popover-open, .\\:popover-open):where(:not([data-closing])) {
        opacity: 0;
      }
    }

    .toast-item {
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      max-width: 100%;
      padding: 7px 10px 7px 13px;
      border-radius: 999px;
      background: ${bg};
      color: ${fg};
      border: 1px solid ${borderBase};
      box-shadow: ${shadow};
      backdrop-filter: blur(12px);
      font: 560 12.5px/1.4 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", "Microsoft YaHei", sans-serif;
      letter-spacing: 0.01em;
      opacity: 1;
      translate: 0 0;
      transition-property: opacity, translate;
      transition-duration: ${dur};
      transition-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    }

    @media (prefers-reduced-motion: no-preference) {
      @starting-style {
        .toast-item {
          opacity: 0;
          translate: 0 -8px;
        }
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .toast-stack,
      .toast-item {
        transition-duration: 100ms;
      }
      @starting-style {
        .toast-item {
          opacity: 0;
        }
      }
    }

    .toast-stack[data-motion="off"] .toast-item {
      translate: 0 0;
      transition-duration: 100ms;
    }

    .toast-item[data-closing="1"] {
      opacity: 0;
      translate: 0 -6px;
      pointer-events: none;
    }

    .toast-item[data-tone="success"] {
      border-color: ${borderSuccess};
    }

    .toast-item[data-tone="warning"] {
      border-color: ${borderWarn};
    }

    .toast-icon {
      flex: 0 0 auto;
      display: inline-grid;
      place-items: center;
      width: 16px;
      height: 16px;
      color: ${accent.hex};
      font-size: 12px;
      line-height: 1;
    }

    .toast-item[data-tone="success"] .toast-icon {
      color: ${isDark ? '#2dd4bf' : '#0d9488'};
    }

    .toast-item[data-tone="warning"] .toast-icon {
      color: ${isDark ? '#fb923c' : '#ea580c'};
    }

    .toast-spinner {
      width: 12px;
      height: 12px;
      border-radius: 999px;
      border: 1.8px solid ${isDark ? `rgba(${accent.rgb}, 0.28)` : `rgba(${accent.rgb}, 0.24)`};
      border-top-color: ${accent.hex};
      animation: prismToastSpin 760ms linear infinite;
    }

    @keyframes prismToastSpin {
      to { transform: rotate(360deg); }
    }

    @media (prefers-reduced-motion: reduce) {
      .toast-spinner { animation: none; }
    }

    .toast-stack[data-motion="off"] .toast-spinner {
      animation: none;
    }

    .toast-msg {
      min-width: 0;
      overflow-wrap: anywhere;
      word-break: break-word;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .toast-close {
      flex: 0 0 auto;
      appearance: none;
      border: 0;
      background: transparent;
      color: ${muted};
      width: 20px;
      height: 20px;
      border-radius: 999px;
      display: inline-grid;
      place-items: center;
      font-size: 13px;
      line-height: 1;
      cursor: pointer;
      padding: 0;
      transition: background-color 140ms ease, color 140ms ease;
    }

    .toast-close:hover,
    .toast-close:focus-visible {
      background: ${closeHoverBg};
      color: ${fg};
      outline: none;
    }

    .toast-close:focus-visible {
      box-shadow: 0 0 0 2px ${accent.hex};
    }

    .toast-actions {
      flex: 0 0 auto;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin-left: 2px;
    }

    .toast-action {
      appearance: none;
      height: 22px;
      padding: 0 8px;
      border-radius: 999px;
      border: 1px solid ${borderBase};
      background: ${closeHoverBg};
      color: ${fg};
      font-family: inherit;
      font-weight: 600;
      font-size: 11px;
      line-height: 1;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
    }

    .toast-action.is-primary {
      border-color: rgba(${accent.rgb}, 0.50);
      background: rgba(${accent.rgb}, ${isDark ? '0.24' : '0.14'});
      color: ${isDark ? '#f8fafc' : accent.hex};
    }

    .toast-action:hover,
    .toast-action:focus-visible {
      border-color: rgba(${accent.rgb}, 0.65);
      background: rgba(${accent.rgb}, ${isDark ? '0.32' : '0.20'});
      outline: none;
    }

    .toast-action:focus-visible {
      box-shadow: 0 0 0 2px ${accent.hex};
    }
  `;
}

export class HostToastManager {
  private readonly opts: HostToastOptions;
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private styleEl: HTMLStyleElement | null = null;
  private stackEl: HTMLDivElement | null = null;
  private liveEl: HTMLDivElement | null = null;
  private entries: ToastEntry[] = [];
  private seq = 1;
  private stackOpen = false;
  private lastDark: boolean | null = null;
  private readonly nativePopover = supportsNativePopover();
  private readonly onResize = () => this.syncPosition();

  constructor(opts: HostToastOptions) {
    this.opts = opts;
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this.onResize, { passive: true });
    }
  }

  private ensureMounted(): void {
    const dark = this.opts.isDark();
    if (this.host && this.host.isConnected && this.stackEl && this.styleEl) {
      if (this.lastDark !== dark) {
        this.lastDark = dark;
        this.styleEl.textContent = buildToastShadowCss(dark, this.opts.accentPreset, this.opts.motionLevel === 'off');
      }
      return;
    }

    for (const stale of document.querySelectorAll(`#${TOAST_HOST_ID}`)) {
      stale.remove();
    }

    const host = document.createElement('div');
    host.id = TOAST_HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;width:0;height:0;pointer-events:none;z-index:2147483620;';
    const shadow = host.attachShadow({ mode: 'open' });

    const styleEl = document.createElement('style');
    this.lastDark = dark;
    styleEl.textContent = buildToastShadowCss(dark, this.opts.accentPreset, this.opts.motionLevel === 'off');

    const srHeading = document.createElement('p');
    srHeading.className = 'sr-only';
    srHeading.textContent = cdpT('Prism 通知播报', 'Prism Notifications');

    const liveEl = document.createElement('div');
    liveEl.className = 'sr-only';
    liveEl.setAttribute('aria-live', 'polite');
    liveEl.setAttribute('aria-atomic', 'true');

    const stackEl = document.createElement('div');
    stackEl.className = 'toast-stack';
    stackEl.setAttribute('role', 'region');
    stackEl.setAttribute('aria-label', cdpT('Prism 通知', 'Prism notifications'));
    if (this.opts.motionLevel === 'off') {
      stackEl.setAttribute('data-motion', 'off');
    }
    if (this.nativePopover) {
      stackEl.setAttribute('popover', 'manual');
    }

    shadow.append(styleEl, srHeading, liveEl, stackEl);
    document.body.appendChild(host);

    this.host = host;
    this.shadow = shadow;
    this.styleEl = styleEl;
    this.stackEl = stackEl;
    this.liveEl = liveEl;
  }

  public syncPosition(): void {
    if (!this.stackEl) return;
    const composer = this.opts.getComposerEl();
    const composerRect = composer && composer.isConnected ? composer.getBoundingClientRect() : null;
    const anchor = computeHostToastAnchor({
      composerRect,
      headerBottom: detectHostHeaderBottom(),
      viewportWidth: window.innerWidth || 1024
    });
    this.stackEl.style.setProperty('--toast-top', `${anchor.top}px`);
    this.stackEl.style.setProperty('--toast-left', `${anchor.left}px`);
    this.stackEl.style.setProperty('--toast-max-w', `${anchor.maxWidth}px`);
  }

  public refreshTheme(isDark?: boolean): void {
    if (!this.styleEl) return;
    const dark = typeof isDark === 'boolean' ? isDark : this.opts.isDark();
    this.lastDark = dark;
    this.styleEl.textContent = buildToastShadowCss(dark, this.opts.accentPreset, this.opts.motionLevel === 'off');
  }

  private openStack(): void {
    if (!this.stackEl || this.stackOpen) return;
    this.stackEl.removeAttribute('data-closing');
    this.syncPosition();
    if (this.nativePopover && typeof this.stackEl.showPopover === 'function') {
      try {
        this.stackEl.showPopover();
      } catch {
        this.stackEl.classList.add(':popover-open');
      }
    } else {
      this.stackEl.classList.add(':popover-open');
    }
    this.stackOpen = true;
  }

  private closeStackIfEmpty(): void {
    if (this.destroyed || !this.stackEl || !this.stackOpen || this.entries.length > 0) return;
    const stack = this.stackEl;
    this.stackOpen = false;
    if (this.nativePopover && typeof stack.hidePopover === 'function') {
      if (!supportsTopLayerExit()) {
        stack.setAttribute('data-closing', '');
        const anims = typeof stack.getAnimations === 'function' ? stack.getAnimations({ subtree: true }) : [];
        void (anims.length > 0
          ? Promise.race([
              Promise.allSettled(anims.map((a) => a.finished)),
              new Promise((r) => this.scheduleTimer(() => r(undefined), 260))
            ])
          : Promise.resolve()
        ).then(() => {
          if (this.destroyed || this.entries.length > 0 || !stack.hasAttribute('data-closing')) return;
          stack.removeAttribute('data-closing');
          try {
            stack.hidePopover();
          } catch {
            stack.classList.remove(':popover-open');
          }
        });
        return;
      }
      try {
        stack.hidePopover();
      } catch {
        stack.classList.remove(':popover-open');
      }
    } else {
      stack.classList.remove(':popover-open');
    }
  }

  private destroyed = false;
  private readonly pendingTimers = new Set<number>();

  private scheduleTimer(fn: () => void, ms: number): number {
    const id = window.setTimeout(() => {
      this.pendingTimers.delete(id);
      if (!this.destroyed) fn();
    }, ms);
    this.pendingTimers.add(id);
    return id;
  }

  private announce(message: string): void {
    const docWithNotify = document as Document & {
      ariaNotify?: (text: string, opts?: { priority?: 'normal' | 'high' }) => void;
    };
    if (typeof docWithNotify.ariaNotify === 'function') {
      try {
        docWithNotify.ariaNotify(message, { priority: 'normal' });
        return;
      } catch {
        // 降级回退到预挂载 ARIA live region
      }
    }
    if (this.liveEl) {
      this.liveEl.textContent = '';
      this.scheduleTimer(() => {
        if (this.liveEl) this.liveEl.textContent = message;
      }, 20);
    }
  }

  private renderIconMarkup(tone: HostToastTone): string {
    if (tone === 'loading') {
      return '<span class="toast-spinner" aria-hidden="true"></span>';
    }
    if (tone === 'warning') {
      return '<span aria-hidden="true">!</span>';
    }
    return '<span aria-hidden="true">✦</span>';
  }

  private armTimer(entry: ToastEntry, durationMs: number): void {
    if (entry.timer !== null) {
      window.clearTimeout(entry.timer);
      entry.timer = null;
    }
    entry.remainingMs = Math.max(800, durationMs);
    entry.startedAtMs = Date.now();
    if (entry.paused || entry.closing) return;
    entry.timer = window.setTimeout(() => {
      entry.timer = null;
      this.dismiss(entry.id, false);
    }, entry.remainingMs);
  }

  private pauseEntry(entry: ToastEntry): void {
    if (entry.paused || entry.closing) return;
    entry.paused = true;
    if (entry.timer !== null) {
      window.clearTimeout(entry.timer);
      entry.timer = null;
      const elapsed = Date.now() - entry.startedAtMs;
      entry.remainingMs = Math.max(1200, entry.remainingMs - elapsed);
    }
  }

  private resumeEntry(entry: ToastEntry): void {
    if (!entry.paused || entry.closing) return;
    if (this.shadow && entry.el.contains(this.shadow.activeElement)) return;
    entry.paused = false;
    this.armTimer(entry, entry.remainingMs);
  }

  private dismiss(id: number, manual: boolean): void {
    const idx = this.entries.findIndex((e) => e.id === id);
    if (idx === -1) return;
    const entry = this.entries[idx];
    if (entry.closing) return;
    entry.closing = true;
    if (entry.timer !== null) {
      window.clearTimeout(entry.timer);
      entry.timer = null;
    }

    const hadFocusInside = Boolean(this.shadow && entry.el.contains(this.shadow.activeElement));
    this.entries.splice(idx, 1);

    if (manual && hadFocusInside) {
      const next = this.entries[idx] || this.entries[idx - 1];
      const nextClose = next?.el.querySelector<HTMLButtonElement>('.toast-close');
      if (nextClose) {
        nextClose.focus();
      } else if (entry.previousFocus && entry.previousFocus.isConnected) {
        entry.previousFocus.focus();
      }
    }

    entry.el.setAttribute('data-closing', '1');
    const removeDelay = this.opts.motionLevel === 'off' ? 90 : 190;
    this.scheduleTimer(() => {
      entry.el.remove();
      this.closeStackIfEmpty();
    }, removeDelay);
  }

  public show(message: string, showOpts?: HostToastShowOptions): void {
    if (this.destroyed) return;
    const cleaned = message.trim();
    if (!cleaned) return;
    this.ensureMounted();
    if (!this.stackEl) return;

    this.syncPosition();
    const tone = showOpts?.tone ?? classifyToastTone(cleaned);
    const groupKey = showOpts?.groupKey !== undefined ? showOpts.groupKey : resolveToastGroupKey(cleaned);
    const durationMs =
      typeof showOpts?.durationMs === 'number' && Number.isFinite(showOpts.durationMs) && showOpts.durationMs > 0
        ? Math.max(2000, Math.min(20_000, Math.round(showOpts.durationMs)))
        : resolveToastDurationMs(cleaned, tone);
    const actions = Array.isArray(showOpts?.actions) ? showOpts.actions.slice(0, 2) : [];
    const announcementText =
      actions.length > 0
        ? `${cleaned} ${cdpT('（含快捷操作）', '(Actions available)')}`
        : cleaned;

    const bindActionButtons = (targetItem: HTMLDivElement, entryId: number) => {
      targetItem.querySelector('.toast-actions')?.remove();
      if (actions.length === 0) return;
      const closeBtn = targetItem.querySelector('.toast-close');
      const wrap = document.createElement('span');
      wrap.className = 'toast-actions';
      for (const act of actions) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `toast-action${act.primary ? ' is-primary' : ''}`;
        btn.textContent = act.label;
        let triggered = false;
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const current = this.entries.find((e) => e.id === entryId);
          if (!current || current.closing || btn.disabled) return;
          if (act.closeOnClick !== false) {
            if (triggered) return;
            triggered = true;
            btn.disabled = true;
          }
          try {
            act.onClick();
          } finally {
            if (act.closeOnClick !== false) {
              this.dismiss(entryId, true);
            }
          }
        });
        wrap.appendChild(btn);
      }
      if (closeBtn) targetItem.insertBefore(wrap, closeBtn);
      else targetItem.appendChild(wrap);
    };

    // 若同组通知仍在展示（如「正在使用 AI 生成标题…」->「AI 已更新标题：…」），原地平滑升级
    const existing = groupKey ? this.entries.find((e) => !e.closing && e.groupKey === groupKey) : undefined;
    if (existing) {
      existing.message = cleaned;
      existing.tone = tone;
      existing.el.setAttribute('data-tone', tone);
      const iconEl = existing.el.querySelector<HTMLElement>('.toast-icon');
      const msgEl = existing.el.querySelector<HTMLElement>('.toast-msg');
      if (iconEl) iconEl.innerHTML = this.renderIconMarkup(tone);
      if (msgEl) msgEl.textContent = cleaned;
      bindActionButtons(existing.el, existing.id);
      let stillHovered = false;
      try {
        stillHovered = typeof existing.el.matches === 'function' && existing.el.matches(':hover');
      } catch {
        stillHovered = false;
      }
      const stillFocused = Boolean(this.shadow && existing.el.contains(this.shadow.activeElement));
      if (!stillHovered && !stillFocused) {
        existing.paused = false;
      }
      this.openStack();
      this.armTimer(existing, durationMs);
      this.announce(announcementText);
      return;
    }

    // 超出同时展示上限时平滑淘汰最早一条
    while (this.entries.length >= MAX_VISIBLE_TOASTS) {
      const oldest = this.entries[0];
      if (!oldest) break;
      this.dismiss(oldest.id, false);
    }

    const id = this.seq++;
    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const item = document.createElement('div');
    item.className = 'toast-item';
    item.setAttribute('data-tone', tone);
    item.innerHTML = `
      <span class="toast-icon">${this.renderIconMarkup(tone)}</span>
      <span class="toast-msg">${escHtml(cleaned)}</span>
      <button type="button" class="toast-close" aria-label="${escHtml(cdpT('关闭通知', 'Dismiss notification'))}" title="${escHtml(cdpT('关闭', 'Close'))}">×</button>
    `;

    const entry: ToastEntry = {
      id,
      groupKey,
      message: cleaned,
      tone,
      el: item,
      timer: null,
      remainingMs: durationMs,
      startedAtMs: Date.now(),
      paused: false,
      closing: false,
      previousFocus: prevFocus
    };

    bindActionButtons(item, entry.id);

    item.addEventListener('pointerenter', () => this.pauseEntry(entry));
    item.addEventListener('pointerleave', () => this.resumeEntry(entry));
    item.addEventListener('focusin', () => this.pauseEntry(entry));
    item.addEventListener('focusout', () => {
      this.scheduleTimer(() => this.resumeEntry(entry), 0);
    });
    item.querySelector<HTMLButtonElement>('.toast-close')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.dismiss(entry.id, true);
    });

    this.entries.push(entry);
    this.stackEl.appendChild(item);
    this.openStack();
    this.armTimer(entry, durationMs);
    this.announce(announcementText);
  }

  public destroy(): void {
    this.destroyed = true;
    for (const timerId of this.pendingTimers) {
      window.clearTimeout(timerId);
    }
    this.pendingTimers.clear();
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.onResize);
    }
    for (const entry of this.entries) {
      if (entry.timer !== null) window.clearTimeout(entry.timer);
      entry.el.remove();
    }
    this.entries = [];
    this.stackOpen = false;
    this.host?.remove();
    this.host = null;
    this.shadow = null;
    this.styleEl = null;
    this.stackEl = null;
    this.liveEl = null;
  }
}
