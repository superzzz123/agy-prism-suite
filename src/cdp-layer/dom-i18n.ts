// Layer 2 宿主界面非侵入、100% 可逆运行期 DOM 国际化引擎
// 核心原则：
// 1. 绝不修改客户端二进制或静态资源，仅在运行期对安全 UI 节点执行精确词典与结构化模板翻译
// 2. WeakMap 永久记忆原始英文文本与属性，支持 简/繁/英/外挂语言 无损直切，关闭即 100% 瞬间还原
// 3. 严格跳过代码块、编辑器、终端、用户对话正文与插件自身 Shadow DOM，杜绝任何误伤

import { translateHostText } from '../i18n/registry.js';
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
  '.xterm',
  '.cm-editor',
  '.ProseMirror',
  '.prose',
  '.markdown',
  '.markdown-body',
  '[data-testid*="markdown"]',
  '[data-testid*="message-content"]',
  '[data-testid*="code-block"]',
  '[data-agy-prism-inline-monitor]',
  '#agy-prism-l2-popover-host',
  '#agy-prism-l2-mlab-host',
  '#agy-prism-l2-hold-host',
  '#agy-prism-l2-ctxmenu-host',
  '#agy-prism-l2-mascot-host'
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
  '.xterm',
  '.cm-editor',
  '[data-agy-prism-inline-monitor]',
  '#agy-prism-l2-popover-host',
  '#agy-prism-l2-mlab-host',
  '#agy-prism-l2-hold-host',
  '#agy-prism-l2-ctxmenu-host',
  '#agy-prism-l2-mascot-host'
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

export class HostDomTranslator {
  private activePack: LocalePack | null = null;
  private observer: MutationObserver | null = null;
  private flushTimer: number | null = null;
  private pendingRoots = new Set<Node>();
  private mutating = false;

  private origTexts = new WeakMap<Text, string>();
  private lastAppliedTexts = new WeakMap<Text, string>();
  private touchedTexts = new Set<Text>();

  private origAttrs = new WeakMap<Element, Map<string, string>>();
  private lastAppliedAttrs = new WeakMap<Element, Map<string, string>>();
  private touchedElements = new Set<Element>();
  private preservedTriggers = new Set<Element>();

  /** 切换当前生效语言包；传入 null 或无词条的英文包时 100% 无损还原原文并停止监听 */
  public apply(pack: LocalePack | null): void {
    this.clearFlushTimer();
    this.pendingRoots.clear();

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
        this.scanSubtree(document.body);
      }
      this.pruneDisconnected();
    });
    this.ensureObserver();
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

  private withMutationGuard(fn: () => void): void {
    this.mutating = true;
    try {
      fn();
    } finally {
      this.mutating = false;
    }
  }

  private clearFlushTimer(): void {
    if (this.flushTimer !== null) {
      window.clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
  }

  private stopObserver(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
  }

  private ensureObserver(): void {
    if (this.observer || !document.body) return;
    this.observer = new MutationObserver((records) => {
      if (this.mutating || !this.activePack) return;
      for (const rec of records) {
        if (rec.type === 'childList') {
          for (const added of rec.addedNodes) {
            if (added.nodeType === Node.ELEMENT_NODE || added.nodeType === Node.TEXT_NODE) {
              this.pendingRoots.add(added);
            }
          }
        } else if (rec.type === 'characterData' || rec.type === 'attributes') {
          if (rec.target) this.pendingRoots.add(rec.target);
        }
      }
      if (this.pendingRoots.size > 0) {
        this.scheduleFlush();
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

  private scheduleFlush(): void {
    if (this.flushTimer !== null) return;
    this.flushTimer = window.setTimeout(() => {
      this.flushTimer = null;
      if (!this.activePack || this.pendingRoots.size === 0) {
        this.pendingRoots.clear();
        return;
      }
      const roots = [...this.pendingRoots];
      this.pendingRoots.clear();
      this.withMutationGuard(() => {
        for (const node of roots) {
          if (!node.isConnected) continue;
          if (node.nodeType === Node.TEXT_NODE) {
            this.processTextNode(node as Text);
          } else if (node.nodeType === Node.ELEMENT_NODE) {
            this.scanSubtree(node as Element);
          }
        }
        this.pruneDisconnected();
      });
    }, 24);
  }

  private retranslateTrackedNodes(): void {
    for (const node of [...this.touchedTexts]) {
      if (!node.isConnected) {
        this.touchedTexts.delete(node);
        continue;
      }
      this.processTextNode(node);
    }
    for (const el of [...this.touchedElements]) {
      if (!el.isConnected) {
        this.touchedElements.delete(el);
        continue;
      }
      this.processElementAttributes(el);
    }
  }

  private scanSubtree(rootEl: Element): void {
    if (rootEl.closest(SKIP_ATTR_ANCESTOR_SELECTOR)) return;
    this.processElementAttributes(rootEl);

    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (node: Node) => {
        if (node.nodeType === Node.ELEMENT_NODE) {
          const el = node as Element;
          if (el.matches(SKIP_ATTR_ANCESTOR_SELECTOR)) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    let cur: Node | null = walker.nextNode();
    while (cur) {
      if (cur.nodeType === Node.TEXT_NODE) {
        this.processTextNode(cur as Text);
      } else if (cur.nodeType === Node.ELEMENT_NODE) {
        this.processElementAttributes(cur as Element);
      }
      cur = walker.nextNode();
    }
  }

  private processTextNode(node: Text): void {
    const pack = this.activePack;
    if (!pack) return;
    const parent = node.parentElement;
    if (!parent || parent.closest(SKIP_TEXT_ANCESTOR_SELECTOR)) return;

    const current = node.nodeValue ?? '';
    const trimmed = current.trim();
    if (!trimmed || trimmed.length > 240) return;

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

  private processElementAttributes(el: Element): void {
    const pack = this.activePack;
    if (!pack) return;
    if (el.closest(SKIP_ATTR_ANCESTOR_SELECTOR)) return;

    let anyActive = false;
    let origMap = this.origAttrs.get(el);
    let lastMap = this.lastAppliedAttrs.get(el);

    for (const attr of TRANSLATABLE_ATTRS) {
      if (!el.hasAttribute(attr)) continue;
      const current = el.getAttribute(attr) ?? '';
      const trimmed = current.trim();
      if (!trimmed || trimmed.length > 240) continue;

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
        if (!node.isConnected) continue;
        const orig = this.origTexts.get(node);
        const last = this.lastAppliedTexts.get(node);
        if (orig !== undefined && last !== undefined && node.nodeValue === last) {
          node.nodeValue = orig;
        }
        this.lastAppliedTexts.delete(node);
      }
      this.touchedTexts.clear();

      for (const el of this.touchedElements) {
        if (!el.isConnected) continue;
        const origMap = this.origAttrs.get(el);
        const lastMap = this.lastAppliedAttrs.get(el);
        if (origMap && lastMap) {
          for (const [attr, lastVal] of lastMap.entries()) {
            const origVal = origMap.get(attr);
            if (origVal !== undefined && el.getAttribute(attr) === lastVal) {
              el.setAttribute(attr, origVal);
            }
          }
          lastMap.clear();
        }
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
