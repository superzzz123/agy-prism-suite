// 宿主原生会话菜单（conversation-kebab）Fork 选项静默探测与二级菜单代理模块
// 设计原则：
// 1. 仅复用宿主原生菜单 DOM 与原生点击路径，零伪造 RPC、零修改客户端本体；
// 2. 探测阶段通过临时不透明度遮罩隐藏新挂载的原生 Portal，避免原生一级菜单闪现跳转；
// 3. 严格防误触：探测阶段对未声明 aria-haspopup / aria-expanded 的普通菜单项绝不调用 click()，仅在用户明确点击二级菜单项时触发。

export interface NativeMenuItemSnapshot {
  el: HTMLElement;
  label: string;
  description?: string;
  disabled: boolean;
  hasAriaSubmenu: boolean;
  isSubmenuTrigger: boolean;
  index: number;
}

export interface NativeForkOptionDescriptor {
  label: string;
  description?: string;
  disabled: boolean;
  viaSubmenu: boolean;
  parentLabel?: string;
  index: number;
}

export interface NativeForkProbeHooks {
  onProbeStart?: () => void;
  onProbeEnd?: () => void;
  registerSyntheticEvent?: (ev: Event) => void;
  isCancelled?: () => boolean;
}

const FORK_CLOAK_STYLE_ATTR = 'data-agy-prism-fork-cloak';
const FORK_PROBING_ATTR = 'data-agy-prism-fork-probing';
const FORK_PREEXISTING_ATTR = 'data-agy-prism-fork-preexisting';
const NATIVE_PORTAL_SELECTOR = '[data-base-ui-portal], [data-floating-ui-portal], [data-radix-popper-content-wrapper], [data-radix-portal]';
const FORK_LABEL_RE =
  /\bfork\b|创建(?:对话)?分支|創建(?:對話)?分支|建立(?:對話)?分支|分支对话|分支對話|分叉|复刻|復刻|从此处分支|從此處分支|从此分叉|從此分叉|文件夹分支|資料夾分支|分支到\s*(?:git\s*)?(?:worktree|工作[树樹])|worktree\s*中?分支/i;
const WORKTREE_LABEL_RE = /\bworktree\b|new\s+workspace|工作树|工作樹|新工作区|新工作區/i;
const SHARED_DIR_LABEL_RE = /shared\s+workspace|current\s+directory|current\s+folder|this\s+folder|共享工作区|共享工作區|当前目录|当前文件夹|目前目錄|目前資料夾|目前资料夹|此目录|此目錄/i;

/** 判断原生菜单文案是否为 Fork 分支操作项（覆盖中英简繁及 v2.40 扁平菜单措辞）。 */
export function isNativeForkMenuLabel(label: string): boolean {
  return FORK_LABEL_RE.test(label);
}

/** 归一化菜单文案用于跨渲染帧的精确/容错匹配。 */
export function normalizeNativeMenuLabel(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().toLowerCase();
}

/** 根据原生 Fork 选项文案挑选语义匹配的线框图标。 */
export function pickNativeForkIcon(label: string): 'fork' | 'diff' | 'folder' {
  if (WORKTREE_LABEL_RE.test(label)) return 'diff';
  if (SHARED_DIR_LABEL_RE.test(label)) return 'folder';
  return 'fork';
}

function isPrismOwnedElement(el: Element | null | undefined): boolean {
  if (!el) return false;
  if (typeof el.closest === 'function' && el.closest('[id^="agy-prism-"]')) return true;
  let cur: Element | null = el;
  while (cur) {
    if (typeof cur.id === 'string' && cur.id.startsWith('agy-prism-')) return true;
    cur = cur.parentElement;
  }
  return false;
}

