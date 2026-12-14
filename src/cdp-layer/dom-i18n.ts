// Layer 2 宿主界面非侵入、100% 可逆运行期 DOM 国际化引擎
// 核心原则：
// 1. 绝不修改客户端二进制或静态资源，仅在运行期对安全 UI 节点执行精确词典与结构化模板翻译
// 2. WeakMap 永久记忆原始英文文本与属性，支持 简/繁/英/外挂语言 无损直切，关闭即 100% 瞬间还原
// 3. 严格跳过代码块、编辑器、终端、用户对话正文与插件自身 Shadow DOM，杜绝任何误伤

import { MAX_HOST_TEXT_LENGTH, translateHostText } from '../i18n/host-registry.js';
import type { LocalePack } from '../i18n/types.js';

const TRANSLATABLE_ATTRS = [
  'aria-label',
  'title',
  'placeholder',
  'data-placeholder',
  'aria-placeholder',
  'data-tooltip',
  'aria-valuetext'
] as const;

const MODEL_TRIGGER_MARKER_ATTR = 'data-agy-prism-model-trigger';

/** 绝不翻译文本子节点的祖先选择器（代码、编辑器、终端、Markdown 正文、输入框内容、插件自身弹框与宠物） */
const SKIP_TEXT_ANCESTOR_SELECTOR = [
  'script',
  'style',
  'noscript',
  'template',
  'svg',
  'canvas',
  'pre',
  'code',
  'kbd',
  'samp',
  'var',
  'textarea',
  '[contenteditable="true"]',
  '[contenteditable=""]',
  '[data-lexical-editor]',
  '.monaco-editor',
  '.view-lines',
  '.xterm',
  '.cm-editor',
  '.ProseMirror',
  '.prose',
  '.markdown',
  '.markdown-body',
  '[role="code"]',
  '[class*="shiki"]',
  '[class*="hljs"]',
  '[data-testid*="markdown"]',
  '[data-testid*="message-content"]',
  '[data-testid="user-message"]',
  '[data-testid="user-message-bubble"]',
  '[data-testid*="code-block"]',
  '[data-testid*="code-view"]',
  '[data-testid*="file-view"]',
  '[data-testid*="diff-view"]',
  '[data-agy-prism-inline-monitor]',
  '[data-agy-prism-model-menu-effort]',
  '[data-agy-prism-hold-hint]',
  '[data-agy-prism-sidebar-badge]',
  '[data-agy-prism-fold-btn]',
  '#agy-prism-l2-hold-hint-host',
  '[id^="agy-prism-l2-"]'
].join(',');

/** 绝不翻译属性（aria-label/title/placeholder）的祖先选择器（允许输入控件与设置选项翻译属性） */
const SKIP_ATTR_ANCESTOR_SELECTOR = [
  'script',
  'style',
  'noscript',
  'template',
  'svg',
  'canvas',
  'pre',
  'code',
  '.monaco-editor',
  '.view-lines',
  '.xterm',
  '.cm-editor',
  '[role="code"]',
  '[class*="shiki"]',
  '[class*="hljs"]',
  '[data-testid*="code-view"]',
  '[data-testid*="file-view"]',
  '[data-testid*="diff-view"]',
  '[data-agy-prism-inline-monitor]',
  '[data-agy-prism-model-menu-effort]',
  '[data-agy-prism-hold-hint]',
  '[data-agy-prism-sidebar-badge]',
  '[data-agy-prism-fold-btn]',
  '#agy-prism-l2-hold-hint-host',
  '[id^="agy-prism-l2-"]'
].join(',');

export interface DomI18nStats {
  activeLocale: string | null;
  translatedTextCount: number;
  translatedElementCount: number;
}

function isPackActive(pack: LocalePack | null): pack is LocalePack {
  if (!pack) return false;
  const hasExact = Boolean(pack.exact && Object.keys(pack.exact).length > 0);
  const hasPatterns = Array.isArray(pack.patterns) && pack.patterns.length > 0;
  return hasExact || hasPatterns;
}

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const DOCUMENT_FRAGMENT_NODE = 11;

