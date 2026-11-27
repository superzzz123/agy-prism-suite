// 对话列表 + 文件胶囊/文件树 + 对话内容双区右键增强模块（净室原创实现）
// 设计规范（吸收成熟桌面插件克制风格）：
// 1. 极简原生风：对话列表与文件菜单纯文字、零花哨 Emoji，圆角 10px、单行高 30px、柔和浅底悬停；
// 2. 精准识别 Antigravity 文件胶囊（[data-uri]）、a[href^="file://"]、右侧文件树（[role="treeitem"] Fiber）、绝对路径文本；
// 3. 完整跨平台兼容 macOS（Finder / open -R）/ Windows（资源管理器 / explorer /select）/ Linux（xdg-open），支持「打开方式 ›」动态二级子菜单；
// 4. Shift + 右键直接放行原生菜单；输入框 / 原生 Portal 菜单 / 本插件浮层全部放行。

export interface InstalledAppSummary {
  id: string;
  label: string;
  kind: 'editor' | 'terminal';
}

export interface ContextMenuCallbacks {
  isDark: () => boolean;
  installedApps: InstalledAppSummary[];
  onFillComposer: (text: string, mode?: 'append' | 'replace_if_empty') => boolean;
  onTriggerCompact: () => void;
  onSessionAction: (payload: {
    conversationId: string;
    title?: string;
    pinned?: boolean;
    starred?: boolean;
    archived?: boolean;
  }) => void;
  onAutoTitleAction: (payload: { conversationId: string; action: 'apply' | 'toggle_lock' }) => void;
  onFileAction: (payload: {
    filePath: string;
    action: 'default' | 'reveal' | 'open_with' | 'copy_file';
    appId?: string;
    line?: number;
    col?: number;
  }) => void;
  onShowToast?: (message: string) => void;
}

interface MenuEntry {
  label?: string;
  hint?: string;
  danger?: boolean;
  divider?: boolean;
  submenu?: MenuEntry[];
  run?: () => void;
}

interface ExtractedFileTarget {
  rawUri: string;
  filePath: string;
  fileName: string;
  line?: number;
  col?: number;
}

const CTX_HOST_ID = 'agy-prism-l2-ctx-menu';
const RENAME_HOST_ID = 'agy-prism-l2-rename-dialog';

function escHtml(text: string): string {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isWindowsPlatform(): boolean {
  return /win/i.test(navigator.platform || navigator.userAgent || '');
}

function isMacPlatform(): boolean {
  return /mac/i.test(navigator.platform || navigator.userAgent || '');
}

function revealLabel(): string {
  if (isMacPlatform()) return '在 Finder 中显示';
  if (isWindowsPlatform()) return '在资源管理器中显示';
  return '打开所在文件夹';
}

function copyTextSafe(text: string): boolean {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).catch(() => {
      execCopy(text);
    });
    return true;
  }
  return execCopy(text);
}