/** 从原生菜单项中剥离图标与隐藏装饰，分离主标题与可选副描述。 */
export function extractNativeMenuItemText(el: HTMLElement): { label: string; description?: string } {
  const segments: string[] = [];
  const collect = (node: Node) => {
    if (node.nodeType === 3) {
      const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (text) segments.push(text);
      return;
    }
    if (node.nodeType !== 1) return;
    const child = node as HTMLElement;
    const tag = (child.tagName || '').toUpperCase();
    if (tag === 'SVG' || tag === 'STYLE' || tag === 'SCRIPT' || tag === 'NOSCRIPT') return;
    if (child.getAttribute?.('aria-hidden') === 'true' || child.hidden) return;
    const children = child.childNodes;
    if (children && children.length > 0) {
      for (const next of Array.from(children)) collect(next);
    } else {
      const fallback = (child.textContent || '').replace(/\s+/g, ' ').trim();
      if (fallback) segments.push(fallback);
    }
  };
  if (el.childNodes && el.childNodes.length > 0) {
    for (const child of Array.from(el.childNodes)) collect(child);
  } else {
    const plain = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (plain) segments.push(plain);
  }
  const deduped: string[] = [];
  for (const seg of segments) {
    if (/^[›>▸►→]$/.test(seg)) continue;
    if (deduped[deduped.length - 1] !== seg) deduped.push(seg);
  }
  const label = deduped[0] || (el.getAttribute?.('aria-label') || '').replace(/\s+/g, ' ').trim();
  const description = deduped.length > 1 ? deduped.slice(1).join(' · ') : undefined;
  return description ? { label, description } : { label };
}

function queryNativePortals(): HTMLElement[] {
  const out: HTMLElement[] = [];
  const seen = new Set<HTMLElement>();
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(NATIVE_PORTAL_SELECTOR))) {
    if (!el.isConnected || isPrismOwnedElement(el) || seen.has(el)) continue;
    seen.add(el);
    out.push(el);
  }
  for (const el of Array.from(document.body?.children ?? []) as HTMLElement[]) {
    if (!el.isConnected || isPrismOwnedElement(el) || seen.has(el)) continue;
    if (el.getAttribute?.('role') === 'menu') {
      seen.add(el);
      out.push(el);
    }
  }
  return out;
}

function isElementInDocument(el: Element | null | undefined): boolean {
  if (!el || !el.isConnected) return false;
  if (typeof document !== 'undefined' && document.body && typeof document.body.contains === 'function') {
    return document.body.contains(el);
  }
  return true;
}

function isNativeMenuActivelyOpen(menuEl: HTMLElement): boolean {
  if (!isElementInDocument(menuEl)) return false;
  if (menuEl.hidden || menuEl.getAttribute('aria-hidden') === 'true') return false;
  if (menuEl.getAttribute('data-state') === 'closed') return false;
  if (menuEl.hasAttribute('data-closed') || menuEl.hasAttribute('data-ending-style')) return false;
  const wrapper =
    typeof menuEl.closest === 'function'
      ? (menuEl.closest('[data-state], [data-closed], [data-ending-style]') as HTMLElement | null)
      : null;
  if (
    wrapper &&
    (wrapper.getAttribute('data-state') === 'closed' ||
      wrapper.hasAttribute('data-closed') ||
      wrapper.hasAttribute('data-ending-style'))
  ) {
    return false;
  }
  return true;
}

export function queryNativeMenus(): HTMLElement[] {
  const out: HTMLElement[] = [];
  const seen = new Set<HTMLElement>();
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[role="menu"]'))) {
    if (!isNativeMenuActivelyOpen(el) || isPrismOwnedElement(el) || seen.has(el)) continue;
    seen.add(el);
    out.push(el);
  }
  for (const portal of queryNativePortals()) {
    for (const popup of Array.from(portal.querySelectorAll<HTMLElement>('[data-popup], [data-open]'))) {
      if (!isNativeMenuActivelyOpen(popup) || isPrismOwnedElement(popup) || seen.has(popup)) continue;
      if (popup.getAttribute('role') === 'tooltip') continue;
      if ([...seen].some((existing) => popup.contains(existing) || existing.contains(popup))) continue;
      if (popup.querySelector('[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]')) {
        seen.add(popup);
        out.push(popup);
      }
    }
  }
  return out;
}

