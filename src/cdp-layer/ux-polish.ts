import type { ThoughtSummaryResult } from '../shared/types.js';
import { cdpT } from '../i18n/cdp-i18n.js';
import { copyTextFallback } from './l2-utils.js';

export const THOUGHT_SUMMARY_HOST_ID = 'agy-prism-l2-thought-summary';

export function resolveBarDensity(
  width: number,
  opts?: { nativeIndicatorActive?: boolean; visibleCount?: number }
): 'full' | 'compact' | 'icons' | 'minimal' {
  // 用户仅勾选 1–2 个底栏项时占用空间极小，保留完整文字标签避免窄窗下误隐核心信息（如仓库分支）
  if (typeof opts?.visibleCount === 'number' && opts.visibleCount > 0 && opts.visibleCount <= 2) {
    if (!Number.isFinite(width) || width < 320) return 'compact';
    return opts?.nativeIndicatorActive && width < 420 ? 'compact' : 'full';
  }
  const base: 'full' | 'compact' | 'icons' | 'minimal' =
    !Number.isFinite(width) || width < 340
      ? 'minimal'
      : width < 440
        ? 'icons'
        : width < 560
          ? 'compact'
          : 'full';
  if (!opts?.nativeIndicatorActive) return base;
  // 宿主启用原生 Context/Quota 指示器时始终主动降档，避免缩放或分栏时覆写回 full 造成底栏挤压
  if (base === 'full') return 'compact';
  if (base === 'compact') return 'icons';
  return base;
}

/** 组合输入期间只保留最新刷新任务，避免打断候选词和宿主编辑状态。@author wangrong */
export class ImeCompositionGuard {
  private composing = false;
  private pendingTask: (() => void) | null = null;

  beginComposition(): void { this.composing = true; }
  endComposition(): void {
    this.composing = false;
    const pending = this.pendingTask;
    this.pendingTask = null;
    pending?.();
  }
  reset(): void { this.composing = false; this.pendingTask = null; }
  isComposing(): boolean { return this.composing; }
  scheduleOrRun(task: () => void): void {
    if (this.composing) this.pendingTask = task;
    else task();
  }
  attach(target: EventTarget): () => void {
    let detached = false;
    const listenerOpts = { capture: true };
    const begin = () => { if (!detached) this.beginComposition(); };
    const end = () => { if (!detached) this.endComposition(); };
    target.addEventListener('compositionstart', begin, listenerOpts);
    target.addEventListener('compositionend', end, listenerOpts);
    target.addEventListener('blur', end, listenerOpts);
    const win = (target as Document | null)?.defaultView;
    if (win && win !== target && typeof win.addEventListener === 'function') {
      win.addEventListener('blur', end);
    }
    return () => {
      detached = true;
      target.removeEventListener('compositionstart', begin, listenerOpts);
      target.removeEventListener('compositionend', end, listenerOpts);
      target.removeEventListener('blur', end, listenerOpts);
      if (win && win !== target && typeof win.removeEventListener === 'function') {
        win.removeEventListener('blur', end);
      }
      this.reset();
    };
  }
}

/** 只有指针稳定停留才展开子菜单；空闲及销毁后没有活动计时器。@author wangrong */
export class HoverIntentController {
  private enterTimer: unknown = null;
  private leaveTimer: unknown = null;
  private activeKey: string | null = null;
  private destroyed = false;
  private readonly setTimer: (callback: () => void, delay: number) => unknown;
  private readonly clearTimer: (timer: unknown) => void;
  private readonly enterDelayMs: number;
  private readonly leaveDelayMs: number;

  constructor(options: {
    enterDelayMs?: number; leaveDelayMs?: number;
    setTimeout?: (callback: () => void, delay: number) => unknown;
    clearTimeout?: (timer: unknown) => void;
  } = {}) {
    this.enterDelayMs = options.enterDelayMs ?? 250;
    this.leaveDelayMs = options.leaveDelayMs ?? 180;
    this.setTimer = options.setTimeout ?? ((fn, ms) => globalThis.setTimeout(fn, ms));
    this.clearTimer = options.clearTimeout ?? ((id) => globalThis.clearTimeout(id as ReturnType<typeof setTimeout>));
  }
  enter(key: string, onEnter: () => void): void {
    if (this.destroyed) return;
    this.cancel();
    if (this.activeKey === key) return;
    this.enterTimer = this.setTimer(() => {
      this.enterTimer = null;
      this.activeKey = key;
      onEnter();
    }, this.enterDelayMs);
  }
  leave(onLeave: () => void): void {
    if (this.destroyed) return;
    this.cancel();
    if (this.activeKey === null) return;
    this.leaveTimer = this.setTimer(() => {
      this.leaveTimer = null;
      this.activeKey = null;
      onLeave();
    }, this.leaveDelayMs);
  }
  activate(key: string): void {
    if (this.destroyed) return;
    this.cancel();
    this.activeKey = key;
  }
  cancel(): void {
    if (this.enterTimer !== null) this.clearTimer(this.enterTimer);
    if (this.leaveTimer !== null) this.clearTimer(this.leaveTimer);
    this.enterTimer = null;
    this.leaveTimer = null;
  }
  hasPendingTimer(): boolean { return this.enterTimer !== null || this.leaveTimer !== null; }
  destroy(): void { this.cancel(); this.activeKey = null; this.destroyed = true; }
}

