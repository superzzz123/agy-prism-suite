// 对话列表 + 对话内容双区右键菜单增强模块（净室原创实现）
// 防冲突铁律：
// 1. Shift + 右键直接放行原生菜单；
// 2. 输入框 / 编辑器 / 原生弹窗与 Portal / 本插件自身 UI 直接放行；
// 3. 全局互斥关闭 + 视口边界自动防溢翻转；
// 4. 侧边栏对话列表项与右侧对话内容区分别挂载专属分层动作。

export interface ContextMenuCallbacks {
  isDark: () => boolean;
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
  onOpenLocalFile: (payload: { filePath: string; reveal: boolean }) => void;
  onShowToast?: (message: string) => void;
}

interface MenuEntry {
  id?: string;
  label?: string;
  hint?: string;
  danger?: boolean;
  divider?: boolean;
  header?: string;
  run?: () => void;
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

function buildMenuCss(isDark: boolean): string {
  const bg = isDark ? 'rgba(18, 21, 30, 0.96)' : 'rgba(255, 255, 255, 0.98)';
  const border = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.14)';
  const text = isDark ? '#eceff6' : '#0f172a';
  const muted = isDark ? '#8a95ab' : '#64748b';
  const hoverBg = isDark ? 'rgba(45, 212, 191, 0.16)' : 'rgba(13, 148, 136, 0.11)';
  const hoverText = isDark ? '#5eead4' : '#0f766e';
  return `
    *, *::before, *::after { box-sizing: border-box; }
    .menu {
      position: fixed;
      pointer-events: auto;
      min-width: 212px;
      max-width: 290px;
      padding: 6px;
      border-radius: 13px;
      background: ${bg};
      border: 1px solid ${border};
      box-shadow: 0 20px 48px rgba(0, 0, 0, ${isDark ? '0.60' : '0.18'});
      color: ${text};
      font: 500 12px/1.35 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      backdrop-filter: blur(18px);
      animation: prismCtxPop 110ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    @keyframes prismCtxPop {
      from { opacity: 0; transform: scale(0.96) translateY(-3px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }
    .menu-header {
      padding: 4px 9px 6px;
      font-size: 10.5px;
      font-weight: 700;
      color: ${muted};
      letter-spacing: 0.02em;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    button.item {
      width: 100%;
      border: none;
      background: transparent;
      color: ${text};
      padding: 6.5px 9.5px;
      border-radius: 8px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font: inherit;
      text-align: left;
      transition: background 100ms ease, color 100ms ease;
    }
    button.item:hover {
      background: ${hoverBg};
      color: ${hoverText};
    }
    button.item.is-danger:hover {
      background: rgba(244, 63, 94, 0.16);
      color: ${isDark ? '#fda4af' : '#be123c'};
    }
    .hint {
      font-size: 10.5px;
      color: ${muted};
      flex-shrink: 0;
    }
    hr {
      border: none;
      border-top: 1px solid ${border};
      margin: 4px 2px;
    }
    .menu-foot {
      padding: 4px 9px 2px;
      font-size: 10px;
      color: ${muted};
      opacity: 0.85;
    }
    .rename-box {
      position: fixed;
      pointer-events: auto;
      width: 320px;
      padding: 12px;
      border-radius: 14px;
      background: ${bg};
      border: 1px solid ${border};
      box-shadow: 0 22px 54px rgba(0, 0, 0, ${isDark ? '0.65' : '0.22'});
      color: ${text};
      font: 500 12.5px/1.4 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    }
    .rename-title {
      font-weight: 700;
      margin-bottom: 8px;
      font-size: 12.5px;
    }
    .rename-input {
      width: 100%;
      padding: 7px 10px;
      border-radius: 8px;
      border: 1px solid ${border};
      background: ${isDark ? 'rgba(255,255,255,0.06)' : '#f8fafc'};
      color: ${text};
      font: inherit;
      outline: none;
      margin-bottom: 9px;
    }
    .rename-input:focus {
      border-color: #2dd4bf;
    }
    .rename-actions {
      display: flex;
      justify-content: flex-end;
      gap: 7px;
    }
    .rename-btn {
      border: 1px solid ${border};
      background: transparent;
      color: ${text};
      padding: 5px 11px;
      border-radius: 8px;
      cursor: pointer;
      font: inherit;
      font-size: 11.5px;
    }
    .rename-btn.primary {
      background: #0d9488;
      border-color: #0d9488;
      color: #ffffff;
      font-weight: 600;
    }
  `;
}

