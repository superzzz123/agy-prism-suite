import type { PrismAccentPreset, PrismMotionLevel, PrismThemeMode } from '../shared/types.js';
import { cdpT } from '../i18n/cdp-i18n.js';
import { resolveLayer2SurfacePalette } from './prism-fx.js';
import { HoverIntentController, ImeCompositionGuard } from './ux-polish.js';
import { opaqueColor } from './l2-utils.js';

export const QUOTE_PREVIEW_HOST_ID = 'agy-prism-l2-quote-preview';

/** 字符偏移使用原文的 UTF-16 索引，行列号从 1 开始。@author wangrong */
export interface PathLineMatch {
  path: string;
  line: number;
  column?: number;
  endLine?: number;
  raw: string;
  index: number;
  endIndex: number;
}

export interface PathLineQuickLookResult {
  content: string;
  ok?: boolean;
  label?: string;
  sourcePath?: string;
  startLine?: number;
  endLine?: number;
  error?: string;
}

export interface PathHoverPreviewOptions {
  getMessageRoot?: () => HTMLElement | null;
  resolveBg?: () => string;
  isDark?: boolean | (() => boolean);
  getThemeMode?: () => PrismThemeMode;
  accentPreset?: PrismAccentPreset;
  getAccentPreset?: () => PrismAccentPreset | undefined;
  themeMode?: PrismThemeMode;
  motionLevel?: PrismMotionLevel;
  onPathLineQuickLook?: (match: PathLineMatch) => PathLineQuickLookResult | null | void | Promise<PathLineQuickLookResult | null | void>;
  onOpenQuickLook?: (match: PathLineMatch, result: PathLineQuickLookResult) => void | Promise<void>;
  onAddQuote?: (match: PathLineMatch, result: PathLineQuickLookResult) => void;
  onError?: (message: string) => void;
}

function positiveInteger(value: number | undefined): number | undefined {
  return value !== undefined && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

function estimateTokenCount(text: string): number {
  let units = 0;
  for (const char of text) {
    units += /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u3000-\u303f\uff00-\uffef]/u.test(char) ? 22 : 5;
  }
  return units === 0 ? 0 : Math.max(1, Math.ceil(units / 20));
}