export function collectNativeMenuItems(menuEl: HTMLElement): NativeMenuItemSnapshot[] {
  let raw = Array.from(
    menuEl.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]')
  );
  if (raw.length === 0) {
    raw = Array.from(menuEl.querySelectorAll<HTMLElement>('button'));
  }
  const out: NativeMenuItemSnapshot[] = [];
  for (const el of raw) {
    if (!el.isConnected || el.hidden || el.getAttribute('aria-hidden') === 'true') continue;
    // 跳过内嵌在其他 menuitem 里的辅助按钮，避免重复采样同一行
    const parentItem = el.parentElement?.closest?.('[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]');
    if (parentItem && parentItem !== el && menuEl.contains(parentItem)) continue;
    const { label, description } = extractNativeMenuItemText(el);
    if (!label) continue;
    const disabled = Boolean(
      (el as HTMLButtonElement).disabled ||
      el.hasAttribute('disabled') ||
      el.getAttribute('aria-disabled') === 'true' ||
      el.hasAttribute('data-disabled')
    );
    const ariaHasPopup = (el.getAttribute('aria-haspopup') || '').toLowerCase();
    const hasAriaSubmenu =
      ariaHasPopup === 'menu' ||
      ariaHasPopup === 'true' ||
      el.hasAttribute('aria-expanded');
    const svgCount = el.querySelectorAll?.('svg')?.length ?? 0;
    const isSubmenuTrigger =
      hasAriaSubmenu ||
      el.hasAttribute('data-popup-open') ||
      svgCount >= 2;
    out.push({
      el,
      label,
      ...(description ? { description } : {}),
      disabled,
      hasAriaSubmenu,
      isSubmenuTrigger,
      index: out.length
    });
  }
  return out;
}

export function findMatchingNativeItem(
  items: NativeMenuItemSnapshot[],
  target: { label: string; index?: number },
  options?: { allowIndexFallback?: boolean }
): NativeMenuItemSnapshot | null {
  const exact = items.find((item) => item.label === target.label);
  if (exact) return exact;
  const norm = normalizeNativeMenuLabel(target.label);
  if (norm) {
    const byNorm = items.find((item) => normalizeNativeMenuLabel(item.label) === norm);
    if (byNorm) return byNorm;
  }
  // 严格安全守卫：默认禁止按 index 回退，避免一级菜单项重排或文案漂移时误点相邻的删除/归档项
  if (
    options?.allowIndexFallback === true &&
    typeof target.index === 'number' &&
    target.index >= 0 &&
    target.index < items.length
  ) {
    return items[target.index] ?? null;
  }
  return null;
}

function extractRowConversationId(row: HTMLElement): string | null {
  const link = row.querySelector<HTMLAnchorElement>('a[href*="/c/"]') || row.closest?.<HTMLAnchorElement>('a[href*="/c/"]');
  const href = link?.getAttribute('href') || '';
  const match = href.match(/\/c\/([a-zA-Z0-9_-]+)/);
  return match?.[1] || row.getAttribute('data-cascade-id') || row.getAttribute('data-sidebar-row-id') || null;
}

function findRowKebabButton(row: HTMLElement): HTMLButtonElement | null {
  return (
    row.querySelector<HTMLButtonElement>('button[data-testid="conversation-kebab"]') ||
    row.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]') ||
    row.querySelector<HTMLButtonElement>('button[aria-label*="More"], button[aria-label*="more"], button[aria-label*="更多"]')
  );
}

/** 在当前 DOM 中定位指定会话对应的宿主原生菜单按钮。 */
export function findNativeKebabButtonForConversation(conversationId: string): HTMLButtonElement | null {
  const cid = conversationId.trim();
  if (!cid) return null;
  for (const row of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="conversation-row-sidebar"]'))) {
    if (!row.isConnected) continue;
    if (extractRowConversationId(row) === cid) {
      const btn = findRowKebabButton(row);
      if (btn) return btn;
    }
  }
  return null;
}

