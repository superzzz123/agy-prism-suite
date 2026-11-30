import type { PrismAccentPreset, PrismMotionLevel, PrismThemeMode, PromptQueueItem, QuoteChipItem } from '../shared/types.js';
import { cdpT, getCdpLocale } from '../i18n/cdp-i18n.js';
import { resolveLayer2SurfacePalette } from './prism-fx.js';
import { ImeCompositionGuard } from './ux-polish.js';
import { opaqueColor, resolveHostDark } from './l2-utils.js';
import {
  clearLexicalEditorSync,
  computeComposerDockPosition,
  hasStructuredComposerContent,
  isComposerTextMatched,
  isLexicalEditorElement,
  normalizeComparableComposerText,
  readComposer,
  visibleMascotRects,
  writeLexicalEditorText,
  type ComposerDockPositionInput
} from './composer-utils.js';

export {
  clearLexicalEditorSync,
  computeComposerDockPosition,
  hasStructuredComposerContent,
  isComposerTextMatched,
  isLexicalEditorElement,
  normalizeComparableComposerText,
  writeLexicalEditorText,
  type ComposerDockPositionInput
};

export const DRAFT_STORAGE_KEY = 'agy_prism_l2_draft_vault_v1';
export const QUEUE_STORAGE_KEY = 'agy_prism_l2_prompt_queue_v1';
export const DRAFT_LRU_MAX = 20;
export const DRAFT_DEBOUNCE_MS = 500;
export const QUEUE_IDLE_DEBOUNCE_MS = 250;
export const DRAFT_QUEUE_HOST_ID = 'agy-prism-l2-draft-queue';
export const COMPOSER_DOCK_HOST_ID = 'agy-prism-l2-composer-dock';

