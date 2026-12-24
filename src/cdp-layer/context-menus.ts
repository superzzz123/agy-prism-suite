// 对话列表 + 文件胶囊/文件树 + 对话内容双区右键增强模块（净室原创实现）
// 设计规范（吸收成熟桌面插件克制风格）：
// 1. 极简原生风：统一实底语义色板与单色线框图标，圆角 10px、单行高 30px、柔和强调色悬停；
// 2. 精准识别 Antigravity 文件胶囊（[data-uri]）、a[href^="file://"]、右侧文件树（[role="treeitem"] Fiber）、绝对路径文本；
// 3. 完整跨平台兼容 macOS（Finder / open -R）/ Windows（资源管理器 / explorer /select）/ Linux（xdg-open），支持「打开方式 ›」动态二级子菜单；
// 4. Shift + 右键直接放行原生菜单；输入框 / 原生 Portal 菜单 / 本插件浮层全部放行。

import { extractThoughtTarget, HoverIntentController } from './ux-polish.js';
import { APPLE_FOLDER_COLORS, SIDEBAR_TREE_HOST_ID } from './sidebar-switcher.js';
import { resolveLayer2SurfacePalette } from './prism-fx.js';
import { copyTextFallback } from './l2-utils.js';
import {
  executeNativeForkOption,
  pickNativeForkIcon,
  probeNativeForkOptions,
  type NativeForkOptionDescriptor,
  type NativeForkProbeHooks
} from './native-fork-menu.js';
import { cdpT } from '../i18n/cdp-i18n.js';
import { parseFileUriToLocalPath } from '../shared/path-key.js';
import type { PrismAccentPreset, PrismThemeMode } from '../shared/types.js';

export interface InstalledAppSummary {
  id: string;
  label: string;
  kind: 'editor' | 'terminal';
}

export interface ContextMenuFolderOption { id: string; projectKey: string; path: string; color?: string; depth?: number }
export interface ContextMenuTagOption { id: string; name: string; color?: string }
export interface ContextMenuSessionMeta {
  conversationId: string; projectKey?: string; pinned?: boolean; starred?: boolean;
  archived?: boolean; folderId?: string | null; tags?: string[];
  forkedFromConversationId?: string; worktreeBranch?: string | null;
}
export interface ContextMenuSessionTaxonomyContext {
  session?: ContextMenuSessionMeta; folders: ContextMenuFolderOption[]; tags: ContextMenuTagOption[]; projectKey?: string;
}

export interface ContextMenuCallbacks {
  isDark: () => boolean;
  themeMode?: PrismThemeMode | (() => PrismThemeMode);
  accentPreset?: PrismAccentPreset | (() => PrismAccentPreset | undefined);
  installedApps: InstalledAppSummary[];
  resolveWorkspaceRoot?: () => string;
  /** 若当前活跃会话位于 Git Worktree，返回其 Worktree 与主仓路径以便文件菜单提供主仓对照入口 */
  resolveWorktreeContext?: () => { worktreePath: string; mainRepoPath: string; branch?: string } | null;
  interceptDocumentContextMenu?: boolean;
  onBeforeOpenMenu?: () => void;
  onNewSession?: (payload: { projectKey: string; folderId?: string | null; folderName?: string }) => void;
  onCreateFolder?: (payload: { name: string; projectKey: string; parentId: string | null; color?: string; icon?: string }) => void;
  onRenameFolder?: (payload: { folderId: string; name: string; projectKey: string; color?: string; icon?: string }) => void;
  onEditFolderPrompt?: (payload: { folderId: string; folderName: string; projectKey: string; customPrompt?: string }) => void;
  onUpdateProjectStyle?: (payload: { projectKey: string; icon?: string; color?: string }) => void;
  onOpenIconPicker?: (payload: { kind: 'project' | 'folder'; projectKey: string; folderId?: string; clientX: number; clientY: number }) => void;
  onDeleteFolder?: (payload: { folderId: string; projectKey: string }) => void;
  onReorderFolders?: (payload: { projectKey: string; parentId: string | null; orderedFolderIds: string[] }) => void;
  onMoveFolder?: (payload: { folderId: string; parentId: string | null; projectKey: string }) => void;
  onToggleProjectFolders?: (payload: { projectKey: string; expand: boolean }) => void;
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
  onSummarizeThought?: (text: string) => void;
  onExportMarkdownUpTo?: (payload: { upToTurn: number }) => void;
  thoughtSummaryEnabled?: () => boolean;
  /** 能力缺省开启，保留旧调用方行为；每次组装菜单时读取。 */
  quickLookEnabled?: () => boolean;
  taxonomyEnabled?: () => boolean;
  codeFoldEnabled?: () => boolean;
  getSessionTaxonomyContext?: (conversationId: string) => ContextMenuSessionTaxonomyContext | null;
  onMoveToFolder?: (payload: { conversationId: string; folderId: string | null; projectKey?: string }) => void;
  onMoveManyToFolder?: (payload: { conversationIds: string[]; folderId: string | null; projectKey?: string }) => void;
  onCreateFolderAndMove?: (payload: { conversationId: string; name: string; projectKey?: string }) => void;
  onCreateFolderAndMoveMany?: (payload: { conversationIds: string[]; name: string; projectKey?: string }) => void;
  onDeleteConversations?: (payload: { conversationIds: string[]; titles: string[] }) => void;
  onJumpToSession?: (conversationId: string) => void;
  onToggleTag?: (payload: { conversationId: string; tagId: string; nextTags: string[] }) => void;
  onCreateTagAndApply?: (payload: { conversationId: string; name: string; currentTags: string[] }) => void;
  onCopyHandoff?: (payload: { conversationId: string; title: string; upToTurn?: number }) => void;
  onQuoteSessionSummary?: (payload: { conversationId: string; title: string }) => void;
  onExportSessionMarkdown?: (payload: { conversationId: string; title: string }) => void;
  onQuickLookFile?: (payload: { filePath: string; line?: number; mode?: 'source' | 'diff' }) => void;
  onAddAntigravityIgnore?: (payload: { filePath: string }) => void;
  onQuoteFilePathOnly?: (payload: { filePath: string; fileName: string; line?: number }) => void;
  onAddQuoteChip?: (payload: { kind: 'selection' | 'file_path'; label: string; content: string; sourcePath?: string }) => void;
  onNewConversationWithPrompt?: (prompt: string) => void;
  onQuickLookCodeBlock?: (payload: { code: string; language: string; title: string }) => void;
  onOpenUrlInInternalBrowser?: (payload: { url: string; target?: HTMLElement | null }) => void;
  onOpenUrlInDefaultBrowser?: (payload: { url: string; target?: HTMLElement | null }) => void;
  onCopyUrl?: (payload: { url: string }) => void;
}

interface MenuEntry {
  label?: string;
  title?: string;
  icon?: MenuIconName;
  checked?: boolean;
  dotColor?: string;
  depth?: number;
  hint?: string;
  danger?: boolean;
  disabled?: boolean;
  divider?: boolean;
  /** Finder 风格 7 色标签圆点条（用于项目与分区右键顶部即时换色） */
  colorSwatches?: Array<{ color: string; label: string; active: boolean; reset?: boolean; run: () => void }>;
  submenu?: MenuEntry[];
  /** 展开二级菜单时按需异步解析真实菜单项（如直接复用宿主原生 Fork 子菜单） */
  loadSubmenu?: () => Promise<MenuEntry[]>;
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

// 所有菜单使用同一坐标系与线宽，避免平台字体影响图标对齐。
const MENU_ICON_PATHS = {
  folder: 'M2 4.5V3h4l1.5 2H14v8H2Z',
  tag: 'M2 2h5l7 7-5 5-7-7Z M5 5h.01',
  pin: 'M6 2h5l-1 4 2 3H8l-4 5 M8 9H4l3-3Z',
  star: 'm8 1.5 2 4.1 4.5.7-3.3 3.2.8 4.5L8 11.9 4 14l.8-4.5L1.5 6.3 6 5.6Z',
  handoff: 'M9 2H3v12h10V8 M7 7h7 M11 4l3 3-3 3 M5 10h3',
  quote: 'M2 4h5v5H4v3H2V4Z M9 4h5v5h-3v3H9V4Z',
  export: 'M8 2v8 M5 7l3 3 3-3 M2 10v4h12v-4',
  link: 'm6 10 4-4 M6 12l-1 1a2.8 2.8 0 0 1-4-4l3-3a2.8 2.8 0 0 1 4 0 M10 4l1-1a2.8 2.8 0 0 1 4 4l-3 3a2.8 2.8 0 0 1-4 0',
  edit: 'm3 10 8-8 3 3-8 8-4 1Z M9 4l3 3',
  more: 'M3 8h.01 M8 8h.01 M13 8h.01',
  archive: 'M2 2h12v3H2Z M3 5v9h10V5 M6 8h4',
  plus: 'M8 3v10 M3 8h10',
  trash: 'M2 4h12 M6 4V2h4v2 M3 4l1 10h8l1-10 M6 7v4 M10 7v4',
  sparkles: 'm8 2 1.6 4.4L14 8l-4.4 1.6L8 14l-1.6-4.4L2 8l4.4-1.6Z',
  lock: 'M3 7h10v7H3Z M5 7V5a3 3 0 0 1 6 0v2',
  copy: 'M6 6h8v8H6Z M10 6V2H2v8h4',
  code: 'm5 4-4 4 4 4 M11 4l4 4-4 4 M9 2 7 14',
  terminal: 'm3 4 4 4-4 4 M9 12h4',
  preview: 'M1 8s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5Z M10 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  diff: 'M4 2v9a2 2 0 0 0 2 2h6 M9.2 3.5h4.6 M11.5 1.2v4.6 M2 2h4 M10 11l2 2-2 2',
  fork: 'M5 2a1.5 1.5 0 1 1 0 3a1.5 1.5 0 1 1 0-3 M11 2a1.5 1.5 0 1 1 0 3a1.5 1.5 0 1 1 0-3 M5 11a1.5 1.5 0 1 1 0 3a1.5 1.5 0 1 1 0-3 M5 5v6 M11 5v1a3 3 0 0 1-3 3H5',
  history: 'M2 6a6 6 0 1 1 0 4 M2 2v4h4 M8 4v4l3 2',
  ignore: 'M14 8A6 6 0 1 1 2 8a6 6 0 0 1 12 0Z M4 4l8 8',
  open: 'M9 2h5v5 M14 2 7 9 M6 3H2v11h11v-4',
  globe: 'M14 8A6 6 0 1 1 2 8a6 6 0 0 1 12 0Z M2 8h12 M8 2a9.5 9.5 0 0 1 0 12 M8 2a9.5 9.5 0 0 0 0 12',
  file: 'M3 1.5h6L13 6v8.5H3Z M9 1.5V6h4',
  chat: 'M2 2h12v9H7l-4 3v-3H2Z M5 5h6 M5 8h4',
  review: 'M6 2H2v12h12v-4 M8 5l2 2 4-4 M5 10h3',
  fold: 'm4 2 4 3 4-3 M2 8h12 M4 14l4-3 4 3',
  queue: 'M2 3h12 M2 7h8 M2 11h6 M12 9v6 M9 12h6',
  snippet: 'M3 2h10v12l-5-3-5 3Z',
  compact: 'M2 2l4 4 M2 6h4V2 M14 14l-4-4 M10 14v-4h4',
  up: 'M8 14V3 M3 8l5-5 5 5',
  down: 'M8 2v11 M3 8l5 5 5-5',
  top: 'M2 2h12 M8 14V5 M4 9l4-4 4 4',
  bottom: 'M2 14h12 M8 2v9 M4 7l4 4 4-4',
  smile: 'M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12Z M5.6 9.5c.6 1 1.5 1.5 2.4 1.5s1.8-.5 2.4-1.5 M6 6.4h.01 M10 6.4h.01'
} as const;
type MenuIconName = keyof typeof MENU_ICON_PATHS;

function renderMenuIconSvg(icon: MenuIconName): string {
  return `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${MENU_ICON_PATHS[icon]}"/></svg>`;
}

const CHEVRON_SVG = '<svg class="chev-svg" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5L10.5 8L6 12.5"/></svg>';
const CHECK_SVG = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8l3 3 7-7"/></svg>';

/** 分类颜色来自持久化数据，仅接受颜色字面量与单个变量引用，拒绝声明及标记注入。 */
function sanitizeCssColor(value?: string): string {
  if (typeof value !== 'string' || value.length > 128) return '';
  const color = value.trim();
  if (/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(color) || /^var\(--[a-z_][\w-]*\)$/i.test(color)) return color;
  const num = '[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)';
  const channel = `${num}%?`;
  const hue = `${num}(?:deg|grad|rad|turn)?`;
  const rgb = `(?:${channel}\\s*,\\s*${channel}\\s*,\\s*${channel}(?:\\s*,\\s*${channel})?|${channel}\\s+${channel}\\s+${channel}(?:\\s*/\\s*${channel})?)`;
  const hsl = `(?:${hue}\\s*,\\s*${num}%\\s*,\\s*${num}%(?:\\s*,\\s*${channel})?|${hue}\\s+${num}%\\s+${num}%(?:\\s*/\\s*${channel})?)`;
  return new RegExp(`^(?:rgba?\\(\\s*${rgb}\\s*\\)|hsla?\\(\\s*${hsl}\\s*\\))$`, 'i').test(color) ? color : '';
}

/** 主菜单与子菜单复用槽位渲染，勾选提示仍保留原数据契约。 */
function renderMenuEntry(entry: MenuEntry, index: number, indexAttr: 'idx' | 'sidx'): string {
  if (entry.divider) return '<hr />';
  if (entry.colorSwatches?.length) {
    const dots = entry.colorSwatches.map((swatch, sIdx) => {
      const safe = swatch.color ? sanitizeCssColor(swatch.color) : '';
      const styleAttr = safe ? `style="background:${safe};color:${safe}"` : '';
      const cls = swatch.reset ? 'swatch-dot swatch-reset' : 'swatch-dot';
      return `<button type="button" class="${cls}" data-swatch-idx="${sIdx}" aria-pressed="${swatch.active}" aria-label="${escHtml(swatch.label)}" title="${escHtml(swatch.label)}" ${styleAttr}>${swatch.reset ? '×' : ''}</button>`;
    }).join('');
    return `<div class="color-strip" role="group" aria-label="${escHtml(entry.label || '')}" data-swatch-entry="${index}">${dots}</div>`;
  }
  const hasSub = Boolean(entry.submenu?.length || entry.loadSubmenu);
  const checked = entry.checked || entry.hint === '✓';
  const dotColor = sanitizeCssColor(entry.dotColor);
  const leftSlot = dotColor ? `<span class="dot" aria-hidden="true" style="background:${dotColor}"></span>`
    : entry.icon ? `<span class="ico" aria-hidden="true">${renderMenuIconSvg(entry.icon)}</span>` : '';
  const rightSlot = hasSub ? `<span class="chev" aria-hidden="true">${CHEVRON_SVG}</span>`
    : checked ? `<span class="check-ico" aria-hidden="true">${CHECK_SVG}</span>`
      : entry.hint ? `<span class="hint">${escHtml(entry.hint)}</span>` : '';
  const depth = typeof entry.depth === 'number' && entry.depth > 0
    ? `style="--depth:${Math.min(6, Math.max(0, Math.floor(entry.depth)))}"` : '';
  const titleAttr = entry.title ? `title="${escHtml(entry.title)}"` : '';
  const subAttrs = hasSub ? 'data-has-sub="1" aria-haspopup="menu" aria-expanded="false"' : '';
  return `<button type="button" class="item ${entry.danger ? 'is-danger' : ''}" data-${indexAttr}="${index}" ${subAttrs} ${checked ? 'data-checked="1"' : ''} ${entry.disabled ? 'disabled' : ''} ${titleAttr} ${depth}>${leftSlot}<span class="lbl">${escHtml(entry.label || '')}</span>${rightSlot}</button>`;
}

const MESSAGE_UI_SELECTOR = 'button, svg, style, script, [role="toolbar"], .code-header, [data-agy-prism-fold-btn], [id^="agy-prism-"]';

/** 在副本中剥离展示控件；只有全部有效行都携带连续行号时才移除文本前缀。 */
export function extractPureCodeText(preEl: HTMLElement): string {
  const clone = typeof preEl.cloneNode === 'function' ? preEl.cloneNode(true) as HTMLElement : null;
  clone?.querySelectorAll(`${MESSAGE_UI_SELECTOR}, .line-number, .line-numbers, [data-line-number], td.hljs-ln-numbers`)
    .forEach((el) => el.remove());
  const readCode = (node: Node): string => {
    if (node.nodeType === 3) return node.textContent || '';
    const el = node as HTMLElement;
    if (el.tagName === 'BR') return '\n';
    const body = Array.from(node.childNodes ?? []).map(readCode).join('');
    return /^(TR|DIV|P)$/.test(el.tagName) && !body.endsWith('\n') ? `${body}\n` : body;
  };
  const root = clone?.querySelector<HTMLElement>('code') ?? clone;
  const raw = root?.childNodes?.length ? readCode(root) : (root?.textContent ?? preEl.innerText ?? preEl.textContent ?? '');
  const lines = raw.replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '').split('\n');
  const numbered = lines.filter((line) => line.trim()).map((line) => line.match(/^\s*(\d+)[\t ]+(\S.*|)$/));
  const continuous = numbered.length > 1 && numbered.every((match, index) => match
    && Number.isSafeInteger(Number(match[1])) && (index === 0 || Number(match[1]) === Number(numbered[index - 1]?.[1]) + 1));
  return (continuous ? lines.map((line) => line.replace(/^\s*\d+[\t ]/, '')) : lines).join('\n');
}

