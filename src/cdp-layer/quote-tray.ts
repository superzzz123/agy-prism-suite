import type { PrismAccentPreset, PrismMotionLevel, PrismThemeMode, QuoteChipItem } from '../shared/types.js';
import { cdpT } from '../i18n/cdp-i18n.js';
import { resolveLayer2SurfacePalette } from './prism-fx.js';
import { HoverIntentController, ImeCompositionGuard } from './ux-polish.js';
import { opaqueColor } from './l2-utils.js';
import {
  clearLexicalEditorSync,
  computeComposerDockPosition,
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
  isComposerTextMatched,
  isLexicalEditorElement,
  normalizeComparableComposerText,
  writeLexicalEditorText,
  type ComposerDockPositionInput
};

export const QUOTE_TOKEN_WARN_THRESHOLD = 8000;
export const QUOTE_TRAY_HOST_ID = 'agy-prism-l2-quote-tray';
export const SELECTION_PILL_HOST_ID = 'agy-prism-l2-selection-pill';
export const QUOTE_PREVIEW_HOST_ID = 'agy-prism-l2-quote-preview';
export const COMPOSER_DOCK_HOST_ID = 'agy-prism-l2-composer-dock';

export type QuoteChipInput = Pick<QuoteChipItem, 'content'> & Partial<Omit<QuoteChipItem, 'content'>>;

export interface QuoteTraySummary {
  count: number;
  totalChars: number;
  totalTokens: number;
  warnTokenThreshold: number;
  isOverBudget: boolean;
  status: 'empty' | 'ok' | 'warn';
}

export interface QuoteCompactResult {
  compactedCount: number;
  beforeTokens: number;
  afterTokens: number;
  savedTokens: number;
  chips: QuoteChipItem[];
}

export interface QuoteFlushResult {
  text: string;
  flushedCount: number;
  flushedTokens: number;
}

/** 字符偏移使用原文的 UTF-16 索引，行列号从 1 开始。@author wangrong */
export interface PathLineMatch {
  path: string;
  line: number;
  column?: number;
  endLine?: number;
  raw: string;
  index: number;
  endIndex: number;
}

export interface PathLineQuickLookResult {
  content: string;
  ok?: boolean;
  label?: string;
  sourcePath?: string;
  startLine?: number;
  endLine?: number;
  error?: string;
}

/** 回调只接收文本或路径信息；编辑器必须由当前页面提供。@author wangrong */
export interface QuoteTrayOptions {
  /** 已废弃保留字段：划词浮动气泡已移除，忽略该开关以兼容旧配置。 */
  selectionQuotePillEnabled?: boolean;
  quoteTrayEnabled?: boolean;
  warnTokenThreshold?: number;
  getComposer?: () => HTMLElement | null;
  getMessageRoot?: () => HTMLElement | null;
  resolveBg?: () => string;
  isDark?: boolean | (() => boolean);
  getThemeMode?: () => PrismThemeMode;
  accentPreset?: PrismAccentPreset;
  getAccentPreset?: () => PrismAccentPreset | undefined;
  themeMode?: PrismThemeMode;
  motionLevel?: PrismMotionLevel;
  onChange?: (chips: QuoteChipItem[], summary: QuoteTraySummary) => void;
  onPathLineQuickLook?: (match: PathLineMatch) => PathLineQuickLookResult | null | void | Promise<PathLineQuickLookResult | null | void>;
  onOpenQuickLook?: (match: PathLineMatch, result: PathLineQuickLookResult) => void | Promise<void>;
  onError?: (message: string) => void;
}

function quoteKindLabel(kind: QuoteChipItem['kind']): string {
  switch (kind) {
    case 'file_lines': return cdpT('文件片段', 'File Snippet');
    case 'file_path': return cdpT('文件路径', 'File Path');
    case 'session_summary': return cdpT('历史会话', 'Chat Summary');
    case 'stack_trace': return cdpT('异常堆栈', 'Stack Trace');
    default: return cdpT('回复片段', 'Excerpt');
  }
}

/** 使用整数权重避免浮点累加把整 token 错算为下一整数。 */
export function estimateTokenCount(text: string): number {
  let units = 0;
  for (const char of text) {
    units += /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u3000-\u303f\uff00-\uffef]/u.test(char) ? 22 : 5;
  }
  return units === 0 ? 0 : Math.max(1, Math.ceil(units / 20));
}

function normalizeNewlines(text: string): string { return text.replace(/\r\n?/g, '\n'); }