function execCopy(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/** 极简原生风菜单样式（参考 macOS / Antigravity 原生克制参数：圆角 10px、单行 30px、零花哨图标） */
function buildMenuCss(isDark: boolean): string {
  const bg = isDark ? 'rgba(22, 25, 34, 0.97)' : 'rgba(255, 255, 255, 0.985)';
  const border = isDark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(15, 23, 42, 0.11)';
  const text = isDark ? '#eceff6' : '#0f172a';
  const muted = isDark ? '#8a95ab' : '#64748b';
  const hoverBg = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.055)';
  const dangerCol = isDark ? '#fda4af' : '#dc2626';
  const dangerHover = isDark ? 'rgba(244, 63, 94, 0.14)' : 'rgba(220, 38, 38, 0.08)';
  return `
    *, *::before, *::after { box-sizing: border-box; }
    .menu, .submenu {
      position: fixed;
      pointer-events: auto;
      width: 206px;
      padding: 4px;
      border-radius: 10px;
      background: ${bg};
      border: 1px solid ${border};
      box-shadow: 0 10px 28px rgba(0, 0, 0, ${isDark ? '0.48' : '0.16'});
      color: ${text};
      font: 450 12.5px/18px -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      animation: prismMenuIn 95ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .submenu {
      min-width: 192px;
      max-width: 244px;
      width: auto;
      max-height: 340px;
      overflow-y: auto;
    }
    @keyframes prismMenuIn {
      from { opacity: 0; transform: scale(0.97); }
      to { opacity: 1; transform: scale(1); }
    }
    button.item {
      width: 100%;
      min-height: 30px;
      border: none;
      background: transparent;
      color: ${text};
      padding: 6px 10px;
      border-radius: 6px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font: inherit;
      text-align: left;
      white-space: nowrap;
      transition: background 90ms ease;
    }
    button.item .lbl {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    button.item:hover,
    button.item.is-sub-open {
      background: ${hoverBg};
    }
    button.item.is-danger {
      color: ${dangerCol};
    }
    button.item.is-danger:hover {
      background: ${dangerHover};
    }
    .hint {
      font-size: 11px;
      color: ${muted};
      flex-shrink: 0;
    }
    .chev {
      font-size: 13px;
      line-height: 1;
      color: ${muted};
      flex-shrink: 0;
    }
    hr {
      border: none;
      border-top: 1px solid ${border};
      margin: 4px 6px;
    }
    .rename-box {
      position: fixed;
      pointer-events: auto;
      width: 316px;
      padding: 12px;
      border-radius: 12px;
      background: ${bg};
      border: 1px solid ${border};
      box-shadow: 0 18px 46px rgba(0, 0, 0, ${isDark ? '0.62' : '0.20'});
      color: ${text};
      font: 500 12.5px/1.4 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    }
    .rename-title {
      font-weight: 600;
      margin-bottom: 8px;
      font-size: 12.5px;
    }
    .rename-input {
      width: 100%;
      padding: 7px 10px;
      border-radius: 7px;
      border: 1px solid ${border};
      background: ${isDark ? 'rgba(255,255,255,0.06)' : '#f8fafc'};
      color: ${text};
      font: inherit;
      outline: none;
      margin-bottom: 9px;
    }
    .rename-input:focus { border-color: #0ea5e9; }
    .rename-actions { display: flex; justify-content: flex-end; gap: 7px; }
    .rename-btn {
      border: 1px solid ${border};
      background: transparent;
      color: ${text};
      padding: 5px 11px;
      border-radius: 7px;
      cursor: pointer;
      font: inherit;
      font-size: 12px;
    }
    .rename-btn.primary {
      background: #0f766e;
      border-color: #0f766e;
      color: #ffffff;
      font-weight: 600;
    }
  `;
}

