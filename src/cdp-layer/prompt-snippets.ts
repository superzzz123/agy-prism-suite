import type { PrismAccentPreset, PrismMotionLevel, PrismThemeMode, PromptSnippetItem } from '../shared/types.js';
import { cdpT } from '../i18n/cdp-i18n.js';
import { resolveLayer2SurfacePalette } from './prism-fx.js';
import { ImeCompositionGuard } from './ux-polish.js';
import { opaqueColor, resolveHostDark } from './l2-utils.js';

export const SNIPPET_POPUP_HOST_ID = 'agy-prism-l2-snippets';

/** 内置片段使用稳定标识和时间，内容不会在模块加载时依赖浏览器环境。 */
export const DEFAULT_PROMPT_SNIPPETS: readonly PromptSnippetItem[] = [
  {
    id: 'builtin-review', trigger: 'review', title: '审查当前改动', scope: 'global',
    tags: ['代码审查', '风险', 'review'], updatedAtMs: 0,
    content: '请审查当前分支 {{branch}} 的改动，结合需求和相关调用链核对行为。\n工作区状态：{{git_status}}\n优先找出可复现的逻辑错误、边界遗漏和兼容性风险，按严重程度给出文件位置、触发条件、影响及修复建议。区分已验证事实和待确认推断；没有明确问题时如实说明，并列出验证范围。'
  },
  {
    id: 'builtin-fix', trigger: 'fix', title: '定位并修复问题', scope: 'global',
    tags: ['修复', '排查', 'bug'], updatedAtMs: 0,
    content: '请先根据现有报错和复现步骤定位根因，追踪输入、关键分支和实际失败位置，再做能够解决问题的最小修改。\n当前分支：{{branch}}\n保留无关改动，为关键边界添加中文注释，并用针对性的验证确认原问题得到修复。最后说明根因、修改内容、验证结果和仍未确认的事项。'
  },
  {
    id: 'builtin-test', trigger: 'test', title: '补齐关键行为测试', scope: 'global',
    tags: ['测试', '边界', '回归'], updatedAtMs: 0,
    content: '请阅读当前实现与调用方，围绕真实业务行为补齐必要的测试。\n覆盖正常路径、输入边界、失败处理和本次修改可能影响的回归场景；断言对外结果，避免复刻内部实现。优先使用仓库已有测试工具和夹具，执行相关测试后说明覆盖范围、结果及未覆盖的风险。'
  },
  {
    id: 'builtin-handoff', trigger: 'handoff', title: '整理开发交接', scope: 'global',
    tags: ['交接', '进度', '上下文'], updatedAtMs: 0,
    content: '请根据本次工作的实际证据整理开发交接。\n日期：{{date}}\n分支：{{branch}}\n工作区状态：{{git_status}}\n说明目标与边界、已完成改动、关键设计取舍、相关文件入口、执行过的验证及结果。单独列出未解决问题和下一步可直接执行的事项；不要把计划写成已完成，也不要记录凭据。'
  },
  {
    id: 'builtin-refactor', trigger: 'refactor', title: '保持行为的小步重构', scope: 'global',
    tags: ['重构', '可读性', '维护'], updatedAtMs: 0,
    content: '请在保持现有对外接口和业务行为的前提下，简化当前代码。\n先确认调用方、边界条件和验证方式，再优先消除重复、拆分过长逻辑和减少嵌套。沿用仓库已有模式，不引入无必要的抽象或依赖；保留错误处理，并说明如何确认重构前后的行为一致。'
  },
  {
    id: 'builtin-explain', trigger: 'explain', title: '解释实现与业务流程', scope: 'global',
    tags: ['解释', '流程', '学习'], updatedAtMs: 0,
    content: '请结合当前代码解释这段功能：先说明它解决的业务问题，再按输入、处理步骤、依赖调用和输出串起执行过程。\n引用关键文件与符号，给出一个具体例子，并解释重要分支、数据转换、异常传播和边界条件。区分代码能够证明的行为与需要运行环境才能确认的行为。'
  },
  {
    id: 'builtin-commit', trigger: 'commit', title: '生成中文提交说明', scope: 'global',
    tags: ['提交说明', 'git', '变更'], updatedAtMs: 0,
    content: '请阅读当前实际差异，为分支 {{branch}} 生成简短、准确的中文提交说明。\n工作区状态：{{git_status}}\n说明本次修改解决的问题和最终行为，不包含无关改动，不使用英文类型前缀。若存在明确的 Bug 编号，以 FixBug#编号 开头；仅输出建议的提交信息，不执行提交。'
  }
];

/** 未提供的上下文保留原占位符，便于发现信息缺失。 */
export interface SnippetPlaceholderContext {
  branch?: string;
  gitStatus?: string;
  git_status?: string;
  date?: string;
  extra?: Readonly<Record<string, string | number | boolean | null | undefined>>;
}

/** 偏移量使用浏览器选区一致的 UTF-16 字符单位，不包含前置空白或括号。 */
export interface SnippetTriggerMatch {
  triggerStart: number;
  query: string;
  replaceLength: number;
}