function positiveInteger(value: number | undefined): number | undefined {
  return value !== undefined && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

function tokenThreshold(value: number | undefined): number {
  return value !== undefined && Number.isFinite(value) && value >= 0 ? Math.floor(value) : QUOTE_TOKEN_WARN_THRESHOLD;
}

function openFence(text: string): { marker: string; info: string } | null {
  let active: { marker: string; info: string } | null = null;
  for (const match of text.matchAll(/^ {0,3}(`{3,})([^\n]*)$/gm)) {
    if (active) {
      if (match[1].length >= active.marker.length && !match[2].trim()) active = null;
    } else if (!match[2].includes('`')) {
      active = { marker: match[1], info: match[2] };
    }
  }
  return active;
}

function closeFence(text: string): string {
  const active = openFence(text);
  return active ? `${text.replace(/\n*$/, '')}\n${active.marker}` : text;
}

function safeBoundary(text: string, index: number): number {
  // 不从 UTF-16 代理对中间截断，防止精简后产生损坏字符。
  return index > 0 && /[\uD800-\uDBFF]/.test(text[index - 1]) && /[\uDC00-\uDFFF]/.test(text[index] ?? '') ? index - 1 : index;
}

function compactMiddle(text: string, keep: number): string {
  let headEnd = safeBoundary(text, Math.max(1, Math.floor(keep * 0.6)));
  let tailStart = safeBoundary(text, text.length - Math.max(1, Math.floor(keep * 0.4)));
  const headBreak = text.lastIndexOf('\n', headEnd);
  const tailBreak = text.indexOf('\n', tailStart);
  if (headBreak > headEnd / 2) headEnd = headBreak;
  if (tailBreak >= 0 && text.length - tailBreak > (text.length - tailStart) / 2) tailStart = tailBreak + 1;
  const omitted = text.slice(headEnd, tailStart);
  const head = closeFence(text.slice(0, headEnd));
  const tailFence = openFence(text.slice(0, tailStart));
  const tail = closeFence(`${tailFence ? `${tailFence.marker}${tailFence.info}\n` : ''}${text.slice(tailStart)}`);
  const omittedLines = omitted.split('\n').length - Number(omitted.startsWith('\n')) - Number(omitted.endsWith('\n'));
  const marker = cdpT(`[…已省略 ${omittedLines} 行 / ${omitted.length} 字符…]`, `[...omitted ${omittedLines} lines / ${omitted.length} chars...]`);
  // 首尾分别闭合围栏，保证省略说明不会被代码块吞入。
  return `${head}\n\n${marker}\n\n${tail}`;
}

export function compactQuoteContent(content: string, maxChars = 2400): string {
  const text = normalizeNewlines(content);
  const limit = Number.isFinite(maxChars) && maxChars > 0 ? Math.floor(maxChars) : 2400;
  const closed = closeFence(text);
  if (closed.length <= limit || text.length < 4) return closed;
  // 极小预算仍保留首尾与省略说明，元数据及必要围栏允许超出预算。
  let keep = Math.max(2, Math.min(text.length - 2, limit - 80));
  let result = compactMiddle(text, keep);
  if (result.length > limit && keep > 2) {
    keep = Math.max(2, keep - (result.length - limit));
    result = compactMiddle(text, keep);
  }
  return result.length < closed.length ? result : closed;
}

function escapeMarkdown(text: string): string {
  return text.replace(/[\r\n]+/g, ' ').replace(/[\\`*_{}\[\]<>#|]/g, '\\$&');
}

function literalCode(text: string, block = false): string {
  const normalized = normalizeNewlines(text);
  let longest = 0;
  for (const match of normalized.matchAll(/`+/g)) longest = Math.max(longest, match[0].length);
  const fence = '`'.repeat(Math.max(block ? 3 : 1, longest + 1));
  return block ? `${fence}\n${normalized}\n${fence}` : `${fence} ${normalized.replace(/\n/g, ' ')} ${fence}`;
}

function chipSource(chip: QuoteChipItem): string {
  const path = chip.sourcePath ?? '';
  if (!path || !positiveInteger(chip.startLine)) return path;
  const end = positiveInteger(chip.endLine);
  return `${path}:${chip.startLine}${end && end > chip.startLine! ? `-${end}` : ''}`;
}

export function formatQuoteChipsMarkdown(chips: readonly QuoteChipItem[]): string {
  return chips.map((chip) => {
    const kindLbl = quoteKindLabel(chip.kind);
    const lines = [`**${kindLbl} · ${escapeMarkdown(chip.label || kindLbl)}**`];
    const source = chipSource(chip);
    if (source) lines.push(`${cdpT('来源：', 'Source: ')}${literalCode(source)}`);
    if (chip.kind === 'session_summary' && chip.conversationId) lines.push(`${cdpT('会话：', 'Chat: ')}${literalCode(chip.conversationId)}`);
    const content = normalizeNewlines(chip.content);
    if (chip.kind === 'file_lines' || chip.kind === 'stack_trace') lines.push('', literalCode(content, true));
    else if (chip.kind === 'file_path') {
      if (content && content !== chip.sourcePath) lines.push('', literalCode(content));
    } else if (content) lines.push('', closeFence(content));
    return lines.join('\n').split('\n').map((line) => line ? `> ${line}` : '>').join('\n');
  }).join('\n\n');
}

export function extractPathLineMatches(text: string): PathLineMatch[] {
  // 仅识别完整路径词元；同时把中文全角标点视为词元边界，避免吞入前缀中文说明或因句尾中文标点漏匹配。
  const pattern = /(^|[\s("'`\[{<,=：；，。！？、（）【】《》“”‘’「」『』])((?:[A-Za-z]:[\\/])?[^\s"'`<>{}()[\],;:?#|：；，。！？、（）【】《》“”‘’「」『』]+)(?::([1-9]\d*)(?::([1-9]\d*))?|#L([1-9]\d*)(?:-L?([1-9]\d*))?)(?=$|[\s)"'`}\]>,;.!?：；，。！？、（）【】《》“”‘’「」『』])/g;
  const results: PathLineMatch[] = [];
  for (const match of text.matchAll(pattern)) {
    const path = match[2];
    const line = Number(match[3] ?? match[5]);
    const column = match[4] === undefined ? undefined : Number(match[4]);
    const endLine = match[6] === undefined ? undefined : Number(match[6]);
    const looksLikePath = /[\\/]/.test(path) || /\.[\p{L}\p{N}_-]+$/u.test(path) || match[5] !== undefined;
    if (!looksLikePath || path.startsWith('//') || /^[\d.]+$/.test(path) || /[\u0000-\u001f\u007f]/.test(path)) continue;
    if (!positiveInteger(line) || (column !== undefined && !positiveInteger(column))) continue;
    if (endLine !== undefined && (!positiveInteger(endLine) || endLine < line)) continue;
    const index = match.index! + match[1].length;
    const raw = match[0].slice(match[1].length);
    results.push({ path, line, ...(column === undefined ? {} : { column }), ...(endLine === undefined ? {} : { endLine }), raw, index, endIndex: index + raw.length });
  }
  return results;
}

/** 从文件胶囊的 data-uri 或 file:// 链接中提取真实本地路径与行号范围。@author wangrong */
export function extractFileUriPathLineMatch(rawUri: string, fallbackText = ''): PathLineMatch | null {
  const input = rawUri.trim();
  if (!input || /[\u0000-\u001f\u007f]/.test(input)) return null;
  let decodedPath = '';
  let fragment = '';
  if (/^file:\/\//i.test(input)) {
    try {
      const url = new URL(input);
      if (url.protocol !== 'file:' || (url.hostname && url.hostname.toLowerCase() !== 'localhost')) return null;
      decodedPath = decodeURIComponent(url.pathname).replace(/^\/([A-Za-z]:\/)/, '$1');
      fragment = decodeURIComponent(url.hash || '');
    } catch { return null; }
  } else if (/^(?:\/|[A-Za-z]:[\\/])/.test(input) && !input.startsWith('//')) {
    const hashIndex = input.indexOf('#');
    decodedPath = hashIndex >= 0 ? input.slice(0, hashIndex) : input;
    fragment = hashIndex >= 0 ? input.slice(hashIndex) : '';
  } else {
    return null;
  }
  let line: number | undefined;
  let column: number | undefined;
  let endLine: number | undefined;
  const hashMatch = /^#L?([1-9]\d*)(?:(?:-L?([1-9]\d*))|(?:(?:C|:)([1-9]\d*)))?$/i.exec(fragment);
  if (hashMatch) {
    line = Number(hashMatch[1]);
    endLine = hashMatch[2] === undefined ? undefined : Number(hashMatch[2]);
    column = hashMatch[3] === undefined ? undefined : Number(hashMatch[3]);
  } else {
    const colonMatch = /:([1-9]\d*)(?::([1-9]\d*))?$/.exec(decodedPath);
    if (colonMatch) {
      decodedPath = decodedPath.slice(0, colonMatch.index);
      line = Number(colonMatch[1]);
      column = colonMatch[2] === undefined ? undefined : Number(colonMatch[2]);
    } else if (fallbackText.trim()) {
      const textMatch = extractPathLineMatches(fallbackText)[0];
      if (textMatch) {
        line = textMatch.line; column = textMatch.column; endLine = textMatch.endLine;
      } else {
        const rangeOnly = /^#?L([1-9]\d*)(?:-L?([1-9]\d*))?$/i.exec(fallbackText.trim());
        if (rangeOnly) {
          line = Number(rangeOnly[1]);
          endLine = rangeOnly[2] === undefined ? undefined : Number(rangeOnly[2]);
        }
      }
    }
  }
  if (!decodedPath || decodedPath.startsWith('//') || /[\u0000-\u001f\u007f]/.test(decodedPath)) return null;
  if (!positiveInteger(line) || (column !== undefined && !positiveInteger(column))) return null;
  if (endLine !== undefined && (!positiveInteger(endLine) || endLine < line!)) return null;
  const fileName = decodedPath.split(/[\\/]/).pop() || decodedPath;
  const raw = `${fileName}#L${line}${endLine && endLine > line! ? `-L${endLine}` : ''}`;
  return {
    path: decodedPath, line: line!, ...(column === undefined ? {} : { column }),
    ...(endLine === undefined ? {} : { endLine }), raw, index: 0, endIndex: raw.length,
  };
}

function joinComposerText(existing: string, quotes: string): string {
  // 保留草稿开头及正文，使原有斜杠命令仍位于第一行。
  if (!quotes) return existing;
  return existing.trim() ? `${existing.trimEnd()}\n\n${quotes}` : quotes;
}

/** 无 DOM 状态机；所有出入列表均复制，避免调用方绕过 token 重算。@author wangrong */
export class QuoteTrayStore {
  private chips: QuoteChipItem[] = [];
  private sequence = 0;
  private warnTokenThreshold: number;

  constructor(opts: Pick<QuoteTrayOptions, 'warnTokenThreshold'> = {}) {
    this.warnTokenThreshold = tokenThreshold(opts.warnTokenThreshold);
  }

  setWarnTokenThreshold(value: number | undefined): void { this.warnTokenThreshold = tokenThreshold(value); }

  addChip(input: QuoteChipInput): QuoteChipItem {
    const now = Date.now();
    let id = input.id?.trim() || `quote-${now}-${++this.sequence}`;
    while (this.chips.some((chip) => chip.id === id)) id = `quote-${now}-${++this.sequence}`;
    const kind = input.kind ?? 'selection';
    const startLine = positiveInteger(input.startLine);
    const endLine = positiveInteger(input.endLine);
    const chip: QuoteChipItem = {
      id, kind, label: input.label?.trim() || quoteKindLabel(kind), content: input.content,
      estTokens: estimateTokenCount(input.content), createdAtMs: Number.isFinite(input.createdAtMs) ? input.createdAtMs! : now,
      ...(input.sourcePath ? { sourcePath: input.sourcePath } : {}),
      ...(input.conversationId ? { conversationId: input.conversationId } : {}),
      ...(startLine ? { startLine } : {}), ...(endLine && (!startLine || endLine >= startLine) ? { endLine } : {}),
    };
    this.chips.push(chip);
    return { ...chip };
  }

  removeChip(id: string): boolean {
    const index = this.chips.findIndex((chip) => chip.id === id);
    if (index < 0) return false;
    this.chips.splice(index, 1);
    return true;
  }

  moveChip(id: string, dir: 'left' | 'right'): boolean {
    const index = this.chips.findIndex((chip) => chip.id === id);
    return this.reorderChip(index, index + (dir === 'left' ? -1 : 1));
  }

  reorderChip(fromIndex: number, toIndex: number): boolean {
    if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex) || fromIndex === toIndex) return false;
    if (Math.min(fromIndex, toIndex) < 0 || Math.max(fromIndex, toIndex) >= this.chips.length) return false;
    const [chip] = this.chips.splice(fromIndex, 1);
    this.chips.splice(toIndex, 0, chip);
    return true;
  }

  compactChip(id: string, maxChars?: number): QuoteChipItem | null {
    const chip = this.chips.find((item) => item.id === id);
    if (!chip) return null;
    chip.content = compactQuoteContent(chip.content, maxChars);
    chip.estTokens = estimateTokenCount(chip.content);
    return { ...chip };
  }

  compactAll(maxCharsPerChip?: number): QuoteCompactResult {
    const beforeTokens = this.getSummary().totalTokens;
    let compactedCount = 0;
    for (const chip of this.chips) {
      const previous = chip.content;
      chip.content = compactQuoteContent(previous, maxCharsPerChip);
      chip.estTokens = estimateTokenCount(chip.content);
      if (chip.content !== previous) compactedCount++;
    }
    const afterTokens = this.getSummary().totalTokens;
    return { compactedCount, beforeTokens, afterTokens, savedTokens: Math.max(0, beforeTokens - afterTokens), chips: this.getChips() };
  }

  getChips(): QuoteChipItem[] { return this.chips.map((chip) => ({ ...chip })); }

  getSummary(): QuoteTraySummary {
    const totalTokens = this.chips.reduce((sum, chip) => sum + chip.estTokens, 0);
    const isOverBudget = totalTokens > this.warnTokenThreshold;
    return {
      count: this.chips.length, totalChars: this.chips.reduce((sum, chip) => sum + chip.content.length, 0),
      totalTokens, warnTokenThreshold: this.warnTokenThreshold, isOverBudget,
      status: isOverBudget ? 'warn' : this.chips.length ? 'ok' : 'empty',
    };
  }

  formatMarkdown(): string { return formatQuoteChipsMarkdown(this.chips); }

  flushToText(existingComposerText = ''): QuoteFlushResult {
    const summary = this.getSummary();
    const text = joinComposerText(existingComposerText, this.formatMarkdown());
    this.clear();
    return { text, flushedCount: summary.count, flushedTokens: summary.totalTokens };
  }

  clear(): void { this.chips = []; }
}

const PLUGIN_SELECTOR = '[id^="agy-prism-"], [data-agy-prism-inline-monitor], [data-agy-prism-model-menu-effort]';
const PORTAL_SELECTOR = '[data-base-ui-portal], [data-floating-ui-portal], [data-radix-portal], [data-radix-popper-content-wrapper], [role="menu"], [role="listbox"], [role="dialog"], .context-view, .monaco-menu-container';
const BLOCKED_SELECTOR = `input, textarea, select, [contenteditable], [data-lexical-editor], ${PLUGIN_SELECTOR}, ${PORTAL_SELECTOR}`;
const COMPOSER_SELECTOR = '[data-testid="agent-input-box"], .surface-composer-card, .surface-composer';
const EDITOR_SELECTOR = '[data-lexical-editor], [contenteditable="true"], [contenteditable="plaintext-only"], textarea';
const SIDE_PANEL_SELECTOR = '[data-testid="side-question-panel"], [data-side-panel-focus-scope="true"], [data-testid="subagent-tab-conversation"]';
const MESSAGE_SELECTOR = '[data-testid="agent-response"], [data-testid="user-message"], [data-testid="conversation-message"], [data-message-id]';

interface Surface { host: HTMLElement; shadow: ShadowRoot; style: HTMLStyleElement; panel: HTMLElement }
interface PathTarget { match: PathLineMatch; element: Element; rect: DOMRect; key: string }

const ICON_PATHS = {
  quote: 'M7 7H3v5h4v5H3M17 7h-4v5h4v5h-4',
  file: 'M13 3H5v18h14V9l-6-6Zm0 0v6h6M8 13h8M8 17h6',
  history: 'M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v5l3 2',
  stack: 'm4 7 8-4 8 4-8 4-8-4Zm0 5 8 4 8-4M4 17l8 4 8-4',
  left: 'm14 6-6 6 6 6', right: 'm10 6 6 6-6 6', close: 'm6 6 12 12M6 18 18 6',
  compact: 'M4 4h5v5M20 4h-5v5M4 20h5v-5M20 20h-5v-5',
  write: 'M4 5h10M4 10h8M4 15h5m4 5 7-7-3-3-7 7-1 4 4-1Z',
  open: 'M14 3h7v7m0-7L10 14M10 4H4v16h16v-6',
} as const;

function elementOf(node: Node | null): Element | null {
  return node?.nodeType === 1 ? node as Element : node?.parentElement ?? null;
}

function closestAcrossRoots(node: Node | null, selector: string): Element | null {
  let element = elementOf(node);
  while (element) {
    const match = element.closest(selector);
    if (match) return match;
    element = (element.getRootNode() as ShadowRoot).host ?? null;
  }
  return null;
}

function containsPoint(rect: DOMRect, x: number, y: number): boolean {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

/** 只使用前端文本编辑能力；受控编辑器拒绝写入时保留托盘内容。 */
function writeComposer(editor: HTMLElement, text: string): boolean {
  const doc = editor.ownerDocument;
  const previous = readComposer(editor);
  if (isComposerTextMatched(previous, text)) return true;
  editor.focus({ preventScroll: true });
  if (editor.matches('input, textarea')) {
    const field = editor as HTMLInputElement | HTMLTextAreaElement;
    if (field.disabled || field.readOnly) return false;
    // 单行输入框会静默丢弃换行；提前拒绝，避免破坏引用和已有草稿。
    if (field.tagName === 'INPUT' && (!['text', 'search'].includes(field.type) || /[\r\n]/.test(text))) return false;
    const before = new InputEvent('beforeinput', { bubbles: true, composed: true, cancelable: true, inputType: 'insertText', data: text });
    if (!field.dispatchEvent(before)) return isComposerTextMatched(readComposer(editor), text);
    // 原生 setter 能通知受控表单，避免只改到框架维护的实例属性。
    let prototype = Object.getPrototypeOf(field);
    while (prototype && !Object.getOwnPropertyDescriptor(prototype, 'value')?.set) prototype = Object.getPrototypeOf(prototype);
    const setter = prototype && Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
    if (!setter) return false;
    setter.call(field, text);
    field.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: text }));
    return isComposerTextMatched(readComposer(editor), text);
  }
  if (!editor.isContentEditable && !editor.matches('[contenteditable="true"], [contenteditable="plaintext-only"]')) return false;
  if (isLexicalEditorElement(editor)) return writeLexicalEditorText(editor, text);
  const selection = doc.getSelection();
  if (!selection) return false;
  const oldRanges = Array.from({ length: selection.rangeCount }, (_, index) => selection.getRangeAt(index).cloneRange());
  const range = doc.createRange();
  range.selectNodeContents(editor);
  selection.removeAllRanges();
  selection.addRange(range);
  try {
    // 不直接替换富文本 DOM，交由浏览器编辑事务同步宿主编辑状态。
    if (typeof doc.execCommand === 'function') doc.execCommand('insertText', false, text);
    else editor.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, composed: true, cancelable: true, inputType: 'insertText', data: text }));
    if (isComposerTextMatched(readComposer(editor), text)) return true;
    return false;
  } finally {
    if (readComposer(editor) === previous) {
      selection.removeAllRanges();
      for (const saved of oldRanges) if (saved.commonAncestorContainer.isConnected) selection.addRange(saved);
    }
  }
}

