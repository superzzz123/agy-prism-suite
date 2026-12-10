import type { FileQuickLookMode, FileQuickLookPayload, PrismAccentPreset, PrismMotionLevel, PrismThemeMode, QuoteChipItem } from '../shared/types.js';
import { cdpT } from '../i18n/cdp-i18n.js';
import { resolveLayer2SurfacePalette, type Layer2SurfacePalette } from './prism-fx.js';
import { escapeHtml, opaqueHexColor } from './l2-utils.js';

export { escapeHtml };
export const QUICK_PREVIEW_HOST_ID = 'agy-prism-l2-quick-preview';

export function estimatePreviewTokens(text: string): number {
  let wide = 0;
  let narrow = 0;
  for (const char of text) {
    if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(char)) wide++;
    else narrow += char.codePointAt(0)! > 127 ? 2 : 1;
  }
  return Math.max(1, Math.ceil(wide + narrow / 4));
}

const LANGUAGE_ALIASES: Record<string, string> = {
  typescript: 'ts', javascript: 'js', python: 'py', shell: 'sh', bash: 'sh', yml: 'yaml', markdown: 'md', cplusplus: 'cpp',
};
const KEYWORDS = new Set(('abstract as async await break case catch class const continue debugger default def defer delete do elif else enum '
  + 'except export extends extern false final finally fn for from func function go if impl import in instanceof interface is let match mod '
  + 'mut namespace new nil none null package pass private protected pub public raise readonly return self static struct super switch this throw '
  + 'throws trait true try type typeof undefined union unsafe use using var virtual void volatile while with yield select insert update delete '
  + 'into values where join inner left right on group by order having limit offset and or not create table alter drop primary key references '
  + 'distinct set begin end then when else asc desc include define pragma sizeof typedef template typename extends implements').split(' '));

const BASE_HIGHLIGHT_TOKEN_SOURCE = /"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|`(?:\\.|[^`\\])*`?|@[\w.]+|#[\da-f]{3,8}\b|\b(?:0x[\da-f]+|\d+(?:\.\d+)?(?:e[+-]?\d+)?)\b|[A-Za-z_$][\w$]*/.source;
const HIGHLIGHT_MATCHER_CACHE = new Map<string, RegExp>();

function getHighlightMatcher(comment: string, markupToken: string): RegExp {
  const key = `${comment}\0${markupToken}`;
  let cached = HIGHLIGHT_MATCHER_CACHE.get(key);
  if (!cached) {
    cached = new RegExp(comment + markupToken + BASE_HIGHLIGHT_TOKEN_SOURCE, 'gi');
    HIGHLIGHT_MATCHER_CACHE.set(key, cached);
  }
  return cached;
}

