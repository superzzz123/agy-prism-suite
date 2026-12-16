// 跨重启 Lexical 草稿安全暂存器 + 输入框顶部轻量 Git/Worktree 分支微胶囊
// 特性：
// 1. 所有暂存草稿先经纯浏览器零依赖 redactDraftSecrets 脱敏并限长（8 KB / 最多 12 条），绝不明文留存密钥/Token；
// 2. 输入框顶部微胶囊运行在独立 Shadow DOM，绝不修改宿主容器布局，点击原地复制并反馈 Copied；
// 3. 自带完整 dispose() 资源回收。

export const DRAFT_STORAGE_KEY = 'agy_prism_composer_drafts_v1';
export const BRANCH_PILL_HOST_ID = 'agy-prism-l2-branch-pill';
const MAX_DRAFT_CHARS = 8000;
const MAX_DRAFT_ENTRIES = 12;

/** 浏览器端零 Node 依赖敏感凭据脱敏函数（覆盖 API Key / Bearer / JWT / 私钥 / 键值对密钥）。 */
export function redactDraftSecrets(input: string): string {
  return input
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[REDACTED_PRIVATE_KEY]')
    .replace(/\b(Bearer\s+)[A-Za-z0-9._~+/=-]{12,}/gi, '$1[REDACTED]')
    .replace(/\b(sk-[A-Za-z0-9_-]{12,}|AIza[0-9A-Za-z_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{12,})\b/g, '[REDACTED_KEY]')
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_JWT]')
    .replace(/(\b(?:api[_-]?key|access[_-]?token|auth[_-]?token|secret|password|passwd|token)\s*[:=]\s*["']?)([^\s"'`,;]{8,})/gi, '$1[REDACTED]');
}

export interface StoredDraftRecord {
  text: string;
  updatedAtMs: number;
  originSessionId?: string;
}

export interface DraftRestoreCheckInput {
  conversationId: string;
  isNewChat?: boolean;
  currentEditorText: string;
  stored: StoredDraftRecord | null;
  currentPageSessionId: string;
  hasLeftConversation: boolean;
  latestSentUserMessageText?: string | null;
  recentlySubmittedText?: string | null;
}

export interface DraftRestoreCheckResult {
  preview: string | null;
  shouldClearStored: boolean;
}

/** 归一化草稿与已发送消息的比对文本（脱敏 + 去除零宽字符与空白差异）。 */
export function normalizeDraftCompareText(input: string): string {
  const cleaned = input
    .replace(/\u200b/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{2,}/g, '\n\n')
    .trim();
  if (!cleaned) return '';
  return redactDraftSecrets(cleaned).slice(0, MAX_DRAFT_CHARS);
}

/**
 * 统一判定是否应弹出“草稿可恢复”提示，避免正常发送后清空、同会话原地编辑或新建对话串台误报：
 * 1. 新对话或编辑器非空时不提示；
 * 2. 若草稿文本与当前对话最新已发用户消息或刚提交内容一致，视为已发送并要求清理缓存；
 * 3. 同一页面实例内从未离开过该会话时（当前会话刚输入/删除/发送），不原地弹出恢复条；
 * 4. 仅跨重启遗留（originSessionId 不同）或切离会话再切回且未发送时才提示恢复。
 */
export function resolveDraftRestorePreview(input: DraftRestoreCheckInput): DraftRestoreCheckResult {
  const cid = input.conversationId?.trim();
  if (!cid || input.isNewChat || !input.stored || typeof input.stored.text !== 'string') {
    return { preview: null, shouldClearStored: false };
  }
  const storedComparable = normalizeDraftCompareText(input.stored.text);
  if (!storedComparable) {
    return { preview: null, shouldClearStored: true };
  }
  const editorComparable = normalizeDraftCompareText(input.currentEditorText || '');
  if (editorComparable) {
    return { preview: null, shouldClearStored: false };
  }
  const latestSentComparable = normalizeDraftCompareText(input.latestSentUserMessageText || '');
  if (latestSentComparable && latestSentComparable === storedComparable) {
    return { preview: null, shouldClearStored: true };
  }
  const recentSubmittedComparable = normalizeDraftCompareText(input.recentlySubmittedText || '');
  if (recentSubmittedComparable && recentSubmittedComparable === storedComparable) {
    return { preview: null, shouldClearStored: true };
  }
  const isSamePageUnleft = Boolean(
    input.stored.originSessionId &&
      input.currentPageSessionId &&
      input.stored.originSessionId === input.currentPageSessionId &&
      !input.hasLeftConversation
  );
  if (isSamePageUnleft) {
    return { preview: null, shouldClearStored: false };
  }
  return { preview: input.stored.text, shouldClearStored: false };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

function getSafeStorage(explicit?: StorageLike | null): StorageLike | null {
  if (explicit !== undefined) return explicit;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/**
 * 跨重启 Lexical 草稿保护器：自动脱敏暂存未发送输入，支持按会话读取与一键清理。
 * @author wangrong
 */
export class ComposerDraftStore {
  private readonly storage: StorageLike | null;

  constructor(storage?: StorageLike | null) {
    this.storage = getSafeStorage(storage);
  }

  private readAll(): Record<string, StoredDraftRecord> {
    if (!this.storage) return {};
    try {
      const raw = this.storage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      return parsed as Record<string, StoredDraftRecord>;
    } catch {
      return {};
    }
  }

  private writeAll(map: Record<string, StoredDraftRecord>): void {
    if (!this.storage) return;
    try {
      const entries = Object.entries(map)
        .filter(([, rec]) => rec && typeof rec.text === 'string' && rec.text.trim().length > 0)
        .sort((a, b) => (b[1].updatedAtMs || 0) - (a[1].updatedAtMs || 0))
        .slice(0, MAX_DRAFT_ENTRIES);
      this.storage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch {
      // 存储配额不足或受限时静默忽略
    }
  }

  public saveDraft(
    conversationId: string,
    rawText: string,
    nowMs = Date.now(),
    originSessionId?: string
  ): string | null {
    const cid = conversationId?.trim();
    if (!cid) return null;
    const trimmed = rawText.replace(/\u200b/g, '').trim();
    const map = this.readAll();
    if (!trimmed) {
      if (Object.hasOwn(map, cid)) {
        delete map[cid];
        this.writeAll(map);
      }
      return null;
    }
    const sanitized = redactDraftSecrets(trimmed).slice(0, MAX_DRAFT_CHARS);
    map[cid] = originSessionId
      ? { text: sanitized, updatedAtMs: nowMs, originSessionId }
      : { text: sanitized, updatedAtMs: nowMs };
    this.writeAll(map);
    return sanitized;
  }

  public getDraft(conversationId: string): StoredDraftRecord | null {
    const cid = conversationId?.trim();
    if (!cid) return null;
    const map = this.readAll();
    const rec = map[cid];
    if (!rec || typeof rec.text !== 'string' || !rec.text.trim()) return null;
    return rec;
  }

  public clearDraft(conversationId: string): void {
    const cid = conversationId?.trim();
    if (!cid) return;
    const map = this.readAll();
    if (Object.hasOwn(map, cid)) {
      delete map[cid];
      this.writeAll(map);
    }
  }
}

export interface BranchPillState {
  branch: string;
  isWorktree: boolean;
  dirty?: boolean;
  draftPreview?: string | null;
  isDark: boolean;
}

/** 计算分支/草稿微胶囊的安全屏幕坐标：当原生上下文指示器挂在输入框上沿外侧时优先同行右移或上抬避让。 */
export function computeBranchPillPosition(
  composerRect: { left: number; top: number; right: number; width: number },
  avoidRect?: { left: number; top: number; right: number; bottom: number } | null
): { left: number; top: number } {
  const defaultLeft = Math.round(composerRect.left + 12);
  const defaultTop = Math.max(8, Math.round(composerRect.top - 26));
  if (!avoidRect) return { left: defaultLeft, top: defaultTop };
  const overlapsTopEdge =
    avoidRect.bottom <= composerRect.top + 8 &&
    avoidRect.bottom >= composerRect.top - 36 &&
    avoidRect.right > defaultLeft - 4 &&
    avoidRect.left < defaultLeft + 240;
  if (!overlapsTopEdge) return { left: defaultLeft, top: defaultTop };
  if (avoidRect.right + 160 <= composerRect.right) {
    return { left: Math.round(avoidRect.right + 8), top: defaultTop };
  }
  return { left: defaultLeft, top: Math.max(8, Math.round(avoidRect.top - 24)) };
}

/**
 * 输入框顶部轻量化 Git/Worktree 分支微胶囊 + 未发送草稿一键恢复条（Shadow DOM 隔离，零布局侵入）。
 * @author wangrong
 */
export class ComposerBranchPillController {
  private host: HTMLElement | null = null;
  private shadow: ShadowRoot | null = null;
  private state: BranchPillState = { branch: '', isWorktree: false, isDark: true };
  private copiedTimer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(
    private readonly callbacks: {
      onCopyBranch?: (branch: string) => void;
      onRestoreDraft?: () => void;
      onDismissDraft?: () => void;
    } = {}
  ) {}

  public update(
    next: Partial<BranchPillState>,
    anchorComposer?: HTMLElement | null,
    avoidRect?: { left: number; top: number; right: number; bottom: number } | null
  ): void {
    if (this.disposed) return;
    this.state = { ...this.state, ...next };
    const hasBranch = Boolean(this.state.branch.trim());
    const hasDraft = Boolean(this.state.draftPreview?.trim());
    if (!hasBranch && !hasDraft) {
      this.host?.remove();
      this.host = null;
      this.shadow = null;
      return;
    }
    if (typeof document === 'undefined' || !document.body) return;
    if (!this.host) {
      const el = document.createElement('div');
      el.id = BRANCH_PILL_HOST_ID;
      el.style.cssText = 'position:fixed;z-index:18;pointer-events:none;display:flex;gap:6px;align-items:center;';
      this.shadow = el.attachShadow({ mode: 'open' });
      document.body.appendChild(el);
      this.host = el;
    }
    this.render();
    if (anchorComposer) {
      const rect = anchorComposer.getBoundingClientRect();
      if (rect.width > 120 && rect.top > 28) {
        const pos = computeBranchPillPosition(
          { left: rect.left, top: rect.top, right: rect.right, width: rect.width },
          avoidRect
        );
        this.host.style.left = `${pos.left}px`;
        this.host.style.top = `${pos.top}px`;
        this.host.style.display = 'flex';
      } else {
        this.host.style.display = 'none';
      }
    }
  }

  private render(): void {
    if (!this.shadow) return;
    const { branch, isWorktree, dirty, draftPreview, isDark } = this.state;
    const bg = isDark ? 'rgba(18, 22, 30, 0.90)' : 'rgba(255, 255, 255, 0.92)';
    const border = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.12)';
    const fg = isDark ? '#d4dae6' : '#334155';
    const accent = isDark ? '#5eead4' : '#0f766e';
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const branchBtn = branch.trim()
      ? `<button type="button" class="pill branch-btn" title="${esc(isWorktree ? `Git Worktree: ${branch}` : `Git: ${branch}`)}">⎇ <span>${esc(branch)}</span>${isWorktree ? '<em class="wt">WT</em>' : ''}${dirty ? '<i class="dot"></i>' : ''}</button>`
      : '';
    const draftBar = draftPreview?.trim()
      ? `<span class="pill draft-bar"><span class="draft-txt" title="${esc(draftPreview)}">✎ 草稿可恢复</span><button type="button" class="act restore-btn">恢复</button><button type="button" class="act dismiss-btn" aria-label="丢弃草稿">×</button></span>`
      : '';

    this.shadow.innerHTML = `
      <style>
        .wrap { display: inline-flex; align-items: center; gap: 6px; font: 500 11px/1.2 system-ui, -apple-system, sans-serif; }
        .pill { pointer-events: auto; display: inline-flex; align-items: center; gap: 4px; height: 21px; padding: 0 8px; border-radius: 999px; border: 1px solid ${border}; background: ${bg}; color: ${fg}; box-shadow: 0 2px 8px rgba(0,0,0,0.16); cursor: pointer; }
        .pill:hover { border-color: ${accent}; color: ${accent}; }
        .wt { font-style: normal; font-size: 9.5px; font-weight: 700; color: ${accent}; padding: 0 3px; border-radius: 4px; border: 1px solid currentColor; }
        .dot { width: 5px; height: 5px; border-radius: 50%; background: #f59e0b; display: inline-block; }
        .draft-bar { cursor: default; gap: 5px; }
        .act { border: 0; background: transparent; color: ${accent}; font-weight: 600; font-size: 11px; cursor: pointer; padding: 0 3px; }
        .act.dismiss-btn { color: ${fg}; opacity: 0.72; }
      </style>
      <div class="wrap">${branchBtn}${draftBar}</div>
    `;

    const bBtn = this.shadow.querySelector<HTMLButtonElement>('.branch-btn');
    bBtn?.addEventListener('click', () => {
      this.callbacks.onCopyBranch?.(branch);
      const span = bBtn.querySelector('span');
      if (span) {
        const orig = span.textContent || branch;
        span.textContent = 'Copied';
        if (this.copiedTimer !== null) clearTimeout(this.copiedTimer);
        this.copiedTimer = setTimeout(() => {
          this.copiedTimer = null;
          if (!this.disposed && span.isConnected) span.textContent = orig;
        }, 1200);
      }
    });
    this.shadow.querySelector('.restore-btn')?.addEventListener('click', () => this.callbacks.onRestoreDraft?.());
    this.shadow.querySelector('.dismiss-btn')?.addEventListener('click', () => this.callbacks.onDismissDraft?.());
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.copiedTimer !== null) {
      clearTimeout(this.copiedTimer);
      this.copiedTimer = null;
    }
    this.host?.remove();
    this.host = null;
    this.shadow = null;
  }
}