function themeCss(options: QuoteTrayOptions): string {
  const mode = options.getThemeMode?.() ?? options.themeMode ?? 'host';
  const preference = options.isDark;
  const hostDark = (typeof preference === 'function' ? preference() : preference)
    ?? globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  const pal = resolveLayer2SurfacePalette(mode, hostDark, options.getAccentPreset?.() ?? options.accentPreset);
  const dark = pal.isDark;
  const bg = opaqueColor(options.resolveBg?.(), pal.panelBg);
  return `
    :host{all:initial;display:block;min-width:0;--bg:${bg};--raised:${pal.surfaceRaised};--selected:${pal.surfaceSelected};--well:${pal.surfaceWell};--border:${pal.border};--border-strong:${pal.borderStrong};--shadow:${pal.shadow};--text:${pal.text};--muted:${pal.muted};--accent:${pal.accent};--accent-fg:${pal.accentFg};--accent-soft:${pal.accentSoft};--ok:${pal.ok};--warn:${pal.warn};--danger:${pal.danger};--warn-bg:color-mix(in srgb, ${pal.warn} 16%, transparent);color:var(--text);font:12px/1.45 system-ui,sans-serif;font-variant-numeric:tabular-nums;color-scheme:${dark ? 'dark' : 'light'}}
    :host([hidden]){display:none!important}*{box-sizing:border-box}button{font:inherit;color:inherit;cursor:pointer;background:var(--bg);border:1px solid var(--border);border-radius:6px;padding:3px 7px;display:inline-flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;transition:transform 120ms cubic-bezier(0.2, 0, 0, 1),opacity 120ms cubic-bezier(0.2, 0, 0, 1)}button:hover{color:var(--accent)}button:active{transform:translateY(1px)}button:focus-visible,[tabindex]:focus-visible{outline:2px solid var(--accent);outline-offset:2px}button:disabled{opacity:.45;cursor:default;transform:none}svg{width:13px;height:13px;flex:none;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
    .panel{background:var(--bg);border:1px solid var(--border-strong);border-radius:12px;box-shadow:var(--shadow);overflow:hidden;pointer-events:auto}.tray{padding:6px;display:flex;flex-direction:column;gap:6px}.chips{display:flex;gap:6px;overflow:auto;overscroll-behavior:contain;padding:2px}.chip{display:flex;align-items:center;gap:4px;flex:none;max-width:100%;border:1px solid var(--border);border-radius:8px;padding:3px 4px;background:var(--raised)}[data-action="remove"]:hover{color:var(--danger)}.chip:hover{border-color:var(--border-strong)}.chip button{background:transparent}.kind-dot{width:6px;height:6px;border-radius:50%;flex:none;background:${pal.isDark ? "#2dd4bf" : "#0d9488"}}.kind-dot[data-kind^="file_"]{background:${pal.isDark ? "#38bdf8" : "#2563eb"}}.kind-dot[data-kind="session_summary"]{background:${pal.isDark ? "#a78bfa" : "#7c3aed"}}.kind-dot[data-kind="stack_trace"]{background:${pal.isDark ? "#fb7185" : "#e11d48"}}.chip .source{border:0;min-width:0;padding:2px;justify-content:flex-start}.label{max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}.icon-button{padding:2px;border:0}.tokens{border-radius:999px;background:var(--well);border:1px solid var(--border);padding:1px 6px;font-variant-numeric:tabular-nums;font-size:11px;color:var(--muted);white-space:nowrap}.toolbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.summary{font-size:11px;color:var(--muted);margin-right:auto;padding:3px 5px;border-radius:6px}.summary.warn{color:var(--warn);background:var(--warn-bg)}.toolbar .accent{background:var(--accent);color:var(--accent-fg);border-color:transparent;border-radius:999px;padding:4px 11px;font-weight:500}.toolbar [data-action="compact"]{background:var(--raised)}
    .preview{display:flex;flex-direction:column;max-height:inherit;animation:qt-enter 110ms cubic-bezier(0.2, 0, 0, 1)}.preview header{display:flex;align-items:center;gap:6px;padding:8px 10px;flex:none}.preview .title{font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}.preview pre{font:12px/1.55 ui-monospace,SFMono-Regular,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;overflow:auto;overscroll-behavior:contain;margin:0;padding:8px 10px;border-top:1px solid var(--border);min-height:0;user-select:text}.preview footer{display:flex;gap:6px;align-items:center;padding:7px 10px;border-top:1px solid var(--border);flex:none}.notice{font-size:11px;color:var(--warn);margin:0;padding:0 4px}.notice:empty{display:none}
    @keyframes qt-enter{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}
    ${options.motionLevel === 'off' ? '*,*::before,*::after{transition:none!important;animation:none!important}' : ''}
    @media(prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}}
  `;
}

