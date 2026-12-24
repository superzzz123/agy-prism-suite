import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const clientSource = read('src/cdp-layer/injected-client.ts');
const menuSource = read('src/cdp-layer/context-menus.ts');
let importId = 0;
async function importTs(path, plugins = []) {
  const result = await build({ entryPoints: [join(ROOT, path)], bundle: true, write: false, format: 'esm', platform: 'node', target: 'node22', plugins });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}#${++importId}`);
}
const menus = await importTs('src/cdp-layer/context-menus.ts');
const pathHover = await importTs('src/cdp-layer/path-hover-preview.ts');
const fx = await importTs('src/cdp-layer/prism-fx.ts');
const execState = await importTs('src/cdp-layer/execution-state.ts');
const { DomTurboController } = await importTs('src/cdp-layer/dom-turbo.ts');
const themes = await importTs('src/shared/themes.ts');
const cdpI18n = await importTs('src/i18n/cdp-i18n.ts');
const { DEFAULT_SETTINGS } = await importTs('src/shared/settings.ts');

// 最小语义 DOM 只实现本专项使用的平台能力，不依赖浏览器布局、定时等待或第三方 DOM 库。
class Surface {
  listeners = new Map();
  listenerOptions = new Map();
  addEventListener(type, fn, options) { const list = this.listeners.get(type) || []; list.push(fn); this.listeners.set(type, list); this.listenerOptions.set(fn, options); }
  removeEventListener(type, fn) { this.listeners.set(type, (this.listeners.get(type) || []).filter((item) => item !== fn)); this.listenerOptions.delete(fn); }
  dispatchEvent(event) {
    if (!event.target) Object.defineProperty(event, 'target', { value: this, configurable: true });
    for (const fn of [...(this.listeners.get(event.type) || [])]) { fn(event); if (event.stopped) break; }
    return !event.defaultPrevented;
  }
}
class TextNode { nodeType = 3; constructor(text) { this.textContent = text; } cloneNode() { return new TextNode(this.textContent); } }
class ElementNode extends Surface {
  nodeType = 1; childNodes = []; parentElement = null; attributes = new Map(); style = {}; dataset = {}; isConnected = true;
  scrollHeight = 0; clientHeight = 0; disabled = false; readOnly = false; open = true; _value = ''; _text = ''; className = ''; id = '';
  constructor(tag = 'div', attrs = {}, ...children) {
    super(); this.tagName = tag.toUpperCase(); this.ownerDocument = globalThis.document;
    for (const [key, value] of Object.entries(attrs)) this.setAttribute(key, value);
    const classes = new Set(this.className.split(' ').filter(Boolean));
    this.classList = { contains: (v) => classes.has(v), add: (...values) => values.forEach((v) => classes.add(v)), remove: (...values) => values.forEach((v) => classes.delete(v)),
      toggle: (v, force) => { const next = force ?? !classes.has(v); if (next) classes.add(v); else classes.delete(v); return next; } };
    this.append(...children);
  }
  get children() { return this.childNodes.filter((node) => node.nodeType === 1); }
  get textContent() { return this.childNodes.length ? this.childNodes.map((n) => n.textContent).join('') : this._text; }
  set textContent(value) { this.childNodes = []; this._text = value; }
  get innerText() { return this.textContent; }
  set innerText(value) { this.textContent = value; }
  get value() { return this._value; }
  set value(value) { this._value = value; }
  get innerHTML() { return this._html || ''; }
  set innerHTML(value) {
    this._html = value; this.childNodes = [];
    // 样式节点保留独立身份，便于验证热同步没有重建菜单及输入框。
    for (const match of value.matchAll(/<style>([\s\S]*?)<\/style>/g)) this.append(new ElementNode('style', {}, match[1]));
    // 弹窗测试只需要原生输入框和操作按钮，无需模拟 HTML 布局引擎。
    for (const match of value.matchAll(/<(input|button|div|section)\b([^>]*)>/g)) {
      const attrs = {};
      for (const attr of match[2].matchAll(/([\w-]+)(?:="([^"]*)")?/g)) attrs[attr[1]] = attr[2] || '';
      if (!attrs.class && !Object.keys(attrs).some((key) => key.startsWith('data-'))) continue;
      const node = new ElementNode(match[1], attrs); node.value = attrs.value || ''; this.append(node);
    }
  }
  setAttribute(key, value) {
    this.attributes.set(key, String(value));
    if (key === 'class') this.className = String(value);
    if (key === 'id') this.id = String(value);
    if (key.startsWith('data-')) this.dataset[key.slice(5).replace(/-([a-z])/g, (_, char) => char.toUpperCase())] = String(value);
  }
  getAttribute(key) { return key === 'id' ? this.id || null : this.attributes.get(key) ?? null; }
  hasAttribute(key) { return this.getAttribute(key) !== null; }
  removeAttribute(key) { this.attributes.delete(key); }
  append(...nodes) { for (const value of nodes) { const node = typeof value === 'string' ? new TextNode(value) : value; node.parentElement = this; this.childNodes.push(node); } }
  appendChild(node) { this.append(node); return node; }
  insertAdjacentElement(position, node) {
    if (!this.parentElement) return null;
    const list = this.parentElement.childNodes;
    const idx = list.indexOf(this);
    if (idx < 0) return null;
    node.parentElement = this.parentElement;
    if (position === 'afterend') list.splice(idx + 1, 0, node);
    else if (position === 'beforebegin') list.splice(idx, 0, node);
    else this.parentElement.append(node);
    return node;
  }
  remove() { if (this.parentElement) this.parentElement.childNodes = this.parentElement.childNodes.filter((n) => n !== this); this.isConnected = false; }
  contains(node) { return node === this || this.children.some((child) => child.contains(node)); }
  matches(selector) {
    return selector.split(',').some((raw) => {
      const part = raw.trim();
      const parts = part.match(/(?:\[[^\]]*\]|[^\s])+/g) || [];
      if (parts.length > 1) {
        if (!this.matches(parts.pop())) return false;
        let ancestor = this.parentElement;
        while (parts.length) { ancestor = ancestor?.closest(parts.pop()); if (!ancestor) return false; ancestor = ancestor.parentElement; }
        return true;
      }
      const plain = part.replace(/\[[^\]]*\]/g, '');
      if (!part || /[:> ]/.test(plain)) return false;
      const tag = part.match(/^[a-z][\w-]*/i)?.[0]; if (tag && this.tagName !== tag.toUpperCase()) return false;
      const id = plain.match(/#([\w-]+)/)?.[1]; if (id && id !== this.id) return false;
      for (const cls of plain.matchAll(/\.([\w-]+)/g)) if (!this.classList.contains(cls[1])) return false;
      for (const attr of part.matchAll(/\[([\w-]+)(?:([*^]?=)"([^"]*)")?\]/g)) {
        const actual = this.getAttribute(attr[1]);
        if (actual === null) return false;
        if (attr[2] === '=' && actual !== attr[3]) return false;
        if (attr[2] === '^=' && !actual.startsWith(attr[3])) return false;
        if (attr[2] === '*=' && !actual.includes(attr[3])) return false;
      }
      return true;
    });
  }
  closest(selector) { for (let node = this; node; node = node.parentElement) if (node.matches(selector)) return node; return null; }
  querySelectorAll(selector) { const out = []; for (const child of this.children) { if (child.matches(selector)) out.push(child); out.push(...child.querySelectorAll(selector)); } return out; }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  cloneNode() { const el = new ElementNode(this.tagName, Object.fromEntries(this.attributes)); el._text = this._text; el.append(...this.childNodes.map((n) => n.cloneNode(true))); return el; }
  compareDocumentPosition(other) { return this.order < other.order ? 4 : 2; }
  scrollIntoView(options) { this.scrolled = options; }
  scrollTo(options) { this.scrolled = options; }
  getBoundingClientRect() { return { left: 10, top: 10, right: 310, bottom: 60, width: 300, height: 50 }; }
  attachShadow() { this.shadowRoot = new ElementNode('shadow'); this.shadowRoot.host = this; return this.shadowRoot; }
  focus() { this.ownerDocument.activeElement = this; } select() {} click() { this.clicked = (this.clicked || 0) + 1; this.onClick?.(); }
}
function event(type, target, extra = {}) {
  return { type, target, button: 0, clientX: 0, clientY: 0, defaultPrevented: false, composedPath: () => [target], preventDefault() { this.defaultPrevented = true; },
    stopPropagation() { this.propagationStopped = true; }, stopImmediatePropagation() { this.stopped = true; }, ...extra };
}
function installEnvironment(t, complete = false) {
  const cleanups = [];
  const keys = ['window', 'document', 'navigator', 'location', 'HTMLElement', 'Element', 'Node', 'MutationObserver', 'ResizeObserver', 'InputEvent', 'PopStateEvent', 'getComputedStyle'];
  const old = new Map(keys.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  t.after(() => {
    for (const cleanup of cleanups) cleanup();
    globalThis.window?.__agyPrismLayer2Cleanup?.();
    for (const [key, descriptor] of old) if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
  });
  const timers = new Map(); let timerId = 0; const copied = []; const created = []; const observers = []; const historyCalls = []; const popstates = [];
  const doc = new Surface(); doc.body = new ElementNode('body'); doc.head = new ElementNode('head'); doc.documentElement = new ElementNode('html');
  doc.title = '测试会话'; doc.hidden = false; doc.visibilityState = 'visible'; doc.hasFocus = () => true; doc.scrollingElement = null;
  doc.createElement = (tag) => { const el = new ElementNode(tag); el.ownerDocument = doc; created.push(el); return el; };
  doc.querySelectorAll = (selector) => [...doc.head.querySelectorAll(selector), ...doc.body.querySelectorAll(selector)];
  doc.querySelector = (selector) => doc.querySelectorAll(selector)[0] || null;
  doc.getElementById = (id) => doc.querySelector(`#${id}`);
  if (!complete) doc.body = {};
  const win = new Surface(); win.location = new URL('https://host.test/c/conversation-a'); win.innerWidth = 1200; win.innerHeight = 900;
  doc.defaultView = win;
  win.history = { pushState(...args) { historyCalls.push(args); win.location.pathname = new URL(args[2], win.location.href).pathname; } };
  win.addEventListener('popstate', (ev) => popstates.push(ev));
  let selection = '';
  win.getSelection = () => ({ toString: () => selection });
  win.getComputedStyle = () => ({ overflowY: 'visible', colorScheme: 'light', backgroundColor: 'rgb(255,255,255)' });
  const media = [];
  win.matchMedia = (mediaText) => { const query = Object.assign(new Surface(), { matches: false, media: mediaText }); media.push(query); return query; };
  win.setTimeout = (fn, ms) => { const id = ++timerId; timers.set(id, { fn, ms }); return id; };
  win.clearTimeout = (id) => timers.delete(id);
  win.setInterval = (fn, ms) => { const id = ++timerId; timers.set(id, { fn, ms, interval: true }); return id; };
  win.clearInterval = win.clearTimeout;
  win.localStorage = { getItem: () => null, setItem() {} };
  const observer = class { constructor(callback) { this.callback = callback; observers.push(this); } observe(target, options) { this.target = target; this.options = options; } disconnect() { this.disconnected = true; } };
  Object.assign(globalThis, { window: win, document: doc, location: win.location, HTMLElement: ElementNode, Element: ElementNode,
    Node: Object.assign(ElementNode, { ELEMENT_NODE: 1 }), MutationObserver: observer, ResizeObserver: observer,
    InputEvent: class extends Event { constructor(type, opts) { super(type, opts); } }, getComputedStyle: win.getComputedStyle });
  globalThis.PopStateEvent = class extends Event {};
  Object.defineProperty(globalThis, 'navigator', { value: { platform: 'MacIntel', clipboard: { writeText: async (text) => { copied.push(text); } } }, configurable: true });
  return { win, doc, timers, copied, media, created, observers, historyCalls, popstates, cleanups, select: (text) => { selection = text; }, flush(ms = 0) {
    for (const [id, timer] of [...timers]) if (timer.ms === ms) { if (!timer.interval) timers.delete(id); timer.fn(); }
  } };
}
function menuHarness(t, options = {}, complete = false) {
  const env = installEnvironment(t, complete); const calls = [];
  const callback = (name) => (...args) => { calls.push({ name, args }); return true; };
  const cb = { isDark: () => false, installedApps: [], onShowToast: callback('toast'), onFillComposer: callback('fill'), onTriggerCompact: callback('compact'),
    onSessionAction: callback('session'), onAutoTitleAction: callback('title'), onFileAction: callback('file'),
    onMoveToFolder: callback('move'), onCreateFolderAndMove: callback('createFolder'), onToggleTag: callback('tag'), onCreateTagAndApply: callback('createTag'),
    onCopyHandoff: callback('handoff'), onQuoteSessionSummary: callback('summary'), onExportSessionMarkdown: callback('export'),
    onQuickLookFile: callback('preview'), onAddAntigravityIgnore: callback('ignore'), onQuoteFilePathOnly: callback('path'),
    onAddQuoteChip: callback('chip'), onNewConversationWithPrompt: callback('new'),
    onNewSession: callback('newSession'), onCreateFolder: callback('createFolder'),
    onQuickLookCodeBlock: callback('code'), ...options };
  const menu = Object.create(menus.PrismContextMenuController.prototype); menu.cb = cb;
  return { ...env, menu, calls, payload: (name) => calls.filter((call) => call.name === name).at(-1)?.args[0] };
}
const item = (entries, label) => { const found = entries.find((entry) => entry.label === label); assert.ok(found, `缺少菜单：${label}`); return found; };
const labels = (entries) => entries.filter((entry) => entry.label).map((entry) => entry.label);

// 事件回归使用真实控制器构造与销毁，验证全局监听器和临时定时器的生命周期。
function liveMenuHarness(t, options = {}) {
  const h = menuHarness(t, options, true);
  h.menu = new menus.PrismContextMenuController(h.menu.cb);
  h.cleanups.push(() => h.menu.destroy());
  return h;
}

function clickRenderedMenu(menu, label) {
  const root = menu.openMenuHost.shadowRoot;
  const row = renderedRows(root.innerHTML).find(([, , content]) => content.includes(`<span class="lbl">${label}</span>`));
  assert.ok(row, `缺少渲染菜单：${label}`);
  const index = row[1].match(/data-idx="(\d+)"/)[1];
  root.querySelector('.menu').dispatchEvent(event('click', root.querySelector(`button[data-idx="${index}"]`)));
}

function confirmMenuInput(menu, value) {
  const root = menu.openRenameHost.shadowRoot;
  root.querySelector('.rename-input').value = value;
  root.querySelector('.save').dispatchEvent(event('click'));
}

function cssRule(css, selector) {
  const match = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .find((rule) => rule[1].trim() === selector || rule[1].split(',').some((part) => part.trim() === selector));
  assert.ok(match, `缺少样式：${selector}`); return match[2];
}
const renderedRows = (html) => [...html.matchAll(/<button\b([^>]*\bclass="[^"]*\bitem\b[^"]*"[^>]*)>([\s\S]*?)<\/button>/g)];
function openRenderedSubmenu(menu, index) {
  const root = menu.openMenuHost.shadowRoot;
  const button = root.querySelector(`button[data-idx="${index}"]`);
  assert.ok(button); root.querySelector('.menu').dispatchEvent(event('click', button));
  const submenu = root.children.find((node) => node.className === 'submenu');
  assert.ok(submenu); return submenu;
}

test('#81 菜单色板：二十四套主题及全部强调色复用真实实底，悬停、危险项和输入框语义一致', () => {
  assert.equal(themes.PRISM_THEME_IDS.length, 24);
  for (const theme of themes.PRISM_THEME_IDS) for (const dark of [true, false]) for (const accent of [undefined, 'prism', 'iris', 'amber', 'cobalt', 'model']) {
    const pal = fx.resolveLayer2SurfacePalette(theme, dark, accent);
    const css = menus.buildMenuCss(theme, dark, accent);
    const panel = cssRule(css, '.menu, .submenu');
    for (const declaration of [`background: ${pal.panelBg};`, `border: 1px solid ${pal.borderStrong};`, `color: ${pal.text};`,
      `box-shadow: ${pal.shadow}, inset 0 1px 0 ${pal.isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.72)'};`]) {
      assert.ok(panel.includes(declaration), `${theme}/${dark}/${accent}: ${declaration}`);
    }
    assert.match(pal.panelBg, /^#[\da-f]{6}$/i);
    assert.doesNotMatch(css, /rgba\(22,\s*25,\s*34/);
    assert.ok(cssRule(css, 'button.item.is-sub-open').includes(`background: ${pal.accentSoft};`));
    assert.ok(cssRule(css, 'button.item.is-sub-open .ico').includes(`color: ${pal.accent};`));
    assert.ok(cssRule(css, 'button.item.is-danger .ico').includes(`color: ${pal.danger};`));
    assert.ok(cssRule(css, 'button.item.is-danger:hover').includes(`background: color-mix(in srgb, ${pal.danger} 14%, transparent);`));
    assert.ok(cssRule(css, 'hr').includes(`border-top: 1px solid ${pal.border};`));
    const rename = cssRule(css, '.rename-box');
    for (const declaration of [`background: ${pal.panelBg};`, `border: 1px solid ${pal.borderStrong};`, `box-shadow: ${pal.shadow};`, `color: ${pal.text};`]) assert.ok(rename.includes(declaration));
    const input = cssRule(css, '.rename-input');
    for (const declaration of [`background: ${pal.surfaceRaised};`, `border: 1px solid ${pal.border};`, `color: ${pal.text};`]) assert.ok(input.includes(declaration));
    assert.ok(cssRule(css, '.rename-input:focus').includes(`border-color: ${pal.accent};`));
    const primary = cssRule(css, '.rename-btn.primary');
    for (const declaration of [`background: ${pal.accent};`, `border-color: ${pal.accent};`, `color: ${pal.accentFg};`, 'font-weight: 600;']) assert.ok(primary.includes(declaration));
    assert.ok(cssRule(css, '.check-ico').includes(`color: ${pal.accent};`));
    assert.ok(cssRule(css, ':host').includes(`--prism-accent: ${pal.accent};`));
    assert.ok(cssRule(css, ':host').includes(`--prism-muted: ${pal.muted};`));
  }
  const css = menus.buildMenuCss('aurora', true, 'iris');
  for (const rule of [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter((match) => match[1].split(',').some((selector) => selector.trim() === '.submenu'))) {
    for (const width of rule[2].matchAll(/(min|max)-width:\s*(\d+)px/g)) assert.equal(Number(width[2]), width[1] === 'min' ? 216 : 276);
  }
  for (const [selector, size] of [['.ico', 14], ['.dot', 7], ['.check-ico', 13], ['.chev', 12]]) {
    const rule = cssRule(css, selector); assert.ok(rule.includes(`width: ${size}px;`)); assert.ok(rule.includes(`height: ${size}px;`));
    assert.ok(rule.includes('flex-shrink: 0;'));
  }
  const row = cssRule(css, 'button.item');
  for (const declaration of ['min-height: 30px;', 'padding: 5px 10px;', 'border-radius: 6px;', 'gap: 8px;', 'padding-left: calc(10px + var(--depth, 0) * 12px);']) assert.ok(row.includes(declaration));
});

test('#81 三区主菜单：每项语义图标为 14px 单色线框，子菜单使用 12px 箭头且无表情符号', (t) => {
  const h = menuHarness(t, { onSummarizeThought() {}, onExportMarkdownUpTo() {}, installedApps: [{ id: 'code', label: 'Code', kind: 'editor' }] }, true);
  const sidebar = h.menu.buildSidebarMenu({ conversationId: 'c', title: '会话', kebabBtn: new ElementNode('button') }, 10, 10);
  assert.equal(sidebar.filter((entry) => !entry.divider).length, 13);
  const file = h.menu.buildFileMenu({ rawUri: 'file:///work/a.ts', filePath: '/work/a.ts', fileName: 'a.ts' });
  const code = h.menu.buildContentMenu(new ElementNode('pre', {}, new ElementNode('code', { class: 'language-ts' }, 'const n = 1;')));
  const message = new ElementNode('article', { 'data-testid': 'agent-response' }, '用于检查消息菜单的长文本。'.repeat(8));
  h.doc.body.append(message); const content = h.menu.buildContentMenu(message);
  h.select('用于检查选区菜单的长文本。'.repeat(8)); const selection = h.menu.buildContentMenu(message);
  for (const entries of [sidebar, file, code, selection, content]) {
    h.menu.renderMenu(entries, 10, 20);
    const html = h.menu.openMenuHost.shadowRoot.innerHTML;
    const rows = renderedRows(html); const actionable = entries.filter((entry) => !entry.divider);
    assert.equal(rows.length, actionable.length);
    rows.forEach((row, index) => {
      assert.ok(actionable[index].icon, actionable[index].label);
      assert.match(row[2], /<span class="ico" aria-hidden="true"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1\.6" stroke-linecap="round" stroke-linejoin="round"><path d="[^"]+"\/><\/svg><\/span>/);
      if (actionable[index].submenu) assert.match(row[2], /<svg class="chev-svg" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1\.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3\.5L10\.5 8L6 12\.5"\/><\/svg>/);
      else assert.doesNotMatch(row[2], /chev-svg/);
      assert.doesNotMatch(row[2], /undefined|\p{Extended_Pictographic}/u);
    });
    assert.doesNotMatch(html, /<span class="chev">›/);
  }
  for (const [entries, label, icon] of [[sidebar, '移动到分区', 'folder'], [sidebar, '标签管理', 'tag'], [sidebar, '归档对话', 'archive'],
    [file, '快速预览', 'preview'], [file, '查看 Git Diff', 'diff'], [file, '加入 .antigravityignore', 'ignore'], [code, '仅复制纯代码', 'code'],
    [selection, '加入可视化引用芯片', 'quote'], [content, '滚动到最新消息', 'bottom']]) assert.equal(item(entries, label).icon, icon);
  assert.doesNotMatch(menuSource, /\p{Extended_Pictographic}/u); h.menu.closeAll();
});

test('#81 分区与标签：过滤注入颜色，保留路径、圆点、深度上限、勾选及兼容提示', (t) => {
  const colors = ['#abc', '#abcd', '#aabbcc', '#aabbccdd', 'rgb(12, 34, 56)', 'rgba(12, 34, 56, .5)', 'rgb(12 34 56 / 50%)',
    'hsl(120, 40%, 60%)', 'hsla(120deg 40% 60% / .5)', 'var(--folder-color)'];
  const attacks = ['#fff;position:fixed', 'rgb(1,2,3);background:url(https://invalid.test)', 'var(--x);display:none',
    'var(--x, url(https://invalid.test))', 'hsl(1,2%,3%)" onmouseover="bad', '</span><script>bad</script>', '#12', 'red', 'url(x)'];
  const ctx = { projectKey: 'p', session: { folderId: 'f0', tags: ['tag'] }, folders: [
    ...[...colors, ...attacks].map((color, i) => ({ id: `f${i}`, projectKey: 'p', path: `研发 / 联调 / 分区${i}`, color })),
    { id: 'deep', projectKey: 'p', path: '深层', depth: 10.9 }, { id: 'negative', projectKey: 'p', path: '负值', depth: -1 },
    { id: 'fraction', projectKey: 'p', path: '小数', depth: 2.9 }
  ], tags: [{ id: 'tag', name: '已选', color: '#aabbcc' }, { id: 'bad', name: '非法色', color: attacks[0] }] };
  const h = menuHarness(t, { themeMode: 'aurora', accentPreset: 'iris', getSessionTaxonomyContext: () => ctx }, true);
  const info = { conversationId: 'c', title: '会话', kebabBtn: null };
  const entries = h.menu.buildSidebarMenu(info, 10, 10); const folders = entries[0].submenu;
  assert.equal(folders[0].label, ctx.folders[0].path); assert.equal(folders[0].hint, '✓'); assert.equal(folders[0].checked, true);
  h.menu.renderMenu(entries, 10, 10); let submenu = openRenderedSubmenu(h.menu, 0); const rows = renderedRows(submenu.innerHTML);
  for (let i = 0; i < colors.length + attacks.length; i++) {
    assert.equal(folders[i].dotColor, colors[i] ?? 'var(--prism-accent)');
    assert.equal(folders[i].depth, 2); assert.match(rows[i][1], /style="--depth:2"/);
    assert.ok(rows[i][2].includes(`class="dot" aria-hidden="true" style="background:${colors[i] ?? 'var(--prism-accent)'}"`));
  }
  for (const attack of attacks) assert.ok(!submenu.innerHTML.includes(`background:${attack}`));
  assert.match(rows[0][1], /data-checked="1"/); assert.match(rows[0][2], /class="check-ico".*width="13" height="13"/);
  assert.doesNotMatch(rows[0][2], /class="hint"|✓/); assert.doesNotMatch(rows[1][1], /data-checked/);
  assert.match(rows[colors.length + attacks.length][1], /--depth:6/);
  assert.doesNotMatch(rows[colors.length + attacks.length + 1][1], /--depth:/);
  assert.match(rows[colors.length + attacks.length + 2][1], /--depth:2/);
  assert.equal(item(folders, '未分组').dotColor, 'var(--prism-muted)'); assert.equal(item(folders, '未分组').depth, 0);
  assert.equal(item(folders, '新建分区…').icon, 'plus');
  submenu = openRenderedSubmenu(h.menu, 1); const tags = renderedRows(submenu.innerHTML);
  assert.match(tags[0][1], /data-checked="1"/); assert.match(tags[0][2], /background:#aabbcc/); assert.match(tags[0][2], /class="check-ico"/);
  assert.match(tags[1][2], /background:var\(--prism-accent\)/); assert.match(tags[2][2], /class="ico"/);
  ctx.session = {}; const ungrouped = item(h.menu.buildSidebarMenu(info, 10, 10)[0].submenu, '未分组');
  assert.equal(ungrouped.checked, true); assert.equal(ungrouped.hint, '✓');
  h.menu.renderMenu([ungrouped, { label: '旧版勾选', hint: '✓', icon: 'copy' }, { label: '快捷提示', hint: '⌘C', icon: 'copy' }], 10, 10);
  const checkedRows = renderedRows(h.menu.openMenuHost.shadowRoot.innerHTML);
  for (const row of checkedRows.slice(0, 2)) { assert.match(row[1], /data-checked="1"/); assert.match(row[2], /class="check-ico"/); }
  assert.match(checkedRows[2][2], /class="hint">⌘C/); h.menu.closeAll();
});

test('#81 菜单热切换：主题回调与覆写生效，已开子菜单、输入值及焦点原位保留', (t) => {
  let theme = 'aurora'; let accent = 'iris';
  const h = menuHarness(t, { themeMode: () => theme, accentPreset: () => accent }, true);
  h.menu.openInlineRenameDialog('c', '原标题', 10, 10); h.flush(20);
  const renameHost = h.menu.openRenameHost; const input = renameHost.shadowRoot.querySelector('.rename-input');
  input.value = '尚未保存的名称'; const renameStyle = renameHost.shadowRoot.querySelector('style');
  const entries = h.menu.buildSidebarMenu({ conversationId: 'c', title: '原标题', kebabBtn: null }, 10, 10);
  h.menu.renderMenu(entries, 10, 10); const host = h.menu.openMenuHost; const root = host.shadowRoot;
  const style = root.querySelector('style'); const submenu = openRenderedSubmenu(h.menu, 0);
  assert.equal(style.textContent, menus.buildMenuCss('aurora', false, 'iris'));
  for (const opts of [{ themeMode: 'crystal', isDark: false, accentPreset: 'cobalt' }, { themeMode: 'obsidian', isDark: true, accentPreset: 'amber' }]) {
    h.menu.updateTheme(opts);
    const css = menus.buildMenuCss(opts.themeMode, opts.isDark, opts.accentPreset);
    assert.equal(style.textContent, css); assert.equal(renameStyle.textContent, css);
    assert.equal(h.menu.openMenuHost, host); assert.equal(root.querySelector('style'), style);
    assert.equal(h.menu.openRenameHost, renameHost); assert.equal(renameHost.shadowRoot.querySelector('.rename-input'), input);
    assert.equal(input.value, '尚未保存的名称'); assert.equal(h.doc.activeElement, input); assert.ok(root.children.includes(submenu));
  }
  h.menu.updateTheme({ accentPreset: undefined }); assert.equal(style.textContent, menus.buildMenuCss('obsidian', true));
  h.menu.closeAll(); h.menu.renderMenu(entries, 10, 10);
  assert.equal(h.menu.openMenuHost.shadowRoot.querySelector('style').textContent, menus.buildMenuCss('obsidian', true));
  h.menu.closeAll();
  delete h.menu.themeOverrides; theme = 'paper'; accent = 'cobalt'; h.menu.renderMenu(entries, 10, 10);
  assert.equal(h.menu.openMenuHost.shadowRoot.querySelector('style').textContent, menus.buildMenuCss('paper', false, 'cobalt')); h.menu.closeAll();
});

test('对话列表：项目多级分区、勾选切换、新建弹窗、置顶星标及交接导出深链', (t) => {
  const context = { projectKey: 'p', session: { conversationId: 'conv-a', pinned: true, starred: true, folderId: 'leaf', tags: ['t1'] },
    folders: [{ id: 'leaf', projectKey: 'p', path: '研发 / 联调' }, { id: 'other', projectKey: 'q', path: '其他项目' }],
    tags: [{ id: 't1', name: '进行中' }, { id: 't2', name: '已审查' }] };
  const h = menuHarness(t, { getSessionTaxonomyContext: () => context }, true);
  const info = { conversationId: 'conv-a', title: '菜单接线', kebabBtn: new ElementNode('button') };
  let entries = h.menu.buildSidebarMenu(info, 10, 20);
  assert.deepEqual(labels(entries), ['移动到分区', '标签管理', '取消置顶', '取消星标', '创建分支对话（Fork）', '复制交接包（Smart Handoff）', '引用此对话摘要到当前输入框',
    '导出完整 Markdown', '复制深链', '重命名…', '更多标题与复制', '归档对话', '更多原生选项…']);
  const folders = item(entries, '移动到分区').submenu;
  assert.deepEqual(labels(folders), ['研发 / 联调', '未分组', '新建分区…']); assert.equal(folders[0].hint, '✓');
  folders[0].run(); assert.deepEqual(h.payload('move'), { conversationId: 'conv-a', projectKey: 'p', folderId: 'leaf' });
  item(folders, '未分组').run(); assert.equal(h.payload('move').folderId, null);
  const tags = item(entries, '标签管理').submenu;
  assert.equal(tags[0].hint, '✓'); tags[0].run(); assert.deepEqual(h.payload('tag'), { conversationId: 'conv-a', tagId: 't1', nextTags: [] });
  tags[1].run(); assert.deepEqual(h.payload('tag').nextTags, ['t1', 't2']); assert.deepEqual(context.session.tags, ['t1']);
  for (const [sub, label, call] of [[folders, '新建分区…', 'createFolder'], [tags, '新建标签…', 'createTag']]) {
    item(sub, label).run(); const input = h.menu.openRenameHost.shadowRoot.querySelector('.rename-input'); input.value = '新名称';
    input.dispatchEvent(event('keydown', input, { key: 'Enter', isComposing: true })); assert.equal(h.payload(call), undefined);
    input.dispatchEvent(event('keydown', input, { key: 'Enter', keyCode: 229 })); assert.equal(h.payload(call), undefined);
    input.dispatchEvent(event('keydown', input, { key: 'Enter', keyCode: 13 })); assert.equal(h.payload(call).name, '新名称');
  }
  item(entries, '取消置顶').run(); assert.deepEqual(h.payload('session'), { conversationId: 'conv-a', pinned: false });
  item(entries, '取消星标').run(); assert.deepEqual(h.payload('session'), { conversationId: 'conv-a', starred: false });
  for (const [label, call] of [['复制交接包（Smart Handoff）', 'handoff'], ['引用此对话摘要到当前输入框', 'summary'], ['导出完整 Markdown', 'export']]) {
    item(entries, label).run(); assert.deepEqual(h.payload(call), { conversationId: 'conv-a', title: '菜单接线' });
  }
  item(entries, '复制深链').run(); assert.equal(h.copied.at(-1), 'antigravity://conversation/conv-a');
  assert.deepEqual(labels(item(entries, '更多标题与复制').submenu), ['AI 智能起名', '切换自动标题锁', '复制标题', '复制会话 ID']);
  item(entries, '更多原生选项…').run(); assert.equal(info.kebabBtn.clicked, 1);
  assert.equal(item(entries, '归档对话').danger, true);
  context.session = { conversationId: 'conv-a' }; entries = h.menu.buildSidebarMenu(info, 0, 0);
  assert.equal(item(item(entries, '移动到分区').submenu, '未分组').hint, '✓');
  item(entries, '置顶对话').run(); assert.equal(h.payload('session').pinned, true);
  item(entries, '星标收藏').run(); assert.equal(h.payload('session').starred, true);
});

test('文件菜单：快览首位、Diff、忽略、轻量路径与原生打开方式完整保留', (t) => {
  const h = menuHarness(t, { installedApps: [{ id: 'code', label: 'Code', kind: 'editor' }, { id: 'term', label: 'Terminal', kind: 'terminal' }] });
  const ft = { rawUri: 'file:///work/a.ts#L7', filePath: '/work/a.ts', fileName: 'a.ts', line: 7 };
  const entries = h.menu.buildFileMenu(ft); assert.equal(entries[0].label, '快速预览'); entries[0].run();
  assert.deepEqual(h.payload('preview'), { filePath: ft.rawUri, line: 7, mode: 'source' });
  item(entries, '查看 Git Diff').run(); assert.equal(h.payload('preview').mode, 'diff');
  item(entries, '加入 .antigravityignore').run(); assert.deepEqual(h.payload('ignore'), { filePath: ft.filePath });
  item(entries, '仅引用路径（@path，省 Token）').run(); assert.deepEqual(h.payload('path'), { filePath: ft.filePath, fileName: 'a.ts', line: 7 });
  delete h.menu.cb.onQuoteFilePathOnly; item(entries, '仅引用路径（@path，省 Token）').run(); assert.equal(h.payload('fill'), '@/work/a.ts#L7 ');
  assert.deepEqual(labels(item(entries, '打开方式').submenu), ['Code', '默认应用', '在 Finder 中显示', '在 Terminal 中打开']);
  for (const label of ['引用到输入框', '用默认应用打开', '在 Finder 中显示', '复制文件', '复制路径', '复制文件名']) item(entries, label).run();
  assert.equal(h.copied.at(-1), 'a.ts');
});

test('选区：摘要顺序、引用芯片无 DOM 回退与新建会话', (t) => {
  const h = menuHarness(t, { onSummarizeThought() {} }); const target = new ElementNode('span');
  h.select('选中文字'); let entries = h.menu.buildContentMenu(target); assert.equal(entries[0].label, '复制');
  for (const [label, call] of [['加入可视化引用芯片', 'chip'], ['以此问题新开会话', 'new']]) {
    item(entries, label).run(); assert.ok(h.payload(call));
  }
  assert.deepEqual(h.payload('chip'), { kind: 'selection', label: '回复片段', content: '选中文字' });
  assert.equal(h.payload('new'), '选中文字');
  delete h.menu.cb.onAddQuoteChip; item(entries, '加入可视化引用芯片').run(); assert.match(h.payload('fill'), /选中文字/);
  assert.equal(item(entries, '快捷斜杠命令').submenu.length, 3);
  h.select('选中内容'.repeat(6)); entries = h.menu.buildContentMenu(target); assert.equal(entries[0].label, '提炼选中要点');
  h.menu.cb.thoughtSummaryEnabled = () => false; assert.ok(!h.menu.buildContentMenu(target).some((entry) => entry.label?.startsWith('提炼')));
});

test('纯代码：删除行号控件和工具栏，连续数字前缀与普通数字/缩进边界', () => {
  const pre = new ElementNode('pre', {}, new ElementNode('div', { class: 'code-header' }, 'TypeScript'), new ElementNode('button', {}, '复制'),
    new ElementNode('code', { class: 'language-ts' }, new ElementNode('span', { class: 'line-number' }, '1'), 'const a = 1;\n',
      new ElementNode('span', { 'data-line-number': '2' }, '2'), '  return a;'));
  const before = pre.textContent;
  assert.equal(menus.extractPureCodeText(pre), 'const a = 1;\n  return a;'); assert.equal(pre.textContent, before);
  assert.equal(menus.extractPureCodeText({ innerText: '1 const a = 1;\n2   return a;' }), 'const a = 1;\n  return a;');
  for (const code of ['42', '1\n2\n3', '10 value\n30 other', '123 + value\nreturn 4;', '    const n = 42;']) assert.equal(menus.extractPureCodeText({ textContent: code }), code);
  const table = new ElementNode('pre', {}, new ElementNode('code', {}, new ElementNode('table', {},
    new ElementNode('tr', {}, new ElementNode('td', { class: 'hljs-ln-numbers' }, '1'), new ElementNode('td', {}, 'alpha')),
    new ElementNode('tr', {}, new ElementNode('td', { class: 'hljs-ln-numbers' }, '2'), new ElementNode('td', {}, 'beta')))));
  assert.equal(menus.extractPureCodeText(table), 'alpha\nbeta');
});

test('代码块：快览纯代码 payload、复制 toast 与 pre 原位折叠', (t) => {
  const h = menuHarness(t); const pre = new ElementNode('pre', {}, new ElementNode('code', { class: 'language-ts' }, '1 const n = 1;\n2 return n;'));
  let entries = h.menu.buildContentMenu(pre);
  item(entries, '在快览窗展开查看').run(); assert.deepEqual(h.payload('code'), { code: 'const n = 1;\nreturn n;', language: 'ts', title: 'snippet.ts' });
  item(entries, '仅复制纯代码').run(); assert.equal(h.copied.at(-1), 'const n = 1;\nreturn n;'); assert.equal(h.payload('toast'), '已复制纯代码');
  item(entries, '折叠代码块').run(); assert.equal(pre.classList.contains('agy-prism-code-folded'), true);
  entries = h.menu.buildContentMenu(pre); item(entries, '展开代码块').run(); assert.equal(pre.classList.contains('agy-prism-code-folded'), false);
});

test('纯净 Markdown：去控件噪声，保留标题、行内/围栏代码、列表、引用及空树回退', () => {
  const message = new ElementNode('article', {}, new ElementNode('h2', {}, '标题'), new ElementNode('p', {}, '执行 ', new ElementNode('code', {}, 'npm test')),
    new ElementNode('pre', {}, new ElementNode('code', { class: 'language-js' }, 'const x = `ok`;')),
    new ElementNode('ul', {}, new ElementNode('li', {}, '第一项'), new ElementNode('li', {}, '第二项')),
    new ElementNode('blockquote', {}, '引用内容'), ...['button', 'svg', 'style'].map((tag) => new ElementNode(tag, {}, '噪声')),
    new ElementNode('div', { 'data-agy-prism-fold-btn': '' }, '噪声'), new ElementNode('aside', { id: 'agy-prism-test' }, '噪声'));
  const md = menus.extractCleanMessageMarkdown(message);
  for (const text of ['## 标题', '`npm test`', '```js\nconst x = `ok`;\n```', '- 第一项\n- 第二项', '> 引用内容']) assert.ok(md.includes(text), text);
  assert.ok(!md.includes('噪声')); assert.ok(message.textContent.includes('噪声'));
  assert.equal(menus.extractCleanMessageMarkdown({ innerText: ' 回退正文 ' }), '回退正文');
});

test('消息区：限定轮次交接和导出、纯净复制、工具折叠、双向用户定位与空结果提示', (t) => {
  const h = menuHarness(t, { onExportMarkdownUpTo: (p) => h.calls.push({ name: 'upTo', args: [p] }) }, true);
  const previous = new ElementNode('article', { 'data-testid': 'user-message' }, '上一个问题'); previous.order = 1;
  const details = new ElementNode('details', {}, '工具内容');
  const message = new ElementNode('article', { 'data-testid': 'agent-response' }, '消息正文', details, new ElementNode('button', {}, '噪声')); message.order = 2;
  const next = new ElementNode('article', { 'data-testid': 'user-message' }, '下一个问题'); next.order = 3;
  h.doc.body.append(previous, message, next);
  let entries = h.menu.buildContentMenu(message);
  item(entries, '从此轮生成交接包').run(); assert.equal(h.payload('handoff').conversationId, 'conversation-a'); assert.equal(h.payload('handoff').upToTurn, 1);
  item(entries, '导出截至此处 Markdown').run(); assert.deepEqual(h.payload('upTo'), { upToTurn: 1 });
  item(entries, '复制本条纯净 Markdown').run(); assert.ok(!h.copied.at(-1).includes('噪声'));
  item(entries, '折叠本条工具卡片').run(); assert.equal(details.open, false); assert.equal(details.classList.contains('agy-prism-tool-folded'), true);
  entries = h.menu.buildContentMenu(message); item(entries, '展开本条工具卡片').run(); assert.equal(details.open, true);
  for (const label of ['跳到上一条用户提问', '跳到下一条用户提问']) item(entries, label).run();
  assert.deepEqual(previous.scrolled, { behavior: 'smooth', block: 'center' }); assert.deepEqual(next.scrolled, previous.scrolled);
  next.remove(); item(entries, '跳到下一条用户提问').run(); assert.equal(h.payload('toast'), '没有下一条用户提问');
  details.remove(); item(h.menu.buildContentMenu(message), '折叠本条工具卡片').run(); assert.equal(h.payload('toast'), '本条消息没有工具卡片');
});

const HOST_IDS = ['quick-preview', 'quick-switcher', 'edge-dock', 'drag-dropzone', 'selection-pill', 'quote-preview', 'composer-dock', 'scroll-jump'].map((id) => `agy-prism-l2-${id}`);
test('原生风门禁：菜单宽度/IME/子菜单契约、Shift 放行与所有新增浮层隔离', (t) => {
  assert.doesNotMatch(menuSource, /\p{Extended_Pictographic}/u);
  assert.match(menuSource, /min-width: 216px;\s*max-width: 276px;\s*width: auto;/);
  assert.match(menuSource, /border-radius: 10px/); assert.match(menuSource, /min-height: 30px/);
  assert.match(menuSource, /intent\.activate\(String\(idx\)\);\s*openSubmenu\(btn, entry\.submenu\)/);
  assert.match(menuSource, /e\.isComposing \|\| e\.keyCode === 229/);
  const h = menuHarness(t); let intercepted = false;
  h.menu.handleContextMenu({ shiftKey: true, get target() { throw new Error('Shift 不应读取目标'); }, preventDefault() { intercepted = true; } });
  assert.equal(intercepted, false);
  for (const id of HOST_IDS) h.menu.handleContextMenu(event('contextmenu', new ElementNode('div', { id })));
  const legacyBlock = clientSource.slice(clientSource.indexOf('const LEGACY_IDS'), clientSource.indexOf('function readPref'));
  for (const id of HOST_IDS) { assert.ok(menuSource.includes(`#${id}`)); assert.ok(legacyBlock.includes(`'${id}'`)); }
  assert.ok(legacyBlock.includes("'agy-prism-l2-sidebar-hover-card'"), '热升级必须保留旧悬浮卡 ID 清理');
});

const CONTROL_NAMES = ['DomTurboController', 'PathHoverPreviewController', 'QuickLookPreviewController', 'SidebarSwitcherController'];
const bridgePairs = [
  ['file_quicklook', 'file_quicklook_result'], ['session_taxonomy', 'session_taxonomy_result'], ['list_switcher_sessions', 'switcher_sessions_result'],
  ['ack_radar_session', 'ack_radar_session_result'],
  ['add_antigravity_ignore', 'add_antigravity_ignore_result'], ['quote_session_summary', 'quote_session_summary_result'],
  ['session_action', 'session_action_result'], ['create_conversation', 'create_conversation_result']
];
const previewPayload = (extra = {}) => ({ ok: true, rootDir: '/work', relPath: 'a.ts', fileName: 'a.ts', extension: '.ts', language: 'ts',
  mode: 'source', availableModes: ['source', 'diff'], sizeBytes: 10, mtimeMs: 10, startLine: 1, endLine: 1, totalLines: 1,
  truncated: false, redacted: false, content: 'const a = 1;', symbols: [], ...extra });
const taxonomyStore = (extra = {}) => ({ version: 1, updatedAtMs: 1, folders: [], tags: [], sessions: {}, autoRules: [], orderMap: {}, ...extra });
const microtasks = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

// 运行完整客户端入口，只替换独立模块与宿主平台适配器，保留实际接线代码和响应分派器。
async function clientHarness(t, config = {}, configKey = '__AGY_PRISM_L2_CONFIG__', beforeBoot = () => {}, realMenus = false) {
  const env = installEnvironment(t, true); const instances = new Map(); const requests = []; const toasts = [];
  const editor = new ElementNode('textarea'); const composer = new ElementNode('div', { class: 'surface-composer-card' });
  const send = new ElementNode('button', { 'data-testid': 'send-button' }); composer.append(editor, send); env.doc.body.append(composer);
  let composing = false;
  const mock = { instances, editor, composer, toasts, menus, pathHover, fx, execState, themes, cdpI18n,
    make(name, options) {
      if (realMenus && name === 'PrismContextMenuController') {
        const instance = new menus.PrismContextMenuController(options);
        instance.options = options; instances.set(name, instance); return instance;
      }
      const target = { name, options, disposed: false, open: false, updates: [], rendered: [], runStates: [],
        conversationResets: 0, onConversationChanged() { this.conversationResets++; },
        setProjectFoldersExpanded: undefined,
        attach(callbacks) { this.callbacks = callbacks; return () => {}; },
        updateOptions(value) { this.updates.push(value); this.options = { ...this.options, ...value }; },
        themeUpdates: [], updateTheme(value) { this.themeUpdates.push(value); },
        themeRefreshes: [], refreshTheme(value) { this.themeRefreshes.push(value); },
        appliedPacks: [], apply(pack) { this.appliedPacks.push(pack); },
        setData(data) { this.data = { ...this.data, ...data }; },
        syncAnchorCalls: [], syncAnchor(el) { this.syncAnchorCalls.push(el); },
        setTaskRunning(running) { this.runStates.push(running); },
        // 隐藏页面也会通知长按守卫，模拟其空闲时的真实返回契约。
        onInterrupt() { return { cancelHold: false }; },
        async openFile(req) { this.lastRequest = req; const payload = await options.onRequestPreview(req); if (payload) this.rendered.push(payload); },
        renderPayload(payload) { this.rendered.push(payload); }, isOpen() { return Boolean(this.open); }, isComposing() { return composing; },
        show(message) { toasts.push(message); }, dispose() { this.disposed = true; }, destroy() { this.disposed = true; }
      };
      const instance = new Proxy(target, { get: (obj, key) => key in obj ? obj[key] : () => {} }); instances.set(name, instance); return instance;
    }
  };
  globalThis.__phase12WiringMock = mock;
  t.after(() => { cdpI18n.setCdpLocale('zh-CN', null); delete globalThis.__phase12WiringMock; });
  const functions = {
    findMainComposerAndEditor: '() => ({editor:h.editor, composer:h.composer})',
    insertTextIntoLexicalEditor: 'async (editor, text) => { editor.value += text; return {ok:true}; }',
    triggerSafeCompact: 'async () => ({ok:true,message:"compact"})',
    isDarkPrismTheme: '(mode) => mode === "dark" || h.themes.isDarkPrismTheme(mode)',
    isLightPrismTheme: '(mode) => mode === "light" || h.themes.isLightPrismTheme(mode)',
    syncHostBodyThemeClass: 'h.fx.syncHostBodyThemeClass', resolveAccentPalette: 'h.fx.resolveAccentPalette',
    detectHostPluginThemeOverlay: 'h.fx.detectHostPluginThemeOverlay', resolveHostColorDarkness: 'h.fx.resolveHostColorDarkness',
    resolveLayer2SurfacePalette: 'h.fx.resolveLayer2SurfacePalette', resolveOpaquePopupBg: 'h.fx.resolveOpaquePopupBg',
    buildFullHostThemeCss: 'h.fx.buildFullHostThemeCss',
    extractCleanMessageMarkdown: '(node) => h.menus.extractCleanMessageMarkdown(node)',
    extractConversationUrlAtPoint: 'h.menus.extractConversationUrlAtPoint',
    formatUrlHostHint: 'h.menus.formatUrlHostHint', normalizeHttpUrl: 'h.menus.normalizeHttpUrl',
    matchQuickSwitcherShortcut: '(e) => e.key === "k" && e.metaKey && e.shiftKey && !e.isComposing && e.keyCode !== 229',
    resolveBarDensity: '() => "full"',
    detectHostComposerRunState: 'h.execState.detectHostComposerRunState',
    isRunningTaskPhase: 'h.execState.isRunningTaskPhase',
    resolveEffectiveExecutionState: 'h.execState.resolveEffectiveExecutionState',
    getLocalePack: '(code) => ({ code, builtin: true, exact: {}, patterns: [], pluginUi: {} })',
    registerLocalePack: '(pack) => { h.registeredPacks = h.registeredPacks || []; h.registeredPacks.push(pack); }',
    clearCustomLocalePacks: '() => { h.clearedCustomPacks = (h.clearedCustomPacks || 0) + 1; }',
    cdpT: 'h.cdpI18n.cdpT',
    getCdpLocale: 'h.cdpI18n.getCdpLocale',
    setCdpLocale: 'h.cdpI18n.setCdpLocale',
    resolvePluginUiLocale: 'h.cdpI18n.resolvePluginUiLocale'
  };
  const moduleContents = new Map();
  for (const match of clientSource.matchAll(/import\s+(?!type\b)\{([\s\S]*?)\}\s+from\s+'([^']+)'/g)) {
    // 共享纯函数模块（path-key / host-selectors / motion-springs）保持真实加载，确保路径归并、宿主锚点与主题过渡命中真实逻辑。
    if (match[2] === '../shared/path-key.js' || match[2] === './host-selectors.js' || match[2] === './motion-springs.js') continue;
    const entries = match[1].split(',').map((name) => name.trim()).filter((name) => name && !name.startsWith('type '));
    const exports = entries.map((name) => {
      if (/^[A-Z][a-z]/.test(name)) return `export class ${name} { constructor(options) { return h.make('${name}', options); } }`;
      if (name === 'CONTEXT_VIZ_SPECS') return `export const ${name} = [{id:'prism'}];`;
      if (name === 'SIDEBAR_TREE_HOST_ID') return `export const ${name} = 'agy-prism-l2-sidebar-tree';`;
      if (/^[A-Z_]+$/.test(name)) return `export const ${name} = '${name.endsWith('_CSS') ? '' : name.toLowerCase()}';`;
      return `export const ${name} = ${functions[name] || '() => ""'};`;
    });
    moduleContents.set(match[2], 'const h = globalThis.__phase12WiringMock;\n' + exports.join('\n'));
  }
  env.win[configKey] = { docGen: 'doc-new', themeMode: 'light', flags: { contextMenuBtw: true }, vialAnimation: false, ...config };
  env.win.__agyPrismLayer2Bridge = (json) => requests.push(JSON.parse(json));
  beforeBoot(env);
  const { normalizeComposerCompareText, findBrowserPaneOpener } = await importTs('src/cdp-layer/injected-client.ts', [{ name: '宿主适配器', setup(builder) {
    builder.onResolve({ filter: /^\./ }, (args) => moduleContents.has(args.path) ? { path: args.path, namespace: 'phase12-mock' } : undefined);
    builder.onLoad({ filter: /.*/, namespace: 'phase12-mock' }, (args) => ({ contents: moduleContents.get(args.path), loader: 'js' }));
  } }]);
  const respond = async (request, extra = {}, overrides = {}) => {
    const type = bridgePairs.find(([name]) => name === request.type)?.[1]; assert.ok(type, request.type);
    await env.win.__agyPrismLayer2RunAction({ type, docGen: 'doc-new', requestId: request.requestId, ...extra, ...overrides }); await microtasks();
  };
  return { ...env, instances, requests, toasts, editor, composer, send, respond, normalizeComposerCompareText, findBrowserPaneOpener, composing(value) { composing = value; },
    options: (name) => instances.get(name)?.options, callbacks: () => instances.get('PrismContextMenuController').options,
    lastRequest: (type) => { const result = requests.filter((request) => request.type === type).at(-1); assert.ok(result, `缺少请求 ${type}`); return result; },
    cleanup() { env.win.__agyPrismLayer2Cleanup?.(); }
  };
}

async function contenteditableHarness(t, config = {}) {
  const h = await clientHarness(t, config);
  h.editor.tagName = 'DIV'; h.editor.setAttribute('contenteditable', 'true');
  // 模拟 Chromium 空编辑器保留换行节点时，innerText 与 textContent 的真实差异。
  Object.defineProperty(h.editor, 'innerText', {
    get() { return this.childNodes.length ? this.childNodes.map((node) => node.tagName === 'BR' ? '\n' : node.textContent).join('') : this.textContent; },
    set(value) { this.textContent = value; }
  });
  h.doc.getSelection = () => ({ removeAllRanges() {}, addRange() {} });
  h.doc.createRange = () => ({ selectNodeContents() {}, collapse() {} });
  return h;
}

test('桥接契约：全部十对类型与 Sidecar 精确一致，超时和卸载清理且校验文档代际', () => {
  const sidecar = read('src/cdp-layer/sidecar.ts');
  for (const [request, response] of bridgePairs) {
    assert.ok(sidecar.includes(`case '${request}'`), request);
    assert.ok(sidecar.includes(`'${response}'`), response);
    assert.ok(clientSource.includes(`'${request}'`), request);
    assert.ok(clientSource.includes(`case '${response}'`), response);
  }
  assert.match(clientSource, /if \(action\.docGen !== undefined && action\.docGen !== CFG\.docGen\) return;/);
  assert.match(clientSource, /pendingBridgeRequests\.delete\(requestId\); finish\(null\)/);
  assert.match(clientSource, /disposers\.push\(\(\) => \{\s*for \(const pending of pendingBridgeRequests\.values\(\)\)/);
  assert.match(clientSource, /pending\.resolve\(null\)/); assert.match(clientSource, /pendingBridgeRequests\.clear\(\)/);
});

test('宿主挂载：六模块默认配置与共享默认值一致，双配置清除、统一卸载及无迟到重建', async (t) => {
  const h = await clientHarness(t, {}, '__AGY_PRISM_L2_CFG__');
  assert.equal(h.win.__AGY_PRISM_L2_CONFIG__, undefined); assert.equal(h.win.__AGY_PRISM_L2_CFG__, undefined);
  for (const name of CONTROL_NAMES) assert.ok(h.instances.has(name), name);
  for (const key of ['domTurboEnabled', 'antiScrollJumpEnabled', 'lowSpecNoBlurMode']) assert.equal(h.options('DomTurboController')[key], DEFAULT_SETTINGS.performance[key]);
  for (const key of ['quickSwitcherEnabled', 'quickSwitcherShortcut', 'sidebarBadgesEnabled', 'edgeDockEnabled', 'taxonomyEnabled', 'dragDropEnabled']) {
    assert.equal(h.options('SidebarSwitcherController')[key], DEFAULT_SETTINGS.workspaceUx[key]);
  }
  const promise = h.options('QuickLookPreviewController').onRequestPreview({ rootDir: '/work', relPath: 'a.ts' });
  const request = h.lastRequest('file_quicklook'); const run = h.win.__agyPrismLayer2RunAction;
  h.cleanup(); assert.equal(await promise, undefined); assert.equal(h.timers.size, 0);
  for (const name of CONTROL_NAMES) assert.equal(h.instances.get(name).disposed, true, name);
  await run({ type: 'file_quicklook_result', requestId: request.requestId, docGen: 'doc-new', payload: previewPayload() });
  assert.equal(h.instances.get('QuickLookPreviewController').rendered.length, 0);
});

test('细粒度开关：全关闭零挂载；独立子开关可单独挂载所属控制器', async (t) => {
  const disabledUx = Object.fromEntries(Object.entries(DEFAULT_SETTINGS.workspaceUx).map(([key, value]) => [key, typeof value === 'boolean' ? false : value]));
  const disabledPerf = { domTurboEnabled: false, antiScrollJumpEnabled: false, lowSpecNoBlurMode: false };
  for (const [group, key, expected] of [[null, null, null], ['performance', 'antiScrollJumpEnabled', 'DomTurboController'], ['performance', 'lowSpecNoBlurMode', 'DomTurboController'],
    ['workspaceUx', 'selectionQuotePillEnabled', null],
    ['workspaceUx', 'quickLookEnabled', 'QuickLookPreviewController'],
    ['workspaceUx', 'quickSwitcherEnabled', 'SidebarSwitcherController'], ['workspaceUx', 'sidebarBadgesEnabled', 'SidebarSwitcherController'],
    ['workspaceUx', 'edgeDockEnabled', 'SidebarSwitcherController'], ['workspaceUx', 'taxonomyEnabled', 'SidebarSwitcherController'], ['workspaceUx', 'dragDropEnabled', 'SidebarSwitcherController']]) {
    await t.test(key || '全部关闭', async (sub) => {
      const config = { performance: { ...disabledPerf }, workspaceUx: { ...disabledUx } }; if (group) config[group][key] = true;
      if (key === 'quickLookEnabled') config.workspaceUx.pathHoverPreviewEnabled = false;
      const h = await clientHarness(sub, config);
      if (expected) assert.ok(h.instances.has(expected), key);
      else for (const name of CONTROL_NAMES) assert.equal(h.instances.has(name), false, name);
      assert.equal([...h.timers.values()].some((timer) => timer.ms === 300), ['quickSwitcherEnabled', 'sidebarBadgesEnabled', 'edgeDockEnabled', 'taxonomyEnabled'].includes(key));
      h.cleanup();
    });
  }
});

test('RPC：类型/代际/编号三重匹配，realpath 回显、超时、无编号推送与未匹配迟到响应', async (t) => {
  const h = await clientHarness(t); const preview = h.options('QuickLookPreviewController');
  let settled = false;
  const promise = preview.onRequestPreview({ rootDir: '/var/work', relPath: 'a.ts', line: 3, mode: 'diff' }).then((value) => { settled = true; return value; });
  const request = h.lastRequest('file_quicklook'); assert.equal(request.mode, 'diff'); assert.equal(request.startLine, 3);
  await h.respond(request, { payload: previewPayload() }, { type: 'session_action_result', ok: true }); assert.equal(settled, false);
  await h.respond(request, { payload: previewPayload() }, { docGen: 'doc-old' }); assert.equal(settled, false);
  await h.respond(request, { payload: previewPayload() }, { requestId: 'unknown' }); assert.equal(settled, false);
  await h.respond(request, { payload: previewPayload({ rootDir: '/private/var/work' }) });
  const result = await promise; assert.equal(result.rootDir, '/var/work'); assert.equal(result.relPath, 'a.ts');
  // 回包必须清除一次性超时；独立的侧栏轮询仍应保留。
  assert.ok(![...h.timers.values()].some((timer) => timer.ms === 12000 && !timer.interval));
  assert.equal([...h.timers.values()].filter((timer) => timer.ms === 15000 && timer.interval).length, 1);
  const timeout = preview.onRequestPreview({ rootDir: '/work', relPath: 'b.ts' }); h.flush(12000); assert.equal(await timeout, undefined);
  await h.win.__agyPrismLayer2RunAction({ type: 'file_quicklook_result', payload: previewPayload() });
  assert.equal(h.instances.get('QuickLookPreviewController').rendered.length, 1);
  await h.win.__agyPrismLayer2RunAction({ type: 'switcher_sessions_result', data: { ok: true, rootDir: '/work', activeProject: 'p', sessions: [] } });
  assert.equal(h.instances.get('SidebarSwitcherController').data.rootDir, '/work'); h.cleanup();
});

test('#138 会话列表：首屏、手动刷新与子目录请求透传活跃会话，空白会话省略字段', async (t) => {
  for (const [path, activeConversationId] of [['/c/conversation-a', 'conversation-a'], ['/', '']]) {
    await t.test(path, async (sub) => {
      const h = await clientHarness(sub, {}, '__AGY_PRISM_L2_CONFIG__', (env) => { env.win.location.pathname = path; });
      const options = h.options('SidebarSwitcherController');
      const expectedActive = activeConversationId ? { activeConversationId } : {};
      const checkRequest = (files = {}) => {
        const request = h.lastRequest('list_switcher_sessions');
        const { docGen, requestId, ...payload } = request;
        assert.equal(docGen, 'doc-new'); assert.ok(requestId);
        assert.deepEqual(payload, { type: 'list_switcher_sessions', ...files, skipFiles: !files.rootDir, ...expectedActive });
        assert.equal(Object.hasOwn(request, 'activeConversationId'), Boolean(activeConversationId));
        return request;
      };
      assert.equal(h.requests.filter((request) => request.type === 'list_switcher_sessions').length, 0);
      h.flush(300);
      await h.respond(checkRequest(), { data: { ok: true, rootDir: '/work', sessions: [] } });
      let pending = options.onRequestRefresh();
      await h.respond(checkRequest(), { data: { ok: true, rootDir: '/work', sessions: [] } }); await pending;
      const files = { rootDir: '/work', relDir: 'src' };
      pending = options.onRequestFiles(files);
      await h.respond(checkRequest(files), { data: { ok: true, rootDir: '/work' } }); await pending;
      assert.equal(h.requests.filter((request) => request.type === 'list_switcher_sessions').length, 3);
      h.cleanup();
    });
  }
});

test('#138 已读回执：不可变更新缓存，仅清除目标未读状态，并按会话时间幂等发送', async (t) => {
  const h = await clientHarness(t); const acknowledge = h.options('SidebarSwitcherController').onAcknowledgeSession;
  assert.equal(typeof acknowledge, 'function');
  const timestamp = 1700000000000;
  const unread = Object.freeze({ conversationId: 'conv-u', state: 'unread_done', updatedAtMs: timestamp - 1, title: '未读会话' });
  const running = Object.freeze({ conversationId: 'conv-r', state: 'running', updatedAtMs: timestamp });
  const idle = Object.freeze({ conversationId: 'conv-i', state: 'idle', updatedAtMs: timestamp });
  const otherUnread = Object.freeze({ conversationId: 'conv-other', state: 'unread_done', updatedAtMs: timestamp });
  const sessions = Object.freeze([unread, running, idle, otherUnread]);
  await h.win.__agyPrismLayer2RunAction({ type: 'switcher_sessions_result', data: { ok: true, sessions } });
  const context = h.callbacks().getSessionTaxonomyContext;
  assert.equal(context('conv-u').session.state, 'unread_done');
  acknowledge('conv-u', timestamp);
  const request = h.lastRequest('ack_radar_session');
  assert.deepEqual(request, { type: 'ack_radar_session', conversationId: 'conv-u', updatedAtMs: timestamp, docGen: 'doc-new' });
  assert.equal(context('conv-u').session.state, 'idle'); assert.equal(context('conv-u').session.title, unread.title);
  // 冻结原数组及对象，确保更新只能通过创建新数组和新会话完成。
  assert.strictEqual(sessions[0], unread); assert.equal(unread.state, 'unread_done');
  for (const session of [running, idle, otherUnread]) assert.equal(context(session.conversationId).session.state, session.state);
  const acks = () => h.requests.filter((item) => item.type === 'ack_radar_session');
  for (const time of [timestamp, timestamp - 1]) acknowledge('conv-u', time);
  acknowledge(' conv-u ', timestamp); assert.equal(acks().length, 1);
  // 迟到回包重现未读时，重复回调仍修正本地缓存，但不重复发送回执。
  await h.win.__agyPrismLayer2RunAction({ type: 'switcher_sessions_result', data: { ok: true, sessions } });
  acknowledge('conv-u', timestamp); assert.equal(context('conv-u').session.state, 'idle'); assert.equal(acks().length, 1);
  acknowledge('conv-u', timestamp + 1); assert.equal(acks().length, 2); assert.equal(acks().at(-1).updatedAtMs, timestamp + 1);
  acknowledge('conv-r', timestamp); assert.equal(acks().length, 3); assert.equal(context('conv-r').session.state, 'running');
  await h.respond(request, { ok: true, conversationId: 'conv-u' });
  assert.equal(acks().length, 3); assert.deepEqual(h.toasts, []); h.cleanup();
});

test('#138 已读安全校验：拒绝空白、非字符串、路径和全部控制字符，合法标识统一去空格', async (t) => {
  const h = await clientHarness(t); const acknowledge = h.options('SidebarSwitcherController').onAcknowledgeSession;
  const invalid = ['', '   ', null, undefined, 0, {}, '.', '..', ' . ', ' .. ', '../a', '/bad', 'bad/id', 'bad\\id', '\nconv-u', 'conv-u\n',
    ...Array.from({ length: 32 }, (_, index) => `bad${String.fromCharCode(index)}id`), 'bad\u007fid'];
  for (const cid of invalid) acknowledge(cid, 1700000000000);
  assert.equal(h.requests.some((request) => request.type === 'ack_radar_session'), false);
  acknowledge('  conv-safe  ', 1700000000000);
  assert.deepEqual(h.lastRequest('ack_radar_session'), {
    type: 'ack_radar_session', conversationId: 'conv-safe', updatedAtMs: 1700000000000, docGen: 'doc-new'
  });
  h.cleanup();
});

test('#138 回执时间：缺失或非法参数回退缓存更新时间、修改时间及当前时间', async (t) => {
  const now = 1700000090000; t.mock.method(Date, 'now', () => now);
  const h = await clientHarness(t); const acknowledge = h.options('SidebarSwitcherController').onAcknowledgeSession;
  const cases = [
    ...[undefined, NaN, Infinity, -Infinity, 0, -1, '1700000000000', null].map((input) => ({ input, updatedAtMs: 1700000000000, lastModifiedMs: 1699999999999, expected: 1700000000000 })),
    { lastModifiedMs: 1700000001000, expected: 1700000001000 },
    { updatedAtMs: 0, lastModifiedMs: 1700000002000, expected: 1700000002000 },
    { expected: now }
  ];
  const sessions = cases.map(({ updatedAtMs, lastModifiedMs }, index) => ({ conversationId: `conv-time-${index}`, state: 'unread_done', updatedAtMs, lastModifiedMs }));
  await h.win.__agyPrismLayer2RunAction({ type: 'switcher_sessions_result', data: { ok: true, sessions } });
  cases.forEach(({ input, expected }, index) => {
    const conversationId = sessions[index].conversationId;
    acknowledge(conversationId, input);
    assert.deepEqual(h.lastRequest('ack_radar_session'), { type: 'ack_radar_session', conversationId, updatedAtMs: expected, docGen: 'doc-new' });
    assert.equal(h.callbacks().getSessionTaxonomyContext(conversationId).session.state, 'idle');
  });
  acknowledge('conv-without-cache'); assert.equal(h.lastRequest('ack_radar_session').updatedAtMs, now);
  assert.equal(h.requests.filter((request) => request.type === 'ack_radar_session').length, cases.length + 1); h.cleanup();
});

test('#138 后台同步挂载：任一侧栏开关启用时注册，全部关闭时不增加侧栏轮询和监听', async (t) => {
  const keys = ['quickSwitcherEnabled', 'sidebarBadgesEnabled', 'edgeDockEnabled', 'taxonomyEnabled', 'dragDropEnabled'];
  const disabled = Object.fromEntries(keys.map((key) => [key, false]));
  let baselineListeners = 0;
  for (const key of [null, ...keys]) await t.test(key || '全部侧栏开关关闭', async (sub) => {
    const h = await clientHarness(sub, { workspaceUx: { ...disabled, ...(key ? { [key]: true } : {}) } });
    assert.equal(h.instances.has('SidebarSwitcherController'), Boolean(key));
    assert.equal([...h.timers.values()].filter((timer) => timer.interval && timer.ms === 15_000).length, key ? 1 : 0);
    // 未读标题和长按守卫已有监听器，侧栏启用时只应额外增加一个。
    const listenerCount = (h.doc.listeners.get('visibilitychange') || []).length;
    if (!key) {
      baselineListeners = listenerCount;
      h.doc.dispatchEvent(event('visibilitychange', h.doc)); h.flush(15_000);
      assert.equal(h.requests.some((request) => request.type === 'list_switcher_sessions'), false);
    }
    assert.equal(listenerCount, baselineListeners + (key ? 1 : 0));
    h.cleanup(); assert.equal(h.timers.size, 0); assert.equal((h.doc.listeners.get('visibilitychange') || []).length, 0);
  });
});

test('#138 十五秒轮询：隐藏页面或不足十秒跳过，可见且达到边界时刷新', async (t) => {
  let now = 1700000000000; t.mock.method(Date, 'now', () => now);
  const h = await clientHarness(t); const options = h.options('SidebarSwitcherController');
  const poll = [...h.timers.values()].find((timer) => timer.interval && timer.ms === 15_000); assert.ok(poll);
  const lists = () => h.requests.filter((request) => request.type === 'list_switcher_sessions');
  h.flush(300); await h.respond(h.lastRequest('list_switcher_sessions'), { data: { ok: true } });
  now += 9_999; poll.fn(); assert.equal(lists().length, 1);
  now++; h.doc.visibilityState = 'hidden'; poll.fn(); assert.equal(lists().length, 1);
  h.doc.visibilityState = 'visible'; h.doc.hidden = true; poll.fn(); assert.equal(lists().length, 1);
  h.doc.hidden = false; poll.fn(); assert.equal(lists().length, 2);
  assert.equal(lists().at(-1).activeConversationId, 'conversation-a'); assert.equal(lists().at(-1).skipFiles, true);
  await h.respond(lists().at(-1), { data: { ok: true } });
  poll.fn(); assert.equal(lists().length, 2);
  // 手动刷新和子目录读取也更新节流基准，后台轮询不会紧接着重复请求。
  for (const refresh of [() => options.onRequestRefresh(), () => options.onRequestFiles({ rootDir: '/work', relDir: 'src' })]) {
    now += 10_000; const pending = refresh(); await h.respond(lists().at(-1), { data: { ok: true, rootDir: '/work' } }); await pending;
    const count = lists().length;
    now += 9_999; poll.fn(); assert.equal(lists().length, count);
    now++; poll.fn(); assert.equal(lists().length, count + 1); await h.respond(lists().at(-1), { data: { ok: true } });
  }
  h.doc.visibilityState = undefined; now += 10_001; poll.fn(); assert.equal(lists().length, 7);
  h.cleanup(); assert.equal(h.timers.size, 0);
});

test('#138 可见性同步与卸载：五秒边界和兼容回退生效，清理后迟到回调及响应零请求', async (t) => {
  let now = 1700000000000; t.mock.method(Date, 'now', () => now);
  const h = await clientHarness(t); const options = h.options('SidebarSwitcherController');
  const poll = [...h.timers.values()].find((timer) => timer.interval && timer.ms === 15_000); assert.ok(poll);
  const listeners = [...(h.doc.listeners.get('visibilitychange') || [])]; assert.equal(listeners.length, 3);
  const changeVisibility = () => h.doc.dispatchEvent(event('visibilitychange', h.doc));
  const lists = () => h.requests.filter((request) => request.type === 'list_switcher_sessions');
  h.flush(300); await h.respond(lists().at(-1), { data: { ok: true } });
  now += 4_999; changeVisibility(); assert.equal(lists().length, 1);
  now++; h.doc.visibilityState = 'hidden'; changeVisibility(); assert.equal(lists().length, 1);
  h.doc.visibilityState = undefined; h.doc.hidden = true; changeVisibility(); assert.equal(lists().length, 1);
  h.doc.visibilityState = 'visible'; h.doc.hidden = false; changeVisibility(); assert.equal(lists().length, 2);
  assert.equal(lists().at(-1).skipFiles, true);
  await h.respond(lists().at(-1), { data: { ok: true } }); changeVisibility(); assert.equal(lists().length, 2);
  now += 5_000; h.doc.visibilityState = undefined; changeVisibility(); assert.equal(lists().length, 3);
  options.onAcknowledgeSession('conv-dispose', now);
  const lateRequest = lists().at(-1); const run = h.win.__agyPrismLayer2RunAction;
  assert.match(clientSource, /disposers\.push\(\(\) => ackedRadarMap\.clear\(\)\)/);
  h.cleanup(); await microtasks();
  assert.equal(h.timers.size, 0); assert.equal((h.doc.listeners.get('visibilitychange') || []).length, 0);
  assert.ok(listeners.every((listener) => !h.doc.listenerOptions.has(listener)));
  const requestCount = h.requests.length;
  now += 15_000; h.doc.visibilityState = 'visible'; h.flush(15_000); changeVisibility(); poll.fn();
  for (const listener of listeners) listener(event('visibilitychange', h.doc));
  await options.onRequestRefresh(); await options.onRequestFiles({ rootDir: '/work', relDir: 'src' });
  options.onAcknowledgeSession('conv-dispose', now); options.onAcknowledgeSession('conv-after-dispose', now);
  await run({ type: 'switcher_sessions_result', docGen: 'doc-new', requestId: lateRequest.requestId, data: { ok: true, sessions: [] } });
  await microtasks(); assert.equal(h.requests.length, requestCount); assert.equal(h.timers.size, 0); assert.deepEqual(h.toasts, []);
});

test('编辑器比较：归一化零宽字符、换行与空格，同时保留正文和段落差异', async (t) => {
  const { normalizeComposerCompareText: normalize } = await clientHarness(t);
  assert.equal(typeof normalize, 'function');
  for (const [input, expected] of [
    ['', ''], [' \t\u200b\u00a0\r\n ', ''], ['\u200b正\u200b文\u200b', '正文'],
    ['首行\r\n次行\r末行', '首行\n次行\n末行'], ['第一段\n\n\n\n第二段', '第一段\n\n第二段'],
    ['  第一段\u00a0\u00a0空格\r\n\r\n\r\n第二段\u00a0内容\n', '第一段  空格\n\n第二段 内容']
  ]) assert.equal(normalize(input), expected);
  assert.notEqual(normalize('第一段\n第二段'), normalize('第一段\n\n第二段'));
  assert.notEqual(normalize('正文  空格'), normalize('正文 空格'));
  assert.notEqual(normalize('原有正文'), normalize('不同正文'));
});

test('菜单接线：分区新建后移动、标签新建后应用、摘要直填和新会话', async (t) => {
  const h = await clientHarness(t); const cb = h.callbacks();
  await h.win.__agyPrismLayer2RunAction({ type: 'switcher_sessions_result', data: { ok: true, rootDir: '/work', activeProject: 'p',
    sessions: [{ conversationId: 'conv-a', title: '会话', projectKey: 'p', pinned: true }], taxonomy: taxonomyStore({
      folders: [{ id: 'root', name: '研发', projectKey: 'p', parentId: null }, { id: 'leaf', name: '联调', projectKey: 'p', parentId: 'root' }]
    }) } });
  assert.equal(cb.getSessionTaxonomyContext('conv-a').folders[1].path, '研发 / 联调');
  const create = cb.onCreateFolderAndMove({ conversationId: 'conv-a', name: '分区', projectKey: 'p' });
  let request = h.lastRequest('session_taxonomy'); assert.equal(request.action, 'create_folder');
  await h.respond(request, { data: { ok: true, folder: { id: 'new-folder' } } });
  request = h.lastRequest('session_taxonomy'); assert.equal(request.action, 'assign'); assert.equal(request.folderId, 'new-folder');
  await h.respond(request, { data: { ok: true } });
  assert.equal(h.requests.filter((req) => req.type === 'list_switcher_sessions').length, 1);
  await h.respond(h.lastRequest('list_switcher_sessions'), { data: { ok: true } }); await create;
  const tag = cb.onCreateTagAndApply({ conversationId: 'conv-a', name: '新标签', currentTags: ['old'] });
  request = h.lastRequest('session_taxonomy'); assert.equal(request.action, 'upsert_tag');
  await h.respond(request, { data: { ok: true, tag: { id: 'new-tag' } } }); request = h.lastRequest('session_taxonomy');
  assert.deepEqual(request.tags, ['old', 'new-tag']); await h.respond(request, { data: { ok: true } });
  assert.equal(h.requests.filter((req) => req.type === 'list_switcher_sessions').length, 2);
  await h.respond(h.lastRequest('list_switcher_sessions'), { data: { ok: true } }); await tag;
  const quote = cb.onQuoteSessionSummary({ conversationId: 'conv-a', title: '会话' });
  await h.respond(h.lastRequest('quote_session_summary'), { ok: true, chip: { id: 'summary', content: '摘要', kind: 'session_summary' } }); await quote;
  assert.ok(h.editor.value.includes('摘要'));
  const createConversation = cb.onNewConversationWithPrompt('新问题'); request = h.lastRequest('create_conversation'); assert.equal(request.initialPrompt, '新问题');
  await h.respond(request, { ok: true, conversationId: 'new-cid' }); await createConversation;
  cb.onQuoteFilePathOnly({ filePath: '/work/src/a.ts', fileName: 'a.ts', line: 9 });
  assert.ok(h.editor.value.includes('@src/a.ts#L9'));
  h.cleanup();
});

test('合规边界：前端拼装、无远端消息处理及保留原长按/宠物/密度契约', () => {
  for (const source of [clientSource, menuSource]) {
    for (const forbidden of ['SendUserCascadeMessage', 'sendUserCascadeMessage', 'checkpointConfig.maxTokenLimit', 'state.vscdb', 'app.asar', 'cloudcode-pa.googleapis.com', 'find-generic-password']) {
      assert.ok(!source.includes(forbidden), forbidden);
    }
    assert.doesNotMatch(source, /fetch\s*\(|XMLHttpRequest|WebSocket\.prototype|出站消息拦截/);
    for (const match of source.matchAll(/from\s+['"]([^'"]+)['"]/g)) assert.ok(match[1].startsWith('.'), match[1]);
  }
  for (const [module, name] of [['dom-turbo', 'domTurboCtrl'], ['path-hover-preview', 'pathHoverPreviewCtrl'], ['quick-preview', 'quickLookCtrl'], ['sidebar-switcher', 'sidebarSwitcherCtrl']]) {
    assert.ok(clientSource.includes(`from './${module}.js'`));
    assert.ok(clientSource.includes(`disposers.push(() => { ${name}?.dispose(); ${name} = null; })`));
  }
});

test('侧栏：全部七种拖放动作使用正确持久化字段与轻量引用，文件目录请求携带根路径', async (t) => {
  const h = await clientHarness(t); const options = h.options('SidebarSwitcherController');
  await h.win.__agyPrismLayer2RunAction({ type: 'switcher_sessions_result', data: { ok: true, rootDir: '/work', activeProject: 'p',
    sessions: [{ conversationId: 'a', pinned: true, tags: ['old'] }], taxonomy: taxonomyStore() } });
  let pending = options.onDropAction({ type: 'move_sessions', conversationIds: ['a'], folderId: 'f', projectKey: 'p' });
  let request = h.lastRequest('session_taxonomy'); assert.equal(request.action, 'assign'); assert.equal(request.folderId, 'f'); assert.equal(request.projectKey, 'p');
  await h.respond(request, { data: { ok: true } }); await pending;
  pending = options.onDropAction({ type: 'add_tag', conversationIds: ['a'], tagId: 'new' });
  request = h.lastRequest('session_taxonomy'); assert.deepEqual(request.tags, ['old', 'new']); await h.respond(request, { data: { ok: true } }); await pending;
  pending = options.onDropAction({ type: 'reorder_sessions', conversationIds: ['a'], folderId: 'f', orderedIds: ['b', 'a'] });
  request = h.lastRequest('session_taxonomy'); assert.equal(request.folderKey, 'f'); assert.deepEqual(request.orderedConversationIds, ['b', 'a']);
  await h.respond(request, { data: { ok: true } }); await pending;
  pending = options.onDropAction({ type: 'quote_summary', conversationIds: ['a'] });
  await h.respond(h.lastRequest('quote_session_summary'), { ok: true, chip: { content: '完整摘要', kind: 'session_summary' } }); await pending;
  for (const archive of [false, true]) {
    pending = options.onDropAction({ type: 'pin_or_archive', conversationIds: ['a'], archive });
    request = h.lastRequest('session_action'); assert.equal(archive ? request.archived : request.pinned, archive);
    await h.respond(request, { ok: true }); await h.respond(h.lastRequest('list_switcher_sessions'), { data: { ok: true } }); await pending;
  }
  await options.onDropAction({ type: 'export_md', conversationIds: ['a'] }); assert.equal(h.lastRequest('export_markdown').conversationId, 'a');
  await options.onDropAction({ type: 'add_quote_chip', conversationIds: [], chip: { kind: 'file_path', content: '@src/a.ts', sourcePath: 'src/a.ts' } });
  assert.ok(h.editor.value.includes('@src/a.ts'));
  pending = options.onRequestFiles({ rootDir: '/work', relDir: 'src' }); request = h.lastRequest('list_switcher_sessions');
  assert.equal(request.rootDir, '/work'); assert.equal(request.relDir, 'src'); await h.respond(request, { data: { ok: true, rootDir: '/work' } }); await pending;
  h.cleanup();
});

test('文件交互：Alt 与单击开关、主输入区/修饰键/选区排除、源码快览和忽略回包', async (t) => {
  const h = await clientHarness(t, { workspaceUx: { quickLookSingleClickOpen: true } });
  await h.win.__agyPrismLayer2RunAction({ type: 'switcher_sessions_result', data: { ok: true, rootDir: '/work' } });
  const capsule = new ElementNode('a', { href: 'file:///work/a.ts#L8' });
  for (const extra of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 2 }]) {
    const click = event('click', capsule, extra); h.doc.dispatchEvent(click); assert.equal(click.defaultPrevented, false);
  }
  h.select('选中'); h.doc.dispatchEvent(event('click', capsule, { altKey: true })); assert.equal(h.requests.some((r) => r.type === 'file_quicklook'), false); h.select('');
  h.composer.append(capsule); h.doc.dispatchEvent(event('click', capsule, { altKey: true })); assert.equal(h.requests.some((r) => r.type === 'file_quicklook'), false);
  capsule.remove(); capsule.parentElement = null;
  const click = event('click', capsule); h.doc.dispatchEvent(click); assert.equal(click.defaultPrevented, true);
  const request = h.lastRequest('file_quicklook'); assert.equal(request.rootDir, '/work'); assert.equal(request.relPath, 'a.ts'); assert.equal(request.startLine, 8);
  await h.respond(request, { payload: previewPayload() });
  assert.equal(h.instances.get('QuickLookPreviewController').rendered.length, 1);
  const pending = h.callbacks().onAddAntigravityIgnore({ filePath: '/work/a.ts' });
  assert.equal(h.lastRequest('add_antigravity_ignore').filePath, '/work/a.ts');
  await h.respond(h.lastRequest('add_antigravity_ignore'), { result: { ok: true } }); await pending; h.cleanup();
});

test('并发文件目录：不同目录回包均保留，不用局部 files 清空已有文件树', async (t) => {
  const h = await clientHarness(t); const options = h.options('SidebarSwitcherController'); const sidebar = h.instances.get('SidebarSwitcherController');
  await h.win.__agyPrismLayer2RunAction({ type: 'switcher_sessions_result', data: { ok: true, rootDir: '/work', files: [{ relPath: 'root.ts' }] } });
  const received = []; const original = sidebar.setData.bind(sidebar); sidebar.setData = (value) => { received.push(value); original(value); };
  const first = options.onRequestFiles({ rootDir: '/work', relDir: 'src' }); const request1 = h.lastRequest('list_switcher_sessions');
  const second = options.onRequestFiles({ rootDir: '/work', relDir: 'tests' }); const request2 = h.lastRequest('list_switcher_sessions');
  for (const [request, relDir] of [[request2, 'tests'], [request1, 'src']]) await h.respond(request, { data: { ok: true, rootDir: '/work', files: [], fileTree: { ok: true, rootDir: '/work', relDir, entries: [] } } });
  await Promise.all([first, second]); assert.equal(received.length, 2); assert.ok(received.every((value) => !Object.hasOwn(value, 'files')));
  assert.deepEqual(sidebar.data.files, [{ relPath: 'root.ts' }]); h.cleanup();
});

test('限定轮次交接使用可见消息范围，整会话仍走原交接协议', async (t) => {
  const h = await clientHarness(t); h.doc.body.append(new ElementNode('article', { 'data-testid': 'user-message' }, '第一问'),
    new ElementNode('article', { 'data-testid': 'agent-response' }, '第一答'), new ElementNode('article', { 'data-testid': 'user-message' }, '第二问'));
  h.callbacks().onCopyHandoff({ conversationId: 'conversation-a', title: '会话', upToTurn: 1 }); await microtasks();
  assert.ok(h.copied.at(-1).includes('第一问')); assert.ok(h.copied.at(-1).includes('第一答')); assert.ok(!h.copied.at(-1).includes('第二问'));
  assert.ok(h.copied.at(-1).includes('可见消息')); assert.equal(h.requests.some((req) => req.type === 'copy_handoff'), false);
  h.callbacks().onCopyHandoff({ conversationId: 'conversation-a', title: '会话' }); assert.equal(h.lastRequest('copy_handoff').conversationId, 'conversation-a'); h.cleanup();
});

test('热同步主题：host 深浅切换同时更新六控制器并保留宠物主题调用', async (t) => {
  const h = await clientHarness(t, { themeMode: 'host' });
  h.doc.body.classList.add('theme-dark');
  // 模拟宿主系统配色事件，使用已注册的原监听器触发热更新。
  for (const query of h.media) query.dispatchEvent(event('change', query));
  for (const name of CONTROL_NAMES) {
    const value = h.options(name).isDark;
    assert.equal(typeof value === 'function' ? value() : value, true, name);
    assert.ok(h.instances.get(name).updates.length, name);
  }
  h.cleanup();
});

function assertThemeDispatch(h, themeMode, accentPreset, dark) {
  assert.deepEqual(h.instances.get('PrismInteractiveFx').themeUpdates.at(-1), { themeMode, accentPreset });
  for (const name of CONTROL_NAMES) {
    const update = h.instances.get(name).updates.at(-1);
    assert.ok(update, name); assert.equal(update.themeMode, themeMode, name); assert.equal(update.accentPreset, accentPreset, name);
    const functional = name === 'DomTurboController';
    assert.equal(typeof update.isDark, functional ? 'function' : 'boolean', name);
    assert.equal(functional ? update.isDark() : update.isDark, dark, name);
    const getThemeMode = h.options(name).getThemeMode;
    if (getThemeMode) assert.equal(getThemeMode(), themeMode, name);
  }
  assert.deepEqual(h.instances.get('PrismContextMenuController').themeUpdates.at(-1), { themeMode, isDark: dark, accentPreset });
  assert.deepEqual(h.instances.get('PrismMascotStage').updates.at(-1), { isDark: dark });
  assert.equal(h.instances.get('HostToastManager').themeRefreshes.at(-1), dark);
  assert.equal(h.callbacks().themeMode(), themeMode); assert.equal(h.callbacks().accentPreset(), accentPreset); assert.equal(h.callbacks().isDark(), dark);
}

test('Wave 2B FX 热换肤：复用 Canvas、粒子与监听器，工作渐变更新且语义色不被覆盖', (t) => {
  const h = installEnvironment(t, true);
  const createElement = h.doc.createElement;
  h.doc.createElement = (tag) => {
    const element = createElement(tag);
    if (tag === 'canvas') { element.getContext = () => null; element.style.setProperty = (key, value) => { element.style[key] = value; }; }
    return element;
  };
  const interactive = new fx.PrismInteractiveFx({ themeMode: 'crystal', accentPreset: 'iris', motionLevel: 'full', enabled: true });
  h.cleanups.push(() => interactive.destroy());
  const aurora = interactive.composerAurora;
  const canvases = h.created.filter((element) => element.tagName === 'CANVAS');
  const listenerCount = () => [h.doc, h.win].reduce((sum, target) => sum + [...target.listeners.values()].reduce((n, callbacks) => n + callbacks.length, 0), 0);
  const count = listenerCount(); const stops = aurora.workingStops;
  interactive.dust.push({ bornMs: 10 }); const particles = interactive.dust;
  interactive.updateTheme({ themeMode: 'obsidian', accentPreset: 'amber' });
  assert.equal(interactive.isDark, true); assert.equal(aurora.isDark, true);
  assert.deepEqual(interactive.accent, fx.resolveAccentPalette('amber'));
  assert.notDeepEqual(aurora.workingStops, stops); assert.equal(aurora.activeStops, aurora.workingStops);
  const semanticStops = [[255, 0, 0]]; aurora.activeStops = semanticStops;
  h.doc.body.classList.add('theme-light'); interactive.updateTheme({ themeMode: 'host', accentPreset: 'cobalt' });
  assert.equal(interactive.isDark, false); assert.equal(aurora.isDark, false); assert.equal(aurora.activeStops, semanticStops);
  assert.equal(interactive.dust, particles); assert.equal(interactive.dust.length, 1);
  assert.deepEqual(h.created.filter((element) => element.tagName === 'CANVAS'), canvases);
  assert.equal(interactive.canvas, canvases.at(-1)); assert.equal(aurora.canvas, canvases[0]); assert.equal(listenerCount(), count);
  assert.equal(h.timers.size, 0);
});

test('流光显示位置配置：composer / conversation_bottom / both 按需挂载对应极光画布并同步主题与销毁', (t) => {
  for (const [placement, expectComposer, expectConv] of [
    ['composer', true, false],
    ['conversation_bottom', false, true],
    ['both', true, true],
  ]) {
    const h = installEnvironment(t, true);
    const createElement = h.doc.createElement;
    h.doc.createElement = (tag) => {
      const element = createElement(tag);
      if (tag === 'canvas') { element.getContext = () => null; element.style.setProperty = (key, value) => { element.style[key] = value; }; }
      return element;
    };
    const interactive = new fx.PrismInteractiveFx({
      themeMode: 'obsidian', accentPreset: 'prism', motionLevel: 'full', enabled: false, auroraEnabled: true, auroraPlacement: placement,
    });
    assert.equal(Boolean(interactive.composerAurora.canvas), expectComposer, `${placement}: composerAurora`);
    assert.equal(Boolean(interactive.conversationAurora.canvas), expectConv, `${placement}: conversationAurora`);
    if (expectComposer) assert.equal(interactive.composerAurora.canvas.id, fx.COMPOSER_AURORA_HOST_ID);
    if (expectConv) assert.equal(interactive.conversationAurora.canvas.id, fx.CONVERSATION_AURORA_HOST_ID);
    interactive.updateTheme({ themeMode: 'crystal', accentPreset: 'amber' });
    interactive.setStreamingTps(150);
    interactive.setHorizonState('working');
    interactive.destroy();
    assert.equal(interactive.composerAurora.canvas, null);
    assert.equal(interactive.conversationAurora.canvas, null);
  }
});

test('Wave 2B 子控制器热换肤：只写 style，保留滚动锚点与路径悬停预览', (t) => {
  const h = installEnvironment(t, true);
  const noHeavyWork = () => assert.fail('纯外观更新不应扫描、回流或重建内容');
  const turbo = new DomTurboController({ document: h.doc, findTurnElements: () => [], findScrollContainer: () => null });
  const hover = new pathHover.PathHoverPreviewController();
  h.cleanups.push(() => turbo.dispose(), () => hover.dispose());
  const surface = () => {
    const host = new ElementNode('div'); const shadow = host.attachShadow();
    const style = new ElementNode('style'); const panel = new ElementNode('section'); const editor = new ElementNode('textarea');
    editor.value = '尚未保存'; panel.append(editor); shadow.append(style, panel); h.doc.body.append(host);
    return { host, shadow, style, panel, editor };
  };
  const jump = surface(); turbo.jumpHost = jump.host;
  turbo.guard.onScroll({ scrollTop: 1000, scrollHeight: 1200, clientHeight: 200, isUserIntent: false });
  turbo.guard.onScroll({ scrollTop: 100, scrollHeight: 1200, clientHeight: 200, isUserIntent: true });
  const lock = turbo.getScrollLockState();
  const preview = surface(); hover.preview = preview; hover.quickLook = { result: { content: '路径预览' } };
  let styleWrites = 0; let css = '';
  Object.defineProperty(preview.style, 'textContent', { get: () => css, set: (value) => { styleWrites++; css = value; } });
  t.mock.method(turbo, 'sync', noHeavyWork); t.mock.method(turbo, 'positionJump', noHeavyWork);
  const epoch = hover.previewEpoch; const look = hover.quickLook;
  for (const options of [{ themeMode: 'paper', accentPreset: 'amber', isDark: false }, { themeMode: 'obsidian', accentPreset: 'cobalt', isDark: true }]) {
    turbo.updateOptions(options); hover.updateOptions(options);
    const pal = fx.resolveLayer2SurfacePalette(options.themeMode, options.isDark, options.accentPreset);
    for (const view of [jump, preview]) {
      assert.ok(view.style.textContent.includes(pal.panelBg)); assert.ok(view.style.textContent.includes(pal.accent));
      assert.equal(view.shadow.querySelector('textarea'), view.editor); assert.equal(view.editor.value, '尚未保存');
    }
    assert.equal(hover.previewEpoch, epoch); assert.equal(hover.quickLook, look);
    assert.equal(hover.preview.host.hidden, undefined); assert.deepEqual(turbo.getScrollLockState(), lock);
  }
  assert.equal(styleWrites, 2);
});

test('#81 启动接线：真实 aurora 与 iris 向四控制器和菜单完整透传，缺省强调色保留主题原色', async (t) => {
  for (const accentPreset of ['iris', undefined]) await t.test(String(accentPreset), async (sub) => {
    const h = await clientHarness(sub, { themeMode: 'aurora', accentPreset, flags: { theme: true, mascot: true, contextMenuBtw: true } });
    for (const name of CONTROL_NAMES) {
      const options = h.options(name);
      assert.equal(options.themeMode, 'aurora', name); assert.equal(options.accentPreset, accentPreset, name);
      assert.equal(Object.hasOwn(options, 'accentPreset'), accentPreset !== undefined, name);
      assert.equal(typeof options.isDark, 'function', name); assert.equal(options.isDark(), true, name);
    }
    for (const name of ['DomTurboController', 'PathHoverPreviewController']) assert.equal(h.options(name).getThemeMode(), 'aurora', name);
    const cb = h.callbacks(); assert.equal(cb.themeMode(), 'aurora'); assert.equal(cb.accentPreset(), accentPreset); assert.equal(cb.isDark(), true);
    const pal = fx.resolveLayer2SurfacePalette('aurora', true, accentPreset);
    assert.ok(h.doc.getElementById('agy-prism-l2-style').textContent.includes(pal.panelBg));
    h.cleanup();
  });
});

test('#81 分类接线：真实多级分区携带颜色与深度，缺失父节点及循环安全终止', async (t) => {
  const h = await clientHarness(t);
  await h.win.__agyPrismLayer2RunAction({ type: 'switcher_sessions_result', data: { ok: true, activeProject: 'p', sessions: [],
    taxonomy: taxonomyStore({ folders: [
      { id: 'r', projectKey: 'p', name: '研发', parentId: null, color: '#112233' },
      { id: 'c', projectKey: 'p', name: '联调', parentId: 'r', color: '#445566' },
      { id: 'g', projectKey: 'p', name: '验收', parentId: 'c', color: '#778899' },
      { id: 'orphan', projectKey: 'p', name: '独立', parentId: 'missing' },
      { id: 'foreign', projectKey: 'q', name: '跨项目', parentId: 'r', color: '#abcdef' },
      { id: 'cycle', projectKey: 'p', name: '自引用', parentId: 'cycle' }
    ], tags: [{ id: 't', name: '已审查', color: '#abc' }] }) } });
  const ctx = h.callbacks().getSessionTaxonomyContext('c1');
  assert.deepEqual(ctx.folders.map(({ path, depth, color }) => ({ path, depth, color })), [
    { path: '研发', depth: 0, color: '#112233' }, { path: '研发 / 联调', depth: 1, color: '#445566' },
    { path: '研发 / 联调 / 验收', depth: 2, color: '#778899' }, { path: '独立', depth: 0, color: undefined },
    { path: '跨项目', depth: 0, color: '#abcdef' }, { path: '自引用', depth: 0, color: undefined }
  ]);
  assert.equal(ctx.tags[0].color, '#abc');
  const menu = Object.create(menus.PrismContextMenuController.prototype); menu.cb = h.callbacks();
  const entries = menu.buildSidebarMenu({ conversationId: 'c1', title: '会话', kebabBtn: null }, 10, 10);
  const leaf = item(entries[0].submenu, '研发 / 联调 / 验收'); assert.equal(leaf.depth, 2); assert.equal(leaf.dotColor, '#778899');
  assert.ok(!entries[0].submenu.some((entry) => entry.label === '跨项目')); h.cleanup();
});

test('#81 宿主热同步：DOM 与系统事件均更新六控制器、菜单、统计栏和宠物，重复事件不重绘', async (t) => {
  const h = await clientHarness(t, { themeMode: 'host', accentPreset: 'iris', flags: { theme: true, mascot: true, contextMenuBtw: true } });
  const bar = new ElementNode('div', { 'data-agy-prism-inline-monitor': '' });
  const barStyle = new ElementNode('style', {}, '初始样式'); bar.attachShadow().append(barStyle); h.doc.body.append(bar);
  const observer = h.observers.find((entry) => entry.target === h.doc.documentElement && entry.options?.attributeFilter?.includes('data-theme'));
  const media = h.media.find((query) => query.media === '(prefers-color-scheme: dark)'); assert.ok(observer); assert.ok(media);
  let count = 0;
  for (const viaObserver of [true, false]) for (const dark of [true, false]) {
    h.doc.body.classList.toggle('theme-dark', dark); h.doc.body.classList.toggle('theme-light', !dark);
    if (viaObserver) observer.callback([]); else media.dispatchEvent(event('change', media));
    assertThemeDispatch(h, 'host', 'iris', dark); count++;
    assert.ok(barStyle.textContent.includes(dark ? '#d4d7df' : '#334155'));
    observer.callback([]); media.dispatchEvent(event('change', media));
    for (const name of CONTROL_NAMES) assert.equal(h.instances.get(name).updates.filter((update) => update.themeMode).length, count, name);
  }
  h.cleanup(); assert.equal(observer.disconnected, true); assert.equal(media.listeners.get('change').length, 0);
  observer.callback([]); for (const name of CONTROL_NAMES) assert.equal(h.instances.get(name).updates.filter((update) => update.themeMode).length, count);
});

test('#81 主题动作：仅换强调色、指定主题及反复切回 host 均即时同步，卸载恢复原宿主状态', async (t) => {
  let bootConfig;
  const h = await clientHarness(t, { themeMode: 'aurora', accentPreset: 'iris', flags: { theme: true, mascot: true, contextMenuBtw: true } }, '__AGY_PRISM_L2_CONFIG__', ({ doc, win }) => {
    doc.body.classList.add('theme-light'); doc.documentElement.style.colorScheme = 'light'; bootConfig = win.__AGY_PRISM_L2_CONFIG__;
  });
  const run = h.win.__agyPrismLayer2RunAction;
  const originalInstances = new Map(h.instances);
  const originalHosts = [...h.doc.body.children];
  assert.equal(h.doc.body.classList.contains('theme-dark'), true);
  await run({ type: 'theme_updated', docGen: 'stale', themeMode: 'paper', accentPreset: 'amber' });
  await run({ type: 'theme_updated', docGen: '', themeMode: 'paper', accentPreset: 'amber' });
  assert.equal(h.instances.get('PrismContextMenuController').themeUpdates.length, 0); assert.equal(bootConfig.themeMode, 'aurora');
  assert.equal(h.instances.get('PrismInteractiveFx').themeUpdates.length, 0);
  for (const name of CONTROL_NAMES) assert.equal(h.instances.get(name).updates.length, 0);
  for (const [payload, theme, accent, dark] of [
    [{ accentPreset: 'amber' }, 'aurora', 'amber', true], [{ themeMode: 'crystal' }, 'crystal', 'amber', false],
    [{ themeMode: 'obsidian', accentPreset: 'cobalt' }, 'obsidian', 'cobalt', true],
    [{ themeMode: 'host' }, 'host', 'cobalt', false], [{ themeMode: 'aurora', accentPreset: 'iris' }, 'aurora', 'iris', true],
    [{ themeMode: 'host' }, 'host', 'iris', false]
  ]) {
    const before = h.instances.get('PrismContextMenuController').themeUpdates.length;
    const pending = run({ type: 'theme_updated', docGen: 'doc-new', ...payload });
    // async 分派器在首个 await 前完成全部热更新，不依赖定时器或轮询。
    assertThemeDispatch(h, theme, accent, dark);
    const result = await pending;
    assert.deepEqual(result, { ok: true, message: 'theme_updated' }); assertThemeDispatch(h, theme, accent, dark);
    assert.equal(h.instances.get('PrismContextMenuController').themeUpdates.length, before + 1);
    assert.equal(bootConfig.themeMode, theme); assert.equal(bootConfig.accentPreset, accent);
    assert.equal(h.doc.documentElement.getAttribute('data-agy-prism-host-theme'), theme === 'host' ? null : theme);
    assert.equal(h.doc.body.classList.contains('theme-dark'), dark); assert.equal(h.doc.documentElement.style.colorScheme, dark ? 'dark' : 'light');
    assert.ok(h.doc.getElementById('agy-prism-l2-style').textContent.includes(fx.resolveLayer2SurfacePalette(theme, dark, accent).panelBg));
    for (const [name, instance] of originalInstances) { assert.equal(h.instances.get(name), instance); assert.equal(instance.disposed, false, name); }
    assert.deepEqual(h.doc.body.children, originalHosts);
  }
  // 首次挂载为指定主题，切回宿主后同一组监听器仍应工作。
  const observer = h.observers.find((entry) => entry.target === h.doc.documentElement && entry.options?.attributeFilter?.includes('data-theme'));
  h.doc.body.classList.remove('theme-light'); h.doc.body.classList.add('theme-dark'); observer.callback([]);
  assertThemeDispatch(h, 'host', 'iris', true);
  await run({ type: 'theme_updated', themeMode: 'paper' }); assertThemeDispatch(h, 'paper', 'iris', false);
  observer.callback([]); assert.equal(h.callbacks().themeMode(), 'paper');
  h.cleanup(); assert.equal(h.doc.documentElement.getAttribute('data-agy-prism-host-theme'), null);
  assert.equal(h.doc.body.classList.contains('theme-dark'), true); assert.equal(h.doc.body.classList.contains('theme-light'), false);
  assert.equal(h.doc.documentElement.style.colorScheme, 'light');
  const count = h.instances.get('PrismContextMenuController').themeUpdates.length;
  await run({ type: 'theme_updated', themeMode: 'aurora' }); assert.equal(h.instances.get('PrismContextMenuController').themeUpdates.length, count);
});

test('Review 边界修复：快览携带 includeDiff、报错栈紧凑行窗、Windows 路径归一化、侧栏引用摘要走后端与 snippet 外部拦截', async (t) => {
  const h = await clientHarness(t);
  await h.win.__agyPrismLayer2RunAction({ type: 'switcher_sessions_result', data: { ok: true, rootDir: 'C:\\work', activeProject: 'p', sessions: [] } });
  const preview = h.options('QuickLookPreviewController');
  const reqPromise = preview.onRequestPreview({ rootDir: 'C:\\work', relPath: 'src/a.ts', line: 10, mode: 'source' });
  const qlReq = h.lastRequest('file_quicklook');
  assert.equal(qlReq.includeDiff, true);
  await h.respond(qlReq, { payload: previewPayload({ rootDir: 'C:\\work', relPath: 'src/a.ts' }) });
  await reqPromise;

  // 临时代码块点击外部打开应提示无本地文件，而非向桌面发送无效 snippet 路径。
  const openBefore = h.requests.filter((r) => r.type === 'open_local_file').length;
  preview.onOpenExternal({ rootDir: 'snippet', relPath: '1/snippet.ts', line: 1 });
  assert.equal(h.requests.filter((r) => r.type === 'open_local_file').length, openBefore);
  assert.ok(h.toasts.at(-1).includes('临时代码块'));

  // 报错栈悬停快览使用聚焦上下文行窗，避免一次灌入整文件 250 行。
  const hoverOpts = h.options('PathHoverPreviewController');
  const stackPromise = hoverOpts.onPathLineQuickLook({ path: 'src/a.ts', line: 20 });
  const stackReq = h.lastRequest('file_quicklook');
  assert.equal(stackReq.startLine, 17);
  assert.equal(stackReq.endLine, 28);
  await h.respond(stackReq, { payload: previewPayload() });
  await stackPromise;

  // Windows 反斜杠路径下「仅引用路径」应正确裁剪工作区根前缀。
  h.callbacks().onQuoteFilePathOnly({ filePath: 'C:\\work\\src\\b.ts', fileName: 'b.ts', line: 5 });
  assert.ok(h.editor.value.includes('@src/b.ts#L5'));

  // 极速切换面板点「引用摘要」应通过 quote_session_summary 拉取后端完整脱敏摘要。
  const sideOpts = h.options('SidebarSwitcherController');
  sideOpts.onAddQuoteChip({ id: 'tmp', kind: 'session_summary', conversationId: 'conv-z', label: '历史任务', content: '浅摘要', estTokens: 5, createdAtMs: 1 });
  const summaryReq = h.lastRequest('quote_session_summary');
  assert.equal(summaryReq.conversationId, 'conv-z');
  await h.respond(summaryReq, { ok: true, chip: { id: 'full-1', kind: 'session_summary', conversationId: 'conv-z', label: '历史任务', content: '完整脱敏交接摘要', estTokens: 30, createdAtMs: 2 } });
  assert.ok(h.editor.value.includes('完整脱敏交接摘要'));
  h.cleanup();
});

test('#68 消息选择器：七个导航圆点及相似名称不计轮次、不参与上下问定位', (t) => {
  const h = menuHarness(t, { onExportMarkdownUpTo: (p) => h.calls.push({ name: 'upTo', args: [p] }) }, true);
  const dots = Array.from({ length: 7 }, (_, i) => Object.assign(new ElementNode('button', { 'data-testid': 'conversation-navigator-turn' }), { order: i }));
  const message = Object.assign(new ElementNode('article', { 'data-testid': 'agent-response' }, '回答'), { order: 10 });
  h.doc.body.append(...dots, message);
  item(h.menu.buildContentMenu(message), '导出截至此处 Markdown').run(); assert.equal(h.payload('upTo').upToTurn, 1);
  const previous = Object.assign(new ElementNode('div', { 'data-testid': 'user-message' }, '上一问'), { order: 9 });
  const next = Object.assign(new ElementNode('div', { 'data-testid': 'user-message' }, '下一问'), { order: 11 });
  const misleading = Object.assign(new ElementNode('div', { 'data-testid': 'user-message-toolbar' }), { order: 9.5 });
  const button = Object.assign(new ElementNode('button', { 'data-testid': 'user-message' }), { order: 10.5 });
  h.doc.body.childNodes = []; h.doc.body.append(...dots, misleading, button, previous, message, next);
  const queried = []; const query = h.doc.querySelectorAll;
  h.doc.querySelectorAll = (selector) => { queried.push(selector); return query(selector); };
  const entries = h.menu.buildContentMenu(message);
  item(entries, '从此轮生成交接包').run(); assert.equal(h.payload('handoff').upToTurn, 1);
  item(entries, '导出截至此处 Markdown').run(); assert.equal(h.payload('upTo').upToTurn, 1);
  for (const label of ['跳到上一条用户提问', '跳到下一条用户提问']) item(entries, label).run();
  assert.ok(previous.scrolled); assert.ok(next.scrolled);
  for (const node of [...dots, misleading, button]) assert.equal(node.scrolled, undefined);
  assert.deepEqual(queried, ['[data-testid="agent-response"], [data-testid="user-message"]', '[data-testid="user-message"]', '[data-testid="user-message"]']);
  item(h.menu.buildContentMenu(next), '导出截至此处 Markdown').run(); assert.equal(h.payload('upTo').upToTurn, 2);
  assert.doesNotMatch(menuSource, /\[data-testid\*="turn"\]/);
});

test('#68 工具卡：四类真机节点及兼容节点全部可逆折叠，卸载恢复原状态', (t) => {
  const h = menuHarness(t, {}, true); const menu = new menus.PrismContextMenuController(h.menu.cb);
  const cards = ['worked-for-collapsible', 'step-plan-chip', 'artifact-card', 'changed-files-card', 'tool-result', 'thinking-card']
    .map((id) => new ElementNode('div', { 'data-testid': id }, id));
  const open = new ElementNode('details'); const closed = new ElementNode('details'); closed.open = false;
  open.append(closed); cards[0].append(open);
  const untouched = new ElementNode('p', {}, '普通正文');
  const message = new ElementNode('article', { 'data-testid': 'agent-response' }, ...cards, untouched);
  h.doc.body.append(message);
  for (let i = 0; i < 2; i++) {
    item(menu.buildContentMenu(message), '折叠本条工具卡片').run();
    for (const node of [...cards, open, closed]) assert.equal(node.classList.contains('agy-prism-tool-folded'), true);
    assert.equal(open.open, false); assert.equal(closed.open, false); assert.equal(untouched.classList.contains('agy-prism-tool-folded'), false);
    item(menu.buildContentMenu(message), '展开本条工具卡片').run();
    for (const node of [...cards, open, closed]) assert.equal(node.classList.contains('agy-prism-tool-folded'), false);
    assert.equal(open.open, true); assert.equal(closed.open, true);
  }
  item(menu.buildContentMenu(message), '折叠本条工具卡片').run(); menu.destroy();
  for (const node of [...cards, open, closed]) assert.equal(node.classList.contains('agy-prism-tool-folded'), false);
  assert.equal(open.open, true); assert.equal(closed.open, false);
});

test('#68 分区树右键：内部空白放行，叶子显式弹出完整菜单并复用可见原生选项', (t) => {
  const h = menuHarness(t, { getSessionTaxonomyContext: () => ({ folders: [{ id: 'f', projectKey: 'p', path: '研发' }], tags: [{ id: 't', name: '待办' }] }) }, true);
  const blank = new ElementNode('span', {}, '空白'); const tree = new ElementNode('div', { id: 'agy-prism-l2-sidebar-tree' }, blank);
  h.doc.body.append(new ElementNode('main', {}, tree));
  const native = event('contextmenu', blank); h.menu.handleContextMenu(native);
  assert.equal(native.defaultPrevented, false); assert.equal(h.menu.openMenuHost, undefined);
  let captured; const render = h.menu.renderMenu.bind(h.menu);
  h.menu.renderMenu = (entries, x, y) => { captured = entries; render(entries, x, y); };
  const cid = 'tree-conversation';
  h.menu.openSidebarConversationMenuAt({ conversationId: cid, title: '' }, 80, 90);
  for (const label of ['移动到分区', '标签管理', '置顶对话', '星标收藏', '复制交接包（Smart Handoff）', '导出完整 Markdown', '复制深链']) {
    item(captured, label); assert.ok(h.menu.openMenuHost.shadowRoot.innerHTML.includes(label));
  }
  assert.equal(h.menu.openMenuHost.shadowRoot.querySelector('.menu').style.left, '80px');
  assert.equal(h.menu.openMenuHost.shadowRoot.querySelector('.menu').style.top, '90px');
  item(captured, '复制交接包（Smart Handoff）').run(); assert.deepEqual(h.payload('handoff'), { conversationId: cid, title: cid.slice(0, 8) });
  item(captured, '复制深链').run(); assert.equal(h.copied.at(-1), `antigravity://conversation/${cid}`);
  assert.ok(!labels(captured).includes('更多原生选项…'));
  for (const attr of ['href', 'data-cascade-id', 'data-sidebar-row-id']) {
    const kebab = new ElementNode('button', { 'data-testid': 'conversation-kebab' });
    const row = new ElementNode('div', { 'data-testid': 'conversation-row-sidebar', ...(attr === 'href' ? {} : { [attr]: cid }) }, kebab);
    if (attr === 'href') row.append(new ElementNode('a', { href: `/c/${cid}` }, '原生标题'));
    h.doc.body.append(row);
    h.menu.openSidebarConversationMenuAt({ conversationId: cid, title: '树叶标题' }, 80, 90);
    item(captured, '更多原生选项…').run(); assert.equal(kebab.clicked, 1);
    item(captured, '导出完整 Markdown').run(); assert.deepEqual(h.payload('export'), { conversationId: cid, title: '树叶标题' });
    const rowEvent = event('contextmenu', row, { clientX: 80, clientY: 90 }); h.menu.handleContextMenu(rowEvent);
    assert.equal(rowEvent.defaultPrevented, true); row.remove();
  }
  h.menu.closeAll();
});

test('#68 分区树生命周期：清理遗留宿主节点，挂载与卸载均使用真实常量', async (t) => {
  const id = 'agy-prism-l2-sidebar-tree'; let stale;
  const h = await clientHarness(t, {}, '__AGY_PRISM_L2_CONFIG__', ({ doc }) => {
    stale = new ElementNode('div', { id }); doc.body.append(stale);
  });
  assert.equal(stale.isConnected, false); assert.equal(h.doc.getElementById(id), null);
  assert.match(clientSource.slice(clientSource.indexOf('const LEGACY_IDS'), clientSource.indexOf('function extractHostProjectLabelsFromSidebar')), /SIDEBAR_TREE_HOST_ID/);
  h.doc.body.append(new ElementNode('div', { id })); h.cleanup(); assert.equal(h.doc.getElementById(id), null);
});

test('#68 分区树接线：创建、重命名、删除成功后刷新，失败不刷新，右键透传完整坐标', async (t) => {
  const h = await clientHarness(t); const opts = h.options('SidebarSwitcherController');
  assert.equal(opts.sidebarTreeEnabled, true);
  for (const name of ['onRenameFolder', 'onDeleteFolder', 'onOpenSessionContextMenu', 'onRequestRefresh']) assert.equal(typeof opts[name], 'function');
  let opened; h.instances.get('PrismContextMenuController').openSidebarConversationMenuAt = (...args) => { opened = args; };
  opts.onOpenSessionContextMenu({ conversationId: 'conv-a', title: '标题', clientX: 101, clientY: 202 });
  assert.deepEqual(opened, [{ conversationId: 'conv-a', title: '标题' }, 101, 202]);
  for (const [callback, payload, expected] of [
    ['onCreateFolder', { name: '新分区', projectKey: 'p', parentId: null }, { action: 'create_folder', name: '新分区', projectKey: 'p', parentId: null }],
    ['onRenameFolder', { folderId: 'f', name: '改名', projectKey: 'p' }, { action: 'rename_folder', folderId: 'f', name: '改名' }],
    ['onDeleteFolder', { folderId: 'f', projectKey: 'p' }, { action: 'delete_folder', folderId: 'f' }]
  ]) for (const ok of [false, true]) {
    const before = h.requests.filter((r) => r.type === 'list_switcher_sessions').length;
    const pending = opts[callback](payload); const request = h.lastRequest('session_taxonomy');
    const { type, requestId, docGen, ...body } = request; assert.deepEqual(body, expected);
    await h.respond(request, { data: { ok } });
    assert.equal(h.requests.filter((r) => r.type === 'list_switcher_sessions').length, before + Number(ok));
    if (ok) await h.respond(h.lastRequest('list_switcher_sessions'), { data: { ok: true } });
    await pending;
  }
  const refresh = opts.onRequestRefresh(); await h.respond(h.lastRequest('list_switcher_sessions'), { data: { ok: true } }); await refresh;
});

test('#68 右键持久化：移动分区与切换标签成功后同步刷新，失败不刷新', async (t) => {
  const h = await clientHarness(t); const cb = h.callbacks();
  for (const [callback, payload] of [
    ['onMoveToFolder', { conversationId: 'conv-a', folderId: 'f', projectKey: 'p' }],
    ['onToggleTag', { conversationId: 'conv-a', nextTags: ['tag-a'] }]
  ]) for (const ok of [false, true]) {
    const count = h.requests.filter((r) => r.type === 'list_switcher_sessions').length;
    const pending = cb[callback](payload); const request = h.lastRequest('session_taxonomy');
    assert.equal(request.action, 'assign'); assert.equal(request.conversationId, 'conv-a');
    if (callback === 'onToggleTag') assert.deepEqual(request.tags, ['tag-a']); else assert.equal(request.folderId, 'f');
    await h.respond(request, { data: { ok } });
    assert.equal(h.requests.filter((r) => r.type === 'list_switcher_sessions').length, count + Number(ok));
    if (ok) await h.respond(h.lastRequest('list_switcher_sessions'), { data: { ok: true } }); await pending;
  }
});

test('#68 首屏预拉：300ms 合并缓存、原生 rfd Fiber 和后端项目名，采用当前路由', async (t) => {
  const h = await clientHarness(t, { workspaceUx: { taxonomyEnabled: true, sidebarBadgesEnabled: false, quickSwitcherEnabled: false, edgeDockEnabled: false } });
  await h.win.__agyPrismLayer2RunAction({ type: 'switcher_sessions_result', data: { ok: true, projectLabels: { cached: '缓存项目', p: '旧名称' } } });
  const row = new ElementNode('div', { 'data-testid': 'conversation-row-sidebar' });
  const sidebar = new ElementNode('aside', { 'data-testid': 'conversation-list-sidebar' }, row);
  const scroll = new ElementNode('div', { 'data-sidebar-scroll-container': 'true' }); h.doc.body.append(sidebar, scroll);
  const items = Object.freeze([{ id: 'header-p', label: '原生名称' }, { projectId: 'host', label: ' 宿主项目 ' },
    { id: 'ordinary-session', label: '不是分组' }, { id: 'header-', label: '空键' }, { id: 'header-empty', label: ' ' },
    ...['__proto__', 'constructor', 'prototype'].flatMap((id) => [{ id: `header-${id}`, label: '拒绝' }, { projectId: id, label: '拒绝' }]), null]);
  sidebar.__reactFiber$rfd = Object.freeze({ memoizedProps: { items } });
  scroll.__reactFiber$rfd = { memoizedProps: { items: [{ projectId: 'scroll', label: '滚动容器' }] } };
  let fiber = { memoizedProps: { items: [{ id: 'header-boundary', label: '三十层内' }] },
    return: { memoizedProps: { items: [{ id: 'header-too-deep', label: '不可读取' }] } } };
  for (let i = 0; i < 29; i++) fiber = { return: fiber };
  row.__reactFiber$rfd = fiber;
  assert.equal(h.requests.some((r) => r.type === 'list_switcher_sessions'), false);
  h.flush(300); const request = h.lastRequest('list_switcher_sessions');
  await h.respond(request, { data: { ok: true, rootDir: '/work', activeConversationId: 'stale-route', sessions: [],
    projectLabels: { p: '后端新名称', backend: '后端项目' } } });
  const data = h.instances.get('SidebarSwitcherController').data;
  assert.deepEqual(data.projectLabels, { cached: '缓存项目', p: '后端新名称', host: '宿主项目', scroll: '滚动容器', boundary: '三十层内', backend: '后端项目' });
  assert.deepEqual(data.hostProjects, ['host', 'scroll'], '应同步提取宿主侧栏活跃项目键用于透出 0 会话新项目');
  assert.equal(data.activeConversationId, 'conversation-a'); assert.equal({}.polluted, undefined);
  assert.equal(sidebar.__reactFiber$rfd.memoizedProps.items, items);
  sidebar.remove(); scroll.remove();
  await h.win.__agyPrismLayer2RunAction({ type: 'switcher_sessions_result', data: { ok: true, taxonomy: taxonomyStore() } });
  assert.deepEqual(h.instances.get('SidebarSwitcherController').data.projectLabels, data.projectLabels);
  assert.deepEqual(h.instances.get('SidebarSwitcherController').data.hostProjects, ['host', 'scroll'], '侧栏暂未命中 Fiber 时应保留已有宿主活跃项目列表');
  h.flush(300); assert.equal(h.requests.filter((r) => r.type === 'list_switcher_sessions').length, 1);
});

test('#68 活跃会话：遥测拉取和编辑器锚点同步均跟随 SPA 路由，空白新会话清除高亮', async (t) => {
  const h = await clientHarness(t); const side = h.instances.get('SidebarSwitcherController');
  assert.equal(side.data.activeConversationId, 'conversation-a');
  h.win.location.pathname = '/c/conversation-b'; h.flush(120); assert.equal(side.data.activeConversationId, 'conversation-b');
  const observer = h.observers.find((o) => o.target === h.doc.body && o.options?.childList && o.options?.subtree);
  assert.ok(observer);
  for (const [path, active] of [['/c/conversation-c', 'conversation-c'], ['/', '']]) {
    h.win.location.pathname = path; observer.callback([{ target: h.composer, addedNodes: [] }]); h.flush(260);
    assert.equal(side.data.activeConversationId, active);
  }
});

function assertNoExternalConversation(h) {
  assert.equal(h.created.some((node) => node.tagName === 'A'), false, '切页不得新建外链');
  assert.equal(h.doc.querySelectorAll('a').some((link) => link.getAttribute('href')?.startsWith('antigravity://conversation/') && link.clicked), false);
  assert.doesNotMatch(clientSource.slice(clientSource.indexOf('const switchSession ='), clientSource.indexOf('const copyHandoff =')), /antigravity:\/\/conversation\//);
}

test('#68 SPA 视口内：优先行标识内层链接，其次精确路径，保留原生点击', async (t) => {
  const h = await clientHarness(t); const opts = h.options('SidebarSwitcherController');
  const direct = new ElementNode('a', { href: '/c/visible-conversation' });
  const exact = new ElementNode('a', { href: '/c/row-conversation' });
  const inner = new ElementNode('a', { href: '/c/placeholder' });
  const row = new ElementNode('div', { 'data-cascade-id': 'row-conversation' }, inner);
  const prefix = new ElementNode('a', { href: '/c/visible-conversation-suffix' });
  h.doc.body.append(prefix, direct, exact, row);
  for (const [cid, link] of [['visible-conversation', direct], ['row-conversation', inner]]) {
    link.onClick = () => { h.win.location.pathname = `/c/${cid}`; };
    opts.onSwitchSession(cid); assert.equal(link.clicked, 1);
    assert.equal(h.instances.get('SidebarSwitcherController').data.activeConversationId, cid);
    h.flush(60); assert.equal(h.lastRequest('pull_metrics').conversationId, cid);
  }
  assert.equal(exact.clicked, undefined); assert.equal(prefix.clicked, undefined);
  assert.deepEqual(h.historyCalls, []); assert.deepEqual(h.popstates, []); assertNoExternalConversation(h);
});

test('#68 SPA 视口外：Fiber 路由四种函数保留接收者绑定，只传目标路径', async (t) => {
  for (const kind of ['navigate', 'router.push', 'history.push', 'onNavigate']) await t.test(kind, async (sub) => {
    const h = await clientHarness(sub); const link = new ElementNode('a', { href: '/c/existing-conversation' }); h.doc.body.append(link);
    const calls = []; const owner = { marker: kind }; const props = {};
    const navigate = function (...args) { assert.equal(this, owner); calls.push(args); h.win.location.pathname = args[0]; };
    if (kind.includes('.')) { const [key, method] = kind.split('.'); owner[method] = navigate; props[key] = owner; }
    else owner[kind] = navigate;
    let fiber = { memoizedProps: kind.includes('.') ? props : owner };
    for (let i = 0; i < 23; i++) fiber = { return: fiber };
    link.__reactFiber$rfd = fiber;
    h.options('SidebarSwitcherController').onSwitchSession('offscreen-conversation');
    assert.deepEqual(calls, [['/c/offscreen-conversation']]); assert.equal(link.clicked, undefined);
    assert.equal(h.win.location.pathname, '/c/offscreen-conversation');
    assert.equal(h.instances.get('SidebarSwitcherController').data.activeConversationId, 'offscreen-conversation');
    h.flush(60); assert.equal(h.lastRequest('pull_metrics').conversationId, 'offscreen-conversation');
    assert.deepEqual(h.historyCalls, []); assert.deepEqual(h.popstates, []); assertNoExternalConversation(h);
  });
});

test('#68 SPA 回退：失败导航、跨域候选与超深 Fiber 均使用同源历史事件，兼容缺失 PopStateEvent', async (t) => {
  for (const hasPopStateEvent of [true, false]) await t.test(String(hasPopStateEvent), async (sub) => {
    const h = await clientHarness(sub); if (!hasPopStateEvent) globalThis.PopStateEvent = undefined;
    const link = new ElementNode('a', { href: '/c/existing-conversation' });
    const external = new ElementNode('a', { href: 'https://elsewhere.test/c/offscreen-conversation' });
    const externalRow = new ElementNode('div', { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': 'offscreen-conversation' }, external);
    const calls = [];
    link.__reactProps$rfd = { navigate(path) { calls.push(path); return Promise.reject(new Error('路由已卸载')); }, onNavigate() {} };
    let fiber = { memoizedProps: { navigate() { assert.fail('不得超过二十四层'); } } };
    for (let i = 0; i < 24; i++) fiber = { return: fiber };
    link.__reactFiber$rfd = fiber; external.__reactFiber$rfd = { memoizedProps: { navigate() { assert.fail('不得调用跨域路由'); } } };
    h.doc.body.append(externalRow, link);
    h.options('SidebarSwitcherController').onSwitchSession('offscreen-conversation'); await microtasks();
    assert.deepEqual(calls, ['/c/offscreen-conversation']);
    assert.deepEqual(h.historyCalls, [[null, '', '/c/offscreen-conversation']]); assert.equal(h.win.location.origin, 'https://host.test');
    assert.equal(h.popstates.length, 1); assert.equal(h.popstates[0].type, 'popstate');
    assert.equal(h.popstates[0] instanceof (hasPopStateEvent ? PopStateEvent : Event), true);
    assert.equal(external.clicked, undefined); assert.equal(link.clicked, undefined);
    assert.equal(h.instances.get('SidebarSwitcherController').data.activeConversationId, 'offscreen-conversation');
    h.flush(60); assert.equal(h.lastRequest('pull_metrics').conversationId, 'offscreen-conversation'); assertNoExternalConversation(h);
  });
});

test('#68 SPA 校验：拒绝空值、路径与控制字符，无锚点仍可切页，缺失历史接口不创建外链', async (t) => {
  const h = await clientHarness(t); const switchSession = h.options('SidebarSwitcherController').onSwitchSession;
  for (const cid of ['', ' ', null, undefined, '/bad', 'bad/id', 'bad\\id', '\nconversation', 'bad\u0000id', 'bad\u007fid', '.', '..']) switchSession(cid);
  assert.deepEqual(h.historyCalls, []); assert.equal(h.instances.get('SidebarSwitcherController').data.activeConversationId, 'conversation-a');
  switchSession('对话 ?#%'); assert.deepEqual(h.historyCalls, [[null, '', '/c/' + encodeURIComponent('对话 ?#%')]]);
  assert.equal(h.win.location.pathname, '/c/' + encodeURIComponent('对话 ?#%'));
  delete h.win.history.pushState; switchSession('another-conversation');
  assert.equal(h.historyCalls.length, 1); assertNoExternalConversation(h);
});

test('#68 Review 边界回归：普通会话行不污染 projectLabels、跨项目右键归属精确、同源完整 URL 参与 Fiber 路由、空 cid 菜单守卫与限定轮次排除干扰节点', async (t) => {
  const mh = menuHarness(t, {}, true);
  mh.menu.openSidebarConversationMenuAt({ conversationId: '   ', title: '空ID' }, 40, 40);
  assert.equal(mh.menu.openMenuHost, undefined);

  const h = await clientHarness(t);
  // 1. 虚拟列表普通会话行带 id + projectId + label 时不得污染真实项目名
  const row = new ElementNode('div', { 'data-testid': 'conversation-row-sidebar' });
  row.__reactFiber$rfd = { memoizedProps: { items: [
    { type: 'header', id: 'header-proj-a', label: '真实项目A' },
    { type: 'conversation', id: 'conv-1', projectId: 'proj-a', label: '某条对话标题' },
    { id: 'conv-2', projectId: 'proj-a', label: '无类型但非header的会话行' }
  ] } };
  h.doc.body.append(row);
  await h.win.__agyPrismLayer2RunAction({ type: 'switcher_sessions_result', data: {
    ok: true, activeProject: 'proj-active',
    sessions: [{ conversationId: 'conv-other', title: '其他项目会话', projectId: 'proj-other' }],
    taxonomy: taxonomyStore({ folders: [{ id: 'f-other', name: '独立分区', projectKey: 'proj-other', parentId: null }] })
  } });
  assert.equal(h.instances.get('SidebarSwitcherController').data.projectLabels['proj-a'], '真实项目A');

  // 2. 跨项目会话通过 projectId 正确归属，而非误落到 activeProject
  const ctx = h.callbacks().getSessionTaxonomyContext('conv-other');
  assert.equal(ctx.projectKey, 'proj-other');
  assert.equal(ctx.session.projectKey, 'proj-other');

  // 3. 侧栏行内的同源完整 URL 锚点同样参与 Fiber 路由探测
  const fullOriginLink = new ElementNode('a', { href: 'https://host.test/c/existing-conv' });
  const navCalls = [];
  fullOriginLink.__reactFiber$rfd = { memoizedProps: { navigate(path) { navCalls.push(path); h.win.location.pathname = path; } } };
  h.doc.body.append(new ElementNode('div', { 'data-testid': 'conversation-row-sidebar' }, fullOriginLink));
  h.options('SidebarSwitcherController').onSwitchSession('remote-target');
  assert.deepEqual(navCalls, ['/c/remote-target']);

  // 4. 限定轮次交接排除 user-message-toolbar 与 BUTTON 干扰节点
  h.doc.body.append(
    new ElementNode('div', { 'data-testid': 'user-message-toolbar' }, '干扰工具栏'),
    new ElementNode('button', { 'data-testid': 'user-message' }, '导航按钮'),
    new ElementNode('article', { 'data-testid': 'user-message' }, '真实第一问'),
    new ElementNode('article', { 'data-testid': 'agent-response' }, '真实第一答'),
    new ElementNode('article', { 'data-testid': 'user-message' }, '真实第二问')
  );
  h.callbacks().onCopyHandoff({ conversationId: 'conversation-a', title: '会话', upToTurn: 1 });
  await microtasks();
  assert.ok(h.copied.at(-1).includes('真实第一问'));
  assert.ok(h.copied.at(-1).includes('真实第一答'));
  assert.ok(!h.copied.at(-1).includes('干扰工具栏'));
  assert.ok(!h.copied.at(-1).includes('导航按钮'));
  assert.ok(!h.copied.at(-1).includes('真实第二问'));
  h.cleanup();
});

const URL_MENU_LABELS = ['在内置浏览器中打开', '在默认浏览器中打开', '复制 URL 地址'];
const URL_RECT = { left: 20, top: 30, right: 220, bottom: 50, width: 200, height: 20 };

// 只模拟光标与范围读操作，保留文本节点身份以检查宿主正文没有被改写。
function setUrlCaret(doc, node, offset, options = {}) {
  const ranges = [];
  delete doc.caretRangeFromPoint;
  delete doc.caretPositionFromPoint;
  if (options.position) doc.caretPositionFromPoint = () => ({ offsetNode: node, offset });
  else doc.caretRangeFromPoint = () => ({ startContainer: node, startOffset: offset });
  doc.createRange = () => {
    const range = { setStart(startNode, startOffset) { this.start = [startNode, startOffset]; },
      setEnd(endNode, endOffset) { this.end = [endNode, endOffset]; }, getClientRects: () => options.rects ?? [URL_RECT] };
    ranges.push(range); return range;
  };
  return ranges;
}

function appendUrlLink(h, href = 'https://www.example.com/docs') {
  const text = new TextNode('文档链接');
  const target = new ElementNode('span', {}, text);
  const link = new ElementNode('a', { href }, target);
  const message = new ElementNode('article', { 'data-testid': 'agent-response' }, link);
  h.doc.body.append(message);
  return { message, link, target, text };
}

test('#109 URL 规范化：仅 HTTP(S)、长度与控制字符边界、成对括号和循环剥离句末标点', () => {
  const normalize = menus.normalizeHttpUrl;
  for (const [raw, expected] of [
    ['  HTTP://WWW.Example.COM:80/docs  ', 'http://www.example.com/docs'],
    ['https://example.com', 'https://example.com/'],
    ['https://example.com:8443/docs?q=1#section', 'https://example.com:8443/docs?q=1#section'],
    ['https://en.wikipedia.org/wiki/Foo_(bar)', 'https://en.wikipedia.org/wiki/Foo_(bar)'],
    ['https://en.wikipedia.org/wiki/Foo_(bar))).。', 'https://en.wikipedia.org/wiki/Foo_(bar)'],
    ['https://example.com/a[1]', 'https://example.com/a[1]'],
    ['https://example.com/a[1]]。)', 'https://example.com/a[1]'],
    ['https://example.com/a{1}}！', 'https://example.com/a%7B1%7D'],
    ['https://example.com/a(b[c]{d})。', 'https://example.com/a(b[c]%7Bd%7D)'],
    ['https://example.com/路径。', 'https://example.com/%E8%B7%AF%E5%BE%84'],
    ['https://[::1]:8080/a', 'https://[::1]:8080/a']
  ]) assert.equal(normalize(raw), expected, raw);
  const punctuation = `.,;:!?'">。，；：！？、’”》」』】）`;
  for (const suffix of [...punctuation, punctuation, ')]}。))!!']) {
    assert.equal(normalize(`https://example.com/path${suffix}`), 'https://example.com/path', suffix);
  }
  const invalid = ['', '   ', 'file:///a.ts', 'javascript:alert(1)', 'data:text/html,test', 'mailto:a@example.com',
    'conversation:abc', 'sidecar:abc', 'customization:abc', 'antigravity://conversation/abc', '/c/abc', '#hash',
    '//example.com', 'https:example.com', 'https:/example.com', 'http://', 'https://:443/path', 'https://[invalid]',
    'https://example.com:99999', 'https://exa mple.com', 'https://example.com/a b', 'https://example.com/\u00a0b'];
  for (const raw of invalid) assert.equal(normalize(raw), null, raw);
  for (const code of [...Array.from({ length: 32 }, (_, i) => i), 127]) {
    assert.equal(normalize(`https://example.com/a${String.fromCharCode(code)}b`), null, `控制字符 ${code}`);
  }
  const max = 'https://example.com/' + 'a'.repeat(4096 - 'https://example.com/'.length);
  assert.equal(normalize(max), max);
  assert.equal(normalize(`${max}a`), null);
  assert.equal(normalize(`${max}.`), null);
});

test('#109 主机提示：去除 www、保留端口、24 字边界与解析失败回退', () => {
  assert.equal(menus.formatUrlHostHint('https://WWW.Example.com:8443/a'), 'example.com:8443');
  assert.equal(menus.formatUrlHostHint('https://www.example.com/a?www=1'), 'example.com');
  const exact = `${'a'.repeat(20)}.com`; const long = `${'a'.repeat(21)}.com`;
  assert.equal(menus.formatUrlHostHint(`https://${exact}`), exact);
  assert.equal(menus.formatUrlHostHint(`https://${long}`), `${long.slice(0, 23)}…`);
  assert.equal(menus.formatUrlHostHint(`https://${long}`).length, 24);
  for (const raw of ['', 'not a url', '/c/abc']) assert.equal(menus.formatUrlHostHint(raw), '');
});

test('#109 链接提取：原始 href、文本目标与内部链接立即放行，不被选区或光标猜测覆盖', (t) => {
  const h = installEnvironment(t, true); const { link, target, text } = appendUrlLink(h, ' HTTPS://EXAMPLE.COM/docs。 ');
  for (const node of [link, target, text]) assert.equal(menus.extractConversationUrlAtPoint(node, 40, 40), 'https://example.com/docs');
  h.select('https://selection.example.com');
  const fallback = new ElementNode('p', {}, 'https://fallback.example.com'); link.parentElement.append(fallback);
  setUrlCaret(h.doc, fallback.childNodes[0], 5);
  for (const href of ['/c/123', '#hash', 'file:///a.ts', 'javascript:alert(1)', 'mailto:a@example.com', 'sidecar:abc', '']) {
    link.setAttribute('href', href); link.href = 'https://host.test/c/123';
    assert.equal(menus.extractConversationUrlAtPoint(target, 40, 40, h.doc, { allowSelectionFallback: true }), null, href);
  }
  assert.equal(target.childNodes[0], text);
  assert.equal(text.textContent, '文档链接');
  for (const invalid of [null, {}, h.doc, new TextNode('https://example.com')]) {
    assert.equal(menus.extractConversationUrlAtPoint(invalid, 40, 40, h.doc, { allowSelectionFallback: true }), null);
  }
});

test('#109 区域限制：所有对话容器可命中，侧栏、输入区、宿主菜单与插件浮层一律排除', (t) => {
  const h = installEnvironment(t, true);
  const containers = ['conversation-view', 'agent-response', 'assistant-message', 'user-message', 'user-message-content',
    'worked-for-collapsible', 'step-plan-chip', 'artifact-card', 'changed-files-card'];
  for (const [tag, attrs] of [...containers.map((id) => ['div', { 'data-testid': id }]), ['article', {}], ['div', { class: 'prose' }], ['main', {}]]) {
    const link = new ElementNode('a', { href: 'https://example.com' });
    h.doc.body.append(new ElementNode(tag, attrs, link));
    assert.equal(menus.extractConversationUrlAtPoint(link, 40, 40), 'https://example.com/');
  }
  const excluded = [['aside', {}], ['nav', {}], ['header', {}], ['input', {}], ['textarea', {}], ['select', {}],
    ['div', { contenteditable: 'true' }], ['div', { 'data-lexical-editor': 'true' }], ['div', { class: 'surface-composer-card' }],
    ...['agent-input-box', 'conversation-list-sidebar', 'sidebar'].map((id) => ['div', { 'data-testid': id }]),
    ['div', { 'data-base-ui-portal': '' }], ...['menu', 'listbox', 'dialog'].map((role) => ['div', { role }]),
    ['div', { id: 'agy-prism-custom-overlay' }], ['span', { 'data-uri': 'file:///work/a.ts' }]];
  h.select('https://selection.example.com');
  const main = new ElementNode('main'); h.doc.body.append(main);
  for (const [tag, attrs] of excluded) {
    const link = new ElementNode('a', { href: 'https://example.com' }, 'https://example.com');
    const parent = new ElementNode(tag, attrs, link); main.append(parent);
    assert.equal(menus.extractConversationUrlAtPoint(link, 40, 40, h.doc, { allowSelectionFallback: true }), null, JSON.stringify([tag, attrs]));
    setUrlCaret(h.doc, link.childNodes[0], 5);
    assert.equal(menus.extractConversationUrlAtPoint(main, 40, 40, h.doc), null, `光标父节点 ${JSON.stringify([tag, attrs])}`);
    parent.remove();
  }
  const outside = new ElementNode('a', { href: 'https://example.com' }); h.doc.body.append(outside);
  assert.equal(menus.extractConversationUrlAtPoint(outside, 40, 40, h.doc, { allowSelectionFallback: true }), null);
});

test('#109 裸文本：用户气泡与代码块、两种光标 API、多链接与剥离后的字符边界，正文零改写', (t) => {
  const h = installEnvironment(t, true);
  for (const position of [false, true]) for (const inCode of [false, true]) {
    const first = 'https://example.com/a[1]'; const second = 'HTTP://second.test/路径';
    const text = new TextNode(`查看 ${first}。 后续 ${second}!!`);
    const target = new ElementNode(inCode ? 'code' : 'span', {}, text);
    const message = new ElementNode('div', { 'data-testid': inCode ? 'agent-response' : 'user-message-content' },
      inCode ? new ElementNode('pre', {}, target) : target);
    h.doc.body.append(message); const original = text.textContent;
    for (const [raw, expected] of [[first, first], [second, 'http://second.test/%E8%B7%AF%E5%BE%84']]) {
      const start = original.indexOf(raw); const end = start + raw.length;
      for (const offset of [start, start + 4, end]) {
        const ranges = setUrlCaret(h.doc, text, offset, { position });
        assert.equal(menus.extractConversationUrlAtPoint(text, 40, 40, h.doc), expected);
        assert.deepEqual(ranges[0].start, [text, start]); assert.deepEqual(ranges[0].end, [text, end]);
      }
      for (const offset of [start - 1, end + 1]) {
        setUrlCaret(h.doc, text, offset, { position });
        assert.equal(menus.extractConversationUrlAtPoint(target, 40, 40, h.doc), null);
      }
    }
    assert.equal(target.childNodes.length, 1); assert.equal(target.childNodes[0], text); assert.equal(text.textContent, original);
    assert.equal(target.querySelector('a'), null);
    message.remove();
  }
});

test('#118 裸文本 URL：保留内层成对括号，剥离外围闭括号，Range 精确覆盖地址', (t) => {
  const h = installEnvironment(t, true);
  const cases = [
    ['裸文本地址 https://example.com/docs/guide_(v2). 请查阅', 'https://example.com/docs/guide_(v2)'],
    ['(https://en.wikipedia.org/wiki/Foo_(bar))', 'https://en.wikipedia.org/wiki/Foo_(bar)'],
    ['[https://example.com/a[1]]', 'https://example.com/a[1]'],
    // URL 标准会编码花括号，但 Range 仍按宿主原文的字符位置计算。
    ['{https://example.com/a{1}}', 'https://example.com/a{1}', 'https://example.com/a%7B1%7D']
  ];
  for (const [content, rawUrl, expected = rawUrl] of cases) {
    const text = new TextNode(content); const target = new ElementNode('p', {}, text);
    const message = new ElementNode('main', {}, target); h.doc.body.append(message);
    const start = content.indexOf(rawUrl); const end = start + rawUrl.length;
    for (const position of [false, true]) {
      for (const offset of [start + 4, end - 1, end]) {
        const ranges = setUrlCaret(h.doc, text, offset, { position });
        assert.equal(menus.extractConversationUrlAtPoint(target, 40, 40, h.doc), expected, content);
        assert.equal(ranges.length, 1);
        assert.deepEqual(ranges[0].start, [text, start]); assert.deepEqual(ranges[0].end, [text, end]);
      }
      setUrlCaret(h.doc, text, end + 1, { position });
      assert.equal(menus.extractConversationUrlAtPoint(target, 40, 40, h.doc), null, content);
    }
    message.remove();
  }
});

test('#109 裸 URL 几何命中：行尾空白和远端点击拒绝，逐行矩形容差严格限制为 6px', (t) => {
  const h = installEnvironment(t, true); const url = 'https://example.com/docs'; const text = new TextNode(url);
  const target = new ElementNode('p', {}, text); h.doc.body.append(new ElementNode('main', {}, target));
  for (const [x, y, hit] of [[40, 40, true], [14, 24, true], [226, 56, true], [13, 40, false], [227, 40, false],
    [40, 23, false], [40, 57, false], [900, 40, false], [40, 800, false]]) {
    setUrlCaret(h.doc, text, url.length);
    assert.equal(menus.extractConversationUrlAtPoint(target, x, y, h.doc), hit ? url : null, `${x}/${y}`);
  }
  for (const rects of [[], [{ ...URL_RECT, width: 0, height: 0 }]]) {
    setUrlCaret(h.doc, text, url.length, { rects });
    assert.equal(menus.extractConversationUrlAtPoint(target, 40, 40, h.doc), null);
  }
  setUrlCaret(h.doc, text, url.length, { rects: [{ ...URL_RECT, top: 5, bottom: 15 }, { ...URL_RECT, top: 80, bottom: 100 }] });
  assert.equal(menus.extractConversationUrlAtPoint(target, 40, 90, h.doc), url);
  assert.equal(menus.extractConversationUrlAtPoint(target, 40, 40, h.doc), null);
  delete h.doc.createRange;
  assert.equal(menus.extractConversationUrlAtPoint(target, 40, 40, h.doc), url);
  h.doc.createRange = () => ({ setStart() {}, setEnd() {} });
  assert.equal(menus.extractConversationUrlAtPoint(target, 40, 40, h.doc), url);
  h.doc.caretRangeFromPoint = () => ({ startContainer: target, startOffset: 0 });
  assert.equal(menus.extractConversationUrlAtPoint(target, 40, 40, h.doc), null);
});

test('#109 右键选区回退：显式启用且整个选区为单个 URL，默认读取所属文档选区', (t) => {
  const h = installEnvironment(t, true); const target = new ElementNode('p', {}, '普通正文');
  h.doc.body.append(new ElementNode('main', {}, target));
  h.select(' https://example.com/docs。 ');
  assert.equal(menus.extractConversationUrlAtPoint(target, 40, 40, h.doc), null);
  assert.equal(menus.extractConversationUrlAtPoint(target, 40, 40, h.doc, { allowSelectionFallback: false }), null);
  assert.equal(menus.extractConversationUrlAtPoint(target, 40, 40, h.doc, { allowSelectionFallback: true }), 'https://example.com/docs');
  for (const text of ['查看 https://example.com', 'https://example.com 两个词', 'https://example.com https://second.test',
    'https://example.com\nhttps://second.test', 'file:///a.ts', '/c/abc']) {
    h.select(text); assert.equal(menus.extractConversationUrlAtPoint(target, 40, 40, h.doc, { allowSelectionFallback: true }), null, text);
  }
  h.doc.defaultView = { getSelection: () => ({ toString: () => 'https://document.test' }) };
  h.select('https://window.test');
  assert.equal(menus.extractConversationUrlAtPoint(target, 40, 40, h.doc, { allowSelectionFallback: true }), 'https://document.test/');
  h.doc.defaultView.getSelection = () => null;
  assert.equal(menus.extractConversationUrlAtPoint(target, 40, 40, h.doc, { allowSelectionFallback: true }), 'https://window.test/');
});

test('#109 Fiber 能力：120 层上限、两类 Fiber 标记、三处上下文读取与方法绑定', async (t) => {
  const h = await clientHarness(t); const calls = [];
  const context = { openUrlInBrowserPane(url) { assert.equal(this, context); calls.push(['pane', url]); },
    openUrlInPreview() { assert.fail('优先使用内置浏览器能力'); },
    openLinkTarget(url) { assert.equal(this, context); calls.push(['external', url]); } };
  for (const key of ['__reactFiber$url', '__reactInternalInstance$url']) {
    for (const props of [{ memoizedProps: { value: context } }, { memoizedProps: context }, { pendingProps: { value: context } }]) {
      const anchor = new ElementNode('span');
      let fiber = props;
      for (let i = 0; i < 119; i++) fiber = { return: fiber };
      anchor[key] = fiber;
      const opener = h.findBrowserPaneOpener(anchor);
      opener.openInBrowserPane('https://example.com'); opener.openLinkTarget('https://example.com');
      assert.deepEqual(calls.splice(0), [['pane', 'https://example.com'], ['external', 'https://example.com']]);
      anchor[key] = { return: fiber };
      assert.deepEqual(h.findBrowserPaneOpener(anchor), {}, '超过 120 层的能力不得命中');
    }
  }
  const preview = { openUrlInPreview(url) { assert.equal(this, preview); calls.push(['preview', url]); } };
  const anchor = new ElementNode('span'); anchor.__reactFiber$url = { memoizedProps: { value: preview } };
  h.findBrowserPaneOpener(anchor).openInBrowserPane('https://preview.test');
  assert.deepEqual(calls.splice(0), [['preview', 'https://preview.test']]);
  const cycle = {}; cycle.return = cycle; anchor.__reactFiber$url = cycle;
  assert.deepEqual(h.findBrowserPaneOpener(anchor), {}, '异常循环也受深度上限限制');
});

test('#109 Fiber 锚点：按序去重、显式不可用不调用内置能力，默认浏览器可独立保留', async (t) => {
  const h = await clientHarness(t); const calls = [];
  const disabled = { isBrowserPaneAvailable: false,
    openUrlInBrowserPane() { assert.fail('不可用内置浏览器不应调用'); }, openUrlInPreview() { assert.fail('不可用预览不应调用'); },
    openLinkTarget(url) { assert.equal(this, disabled); calls.push(['external', url]); } };
  const start = new ElementNode('span'); start.__reactFiber$url = { memoizedProps: { value: disabled } };
  const opener = h.findBrowserPaneOpener(start);
  assert.equal(opener.openInBrowserPane, undefined); opener.openLinkTarget('https://example.com');
  assert.deepEqual(calls.splice(0), [['external', 'https://example.com']]);
  const ids = ['agent-response', 'agent-input-box', 'toggle-aux-sidebar', 'aux-pane-split'];
  const anchors = ids.map((id) => {
    const anchor = new ElementNode('div', { 'data-testid': id });
    const value = { openUrlInPreview(url) { assert.equal(this, value); calls.push([id, url]); } };
    anchor.__reactFiber$url = { memoizedProps: { value } }; h.doc.body.append(anchor); return anchor;
  });
  for (let i = 0; i < anchors.length; i++) {
    const next = h.findBrowserPaneOpener(start);
    next.openInBrowserPane('https://example.com'); next.openLinkTarget('https://example.com');
    assert.deepEqual(calls.splice(0), [[ids[i], 'https://example.com'], ['external', 'https://example.com']]);
    anchors[i].remove();
  }
  const duplicate = new ElementNode('div', { 'data-testid': 'agent-response' }); let reads = 0;
  Object.defineProperty(duplicate, '__reactFiber$url', { enumerable: true, get() { reads++; return {}; } }); h.doc.body.append(duplicate);
  assert.deepEqual(h.findBrowserPaneOpener(duplicate), {}); assert.equal(reads, 1);
  duplicate.remove();
  const first = { openUrlInBrowserPane() { calls.push('start'); }, openLinkTarget() {} };
  start.__reactFiber$url = { memoizedProps: { value: first } };
  h.doc.body.append(anchors[0]); h.findBrowserPaneOpener(start).openInBrowserPane('https://example.com');
  assert.deepEqual(calls, ['start']);
});

test('#109 左键：内置浏览器优先且同步截断导航，裸 URL 与文本目标保持原节点', async (t) => {
  const h = await clientHarness(t); const calls = []; const { link, target, text } = appendUrlLink(h, 'HTTPS://WWW.Example.com/docs。');
  const context = { openUrlInBrowserPane(url) { assert.equal(this, context); calls.push(url); return Promise.resolve(); } };
  target.__reactFiber$url = { memoizedProps: { value: context } };
  h.win.electronNative = { openExternal() { assert.fail('内置浏览器成功后不应调用默认浏览器'); } };
  let hostClicks = 0; const nativeClick = () => { hostClicks++; }; h.doc.addEventListener('click', nativeClick);
  t.after(() => h.doc.removeEventListener('click', nativeClick));
  const click = event('click', target, { clientX: 40, clientY: 40 }); h.doc.dispatchEvent(click);
  assert.equal(click.defaultPrevented, true); assert.equal(click.stopped, true); assert.equal(hostClicks, 0);
  await microtasks(); assert.deepEqual(calls, ['https://www.example.com/docs']);
  assert.equal(h.toasts.at(-1), '已在内置浏览器打开 example.com');
  assert.equal(target.childNodes[0], text); assert.equal(target.parentElement, link);
  const bare = new TextNode('参考 https://bare.test/docs。');
  const bubble = new ElementNode('div', { 'data-testid': 'user-message-content' }, bare); h.doc.body.append(bubble);
  bubble.__reactFiber$url = { pendingProps: { value: context } };
  setUrlCaret(h.doc, bare, 8);
  const bareClick = event('click', bare, { clientX: 40, clientY: 40 }); h.doc.dispatchEvent(bareClick);
  assert.equal(bareClick.defaultPrevented, true); assert.equal(bareClick.stopped, true);
  await microtasks(); assert.equal(calls.at(-1), 'https://bare.test/docs');
  assert.equal(bubble.childNodes[0], bare); assert.equal(bare.textContent, '参考 https://bare.test/docs。');
  const whitespace = event('click', bubble, { clientX: 900, clientY: 40 }); h.doc.dispatchEvent(whitespace);
  await microtasks(); assert.equal(whitespace.defaultPrevented, false); assert.equal(calls.length, 2);
  assert.equal(hostClicks, 1);
});

test('#109 修饰点击：⌘/Ctrl 直达原生默认浏览器，按序处理 false、抛错、拒绝与窗口拦截', async (t) => {
  const h = await clientHarness(t); const { target } = appendUrlLink(h); const calls = [];
  const throwError = () => { throw new Error('拒绝打开'); };
  const reject = () => Promise.reject(new Error('异步拒绝打开'));
  const scenarios = [
    { name: '原生空返回', native: () => undefined, expected: ['native'], ok: true },
    { name: '原生异步成功', native: () => Promise.resolve(true), expected: ['native'], ok: true },
    { name: '原生拒绝后宿主成功', native: () => false, link: () => undefined, expected: ['native', 'link'], ok: true },
    { name: '原生异常后宿主异步成功', native: throwError, link: () => Promise.resolve(), expected: ['native', 'link'], ok: true },
    { name: '原生异步拒绝及宿主拒绝', native: reject, link: () => false, popup: () => ({}), expected: ['native', 'link', 'window'], ok: true },
    { name: '宿主异常', link: throwError, popup: () => undefined, expected: ['link', 'window'], ok: true },
    { name: '宿主异步拒绝', link: reject, popup: () => Promise.resolve(undefined), expected: ['link', 'window'], ok: true },
    { name: '仅窗口可用', popup: () => undefined, expected: ['window'], ok: true },
    { name: '窗口被拦截', popup: () => null, expected: ['window'], ok: false },
    { name: '窗口明确拒绝', popup: () => false, expected: ['window'], ok: false },
    { name: '窗口异常', popup: throwError, expected: ['window'], ok: false },
    { name: '窗口异步拒绝', popup: reject, expected: ['window'], ok: false },
    { name: '所有通道缺失', expected: [], ok: false }
  ];
  for (const modifier of ['metaKey', 'ctrlKey']) for (const scenario of scenarios) {
    calls.length = 0; h.toasts.length = 0;
    h.win.electronNative = scenario.native ? { openExternal(url) {
      assert.equal(this, h.win.electronNative); assert.equal(url, 'https://www.example.com/docs'); calls.push('native'); return scenario.native();
    } } : undefined;
    const context = { openUrlInBrowserPane() { assert.fail('修饰点击不得经过内置浏览器'); },
      ...(scenario.link ? { openLinkTarget(url) {
        assert.equal(this, context); assert.equal(url, 'https://www.example.com/docs'); calls.push('link'); return scenario.link();
      } } : {}) };
    target.__reactFiber$url = { memoizedProps: { value: context } };
    h.win.open = scenario.popup ? function (...args) {
      assert.equal(this, h.win); assert.deepEqual(args, ['https://www.example.com/docs', '_blank', 'noopener,noreferrer']); calls.push('window'); return scenario.popup();
    } : undefined;
    const click = event('click', target, { [modifier]: true }); h.doc.dispatchEvent(click);
    assert.equal(click.defaultPrevented, true); assert.equal(click.stopped, true);
    await microtasks(); assert.deepEqual(calls, scenario.expected, `${modifier}/${scenario.name}`);
    assert.deepEqual(h.toasts, [scenario.ok ? '已在默认浏览器打开 example.com' : '无法打开外部链接，请复制后在浏览器访问']);
  }
});

test('#109 内置浏览器回退：缺失、显式不可用、返回 false、同步异常和异步拒绝均如实提示', async (t) => {
  const h = await clientHarness(t); const { target } = appendUrlLink(h); const calls = [];
  h.win.electronNative = { openExternal(url) { calls.push(['external', url]); } };
  for (const mode of ['missing', 'disabled', 'false', 'async-false', 'throw', 'reject']) {
    calls.length = 0; h.toasts.length = 0;
    const context = { ...(mode === 'disabled' ? { isBrowserPaneAvailable: false } : {}),
      ...(mode !== 'missing' ? { openUrlInBrowserPane() {
        if (mode === 'disabled') assert.fail('不可用对象不得调用');
        calls.push('internal');
        if (mode === 'throw') throw new Error('暂不可用');
        if (mode === 'reject') return Promise.reject(new Error('暂不可用'));
        return mode === 'async-false' ? Promise.resolve(false) : false;
      } } : {}) };
    target.__reactFiber$url = { memoizedProps: { value: context } };
    h.doc.dispatchEvent(event('click', target)); await microtasks();
    assert.deepEqual(calls, [...(['missing', 'disabled'].includes(mode) ? [] : ['internal']), ['external', 'https://www.example.com/docs']], mode);
    assert.deepEqual(h.toasts, ['内置浏览器暂不可用，已改用默认浏览器打开 example.com']);
  }
  h.win.electronNative.openExternal = () => false; h.toasts.length = 0;
  h.doc.dispatchEvent(event('click', target)); await microtasks();
  assert.deepEqual(h.toasts, ['无法打开外部链接，请复制后在浏览器访问']);
  target.__reactFiber$url = { memoizedProps: { value: { openUrlInPreview(url) { calls.push(['preview', url]); } } } };
  h.doc.dispatchEvent(event('click', target)); await microtasks();
  assert.deepEqual(calls.at(-1), ['preview', 'https://www.example.com/docs']);
  assert.equal(h.toasts.at(-1), '已在内置浏览器打开 example.com');
});

test('#109 左键守卫：Shift、Alt、非左键、选区、已处理事件、局部协议和本地文件全部放行', async (t) => {
  const h = await clientHarness(t); const { link, target, message } = appendUrlLink(h);
  const fail = () => assert.fail('放行路径不应调用浏览器');
  h.win.electronNative = { openExternal: fail }; h.win.open = fail;
  message.__reactFiber$url = { memoizedProps: { value: { openUrlInBrowserPane: fail, openLinkTarget: fail } } };
  for (const extra of [{ shiftKey: true }, { altKey: true }, { metaKey: true, shiftKey: true }, { ctrlKey: true, altKey: true },
    { button: 1 }, { button: 2 }, { defaultPrevented: true }]) {
    const click = event('click', target, extra); h.doc.dispatchEvent(click);
    assert.equal(click.defaultPrevented, Boolean(extra.defaultPrevented)); assert.equal(click.stopped, undefined);
  }
  for (const selected of ['选中文字', 'https://selected.test']) {
    h.select(selected); const click = event('click', target); h.doc.dispatchEvent(click);
    assert.equal(click.defaultPrevented, false); assert.equal(click.stopped, undefined);
  }
  h.select('');
  for (const href of ['file:///work/a.ts', '/c/abc', '#hash', 'javascript:alert(1)', 'data:text/html,test',
    'mailto:a@example.com', 'conversation:abc', 'sidecar:abc', 'customization:abc', 'antigravity://conversation/abc']) {
    link.setAttribute('href', href); const click = event('click', target); h.doc.dispatchEvent(click);
    assert.equal(click.defaultPrevented, false, href); assert.equal(click.stopped, undefined, href);
  }
  link.setAttribute('href', 'https://example.com'); link.setAttribute('data-uri', 'file:///work/a.ts');
  const capsule = event('click', target); h.doc.dispatchEvent(capsule);
  assert.equal(capsule.defaultPrevented, false); assert.equal(h.requests.some((request) => request.type === 'file_quicklook'), false);
  for (const [tag, attrs] of [['aside', {}], ['div', { id: 'agy-prism-overlay' }], ['div', { 'data-testid': 'sidebar' }], ['div', { contenteditable: 'true' }]]) {
    const node = new ElementNode('a', { href: 'https://example.com' }); message.append(new ElementNode(tag, attrs, node));
    const click = event('click', node); h.doc.dispatchEvent(click); assert.equal(click.defaultPrevented, false);
  }
  const inputLink = new ElementNode('a', { href: 'https://example.com' }); h.composer.append(inputLink);
  const inputClick = event('click', inputLink); h.doc.dispatchEvent(inputClick); assert.equal(inputClick.defaultPrevented, false);
  await microtasks(); assert.deepEqual(h.toasts, []);
});

test('#109 文件快览兼容：启用单击时仍只派发文件预览，URL 监听不抢占文件胶囊', async (t) => {
  const h = await clientHarness(t, { workspaceUx: { quickLookSingleClickOpen: true } });
  h.win.electronNative = { openExternal() { assert.fail('文件不得作为外链打开'); } };
  await h.win.__agyPrismLayer2RunAction({ type: 'switcher_sessions_result', data: { ok: true, rootDir: '/work' } });
  for (const attrs of [{ href: 'file:///work/a.ts#L9' }, { 'data-uri': 'file:///work/a.ts#L9', href: 'https://example.com' }]) {
    const link = new ElementNode('a', attrs, 'https://example.com'); h.doc.body.append(new ElementNode('article', {}, link));
    const click = event('click', link); h.doc.dispatchEvent(click); assert.equal(click.defaultPrevented, true);
    const request = h.lastRequest('file_quicklook'); assert.equal(request.relPath, 'a.ts'); assert.equal(request.startLine, 9);
    await h.respond(request, { payload: previewPayload() });
  }
  assert.equal(h.instances.get('QuickLookPreviewController').rendered.length, 2);
  assert.deepEqual(h.toasts, []);
});

test('#109 右键置顶：链接、代码块与独立工具卡片均提供三项，保留常规菜单次序及单色 SVG', (t) => {
  const calls = [];
  const h = menuHarness(t, { onOpenUrlInInternalBrowser: (payload) => calls.push(['internal', payload]),
    onOpenUrlInDefaultBrowser: (payload) => calls.push(['external', payload]) }, true);
  const url = 'https://www.example.com/docs';
  for (const kind of ['anchor', 'code', 'user', 'worked-for-collapsible', 'step-plan-chip', 'artifact-card', 'changed-files-card', 'conversation-view']) {
    delete h.doc.caretRangeFromPoint;
    const target = new ElementNode(kind === 'anchor' ? 'a' : kind === 'code' ? 'code' : 'span', kind === 'anchor' ? { href: '/c/abc' } : {}, url);
    const container = new ElementNode('div', { 'data-testid': kind === 'anchor' || kind === 'code' ? 'agent-response'
      : kind === 'user' ? 'user-message-content' : kind }, kind === 'code' ? new ElementNode('pre', {}, target) : target);
    h.doc.body.append(container);
    const base = h.menu.buildContentMenu(target, 40, 40);
    if (kind === 'anchor') target.setAttribute('href', `${url}。`);
    else setUrlCaret(h.doc, target.childNodes[0], 5);
    const entries = h.menu.buildContentMenu(target, 40, 40);
    assert.deepEqual(labels(entries).slice(0, 3), URL_MENU_LABELS, kind);
    assert.deepEqual(entries.slice(0, 3).map((entry) => entry.icon), ['globe', 'open', 'link']);
    assert.equal(entries[0].hint, 'example.com'); assert.equal(entries[1].hint, '⌘点击');
    if (base?.length) {
      assert.deepEqual(entries[3], { divider: true });
      assert.deepEqual(labels(entries.slice(4)), labels(base));
    } else { assert.equal(entries.length, 3); assert.equal(entries.some((entry) => entry.divider), false); }
    const ev = event('contextmenu', target, { clientX: 40, clientY: 40 }); h.menu.handleContextMenu(ev);
    assert.equal(ev.defaultPrevented, true);
    const rows = renderedRows(h.menu.openMenuHost.shadowRoot.innerHTML);
    for (let i = 0; i < 3; i++) {
      assert.match(rows[i][2], /<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1\.6"/);
      assert.ok(rows[i][2].includes(URL_MENU_LABELS[i])); assert.doesNotMatch(rows[i][2], /\p{Extended_Pictographic}/u);
    }
    assert.ok(rows[0][2].includes('M14 8A6 6 0 1 1 2 8a6 6 0 0 1 12 0Z M2 8h12 M8 2a9.5 9.5 0 0 1 0 12 M8 2a9.5 9.5 0 0 0 0 12'));
    entries[0].run(); entries[1].run();
    assert.deepEqual(calls.splice(0), [['internal', { url, target }], ['external', { url, target }]]);
    entries[2].run(); assert.equal(h.copied.at(-1), url); assert.equal(h.payload('toast'), `已复制链接：${url}`);
    h.menu.closeAll(); container.remove();
  }
  assert.doesNotMatch(menuSource, /\p{Extended_Pictographic}/u);
  navigator.platform = 'Win32';
  const { target } = appendUrlLink(h);
  assert.equal(h.menu.buildContentMenu(target, 40, 40)[1].hint, 'Ctrl点击');
  const longUrl = `https://example.com/${'a'.repeat(80)}`;
  target.parentElement.setAttribute('href', longUrl);
  item(h.menu.buildContentMenu(target, 40, 40), '复制 URL 地址').run();
  assert.equal(h.copied.at(-1), longUrl); assert.equal(h.payload('toast'), `已复制链接：${longUrl.slice(0, 51)}…`);
});

test('#109 右键保护：本地文件菜单优先于 URL 选区，Shift 右键保持原生行为', (t) => {
  const h = menuHarness(t, {}, true); h.select('https://selection.test');
  for (const attrs of [{ href: 'file:///work/a.ts' }, { 'data-uri': 'file:///work/a.ts', href: 'https://example.com' }]) {
    const target = new ElementNode('a', attrs, 'https://example.com'); h.doc.body.append(new ElementNode('article', {}, target));
    const ev = event('contextmenu', target, { clientX: 40, clientY: 40 }); h.menu.handleContextMenu(ev);
    assert.equal(ev.defaultPrevented, true);
    const rows = renderedRows(h.menu.openMenuHost.shadowRoot.innerHTML);
    assert.match(rows[0][2], /快速预览/);
    for (const label of URL_MENU_LABELS) assert.ok(!h.menu.openMenuHost.shadowRoot.innerHTML.includes(label));
    h.menu.closeAll();
  }
  const { target } = appendUrlLink(h);
  const shifted = event('contextmenu', target, { shiftKey: true }); h.menu.handleContextMenu(shifted);
  assert.equal(shifted.defaultPrevented, false); assert.equal(h.menu.openMenuHost, null);
});

test('#109 右键接线：真实菜单点击调用两种浏览器，复制经过统一剪贴板动作并反馈 Toast', async (t) => {
  const h = await clientHarness(t); const calls = []; const actions = [];
  const rawUrl = `https://www.example.com/${'a'.repeat(70)}`;
  const { target } = appendUrlLink(h, `${rawUrl}。`);
  target.__reactFiber$url = { memoizedProps: { value: { openUrlInBrowserPane(url) { calls.push(['internal', url]); } } } };
  h.win.electronNative = { openExternal(url) { calls.push(['external', url]); } };
  const run = h.win.__agyPrismLayer2RunAction;
  h.win.__agyPrismLayer2RunAction = async (action) => { actions.push(action); return run(action); };
  const menu = new menus.PrismContextMenuController(h.callbacks()); t.after(() => menu.destroy());
  for (let index = 0; index < 3; index++) {
    const ev = event('contextmenu', target, { clientX: 40, clientY: 40 }); h.doc.dispatchEvent(ev); assert.equal(ev.defaultPrevented, true);
    const root = menu.openMenuHost.shadowRoot;
    root.querySelector('.menu').dispatchEvent(event('click', root.querySelector(`button[data-idx="${index}"]`)));
    assert.equal(menu.openMenuHost, null); await microtasks();
  }
  assert.deepEqual(calls, [['internal', rawUrl], ['external', rawUrl]]);
  assert.deepEqual(actions, [{ type: 'copy_clipboard_text', text: rawUrl, message: `已复制链接：${rawUrl.slice(0, 51)}…` }]);
  assert.deepEqual(h.copied, [rawUrl]);
  assert.deepEqual(h.toasts, ['已在内置浏览器打开 example.com', '已在默认浏览器打开 example.com', `已复制链接：${rawUrl.slice(0, 51)}…`]);
  for (const url of ['file:///a.ts', '/c/123', 'javascript:alert(1)', 'https://example.com two words']) {
    h.callbacks().onOpenUrlInInternalBrowser({ url, target }); h.callbacks().onOpenUrlInDefaultBrowser({ url, target }); h.callbacks().onCopyUrl({ url });
  }
  await microtasks(); assert.equal(calls.length, 2); assert.equal(actions.length, 1); assert.equal(h.toasts.length, 3);
});

test('#118 复制兜底：剪贴板写入失败后先聚焦再选中临时文本框并执行复制', async (t) => {
  const h = await clientHarness(t); const calls = [];
  const text = 'https://example.com/docs/guide_(v2)'; const message = '已复制链接';
  navigator.clipboard.writeText = async () => { calls.push('writeText'); throw new Error('Denied'); };
  const createElement = h.doc.createElement;
  h.doc.createElement = (tag) => {
    const el = createElement(tag);
    if (tag === 'textarea') {
      const focus = el.focus.bind(el);
      el.focus = () => { calls.push('focus'); focus(); };
      el.select = () => { calls.push('select'); assert.equal(h.doc.activeElement, el); };
    }
    return el;
  };
  h.doc.execCommand = (command) => { calls.push(command); return true; };
  const result = await h.win.__agyPrismLayer2RunAction({ type: 'copy_clipboard_text', text, message });
  assert.deepEqual(calls, ['writeText', 'focus', 'select', 'copy']);
  assert.deepEqual(result, { ok: true, message });
  const textarea = h.created.filter((el) => el.tagName === 'TEXTAREA').at(-1);
  assert.equal(textarea.value, text); assert.equal(textarea.isConnected, false);
  assert.deepEqual(h.toasts, [message]);
});

test('#109 卸载：所有点击监听以原捕获选项移除，清理后点击与迟到回退均不调用浏览器', async (t) => {
  const h = await clientHarness(t); const { target } = appendUrlLink(h); const calls = [];
  let settle;
  target.__reactFiber$url = { memoizedProps: { value: { openUrlInBrowserPane() {
    calls.push('internal'); return new Promise((resolve) => { settle = resolve; });
  }, openLinkTarget() { calls.push('link'); } } } };
  h.win.electronNative = { openExternal() { calls.push('external'); } }; h.win.open = () => { calls.push('window'); };
  const listeners = [...h.doc.listeners.get('click')];
  assert.ok(listeners.length > 0); assert.ok(listeners.some((fn) => h.doc.listenerOptions.get(fn) === true));
  const removed = []; const remove = h.doc.removeEventListener.bind(h.doc);
  h.doc.removeEventListener = (type, fn, options) => {
    if (type === 'click') { assert.equal(options, h.doc.listenerOptions.get(fn)); removed.push(fn); }
    remove(type, fn, options);
  };
  h.doc.dispatchEvent(event('click', target)); assert.deepEqual(calls, ['internal']);
  h.cleanup(); settle(false); await microtasks();
  assert.equal(h.doc.listeners.get('click').length, 0);
  assert.equal(removed.length, listeners.length);
  for (const fn of listeners) { assert.ok(removed.includes(fn)); assert.equal(h.doc.listenerOptions.has(fn), false); }
  for (const extra of [{}, { metaKey: true }, { ctrlKey: true }]) {
    const click = event('click', target, extra); h.doc.dispatchEvent(click);
    assert.equal(click.defaultPrevented, false); assert.equal(click.stopped, undefined);
  }
  h.callbacks().onOpenUrlInInternalBrowser({ url: 'https://example.com', target });
  h.callbacks().onOpenUrlInDefaultBrowser({ url: 'https://example.com', target });
  await microtasks(); assert.deepEqual(calls, ['internal']); assert.deepEqual(h.toasts, []); assert.equal(h.timers.size, 0);
});

test('#149 触控板：打开保护、影子菜单滚动与外部累计阈值分别生效', (t) => {
  let now = 10_000; t.mock.method(Date, 'now', () => now);
  const h = liveMenuHarness(t); const outside = new ElementNode('div');
  const open = () => { h.menu.renderMenu([{ label: '父项', submenu: [{ label: '子项' }] }], 50, 60); return h.menu.openMenuHost; };
  const wheel = (extra = {}) => h.win.dispatchEvent(event('wheel', outside, { deltaX: 0, deltaY: 1, deltaMode: 0, ...extra }));
  const wheelListener = h.win.listeners.get('wheel')[0];
  assert.deepEqual(h.win.listenerOptions.get(wheelListener), { passive: true, capture: true });
  let host = open(); now += 219; wheel(); assert.equal(h.menu.openMenuHost, host); assert.equal(h.menu.wheelAccumPx, 0);
  now++; const submenu = openRenderedSubmenu(h.menu, 0);
  wheel({ target: submenu, deltaY: 100, composedPath: () => [submenu, host.shadowRoot, host] });
  wheel({ target: host, deltaY: 100, composedPath: undefined });
  const child = new ElementNode('div'); host.append(child);
  wheel({ target: child, deltaY: 100, composedPath: undefined });
  assert.equal(h.menu.openMenuHost, host); assert.equal(h.menu.wheelAccumPx, 0);
  wheel({ deltaX: -7, deltaY: -8 }); wheel({ deltaY: 8 });
  assert.equal(h.menu.wheelAccumPx, 23); assert.equal(h.menu.openMenuHost, host);
  wheel(); assert.equal(h.menu.openMenuHost, null); assert.equal(h.menu.wheelAccumPx, 0); assert.equal(h.menu.menuOpenedAtMs, 0);
  host = open(); now += 220; wheel({ deltaMode: 1, deltaY: 1 }); assert.equal(h.menu.openMenuHost, host);
  wheel({ deltaMode: 1, deltaY: 0.5 }); assert.equal(h.menu.openMenuHost, null);
  open(); now += 220; wheel({ deltaMode: 2, deltaY: 0.2 }); assert.equal(h.menu.openMenuHost, null);
  wheel(); assert.equal(h.menu.openMenuHost, null);
  h.menu.destroy(); assert.equal(h.timers.size, 0); assert.equal(h.win.listeners.get('wheel').length, 0);
});

test('#149 焦点与指针：180ms 失焦保护、150ms 右键保护和影子边界互不干扰', (t) => {
  let now = 10_000; t.mock.method(Date, 'now', () => now);
  const h = liveMenuHarness(t); const outside = new ElementNode('div');
  const open = () => h.menu.renderMenu([{ label: '菜单' }], 50, 60);
  const blur = () => h.win.dispatchEvent(event('blur', h.win));
  const pointer = (extra = {}) => h.doc.dispatchEvent(event('pointerdown', outside, extra));
  assert.equal(h.doc.listenerOptions.get(h.doc.listeners.get('pointerdown')[0]), true);
  open(); now += 179; blur(); assert.ok(h.menu.openMenuHost); now++; blur(); assert.equal(h.menu.openMenuHost, null);
  open(); now += 149; pointer({ button: 2 }); assert.ok(h.menu.openMenuHost);
  now++; pointer({ button: 2 }); assert.equal(h.menu.openMenuHost, null);
  open(); const host = h.menu.openMenuHost; now += 1000;
  pointer({ composedPath: () => [outside, host.shadowRoot, host] }); assert.equal(h.menu.openMenuHost, host);
  pointer({ target: host, composedPath: undefined }); assert.equal(h.menu.openMenuHost, host);
  const child = new ElementNode('button'); host.append(child);
  pointer({ target: child, composedPath: undefined }); assert.equal(h.menu.openMenuHost, host);
  pointer(); assert.equal(h.menu.openMenuHost, null);
  open(); pointer(); assert.equal(h.menu.openMenuHost, null, '刚打开也应响应明确的外部左键');
  const rename = () => h.menu.openInlineInputDialog({ title: '改名', placeholder: '名称', confirmLabel: '保存', x: 20, y: 30, onConfirm() {} });
  rename(); now += 179; blur(); assert.ok(h.menu.openRenameHost); now++; blur(); assert.equal(h.menu.openRenameHost, null);
  assert.equal(h.menu.renameOpenedAtMs, 0); assert.equal(h.timers.size, 0);
  rename(); const dialog = h.menu.openRenameHost;
  pointer({ composedPath: () => [outside, dialog.shadowRoot, dialog] }); assert.equal(h.menu.openRenameHost, dialog);
  pointer({ target: dialog, composedPath: undefined }); assert.equal(h.menu.openRenameHost, dialog);
  const input = new ElementNode('input'); dialog.append(input);
  pointer({ target: input, composedPath: undefined }); assert.equal(h.menu.openRenameHost, dialog);
  pointer(); assert.equal(h.menu.openRenameHost, null);
  // 菜单和输入框的保护时钟独立，旧输入框可关闭而新菜单继续保留。
  rename(); now += 200; open(); blur(); assert.ok(h.menu.openMenuHost); assert.equal(h.menu.openRenameHost, null);
  h.menu.destroy(); assert.equal(h.timers.size, 0);
});

test('#149 三个命中区同步阻断宿主事件，关闭悬停卡先于挂载菜单', (t) => {
  const order = []; const h = liveMenuHarness(t, { onBeforeOpenMenu: () => order.push('before'), resolveWorkspaceRoot: () => '/work' });
  const render = h.menu.renderMenu.bind(h.menu);
  h.menu.renderMenu = (...args) => { order.push('render'); render(...args); };
  const row = new ElementNode('div', { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': 'conversation-a' });
  const code = new ElementNode('code', {}, 'styles.css:120');
  const area = new ElementNode('div', { 'data-testid': 'conversation-view' }, code);
  h.doc.body.append(row, area);
  let nativeCalls = 0; h.doc.addEventListener('contextmenu', () => nativeCalls++);
  for (const target of [row, code, area]) {
    order.length = 0;
    const ev = event('contextmenu', target); h.doc.dispatchEvent(ev);
    assert.equal(ev.defaultPrevented, true); assert.equal(ev.propagationStopped, true); assert.equal(ev.stopped, true);
    assert.deepEqual(order, ['before', 'render']); assert.equal(nativeCalls, 0);
    if (target === code) { clickRenderedMenu(h.menu, '用默认应用打开'); assert.equal(h.payload('file').filePath, '/work/styles.css'); }
  }
  for (const invoke of [
    () => h.menu.openSidebarConversationMenuAt({ conversationId: 'conversation-a', title: '会话' }, 1, 2),
    () => h.menu.openFolderContextMenuAt({ folderId: 'f', folderName: '分区', projectKey: 'p' }, 1, 2),
    () => h.menu.openUngroupedContextMenuAt({ projectKey: 'p', projectLabel: '项目' }, 1, 2),
    () => h.menu.openProjectContextMenuAt({ projectKey: 'p', projectLabel: '项目' }, 1, 2)
  ]) { order.length = 0; invoke(); assert.deepEqual(order, ['before', 'render']); }
  const skipped = event('contextmenu', area, { shiftKey: true }); h.doc.dispatchEvent(skipped);
  assert.equal(skipped.defaultPrevented, false); assert.equal(nativeCalls, 1);
  order.length = 0;
  h.menu.openFolderContextMenuAt({ folderId: ' ', folderName: '', projectKey: 'p' }, 0, 0);
  h.menu.openUngroupedContextMenuAt({ projectKey: '', projectLabel: '' }, 0, 0);
  h.menu.openProjectContextMenuAt({ projectKey: '', projectLabel: '' }, 0, 0);
  assert.deepEqual(order, []); h.menu.destroy();
});

test('#149 对话空白区：三个容器均可滚动、折叠、展开和压缩，卸载精确恢复', async (t) => {
  for (const id of ['autoscroll-viewport', 'conversation-view', 'overview-panel']) await t.test(id, (sub) => {
    const h = liveMenuHarness(sub);
    const area = new ElementNode('div', { 'data-testid': id });
    const viewport = id === 'autoscroll-viewport' ? area : new ElementNode('div', { 'data-testid': 'autoscroll-viewport' });
    viewport.scrollHeight = 2400;
    const tools = ['worked-for-collapsible', 'step-plan-chip', 'artifact-card', 'changed-files-card', 'tool-result', 'thinking-card']
      .map((testId) => new ElementNode('div', { 'data-testid': testId }, '较长的工具输出'.repeat(100)));
    const details = new ElementNode('details'); const closed = new ElementNode('details'); closed.open = false;
    details.append(closed); tools[0].append(details);
    // 概览面板无工具时从主视口回退收集；其他容器优先只处理自身工具。
    (id === 'overview-panel' ? viewport : area).append(...tools);
    const message = new ElementNode('article', { 'data-testid': 'agent-response' }, '本条消息'); area.append(message);
    const main = new ElementNode('main', {}, area); if (viewport !== area) main.append(viewport); h.doc.body.append(main);
    const open = () => { const ev = event('contextmenu', area); h.doc.dispatchEvent(ev); assert.equal(ev.defaultPrevented, true); };
    open();
    const html = h.menu.openMenuHost.shadowRoot.innerHTML;
    for (const label of ['滚动到最新底部', '回到对话顶部', '折叠全部长工具块', '压缩当前上下文']) assert.ok(html.includes(label));
    assert.ok(!html.includes('复制当前消息')); assert.ok(!html.includes('复制本条纯净 Markdown'));
    clickRenderedMenu(h.menu, '滚动到最新底部'); assert.deepEqual(viewport.scrolled, { top: 2400, behavior: 'smooth' });
    open(); clickRenderedMenu(h.menu, '回到对话顶部'); assert.equal(viewport.scrolled.top, 0);
    for (let cycle = 0; cycle < 2; cycle++) {
      open(); clickRenderedMenu(h.menu, '折叠全部长工具块');
      for (const node of [...tools, details, closed]) assert.equal(node.classList.contains('agy-prism-tool-folded'), true);
      assert.equal(details.open, false); assert.equal(closed.open, false);
      open(); clickRenderedMenu(h.menu, '展开全部长工具块');
      for (const node of [...tools, details, closed]) assert.equal(node.classList.contains('agy-prism-tool-folded'), false);
      assert.equal(details.open, true); assert.equal(closed.open, true);
    }
    open(); clickRenderedMenu(h.menu, '压缩当前上下文'); assert.equal(h.calls.filter((call) => call.name === 'compact').length, 1);
    item(h.menu.buildContentMenu(message), '复制当前消息').run(); assert.equal(h.copied.at(-1), '本条消息');
    open(); clickRenderedMenu(h.menu, '折叠全部长工具块'); h.menu.destroy();
    for (const node of [...tools, details, closed]) assert.equal(node.classList.contains('agy-prism-tool-folded'), false);
    assert.equal(details.open, true); assert.equal(closed.open, false); assert.equal(h.timers.size, 0);
  });
});

test('#149 对话工具块保留已有折叠状态，空白区链接菜单与滚动回退可用', (t) => {
  const h = liveMenuHarness(t);
  const tool = new ElementNode('details', { class: 'agy-prism-tool-folded' }); tool.open = false;
  const link = new ElementNode('a', { href: 'https://example.com/docs' }, '文档');
  const area = new ElementNode('div', { 'data-testid': 'overview-panel' }, tool, link); h.doc.body.append(area);
  h.doc.scrollingElement = new ElementNode('div'); h.doc.scrollingElement.scrollHeight = 900;
  item(h.menu.buildContentMenu(area), '展开全部长工具块').run(); assert.equal(tool.open, true);
  item(h.menu.buildContentMenu(area), '滚动到最新底部').run(); assert.equal(h.doc.scrollingElement.scrolled.top, 900);
  assert.equal(labels(h.menu.buildContentMenu(link))[0], '在内置浏览器中打开');
  h.menu.destroy(); assert.equal(tool.open, false); assert.equal(tool.classList.contains('agy-prism-tool-folded'), true);
  tool.remove(); item(h.menu.buildContentMenu(area), '折叠全部长工具块').run(); assert.equal(h.payload('toast'), '当前对话没有长工具块');
});

function fiberAtDepth(props, depth) {
  let fiber = { memoizedProps: props };
  for (let i = 1; i < depth; i++) fiber = { memoizedProps: {}, return: fiber };
  return fiber;
}

test('#149 文件识别：宿主文件行、胶囊外层、树节点和属性对象完整覆盖', (t) => {
  installEnvironment(t, true);
  const cases = [
    [{ 'data-testid': 'changed-files-card-file' }, { fileUri: 'file:///work/a.ts#L12C3' }],
    [{ 'data-testid': 'artifact-row' }, { href: 'file:///work/a.ts#12:3' }],
    [{ 'data-testid': 'artifact-row' }, { bookmarkUri: '/work/a.ts:12:3' }],
    [{ 'data-testid': 'artifact-row' }, { artifactSnapshot: { artifactAbsoluteUri: 'file:///work/a.ts#L12C3' } }],
    [{ 'data-testid': 'artifact-row' }, { artifact: { artifactAbsoluteUri: 'file:///work/a.ts#12:3' } }],
    [{ 'data-testid': 'artifact-row' }, { artifactAbsoluteUri: 'file:///work/a.ts#L12C3' }],
    [{ 'data-testid': 'view-file-step' }, { fileUri: { scheme: 'file', fsPath: '/work/a.ts:12:3' } }],
    [{ role: 'treeitem' }, { entry: { uri: { scheme: 'file', path: '/work/a.ts#L12C3' } } }]
  ];
  for (const [attrs, props] of cases) {
    const child = new ElementNode('span'); const row = new ElementNode('div', attrs, child);
    row.__reactFiber$test = fiberAtDepth(props, 10);
    const ft = menus.extractFileTarget(child, '/elsewhere');
    assert.equal(ft.filePath, '/work/a.ts'); assert.equal(ft.fileName, 'a.ts'); assert.equal(ft.line, 12); assert.equal(ft.col, 3);
    row.__reactFiber$test = fiberAtDepth(props, 11); assert.equal(menus.extractFileTarget(child), null);
  }
  for (const [child, props] of [
    [new ElementNode('span', { 'data-uri': 'file:///work/README.md#L12' }), null],
    [new ElementNode('span', { title: './README.md:12' }), null],
    [new ElementNode('span'), { href: 'README.md#L12' }]
  ]) {
    const mention = new ElementNode('bdi', { class: 'context-scope-mention' }, child);
    if (props) mention.__reactFiber$test = { memoizedProps: props };
    const ft = menus.extractFileTarget(mention, '/work'); assert.equal(ft.filePath, '/work/README.md'); assert.equal(ft.line, 12);
  }
  for (const props of [{ file: { uri: '/work/a.ts' } }, { file: { path: '/work/a.ts' } }, { file: { filePath: '/work/a.ts' } },
    { uri: '/work/a.ts' }, { filePath: '/work/a.ts' }, { path: '/work/a.ts' }, { relativePath: 'a.ts' }]) {
    const row = new ElementNode('div', { role: 'treeitem' }); row.__reactProps$test = props;
    assert.equal(menus.extractFileTarget(row, '/work').filePath, '/work/a.ts');
  }
  const row = new ElementNode('div', { 'data-testid': 'changed-files-card-file' });
  row.__reactProps$test = { fileUri: 'a.ts' }; row.__reactFiber$test = { memoizedProps: { fileUri: 'b.ts' } };
  assert.equal(menus.extractFileTarget(row, '/work').fileName, 'a.ts');
  row.__reactProps$test = { fileUri: 'https://example.com/a', href: '/c/conv-1', bookmarkUri: 'a.ts' };
  assert.equal(menus.extractFileTarget(row, '/work').fileName, 'a.ts');
  for (const inner of [new ElementNode('span', { 'data-uri': '/work/inner.ts' }), new ElementNode('a', { href: 'file:///work/inner.ts' }), new ElementNode('span', { title: 'src/inner.ts' })]) {
    const card = new ElementNode('div', { 'data-testid': 'artifact-row' }, inner);
    assert.equal(menus.extractFileTarget(card, '/work').fileName, 'inner.ts');
  }
});

test('#158 P1-2 概览面板产物行：三层 Fiber artifactSnapshot.artifactAbsoluteUri 命中完整文件菜单而非空白菜单', (t) => {
  const h = liveMenuHarness(t);
  const label = new ElementNode('span', {}, 'Walkthrough');
  const row = new ElementNode('div', { 'data-testid': 'artifact-row' }, label);
  const panel = new ElementNode('div', { 'data-testid': 'overview-panel' }, row);
  h.doc.body.append(panel);
  const absUri = 'file:///Users/wangrong/.gemini/antigravity/brain/cid/walkthrough.md';
  row.__reactFiber$yrd = fiberAtDepth({ artifactSnapshot: { artifactAbsoluteUri: absUri } }, 3);
  const ev = event('contextmenu', label, { clientX: 60, clientY: 80 });
  h.doc.dispatchEvent(ev);
  assert.equal(ev.defaultPrevented, true);
  assert.equal(ev.stopped, true);
  const html = h.menu.openMenuHost.shadowRoot.innerHTML;
  assert.ok(html.includes('快速预览'));
  assert.ok(html.includes('复制路径'));
  assert.ok(!html.includes('滚动到最新底部'));
  clickRenderedMenu(h.menu, '快速预览');
  assert.deepEqual(h.payload('preview'), { filePath: absUri, line: undefined, mode: 'source' });

  // 兜底按钮与 URI 对象路径同样识别产物属性，且绝不误判非文件协议。
  const btn = new ElementNode('button', {}, '打开产物');
  panel.append(btn);
  for (const props of [
    { artifactSnapshot: { uri: { scheme: 'file', fsPath: '/work/plan.md' } } },
    { artifact: { artifactAbsoluteUri: 'file:///work/plan.md' } },
    { artifact: { uri: '/work/plan.md' } },
    { artifactAbsoluteUri: { scheme: 'file', path: '/work/plan.md' } }
  ]) {
    btn.__reactFiber$art = fiberAtDepth(props, 3);
    const ft = menus.extractFileTarget(btn, '/work');
    assert.equal(ft.filePath, '/work/plan.md');
    assert.equal(ft.fileName, 'plan.md');
  }
  btn.__reactFiber$art = fiberAtDepth({ artifactSnapshot: { artifactAbsoluteUri: 'https://example.com/walkthrough.md' } }, 3);
  assert.equal(menus.extractFileTarget(btn, '/work'), null);
  h.menu.destroy();
});

test('#149 路径解析：相对文件、行列后缀、Windows 盘符与工作区根目录', (t) => {
  installEnvironment(t, true);
  const cases = [
    ['src/a/b.ts', '/work/src/a/b.ts'], ['./README.md', '/work/README.md'], ['styles.css:120', '/work/styles.css', 120],
    ['scene-01.mp4', '/work/scene-01.mp4'], ['package.json', '/work/package.json'], ['scripts/build.mjs:44', '/work/scripts/build.mjs', 44],
    ['/work/a.ts#L12', '/work/a.ts', 12], ['/work/a.ts#L12C3', '/work/a.ts', 12, 3], ['/work/a.ts#12:3', '/work/a.ts', 12, 3],
    ['/work/a.ts:12:3', '/work/a.ts', 12, 3], ['C:\\work\\a.ts:12:3', 'C:\\work\\a.ts', 12, 3], ['C:/work/a.ts:12', 'C:/work/a.ts', 12],
    ['file:///C:/work/a.ts#L12C3', 'C:\\work\\a.ts', 12, 3]
  ];
  for (const [raw, path, line, col] of cases) {
    const ft = menus.extractFileTarget(new ElementNode('code', {}, raw), '/work/');
    assert.ok(ft, raw); assert.equal(ft.filePath, path, raw); assert.equal(ft.line, line, raw); assert.equal(ft.col, col, raw);
    if (!raw.startsWith('file://')) assert.equal(ft.rawUri, path);
  }
  assert.equal(menus.extractFileTarget(new ElementNode('code', {}, './README.md')).rawUri, 'README.md');
  assert.equal(menus.extractFileTarget(new ElementNode('code', {}, './README.md'), 'C:\\work\\').rawUri, 'C:\\work/README.md');
  for (const root of ['relative', '../work', '/work/../secret', 'https://example.com', '/work\n']) {
    assert.equal(menus.extractFileTarget(new ElementNode('code', {}, 'src/a.ts'), root).filePath, 'src/a.ts');
  }
  const pre = new ElementNode('pre', {}, new ElementNode('code', {}, 'src/a.ts'));
  assert.equal(menus.extractFileTarget(pre.children[0], '/work'), null);
  for (const raw of ['https://example.com/a.ts', 'http://example.com/a.ts', 'v2.36.0', '1.5.18', '/c/conv-1', '../secret.env',
    'src/../secret.env', 'src\\..\\secret.env', '2026/11/28', '1/2', '42', 'justText', 'mailto:somebody', 'javascript:alert(1)',
    'data:text/plain,a.ts', 'antigravity://file/a.ts', 'vscode://file/a.ts', '#L12', '/work/a.ts\n', '/work/\u0000a.ts',
    'file:///work/%2e%2e/secret.env', 'file:///work/%00a.ts', 'file:///work/%0aa.ts', '/work/a.ts:0', '/work/a.ts:1:0']) {
    assert.equal(menus.extractFileTarget(new ElementNode('code', {}, raw), '/work'), null, raw);
  }
  for (const raw of ['https://example.com/a.ts', '/c/conv-1', '../secret.env', 'data:text/plain,a.ts', 'file:///work/%2e%2e/a.ts',
    'javascript:12', 'data:12', 'mailto:12', 'https:12', 'antigravity:12', 'vscode:12']) {
    assert.equal(menus.extractFileTarget(new ElementNode('span', { 'data-uri': raw }), '/work'), null, raw);
  }
});

test('#149 按钮兜底只读六层明确文件属性，普通按钮、外链及非法 URI 不误判', (t) => {
  installEnvironment(t, true);
  for (const areaId of ['conversation-view', 'autoscroll-viewport', 'overview-panel', 'agent-response', 'worked-for-collapsible', 'changed-files-card', 'artifact-card']) {
    for (const [tag, attrs] of [['button', {}], ['a', {}], ['div', { role: 'button' }]]) {
      const child = new ElementNode('span'); const button = new ElementNode(tag, attrs, child);
      new ElementNode('div', { 'data-testid': areaId }, button);
      button.__reactFiber$test = fiberAtDepth({ fileUri: 'src/a.ts' }, 6);
      assert.equal(menus.extractFileTarget(child, '/work').filePath, '/work/src/a.ts');
      button.__reactFiber$test = fiberAtDepth({ fileUri: 'src/a.ts' }, 7); assert.equal(menus.extractFileTarget(child), null);
      for (const props of [{ path: 'src/a.ts' }, { uri: '/work/a.ts' }, { href: '/work/a.ts' }, {},
        { fileUri: 'some file.ts' }, { fileUri: ' src/a.ts' }, { fileUri: '#anchor' }, { fileUri: 'file:///work/a%20b.ts' },
        { fileUri: { scheme: 'https', path: '/a.ts' } }, { fileUri: 'src/../secret.env' }]) {
        button.__reactFiber$test = { memoizedProps: props }; assert.equal(menus.extractFileTarget(child, '/work'), null, JSON.stringify(props));
      }
      for (const props of [{ fileUri: '/work/a.ts' }, { bookmarkUri: '/work/a.ts' }, { href: 'file:///work/a.ts' }]) {
        button.__reactProps$test = props; assert.equal(menus.extractFileTarget(child).filePath, '/work/a.ts');
      }
    }
  }
  const link = new ElementNode('a', { href: 'https://example.com' }); link.__reactProps$test = { fileUri: '/work/a.ts' };
  new ElementNode('div', { 'data-testid': 'overview-panel' }, link); assert.equal(menus.extractFileTarget(link), null);
  const outside = new ElementNode('button'); outside.__reactProps$test = { fileUri: '/work/a.ts' }; assert.equal(menus.extractFileTarget(outside), null);
});

test('#149 分区与项目菜单端到端：新建会话自动归类跳转与分类变更，仅成功后刷新', async (t) => {
  const h = await clientHarness(t, {}, '__AGY_PRISM_L2_CONFIG__', () => {}, true);
  const opts = h.options('SidebarSwitcherController'); const side = h.instances.get('SidebarSwitcherController');
  const menu = h.instances.get('PrismContextMenuController');
  const folder = { folderId: 'folder-a', folderName: '当前分区', projectKey: 'project-a', clientX: 81, clientY: 92 };
  const ungrouped = { projectKey: 'project-a', projectLabel: '当前项目', clientX: 61, clientY: 72 };
  const project = { projectKey: 'project-a', projectLabel: '当前项目', clientX: 71, clientY: 82 };
  assert.equal(h.callbacks().resolveWorkspaceRoot(), '');
  await h.win.__agyPrismLayer2RunAction({ type: 'switcher_sessions_result', data: { ok: true, rootDir: '/work' } });
  assert.equal(h.callbacks().resolveWorkspaceRoot(), '/work');

  // 1. 分区 / 未分组 / 项目右键「新建会话」：点击直接建空会话，收到回执立即写入 store、跳转并异步刷新
  const createCases = [
    [() => opts.onOpenFolderContextMenu(folder), '在此分区新建会话', { projectKey: 'project-a', folderId: 'folder-a' }],
    [() => opts.onOpenUngroupedContextMenu(ungrouped), '新建会话', { projectKey: 'project-a', folderId: null }],
    [() => opts.onOpenProjectContextMenu(project), '在此项目新建会话', { projectKey: 'project-a', folderId: null }]
  ];
  for (const [open, label, expected] of createCases) {
    open();
    const html = menu.openMenuHost.shadowRoot.innerHTML;
    assert.ok(renderedRows(html)[0][2].includes(label), `首位菜单项应为 ${label}`);
    clickRenderedMenu(menu, label);
    const req = h.lastRequest('create_conversation');
    assert.equal(req.projectKey, expected.projectKey);
    assert.equal(req.folderId ?? null, expected.folderId);
    assert.equal(req.initialPrompt, undefined);
    const createdStore = taxonomyStore({ sessions: { 'conv-new-1': { conversationId: 'conv-new-1', folderId: expected.folderId, updatedAtMs: 2 } } });
    await h.respond(req, { ok: true, conversationId: 'conv-new-1', folderId: expected.folderId, store: createdStore });
    assert.deepEqual(side.data?.taxonomy, createdStore);
    const refresh = h.lastRequest('list_switcher_sessions');
    assert.equal(refresh.skipFiles, true);
    await h.respond(refresh, { data: { ok: true } });
  }

  // 2. 分区、未分组与项目分类变更
  const mutations = [
    [() => opts.onOpenFolderContextMenu(folder), '新建子分区', '子分区', { action: 'create_folder', name: '子分区', projectKey: 'project-a', parentId: 'folder-a' }],
    [() => opts.onOpenFolderContextMenu(folder), '重命名分区', '改名分区', { action: 'rename_folder', folderId: 'folder-a', name: '改名分区' }],
    [() => opts.onOpenFolderContextMenu(folder), '删除分区', null, { action: 'delete_folder', folderId: 'folder-a' }],
    [() => opts.onOpenUngroupedContextMenu(ungrouped), '在此项目下新建分区', '未分组根分区', { action: 'create_folder', name: '未分组根分区', projectKey: 'project-a', parentId: null }],
    [() => opts.onOpenProjectContextMenu(project), '在此项目下新建分区', '根分区', { action: 'create_folder', name: '根分区', projectKey: 'project-a', parentId: null }]
  ];
  for (const [open, label, name, expected] of mutations) for (const ok of [false, true]) {
    const before = h.requests.filter((r) => r.type === 'list_switcher_sessions').length;
    open();
    const html = menu.openMenuHost.shadowRoot.innerHTML;
    assert.match(html, /width="14" height="14" fill="none" stroke="currentColor"/);
    const position = menu.openMenuHost.shadowRoot.querySelector('.menu').style;
    const expectedPos = name === '未分组根分区' ? ['61px', '72px'] : label === '在此项目下新建分区' ? ['71px', '82px'] : ['81px', '92px'];
    assert.equal(position.left, expectedPos[0]);
    assert.equal(position.top, expectedPos[1]);
    if (label === '删除分区') assert.ok(renderedRows(html).find(([, , content]) => content.includes(label))[1].includes('is-danger'));
    clickRenderedMenu(menu, label);
    if (name) {
      if (label === '重命名分区') assert.equal(menu.openRenameHost.shadowRoot.querySelector('input').value, folder.folderName);
      confirmMenuInput(menu, name);
    }
    const request = h.lastRequest('session_taxonomy'); const { type, requestId, docGen, ...body } = request;
    assert.deepEqual(body, expected); assert.equal(docGen, 'doc-new'); assert.ok(requestId);
    await h.respond(request, { data: { ok } });
    assert.equal(h.requests.filter((r) => r.type === 'list_switcher_sessions').length, before + Number(ok));
    if (ok) {
      const refresh = h.lastRequest('list_switcher_sessions'); assert.equal(refresh.skipFiles, true);
      await h.respond(refresh, { data: { ok: true } });
    }
  }
  const before = h.requests.length;
  opts.onOpenFolderContextMenu(folder); clickRenderedMenu(menu, '重命名分区'); confirmMenuInput(menu, folder.folderName);
  opts.onOpenFolderContextMenu(folder); clickRenderedMenu(menu, '新建子分区'); confirmMenuInput(menu, '   ');
  assert.equal(h.requests.length, before);
  opts.onOpenFolderContextMenu(folder); clickRenderedMenu(menu, '新建子分区');
  assert.ok([...h.timers.values()].some((timer) => timer.ms === 20));
  h.cleanup(); await microtasks(); assert.equal(h.timers.size, 0); assert.equal(menu.openRenameHost, null);
});

test('#149 分区树右键独立可用：关闭全局双区右键时文档放行，分区右键与新建会话仍可用', async (t) => {
  const h = await clientHarness(t, { flags: { contextMenuBtw: false }, workspaceUx: { taxonomyEnabled: true } }, '__AGY_PRISM_L2_CONFIG__', () => {}, true);
  const menu = h.instances.get('PrismContextMenuController');
  assert.ok(menu, '仅开启分区树时仍须初始化菜单控制器以承载分区右键');
  const docEv = event('contextmenu', new ElementNode('div', { 'data-testid': 'conversation-view' }));
  h.doc.dispatchEvent(docEv);
  assert.equal(docEv.defaultPrevented, false, 'contextMenuBtw 关闭时不得拦截全局文档右键');
  const opts = h.options('SidebarSwitcherController');
  opts.onOpenFolderContextMenu({ folderId: 'f1', folderName: '研发', projectKey: 'p1', clientX: 50, clientY: 60 });
  assert.ok(menu.openMenuHost, '自定义分区右键菜单应正常弹出');
  clickRenderedMenu(menu, '在此分区新建会话');
  const req = h.lastRequest('create_conversation');
  assert.equal(req.projectKey, 'p1');
  assert.equal(req.folderId, 'f1');
  h.cleanup();
});

test('#149 项目分区展开接线：优先控制器接口，旧版本同步影子树状态和展开偏好', async (t) => {
  const h = await clientHarness(t, {}, '__AGY_PRISM_L2_CONFIG__', () => {}, true);
  const side = h.instances.get('SidebarSwitcherController'); const menu = h.instances.get('PrismContextMenuController');
  const opts = h.options('SidebarSwitcherController');
  const key = '项目["特殊"]'; const calls = []; let geometry = 0;
  side.syncSidebarTreeGeometry = () => geometry++;
  const invoke = (expand, projectKey = key) => {
    opts.onOpenProjectContextMenu({ projectKey, projectLabel: '项目', clientX: 40, clientY: 50 });
    clickRenderedMenu(menu, expand ? '展开全部分区' : '折叠全部分区');
  };
  side.setAllFoldersOpen = function (...args) { assert.equal(this, side); calls.push(['all', ...args]); };
  side.setProjectFoldersExpanded = function (...args) { assert.equal(this, side); calls.push(['legacy', ...args]); };
  invoke(true); invoke(false); assert.deepEqual(calls, [['all', key, true], ['all', key, false]]);
  calls.length = 0; side.setAllFoldersOpen = undefined;
  invoke(true); invoke(false); assert.deepEqual(calls, [['legacy', key, true], ['legacy', key, false]]);
  assert.equal(h.requests.filter((r) => r.type === 'list_switcher_sessions').length, 0);
  side.setProjectFoldersExpanded = undefined;
  const host = new ElementNode('div', { id: 'agy-prism-l2-sidebar-tree' }); const root = host.attachShadow(); h.doc.body.append(host);
  const child = new ElementNode('details', { class: 'folder' });
  const folder = new ElementNode('details', { class: 'folder' }, child);
  const ungrouped = new ElementNode('details', { class: 'ungrouped' });
  const project = new ElementNode('details', { 'data-project-group': key }, folder, ungrouped);
  const otherFolder = new ElementNode('details', { class: 'folder' });
  const other = new ElementNode('details', { 'data-project-group': key + '-other' }, otherFolder);
  root.append(project, other); project.open = false; folder.open = false; child.open = false; ungrouped.open = false;
  const toggles = []; for (const node of [project, folder, child, ungrouped, other, otherFolder]) {
    node.addEventListener('toggle', () => toggles.push([node, node.open]));
  }
  invoke(true);
  for (const node of [project, folder, child, ungrouped]) assert.equal(node.open, true);
  assert.deepEqual(toggles, [[project, true], [folder, true], [child, true], [ungrouped, true]]); assert.equal(geometry, 1);
  toggles.length = 0; invoke(false);
  assert.equal(project.open, true); for (const node of [folder, child, ungrouped]) assert.equal(node.open, false);
  assert.deepEqual(toggles, [[folder, false], [child, false], [ungrouped, false]]); assert.equal(geometry, 2);
  assert.equal(other.open, true); assert.equal(otherFolder.open, true);
  invoke(true, '不存在的项目'); const request = h.lastRequest('list_switcher_sessions'); assert.equal(request.skipFiles, true);
  await h.respond(request, { data: { ok: true } }); h.cleanup(); assert.equal(h.timers.size, 0);
});

test('#149 会话重置：初始加载不触发，显式切换立即重置且路由和遥测检测去重', async (t) => {
  for (const initialPath of ['/c/conversation-a', '/']) await t.test(initialPath, async (sub) => {
    const h = await clientHarness(sub, {}, '__AGY_PRISM_L2_CONFIG__', (env) => { env.win.location.pathname = initialPath; });
    const turbo = h.instances.get('DomTurboController'); const side = h.instances.get('SidebarSwitcherController');
    assert.equal(turbo.conversationResets, 0); h.flush(120); assert.equal(turbo.conversationResets, 0);
    const order = []; turbo.onConversationChanged = () => { turbo.conversationResets++; order.push('reset'); };
    const setData = side.setData.bind(side); side.setData = (data) => { order.push('data'); setData(data); };
    const observer = h.observers.find((o) => o.target === h.doc.body && o.options?.childList && o.options?.subtree);
    const syncAnchors = () => { observer.callback([{ target: h.composer, addedNodes: [] }]); h.flush(260); };
    const switchSession = h.options('SidebarSwitcherController').onSwitchSession;
    let previousMetrics = h.requests.filter((r) => r.type === 'pull_metrics').length;
    switchSession('conversation-next'); assert.equal(turbo.conversationResets, 1); assert.equal(order[0], 'reset');
    assert.equal(h.requests.filter((r) => r.type === 'pull_metrics').length, previousMetrics, '重置先于延迟遥测');
    h.flush(60); syncAnchors(); assert.equal(turbo.conversationResets, 1);
    assert.equal(h.lastRequest('pull_metrics').conversationId, 'conversation-next');
    order.length = 0; h.win.location.pathname = '/c/conversation-native'; syncAnchors();
    assert.equal(turbo.conversationResets, 2); assert.equal(order[0], 'reset'); assert.equal(h.lastRequest('pull_metrics').conversationId, 'conversation-native');
    syncAnchors(); assert.equal(turbo.conversationResets, 2);
    const stop = new ElementNode('button', { 'data-testid': 'stop-button' }); h.composer.append(stop);
    order.length = 0; h.win.location.pathname = '/c/conversation-telemetry'; h.flush(3500);
    assert.equal(turbo.conversationResets, 3); assert.equal(order[0], 'reset'); assert.equal(h.lastRequest('pull_metrics').conversationId, 'conversation-telemetry');
    syncAnchors(); h.flush(3500); assert.equal(turbo.conversationResets, 3);
    h.win.location.pathname = '/'; syncAnchors(); assert.equal(turbo.conversationResets, 4);
    h.flush(3500); assert.equal(turbo.conversationResets, 4);
    switchSession('conversation-telemetry'); assert.equal(turbo.conversationResets, 5);
    syncAnchors(); h.flush(60); assert.equal(turbo.conversationResets, 5);
    switchSession('conversation-telemetry'); assert.equal(turbo.conversationResets, 6, '显式切换强制重置');
    h.flush(60); syncAnchors(); assert.equal(turbo.conversationResets, 6);
    // 并行任务尚未提供可选接口时，客户端继续工作且不抛异常。
    turbo.onConversationChanged = undefined;
    assert.doesNotThrow(() => switchSession('conversation-legacy')); syncAnchors(); h.flush(60);
    h.cleanup(); assert.equal(h.timers.size, 0);
  });
});

test('#149 性能：常规刷新跳过文件，只有目录请求和抽屉打开加载文件', async (t) => {
  let now = 1_700_000_000_000; t.mock.method(Date, 'now', () => now);
  const h = await clientHarness(t); const opts = h.options('SidebarSwitcherController');
  const complete = async (skipFiles) => {
    const request = h.lastRequest('list_switcher_sessions'); assert.equal(request.skipFiles, skipFiles);
    await h.respond(request, { data: { ok: true, rootDir: '/work' } });
  };
  h.flush(300); await complete(true);
  let pending = opts.onRequestRefresh(); await complete(true); await pending;
  h.doc.dispatchEvent(event('keydown', h.doc, { key: 'k', metaKey: true, shiftKey: true })); await complete(true);
  now += 5001; h.doc.dispatchEvent(event('pointerover', new ElementNode('aside'))); await complete(true);
  now += 5001; h.doc.dispatchEvent(event('contextmenu', new ElementNode('aside'))); await complete(true);
  now += 15_000; h.flush(15_000); await complete(true);
  now += 5001; h.doc.dispatchEvent(event('visibilitychange', h.doc)); await complete(true);
  pending = opts.onRequestFiles({ rootDir: '/work', relDir: 'src' }); await complete(false); await pending;
  const button = new ElementNode('button', { 'data-action': 'toggle-edge', 'aria-expanded': 'false' });
  h.doc.dispatchEvent(event('click', button)); await complete(false);
  const count = h.requests.length; button.setAttribute('aria-expanded', 'true'); h.doc.dispatchEvent(event('click', button)); assert.equal(h.requests.length, count);
  pending = h.callbacks().onDeleteFolder({ folderId: 'f', projectKey: 'p' });
  await h.respond(h.lastRequest('session_taxonomy'), { data: { ok: true } }); await complete(true); await pending;
  assert.ok([...h.timers.values()].some((timer) => timer.interval && timer.ms === 15_000));
  assert.ok(![...h.timers.values()].some((timer) => timer.interval && timer.ms === 12_000));
  h.cleanup(); await microtasks(); assert.equal(h.timers.size, 0);
});

test('#149 本地两秒检查：隐藏态不读取 DOM、不更新计时，卸载清空全部定时器', async (t) => {
  const h = await clientHarness(t, { flags: { mascot: true } }); const mascot = h.instances.get('PrismMascotStage');
  const tick = [...h.timers.values()].find((timer) => timer.interval && timer.ms === 2000); assert.ok(tick);
  assert.ok(![...h.timers.values()].some((timer) => timer.interval && timer.ms === 1000));
  let queries = 0; const query = h.doc.querySelector.bind(h.doc); h.doc.querySelector = (...args) => { queries++; return query(...args); };
  for (const [visibility, hidden] of [['hidden', false], ['visible', true]]) {
    h.doc.visibilityState = visibility; h.doc.hidden = hidden;
    const count = mascot.runStates.length; tick.fn(); assert.equal(mascot.runStates.length, count); assert.equal(queries, 0);
  }
  h.doc.visibilityState = 'visible'; h.doc.hidden = false;
  let count = mascot.runStates.length; tick.fn(); assert.ok(queries > 0); assert.equal(mascot.runStates.length, count + 1); assert.equal(mascot.runStates.at(-1), false);
  h.composer.append(new ElementNode('button', { 'data-testid': 'stop-button' }));
  count = mascot.runStates.length; tick.fn(); assert.equal(mascot.runStates.length, count + 1); assert.equal(mascot.runStates.at(-1), true);
  h.cleanup(); assert.equal(h.timers.size, 0);
});

test('分区右键排序菜单与客户端接线：上下移/置顶/置底边界禁用、移动到分区按 sortOrder 排列、桥接 reorder_folders', async (t) => {
  // 1. 右键分区菜单：同级多分区渲染排序四项，边界项禁用且点击不触发，非边界项产出精确顺序
  const hMenu = liveMenuHarness(t, { onReorderFolders: (p) => hMenu.calls.push({ name: 'reorderFolders', args: [p] }) });
  hMenu.menu.openFolderContextMenuAt({
    folderId: 'f1', folderName: '分区一', projectKey: 'p1', parentId: null, siblingIds: ['f1', 'f2', 'f3']
  }, 40, 40);
  const firstHtml = hMenu.menu.openMenuHost.shadowRoot.innerHTML;
  const rowByLabel = (label) => renderedRows(firstHtml).find(([, , content]) => content.includes(`<span class="lbl">${label}</span>`));
  assert.ok(/\bdisabled\b/.test(rowByLabel('上移分区')[1]));
  assert.ok(/\bdisabled\b/.test(rowByLabel('移至顶部')[1]));
  assert.equal(/\bdisabled\b/.test(rowByLabel('下移分区')[1]), false);
  assert.equal(/\bdisabled\b/.test(rowByLabel('移至底部')[1]), false);
  // 点击「下移分区」将 f1 与 f2 互换
  clickRenderedMenu(hMenu.menu, '下移分区');
  assert.deepEqual(hMenu.payload('reorderFolders'), { projectKey: 'p1', parentId: null, orderedFolderIds: ['f2', 'f1', 'f3'] });

  // 中间项点击「移至底部」
  hMenu.menu.openFolderContextMenuAt({
    folderId: 'f2', folderName: '分区二', projectKey: 'p1', parentId: 'root', siblingIds: ['f1', 'f2', 'f3']
  }, 40, 40);
  clickRenderedMenu(hMenu.menu, '移至底部');
  assert.deepEqual(hMenu.payload('reorderFolders'), { projectKey: 'p1', parentId: 'root', orderedFolderIds: ['f1', 'f3', 'f2'] });

  // 2. 客户端接线：taxonomyContext 按手动 sortOrder 排列，侧栏拖拽与右键排序均发往 session_taxonomy(reorder_folders)
  const h = await clientHarness(t);
  await h.win.__agyPrismLayer2RunAction({
    type: 'switcher_sessions_result',
    data: {
      ok: true,
      activeProject: 'p1',
      sessions: [],
      taxonomy: taxonomyStore({
        folders: [
          { id: 'f-last', projectKey: 'p1', name: '最后', parentId: null, sortOrder: 2 },
          { id: 'f-first', projectKey: 'p1', name: '第一', parentId: null, sortOrder: 0 },
          { id: 'f-mid', projectKey: 'p1', name: '中间', parentId: null, sortOrder: 1 }
        ]
      })
    }
  });
  const taxCtx = h.callbacks().getSessionTaxonomyContext('c1');
  assert.deepEqual(taxCtx.folders.map((item) => item.id), ['f-first', 'f-mid', 'f-last']);

  const opts = h.options('SidebarSwitcherController');
  const dropPending = opts.onDropAction({
    type: 'reorder_folders',
    conversationIds: [],
    projectKey: 'p1',
    parentId: null,
    folderId: 'f-last',
    orderedIds: ['f-last', 'f-first', 'f-mid']
  });
  const dropReq = h.lastRequest('session_taxonomy');
  assert.equal(dropReq.action, 'reorder_folders');
  assert.deepEqual(dropReq.orderedFolderIds, ['f-last', 'f-first', 'f-mid']);
  await h.respond(dropReq, { data: { ok: true } });
  await dropPending;

  const menuPending = h.callbacks().onReorderFolders({ projectKey: 'p1', parentId: null, orderedFolderIds: ['f-mid', 'f-first', 'f-last'] });
  const menuReq = h.lastRequest('session_taxonomy');
  assert.equal(menuReq.action, 'reorder_folders');
  assert.deepEqual(menuReq.orderedFolderIds, ['f-mid', 'f-first', 'f-last']);
  await h.respond(menuReq, { data: { ok: true } });
  const refreshReq = h.lastRequest('list_switcher_sessions');
  await h.respond(refreshReq, { data: { ok: true, rootDir: '/work' } });
  await menuPending;
  h.cleanup();
});

test('分区层级拖拽与右键「调整分区层级」二级子菜单：桥接 session_taxonomy(move_folder)', async (t) => {
  // 1. 右键分区菜单：渲染「调整分区层级」子菜单，当前父级禁用，点击目标项触发 onMoveFolder
  const hMenu = liveMenuHarness(t, { onMoveFolder: (p) => hMenu.calls.push({ name: 'moveFolder', args: [p] }) });
  hMenu.menu.openFolderContextMenuAt({
    folderId: 'sub1',
    folderName: '子分区',
    projectKey: 'p1',
    parentId: 'root1',
    moveTargets: [
      { id: null, label: '顶级分区（项目根级）', depth: 0, current: false },
      { id: 'root1', label: '根一', depth: 1, current: true },
      { id: 'root2', label: '根二', depth: 1, color: '#007AFF', current: false }
    ]
  }, 40, 40);
  const menuHtml = hMenu.menu.openMenuHost.shadowRoot.innerHTML;
  const moveRow = renderedRows(menuHtml).find(([, , content]) => content.includes('<span class="lbl">调整分区层级</span>'));
  assert.ok(moveRow, '分区右键菜单应包含调整分区层级入口');
  const moveIdx = Number(moveRow[1].match(/data-idx="(\d+)"/)[1]);
  const submenu = openRenderedSubmenu(hMenu.menu, moveIdx);
  assert.ok(submenu.innerHTML.includes('顶级分区（项目根级）'));
  assert.ok(submenu.innerHTML.includes('根二'));
  const subRows = renderedRows(submenu.innerHTML);
  const currentRootRow = subRows.find(([, , content]) => content.includes('<span class="lbl">根一</span>'));
  assert.ok(/\bdisabled\b/.test(currentRootRow[1]), '当前父分区在子菜单中应禁用');
  const targetRow = subRows.find(([, , content]) => content.includes('<span class="lbl">根二</span>'));
  const targetIdx = targetRow[1].match(/data-sidx="(\d+)"/)[1];
  const targetBtn = submenu.querySelector(`button[data-sidx="${targetIdx}"]`);
  submenu.dispatchEvent(event('click', targetBtn));
  assert.deepEqual(hMenu.payload('moveFolder'), { folderId: 'sub1', parentId: 'root2', projectKey: 'p1' });

  // 2. 客户端接线：侧栏拖拽 move_folder、onMoveFolder 与右键 onMoveFolder 均发往 session_taxonomy(move_folder)
  const h = await clientHarness(t);
  const opts = h.options('SidebarSwitcherController');
  const dropPending = opts.onDropAction({
    type: 'move_folder',
    conversationIds: [],
    projectKey: 'p1',
    parentId: 'root2',
    folderId: 'sub1',
    orderedIds: ['existing', 'sub1']
  });
  const dropReq = h.lastRequest('session_taxonomy');
  assert.equal(dropReq.action, 'move_folder');
  assert.equal(dropReq.folderId, 'sub1');
  assert.equal(dropReq.parentId, 'root2');
  assert.deepEqual(dropReq.orderedFolderIds, ['existing', 'sub1']);
  await h.respond(dropReq, { data: { ok: true } });
  await dropPending;

  const movePending = opts.onMoveFolder({ folderId: 'sub1', parentId: null, projectKey: 'p1', orderedFolderIds: ['root1', 'root2', 'sub1'] });
  const moveReq = h.lastRequest('session_taxonomy');
  assert.equal(moveReq.action, 'move_folder');
  assert.equal(moveReq.folderId, 'sub1');
  assert.equal(moveReq.parentId, null);
  assert.deepEqual(moveReq.orderedFolderIds, ['root1', 'root2', 'sub1']);
  await h.respond(moveReq, { data: { ok: true } });
  const refreshReq1 = h.lastRequest('list_switcher_sessions');
  await h.respond(refreshReq1, { data: { ok: true, rootDir: '/work' } });
  await movePending;

  const ctxPending = h.callbacks().onMoveFolder({ folderId: 'sub1', parentId: 'root2', projectKey: 'p1' });
  const ctxReq = h.lastRequest('session_taxonomy');
  assert.equal(ctxReq.action, 'move_folder');
  assert.equal(ctxReq.folderId, 'sub1');
  assert.equal(ctxReq.parentId, 'root2');
  await h.respond(ctxReq, { data: { ok: true } });
  const refreshReq2 = h.lastRequest('list_switcher_sessions');
  await h.respond(refreshReq2, { data: { ok: true, rootDir: '/work' } });
  await ctxPending;
  h.cleanup();
});

test('语言热更新：保留侧栏分区树与全部控制器实例零销毁，仅改插件面板翻译时零 DOM 重扫', async (t) => {
  const h = await clientHarness(t, {
    localization: { enabled: true, locale: 'zh-CN', translateHostUi: true, translatePluginUi: true },
    flags: { contextMenuBtw: true, effortSlider: true, modelHoldHint: true }
  });
  const run = h.win.__agyPrismLayer2RunAction;
  const sidebar = h.instances.get('SidebarSwitcherController');
  const translator = h.instances.get('HostDomTranslator');
  const holdHint = h.instances.get('ModelHoldHintController');
  const originalHosts = [...h.doc.body.children];

  assert.equal(translator.appliedPacks.length, 1);
  assert.equal(translator.appliedPacks[0]?.code, 'zh-CN');
  assert.equal(holdHint.options.getLocale(), 'zh-CN');

  // 过期 docGen 必须忽略
  await run({
    type: 'localization_updated',
    docGen: 'stale',
    localization: { enabled: true, locale: 'en', translateHostUi: true, translatePluginUi: true },
    customLocalePack: null
  });
  assert.equal(translator.appliedPacks.length, 1);

  // 切到英文：同步还原宿主 DOM，侧栏分区树实例与宿主节点原地不动
  const resEn = await run({
    type: 'localization_updated',
    docGen: 'doc-new',
    localization: { enabled: true, locale: 'en', translateHostUi: true, translatePluginUi: true },
    customLocalePack: null
  });
  assert.deepEqual(resEn, { ok: true, message: 'localization_updated' });
  assert.equal(translator.appliedPacks.length, 2);
  assert.equal(translator.appliedPacks.at(-1), null);
  assert.equal(holdHint.options.getLocale(), 'en');
  assert.equal(h.instances.get('SidebarSwitcherController'), sidebar);
  assert.equal(sidebar.disposed, false);
  assert.deepEqual(h.doc.body.children, originalHosts);

  // 切到繁体中文：同步切换语言包
  await run({
    type: 'localization_updated',
    docGen: 'doc-new',
    localization: { enabled: true, locale: 'zh-TW', translateHostUi: true, translatePluginUi: true },
    customLocalePack: null
  });
  assert.equal(translator.appliedPacks.length, 3);
  assert.equal(translator.appliedPacks.at(-1)?.code, 'zh-TW');
  assert.equal(holdHint.options.getLocale(), 'zh-TW');

  // 仅开关 translatePluginUi（宿主语言包未变）：必须短路跳过 DOM 重扫
  await run({
    type: 'localization_updated',
    docGen: 'doc-new',
    localization: { enabled: true, locale: 'zh-TW', translateHostUi: true, translatePluginUi: false },
    customLocalePack: null
  });
  assert.equal(translator.appliedPacks.length, 3);

  // 外挂自定义语言包生效与移除回退
  const jaPack = { code: 'ja', name: 'Japanese', nativeName: '日本語', builtin: false, exact: { Projects: 'プロジェクト' }, patterns: [], pluginUi: {} };
  await run({
    type: 'localization_updated',
    docGen: 'doc-new',
    localization: { enabled: true, locale: 'ja', translateHostUi: true, translatePluginUi: true },
    customLocalePack: jaPack
  });
  assert.equal(translator.appliedPacks.at(-1), jaPack);
  await run({
    type: 'localization_updated',
    docGen: 'doc-new',
    localization: { enabled: true, locale: 'zh-CN', translateHostUi: true, translatePluginUi: true },
    customLocalePack: null
  });
  assert.equal(translator.appliedPacks.at(-1)?.code, 'zh-CN');
  assert.equal(sidebar.disposed, false);
  h.cleanup();
});

test('侧栏分区同窗口快照秒恢复：写入精简会话与分区快照，重注首帧即刻回填并在清空/过期时失效', async (t) => {
  const store = new Map();
  const mockSessionStorage = {
    getItem: (k) => store.has(k) ? store.get(k) : null,
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); }
  };
  let now = 1_700_000_000_000;
  t.mock.method(Date, 'now', () => now);

  const h1 = await clientHarness(t, {}, '__AGY_PRISM_L2_CONFIG__', ({ win }) => {
    win.sessionStorage = mockSessionStorage;
  });
  assert.equal(h1.options('SidebarSwitcherController').initialData, undefined);
  await h1.win.__agyPrismLayer2RunAction({
    type: 'switcher_sessions_result',
    data: {
      ok: true,
      activeProject: 'p1',
      rootDir: '/work',
      projectLabels: { p1: 'Prism' },
      taxonomy: taxonomyStore({ folders: [{ id: 'f1', projectKey: 'p1', name: '核心分区', parentId: null }] }),
      sessions: [{ conversationId: 'c1', title: '测试会话', projectKey: 'p1', folderId: 'f1', state: 'idle', summary: '超长摘要不应持久化' }]
    }
  });
  assert.equal(store.size, 1);
  const rawSaved = [...store.values()][0];
  assert.equal(rawSaved.includes('超长摘要不应持久化'), false, '快照仅保留树渲染精简字段');
  h1.cleanup();

  // 模拟同窗口结构重注：构造瞬间即携带 initialData，0ms 还原分区树
  const h2 = await clientHarness(t, {}, '__AGY_PRISM_L2_CONFIG__', ({ win }) => {
    win.sessionStorage = mockSessionStorage;
  });
  const restored = h2.options('SidebarSwitcherController').initialData;
  assert.ok(restored);
  assert.equal(restored.sessions.length, 1);
  assert.equal(restored.sessions[0].conversationId, 'c1');
  assert.equal(restored.taxonomy.folders[0].name, '核心分区');

  // 收到真实空数据时自动移除旧快照
  await h2.win.__agyPrismLayer2RunAction({
    type: 'switcher_sessions_result',
    data: { ok: true, activeProject: 'p1', sessions: [], taxonomy: taxonomyStore() }
  });
  assert.equal(store.size, 0);
  h2.cleanup();

  // 超过 5 分钟 TTL 的过期快照不得复用
  mockSessionStorage.setItem('agy_prism_l2_sidebar_snapshot_v1', JSON.stringify({
    savedAtMs: now - 6 * 60_000,
    data: { sessions: [{ conversationId: 'old', title: '过期' }] }
  }));
  const h3 = await clientHarness(t, {}, '__AGY_PRISM_L2_CONFIG__', ({ win }) => {
    win.sessionStorage = mockSessionStorage;
  });
  assert.equal(h3.options('SidebarSwitcherController').initialData, undefined);
  h3.cleanup();
});

test('syncHostBodyThemeClass 同步宿主 body/html 的 dark 类并在卸载时精确还原', async (t) => {
  const h = await clientHarness(t, { themeMode: 'obsidian', flags: { theme: true } }, '__AGY_PRISM_L2_CONFIG__', ({ doc }) => {
    doc.body.className = 'theme-standalone';
    doc.documentElement.className = 'overlay-scrollbars';
  });
  assert.equal(h.doc.body.classList.contains('dark'), true, '暗色主题应添加 body.dark 以命中宿主暗色选择器');
  assert.equal(h.doc.documentElement.classList.contains('dark'), true, '暗色主题应同步 html.dark');
  assert.equal(h.doc.body.classList.contains('theme-dark'), true);

  await h.win.__agyPrismLayer2RunAction({ type: 'theme_updated', themeMode: 'crystal', accentPreset: 'cobalt' });
  assert.equal(h.doc.body.classList.contains('dark'), false, '浅色主题应移除 body.dark');
  assert.equal(h.doc.documentElement.classList.contains('dark'), false, '浅色主题应移除 html.dark');
  assert.equal(h.doc.body.classList.contains('theme-light'), true);

  h.cleanup();
  assert.equal(h.doc.body.classList.contains('dark'), false, '卸载时应还原宿主原始 dark 类状态');
  assert.equal(h.doc.documentElement.classList.contains('dark'), false);
});

test('客户端消费 taxonomy_updated 在有消息非 /c/ 页面保留高亮、切到空白新对话清除旧高亮，且 POSIX 路径区分大小写', async (t) => {
  const uuid = 'c0f80911-7432-4f95-b49c-5b7ecd9e9e6d';
  const legacyPath = '/Users/dev/work/home-repo';
  const diffCasePosixPath = '/Users/dev/work/Home-Repo';
  // 模拟不含 /c/<id> 但已有消息气泡的活跃对话页（isNewChat === false）
  const h = await clientHarness(t, {}, '__AGY_PRISM_L2_CONFIG__', ({ win }) => {
    win.location.pathname = '/';
  });
  const msgNode = new ElementNode('article', { 'data-testid': 'user-message' }, '首轮消息');
  h.doc.body.append(msgNode);

  await h.win.__agyPrismLayer2RunAction({
    type: 'switcher_sessions_result',
    data: {
      ok: true,
      activeProject: uuid,
      activeConversationId: 'conv-keep-1',
      projectLabels: { [uuid]: 'home-repo' },
      projectAliases: { [legacyPath]: uuid },
      sessions: [{ conversationId: 'conv-keep-1', title: '首装排查', projectId: uuid, projectKey: uuid, workspace: 'home-repo', lastModifiedMs: 100 }],
      taxonomy: taxonomyStore()
    }
  });
  // 设置页新建分区后 Sidecar 推送 taxonomy_updated（不携带 activeConversationId）
  const nextStore = taxonomyStore({
    folders: [
      { id: 'f-new', name: '新分区', projectKey: uuid, parentId: null, sortOrder: 1, createdAtMs: 2, updatedAtMs: 2 },
      { id: 'f-legacy', name: '历史路径分区', projectKey: legacyPath, parentId: null, sortOrder: 0, createdAtMs: 1, updatedAtMs: 1 },
      { id: 'f-diff-case', name: '不同大小写目录分区', projectKey: diffCasePosixPath, parentId: null, sortOrder: 2, createdAtMs: 3, updatedAtMs: 3 }
    ]
  });
  const res = await h.win.__agyPrismLayer2RunAction({
    type: 'taxonomy_updated',
    taxonomy: nextStore,
    projectLabels: { [uuid]: 'home-repo' },
    projectAliases: { [legacyPath]: uuid }
  });
  assert.equal(res?.ok, true);
  const sidebarCtrl = h.instances.get('SidebarSwitcherController');
  assert.equal(sidebarCtrl.data.activeConversationId, 'conv-keep-1', '有消息的非 /c/ 页面收到 taxonomy_updated 应保留已有 activeConversationId');
  assert.equal(sidebarCtrl.data.projectAliases?.[legacyPath], uuid);
  assert.equal(sidebarCtrl.data.taxonomy?.folders.length, 3);

  // 右键上下文应将同项目历史路径分区与新 UUID 分区按 sortOrder 统一排序并归属到同一 UUID，
  // 且 POSIX 不同大小写目录保留原键、不得被错并到 uuid
  const ctx = h.callbacks().getSessionTaxonomyContext('conv-keep-1');
  assert.equal(ctx.projectKey, uuid);
  assert.deepEqual(ctx.folders.map((f) => [f.id, f.projectKey]), [
    ['f-legacy', uuid],
    ['f-new', uuid],
    ['f-diff-case', diffCasePosixPath]
  ]);

  // 切换到「新建空白对话」页（pathname = '/' 且无消息节点，isNewChat === true）：
  // 收到不含 activeConversationId 的刷新回包时必须显式清除侧栏旧会话高亮，不得复活 conv-keep-1
  h.doc.body.childNodes = h.doc.body.childNodes.filter((node) => node !== msgNode);
  await h.win.__agyPrismLayer2RunAction({
    type: 'switcher_sessions_result',
    data: {
      ok: true,
      activeProject: uuid,
      projectLabels: { [uuid]: 'home-repo' },
      projectAliases: { [legacyPath]: uuid },
      sessions: [{ conversationId: 'conv-keep-1', title: '首装排查', projectId: uuid, projectKey: uuid, workspace: 'home-repo', lastModifiedMs: 100 }],
      taxonomy: nextStore
    }
  });
  assert.equal(sidebarCtrl.data.activeConversationId, undefined, '切到空白新对话页后必须清除侧栏旧会话高亮');

  // 空白新对话页继续收到 taxonomy_updated 也不得复活旧高亮
  await h.win.__agyPrismLayer2RunAction({
    type: 'taxonomy_updated',
    taxonomy: nextStore,
    projectLabels: { [uuid]: 'home-repo' },
    projectAliases: { [legacyPath]: uuid }
  });
  assert.equal(sidebarCtrl.data.activeConversationId, undefined, '空白新对话页收到 taxonomy_updated 仍应保持无旧高亮');

  // 模拟从空白新对话发出首条用户消息（isNewChat 变为 false 但尚无新 ID），此时收到 taxonomy_updated 绝不可复活旧 conv-keep-1
  const freshMsgNode = new ElementNode('article', { 'data-testid': 'user-message' }, '新对话首轮');
  h.doc.body.append(freshMsgNode);
  await h.win.__agyPrismLayer2RunAction({
    type: 'taxonomy_updated',
    taxonomy: nextStore,
    projectLabels: { [uuid]: 'home-repo' },
    projectAliases: { [legacyPath]: uuid }
  });
  assert.equal(sidebarCtrl.data.activeConversationId, undefined, '新对话首轮消息在 ID 未就绪前不得复活旧会话高亮');

  // 有消息的非 /c/ 页面通过侧栏切换会话后，紧接着收到 taxonomy_updated 应保留新切换的会话高亮而不倒退
  h.options('SidebarSwitcherController').onSwitchSession('conv-next-2');
  assert.equal(sidebarCtrl.data.activeConversationId, 'conv-next-2');
  await h.win.__agyPrismLayer2RunAction({
    type: 'taxonomy_updated',
    taxonomy: nextStore,
    projectLabels: { [uuid]: 'home-repo' },
    projectAliases: {}
  });
  assert.equal(sidebarCtrl.data.activeConversationId, 'conv-next-2', '切会话后收到 taxonomy_updated 不得倒退高亮');
  // 服务端撤回共享目录别名（下发空 projectAliases: {}）时，客户端必须整体替换清除旧映射而非浅合并滞留
  assert.equal(sidebarCtrl.data.projectAliases?.[legacyPath], undefined, '服务端撤回别名后客户端必须清除旧别名');
  const ctxAfterRevoke = h.callbacks().getSessionTaxonomyContext('conv-keep-1');
  assert.equal(
    ctxAfterRevoke.folders.find((f) => f.id === 'f-legacy')?.projectKey,
    legacyPath,
    '撤回别名后历史路径分区不再归并到原 UUID'
  );
  h.cleanup();

  // 空白新对话页首屏恢复含旧 activeConversationId 的 sessionStorage 快照时，必须丢弃旧高亮防止误 ack
  const snapshotStore = new Map();
  snapshotStore.set(
    'agy_prism_l2_sidebar_snapshot_v1',
    JSON.stringify({
      savedAtMs: Date.now(),
      data: {
        activeProject: uuid,
        activeConversationId: 'conv-stale-unread',
        sessions: [{ conversationId: 'conv-stale-unread', title: '未读旧会话', projectKey: uuid, state: 'unread_done' }]
      }
    })
  );
  const hBlank = await clientHarness(t, {}, '__AGY_PRISM_L2_CONFIG__', ({ win }) => {
    win.location.pathname = '/';
    win.sessionStorage = {
      getItem: (k) => (snapshotStore.has(k) ? snapshotStore.get(k) : null),
      setItem: (k, v) => { snapshotStore.set(k, String(v)); },
      removeItem: (k) => { snapshotStore.delete(k); }
    };
  });
  assert.equal(
    hBlank.options('SidebarSwitcherController').initialData?.activeConversationId,
    undefined,
    '空白新对话页恢复快照不得复活旧 activeConversationId'
  );
  hBlank.cleanup();
});

test('syncComposerAnchors：aux-pane-split 内的主输入框正常挂载监控条与宠物锚点，侧栏追问与子代理标签仍被跳过', async (t) => {
  let mainComposer = null;
  let mainRow = null;
  let sideRow = null;
  let focusScopeRow = null;
  let subagentRow = null;
  const h = await clientHarness(
    t,
    { flags: { vial: true, mascot: true, contextMenuBtw: true } },
    '__AGY_PRISM_L2_CONFIG__',
    ({ doc, win }) => {
      doc.body.childNodes = [];
      win.getComputedStyle = (el) => ({
        display: el?.getAttribute?.('data-row-flex') === '1' ? 'flex' : 'block',
        flexDirection: 'row',
        overflowY: 'visible',
        colorScheme: 'light',
        backgroundColor: 'rgb(255,255,255)'
      });
      globalThis.getComputedStyle = win.getComputedStyle;

      const makeComposerBlock = (rowFlag) => {
        const card = new ElementNode('div', { class: 'surface-composer-card' });
        const row = new ElementNode('div', { 'data-row-flex': rowFlag ? '1' : '0' });
        const trigger = new ElementNode('button', { 'data-testid': 'model-selector-trigger' }, 'Gemini');
        row.append(trigger);
        card.append(row);
        return { card, row, trigger };
      };

      // Antigravity 主窗口真实层级：aux-pane-split 外层容器同时包裹主对话区与右侧辅助面板
      const auxSplit = new ElementNode('div', { 'data-testid': 'aux-pane-split' });
      const mainPane = new ElementNode('div', { 'data-testid': 'conversation-view' });
      const mainBlock = makeComposerBlock(true);
      mainComposer = mainBlock.card;
      mainRow = mainBlock.row;
      mainPane.append(mainBlock.card);

      // 右侧 /btw 侧栏追问面板、焦点作用域侧栏、以及子代理标签页内的次级输入框应继续被排除
      const sidePanel = new ElementNode('div', { 'data-testid': 'side-question-panel' });
      const sideBlock = makeComposerBlock(true);
      sideRow = sideBlock.row;
      sidePanel.append(sideBlock.card);

      const focusScopePanel = new ElementNode('div', { 'data-side-panel-focus-scope': 'true' });
      const focusScopeBlock = makeComposerBlock(true);
      focusScopeRow = focusScopeBlock.row;
      focusScopePanel.append(focusScopeBlock.card);

      const subagentTab = new ElementNode('div', { 'data-testid': 'subagent-tab-conversation' });
      const subagentBlock = makeComposerBlock(true);
      subagentRow = subagentBlock.row;
      subagentTab.append(subagentBlock.card);

      auxSplit.append(mainPane, sidePanel, focusScopePanel, subagentTab);
      doc.body.append(auxSplit);
    }
  );

  const mainBars = mainRow.querySelectorAll('[data-agy-prism-inline-monitor]');
  assert.equal(mainBars.length, 1, 'aux-pane-split 内的主对话输入框必须正常挂载内嵌监控条');
  assert.equal(sideRow.querySelectorAll('[data-agy-prism-inline-monitor]').length, 0, '/btw 侧栏追问面板不得挂载监控条');
  assert.equal(focusScopeRow.querySelectorAll('[data-agy-prism-inline-monitor]').length, 0, '侧栏焦点作用域内不得挂载监控条');
  assert.equal(subagentRow.querySelectorAll('[data-agy-prism-inline-monitor]').length, 0, '子代理标签页内不得挂载监控条');

  const mascot = h.instances.get('PrismMascotStage');
  assert.ok(mascot, '启用 mascot 开关时应初始化宠物舞台');
  assert.equal(mascot.syncAnchorCalls.at(-1), mainComposer, '宠物舞台必须锚定到 aux-pane-split 内的主对话输入框，不得为 null');
  h.cleanup();
});

test('对话右键「创建分支对话（Fork）」直接复用原生菜单作为二级菜单：嵌套子菜单、平铺多项、单一直接项零误触与降级兜底', async (t) => {
  const waitSubmenuReady = async (subEl) => {
    const deadline = Date.now() + 400;
    while (Date.now() < deadline && subEl.innerHTML.includes('正在读取原生分支选项')) {
      await new Promise((r) => globalThis.setTimeout(r, 12));
    }
    await new Promise((r) => globalThis.setTimeout(r, 16));
  };
  const flushAsync = async () => {
    for (let i = 0; i < 6; i++) await new Promise((r) => globalThis.setTimeout(r, 8));
  };

  // 1. 嵌套原生 Fork 子菜单：展开自动探测并静默收起原生菜单，点击子项真实触发对应原生 menuitem 且零跳转残留
  {
    const h = liveMenuHarness(t);
    const nativeClicks = [];
    let activePortals = [];
    const closeNativePortals = () => {
      for (const p of activePortals.splice(0)) p.remove();
      kebabBtn.setAttribute('aria-expanded', 'false');
    };
    h.doc.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && activePortals.length > 0) closeNativePortals();
    });

    const kebabBtn = new ElementNode('button', { 'data-testid': 'conversation-kebab', 'aria-expanded': 'false' });
    const row = new ElementNode(
      'div',
      { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': 'conv-fork-1' },
      new ElementNode('a', { href: '/c/conv-fork-1' }, '架构讨论'),
      kebabBtn
    );
    h.doc.body.append(row);

    kebabBtn.onClick = () => {
      closeNativePortals();
      kebabBtn.setAttribute('aria-expanded', 'true');
      const portal1 = new ElementNode('div', { 'data-base-ui-portal': '' });
      const menu1 = new ElementNode('div', { role: 'menu' });
      const pinItem = new ElementNode('div', { role: 'menuitem' }, new ElementNode('span', {}, 'Pin conversation'));
      const forkTrigger = new ElementNode(
        'div',
        { role: 'menuitem', 'aria-haspopup': 'menu', 'aria-expanded': 'false' },
        new ElementNode('svg', {}),
        new ElementNode('span', {}, 'Fork')
      );
      forkTrigger.addEventListener('pointerenter', () => {
        if (activePortals.length >= 2) return;
        forkTrigger.setAttribute('aria-expanded', 'true');
        const portal2 = new ElementNode('div', { 'data-base-ui-portal': '' });
        const subMenu = new ElementNode('div', { role: 'menu' });
        const sharedItem = new ElementNode(
          'div',
          { role: 'menuitem' },
          new ElementNode('span', {}, 'Fork in Shared Workspace'),
          new ElementNode('span', {}, 'Reuse current directory')
        );
        const wtItem = new ElementNode(
          'div',
          { role: 'menuitem' },
          new ElementNode('span', {}, 'Fork in New Workspace')
        );
        const disabledItem = new ElementNode(
          'div',
          { role: 'menuitem', 'aria-disabled': 'true' },
          new ElementNode('span', {}, 'Fork (Unavailable)')
        );
        sharedItem.onClick = () => { nativeClicks.push('shared'); closeNativePortals(); };
        wtItem.onClick = () => { nativeClicks.push('worktree'); closeNativePortals(); };
        disabledItem.onClick = () => { nativeClicks.push('disabled'); };
        subMenu.append(sharedItem, wtItem, disabledItem);
        portal2.append(subMenu);
        h.doc.body.append(portal2);
        activePortals.push(portal2);
      });
      menu1.append(pinItem, forkTrigger);
      portal1.append(menu1);
      h.doc.body.append(portal1);
      activePortals.push(portal1);
    };

    h.menu.openSidebarConversationMenuAt({ conversationId: 'conv-fork-1', title: '架构讨论' }, 120, 160);
    const root = h.menu.openMenuHost.shadowRoot;
    assert.ok(!root.innerHTML.includes('原生菜单'), 'Fork 一级项不应再显示「原生菜单」跳转提示');
    const forkRow = renderedRows(root.innerHTML).find(([, , content]) => content.includes('创建分支对话（Fork）'));
    assert.ok(forkRow, '应渲染「创建分支对话（Fork）」菜单项');
    assert.match(forkRow[1], /data-has-sub="1"/, 'Fork 菜单项应声明为二级菜单');
    assert.match(forkRow[1], /aria-haspopup="menu"/, 'Fork 菜单项应具备 aria-haspopup 语义属性');

    // 点击展开二级菜单：应静默探测原生 Fork 子菜单并展示 3 个原生选项，同时不关闭 Prism 主菜单且自动收起原生 Portal
    const forkIdx = Number(forkRow[1].match(/data-idx="(\d+)"/)[1]);
    const subEl = openRenderedSubmenu(h.menu, forkIdx);
    await flushAsync();

    assert.ok(h.menu.openMenuHost, '静默探测原生菜单期间不得误关 Prism 主菜单');
    assert.equal(activePortals.length, 0, '探测完成后应自动收起隐身打开的原生菜单');
    assert.equal(h.doc.documentElement.hasAttribute('data-agy-prism-fork-probing'), false, '探测完成后应移除隐身遮罩属性');
    assert.equal(nativeClicks.length, 0, '仅展开二级菜单探测不得触发真实 Fork 点击');
    const kebabClicksAfterFirstProbe = kebabBtn.clicked;

    assert.match(subEl.innerHTML, /Fork in Shared Workspace/);
    assert.match(subEl.innerHTML, /Fork in New Workspace/);
    assert.match(subEl.innerHTML, /Fork \(Unavailable\)/);
    assert.match(subEl.innerHTML, /Reuse current directory/, '副说明应透传到 title 提示中');

    // 同一菜单会话内切去别的子菜单再切回 Fork 应命中缓存，不再重复开关原生菜单
    openRenderedSubmenu(h.menu, 0);
    const subElCached = openRenderedSubmenu(h.menu, forkIdx);
    await flushAsync();
    assert.equal(kebabBtn.clicked, kebabClicksAfterFirstProbe, '同次菜单打开周期二次展开应命中探测缓存');
    assert.match(subElCached.innerHTML, /Fork in New Workspace/);

    // 点击二级菜单第二项（Fork in New Workspace）：直接关闭 Prism 菜单并静默触发对应原生 menuitem
    const wtBtn = subElCached.querySelector('button[data-sidx="1"]');
    assert.ok(wtBtn, '二级菜单应存在索引 1 的 Worktree 分支按钮');
    subElCached.dispatchEvent(event('click', wtBtn));
    await flushAsync();

    assert.equal(h.menu.openMenuHost, null, '点击二级菜单项后应关闭 Prism 右键菜单');
    assert.deepEqual(nativeClicks, ['worktree'], '点击二级菜单项应直接复用原生菜单触发目标 Fork 项');
    assert.equal(h.doc.documentElement.hasAttribute('data-agy-prism-fork-probing'), false, '触发完成后必须解除隐身遮罩');
  }

  // 2. 单一直接原生 Fork 按钮（无 aria-haspopup）：探测阶段严禁 click 误建分支，点击二级菜单项后才真正执行
  {
    const h = liveMenuHarness(t);
    let directForkClicks = 0;
    let portal = null;
    const closePortal = () => { portal?.remove(); portal = null; kebabBtn.setAttribute('aria-expanded', 'false'); };
    h.doc.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && portal) closePortal(); });
    const kebabBtn = new ElementNode('button', { 'data-testid': 'conversation-kebab' });
    const row = new ElementNode(
      'div',
      { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': 'conv-fork-single' },
      new ElementNode('a', { href: '/c/conv-fork-single' }, '单分支会话'),
      kebabBtn
    );
    h.doc.body.append(row);
    kebabBtn.onClick = () => {
      closePortal();
      kebabBtn.setAttribute('aria-expanded', 'true');
      portal = new ElementNode('div', { 'data-base-ui-portal': '' });
      const menu = new ElementNode('div', { role: 'menu' });
      const directFork = new ElementNode('div', { role: 'menuitem' }, new ElementNode('span', {}, '在此目录分叉对话'));
      directFork.onClick = () => { directForkClicks++; closePortal(); };
      menu.append(directFork);
      portal.append(menu);
      h.doc.body.append(portal);
    };

    h.menu.openSidebarConversationMenuAt({ conversationId: 'conv-fork-single', title: '单分支会话' }, 40, 40);
    const root = h.menu.openMenuHost.shadowRoot;
    const forkIdx = Number(renderedRows(root.innerHTML).find(([, , c]) => c.includes('创建分支对话（Fork）'))[1].match(/data-idx="(\d+)"/)[1]);
    const subEl = openRenderedSubmenu(h.menu, forkIdx);
    await waitSubmenuReady(subEl);

    assert.equal(directForkClicks, 0, '单一直接原生 Fork 项在探测阶段严禁调用 click() 防止悬停误建分支');
    assert.match(subEl.innerHTML, /在此目录分叉对话/);
    subEl.dispatchEvent(event('click', subEl.querySelector('button[data-sidx="0"]')));
    await flushAsync();
    assert.equal(directForkClicks, 1, '用户明确点击二级菜单项后应精准触发 1 次原生 Fork');
  }

  // 3. 原生一级菜单平铺多项中文 Fork 项与缺失原生行时的优雅降级
  {
    const h = liveMenuHarness(t);
    const flatClicks = [];
    let portal = null;
    const closePortal = () => { portal?.remove(); portal = null; kebabBtn.setAttribute('aria-expanded', 'false'); };
    h.doc.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && portal) closePortal(); });
    const kebabBtn = new ElementNode('button', { 'data-testid': 'conversation-kebab' });
    const row = new ElementNode(
      'div',
      { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': 'conv-fork-flat' },
      new ElementNode('a', { href: '/c/conv-fork-flat' }, '平铺分支会话'),
      kebabBtn
    );
    h.doc.body.append(row);
    kebabBtn.onClick = () => {
      closePortal();
      kebabBtn.setAttribute('aria-expanded', 'true');
      portal = new ElementNode('div', { 'data-base-ui-portal': '' });
      const menu = new ElementNode('div', { role: 'menu' });
      const itemA = new ElementNode('div', { role: 'menuitem' }, '在共享工作区中分叉');
      const itemB = new ElementNode('div', { role: 'menuitem' }, '在新工作区中分叉');
      itemA.onClick = () => { flatClicks.push('A'); closePortal(); };
      itemB.onClick = () => { flatClicks.push('B'); closePortal(); };
      menu.append(itemA, itemB);
      portal.append(menu);
      h.doc.body.append(portal);
    };

    h.menu.openSidebarConversationMenuAt({ conversationId: 'conv-fork-flat', title: '平铺分支会话' }, 60, 60);
    const root = h.menu.openMenuHost.shadowRoot;
    const forkIdx = Number(renderedRows(root.innerHTML).find(([, , c]) => c.includes('创建分支对话（Fork）'))[1].match(/data-idx="(\d+)"/)[1]);
    const subEl = openRenderedSubmenu(h.menu, forkIdx);
    await flushAsync();
    assert.match(subEl.innerHTML, /在共享工作区中分叉/);
    assert.match(subEl.innerHTML, /在新工作区中分叉/);
    subEl.dispatchEvent(event('click', subEl.querySelector('button[data-sidx="0"]')));
    await flushAsync();
    assert.deepEqual(flatClicks, ['A']);

    // 缺失原生会话行时二级菜单展示清晰禁用提示，不报错也不跳转；且真实按 Escape 仍可立即关闭菜单
    h.menu.openSidebarConversationMenuAt({ conversationId: 'conv-not-in-dom', title: '视口外会话' }, 60, 60);
    const root2 = h.menu.openMenuHost.shadowRoot;
    const forkIdx2 = Number(renderedRows(root2.innerHTML).find(([, , c]) => c.includes('创建分支对话（Fork）'))[1].match(/data-idx="(\d+)"/)[1]);
    const subEl2 = openRenderedSubmenu(h.menu, forkIdx2);
    await flushAsync();
    assert.match(subEl2.innerHTML, /未定位到原生会话入口/);
    h.doc.dispatchEvent(event('keydown', h.doc.body, { key: 'Escape' }));
    assert.equal(h.menu.openMenuHost, null, '用户真实按 Escape 应正常关闭右键菜单');
  }
});

test('P0-2: 原生 Fork 菜单严禁按 index 误触删除项、串行隔离并发切换并杜绝关闭动画期反手重开', async (t) => {
  const waitUntil = async (pred, timeoutMs = 600) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline && !pred()) {
      await new Promise((r) => globalThis.setTimeout(r, 12));
    }
    await new Promise((r) => globalThis.setTimeout(r, 16));
  };

  // 1. 一级菜单项重排/改名时，原 option.index 落到 Delete 上绝不误点，降级展示原生菜单
  {
    const h = liveMenuHarness(t);
    let deleteClicks = 0;
    let forkClicks = 0;
    let openCount = 0;
    let portal = null;
    const closePortal = () => { portal?.remove(); portal = null; kebabBtn.setAttribute('aria-expanded', 'false'); };
    h.doc.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && portal) closePortal(); });

    const kebabBtn = new ElementNode('button', { 'data-testid': 'conversation-kebab', 'aria-expanded': 'false' });
    const row = new ElementNode(
      'div',
      { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': 'conv-safe-delete' },
      new ElementNode('a', { href: '/c/conv-safe-delete' }, '防误删会话'),
      kebabBtn
    );
    h.doc.body.append(row);

    kebabBtn.onClick = () => {
      openCount++;
      closePortal();
      kebabBtn.setAttribute('aria-expanded', 'true');
      portal = new ElementNode('div', { 'data-base-ui-portal': '' });
      const menu = new ElementNode('div', { role: 'menu' });
      const renameItem = new ElementNode('div', { role: 'menuitem' }, 'Rename');
      const deleteItem = new ElementNode('div', { role: 'menuitem' }, 'Delete conversation');
      deleteItem.onClick = () => { deleteClicks++; closePortal(); };
      if (openCount === 1) {
        // 第 1 次探测：index=2 为 Fork conversation
        const pinItem = new ElementNode('div', { role: 'menuitem' }, 'Pin');
        const forkItem = new ElementNode('div', { role: 'menuitem' }, 'Fork conversation');
        forkItem.onClick = () => { forkClicks++; closePortal(); };
        menu.append(renameItem, pinItem, forkItem, deleteItem);
      } else {
        // 第 2 次执行：Pin 消失且 Fork 文案变动，导致 index=2 变成 Delete conversation！
        const renamedForkItem = new ElementNode('div', { role: 'menuitem' }, 'Fork (Updated Label)');
        renamedForkItem.onClick = () => { forkClicks++; closePortal(); };
        menu.append(renameItem, renamedForkItem, deleteItem);
      }
      portal.append(menu);
      h.doc.body.append(portal);
    };

    h.menu.openSidebarConversationMenuAt({ conversationId: 'conv-safe-delete', title: '防误删会话' }, 50, 50);
    const root = h.menu.openMenuHost.shadowRoot;
    const forkIdx = Number(renderedRows(root.innerHTML).find(([, , c]) => c.includes('创建分支对话（Fork）'))[1].match(/data-idx="(\d+)"/)[1]);
    const subEl = openRenderedSubmenu(h.menu, forkIdx);
    await waitUntil(() => subEl.innerHTML.includes('Fork conversation'));

    subEl.dispatchEvent(event('click', subEl.querySelector('button[data-sidx="0"]')));
    const getToasts = () => h.calls.filter((c) => c.name === 'toast').map((c) => String(c.args[0] || ''));
    await waitUntil(() => getToasts().length > 0);

    assert.equal(deleteClicks, 0, '文案未匹配时绝不可按 index 回退点击 Delete conversation');
    assert.equal(forkClicks, 0, '文案漂移且未匹配时不盲点，交由用户确认');
    assert.ok(portal?.isConnected, '应保留原生菜单展开供用户直接点选');
    assert.equal(h.doc.documentElement.hasAttribute('data-agy-prism-fork-probing'), false, '降级暴露原生菜单前必须解除隐身遮罩');
    assert.ok(getToasts().some((m) => m.includes('已展开原生会话菜单')), '应提示用户直接在展开的原生菜单中点选');
    closePortal();
  }

  // 2. 快速切换右键对话 A -> B（A 延迟响应）：A 探测被取消并先完整收尾，B 正常串行完成且不被误关
  {
    const h = liveMenuHarness(t);
    const triggered = [];
    let portal = null;
    const closePortal = () => {
      portal?.remove();
      portal = null;
      kebabA.setAttribute('aria-expanded', 'false');
      kebabB.setAttribute('aria-expanded', 'false');
    };
    h.doc.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && portal) closePortal(); });

    const kebabA = new ElementNode('button', { 'data-testid': 'conversation-kebab', 'aria-expanded': 'false' });
    const kebabB = new ElementNode('button', { 'data-testid': 'conversation-kebab', 'aria-expanded': 'false' });
    h.doc.body.append(
      new ElementNode('div', { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': 'conv-race-a' }, new ElementNode('a', { href: '/c/conv-race-a' }, '会话 A'), kebabA),
      new ElementNode('div', { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': 'conv-race-b' }, new ElementNode('a', { href: '/c/conv-race-b' }, '会话 B'), kebabB)
    );

    kebabA.onClick = () => {
      globalThis.setTimeout(() => {
        closePortal();
        kebabA.setAttribute('aria-expanded', 'true');
        portal = new ElementNode('div', { 'data-base-ui-portal': '' });
        const menu = new ElementNode('div', { role: 'menu' });
        const item = new ElementNode('div', { role: 'menuitem' }, 'Fork A');
        item.onClick = () => { triggered.push('A'); closePortal(); };
        menu.append(item);
        portal.append(menu);
        h.doc.body.append(portal);
      }, 28);
    };
    kebabB.onClick = () => {
      closePortal();
      kebabB.setAttribute('aria-expanded', 'true');
      portal = new ElementNode('div', { 'data-base-ui-portal': '' });
      const menu = new ElementNode('div', { role: 'menu' });
      const item = new ElementNode('div', { role: 'menuitem' }, 'Fork B');
      item.onClick = () => { triggered.push('B'); closePortal(); };
      menu.append(item);
      portal.append(menu);
      h.doc.body.append(portal);
    };

    h.menu.openSidebarConversationMenuAt({ conversationId: 'conv-race-a', title: '会话 A' }, 40, 40);
    const forkIdxA = Number(renderedRows(h.menu.openMenuHost.shadowRoot.innerHTML).find(([, , c]) => c.includes('创建分支对话（Fork）'))[1].match(/data-idx="(\d+)"/)[1]);
    openRenderedSubmenu(h.menu, forkIdxA);

    // A 的原生菜单尚未弹出即切到 B
    await new Promise((r) => globalThis.setTimeout(r, 6));
    h.menu.openSidebarConversationMenuAt({ conversationId: 'conv-race-b', title: '会话 B' }, 80, 80);
    const forkIdxB = Number(renderedRows(h.menu.openMenuHost.shadowRoot.innerHTML).find(([, , c]) => c.includes('创建分支对话（Fork）'))[1].match(/data-idx="(\d+)"/)[1]);
    const subElB = openRenderedSubmenu(h.menu, forkIdxB);

    await waitUntil(() => subElB.innerHTML.includes('Fork B'));
    assert.match(subElB.innerHTML, /Fork B/, '切换到会话 B 后应干净展示 B 的 Fork 选项');
    assert.equal(portal, null, '探测收尾后不应残留任何未关原生 Portal');
    assert.equal(h.doc.documentElement.hasAttribute('data-agy-prism-fork-probing'), false, '遮罩引用计数应归零');

    subElB.dispatchEvent(event('click', subElB.querySelector('button[data-sidx="0"]')));
    await waitUntil(() => triggered.length > 0);
    assert.deepEqual(triggered, ['B'], '点击 B 的二级菜单项应只精准触发 B');
  }

  // 3. 原生菜单播放关闭动画期间（data-state="closed" / data-ending-style），绝不补发 kebabBtn.click() 反手重开
  {
    const h = liveMenuHarness(t);
    let portal = null;
    let menu = null;
    const kebabBtn = new ElementNode('button', { 'data-testid': 'conversation-kebab', 'aria-expanded': 'false' });
    h.doc.body.append(
      new ElementNode('div', { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': 'conv-anim' }, new ElementNode('a', { href: '/c/conv-anim' }, '动画关闭会话'), kebabBtn)
    );

    kebabBtn.onClick = () => {
      portal?.remove();
      kebabBtn.setAttribute('aria-expanded', 'true');
      portal = new ElementNode('div', { 'data-base-ui-portal': '' });
      menu = new ElementNode('div', { role: 'menu', 'data-state': 'open' });
      const forkItem = new ElementNode('div', { role: 'menuitem' }, 'Fork animation test');
      menu.append(forkItem);
      portal.append(menu);
      h.doc.body.append(portal);
    };
    h.doc.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && portal && menu && menu.getAttribute('data-state') !== 'closed') {
        // 模拟退场动画：立刻打上 closed / ending-style，45ms 后卸载节点
        menu.setAttribute('data-state', 'closed');
        menu.setAttribute('data-ending-style', '');
        const closingPortal = portal;
        globalThis.setTimeout(() => {
          closingPortal.remove();
          if (portal === closingPortal) {
            portal = null;
            menu = null;
            kebabBtn.setAttribute('aria-expanded', 'false');
          }
        }, 45);
      }
    });

    h.menu.openSidebarConversationMenuAt({ conversationId: 'conv-anim', title: '动画关闭会话' }, 60, 60);
    const forkIdx = Number(renderedRows(h.menu.openMenuHost.shadowRoot.innerHTML).find(([, , c]) => c.includes('创建分支对话（Fork）'))[1].match(/data-idx="(\d+)"/)[1]);
    const subEl = openRenderedSubmenu(h.menu, forkIdx);
    await waitUntil(() => subEl.innerHTML.includes('Fork animation test') && !h.doc.documentElement.hasAttribute('data-agy-prism-fork-probing'));

    assert.equal(kebabBtn.clicked, 1, '关闭动画期间绝不可补发 kebabBtn.click() 导致原生菜单被反手重新打开');
    assert.equal(portal, null, '应等待退场动画完成后再彻底收尾');
    assert.equal(h.doc.documentElement.hasAttribute('data-agy-prism-fork-probing'), false);
  }
});

test('P0-5: injected-client 在子 iframe 中拒绝引导并立即清除残留配置，零挂载控制器与定时器', async (t) => {
  const h = await clientHarness(t, {}, '__AGY_PRISM_L2_CONFIG__', ({ win }) => {
    win.top = {};
  });
  assert.equal(h.win.__AGY_PRISM_L2_CONFIG__, undefined, '子 iframe 中必须立即清除残留引导配置');
  assert.equal(h.win.__AGY_PRISM_L2_CFG__, undefined);
  assert.equal(h.instances.size, 0, '子 iframe 不得挂载任何 Layer 2 控制器');
  assert.equal(h.timers.size, 0, '子 iframe 不得注册任何定时器');
  assert.equal(h.requests.length, 0, '子 iframe 不得向特权桥接发起任何请求');
});

test('思源融合右键菜单：项目与分区顶部 Finder 7 色圆点条、更改图标 / Emoji 入口及客户端 set_project_style 接线', async (t) => {
  const renamed = [];
  const projectStyled = [];
  const iconPickers = [];
  const hMenu = liveMenuHarness(t, {
    onRenameFolder: (p) => renamed.push(p),
    onUpdateProjectStyle: (p) => projectStyled.push(p),
    onOpenIconPicker: (p) => iconPickers.push(p),
  });

  // 1. 分区右键菜单：顶部渲染 7 色 + 重置圆点，原含 Emoji 时选红同步清空 icon，并可触发更改图标 / Emoji
  hMenu.menu.openFolderContextMenuAt({
    folderId: 'f1', folderName: '线上排查', projectKey: 'proj-1', color: '#007AFF', icon: '🌐',
  }, 50, 80);
  const folderHtml = hMenu.menu.openMenuHost.shadowRoot.innerHTML;
  assert.match(folderHtml, /class="color-strip"/);
  assert.equal([...folderHtml.matchAll(/data-swatch-idx="/g)].length, 8);
  assert.match(folderHtml, /更改图标 \/ Emoji…/);
  // 模拟点击第 3 号色点（索引 3 为 #FF3B30 红）
  const menuEl1 = hMenu.menu.openMenuHost.shadowRoot.querySelector('.menu');
  const strip1 = new ElementNode('div', { 'data-swatch-entry': '0' });
  const redDot = new ElementNode('button', { 'data-swatch-idx': '3' });
  strip1.append(redDot);
  menuEl1.dispatchEvent({ type: 'click', target: redDot });
  assert.deepEqual(renamed.at(-1), { folderId: 'f1', name: '线上排查', projectKey: 'proj-1', color: '#FF3B30', icon: '' });

  hMenu.menu.openFolderContextMenuAt({ folderId: 'f1', folderName: '线上排查', projectKey: 'proj-1' }, 50, 80);
  clickRenderedMenu(hMenu.menu, '更改图标 / Emoji…');
  assert.deepEqual(iconPickers.at(-1), { kind: 'folder', projectKey: 'proj-1', folderId: 'f1', clientX: 50, clientY: 80 });

  // 2. 项目右键菜单：顶部渲染 7 色条与更改图标入口，点击靛紫圆点（索引 5 为 #5856D6）回调 onUpdateProjectStyle
  hMenu.menu.openProjectContextMenuAt({ projectKey: 'proj-1', projectLabel: 'home-repo', icon: '💼' }, 60, 90);
  const projHtml = hMenu.menu.openMenuHost.shadowRoot.innerHTML;
  assert.match(projHtml, /class="color-strip"/);
  assert.match(projHtml, /更改图标 \/ Emoji…/);
  const menuEl2 = hMenu.menu.openMenuHost.shadowRoot.querySelector('.menu');
  const strip2 = new ElementNode('div', { 'data-swatch-entry': '0' });
  const indigoDot = new ElementNode('button', { 'data-swatch-idx': '5' });
  strip2.append(indigoDot);
  menuEl2.dispatchEvent({ type: 'click', target: indigoDot });
  assert.deepEqual(projectStyled.at(-1), { projectKey: 'proj-1', color: '#5856D6', icon: '' });

  hMenu.menu.openProjectContextMenuAt({ projectKey: 'proj-1', projectLabel: 'home-repo' }, 60, 90);
  clickRenderedMenu(hMenu.menu, '更改图标 / Emoji…');
  assert.deepEqual(iconPickers.at(-1), { kind: 'project', projectKey: 'proj-1', clientX: 60, clientY: 90 });

  // 3. injected-client 接线校验：onUpdateProjectStyle 与 onRenameFolder(icon) 精准桥接 session_taxonomy
  const h = await clientHarness(t);
  const switcherOpts = h.options('SidebarSwitcherController');
  const stylePending = switcherOpts.onUpdateProjectStyle({ projectKey: 'proj-1', icon: '🚀', color: '#FF9500' });
  const styleReq = h.lastRequest('session_taxonomy');
  assert.equal(styleReq.action, 'set_project_style');
  assert.equal(styleReq.projectKey, 'proj-1');
  assert.equal(styleReq.icon, '🚀');
  assert.equal(styleReq.color, '#FF9500');
  await h.respond(styleReq, { data: { ok: true } });
  await h.respond(h.lastRequest('list_switcher_sessions'), { data: { ok: true, rootDir: '/work' } });
  await stylePending;

  const renamePending = switcherOpts.onRenameFolder({ folderId: 'f1', name: '线上排查', projectKey: 'proj-1', icon: '🌐' });
  const renameReq = h.lastRequest('session_taxonomy');
  assert.equal(renameReq.action, 'rename_folder');
  assert.equal(renameReq.folderId, 'f1');
  assert.equal(renameReq.icon, '🌐');
  await h.respond(renameReq, { data: { ok: true } });
  await h.respond(h.lastRequest('list_switcher_sessions'), { data: { ok: true, rootDir: '/work' } });
  await renamePending;
  h.cleanup();
  hMenu.menu.destroy();
});

test('全局开关 customThemeEnabled 关闭时：跳过宿主主题、弹窗背景、质感精修与壁纸，但完整保留桌宠与流光特效', async (t) => {
  const h = await clientHarness(t, {
    themeMode: 'obsidian',
    customThemeEnabled: false,
    surfacePolish: true,
    wallpaperPreset: 'aurora-mist',
    flags: {
      theme: true,
      mascot: true,
      composerAurora: true,
      pointerFx: true
    }
  });

  // 1. 宿主主题色板、弹窗/对话框背景覆盖、质感精修与壁纸均不注入
  const mainStyleEl = h.doc.head.children.find((el) => el.id === 'agy-prism-l2-style');
  const initialCss = mainStyleEl?.textContent || '';
  assert.doesNotMatch(initialCss, /--prism-surface-0:/, '关闭总开关时不得注入插件色板');
  assert.doesNotMatch(initialCss, /--prism-radius-xl:/, '关闭总开关时不得注入 :root 圆角覆盖');
  assert.doesNotMatch(initialCss, /\[role="dialog"\]/, '关闭总开关时不得覆盖对话框背景');
  assert.doesNotMatch(initialCss, /\[role="menu"\]/, '关闭总开关时不得覆盖菜单弹窗背景');
  const polishEl = h.doc.head.children.find((el) => el.id === 'agy-prism-l2-surface-polish');
  assert.equal(polishEl?.textContent || '', '', '关闭总开关时界面质感精修样式必须为空');
  assert.equal(h.options('AmbientWallpaperController')?.preset, 'none', '关闭总开关时氛围壁纸必须强制为 none');
  assert.equal(h.options('PrismHomeStudioController')?.enabled, false, '关闭总开关时 Home Studio 必须关闭');

  // 2. 桌宠、流光特效与指针微粒完整保留
  assert.equal(h.instances.has('PrismMascotStage'), true, '关闭主题总开关时仍须保留桌面宠物');
  const fxInst = h.instances.get('PrismInteractiveFx');
  assert.ok(fxInst, '关闭主题总开关时仍须保留流光与粒子特效控制器');
  assert.equal(fxInst.options.themeMode, 'host', '关闭主题总开关时特效控制器应切入 host 跟随模式');
  assert.equal(fxInst.options.enabled, true, '关闭主题总开关时指针微粒应保留');
  assert.equal(fxInst.options.auroraEnabled, true, '关闭主题总开关时流光特效应保留');

  // 3. 运行时热切 customThemeEnabled: true -> false 即时生效且不销毁宠物和特效
  await h.win.__agyPrismLayer2RunAction({
    type: 'theme_updated',
    docGen: 'doc-new',
    themeMode: 'obsidian',
    customThemeEnabled: true,
    accentPreset: 'prism'
  });
  assert.match(mainStyleEl?.textContent || '', /--prism-surface-0:/, '热开启后应立即注入插件色板');
  assert.match(mainStyleEl?.textContent || '', /\[role="dialog"\]/, '热开启后应恢复对话框弹窗背景规则');

  await h.win.__agyPrismLayer2RunAction({
    type: 'theme_updated',
    docGen: 'doc-new',
    themeMode: 'obsidian',
    customThemeEnabled: false,
    accentPreset: 'prism'
  });
  assert.doesNotMatch(mainStyleEl?.textContent || '', /--prism-surface-0:/, '热关闭后应立即撤销插件色板');
  assert.doesNotMatch(mainStyleEl?.textContent || '', /\[role="dialog"\]/, '热关闭后应立即撤销对话框弹窗背景规则');
  assert.equal(h.instances.get('PrismMascotStage')?.disposed, false, '热切开关时桌宠保持存活');
  assert.equal(fxInst.disposed, false, '热切开关时流光特效保持存活');
  assert.equal(fxInst.themeUpdates.at(-1)?.themeMode, 'host', '热关闭后流光特效应切回 host 模式');
  h.cleanup();

  // 4. 即使 flags.theme=false，composerAurora 与 pointerFx 依然完全独立存活
  const hDecoupled = await clientHarness(t, {
    themeMode: 'host',
    customThemeEnabled: false,
    flags: {
      theme: false,
      mascot: true,
      composerAurora: true,
      pointerFx: true
    }
  });
  const decoupledFx = hDecoupled.instances.get('PrismInteractiveFx');
  assert.equal(decoupledFx?.options.enabled, true, 'pointerFx 不得受 flags.theme=false 牵连关闭');
  assert.equal(decoupledFx?.options.auroraEnabled, true, 'composerAurora 不得受 flags.theme=false 牵连关闭');
  hDecoupled.cleanup();
});