/** 状态由调用方提供；插入回调接收展开后的纯文本及原始片段。 */
export interface PromptSnippetOptions {
  enabled?: boolean;
  snippets?: readonly PromptSnippetItem[];
  projectKey?: string;
  placeholderContext?: SnippetPlaceholderContext;
  getPlaceholderContext?: () => SnippetPlaceholderContext;
  resolveBg?: () => string;
  isDark?: boolean | (() => boolean);
  getThemeMode?: () => PrismThemeMode;
  accentPreset?: PrismAccentPreset;
  getAccentPreset?: () => PrismAccentPreset | undefined;
  themeMode?: PrismThemeMode;
  motionLevel?: PrismMotionLevel;
  onInsertSnippet?: (expandedText: string, snippet: PromptSnippetItem) => boolean | void;
}

/** 使用本地日历日期，避免临近午夜时因 UTC 换日而得到错误日期。 */
function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function expandSnippetPlaceholders(template: string, ctx: SnippetPlaceholderContext = {}): string {
  const values: Record<string, string | number | boolean | null | undefined> = {
    ...ctx.extra,
    branch: ctx.branch ?? ctx.extra?.branch,
    git_status: ctx.git_status ?? ctx.gitStatus ?? ctx.extra?.git_status,
    date: ctx.date ?? today()
  };
  // 回调返回字面文本，不执行替换字符串语法，也不读取对象原型上的键。
  return template.replace(/\{\{\s*([^{}\s]+)\s*\}\}/g, (placeholder, key: string) => {
    return Object.prototype.hasOwnProperty.call(values, key) && values[key] != null ? String(values[key]) : placeholder;
  });
}

function normalizeQuery(query: string): string {
  return query.trim().replace(/^;;/, '').trim().toLowerCase();
}

