// Layer 2 富文本输入框（Lexical / input / textarea）读写与停靠定位公共工具

export interface LexicalLikeEditor {
  _commands?: Map<unknown, unknown>;
  dispatchCommand?: (command: unknown, payload: unknown) => unknown;
  update?: (fn: () => void, options?: { discrete: boolean }) => void;
  getEditorState?: () => {
    toJSON?: () => unknown;
    _nodeMap?: Map<string, { clear?: () => void; select?: () => void; getType?: () => string; __type?: string }>;
    _selection?: {
      insertRawText?: (text: string) => void;
      insertText?: (text: string) => void;
    };
  };
}

export interface LexicalEditorElement extends HTMLElement {
  __lexicalEditor?: LexicalLikeEditor;
}

const STRUCTURED_TAG_NAMES = new Set(['OL', 'UL', 'LI', 'BLOCKQUOTE', 'PRE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HR', 'TABLE', 'IMG']);
const STRUCTURED_ROLES = new Set(['list', 'listitem', 'checkbox']);
const EMPTY_LEXICAL_NODE_TYPES = new Set(['root', 'paragraph', 'text', 'linebreak']);

/** 统一浏览器富文本读回差异，只用于校验与拼接，不修改实际正文。@author wangrong */
export function readComposer(editor: HTMLElement): string {
  if (editor.matches('input, textarea')) return (editor as HTMLInputElement | HTMLTextAreaElement).value;
  return (editor.innerText ?? editor.textContent ?? '').replace(/\r\n?/g, '\n').replace(/\u200b/g, '');
}

function isPlaceholderContainer(el: Element): boolean {
  if (el.getAttribute?.('aria-hidden') === 'true' || el.getAttribute?.('data-placeholder') !== null) return true;
  const cls = el.getAttribute?.('class') ?? (el as HTMLElement).className ?? '';
  return typeof cls === 'string' && /\bplaceholder\b/i.test(cls);
}

/** 检测富文本编辑器是否包含 Markdown 快捷转换后的结构化内容（如 `1. ` 转为 `<ol><li>`），避免被误判为已清空。@author wangrong */
export function hasStructuredComposerContent(editor: HTMLElement | null): boolean {
  if (!editor || editor.matches?.('textarea,input')) return false;
  const stack: Element[] = editor.children ? [...editor.children] : [];
  let visited = 0;
  while (stack.length > 0 && visited < 200) {
    const node = stack.pop()!;
    visited++;
    if (isPlaceholderContainer(node)) continue;
    const tag = (node.tagName ?? '').toUpperCase();
    if (STRUCTURED_TAG_NAMES.has(tag)) return true;
    if (tag === 'INPUT' && (node.getAttribute?.('type') ?? '').toLowerCase() === 'checkbox') return true;
    const role = (node.getAttribute?.('role') ?? '').toLowerCase();
    if (STRUCTURED_ROLES.has(role)) return true;
    if (
      node.getAttribute?.('data-lexical-decorator') === 'true' ||
      node.getAttribute?.('data-list-type') !== null ||
      node.getAttribute?.('data-mention') !== null ||
      node.getAttribute?.('data-lexical-mention') !== null
    ) return true;
    if (node.children?.length) {
      for (let i = 0; i < node.children.length; i++) stack.push(node.children[i]);
    }
  }
  const nodeMap = (editor as LexicalEditorElement).__lexicalEditor?.getEditorState?.()?._nodeMap;
  if (nodeMap) {
    for (const node of nodeMap.values()) {
      const type = typeof node?.getType === 'function' ? node.getType() : node?.__type;
      if (typeof type === 'string' && type && !EMPTY_LEXICAL_NODE_TYPES.has(type)) return true;
    }
  }
  return false;
}

export function isLexicalEditorElement(editor: HTMLElement): boolean {
  return editor.getAttribute('data-lexical-editor') === 'true' || Boolean((editor as LexicalEditorElement).__lexicalEditor);
}

export function findLexicalCommand(lex: LexicalLikeEditor | undefined, type: string): unknown {
  for (const key of lex?._commands?.keys?.() ?? []) {
    if ((key as { type?: unknown } | null)?.type === type || String(key) === type) return key;
  }
  return undefined;
}

export function flushLexical(lex: LexicalLikeEditor | undefined): void {
  if (typeof lex?.update === 'function') lex.update(() => {}, { discrete: true });
}

export function clearLexicalEditorSync(editor: HTMLElement): boolean {
  const lex = (editor as LexicalEditorElement).__lexicalEditor;
  const empty = () => !readComposer(editor).trim() && !hasStructuredComposerContent(editor);
  if (empty()) return true;
  try {
    if (lex?.update && lex.getEditorState) lex.update(() => {
      const root = lex.getEditorState?.()?._nodeMap?.get('root');
      root?.clear?.();
      root?.select?.();
    }, { discrete: true });
  } catch { /* 当前事务不可用时继续尝试命令通道。 */ }
  if (empty()) return true;
  try {
    const command = findLexicalCommand(lex, 'CLEAR_EDITOR_COMMAND');
    if (command !== undefined) lex?.dispatchCommand?.(command, undefined);
    flushLexical(lex);
  } catch { /* 命令未注册或拒绝时保留最终兼容回退。 */ }
  if (empty()) return true;
  try {
    editor.focus({ preventScroll: true });
    editor.ownerDocument.execCommand?.('selectAll', false);
    editor.ownerDocument.execCommand?.('delete', false);
    flushLexical(lex);
  } catch { /* 只以读回内容确认清空结果。 */ }
  return empty();
}