/** 独立影子树控制器；只在交互或布局事件发生时工作，空闲无帧循环。@author wangrong */
export class QuoteTrayController {
  private options: QuoteTrayOptions;
  private readonly store: QuoteTrayStore;
  private readonly doc: Document | null;
  private readonly win: Window | null;
  private readonly ime = new ImeCompositionGuard();
  private readonly chipHover = new HoverIntentController({ enterDelayMs: 220, leaveDelayMs: 160 });
  private readonly pathHover = new HoverIntentController({ enterDelayMs: 250, leaveDelayMs: 160 });
  private readonly cleanups: Array<() => void> = [];
  private tray: Surface | null = null;
  private preview: Surface | null = null;
  private dock: HTMLElement | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private mutationObserver: MutationObserver | null = null;
  private themeObserver: MutationObserver | null = null;
  private observedComposer: HTMLElement | null = null;
  private layoutFrame: number | null = null;
  private previewRect: DOMRect | null = null;
  private pathTarget: PathTarget | null = null;
  private lastPathHoverScanMs = 0;
  private lastPathHoverEl: Element | null = null;
  private readonly pathMatchCache = new WeakMap<Element, { text: string; matches: PathLineMatch[] }>();
  private quickLook: { match: PathLineMatch; result: PathLineQuickLookResult } | null = null;
  private previewEpoch = 0;
  private selecting = false;
  private writing = false;
  private disposed = false;

  constructor(opts: QuoteTrayOptions = {}) {
    this.options = { ...opts };
    this.store = new QuoteTrayStore(opts);
    this.doc = typeof document === 'undefined' ? null : document;
    this.win = this.doc?.defaultView ?? null;
    if (!this.doc || !this.win) return;
    // 清理旧版本可能遗留在宿主 DOM 中的划词浮动弹框节点。
    this.doc.getElementById?.(SELECTION_PILL_HOST_ID)?.remove();
    this.cleanups.push(this.ime.attach(this.doc));
    this.listen(this.doc, 'compositionstart', () => { this.hidePreviewPopover(); }, true);
    this.listen(this.doc, 'compositionend', () => this.requestLayout(), true);
    this.listen(this.doc, 'pointerdown', (event) => this.onPointerDown(event as PointerEvent), true);
    this.listen(this.doc, 'pointerup', () => { this.selecting = false; }, true);
    this.listen(this.doc, 'pointercancel', () => { this.selecting = false; }, true);
    this.listen(this.doc, 'pointermove', (event) => this.onPathHover(event as PointerEvent), { passive: true });
    this.listen(this.doc, 'pointerout', (event) => { if (!(event as PointerEvent).relatedTarget) this.hidePreviewPopover(); });
    this.listen(this.doc, 'keydown', (event) => {
      if ((event as KeyboardEvent).key === 'Escape' && !this.ime.isComposing()) this.hidePreviewPopover();
    }, true);
    this.listen(this.doc, 'focusin', () => { this.requestLayout(); });
    this.listen(this.doc, 'scroll', (event) => {
      if (!closestAcrossRoots(event.target as Node, PLUGIN_SELECTOR)) { this.hidePreviewPopover(); this.requestLayout(); }
    }, { capture: true, passive: true });
    this.listen(this.win, 'resize', () => { this.hidePreviewPopover(); this.requestLayout(); });
    this.listen(this.win, 'blur', () => { this.selecting = false; this.hidePreviewPopover(); });
    this.listen(this.doc, 'visibilitychange', () => { if (this.doc?.hidden) this.hidePreviewPopover(); });
    if (this.win.visualViewport) {
      this.listen(this.win.visualViewport, 'resize', () => { this.hidePreviewPopover(); this.requestLayout(); });
      this.listen(this.win.visualViewport, 'scroll', () => { this.hidePreviewPopover(); this.requestLayout(); });
    }
    const media = this.win.matchMedia?.('(prefers-color-scheme: dark)');
    if (media) this.listen(media, 'change', () => this.refreshTheme());
    this.attachObservers();
  }