function parseFileUriString(raw: string): ExtractedFileTarget | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let line: number | undefined;
  let col: number | undefined;
  let body = trimmed;

  const hashIdx = body.lastIndexOf('#');
  if (hashIdx > 0) {
    const frag = body.slice(hashIdx + 1);
    const m = frag.match(/^L?(\d+)(?:(?:C|:)(\d+))?(?:-L?\d+)?$/i);
    if (m) {
      line = Number.parseInt(m[1], 10);
      if (m[2]) col = Number.parseInt(m[2], 10);
      body = body.slice(0, hashIdx);
    }
  }

  let filePath = body;
  if (filePath.startsWith('file://')) {
    filePath = filePath.replace(/^file:\/\//i, '');
    try {
      filePath = decodeURIComponent(filePath);
    } catch {
      // 保留原值
    }
    if (/^\/[A-Za-z]:\//.test(filePath)) {
      filePath = filePath.slice(1).replace(/\//g, '\\');
    }
  }

  if (!filePath || filePath.length < 2) return null;
  const fileName = filePath.split(/[\\/]/).filter(Boolean).pop() || filePath;
  return { rawUri: trimmed, filePath, fileName, line, col };
}

/** 沿 React Fiber 向上/向下读取文件树条目的 uri（用于右侧文件树 [role="treeitem"]） */
function extractUriFromFiber(el: HTMLElement): string | null {
  const fk = Object.keys(el).find((k) => k.startsWith('__reactFiber$'));
  if (!fk) return null;
  let cur = (el as unknown as Record<string, unknown>)[fk] as Record<string, unknown> | null;
  for (let i = 0; i < 6 && cur; i++) {
    const props = cur.memoizedProps as Record<string, unknown> | undefined;
    const entry = props?.entry as Record<string, unknown> | undefined;
    const uri = entry?.uri ?? props?.uri ?? props?.filePath ?? props?.path;
    if (typeof uri === 'string' && (uri.startsWith('file://') || uri.startsWith('/') || /^[A-Za-z]:\\/.test(uri))) {
      return uri;
    }
    cur = (cur.return as Record<string, unknown> | null) ?? null;
  }
  return null;
}

/** 全面识别对话胶囊 [data-uri]、file:// 链接、右侧文件树 [role="treeitem"] 与正文绝对路径 */
function extractFileTarget(target: HTMLElement): ExtractedFileTarget | null {
  // 1. 优先匹配 Antigravity 对话区文件胶囊：[data-uri="file://..."]
  const uriNode = target.closest<HTMLElement>('[data-uri]');
  if (uriNode) {
    const uri = uriNode.getAttribute('data-uri') || '';
    if (uri.startsWith('file://') || uri.startsWith('/') || /^[A-Za-z]:[\\/]/.test(uri)) {
      return parseFileUriString(uri);
    }
  }

  // 2. 匹配标准 file:// 超链接
  const link = target.closest<HTMLAnchorElement>('a[href^="file://"]');
  if (link) {
    const href = link.getAttribute('href') || '';
    const parsed = parseFileUriString(href);
    if (parsed) return parsed;
  }

  // 3. 匹配右侧文件树 [role="treeitem"]
  const treeItem = target.closest<HTMLElement>('[role="treeitem"]');
  if (treeItem) {
    const uri = extractUriFromFiber(treeItem);
    if (uri) return parseFileUriString(uri);
  }

  // 4. 匹配行内 code 中的绝对路径（兼容 macOS/Linux 与 Windows）
  const codeEl = target.closest('code');
  if (codeEl && !codeEl.closest('pre')) {
    const raw = (codeEl.textContent || '').trim();
    if (/^(\/[A-Za-z0-9._\-\/]+|[A-Za-z]:\\[^\s]+)$/.test(raw) && raw.length >= 4 && raw.length <= 280) {
      return parseFileUriString(raw);
    }
  }

  return null;
}

function findScrollableMessageContainer(fromEl: HTMLElement): HTMLElement | null {
  let cur: HTMLElement | null = fromEl;
  while (cur && cur !== document.body) {
    const style = window.getComputedStyle(cur);
    if ((style.overflowY === 'auto' || style.overflowY === 'scroll') && cur.scrollHeight > cur.clientHeight + 40) {
      return cur;
    }
    cur = cur.parentElement;
  }
  return document.scrollingElement as HTMLElement | null;
}

function extractConversationRowInfo(row: HTMLElement): {
  conversationId: string;
  title: string;
  isPinned: boolean;
  kebabBtn: HTMLButtonElement | null;
} | null {
  const link = row.querySelector<HTMLAnchorElement>('a[href*="/c/"]') || row.closest<HTMLAnchorElement>('a[href*="/c/"]');
  const href = link?.getAttribute('href') || '';
  const match = href.match(/\/c\/([a-zA-Z0-9_-]+)/);
  if (!match) return null;
  const conversationId = match[1];

  const titleNode =
    row.querySelector<HTMLElement>('[data-testid="conversation-title"], span.truncate, p.truncate') || link || row;
  const title = (titleNode.textContent || '').replace(/\s+/g, ' ').trim();

  const pinBtn = row.querySelector<HTMLButtonElement>('[data-testid="conversation-pin-button"]');
  const pinLabel = `${pinBtn?.getAttribute('aria-label') || ''} ${pinBtn?.getAttribute('title') || ''}`.toLowerCase();
  const isPinned = pinLabel.includes('unpin') || pinLabel.includes('取消置顶') || pinBtn?.getAttribute('aria-pressed') === 'true';
  const kebabBtn = row.querySelector<HTMLButtonElement>('button[data-testid="conversation-kebab"]');

  return { conversationId, title: title || conversationId.slice(0, 8), isPinned, kebabBtn };
}

function isBlockedContextTarget(target: HTMLElement): boolean {
  if (
    target.closest(
      'textarea, input, select, [contenteditable="true"], [data-lexical-editor="true"], [data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"]'
    )
  ) {
    return true;
  }
  if (
    target.closest(
      '#agy-prism-l2-ctx-menu, #agy-prism-l2-rename-dialog, #agy-prism-l2-popover-host, #agy-prism-l2-mlab-host, #agy-prism-l2-mascot-host, #agy-prism-l2-mascot-chat, [data-agy-prism-inline-monitor]'
    )
  ) {
    return true;
  }
  return false;
}

export class PrismContextMenuController {
  private openMenuHost: HTMLElement | null = null;
  private openRenameHost: HTMLElement | null = null;
  private submenuCloseTimer: number | null = null;
  private readonly disposers: Array<() => void> = [];

  constructor(private readonly cb: ContextMenuCallbacks) {
    const bind = (t: EventTarget, ev: string, fn: EventListener, opts?: AddEventListenerOptions | boolean) => {
      t.addEventListener(ev, fn, opts);
      this.disposers.push(() => t.removeEventListener(ev, fn, opts));
    };

    bind(document, 'contextmenu', (ev) => this.handleContextMenu(ev as MouseEvent), true);
    bind(
      document,
      'pointerdown',
      (ev) => {
        const t = ev.target as Node | null;
        if (this.openMenuHost && t !== this.openMenuHost && !this.openMenuHost.contains(t)) {
          this.closeMenu();
        }
        if (this.openRenameHost && t !== this.openRenameHost && !this.openRenameHost.contains(t)) {
          this.closeRename();
        }
      },
      true
    );
    bind(document, 'keydown', (ev) => {
      if ((ev as KeyboardEvent).key === 'Escape') {
        this.closeAll();
      }
    });
    bind(window, 'blur', () => this.closeAll());
    bind(window, 'resize', () => this.closeAll());
    bind(window, 'wheel', () => this.closeMenu(), { passive: true, capture: true });
  }

  private toast(msg: string): void {
    this.cb.onShowToast?.(msg);
  }

  closeMenu(): void {
    if (this.submenuCloseTimer !== null) {
      window.clearTimeout(this.submenuCloseTimer);
      this.submenuCloseTimer = null;
    }
    this.openMenuHost?.remove();
    this.openMenuHost = null;
  }

  closeRename(): void {
    this.openRenameHost?.remove();
    this.openRenameHost = null;
  }

  closeAll(): void {
    this.closeMenu();
    this.closeRename();
  }

  private openInlineRenameDialog(cid: string, currentTitle: string, x: number, y: number): void {
    this.closeAll();
    const host = document.createElement('div');
    host.id = RENAME_HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483610;';
    const shadow = host.attachShadow({ mode: 'open' });
    const left = Math.max(12, Math.min(x, window.innerWidth - 332));
    const top = Math.max(12, Math.min(y, window.innerHeight - 140));
    shadow.innerHTML = `
      <style>${buildMenuCss(this.cb.isDark())}</style>
      <div class="rename-box" style="left:${left}px;top:${top}px;">
        <div class="rename-title">重命名对话</div>
        <input class="rename-input" type="text" value="${escHtml(currentTitle)}" placeholder="输入新的对话标题..." />
        <div class="rename-actions">
          <button type="button" class="rename-btn cancel">取消</button>
          <button type="button" class="rename-btn primary save">保存</button>
        </div>
      </div>
    `;
    document.body.appendChild(host);
    this.openRenameHost = host;

    const input = shadow.querySelector<HTMLInputElement>('.rename-input');
    const commit = () => {
      const next = input?.value.trim() || '';
      if (next && next !== currentTitle) {
        this.cb.onSessionAction({ conversationId: cid, title: next });
        this.toast(`已提交重命名：${next}`);
      }
      this.closeRename();
    };

    shadow.querySelector('.cancel')?.addEventListener('click', () => this.closeRename());
    shadow.querySelector('.save')?.addEventListener('click', commit);
    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.closeRename();
      }
    });
    window.setTimeout(() => {
      input?.focus();
      input?.select();
    }, 20);
  }

  private renderMenu(entries: MenuEntry[], clientX: number, clientY: number): void {
    this.closeMenu();
    const host = document.createElement('div');
    host.id = CTX_HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483605;';
    const shadow = host.attachShadow({ mode: 'open' });

    const htmlItems = entries
      .map((item, idx) => {
        if (item.divider) return '<hr />';
        const hasSub = Boolean(item.submenu && item.submenu.length > 0);
        const rightSlot = hasSub
          ? '<span class="chev">›</span>'
          : item.hint
            ? `<span class="hint">${escHtml(item.hint)}</span>`
            : '';
        return `<button type="button" class="item ${item.danger ? 'is-danger' : ''}" data-idx="${idx}" ${hasSub ? 'data-has-sub="1"' : ''}><span class="lbl">${escHtml(item.label || '')}</span>${rightSlot}</button>`;
      })
      .join('');

    shadow.innerHTML = `
      <style>${buildMenuCss(this.cb.isDark())}</style>
      <div class="menu" style="left:${clientX}px;top:${clientY}px;visibility:hidden;">
        ${htmlItems}
      </div>
    `;
    document.body.appendChild(host);
    this.openMenuHost = host;

    const menuEl = shadow.querySelector<HTMLElement>('.menu');
    if (!menuEl) return;

    const rect = menuEl.getBoundingClientRect();
    const left = Math.max(8, Math.min(clientX, window.innerWidth - rect.width - 8));
    const top = Math.max(8, Math.min(clientY, window.innerHeight - rect.height - 8));
    menuEl.style.left = `${left}px`;
    menuEl.style.top = `${top}px`;
    menuEl.style.visibility = 'visible';

    let activeSubEl: HTMLElement | null = null;
    let activeTriggerBtn: HTMLElement | null = null;

    const removeSubmenu = () => {
      activeSubEl?.remove();
      activeSubEl = null;
      activeTriggerBtn?.classList.remove('is-sub-open');
      activeTriggerBtn = null;
    };

    const scheduleCloseSub = () => {
      if (this.submenuCloseTimer !== null) window.clearTimeout(this.submenuCloseTimer);
      this.submenuCloseTimer = window.setTimeout(() => {
        this.submenuCloseTimer = null;
        removeSubmenu();
      }, 160);
    };

    const cancelCloseSub = () => {
      if (this.submenuCloseTimer !== null) {
        window.clearTimeout(this.submenuCloseTimer);
        this.submenuCloseTimer = null;
      }
    };

    const openSubmenu = (triggerBtn: HTMLButtonElement, subItems: MenuEntry[]) => {
      cancelCloseSub();
      if (activeTriggerBtn === triggerBtn && activeSubEl) return;
      removeSubmenu();
      const subEl = document.createElement('div');
      subEl.className = 'submenu';
      subEl.style.visibility = 'hidden';
      subEl.innerHTML = subItems
        .map((it, sIdx) => {
          if (it.divider) return '<hr />';
          return `<button type="button" class="item" data-sidx="${sIdx}"><span class="lbl">${escHtml(it.label || '')}</span>${it.hint ? `<span class="hint">${escHtml(it.hint)}</span>` : ''}</button>`;
        })
        .join('');
      shadow.appendChild(subEl);

      const tr = triggerBtn.getBoundingClientRect();
      const sr = subEl.getBoundingClientRect();
      let subLeft = tr.right + 4;
      if (subLeft + sr.width > window.innerWidth - 8) {
        subLeft = Math.max(8, tr.left - sr.width - 4);
      }
      const subTop = Math.max(8, Math.min(tr.top - 4, window.innerHeight - sr.height - 8));
      subEl.style.left = `${subLeft}px`;
      subEl.style.top = `${subTop}px`;
      subEl.style.visibility = 'visible';

      subEl.addEventListener('pointerenter', cancelCloseSub);
      subEl.addEventListener('pointerleave', scheduleCloseSub);
      subEl.addEventListener('click', (sev) => {
        const sbtn = (sev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-sidx]');
        if (!sbtn) return;
        const sIdx = Number(sbtn.dataset.sidx);
        const sEntry = subItems[sIdx];
        this.closeMenu();
        sEntry?.run?.();
      });

      triggerBtn.classList.add('is-sub-open');
      activeSubEl = subEl;
      activeTriggerBtn = triggerBtn;
    };

    menuEl.addEventListener('pointerover', (pev) => {
      const btn = (pev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-idx]');
      if (!btn) return;
      const idx = Number(btn.dataset.idx);
      const entry = entries[idx];
      if (entry?.submenu && entry.submenu.length > 0) {
        openSubmenu(btn, entry.submenu);
      } else {
        scheduleCloseSub();
      }
    });

    menuEl.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-idx]');
      if (!btn) return;
      const idx = Number(btn.dataset.idx);
      const entry = entries[idx];
      if (entry?.submenu && entry.submenu.length > 0) {
        openSubmenu(btn, entry.submenu);
        return;
      }
      this.closeMenu();
      entry?.run?.();
    });
  }

  private handleContextMenu(ev: MouseEvent): void {
    // Shift + 右键直接放行原生菜单
    if (ev.shiftKey) return;
    const target = ev.target as HTMLElement | null;
    if (!target) return;
    if (isBlockedContextTarget(target)) return;

    // 1. 左侧对话列表项（无图标原生纯文字菜单）
    const row = target.closest<HTMLElement>('[data-testid="conversation-row-sidebar"]');
    if (row) {
      const info = extractConversationRowInfo(row);
      if (!info) return;
      ev.preventDefault();
      ev.stopPropagation();
      this.renderMenu(this.buildSidebarMenu(info, ev.clientX, ev.clientY), ev.clientX, ev.clientY);
      return;
    }

    // 2. 文件胶囊 [data-uri] / file:// 链接 / 右侧文件树 [role="treeitem"]（跨平台完整文件菜单）
    const fileTarget = extractFileTarget(target);
    if (fileTarget) {
      ev.preventDefault();
      ev.stopPropagation();
      this.renderMenu(this.buildFileMenu(fileTarget), ev.clientX, ev.clientY);
      return;
    }

    // 排除侧栏/顶栏/输入卡片，仅在对话内容区响应内容右键
    if (
      target.closest('aside, nav, header, .surface-composer-card, [data-testid="agent-input-box"], [data-testid="sidebar"]')
    ) {
      return;
    }

    // 3. 右侧对话内容区（代码块 / 划词选区 / 消息空白）
    const entries = this.buildContentMenu(target);
    if (!entries || entries.length === 0) return;

    ev.preventDefault();
    ev.stopPropagation();
    this.renderMenu(entries, ev.clientX, ev.clientY);
  }

  /** 对话列表右键菜单：纯文字零图标，极简原生风格 */
  private buildSidebarMenu(
    info: { conversationId: string; title: string; isPinned: boolean; kebabBtn: HTMLButtonElement | null },
    clientX: number,
    clientY: number
  ): MenuEntry[] {
    return [
      {
        label: info.isPinned ? '取消置顶' : '置顶对话',
        run: () => {
          this.cb.onSessionAction({ conversationId: info.conversationId, pinned: !info.isPinned });
          this.toast(info.isPinned ? '已取消置顶' : '已置顶对话');
        }
      },
      {
        label: '添加星标',
        run: () => {
          this.cb.onSessionAction({ conversationId: info.conversationId, starred: true });
          this.toast('已添加星标');
        }
      },
      {
        label: '重命名…',
        run: () => this.openInlineRenameDialog(info.conversationId, info.title, clientX, clientY)
      },
      {
        label: 'AI 智能起名',
        run: () => {
          this.cb.onAutoTitleAction({ conversationId: info.conversationId, action: 'apply' });
          this.toast('正在使用 AI 生成标题…');
        }
      },
      {
        label: '切换自动标题锁',
        run: () => {
          this.cb.onAutoTitleAction({ conversationId: info.conversationId, action: 'toggle_lock' });
          this.toast('已切换自动标题锁');
        }
      },
      { divider: true },
      {
        label: '复制标题',
        run: () => {
          copyTextSafe(info.title);
          this.toast('已复制对话标题');
        }
      },
      {
        label: '复制会话 ID',
        run: () => {
          copyTextSafe(info.conversationId);
          this.toast(`已复制 ID：${info.conversationId}`);
        }
      },
      { divider: true },
      {
        label: '归档对话',
        danger: true,
        run: () => {
          this.cb.onSessionAction({ conversationId: info.conversationId, archived: true });
          this.toast('已归档对话');
        }
      },
      ...(info.kebabBtn
        ? [
            {
              label: '更多原生选项…',
              run: () => info.kebabBtn?.click()
            }
          ]
        : [])
    ];
  }

  /** 文件右键菜单：参考 agy-powertools 5 主项 + 「打开方式 ›」跨平台动态二级菜单，纯文字无 Emoji */
  private buildFileMenu(ft: ExtractedFileTarget): MenuEntry[] {
    const editors = (this.cb.installedApps || []).filter((a) => a.kind === 'editor');
    const terminals = (this.cb.installedApps || []).filter((a) => a.kind === 'terminal');

    const openWithSub: MenuEntry[] = [];
    for (const ed of editors) {
      openWithSub.push({
        label: ed.label,
        hint: ft.line ? `L${ft.line}` : undefined,
        run: () =>
          this.cb.onFileAction({
            filePath: ft.rawUri,
            action: 'open_with',
            appId: ed.id,
            line: ft.line,
            col: ft.col
          })
      });
    }
    if (editors.length > 0) openWithSub.push({ divider: true });
    openWithSub.push({
      label: '默认应用',
      run: () => this.cb.onFileAction({ filePath: ft.rawUri, action: 'default' })
    });
    openWithSub.push({
      label: revealLabel(),
      run: () => this.cb.onFileAction({ filePath: ft.rawUri, action: 'reveal' })
    });
    for (const term of terminals) {
      openWithSub.push({
        label: `在 ${term.label} 中打开`,
        run: () => this.cb.onFileAction({ filePath: ft.rawUri, action: 'open_with', appId: term.id })
      });
    }

    return [
      {
        label: '引用到输入框',
        run: () => {
          this.cb.onFillComposer(`@${ft.filePath}${ft.line ? `#L${ft.line}` : ''} `, 'append');
        }
      },
      {
        label: '用默认应用打开',
        run: () => this.cb.onFileAction({ filePath: ft.rawUri, action: 'default' })
      },
      {
        label: '打开方式',
        submenu: openWithSub
      },
      {
        label: revealLabel(),
        run: () => this.cb.onFileAction({ filePath: ft.rawUri, action: 'reveal' })
      },
      { divider: true },
      {
        label: '复制文件',
        run: () => this.cb.onFileAction({ filePath: ft.rawUri, action: 'copy_file' })
      },
      {
        label: '复制路径',
        run: () => {
          copyTextSafe(ft.filePath);
          this.toast('已复制完整路径');
        }
      },
      {
        label: '复制文件名',
        hint: ft.fileName.length > 14 ? `${ft.fileName.slice(0, 12)}…` : ft.fileName,
        run: () => {
          copyTextSafe(ft.fileName);
          this.toast(`已复制 ${ft.fileName}`);
        }
      }
    ];
  }

  /** 对话内容区右键菜单：纯文字克制风（代码块 / 划词选区 / 消息空白） */
  private buildContentMenu(target: HTMLElement): MenuEntry[] | null {
    const sel = (window.getSelection()?.toString() || '').trim();
    const preEl = target.closest<HTMLElement>('pre');

    // 代码块
    if (preEl && sel.length === 0) {
      const codeText = (preEl.innerText || preEl.textContent || '').trim();
      const langClass = preEl.querySelector('code')?.className || '';
      const lang = langClass.match(/language-([a-zA-Z0-9_-]+)/)?.[1] || '';
      const folded = preEl.parentElement?.classList.contains('agy-prism-code-folded');
      return [
        {
          label: '复制代码',
          run: () => {
            copyTextSafe(codeText);
            this.toast('已复制代码块');
          }
        },
        {
          label: '引用代码到输入框',
          run: () => this.cb.onFillComposer(`\n\`\`\`${lang}\n${codeText.slice(0, 1200)}\n\`\`\`\n`, 'append')
        },
        {
          label: '用 /btw 追问此代码',
          run: () =>
            this.cb.onFillComposer(
              `/btw 请解释这段${lang ? ` ${lang}` : ''} 代码的关键逻辑：\n\`\`\`${lang}\n${codeText.slice(0, 600)}\n\`\`\``,
              'append'
            )
        },
        {
          label: '审查并优化代码',
          run: () =>
            this.cb.onFillComposer(
              `请审查这段代码是否存在隐患并给出精简优化建议：\n\`\`\`${lang}\n${codeText.slice(0, 800)}\n\`\`\``,
              'append'
            )
        },
        { divider: true },
        {
          label: folded ? '展开代码块' : '折叠代码块',
          run: () => preEl.parentElement?.classList.toggle('agy-prism-code-folded')
        }
      ];
    }

    // 划词选区
    if (sel.length > 0) {
      return [
        {
          label: '复制',
          run: () => {
            copyTextSafe(sel);
            this.toast('已复制选中文本');
          }
        },
        {
          label: '用 /btw 侧边追问',
          run: () => {
            const nativeBtw = document.querySelector<HTMLElement>('[data-testid="selection-btw-button"]');
            if (nativeBtw) nativeBtw.click();
            else this.cb.onFillComposer(`/btw 关于「${sel.slice(0, 180)}」：`, 'append');
          }
        },
        {
          label: '引用到输入框',
          run: () => this.cb.onFillComposer(`> ${sel.slice(0, 320).replace(/\n/g, '\n> ')}\n\n`, 'append')
        },
        {
          label: '解释选中内容',
          run: () => this.cb.onFillComposer(`请用简明中文解释下面这段内容：\n> ${sel.slice(0, 320)}\n`, 'append')
        },
        { divider: true },
        { label: '填入 /plan', run: () => this.cb.onFillComposer('/plan ', 'replace_if_empty') },
        { label: '填入 /learn', run: () => this.cb.onFillComposer('/learn ', 'replace_if_empty') },
        { label: '填入 /grill-me', run: () => this.cb.onFillComposer('/grill-me ', 'replace_if_empty') }
      ];
    }

    // 消息空白区
    const msgContainer = target.closest<HTMLElement>(
      '[data-testid*="message"], [data-testid*="turn"], article, .prose, main'
    );
    if (!msgContainer) return null;
    const scroller = findScrollableMessageContainer(msgContainer);
    const msgText = (msgContainer.innerText || '').trim();

    return [
      {
        label: '发起 /btw 侧边追问',
        run: () => this.cb.onFillComposer('/btw ', 'replace_if_empty')
      },
      {
        label: '压缩当前上下文',
        hint: '/compact',
        run: () => this.cb.onTriggerCompact()
      },
      ...(msgText.length > 0 && msgText.length < 30000
        ? [
            {
              label: '复制当前消息',
              run: () => {
                copyTextSafe(msgText);
                this.toast('已复制消息内容');
              }
            }
          ]
        : []),
      { divider: true },
      { label: '滚动到顶部', run: () => scroller?.scrollTo({ top: 0, behavior: 'smooth' }) },
      {
        label: '滚动到最新消息',
        run: () => {
          if (scroller) scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'smooth' });
        }
      }
    ];
  }

  destroy(): void {
    this.closeAll();
    while (this.disposers.length > 0) {
      try {
        this.disposers.pop()?.();
      } catch {
        // 忽略清理异常
      }
    }
  }
}