export function highlightCodeLine(line: string, lang: string): string {
  const language = LANGUAGE_ALIASES[lang.toLowerCase()] ?? lang.toLowerCase();
  if (language === 'diff') {
    const kind = line.startsWith('@@') ? 'meta' : line.startsWith('+') ? 'add' : line.startsWith('-') ? 'del' : 'plain';
    return `<span class="tok-${kind}">${escapeHtml(line)}</span>`;
  }
  // 单次扫描原文，只在输出边界转义；绝不再对生成的标签做正则替换，按语言类别缓存预编译正则避免逐行重编译。
  const hashComment = ['py', 'sh', 'yaml'].includes(language);
  const sqlComment = language === 'sql';
  const markup = ['html', 'xml'].includes(language);
  const comment = markup ? '<!--.*?(?:-->|$)|' : hashComment ? '#.*|' : sqlComment ? '--.*|/\\*.*?(?:\\*/|$)|' : language === 'json' ? '' : '//.*|/\\*.*?(?:\\*/|$)|\\*/|';
  const markupToken = markup || language === 'tsx' || language === 'jsx' ? '<\\/?[A-Za-z][^>]*>|' : '';
  const matcher = getHighlightMatcher(comment, markupToken);
  let output = '';
  let cursor = 0;
  for (const match of line.matchAll(matcher)) {
    const value = match[0];
    const index = match.index!;
    output += escapeHtml(line.slice(cursor, index));
    let kind = '';
    if ((markup && value.startsWith('<!--')) || (hashComment && value.startsWith('#')) || (sqlComment && value.startsWith('--'))
      || (!['py', 'sh', 'yaml', 'json', 'html', 'xml'].includes(language) && /^(\/\/|\/\*|\*\/)/.test(value))) kind = 'comment';
    else if (markup && value.startsWith('<')) kind = 'type';
    else if (/^["'`]/.test(value)) kind = language === 'json' && /^\s*:/.test(line.slice(index + value.length)) ? 'key' : 'string';
    else if (/^\d|^#[\da-f]+$/i.test(value)) kind = 'number';
    else if (language === 'yaml' && /^\s*:/.test(line.slice(index + value.length))) kind = 'key';
    else if (KEYWORDS.has(value.toLowerCase())) kind = 'keyword';
    else if (/^@|^[A-Z][A-Za-z\d_]*$/.test(value)) kind = 'type';
    else if (/^\s*\(/.test(line.slice(index + value.length))) kind = 'function';
    output += kind ? `<span class="tok-${kind}">${escapeHtml(value)}</span>` : escapeHtml(value);
    cursor = index + value.length;
  }
  return output + escapeHtml(line.slice(cursor));
}

function safeMarkdownUrl(raw: string): string | null {
  let url = raw.trim();
  const entities: Record<string, string> = { amp: '&', colon: ':', tab: '\t', newline: '\n', quot: '"', apos: "'", lt: '<', gt: '>' };
  // 先规范化实体与百分号，再检查协议，阻断大小写及控制字符伪装。
  for (let pass = 0; pass < 4; pass++) {
    const decoded = url.replace(/&(#x[\da-f]+|#\d+|[a-z]+);?/gi, (_, entity: string) => {
      if (entity.startsWith('#')) {
        const value = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
        return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : '\0';
      }
      return entities[entity.toLowerCase()] ?? '&' + entity + ';';
    }).replace(/%[\da-f]{2}/gi, (hex) => String.fromCharCode(parseInt(hex.slice(1), 16)));
    if (decoded === url) break;
    url = decoded;
  }
  if (!url || /[\s\u0000-\u001f\u007f-\u009f\\<>"']/.test(url) || url.startsWith('//')) return null;
  if (/^https?:\/\/[^/]+/i.test(url) || /^mailto:[^:]+$/i.test(url) || url.startsWith('#')) return url;
  if (/^[^:?#]+(?:[?#].*)?$/.test(url) && !url.includes(':')) return url;
  return null;
}

function inlineMarkdown(text: string, depth = 0): string {
  if (depth > 12) return escapeHtml(text);
  let result = '';
  let index = 0;
  while (index < text.length) {
    if (text[index] === '\\' && index + 1 < text.length) {
      result += escapeHtml(text[index + 1]); index += 2; continue;
    }
    if (text[index] === '`') {
      const fence = text.slice(index).match(/^`+/)![0];
      const end = text.indexOf(fence, index + fence.length);
      if (end !== -1) {
        result += `<code>${escapeHtml(text.slice(index + fence.length, end))}</code>`; index = end + fence.length; continue;
      }
    }
    if (text[index] === '[') {
      const labelEnd = text.indexOf('](', index + 1);
      if (labelEnd !== -1) {
        let end = labelEnd + 2;
        let balance = 1;
        for (; end < text.length; end++) {
          if (text[end] === '(') balance++;
          if (text[end] === ')' && --balance === 0) break;
          // 非括号不能改变配对深度。
          if (text[end] !== ')') continue;
        }
        if (balance === 0) {
          const label = inlineMarkdown(text.slice(index + 1, labelEnd), depth + 1);
          const href = safeMarkdownUrl(text.slice(labelEnd + 2, end));
          result += href ? `<a href="${escapeHtml(href)}" rel="noopener noreferrer">${label}</a>` : label;
          index = end + 1; continue;
        }
      }
    }
    const delimiter = ['**', '__', '~~', '*', '_'].find((value) => text.startsWith(value, index));
    if (delimiter) {
      const end = text.indexOf(delimiter, index + delimiter.length);
      if (end > index + delimiter.length) {
        const tag = delimiter === '~~' ? 'del' : delimiter.length === 2 ? 'strong' : 'em';
        result += `<${tag}>${inlineMarkdown(text.slice(index + delimiter.length, end), depth + 1)}</${tag}>`;
        index = end + delimiter.length; continue;
      }
    }
    result += escapeHtml(text[index++]);
  }
  return result;
}

function tableCells(line: string): string[] {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((cell) => cell.trim());
}

function markdownBlocks(lines: string[], depth = 0): string {
  if (depth > 24) return `<pre>${escapeHtml(lines.join('\n'))}</pre>`;
  const output: string[] = [];
  let index = 0;
  const blockStart = (line: string) => /^(?:\s*$| {0,3}(?:#{1,6}\s|>|`{3,}|~{3,}|[-+*]\s|\d+[.)]\s|(?:[-*_]\s*){3,}$))/.test(line);
  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index++; continue; }
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})([^\s]*)\s*$/);
    if (fence) {
      const body: string[] = [];
      index++;
      while (index < lines.length && !new RegExp(`^ {0,3}${fence[1][0]}{${fence[1].length},}\\s*$`).test(lines[index])) body.push(lines[index++]);
      if (index < lines.length) index++;
      output.push(`<pre><code>${body.map((entry) => highlightCodeLine(entry, fence[2])).join('\n')}</code></pre>`); continue;
    }
    const heading = line.match(/^ {0,3}(#{1,6})\s+(.+?)\s*#*$/);
    if (heading) { output.push(`<h${heading[1].length}>${inlineMarkdown(heading[2])}</h${heading[1].length}>`); index++; continue; }
    if (/^ {0,3}(?:[-*_]\s*){3,}$/.test(line)) { output.push('<hr>'); index++; continue; }
    if (/^ {0,3}>/.test(line)) {
      const quote: string[] = [];
      while (index < lines.length && /^ {0,3}>/.test(lines[index])) quote.push(lines[index++].replace(/^ {0,3}> ?/, ''));
      output.push(`<blockquote>${markdownBlocks(quote, depth + 1)}</blockquote>`); continue;
    }
    if (index + 1 < lines.length && line.includes('|') && /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[index + 1])) {
      const headers = tableCells(line);
      index += 2;
      const rows: string[] = [];
      while (index < lines.length && lines[index].trim() && lines[index].includes('|')) {
        const cells = tableCells(lines[index++]);
        rows.push(`<tr>${headers.map((_, column) => `<td>${inlineMarkdown(cells[column] ?? '')}</td>`).join('')}</tr>`);
      }
      output.push(`<table><thead><tr>${headers.map((cell) => `<th>${inlineMarkdown(cell)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`); continue;
    }
    const list = line.match(/^( {0,3})([-+*]|\d+[.)])\s+(.*)$/);
    if (list) {
      const ordered = /^\d/.test(list[2]);
      const tag = ordered ? 'ol' : 'ul';
      const items: string[] = [];
      while (index < lines.length) {
        const item = lines[index].match(/^( {0,3})([-+*]|\d+[.)])\s+(.*)$/);
        if (!item || item[1].length !== list[1].length || /^\d/.test(item[2]) !== ordered) break;
        index++;
        const children: string[] = [];
        while (index < lines.length && /^\s+\S/.test(lines[index]) && lines[index].search(/\S/) > item[1].length) {
          children.push(lines[index++].slice(Math.min(item[0].length - item[3].length, lines[index - 1].search(/\S/))));
        }
        const task = item[3].match(/^\[([ xX])\]\s+(.*)$/);
        items.push(`<li>${task ? `<input type="checkbox" disabled${task[1] !== ' ' ? ' checked' : ''}> ${inlineMarkdown(task[2])}` : inlineMarkdown(item[3])}${children.length ? markdownBlocks(children, depth + 1) : ''}</li>`);
      }
      output.push(`<${tag}${ordered ? ` start="${parseInt(list[2], 10)}"` : ''}>${items.join('')}</${tag}>`); continue;
    }
    const paragraph = [line];
    index++;
    while (index < lines.length && !blockStart(lines[index])) {
      if (index + 1 < lines.length && lines[index].includes('|') && /^\s*\|?\s*:?-{3,}/.test(lines[index + 1])) break;
      paragraph.push(lines[index++]);
    }
    output.push(`<p>${paragraph.map((entry) => inlineMarkdown(entry)).join('<br>')}</p>`);
  }
  return output.join('\n');
}

export function renderSafeMarkdownHtml(md: string): string {
  return markdownBlocks(md.replace(/\r\n?/g, '\n').split('\n'));
}

export function renderJsonTreeHtml(rawJson: string): { ok: boolean; html: string; formatted?: string; error?: string } {
  try {
    const value: unknown = JSON.parse(rawJson);
    const pending: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
    let count = 0;
    // 先迭代检查深度与节点预算，再格式化，避免递归渲染和序列化栈溢出。
    while (pending.length) {
      const item = pending.pop()!;
      if (item.depth > 64 || ++count > 20_000) throw new Error(cdpT('JSON 超出安全展开上限', 'JSON exceeds safe expansion limit'));
      if (item.value !== null && typeof item.value === 'object') {
        for (const child of Object.values(item.value)) pending.push({ value: child, depth: item.depth + 1 });
      }
    }
    const render = (item: unknown, label: string, depth: number): string => {
      if (item !== null && typeof item === 'object') {
        const entries = Object.entries(item);
        const description = Array.isArray(item) ? `[${entries.length}]` : `{${entries.length}}`;
        return `<details${depth < 2 ? ' open' : ''}><summary>${escapeHtml(label)} <span class="tok-type">${description}</span></summary><div class="json-children">${entries.map(([key, child]) => render(child, key, depth + 1)).join('')}</div></details>`;
      }
      return `<div class="json-leaf"><span class="tok-key">${escapeHtml(label)}</span>: ${highlightCodeLine(JSON.stringify(item), 'json')}</div>`;
    };
    return { ok: true, html: render(value, 'JSON', 0), formatted: JSON.stringify(value, null, 2) };
  } catch (error) {
    const message = error instanceof Error ? error.message : cdpT('JSON 解析失败', 'Failed to parse JSON');
    return { ok: false, html: `<p role="alert">${escapeHtml(message)}</p>`, error: message };
  }
}

function finiteLine(value: number, fallback: number): number {
  return Number.isFinite(value) ? Math.trunc(value) : fallback;
}

export function computeLineSelectionRange(anchorLine: number | null, clickedLine: number, shiftKey: boolean, minLine: number, maxLine: number): { anchorLine: number; startLine: number; endLine: number } {
  const low = Math.max(1, Math.min(finiteLine(minLine, 1), finiteLine(maxLine, 1)));
  const high = Math.max(low, finiteLine(maxLine, low), finiteLine(minLine, low));
  const clamp = (line: number) => Math.min(high, Math.max(low, finiteLine(line, low)));
  const clicked = clamp(clickedLine);
  const anchor = shiftKey && anchorLine !== null ? clamp(anchorLine) : clicked;
  return { anchorLine: anchor, startLine: Math.min(anchor, clicked), endLine: Math.max(anchor, clicked) };
}

export function buildLineSelectionQuote(filePath: string, lines: readonly string[], startLine: number, endLine: number, options: { baseLine?: number; nowMs?: number } = {}): QuoteChipItem {
  const base = Math.max(1, finiteLine(options.baseLine ?? 1, 1));
  const selected = computeLineSelectionRange(startLine, endLine, true, base, base + Math.max(1, lines.length) - 1);
  const basename = filePath.replace(/\\/g, '/').split('/').pop() || filePath;
  const suffix = selected.startLine === selected.endLine ? `L${selected.startLine}` : `L${selected.startLine}-L${selected.endLine}`;
  const content = `${cdpT('来源：', 'Source: ')}${filePath}#${suffix}\n${lines.slice(selected.startLine - base, selected.endLine - base + 1).join('\n')}`;
  const now = options.nowMs ?? Date.now();
  return { id: `file-lines:${now}:${encodeURIComponent(filePath)}:${suffix}`, kind: 'file_lines', label: `${basename}#${suffix}`,
    sourcePath: filePath, startLine: selected.startLine, endLine: selected.endLine, content, estTokens: estimatePreviewTokens(content), createdAtMs: now };
}

/** 文件打开请求，行号使用文件中的绝对行号。@author wangrong */
export interface QuickLookOpenRequest {
  rootDir: string; relPath: string; line?: number; mode?: FileQuickLookMode; payload?: FileQuickLookPayload; requestId?: number;
  compareWithMain?: boolean;
}

/** 只接受实色的可选主题覆盖。@author wangrong */
export interface QuickLookThemeOverride {
  panelBg?: string; cardBg?: string; border?: string; text?: string; muted?: string; accent?: string;
}

/** 独立浮窗的主题与业务回调。@author wangrong */
export interface QuickLookPreviewOptions {
  themeMode?: PrismThemeMode; isDark?: boolean | (() => boolean); motionLevel?: PrismMotionLevel; themeOverride?: QuickLookThemeOverride;
  accentPreset?: PrismAccentPreset;
  onRequestPreview?: (req: QuickLookOpenRequest) => FileQuickLookPayload | void | Promise<FileQuickLookPayload | void>;
  onRequestFile?: (req: QuickLookOpenRequest) => FileQuickLookPayload | void | Promise<FileQuickLookPayload | void>;
  onAddQuoteChip?: (chip: QuoteChipItem) => void;
  onOpenExternal?: (req: { rootDir: string; relPath: string; line: number }) => void | Promise<void>;
  onOpenMainFile?: (req: { mainRepoPath: string; relPath: string; line: number }) => void | Promise<void>;
  onShowToast?: (message: string) => void;
  onClose?: () => void;
}

/** 每个页签独立保存预览模式、换行和行选区。@author wangrong */
export interface QuickLookTabState {
  key: string; request: QuickLookOpenRequest; loading: boolean; payload?: FileQuickLookPayload; error?: string;
  mode: FileQuickLookMode; anchorLine: number | null; startLine: number | null; endLine: number | null; searchQuery: string;
  wrap?: boolean;
}

/** 空间组件共用的实色主题计算，不接受任意样式注入。@author wangrong */
export function resolveSpaceTheme(themeMode: PrismThemeMode, isDark: boolean, override: QuickLookThemeOverride = {}, accentPreset?: PrismAccentPreset): Layer2SurfacePalette & Required<QuickLookThemeOverride> {
  const palette = resolveLayer2SurfacePalette(themeMode, isDark, accentPreset);
  // 覆盖项只允许三位或六位不透明十六进制颜色；不展开外部对象，防止额外样式字段注入。
  const raised = opaqueHexColor(override.cardBg, palette.surfaceRaised);
  return {
    ...palette, panelBg: opaqueHexColor(override.panelBg, palette.panelBg), cardBg: raised, surfaceRaised: raised,
    border: opaqueHexColor(override.border, palette.border), text: opaqueHexColor(override.text, palette.text),
    muted: opaqueHexColor(override.muted, palette.muted), accent: opaqueHexColor(override.accent, palette.accent),
  };
}

function previewCss(theme: Layer2SurfacePalette & Required<QuickLookThemeOverride>, motion: PrismMotionLevel): string {
  return `:host{--panel:${theme.panelBg};--card:${theme.cardBg};--raised:${theme.surfaceRaised};--selected:${theme.surfaceSelected};--well:${theme.surfaceWell};--border:${theme.border};--border-strong:${theme.borderStrong};--shadow:${theme.shadow};--text:${theme.text};--muted:${theme.muted};--accent:${theme.accent};--accent-fg:${theme.accentFg};--accent-soft:${theme.accentSoft};font:12px/1.6 system-ui,sans-serif;color:var(--text);font-variant-numeric:tabular-nums;color-scheme:${theme.isDark ? 'dark' : 'light'}}
    *{box-sizing:border-box}[hidden]{display:none!important}button,input,select{font:inherit;color:inherit}
    button,select{cursor:pointer;background:var(--raised);border:1px solid var(--border);border-radius:6px;padding:3px 7px}
    button:hover{color:var(--accent)}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--accent);outline-offset:1px}button:disabled{opacity:.5;cursor:default}
    .window{position:relative;height:100%;display:flex;flex-direction:column;background:var(--panel);border:1px solid var(--border-strong);border-radius:12px;box-shadow:var(--shadow);overflow:hidden;animation:enter 120ms cubic-bezier(0.2, 0, 0, 1)}
    header{height:40px;flex:none;display:flex;align-items:center;gap:5px;padding:4px 8px;border-bottom:1px solid var(--border);background:var(--panel);background:color-mix(in srgb,var(--raised) 55%,var(--panel));cursor:move;touch-action:none}
    .tabs{display:flex;flex:1;min-width:35px;gap:4px;overflow:auto}.tab{display:flex;align-items:center;border:1px solid var(--border);border-radius:8px;flex-shrink:0;max-width:150px}.tab button{border:0;background:none;white-space:nowrap}.tab[aria-selected=true]{background:var(--panel);color:var(--accent)}
    .wt-badge{display:inline-flex;align-items:center;gap:3px;padding:1px 6px;border-radius:999px;font-size:11px;font-weight:500;background:var(--accent-soft);color:var(--accent);border:1px solid color-mix(in srgb,var(--accent) 26%,var(--border));white-space:nowrap;max-width:128px;overflow:hidden;text-overflow:ellipsis;flex-shrink:0}
    .wt-btn{white-space:nowrap;flex-shrink:0;font-size:11px;padding:2px 6px}
    .modes{display:flex;flex-shrink:0;background:var(--well);border:1px solid var(--border);padding:2px;border-radius:8px;gap:2px}.modes button{padding:1px 5px;background:transparent;border-color:transparent}.modes [aria-pressed=true]{color:var(--text);background:var(--raised);border-color:var(--border);font-weight:500}
    .outline-wrap{position:relative;display:flex;align-items:center}.outline-wrap select{appearance:none;max-width:110px;padding-right:23px;background:var(--raised)}.outline-wrap svg{position:absolute;right:7px;pointer-events:none;color:var(--muted)}
    [data-wrap]{display:flex;align-items:center;gap:4px;white-space:nowrap}[data-wrap][aria-pressed=true]{color:var(--accent);border-color:var(--accent)}
    .content{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}.source{min-width:max-content;padding:10px 0 20px}.line{display:flex;min-height:23px;white-space:pre;font:12px/23px ui-monospace,SFMono-Regular,Consolas,monospace}
    .gutter{width:58px;flex:none;border:0;border-right:1px solid color-mix(in srgb,var(--border) 60%,transparent);border-radius:0;color:var(--muted);text-align:right;padding:0 12px;background:var(--panel);user-select:none}.code{padding:0 16px 0 10px}
    .content[data-wrap=true] .source,.content[data-wrap=true] .line{white-space:pre-wrap;overflow-wrap:anywhere;min-width:0}.content[data-wrap=true] .code{min-width:0;flex:1}.content[data-wrap=true] .line{align-items:flex-start}
    .line.selected{background:var(--selected)}.line.selected .gutter{color:var(--accent);background:inherit}
    .document{padding:20px;overflow-wrap:anywhere}.document pre{overflow:auto;padding:12px;border-radius:8px;background:var(--raised)}.document code{font-family:ui-monospace,monospace}.document blockquote{border-left:3px solid var(--accent);padding-left:12px;margin-left:0;color:var(--muted)}a{color:var(--accent)}
    table{border-collapse:collapse;width:100%}td,th{border:1px solid var(--border);padding:6px 10px;text-align:left;white-space:pre-wrap}th{background:var(--raised)}.json-children{padding-left:20px}.json-leaf{white-space:pre-wrap}summary{cursor:pointer}.locked{padding:32px;max-width:520px;margin:40px auto;border:1px solid var(--border);border-radius:12px;background:var(--raised)}.locked h3{margin-top:0}
    .image-wrap{text-align:center;padding:16px;overflow:auto;background-color:var(--panel);background-image:conic-gradient(var(--raised) 25%,var(--panel) 0 50%,var(--raised) 0 75%,var(--panel) 0);background-size:16px 16px}.image-wrap img{max-width:100%;transform-origin:center top}.image-tools{padding:8px;background:var(--raised);position:sticky;top:0;z-index:1}
    .find{display:flex;align-items:center;gap:8px;border-top:1px solid var(--border);padding:7px 12px;background:var(--raised)}.find input{min-width:0;flex:1;border:1px solid var(--border);border-radius:6px;background:var(--panel);padding:4px 8px}mark{background:#fde68a;color:#1c1917;border-radius:2px}mark.current{outline:2px solid var(--accent)}
    .resize{position:absolute;right:1px;bottom:1px;width:20px;height:20px;cursor:nwse-resize;touch-action:none;background:none;border:0;color:var(--muted)}
    .tok-comment{color:var(--muted)}.tok-string,.tok-add{color:#0d9488}.tok-key,.tok-function{color:#3b82f6}.tok-keyword,.tok-meta{color:#a78bfa}.tok-number{color:#d97706}.tok-type{color:var(--accent)}.tok-del{color:#ef4444}.diff-add{background:color-mix(in srgb,#10b981 12%,var(--panel))}.diff-del{background:color-mix(in srgb,#ef4444 12%,var(--panel))}.diff-meta{background:var(--raised)}.flash{outline:1px solid var(--accent);animation:flash 120ms cubic-bezier(0.2, 0, 0, 1)}
    @keyframes enter{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}@keyframes flash{from{opacity:.5}to{opacity:1}}
    ${motion === 'off' ? '*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}' : ''}
    @media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
    @media(max-width:750px){header{flex-wrap:wrap;height:auto;min-height:40px}.tabs{flex-basis:100%}.modes{margin-right:auto}.outline-wrap select{max-width:90px}}`;
}

function parseCsv(raw: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < raw.length; index++) {
    const char = raw[index];
    if (char === '"') {
      if (quoted && raw[index + 1] === '"') { cell += '"'; index++; }
      else quoted = !quoted;
    } else if (char === ',' && !quoted) { row.push(cell); cell = ''; }
    else if ((char === '\n' || char === '\r') && !quoted) {
      row.push(cell); rows.push(row); row = []; cell = '';
      if (char === '\r' && raw[index + 1] === '\n') index++;
    } else cell += char;
  }
  if (cell || row.length || !rows.length) { row.push(cell); rows.push(row); }
  return rows;
}

function allowedImageDataUrl(url: string): boolean {
  return /^data:image\/(?:png|jpeg|gif|webp|avif|bmp|svg\+xml)(?:;charset=utf-8)?(?:;base64)?,/i.test(url)
    && url.length <= 8_000_000 && !/[\u0000-\u001f]/.test(url);
}

function isPayloadLocked(payload: FileQuickLookPayload): boolean {
  if (!payload.ok || payload.blocked || payload.mode === 'locked') return true;
  // 后端对 PNG/JPEG/GIF/WEBP 会同时返回 binary: true 与 imageDataUrl，仅非图片二进制文件才锁定。
  if (payload.binary && payload.mode !== 'image' && !payload.imageDataUrl) return true;
  if (payload.content.length > 2_000_000) return true;
  return false;
}

/** 文件快览浮窗；仅操作自身影子树，并在关闭后拒绝迟到请求。@author wangrong */
export class QuickLookPreviewController {
  private options: QuickLookPreviewOptions;
  private host: HTMLElement | null = null;
  private readonly tabs = new Map<string, QuickLookTabState>();
  private activeKey: string | null = null;
  private destroyed = false;
  private epoch = 0;
  private requestSequence = 0;
  private readonly requests = new Map<string, number>();
  private previousFocus: HTMLElement | null = null;
  private readonly cleanups: Array<() => void> = [];
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private geometry: { left: number; top: number; width: number; height: number } | null = null;
  private gesture: { id: number; x: number; y: number; resize: boolean; geometry: NonNullable<QuickLookPreviewController['geometry']> } | null = null;
  private findOpen = false;
  private findIndex = 0;
  private findDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  private matches: HTMLElement[][] = [];
  private readonly lineCache = new WeakMap<FileQuickLookPayload, string[]>();
  private composing = false;

  private getPayloadLines(payload: FileQuickLookPayload): string[] {
    let cached = this.lineCache.get(payload);
    if (!cached) {
      cached = payload.content.replace(/\r\n?/g, '\n').split('\n');
      this.lineCache.set(payload, cached);
    }
    return cached;
  }

  private cancelFindDebounce(): void {
    if (this.findDebounceTimer !== null) {
      clearTimeout(this.findDebounceTimer);
      this.findDebounceTimer = null;
    }
  }

  constructor(options: QuickLookPreviewOptions = {}) { this.options = options; }

  openFile(req: QuickLookOpenRequest): void {
    if (this.destroyed) return;
    const key = JSON.stringify([req.rootDir, req.relPath]);
    let tab = this.tabs.get(key);
    if (!tab) {
      if (this.tabs.size >= 8) { const oldest = this.tabs.keys().next().value!; this.tabs.delete(oldest); this.requests.delete(oldest); }
      tab = { key, request: { ...req }, loading: !req.payload, mode: req.mode ?? req.payload?.mode ?? 'source',
        payload: req.payload, anchorLine: null, startLine: null, endLine: null, searchQuery: '' };
      this.tabs.set(key, tab);
    } else {
      const compareChanged = Boolean(req.compareWithMain) !== Boolean(tab.request.compareWithMain);
      tab.request = { ...tab.request, ...req };
      if (req.mode) tab.mode = req.mode;
      if (req.payload) { tab.payload = req.payload; tab.loading = false; tab.error = undefined; }
      else if (compareChanged || req.compareWithMain) { tab.payload = undefined; tab.loading = true; tab.error = undefined; }
    }
    const requestId = ++this.requestSequence;
    this.requests.set(key, requestId);
    if (!tab.payload) { tab.loading = true; tab.error = undefined; }
    this.activeKey = key;
    this.mount();
    this.render();
    if (tab.payload) { if (req.line) this.jumpToLine(req.line); return; }
    const currentTab = tab;
    const epoch = this.epoch;
    try {
      const requester = this.options.onRequestPreview ?? this.options.onRequestFile;
      const result = requester?.({ ...req, requestId });
      Promise.resolve(result).then((payload) => {
        if (!this.accepts(currentTab, epoch, requestId) || !payload) return;
        if (payload.rootDir !== req.rootDir || payload.relPath !== req.relPath) {
          this.failTab(currentTab, cdpT('文件回执与请求路径不一致', 'File response path mismatch')); return;
        }
        this.renderPayload({ ...payload, requestId });
      }, () => { if (this.accepts(currentTab, epoch, requestId)) this.failTab(currentTab, cdpT('文件读取失败，请重新打开', 'Failed to read file. Please reopen.')); });
    } catch { this.failTab(currentTab, cdpT('文件读取失败，请重新打开', 'Failed to read file. Please reopen.')); }
  }

  private accepts(tab: QuickLookTabState, epoch: number, requestId: number): boolean {
    return !this.destroyed && this.host !== null && this.epoch === epoch && this.tabs.get(tab.key) === tab && this.requests.get(tab.key) === requestId;
  }

  private failTab(tab: QuickLookTabState, error: string): void {
    tab.loading = false; tab.error = error;
    if (tab.key === this.activeKey) this.render();
  }

  renderPayload(payload: FileQuickLookPayload & { requestId?: number }): void {
    if (this.destroyed) return;
    const key = JSON.stringify([payload.rootDir, payload.relPath]);
    let tab = this.tabs.get(key);
    // 推送式接线携带 requestId 时严格要求窗口已打开且编号匹配；直接推送新载荷时允许独立开窗。
    if (payload.requestId !== undefined) {
      if (!this.host || !tab || this.requests.get(tab.key) !== payload.requestId) return;
    } else if (!tab) {
      if (this.tabs.size >= 8) { const oldest = this.tabs.keys().next().value!; this.tabs.delete(oldest); this.requests.delete(oldest); }
      tab = { key, request: { rootDir: payload.rootDir, relPath: payload.relPath, mode: payload.mode }, loading: false, mode: payload.mode,
        payload, anchorLine: null, startLine: null, endLine: null, searchQuery: '' };
      this.tabs.set(key, tab);
      this.activeKey = key;
      this.mount();
    } else if (!this.host) {
      this.activeKey = key;
      this.mount();
    }
    if (tab.payload && payload.mtimeMs < tab.payload.mtimeMs) return;
    tab.payload = payload; tab.error = undefined; tab.loading = false;
    tab.mode = tab.request.mode && payload.availableModes.includes(tab.request.mode) ? tab.request.mode : payload.mode;
    this.render(tab.key !== this.activeKey);
    if (tab.key === this.activeKey && tab.request.line) this.jumpToLine(tab.request.line);
  }

  isOpen(): boolean { return this.host !== null; }
  getActiveTabKey(): string | null { return this.activeKey; }
  updateOptions(opts: Partial<QuickLookPreviewOptions>): void {
    if (this.destroyed) return;
    this.options = { ...this.options, ...opts }; this.applyStyle();
  }

  private listen(target: EventTarget, type: string, handler: EventListener, capture = false): void {
    target.addEventListener(type, handler, capture);
    this.cleanups.push(() => target.removeEventListener(type, handler, capture));
  }

  private mount(): void {
    if (this.host) return;
    this.previousFocus = document.activeElement as HTMLElement | null;
    const host = document.createElement('div');
    host.id = QUICK_PREVIEW_HOST_ID;
    host.style.cssText = 'position:fixed;z-index:2147483620;';
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style></style><section class="window" role="dialog" aria-label="${escapeHtml(cdpT('文件快览', 'File Quick Look'))}" tabindex="-1"><header></header><div class="content"></div><div class="find" hidden><input data-find aria-label="${escapeHtml(cdpT('页内查找', 'Find in file'))}" placeholder="${escapeHtml(cdpT('查找当前文件', 'Find in file'))}"><span data-count aria-live="polite">0 / 0</span><button data-find-prev aria-label="${escapeHtml(cdpT('上一个', 'Previous'))}">↑</button><button data-find-next aria-label="${escapeHtml(cdpT('下一个', 'Next'))}">↓</button><button data-find-close aria-label="${escapeHtml(cdpT('关闭查找', 'Close find'))}">×</button></div><button class="resize" aria-label="${escapeHtml(cdpT('拖拽调整尺寸', 'Resize window'))}">◢</button></section>`;
    this.host = host;
    document.body.appendChild(host);
    this.listen(shadow, 'click', (event) => this.onClick(event as MouseEvent));
    this.listen(shadow, 'change', (event) => this.onChange(event));
    this.listen(shadow, 'input', (event) => this.onInput(event));
    this.listen(shadow, 'compositionstart', () => { this.composing = true; });
    this.listen(shadow, 'compositionend', (event) => { this.composing = false; this.onInput(event); });
    this.listen(shadow, 'pointerdown', (event) => this.onPointerDown(event as PointerEvent));
    this.listen(document, 'keydown', (event) => this.onKey(event as KeyboardEvent), true);
    this.listen(window, 'pointermove', (event) => this.onPointerMove(event as PointerEvent));
    this.listen(window, 'pointerup', () => { this.gesture = null; });
    this.listen(window, 'pointercancel', () => { this.gesture = null; });
    this.listen(window, 'blur', () => { this.gesture = null; this.composing = false; });
    this.listen(window, 'resize', () => this.clampGeometry());
    if (!this.geometry) {
      const width = Math.min(860, window.innerWidth * .86);
      const height = Math.min(620, window.innerHeight * .82);
      this.geometry = { width, height, left: (window.innerWidth - width) / 2, top: (window.innerHeight - height) / 2 };
    }
    this.clampGeometry(); this.applyStyle();
    shadow.querySelector<HTMLElement>('.window')?.focus();
  }

  private activeTab(): QuickLookTabState | undefined { return this.activeKey ? this.tabs.get(this.activeKey) : undefined; }

  private applyStyle(): void {
    const style = this.host?.shadowRoot?.querySelector('style');
    if (!style) return;
    const dark = typeof this.options.isDark === 'function' ? this.options.isDark() : this.options.isDark ?? window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    style.textContent = previewCss(resolveSpaceTheme(this.options.themeMode ?? 'host', dark, this.options.themeOverride, this.options.accentPreset), this.options.motionLevel ?? 'full');
  }

  private render(headerOnly = false): void {
    const root = this.host?.shadowRoot;
    const tab = this.activeTab();
    if (!root || !tab) return;
    const payload = tab.payload;
    const name = (path: string) => { const base = path.replace(/\\/g, '/').split('/').pop() ?? path; return base.length > 22 ? base.slice(0, 11) + '…' + base.slice(-9) : base; };
    const blocked = !payload || isPayloadLocked(payload);
    const tabs = [...this.tabs.values()].map((entry, index) => `<span class="tab" role="tab" aria-selected="${entry.key === tab.key}"><button data-tab="${index}" title="${escapeHtml(entry.request.relPath)}">${entry.loading ? '◌ ' : ''}${escapeHtml(name(entry.request.relPath))}</button><button data-close-tab="${index}" aria-label="${escapeHtml(cdpT(`关闭 ${name(entry.request.relPath)}`, `Close ${name(entry.request.relPath)}`))}">×</button></span>`).join('');
    const rendered = payload?.availableModes.find((mode) => ['rendered', 'table', 'image'].includes(mode));
    const sourceDisabled = blocked || (payload?.availableModes.length ? !payload.availableModes.includes('source') : false);
    const modeLabels = [
      cdpT('源码', 'Source'),
      rendered === 'table' ? cdpT('表格', 'Table') : rendered === 'image' ? cdpT('图片', 'Image') : cdpT('渲染', 'Rendered'),
      'Git Diff'
    ];
    const wt = payload?.worktree?.isWorktree ? payload.worktree : undefined;
    const wtHtml = wt
      ? `<span class="wt-badge" title="${escapeHtml(cdpT(`Git Worktree 分支：${wt.branch || wt.worktreeName}`, `Git Worktree branch: ${wt.branch || wt.worktreeName}`))}">⎇ ${escapeHtml(wt.branch || wt.worktreeName || 'worktree')}</span>${wt.mainFileExists ? `<button class="wt-btn" data-wt-compare title="${escapeHtml(cdpT('对比主仓库同名文件差异', 'Compare with same file in main repo'))}">${escapeHtml(cdpT('对比主仓', 'vs Main'))}</button><button class="wt-btn" data-wt-main title="${escapeHtml(cdpT('在主仓库打开对应文件', 'Open corresponding file in main repo'))}">${escapeHtml(cdpT('主仓文件', 'Main File'))}</button>` : ''}`
      : '';
    root.querySelector('header')!.innerHTML = `<div class="tabs" role="tablist" aria-label="${escapeHtml(cdpT('已打开文件', 'Open files'))}">${tabs}</div>${wtHtml}<div class="modes">${(['source', rendered ?? 'rendered', 'diff'] as FileQuickLookMode[]).map((mode, index) => `<button data-mode="${mode}" aria-pressed="${tab.mode === mode}" ${(index === 0 && sourceDisabled) || (index === 1 && (blocked || !rendered)) || (index === 2 && (blocked || !payload?.gitDiff?.available)) ? 'disabled' : ''}>${escapeHtml(modeLabels[index])}</button>`).join('')}</div><button data-wrap aria-label="${escapeHtml(cdpT('自动换行', 'Word wrap'))}" aria-pressed="${!!tab.wrap}" title="${escapeHtml(cdpT('自动换行（Wrap）', 'Toggle word wrap'))}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M3 11h14a4 4 0 0 1 0 8h-5m3-3-3 3 3 3M3 16h4"></path></svg>${escapeHtml(cdpT('换行', 'Wrap'))}</button><span class="outline-wrap"><select data-outline aria-label="${escapeHtml(cdpT('符号大纲', 'Symbol outline'))}" ${blocked || !(payload?.symbols?.length) ? 'disabled' : ''}><option value="">${escapeHtml(cdpT('大纲跳转', 'Outline'))}</option>${(payload?.symbols ?? []).map((symbol) => `<option value="${Math.max(1, finiteLine(symbol.line, 1))}">${escapeHtml(symbol.name)}</option>`).join('')}</select><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg></span><button data-external title="${escapeHtml(cdpT('外部 IDE 打开当前行', 'Open current line in external IDE'))}" ${!payload || payload.blocked || !this.options.onOpenExternal ? 'disabled' : ''}>↗ IDE</button><button data-close aria-label="${escapeHtml(cdpT('关闭快览', 'Close Quick Look'))}">×</button>`;
    if (headerOnly) return;
    this.renderBody();
    const input = root.querySelector<HTMLInputElement>('[data-find]')!;
    input.value = tab.searchQuery;
    this.updateFind();
  }

  private lock(message: string): string { return `<div class="locked" role="status"><h3>◇ ${escapeHtml(cdpT('文件预览已锁定', 'File Preview Locked'))}</h3><p>${escapeHtml(message)}</p><p>${escapeHtml(cdpT('请检查文件权限、类型和大小后重新打开。', 'Check file permissions, type, and size, then reopen.'))}</p></div>`; }

  private renderBody(): void {
    const tab = this.activeTab();
    const body = this.host?.shadowRoot?.querySelector<HTMLElement>('.content');
    if (!tab || !body) return;
    const previousImage = body.querySelector('img'); if (previousImage) previousImage.onerror = null;
    body.dataset.wrap = String(!!tab.wrap);
    const payload = tab.payload;
    if (tab.loading) { body.innerHTML = `<div class="locked" role="status">${escapeHtml(cdpT('正在读取文件…', 'Loading file...'))}</div>`; return; }
    if (!payload || tab.error) { body.innerHTML = this.lock(tab.error ?? cdpT('尚未收到文件内容', 'File content not received yet')); return; }
    if (isPayloadLocked(payload)) {
      body.innerHTML = this.lock(payload.error ?? (payload.blocked ? cdpT('敏感文件内容受保护', 'Sensitive file content is protected') : payload.binary ? cdpT('此二进制格式暂不支持预览', 'Binary format preview not supported') : payload.content.length > 2_000_000 ? cdpT('文件超过预览上限', 'File exceeds preview size limit') : cdpT('文件不可预览', 'File cannot be previewed'))); return;
    }
    if (tab.mode === 'image') {
      body.innerHTML = payload.imageDataUrl && allowedImageDataUrl(payload.imageDataUrl)
        ? `<div class="image-tools"><label>${escapeHtml(cdpT('缩放', 'Zoom'))} <input data-zoom type="range" min="25" max="300" value="100"> <span data-zoom-label>100%</span></label></div><div class="image-wrap"><img alt="${escapeHtml(payload.fileName)}" src="${escapeHtml(payload.imageDataUrl)}"></div>`
        : this.lock(cdpT('图片地址未通过白名单校验', 'Image URL failed allowlist check'));
      const img = body.querySelector('img');
      if (img) { img.onerror = () => { img.onerror = null; body.innerHTML = this.lock(cdpT('图片解码失败', 'Failed to decode image')); }; }
    } else if (tab.mode === 'rendered' && /^(json|jsonc)$/i.test(payload.language)) {
      const tree = renderJsonTreeHtml(payload.content);
      body.innerHTML = `<div class="document">${tree.html}</div>`;
    } else if (tab.mode === 'rendered') {
      body.innerHTML = `<article class="document">${renderSafeMarkdownHtml(payload.content)}</article>`;
    } else if (tab.mode === 'table') {
      const parsed = payload.tableData ?? (() => { const rows = parseCsv(payload.content); return { headers: rows[0] ?? [], rows: rows.slice(1) }; })();
      body.innerHTML = `<div class="document"><table><thead><tr>${parsed.headers.map((cell) => `<th>${escapeHtml(cell)}</th>`).join('')}</tr></thead><tbody>${parsed.rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    } else if (tab.mode === 'diff') {
      const diff = payload.gitDiff;
      if (!diff?.available) {
        body.innerHTML = this.lock(cdpT('当前文件没有可用的差异信息', 'No diff available for this file'));
      } else if (!diff.changed || !diff.unifiedDiff.trim()) {
        body.innerHTML = `<div class="locked" role="status"><h3>◇ ${escapeHtml(cdpT('暂无 Git 变更', 'No Git Changes'))}</h3><p>${escapeHtml(cdpT('当前文件在工作区与提交历史中均没有可展示的差异。', 'No working tree or commit diff available for this file.'))}</p></div>`;
      } else {
        const metaPrefix =
          diff.source === 'worktree_vs_main'
            ? `${escapeHtml(cdpT('与主仓同名文件对比', 'Diff vs Main Repo'))} · `
            : diff.source === 'commit' && diff.commitHash
              ? `${escapeHtml(cdpT(`最近提交 ${diff.commitHash}`, `Latest commit ${diff.commitHash}`))} · `
              : '';
        const diffLines = diff.unifiedDiff.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n');
        body.innerHTML = `<div class="source"><div class="line diff-meta"><span class="gutter">Δ</span><span class="code">${metaPrefix}${escapeHtml(cdpT(`+${diff.addedLines} / -${diff.removedLines} 行变更`, `+${diff.addedLines} / -${diff.removedLines} lines`))}</span></div>${diffLines.map((line) => `<div class="line ${line.startsWith('+') ? 'diff-add' : line.startsWith('-') ? 'diff-del' : line.startsWith('@@') ? 'diff-meta' : ''}"><span class="gutter"></span><span class="code">${highlightCodeLine(line, 'diff')}</span></div>`).join('')}</div>`;
      }
    } else {
      const lines = this.getPayloadLines(payload);
      const hasRange = tab.startLine !== null && tab.endLine !== null;
      body.innerHTML = `<div class="source">${lines.map((line, index) => {
        const number = Math.max(1, payload.startLine) + index;
        const selected = hasRange && number >= tab.startLine! && number <= tab.endLine!;
        return `<div class="line${selected ? ' selected' : ''}" data-code-line="${number}"><button class="gutter" data-line="${number}" aria-label="${escapeHtml(cdpT(`选择第 ${number} 行`, `Select line ${number}`))}" aria-pressed="${!!selected}">${number}</button><span class="code">${highlightCodeLine(line, payload.language) || ' '}</span></div>`;
      }).join('')}</div>`;
    }
  }

  /** 原位切换已渲染源码行的选中态，免除整块 innerHTML 重建与语法重高亮。 */
  private syncLineSelectionDom(tab: QuickLookTabState): boolean {
    const source = this.host?.shadowRoot?.querySelector<HTMLElement>('.content .source');
    if (!source || tab.mode !== 'source') return false;
    const lineEls = source.querySelectorAll<HTMLElement>('.line[data-code-line]');
    if (!lineEls.length) return false;
    const hasRange = tab.startLine !== null && tab.endLine !== null;
    for (const el of lineEls) {
      const num = Number(el.dataset.codeLine);
      const selected = hasRange && num >= tab.startLine! && num <= tab.endLine!;
      el.classList.toggle('selected', selected);
      const btn = el.querySelector<HTMLButtonElement>('.gutter[data-line]');
      if (btn) btn.setAttribute('aria-pressed', String(selected));
    }
    return true;
  }

  private onClick(event: MouseEvent): void {
    const target = (event.target as HTMLElement).closest<HTMLElement>('button,a');
    const tab = this.activeTab();
    if (!target || !tab) return;
    if (target.tagName === 'A') { target.setAttribute('target', '_blank'); return; }
    const data = target.dataset;
    if ('close' in data) { this.close(); return; }
    if ('tab' in data || 'closeTab' in data) {
      const key = [...this.tabs.keys()][Number(data.tab ?? data.closeTab)];
      if ('closeTab' in data) {
        this.tabs.delete(key); this.requests.delete(key);
        if (this.activeKey === key) this.activeKey = [...this.tabs.keys()].at(-1) ?? null;
        if (!this.tabs.size) { this.close(); return; }
      } else this.activeKey = key;
      this.findIndex = 0; this.render(); return;
    }
    if ('wrap' in data) {
      tab.wrap = !tab.wrap; target.setAttribute('aria-pressed', String(tab.wrap));
      const body = this.host?.shadowRoot?.querySelector<HTMLElement>('.content'); if (body) body.dataset.wrap = String(tab.wrap);
      return;
    }
    if (data.mode) { tab.mode = data.mode as FileQuickLookMode; this.render(); return; }
    if (data.line && tab.payload) {
      const range = computeLineSelectionRange(tab.anchorLine, Number(data.line), event.shiftKey, tab.payload.startLine, tab.payload.startLine + this.getPayloadLines(tab.payload).length - 1);
      Object.assign(tab, range);
      if (!this.syncLineSelectionDom(tab)) { this.renderBody(); this.updateFind(); }
      return;
    }
    if ('wtCompare' in data && tab.payload?.worktree?.isWorktree) {
      this.openFile({
        rootDir: tab.payload.rootDir,
        relPath: tab.payload.relPath,
        line: tab.startLine ?? tab.request.line,
        mode: 'diff',
        compareWithMain: true
      });
      return;
    }
    if ('wtMain' in data && tab.payload?.worktree?.mainRepoPath) {
      const mainRepoPath = tab.payload.worktree.mainRepoPath;
      const line = tab.startLine ?? tab.request.line ?? tab.payload.startLine;
      if (this.options.onOpenMainFile) {
        Promise.resolve(this.options.onOpenMainFile({ mainRepoPath, relPath: tab.payload.relPath, line })).catch(() => {
          this.setStatus(cdpT('主仓文件打开失败', 'Failed to open main repo file'));
        });
      } else {
        this.openFile({ rootDir: mainRepoPath, relPath: tab.payload.relPath, line, mode: 'source' });
      }
      return;
    }
    if ('external' in data && tab.payload) {
      const epoch = this.epoch;
      try {
        Promise.resolve(this.options.onOpenExternal?.({ rootDir: tab.payload.rootDir, relPath: tab.payload.relPath, line: tab.startLine ?? tab.request.line ?? tab.payload.startLine }))
          .catch(() => { if (this.host && this.epoch === epoch && this.activeTab() === tab) this.setStatus(cdpT('外部编辑器打开失败', 'Failed to open in external editor')); });
      } catch { this.setStatus(cdpT('外部编辑器打开失败', 'Failed to open in external editor')); }
    }
    if ('findClose' in data) this.showFind(false);
    if ('findPrev' in data) this.moveFind(-1);
    if ('findNext' in data) this.moveFind(1);
  }

  private setStatus(message: string): void { this.options.onShowToast?.(message); }

  private onChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    if ('outline' in target.dataset && target.value) this.jumpToLine(Number(target.value));
  }

  private onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    if ('find' in input.dataset && !this.composing && !(event as InputEvent).isComposing) {
      const tab = this.activeTab(); if (!tab) return;
      tab.searchQuery = input.value; this.findIndex = 0;
      this.cancelFindDebounce();
      // 小文件 (<30 KB) 同步立即高亮，大文件启用 120ms 防抖避免连续击键卡顿主线程。
      if ((tab.payload?.content.length ?? 0) >= 30_000) {
        this.findDebounceTimer = setTimeout(() => {
          this.findDebounceTimer = null;
          if (!this.destroyed && this.host) this.updateFind();
        }, 120);
      } else {
        this.updateFind();
      }
    }
    if ('zoom' in input.dataset) {
      const root = this.host?.shadowRoot;
      const img = root?.querySelector('img');
      if (img) img.style.transform = `scale(${Math.max(.25, Math.min(3, Number(input.value) / 100))})`;
      const label = root?.querySelector('[data-zoom-label]'); if (label) label.textContent = `${input.value}%`;
    }
  }

  private onKey(ev: KeyboardEvent): void {
    if (ev.defaultPrevented || ev.isComposing || ev.keyCode === 229 || ev.key === 'Process' || this.composing) return;
    if (ev.composedPath().some((node) => node instanceof HTMLElement && ['agy-prism-l2-quick-switcher', 'agy-prism-l2-edge-dock'].includes(node.id))) return;
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); if (this.findOpen) this.showFind(false); else this.close(); }
    else if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'f') { ev.preventDefault(); ev.stopPropagation(); this.showFind(true); }
    else if (ev.key === 'Enter' && this.findOpen && this.host?.shadowRoot?.activeElement?.hasAttribute('data-find')) { ev.preventDefault(); this.moveFind(ev.shiftKey ? -1 : 1); }
  }

  private showFind(show: boolean): void {
    this.findOpen = show;
    const root = this.host?.shadowRoot;
    const bar = root?.querySelector<HTMLElement>('.find'); if (bar) bar.hidden = !show;
    if (show) root?.querySelector<HTMLInputElement>('[data-find]')?.focus();
    else root?.querySelector<HTMLElement>('.window')?.focus();
    this.updateFind();
  }

  private updateFind(): void {
    this.cancelFindDebounce();
    const root = this.host?.shadowRoot;
    const body = root?.querySelector('.content');
    if (!root || !body) return;
    for (const mark of body.querySelectorAll('mark[data-match]')) mark.replaceWith(document.createTextNode(mark.textContent ?? ''));
    body.normalize(); this.matches = [];
    const query = this.findOpen ? this.activeTab()?.searchQuery : '';
    if (query) {
      const walker = document.createTreeWalker(body, 4);
      const groups = new Map<Element, Text[]>();
      while (walker.nextNode()) {
        const node = walker.currentNode as Text;
        if (node.parentElement?.closest('button,style,.locked,.gutter')) continue;
        const group = node.parentElement?.closest('.code,p,li,h1,h2,h3,h4,h5,h6,td,th,summary,.json-leaf,pre') ?? node.parentElement;
        if (group) { const nodes = groups.get(group) ?? []; nodes.push(node); groups.set(group, nodes); }
      }
      const expression = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu');
      // 按可读块组合文本，因此跨语法着色 span 的短语仍算一个匹配。
      for (const nodes of groups.values()) {
        const hits: Array<{ start: number; end: number; marks: HTMLElement[] }> = [];
        for (const hit of nodes.map((node) => node.data).join('').matchAll(expression)) {
          if (this.matches.length >= 10_000) break;
          const marks: HTMLElement[] = []; this.matches.push(marks);
          hits.push({ start: hit.index!, end: hit.index! + hit[0].length, marks });
        }
        let offset = 0;
        let hitIndex = 0;
        for (const node of nodes) {
          const text = node.data;
          const end = offset + text.length;
          const fragment = document.createDocumentFragment();
          let cursor = 0;
          let touched = false;
          for (let index = hitIndex; index < hits.length && hits[index].start < end; index++) {
            const hit = hits[index];
            const start = Math.max(0, hit.start - offset);
            const stop = Math.min(text.length, hit.end - offset);
            if (stop <= start) continue;
            fragment.appendChild(document.createTextNode(text.slice(cursor, start)));
            const mark = document.createElement('mark'); mark.dataset.match = '1'; mark.textContent = text.slice(start, stop);
            fragment.appendChild(mark); hit.marks.push(mark); cursor = stop; touched = true;
          }
          while (hitIndex < hits.length && hits[hitIndex].end <= end) hitIndex++;
          if (touched) { fragment.appendChild(document.createTextNode(text.slice(cursor))); node.replaceWith(fragment); }
          offset = end;
        }
      }
    }
    this.findIndex = Math.min(this.findIndex, Math.max(0, this.matches.length - 1));
    this.paintFind(false);
  }

  private moveFind(direction: number): void {
    if (this.findDebounceTimer !== null) this.updateFind();
    if (this.matches.length) this.findIndex = (this.findIndex + direction + this.matches.length) % this.matches.length;
    this.paintFind(true);
  }

  private paintFind(scroll: boolean): void {
    this.matches.forEach((marks, index) => marks.forEach((mark) => mark.classList.toggle('current', index === this.findIndex)));
    const counter = this.host?.shadowRoot?.querySelector('[data-count]');
    if (counter) counter.textContent = `${this.matches.length ? this.findIndex + 1 : 0} / ${this.matches.length}`;
    const current = this.matches[this.findIndex]?.[0];
    if (scroll && current) {
      // 搜索命中折叠树时先展开祖先，保证滚动目标实际可见。
      let parent = current.parentElement;
      while (parent) { if (parent.tagName === 'DETAILS') (parent as HTMLDetailsElement).open = true; parent = parent.parentElement; }
      current.scrollIntoView({ block: 'center' });
    }
  }

  private jumpToLine(line: number): void {
    const tab = this.activeTab(); if (!tab?.payload) return;
    const range = computeLineSelectionRange(null, line, false, tab.payload.startLine, tab.payload.startLine + this.getPayloadLines(tab.payload).length - 1);
    Object.assign(tab, range); tab.mode = 'source'; this.render();
    const element = this.host?.shadowRoot?.querySelector<HTMLElement>(`[data-code-line="${range.startLine}"]`);
    element?.scrollIntoView({ block: 'center' }); element?.classList.add('flash');
    const timer = setTimeout(() => { this.timers.delete(timer); element?.classList.remove('flash'); }, 150);
    this.timers.add(timer);
  }

  private onPointerDown(event: PointerEvent): void {
    if (event.button !== 0 || !this.geometry) return;
    const target = event.target as HTMLElement;
    const resize = !!target.closest('.resize');
    if (!resize && (!target.closest('header') || target.closest('button,select,input'))) return;
    event.preventDefault();
    this.gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, resize, geometry: { ...this.geometry } };
  }

  private onPointerMove(event: PointerEvent): void {
    const gesture = this.gesture;
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    this.geometry = gesture.resize ? { ...gesture.geometry, width: gesture.geometry.width + dx, height: gesture.geometry.height + dy }
      : { ...gesture.geometry, left: gesture.geometry.left + dx, top: gesture.geometry.top + dy };
    this.clampGeometry();
  }

  private clampGeometry(): void {
    if (!this.host || !this.geometry) return;
    const maxWidth = Math.max(1, window.innerWidth - 16);
    const maxHeight = Math.max(1, window.innerHeight - 16);
    const geometry = this.geometry;
    geometry.width = Math.min(maxWidth, Math.max(Math.min(380, maxWidth), geometry.width));
    geometry.height = Math.min(maxHeight, Math.max(Math.min(240, maxHeight), geometry.height));
    geometry.left = Math.max(8, Math.min(window.innerWidth - geometry.width - 8, geometry.left));
    geometry.top = Math.max(8, Math.min(window.innerHeight - geometry.height - 8, geometry.top));
    Object.assign(this.host.style, { left: `${geometry.left}px`, top: `${geometry.top}px`, width: `${geometry.width}px`, height: `${geometry.height}px` });
  }

  close(): void {
    this.epoch++;
    this.cancelFindDebounce();
    for (const cleanup of this.cleanups.splice(0)) cleanup();
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    const restore = document.activeElement === this.host;
    const image = this.host?.shadowRoot?.querySelector('img'); if (image) image.onerror = null;
    const wasOpen = this.host !== null;
    this.host?.remove(); this.host = null; this.gesture = null; this.matches = []; this.findOpen = false; this.composing = false;
    if (restore && this.previousFocus?.isConnected) this.previousFocus.focus();
    this.previousFocus = null;
    if (wasOpen) this.options.onClose?.();
  }

  dispose(): void { if (this.destroyed) return; this.close(); this.tabs.clear(); this.requests.clear(); this.activeKey = null; this.destroyed = true; }
  destroy(): void { this.dispose(); }
}