/** 不依赖宿主或网络；未闭合的私钥、引号也按敏感内容处理，防止防抖保存半截凭据。 */
export function redactDraftSecrets(text: string): { text: string; redacted: boolean } {
  const masked = '[REDACTED]';
  const safe = text
    .replace(/-----BEGIN (?:[A-Z0-9]+[ -])*PRIVATE KEY-----[\s\S]*?(?:-----END (?:[A-Z0-9]+[ -])*PRIVATE KEY-----|$)/gi, masked)
    .replace(/\b(Bearer|Basic)(\s+)[A-Za-z0-9._~+/=-]+/gi, `$1$2${masked}`)
    .replace(/\b(?:sk-[A-Za-z0-9_-]+|ghp_[A-Za-z0-9_]+|github_pat_[A-Za-z0-9_]+|AKIA[A-Z0-9]+|AIza[A-Za-z0-9_-]+|xox[a-z0-9]*-[A-Za-z0-9_-]+|glpat-[A-Za-z0-9_-]+)/gi, masked)
    .replace(/\b(?:eyJ|ew)[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*(?=$|[^A-Za-z0-9_-])/g, masked)
    .replace(/((?:\b[a-z][a-z0-9+.-]*:)?\/\/[^/\s:@"'<>]+:)[^/\s"'<>]*@/gi, `$1${masked}@`)
    .replace(/((?:["'`])?(?:[\w.-]*[_-])?(?:password|passwd|secret|api[_-]?key|token|private[_-]?key)(?:[_-][\w.-]+)?["'`]?\s*[:=]\s*)(\[REDACTED\]|"(?:\\[\s\S]|[^"\\])*(?:"|$)|'(?:\\[\s\S]|[^'\\])*(?:'|$)|`(?:\\[\s\S]|[^`\\])*(?:`|$)|[^\r\n,;&}\]]+)/gi,
      (_match, prefix: string, value: string) => {
        const quote = /^["'`]/.test(value) ? value[0] : '';
        return `${prefix}${quote}${masked}${quote}`;
      });
  return { text: safe, redacted: safe !== text };
}

/** 可使用浏览器存储或测试中的内存实现。 */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface DraftEntry {
  conversationId: string;
  text: string;
  updatedAtMs: number;
  redacted: boolean;
  lastSentAtMs?: number;
}

export interface DraftRecoveryState extends DraftEntry {
  reason: 'input' | 'hydrate' | 'switch' | 'mutation';
  detectedAtMs: number;
}

export interface DraftQueueStoreOptions {
  storage?: StorageLike | null;
  conversationId?: string;
  draftVaultEnabled?: boolean;
  promptQueueEnabled?: boolean;
  promptQueueAutoSend?: boolean;
  now?: () => number;
  setTimeout?: (callback: () => void, delayMs: number) => unknown;
  clearTimeout?: (timer: unknown) => void;
  onChange?: () => void;
}

/** 回调同步交接任务；返回 false 表示宿主拒绝接收，此时恢复队首，等待下一次空闲通知。 */
export interface DraftQueueRunCallbacks {
  canDispatch?: () => boolean;
  onStage?: (item: PromptQueueItem) => boolean | void;
  onAutoSend?: (item: PromptQueueItem) => boolean | void;
}

/** 可注入宿主编辑器适配器；setComposerValue 同时接收引用，不应异步确认写入结果。 */
export interface DraftQueueCallbacks extends Omit<DraftQueueRunCallbacks, 'onStage'> {
  getConversationId?: () => string;
  getComposerEl?: () => HTMLElement | null;
  getComposerValue?: () => string;
  setComposerValue?: (text: string, quoteChips?: QuoteChipItem[]) => boolean | void;
  getQuoteChips?: () => QuoteChipItem[];
  /** 回填成功后的通知，实际写入由 setComposerValue 或原生编辑器通道完成。 */
  onStage?: (item: PromptQueueItem) => void;
  onQueueChange?: (items: PromptQueueItem[]) => void;
  onRecovery?: (state: DraftRecoveryState | null) => void;
  onShowToast?: (message: string) => void;
}

export interface DraftQueueOptions extends DraftQueueStoreOptions {
  document?: Document;
  resolveBg?: () => string;
  isDark?: boolean | (() => boolean);
  getThemeMode?: () => PrismThemeMode;
  accentPreset?: PrismAccentPreset;
  getAccentPreset?: () => PrismAccentPreset | undefined;
  themeMode?: PrismThemeMode;
  motionLevel?: PrismMotionLevel;
}

function defaultStorage(): StorageLike | null {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function finiteTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function copyItem(item: PromptQueueItem): PromptQueueItem {
  return { ...item, quoteChips: item.quoteChips?.map((chip) => ({ ...chip })) };
}

function cleanChips(value: unknown): QuoteChipItem[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const kinds: QuoteChipItem['kind'][] = ['selection', 'file_lines', 'file_path', 'session_summary', 'stack_trace'];
  const chips: QuoteChipItem[] = [];
  for (const raw of value) {
    const chip = asRecord(raw);
    if (!chip || typeof chip.id !== 'string' || typeof chip.label !== 'string' || typeof chip.content !== 'string'
      || !kinds.includes(chip.kind as QuoteChipItem['kind']) || !finiteTime(chip.createdAtMs)) continue;
    chips.push({
      id: redactDraftSecrets(chip.id).text, kind: chip.kind as QuoteChipItem['kind'],
      label: redactDraftSecrets(chip.label).text, content: redactDraftSecrets(chip.content).text,
      sourcePath: typeof chip.sourcePath === 'string' ? redactDraftSecrets(chip.sourcePath).text : undefined,
      conversationId: typeof chip.conversationId === 'string' ? redactDraftSecrets(chip.conversationId).text : undefined,
      startLine: finiteTime(chip.startLine) ? chip.startLine : undefined,
      endLine: finiteTime(chip.endLine) ? chip.endLine : undefined,
      estTokens: finiteTime(chip.estTokens) ? chip.estTokens : 0, createdAtMs: chip.createdAtMs,
    });
  }
  return chips.length ? chips : undefined;
}

/** 草稿与队列的纯状态机；计时器只在输入变动或空闲边沿启动。@author wangrong */
export class DraftQueueStore {
  private opts: DraftQueueStoreOptions;
  private storage: StorageLike | null;
  private conversationId: string;
  private drafts = new Map<string, DraftEntry>();
  private recoveries = new Map<string, DraftRecoveryState>();
  private lastSentAtMs = new Map<string, number>();
  private sentEchoes = new Map<string, string>();
  private queue: PromptQueueItem[] = [];
  private saveTimer: unknown = null;
  private idleTimer: unknown = null;
  private dirtyDrafts = false;
  private disposed = false;
  private idle = false;
  private idleConsumed = false;
  private dispatching = false;
  private serial = 0;
  private runCallbacks: DraftQueueRunCallbacks = {};

  constructor(opts: DraftQueueStoreOptions = {}) {
    this.opts = { ...opts };
    this.storage = opts.storage === undefined ? defaultStorage() : opts.storage;
    this.conversationId = opts.conversationId ?? '';
    this.load();
  }

  private now(value?: number): number {
    const time = value ?? this.opts.now?.() ?? Date.now();
    return finiteTime(time) ? time : Date.now();
  }

  private startTimer(callback: () => void, delay: number): unknown {
    return (this.opts.setTimeout ?? ((fn, ms) => globalThis.setTimeout(fn, ms)))(callback, delay);
  }

  private stopTimer(kind: 'saveTimer' | 'idleTimer'): void {
    const timer = this[kind];
    this[kind] = null;
    if (timer !== null) {
      (this.opts.clearTimeout ?? ((id) => globalThis.clearTimeout(id as ReturnType<typeof setTimeout>)))(timer);
    }
  }

  private changed(): void {
    if (this.disposed) return;
    try { this.opts.onChange?.(); } catch { console.warn('[DraftQueue] Change callback failed.'); }
  }

  private read(key: string): unknown {
    try {
      const value = this.storage?.getItem(key);
      return value ? JSON.parse(value) as unknown : null;
    } catch { return null; }
  }

  private write(key: string, value: unknown): void {
    try {
      // 最终写入边界再次处理所有字符串，引用标题、路径、标识也不能绕过脱敏。
      this.storage?.setItem(key, JSON.stringify(value, (_key, entry: unknown) =>
        typeof entry === 'string' ? redactDraftSecrets(entry).text : entry));
    } catch {
      // 存储被禁用或配额耗尽时继续保留内存热备，不让异常影响宿主编辑器。
    }
  }

  private load(): void {
    const draftData = this.read(DRAFT_STORAGE_KEY);
    const envelope = asRecord(draftData);
    if (Array.isArray(envelope?.lastSentAtMs)) {
      for (const raw of envelope.lastSentAtMs) {
        if (Array.isArray(raw) && typeof raw[0] === 'string' && finiteTime(raw[1])) this.lastSentAtMs.set(raw[0], raw[1]);
      }
    }
    const entries = Array.isArray(draftData) ? draftData : envelope?.drafts;
    if (Array.isArray(entries)) {
      for (const raw of entries) {
        const entry = asRecord(raw);
        if (!entry || typeof entry.conversationId !== 'string' || typeof entry.text !== 'string' || !finiteTime(entry.updatedAtMs)) continue;
        const safe = redactDraftSecrets(entry.text);
        const sentAt = this.lastSentAtMs.get(entry.conversationId);
        if (!safe.text.trim() || (sentAt !== undefined && entry.updatedAtMs <= sentAt)) continue;
        const previous = this.drafts.get(entry.conversationId);
        if (previous && previous.updatedAtMs >= entry.updatedAtMs) continue;
        this.drafts.set(entry.conversationId, {
          conversationId: entry.conversationId, text: safe.text, updatedAtMs: entry.updatedAtMs,
          redacted: safe.redacted || entry.redacted === true, lastSentAtMs: sentAt,
        });
      }
    }
    const queueData = this.read(QUEUE_STORAGE_KEY);
    const items = Array.isArray(queueData) ? queueData : asRecord(queueData)?.items;
    const ids = new Set<string>();
    const stagedConversations = new Set<string>();
    if (Array.isArray(items)) {
      for (const raw of items) {
        const item = asRecord(raw);
        if (!item || typeof item.id !== 'string' || ids.has(item.id) || typeof item.conversationId !== 'string'
          || typeof item.text !== 'string' || !finiteTime(item.createdAtMs) || !finiteTime(item.updatedAtMs)
          || (item.status !== 'queued' && item.status !== 'staged')) continue;
        const text = redactDraftSecrets(item.text).text;
        const quoteChips = cleanChips(item.quoteChips);
        if (!text.trim() && !quoteChips?.length) continue;
        const staged = item.status === 'staged' && !stagedConversations.has(item.conversationId);
        if (staged) stagedConversations.add(item.conversationId);
        ids.add(item.id);
        this.queue.push({
          id: item.id, conversationId: item.conversationId, text, quoteChips,
          status: staged ? 'staged' : 'queued', createdAtMs: item.createdAtMs, updatedAtMs: item.updatedAtMs,
        });
      }
    }
    // 读入的旧数据也要重新规范化落盘，不能让历史明文或未知字段留在保险箱中。
    if (draftData !== null) this.persistDrafts();
    if (queueData !== null) this.persistQueue();
  }

  private trimDrafts(): void {
    const ordered = [...this.drafts.values()].sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    for (const entry of ordered.slice(DRAFT_LRU_MAX)) {
      this.drafts.delete(entry.conversationId);
      this.recoveries.delete(entry.conversationId);
    }
    const sent = [...this.lastSentAtMs].sort((a, b) => b[1] - a[1]);
    this.lastSentAtMs = new Map(sent.slice(0, DRAFT_LRU_MAX));
  }

  private persistDrafts(): void {
    this.trimDrafts();
    this.write(DRAFT_STORAGE_KEY, { version: 1, drafts: this.listSavedDrafts(), lastSentAtMs: [...this.lastSentAtMs] });
    this.dirtyDrafts = false;
  }

  private persistQueue(): void { this.write(QUEUE_STORAGE_KEY, this.queue); }

  setConversation(conversationId: string): void {
    if (this.disposed || this.conversationId === conversationId) return;
    this.flushDraftSave();
    this.stopTimer('idleTimer');
    this.conversationId = conversationId;
    // 运行态属于会话，切换后必须收到该会话自己的空闲通知。
    this.idle = false;
    this.idleConsumed = false;
    this.changed();
  }

  getConversationId(): string { return this.conversationId; }

  recordInput(conversationId: string, text: string, opts: { isComposing?: boolean; nowMs?: number } = {}): boolean {
    if (this.disposed || this.opts.draftVaultEnabled === false || opts.isComposing) return false;
    const safe = redactDraftSecrets(text);
    if (this.sentEchoes.get(conversationId) === safe.text && safe.text.trim()) return false;
    this.sentEchoes.delete(conversationId);
    this.recoveries.delete(conversationId);
    if (safe.text.trim()) {
      const sentAt = this.lastSentAtMs.get(conversationId);
      const previous = this.drafts.get(conversationId);
      this.drafts.set(conversationId, {
        conversationId, text: safe.text, redacted: safe.redacted || (previous?.text === safe.text && previous.redacted),
        updatedAtMs: Math.max(this.now(opts.nowMs), sentAt === undefined ? 0 : sentAt + 1), lastSentAtMs: sentAt,
      });
    } else {
      // 此接口表示已确认的输入变化；异常归零应先交给 observeComposerValue 判断。
      this.drafts.delete(conversationId);
    }
    this.trimDrafts();
    this.dirtyDrafts = true;
    this.stopTimer('saveTimer');
    this.saveTimer = this.startTimer(() => {
      this.saveTimer = null;
      if (!this.disposed) this.flushDraftSave();
    }, DRAFT_DEBOUNCE_MS);
    this.changed();
    return true;
  }

  flushDraftSave(): void {
    this.stopTimer('saveTimer');
    if (this.dirtyDrafts) this.persistDrafts();
  }

  markIntentionalSend(conversationId = this.conversationId, nowMs?: number): void {
    if (this.disposed) return;
    const previous = this.drafts.get(conversationId);
    if (previous) this.sentEchoes.set(conversationId, previous.text);
    this.lastSentAtMs.set(conversationId, Math.max(this.now(nowMs), previous?.updatedAtMs ?? 0));
    this.drafts.delete(conversationId);
    this.recoveries.delete(conversationId);
    this.dirtyDrafts = true;
    this.flushDraftSave();
    this.changed();
  }

  observeComposerValue(conversationId: string, currentValue: string, opts: {
    isComposing?: boolean; nowMs?: number; reason?: 'input' | 'hydrate' | 'switch' | 'mutation'; hasContent?: boolean;
  } = {}): DraftRecoveryState | null {
    if (this.disposed || this.opts.draftVaultEnabled === false || opts.isComposing) return null;
    if (currentValue.trim() || opts.hasContent) {
      if (this.recoveries.delete(conversationId)) this.changed();
      return null;
    }
    this.sentEchoes.delete(conversationId);
    const entry = this.drafts.get(conversationId);
    const sentAt = this.lastSentAtMs.get(conversationId);
    if (!entry || (sentAt !== undefined && entry.updatedAtMs <= sentAt)) return null;
    let pending = this.recoveries.get(conversationId);
    if (!pending || pending.updatedAtMs !== entry.updatedAtMs || pending.text !== entry.text) {
      pending = { ...entry, reason: opts.reason ?? 'mutation', detectedAtMs: this.now(opts.nowMs) };
      this.recoveries.set(conversationId, pending);
      this.changed();
    }
    return { ...pending };
  }

  getPendingRecovery(conversationId = this.conversationId): DraftRecoveryState | null {
    if (this.opts.draftVaultEnabled === false) return null;
    const entry = this.recoveries.get(conversationId);
    return entry ? { ...entry } : null;
  }

  restoreDraft(conversationId = this.conversationId): string | null {
    if (this.disposed || this.opts.draftVaultEnabled === false) return null;
    const entry = this.drafts.get(conversationId);
    if (!entry) return null;
    this.recoveries.delete(conversationId);
    this.sentEchoes.delete(conversationId);
    this.changed();
    return entry.text;
  }

  dismissDraft(conversationId = this.conversationId): void {
    if (this.disposed) return;
    this.drafts.delete(conversationId);
    this.recoveries.delete(conversationId);
    this.sentEchoes.delete(conversationId);
    this.dirtyDrafts = true;
    this.flushDraftSave();
    this.changed();
  }

  getSavedDraft(conversationId: string): DraftEntry | null {
    const entry = this.drafts.get(conversationId);
    return entry ? { ...entry } : null;
  }

  listSavedDrafts(): DraftEntry[] {
    return [...this.drafts.values()].sort((a, b) => b.updatedAtMs - a.updatedAtMs).map((entry) => ({ ...entry }));
  }

  enqueue(text: string, opts: { conversationId?: string; quoteChips?: QuoteChipItem[]; nowMs?: number } = {}): PromptQueueItem | null {
    if (this.disposed || this.opts.promptQueueEnabled === false) return null;
    const safe = redactDraftSecrets(text).text;
    const quoteChips = cleanChips(opts.quoteChips);
    if (!safe.trim() && !quoteChips?.length) return null;
    const now = this.now(opts.nowMs);
    let id: string;
    do { id = `dq-${now.toString(36)}-${(++this.serial).toString(36)}`; } while (this.queue.some((item) => item.id === id));
    const item: PromptQueueItem = {
      id, conversationId: opts.conversationId ?? this.conversationId, text: safe, quoteChips,
      status: 'queued', createdAtMs: now, updatedAtMs: now,
    };
    this.queue.push(item);
    this.persistQueue();
    this.changed();
    this.scheduleIdle();
    return copyItem(item);
  }

  getQueue(conversationId = this.conversationId): PromptQueueItem[] {
    return this.queue.filter((item) => item.conversationId === conversationId).map(copyItem);
  }

  moveItem(id: string, dir: 'up' | 'down'): boolean {
    if (this.disposed) return false;
    const item = this.queue.find((entry) => entry.id === id);
    if (!item || item.status !== 'queued') return false;
    const siblings = this.queue.filter((entry) => entry.conversationId === item.conversationId && entry.status === 'queued');
    const neighbor = siblings[siblings.indexOf(item) + (dir === 'up' ? -1 : 1)];
    if (!neighbor) return false;
    const from = this.queue.indexOf(item);
    const to = this.queue.indexOf(neighbor);
    [this.queue[from], this.queue[to]] = [this.queue[to], this.queue[from]];
    item.updatedAtMs = this.now();
    this.persistQueue();
    this.changed();
    return true;
  }

  removeItem(id: string): boolean {
    if (this.disposed) return false;
    const index = this.queue.findIndex((item) => item.id === id);
    if (index === -1) return false;
    this.queue.splice(index, 1);
    this.persistQueue();
    this.changed();
    return true;
  }

  editItem(id: string, text: string, nowMs?: number): boolean {
    if (this.disposed) return false;
    const item = this.queue.find((entry) => entry.id === id);
    const safe = redactDraftSecrets(text).text;
    if (!item || (!safe.trim() && !item.quoteChips?.length)) return false;
    item.text = safe;
    item.updatedAtMs = this.now(nowMs);
    this.persistQueue();
    this.changed();
    return true;
  }

  confirmStagedSent(id?: string): void {
    if (this.disposed) return;
    const item = this.queue.find((entry) => entry.status === 'staged'
      && (id === undefined ? entry.conversationId === this.conversationId : entry.id === id));
    if (!item) return;
    item.status = 'sent';
    item.updatedAtMs = this.now();
    this.queue.splice(this.queue.indexOf(item), 1);
    this.persistQueue();
    this.changed();
  }

  onRunStateChanged(isIdle: boolean, callbacks?: DraftQueueRunCallbacks): void {
    if (this.disposed) return;
    if (callbacks) this.runCallbacks = callbacks;
    this.idle = isIdle;
    if (!isIdle || this.opts.promptQueueEnabled === false) {
      this.stopTimer('idleTimer');
      if (!isIdle) this.idleConsumed = false;
      return;
    }
    // 新的空闲通知可开启下一轮；交接回调内的重入不能再次派发。
    if (!this.dispatching && this.idleTimer === null) this.idleConsumed = false;
    this.scheduleIdle();
  }

  private scheduleIdle(): void {
    if (this.disposed || !this.idle || this.idleConsumed || this.dispatching || this.opts.promptQueueEnabled === false || this.idleTimer !== null) return;
    const items = this.getQueue();
    if (!items.length || items.some((item) => item.status === 'staged')) return;
    const conversationId = this.conversationId;
    this.idleTimer = this.startTimer(() => {
      this.idleTimer = null;
      if (!this.disposed && this.conversationId === conversationId) this.dispatchNext();
    }, QUEUE_IDLE_DEBOUNCE_MS);
  }

  private dispatchNext(): void {
    if (!this.idle || this.idleConsumed || this.dispatching || this.opts.promptQueueEnabled === false) return;
    const items = this.queue.filter((item) => item.conversationId === this.conversationId);
    if (items.some((item) => item.status === 'staged')) return;
    const item = items.find((entry) => entry.status === 'queued');
    const auto = this.opts.promptQueueAutoSend === true;
    const callback = auto ? this.runCallbacks.onAutoSend : this.runCallbacks.onStage;
    if (!item || !callback) return;
    try { if (this.runCallbacks.canDispatch?.() === false) return; } catch { return; }
    const index = this.queue.indexOf(item);
    const updatedAtMs = item.updatedAtMs;
    this.dispatching = true;
    this.idleConsumed = true;
    item.status = auto ? 'sent' : 'staged';
    item.updatedAtMs = this.now();
    if (auto) this.queue.splice(index, 1);
    this.persistQueue();
    let accepted = false;
    try { accepted = callback(copyItem(item)) !== false; } catch { console.warn('[DraftQueue] Queue handoff failed.'); }
    this.dispatching = false;
    if (!accepted && !this.disposed) {
      item.status = 'queued';
      item.updatedAtMs = updatedAtMs;
      if (auto) this.queue.splice(Math.min(index, this.queue.length), 0, item);
      this.idleConsumed = false;
      this.persistQueue();
    }
    // 每轮最多交接一项；后续工作等待新的空闲通知，不递归排空队列。
    this.changed();
  }

  updateOptions(opts: Partial<DraftQueueStoreOptions>): void {
    if (this.disposed) return;
    this.flushDraftSave();
    this.stopTimer('idleTimer');
    this.opts = { ...this.opts, ...opts };
    if ('storage' in opts) {
      this.storage = opts.storage === undefined ? defaultStorage() : opts.storage;
      this.persistDrafts();
      this.persistQueue();
    }
    if (opts.conversationId !== undefined) this.setConversation(opts.conversationId);
    if (this.opts.draftVaultEnabled === false) this.recoveries.clear();
    this.changed();
    this.scheduleIdle();
  }

  dispose(): void {
    if (this.disposed) return;
    this.flushDraftSave();
    this.stopTimer('idleTimer');
    this.disposed = true;
    this.runCallbacks = {};
    this.opts.onChange = undefined;
    this.recoveries.clear();
    this.sentEchoes.clear();
  }
}

const EDITOR_SELECTOR = 'textarea, input[type="text"], input:not([type]), [data-lexical-editor="true"][contenteditable="true"], [contenteditable="true"][role="textbox"], [contenteditable="true"][role="combobox"], [contenteditable="true"]';
const COMPOSER_SELECTOR = '[data-testid="agent-input-box"], .surface-composer-card, .surface-composer';
const EXCLUDED_SELECTOR = '[data-testid="side-question-panel"], [data-side-panel-focus-scope="true"], [data-testid="subagent-tab-conversation"], [id^="agy-prism-"]';
const ICON_PATHS = {
  queue: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  chevron: 'm8 10 4 4 4-4', up: 'm7 14 5-5 5 5', down: 'm7 10 5 5 5-5',
  edit: 'm14 5 5 5M4 20l4-1L20 7a2 2 0 0 0-4-4L4 15v5',
  remove: 'm6 6 12 12M6 18 18 6', restore: 'M4 9h10a6 6 0 0 1 0 12M4 9l5-5M4 9l5 5',
} as const;

function queueCss(opts: DraftQueueOptions, doc: Document): string {
  const mode = opts.getThemeMode?.() ?? opts.themeMode ?? 'host';
  const hostDark = resolveHostDark(opts.isDark, doc);
  const pal = resolveLayer2SurfacePalette(mode, hostDark, opts.getAccentPreset?.() ?? opts.accentPreset);
  const dark = pal.isDark;
  const bg = opaqueColor(opts.resolveBg?.(), pal.panelBg);
  return `
    :host{all:initial;display:block;min-width:0;pointer-events:none;color-scheme:${dark ? 'dark' : 'light'};
      --bg:${bg};--raised:${pal.surfaceRaised};--selected:${pal.surfaceSelected};--well:${pal.surfaceWell};--border:${pal.border};--border-strong:${pal.borderStrong};--shadow:${pal.shadow};--text:${pal.text};--muted:${pal.muted};--accent:${pal.accent};--accent-fg:${pal.accentFg};--accent-soft:${pal.accentSoft};--ok:${pal.ok};--warn:${pal.warn};--danger:${pal.danger};font:12px/1.5 system-ui,-apple-system,"PingFang SC",sans-serif;color:var(--text);font-variant-numeric:tabular-nums}
    :host([hidden]),[hidden]{display:none!important}*{box-sizing:border-box}.stack{display:flex;flex-direction:column;gap:6px}
    .panel{pointer-events:auto;background:var(--bg);border:1px solid var(--border-strong);box-shadow:var(--shadow);border-radius:12px;min-width:0;overflow:hidden}
    .recovery,header{display:flex;align-items:center;gap:8px;padding:8px 10px;flex-wrap:wrap}.grow{flex:1;min-width:90px}.title{font-size:13px;font-weight:600}
    .hint{font-size:11px;color:var(--muted)}.preview{margin:4px 0 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted)}
    button,textarea{font:inherit;color:inherit}button{border:1px solid var(--border);border-radius:6px;background:var(--raised);cursor:pointer;min-height:28px;padding:3px 8px;display:inline-flex;align-items:center;justify-content:center;gap:5px;
      transition:transform 120ms cubic-bezier(0.2, 0, 0, 1),opacity 120ms cubic-bezier(0.2, 0, 0, 1)}
    button:hover{color:var(--accent)}button:active{transform:translateY(1px)}button:disabled{opacity:.45;cursor:default;transform:none}
    button:focus-visible,textarea:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.primary,.primary:hover{background:var(--accent);color:var(--accent-fg);border-color:transparent;font-weight:500;border-radius:8px}
    .toggle{border:0;padding:0;justify-content:flex-start;flex:1;min-width:110px;font-size:13px;font-weight:600}.toggle svg:last-child{transition:transform 120ms cubic-bezier(0.2, 0, 0, 1)}
    .toggle[aria-expanded=true] svg:last-child{transform:rotate(180deg)}svg{height:14px;width:14px;flex-shrink:0}.icon{padding:3px 5px;min-width:28px}
    ol{list-style:none;margin:0;padding:0 8px 8px;display:flex;flex-direction:column;gap:6px;max-height:var(--dq-list-height,300px);overflow:auto;overscroll-behavior:contain}
    li{border:1px solid var(--border);border-radius:8px;background:var(--raised);padding:8px;min-width:0}.item-head,.actions{display:flex;align-items:center;gap:5px;flex-wrap:wrap}.item-head .hint{flex:1}
    .seq-pill{border-radius:999px;background:var(--well);border:1px solid var(--border);padding:1px 7px;font-size:11px}kbd{background:var(--well);border:1px solid var(--border);border-bottom-width:2px;border-radius:5px;padding:1px 5px;font:11px/1.3 ui-monospace,SFMono-Regular,Consolas,monospace}
    .item-text{margin:7px 0;white-space:pre-wrap;overflow-wrap:anywhere;max-height:90px;overflow:auto}.quote-count{font-size:11px;color:var(--muted)}
    textarea{display:block;resize:vertical;width:100%;min-height:80px;max-height:220px;border:1px solid var(--border);border-radius:6px;padding:7px;margin:7px 0;background:var(--bg)}
    [data-action="remove"]:hover{color:var(--danger)}button:hover{background:var(--selected)}.primary:hover{background:var(--accent)}
    .actions{justify-content:flex-end}.status{font-size:11px;color:var(--ok)}.count{font-size:11px;font-weight:500}.footer{padding:0 10px 8px;font-size:11px;color:var(--muted)}
    @media(max-width:420px){.shortcut{display:none}.recovery{gap:6px}.recovery .grow{flex-basis:100%}}
    @media(prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important}}
    ${opts.motionLevel === 'off' ? '*,*::before,*::after{transition:none!important;animation:none!important}' : ''}`;
}

/** 独立停靠层只读取宿主几何信息，不改写宿主任何祖先的布局。@author wangrong */
export class DraftQueueController {
  private opts: DraftQueueOptions;
  private readonly doc: Document | null;
  private readonly store: DraftQueueStore;
  private callbacks: DraftQueueCallbacks | null = null;
  private readonly ime = new ImeCompositionGuard();
  private readonly editIme = new ImeCompositionGuard();
  private cleanups: Array<() => void> = [];
  private editorCleanups: Array<() => void> = [];
  private host: HTMLElement | null = null;
  private dock: HTMLElement | null = null;
  private shadow: ShadowRoot | null = null;
  private style: HTMLStyleElement | null = null;
  private content: HTMLElement | null = null;
  private editor: HTMLElement | null = null;
  private anchor: HTMLElement | null = null;
  private mutationObserver: MutationObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private syncTimer: unknown = null;
  private syncTimerCancel: (() => void) | null = null;
  private disposed = false;
  private writing = false;
  private idle = false;
  private expanded = false;
  private editingId: string | null = null;
  private editValue = '';
  private renderKey = '';
  private queueNoticeKey = '';
  private recoveryNoticeKey = '';
  private sendIntent: { conversationId: string; text: string; atMs: number } | null = null;
  private compositionInput: { conversationId: string; editor: HTMLElement } | null = null;

  constructor(opts: DraftQueueOptions = {}) {
    this.opts = { ...opts };
    this.doc = opts.document ?? (typeof document === 'undefined' ? null : document);
    let storage = opts.storage;
    if (storage === undefined && this.doc?.defaultView) {
      try { storage = this.doc.defaultView.localStorage; } catch { storage = null; }
    }
    this.store = new DraftQueueStore({ ...opts, storage, onChange: () => this.onStoreChange() });
  }

  attach(callbacks: DraftQueueCallbacks): void {
    if (this.disposed) return;
    const attached = this.callbacks !== null;
    this.callbacks = callbacks;
    if (!this.doc) return;
    if (!attached) {
      this.listen(this.doc, 'scroll', () => { if (this.host && !this.host.hidden) this.positionDock(); }, { capture: true, passive: true });
      this.listen(this.doc, 'click', (event) => this.captureSendClick(event), true);
      this.listen(this.doc, 'keydown', (event) => this.onDocumentKey(event as KeyboardEvent), true);
      this.listen(this.doc, 'submit', (event) => {
        if ((event.target as Element | null)?.contains(this.editor)) this.noteSendIntent();
      }, true);
      this.listen(this.doc, 'visibilitychange', () => {
        if (this.doc?.visibilityState === 'hidden') this.store.flushDraftSave();
        else this.syncComposer('hydrate');
      });
      const win = this.doc.defaultView;
      if (win) {
        this.listen(win, 'resize', () => this.positionDock());
        this.listen(win, 'pagehide', () => this.store.flushDraftSave());
        if (win.visualViewport) {
          this.listen(win.visualViewport, 'resize', () => this.positionDock());
          this.listen(win.visualViewport, 'scroll', () => this.positionDock());
        }
        const scheme = win.matchMedia?.('(prefers-color-scheme: dark)');
        if (scheme) this.listen(scheme, 'change', () => this.render());
        const mutationCtor = (win as unknown as { MutationObserver?: typeof MutationObserver }).MutationObserver;
        const resizeCtor = (win as unknown as { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;
        if (mutationCtor) {
          this.mutationObserver = new mutationCtor((records) => {
            if (this.host && !this.host.hidden && records.some((record) => (record.target as Element).id === 'agy-prism-l2-mascot-host')) this.positionDock();
            if (records.some((record) => this.isHostMutation(record))) this.scheduleSync();
          });
          this.mutationObserver.observe(this.doc.documentElement, {
            childList: true, subtree: true, characterData: true, attributes: true,
            attributeFilter: ['class', 'style', 'hidden', 'contenteditable', 'data-theme', 'data-hidden'],
          });
        }
        if (resizeCtor) this.resizeObserver = new resizeCtor(() => this.positionDock());
      }
    }
    this.syncComposer('hydrate');
  }

  private listen(target: EventTarget, type: string, listener: EventListener, capture: boolean | AddEventListenerOptions = false, editorOnly = false): void {
    target.addEventListener(type, listener, capture);
    (editorOnly ? this.editorCleanups : this.cleanups).push(() => target.removeEventListener(type, listener, capture));
  }

  private isHostMutation(record: MutationRecord): boolean {
    const target = record.target.nodeType === 1 ? record.target as Element : record.target.parentElement;
    if (target?.closest('[id^="agy-prism-"]')) return false;
    if (record.type !== 'childList') return true;
    return [...record.addedNodes, ...record.removedNodes].some((node) =>
      node.nodeType !== 1 || !(node as Element).matches('[id^="agy-prism-"]'));
  }

  private scheduleSync(): void {
    if (this.disposed || this.syncTimer !== null) return;
    const clear = this.opts.clearTimeout ?? ((id: unknown) => globalThis.clearTimeout(id as ReturnType<typeof setTimeout>));
    this.syncTimer = (this.opts.setTimeout ?? ((fn, ms) => globalThis.setTimeout(fn, ms)))(() => {
      this.syncTimer = null;
      this.syncTimerCancel = null;
      if (!this.disposed) this.syncComposer('mutation');
    }, 0);
    const timer = this.syncTimer;
    this.syncTimerCancel = () => clear(timer);
  }

  private findComposer(): { editor: HTMLElement | null; anchor: HTMLElement | null } {
    if (!this.doc) return { editor: null, anchor: null };
    const supplied = this.callbacks?.getComposerEl?.();
    if (supplied?.isConnected && supplied.ownerDocument === this.doc) {
      const editor = supplied.matches(EDITOR_SELECTOR) ? supplied : supplied.querySelector<HTMLElement>(EDITOR_SELECTOR);
      return { editor, anchor: supplied.closest<HTMLElement>(COMPOSER_SELECTOR) ?? supplied };
    }
    const visible = (el: HTMLElement) => !el.closest(EXCLUDED_SELECTOR) && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0;
    const composers = [...this.doc.querySelectorAll<HTMLElement>(COMPOSER_SELECTOR)].filter(visible);
    for (const anchor of composers) {
      const editor = [...anchor.querySelectorAll<HTMLElement>(EDITOR_SELECTOR)].find(visible);
      if (editor) return { editor, anchor };
    }
    const editor = [...this.doc.querySelectorAll<HTMLElement>('[data-lexical-editor="true"][contenteditable="true"], [contenteditable="true"][role="textbox"], [contenteditable="true"][role="combobox"]')].find(visible) ?? null;
    return { editor, anchor: editor?.closest<HTMLElement>(COMPOSER_SELECTOR) ?? editor };
  }

  private bindComposer(editor: HTMLElement | null, anchor: HTMLElement | null): void {
    if (editor === this.editor && anchor === this.anchor) return;
    this.store.flushDraftSave();
    for (const cleanup of this.editorCleanups.splice(0)) cleanup();
    if (this.anchor) this.resizeObserver?.unobserve(this.anchor);
    this.compositionInput = null;
    this.editor = editor;
    this.anchor = anchor;
    if (anchor) this.resizeObserver?.observe(anchor);
    if (!editor) return;
    this.editorCleanups.push(this.ime.attach(editor));
    this.listen(editor, 'compositionstart', () => {
      this.compositionInput = { conversationId: this.store.getConversationId(), editor };
    }, false, true);
    this.listen(editor, 'input', (event) => this.onComposerInput(event as InputEvent), false, true);
    this.listen(editor, 'keydown', (event) => this.onComposerKey(event as KeyboardEvent), true, true);
    this.listen(editor, 'compositionend', () => this.scheduleSync(), false, true);
    this.listen(editor, 'blur', () => { this.scheduleSync(); this.store.flushDraftSave(); }, false, true);
  }

  private readComposer(): string {
    if (this.callbacks?.getComposerValue) return this.callbacks.getComposerValue();
    if (!this.editor) return '';
    if (this.editor.matches('textarea,input')) return (this.editor as HTMLInputElement).value;
    return (this.editor.innerText ?? this.editor.textContent ?? '').replace(/\u200b/g, '');
  }

  private syncComposer(reason: 'hydrate' | 'switch' | 'mutation'): void {
    if (this.disposed || !this.doc || !this.callbacks || this.writing) return;
    const conversationId = this.callbacks.getConversationId?.();
    const switched = conversationId !== undefined && conversationId !== this.store.getConversationId();
    if (switched) this.changeConversation(conversationId);
    const found = this.findComposer();
    this.bindComposer(found.editor, found.anchor);
    if (this.ime.isComposing()) {
      this.ime.scheduleOrRun(() => this.scheduleSync());
      return;
    }
    if (this.editor) {
      const value = this.readComposer();
      const id = this.store.getConversationId();
      const committed = this.compositionInput?.editor === this.editor && this.compositionInput.conversationId === id;
      this.compositionInput = null;
      // 部分编辑器最后一个 input 仍标记拼字中，等组合结束后只补记一次完整值。
      if (committed || (!switched && reason === 'hydrate' && value.trim())) this.store.recordInput(id, value);
      this.observeValue(value, switched ? 'switch' : reason);
    }
    this.render();
    this.wakeQueue();
  }

  private hasComposerContent(value = this.readComposer()): boolean {
    return Boolean(value.trim()) || hasStructuredComposerContent(this.editor);
  }

  private onDocumentKey(event: KeyboardEvent): void {
    if (this.disposed || event.defaultPrevented || event.key !== 'Escape') return;
    if (event.isComposing || event.keyCode === 229 || this.ime.isComposing() || this.editIme.isComposing()) return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (this.editingId || !this.store.getPendingRecovery() || this.host?.hidden) return;
    event.preventDefault();
    event.stopPropagation();
    this.dismissDraft();
  }

  private observeValue(value: string, reason: 'input' | 'hydrate' | 'switch' | 'mutation'): void {
    const id = this.store.getConversationId();
    const structured = hasStructuredComposerContent(this.editor);
    const hasContent = Boolean(value.trim()) || structured;
    if (!hasContent && this.sendIntent?.conversationId === id && Date.now() - this.sendIntent.atMs <= 1500) {
      this.notifyComposerSent();
    } else if (hasContent && this.sendIntent && value !== this.sendIntent.text) {
      this.sendIntent = null;
    }
    this.store.observeComposerValue(id, value, { reason, isComposing: this.ime.isComposing(), hasContent: structured });
  }

  private onComposerInput(event: InputEvent): void {
    if (this.disposed || this.writing) return;
    const conversationId = this.callbacks?.getConversationId?.();
    if (conversationId !== undefined && conversationId !== this.store.getConversationId()) {
      this.syncComposer('switch');
      return;
    }
    if (event.isComposing || this.ime.isComposing()) {
      if (this.editor) this.compositionInput = { conversationId: this.store.getConversationId(), editor: this.editor };
      this.ime.scheduleOrRun(() => this.scheduleSync());
      return;
    }
    this.compositionInput = null;
    const value = this.readComposer();
    const structured = hasStructuredComposerContent(this.editor);
    const intentionalDelete = event.inputType?.startsWith('delete') === true;
    if (intentionalDelete) this.sendIntent = null;
    // 输入 `1. ` 等 Markdown 快捷语法时，编辑器可能在同一或微任务帧将其转换为空列表节点，不应立刻误判为清空。
    const isFormattingInput = !value.trim() && !intentionalDelete && /^(?:insert|format)/i.test(event.inputType ?? '');
    if (value.trim() || (intentionalDelete && !structured)) this.store.recordInput(this.store.getConversationId(), value);
    if (isFormattingInput && !structured) {
      this.scheduleSync();
      this.wakeQueue();
      return;
    }
    this.observeValue(value, 'input');
    this.wakeQueue();
  }

  private onComposerKey(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.isComposing || this.ime.isComposing() || event.keyCode === 229 || event.repeat || event.key !== 'Enter') return;
    const conversationId = this.callbacks?.getConversationId?.();
    if (conversationId !== undefined && conversationId !== this.store.getConversationId()) {
      this.syncComposer('switch');
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.shiftKey && !event.altKey && this.opts.promptQueueEnabled !== false) {
      const text = this.readComposer();
      const quoteChips = this.callbacks?.getQuoteChips?.();
      if (!text.trim() && !quoteChips?.length) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const item = this.enqueue(text, quoteChips);
      if (!item) return;
      if (this.writeComposer('', [])) {
        this.store.dismissDraft();
        this.sendIntent = null;
        this.wakeQueue();
      } else {
        this.store.removeItem(item.id);
        this.toast(cdpT('未能清空输入框，内容已保留。', 'Could not clear composer; content preserved.'));
      }
    } else if (!event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey) {
      // 只记录发送意图；候选菜单吞掉回车或宿主拒绝发送时，草稿仍然保留。
      this.noteSendIntent();
    }
  }

  private captureSendClick(event: Event): void {
    const target = event.target as Element | null;
    const button = target?.closest?.('button');
    if (!button || !this.anchor?.contains(button) || button.disabled || button.getAttribute('aria-disabled') === 'true') return;
    if (button.matches('[type="submit"], [data-testid="send-button"], [data-testid="input-send-button"], [data-testid="send-message-button"]')
      || /^(?:Send(?:\s+message)?|发送(?:消息)?(?:快捷键)?)$/i.test(button.getAttribute('aria-label') ?? '')) this.noteSendIntent();
  }

  private noteSendIntent(): void {
    if (this.ime.isComposing()) return;
    const text = this.readComposer();
    if (text.trim()) this.sendIntent = { conversationId: this.store.getConversationId(), text, atMs: Date.now() };
  }

  private writeComposer(text: string, quoteChips?: QuoteChipItem[]): boolean {
    if (!this.editor?.isConnected || this.ime.isComposing() || this.disposed) return false;
    this.writing = true;
    try {
      if (this.callbacks?.setComposerValue) return this.callbacks.setComposerValue(text, quoteChips?.map((chip) => ({ ...chip }))) !== false;
      // 没有引用托盘适配器时，将引用正文一起回填，避免用户确认后悄悄丢掉引用。
      const quotePrefix = cdpT('引用：', 'Quote: ');
      const value = [text, ...(quoteChips ?? []).map((chip) => `[${quotePrefix}${chip.label}]\n${chip.content}`)].filter(Boolean).join('\n\n');
      this.editor.focus({ preventScroll: true });
      if (this.editor.matches('textarea,input')) {
        const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(this.editor), 'value');
        if (descriptor?.set) descriptor.set.call(this.editor, value);
        else (this.editor as HTMLInputElement).value = value;
        const event = this.doc!.createEvent('Event');
        event.initEvent('input', true, true);
        this.editor.dispatchEvent(event);
        return isComposerTextMatched(this.readComposer(), value);
      }
      if (isLexicalEditorElement(this.editor)) return writeLexicalEditorText(this.editor, value);
      const previous = this.readComposer();
      if (isComposerTextMatched(previous, value)) return true;
      const selection = this.doc?.getSelection();
      if (!selection || !this.doc?.execCommand) return false;
      const range = this.doc.createRange();
      range.selectNodeContents(this.editor);
      selection.removeAllRanges();
      selection.addRange(range);
      // 使用编辑器原生输入通道；直接改 textContent 会让受控编辑器的模型与界面分离。
      const accepted = value ? this.doc.execCommand('insertText', false, value) : this.doc.execCommand('delete', false);
      const actual = this.readComposer();
      const matched = isComposerTextMatched(actual, value);
      // 受控编辑器可能已完成更新却返回 false，以读回结果和实际变化为准。
      return accepted ? matched : matched && !isComposerTextMatched(previous, value);
    } catch { return false; } finally { this.writing = false; }
  }

  private runCallbacks(): DraftQueueRunCallbacks {
    return {
      canDispatch: () => !!this.editor?.isConnected && !this.ime.isComposing() && !this.editingId
        && !this.store.getPendingRecovery() && !this.hasComposerContent() && this.callbacks?.canDispatch?.() !== false,
      onStage: (item) => {
        if (!this.writeComposer(item.text, item.quoteChips)) return false;
        this.store.recordInput(item.conversationId, this.readComposer());
        this.store.flushDraftSave();
        try { this.callbacks?.onStage?.(copyItem(item)); } catch { console.warn('[DraftQueue] Stage notification failed.'); }
        return true;
      },
      onAutoSend: (item) => {
        if (!this.callbacks?.onAutoSend) return false;
        const accepted = this.callbacks.onAutoSend(copyItem(item));
        if (accepted === false) return false;
        this.store.markIntentionalSend(item.conversationId);
        this.idle = false;
        this.store.onRunStateChanged(false);
        return true;
      },
    };
  }

  private wakeQueue(): void {
    if (this.callbacks && !this.disposed) this.store.onRunStateChanged(this.idle, this.runCallbacks());
  }

  enqueue(text: string, quoteChips?: QuoteChipItem[]): PromptQueueItem | null {
    const item = this.store.enqueue(text, { quoteChips });
    if (item) this.wakeQueue();
    return item;
  }

  getQueue(): PromptQueueItem[] { return this.store.getQueue(); }
  moveItem(id: string, dir: 'up' | 'down'): boolean { return this.store.moveItem(id, dir); }

  removeItem(id: string): boolean {
    if (this.editingId === id) this.editingId = null;
    const removed = this.store.removeItem(id);
    this.wakeQueue();
    return removed;
  }

  editItem(id: string, text: string): boolean {
    const item = this.getQueue().find((entry) => entry.id === id);
    if (!item || (!text.trim() && !item.quoteChips?.length)) return false;
    if (item.status === 'staged') {
      const quotePrefix = cdpT('引用：', 'Quote: ');
      const quoted = [item.text, ...(item.quoteChips ?? []).map((chip) => `[${quotePrefix}${chip.label}]\n${chip.content}`)].filter(Boolean).join('\n\n');
      const current = this.readComposer();
      if (current.trim() && current !== item.text && current !== quoted) {
        this.toast(cdpT('输入框内容已改变，请直接在输入框中编辑。', 'Composer text changed; edit directly in the composer.'));
        return false;
      }
      if (!this.writeComposer(redactDraftSecrets(text).text, item.quoteChips)) return false;
      this.store.recordInput(item.conversationId, this.readComposer());
    }
    return this.store.editItem(id, text);
  }

  restoreDraft(): boolean {
    if (this.disposed || this.ime.isComposing() || this.hasComposerContent() || this.opts.draftVaultEnabled === false) return false;
    const entry = this.store.getSavedDraft(this.store.getConversationId());
    if (!entry || !this.writeComposer(entry.text)) return false;
    this.store.restoreDraft();
    this.store.recordInput(entry.conversationId, entry.text);
    this.render();
    return true;
  }

  dismissDraft(): void { this.store.dismissDraft(); this.wakeQueue(); }

  onRunStateChanged(isIdle: boolean): void {
    if (this.disposed) return;
    this.idle = isIdle;
    this.wakeQueue();
  }

  updateOptions(opts: Partial<DraftQueueOptions>): void {
    if (this.disposed) return;
    const appearanceOnly = Object.entries(opts).every(([key, value]) => ['themeMode', 'accentPreset', 'isDark'].includes(key) || this.opts[key as keyof DraftQueueOptions] === value);
    this.opts = { ...this.opts, ...opts };
    // 主题热刷新不重建编辑节点，输入法组合期间也能立即换肤。
    if (this.style && this.doc) this.style.textContent = queueCss(this.opts, this.doc);
    if (appearanceOnly) return;
    this.store.updateOptions({ ...opts, onChange: () => this.onStoreChange() });
    this.syncComposer('mutation');
    this.render();
  }

  private changeConversation(conversationId: string): void {
    this.sendIntent = null;
    this.compositionInput = null;
    this.idle = false;
    this.editingId = null;
    this.editValue = '';
    this.store.setConversation(conversationId);
    this.ime.reset();
    this.editIme.reset();
  }

  setConversation(conversationId: string): void {
    if (this.disposed || conversationId === this.store.getConversationId()) return;
    this.changeConversation(conversationId);
    this.syncComposer('switch');
  }

  notifyComposerSent(): void {
    if (this.disposed) return;
    this.sendIntent = null;
    this.compositionInput = null;
    this.idle = false;
    this.store.onRunStateChanged(false);
    this.store.markIntentionalSend();
    this.store.confirmStagedSent();
  }

  private toast(message: string): void {
    try { this.callbacks?.onShowToast?.(message); } catch { console.warn('[DraftQueue] Toast callback failed.'); }
  }

  private onStoreChange(): void {
    if (this.disposed) return;
    this.render();
    const queue = this.getQueue();
    const queueKey = JSON.stringify(queue);
    const recovery = this.store.getPendingRecovery();
    const recoveryKey = JSON.stringify(recovery);
    try {
      if (queueKey !== this.queueNoticeKey) {
        this.queueNoticeKey = queueKey;
        this.callbacks?.onQueueChange?.(queue);
      }
      if (recoveryKey !== this.recoveryNoticeKey) {
        this.recoveryNoticeKey = recoveryKey;
        this.callbacks?.onRecovery?.(recovery);
      }
      this.opts.onChange?.();
    } catch { console.warn('[DraftQueue] View notification failed.'); }
  }

  private mount(): boolean {
    if (this.host?.isConnected) return true;
    if (!this.doc?.body || !this.callbacks || this.disposed) return false;
    const existingHost = this.doc.getElementById(DRAFT_QUEUE_HOST_ID);
    if (existingHost && existingHost !== this.host) return false;
    const existingDock = this.doc.getElementById(COMPOSER_DOCK_HOST_ID);
    if (existingDock && existingDock.parentElement !== this.doc.body) return false;
    this.dock = existingDock ?? this.doc.createElement('div');
    this.dock.id = COMPOSER_DOCK_HOST_ID;
    Object.assign(this.dock.style, {
      position: 'fixed', pointerEvents: 'none', display: 'flex', flexDirection: 'column', gap: '6px', zIndex: '2147483600',
    });
    if (!existingDock) this.doc.body.appendChild(this.dock);
    if (!this.host) {
      this.host = this.doc.createElement('div');
      this.host.id = DRAFT_QUEUE_HOST_ID;
      this.shadow = this.host.attachShadow({ mode: 'open' });
      this.style = this.doc.createElement('style');
      this.content = this.doc.createElement('div');
      this.content.className = 'stack';
      this.shadow.append(this.style, this.content);
      this.cleanups.push(this.editIme.attach(this.shadow));
      this.listen(this.shadow, 'click', (event) => this.onShadowClick(event));
      this.listen(this.shadow, 'dblclick', (event) => {
        const text = (event.target as Element | null)?.closest<HTMLElement>('.item-text[data-item-id]');
        if (text && !this.editIme.isComposing()) this.startEditing(text.dataset.itemId!);
      });
      this.listen(this.shadow, 'input', (event) => {
        const target = event.target as HTMLTextAreaElement;
        if (target.matches?.('textarea')) this.editValue = target.value;
      });
      this.listen(this.shadow, 'keydown', (event) => {
        const key = event as KeyboardEvent;
        if (key.isComposing || key.keyCode === 229 || this.editIme.isComposing()) return;
        if (key.key === 'Enter' && (key.metaKey || key.ctrlKey) && this.editingId
          && (key.target as Element | null)?.matches('textarea')) {
          key.preventDefault();
          key.stopPropagation();
          this.saveEditing(this.editingId);
        } else if (key.key === 'Escape') {
          key.preventDefault();
          key.stopPropagation();
          if (this.editingId) {
            this.editingId = null;
            this.render();
            this.wakeQueue();
          } else if (this.store.getPendingRecovery()) {
            this.dismissDraft();
          } else {
            this.expanded = false;
            this.render();
            this.wakeQueue();
          }
        }
      });
    }
    this.dock.appendChild(this.host);
    this.resizeObserver?.observe(this.dock);
    this.renderKey = '';
    return true;
  }

  private element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text?: string): HTMLElementTagNameMap[K] {
    const element = this.doc!.createElement(tag);
    element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  private icon(name: keyof typeof ICON_PATHS): SVGSVGElement {
    const svg = this.doc!.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [key, value] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(key, value);
    const path = this.doc!.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', ICON_PATHS[name]);
    svg.appendChild(path);
    return svg;
  }

  private button(action: string, label: string, itemId?: string, icon?: keyof typeof ICON_PATHS): HTMLButtonElement {
    const button = this.element('button', icon ? 'icon' : '', icon ? undefined : label);
    button.type = 'button';
    button.dataset.action = action;
    if (itemId) button.dataset.itemId = itemId;
    button.setAttribute('aria-label', label);
    button.title = label;
    if (icon) button.append(this.icon(icon));
    return button;
  }

  private renderRecovery(state: DraftRecoveryState): HTMLElement {
    const panel = this.element('section', 'panel recovery');
    panel.setAttribute('aria-label', cdpT('草稿恢复', 'Draft Recovery'));
    const info = this.element('div', 'grow');
    const title = this.element('div', 'title', cdpT('发现未发送的草稿', 'Unsent draft found'));
    title.setAttribute('role', 'status');
    info.append(title, this.element('div', 'preview', state.text));
    if (state.redacted) info.append(this.element('div', 'hint', cdpT('敏感内容已脱敏', 'Sensitive content redacted')));
    const restore = this.button('restore', cdpT('恢复草稿', 'Restore Draft'));
    restore.className = 'primary';
    const dismiss = this.button('dismiss', cdpT('放弃草稿', 'Discard Draft'));
    dismiss.title = cdpT('放弃草稿 (Esc)', 'Discard draft (Esc)');
    dismiss.append(this.element('kbd', 'shortcut', 'Esc'));
    panel.append(info, restore, dismiss);
    return panel;
  }

  private renderItem(item: PromptQueueItem, index: number, items: PromptQueueItem[]): HTMLElement {
    const row = this.element('li');
    const header = this.element('div', 'item-head');
    header.append(this.element('span', 'seq-pill', String(index + 1).padStart(2, '0')));
    header.append(this.element('span', 'status', item.status === 'staged' ? cdpT('待回车确认', 'Ready to send') : cdpT('排队中', 'Queued')));
    const up = this.button('up', cdpT('上移', 'Move up'), item.id, 'up');
    const down = this.button('down', cdpT('下移', 'Move down'), item.id, 'down');
    up.disabled = item.status !== 'queued' || !items.slice(0, index).some((entry) => entry.status === 'queued');
    down.disabled = item.status !== 'queued' || !items.slice(index + 1).some((entry) => entry.status === 'queued');
    header.append(up, down, this.button('edit', cdpT('编辑', 'Edit'), item.id, 'edit'), this.button('remove', cdpT('移除', 'Remove'), item.id, 'remove'));
    row.appendChild(header);
    if (this.editingId === item.id) {
      const input = this.element('textarea');
      input.value = this.editValue;
      input.dataset.itemId = item.id;
      input.setAttribute('aria-label', cdpT('编辑排队提示词', 'Edit queued prompt'));
      const actions = this.element('div', 'actions');
      actions.append(this.button('cancel-edit', cdpT('取消', 'Cancel'), item.id), this.button('save-edit', cdpT('保存', 'Save'), item.id));
      row.append(input, actions);
    } else {
      const text = this.element('p', 'item-text', item.text || cdpT('仅引用内容', 'Quotes only'));
      text.dataset.itemId = item.id;
      row.append(text);
      if (item.status === 'staged') row.append(this.button('refill', cdpT('回填输入框', 'Refill Composer'), item.id));
    }
    if (item.quoteChips?.length) row.append(this.element('div', 'quote-count', cdpT(`${item.quoteChips.length} 条引用`, `${item.quoteChips.length} quotes`)));
    return row;
  }

  private renderQueue(items: PromptQueueItem[]): HTMLElement {
    const panel = this.element('section', 'panel');
    panel.setAttribute('aria-label', cdpT('顺序队列', 'Prompt Queue'));
    const header = this.element('header');
    const toggle = this.button('toggle', cdpT('展开或收起顺序队列', 'Toggle prompt queue'));
    toggle.className = 'toggle';
    toggle.setAttribute('aria-expanded', String(this.expanded));
    toggle.setAttribute('aria-controls', 'draft-queue-items');
    toggle.replaceChildren(this.icon('queue'), this.element('span', '', cdpT('顺序队列', 'Prompt Queue')), this.element('span', 'count', String(items.length)), this.icon('chevron'));
    header.append(toggle, this.element('kbd', 'shortcut', '⌘⇧↵'));
    const list = this.element('ol');
    list.id = 'draft-queue-items';
    list.hidden = !this.expanded;
    if (this.expanded) items.forEach((item, index) => list.appendChild(this.renderItem(item, index, items)));
    const footer = this.element('div', 'footer', this.opts.promptQueueAutoSend ? cdpT('空闲后依次自动发送', 'Auto-sends sequentially when idle') : cdpT('空闲后回填，按回车确认发送', 'Staged when idle; press Enter to send'));
    footer.hidden = !this.expanded;
    panel.append(header, list, footer);
    return panel;
  }

  private render(): void {
    if (this.disposed || !this.callbacks || !this.doc) return;
    if (this.editIme.isComposing()) { this.editIme.scheduleOrRun(() => this.render()); return; }
    if (!this.mount()) return;
    const css = queueCss(this.opts, this.doc);
    if (this.style!.textContent !== css) this.style!.textContent = css;
    const recovery = this.store.getPendingRecovery();
    const queue = this.opts.promptQueueEnabled === false ? [] : this.getQueue();
    if (this.editingId && !queue.some((item) => item.id === this.editingId)) this.editingId = null;
    const key = JSON.stringify([recovery, queue, this.expanded, this.editingId, this.opts.promptQueueAutoSend, getCdpLocale()]);
    if (key !== this.renderKey) {
      const active = this.shadow!.activeElement as HTMLElement | null;
      const wasInput = active?.tagName === 'TEXTAREA';
      const selection = wasInput ? [(active as HTMLTextAreaElement).selectionStart, (active as HTMLTextAreaElement).selectionEnd] : null;
      if (wasInput && active?.dataset.itemId === this.editingId) this.editValue = (active as HTMLTextAreaElement).value;
      const action = active?.dataset.action;
      const itemId = active?.dataset.itemId;
      this.renderKey = key;
      const panels: HTMLElement[] = [];
      if (recovery) panels.push(this.renderRecovery(recovery));
      if (queue.length) panels.push(this.renderQueue(queue));
      this.content!.replaceChildren(...panels);
      if (wasInput && selection) {
        const input = this.shadow!.querySelector('textarea');
        input?.focus({ preventScroll: true });
        input?.setSelectionRange(selection[0], selection[1]);
      } else if (action) {
        const replacement = [...this.shadow!.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
          button.dataset.action === action && button.dataset.itemId === itemId);
        replacement?.focus({ preventScroll: true });
      }
    }
    this.host!.hidden = !recovery && !queue.length;
    this.positionDock();
  }

  // 双击和按钮共用编辑状态，避免切换入口时丢失聚焦或输入内容。
  private startEditing(id: string): void {
    const item = this.getQueue().find((entry) => entry.id === id);
    if (!item) return;
    this.editingId = id;
    this.editValue = item.text;
    this.render();
    this.shadow?.querySelector('textarea')?.focus({ preventScroll: true });
  }

  private saveEditing(id: string): void {
    const value = this.shadow?.querySelector('textarea')?.value ?? this.editValue;
    if (this.editItem(id, value)) { this.editingId = null; this.render(); this.wakeQueue(); }
  }

  private onShadowClick(event: Event): void {
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>('button[data-action]');
    if (!button || button.disabled || this.editIme.isComposing()) return;
    const action = button.dataset.action;
    const id = button.dataset.itemId ?? '';
    if (action === 'toggle') { this.expanded = !this.expanded; this.render(); }
    else if (action === 'restore') { if (!this.restoreDraft()) this.toast(cdpT('输入框已有内容或正在输入，请稍后恢复。', 'Composer has text or is active; restore later.')); }
    else if (action === 'dismiss') this.dismissDraft();
    else if (action === 'up' || action === 'down') this.moveItem(id, action);
    else if (action === 'remove') this.removeItem(id);
    else if (action === 'cancel-edit') { this.editingId = null; this.render(); this.wakeQueue(); }
    else if (action === 'save-edit') {
      this.saveEditing(id);
    } else if (action === 'edit') {
      this.startEditing(id);
    } else if (action === 'refill') {
      const item = this.getQueue().find((entry) => entry.id === id);
      if (item && !this.readComposer().trim() && this.writeComposer(item.text, item.quoteChips)) {
        this.store.recordInput(item.conversationId, this.readComposer());
      }
    }
  }

  private positionDock(): void {
    const win = this.doc?.defaultView;
    if (!win || !this.dock || !this.host || !this.anchor?.isConnected) {
      if (this.host) this.host.hidden = true;
      return;
    }
    // 无草稿与队列内容时直接隐藏并跳过 getBoundingClientRect() / 避让计算
    if (this.content?.childElementCount === 0) {
      this.host.hidden = true;
      return;
    }
    const rect = this.anchor.getBoundingClientRect();
    const viewport = win.visualViewport;
    const leftEdge = viewport?.offsetLeft ?? 0;
    const topEdge = viewport?.offsetTop ?? 0;
    const width = Math.max(0, Math.min(rect.width, (viewport?.width ?? win.innerWidth) - 16));
    const available = rect.top - topEdge - 14;
    const visible = rect.width > 0 && rect.height > 0 && width > 0 && available >= 40
      && rect.bottom > topEdge && rect.top < topEdge + (viewport?.height ?? win.innerHeight);
    if (!visible) { this.host.hidden = true; return; }
    this.host.hidden = this.content?.childElementCount === 0;
    const position = computeComposerDockPosition({ viewportLeft: leftEdge, viewportTop: topEdge,
      viewportWidth: viewport?.width ?? win.innerWidth, viewportHeight: viewport?.height ?? win.innerHeight,
      innerHeight: win.innerHeight, anchorRect: rect, dockHeight: this.dock.getBoundingClientRect().height,
      mascotRects: visibleMascotRects(this.doc!) });
    const positions: Record<string, string> = {
      top: '', left: `${position.left}px`, bottom: `${position.bottom}px`, width: `${position.width}px`,
    };
    for (const [name, value] of Object.entries(positions)) {
      if (value === '') {
        if (this.dock.style.getPropertyValue(name)) this.dock.style.removeProperty(name);
      } else if (this.dock.style.getPropertyValue(name) !== value) {
        this.dock.style.setProperty(name, value);
      }
    }
    const siblingsHeight = Math.max(0, this.dock.getBoundingClientRect().height - this.host.getBoundingClientRect().height);
    const maxHeight = `${Math.max(40, Math.min(300, available - siblingsHeight - 100))}px`;
    if (this.host.style.getPropertyValue('--dq-list-height') !== maxHeight) this.host.style.setProperty('--dq-list-height', maxHeight);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.syncTimerCancel?.();
    this.syncTimerCancel = null;
    this.syncTimer = null;
    this.mutationObserver?.disconnect();
    this.resizeObserver?.disconnect();
    for (const cleanup of this.editorCleanups.splice(0)) cleanup();
    for (const cleanup of this.cleanups.splice(0)) cleanup();
    this.ime.reset();
    this.editIme.reset();
    this.store.dispose();
    this.host?.remove();
    if (this.dock && !this.dock.hasChildNodes()) this.dock.remove();
    this.host = null;
    this.dock = null;
    this.shadow = null;
    this.style = null;
    this.content = null;
    this.editor = null;
    this.anchor = null;
    this.mutationObserver = null;
    this.resizeObserver = null;
    this.callbacks = null;
    this.sendIntent = null;
    this.compositionInput = null;
    this.editingId = null;
    this.editValue = '';
  }
}