function tryScrollNativeSidebarToConversation(conversationId: string): boolean {
  const anchor = document.querySelector<HTMLElement>(
    '[data-testid="conversation-list-sidebar"], [data-sidebar-scroll-container="true"]'
  );
  if (!anchor) return false;
  const seeds = new Set<HTMLElement>([anchor]);
  const firstRow = anchor.querySelector<HTMLElement>('[data-testid="conversation-row-sidebar"]');
  if (firstRow) seeds.add(firstRow);
  for (const seed of seeds) {
    const fiberKey = Object.keys(seed).find((name) => name.startsWith('__reactFiber$'));
    let fiber = fiberKey ? ((seed as unknown as Record<string, unknown>)[fiberKey] as Record<string, unknown> | null) : null;
    for (let depth = 0; fiber && depth < 32; depth++, fiber = fiber.return as Record<string, unknown> | null) {
      const props = fiber.memoizedProps as Record<string, unknown> | undefined;
      const items = Array.isArray(props?.items) ? props.items : null;
      if (!items) continue;
      const idx = items.findIndex((item) => {
        if (!item || typeof item !== 'object') return false;
        const rec = item as Record<string, unknown>;
        return rec.conversationId === conversationId || rec.cascadeId === conversationId || rec.id === conversationId;
      });
      if (idx < 0) continue;
      const virtualizer = (props?.virtualizer ??
        (fiber.memoizedState as Record<string, unknown> | undefined)?.memoizedState) as
        | { scrollToIndex?: (index: number, options?: { align?: string; behavior?: string }) => void }
        | undefined;
      if (typeof virtualizer?.scrollToIndex === 'function') {
        virtualizer.scrollToIndex(idx, { align: 'center' });
        return true;
      }
      const scroller = anchor.querySelector<HTMLElement>('[data-sidebar-scroll-container="true"]') ?? anchor;
      if (scroller.scrollHeight > scroller.clientHeight && items.length > 0) {
        scroller.scrollTop = Math.max(
          0,
          Math.round(((idx + 0.5) / items.length) * scroller.scrollHeight - scroller.clientHeight / 2)
        );
        return true;
      }
    }
  }
  return false;
}

function sleepShort(ms: number): Promise<void> {
  return new Promise((resolve) => {
    globalThis.setTimeout(resolve, ms);
  });
}

async function waitForValue<T>(getter: () => T | null, timeoutMs: number, stepMs = 16): Promise<T | null> {
  const immediate = getter();
  if (immediate !== null) return immediate;
  await Promise.resolve();
  const afterMicro = getter();
  if (afterMicro !== null) return afterMicro;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await sleepShort(stepMs);
    const value = getter();
    if (value !== null) return value;
  }
  return getter();
}

/** 解析目标会话的原生 kebab 按钮；若分区树下原行滚出虚拟视口则静默定位一次。 */
export async function resolveNativeKebabButton(
  conversationId: string,
  initialBtn: HTMLButtonElement | null
): Promise<HTMLButtonElement | null> {
  if (initialBtn?.isConnected) return initialBtn;
  const direct = findNativeKebabButtonForConversation(conversationId);
  if (direct) return direct;
  if (!tryScrollNativeSidebarToConversation(conversationId)) return null;
  return waitForValue(() => findNativeKebabButtonForConversation(conversationId), 140, 16);
}

function createSyntheticEvent(
  type: string,
  init: Record<string, unknown>,
  register?: (ev: Event) => void
): Event {
  let ev: Event;
  try {
    if (type.startsWith('key') && typeof KeyboardEvent === 'function') {
      ev = new KeyboardEvent(type, init as KeyboardEventInit);
    } else if (type.startsWith('pointer') && typeof PointerEvent === 'function') {
      ev = new PointerEvent(type, init as PointerEventInit);
    } else if (type.startsWith('mouse') && typeof MouseEvent === 'function') {
      ev = new MouseEvent(type, init as MouseEventInit);
    } else {
      ev = new Event(type, { bubbles: Boolean(init.bubbles), cancelable: Boolean(init.cancelable) });
      for (const [k, v] of Object.entries(init)) {
        if (k === 'bubbles' || k === 'cancelable') continue;
        try {
          Object.defineProperty(ev, k, { value: v, configurable: true });
        } catch { /* 忽略只读属性 */ }
      }
    }
  } catch {
    ev = new Event(type, { bubbles: Boolean(init.bubbles), cancelable: Boolean(init.cancelable) });
    for (const [k, v] of Object.entries(init)) {
      if (k === 'bubbles' || k === 'cancelable') continue;
      try {
        Object.defineProperty(ev, k, { value: v, configurable: true });
      } catch { /* 忽略只读属性 */ }
    }
  }
  register?.(ev);
  return ev;
}