  addChip(input: QuoteChipInput): QuoteChipItem {
    if (this.disposed) throw new Error('Quote tray has been disposed');
    const chip = this.store.addChip(input);
    this.changed();
    return chip;
  }

  removeChip(id: string): boolean {
    if (this.disposed || !this.store.removeChip(id)) return false;
    this.hidePreviewPopover();
    this.changed();
    return true;
  }

  moveChip(id: string, dir: 'left' | 'right'): boolean {
    if (this.disposed || !this.store.moveChip(id, dir)) return false;
    this.hidePreviewPopover();
    this.changed();
    return true;
  }

  compactAll(maxCharsPerChip?: number): QuoteCompactResult {
    const result = this.store.compactAll(maxCharsPerChip);
    if (!this.disposed) { this.hidePreviewPopover(); this.changed(); }
    return result;
  }

  getChips(): QuoteChipItem[] { return this.store.getChips(); }
  getSummary(): QuoteTraySummary { return this.store.getSummary(); }
  expandToComposer(): boolean { return this.flushToComposer().ok; }

  flushToComposer(): QuoteFlushResult & { ok: boolean } {
    const editor = this.findComposer();
    const chips = this.store.getChips();
    const text = joinComposerText(editor ? readComposer(editor) : '', formatQuoteChipsMarkdown(chips));
    const failed = { ok: false, text, flushedCount: 0, flushedTokens: 0 };
    if (this.disposed || this.writing || this.ime.isComposing() || !editor) return failed;
    if (!chips.length) return { ...failed, ok: true };
    if (!this.writeText(editor, text)) return failed;
    // 输入事件可能同步新增引用；只移除本次写入快照中仍未变化的条目。
    const currentChips = new Map(this.store.getChips().map((chip) => [chip.id, chip]));
    for (const chip of chips) {
      const current = currentChips.get(chip.id);
      if (current?.content === chip.content && current.createdAtMs === chip.createdAtMs) this.store.removeChip(chip.id);
    }
    this.hidePreviewPopover();
    this.changed();
    return { ok: true, text, flushedCount: chips.length, flushedTokens: chips.reduce((sum, chip) => sum + chip.estTokens, 0) };
  }

  updateOptions(opts: Partial<QuoteTrayOptions>): void {
    if (this.disposed) return;
    const appearanceOnly = Object.entries(opts).every(([key, value]) => ['themeMode', 'accentPreset', 'isDark'].includes(key) || this.options[key as keyof QuoteTrayOptions] === value);
    this.options = { ...this.options, ...opts };
    // 仅换肤时保留选区、悬停预览和引用节点，不触发选择读取或布局测量。
    if (appearanceOnly) { this.refreshTheme(); return; }
    this.store.setWarnTokenThreshold(this.options.warnTokenThreshold);
    this.hidePreviewPopover();
    this.refreshTheme();
    this.ime.scheduleOrRun(() => {
      this.renderTray();
    });
  }

  hidePreviewPopover(): void {
    this.previewEpoch++;
    this.chipHover.activate('');
    this.pathHover.activate('');
    this.pathTarget = null;
    this.quickLook = null;
    this.previewRect = null;
    if (this.preview) this.preview.host.hidden = true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.hidePreviewPopover();
    this.chipHover.destroy();
    this.pathHover.destroy();
    this.ime.reset();
    if (this.layoutFrame !== null) this.win?.cancelAnimationFrame(this.layoutFrame);
    this.layoutFrame = null;
    this.resizeObserver?.disconnect();
    this.mutationObserver?.disconnect();
    this.themeObserver?.disconnect();
    this.resizeObserver = this.mutationObserver = this.themeObserver = null;
    for (const cleanup of this.cleanups.splice(0)) cleanup();
    for (const surface of [this.tray, this.preview]) surface?.host.remove();
    this.tray = this.preview = null;
    // 协调容器可能仍有其他插件子栏，只有确实为空才移除。
    if (this.dock && !this.dock.hasChildNodes()) this.dock.remove();
    this.dock = this.observedComposer = null;
    this.store.clear();
    this.options = {};
  }

  private listen(target: EventTarget, type: string, callback: EventListener, options?: boolean | AddEventListenerOptions): void {
    target.addEventListener(type, callback, options);
    this.cleanups.push(() => target.removeEventListener(type, callback, options));
  }

  private report(message: string): void {
    if (this.disposed) return;
    const notice = this.tray?.panel.querySelector<HTMLElement>('.notice');
    if (notice) notice.textContent = message;
    try { this.options.onError?.(message); } catch { /* 回调失败不能影响编辑器与清理流程。 */ }
  }

  private changed(): void {
    this.ime.scheduleOrRun(() => { if (!this.disposed) this.renderTray(); });
    try { this.options.onChange?.(this.getChips(), this.getSummary()); }
    catch { this.report(cdpT('引用变更回调未完成，内容仍保留在托盘中', 'Quote update callback failed; chips kept in tray')); }
  }

  private invoke(callback: () => void | Promise<void>): void {
    try { void Promise.resolve(callback()).catch(() => this.report(cdpT('操作未完成，请重试', 'Action failed. Please try again.'))); }
    catch { this.report(cdpT('操作未完成，请重试', 'Action failed. Please try again.')); }
  }

  private findComposer(): HTMLElement | null {
    if (this.disposed || !this.doc) return null;
    const usable = (editor: HTMLElement) => {
      const rect = editor.getBoundingClientRect();
      return editor.isConnected && rect.width > 0 && rect.height > 0 && !editor.closest(`${PLUGIN_SELECTOR}, ${SIDE_PANEL_SELECTOR}, ${PORTAL_SELECTOR}`)
        && !editor.matches(':disabled, [readonly], [aria-disabled="true"]');
    };
    try {
      if (this.options.getComposer) {
        const editor = this.options.getComposer();
        return editor && usable(editor) ? editor : null;
      }
      for (const box of this.doc.querySelectorAll<HTMLElement>(COMPOSER_SELECTOR)) {
        const editor = Array.from(box.querySelectorAll<HTMLElement>(`${EDITOR_SELECTOR}, input`)).find(usable);
        if (editor) return editor;
      }
      return Array.from(this.doc.querySelectorAll<HTMLElement>(EDITOR_SELECTOR)).find(usable) ?? null;
    } catch { this.report(cdpT('未能定位输入框', 'Could not find composer input')); return null; }
  }

  private writeText(editor: HTMLElement, text: string): boolean {
    if (this.writing || this.ime.isComposing() || this.disposed) return false;
    this.writing = true;
    try {
      const ok = writeComposer(editor, text);
      const liveEditor = this.findComposer();
      if (!ok || !liveEditor || !isComposerTextMatched(readComposer(liveEditor), text)) {
        this.report(cdpT('输入框未确认写入，引用仍保留在托盘中', 'Composer write not confirmed; quotes kept in tray'));
        return false;
      }
      return true;
    } catch { this.report(cdpT('输入框写入失败，引用仍保留在托盘中', 'Failed to write to composer; quotes kept in tray')); return false; }
    finally { this.writing = false; }
  }