export function buildCompactLayoutCss(enabled: boolean): string {
  if (!enabled) return '';
  return `
    [data-testid="agent-response"] p { margin-block: .45em !important; }
    [data-testid="agent-response"] :is(ul, ol) { margin-block: .45em !important; }
    [data-testid="agent-response"] li { margin-block: .15em !important; line-height: 1.5; }
    [data-testid="agent-response"] :is(pre, details) { margin-block: .5em !important; }
    [data-testid="agent-response"] :is(.agy-prism-code-folded, .agy-prism-tool-folded) {
      max-height: 140px !important; overflow: hidden !important;
      border-bottom: 1px solid var(--ps-border-strong, #8888) !important;
    }
  `;
}

// 折叠规则与紧凑开关独立；类直接落在 pre/details 本身，兼容右键折叠动作。
export const LONG_CONTENT_FOLD_CSS = `
  pre.agy-prism-code-folded, details.agy-prism-tool-folded { max-height:180px !important; overflow:hidden !important; }
  .agy-prism-code-fold-btn { cursor:pointer; margin:4px 0; font:inherit; font-size:11px; }
`;

/** 长代码与工具结果共用折叠绑定，卸载时恢复宿主节点。@author wangrong */
export class LongContentFoldController {
  private readonly entries = new Map<HTMLElement, { button: HTMLButtonElement; update: () => void; click: () => void; lastLen: number }>();
  private readonly observer = new MutationObserver((records) => {
    for (const record of records) this.entries.get(record.target as HTMLElement)?.update();
  });

  private unbindElement(element: HTMLElement): void {
    const entry = this.entries.get(element);
    if (!entry) return;
    entry.button.removeEventListener('click', entry.click);
    entry.button.remove();
    element.classList.remove('agy-prism-code-folded', 'agy-prism-tool-folded');
    delete element.dataset.agyFoldBound;
    this.entries.delete(element);
  }

  sync(): void {
    const countLines = (text: string): number => {
      let count = 1;
      for (let idx = text.indexOf('\n'); idx !== -1; idx = text.indexOf('\n', idx + 1)) count += 1;
      return count;
    };
    let removed = false;
    for (const [element, entry] of this.entries) {
      if (!element.isConnected) {
        entry.button.removeEventListener('click', entry.click);
        entry.button.remove();
        this.entries.delete(element);
        removed = true;
      }
    }
    const selector = '[data-testid="agent-response"] pre, [data-testid*="tool"] pre, [data-testid="agent-response"] details[open], [data-testid*="tool"] details[open], main details[open]';
    for (const element of document.querySelectorAll<HTMLElement>(selector)) {
      if (
        element.closest(
          '[id^="agy-prism-"], [data-agy-prism-inline-monitor], [contenteditable], .monaco-editor, [data-testid*="file-view"], [data-testid*="file-viewer"], [data-testid*="diff-view"], [data-testid*="side-panel"], [data-side-panel-focus-scope="true"]'
        )
      ) {
        continue;
      }
      if (!element.parentElement) continue;
      if (this.entries.has(element)) continue;
      const rawText = element.textContent || '';
      const lineCount = countLines(rawText);
      if (lineCount < 36) continue;
      // 展开工具容器已覆盖内部长输出，避免重复叠加两套折叠按钮；若先前已绑内部 <pre> 则先卸载它。
      if (element.tagName === 'PRE' && element.closest('details[open]')) continue;
      if (element.tagName === 'DETAILS' && typeof element.contains === 'function') {
        for (const [existingEl] of [...this.entries]) {
          if (existingEl.tagName === 'PRE' && element.contains(existingEl)) {
            this.unbindElement(existingEl);
            removed = true;
          }
        }
      }
      const foldClass = element.tagName === 'DETAILS' ? 'agy-prism-tool-folded' : 'agy-prism-code-folded';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'agy-prism-code-fold-btn';
      button.setAttribute('data-agy-prism-fold-btn', '1');
      element.dataset.agyFoldBound = '1';
      let cachedLines = lineCount;
      let cachedLen = rawText.length;
      const update = () => {
        const curText = element.textContent || '';
        if (curText.length !== cachedLen) {
          cachedLen = curText.length;
          cachedLines = countLines(curText);
        }
        const folded = element.classList.contains(foldClass);
        const text = folded
          ? cdpT(`展开 (${cachedLines}行)`, `Expand (${cachedLines} lines)`)
          : cdpT(`折叠 (${cachedLines}行)`, `Collapse (${cachedLines} lines)`);
        if (button.textContent !== text) button.textContent = text;
        button.setAttribute('aria-expanded', String(!folded));
        button.hidden = element.tagName === 'DETAILS' && !element.hasAttribute('open');
      };
      const click = () => { element.classList.toggle(foldClass); update(); };
      button.addEventListener('click', click);
      element.parentElement.insertBefore(button, element);
      this.entries.set(element, { button, update, click, lastLen: cachedLen });
      this.observer.observe(element, { attributes: true, attributeFilter: ['class', 'open'] });
      update();
    }
    // MutationObserver 没有 unobserve；仅在卸载过节点时重绑存活节点，释放已切走会话的 DOM 引用。
    if (removed) {
      this.observer.disconnect();
      for (const element of this.entries.keys()) this.observer.observe(element, { attributes: true, attributeFilter: ['class', 'open'] });
    }
    // 仅对文本长度实际发生变化的流式节点做增量更新，避免每 260ms 全量重复 split('\n')
    for (const [element, entry] of this.entries) {
      const len = (element.textContent || '').length;
      if (len !== entry.lastLen) {
        entry.lastLen = len;
        entry.update();
      }
    }
  }
  destroy(): void {
    this.observer.disconnect();
    for (const element of [...this.entries.keys()]) {
      this.unbindElement(element);
    }
  }
}