function dispatchSynthetic(target: EventTarget | null | undefined, type: string, init: Record<string, unknown>, register?: (ev: Event) => void): void {
  if (!target || typeof target.dispatchEvent !== 'function') return;
  try {
    target.dispatchEvent(createSyntheticEvent(type, init, register));
  } catch { /* 忽略宿主已卸载节点派发异常 */ }
}

interface NativeMenuCloakState {
  refCount: number;
  preexisting: Set<HTMLElement>;
  styleEl: HTMLStyleElement | null;
}

const docCloakStates = new WeakMap<Document, NativeMenuCloakState>();
const docOpQueues = new WeakMap<Document, Promise<void>>();

/** 按文档维度串行化所有原生菜单探测与触发，杜绝快速切换会话时的 DOM 交错、误关与遮罩竞态。 */
async function runSerializedNativeMenuOp<T>(fn: () => Promise<T>): Promise<T> {
  const doc = typeof document !== 'undefined' ? document : null;
  if (!doc) return fn();
  const prev = docOpQueues.get(doc) ?? Promise.resolve();
  let releaseTurn!: () => void;
  const turn = new Promise<void>((resolve) => {
    releaseTurn = resolve;
  });
  const chained = prev.catch(() => undefined).then(() => turn);
  docOpQueues.set(doc, chained);
  await prev.catch(() => undefined);
  try {
    return await fn();
  } finally {
    releaseTurn();
    if (docOpQueues.get(doc) === chained) {
      docOpQueues.delete(doc);
    }
  }
}

/** 隐身遮罩（带文档级引用计数）：仅在探测/代理窗口期隐藏新挂载的原生菜单 Portal，绝不触碰宿主根布局属性。 */
function acquireNativeMenuCloak(): () => void {
  const doc = typeof document !== 'undefined' ? document : null;
  if (!doc) return () => {};
  let state = docCloakStates.get(doc);
  if (!state) {
    state = { refCount: 0, preexisting: new Set<HTMLElement>(), styleEl: null };
    docCloakStates.set(doc, state);
  }
  if (state.refCount === 0) {
    state.preexisting.clear();
    for (const node of queryNativePortals()) {
      node.setAttribute?.(FORK_PREEXISTING_ATTR, '1');
      state.preexisting.add(node);
    }
    let styleEl = doc.head?.querySelector?.<HTMLStyleElement>(`style[${FORK_CLOAK_STYLE_ATTR}="1"]`) ?? null;
    if (!styleEl && doc.head?.appendChild) {
      styleEl = doc.createElement('style');
      styleEl.setAttribute(FORK_CLOAK_STYLE_ATTR, '1');
      styleEl.textContent = `
      html[${FORK_PROBING_ATTR}="1"] [data-base-ui-portal]:not([${FORK_PREEXISTING_ATTR}="1"]),
      html[${FORK_PROBING_ATTR}="1"] [data-floating-ui-portal]:not([${FORK_PREEXISTING_ATTR}="1"]),
      html[${FORK_PROBING_ATTR}="1"] [data-radix-popper-content-wrapper]:not([${FORK_PREEXISTING_ATTR}="1"]),
      html[${FORK_PROBING_ATTR}="1"] [data-radix-portal]:not([${FORK_PREEXISTING_ATTR}="1"]),
      html[${FORK_PROBING_ATTR}="1"] body > [role="menu"]:not([${FORK_PREEXISTING_ATTR}="1"]) {
        opacity: 0 !important;
        pointer-events: none !important;
      }
    `;
      doc.head.appendChild(styleEl);
    }
    state.styleEl = styleEl;
    doc.documentElement?.setAttribute?.(FORK_PROBING_ATTR, '1');
  }
  state.refCount++;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    const current = docCloakStates.get(doc);
    if (!current) return;
    current.refCount = Math.max(0, current.refCount - 1);
    if (current.refCount === 0) {
      doc.documentElement?.removeAttribute?.(FORK_PROBING_ATTR);
      const activeStyle = doc.head?.querySelector?.<HTMLStyleElement>(`style[${FORK_CLOAK_STYLE_ATTR}="1"]`) ?? current.styleEl;
      activeStyle?.remove?.();
      current.styleEl = null;
      for (const node of current.preexisting) {
        node.removeAttribute?.(FORK_PREEXISTING_ATTR);
      }
      current.preexisting.clear();
    }
  };
}

