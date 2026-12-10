// 基于浏览器原生 CSS Custom Highlight API（CSS.highlights）的五级水墨流式淡入引擎
// 零 DOM 插入（不包裹任何 <span>），不破坏 React 虚拟 DOM、不干扰划词选中，支持减弱动效与一键卸载清理。

import type { PrismMotionLevel } from '../shared/types.js';

export const STREAM_HIGHLIGHT_STYLE_ID = 'agy-prism-l2-stream-highlight-style';
const HIGHLIGHT_LEVELS = 5;
const HIGHLIGHT_NAMES = Array.from({ length: HIGHLIGHT_LEVELS }, (_, i) => `agy-prism-ink-${i}`);

interface InkEntry {
  range: Range;
  stage: number;
}

interface HighlightRegistryLike {
  set(name: string, highlight: unknown): void;
  delete(name: string): boolean;
}

type HighlightCtor = new (...ranges: Range[]) => unknown;

/** 生成 5 级水墨透明度阶梯的 `::highlight(...)` CSS 样式。 */
export function buildStreamInkHighlightCss(isDark: boolean): string {
  const baseRgb = isDark ? '238, 242, 250' : '15, 23, 42';
  const alphas = [0.24, 0.42, 0.60, 0.78, 0.92];
  return HIGHLIGHT_NAMES.map(
    (name, idx) => `::highlight(${name}) { color: rgba(${baseRgb}, ${alphas[idx]}); }`
  ).join('\n');
}

/**
 * 零 DOM 侵入的 AI 流式回复五级水墨淡入控制器。
 * 通过追踪最新文本节点尾部增量 Range 并按 42ms 节奏推进至完全实色，自带完整 `dispose()` 清理。
 * @author wangrong
 */
export class StreamInkHighlightController {
  private enabled: boolean;
  private isDark: boolean;
  private motionLevel: PrismMotionLevel;
  private disposed = false;
  private styleEl: HTMLStyleElement | null = null;
  private entries: InkEntry[] = [];
  private trackedLengths = new WeakMap<Text, number>();
  private tickTimer: ReturnType<typeof setInterval> | null = null;

  constructor(opts: { enabled: boolean; isDark: boolean; motionLevel?: PrismMotionLevel }) {
    this.enabled = opts.enabled;
    this.isDark = opts.isDark;
    this.motionLevel = opts.motionLevel || 'full';
    this.syncStyle();
  }

  private getRegistry(): { registry: HighlightRegistryLike; Ctor: HighlightCtor } | null {
    const g = globalThis as unknown as {
      CSS?: { highlights?: HighlightRegistryLike };
      Highlight?: HighlightCtor;
    };
    if (!g.CSS?.highlights || typeof g.Highlight !== 'function') return null;
    return { registry: g.CSS.highlights, Ctor: g.Highlight };
  }

  private isReducedMotion(): boolean {
    if (this.motionLevel === 'off') return true;
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  public isActive(): boolean {
    return !this.disposed && this.enabled && !this.isReducedMotion() && this.getRegistry() !== null;
  }

  public updateOptions(opts: { enabled?: boolean; isDark?: boolean; motionLevel?: PrismMotionLevel }): void {
    if (this.disposed) return;
    if (opts.enabled !== undefined) this.enabled = opts.enabled;
    if (opts.isDark !== undefined) this.isDark = opts.isDark;
    if (opts.motionLevel !== undefined) this.motionLevel = opts.motionLevel;
    this.syncStyle();
    if (!this.isActive()) {
      this.clearHighlights();
    }
  }

  /**
   * 仅对新增流式文本末尾区间（最多 64 字符）注册 0 级水墨 Range，绝不修改任何 DOM 节点。
   */
  public notifyTextNodeAppended(node: Text): void {
    if (!this.isActive()) return;
    if (!node || node.nodeType !== 3 || !node.isConnected) return;
    const len = node.data.length;
    const prev = this.trackedLengths.get(node) ?? 0;
    this.trackedLengths.set(node, len);
    if (len <= prev) return;
    // 跳过代码块、输入框与插件自身元素
    const parent = node.parentElement;
    if (!parent || parent.closest('pre, code, textarea, [contenteditable="true"], [id^="agy-prism-"]')) return;
    if (!parent.closest('[data-testid="agent-response"], article, .prose')) return;

    try {
      const start = Math.max(prev, len - 64);
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, len);
      this.entries.push({ range, stage: 0 });
      // 上限 24 个并发片段，防止超长流式暴增内存
      if (this.entries.length > 24) this.entries.splice(0, this.entries.length - 24);
      this.flushToRegistry();
      this.ensureTick();
    } catch {
      // Range 边界瞬时变动安全忽略
    }
  }

  private ensureTick(): void {
    if (this.tickTimer !== null || this.disposed) return;
    const stepMs = this.motionLevel === 'subtle' ? 32 : 44;
    this.tickTimer = setInterval(() => {
      if (this.disposed || this.entries.length === 0) {
        this.stopTick();
        return;
      }
      const next: InkEntry[] = [];
      for (const item of this.entries) {
        const nextStage = item.stage + 1;
        if (nextStage < HIGHLIGHT_LEVELS && item.range.startContainer.isConnected) {
          next.push({ range: item.range, stage: nextStage });
        }
      }
      this.entries = next;
      this.flushToRegistry();
      if (this.entries.length === 0) this.stopTick();
    }, stepMs);
  }

  private stopTick(): void {
    if (this.tickTimer !== null) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  private flushToRegistry(): void {
    const api = this.getRegistry();
    if (!api) return;
    const buckets: Range[][] = Array.from({ length: HIGHLIGHT_LEVELS }, () => []);
    for (const item of this.entries) {
      if (item.stage >= 0 && item.stage < HIGHLIGHT_LEVELS) {
        buckets[item.stage].push(item.range);
      }
    }
    for (let i = 0; i < HIGHLIGHT_LEVELS; i += 1) {
      if (buckets[i].length > 0) {
        try {
          api.registry.set(HIGHLIGHT_NAMES[i], new api.Ctor(...buckets[i]));
        } catch {
          api.registry.delete(HIGHLIGHT_NAMES[i]);
        }
      } else {
        api.registry.delete(HIGHLIGHT_NAMES[i]);
      }
    }
  }

  private clearHighlights(): void {
    this.stopTick();
    this.entries = [];
    const api = this.getRegistry();
    if (!api) return;
    for (const name of HIGHLIGHT_NAMES) {
      try {
        api.registry.delete(name);
      } catch {
        // 忽略清理异常
      }
    }
  }

  private syncStyle(): void {
    if (typeof document === 'undefined' || !document.head) return;
    if (!this.isActive()) {
      this.styleEl?.remove();
      this.styleEl = null;
      return;
    }
    if (!this.styleEl) {
      this.styleEl = document.createElement('style');
      this.styleEl.id = STREAM_HIGHLIGHT_STYLE_ID;
      document.head.appendChild(this.styleEl);
    }
    this.styleEl.textContent = buildStreamInkHighlightCss(this.isDark);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearHighlights();
    this.styleEl?.remove();
    this.styleEl = null;
  }
}