export function extractThoughtTarget(el: HTMLElement | null): { element: HTMLElement; text: string } | null {
  if (!el || el.closest('input, textarea, select, [contenteditable], [data-lexical-editor], [id^="agy-prism-"], [data-agy-prism-inline-monitor]')) return null;
  const element = el.closest<HTMLElement>(
    '[data-testid*="thought"], [data-testid*="thinking"], [aria-label*="Thought" i], [aria-label*="Reasoning" i], [aria-label*="思考"], [aria-label*="推理"], [aria-label*="思维"], [aria-label*="思維"], details'
  );
  if (!element || element.closest('[id^="agy-prism-"], [data-agy-prism-inline-monitor]')) return null;
  if (element.tagName === 'DETAILS') {
    // 避免普通工具 Diff 折叠块误触发思考摘要：仅放行摘要/属性具思考特征或非 Diff/代码专用块
    const tid = String(element.getAttribute?.('data-testid') || '').toLowerCase();
    if (tid.includes('diff') || tid.includes('file-change')) return null;
  }
  const text = (element.innerText || element.textContent || '').trim();
  return text.length >= 24 ? { element, text } : null;
}

function esc(text: string): string {
  return String(text).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}

/** 独立浮卡只在用户请求时挂载；关闭后忽略迟到结果并完整解绑。@author wangrong */
export class ThoughtSummaryOverlay {
  private host: HTMLElement | null = null;
  private result: ThoughtSummaryResult | null = null;
  private previousFocus: HTMLElement | null = null;
  private readonly onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') this.close(true); };
  private readonly onOutside = (event: Event) => {
    if (this.host && !event.composedPath().includes(this.host)) this.close(false);
  };

  constructor(private readonly isDark?: () => boolean) {}

  showLoading(anchorRect?: Pick<DOMRect, 'left' | 'bottom'>): void {
    this.close(false);
    this.previousFocus = document.activeElement as HTMLElement | null;
    const host = document.createElement('div');
    host.id = THOUGHT_SUMMARY_HOST_ID;
    const width = Math.min(400, Math.max(0, window.innerWidth - 24));
    const left = Math.max(12, Math.min(anchorRect?.left ?? window.innerWidth - width - 20, window.innerWidth - width - 12));
    const top = Math.max(12, Math.min(anchorRect?.bottom ?? 72, window.innerHeight - 220));
    host.style.cssText = `position:fixed;z-index:2147483610;left:${left}px;top:${top}px;width:${width}px;max-height:calc(100vh - ${top + 12}px);`;
    if (this.isDark) host.dataset.theme = this.isDark() ? 'dark' : 'light';
    host.attachShadow({ mode: 'open' });
    this.host = host;
    document.body.appendChild(host);
    document.addEventListener('keydown', this.onKey, true);
    document.addEventListener('pointerdown', this.onOutside, true);
    this.render(`<p role="status">${esc(cdpT('正在提炼中文要点…', 'Summarizing key points...'))}</p>`);
    host.shadowRoot?.querySelector<HTMLButtonElement>('[data-close]')?.focus();
  }