export function filterSnippets(snippets: readonly PromptSnippetItem[], query: string, projectKey?: string): PromptSnippetItem[] {
  const needle = normalizeQuery(query);
  return snippets
    .filter((snippet) => projectKey === undefined || snippet.scope !== 'project' || snippet.projectKey === projectKey)
    .map((snippet, index) => {
      const trigger = normalizeQuery(snippet.trigger);
      let score = 0;
      if (!needle || trigger.startsWith(needle)) score = 5;
      else if (trigger.includes(needle)) score = 4;
      else if (snippet.title.toLowerCase().includes(needle)) score = 3;
      else if (snippet.tags?.some((tag) => tag.toLowerCase().includes(needle))) score = 2;
      else if (snippet.content.toLowerCase().includes(needle)) score = 1;
      return { snippet, score, index };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score
      || Number(b.snippet.scope === 'project') - Number(a.snippet.scope === 'project')
      || a.index - b.index)
    .map(({ snippet }) => snippet);
}

function isInsideCode(text: string): boolean {
  if ((text.match(/```/g)?.length ?? 0) % 2 !== 0) return true;
  const line = text.slice(text.lastIndexOf('\n') + 1);
  return (line.match(/`/g)?.length ?? 0) % 2 !== 0;
}

export function detectSnippetTrigger(textBeforeCaret: string): SnippetTriggerMatch | null {
  if (isInsideCode(textBeforeCaret)) return null;
  const match = /(?:^|[\s([{（［｛【「『〈《]);;([^\s;`()[\]{}<>（）［］｛｝【】「」『』〈〉《》\uFFFC]*)$/u.exec(textBeforeCaret);
  if (!match) return null;
  const query = match[1];
  const replaceLength = query.length + 2;
  return { triggerStart: textBeforeCaret.length - replaceLength, query, replaceLength };
}

type AnchorRect = Pick<DOMRect, 'left' | 'top' | 'bottom' | 'right'>;
type TextControl = HTMLInputElement | HTMLTextAreaElement;
type TextSegment = { node: Text; start: number; length: number };
type EditorSnapshot = { editor: HTMLElement; before: string; caret: Range | null; segments: TextSegment[] };
type ActiveTrigger = { snapshot: EditorSnapshot; match: SnippetTriggerMatch };

const BLOCK_TAGS = new Set(['DIV', 'P', 'LI', 'UL', 'OL', 'PRE', 'BLOCKQUOTE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'SECTION', 'ARTICLE', 'TR']);

function isTextControl(element: HTMLElement): element is TextControl {
  return element.tagName === 'TEXTAREA' || element.tagName === 'INPUT';
}

function editorSelection(editor: HTMLElement): Selection | null {
  const root = editor.getRootNode() as Document | (ShadowRoot & { getSelection?: () => Selection | null });
  return root.getSelection?.() ?? editor.ownerDocument.getSelection();
}

/** 保留块级换行及文本节点映射，不能用整体 textContent 覆盖富文本编辑器。 */
function readSnapshot(editor: HTMLElement): EditorSnapshot | null {
  if (!editor.isConnected) return null;
  if (isTextControl(editor)) {
    if (editor.disabled || editor.readOnly || editor.selectionStart === null || editor.selectionStart !== editor.selectionEnd) return null;
    return { editor, before: editor.value.slice(0, editor.selectionStart), caret: null, segments: [] };
  }
  const selection = editorSelection(editor);
  if (!selection?.rangeCount || !selection.isCollapsed) return null;
  const caret = selection.getRangeAt(0).cloneRange();
  if (!editor.contains(caret.startContainer)) return null;
  const parent = caret.startContainer.nodeType === 1 ? caret.startContainer as Element : caret.startContainer.parentElement;
  if (parent?.closest('pre, code, [contenteditable="false"]')) return null;
  let before = '';
  const segments: TextSegment[] = [];
  const newline = () => { if (before && !before.endsWith('\n')) before += '\n'; };
  const visit = (node: Node): boolean => {
    const atCaret = node === caret.startContainer;
    if (node.nodeType === 3) {
      const text = (node.nodeValue ?? '').slice(0, atCaret ? caret.startOffset : undefined);
      segments.push({ node: node as Text, start: before.length, length: text.length });
      before += text;
      return atCaret;
    }
    const element = node.nodeType === 1 ? node as Element : null;
    if (element?.getAttribute('contenteditable') === 'false') {
      before += '\uFFFC';
      return false;
    }
    if (element?.tagName === 'BR') before += '\n';
    const block = node !== editor && element !== null && BLOCK_TAGS.has(element.tagName);
    if (block) newline();
    const limit = atCaret ? caret.startOffset : node.childNodes.length;
    for (let index = 0; index < limit; index++) {
      if (visit(node.childNodes[index])) return true;
    }
    if (atCaret) return true;
    if (block) newline();
    return false;
  };
  return visit(editor) ? { editor, before, caret, segments } : null;
}

function replacementRange(snapshot: EditorSnapshot, match: SnippetTriggerMatch): Range | null {
  const segment = snapshot.segments.find((part) => match.triggerStart >= part.start && match.triggerStart < part.start + part.length);
  if (!segment || !snapshot.caret) return null;
  const range = snapshot.caret.cloneRange();
  range.setStart(segment.node, match.triggerStart - segment.start);
  return range.toString() === snapshot.before.slice(match.triggerStart) ? range : null;
}

const POPUP_CSS = `
  :host { all: initial; color-scheme: light; font: 12px/1.5 system-ui, sans-serif; color: var(--text); font-variant-numeric: tabular-nums; }
  *, *::before, *::after { box-sizing: border-box; }
  .panel { position: fixed; display: flex; flex-direction: column; width: 390px; max-height: 360px; overflow: hidden;
    pointer-events: auto; background: var(--bg); color: var(--text); border: 1px solid var(--border-strong); border-radius: 12px;
    box-shadow: var(--shadow); animation: snippet-enter 120ms cubic-bezier(0.2, 0, 0, 1); }
  header { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 9px 12px;
    font-size: 12px; border-bottom: 1px solid var(--border); background: var(--bg); }
  .count, footer { color: var(--muted); font-size: 11px; }
  .list { overflow: auto; overscroll-behavior: contain; min-height: 0; padding: 5px; scrollbar-width: thin; }
  .item { position: relative; display: block; width: 100%; margin: 0; padding: 8px; border: 1px solid transparent; border-radius: 8px;
    background: var(--bg); color: var(--text); font: inherit; text-align: left; cursor: pointer;
    transition: transform 120ms cubic-bezier(0.2, 0, 0, 1); }
  .item + .item { margin-top: 2px; }
  .item[aria-selected="true"] { background: var(--selected); border-color: var(--border); }
  .item[aria-selected="true"]::before { content: ""; position: absolute; left: 0; top: 8px; bottom: 8px; width: 2px; background: var(--accent); border-radius: 999px; }
  .item:active { transform: translateY(1px); }
  .item:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .line { display: flex; align-items: center; gap: 7px; min-width: 0; }
  .trigger { flex: 0 1 auto; max-width: 40%; padding: 1px 6px; border: 1px solid color-mix(in srgb, var(--accent) 26%, transparent); border-radius: 6px;
    background: var(--accent-soft); color: var(--accent); font: 11px/1.6 ui-monospace, SFMono-Regular, Consolas, monospace; }
  .title { flex: 1; font-size: 13px; font-weight: 550; }
  .scope { flex: none; padding: 1px 5px; border: 1px solid var(--border); border-radius: 6px; color: var(--muted); font-size: 11px; }
  .scope[data-scope="project"] { color: var(--accent); border-color: var(--accent); }
  .summary { display: block; margin-top: 4px; color: var(--muted); font-size: 12px; }
  .trigger, .title, .summary { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  kbd { background: var(--well); border: 1px solid var(--border); border-bottom-width: 2px; border-radius: 5px; padding: 1px 5px; font: 11px/1.3 ui-monospace, SFMono-Regular, Consolas, monospace; }
  footer { padding: 6px 12px; border-top: 1px solid var(--border); background: var(--bg); }
  .status { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  @keyframes snippet-enter { from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: translateY(0); } }
  :host([data-motion="off"]) *, :host([data-motion="off"]) *::before, :host([data-motion="off"]) *::after { animation: none !important; transition: none !important; }
  @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; } }
`;

/** 事件驱动的提示词补全器；仅自身影子树承载浮层和测量节点，空闲时不轮询。@author wangrong */
export class PromptSnippetController {
  private options: PromptSnippetOptions;
  private snippets: PromptSnippetItem[];
  private scope: Document | HTMLElement | null = null;
  private doc: Document | null = null;
  private host: HTMLElement | null = null;
  private shadow: ShadowRoot | null = null;
  private panel: HTMLElement | null = null;
  private list: HTMLElement | null = null;
  private count: HTMLElement | null = null;
  private status: HTMLElement | null = null;
  private rows: HTMLElement[] = [];
  private items: PromptSnippetItem[] = [];
  private selected = 0;
  private query = '';
  private anchor: AnchorRect | null = null;
  private followCaret = false;
  private active: ActiveTrigger | null = null;
  private destroyed = false;
  private inserting = false;
  private compositionTimer: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private readonly ime = new ImeCompositionGuard();
  private readonly listeners: Array<() => void> = [];
  private readonly popupListeners: Array<() => void> = [];

  constructor(opts: PromptSnippetOptions = {}) {
    this.options = { ...opts };
    this.snippets = [...(opts.snippets ?? DEFAULT_PROMPT_SNIPPETS)];
  }

  attach(target?: Document | HTMLElement): void {
    if (this.destroyed) return;
    const scope = target ?? (typeof document === 'undefined' ? null : document);
    if (!scope || scope === this.scope) return;
    this.detach();
    this.scope = scope;
    this.doc = scope.nodeType === 9 ? scope as Document : scope.ownerDocument;
    if (!this.doc) return;
    this.listeners.push(this.ime.attach(scope));
    this.listen(scope, 'compositionstart', () => this.close());
    this.listen(scope, 'compositionend', (event) => {
      const editor = this.eventEditor(event);
      this.cancelCompositionTimer();
      const view = this.doc?.defaultView;
      if (editor && view) {
        // 等最终 input 写回后再读取选区；组合确认用的按键不会被当作片段确认。
        this.compositionTimer = view.setTimeout(() => {
          this.compositionTimer = null;
          if (!this.destroyed && !this.ime.isComposing() && this.focusedEditor() === editor) this.refresh(editor);
        }, 0);
      }
    });
    this.listen(scope, 'input', (event) => {
      if ((event as InputEvent).isComposing || this.ime.isComposing()) { this.close(); return; }
      this.refresh(this.eventEditor(event));
    });
    // 仅在光标导航键抬起时重检触发位置，避免每次普通打字在 input 之后重复读取选区与文本快照
    const NAV_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']);
    this.listen(scope, 'keyup', (event) => {
      const key = event as KeyboardEvent;
      if (key.isComposing || key.keyCode === 229 || this.ime.isComposing()) return;
      if (!NAV_KEYS.has(key.key)) return;
      this.refresh(this.eventEditor(event));
    });
    this.listen(scope, 'keydown', (event) => this.keydown(event as KeyboardEvent));
  }

  openAt(anchorRect: AnchorRect, query: string): void {
    if (this.destroyed || this.options.enabled === false) return;
    if (!this.scope) this.attach();
    if (this.ime.isComposing()) { this.close(); return; }
    const editor = this.focusedEditor();
    const snapshot = editor ? readSnapshot(editor) : null;
    if (editor && (!snapshot || isInsideCode(snapshot.before))) { this.close(); return; }
    const match = snapshot ? detectSnippetTrigger(snapshot.before) : null;
    const active = snapshot && match && normalizeQuery(match.query) === normalizeQuery(query) ? { snapshot, match } : null;
    this.show(anchorRect, query, active, false);
  }

  close(): void {
    this.cancelCompositionTimer();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.popupListeners.splice(0).forEach((dispose) => dispose());
    this.host?.remove();
    this.host = null;
    this.shadow = null;
    this.panel = null;
    this.list = null;
    this.count = null;
    this.status = null;
    this.rows = [];
    this.items = [];
    this.active = null;
    this.anchor = null;
    this.followCaret = false;
    this.query = '';
    this.selected = 0;
  }

  setSnippets(list: PromptSnippetItem[]): void {
    if (this.destroyed) return;
    this.snippets = [...list];
    if (this.anchor) this.show(this.anchor, this.query, this.active);
  }

  updateOptions(opts: Partial<PromptSnippetOptions>): void {
    if (this.destroyed) return;
    this.options = { ...this.options, ...opts };
    if (opts.snippets !== undefined) this.snippets = [...opts.snippets];
    if (this.options.enabled === false) { this.close(); return; }
    if (this.anchor) this.show(this.anchor, this.query, this.active);
  }

  isOpen(): boolean {
    return !this.destroyed && this.host?.isConnected === true;
  }

  dispose(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.detach();
    this.options = {};
    this.snippets = [];
  }

  private detach(): void {
    this.close();
    this.listeners.splice(0).forEach((dispose) => dispose());
    this.ime.reset();
    this.scope = null;
    this.doc = null;
  }

  private listen(
    target: EventTarget,
    type: string,
    handler: (event: Event) => void,
    popup = false,
    passive = false
  ): void {
    const opts: AddEventListenerOptions | boolean = passive ? { capture: true, passive: true } : true;
    target.addEventListener(type, handler, opts);
    (popup ? this.popupListeners : this.listeners).push(() => target.removeEventListener(type, handler, opts));
  }

  private cancelCompositionTimer(): void {
    if (this.compositionTimer !== null) this.doc?.defaultView?.clearTimeout(this.compositionTimer);
    this.compositionTimer = null;
  }

  private withinScope(element: HTMLElement): boolean {
    if (!this.scope) return false;
    if (this.scope.nodeType === 9) return element.ownerDocument === this.scope;
    let current: Node | null = element;
    while (current) {
      if (current === this.scope) return true;
      current = current.parentNode ?? (current.nodeType === 11 ? (current as ShadowRoot).host : null);
    }
    return false;
  }

  private findEditor(element: Element): HTMLElement | null {
    if (element.closest(`#${SNIPPET_POPUP_HOST_ID}`)) return null;
    const control = element.closest<HTMLElement>('textarea, input');
    if (control && isTextControl(control)) {
      if (control.disabled || control.readOnly || (control.tagName === 'INPUT' && !['text', 'search', 'url', 'tel'].includes((control as HTMLInputElement).type))) return null;
      return this.withinScope(control) ? control : null;
    }
    let editor = element.closest<HTMLElement>('[contenteditable]');
    if (!editor || !['', 'true', 'plaintext-only'].includes(editor.getAttribute('contenteditable')?.toLowerCase() ?? 'false')) return null;
    while (editor.parentElement?.isContentEditable && this.withinScope(editor.parentElement)) editor = editor.parentElement;
    return this.withinScope(editor) ? editor : null;
  }

  private eventEditor(event: Event): HTMLElement | null {
    // 从真实事件路径取编辑器，兼容开放影子树内的输入区。
    const element = event.composedPath().find((node) => (node as Node).nodeType === 1) as Element | undefined;
    return element ? this.findEditor(element) : null;
  }

  private focusedEditor(): HTMLElement | null {
    let element = this.doc?.activeElement ?? null;
    while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
    return element ? this.findEditor(element) : null;
  }

  private refresh(editor: HTMLElement | null): void {
    if (this.destroyed || this.inserting || this.ime.isComposing() || this.options.enabled === false) {
      if (this.options.enabled === false) this.close();
      return;
    }
    const snapshot = editor ? readSnapshot(editor) : null;
    const match = snapshot ? detectSnippetTrigger(snapshot.before) : null;
    if (!snapshot || !match) { this.close(); return; }
    this.show(snapshot.editor.getBoundingClientRect(), match.query, { snapshot, match }, true);
  }

  private keydown(event: KeyboardEvent): void {
    if (event.isComposing || event.keyCode === 229 || this.ime.isComposing()) { this.close(); return; }
    if (!this.isOpen() || event.ctrlKey || event.altKey || event.metaKey) return;
    if (!['ArrowUp', 'ArrowDown', 'Enter', 'Tab', 'Escape'].includes(event.key)) return;
    if (event.shiftKey && event.key !== 'Escape') return;
    if (this.active && this.eventEditor(event) !== this.active.snapshot.editor) { this.close(); return; }
    event.preventDefault();
    // 捕获阶段终止确认键传播，避免宿主同时换行或处理提交快捷键。
    event.stopImmediatePropagation();
    if (event.key === 'Escape') this.close();
    else if (event.key === 'Enter' || event.key === 'Tab') this.insertSelected();
    else this.select((this.selected + (event.key === 'ArrowDown' ? 1 : -1) + this.items.length) % this.items.length, true);
  }

  private show(anchor: AnchorRect, query: string, active: ActiveTrigger | null, followCaret = this.followCaret): void {
    if (!this.doc || this.destroyed || this.ime.isComposing()) return;
    if (![anchor.left, anchor.top, anchor.right, anchor.bottom].every(Number.isFinite)) { this.close(); return; }
    const normalized = normalizeQuery(query);
    const items = filterSnippets(this.snippets, normalized, this.options.projectKey);
    if (!items.length) { this.close(); return; }
    const selectedId = this.query === normalized ? this.items[this.selected]?.id : undefined;
    if (this.host && !this.host.isConnected) this.close();
    if (!this.createPopup()) return;
    this.query = normalized;
    this.items = items;
    this.selected = Math.max(0, items.findIndex((snippet) => snippet.id === selectedId));
    this.active = active;
    this.anchor = { left: anchor.left, top: anchor.top, right: anchor.right, bottom: anchor.bottom };
    this.followCaret = followCaret;
    this.applyTheme();
    this.render();
    this.resizeObserver?.disconnect();
    const Observer = this.doc.defaultView?.ResizeObserver;
    if (active && Observer) {
      this.resizeObserver ??= new Observer(() => this.reposition());
      this.resizeObserver.observe(active.snapshot.editor);
    }
    this.reposition();
  }

  private createPopup(): boolean {
    if (this.host) return true;
    if (!this.doc || this.doc.getElementById(SNIPPET_POPUP_HOST_ID)) return false;
    const host = this.doc.createElement('div');
    host.id = SNIPPET_POPUP_HOST_ID;
    // 定位和层级仅施加到自有节点，不改变宿主输入框及任何父容器。
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483610;pointer-events:none;';
    const shadow = host.attachShadow({ mode: 'open' });
    const style = this.doc.createElement('style');
    style.textContent = POPUP_CSS;
    const panel = this.doc.createElement('section');
    panel.className = 'panel';
    panel.setAttribute('aria-label', cdpT('提示词片段', 'Prompt Snippets'));
    const header = this.doc.createElement('header');
    header.textContent = cdpT('提示词片段', 'Prompt Snippets');
    const count = this.doc.createElement('span');
    count.className = 'count';
    header.append(count);
    const list = this.doc.createElement('div');
    list.className = 'list';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', cdpT('可插入的提示词', 'Insertable prompt snippets'));
    const footer = this.doc.createElement('footer');
    footer.innerHTML = `<kbd>↑</kbd><kbd>↓</kbd> ${cdpT('选择', 'Select')} · <kbd>Enter</kbd> / <kbd>Tab</kbd> ${cdpT('插入', 'Insert')} · <kbd>Esc</kbd> ${cdpT('关闭', 'Close')}`;
    const status = this.doc.createElement('div');
    status.className = 'status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    panel.append(header, list, footer, status);
    shadow.append(style, panel);
    this.doc.documentElement.append(host);
    this.host = host;
    this.shadow = shadow;
    this.panel = panel;
    this.list = list;
    this.count = count;
    // 浮窗相关全局监听仅在弹出期间挂载，关闭即解绑，平时页面滚动与点击零开销。
    this.listen(this.doc, 'pointerdown', (event) => {
      if (!this.host || !event.composedPath().includes(this.host)) this.close();
    }, true);
    this.listen(this.doc, 'focusin', (event) => {
      if (this.host && event.composedPath().includes(this.host)) return;
      if (this.active && this.eventEditor(event) === this.active.snapshot.editor) return;
      this.close();
    }, true);
    this.listen(this.doc, 'selectionchange', () => {
      if (this.active && !this.inserting && !this.ime.isComposing()) this.refresh(this.focusedEditor());
    }, true);
    this.listen(this.doc, 'scroll', (event) => {
      if (!this.host || event.composedPath().includes(this.host)) return;
      this.reposition();
    }, true, true);
    this.listen(this.doc, 'visibilitychange', () => { if (this.doc?.hidden) this.close(); }, true);
    const view = this.doc.defaultView;
    if (view) {
      this.listen(view, 'resize', () => this.reposition(), true, true);
      this.listen(view, 'blur', () => this.close(), true);
      if (view.visualViewport) {
        this.listen(view.visualViewport, 'resize', () => this.reposition(), true, true);
        this.listen(view.visualViewport, 'scroll', () => this.reposition(), true, true);
      }
      const media = view.matchMedia?.('(prefers-color-scheme: dark)');
      if (media) this.listen(media, 'change', () => { if (this.host) this.applyTheme(); }, true);
    }
    this.status = status;
    const rowIndex = (event: Event): number => {
      const row = event.composedPath().find((node) => (node as HTMLElement).dataset?.snippetIndex !== undefined) as HTMLElement | undefined;
      return row ? Number(row.dataset.snippetIndex) : -1;
    };
    const preserveCaret = (event: Event) => { if (rowIndex(event) >= 0) event.preventDefault(); };
    this.listen(shadow, 'pointerdown', preserveCaret, true);
    this.listen(shadow, 'mousedown', preserveCaret, true);
    this.listen(shadow, 'click', (event) => {
      const index = rowIndex(event);
      if (index < 0) return;
      event.preventDefault();
      event.stopPropagation();
      this.select(index);
      this.insertSelected();
    }, true);
    this.listen(shadow, 'pointermove', (event) => {
      const index = rowIndex(event);
      if (index >= 0 && index !== this.selected) this.select(index);
    }, true);
    return true;
  }

  private applyTheme(): void {
    if (!this.host) return;
    const hostDark = resolveHostDark(this.options.isDark, this.doc);
    const mode = this.options.getThemeMode?.() ?? this.options.themeMode ?? 'host';
    const pal = resolveLayer2SurfacePalette(mode, hostDark, this.options.getAccentPreset?.() ?? this.options.accentPreset);
    const dark = pal.isDark;
    const bg = opaqueColor(this.options.resolveBg?.(), pal.panelBg);
    const palette = {
      'bg': bg,
      'raised': pal.surfaceRaised,
      'selected': pal.surfaceSelected,
      'well': pal.surfaceWell,
      'border': pal.border,
      'border-strong': pal.borderStrong,
      'shadow': pal.shadow,
      'text': pal.text,
      'muted': pal.muted,
      'accent': pal.accent,
      'accent-fg': pal.accentFg,
      'accent-soft': pal.accentSoft,
      'ok': pal.ok,
      'warn': pal.warn,
      'danger': pal.danger
    };
    for (const [key, value] of Object.entries(palette)) this.host.style.setProperty(`--${key}`, value);
    this.host.style.colorScheme = dark ? 'dark' : 'light';
    this.host.dataset.motion = this.options.motionLevel ?? 'full';
  }

  private render(): void {
    if (!this.doc || !this.list) return;
    const fragment = this.doc.createDocumentFragment();
    this.rows = this.items.map((snippet, index) => {
      const row = this.doc!.createElement('button');
      row.type = 'button';
      row.tabIndex = -1;
      row.className = 'item';
      row.dataset.snippetIndex = String(index);
      row.id = `${SNIPPET_POPUP_HOST_ID}-option-${index}`;
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(index === this.selected));
      const line = this.doc!.createElement('span');
      line.className = 'line';
      const fields = [
        ['trigger', `;;${snippet.trigger.trim().replace(/^;;/, '')}`],
        ['title', snippet.title],
        ['scope', snippet.scope === 'project' ? cdpT('项目', 'Project') : cdpT('全局', 'Global')]
      ];
      for (const [className, text] of fields) {
        const span = this.doc!.createElement('span');
        span.className = className;
        if (className === 'scope') span.dataset.scope = snippet.scope;
        span.textContent = text;
        line.append(span);
      }
      const summary = this.doc!.createElement('span');
      summary.className = 'summary';
      summary.textContent = snippet.content.replace(/\s+/g, ' ').trim();
      row.title = `${snippet.title}\n${snippet.content}`;
      row.append(line, summary);
      fragment.append(row);
      return row;
    });
    this.list.replaceChildren(fragment);
    if (this.count) this.count.textContent = cdpT(`${this.items.length} 条`, `${this.items.length} items`);
    this.select(this.selected);
  }

  private select(index: number, reveal = false): void {
    if (!this.items[index]) return;
    this.selected = index;
    this.rows.forEach((row, rowIndex) => row.setAttribute('aria-selected', String(rowIndex === index)));
    const row = this.rows[index];
    this.list?.setAttribute('aria-activedescendant', row.id);
    if (this.status) this.status.textContent = cdpT(`${index + 1} / ${this.items.length}，${this.items[index].title}`, `${index + 1} / ${this.items.length}, ${this.items[index].title}`);
    // 只滚动自有列表，避免 scrollIntoView 连带移动宿主页面。
    if (reveal && this.list) {
      const top = row.offsetTop - this.list.offsetTop;
      if (top < this.list.scrollTop) this.list.scrollTop = top;
      else if (top + row.offsetHeight > this.list.scrollTop + this.list.clientHeight) this.list.scrollTop = top + row.offsetHeight - this.list.clientHeight;
    }
  }

  private caretRect(snapshot: EditorSnapshot): AnchorRect {
    if (isTextControl(snapshot.editor)) return this.controlCaretRect(snapshot.editor, snapshot.before.length);
    const caret = snapshot.caret;
    const rect = caret?.getClientRects()[0];
    if (rect && rect.height > 0) return rect;
    if (caret?.startContainer.nodeType === 3 && caret.startOffset > 0) {
      const previous = caret.cloneRange();
      previous.setStart(caret.startContainer, caret.startOffset - 1);
      const last = previous.getBoundingClientRect();
      if (last.height > 0) return { left: last.right, right: last.right, top: last.top, bottom: last.bottom };
    }
    return snapshot.editor.getBoundingClientRect();
  }

  private controlCaretRect(editor: TextControl, offset: number): AnchorRect {
    const rect = editor.getBoundingClientRect();
    const view = this.doc?.defaultView;
    if (!this.shadow || !this.doc || !view) return rect;
    const computed = view.getComputedStyle(editor);
    const mirror = this.doc.createElement('div');
    mirror.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;box-sizing:border-box;overflow:hidden;';
    for (const name of ['font-family', 'font-size', 'font-weight', 'font-style', 'font-variant', 'line-height', 'letter-spacing', 'word-spacing',
      'text-indent', 'text-transform', 'text-align', 'direction', 'tab-size', 'word-break', 'padding-top', 'padding-right', 'padding-bottom',
      'padding-left', 'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-style']) {
      mirror.style.setProperty(name, computed.getPropertyValue(name));
    }
    const number = (value: string) => Number.parseFloat(value) || 0;
    mirror.style.width = `${editor.clientWidth + number(computed.borderLeftWidth) + number(computed.borderRightWidth)}px`;
    mirror.style.whiteSpace = editor.tagName === 'INPUT' || (editor as HTMLTextAreaElement).wrap === 'off' ? 'pre' : 'pre-wrap';
    mirror.style.overflowWrap = 'break-word';
    if (editor.tagName === 'INPUT') mirror.style.lineHeight = `${Math.max(1, editor.clientHeight - number(computed.paddingTop) - number(computed.paddingBottom))}px`;
    const marker = this.doc.createElement('span');
    marker.textContent = '\u200b';
    mirror.append(this.doc.createTextNode(editor.value.slice(0, offset)), marker, this.doc.createTextNode(editor.value.slice(offset)));
    this.shadow.append(mirror);
    try {
      const measured = marker.getBoundingClientRect();
      const scaleX = editor.offsetWidth ? rect.width / editor.offsetWidth : 1;
      const scaleY = editor.offsetHeight ? rect.height / editor.offsetHeight : 1;
      const left = rect.left + (measured.left - editor.scrollLeft) * scaleX;
      const top = rect.top + (measured.top - editor.scrollTop) * scaleY;
      return { left, right: left, top, bottom: top + (measured.height || number(computed.fontSize)) * scaleY };
    } finally {
      mirror.remove();
    }
  }

  private reposition(): void {
    if (!this.panel || !this.anchor || !this.doc) return;
    let anchor = this.anchor;
    if (this.active) {
      const snapshot = readSnapshot(this.active.snapshot.editor);
      const match = snapshot ? detectSnippetTrigger(snapshot.before) : null;
      if (!snapshot || !match || normalizeQuery(match.query) !== this.query) { this.close(); return; }
      this.active = { snapshot, match };
      if (this.followCaret) anchor = this.caretRect(snapshot);
    }
    const view = this.doc.defaultView;
    const viewport = view?.visualViewport;
    const width = viewport?.width ?? (this.doc.documentElement.clientWidth || view?.innerWidth || 1);
    const height = viewport?.height ?? (this.doc.documentElement.clientHeight || view?.innerHeight || 1);
    const margin = Math.min(8, width / 4, height / 4);
    const minX = (viewport?.offsetLeft ?? 0) + margin;
    const minY = (viewport?.offsetTop ?? 0) + margin;
    const maxY = minY + height - margin * 2;
    const panelMaxW = Math.max(1, Math.min(390, width - margin * 2));
    const panelCapH = Math.max(1, Math.min(360, height - margin * 2));
    this.panel.style.width = `${panelMaxW}px`;
    this.panel.style.maxHeight = `${panelCapH}px`;
    // 单次测量浮窗自然尺寸，数学推算裁切后高度，避免改 maxHeight 后再触发二次同步回流。
    const measured = this.panel.getBoundingClientRect();
    const naturalHeight = measured.height;
    const above = Math.max(0, Math.min(maxY, anchor.top - 6) - minY);
    const below = Math.max(0, maxY - Math.max(minY, anchor.bottom + 6));
    const placeAbove = above >= naturalHeight || (below < naturalHeight && above > below);
    const nextMaxH = Math.max(1, Math.min(360, placeAbove ? above : below));
    this.panel.style.maxHeight = `${nextMaxH}px`;
    const finalWidth = measured.width || panelMaxW;
    const finalHeight = Math.min(naturalHeight, nextMaxH);
    const left = Math.max(minX, Math.min(anchor.left, minX + width - margin * 2 - finalWidth));
    const preferredTop = placeAbove ? anchor.top - 6 - finalHeight : anchor.bottom + 6;
    const top = Math.max(minY, Math.min(preferredTop, maxY - finalHeight));
    this.panel.style.left = `${left}px`;
    this.panel.style.top = `${top}px`;
  }

  private insertSelected(): void {
    const snippet = this.items[this.selected];
    if (!snippet || this.inserting || this.ime.isComposing()) return;
    const original = this.active;
    const snapshot = original ? readSnapshot(original.snapshot.editor) : null;
    const match = snapshot ? detectSnippetTrigger(snapshot.before) : null;
    if (original && (!snapshot || !match || normalizeQuery(match.query) !== this.query)) { this.close(); return; }
    const callback = this.options.onInsertSnippet;
    this.close();
    this.inserting = true;
    try {
      const context = this.options.getPlaceholderContext?.() ?? this.options.placeholderContext;
      const text = expandSnippetPlaceholders(snippet.content, context);
      const handled = callback ? callback(text, snippet) : false;
      if (handled === false && snapshot && match) this.insertIntoEditor(snapshot, match, text);
    } catch {
      // 不记录提示词正文或编辑器内容，避免将用户上下文写入控制台。
      console.warn('Prompt snippet insertion failed', { snippetId: snippet.id });
    } finally {
      this.inserting = false;
    }
  }

  private inputEvent(editor: HTMLElement, type: 'input' | 'beforeinput', text: string): boolean {
    const Input = editor.ownerDocument.defaultView?.InputEvent ?? InputEvent;
    return editor.dispatchEvent(new Input(type, {
      bubbles: true, composed: true, cancelable: type === 'beforeinput', inputType: 'insertText', data: text
    }));
  }

  private insertIntoEditor(snapshot: EditorSnapshot, match: SnippetTriggerMatch, text: string): void {
    const editor = snapshot.editor;
    editor.focus({ preventScroll: true });
    if (isTextControl(editor)) {
      const value = editor.value;
      const inserted = editor.tagName === 'INPUT' ? text.replace(/[\r\n]/g, '') : text.replace(/\r\n?/g, '\n');
      if (!this.inputEvent(editor, 'beforeinput', inserted)) return;
      // 宿主在事件中接管编辑或改变选区时，不使用过期偏移覆盖其结果。
      if (editor.value !== value || editor.selectionStart !== snapshot.before.length || editor.selectionEnd !== snapshot.before.length) return;
      editor.setRangeText(inserted, match.triggerStart, match.triggerStart + match.replaceLength, 'end');
      const end = match.triggerStart + inserted.length;
      editor.setSelectionRange(end, end);
      this.inputEvent(editor, 'input', inserted);
      return;
    }
    const range = replacementRange(snapshot, match);
    const selection = editorSelection(editor);
    if (!range || !selection) return;
    const originalText = editor.textContent;
    selection.removeAllRanges();
    selection.addRange(range);
    let inputSeen = false;
    let edited = false;
    let beforeEvent: Event | null = null;
    const onInput = () => { inputSeen = true; };
    const onBefore = (event: Event) => { beforeEvent = event; };
    editor.addEventListener('input', onInput, true);
    editor.addEventListener('beforeinput', onBefore, true);
    try {
      // 浏览器原生编辑优先，保留撤销栈及编辑器自身的输入通知。
      let handled = false;
      try { handled = editor.ownerDocument.execCommand?.('insertText', false, text) ?? false; } catch { /* 不支持原生编辑时使用范围替换。 */ }
      if ((beforeEvent as Event | null)?.defaultPrevented) return;
      if (handled || inputSeen || editor.textContent !== originalText) {
        edited = true;
        if (!inputSeen) this.inputEvent(editor, 'input', text);
        return;
      }
      if (!this.inputEvent(editor, 'beforeinput', text)) return;
      if (!editor.isConnected || !editor.contains(range.commonAncestorContainer) || editor.textContent !== originalText
        || range.toString() !== snapshot.before.slice(match.triggerStart)) return;
      const selectedRange = selection.rangeCount ? selection.getRangeAt(0) : null;
      if (!selectedRange || selectedRange.startContainer !== range.startContainer || selectedRange.startOffset !== range.startOffset
        || selectedRange.endContainer !== range.endContainer || selectedRange.endOffset !== range.endOffset) return;
      const fragment = editor.ownerDocument.createDocumentFragment();
      const lines = text.replace(/\r\n?/g, '\n').split('\n');
      let last: Text | null = null;
      lines.forEach((line, index) => {
        if (index > 0) fragment.append(editor.ownerDocument.createElement('br'));
        last = editor.ownerDocument.createTextNode(line);
        fragment.append(last);
      });
      range.deleteContents();
      range.insertNode(fragment);
      if (last) range.setStart(last, (last as Text).length);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      edited = true;
      this.inputEvent(editor, 'input', text);
    } finally {
      editor.removeEventListener('input', onInput, true);
      editor.removeEventListener('beforeinput', onBefore, true);
      if (!edited && editor.textContent === originalText && snapshot.caret && editor.contains(snapshot.caret.startContainer)) {
        selection.removeAllRanges();
        selection.addRange(snapshot.caret);
      }
    }
  }
}