export function extractPathLineMatches(text: string): PathLineMatch[] {
  // 仅识别完整路径词元；同时把中文全角标点视为词元边界，避免吞入前缀中文说明或因句尾中文标点漏匹配。
  const pattern = /(^|[\s("'`\[{<,=：；，。！？、（）【】《》“”‘’「」『』])((?:[A-Za-z]:[\\/])?[^\s"'`<>{}()[\],;:?#|：；，。！？、（）【】《》“”‘’「」『』]+)(?::([1-9]\d*)(?::([1-9]\d*))?|#L([1-9]\d*)(?:-L?([1-9]\d*))?)(?=$|[\s)"'`}\]>,;.!?：；，。！？、（）【】《》“”‘’「」『』])/g;
  const results: PathLineMatch[] = [];
  for (const match of text.matchAll(pattern)) {
    const path = match[2];
    const line = Number(match[3] ?? match[5]);
    const column = match[4] === undefined ? undefined : Number(match[4]);
    const endLine = match[6] === undefined ? undefined : Number(match[6]);
    const looksLikePath = /[\\/]/.test(path) || /\.[\p{L}\p{N}_-]+$/u.test(path) || match[5] !== undefined;
    if (!looksLikePath || path.startsWith('//') || /^[\d.]+$/.test(path) || /[\u0000-\u001f\u007f]/.test(path)) continue;
    if (!positiveInteger(line) || (column !== undefined && !positiveInteger(column))) continue;
    if (endLine !== undefined && (!positiveInteger(endLine) || endLine < line)) continue;
    const index = match.index! + match[1].length;
    const raw = match[0].slice(match[1].length);
    results.push({ path, line, ...(column === undefined ? {} : { column }), ...(endLine === undefined ? {} : { endLine }), raw, index, endIndex: index + raw.length });
  }
  return results;
}

/** 从文件胶囊的 data-uri 或 file:// 链接中提取真实本地路径与行号范围。@author wangrong */
export function extractFileUriPathLineMatch(rawUri: string, fallbackText = ''): PathLineMatch | null {
  const input = rawUri.trim();
  if (!input || /[\u0000-\u001f\u007f]/.test(input)) return null;
  let decodedPath = '';
  let fragment = '';
  if (/^file:\/\//i.test(input)) {
    try {
      const url = new URL(input);
      if (url.protocol !== 'file:' || (url.hostname && url.hostname.toLowerCase() !== 'localhost')) return null;
      decodedPath = decodeURIComponent(url.pathname).replace(/^\/([A-Za-z]:\/)/, '$1');
      fragment = decodeURIComponent(url.hash || '');
    } catch { return null; }
  } else if (/^(?:\/|[A-Za-z]:[\\/])/.test(input) && !input.startsWith('//')) {
    const hashIndex = input.indexOf('#');
    decodedPath = hashIndex >= 0 ? input.slice(0, hashIndex) : input;
    fragment = hashIndex >= 0 ? input.slice(hashIndex) : '';
  } else {
    return null;
  }
  let line: number | undefined;
  let column: number | undefined;
  let endLine: number | undefined;
  const hashMatch = /^#L?([1-9]\d*)(?:(?:-L?([1-9]\d*))|(?:(?:C|:)([1-9]\d*)))?$/i.exec(fragment);
  if (hashMatch) {
    line = Number(hashMatch[1]);
    endLine = hashMatch[2] === undefined ? undefined : Number(hashMatch[2]);
    column = hashMatch[3] === undefined ? undefined : Number(hashMatch[3]);
  } else {
    const colonMatch = /:([1-9]\d*)(?::([1-9]\d*))?$/.exec(decodedPath);
    if (colonMatch) {
      decodedPath = decodedPath.slice(0, colonMatch.index);
      line = Number(colonMatch[1]);
      column = colonMatch[2] === undefined ? undefined : Number(colonMatch[2]);
    } else if (fallbackText.trim()) {
      const textMatch = extractPathLineMatches(fallbackText)[0];
      if (textMatch) {
        line = textMatch.line; column = textMatch.column; endLine = textMatch.endLine;
      } else {
        const rangeOnly = /^#?L([1-9]\d*)(?:-L?([1-9]\d*))?$/i.exec(fallbackText.trim());
        if (rangeOnly) {
          line = Number(rangeOnly[1]);
          endLine = rangeOnly[2] === undefined ? undefined : Number(rangeOnly[2]);
        }
      }
    }
  }
  if (!decodedPath || decodedPath.startsWith('//') || /[\u0000-\u001f\u007f]/.test(decodedPath)) return null;
  if (!positiveInteger(line) || (column !== undefined && !positiveInteger(column))) return null;
  if (endLine !== undefined && (!positiveInteger(endLine) || endLine < line!)) return null;
  const fileName = decodedPath.split(/[\\/]/).pop() || decodedPath;
  const raw = `${fileName}#L${line}${endLine && endLine > line! ? `-L${endLine}` : ''}`;
  return {
    path: decodedPath, line: line!, ...(column === undefined ? {} : { column }),
    ...(endLine === undefined ? {} : { endLine }), raw, index: 0, endIndex: raw.length,
  };
}

const PLUGIN_SELECTOR = '[id^="agy-prism-"], [data-agy-prism-inline-monitor], [data-agy-prism-model-menu-effort]';
const PORTAL_SELECTOR = '[data-base-ui-portal], [data-floating-ui-portal], [data-radix-portal], [data-radix-popper-content-wrapper], [role="menu"], [role="listbox"], [role="dialog"], .context-view, .monaco-menu-container';
const BLOCKED_SELECTOR = `input, textarea, select, [contenteditable], [data-lexical-editor], ${PLUGIN_SELECTOR}, ${PORTAL_SELECTOR}`;
const MESSAGE_SELECTOR = '[data-testid="agent-response"], [data-testid="user-message"], [data-testid="conversation-message"], [data-message-id]';

interface Surface { host: HTMLElement; shadow: ShadowRoot; style: HTMLStyleElement; panel: HTMLElement }
interface PathTarget { match: PathLineMatch; element: Element; rect: DOMRect; key: string }

const ICON_PATHS = {
  quote: 'M7 7H3v5h4v5H3M17 7h-4v5h4v5h-4',
  file: 'M13 3H5v18h14V9l-6-6Zm0 0v6h6M8 13h8M8 17h6',
  close: 'm6 6 12 12M6 18 18 6',
  open: 'M14 3h7v7m0-7L10 14M10 4H4v16h16v-6',
} as const;

function elementOf(node: Node | null): Element | null {
  return node?.nodeType === 1 ? node as Element : node?.parentElement ?? null;
}

function closestAcrossRoots(node: Node | null, selector: string): Element | null {
  let element = elementOf(node);
  while (element) {
    const match = element.closest(selector);
    if (match) return match;
    element = (element.getRootNode() as ShadowRoot).host ?? null;
  }
  return null;
}

function containsPoint(rect: DOMRect, x: number, y: number): boolean {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

function themeCss(options: PathHoverPreviewOptions): string {
  const mode = options.getThemeMode?.() ?? options.themeMode ?? 'host';
  const preference = options.isDark;
  const hostDark = (typeof preference === 'function' ? preference() : preference)
    ?? globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  const pal = resolveLayer2SurfacePalette(mode, hostDark, options.getAccentPreset?.() ?? options.accentPreset);
  const dark = pal.isDark;
  const bg = opaqueColor(options.resolveBg?.(), pal.panelBg);
  return `
    :host{all:initial;display:block;min-width:0;--bg:${bg};--raised:${pal.surfaceRaised};--well:${pal.surfaceWell};--border:${pal.border};--border-strong:${pal.borderStrong};--shadow:${pal.shadow};--text:${pal.text};--muted:${pal.muted};--accent:${pal.accent};color:var(--text);font:12px/1.45 system-ui,sans-serif;font-variant-numeric:tabular-nums;color-scheme:${dark ? 'dark' : 'light'}}
    :host([hidden]){display:none!important}*{box-sizing:border-box}button{font:inherit;color:inherit;cursor:pointer;background:var(--bg);border:1px solid var(--border);border-radius:6px;padding:3px 7px;display:inline-flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;transition:transform 120ms cubic-bezier(0.2, 0, 0, 1),opacity 120ms cubic-bezier(0.2, 0, 0, 1)}button:hover{color:var(--accent)}button:active{transform:translateY(1px)}button:focus-visible,[tabindex]:focus-visible{outline:2px solid var(--accent);outline-offset:2px}button:disabled{opacity:.45;cursor:default;transform:none}svg{width:13px;height:13px;flex:none;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
    .panel{background:var(--bg);border:1px solid var(--border-strong);border-radius:12px;box-shadow:var(--shadow);overflow:hidden;pointer-events:auto}
    .icon-button{padding:2px;border:0}.tokens{border-radius:999px;background:var(--well);border:1px solid var(--border);padding:1px 6px;font-variant-numeric:tabular-nums;font-size:11px;color:var(--muted);white-space:nowrap}
    .preview{display:flex;flex-direction:column;max-height:inherit;animation:qt-enter 110ms cubic-bezier(0.2, 0, 0, 1)}.preview header{display:flex;align-items:center;gap:6px;padding:8px 10px;flex:none}.preview .title{font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}.preview pre{font:12px/1.55 ui-monospace,SFMono-Regular,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;overflow:auto;overscroll-behavior:contain;margin:0;padding:8px 10px;border-top:1px solid var(--border);min-height:0;user-select:text}.preview footer{display:flex;gap:6px;align-items:center;padding:7px 10px;border-top:1px solid var(--border);flex:none}
    @keyframes qt-enter{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}
    ${options.motionLevel === 'off' ? '*,*::before,*::after{transition:none!important;animation:none!important}' : ''}
    @media(prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}}
  `;
}

/** 轻量行内 path:line 悬停代码片段预览浮窗控制器。@author wangrong */
export class PathHoverPreviewController {
  private options: PathHoverPreviewOptions;
  private readonly doc: Document | null;
  private readonly win: Window | null;
  private readonly ime = new ImeCompositionGuard();
  private readonly pathHover = new HoverIntentController({ enterDelayMs: 250, leaveDelayMs: 160 });
  private readonly cleanups: Array<() => void> = [];
  private preview: Surface | null = null;
  private pathTarget: PathTarget | null = null;
  private lastPathHoverScanMs = 0;
  private lastPathHoverEl: Element | null = null;
  private readonly pathMatchCache = new WeakMap<Element, { text: string; matches: PathLineMatch[] }>();
  private quickLook: { match: PathLineMatch; result: PathLineQuickLookResult } | null = null;
  private previewEpoch = 0;
  private selecting = false;
  private disposed = false;

  constructor(opts: PathHoverPreviewOptions = {}) {
    this.options = { ...opts };
    this.doc = typeof document === 'undefined' ? null : document;
    this.win = this.doc?.defaultView ?? null;
    if (!this.doc || !this.win) return;
    this.cleanups.push(this.ime.attach(this.doc));
    this.listen(this.doc, 'compositionstart', () => { this.hidePreviewPopover(); }, true);
    this.listen(this.doc, 'pointerdown', (event) => this.onPointerDown(event as PointerEvent), true);
    this.listen(this.doc, 'pointerup', () => { this.selecting = false; }, true);
    this.listen(this.doc, 'pointercancel', () => { this.selecting = false; }, true);
    this.listen(this.doc, 'pointermove', (event) => this.onPathHover(event as PointerEvent), { passive: true });
    this.listen(this.doc, 'pointerout', (event) => { if (!(event as PointerEvent).relatedTarget) this.hidePreviewPopover(); });
    this.listen(this.doc, 'keydown', (event) => {
      if ((event as KeyboardEvent).key === 'Escape' && !this.ime.isComposing()) this.hidePreviewPopover();
    }, true);
    this.listen(this.doc, 'scroll', (event) => {
      if (!closestAcrossRoots(event.target as Node, PLUGIN_SELECTOR)) this.hidePreviewPopover();
    }, { capture: true, passive: true });
    this.listen(this.win, 'resize', () => { this.hidePreviewPopover(); });
    this.listen(this.win, 'blur', () => { this.selecting = false; this.hidePreviewPopover(); });
    this.listen(this.doc, 'visibilitychange', () => { if (this.doc?.hidden) this.hidePreviewPopover(); });
    if (this.win.visualViewport) {
      this.listen(this.win.visualViewport, 'resize', () => { this.hidePreviewPopover(); });
      this.listen(this.win.visualViewport, 'scroll', () => { this.hidePreviewPopover(); });
    }
    const media = this.win.matchMedia?.('(prefers-color-scheme: dark)');
    if (media) this.listen(media, 'change', () => this.refreshTheme());
  }

  updateOptions(opts: Partial<PathHoverPreviewOptions>): void {
    if (this.disposed) return;
    const appearanceOnly = Object.entries(opts).every(([key, value]) => ['themeMode', 'accentPreset', 'isDark'].includes(key) || this.options[key as keyof PathHoverPreviewOptions] === value);
    this.options = { ...this.options, ...opts };
    if (appearanceOnly) { this.refreshTheme(); return; }
    this.hidePreviewPopover();
    this.refreshTheme();
  }

  hidePreviewPopover(): void {
    this.previewEpoch++;
    this.pathHover.activate('');
    this.pathTarget = null;
    this.quickLook = null;
    if (this.preview) this.preview.host.hidden = true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.hidePreviewPopover();
    this.pathHover.destroy();
    this.ime.reset();
    for (const cleanup of this.cleanups.splice(0)) cleanup();
    this.preview?.host.remove();
    this.preview = null;
    this.options = {};
  }

  private listen(target: EventTarget, type: string, callback: EventListener, options?: boolean | AddEventListenerOptions): void {
    target.addEventListener(type, callback, options);
    this.cleanups.push(() => target.removeEventListener(type, callback, options));
  }

  private invoke(callback: () => void | Promise<void>): void {
    try { void Promise.resolve(callback()).catch(() => this.options.onError?.(cdpT('操作未完成，请重试', 'Action failed. Please try again.'))); }
    catch { this.options.onError?.(cdpT('操作未完成，请重试', 'Action failed. Please try again.')); }
  }

  private refreshTheme(): void {
    if (this.disposed || !this.preview) return;
    const css = themeCss(this.options);
    if (this.preview.style.textContent !== css) this.preview.style.textContent = css;
  }

  private createSurface(id: string, className: string): Surface | null {
    if (!this.doc?.body || this.doc.getElementById(id)) return null;
    const host = this.doc.createElement('div');
    host.id = id;
    host.hidden = true;
    host.style.cssText = 'position:fixed;pointer-events:auto;z-index:2147483646;';
    const shadow = host.attachShadow({ mode: 'open' });
    const style = this.doc.createElement('style');
    style.textContent = themeCss(this.options);
    const panel = this.doc.createElement('section');
    panel.className = `panel ${className}`;
    shadow.append(style, panel);
    this.doc.body.append(host);
    return { host, shadow, style, panel };
  }

  private icon(name: keyof typeof ICON_PATHS): SVGSVGElement {
    const svg = this.doc!.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = this.doc!.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', ICON_PATHS[name]);
    svg.append(path);
    return svg;
  }

  private button(action: string, label: string, icon?: keyof typeof ICON_PATHS, iconOnly = false): HTMLButtonElement {
    const button = this.doc!.createElement('button');
    button.type = 'button';
    button.dataset.action = action;
    button.title = label;
    button.setAttribute('aria-label', label);
    if (icon) button.append(this.icon(icon));
    if (iconOnly) button.className = 'icon-button';
    else button.append(this.doc!.createTextNode(label));
    return button;
  }

  private viewport(): { left: number; top: number; width: number; height: number } {
    const visual = this.win?.visualViewport;
    return { left: visual?.offsetLeft ?? 0, top: visual?.offsetTop ?? 0, width: visual?.width ?? this.win?.innerWidth ?? 1024, height: visual?.height ?? this.win?.innerHeight ?? 768 };
  }

  private placeFloating(surface: Surface, anchor: DOMRect): void {
    const view = this.viewport();
    const width = Math.max(1, view.width - 16);
    const availableAbove = Math.max(0, anchor.top - view.top - 14);
    const availableBelow = Math.max(0, view.top + view.height - anchor.bottom - 14);
    surface.host.style.maxWidth = `${width}px`;
    surface.host.style.width = `${Math.min(440, width)}px`;
    surface.host.style.maxHeight = `${Math.min(400, Math.max(30, availableAbove, availableBelow))}px`;
    surface.host.hidden = false;
    const rect = surface.host.getBoundingClientRect();
    const useAbove = availableBelow < rect.height && availableAbove > availableBelow;
    const left = anchor.left + anchor.width / 2 - rect.width / 2;
    const top = useAbove ? anchor.top - rect.height - 6 : anchor.bottom + 6;
    surface.host.style.left = `${Math.max(view.left + 8, Math.min(left, view.left + view.width - rect.width - 8))}px`;
    surface.host.style.top = `${Math.max(view.top + 8, Math.min(top, view.top + view.height - rect.height - 8))}px`;
  }

  private onPointerDown(event: PointerEvent): void {
    if (closestAcrossRoots(event.target as Node, PLUGIN_SELECTOR)) return;
    this.selecting = event.button === 0;
    this.hidePreviewPopover();
  }

  private ensurePreview(): Surface | null {
    if (this.preview) return this.preview;
    this.preview = this.createSurface(QUOTE_PREVIEW_HOST_ID, 'preview');
    if (!this.preview) return null;
    this.preview.panel.setAttribute('role', 'dialog');
    this.preview.panel.setAttribute('aria-label', cdpT('代码片段预览', 'Snippet Preview'));
    this.listen(this.preview.host, 'pointerenter', () => { this.pathHover.cancel(); });
    this.listen(this.preview.host, 'pointerleave', () => this.leavePreview());
    this.listen(this.preview.shadow, 'focusin', () => { this.pathHover.cancel(); });
    this.listen(this.preview.shadow, 'focusout', (event) => {
      if (!this.preview?.shadow.contains((event as FocusEvent).relatedTarget as Node | null)) this.leavePreview();
    });
    this.listen(this.preview.shadow, 'click', (event) => this.onPreviewClick(event));
    return this.preview;
  }

  private leavePreview(): void {
    this.pathHover.leave(() => this.hidePreviewPopover());
  }

  private renderPreview(title: string, content: string, rect: DOMRect, tokens?: number, pathActions = false): void {
    if (this.disposed || this.ime.isComposing() || !this.doc) return;
    const preview = this.ensurePreview();
    if (!preview) return;
    const header = this.doc.createElement('header');
    const name = this.doc.createElement('span'); name.className = 'title'; name.textContent = title; name.title = title;
    header.append(this.icon('file'), name, this.button('close', cdpT('关闭预览', 'Close preview'), 'close', true));
    const body = this.doc.createElement('pre'); body.textContent = content; body.tabIndex = 0;
    const footer = this.doc.createElement('footer');
    if (tokens !== undefined) {
      const badge = this.doc.createElement('span'); badge.className = 'tokens'; badge.textContent = `~${tokens.toLocaleString()} tok`; footer.append(badge);
    }
    if (pathActions) {
      if (this.options.onAddQuote) footer.append(this.button('add-path', cdpT('写入输入框', 'Insert to Composer'), 'quote'));
      if (this.options.onOpenQuickLook) footer.append(this.button('open-path', cdpT('打开快览', 'Open Quick Look'), 'open'));
    }
    preview.panel.replaceChildren(header, body, ...(footer.hasChildNodes() ? [footer] : []));
    this.placeFloating(preview, rect);
  }

  private onPreviewClick(event: Event): void {
    if (this.ime.isComposing()) return;
    const action = elementOf(event.target as Node)?.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (action === 'close') { this.hidePreviewPopover(); return; }
    const quickLook = this.quickLook;
    if (!quickLook) return;
    if (action === 'add-path' && this.options.onAddQuote) {
      this.options.onAddQuote({ ...quickLook.match }, { ...quickLook.result });
      this.hidePreviewPopover();
    } else if (action === 'open-path' && this.options.onOpenQuickLook) {
      this.invoke(() => this.options.onOpenQuickLook!({ ...quickLook.match }, { ...quickLook.result }));
    }
  }

  private onPathHover(event: PointerEvent): void {
    if (!this.options.onPathLineQuickLook || this.disposed || this.ime.isComposing() || this.selecting || event.buttons) return;
    const element = elementOf(event.target as Node);
    if (!element) return;
    if (closestAcrossRoots(element, `#${QUOTE_PREVIEW_HOST_ID}`)) return;
    if (closestAcrossRoots(element, BLOCKED_SELECTOR)) { this.leavePath(); return; }
    let root: Element | null;
    try { root = this.options.getMessageRoot ? this.options.getMessageRoot() : element.closest(MESSAGE_SELECTOR); }
    catch { this.leavePath(); return; }
    if (!root?.contains(element)) { this.leavePath(); return; }
    if (this.pathTarget?.element.isConnected && containsPoint(this.pathTarget.rect, event.clientX, event.clientY)) return;
    const now = Date.now();
    if (!this.pathTarget && element === this.lastPathHoverEl && now - this.lastPathHoverScanMs < 60) return;
    this.lastPathHoverEl = element;
    this.lastPathHoverScanMs = now;
    const target = this.pathAtPoint(element, root, event.clientX, event.clientY);
    if (!target) { this.leavePath(); return; }
    if (target.key === this.pathTarget?.key && target.element === this.pathTarget.element) return;
    this.hidePreviewPopover();
    this.pathTarget = target;
    this.pathHover.enter(target.key, () => { if (this.pathTarget === target) this.requestPathPreview(target); });
  }

  private leavePath(): void {
    if (!this.pathTarget) return;
    this.pathTarget = null;
    this.pathHover.leave(() => this.hidePreviewPopover());
  }

  private pathAtPoint(element: Element, root: Element, x: number, y: number): PathTarget | null {
    if (!this.doc) return null;
    const capsule = element.closest('[data-uri], a[href^="file://"]');
    if (capsule && root.contains(capsule)) {
      const rawUri = (capsule.getAttribute('data-uri') || capsule.getAttribute('href') || '').trim();
      if (rawUri) {
        const match = extractFileUriPathLineMatch(rawUri, capsule.textContent ?? '');
        if (!match) return null;
        const rects = typeof capsule.getClientRects === 'function' ? Array.from(capsule.getClientRects()) : [];
        const rect = rects.find((item) => containsPoint(item, x, y)) ?? capsule.getBoundingClientRect();
        return containsPoint(rect, x, y)
          ? { match, element: capsule, rect, key: `uri:${match.path}:${match.line}:${match.endLine ?? ''}` }
          : null;
      }
    }
    const block = element.closest('code, pre, a, p, li') ?? element;
    const scope = root.contains(block) ? block : element;
    const nodes: Array<{ node: Text; start: number; end: number }> = [];
    let text = '';
    const walker = this.doc.createTreeWalker(scope, 4, { acceptNode: (node) => closestAcrossRoots(node, BLOCKED_SELECTOR) ? 2 : 1 });
    let node = walker.nextNode();
    while (node && text.length <= 24000) {
      const value = node.textContent ?? '';
      nodes.push({ node: node as Text, start: text.length, end: text.length + value.length }); text += value;
      node = walker.nextNode();
    }
    if (text.length > 24000) return null;
    const cached = this.pathMatchCache.get(scope);
    const matches = cached && cached.text === text ? cached.matches : extractPathLineMatches(text);
    if (!cached || cached.text !== text) this.pathMatchCache.set(scope, { text, matches });
    for (const match of matches) {
      const start = nodes.find((item) => item.start <= match.index && item.end > match.index);
      const end = nodes.find((item) => item.start < match.endIndex && item.end >= match.endIndex);
      if (!start || !end) continue;
      const range = this.doc.createRange(); range.setStart(start.node, match.index - start.start); range.setEnd(end.node, match.endIndex - end.start);
      const rect = Array.from(range.getClientRects()).find((item) => containsPoint(item, x, y));
      if (rect) return { match, element: scope, rect, key: `${match.index}:${match.raw}` };
    }
    return null;
  }

  private requestPathPreview(target: PathTarget): void {
    const request = this.options.onPathLineQuickLook;
    if (!request || this.disposed || this.ime.isComposing() || !target.element.isConnected) return;
    const epoch = ++this.previewEpoch;
    this.quickLook = null;
    this.renderPreview(target.match.raw, cdpT('正在读取片段…', 'Loading snippet...'), target.rect);
    const accepts = () => !this.disposed && !this.ime.isComposing() && this.previewEpoch === epoch && target.element.isConnected && Boolean(this.preview && !this.preview.host.hidden);
    let response: ReturnType<NonNullable<PathHoverPreviewOptions['onPathLineQuickLook']>>;
    try { response = request({ ...target.match }); }
    catch { if (accepts()) this.renderPreview(target.match.raw, cdpT('暂时无法读取此片段', 'Unable to load snippet'), target.rect); return; }
    void Promise.resolve(response).then((result) => {
      if (!accepts()) return;
      if (!result || result.ok === false || typeof result.content !== 'string') {
        this.renderPreview(target.match.raw, result?.error || cdpT('暂无可预览的片段', 'No preview available'), target.rect); return;
      }
      this.quickLook = { match: { ...target.match }, result: { ...result } };
      this.renderPreview(result.label || target.match.raw, result.content, target.rect, estimateTokenCount(result.content), true);
    }).catch(() => { if (accepts()) this.renderPreview(target.match.raw, cdpT('暂时无法读取此片段', 'Unable to load snippet'), target.rect); });
  }
}