  showResult(result: ThoughtSummaryResult): void {
    if (!this.host) return;
    this.result = result;
    const modeLabel = result.mode === 'flash' ? cdpT('Flash 沙盒', 'Flash Sandbox') : cdpT('本地提炼', 'Local Extract');
    const badges = `<div class="badges"><span>${esc(modeLabel)}</span>${result.redacted ? `<span>${esc(cdpT('已脱敏', 'Redacted'))}</span>` : ''}${result.cached ? `<span>${esc(cdpT('缓存', 'Cached'))}</span>` : ''}</div>`;
    this.render(result.ok ? `${badges}<h3>${esc(result.headline)}</h3><ul>${result.bullets.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      <p class="conclusion">${esc(result.conclusion)}</p><button type="button" data-copy>${esc(cdpT('复制要点', 'Copy Summary'))}</button>`
      : `<p role="alert">${esc(result.error || cdpT('摘要失败，请重试', 'Summary failed. Please try again.'))}</p>`);
  }

  private render(content: string): void {
    const shadow = this.host?.shadowRoot;
    if (!shadow) return;
    const headerTitle = esc(cdpT('思考要点', 'Thought Summary'));
    const closeLabel = esc(cdpT('关闭', 'Close'));
    shadow.innerHTML = `<style>
      :host{--surface:#fff;--text:#202329;--muted:#626874;--border:#cdd2da;--subtle:#f3f5f8;color-scheme:light;font:13px/1.6 system-ui,sans-serif;color:var(--text)}
      @media(prefers-color-scheme:dark){:host(:not([data-theme="light"])){--surface:#202228;--text:#eef0f4;--muted:#adb5c2;--border:#555d6a;--subtle:#2b2e36;color-scheme:dark}}
      :host([data-theme="dark"]){--surface:#202228;--text:#eef0f4;--muted:#adb5c2;--border:#555d6a;--subtle:#2b2e36;color-scheme:dark}
      *{box-sizing:border-box}.card{background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:16px;max-height:inherit;overflow:auto;box-shadow:0 8px 28px #0002;overflow-wrap:anywhere}
      header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}header span{color:var(--muted)}
      h3{font-size:15px;line-height:1.5;margin:12px 0}ul{padding-left:20px;margin:10px 0}li{margin:6px 0}p{margin:8px 0}
      .badges{display:flex;gap:6px;flex-wrap:wrap}.badges span{font-size:11px;padding:1px 6px;border:1px solid var(--border);border-radius:5px;color:var(--muted)}
      .conclusion{padding-top:10px;border-top:1px solid var(--border)}button{font:inherit;color:inherit;background:var(--subtle);border:1px solid var(--border);border-radius:6px;padding:4px 9px;cursor:pointer}button:focus-visible{outline:2px solid currentColor;outline-offset:2px}
      </style><section class="card" role="dialog" aria-label="${headerTitle}"><header><span>${headerTitle}</span><button type="button" data-close aria-label="${closeLabel}">×</button></header>${content}</section>`;
    shadow.querySelector('[data-close]')?.addEventListener('click', () => this.close(true));
    shadow.querySelector('[data-copy]')?.addEventListener('click', async (event) => {
      if (!this.result) return;
      const button = event.currentTarget as HTMLButtonElement;
      const payload = [this.result.headline, ...this.result.bullets.map((s) => `• ${s}`), this.result.conclusion].join('\n');
      try {
        await navigator.clipboard.writeText(payload);
        button.textContent = cdpT('已复制', 'Copied');
      } catch {
        // 受限 WebView 下剪贴板 API 可能被拒，回退隐藏 textarea 复制。
        button.textContent = copyTextFallback(payload) ? cdpT('已复制', 'Copied') : cdpT('复制失败', 'Copy failed');
      }
    });
  }

  close(shouldRestoreFocus = true): void {
    document.removeEventListener('keydown', this.onKey, true);
    document.removeEventListener('pointerdown', this.onOutside, true);
    const restoreFocus = shouldRestoreFocus && document.activeElement === this.host;
    this.host?.remove();
    this.host = null;
    this.result = null;
    if (restoreFocus && this.previousFocus?.isConnected) this.previousFocus.focus();
    this.previousFocus = null;
  }
  destroy(): void { this.close(false); }
}