function findNewlyOpenedMenu(beforeMenus: Set<HTMLElement>): HTMLElement | null {
  const current = queryNativeMenus();
  for (let i = current.length - 1; i >= 0; i--) {
    const candidate = current[i];
    if (!beforeMenus.has(candidate)) return candidate;
  }
  return null;
}

async function openNativeKebabMenu(
  kebabBtn: HTMLButtonElement,
  hooks?: NativeForkProbeHooks
): Promise<HTMLElement | null> {
  if (hooks?.isCancelled?.()) return null;
  const beforeMenus = new Set(queryNativeMenus());
  kebabBtn.click();
  const quick = await waitForValue(() => findNewlyOpenedMenu(beforeMenus), 64, 16);
  if (quick || hooks?.isCancelled?.()) return quick;
  // 兼容部分仅在 pointerdown/mousedown 周期激活的弹出菜单触发器
  if (kebabBtn.isConnected) {
    dispatchSynthetic(kebabBtn, 'pointerdown', { bubbles: true, cancelable: true, button: 0 }, hooks?.registerSyntheticEvent);
    dispatchSynthetic(kebabBtn, 'mousedown', { bubbles: true, cancelable: true, button: 0 }, hooks?.registerSyntheticEvent);
    kebabBtn.click();
  }
  return waitForValue(() => findNewlyOpenedMenu(beforeMenus), 180, 16);
}

async function openNativeForkSubmenu(
  trigger: NativeMenuItemSnapshot,
  allowClickFallback: boolean,
  hooks?: NativeForkProbeHooks,
  fastExecute = false
): Promise<HTMLElement | null> {
  const beforeMenus = new Set(queryNativeMenus());
  const reg = hooks?.registerSyntheticEvent;
  const hoverWaitMs = fastExecute ? 24 : trigger.isSubmenuTrigger ? 64 : 32;
  const arrowWaitMs = fastExecute ? 32 : trigger.isSubmenuTrigger ? 64 : 24;
  const rect = typeof trigger.el.getBoundingClientRect === 'function'
    ? trigger.el.getBoundingClientRect()
    : { left: 0, top: 0, width: 0, height: 0 };
  const pointerInit = {
    bubbles: true,
    cancelable: true,
    clientX: rect.left + rect.width / 2,
    clientY: rect.top + rect.height / 2,
    pointerType: 'mouse'
  };
  dispatchSynthetic(trigger.el, 'pointerover', pointerInit, reg);
  dispatchSynthetic(trigger.el, 'pointerenter', { ...pointerInit, bubbles: false }, reg);
  dispatchSynthetic(trigger.el, 'mouseenter', { ...pointerInit, bubbles: false }, reg);
  dispatchSynthetic(trigger.el, 'pointermove', pointerInit, reg);

  const afterHover = await waitForValue(() => findNewlyOpenedMenu(beforeMenus), hoverWaitMs, 16);
  if (afterHover || hooks?.isCancelled?.()) return afterHover;

  trigger.el.focus?.();
  dispatchSynthetic(
    trigger.el,
    'keydown',
    { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39, bubbles: true, cancelable: true },
    reg
  );
  const afterArrow = await waitForValue(() => findNewlyOpenedMenu(beforeMenus), arrowWaitMs, 16);
  if (afterArrow || hooks?.isCancelled?.()) return afterArrow;

  if (!allowClickFallback || !trigger.el.isConnected) return null;
  trigger.el.click();
  return waitForValue(() => findNewlyOpenedMenu(beforeMenus), 140, 16);
}