/** 保留消息语义结构，过滤插件及宿主操作控件，不修改原消息节点。 */
export function extractCleanMessageMarkdown(msgContainer: HTMLElement): string {
  if (!msgContainer.childNodes?.length) return (msgContainer.innerText || msgContainer.textContent || '').trim();
  const walk = (node: Node): string => {
    if (node.nodeType === 3) return node.textContent || '';
    if (node.nodeType !== 1) return '';
    const el = node as HTMLElement;
    if (el.matches?.(MESSAGE_UI_SELECTOR)) return '';
    const tag = el.tagName.toLowerCase();
    if (tag === 'pre') {
      const code = extractPureCodeText(el);
      const lang = el.querySelector('code')?.className.match(/language-([\w-]+)/)?.[1] || '';
      const fence = '`'.repeat(Math.max(3, ...Array.from(code.matchAll(/`+/g), (m) => m[0].length + 1)));
      return `\n\n${fence}${lang}\n${code}\n${fence}\n\n`;
    }
    const body = Array.from(el.childNodes).map(walk).join('');
    if (tag === 'code') {
      const fence = '`'.repeat(Math.max(1, ...Array.from(body.matchAll(/`+/g), (m) => m[0].length + 1)));
      return `${fence}${body.includes('`') ? ' ' : ''}${body}${body.includes('`') ? ' ' : ''}${fence}`;
    }
    if (/^h[1-6]$/.test(tag)) return `\n\n${'#'.repeat(Number(tag[1]))} ${body.trim()}\n\n`;
    if (tag === 'li') {
      const siblings = Array.from(el.parentElement?.children ?? []);
      const marker = el.parentElement?.tagName === 'OL' ? `${siblings.indexOf(el) + Number(el.parentElement.getAttribute('start') || 1)}.` : '-';
      return `${marker} ${body.trim().replace(/\n/g, '\n  ')}\n`;
    }
    if (tag === 'blockquote') return `\n\n> ${body.trim().replace(/\n/g, '\n> ')}\n\n`;
    if (tag === 'br') return '\n';
    if (tag === 'strong' || tag === 'b') return `**${body}**`;
    if (tag === 'em' || tag === 'i') return `*${body}*`;
    if (tag === 'a') return `[${body}](${el.getAttribute('href') || ''})`;
    return /^(p|div|section|article|ul|ol)$/.test(tag) ? `\n\n${body.trim()}\n\n` : body;
  };
  return walk(msgContainer).trim();
}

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

/** 剥离句末标点时保留成对括号，文本命中范围与最终打开的地址共用此规则。 */
function trimUrlTrailingPunctuation(raw: string): string {
  const extraClosers: Record<string, number> = {
    ')': raw.split(')').length - raw.split('(').length,
    ']': raw.split(']').length - raw.split('[').length,
    '}': raw.split('}').length - raw.split('{').length
  };
  let end = raw.length;
  while (end > 0) {
    const last = raw[end - 1];
    if (/[.,;:!?'">。，；：！？、’”》」』】）]/u.test(last)) end--;
    else if (extraClosers[last] > 0) { extraClosers[last]--; end--; }
    else break;
  }
  return raw.slice(0, end);
}

/** 只接受显式的 HTTP(S) 绝对地址，拒绝空白、控制字符与宿主内部协议。 */
export function normalizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 4096 || /[\u0000-\u001f\u007f\s]/u.test(trimmed) || !/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimUrlTrailingPunctuation(trimmed));
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname ? parsed.href : null;
  } catch {
    return null;
  }
}

/** 菜单与提示统一展示短主机名，并保留非默认端口。 */
export function formatUrlHostHint(url: string): string {
  try {
    const host = new URL(url).host.replace(/^www\./i, '');
    return host.length > 24 ? `${host.slice(0, 23)}…` : host;
  } catch {
    return '';
  }
}

const EXTERNAL_IMAGE_PLACEHOLDER_SELECTOR =
  '[data-testid*="external-image"], [data-testid*="image-placeholder"], [data-testid*="click-to-load"], [data-external-image]';
const FILE_VIEWER_PANEL_SELECTOR =
  '[data-testid*="file-view"], [data-testid*="file-viewer"], [data-testid*="diff-view"], [data-testid*="side-panel"], [data-side-panel-focus-scope="true"]';
const URL_EXCLUDED_SELECTOR = 'aside, nav, header, input, textarea, select, [contenteditable="true"], [data-lexical-editor="true"], '
  + '.surface-composer-card, [data-testid="agent-input-box"], [data-testid="conversation-list-sidebar"], [data-testid="sidebar"], '
  + '[role="tablist"], [role="tab"], [data-testid*="browser-tab"], [data-testid*="browser-toolbar"], '
  + 'iframe, agent-embed, [data-testid*="inline-widget"], [data-testid*="interactive-widget"], [data-testid*="mcp-app"], [data-testid*="agent-embed"], '
  + '[data-testid*="plugin-card"], [data-testid*="plugin-link"], [data-testid*="marketplace-card"], plugin-card, '
  + `${EXTERNAL_IMAGE_PLACEHOLDER_SELECTOR}, ${FILE_VIEWER_PANEL_SELECTOR}, `
  + '[data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"], dialog[open], [id^="agy-prism-"]';
const URL_CONVERSATION_SELECTOR = '[data-testid="conversation-view"], [data-testid="agent-response"], [data-testid="assistant-message"], '
  + '[data-testid="autoscroll-viewport"], [data-testid="overview-panel"], '
  + '[data-testid="user-message"], [data-testid="user-message-content"], [data-testid="worked-for-collapsible"], [data-testid="step-plan-chip"], '
  + '[data-testid="artifact-card"], [data-testid="changed-files-card"], article, .prose, main';
const CONVERSATION_AREA_SELECTOR = '[data-testid="conversation-view"], [data-testid="autoscroll-viewport"], [data-testid="overview-panel"]';
const TOOL_BLOCK_SELECTOR = '[data-testid="worked-for-collapsible"], [data-testid="step-plan-chip"], [data-testid="artifact-card"], '
  + '[data-testid="changed-files-card"], details, [data-testid*="tool"], [data-testid*="thinking"]';

/** 只读链接属性与光标处文本，不包装或改写宿主维护的文本节点。 */
export function extractConversationUrlAtPoint(
  target: EventTarget | null, clientX: number, clientY: number, doc: Document = document,
  opts?: { allowSelectionFallback?: boolean }
): string | null {
  const targetNode = target as Node | null;
  const el = targetNode?.nodeType === 3 ? targetNode.parentElement : target as Element | null;
  const isConversationTarget = (node: Element): boolean => !node.closest(URL_EXCLUDED_SELECTOR)
    && Boolean(node.closest(URL_CONVERSATION_SELECTOR)) && !node.closest('[data-uri], a[href^="file://"]');
  if (!el || typeof el.closest !== 'function' || !isConversationTarget(el)) return null;
  const link = el.closest<HTMLAnchorElement>('a[href]');
  if (link) return normalizeHttpUrl(link.getAttribute('href') || '');

  let node: Node | null = null;
  let offset = 0;
  if (typeof doc.caretRangeFromPoint === 'function') {
    const caret = doc.caretRangeFromPoint(clientX, clientY);
    node = caret?.startContainer ?? null;
    offset = caret?.startOffset ?? 0;
  } else {
    const caret = (doc as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null })
      .caretPositionFromPoint?.(clientX, clientY);
    node = caret?.offsetNode ?? null;
    offset = caret?.offset ?? 0;
  }
  if (node?.nodeType === 3 && node.parentElement && isConversationTarget(node.parentElement)) {
    for (const match of (node.textContent || '').matchAll(/https?:\/\/[^\s<>"'`）】」》]+/gi)) {
      const matchStart = match.index;
      const cleanRaw = trimUrlTrailingPunctuation(match[0]);
      const trimmedEnd = matchStart + cleanRaw.length;
      if (offset < matchStart || offset > trimmedEnd) continue;
      const url = normalizeHttpUrl(cleanRaw);
      if (!url) continue;
      // 光标接口会把行尾空白吸附到末字符；必须再验证鼠标实际落在链接矩形附近。
      if (typeof doc.createRange === 'function') {
        const range = doc.createRange();
        range.setStart(node, matchStart);
        range.setEnd(node, trimmedEnd);
        if (typeof range.getClientRects === 'function' && !Array.from(range.getClientRects()).some((rect) =>
          (rect.width > 0 || rect.height > 0) && clientX >= rect.left - 6 && clientX <= rect.right + 6
          && clientY >= rect.top - 6 && clientY <= rect.bottom + 6)) continue;
      }
      return url;
    }
  }
  if (opts?.allowSelectionFallback === true) {
    const selection = (doc.defaultView?.getSelection?.() ?? window.getSelection?.())?.toString().trim() || '';
    return normalizeHttpUrl(selection);
  }
  return null;
}

function revealLabel(): string {
  if (isMacPlatform()) return cdpT('在 Finder 中显示', 'Reveal in Finder');
  if (isWindowsPlatform()) return cdpT('在资源管理器中显示', 'Reveal in File Explorer');
  return cdpT('打开所在文件夹', 'Open Containing Folder');
}

function copyTextSafe(text: string): boolean {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).catch(() => {
      copyTextFallback(text);
    });
    return true;
  }
  return copyTextFallback(text);
}

/** 三区菜单与内联输入框共享实底色板，保留桌面菜单的紧凑尺寸。 */
export function buildMenuCss(themeMode: PrismThemeMode, isDark: boolean, accentPreset?: PrismAccentPreset): string {
  const pal = resolveLayer2SurfacePalette(themeMode, isDark, accentPreset);
  return `
    :host { --prism-accent: ${pal.accent}; --prism-muted: ${pal.muted}; }
    *, *::before, *::after { box-sizing: border-box; }
    .menu, .submenu {
      position: fixed;
      pointer-events: auto;
      min-width: 216px;
      max-width: 276px;
      width: auto;
      padding: 4px;
      border-radius: 10px;
      background: ${pal.panelBg};
      border: 1px solid ${pal.borderStrong};
      box-shadow: ${pal.shadow}, inset 0 1px 0 ${pal.isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.72)'};
      color: ${pal.text};
      font: 450 12.5px/18px -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      animation: prismMenuIn 95ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .submenu {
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
      color: ${pal.text};
      padding: 5px 10px;
      padding-left: calc(10px + var(--depth, 0) * 12px);
      border-radius: 6px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font: inherit;
      text-align: left;
      white-space: nowrap;
      transition: background 100ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 100ms ease, color 100ms ease;
    }
    button.item .lbl {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    button.item:hover,
    button.item.is-sub-open,
    button.item:focus-visible {
      background: ${pal.accentSoft};
      background: color-mix(in srgb, ${pal.accent} ${pal.isDark ? '24%' : '15%'}, ${pal.surfaceRaised});
      box-shadow: inset 0 0 0 1px color-mix(in srgb, ${pal.accent} ${pal.isDark ? '46%' : '34%'}, transparent);
      color: ${pal.isDark ? '#f8fafc' : '#0f172a'};
      outline: none;
    }
    button.item:hover .ico,
    button.item.is-sub-open .ico,
    button.item:focus-visible .ico,
    button.item:hover .chev,
    button.item.is-sub-open .chev { color: ${pal.accent}; }
    button.item:hover .hint,
    button.item.is-sub-open .hint { color: ${pal.text}; opacity: 0.78; }
    button.item:disabled { opacity: 0.42; cursor: default; pointer-events: none; }
    button.item.is-danger,
    button.item.is-danger .ico {
      color: ${pal.danger};
    }
    button.item.is-danger:hover,
    button.item.is-danger:focus-visible {
      background: color-mix(in srgb, ${pal.danger} 14%, transparent);
      background: color-mix(in srgb, ${pal.danger} ${pal.isDark ? '22%' : '14%'}, ${pal.surfaceRaised});
      box-shadow: inset 0 0 0 1px color-mix(in srgb, ${pal.danger} ${pal.isDark ? '48%' : '34%'}, transparent);
      color: ${pal.danger};
    }
    .ico { width: 14px; height: 14px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; color: ${pal.muted}; }
    .dot { width: 7px; height: 7px; margin: 0 3.5px; border-radius: 999px; flex-shrink: 0; }
    .check-ico { width: 13px; height: 13px; color: ${pal.accent}; flex-shrink: 0; display: inline-flex; }
    .hint {
      font-size: 11px;
      color: ${pal.muted};
      flex-shrink: 0;
    }
    .chev {
      width: 12px;
      height: 12px;
      display: inline-flex;
      color: ${pal.muted};
      flex-shrink: 0;
    }
    hr {
      border: none;
      border-top: 1px solid ${pal.border};
      margin: 4px 6px;
    }
    .color-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 5px 8px 6px;
    }
    .swatch-dot {
      width: 15px;
      height: 15px;
      min-width: 15px;
      padding: 0;
      border: none;
      border-radius: 50%;
      cursor: pointer;
      transition: transform 110ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 110ms ease;
    }
    .swatch-dot:hover { transform: scale(1.18); }
    .swatch-dot[aria-pressed="true"] {
      box-shadow: 0 0 0 2px ${pal.panelBg}, 0 0 0 3.6px currentColor;
    }
    .swatch-reset {
      background: transparent;
      border: 1.5px dashed ${pal.muted};
      color: ${pal.muted};
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 9px;
      line-height: 1;
    }
    .swatch-reset[aria-pressed="true"] {
      box-shadow: 0 0 0 2px ${pal.panelBg}, 0 0 0 3.4px ${pal.accent};
    }
    .rename-box {
      position: fixed;
      pointer-events: auto;
      width: 316px;
      padding: 12px;
      border-radius: 12px;
      background: ${pal.panelBg};
      border: 1px solid ${pal.borderStrong};
      box-shadow: ${pal.shadow};
      color: ${pal.text};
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
      border: 1px solid ${pal.border};
      background: ${pal.surfaceRaised};
      color: ${pal.text};
      font: inherit;
      outline: none;
      margin-bottom: 9px;
    }
    .rename-input:focus { border-color: ${pal.accent}; }
    .rename-actions { display: flex; justify-content: flex-end; gap: 7px; }
    .rename-btn {
      border: 1px solid ${pal.border};
      background: transparent;
      color: ${pal.text};
      padding: 5px 11px;
      border-radius: 7px;
      cursor: pointer;
      font: inherit;
      font-size: 12px;
    }
    .rename-btn.primary {
      background: ${pal.accent};
      border-color: ${pal.accent};
      color: ${pal.accentFg};
      font-weight: 600;
    }
    @media (prefers-reduced-motion: reduce) { .menu, .submenu { animation: none; } button.item { transition: none; } }
  `;
}

function isAbsoluteFilePath(path: string): boolean {
  return /^(?:\/|[A-Za-z]:[\\/]|\\\\)/.test(path);
}

/** 校验解码后的路径，盘符只允许出现在开头，拒绝协议、对话路由和穿越段。 */
function isSafeFilePath(path: string): boolean {
  const withoutDrive = path.replace(/^[A-Za-z]:[\\/]/, '');
  return Boolean(path && path !== '.' && path !== './') && !/[\u0000-\u001f\u007f-\u009f<>:"|?*#]/u.test(withoutDrive)
    && !/(?:^|[\\/])\.\.(?:[\\/]|$)/.test(path) && !/^[\\/]c(?:[\\/]|$)/i.test(path)
    && (isAbsoluteFilePath(path) || !/\s/u.test(path));
}

function parseFileUriString(raw: string, workspaceRoot?: string): ExtractedFileTarget | null {
  const trimmed = raw.trim();
  if (!trimmed || /[\u0000-\u001f\u007f-\u009f]/u.test(raw)
    || /^(?:https?|mailto|javascript|data|antigravity|vscode):/i.test(trimmed)) return null;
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

  // 从末尾匹配行列号，不会把 Windows 盘符当作行号分隔符。
  const suffix = body.match(/:(\d+)(?::(\d+))?$/);
  if (suffix) {
    line ??= Number(suffix[1]);
    if (suffix[2]) col ??= Number(suffix[2]);
    body = body.slice(0, suffix.index);
  }
  if ((line !== undefined && (!Number.isSafeInteger(line) || line < 1))
    || (col !== undefined && (!Number.isSafeInteger(col) || col < 1))) return null;

  let filePath = body;
  const fileUri = /^file:\/\//i.test(body);
  if (fileUri) {
    const isWinEnv = typeof navigator !== 'undefined' && /win/i.test(navigator.platform || navigator.userAgent || '');
    const parsed = parseFileUriToLocalPath(body, { platform: isWinEnv ? 'win32' : '' });
    if (!parsed) return null;
    filePath = parsed.path;
  }

  if (!isSafeFilePath(filePath) || !filePath.replace(/[\\/]/g, '')) return null;
  const cleanRel = filePath.replace(/^(?:\.[\\/])+/, '');
  if (!isAbsoluteFilePath(filePath)) {
    filePath = workspaceRoot && isAbsoluteFilePath(workspaceRoot) && isSafeFilePath(workspaceRoot)
      ? `${workspaceRoot.replace(/[\\/]$/, '')}/${cleanRel}` : cleanRel;
  }
  const fileName = filePath.split(/[\\/]/).filter(Boolean).pop() || filePath;
  return { rawUri: fileUri ? body : filePath, filePath, fileName, line, col };
}

/** 兼容宿主的字符串和 URI 对象，明确的非文件协议不能降级成普通路径。 */
function fileUriValue(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return null;
  const uri = value as { fsPath?: unknown; path?: unknown; scheme?: unknown };
  if (uri.scheme !== undefined && uri.scheme !== 'file') return null;
  if (typeof uri.fsPath === 'string') return uri.fsPath;
  return typeof uri.path === 'string' ? uri.path : null;
}

/** 先看节点自身属性，再有限向上读取 Fiber；兜底按钮只接受明确文件字段。 */
function extractUriFromFiber(el: HTMLElement, maxDepth = 10, explicitOnly = false): string | null {
  const readProps = (value: unknown): string | null => {
    if (!value || typeof value !== 'object') return null;
    const props = value as Record<string, unknown>;
    const entry = props?.entry as Record<string, unknown> | undefined;
    const file = props?.file as Record<string, unknown> | undefined;
    const artifactSnapshot = props?.artifactSnapshot as Record<string, unknown> | undefined;
    const artifact = props?.artifact as Record<string, unknown> | undefined;
    const href = fileUriValue(props.href);
    const values = explicitOnly
      ? [
          props.fileUri,
          props.bookmarkUri,
          props.artifactAbsoluteUri,
          artifactSnapshot?.artifactAbsoluteUri,
          artifactSnapshot?.uri,
          artifact?.artifactAbsoluteUri,
          artifact?.uri,
          /^file:\/\//i.test(href || '') ? href : null
        ]
      : [
          props.fileUri,
          props.href,
          props.bookmarkUri,
          props.artifactAbsoluteUri,
          artifactSnapshot?.artifactAbsoluteUri,
          artifactSnapshot?.uri,
          artifact?.artifactAbsoluteUri,
          artifact?.uri,
          entry?.uri,
          file?.uri,
          file?.path,
          file?.filePath,
          props.uri,
          props.filePath,
          props.path,
          props.relativePath
        ];
    for (const value of values) {
      const uri = fileUriValue(value);
      if (!uri || /\s/u.test(uri)) continue;
      const parsed = parseFileUriString(uri);
      if (parsed && !/\s/u.test(parsed.filePath)) return uri;
    }
    return null;
  };
  const record = el as unknown as Record<string, unknown>;
  const keys = Object.keys(el);
  const propsKey = keys.find((key) => key.startsWith('__reactProps$'));
  const ownUri = propsKey ? readProps(record[propsKey]) : null;
  if (ownUri) return ownUri;
  const fiberKey = keys.find((key) => key.startsWith('__reactFiber$'));
  let cur = fiberKey ? record[fiberKey] as Record<string, unknown> | null : null;
  for (let depth = 0; depth < maxDepth && cur; depth++) {
    const uri = readProps(cur.memoizedProps);
    if (uri) return uri;
    cur = (cur.return as Record<string, unknown> | null) ?? null;
  }
  return null;
}

/** 正文与标题需要路径形态或常见文件后缀，不能把版本号、日期或普通标签当成文件。 */
function parseVisibleFilePath(raw: string, workspaceRoot?: string): ExtractedFileTarget | null {
  const parsed = parseFileUriString(raw, workspaceRoot);
  if (!parsed || raw.length > 4096 || /^v?\d+(?:\.\d+)+(?:[-+][\w.-]+)?$/i.test(parsed.fileName)) return null;
  const plain = raw.trim().replace(/(?:#L?\d+(?:(?:C|:)\d+)?|:\d+(?::\d+)?)$/i, '');
  if (/^[\d./\\:-]+$/.test(plain)) return null;
  const knownExtension = /\.(?:[cm]?[jt]sx?|vue|svelte|py|java|go|rs|c|h|cpp|hpp|cs|swift|kt|rb|php|sh|bash|zsh|ps1|sql|html?|css|scss|less|mdx?|txt|rst|pdf|docx?|xlsx?|pptx?|jsonc?|ya?ml|toml|ini|conf|config|env|xml|csv|tsv|lock|svg|png|jpe?g|gif|webp|ico|avif|mp4|mov|webm|mkv|mp3|wav|ogg|flac)$/i;
  return isAbsoluteFilePath(plain) || plain.includes('/') || plain.includes('\\') || knownExtension.test(parsed.fileName) ? parsed : null;
}

/** 覆盖胶囊、文件链接、宿主文件行、行内路径及明确文件按钮，普通超链接交回链接菜单。 */
export function extractFileTarget(target: HTMLElement, workspaceRoot?: string): ExtractedFileTarget | null {
  const uriNode = target.closest<HTMLElement>('[data-uri]');
  const direct = parseFileUriString(uriNode?.getAttribute('data-uri') || '', workspaceRoot);
  if (direct) return direct;
  const anchor = target.closest<HTMLAnchorElement>('a[href]');
  if (/^https?:\/\//i.test(anchor?.getAttribute('href') || '')) return null;

  const link = target.closest<HTMLAnchorElement>('a[href^="file://"]');
  const linked = parseFileUriString(link?.getAttribute('href') || '', workspaceRoot);
  if (linked) return linked;

  const row = target.closest<HTMLElement>('bdi.context-scope-mention, [data-testid="changed-files-card-file"], '
    + '[data-testid="artifact-row"], [data-testid="view-file-step"], [role="treeitem"]');
  if (row) {
    for (const node of [row, ...row.querySelectorAll<HTMLElement>('[data-uri], a[href^="file://"], [title]')]) {
      const parsed = parseFileUriString(node.getAttribute('data-uri') || node.getAttribute('href') || '', workspaceRoot)
        || parseVisibleFilePath(node.getAttribute('title') || '', workspaceRoot);
      if (parsed) return parsed;
    }
    for (const node of [target, row]) {
      const parsed = parseFileUriString(extractUriFromFiber(node, 10) || '', workspaceRoot);
      if (parsed) return parsed;
    }
  }

  const codeEl = target.closest('code');
  if (codeEl && !codeEl.closest('pre')) {
    const parsed = parseVisibleFilePath(codeEl.textContent || '', workspaceRoot);
    if (parsed) return parsed;
  }
  const button = target.closest<HTMLElement>('button, a, [role="button"]');
  if (button?.closest(`${CONVERSATION_AREA_SELECTOR}, [data-testid="agent-response"], [data-testid="worked-for-collapsible"], `
    + '[data-testid="changed-files-card"], [data-testid="artifact-card"]')) {
    const uri = extractUriFromFiber(target, 6, true) || extractUriFromFiber(button, 6, true);
    return parseFileUriString(uri || '', workspaceRoot);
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
  kebabBtn: HTMLButtonElement | null;
} | null {
  const link = row.querySelector<HTMLAnchorElement>('a[href*="/c/"]') || row.closest<HTMLAnchorElement>('a[href*="/c/"]');
  const href = link?.getAttribute('href') || '';
  const match = href.match(/\/c\/([a-zA-Z0-9_-]+)/);
  const conversationId = match?.[1] || row.getAttribute('data-cascade-id') || row.getAttribute('data-sidebar-row-id');
  if (!conversationId) return null;

  const titleNode =
    row.querySelector<HTMLElement>('[data-testid="conversation-title"], span.truncate, p.truncate') || link || row;
  const title = (titleNode.textContent || '').replace(/\s+/g, ' ').trim();
  const kebabBtn = row.querySelector<HTMLButtonElement>('button[data-testid="conversation-kebab"]');

  return { conversationId, title: title || conversationId.slice(0, 8), kebabBtn };
}

function isBlockedContextTarget(target: HTMLElement): boolean {
  if (
    target.closest(
      'textarea, input, select, [contenteditable="true"], [data-lexical-editor="true"], [data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"], dialog[open], '
      + 'iframe, agent-embed, [data-testid*="inline-widget"], [data-testid*="interactive-widget"], [data-testid*="mcp-app"], [data-testid*="agent-embed"]'
    )
  ) {
    return true;
  }
  if (
    target.closest(
      '[id^="agy-prism-"], #agy-prism-l2-ctx-menu, #agy-prism-l2-rename-dialog, #agy-prism-l2-popover-host, #agy-prism-l2-mlab-host, #agy-prism-l2-mascot-host, #agy-prism-l2-mascot-chat, #agy-prism-l2-thought-summary, [data-agy-prism-inline-monitor], [data-agy-prism-model-menu-effort], '
      + '#agy-prism-l2-quick-preview, #agy-prism-l2-quick-switcher, #agy-prism-l2-edge-dock, #agy-prism-l2-drag-dropzone, #agy-prism-l2-selection-pill, #agy-prism-l2-quote-preview, #agy-prism-l2-composer-dock, #agy-prism-l2-scroll-jump'
      + `, #${SIDEBAR_TREE_HOST_ID}`
    )
  ) {
    return true;
  }
  return false;
}

/** 跨越影子边界时优先使用事件路径，兼容未提供路径的宿主事件。 */
function eventInsideHost(ev: Event, host: HTMLElement): boolean {
  return Boolean(ev.composedPath?.().includes(host)) || ev.target === host
    || (ev.target instanceof Node && host.contains(ev.target));
}

export class PrismContextMenuController {
  private openMenuHost: HTMLElement | null = null;
  private openRenameHost: HTMLElement | null = null;
  private menuOpenedAtMs = 0;
  private menuSessionSeq = 0;
  private nativeForkProbeDepth = 0;
  private syntheticProbeEvents?: WeakSet<Event>;
  private nativeForkCache?: Map<string, { options: NativeForkOptionDescriptor[]; kebabBtn: HTMLButtonElement | null }>;
  private nativeForkInFlight?: Map<
    string,
    { seq: number; task: Promise<{ options: NativeForkOptionDescriptor[]; kebabBtn: HTMLButtonElement | null }> }
  >;
  private wheelAccumPx = 0;
  private renameOpenedAtMs = 0;
  private renameFocusTimer: number | null = null;
  private submenuIntent: HoverIntentController | null = null;
  private foldedTools = new Map<HTMLElement, { folded: boolean; open?: boolean }>();
  private readonly disposers: Array<() => void> = [];
  private themeOverrides?: { themeMode?: PrismThemeMode; isDark?: boolean; accentPreset?: PrismAccentPreset };

  constructor(private readonly cb: ContextMenuCallbacks) {
    const bind = (t: EventTarget, ev: string, fn: EventListener, opts?: AddEventListenerOptions | boolean) => {
      t.addEventListener(ev, fn, opts);
      this.disposers.push(() => t.removeEventListener(ev, fn, opts));
    };

    if (this.cb.interceptDocumentContextMenu !== false) {
      bind(document, 'contextmenu', (ev) => this.handleContextMenu(ev as MouseEvent), true);
    }
    bind(
      document,
      'pointerdown',
      (ev) => {
        if (this.syntheticProbeEvents?.has(ev)) return;
        const openingRightClick = (ev as PointerEvent).button === 2 && Date.now() - this.menuOpenedAtMs < 150;
        if (this.openMenuHost && !openingRightClick && !eventInsideHost(ev, this.openMenuHost)) {
          this.closeMenu();
        }
        if (this.openRenameHost && !eventInsideHost(ev, this.openRenameHost)) {
          this.closeRename();
        }
      },
      true
    );
    bind(document, 'keydown', (ev) => {
      if (this.syntheticProbeEvents?.has(ev)) return;
      if ((ev as KeyboardEvent).key === 'Escape') {
        this.closeAll();
      }
    });
    bind(window, 'blur', () => {
      if ((this.nativeForkProbeDepth || 0) > 0) return;
      if (this.openMenuHost && Date.now() - this.menuOpenedAtMs >= 180) this.closeMenu();
      if (this.openRenameHost && Date.now() - this.renameOpenedAtMs >= 180) this.closeRename();
    });
    bind(window, 'resize', () => this.closeAll());
    bind(window, 'wheel', (ev) => {
      // 双指右键常伴随微滚，保护期后也只接受菜单外足够明确的滚动意图。
      if (!this.openMenuHost || Date.now() - this.menuOpenedAtMs < 220 || eventInsideHost(ev, this.openMenuHost)) return;
      const we = ev as WheelEvent;
      const scale = we.deltaMode === 1 ? 16 : we.deltaMode === 2 ? 120 : 1;
      this.wheelAccumPx += (Math.abs(we.deltaX || 0) + Math.abs(we.deltaY || 0)) * scale;
      if (this.wheelAccumPx >= 24) this.closeMenu();
    }, { passive: true, capture: true });
  }

  private toast(msg: string): void {
    this.cb.onShowToast?.(msg);
  }

  private resolveThemeArgs(): [PrismThemeMode, boolean, PrismAccentPreset | undefined] {
    const themeMode = this.themeOverrides?.themeMode
      ?? (typeof this.cb.themeMode === 'function' ? this.cb.themeMode() : this.cb.themeMode) ?? 'host';
    const isDark = this.themeOverrides?.isDark ?? this.cb.isDark();
    const accentPreset = this.themeOverrides && Object.hasOwn(this.themeOverrides, 'accentPreset')
      ? this.themeOverrides.accentPreset : typeof this.cb.accentPreset === 'function' ? this.cb.accentPreset() : this.cb.accentPreset;
    return [themeMode, isDark, accentPreset];
  }

  updateTheme(opts: { themeMode?: PrismThemeMode; isDark?: boolean; accentPreset?: PrismAccentPreset }): void {
    this.themeOverrides = { ...this.themeOverrides, ...opts };
    const css = buildMenuCss(...this.resolveThemeArgs());
    // 仅原位替换样式，保留子菜单展开状态、输入内容及光标，避免重挂载闪烁。
    for (const host of [this.openMenuHost, this.openRenameHost]) {
      const style = host?.shadowRoot?.querySelector('style');
      if (style) style.textContent = css;
    }
  }

  closeMenu(): void {
    this.menuSessionSeq = (this.menuSessionSeq || 0) + 1;
    this.nativeForkCache?.clear();
    // 保留 nativeForkInFlight 供串行等待在飞探测安全收尾；递增 menuSessionSeq 会自动取消旧探测
    this.submenuIntent?.destroy();
    this.submenuIntent = null;
    this.openMenuHost?.remove();
    this.openMenuHost = null;
    this.menuOpenedAtMs = 0;
    this.wheelAccumPx = 0;
  }

  private nativeForkProbeHooks(sessionSeq?: number): NativeForkProbeHooks {
    if (!this.syntheticProbeEvents) this.syntheticProbeEvents = new WeakSet<Event>();
    const synthetic = this.syntheticProbeEvents;
    return {
      onProbeStart: () => { this.nativeForkProbeDepth = (this.nativeForkProbeDepth || 0) + 1; },
      onProbeEnd: () => { this.nativeForkProbeDepth = Math.max(0, (this.nativeForkProbeDepth || 0) - 1); },
      registerSyntheticEvent: (ev) => { synthetic.add(ev); },
      ...(sessionSeq !== undefined ? { isCancelled: () => (this.menuSessionSeq || 0) !== sessionSeq } : {})
    };
  }

  private async loadCachedNativeForkProbe(
    conversationId: string,
    initialKebabBtn: HTMLButtonElement | null
  ): Promise<{ options: NativeForkOptionDescriptor[]; kebabBtn: HTMLButtonElement | null }> {
    if (!this.nativeForkCache) this.nativeForkCache = new Map();
    if (!this.nativeForkInFlight) this.nativeForkInFlight = new Map();
    const cached = this.nativeForkCache.get(conversationId);
    if (cached) return cached;
    const sessionSeq = this.menuSessionSeq || 0;
    const existing = this.nativeForkInFlight.get(conversationId);
    if (existing && existing.seq === sessionSeq) return existing.task;
    const task = probeNativeForkOptions(conversationId, initialKebabBtn, this.nativeForkProbeHooks(sessionSeq))
      .then((res) => {
        if ((this.menuSessionSeq || 0) === sessionSeq && res.options.length > 0) {
          this.nativeForkCache?.set(conversationId, res);
        }
        return res;
      })
      .finally(() => {
        if (this.nativeForkInFlight?.get(conversationId)?.task === task) {
          this.nativeForkInFlight.delete(conversationId);
        }
      });
    this.nativeForkInFlight.set(conversationId, { seq: sessionSeq, task });
    return task;
  }

  private async runNativeForkOption(
    conversationId: string,
    kebabBtn: HTMLButtonElement | null,
    option: NativeForkOptionDescriptor
  ): Promise<void> {
    const pendingTasks = Array.from(this.nativeForkInFlight?.values() ?? [], (entry) => entry.task);
    if (pendingTasks.length > 0) {
      await Promise.allSettled(pendingTasks);
    }
    const res = await executeNativeForkOption(conversationId, kebabBtn, option, this.nativeForkProbeHooks());
    if (res.triggered) return;
    if (res.fallbackMenuOpen) {
      this.toast(cdpT('已展开原生会话菜单，请直接点选对应分支项', 'Opened native menu — choose a Fork option'));
      return;
    }
    this.toast(cdpT('未能定位原生分支选项，请按住 Shift+右键 或使用对话顶栏 Fork', 'Could not locate native Fork option — hold Shift+Right-Click or use the chat header'));
  }

  private async buildNativeForkSubmenuEntries(
    conversationId: string,
    initialKebabBtn: HTMLButtonElement | null
  ): Promise<MenuEntry[]> {
    const { options, kebabBtn } = await this.loadCachedNativeForkProbe(conversationId, initialKebabBtn);
    if (options.length > 0) {
      return options.map((opt) => ({
        icon: pickNativeForkIcon(opt.label),
        label: opt.label,
        ...(opt.description ? { title: opt.description } : {}),
        disabled: opt.disabled,
        run: () => {
          void this.runNativeForkOption(conversationId, kebabBtn, opt);
        }
      }));
    }
    if (kebabBtn) {
      return [
        {
          icon: 'fork',
          label: cdpT('该会话暂无可用分支项', 'No fork options available'),
          disabled: true
        },
        { divider: true },
        {
          icon: 'more',
          label: cdpT('打开原生会话菜单…', 'Open Native Chat Menu...'),
          run: () => kebabBtn.click()
        }
      ];
    }
    return [
      {
        icon: 'fork',
        label: cdpT('未定位到原生会话入口', 'Native chat menu unavailable'),
        disabled: true
      },
      {
        icon: 'more',
        label: cdpT('请先定位会话或 Shift+右键', 'Locate chat or Shift+Right-Click'),
        disabled: true
      }
    ];
  }

  closeRename(): void {
    if (this.renameFocusTimer !== null) window.clearTimeout(this.renameFocusTimer);
    this.renameFocusTimer = null;
    this.openRenameHost?.remove();
    this.openRenameHost = null;
    this.renameOpenedAtMs = 0;
  }

  closeAll(): void {
    this.closeMenu();
    this.closeRename();
  }

  /** 分区树叶子显式打开会话菜单（支持单条与 Ctrl/Shift 多选批量操作）；原生行不在虚拟列表视口时仍可操作。 */
  openSidebarConversationMenuAt(
    info: { conversationId: string; title: string; selectedConversationIds?: string[]; selectedTitles?: string[] },
    clientX: number,
    clientY: number
  ): void {
    const cid = info?.conversationId?.trim();
    if (!cid) return;
    this.cb.onBeforeOpenMenu?.();
    const selectedIds = [...new Set((info.selectedConversationIds ?? []).map((id) => id.trim()).filter(Boolean))];
    if (selectedIds.length > 1 && selectedIds.includes(cid)) {
      const titles = info.selectedTitles && info.selectedTitles.length === selectedIds.length
        ? info.selectedTitles
        : selectedIds.map((id) => id.slice(0, 8));
      this.renderMenu(this.buildBatchSidebarMenu({ conversationIds: selectedIds, titles }, clientX, clientY), clientX, clientY);
      return;
    }
    let kebabBtn: HTMLButtonElement | null = null;
    for (const row of document.querySelectorAll<HTMLElement>('[data-testid="conversation-row-sidebar"]')) {
      const nativeInfo = extractConversationRowInfo(row);
      if (nativeInfo?.conversationId === cid) { kebabBtn = nativeInfo.kebabBtn; break; }
    }
    this.renderMenu(this.buildSidebarMenu({ conversationId: cid,
      title: info.title || cid.slice(0, 8), kebabBtn }, clientX, clientY), clientX, clientY);
  }

  /** 文件夹操作支持顶部 Finder 7 色标签、更改图标/Emoji、设置分区提示词、新建会话、子分区、重命名、调整层级、同级排序与删除。 */
  openFolderContextMenuAt(
    info: {
      folderId: string;
      folderName: string;
      projectKey: string;
      color?: string;
      icon?: string;
      customPrompt?: string;
      parentId?: string | null;
      siblingIds?: string[];
      reorderProjectKey?: string;
      moveTargets?: Array<{ id: string | null; label: string; depth: number; color?: string; current?: boolean }>;
    },
    clientX: number,
    clientY: number
  ): void {
    if (this.cb.taxonomyEnabled?.() === false) return;
    const folderId = info.folderId.trim();
    if (!folderId) return;
    this.cb.onBeforeOpenMenu?.();
    const entries: MenuEntry[] = [];
    if (this.cb.onRenameFolder) {
      const currentColor = (info.color ?? '').toLowerCase();
      const hasIcon = Boolean(info.icon?.trim());
      entries.push(
        {
          label: cdpT('分区标签色', 'Folder tag color'),
          colorSwatches: [
            ...APPLE_FOLDER_COLORS.map((item) => ({
              color: item.hex,
              label: cdpT(`设为${item.zh}标签`, `Set ${item.en} tag`),
              active: !hasIcon && currentColor === item.hex.toLowerCase(),
              run: () => this.cb.onRenameFolder?.({
                folderId,
                name: info.folderName,
                projectKey: info.projectKey,
                color: item.hex,
                ...(hasIcon ? { icon: '' } : {}),
              }),
            })),
            {
              color: '',
              label: cdpT('恢复默认颜色', 'Reset color'),
              active: !hasIcon && !currentColor,
              reset: true,
              run: () => this.cb.onRenameFolder?.({
                folderId,
                name: info.folderName,
                projectKey: info.projectKey,
                color: '',
                ...(hasIcon ? { icon: '' } : {}),
              }),
            },
          ],
        },
        { divider: true }
      );
    }
    if (this.cb.onNewSession) {
      entries.push(
        { icon: 'chat', label: cdpT('在此分区新建会话', 'New Chat in Folder'), run: () => this.cb.onNewSession?.({ projectKey: info.projectKey, folderId, folderName: info.folderName }) },
        { divider: true }
      );
    }
    entries.push(
      { icon: 'plus', label: cdpT('新建子分区', 'New Subfolder'), run: () => this.openInlineInputDialog({
        title: cdpT('新建子分区', 'New Subfolder'), placeholder: cdpT('输入名称', 'Enter name'), confirmLabel: cdpT('创建', 'Create'), x: clientX, y: clientY,
        onConfirm: (name) => this.cb.onCreateFolder?.({ name, projectKey: info.projectKey, parentId: folderId })
      }) }
    );
    if (this.cb.onOpenIconPicker) {
      entries.push({
        icon: 'smile',
        label: cdpT('更改图标 / Emoji…', 'Change Icon / Emoji…'),
        run: () => this.cb.onOpenIconPicker?.({ kind: 'folder', projectKey: info.projectKey, folderId, clientX, clientY }),
      });
    }
    if (this.cb.onEditFolderPrompt) {
      const hasPrompt = Boolean(info.customPrompt?.trim());
      entries.push({
        icon: 'sparkles',
        label: hasPrompt ? cdpT('编辑分区提示词…', 'Edit Folder Prompt…') : cdpT('设置分区提示词…', 'Set Folder Prompt…'),
        ...(hasPrompt ? { hint: cdpT('已设置', 'Set') } : {}),
        run: () => this.cb.onEditFolderPrompt?.({
          folderId,
          folderName: info.folderName,
          projectKey: info.projectKey,
          ...(info.customPrompt ? { customPrompt: info.customPrompt } : {}),
        }),
      });
    }
    entries.push(
      { icon: 'edit', label: cdpT('重命名分区', 'Rename Folder'), run: () => this.openInlineInputDialog({
        title: cdpT('重命名分区', 'Rename Folder'), placeholder: cdpT('输入名称', 'Enter name'), initialValue: info.folderName, confirmLabel: cdpT('保存', 'Save'), x: clientX, y: clientY,
        onConfirm: (name) => { if (name !== info.folderName) this.cb.onRenameFolder?.({ folderId, name, projectKey: info.projectKey }); }
      }) }
    );
    const moveTargets = info.moveTargets ?? [];
    if (this.cb.onMoveFolder && moveTargets.some((target) => !target.current)) {
      entries.push(
        { divider: true },
        {
          icon: 'folder',
          label: cdpT('调整分区层级', 'Move Folder To…'),
          submenu: moveTargets.map((target) => ({
            label: target.label,
            depth: target.depth,
            ...(target.color ? { dotColor: target.color } : {}),
            ...(target.current ? { checked: true, disabled: true } : {}),
            run: () => {
              if (target.current) return;
              this.cb.onMoveFolder?.({ folderId, parentId: target.id, projectKey: info.projectKey });
            }
          }))
        }
      );
    }
    const siblings = info.siblingIds?.filter(Boolean) ?? [];
    const index = siblings.indexOf(folderId);
    if (this.cb.onReorderFolders && siblings.length > 1 && index >= 0) {
      const parentId = info.parentId ?? null;
      const reorderKey = info.reorderProjectKey ?? info.projectKey;
      const emitReorder = (orderedFolderIds: string[]) => this.cb.onReorderFolders?.({ projectKey: reorderKey, parentId, orderedFolderIds });
      entries.push(
        { divider: true },
        { icon: 'up', label: cdpT('上移分区', 'Move Up'), disabled: index <= 0, run: () => {
          if (index <= 0) return;
          const next = [...siblings];
          [next[index - 1], next[index]] = [next[index], next[index - 1]];
          emitReorder(next);
        } },
        { icon: 'down', label: cdpT('下移分区', 'Move Down'), disabled: index >= siblings.length - 1, run: () => {
          if (index >= siblings.length - 1) return;
          const next = [...siblings];
          [next[index], next[index + 1]] = [next[index + 1], next[index]];
          emitReorder(next);
        } },
        { icon: 'top', label: cdpT('移至顶部', 'Move to Top'), disabled: index <= 0, run: () => {
          if (index <= 0) return;
          emitReorder([folderId, ...siblings.filter((id) => id !== folderId)]);
        } },
        { icon: 'bottom', label: cdpT('移至底部', 'Move to Bottom'), disabled: index >= siblings.length - 1, run: () => {
          if (index >= siblings.length - 1) return;
          emitReorder([...siblings.filter((id) => id !== folderId), folderId]);
        } }
      );
    }
    entries.push(
      { divider: true },
      { icon: 'trash', label: cdpT('删除分区', 'Delete Folder'), danger: true, run: () => this.cb.onDeleteFolder?.({ folderId, projectKey: info.projectKey }) }
    );
    this.renderMenu(entries, clientX, clientY);
  }

  /** 未分组分区右键菜单：可直接新建会话或在该项目下新建分区。 */
  openUngroupedContextMenuAt(info: { projectKey: string; projectLabel: string }, clientX: number, clientY: number): void {
    const projectKey = info.projectKey ?? '';
    if (!projectKey.trim()) return;
    const entries: MenuEntry[] = [];
    if (this.cb.onNewSession) {
      entries.push({ icon: 'chat', label: cdpT('新建会话', 'New Chat'), run: () => this.cb.onNewSession?.({ projectKey, folderId: null }) });
    }
    if (this.cb.taxonomyEnabled?.() !== false && this.cb.onCreateFolder) {
      if (entries.length) entries.push({ divider: true });
      entries.push({ icon: 'plus', label: cdpT('在此项目下新建分区', 'New Folder in Project'), run: () => this.openInlineInputDialog({
        title: cdpT('新建分区', 'New Folder'), placeholder: cdpT('输入名称', 'Enter name'), confirmLabel: cdpT('创建', 'Create'), x: clientX, y: clientY,
        onConfirm: (name) => this.cb.onCreateFolder?.({ name, projectKey, parentId: null })
      }) });
    }
    if (!entries.length) return;
    this.cb.onBeforeOpenMenu?.();
    this.renderMenu(entries, clientX, clientY);
  }

  /** 项目头菜单收拢顶部 Finder 7 色标签、更改图标/Emoji、新建会话、新建分区及展开/折叠全部分区。 */
  openProjectContextMenuAt(info: { projectKey: string; projectLabel: string; color?: string; icon?: string }, clientX: number, clientY: number): void {
    const projectKey = info.projectKey;
    if (!projectKey.trim()) return;
    this.cb.onBeforeOpenMenu?.();
    const entries: MenuEntry[] = [];
    const taxEnabled = this.cb.taxonomyEnabled?.() !== false;
    if (taxEnabled && this.cb.onUpdateProjectStyle) {
      const currentColor = (info.color ?? '').toLowerCase();
      const hasIcon = Boolean(info.icon?.trim());
      entries.push(
        {
          label: cdpT('项目图标颜色', 'Project icon color'),
          colorSwatches: [
            ...APPLE_FOLDER_COLORS.map((item) => ({
              color: item.hex,
              label: cdpT(`设为${item.zh}图标`, `Set ${item.en} icon color`),
              active: !hasIcon && currentColor === item.hex.toLowerCase(),
              run: () => this.cb.onUpdateProjectStyle?.({
                projectKey,
                color: item.hex,
                ...(hasIcon ? { icon: '' } : {}),
              }),
            })),
            {
              color: '',
              label: cdpT('恢复默认颜色', 'Reset color'),
              active: !hasIcon && !currentColor,
              reset: true,
              run: () => this.cb.onUpdateProjectStyle?.({
                projectKey,
                color: '',
                ...(hasIcon ? { icon: '' } : {}),
              }),
            },
          ],
        },
        { divider: true }
      );
    }
    if (this.cb.onNewSession) {
      entries.push({ icon: 'chat', label: cdpT('在此项目新建会话', 'New Chat in Project'), run: () => this.cb.onNewSession?.({ projectKey, folderId: null }) });
    }
    if (taxEnabled) {
      entries.push({
        icon: 'plus',
        label: cdpT('在此项目下新建分区', 'New Folder in Project'),
        run: () => this.openInlineInputDialog({
          title: cdpT('新建分区', 'New Folder'), placeholder: cdpT('输入名称', 'Enter name'), confirmLabel: cdpT('创建', 'Create'), x: clientX, y: clientY,
          onConfirm: (name) => this.cb.onCreateFolder?.({ name, projectKey, parentId: null })
        })
      });
      if (this.cb.onOpenIconPicker) {
        entries.push({
          icon: 'smile',
          label: cdpT('更改图标 / Emoji…', 'Change Icon / Emoji…'),
          run: () => this.cb.onOpenIconPicker?.({ kind: 'project', projectKey, clientX, clientY }),
        });
      }
      entries.push(
        { divider: true },
        { icon: 'down', label: cdpT('展开全部分区', 'Expand All Folders'), run: () => this.cb.onToggleProjectFolders?.({ projectKey, expand: true }) },
        { icon: 'up', label: cdpT('折叠全部分区', 'Collapse All Folders'), run: () => this.cb.onToggleProjectFolders?.({ projectKey, expand: false }) }
      );
    }
    this.renderMenu(entries, clientX, clientY);
  }

  private openInlineRenameDialog(cid: string, currentTitle: string, x: number, y: number): void {
    this.openInlineInputDialog({ title: cdpT('重命名对话', 'Rename Chat'), placeholder: cdpT('输入新的对话标题...', 'Enter new chat title...'), initialValue: currentTitle,
      confirmLabel: cdpT('保存', 'Save'), x, y, onConfirm: (next) => {
        if (next === currentTitle) return;
        this.cb.onSessionAction({ conversationId: cid, title: next });
        this.toast(cdpT(`已提交重命名：${next}`, `Renamed: ${next}`));
      } });
  }

  private openInlineInputDialog(options: {
    title: string; placeholder: string; initialValue?: string; confirmLabel: string;
    x?: number; y?: number; onConfirm: (value: string) => void; fallbackValue?: string;
  }): void {
    // 非浏览器调用只使用调用方明确给出的回退值，不凭空创建分区或标签。
    if (typeof document === 'undefined' || !document.body?.appendChild || options.x === undefined || options.y === undefined) {
      if (options.fallbackValue) options.onConfirm(options.fallbackValue);
      return;
    }
    this.closeAll();
    const host = document.createElement('div');
    host.id = RENAME_HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483610;';
    const shadow = host.attachShadow({ mode: 'open' });
    const left = Math.max(12, Math.min(options.x, window.innerWidth - 332));
    const top = Math.max(12, Math.min(options.y, window.innerHeight - 140));
    shadow.innerHTML = `
      <style>${buildMenuCss(...this.resolveThemeArgs())}</style>
      <div class="rename-box" style="left:${left}px;top:${top}px;">
        <div class="rename-title">${escHtml(options.title)}</div>
        <input class="rename-input" type="text" value="${escHtml(options.initialValue || '')}" placeholder="${escHtml(options.placeholder)}" />
        <div class="rename-actions">
          <button type="button" class="rename-btn cancel">${escHtml(cdpT('取消', 'Cancel'))}</button>
          <button type="button" class="rename-btn primary save">${escHtml(options.confirmLabel)}</button>
        </div>
      </div>
    `;
    document.body.appendChild(host);
    this.openRenameHost = host;
    this.renameOpenedAtMs = Date.now();

    const input = shadow.querySelector<HTMLInputElement>('.rename-input');
    const commit = () => {
      const next = input?.value.trim() || '';
      if (next) options.onConfirm(next);
      this.closeRename();
    };

    shadow.querySelector('.cancel')?.addEventListener('click', () => this.closeRename());
    shadow.querySelector('.save')?.addEventListener('click', commit);
    input?.addEventListener('keydown', (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        commit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.closeRename();
      }
    });
    this.renameFocusTimer = window.setTimeout(() => {
      this.renameFocusTimer = null;
      if (this.openRenameHost === host) { input?.focus(); input?.select(); }
    }, 20);
  }

  /** 就近高危二次确认弹框（用于永久删除会话，防止误触不可逆操作） */
  private openInlineConfirmDialog(options: {
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    x?: number;
    y?: number;
    onConfirm: () => void;
  }): void {
    if (typeof document === 'undefined' || !document.body?.appendChild || options.x === undefined || options.y === undefined) {
      return;
    }
    this.closeAll();
    const host = document.createElement('div');
    host.id = RENAME_HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483610;';
    const shadow = host.attachShadow({ mode: 'open' });
    const left = Math.max(12, Math.min(options.x, window.innerWidth - 344));
    const top = Math.max(12, Math.min(options.y, window.innerHeight - 164));
    const confirmStyle = options.danger ? 'background:#e11d48;color:#ffffff;border-color:#e11d48;' : '';
    shadow.innerHTML = `
      <style>${buildMenuCss(...this.resolveThemeArgs())}</style>
      <div class="rename-box" role="alertdialog" aria-modal="true" style="left:${left}px;top:${top}px;">
        <div class="rename-title">${escHtml(options.title)}</div>
        <div style="font-size:12px;line-height:1.5;opacity:0.86;margin:4px 0 12px;word-break:break-word;">${escHtml(options.message)}</div>
        <div class="rename-actions">
          <button type="button" class="rename-btn cancel">${escHtml(cdpT('取消', 'Cancel'))}</button>
          <button type="button" class="rename-btn primary confirm" style="${confirmStyle}">${escHtml(options.confirmLabel)}</button>
        </div>
      </div>
    `;
    document.body.appendChild(host);
    this.openRenameHost = host;
    this.renameOpenedAtMs = Date.now();
    shadow.querySelector('.cancel')?.addEventListener('click', () => this.closeRename());
    shadow.querySelector('.confirm')?.addEventListener('click', () => {
      this.closeRename();
      options.onConfirm();
    });
  }

  private renderMenu(entries: MenuEntry[], clientX: number, clientY: number): void {
    this.closeMenu();
    const host = document.createElement('div');
    host.id = CTX_HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483605;';
    const shadow = host.attachShadow({ mode: 'open' });

    const htmlItems = entries.map((entry, idx) => renderMenuEntry(entry, idx, 'idx')).join('');

    shadow.innerHTML = `
      <style>${buildMenuCss(...this.resolveThemeArgs())}</style>
      <div class="menu" style="left:${clientX}px;top:${clientY}px;visibility:hidden;">
        ${htmlItems}
      </div>
    `;
    document.body.appendChild(host);
    this.openMenuHost = host;
    this.menuOpenedAtMs = Date.now();
    this.wheelAccumPx = 0;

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
    let subLoadSeq = 0;
    const intent = new HoverIntentController();
    this.submenuIntent = intent;

    const removeSubmenu = () => {
      subLoadSeq += 1;
      activeSubEl?.remove();
      activeSubEl = null;
      activeTriggerBtn?.classList.remove('is-sub-open');
      activeTriggerBtn?.setAttribute('aria-expanded', 'false');
      activeTriggerBtn = null;
    };

    const scheduleCloseSub = () => intent.leave(removeSubmenu);
    const cancelCloseSub = () => intent.cancel();

    const positionSubmenu = (subEl: HTMLElement, triggerBtn: HTMLButtonElement) => {
      const tr = triggerBtn.getBoundingClientRect();
      const sr = subEl.getBoundingClientRect();
      let subLeft = tr.right + 4;
      if (subLeft + sr.width > window.innerWidth - 8) {
        subLeft = Math.max(8, tr.left - sr.width - 4);
      }
      const subTop = Math.max(8, Math.min(tr.top - 4, window.innerHeight - sr.height - 8));
      subEl.style.left = `${subLeft}px`;
      subEl.style.top = `${subTop}px`;
    };

    const hasSubmenu = (entry?: MenuEntry): boolean =>
      Boolean(entry && !entry.disabled && (entry.submenu?.length || entry.loadSubmenu));

    const openSubmenu = (triggerBtn: HTMLButtonElement, subItems: MenuEntry[]) => {
      cancelCloseSub();
      if (activeTriggerBtn === triggerBtn && activeSubEl) return;
      removeSubmenu();
      let currentSubItems: MenuEntry[] = [...subItems];
      const loader = entries[Number(triggerBtn.dataset.idx)]?.loadSubmenu;
      const subEl = document.createElement('div');
      subEl.className = 'submenu';
      subEl.style.visibility = 'hidden';
      subEl.innerHTML = currentSubItems.map((item, sIdx) => renderMenuEntry(item, sIdx, 'sidx')).join('');
      shadow.appendChild(subEl);

      positionSubmenu(subEl, triggerBtn);
      subEl.style.visibility = 'visible';

      subEl.addEventListener('pointerenter', cancelCloseSub);
      subEl.addEventListener('pointerleave', scheduleCloseSub);
      subEl.addEventListener('keydown', (kev) => {
        if ((kev as KeyboardEvent).key === 'ArrowLeft') {
          kev.preventDefault();
          kev.stopPropagation();
          const parent = activeTriggerBtn;
          removeSubmenu();
          parent?.focus?.();
        }
      });
      subEl.addEventListener('click', (sev) => {
        const sbtn = (sev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-sidx]');
        if (!sbtn || sbtn.disabled) return;
        const sIdx = Number(sbtn.dataset.sidx);
        const sEntry = currentSubItems[sIdx];
        if (sEntry?.disabled) return;
        this.closeMenu();
        sEntry?.run?.();
      });

      triggerBtn.classList.add('is-sub-open');
      triggerBtn.setAttribute('aria-expanded', 'true');
      activeSubEl = subEl;
      activeTriggerBtn = triggerBtn;

      if (loader) {
        const loadSeq = ++subLoadSeq;
        const sessionSeq = this.menuSessionSeq || 0;
        void loader().then((loaded) => {
          if (
            (this.menuSessionSeq || 0) !== sessionSeq ||
            loadSeq !== subLoadSeq ||
            activeSubEl !== subEl ||
            activeTriggerBtn !== triggerBtn ||
            !subEl.isConnected
          ) {
            return;
          }
          currentSubItems = loaded;
          subEl.innerHTML = currentSubItems.map((item, sIdx) => renderMenuEntry(item, sIdx, 'sidx')).join('');
          positionSubmenu(subEl, triggerBtn);
        }).catch(() => {
          if (
            (this.menuSessionSeq || 0) !== sessionSeq ||
            loadSeq !== subLoadSeq ||
            activeSubEl !== subEl ||
            activeTriggerBtn !== triggerBtn ||
            !subEl.isConnected
          ) {
            return;
          }
          currentSubItems = [{
            icon: 'fork',
            label: cdpT('读取原生分支选项失败', 'Failed to load native fork options'),
            disabled: true
          }];
          subEl.innerHTML = currentSubItems.map((item, sIdx) => renderMenuEntry(item, sIdx, 'sidx')).join('');
          positionSubmenu(subEl, triggerBtn);
        });
      }
    };

    menuEl.addEventListener('pointerover', (pev) => {
      const btn = (pev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-idx]');
      if (!btn) return;
      if (pev.relatedTarget instanceof Node && btn.contains(pev.relatedTarget)) return;
      const idx = Number(btn.dataset.idx);
      const entry = entries[idx];
      if (hasSubmenu(entry) && entry?.submenu) {
        intent.enter(String(idx), () => openSubmenu(btn, entry.submenu!));
      } else {
        scheduleCloseSub();
      }
    });
    menuEl.addEventListener('pointerleave', scheduleCloseSub);
    menuEl.addEventListener('keydown', (kev) => {
      if ((kev as KeyboardEvent).key !== 'ArrowRight') return;
      const btn = (kev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-idx]');
      if (!btn || btn.disabled) return;
      const idx = Number(btn.dataset.idx);
      const entry = entries[idx];
      if (!hasSubmenu(entry) || !entry?.submenu) return;
      kev.preventDefault();
      kev.stopPropagation();
      intent.activate(String(idx));
      openSubmenu(btn, entry.submenu);
    });

    menuEl.addEventListener('click', (ev) => {
      const swatchBtn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-swatch-idx]');
      if (swatchBtn) {
        const strip = swatchBtn.closest<HTMLElement>('[data-swatch-entry]');
        const entryIdx = strip ? Number(strip.dataset.swatchEntry) : -1;
        const swatchIdx = Number(swatchBtn.dataset.swatchIdx);
        const swatch = entries[entryIdx]?.colorSwatches?.[swatchIdx];
        if (swatch) {
          this.closeMenu();
          swatch.run();
        }
        return;
      }
      const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-idx]');
      if (!btn || btn.disabled) return;
      const idx = Number(btn.dataset.idx);
      const entry = entries[idx];
      if (entry?.disabled) return;
      if (hasSubmenu(entry) && entry?.submenu) {
        // 明确点击子菜单父项时应立即展开，并同步激活 hover 状态以便离开后正常延迟收起。
        intent.activate(String(idx));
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

    // 1. 左侧对话列表项（统一线框图标与分类层级）
    const row = target.closest<HTMLElement>('[data-testid="conversation-row-sidebar"]');
    if (row) {
      const info = extractConversationRowInfo(row);
      if (!info) return;
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      this.cb.onBeforeOpenMenu?.();
      this.renderMenu(this.buildSidebarMenu(info, ev.clientX, ev.clientY), ev.clientX, ev.clientY);
      return;
    }

    // 明确内置浏览器标签栏与工具栏优先放行，保留 v2.40 原生 Mute Tab 标签右键菜单
    if (target.closest('[data-testid*="browser-tab"], [data-testid*="browser-toolbar"]')) {
      return;
    }

    // 2. 文件胶囊 [data-uri] / file:// 链接 / 右侧文件树 [role="treeitem"]（跨平台完整文件菜单，优先于泛化 [role="tab"]）
    const fileTarget = extractFileTarget(target, this.cb.resolveWorkspaceRoot?.());
    if (fileTarget) {
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      this.cb.onBeforeOpenMenu?.();
      this.renderMenu(this.buildFileMenu(fileTarget), ev.clientX, ev.clientY);
      return;
    }

    // 放行不含文件 URI 的通用标签栏（如内置浏览器标签页），保留原生右键能力
    if (target.closest('[role="tablist"], [role="tab"]')) {
      return;
    }

    // 排除侧栏/顶栏/输入卡片，仅在对话内容区响应内容右键
    if (
      target.closest('aside, nav, header, .surface-composer-card, [data-testid="agent-input-box"], [data-testid="sidebar"]')
    ) {
      return;
    }

    // 放行外部 Markdown 图片点击加载占位卡与增强文件查看器/Diff 视图，保留原生加载与文件面板交互
    if (
      target.closest(EXTERNAL_IMAGE_PLACEHOLDER_SELECTOR) ||
      target.closest('[data-testid*="file-view"], [data-testid*="file-viewer"], [data-testid*="diff-view"]')
    ) {
      return;
    }

    // 放行直接落在可保存大图（渲染尺寸 >=48px）上的右键，保留宿主 v2.39/v2.40 原生 Save Image / Copy Image 菜单；
    // 过滤高分屏小头像/内联图标（有渲染尺寸时以渲染尺寸为准），且不受页面其他位置无关划词选区干扰
    const sel = window.getSelection?.() ?? null;
    const selectedText = (sel?.toString() || '').trim();
    const rawImgEl = (target.tagName === 'IMG' ? target : target.closest('img')) as HTMLImageElement | null;
    const imgCoveredBySelection = Boolean(rawImgEl && selectedText && sel?.containsNode?.(rawImgEl, true));
    if (rawImgEl && !imgCoveredBySelection) {
      const rect = rawImgEl.getBoundingClientRect?.();
      const hasRenderedRect = Boolean(rect && (rect.width > 0 || rect.height > 0));
      const maxEdge = hasRenderedRect
        ? Math.max(rect!.width, rect!.height)
        : Math.max(rawImgEl.naturalWidth || 0, rawImgEl.naturalHeight || 0);
      if (maxEdge >= 48) return;
    }

    // 3. 右侧对话内容区（代码块 / 划词选区 / 消息空白）
    const entries = this.buildContentMenu(target, ev.clientX, ev.clientY);
    if (!entries || entries.length === 0) return;

    ev.preventDefault();
    ev.stopPropagation();
    ev.stopImmediatePropagation();
    this.cb.onBeforeOpenMenu?.();
    this.renderMenu(entries, ev.clientX, ev.clientY);
  }

  /** 多选会话批量右键菜单：支持批量移动至分区、批量归档与批量永久删除 */
  private buildBatchSidebarMenu(
    info: { conversationIds: string[]; titles: string[] },
    clientX: number,
    clientY: number
  ): MenuEntry[] {
    const { conversationIds, titles } = info;
    const count = conversationIds.length;
    const contexts = conversationIds.map((cid) => this.cb.getSessionTaxonomyContext?.(cid));
    const projectKeys = new Set(
      contexts.map((ctx) => ctx?.session?.projectKey || ctx?.projectKey || '').filter(Boolean)
    );
    const sameProject = projectKeys.size === 1;
    const projectKey = sameProject ? [...projectKeys][0] : undefined;
    const folders = sameProject ? (contexts[0]?.folders ?? []).filter((f) => !projectKey || f.projectKey === projectKey) : [];
    const entries: MenuEntry[] = [];
    if (this.cb.taxonomyEnabled?.() !== false) {
      if (sameProject) {
        entries.push({
          icon: 'folder',
          label: cdpT(`移动已选 ${count} 条到分区`, `Move ${count} Selected to Folder`),
          submenu: [
            ...folders.map((folder) => ({
              label: folder.path,
              depth: folder.depth ?? Math.max(0, folder.path.split(' / ').length - 1),
              dotColor: sanitizeCssColor(folder.color) || 'var(--prism-accent)',
              run: () => this.cb.onMoveManyToFolder?.({ conversationIds, folderId: folder.id, projectKey })
            })),
            {
              label: cdpT('未分组', 'Ungrouped'),
              depth: 0,
              dotColor: 'var(--prism-muted)',
              run: () => this.cb.onMoveManyToFolder?.({ conversationIds, folderId: null, projectKey })
            },
            { divider: true },
            {
              icon: 'plus',
              label: cdpT('新建分区并移入…', 'New Folder & Move...'),
              run: () => this.openInlineInputDialog({
                title: cdpT(`新建分区并移入 ${count} 条会话`, `New Folder for ${count} Chats`),
                placeholder: cdpT('输入名称', 'Enter name'),
                confirmLabel: cdpT('创建并移入', 'Create & Move'),
                x: clientX,
                y: clientY,
                onConfirm: (name) => this.cb.onCreateFolderAndMoveMany?.({ conversationIds, name, projectKey })
              })
            }
          ]
        });
      } else {
        entries.push({
          icon: 'folder',
          label: cdpT(`跨项目已选 ${count} 条（移区限同项目）`, `${count} Cross-Project Selected (Move Same-Project Only)`),
          disabled: true
        });
      }
      entries.push({ divider: true });
    }
    entries.push({
      icon: 'archive',
      label: cdpT(`批量归档 (${count})`, `Archive Selected (${count})`),
      danger: true,
      run: () => {
        for (const cid of conversationIds) {
          this.cb.onSessionAction({ conversationId: cid, archived: true });
        }
        this.toast(cdpT(`已归档 ${count} 条对话`, `Archived ${count} chats`));
      }
    });
    if (this.cb.onDeleteConversations) {
      entries.push({
        icon: 'trash',
        label: cdpT(`永久删除 (${count})…`, `Delete Permanently (${count})...`),
        danger: true,
        run: () => this.openInlineConfirmDialog({
          title: cdpT(`永久删除 ${count} 条对话`, `Delete ${count} Chats Permanently`),
          message: cdpT(
            `确定永久删除已选的 ${count} 条对话？删除后将从 Antigravity 永久移除且不可恢复。`,
            `Permanently delete the ${count} selected chats? They will be removed from Antigravity and cannot be recovered.`
          ),
          confirmLabel: cdpT('确认永久删除', 'Delete Permanently'),
          danger: true,
          x: clientX,
          y: clientY,
          onConfirm: () => this.cb.onDeleteConversations?.({ conversationIds, titles })
        })
      });
    }
    return entries;
  }

  /** 对话列表右键菜单：语义图标与分区色标保持统一纵轴。 */
  private buildSidebarMenu(
    info: { conversationId: string; title: string; kebabBtn: HTMLButtonElement | null },
    clientX: number,
    clientY: number
  ): MenuEntry[] {
    const { conversationId, title } = info;
    const taxCtx = this.cb.getSessionTaxonomyContext?.(conversationId);
    const session = taxCtx?.session;
    const projectKey = session?.projectKey || taxCtx?.projectKey;
    const currentTags = session?.tags ?? [];
    const namedInput = (label: string, onConfirm: (name: string) => void) => this.openInlineInputDialog({
      title: label, placeholder: cdpT('输入名称', 'Enter name'), confirmLabel: cdpT('创建', 'Create'), x: clientX, y: clientY, onConfirm
    });
    return [
      ...(this.cb.taxonomyEnabled?.() !== false ? [{ icon: 'folder' as const, label: cdpT('移动到分区', 'Move to Folder'), submenu: [
        ...(taxCtx?.folders ?? []).filter((folder) => !projectKey || folder.projectKey === projectKey).map((folder) => ({
          label: folder.path, hint: session?.folderId === folder.id ? '✓' : undefined,
          depth: folder.depth ?? Math.max(0, folder.path.split(' / ').length - 1),
          dotColor: sanitizeCssColor(folder.color) || 'var(--prism-accent)', checked: session?.folderId === folder.id,
          run: () => this.cb.onMoveToFolder?.({ conversationId, folderId: folder.id, projectKey })
        })),
        { label: cdpT('未分组', 'Ungrouped'), depth: 0, dotColor: 'var(--prism-muted)', checked: !session?.folderId, hint: !session?.folderId ? '✓' : undefined,
          run: () => this.cb.onMoveToFolder?.({ conversationId, folderId: null, projectKey }) },
        { divider: true },
        { icon: 'plus', label: cdpT('新建分区…', 'New Folder...'), run: () => namedInput(cdpT('新建分区', 'New Folder'), (name) => this.cb.onCreateFolderAndMove?.({ conversationId, name, projectKey })) }
      ] },
      { icon: 'tag' as const, label: cdpT('标签管理', 'Manage Tags'), submenu: [
        ...(taxCtx?.tags ?? []).map((tag) => {
          const selected = currentTags.includes(tag.id) || currentTags.includes(tag.name);
          return { label: tag.name, hint: selected ? '✓' : undefined, checked: selected,
            dotColor: sanitizeCssColor(tag.color) || 'var(--prism-accent)', run: () => this.cb.onToggleTag?.({
            conversationId, tagId: tag.id,
            nextTags: selected ? currentTags.filter((id) => id !== tag.id && id !== tag.name) : [...currentTags, tag.id]
          }) };
        }),
        { divider: true },
        { icon: 'plus', label: cdpT('新建标签…', 'New Tag...'), run: () => namedInput(cdpT('新建标签', 'New Tag'), (name) => this.cb.onCreateTagAndApply?.({ conversationId, name, currentTags: [...currentTags] })) }
      ] }] as MenuEntry[] : []),
      { icon: 'pin', label: session?.pinned ? cdpT('取消置顶', 'Unpin Chat') : cdpT('置顶对话', 'Pin Chat'), run: () => {
        this.cb.onSessionAction({ conversationId, pinned: !session?.pinned });
        this.toast(session?.pinned ? cdpT('已取消置顶', 'Chat unpinned') : cdpT('已置顶对话', 'Chat pinned'));
      } },
      { icon: 'star', label: session?.starred ? cdpT('取消星标', 'Unstar Chat') : cdpT('星标收藏', 'Star Chat'), run: () => {
        this.cb.onSessionAction({ conversationId, starred: !session?.starred });
        this.toast(session?.starred ? cdpT('已取消星标', 'Chat unstarred') : cdpT('已星标收藏', 'Chat starred'));
      } },
      { divider: true },
      ...(session?.forkedFromConversationId && this.cb.onJumpToSession
        ? [
            {
              icon: 'open' as const,
              label: cdpT('跳转到原会话（Parent）', 'Go to Parent Chat'),
              run: () => this.cb.onJumpToSession?.(session.forkedFromConversationId!)
            }
          ]
        : []),
      {
        icon: 'fork' as const,
        label: cdpT('创建分支对话（Fork）', 'Fork Conversation'),
        submenu: [
          {
            icon: 'fork' as const,
            label: cdpT('正在读取原生分支选项…', 'Loading native fork options...'),
            disabled: true
          }
        ],
        loadSubmenu: () => this.buildNativeForkSubmenuEntries(conversationId, info.kebabBtn)
      },
      { icon: 'handoff', label: cdpT('复制交接包（Smart Handoff）', 'Copy Smart Handoff'), run: () => this.cb.onCopyHandoff?.({ conversationId, title }) },
      { icon: 'quote', label: cdpT('引用此对话摘要到当前输入框', 'Quote Chat Summary to Composer'), run: () => this.cb.onQuoteSessionSummary?.({ conversationId, title }) },
      { icon: 'export', label: cdpT('导出完整 Markdown', 'Export Full Markdown'), run: () => this.cb.onExportSessionMarkdown?.({ conversationId, title }) },
      { icon: 'link', label: cdpT('复制深链', 'Copy Deep Link'), run: () => { copyTextSafe(`antigravity://conversation/${info.conversationId}`); this.toast(cdpT('已复制对话深链', 'Copied chat deep link')); } },
      { divider: true },
      {
        icon: 'edit', label: cdpT('重命名…', 'Rename...'),
        run: () => this.openInlineRenameDialog(info.conversationId, info.title, clientX, clientY)
      },
      { icon: 'more', label: cdpT('更多标题与复制', 'More Title & Copy'), submenu: [
      {
        icon: 'sparkles', label: cdpT('AI 智能起名', 'AI Auto-Title'),
        run: () => {
          this.cb.onAutoTitleAction({ conversationId: info.conversationId, action: 'apply' });
          this.toast(cdpT('正在使用 AI 生成标题…', 'Generating title with AI...'));
        }
      },
      {
        icon: 'lock', label: cdpT('切换自动标题锁', 'Toggle Auto-Title Lock'),
        run: () => {
          this.cb.onAutoTitleAction({ conversationId: info.conversationId, action: 'toggle_lock' });
          this.toast(cdpT('已切换自动标题锁', 'Toggled auto-title lock'));
        }
      },
      { divider: true },
      {
        icon: 'copy', label: cdpT('复制标题', 'Copy Title'),
        run: () => {
          copyTextSafe(info.title);
          this.toast(cdpT('已复制对话标题', 'Copied chat title'));
        }
      },
      {
        icon: 'copy', label: cdpT('复制会话 ID', 'Copy Chat ID'),
        run: () => {
          copyTextSafe(info.conversationId);
          this.toast(cdpT(`已复制 ID：${info.conversationId}`, `Copied ID: ${info.conversationId}`));
        }
      },
      ] },
      { divider: true },
      {
        icon: 'archive', label: cdpT('归档对话', 'Archive Chat'),
        danger: true,
        run: () => {
          this.cb.onSessionAction({ conversationId: info.conversationId, archived: true });
          this.toast(cdpT('已归档对话', 'Chat archived'));
        }
      },
      ...(this.cb.onDeleteConversations
        ? [
            {
              icon: 'trash' as const, label: cdpT('永久删除…', 'Delete Permanently...'),
              danger: true,
              run: () => this.openInlineConfirmDialog({
                title: cdpT('永久删除对话', 'Delete Chat Permanently'),
                message: cdpT(
                  `确定永久删除「${info.title}」？删除后将从 Antigravity 永久移除且不可恢复。`,
                  `Permanently delete "${info.title}"? This removes the chat from Antigravity and cannot be undone.`
                ),
                confirmLabel: cdpT('确认永久删除', 'Delete Permanently'),
                danger: true,
                x: clientX,
                y: clientY,
                onConfirm: () => this.cb.onDeleteConversations?.({ conversationIds: [info.conversationId], titles: [info.title] })
              })
            }
          ]
        : []),
      ...(info.kebabBtn
        ? [
            {
              icon: 'more' as const, label: cdpT('更多原生选项…', 'More Native Options...'),
              run: () => info.kebabBtn?.click()
            }
          ]
        : [])
    ];
  }

  /** 文件右键菜单：保留跨平台操作与动态打开方式，使用统一线框图标。 */
  private buildFileMenu(ft: ExtractedFileTarget): MenuEntry[] {
    const editors = (this.cb.installedApps || []).filter((a) => a.kind === 'editor');
    const terminals = (this.cb.installedApps || []).filter((a) => a.kind === 'terminal');

    const openWithSub: MenuEntry[] = [];
    for (const ed of editors) {
      openWithSub.push({
        icon: 'code', label: ed.label,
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
      icon: 'open', label: cdpT('默认应用', 'Default App'),
      run: () => this.cb.onFileAction({ filePath: ft.rawUri, action: 'default' })
    });
    openWithSub.push({
      icon: 'folder', label: revealLabel(),
      run: () => this.cb.onFileAction({ filePath: ft.rawUri, action: 'reveal' })
    });
    for (const term of terminals) {
      openWithSub.push({
        icon: 'terminal', label: cdpT(`在 ${term.label} 中打开`, `Open in ${term.label}`),
        run: () => this.cb.onFileAction({ filePath: ft.rawUri, action: 'open_with', appId: term.id })
      });
    }

    return [
      ...(this.cb.quickLookEnabled?.() !== false ? [
        { icon: 'preview' as const, label: cdpT('快速预览', 'Quick Look'), run: () => this.cb.onQuickLookFile?.({ filePath: ft.rawUri, line: ft.line, mode: 'source' }) },
        { icon: 'diff' as const, label: cdpT('查看 Git Diff', 'View Git Diff'), run: () => this.cb.onQuickLookFile?.({ filePath: ft.rawUri, line: ft.line, mode: 'diff' }) }
      ] : []),
      { icon: 'ignore', label: cdpT('加入 .antigravityignore', 'Add to .antigravityignore'), run: () => this.cb.onAddAntigravityIgnore?.({ filePath: ft.filePath }) },
      { divider: true },
      { icon: 'link', label: cdpT('仅引用路径（@path，省 Token）', 'Quote Path Only (@path)'), run: () => {
        if (this.cb.onQuoteFilePathOnly) this.cb.onQuoteFilePathOnly({ filePath: ft.filePath, fileName: ft.fileName, line: ft.line });
        else this.cb.onFillComposer(`@${ft.filePath}${ft.line ? `#L${ft.line}` : ''} `, 'append');
      } },
      {
        icon: 'quote', label: cdpT('引用到输入框', 'Insert into Composer'),
        run: () => {
          this.cb.onFillComposer(`@${ft.filePath}${ft.line ? `#L${ft.line}` : ''} `, 'append');
        }
      },
      {
        icon: 'open', label: cdpT('用默认应用打开', 'Open with Default App'),
        run: () => this.cb.onFileAction({ filePath: ft.rawUri, action: 'default' })
      },
      {
        icon: 'open', label: cdpT('打开方式', 'Open With'),
        submenu: openWithSub
      },
      {
        icon: 'folder', label: revealLabel(),
        run: () => this.cb.onFileAction({ filePath: ft.rawUri, action: 'reveal' })
      },
      ...(() => {
        const wt = this.cb.resolveWorktreeContext?.();
        if (!wt?.worktreePath || !wt.mainRepoPath) return [];
        const slashWt = wt.worktreePath.replace(/\\/g, '/').replace(/\/$/, '');
        const slashFile = ft.filePath.replace(/\\/g, '/');
        const insideWt = slashFile.toLowerCase().startsWith(`${slashWt.toLowerCase()}/`);
        const rel = insideWt ? slashFile.slice(slashWt.length + 1) : '';
        const mainFilePath = rel ? `${wt.mainRepoPath.replace(/[\\/]$/, '')}/${rel}` : '';
        const items: MenuEntry[] = [];
        if (mainFilePath) {
          items.push({
            icon: 'diff',
            label: cdpT('对比主仓同名文件', 'Compare with Main Repo'),
            run: () => this.cb.onQuickLookFile?.({ filePath: ft.rawUri, line: ft.line, mode: 'diff' })
          });
          items.push({
            icon: 'open',
            label: cdpT('在主仓打开对应文件', 'Open in Main Repo'),
            run: () => this.cb.onFileAction({ filePath: mainFilePath, action: 'default', line: ft.line, col: ft.col })
          });
        }
        items.push({
          icon: 'folder',
          label: cdpT('打开当前 Worktree 根目录', 'Reveal Worktree Root'),
          hint: wt.branch ? `⎇ ${wt.branch.slice(0, 14)}` : undefined,
          run: () => this.cb.onFileAction({ filePath: wt.worktreePath, action: 'reveal' })
        });
        return items;
      })(),
      { divider: true },
      {
        icon: 'copy', label: cdpT('复制文件', 'Copy File'),
        run: () => this.cb.onFileAction({ filePath: ft.rawUri, action: 'copy_file' })
      },
      {
        icon: 'link', label: cdpT('复制路径', 'Copy Path'),
        run: () => {
          copyTextSafe(ft.filePath);
          this.toast(cdpT('已复制完整路径', 'Copied full path'));
        }
      },
      {
        icon: 'file', label: cdpT('复制文件名', 'Copy File Name'),
        hint: ft.fileName.length > 14 ? `${ft.fileName.slice(0, 12)}…` : ft.fileName,
        run: () => {
          copyTextSafe(ft.fileName);
          this.toast(cdpT(`已复制 ${ft.fileName}`, `Copied ${ft.fileName}`));
        }
      }
    ];
  }

  /** 链接操作置顶，复制优先复用宿主剪贴板反馈通道。 */
  private buildUrlMenuEntries(url: string, target: HTMLElement): MenuEntry[] {
    return [
      { icon: 'globe', label: cdpT('在内置浏览器中打开', 'Open in Built-in Browser'), hint: formatUrlHostHint(url),
        run: () => this.cb.onOpenUrlInInternalBrowser?.({ url, target }) },
      { icon: 'open', label: cdpT('在默认浏览器中打开', 'Open in Default Browser'), hint: isMacPlatform() ? cdpT('⌘点击', '⌘+Click') : cdpT('Ctrl点击', 'Ctrl+Click'),
        run: () => this.cb.onOpenUrlInDefaultBrowser?.({ url, target }) },
      { icon: 'link', label: cdpT('复制 URL 地址', 'Copy URL'), run: () => {
        if (this.cb.onCopyUrl) this.cb.onCopyUrl({ url });
        else {
          copyTextSafe(url);
          this.toast(cdpT(`已复制链接：${url.length > 52 ? `${url.slice(0, 51)}…` : url}`, `Copied link: ${url.length > 52 ? `${url.slice(0, 51)}…` : url}`));
        }
      } }
    ];
  }

  /** 工具卡片没有常规菜单时仍提供链接操作，其他内容的菜单顺序保持原样。 */
  private buildContentMenu(target: HTMLElement, clientX?: number, clientY?: number): MenuEntry[] | null {
    const matchedUrl = extractConversationUrlAtPoint(target, clientX ?? 0, clientY ?? 0, document, { allowSelectionFallback: true });
    const baseEntries = this.buildBaseContentMenu(target, clientX, clientY);
    if (!matchedUrl) return baseEntries;
    const urlEntries = this.buildUrlMenuEntries(matchedUrl, target);
    return baseEntries?.length ? [...urlEntries, { divider: true }, ...baseEntries] : urlEntries;
  }

  /** 首次改动时记录原状态，跨菜单反复折叠后卸载仍可完整还原。 */
  private toggleToolBlocks(tools: HTMLElement[], expand: boolean): void {
    this.foldedTools ??= new Map();
    // 清理已随会话切换脱离文档的旧 DOM 引用，防止阻断旧会话子树 GC
    for (const existing of this.foldedTools.keys()) {
      if (!existing.isConnected) this.foldedTools.delete(existing);
    }
    for (const el of tools) {
      if (!this.foldedTools.has(el)) this.foldedTools.set(el, { folded: el.classList.contains('agy-prism-tool-folded'),
        open: el.tagName === 'DETAILS' ? (el as HTMLDetailsElement).open : undefined });
      el.classList.toggle('agy-prism-tool-folded', !expand);
      if (el.tagName === 'DETAILS') (el as HTMLDetailsElement).open = expand;
    }
  }

  /** 对话内容区右键菜单：代码块、划词选区与消息空白区共享视觉语义。 */
  private buildBaseContentMenu(target: HTMLElement, clientX?: number, clientY?: number): MenuEntry[] | null {
    const sel = (window.getSelection()?.toString() || '').trim();
    const preEl = target.closest<HTMLElement>('pre');
    const summarize = this.cb.thoughtSummaryEnabled?.() !== false ? this.cb.onSummarizeThought : undefined;
    const thought = summarize && !sel ? extractThoughtTarget(target) : null;
    const thoughtEntries: MenuEntry[] = thought
      ? [{ icon: 'sparkles', label: cdpT('提炼思考要点', 'Summarize Thought'), hint: cdpT('中文', 'Summary'), run: () => summarize!(thought.text) }]
      : [];

    // 代码块
    if (preEl && sel.length === 0) {
      const codeText = (preEl.innerText || preEl.textContent || '').trim();
      const langClass = preEl.querySelector('code')?.className || '';
      const lang = langClass.match(/language-([a-zA-Z0-9_-]+)/)?.[1] || '';
      const folded = preEl.classList.contains('agy-prism-code-folded');
      return [
        ...thoughtEntries,
        ...(this.cb.quickLookEnabled?.() !== false ? [{ icon: 'preview' as const, label: cdpT('在快览窗展开查看', 'Expand in Quick Look'), run: () => this.cb.onQuickLookCodeBlock?.({
          code: extractPureCodeText(preEl), language: lang, title: lang ? 'snippet.' + lang : 'code-block.txt'
        }) }] : []),
        { icon: 'code', label: cdpT('仅复制纯代码', 'Copy Pure Code'), run: () => { copyTextSafe(extractPureCodeText(preEl)); this.toast(cdpT('已复制纯代码', 'Copied pure code')); } },
        {
          icon: 'copy', label: cdpT('复制代码', 'Copy Code'),
          run: () => {
            copyTextSafe(codeText);
            this.toast(cdpT('已复制代码块', 'Copied code block'));
          }
        },
        {
          icon: 'quote', label: cdpT('引用代码到输入框', 'Quote Code to Composer'),
          run: () => this.cb.onFillComposer(`\n\`\`\`${lang}\n${codeText.slice(0, 1200)}\n\`\`\`\n`, 'append')
        },
        {
          icon: 'chat', label: cdpT('用 /btw 追问此代码', 'Ask About Code (/btw)'),
          run: () =>
            this.cb.onFillComposer(
              cdpT(
                `/btw 请解释这段${lang ? ` ${lang}` : ''} 代码的关键逻辑：\n\`\`\`${lang}\n${codeText.slice(0, 600)}\n\`\`\``,
                `/btw Explain the key logic of this${lang ? ` ${lang}` : ''} code:\n\`\`\`${lang}\n${codeText.slice(0, 600)}\n\`\`\``
              ),
              'append'
            )
        },
        {
          icon: 'review', label: cdpT('审查并优化代码', 'Review & Optimize Code'),
          run: () =>
            this.cb.onFillComposer(
              cdpT(
                `请审查这段代码是否存在隐患并给出精简优化建议：\n\`\`\`${lang}\n${codeText.slice(0, 800)}\n\`\`\``,
                `Review this code for potential issues and suggest concise improvements:\n\`\`\`${lang}\n${codeText.slice(0, 800)}\n\`\`\``
              ),
              'append'
            )
        },
        ...(this.cb.codeFoldEnabled?.() !== false ? [{ divider: true }, {
          icon: 'fold' as const, label: folded ? cdpT('展开代码块', 'Expand Code Block') : cdpT('折叠代码块', 'Collapse Code Block'),
          run: () => { preEl.classList.toggle('agy-prism-code-folded'); }
        }] : [])
      ];
    }

    // 划词选区
    if (sel.length > 0) {
      return [
        ...(summarize && sel.length >= 24 ? [{ icon: 'sparkles' as const, label: cdpT('提炼选中要点', 'Summarize Selection'), hint: cdpT('中文', 'Summary'), run: () => summarize(sel) }] : []),
        {
          icon: 'copy', label: cdpT('复制', 'Copy'),
          run: () => {
            copyTextSafe(sel);
            this.toast(cdpT('已复制选中文本', 'Copied selection'));
          }
        },
        { icon: 'quote', label: cdpT('加入可视化引用芯片', 'Add to Quote Tray'), run: () => {
          if (this.cb.onAddQuoteChip) this.cb.onAddQuoteChip({ kind: 'selection', label: cdpT('回复片段', 'Excerpt'), content: sel });
          else this.cb.onFillComposer(`> ${sel.replace(/\n/g, '\n> ')}\n\n`, 'append');
        } },
        {
          icon: 'chat', label: cdpT('用 /btw 侧边追问', 'Side Question (/btw)'),
          run: () => {
            const nativeBtw = document.querySelector<HTMLElement>('[data-testid="selection-btw-button"]');
            if (nativeBtw) nativeBtw.click();
            else this.cb.onFillComposer(cdpT(`/btw 关于「${sel.slice(0, 180)}」：`, `/btw Regarding "${sel.slice(0, 180)}": `), 'append');
          }
        },
        {
          icon: 'quote', label: cdpT('引用到输入框', 'Quote to Composer'),
          run: () => this.cb.onFillComposer(`> ${sel.slice(0, 320).replace(/\n/g, '\n> ')}\n\n`, 'append')
        },
        {
          icon: 'chat', label: cdpT('解释选中内容', 'Explain Selection'),
          run: () => this.cb.onFillComposer(cdpT(`请用简明中文解释下面这段内容：\n> ${sel.slice(0, 320)}\n`, `Briefly explain the following excerpt:\n> ${sel.slice(0, 320)}\n`), 'append')
        },
        { divider: true },
        { icon: 'plus', label: cdpT('以此问题新开会话', 'Start New Chat with Selection'), run: () => this.cb.onNewConversationWithPrompt?.(sel) },
        { divider: true },
        { icon: 'terminal', label: cdpT('快捷斜杠命令', 'Slash Commands'), submenu: [
        { icon: 'terminal', label: cdpT('填入 /plan', 'Insert /plan'), run: () => this.cb.onFillComposer('/plan ', 'replace_if_empty') },
        { icon: 'terminal', label: cdpT('填入 /learn', 'Insert /learn'), run: () => this.cb.onFillComposer('/learn ', 'replace_if_empty') },
        { icon: 'terminal', label: cdpT('填入 /grill-me', 'Insert /grill-me'), run: () => this.cb.onFillComposer('/grill-me ', 'replace_if_empty') }
        ] }
      ];
    }

    // 消息空白区
    const msgContainer = target.closest<HTMLElement>(
      '[data-testid="agent-response"], [data-testid="user-message"], [data-testid*="message"], article, .prose'
    );
    if (!msgContainer) {
      const convArea = target.closest<HTMLElement>(CONVERSATION_AREA_SELECTOR);
      if (!convArea) return thoughtEntries.length ? thoughtEntries : null;
      const scroller = document.querySelector<HTMLElement>('[data-testid="autoscroll-viewport"]') || findScrollableMessageContainer(convArea);
      let tools = Array.from(convArea.querySelectorAll<HTMLElement>(TOOL_BLOCK_SELECTOR));
      if (!tools.length) {
        const root = document.querySelector('[data-testid="autoscroll-viewport"], [data-testid="conversation-view"]') || document;
        tools = Array.from(root.querySelectorAll<HTMLElement>(TOOL_BLOCK_SELECTOR));
      }
      const toolsFolded = tools.some((el) => el.classList.contains('agy-prism-tool-folded'));
      return [
        ...thoughtEntries,
        { icon: 'bottom', label: cdpT('滚动到最新底部', 'Scroll to Bottom'), run: () => scroller?.scrollTo({ top: scroller.scrollHeight, behavior: 'smooth' }) },
        { icon: 'top', label: cdpT('回到对话顶部', 'Scroll to Top'), run: () => scroller?.scrollTo({ top: 0, behavior: 'smooth' }) },
        { divider: true },
        ...(this.cb.codeFoldEnabled?.() !== false ? [{ icon: 'fold' as const, label: toolsFolded ? cdpT('展开全部长工具块', 'Expand All Tool Blocks') : cdpT('折叠全部长工具块', 'Collapse All Tool Blocks'), run: () => {
          if (!tools.length) { this.toast(cdpT('当前对话没有长工具块', 'No long tool blocks in this chat')); return; }
          this.toggleToolBlocks(tools, toolsFolded);
        } }] : []),
        { icon: 'compact', label: cdpT('压缩当前上下文', 'Compact Context'), hint: '/compact', run: () => this.cb.onTriggerCompact() }
      ];
    }
    const scroller = findScrollableMessageContainer(msgContainer);
    const msgText = (msgContainer.innerText || msgContainer.textContent || '').trim();

    const estimateTurnIndex = (el: HTMLElement): number => {
      try {
        const allMsgs = Array.from(
          document.querySelectorAll<HTMLElement>('[data-testid="agent-response"], [data-testid="user-message"]')
        ).filter((m) => m.tagName !== 'BUTTON');
        if (allMsgs.length === 0) return 1;
        const pos = allMsgs.indexOf(el);
        const targetIdx = pos >= 0 ? pos : allMsgs.findIndex((m) => m.contains?.(el));
        if (targetIdx < 0) return Math.max(1, Math.ceil(allMsgs.length / 2));
        // 若容器同时包含 user 与 assistant 节点，按出现顺序估算用户轮次
        const userCount = allMsgs
          .slice(0, targetIdx + 1)
          .filter((m) => m.getAttribute?.('data-testid') === 'user-message').length;
        return Math.max(1, userCount || targetIdx + 1);
      } catch {
        return 1;
      }
    };
    const upToTurn = estimateTurnIndex(msgContainer);
    const tools = Array.from(msgContainer.querySelectorAll?.<HTMLElement>(TOOL_BLOCK_SELECTOR) ?? []);
    const toolsFolded = tools.some((el) => el.classList.contains('agy-prism-tool-folded'));
    const jumpToUser = (direction: 'previous' | 'next') => {
      const users = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="user-message"]')).filter((el) => el.tagName !== 'BUTTON');
      // 文档顺序比屏幕坐标可靠：折叠、滚动和虚拟布局不改变前后语义。
      const candidates = users.filter((el) => !el.contains(msgContainer) && !msgContainer.contains(el)
        && Boolean(msgContainer.compareDocumentPosition(el) & (direction === 'previous' ? 2 : 4)));
      const found = direction === 'previous' ? candidates.at(-1) : candidates[0];
      if (found) found.scrollIntoView({ behavior: 'smooth', block: 'center' });
      else this.toast(direction === 'previous' ? cdpT('没有上一条用户提问', 'No previous user message') : cdpT('没有下一条用户提问', 'No next user message'));
    };

    return [
      ...thoughtEntries,
      ...(!thought && summarize && msgText.length >= 60 ? [{ icon: 'sparkles' as const, label: cdpT('提炼本条要点', 'Summarize Message'), hint: cdpT('中文', 'Summary'), run: () => summarize(msgText) }] : []),
      {
        icon: 'chat', label: cdpT('发起 /btw 侧边追问', 'Start /btw Side Question'),
        run: () => this.cb.onFillComposer('/btw ', 'replace_if_empty')
      },
      {
        icon: 'compact', label: cdpT('压缩当前上下文', 'Compact Context'),
        hint: '/compact',
        run: () => this.cb.onTriggerCompact()
      },
      {
        icon: 'chat', label: cdpT('从此轮创建分支（Fork）', 'Fork from Here'),
        hint: 'v2.39+',
        run: () => {
          const nativeForkBtn = msgContainer.querySelector<HTMLElement>(
            'button[aria-label*="Fork" i], button[title*="Fork" i], button[aria-label*="分支"], button[aria-label*="分叉"], button[aria-label*="复刻"], button[aria-label*="復刻"], [data-testid*="fork"]'
          );
          if (nativeForkBtn) {
            nativeForkBtn.click();
            return;
          }
          const nativeMoreBtn = msgContainer.querySelector<HTMLElement>(
            'button[aria-label*="More" i], button[aria-label*="更多"], button[aria-label*="操作"], button[data-testid*="more"]'
          );
          if (nativeMoreBtn) {
            nativeMoreBtn.click();
            this.toast(cdpT('已展开消息原生菜单，可点击「从此轮创建分支」', 'Opened native message menu — pick "Fork from here"'));
            return;
          }
          this.toast(cdpT('可按住 Shift+右键 唤出宿主原生「从此轮分支（Fork from here）」菜单', 'Hold Shift+Right-Click to open native "Fork from here" menu'));
        }
      },
      { icon: 'handoff', label: cdpT('从此轮生成交接包', 'Copy Handoff up to Here'), hint: cdpT(`前 ${upToTurn} 轮`, `First ${upToTurn}`), run: () => this.cb.onCopyHandoff?.({
        conversationId: window.location?.pathname.match(/\/c\/([\w-]+)/)?.[1] || '', title: document.title || '', upToTurn
      }) },
      ...(this.cb.onExportMarkdownUpTo
        ? [
            {
              icon: 'export' as const, label: cdpT('导出截至此处 Markdown', 'Export Markdown up to Here'),
              hint: cdpT(`前 ${upToTurn} 轮`, `First ${upToTurn}`),
              run: () => this.cb.onExportMarkdownUpTo?.({ upToTurn })
            }
          ]
        : []),
      { icon: 'copy', label: cdpT('复制本条纯净 Markdown', 'Copy Clean Markdown'), run: () => { copyTextSafe(extractCleanMessageMarkdown(msgContainer)); this.toast(cdpT('已复制纯净 Markdown', 'Copied clean Markdown')); } },
      ...(this.cb.codeFoldEnabled?.() !== false ? [{ icon: 'fold' as const, label: toolsFolded ? cdpT('展开本条工具卡片', 'Expand Tool Cards') : cdpT('折叠本条工具卡片', 'Collapse Tool Cards'), run: () => {
        if (!tools.length) { this.toast(cdpT('本条消息没有工具卡片', 'No tool cards in this message')); return; }
        this.toggleToolBlocks(tools, toolsFolded);
      } }] : []),
      ...(msgText.length > 0 && msgText.length < 30000
        ? [
            {
              icon: 'copy' as const, label: cdpT('复制当前消息', 'Copy Message'),
              run: () => {
                copyTextSafe(msgText);
                this.toast(cdpT('已复制消息内容', 'Copied message'));
              }
            }
          ]
        : []),
      { divider: true },
      { icon: 'up', label: cdpT('跳到上一条用户提问', 'Previous User Message'), run: () => jumpToUser('previous') },
      { icon: 'down', label: cdpT('跳到下一条用户提问', 'Next User Message'), run: () => jumpToUser('next') },
      { icon: 'top', label: cdpT('滚动到顶部', 'Scroll to Top'), run: () => scroller?.scrollTo({ top: 0, behavior: 'smooth' }) },
      {
        icon: 'bottom', label: cdpT('滚动到最新消息', 'Scroll to Bottom'),
        run: () => {
          if (scroller) scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'smooth' });
        }
      }
    ];
  }

  destroy(): void {
    this.closeAll();
    for (const [el, state] of this.foldedTools) {
      el.classList.toggle('agy-prism-tool-folded', state.folded);
      if (state.open !== undefined) (el as HTMLDetailsElement).open = state.open;
    }
    this.foldedTools.clear();
    while (this.disposers.length > 0) {
      try {
        this.disposers.pop()?.();
      } catch {
        // 忽略清理异常
      }
    }
  }
}