function extractFilePath(target: HTMLElement): string | null {
  const link = target.closest<HTMLAnchorElement>('a[href]');
  if (link) {
    const href = link.getAttribute('href') || '';
    if (href.startsWith('file://')) {
      try {
        return decodeURIComponent(href.replace(/^file:\/\//, '').split('#')[0].split('?')[0]);
      } catch {
        return href.replace(/^file:\/\//, '').split('#')[0];
      }
    }
  }
  const codeEl = target.closest('code');
  if (codeEl && !codeEl.closest('pre')) {
    const raw = (codeEl.textContent || '').trim();
    if (/^(\/[A-Za-z0-9._\-\/]+|[A-Za-z]:\\[^\s]+)$/.test(raw) && raw.length >= 4 && raw.length <= 260) {
      return raw.split('#')[0];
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
      '#agy-prism-l2-ctx-menu, #agy-prism-l2-rename-dialog, #agy-prism-l2-popover, #agy-prism-l2-model-lab, #agy-prism-l2-mascot, [data-agy-prism-inline-bar]'
    )
  ) {
    return true;
  }
  return false;
}

export class PrismContextMenuController {
  private openMenuHost: HTMLElement | null = null;
  private openRenameHost: HTMLElement | null = null;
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
        this.closeMenu();
        this.closeRename();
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
    const left = Math.max(12, Math.min(x, window.innerWidth - 336));
    const top = Math.max(12, Math.min(y, window.innerHeight - 140));
    shadow.innerHTML = `
      <style>${buildMenuCss(this.cb.isDark())}</style>
      <div class="rename-box" style="left:${left}px;top:${top}px;">
        <div class="rename-title">✏️ 重命名对话</div>
        <input class="rename-input" type="text" value="${escHtml(currentTitle)}" placeholder="输入新的对话标题..." />
        <div class="rename-actions">
          <button type="button" class="rename-btn cancel">取消</button>
          <button type="button" class="rename-btn primary save">保存标题</button>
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
        if (item.header) return `<div class="menu-header">${escHtml(item.header)}</div>`;
        return `<button type="button" class="item ${item.danger ? 'is-danger' : ''}" data-idx="${idx}"><span>${escHtml(item.label || '')}</span>${item.hint ? `<span class="hint">${escHtml(item.hint)}</span>` : ''}</button>`;
      })
      .join('');

    shadow.innerHTML = `
      <style>${buildMenuCss(this.cb.isDark())}</style>
      <div class="menu" style="left:${clientX}px;top:${clientY}px;visibility:hidden;">
        ${htmlItems}
        <div class="menu-foot">提示：按住 Shift + 右键打开原生菜单</div>
      </div>
    `;
    document.body.appendChild(host);
    this.openMenuHost = host;

    const menuEl = shadow.querySelector<HTMLElement>('.menu');
    if (menuEl) {
      const rect = menuEl.getBoundingClientRect();
      const left = Math.max(8, Math.min(clientX, window.innerWidth - rect.width - 10));
      const top = Math.max(8, Math.min(clientY, window.innerHeight - rect.height - 10));
      menuEl.style.left = `${left}px`;
      menuEl.style.top = `${top}px`;
      menuEl.style.visibility = 'visible';

      menuEl.addEventListener('click', (ev) => {
        const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-idx]');
        if (!btn) return;
        const idx = Number(btn.dataset.idx);
        const entry = entries[idx];
        this.closeMenu();
        entry?.run?.();
      });
    }
  }

  private handleContextMenu(ev: MouseEvent): void {
    // 铁律 1：Shift + 右键直接放行原生菜单
    if (ev.shiftKey) return;
    const target = ev.target as HTMLElement | null;
    if (!target) return;

    // 铁律 2：输入框、Portal、本插件浮层一律放行
    if (isBlockedContextTarget(target)) return;

    // 区域 A：左侧对话列表右键增强
    const row = target.closest<HTMLElement>('[data-testid="conversation-row-sidebar"]');
    if (row) {
      const info = extractConversationRowInfo(row);
      if (!info) return;
      ev.preventDefault();
      ev.stopPropagation();
      this.renderMenu(this.buildSidebarMenu(info, ev.clientX, ev.clientY), ev.clientX, ev.clientY);
      return;
    }

    // 排除其它侧边栏 / 输入卡片 / 顶栏区域，只拦截右侧对话内容区
    if (
      target.closest('aside, nav, header, .surface-composer-card, [data-testid="agent-input-box"], [data-testid="sidebar"]')
    ) {
      return;
    }

    // 区域 B：右侧对话内容区 4 层语义路由
    const entries = this.buildContentMenu(target);
    if (!entries || entries.length === 0) return;

    ev.preventDefault();
    ev.stopPropagation();
    this.renderMenu(entries, ev.clientX, ev.clientY);
  }

  private buildSidebarMenu(
    info: { conversationId: string; title: string; isPinned: boolean; kebabBtn: HTMLButtonElement | null },
    clientX: number,
    clientY: number
  ): MenuEntry[] {
    const shortTitle = info.title.length > 22 ? `${info.title.slice(0, 22)}…` : info.title;
    return [
      { header: `对话 · ${shortTitle}` },
      {
        label: info.isPinned ? '📌 取消置顶对话' : '📌 置顶对话',
        hint: 'Pin',
        run: () => {
          this.cb.onSessionAction({ conversationId: info.conversationId, pinned: !info.isPinned });
          this.toast(info.isPinned ? '已取消置顶' : '已置顶对话');
        }
      },
      {
        label: '⭐ 标记星标',
        hint: 'Star',
        run: () => {
          this.cb.onSessionAction({ conversationId: info.conversationId, starred: true });
          this.toast('已添加星标');
        }
      },
      {
        label: '✏️ 快速重命名...',
        hint: '编辑',
        run: () => this.openInlineRenameDialog(info.conversationId, info.title, clientX, clientY)
      },
      {
        label: '✨ AI 一键智能起名',
        hint: '自动',
        run: () => {
          this.cb.onAutoTitleAction({ conversationId: info.conversationId, action: 'apply' });
          this.toast('正在使用 AI 生成标题...');
        }
      },
      {
        label: '🔒 切换自动标题锁',
        hint: '防覆盖',
        run: () => {
          this.cb.onAutoTitleAction({ conversationId: info.conversationId, action: 'toggle_lock' });
          this.toast('已切换自动标题锁状态');
        }
      },
      { divider: true },
      {
        label: '📋 复制对话标题',
        run: () => {
          copyTextSafe(info.title);
          this.toast('已复制对话标题');
        }
      },
      {
        label: '🔗 复制对话 ID',
        hint: info.conversationId.slice(0, 6),
        run: () => {
          copyTextSafe(info.conversationId);
          this.toast(`已复制 ID：${info.conversationId}`);
        }
      },
      { divider: true },
      {
        label: '📦 归档此对话',
        danger: true,
        run: () => {
          this.cb.onSessionAction({ conversationId: info.conversationId, archived: true });
          this.toast('已归档对话');
        }
      },
      ...(info.kebabBtn
        ? [
            {
              label: '⋯ 展开原生更多菜单',
              run: () => info.kebabBtn?.click()
            }
          ]
        : [])
    ];
  }

  private buildContentMenu(target: HTMLElement): MenuEntry[] | null {
    const sel = (window.getSelection()?.toString() || '').trim();
    const filePath = extractFilePath(target);
    const preEl = target.closest<HTMLElement>('pre');

    // Layer 1：文件链接 / 本地路径
    if (filePath) {
      const fileName = filePath.split(/[\\/]/).pop() || filePath;
      return [
        { header: `文件 · ${fileName}` },
        {
          label: '📂 在 Finder 中显示',
          hint: '定位',
          run: () => this.cb.onOpenLocalFile({ filePath, reveal: true })
        },
        {
          label: '↗ 用默认应用打开',
          hint: '打开',
          run: () => this.cb.onOpenLocalFile({ filePath, reveal: false })
        },
        { divider: true },
        {
          label: '📋 复制完整路径',
          run: () => {
            copyTextSafe(filePath);
            this.toast('已复制完整路径');
          }
        },
        {
          label: '🏷️ 复制文件名',
          run: () => {
            copyTextSafe(fileName);
            this.toast(`已复制 ${fileName}`);
          }
        },
        {
          label: '💬 引用路径到输入框',
          hint: '@引用',
          run: () => {
            this.cb.onFillComposer(`@${filePath} `, 'append');
          }
        }
      ];
    }

    // Layer 2：代码块
    if (preEl && sel.length === 0) {
      const codeText = (preEl.innerText || preEl.textContent || '').trim();
      const langClass = preEl.querySelector('code')?.className || '';
      const langMatch = langClass.match(/language-([a-zA-Z0-9_-]+)/);
      const lang = langMatch?.[1] || '';
      const folded = preEl.parentElement?.classList.contains('agy-prism-code-folded');
      return [
        { header: `代码块${lang ? ` · ${lang}` : ''}` },
        {
          label: '📋 复制代码块内容',
          hint: '⌘C',
          run: () => {
            copyTextSafe(codeText);
            this.toast('已复制代码块');
          }
        },
        {
          label: '💬 引用此代码块追问',
          hint: '引用',
          run: () => {
            const snippet = codeText.slice(0, 1200);
            this.cb.onFillComposer(`\n\`\`\`${lang}\n${snippet}\n\`\`\`\n`, 'append');
          }
        },
        {
          label: '✦ 用 /btw 侧边追问此代码',
          hint: '侧栏',
          run: () => {
            this.cb.onFillComposer(`/btw 请解释这段${lang ? ` ${lang}` : ''} 代码的关键逻辑：\n\`\`\`${lang}\n${codeText.slice(0, 600)}\n\`\`\``, 'append');
          }
        },
        {
          label: '🔍 审查并优化此代码',
          run: () => {
            this.cb.onFillComposer(`请审查这段代码是否存在隐患并给出精简优化建议：\n\`\`\`${lang}\n${codeText.slice(0, 800)}\n\`\`\``, 'append');
          }
        },
        { divider: true },
        {
          label: folded ? '↕ 展开当前代码块' : '↕ 折叠当前代码块',
          run: () => {
            preEl.parentElement?.classList.toggle('agy-prism-code-folded');
          }
        }
      ];
    }

    // Layer 3：划词选区
    if (sel.length > 0) {
      const preview = sel.replace(/\s+/g, ' ').slice(0, 22);
      return [
        { header: `选中 · 「${preview}${sel.length > 22 ? '…' : ''}」` },
        {
          label: '📋 复制选中文本',
          hint: '⌘C',
          run: () => {
            copyTextSafe(sel);
            this.toast('已复制选中文本');
          }
        },
        {
          label: '✦ 用 /btw 侧边追问',
          hint: '不打断主线',
          run: () => {
            const nativeBtw = document.querySelector<HTMLElement>('[data-testid="selection-btw-button"]');
            if (nativeBtw) nativeBtw.click();
            else this.cb.onFillComposer(`/btw 关于「${sel.slice(0, 180)}」：`, 'append');
          }
        },
        {
          label: '💬 引用到输入框',
          run: () => this.cb.onFillComposer(`> ${sel.slice(0, 320).replace(/\n/g, '\n> ')}\n\n`, 'append')
        },
        {
          label: '💡 解释这段内容',
          run: () => this.cb.onFillComposer(`请用简明中文解释下面这段内容：\n> ${sel.slice(0, 320)}\n`, 'append')
        },
        { divider: true },
        {
          label: '📐 填入 /plan 制定方案',
          run: () => this.cb.onFillComposer('/plan ', 'replace_if_empty')
        },
        {
          label: '🧠 填入 /learn 沉淀经验',
          run: () => this.cb.onFillComposer('/learn ', 'replace_if_empty')
        },
        {
          label: '🎯 填入 /grill-me 深度访谈',
          run: () => this.cb.onFillComposer('/grill-me ', 'replace_if_empty')
        }
      ];
    }

    // Layer 4：对话消息空白区（仅在消息正文区激活，避免空白外壳误拦）
    const msgContainer = target.closest<HTMLElement>(
      '[data-testid*="message"], [data-testid*="turn"], article, .prose, main'
    );
    if (!msgContainer) return null;
    const scroller = findScrollableMessageContainer(msgContainer);
    const msgText = (msgContainer.innerText || '').trim();

    return [
      { header: '当前对话快捷操作' },
      {
        label: '✦ 发起 /btw 侧边追问',
        hint: '侧栏',
        run: () => this.cb.onFillComposer('/btw ', 'replace_if_empty')
      },
      {
        label: '⚡ 一键安全压缩上下文',
        hint: '/compact',
        run: () => this.cb.onTriggerCompact()
      },
      ...(msgText.length > 0 && msgText.length < 30000
        ? [
            {
              label: '📋 复制整块对话内容',
              run: () => {
                copyTextSafe(msgText);
                this.toast('已复制当前消息内容');
              }
            }
          ]
        : []),
      { divider: true },
      {
        label: '⬆ 滚动到对话顶部',
        run: () => scroller?.scrollTo({ top: 0, behavior: 'smooth' })
      },
      {
        label: '⬇ 滚动到最新消息',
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