export function writeLexicalEditorText(editor: HTMLElement, text: string): boolean {
  const lex = (editor as LexicalEditorElement).__lexicalEditor;
  const matched = () => isComposerTextMatched(readComposer(editor), text);
  if (matched()) return true;
  if (!clearLexicalEditorSync(editor)) return false;
  if (!text) return matched();
  const placeCaret = () => {
    editor.focus({ preventScroll: true });
    const range = editor.ownerDocument.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    const selection = editor.ownerDocument.getSelection();
    selection?.removeAllRanges(); selection?.addRange(range);
  };
  // 每条回退通道开始前清除部分写入，避免失败事务导致正文重复叠加。
  const attempt = (write: () => void): boolean => {
    try {
      if (readComposer(editor).trim() && !clearLexicalEditorSync(editor)) return false;
      placeCaret(); write(); flushLexical(lex);
    } catch { /* 宿主拒绝当前通道时继续尝试，最终必须读回确认。 */ }
    return matched();
  };
  let dt: DataTransfer | undefined;
  let paste: ClipboardEvent | undefined;
  if (attempt(() => {
    if (typeof DataTransfer !== 'function' || typeof ClipboardEvent !== 'function') return;
    dt = new DataTransfer(); dt.setData('text/plain', text);
    paste = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    editor.dispatchEvent(paste);
  })) return true;
  const pasteCommand = findLexicalCommand(lex, 'PASTE_COMMAND');
  if (paste && pasteCommand !== undefined && attempt(() => { lex?.dispatchCommand?.(pasteCommand, paste); })) return true;
  for (const inputType of ['insertFromPaste', 'insertText']) {
    if (attempt(() => editor.dispatchEvent(new InputEvent('beforeinput', {
      bubbles: true, composed: true, cancelable: true, inputType, data: text, ...(dt ? { dataTransfer: dt } : {}),
    })))) return true;
  }
  const command = findLexicalCommand(lex, 'CONTROLLED_TEXT_INSERTION_COMMAND');
  if (command !== undefined && attempt(() => { lex?.dispatchCommand?.(command, text); })) return true;
  if (attempt(() => lex?.update?.(() => {
    const selection = lex.getEditorState?.()?._selection;
    if (selection?.insertRawText) selection.insertRawText(text);
    else selection?.insertText?.(text);
  }, { discrete: true }))) return true;
  return attempt(() => { editor.ownerDocument.execCommand?.('insertText', false, text); });
}

export interface ComposerDockPositionInput {
  viewportLeft: number; viewportTop: number; viewportWidth: number; viewportHeight: number; innerHeight: number;
  anchorRect: { left: number; top: number; width: number }; dockHeight: number;
  mascotRects: Array<{ left: number; right: number; top: number; bottom: number; width: number; height: number }>;
  minGapPx?: number; mascotGapPx?: number;
}

export function computeComposerDockPosition({ viewportLeft, viewportTop, viewportWidth, viewportHeight, innerHeight,
  anchorRect, dockHeight, mascotRects, minGapPx = 6, mascotGapPx = 8 }: ComposerDockPositionInput): { left: number; bottom: number; width: number } {
  const width = Math.max(1, Math.min(anchorRect.width, viewportWidth - 16));
  const left = Math.max(viewportLeft + 8, Math.min(anchorRect.left, viewportLeft + viewportWidth - width - 8));
  let bottom = Math.max(8, innerHeight - anchorRect.top + minGapPx);
  // 从下往上处理障碍，抬高后仍能避让更上方的宠物。
  for (const m of [...mascotRects].sort((a, b) => b.top - a.top)) {
    const dockBottom = innerHeight - bottom;
    const dockTop = dockBottom - Math.max(36, dockHeight);
    if (m.width > 0 && m.height > 0 && m.right > viewportLeft && m.left < viewportLeft + viewportWidth
      && m.bottom > viewportTop && m.top < viewportTop + viewportHeight && m.right > left && m.left < left + width
      && m.top < dockBottom + mascotGapPx && m.bottom > dockTop - mascotGapPx) {
      bottom = Math.max(bottom, innerHeight - m.top + mascotGapPx);
    }
  }
  return { left, width, bottom: Math.min(Math.max(8, innerHeight - viewportTop - 48), bottom) };
}

export function visibleMascotRects(doc: Document): DOMRect[] {
  const mascot = doc.getElementById?.('agy-prism-l2-mascot-host');
  if (!mascot || mascot.hidden || mascot.getAttribute('data-hidden') === '1') return [];
  const style = doc.defaultView?.getComputedStyle(mascot);
  if (!style || style.display === 'none' || style.visibility === 'hidden'
    || (style.opacity !== '' && Number(style.opacity) <= 0.05) || style.transform?.includes('-9999')) return [];
  return [mascot.getBoundingClientRect()];
}

export function normalizeComparableComposerText(text: string): string {
  return text.replace(/\r\n?/g, '\n').replace(/\u200b/g, '').replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n\n').trim();
}

export function isComposerTextMatched(actual: string, expected: string): boolean {
  const normalizedExpected = normalizeComparableComposerText(expected);
  if (!normalizedExpected) return !actual.replace(/\u200b/g, '').trim();
  return normalizeComparableComposerText(actual) === normalizedExpected;
}