async function dismissOpenedNativeMenus(
  openedMenus: HTMLElement[],
  kebabBtn: HTMLButtonElement | null,
  hooks?: NativeForkProbeHooks
): Promise<void> {
  const reg = hooks?.registerSyntheticEvent;
  const stillActive = () => openedMenus.filter((m) => isNativeMenuActivelyOpen(m));
  const stillMounted = () => openedMenus.filter((m) => isElementInDocument(m));
  for (let attempt = 0; attempt < 2 && stillActive().length > 0; attempt++) {
    const active = stillActive();
    const top = active[active.length - 1];
    const escInit = { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true };
    dispatchSynthetic(top, 'keydown', escInit, reg);
    if (stillActive().length >= active.length) {
      dispatchSynthetic(document, 'keydown', escInit, reg);
    }
    await Promise.resolve();
    if (stillActive().length > 0) await sleepShort(16);
  }
  // 慢帧缓冲：若菜单正准备响应 Escape 进入关闭态，短暂观察避免补发 click 反手把菜单重新打开
  if (stillActive().length > 0) {
    await waitForValue(() => (stillActive().length === 0 ? true : null), 48, 16);
  }
  if (
    stillActive().length > 0 &&
    kebabBtn?.isConnected &&
    kebabBtn.getAttribute('aria-expanded') === 'true' &&
    kebabBtn.getAttribute('data-state') !== 'closed' &&
    !kebabBtn.hasAttribute('data-closed') &&
    !kebabBtn.hasAttribute('data-ending-style')
  ) {
    kebabBtn.click();
    await Promise.resolve();
    if (stillActive().length > 0) await sleepShort(16);
  }
  // 若菜单已进入退场动画（非活跃但尚未从 DOM 移除），短等动画完成再解除遮罩避免闪现
  if (stillActive().length === 0 && stillMounted().length > 0) {
    await waitForValue(() => (stillMounted().length === 0 ? true : null), 120, 16);
  }
}

/** 静默探测宿主原生会话菜单中的 Fork 选项（兼容嵌套二级子菜单、平铺多项与单一直接项）。 */
export async function probeNativeForkOptions(
  conversationId: string,
  initialKebabBtn: HTMLButtonElement | null,
  hooks?: NativeForkProbeHooks
): Promise<{ options: NativeForkOptionDescriptor[]; kebabBtn: HTMLButtonElement | null }> {
  return runSerializedNativeMenuOp(async () => {
    if (hooks?.isCancelled?.()) return { options: [], kebabBtn: initialKebabBtn };
    const kebabBtn = await resolveNativeKebabButton(conversationId, initialKebabBtn);
    if (!kebabBtn || hooks?.isCancelled?.()) return { options: [], kebabBtn };

    hooks?.onProbeStart?.();
    const releaseCloak = acquireNativeMenuCloak();
    const openedMenus: HTMLElement[] = [];
    try {
      const firstMenu = await openNativeKebabMenu(kebabBtn, hooks);
      if (!firstMenu) return { options: [], kebabBtn };
      openedMenus.push(firstMenu);
      if (hooks?.isCancelled?.()) return { options: [], kebabBtn };

      const items = collectNativeMenuItems(firstMenu);
      const forkMatches = items.filter((item) => FORK_LABEL_RE.test(item.label));
      if (forkMatches.length === 0) return { options: [], kebabBtn };

      // 情况 1：原生一级菜单直接平铺了多个 Fork 选项，无嵌套子菜单触发器
      if (forkMatches.length >= 2 && !forkMatches.some((item) => item.isSubmenuTrigger)) {
        return {
          kebabBtn,
          options: forkMatches.map((item) => ({
            label: item.label,
            ...(item.description ? { description: item.description } : {}),
            disabled: item.disabled,
            viaSubmenu: false,
            index: item.index
          }))
        };
      }

      // 情况 2：尝试展开原生 Fork 子菜单（仅明确带 ARIA submenu 标记时才允许 click 回退，零误触发风险）
      const primary = forkMatches.find((item) => item.isSubmenuTrigger) ?? forkMatches[0];
      const subMenu = await openNativeForkSubmenu(primary, primary.hasAriaSubmenu, hooks);
      if (subMenu) {
        openedMenus.push(subMenu);
        if (hooks?.isCancelled?.()) return { options: [], kebabBtn };
        const subItems = collectNativeMenuItems(subMenu);
        if (subItems.length > 0) {
          return {
            kebabBtn,
            options: subItems.map((item) => ({
              label: item.label,
              ...(item.description ? { description: item.description } : {}),
              disabled: item.disabled,
              viaSubmenu: true,
              parentLabel: primary.label,
              index: item.index
            }))
          };
        }
      }
      if (hooks?.isCancelled?.()) return { options: [], kebabBtn };

      // 情况 3：原生菜单中只有直接 Fork 项（无子菜单）
      return {
        kebabBtn,
        options: forkMatches.map((item) => ({
          label: item.label,
          ...(item.description ? { description: item.description } : {}),
          disabled: item.disabled,
          viaSubmenu: false,
          index: item.index
        }))
      };
    } finally {
      try {
        await dismissOpenedNativeMenus(openedMenus, kebabBtn, hooks);
      } finally {
        releaseCloak();
        hooks?.onProbeEnd?.();
      }
    }
  });
}

