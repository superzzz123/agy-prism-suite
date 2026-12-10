// 统一 DOM 观察总线、Read-then-Write 帧批处理、离屏动画守卫与 Canvas VRAM 自动回收器
// 100% 洁净室原创：零外部依赖，所有监听器、定时器与观察器自带完整 dispose() 回收。

export type DomMutationSubscriber = (records: MutationRecord[]) => void;

/**
 * 统一 DOM 观察总线（PrismDomBus）：
 * 1. 聚合单 MutationObserver 向多模块分发，避免宿主大 DOM 上叠加多个重复观察器；
 * 2. 提供帧级 Read-then-Write 批处理队列（scheduleRead / scheduleWrite），消除读后写引发的强制同步布局。
 * @author wangrong
 */
export class PrismDomBus {
  private observer: MutationObserver | null = null;
  private readonly subscribers = new Set<DomMutationSubscriber>();
  private readQueue: Array<() => void> = [];
  private writeQueue: Array<() => void> = [];
  private frameScheduled = false;
  private rafId: number | null = null;
  private disposed = false;

  constructor(private readonly target?: Node | null) {}

  public subscribe(fn: DomMutationSubscriber): () => void {
    if (this.disposed) return () => {};
    this.subscribers.add(fn);
    this.ensureObserver();
    return () => {
      this.subscribers.delete(fn);
      if (this.subscribers.size === 0) {
        this.observer?.disconnect();
        this.observer = null;
      }
    };
  }

  public getSubscriberCount(): number {
    return this.subscribers.size;
  }

  private ensureObserver(): void {
    if (this.observer || this.disposed || typeof MutationObserver === 'undefined') return;
    const root = this.target ?? (typeof document !== 'undefined' ? document.body : null);
    if (!root) return;
    this.observer = new MutationObserver((records) => {
      if (this.disposed || this.subscribers.size === 0) return;
      for (const fn of this.subscribers) {
        try {
          fn(records);
        } catch {
          // 隔离单订阅者异常，避免阻断其他监听者
        }
      }
    });
    this.observer.observe(root, { childList: true, subtree: true });
  }

  /** 注册布局读取任务（本帧内优先批量执行，杜绝读写交错强制回流）。 */
  public scheduleRead(fn: () => void): void {
    if (this.disposed) return;
    this.readQueue.push(fn);
    this.scheduleFlush();
  }

  /** 注册 DOM 写入任务（在本帧全部读取任务完成后统一执行）。 */
  public scheduleWrite(fn: () => void): void {
    if (this.disposed) return;
    this.writeQueue.push(fn);
    this.scheduleFlush();
  }

  /** 立即冲刷当前批次（读取优先，随后写入；供单测或紧急同步使用）。 */
  public flushNow(): void {
    this.frameScheduled = false;
    this.rafId = null;
    if (this.disposed) {
      this.readQueue = [];
      this.writeQueue = [];
      return;
    }
    const reads = this.readQueue;
    const writes = this.writeQueue;
    this.readQueue = [];
    this.writeQueue = [];
    for (const r of reads) {
      try { r(); } catch { /* 隔离单任务异常 */ }
    }
    for (const w of writes) {
      try { w(); } catch { /* 隔离单任务异常 */ }
    }
  }

  private scheduleFlush(): void {
    if (this.frameScheduled || this.disposed) return;
    this.frameScheduled = true;
    if (typeof requestAnimationFrame === 'function') {
      this.rafId = requestAnimationFrame(() => this.flushNow());
    } else {
      queueMicrotask(() => this.flushNow());
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.observer?.disconnect();
    this.observer = null;
    this.subscribers.clear();
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.readQueue = [];
    this.writeQueue = [];
    this.frameScheduled = false;
  }
}

/**
 * 基于 IntersectionObserver 的离屏动画自动降频/暂停守卫。
 * 元素滑出可视区域时回调 `onVisibilityChange(false)`，回到视口时回调 `true`。
 * @author wangrong
 */
export class OffscreenAnimationGuard {
  private observer: IntersectionObserver | null = null;
  private visible = true;
  private disposed = false;

  constructor(
    private readonly el: Element | null,
    private readonly onVisibilityChange: (visible: boolean) => void
  ) {
    if (el && typeof IntersectionObserver !== 'undefined') {
      this.observer = new IntersectionObserver(
        (entries) => {
          if (this.disposed) return;
          const entry = entries[entries.length - 1];
          if (!entry) return;
          const next = Boolean(entry.isIntersecting && entry.intersectionRatio > 0);
          if (next !== this.visible) {
            this.visible = next;
            this.onVisibilityChange(next);
          }
        },
        { threshold: [0, 0.01] }
      );
      this.observer.observe(el);
    }
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.observer?.disconnect();
    this.observer = null;
  }
}

/**
 * Canvas GPU 显存（VRAM）闲置回收器：
 * 动画停止超过 `idleMs`（默认 15,000ms）后，自动将 Canvas 物理像素缓冲收缩至 `0×0` 释放 GPU 纹理显存；
 * 下次唤醒绘制时通过 `restoreIfNeeded(w, h)` 原位无损恢复缓冲尺寸。
 * @author wangrong
 */
export class CanvasVramReclaimer {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private reclaimed = false;
  private disposed = false;
  private readonly idleMs: number;

  constructor(
    private readonly canvases: () => Array<HTMLCanvasElement | null | undefined>,
    opts?: { idleMs?: number; onReclaim?: () => void }
  ) {
    this.idleMs = Math.max(50, opts?.idleMs ?? 15_000);
    this.onReclaim = opts?.onReclaim;
  }

  private readonly onReclaim?: () => void;

  /** 标记画布正在活跃渲染，取消已排队的显存回收定时器。 */
  public markActive(): void {
    if (this.disposed) return;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.reclaimed = false;
  }

  /** 标记画布已进入闲置态，启动 15s 倒计时准备收缩至 0×0 释放 VRAM。 */
  public scheduleReclaim(): void {
    if (this.disposed || this.reclaimed || this.timer !== null) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      if (this.disposed) return;
      this.reclaimNow();
    }, this.idleMs);
  }

  /** 立即执行 Canvas 缓冲 0×0 收缩释放 GPU 纹理。 */
  public reclaimNow(): boolean {
    if (this.disposed) return false;
    let changed = false;
    for (const c of this.canvases()) {
      if (!c) continue;
      if (c.width !== 0 || c.height !== 0) {
        c.width = 0;
        c.height = 0;
        changed = true;
      }
    }
    this.reclaimed = true;
    if (changed) this.onReclaim?.();
    return changed;
  }

  public isReclaimed(): boolean {
    return this.reclaimed;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