const INITIAL_SYNC_BUDGET = 1200;
const CHUNK_NODE_BUDGET = 600;
const CHUNK_MIN_NODES = 120;
const CHUNK_TIME_SLICE_MS = 10;
const MAX_MULTI_TEXT_CHILDREN = 16;

function isNodeConnected(node: Node): boolean {
  return node.isConnected !== false;
}

/** 快速判断节点是否属于插件自有 Layer 2 宿主或微标，避免无意义的 DOM 观察唤醒与 Shadow DOM 穿透 */
function isPluginOwnedNode(node: Node | null | undefined): boolean {
  if (!node || node.nodeType !== ELEMENT_NODE) return false;
  const el = node as Element;
  const id = typeof el.getAttribute === 'function' ? (el.getAttribute('id') ?? '') : ((el as { id?: string }).id ?? '');
  if (id.startsWith('agy-prism-l2-')) return true;
  if (typeof el.hasAttribute === 'function' && (
    el.hasAttribute('data-agy-prism-sidebar-badge') ||
    el.hasAttribute('data-agy-prism-inline-monitor') ||
    el.hasAttribute('data-agy-prism-model-menu-effort') ||
    el.hasAttribute('data-agy-prism-hold-hint') ||
    el.hasAttribute('data-agy-prism-fold-btn') ||
    el.hasAttribute('data-agy-prism-turn-stats')
  )) {
    return true;
  }
  return false;
}

export class HostDomTranslator {
  private activePack: LocalePack | null = null;
  private observer: MutationObserver | null = null;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private continueRafId: number | null = null;
  private clickRescanTimer: ReturnType<typeof setTimeout> | null = null;
  private clickListenerAttached = false;
  private pendingRoots = new Set<Node>();
  // 携带祖先已检标记与纯文本跳过标记，避免深层遍历时每个节点重复调用 closest() 向上爬树
  private scanStack: Array<{ node: Node; ancSafe: boolean; skipText: boolean }> = [];
  private mutating = false;

  private origTexts = new WeakMap<Text, string>();
  private lastAppliedTexts = new WeakMap<Text, string>();
  private touchedTexts = new Set<Text>();
  private multiTextElements = new WeakSet<Element>();

  private origAttrs = new WeakMap<Element, Map<string, string>>();
  private lastAppliedAttrs = new WeakMap<Element, Map<string, string>>();
  private touchedElements = new Set<Element>();
  private preservedTriggers = new Set<Element>();

  private readonly onDocumentClick = (ev: Event): void => {
    if (!this.activePack) return;
    const rawTarget = ev.target;
    const targetEl =
      rawTarget && typeof (rawTarget as Node).nodeType === 'number'
        ? (rawTarget as Node).nodeType === ELEMENT_NODE
          ? (rawTarget as Element)
          : (rawTarget as Node).parentElement
        : null;
    if (targetEl && typeof targetEl.closest === 'function') {
      if (targetEl.closest(SKIP_ATTR_ANCESTOR_SELECTOR)) return;
      // 在对话正文或编辑区点击、双击选词或划词松手时，若未命中交互按钮，不触发整棵 main 树重扫，避免卡顿与选区干扰
      const inEditableOrProse = Boolean(
        targetEl.closest(
          '.prose, .markdown, .markdown-body, [data-testid*="markdown"], [data-testid*="message-content"], [data-testid="user-message"], [data-testid="user-message-bubble"], [data-testid="agent-response"], textarea, input, [contenteditable="true"], [contenteditable=""], [data-lexical-editor]'
        )
      );
      if (inEditableOrProse && !targetEl.closest('button, [role="button"], [role="tab"], [role="menuitem"], summary')) {
        return;
      }
    }

    // 点击设置导航、Tab 或展开按钮后安排一次轻量兜底补扫，覆盖 CSS 显隐/Portal 复用等非 childList 切换场景
    if (this.clickRescanTimer !== null) {
      clearTimeout(this.clickRescanTimer);
    }
    this.clickRescanTimer = setTimeout(() => {
      this.clickRescanTimer = null;
      if (!this.activePack || !document.body) return;
      const scope =
        targetEl && isNodeConnected(targetEl) && typeof targetEl.closest === 'function'
          ? targetEl.closest('dialog[open], [role="dialog"], [aria-modal="true"], [role="tabpanel"], main') ?? document.body
          : document.body;
      this.pendingRoots.add(scope);
      this.scheduleFlush(16);
    }, 140);
  };