/** 静默复用原生会话菜单触发用户选中的 Fork 选项；触发前立即解除遮罩以保证原生弹窗与反馈可见。 */
export async function executeNativeForkOption(
  conversationId: string,
  initialKebabBtn: HTMLButtonElement | null,
  option: NativeForkOptionDescriptor,
  hooks?: NativeForkProbeHooks
): Promise<{ triggered: boolean; fallbackMenuOpen: boolean }> {
  return runSerializedNativeMenuOp(async () => {
    const kebabBtn = await resolveNativeKebabButton(conversationId, initialKebabBtn);
    if (!kebabBtn) return { triggered: false, fallbackMenuOpen: false };

    hooks?.onProbeStart?.();
    const releaseCloak = acquireNativeMenuCloak();
    try {
      const firstMenu = await openNativeKebabMenu(kebabBtn, hooks);
      if (!firstMenu) return { triggered: false, fallbackMenuOpen: false };

      const firstItems = collectNativeMenuItems(firstMenu);
      const forkItems = firstItems.filter((item) => FORK_LABEL_RE.test(item.label));
      if (option.viaSubmenu) {
        // 一级父触发器严格限定在通过 FORK_LABEL_RE 过滤的候选中，绝不触碰删除/归档等非 Fork 项
        const parent =
          (option.parentLabel ? findMatchingNativeItem(forkItems, { label: option.parentLabel }) : null) ??
          forkItems.find((item) => item.isSubmenuTrigger) ??
          (forkItems.length === 1 ? forkItems[0] : null);
        if (!parent) {
          releaseCloak();
          return { triggered: false, fallbackMenuOpen: firstMenu.isConnected };
        }
        const subMenu = await openNativeForkSubmenu(parent, true, hooks, true);
        if (!subMenu) {
          releaseCloak();
          return { triggered: false, fallbackMenuOpen: firstMenu.isConnected };
        }
        const subItems = collectNativeMenuItems(subMenu);
        // 二级子菜单严格按文案匹配（不盲退下标），避免子项动态增减或重排时点错分支模式
        const target = findMatchingNativeItem(subItems, { label: option.label });
        releaseCloak();
        if (!target || target.disabled) {
          return { triggered: false, fallbackMenuOpen: subMenu.isConnected || firstMenu.isConnected };
        }
        target.el.click();
        return { triggered: true, fallbackMenuOpen: false };
      }

      // 一级直接 Fork 项：只在 FORK_LABEL_RE 白名单内按文案精确/归一化匹配，绝不按 index 回退点击未过滤菜单
      const target = findMatchingNativeItem(forkItems, { label: option.label });
      releaseCloak();
      if (!target || target.disabled || !FORK_LABEL_RE.test(target.label)) {
        return { triggered: false, fallbackMenuOpen: firstMenu.isConnected };
      }
      target.el.click();
      return { triggered: true, fallbackMenuOpen: false };
    } finally {
      releaseCloak();
      hooks?.onProbeEnd?.();
    }
  });
}