  private attachObservers(): void {
    if (!this.doc) return;
    if (typeof ResizeObserver !== 'undefined') this.resizeObserver = new ResizeObserver(() => this.requestLayout());
    if (typeof MutationObserver === 'undefined') return;
    this.mutationObserver = new MutationObserver((records) => {
      // 0 条引用且托盘隐藏时，流式正文变更无需调度布局测量
      if (!this.tray || this.tray.host.hidden) return;
      if (records.some((record) => (record.target as Element).id === 'agy-prism-l2-mascot-host')) this.requestLayout();
      else if (records.some((record) => record.type !== 'attributes' && !closestAcrossRoots(record.target, PLUGIN_SELECTOR))) this.requestLayout();
    });
    if (this.doc.body) this.mutationObserver.observe(this.doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden', 'data-hidden'] });
    this.themeObserver = new MutationObserver(() => this.refreshTheme());
    for (const element of [this.doc.documentElement, this.doc.body]) {
      if (element) this.themeObserver.observe(element, { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-color-mode'] });
    }
  }

  private requestLayout(): void {
    if (this.disposed || !this.win || this.layoutFrame !== null) return;
    this.layoutFrame = this.win.requestAnimationFrame(() => {
      this.layoutFrame = null;
      if (!this.disposed) this.positionDock();
    });
  }

  private refreshTheme(): void {
    if (this.disposed) return;
    const css = themeCss(this.options);
    // 宿主主题观察器与显式热更新可能在同一轮触发，相同样式只写一次。
    for (const surface of [this.tray, this.preview]) if (surface && surface.style.textContent !== css) surface.style.textContent = css;
  }

  private createSurface(id: string, className: string, parent?: HTMLElement): Surface | null {
    if (!this.doc?.body || this.doc.getElementById(id)) return null;
    const host = this.doc.createElement('div');
    host.id = id;
    host.hidden = true;
    host.style.cssText = parent ? 'pointer-events:auto;min-width:0;width:100%;' : 'position:fixed;pointer-events:auto;z-index:2147483646;';
    const shadow = host.attachShadow({ mode: 'open' });
    const style = this.doc.createElement('style');
    style.textContent = themeCss(this.options);
    const panel = this.doc.createElement('section');
    panel.className = `panel ${className}`;
    shadow.append(style, panel);
    (parent ?? this.doc.body).append(host);
    return { host, shadow, style, panel };
  }

  private icon(name: keyof typeof ICON_PATHS): SVGSVGElement {
    const svg = this.doc!.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = this.doc!.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', ICON_PATHS[name]);
    svg.append(path);
    return svg;
  }

  private button(action: string, label: string, icon?: keyof typeof ICON_PATHS, iconOnly = false): HTMLButtonElement {
    const button = this.doc!.createElement('button');
    button.type = 'button';
    button.dataset.action = action;
    button.title = label;
    button.setAttribute('aria-label', label);
    if (icon) button.append(this.icon(icon));
    if (iconOnly) button.className = 'icon-button';
    else button.append(this.doc!.createTextNode(label));
    return button;
  }

  private ensureTray(): Surface | null {
    if (this.tray && this.dock?.isConnected && this.tray.host.parentElement === this.dock) return this.tray;
    if (!this.doc?.body) return null;
    const existingTray = this.doc.getElementById(QUOTE_TRAY_HOST_ID);
    if (existingTray && existingTray !== this.tray?.host) return null;
    let dock = this.doc.getElementById(COMPOSER_DOCK_HOST_ID);
    if (dock && dock.parentElement !== this.doc.body) return null;
    if (!dock) {
      dock = this.doc.createElement('div');
      dock.id = COMPOSER_DOCK_HOST_ID;
      this.doc.body.append(dock);
    }
    // 样式只落在插件自己的协调容器，不改动宿主布局祖先；统一与草稿队列采用相同 z-index 与 bottom 定位协同。
    Object.assign(dock.style, { position: 'fixed', pointerEvents: 'none', display: 'flex', flexDirection: 'column', gap: '6px', zIndex: '2147483600' });
    this.dock = dock;
    this.resizeObserver?.observe(dock);
    if (this.tray) { dock.append(this.tray.host); return this.tray; }
    this.tray = this.createSurface(QUOTE_TRAY_HOST_ID, 'tray', dock);
    if (!this.tray) return null;
    this.tray.panel.setAttribute('aria-label', cdpT('引用托盘', 'Quote Tray'));
    this.listen(this.tray.shadow, 'click', (event) => this.onTrayClick(event));
    this.listen(this.tray.shadow, 'pointerover', (event) => this.onChipEnter(event as PointerEvent));
    this.listen(this.tray.shadow, 'pointerout', (event) => this.onChipLeave(event as PointerEvent));
    this.listen(this.tray.shadow, 'focusin', (event) => this.onChipEnter(event as FocusEvent));
    this.listen(this.tray.shadow, 'focusout', (event) => this.onChipLeave(event as FocusEvent));
    this.listen(this.tray.shadow, 'keydown', (event) => {
      const key = event as KeyboardEvent;
      const row = elementOf(event.target as Node)?.closest<HTMLElement>('[data-chip-id]');
      if (!row || !key.altKey || this.ime.isComposing() || !['ArrowLeft', 'ArrowRight'].includes(key.key)) return;
      key.preventDefault();
      this.moveChip(row.dataset.chipId!, key.key === 'ArrowLeft' ? 'left' : 'right');
      this.focusChip(row.dataset.chipId!);
    });
    return this.tray;
  }

  private shortLabel(chip: QuoteChipItem): string {
    if (!chip.sourcePath) return chip.label || quoteKindLabel(chip.kind);
    const name = chip.sourcePath.split(/[\\/]/).pop() || chip.sourcePath;
    return chipSource({ ...chip, sourcePath: name });
  }

  private renderTray(): void {
    if (this.disposed) return;
    const chips = this.options.quoteTrayEnabled === false ? [] : this.getChips();
    if (!chips.length) {
      if (this.tray) { this.tray.host.hidden = true; this.tray.host.remove(); }
      if (this.dock) {
        this.resizeObserver?.unobserve(this.dock);
        if (!this.dock.hasChildNodes()) this.dock.remove();
        this.dock = null;
      }
      if (this.observedComposer) this.resizeObserver?.unobserve(this.observedComposer);
      this.observedComposer = null;
      return;
    }
    const tray = this.ensureTray();
    if (!tray || !this.doc) return;
    const list = this.doc.createElement('div');
    list.className = 'chips';
    list.setAttribute('role', 'list');
    chips.forEach((chip, index) => {
      const row = this.doc!.createElement('div');
      row.className = 'chip'; row.dataset.chipId = chip.id; row.setAttribute('role', 'listitem');
      const name = this.button('preview', this.shortLabel(chip));
      name.className = 'source'; name.replaceChildren(this.icon(chip.kind.startsWith('file') ? 'file' : chip.kind === 'session_summary' ? 'history' : chip.kind === 'stack_trace' ? 'stack' : 'quote'));
      const label = this.doc!.createElement('span'); label.className = 'label'; label.textContent = this.shortLabel(chip); name.append(label);
      const badge = this.doc!.createElement('span'); badge.className = 'tokens'; badge.textContent = `~${chip.estTokens.toLocaleString()} tok`;
      const left = this.button('left', cdpT('向左移动', 'Move left'), 'left', true); left.disabled = index === 0;
      const right = this.button('right', cdpT('向右移动', 'Move right'), 'right', true); right.disabled = index === chips.length - 1;
      const dot = this.doc!.createElement('span'); dot.className = 'kind-dot'; dot.dataset.kind = chip.kind; dot.setAttribute('aria-hidden', 'true');
      row.append(dot, name, badge, left, right, this.button('remove', cdpT('移除引用', 'Remove quote'), 'close', true)); list.append(row);
    });
    const summary = this.getSummary();
    const toolbar = this.doc.createElement('div'); toolbar.className = 'toolbar';
    const total = this.doc.createElement('span'); total.className = `summary${summary.isOverBudget ? ' warn' : ''}`;
    total.setAttribute('role', 'status'); total.setAttribute('aria-live', 'polite');
    total.textContent = cdpT(
      `${summary.count} 条引用 · ~${summary.totalTokens.toLocaleString()} tok${summary.isOverBudget ? ' · 建议精简' : ''}`,
      `${summary.count} quotes · ~${summary.totalTokens.toLocaleString()} tok${summary.isOverBudget ? ' · Consider compacting' : ''}`
    );
    const expand = this.button('expand', cdpT('展开写入输入框', 'Insert into Composer'), 'write'); expand.className = 'accent';
    toolbar.append(total, this.button('compact', cdpT('一键精简', 'Compact All'), 'compact'), expand);
    const notice = this.doc.createElement('p'); notice.className = 'notice'; notice.setAttribute('role', 'status');
    tray.panel.replaceChildren(list, toolbar, notice);
    this.positionDock();
  }

  private onTrayClick(event: Event): void {
    if (this.ime.isComposing()) return;
    const button = elementOf(event.target as Node)?.closest<HTMLButtonElement>('button[data-action]');
    if (!button || button.disabled) return;
    const id = button.closest<HTMLElement>('[data-chip-id]')?.dataset.chipId;
    const action = button.dataset.action;
    if (action === 'compact') this.compactAll();
    else if (action === 'expand') this.expandToComposer();
    else if (id && action === 'remove') this.removeChip(id);
    else if (id && (action === 'left' || action === 'right')) { this.moveChip(id, action); this.focusChip(id); }
    else if (id && action === 'preview') this.showChipPreview(id, button.getBoundingClientRect());
  }

  private focusChip(id: string): void {
    const row = Array.from(this.tray?.panel.querySelectorAll<HTMLElement>('[data-chip-id]') ?? []).find((item) => item.dataset.chipId === id);
    row?.querySelector<HTMLButtonElement>('.source')?.focus({ preventScroll: true });
  }

  private onChipEnter(event: PointerEvent | FocusEvent): void {
    if (this.ime.isComposing()) return;
    const row = elementOf(event.target as Node)?.closest<HTMLElement>('[data-chip-id]');
    if (!row || (event.relatedTarget instanceof Node && row.contains(event.relatedTarget))) return;
    this.pathHover.activate('');
    this.chipHover.enter(row.dataset.chipId!, () => {
      if (!this.disposed && row.isConnected && !this.ime.isComposing()) this.showChipPreview(row.dataset.chipId!, row.getBoundingClientRect());
    });
  }

  private onChipLeave(event: PointerEvent | FocusEvent): void {
    const row = elementOf(event.target as Node)?.closest<HTMLElement>('[data-chip-id]');
    if (row && event.relatedTarget instanceof Node && row.contains(event.relatedTarget)) return;
    this.chipHover.leave(() => this.hidePreviewPopover());
  }

  private viewport(): { left: number; top: number; width: number; height: number } {
    const visual = this.win?.visualViewport;
    return { left: visual?.offsetLeft ?? 0, top: visual?.offsetTop ?? 0, width: visual?.width ?? this.win?.innerWidth ?? 1024, height: visual?.height ?? this.win?.innerHeight ?? 768 };
  }

  private positionDock(): void {
    if (!this.tray || !this.dock || this.disposed || this.ime.isComposing()) return;
    const editor = this.findComposer();
    if (editor !== this.observedComposer) {
      if (this.observedComposer) this.resizeObserver?.unobserve(this.observedComposer);
      this.observedComposer = editor;
      if (editor) this.resizeObserver?.observe(editor);
    }
    if (!editor || this.options.quoteTrayEnabled === false || !this.getSummary().count) { this.tray.host.hidden = true; return; }
    const anchor = editor.closest<HTMLElement>(COMPOSER_SELECTOR) ?? editor;
    const rect = anchor.getBoundingClientRect();
    const view = this.viewport();
    if (rect.bottom < view.top || rect.top > view.top + view.height) { this.tray.host.hidden = true; return; }
    this.tray.host.hidden = false;
    const position = computeComposerDockPosition({ viewportLeft: view.left, viewportTop: view.top,
      viewportWidth: view.width, viewportHeight: view.height, innerHeight: this.win?.innerHeight ?? view.height,
      anchorRect: rect, dockHeight: this.dock.getBoundingClientRect().height, mascotRects: visibleMascotRects(this.doc!) });
    if (this.dock.style.top) this.dock.style.removeProperty('top');
    for (const key of ['left', 'bottom', 'width'] as const) {
      const value = `${position[key]}px`;
      if (this.dock.style[key] !== value) this.dock.style[key] = value;
    }
  }

  private placeFloating(surface: Surface, anchor: DOMRect, above: boolean): void {
    const view = this.viewport();
    const width = Math.max(1, view.width - 16);
    const availableAbove = Math.max(0, anchor.top - view.top - 14);
    const availableBelow = Math.max(0, view.top + view.height - anchor.bottom - 14);
    surface.host.style.maxWidth = `${width}px`;
    if (surface === this.preview) surface.host.style.width = `${Math.min(440, width)}px`;
    surface.host.style.maxHeight = `${Math.min(400, Math.max(30, availableAbove, availableBelow))}px`;
    surface.host.hidden = false;
    const rect = surface.host.getBoundingClientRect();
    const useAbove = above ? availableAbove >= rect.height || availableAbove > availableBelow : availableBelow < rect.height && availableAbove > availableBelow;
    const left = anchor.left + anchor.width / 2 - rect.width / 2;
    const top = useAbove ? anchor.top - rect.height - 6 : anchor.bottom + 6;
    surface.host.style.left = `${Math.max(view.left + 8, Math.min(left, view.left + view.width - rect.width - 8))}px`;
    surface.host.style.top = `${Math.max(view.top + 8, Math.min(top, view.top + view.height - rect.height - 8))}px`;
  }

  private onPointerDown(event: PointerEvent): void {
    if (closestAcrossRoots(event.target as Node, PLUGIN_SELECTOR)) return;
    this.selecting = event.button === 0;
    this.hidePreviewPopover();
  }

  private ensurePreview(): Surface | null {
    if (this.preview) return this.preview;
    this.preview = this.createSurface(QUOTE_PREVIEW_HOST_ID, 'preview');
    if (!this.preview) return null;
    this.preview.panel.setAttribute('role', 'dialog'); this.preview.panel.setAttribute('aria-label', cdpT('引用预览', 'Quote Preview'));
    this.listen(this.preview.host, 'pointerenter', () => { this.chipHover.cancel(); this.pathHover.cancel(); });
    this.listen(this.preview.host, 'pointerleave', () => this.leavePreview());
    this.listen(this.preview.shadow, 'focusin', () => { this.chipHover.cancel(); this.pathHover.cancel(); });
    this.listen(this.preview.shadow, 'focusout', (event) => {
      if (!this.preview?.shadow.contains((event as FocusEvent).relatedTarget as Node | null)) this.leavePreview();
    });
    this.listen(this.preview.shadow, 'click', (event) => this.onPreviewClick(event));
    return this.preview;
  }

  private leavePreview(): void {
    this.chipHover.leave(() => this.hidePreviewPopover());
    this.pathHover.leave(() => this.hidePreviewPopover());
  }

  private renderPreview(title: string, content: string, rect: DOMRect, tokens?: number, pathActions = false, iconKind: 'quote' | 'file' = pathActions ? 'file' : 'quote'): void {
    if (this.disposed || this.ime.isComposing() || !this.doc) return;
    const preview = this.ensurePreview();
    if (!preview) return;
    this.previewRect = rect;
    const header = this.doc.createElement('header');
    const name = this.doc.createElement('span'); name.className = 'title'; name.textContent = title; name.title = title;
    header.append(this.icon(iconKind), name, this.button('close', cdpT('关闭预览', 'Close preview'), 'close', true));
    const body = this.doc.createElement('pre'); body.textContent = content; body.tabIndex = 0;
    const footer = this.doc.createElement('footer');
    if (tokens !== undefined) {
      const badge = this.doc.createElement('span'); badge.className = 'tokens'; badge.textContent = `~${tokens.toLocaleString()} tok`; footer.append(badge);
    }
    if (pathActions) {
      footer.append(this.button('add-path', cdpT('加入引用', 'Add Quote'), 'quote'));
      if (this.options.onOpenQuickLook) footer.append(this.button('open-path', cdpT('打开快览', 'Open Quick Look'), 'open'));
    }
    preview.panel.replaceChildren(header, body, ...(footer.hasChildNodes() ? [footer] : []));
    this.placeFloating(preview, rect, !pathActions);
  }

  private showChipPreview(id: string, rect: DOMRect): void {
    const chip = this.getChips().find((item) => item.id === id);
    if (!chip || this.ime.isComposing()) return;
    this.previewEpoch++;
    this.quickLook = null;
    this.pathTarget = null;
    this.pathHover.activate('');
    this.chipHover.activate(id);
    this.renderPreview(chipSource(chip) || chip.label, chip.content, rect, chip.estTokens);
  }

  private onPreviewClick(event: Event): void {
    if (this.ime.isComposing()) return;
    const action = elementOf(event.target as Node)?.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (action === 'close') { this.hidePreviewPopover(); return; }
    const quickLook = this.quickLook;
    if (!quickLook) return;
    if (action === 'add-path') {
      const { match, result } = quickLook;
      this.addChip({ kind: 'file_lines', label: result.label, sourcePath: result.sourcePath ?? match.path,
        startLine: result.startLine ?? match.line, endLine: result.endLine ?? match.endLine, content: result.content });
      this.hidePreviewPopover();
    } else if (action === 'open-path' && this.options.onOpenQuickLook) {
      this.invoke(() => this.options.onOpenQuickLook!({ ...quickLook.match }, { ...quickLook.result }));
    }
  }

  private onPathHover(event: PointerEvent): void {
    if (!this.options.onPathLineQuickLook || this.disposed || this.ime.isComposing() || this.selecting || event.buttons) return;
    const element = elementOf(event.target as Node);
    if (!element) return;
    if (closestAcrossRoots(element, `#${QUOTE_PREVIEW_HOST_ID}`)) return;
    if (closestAcrossRoots(element, BLOCKED_SELECTOR)) { this.leavePath(); return; }
    let root: Element | null;
    try { root = this.options.getMessageRoot ? this.options.getMessageRoot() : element.closest(MESSAGE_SELECTOR); }
    catch { this.leavePath(); return; }
    if (!root?.contains(element)) { this.leavePath(); return; }
    if (this.pathTarget?.element.isConnected && containsPoint(this.pathTarget.rect, event.clientX, event.clientY)) return;
    // 在同一元素上高频滑动且尚未命中路径时做 60ms 节流，避免每秒数百次 TreeWalker + Range.getClientRects 回流
    const now = Date.now();
    if (!this.pathTarget && element === this.lastPathHoverEl && now - this.lastPathHoverScanMs < 60) return;
    this.lastPathHoverEl = element;
    this.lastPathHoverScanMs = now;
    const target = this.pathAtPoint(element, root, event.clientX, event.clientY);
    if (!target) { this.leavePath(); return; }
    if (target.key === this.pathTarget?.key && target.element === this.pathTarget.element) return;
    this.hidePreviewPopover();
    this.pathTarget = target;
    this.chipHover.activate('');
    this.pathHover.enter(target.key, () => { if (this.pathTarget === target) this.requestPathPreview(target); });
  }

  private leavePath(): void {
    if (!this.pathTarget) return;
    this.pathTarget = null;
    this.pathHover.leave(() => this.hidePreviewPopover());
  }

  private pathAtPoint(element: Element, root: Element, x: number, y: number): PathTarget | null {
    if (!this.doc) return null;
    // 宿主文件链接胶囊的可见文案常为短文件名或纯行号，优先解析其真实 data-uri / file:// 路径。
    const capsule = element.closest('[data-uri], a[href^="file://"]');
    if (capsule && root.contains(capsule)) {
      const rawUri = (capsule.getAttribute('data-uri') || capsule.getAttribute('href') || '').trim();
      if (rawUri) {
        const match = extractFileUriPathLineMatch(rawUri, capsule.textContent ?? '');
        if (!match) return null;
        const rects = typeof capsule.getClientRects === 'function' ? Array.from(capsule.getClientRects()) : [];
        const rect = rects.find((item) => containsPoint(item, x, y)) ?? capsule.getBoundingClientRect();
        return containsPoint(rect, x, y)
          ? { match, element: capsule, rect, key: `uri:${match.path}:${match.line}:${match.endLine ?? ''}` }
          : null;
      }
    }
    const block = element.closest('code, pre, a, p, li') ?? element;
    const scope = root.contains(block) ? block : element;
    const nodes: Array<{ node: Text; start: number; end: number }> = [];
    let text = '';
    const walker = this.doc.createTreeWalker(scope, 4, { acceptNode: (node) => closestAcrossRoots(node, BLOCKED_SELECTOR) ? 2 : 1 });
    let node = walker.nextNode();
    // 有界读取单个文本块；不会为了鼠标移动扫描整个会话。
    while (node && text.length <= 24000) {
      const value = node.textContent ?? '';
      nodes.push({ node: node as Text, start: text.length, end: text.length + value.length }); text += value;
      node = walker.nextNode();
    }
    if (text.length > 24000) return null;
    const cached = this.pathMatchCache.get(scope);
    const matches = cached && cached.text === text ? cached.matches : extractPathLineMatches(text);
    if (!cached || cached.text !== text) this.pathMatchCache.set(scope, { text, matches });
    for (const match of matches) {
      const start = nodes.find((item) => item.start <= match.index && item.end > match.index);
      const end = nodes.find((item) => item.start < match.endIndex && item.end >= match.endIndex);
      if (!start || !end) continue;
      const range = this.doc.createRange(); range.setStart(start.node, match.index - start.start); range.setEnd(end.node, match.endIndex - end.start);
      const rect = Array.from(range.getClientRects()).find((item) => containsPoint(item, x, y));
      if (rect) return { match, element: scope, rect, key: `${match.index}:${match.raw}` };
    }
    return null;
  }

  private requestPathPreview(target: PathTarget): void {
    const request = this.options.onPathLineQuickLook;
    if (!request || this.disposed || this.ime.isComposing() || !target.element.isConnected) return;
    const epoch = ++this.previewEpoch;
    this.quickLook = null;
    this.renderPreview(target.match.raw, cdpT('正在读取片段…', 'Loading snippet...'), target.rect, undefined, false, 'file');
    // 每次关闭、换目标或销毁都会推进代次，迟到结果不能重开浮窗。
    const accepts = () => !this.disposed && !this.ime.isComposing() && this.previewEpoch === epoch && target.element.isConnected && Boolean(this.preview && !this.preview.host.hidden);
    let response: ReturnType<NonNullable<QuoteTrayOptions['onPathLineQuickLook']>>;
    try { response = request({ ...target.match }); }
    catch { if (accepts()) this.renderPreview(target.match.raw, cdpT('暂时无法读取此片段', 'Unable to load snippet'), target.rect, undefined, false, 'file'); return; }
    void Promise.resolve(response).then((result) => {
      if (!accepts()) return;
      if (!result || result.ok === false || typeof result.content !== 'string') {
        this.renderPreview(target.match.raw, result?.error || cdpT('暂无可预览的片段', 'No preview available'), target.rect, undefined, false, 'file'); return;
      }
      this.quickLook = { match: { ...target.match }, result: { ...result } };
      this.renderPreview(result.label || target.match.raw, result.content, target.rect, estimateTokenCount(result.content), true, 'file');
    }).catch(() => { if (accepts()) this.renderPreview(target.match.raw, cdpT('暂时无法读取此片段', 'Unable to load snippet'), target.rect, undefined, false, 'file'); });
  }
}