  /** 切换当前生效语言包；传入 null 或无词条的英文包时 100% 无损还原原文并停止监听 */
  public apply(pack: LocalePack | null): void {
    this.clearTimers();
    this.pendingRoots.clear();
    this.scanStack.length = 0;

    if (!isPackActive(pack)) {
      this.stopObserver();
      this.activePack = null;
      this.restoreAll();
      return;
    }

    this.activePack = pack;
    this.withMutationGuard(() => {
      this.retranslateTrackedNodes();
      if (document.body) {
        this.scanStack.push({ node: document.body, ancSafe: false, skipText: false });
        this.drainScanStack(INITIAL_SYNC_BUDGET, Number.POSITIVE_INFINITY);
      }
      if (this.scanStack.length === 0) {
        this.pruneDisconnected();
      }
    });
    this.ensureObserver();
    if (this.scanStack.length > 0) {
      this.scheduleContinuation();
    }
  }

  /** 热重载或插件卸载时彻底停止监听并还原全部宿主文本 */
  public destroy(): void {
    this.apply(null);
  }

  /** 返回当前实时翻译统计（供自检与诊断使用） */
  public getStats(): DomI18nStats {
    this.pruneDisconnected();
    return {
      activeLocale: this.activePack?.code ?? null,
      translatedTextCount: this.touchedTexts.size,
      translatedElementCount: this.touchedElements.size
    };
  }

  /** 返回后台 DOM MutationObserver 当前是否处于运行监听状态（关闭宿主汉化后应严格为 false，零流式 CPU 开销） */
  public isObserving(): boolean {
    return this.observer !== null;
  }

  private withMutationGuard(fn: () => void): void {
    this.mutating = true;
    try {
      fn();
    } finally {
      // 同步清空本轮自身修改 DOM 产生的记录，彻底消除自我回流与配额空耗
      this.observer?.takeRecords();
      this.mutating = false;
    }
  }

  private clearTimers(): void {
    if (this.flushTimer !== null) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    if (this.continueRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.continueRafId);
      this.continueRafId = null;
    }
    if (this.clickRescanTimer !== null) {
      clearTimeout(this.clickRescanTimer);
      this.clickRescanTimer = null;
    }
  }

  private stopObserver(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    if (this.clickListenerAttached && typeof document !== 'undefined') {
      document.removeEventListener('click', this.onDocumentClick, true);
      this.clickListenerAttached = false;
    }
  }

  private ensureObserver(): void {
    if (!document.body) return;
    if (!this.observer && typeof MutationObserver === 'function') {
      this.observer = new MutationObserver((records) => {
        if (this.mutating || !this.activePack) return;
        for (const rec of records) {
          if (isPluginOwnedNode(rec.target)) continue;
          if (rec.type === 'childList') {
            let sawTextChange = false;
            for (const added of rec.addedNodes) {
              if (added.nodeType === ELEMENT_NODE) {
                if (!isPluginOwnedNode(added)) this.pendingRoots.add(added);
              } else if (added.nodeType === TEXT_NODE) {
                sawTextChange = true;
                this.pendingRoots.add(added);
              }
            }
            if (!sawTextChange) {
              for (const removed of rec.removedNodes) {
                if (removed.nodeType === TEXT_NODE) {
                  sawTextChange = true;
                  break;
                }
              }
            }
            if (sawTextChange && rec.target && rec.target.nodeType === ELEMENT_NODE) {
              this.pendingRoots.add(rec.target);
            }
          } else if (rec.type === 'characterData') {
            if (rec.target) {
              const parent = rec.target.parentElement;
              if (isPluginOwnedNode(parent)) continue;
              if (parent && typeof parent.closest === 'function' && parent.closest(SKIP_TEXT_ANCESTOR_SELECTOR)) continue;
              if (parent && (this.multiTextElements.has(parent) || this.isPureMultiTextElement(parent))) {
                this.pendingRoots.add(parent);
              } else {
                this.pendingRoots.add(rec.target);
              }
            }
          } else if (rec.type === 'attributes') {
            if (rec.target) this.pendingRoots.add(rec.target);
          }
        }
        if (this.pendingRoots.size > 0) {
          this.scheduleFlush(32);
        }
      });
      this.observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: [...TRANSLATABLE_ATTRS]
      });
    }
    if (!this.clickListenerAttached && typeof document.addEventListener === 'function') {
      document.addEventListener('click', this.onDocumentClick, { capture: true, passive: true });
      this.clickListenerAttached = true;
    }
  }

  private scheduleFlush(delayMs = 32): void {
    if (this.flushTimer !== null || this.continueRafId !== null) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      this.runFlushSlice();
    }, delayMs);
  }

  private scheduleContinuation(): void {
    if (this.continueRafId !== null || this.flushTimer !== null) return;
    const canUseRaf =
      typeof requestAnimationFrame === 'function' &&
      (typeof document === 'undefined' || !document.hidden);
    if (canUseRaf) {
      this.continueRafId = requestAnimationFrame(() => {
        this.continueRafId = null;
        this.runFlushSlice();
      });
    } else {
      this.flushTimer = setTimeout(() => {
        this.flushTimer = null;
        this.runFlushSlice();
      }, 16);
    }
  }

  private enqueuePendingRootsToStack(): void {
    if (this.pendingRoots.size === 0) return;
    const candidates = [...this.pendingRoots].filter((n) => isNodeConnected(n));
    this.pendingRoots.clear();
    if (candidates.length === 0) return;

    // 小批次做祖先去重，避免父子节点重复进栈
    let filtered = candidates;
    if (candidates.length > 1 && candidates.length <= 64) {
      const elementCandidates = candidates.filter((n): n is Element => n.nodeType === ELEMENT_NODE);
      if (elementCandidates.length > 0) {
        filtered = candidates.filter((node) => {
          for (const el of elementCandidates) {
            if (el !== node && typeof el.contains === 'function' && el.contains(node)) {
              return false;
            }
          }
          return true;
        });
      }
    }

    for (let i = filtered.length - 1; i >= 0; i--) {
      this.scanStack.push({ node: filtered[i], ancSafe: false, skipText: false });
    }
  }

  private runFlushSlice(): void {
    if (!this.activePack) {
      this.pendingRoots.clear();
      this.scanStack.length = 0;
      return;
    }
    this.enqueuePendingRootsToStack();
    if (this.scanStack.length === 0) return;

    this.withMutationGuard(() => {
      this.drainScanStack(CHUNK_NODE_BUDGET, CHUNK_TIME_SLICE_MS);
      if (this.scanStack.length === 0 && this.pendingRoots.size === 0) {
        this.pruneDisconnected();
      }
    });

    // 若本时间片未扫完或期间有新节点入队，无缝续排下一片，绝不丢弃任何节点
    if (this.scanStack.length > 0 || this.pendingRoots.size > 0) {
      this.scheduleContinuation();
    }
  }

  private drainScanStack(maxNodes: number, maxMs: number): void {
    const startMs = typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : 0;
    const visitedMultiParents = new Set<Element>();
    let processed = 0;

    while (this.scanStack.length > 0 && processed < maxNodes) {
      if (
        processed >= CHUNK_MIN_NODES &&
        maxMs < Number.POSITIVE_INFINITY &&
        startMs > 0 &&
        performance.now() - startMs >= maxMs
      ) {
        break;
      }

      const entry = this.scanStack.pop()!;
      const { node, ancSafe, skipText } = entry;
      if (!isNodeConnected(node)) continue;

      if (node.nodeType === TEXT_NODE) {
        if (skipText) continue;
        const textNode = node as Text;
        const parent = textNode.parentElement;
        if (parent && (this.multiTextElements.has(parent) || this.isPureMultiTextElement(parent, ancSafe))) {
          if (!visitedMultiParents.has(parent)) {
            visitedMultiParents.add(parent);
            this.processMultiTextElement(parent, ancSafe);
          }
        } else {
          this.processTextNode(textNode, ancSafe);
        }
        processed++;
      } else if (node.nodeType === ELEMENT_NODE) {
        const el = node as Element;
        if (!ancSafe && (isPluginOwnedNode(el) || (typeof el.closest === 'function' && el.closest(SKIP_ATTR_ANCESTOR_SELECTOR)))) {
          continue;
        }
        this.processElementAttributes(el, true);
        processed++;

        const childSkipText = skipText || (
          ancSafe
            ? (typeof el.matches === 'function' && el.matches(SKIP_TEXT_ANCESTOR_SELECTOR))
            : Boolean(typeof el.closest === 'function' && el.closest(SKIP_TEXT_ANCESTOR_SELECTOR))
        );

        if (!childSkipText && this.isPureMultiTextElement(el, true)) {
          visitedMultiParents.add(el);
          this.processMultiTextElement(el, true);
          continue;
        }

        const children = el.childNodes;
        for (let i = children.length - 1; i >= 0; i--) {
          const child = children[i];
          if (child.nodeType === ELEMENT_NODE) {
            const childEl = child as Element;
            if (isPluginOwnedNode(childEl) || (typeof childEl.matches === 'function' && childEl.matches(SKIP_ATTR_ANCESTOR_SELECTOR))) {
              continue;
            }
            this.scanStack.push({ node: childEl, ancSafe: true, skipText: childSkipText });
          } else if (child.nodeType === TEXT_NODE && !childSkipText) {
            this.scanStack.push({ node: child, ancSafe: true, skipText: false });
          }
        }

        // 穿透宿主的开放 Shadow DOM（插件自身 Shadow host 已被 SKIP_ATTR_ANCESTOR_SELECTOR 拦截）
        const sr = (el as Element & { shadowRoot?: ShadowRoot | null }).shadowRoot;
        if (sr && sr.childNodes) {
          for (let i = sr.childNodes.length - 1; i >= 0; i--) {
            const child = sr.childNodes[i];
            if (child.nodeType === ELEMENT_NODE) {
              const childEl = child as Element;
              if (isPluginOwnedNode(childEl) || (typeof childEl.matches === 'function' && childEl.matches(SKIP_ATTR_ANCESTOR_SELECTOR))) {
                continue;
              }
              this.scanStack.push({ node: childEl, ancSafe: true, skipText: childSkipText });
            } else if (child.nodeType === TEXT_NODE && !childSkipText) {
              this.scanStack.push({ node: child, ancSafe: true, skipText: false });
            }
          }
        }
      } else if (node.nodeType === DOCUMENT_FRAGMENT_NODE) {
        const children = node.childNodes;
        for (let i = children.length - 1; i >= 0; i--) {
          const child = children[i];
          if (child.nodeType === ELEMENT_NODE || (child.nodeType === TEXT_NODE && !skipText)) {
            this.scanStack.push({ node: child, ancSafe: false, skipText });
          }
        }
      }
    }
  }

  private retranslateTrackedNodes(): void {
    const visitedMultiParents = new Set<Element>();
    for (const node of [...this.touchedTexts]) {
      if (!isNodeConnected(node)) {
        this.touchedTexts.delete(node);
        continue;
      }
      const parent = node.parentElement;
      if (parent && (this.multiTextElements.has(parent) || this.isPureMultiTextElement(parent))) {
        if (!visitedMultiParents.has(parent)) {
          visitedMultiParents.add(parent);
          this.processMultiTextElement(parent);
        }
      } else {
        this.processTextNode(node);
      }
    }
    for (const el of [...this.touchedElements]) {
      if (!isNodeConnected(el)) {
        this.touchedElements.delete(el);
        continue;
      }
      this.processElementAttributes(el);
    }
  }

  private isPureMultiTextElement(el: Element, textSafe = false): boolean {
    const count = el.childNodes?.length ?? 0;
    if (count < 2 || count > MAX_MULTI_TEXT_CHILDREN) return false;
    for (let i = 0; i < count; i++) {
      if (el.childNodes[i].nodeType !== TEXT_NODE) return false;
    }
    if (!textSafe && typeof el.closest === 'function' && el.closest(SKIP_TEXT_ANCESTOR_SELECTOR)) {
      return false;
    }
    return true;
  }

  /**
   * 处理 React 插值拆分为多个相邻 Text 子节点的纯文本元素（如 `Show {n} breakdowns`、`Your plan: {name}`）：
   * - 绝不增删任何 Text 节点，100% 保持 React Fiber 引用稳定
   * - 将整句译文写入首个 Text 节点，其余兄弟 Text 节点临时置空，卸载或切换语言时按 origTexts 逐个无损还原
   */
  private processMultiTextElement(el: Element, textSafe = false): void {
    const pack = this.activePack;
    if (!pack) return;
    if (!this.isPureMultiTextElement(el, textSafe)) return;

    const textNodes: Text[] = [];
    const origParts: string[] = [];
    for (let i = 0; i < el.childNodes.length; i++) {
      const tn = el.childNodes[i] as Text;
      textNodes.push(tn);
      const current = tn.nodeValue ?? '';
      const lastApplied = this.lastAppliedTexts.get(tn);
      let orig: string;
      if (this.origTexts.has(tn) && lastApplied === current) {
        orig = this.origTexts.get(tn)!;
      } else {
        orig = current;
        this.origTexts.set(tn, orig);
      }
      origParts.push(orig);
    }

    const combinedOrig = origParts.join('');
    const combinedTrimmed = combinedOrig.trim();
    if (combinedTrimmed && combinedTrimmed.length <= MAX_HOST_TEXT_LENGTH) {
      const next = translateHostText(combinedOrig, pack);
      if (next !== combinedOrig) {
        this.multiTextElements.add(el);
        for (let i = 0; i < textNodes.length; i++) {
          const tn = textNodes[i];
          const targetVal = i === 0 ? next : '';
          if (tn.nodeValue !== targetVal) {
            tn.nodeValue = targetVal;
          }
          this.lastAppliedTexts.set(tn, targetVal);
          this.touchedTexts.add(tn);
        }
        return;
      }
    }

    // 未命中整句翻译：若此前曾被整组翻译过，先将各兄弟节点还原为自身原文，再回退单节点独立翻译
    if (this.multiTextElements.has(el)) {
      for (let i = 0; i < textNodes.length; i++) {
        const tn = textNodes[i];
        const orig = origParts[i];
        if (this.lastAppliedTexts.get(tn) === (tn.nodeValue ?? '') && tn.nodeValue !== orig) {
          tn.nodeValue = orig;
        }
        this.lastAppliedTexts.delete(tn);
        this.touchedTexts.delete(tn);
      }
    }
    for (const tn of textNodes) {
      this.processTextNode(tn, textSafe);
    }
  }

  private processTextNode(node: Text, textSafe = false): void {
    const pack = this.activePack;
    if (!pack) return;
    const parent = node.parentElement;
    if (!parent || (!textSafe && typeof parent.closest === 'function' && parent.closest(SKIP_TEXT_ANCESTOR_SELECTOR))) return;

    const current = node.nodeValue ?? '';
    const trimmed = current.trim();
    if (!trimmed || trimmed.length > MAX_HOST_TEXT_LENGTH) return;

    const lastApplied = this.lastAppliedTexts.get(node);
    let orig: string;
    if (this.origTexts.has(node) && lastApplied === current) {
      orig = this.origTexts.get(node)!;
    } else {
      // 首次处理或宿主 React 主动刷新了新的英文动态文本
      orig = current;
      this.origTexts.set(node, orig);
    }

    const next = translateHostText(orig, pack);
    if (next !== current) {
      node.nodeValue = next;
    }
    if (next !== orig) {
      this.lastAppliedTexts.set(node, next);
      this.touchedTexts.add(node);
    } else {
      this.lastAppliedTexts.delete(node);
      this.touchedTexts.delete(node);
    }
  }

  private processElementAttributes(el: Element, ancestorChecked = false): void {
    const pack = this.activePack;
    if (!pack) return;
    if (!ancestorChecked && (isPluginOwnedNode(el) || (typeof el.closest === 'function' && el.closest(SKIP_ATTR_ANCESTOR_SELECTOR)))) return;

    let anyActive = false;
    let origMap = this.origAttrs.get(el);
    let lastMap = this.lastAppliedAttrs.get(el);

    for (const attr of TRANSLATABLE_ATTRS) {
      if (!el.hasAttribute(attr)) continue;
      const current = el.getAttribute(attr) ?? '';
      const trimmed = current.trim();
      if (!trimmed || trimmed.length > MAX_HOST_TEXT_LENGTH) continue;

      const lastApplied = lastMap?.get(attr);
      let orig: string;
      if (origMap?.has(attr) && lastApplied === current) {
        orig = origMap.get(attr)!;
      } else {
        orig = current;
        if (!origMap) {
          origMap = new Map<string, string>();
          this.origAttrs.set(el, origMap);
        }
        origMap.set(attr, orig);
      }

      const next = translateHostText(orig, pack);
      if (next !== current) {
        // 保护模型切换触发器的无 testid 识别锚点，避免翻译 aria-label 后丢失挂钩
        if (attr === 'aria-label' && orig.startsWith('Select model') && !el.hasAttribute('data-testid')) {
          el.setAttribute(MODEL_TRIGGER_MARKER_ATTR, '1');
          this.preservedTriggers.add(el);
        }
        el.setAttribute(attr, next);
      }

      if (next !== orig) {
        if (!lastMap) {
          lastMap = new Map<string, string>();
          this.lastAppliedAttrs.set(el, lastMap);
        }
        lastMap.set(attr, next);
        anyActive = true;
      } else if (lastMap) {
        lastMap.delete(attr);
      }
    }

    if (anyActive || (lastMap && lastMap.size > 0)) {
      this.touchedElements.add(el);
    } else {
      this.touchedElements.delete(el);
    }
  }

  private restoreAll(): void {
    this.withMutationGuard(() => {
      for (const node of this.touchedTexts) {
        if (node.isConnected) {
          const orig = this.origTexts.get(node);
          const last = this.lastAppliedTexts.get(node);
          if (orig !== undefined && last !== undefined && node.nodeValue === last) {
            node.nodeValue = orig;
          }
        }
        this.lastAppliedTexts.delete(node);
      }
      this.touchedTexts.clear();

      for (const el of this.touchedElements) {
        const origMap = this.origAttrs.get(el);
        const lastMap = this.lastAppliedAttrs.get(el);
        if (el.isConnected && origMap && lastMap) {
          for (const [attr, lastVal] of lastMap.entries()) {
            const origVal = origMap.get(attr);
            if (origVal !== undefined && el.getAttribute(attr) === lastVal) {
              el.setAttribute(attr, origVal);
            }
          }
        }
        lastMap?.clear();
      }
      this.touchedElements.clear();

      for (const el of this.preservedTriggers) {
        if (el.isConnected) {
          el.removeAttribute(MODEL_TRIGGER_MARKER_ATTR);
        }
      }
      this.preservedTriggers.clear();
    });
  }

  private pruneDisconnected(): void {
    for (const node of this.touchedTexts) {
      if (!node.isConnected) this.touchedTexts.delete(node);
    }
    for (const el of this.touchedElements) {
      if (!el.isConnected) this.touchedElements.delete(el);
    }
    for (const el of this.preservedTriggers) {
      if (!el.isConnected) this.preservedTriggers.delete(el);
    }
  }
}
