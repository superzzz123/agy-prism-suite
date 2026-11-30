import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { build, transform } from 'esbuild';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
async function importTs(path) {
  const result = await build({ entryPoints: [join(ROOT, path)], bundle: true, write: false, platform: 'node', format: 'esm', target: 'node22' });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}
const [settingsModule, registry, cn, tw, en, settingsModuleData] = await Promise.all([
  importTs('src/app-ui/settings-view.ts'),
  importTs('src/i18n/registry.ts'), importTs('src/i18n/locales/zh-CN.ts'), importTs('src/i18n/locales/zh-TW.ts'), importTs('src/i18n/locales/en.ts'),
  importTs('src/shared/settings.ts')
]);
const { renderSettingsView, buildSettingsSearchIndex, searchSettingsItems, renderSettingsSearchResults } = settingsModule;
const { mergeSettings } = settingsModuleData;
const packs = [cn.LOCALE_ZH_CN, tw.LOCALE_ZH_TW, en.LOCALE_EN];
const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const uiText = (key, params, fallback) => registry.tPlugin('zh-CN', key, params, fallback);
const plain = (value) => JSON.parse(JSON.stringify(value));
const tick = () => new Promise((resolve) => setImmediate(resolve));
async function until(predicate) {
  for (let i = 0; i < 100; i++) { if (predicate()) return; await tick(); }
  assert.fail('异步事件未在预期时间内完成');
}
function deferred() { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; }
function overview(patch = {}) {
  return { mode: 'dashboard', pluginVersion: '0.3.0', dataDir: '/data', activeSession: null, settings: mergeSettings({}),
    quota: { fetchedAtMs: 1, source: 'unknown', state: 'unknown', groups: [], models: [], account: null, nextResetAtMs: null },
    recentWorkspaces: [{ name: 'Project <A>', path: '/work/a' }, { name: 'B', path: '/work/b' }], hookAudits: [], complianceChecks: [], ...patch };
}
function storageScan() {
  return { ok: true, scannedAtMs: 1, totalBytes: 4096, reclaimableBytes: 1024, byCategory: {}, protectedNotes: ['不触碰 <settings>'], items: [
    { id: 'safe', label: '过期缓存', relPath: '/cache/old', bytes: 1024, safeToClean: true, reason: '已过期', category: 'cli_noise' },
    { id: 'protected', label: '活跃会话', relPath: '/state.vscdb', bytes: 3072, safeToClean: false, reason: '受保护', category: 'orphan_brain' }
  ] };
}
function folder(id, parentId = null, extra = {}) { return { id, name: id, projectKey: '/work/a', parentId, sortOrder: 0, createdAtMs: 1, updatedAtMs: 1, ...extra }; }
function taxonomy() {
  return { version: 1, updatedAtMs: 1, folders: [folder('parent'), folder('child', 'parent'), folder('foreign', null, { projectKey: '/other' })], tags: [{ id: 't1', name: '开发', createdAtMs: 1 }, { id: 't2', name: '<测试>', createdAtMs: 1 }],
    autoRules: [{ id: 'r1', name: '自动测试', enabled: true, matchType: 'keyword', pattern: 'test', targetFolderId: 'child', addTags: ['t1'] }], sessions: {}, orderMap: {} };
}
const settingsHtml = (sectionFilter, extra = {}) => renderSettingsView({ data: overview(), sectionFilter, titlePromptDraft: null, esc, fmtTime: String, uiText, ...extra });

// 精简事件表面只模拟 DOM 公共接口；事件处理、MCP 参数与视图渲染均执行真实代码。
class Element extends EventTarget {
  constructor(id = '', attrs = {}) {
    super(); this.id = id; this.attrs = { ...attrs }; this.value = attrs.value ?? ''; this.checked = Boolean(attrs.checked); this.disabled = Boolean(attrs.disabled); this.open = false; this.nodes = []; this.textContent = ''; this.style = {};
    this.dataset = Object.fromEntries(Object.entries(attrs).filter(([key]) => key.startsWith('data-')).map(([key, value]) => [key.slice(5).replace(/-([a-z])/g, (_, char) => char.toUpperCase()), value]));
    const classes = new Set((attrs.class ?? '').split(/\s+/).filter(Boolean));
    this.classList = { add: (...v) => v.forEach((x) => classes.add(x)), remove: (...v) => v.forEach((x) => classes.delete(x)), contains: (v) => classes.has(v), toggle: (v, force) => { const next = force ?? !classes.has(v); if (next) classes.add(v); else classes.delete(v); return next; } };
  }
  getAttribute(key) { return key === 'id' ? this.id : this.attrs[key] ?? null; }
  setAttribute(key, value) { this.attrs[key] = value; }
  removeAttribute(key) { delete this.attrs[key]; }
  hasAttribute(key) { return this.getAttribute(key) !== null; }
  matches(selector) {
    if (selector === '*') return true;
    const bare = selector.replace(/\[[^\]]+\]/g, '');
    const id = bare.match(/#([\w-]+)/)?.[1]; if (id && id !== this.id) return false;
    const tag = bare.match(/^[a-z]+/)?.[0]; if (tag && tag !== (this.tagName || 'button')) return false;
    if ([...bare.matchAll(/\.([\w-]+)/g)].some((m) => !this.classList.contains(m[1]))) return false;
    return [...selector.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].every((m) => this.hasAttribute(m[1]) && (m[2] === undefined || this.getAttribute(m[1]) === m[2]));
  }
  querySelectorAll(selector) { return this.nodes.flatMap((el) => [el, ...el.querySelectorAll('*')]).filter((el) => selector.split(',').some((part) => el.matches(part.trim()))); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  contains(el) { return el === this || this.querySelectorAll('*').includes(el); }
  closest(selector) { return selector.split(',').some((part) => this.matches(part.trim())) ? this : null; }
  getBoundingClientRect() { return { top: 0, height: 40 }; }
  set innerHTML(html) { this.html = html; this.nodes = []; this.writes = (this.writes ?? 0) + 1; this.parseHtml?.(html); }
  get innerHTML() { return this.html ?? ''; }
  focus() { if (this.ownerDocument) this.ownerDocument.activeElement = this; this.focusCount = (this.focusCount ?? 0) + 1; }
  setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; }
  remove() {} appendChild() {} select() {}
}
class Input extends Element { tagName = 'input'; type = 'text'; }
class Textarea extends Input { tagName = 'textarea'; }
class Select extends Input { tagName = 'select'; }
function fire(el, type = 'click', props = {}) { const ev = new Event(type, { cancelable: true }); Object.assign(ev, props); el.dispatchEvent(ev); return ev; }
function nodesRoot(nodes) { const root = new Element('root'); root.nodes = nodes; return root; }
const button = (id, attrs) => new Element(id, attrs);

const stateNames = ['overview', 'activeTab', 'settingsSection', 'settingsSearchQuery',
  'readonlyCustomPrefixesDraft', 'readonlyCustomPrefixesTip', 'compactAnchorRulesDraft', 'compactAnchorRulesTip', 'snippetsList', 'snippetsLoading', 'snippetsTip', 'snippetEditingId', 'snippetsReqSeq',
  'taxonomyStore', 'taxonomyProjectLabels', 'taxonomyLoading', 'taxonomyFoldersTip', 'taxonomyRulesTip', 'folderEditingId', 'taxonomyReqSeq', 'storageScan', 'storageScanning', 'storageCleaning', 'storageSelectedIds', 'storageConfirmOpen', 'storageTip', 'storageReqSeq'];
const appSource = read('src/app-ui/app.ts');
const appBundle = await build({ stdin: { contents: `${appSource}\nexport const testApi = { app, bindEvents, render, controlSnippets, controlTaxonomy, scanStorage, cleanStorage, saveAnchorRules, updateSettingPatch, state: () => ({${stateNames.join(',')}}), seed: (v: any) => {${stateNames.map((name) => `if ('${name}' in v) ${name} = v.${name};`).join('')}} };`, resolveDir: join(ROOT, 'src/app-ui'), loader: 'ts' },
  bundle: true, write: false, platform: 'browser', format: 'cjs', target: 'es2023', plugins: [{ name: 'mock-host', setup(b) {
    b.onResolve({ filter: /^@modelcontextprotocol\/ext-apps\/app-with-deps$/ }, () => ({ path: 'host', namespace: 'mock' }));
    b.onLoad({ filter: /.*/, namespace: 'mock' }, () => ({ contents: 'export class App { async connect() {} getHostContext() { return {}; } callServerTool(request) { return globalThis.__call(request); } } export function applyDocumentTheme() {} export function applyHostStyleVariables() {}' }));
  } }] });
// 可选的 HTML 节点解析只服务设置搜索交互，执行真实渲染与事件而非复制处理逻辑。
function attachHtmlParser(root, document) {
  root.ownerDocument = document;
  root.parseHtml = (html) => {
    const decode = (value) => value.replace(/&(amp|lt|gt|quot|#39);/g, (_, key) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[key]);
    const stack = [root];
    for (const match of html.matchAll(/<(\/?)([a-z][\w-]*)\b([^>]*)>/gi)) {
      const [, closing, tag, raw] = match;
      if (closing) { if (stack.at(-1).tagName === tag) stack.pop(); continue; }
      const attrs = Object.fromEntries([...raw.matchAll(/([^\s=/>]+)(?:="([^"]*)")?/g)].map((m) => [m[1], m[2] === undefined ? true : decode(m[2])]));
      const Type = tag === 'input' ? Input : tag === 'textarea' ? Textarea : tag === 'select' ? Select : Element;
      const node = new Type(attrs.id ?? '', attrs); node.tagName = tag; node.hidden = Boolean(attrs.hidden);
      if (node instanceof Input) node.type = attrs.type ?? 'text';
      attachHtmlParser(node, document);
      stack.at(-1).nodes.push(node);
      if (!/^(input|br|hr|img|meta|link|area|wbr)$/.test(tag) && !raw.endsWith('/')) stack.push(node);
    }
  };
}

function appHarness(handler = () => null, parseDom = false) {
  const root = new Element('app'); const calls = [];
  const document = Object.assign(new EventTarget(), { activeElement: null, hidden: false, documentElement: new Element('html'), body: new Element('body'),
    getElementById: (id) => id === 'app' ? root : root.querySelector(`#${id}`),
    querySelector: (s) => root.querySelector(s), querySelectorAll: (s) => root.querySelectorAll(s), createElement: () => new Element() });
  if (parseDom) attachHtmlParser(root, document);
  const context = { module: { exports: {} }, document, Event, HTMLElement: Element, HTMLInputElement: Input, HTMLTextAreaElement: Textarea, HTMLSelectElement: Select,
    window: { setTimeout: () => 1, setInterval: () => 1, clearTimeout() {}, clearInterval() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) }, console,
    __call: async ({ name, arguments: args }) => { calls.push({ name, args: plain(args) }); return { structuredContent: await handler(name, args) }; } };
  runInNewContext(appBundle.outputFiles[0].text, context);
  const api = context.module.exports.testApi;
  api.seed({ overview: overview(), activeTab: 'settings', settingsSection: 'desktop' });
  return { api, root, calls, document, mount: (...nodes) => { root.nodes = nodes; api.bindEvents(api.state().overview); } };
}


// 搜索索引、分组和交互端到端覆盖。
test('设置搜索：六分类完整索引、全部开关和高频别名、动态状态且不泄露私有配置', () => {
  const data = overview();
  data.settings.notifications.webhookUrl = 'SECRET_WEBHOOK';
  data.settings.autoTitle.customPrompt = 'SECRET_PROMPT';
  const before = JSON.stringify(data);
  const items = buildSettingsSearchIndex(data, { uiText });
  assert.deepEqual([...new Set(items.map((item) => item.section))], ['appearance', 'desktop', 'autotitle', 'fast', 'core', 'backup', 'diagnostics']);
  assert.equal(new Set(items.map((item) => item.id)).size, items.length);
  for (const section of new Set(items.map((item) => item.section))) {
    for (const [, key] of settingsHtml(section, { data }).matchAll(/data-toggle-key="([^"]+)"/g)) {
      assert.ok(items.some((item) => item.section === section && item.toggleKey === key), `${section}:${key}`);
    }
  }
  const aliases = '分区 文件夹 树 标签 队列 排队 草稿 保险箱 快览 预览 白名单 只读 毛玻璃 模糊 低配 瘦身 清理 磁盘 缓存 宠物 伴侣 快捷键 唤起 右键 菜单 引用 芯片 划词 片段 ;; 锚点 压缩 红线 脱敏 webhook 通知 主题 语言 汉化 自动命名 wal 撤回 默认模型 极光 粒子 思考条 链接 预热 悬停'.split(' ');
  for (const alias of aliases) assert.ok(searchSettingsItems(data, alias).length, alias);
  assert.doesNotMatch(JSON.stringify(items), /SECRET_WEBHOOK|SECRET_PROMPT/);
  assert.equal(JSON.stringify(data), before);
  const disabledData = overview({ settings: mergeSettings({ layer2Cdp: { enabled: false }, fastSuite: { enabled: false } }) });
  const disabled = buildSettingsSearchIndex(disabledData);
  for (const item of disabled.filter((item) => item.toggleKey?.startsWith('layer2Cdp.') && item.toggleKey !== 'layer2Cdp.enabled')) {
    assert.equal(item.disabled, true, item.id); assert.ok(item.disabledReason);
  }
  assert.equal(disabled.find((item) => item.id === 'localization.translateHostUi').disabled, true);
  assert.equal(disabled.find((item) => item.id === 'workspaceUx.taxonomyEnabled').disabled, false);
  assert.equal(disabled.find((item) => item.id === 'fastSuite.tools.batchSearch').disabled, true);
  const changed = overview({ settings: mergeSettings({ workspaceUx: { taxonomyEnabled: false } }) });
  assert.equal(buildSettingsSearchIndex(changed).find((item) => item.id === 'workspaceUx.taxonomyEnabled').checked, false);
});
test('设置搜索：空白分词 AND、不区分大小写、标题优先与稳定排序、空查询与无结果', () => {
  const data = overview();
  for (const query of ['', '  \n\t', 'THIS_DOES_NOT_EXIST']) assert.deepEqual(searchSettingsItems(data, query), []);
  assert.deepEqual(searchSettingsItems(data, ' TaXoNoMy '), searchSettingsItems(data, 'taxonomy'));
  const both = searchSettingsItems(data, '分区\t标签');
  assert.ok(both.length); assert.ok(both.every((item) => ['分区', '标签'].every((word) => `${item.label} ${item.meta} ${item.sectionLabel} ${item.keywords} ${item.toggleKey}`.includes(word))));
  assert.deepEqual(searchSettingsItems(data, '宠物 白名单'), []);
  assert.equal(searchSettingsItems(data, '分区')[0].id, 'workspaceUx.taxonomyEnabled');
  const core = searchSettingsItems(data, '监控与数据');
  assert.deepEqual(core.map((item) => item.id), buildSettingsSearchIndex(data).filter((item) => item.section === 'core').map((item) => item.id));
  const english = { uiText: (key, params, fallback) => registry.tPlugin('en', key, params, fallback) };
  assert.equal(searchSettingsItems(data, 'folders tags', english)[0].id, 'workspaceUx.taxonomyEnabled');
  assert.ok(searchSettingsItems(data, '文件夹', english).some((item) => item.id === 'workspaceUx.taxonomyEnabled'));
  assert.equal(searchSettingsItems(data, 'layer2Cdp.contextMenuBtw')[0].toggleKey, 'layer2Cdp.contextMenuBtw');
});
test('设置搜索：搜索栏、分类标签、直接开关、禁用原因、跳转与空状态安全渲染', () => {
  const html = settingsHtml('desktop', { settingsSearchQuery: '分区' });
  assert.ok(html.includes('<div class="ps-settings-search-sticky"><div class="ps-settings-search-bar">'));
  assert.match(html, /id="settings-search-clear"[^>]*>×<\/button>\s*<\/div><\/div>\s*<div id="settings-search-results"/);
  assert.match(html, /id="settings-search-input"[^>]*type="search"[^>]*autocomplete="off"[^>]*spellcheck="false"/);
  assert.match(html, /class="ps-search-ico"/); assert.match(html, /class="ps-search-cat">桌面增强/);
  assert.match(html, /id="settings-search-results">/); assert.match(html, /id="settings-section-content" hidden/);
  assert.match(html, /找到 \d+ 项设置/); assert.match(html, /class="settings-search-jump-btn" data-settings-sec="desktop"/);
  assert.match(html, /data-toggle-key="workspaceUx.taxonomyEnabled"/);
  const data = overview({ settings: mergeSettings({ layer2Cdp: { enabled: false } }) });
  const results = (query, extra = {}) => renderSettingsSearchResults({ data, sectionFilter: 'desktop', settingsSearchQuery: query, titlePromptDraft: null, esc, fmtTime: String, uiText, ...extra });
  assert.match(results('翻译主界面'), /data-toggle-key="localization.translateHostUi"[^>]*disabled/);
  assert.match(results('宠物'), /data-toggle-key="layer2Cdp.mascot"[^>]*disabled/);
  assert.match(results('右键'), /data-toggle-key="layer2Cdp.contextMenuBtw"[^>]*disabled/);
  assert.match(results('宠物'), /需开启桌面增强/);
  assert.match(results('NO_MATCH'), /ps-search-empty[\s\S]*没有匹配[\s\S]*ps-search-clear-btn/);
  const unsafe = settingsHtml('desktop', { settingsSearchQuery: '"><img src=x onerror=alert(1)>' });
  assert.match(unsafe, /value="&quot;&gt;&lt;img/); assert.doesNotMatch(unsafe, /<img src=x/);
  const translated = results('taxonomyEnabled', { uiText: (_key, _params, fallback) => `<img src=x>${fallback}` });
  assert.match(translated, /&lt;img src=x&gt;/); assert.doesNotMatch(translated, /<img src=x>/);
  assert.match(settingsHtml('desktop'), /id="settings-search-results" hidden/);
});
test('空间增强：3/6/5 统一抽屉分组、实时启用计数、十四开关与快捷键分段器无遗漏', () => {
  const data = overview({ settings: mergeSettings({ workspaceUx: { quickLookEnabled: false, quickLookSingleClickOpen: true } }) });
  const html = settingsHtml('desktop', { data });
  const uxIds = ['settings-ux-files-drawer', 'settings-ux-space-drawer', 'settings-ux-input-drawer'];
  const groups = uxIds.map((id) => html.match(new RegExp(`<details id="${id}" class="ps-card ps-drawer"[^>]*>([\\s\\S]*?)<\\/details>`))?.[1] ?? '');
  assert.equal(groups.filter(Boolean).length, 3);
  for (const [index, label] of ['文件与快览', '空间与分区导航', '输入与提示词增强'].entries()) {
    assert.ok(groups[index].includes(label));
    assert.equal([...groups[index].matchAll(/data-toggle-key="workspaceUx\./g)].length, [3, 6, 5][index]);
    assert.equal(groups[index].includes('ps-ux-grid is-odd'), index === 0 || index === 2);
  }
  assert.match(groups[0], /已启 2\/3/);
  const keys = [...groups.join('').matchAll(/data-toggle-key="workspaceUx\.([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(keys).size, 14);
  assert.equal(keys.includes('selectionQuotePillEnabled'), false);
  assert.deepEqual(keys.sort(), Object.keys(data.settings.workspaceUx).filter((key) => typeof data.settings.workspaceUx[key] === 'boolean').sort());
  assert.equal((groups[1].match(/data-ux-shortcut=/g) ?? []).length, 3);
  for (const shortcut of ['⌘⇧K', '⌘K', '⌥Space']) assert.ok(groups[1].includes(shortcut));
});
function searchHarness(handler) {
  const h = appHarness(handler, true); h.api.render();
  h.input = h.document.getElementById('settings-search-input');
  h.input.focus(); h.input.setSelectionRange(0, 0);
  h.search = (query) => { h.input.value = query; fire(h.input, 'input'); };
  return h;
}
test('设置搜索交互：原地更新、IME 连续合成与提交、计数、Escape 和清空恢复原表单', () => {
  const h = searchHarness();
  const results = h.document.getElementById('settings-search-results');
  const content = h.document.getElementById('settings-section-content');
  const writes = h.root.writes; const contentWrites = content.writes ?? 0;
  h.search('分区'); assert.match(results.innerHTML, /taxonomyEnabled/);
  assert.equal(h.root.writes, writes); assert.equal(h.document.getElementById(h.input.id), h.input); assert.equal(content.hidden, true);
  assert.equal(h.document.getElementById('settings-search-count').textContent, String(searchSettingsItems(h.api.state().overview, '分区', { uiText }).length));
  assert.equal(h.document.getElementById('settings-search-kbd').hidden, true);
  const resultWrites = results.writes;
  fire(h.root, 'compositionstart'); h.search('队'); h.search('队列');
  assert.equal(results.writes, resultWrites); assert.equal(h.api.state().settingsSearchQuery, '队列');
  fire(h.input, 'keydown', { key: 'Escape', isComposing: true }); assert.equal(h.input.value, '队列');
  fire(h.root, 'compositionend'); assert.match(results.innerHTML, /promptQueueEnabled/);
  assert.equal(results.writes, resultWrites + 1); assert.equal(h.root.writes, writes);
  assert.equal(h.document.activeElement, h.input);
  fire(h.input, 'keydown', { key: 'Escape' });
  assert.equal(h.api.state().settingsSearchQuery, ''); assert.equal(h.input.value, ''); assert.equal(content.hidden, false); assert.equal(results.hidden, true);
  assert.equal(content.writes ?? 0, contentWrites); assert.equal(h.api.state().settingsSection, 'desktop');
  assert.equal(h.document.getElementById('settings-search-count').hidden, true); assert.equal(h.document.getElementById('settings-search-kbd').hidden, false);
  for (const [query, selector] of [['磁盘', '#settings-search-clear'], ['no_match', '.ps-search-empty .ps-search-clear-btn']]) {
    h.search(query);
    // 简化节点表面不解释后代选择器，结果中的最后一个按钮即空状态清空按钮。
    const clear = selector.startsWith('#') ? h.document.getElementById(selector.slice(1)) : results.querySelectorAll('.ps-search-clear-btn').at(-1);
    fire(clear); assert.equal(h.api.state().settingsSearchQuery, ''); assert.equal(content.hidden, false); assert.equal(h.document.activeElement, h.input);
  }
  assert.equal(h.root.writes, writes);
});
test('设置搜索交互：结果开关经 app_settings 保存且重绘保留查询和焦点，禁用开关禁止保存', async () => {
  const h = searchHarness((name, args) => name === 'app_settings' ? { settings: mergeSettings(args.patch) } : null);
  h.search('草稿');
  const toggle = h.document.querySelector('input[data-toggle-key="workspaceUx.draftVaultEnabled"]');
  assert.ok(toggle); toggle.checked = false; fire(toggle, 'change'); await tick();
  assert.deepEqual(h.calls.filter((call) => call.name === 'app_settings').map((call) => call.args), [{ action: 'update', patch: { workspaceUx: { draftVaultEnabled: false } } }]);
  h.input.setSelectionRange(1, 2); h.api.render();
  const restored = h.document.getElementById('settings-search-input');
  assert.notEqual(restored, h.input); assert.equal(restored.value, '草稿'); assert.equal(h.document.activeElement, restored);
  assert.equal(restored.selectionStart, 1); assert.equal(restored.selectionEnd, 2);
  assert.equal(h.document.querySelector('input[data-toggle-key="workspaceUx.draftVaultEnabled"]').checked, false);
  h.api.seed({ overview: overview({ settings: mergeSettings({ layer2Cdp: { enabled: false } }) }), settingsSearchQuery: '宠物' }); h.api.render();
  const disabled = h.document.querySelector('input[data-toggle-key="layer2Cdp.mascot"]');
  assert.equal(disabled.disabled, true); const before = h.calls.length;
  fire(disabled, 'change'); await tick(); assert.equal(h.calls.length, before);
});
test('设置搜索交互：结果与左侧导航跳转均清空查询并切换分组', () => {
  for (const [selector, targetSec] of [['.settings-search-jump-btn', 'diagnostics'], ['.settings-sec-jump-btn', 'core']]) {
    const h = searchHarness(); h.search('瘦身');
    const button = h.document.querySelectorAll(selector).find((node) => node.dataset.settingsSec === targetSec);
    assert.ok(button); fire(button);
    assert.equal(h.api.state().settingsSearchQuery, ''); assert.equal(h.api.state().settingsSection, targetSec);
    assert.equal(h.document.getElementById('settings-search-input').value, '');
    assert.equal(h.document.getElementById('settings-search-results').hidden, true);
    assert.equal(h.document.getElementById('settings-section-content').hidden, false);
  }
});
test('设置搜索交互：全局斜杠仅注册一次，不劫持表单、可编辑区域和修饰键', () => {
  const h = searchHarness(); const input = h.input;
  const key = (target, extra = {}) => {
    const event = new Event('keydown', { cancelable: true });
    Object.assign(event, { key: '/', ...extra }); Object.defineProperty(event, 'target', { value: target });
    h.document.dispatchEvent(event); return event;
  };
  h.api.bindEvents(h.api.state().overview); h.api.bindEvents(h.api.state().overview);
  const before = input.focusCount;
  assert.equal(key(h.root).defaultPrevented, true); assert.equal(input.focusCount, before + 1);
  const editable = new Element(); editable.isContentEditable = true;
  for (const target of [input, new Textarea(), new Select(), editable]) assert.equal(key(target).defaultPrevented, false);
  for (const modifier of ['ctrlKey', 'metaKey', 'altKey', 'isComposing']) assert.equal(key(h.root, { [modifier]: true }).defaultPrevented, false);
  h.api.seed({ activeTab: 'overview' }); assert.equal(key(h.root).defaultPrevented, false);
});
test('设置搜索 CSS 与三语：呼吸间距、吸顶、窄屏及新增规则只用指定语义 Token', () => {
  const fullCss = read('src/app-ui/styles.css');
  const css = fullCss.split('/* 设置搜索与分组：')[1];
  assert.ok(css); assert.doesNotMatch(css, /#[\da-f]{3,8}\b|rgba?\(|hsla?\(|--(?:ps|p)-/i);
  const allowed = new Set('canvas surface surface-subtle surface-hover border border-strong text text-secondary text-muted accent accent-surface accent-border accent-text radius-card radius-control radius-pill shadow-sticky motion-fast ease-standard'.split(' '));
  for (const [, name] of css.matchAll(/var\(--([\w-]+)\)/g)) assert.ok(allowed.has(name), name);
  assert.match(css, /\.ps-main-inner \.ps-stack-8\s*\{\s*gap: 12px/);
  assert.match(css, /\.ps-grid-2-flush \.ps-grid-cell\s*\{[^}]*padding: 14px 16px; min-height: 60px/);
  assert.match(css, /\.ps-ux-grid\.is-odd > :last-child\s*\{\s*grid-column: 1 \/ -1/);
  assert.match(css, /\.ps-settings-search-sticky\s*\{\s*position: sticky; top: 48px; z-index: 10; background: var\(--canvas\); padding: 10px 4px 12px; margin: -10px -4px 12px;/);
  const bar = css.match(/\.ps-settings-search-bar\s*\{([^}]+)\}/)?.[1]; assert.ok(bar);
  for (const declaration of ['position: relative', 'border: 1px solid var(--border)', 'border-radius: var(--radius-card)', 'background: var(--surface)', 'color: var(--text-secondary)', 'box-shadow: var(--shadow-sticky)']) {
    assert.ok(bar.includes(`${declaration};`), declaration);
  }
  // 实底由原生吸顶外层承担，所有断点均禁止伪元素遮罩和负层级回归。
  assert.doesNotMatch(fullCss, /\.ps-settings-search-bar::?before\b|z-index\s*:\s*-\d/i);
  for (const [, rule] of fullCss.matchAll(/\.ps-settings-search-bar\s*\{([^}]+)\}/g)) {
    assert.doesNotMatch(rule, /position:\s*sticky\b|\b(?:top|z-index|margin-bottom)\s*:/);
  }
  for (const [width, top] of [[900, 48], [760, 82]]) {
    const media = css.match(new RegExp(`@media \\(max-width: ${width}px\\)\\s*\\{([\\s\\S]*?)\\n\\}`))?.[1]; assert.ok(media);
    assert.match(media, new RegExp(`\\.ps-settings-search-sticky\\s*\\{\\s*top: ${top}px;`));
    if (width === 900) assert.match(media, /\.ps-settings-search-sticky\s*\{[^}]*margin-bottom: 8px;/);
  }
  const narrow = css.match(/@media \(max-width: 540px\)\s*\{([\s\S]*?)\n\}/)?.[1]; assert.ok(narrow);
  assert.match(narrow, /\.ps-settings-search-bar\s*\{\s*gap: 6px; padding-inline: 10px;/);
  assert.match(narrow, /\.ps-search-item\s*\{\s*align-items: flex-start; flex-direction: column;/);
  assert.match(css, /\.ps-settings-search-bar:focus-within\s*\{\s*border-color: var\(--accent-border\); outline: 2px solid var\(--accent-surface\);/);
  for (const width of [1280, 900, 760, 540]) assert.ok(css.includes(`max-width: ${width}px`));
  for (const pack of packs) {
    const uiText = (key, params, fallback) => registry.tPlugin(pack.code, key, params, fallback);
    const html = settingsHtml('desktop', { uiText, settingsSearchQuery: 'taxonomyEnabled' });
    assert.ok(html.includes(esc(pack.pluginUi['set.search.aria'])));
    assert.ok(html.includes(esc(pack.pluginUi['set.ux.files'])));
    assert.ok(html.includes(esc(pack.pluginUi['set.search.desktop'])));
  }
});

// 设置页信息结构与所有保留设置入口。
test('设置：15 项 workspaceUx、4 项 performance 与新增 guardrails 均可见', () => {
  const defaults = mergeSettings({});
  assert.equal(Object.keys(defaults.workspaceUx).length, 15); assert.equal(Object.keys(defaults.performance).length, 4);
  const desktop = settingsHtml('desktop'); const core = settingsHtml('core');
  for (const key of Object.keys(defaults.workspaceUx).filter((key) => key !== 'quickSwitcherShortcut')) assert.ok(desktop.includes(`data-toggle-key="workspaceUx.${key}"`), key);
  assert.doesNotMatch(desktop, /selectionQuotePillEnabled/);
  assert.match(desktop, /ux-shortcut-btn/);
  for (const key of Object.keys(defaults.performance)) assert.ok(core.includes(`data-toggle-key="performance.${key}"`), key);
  assert.doesNotMatch(core, /resourceSentinelEnabled|lsMemoryWarnGb|idleCpuWarnPercent/);
  const perfStart = core.indexOf('ps-performance-grid');
  const perfEnd = core.indexOf('</section>', perfStart);
  assert.equal((core.slice(perfStart, perfEnd).match(/data-toggle-key="performance\./g) ?? []).length, 4);
  for (const key of ['preventWholeFileRewrite', 'ignoreFileReadGate', 'retryStormWarningEnabled', 'readonlyCommandAllowlistEnabled', 'compactAnchorRulesEnabled']) assert.ok(core.includes(`data-toggle-key="guardrails.${key}"`), key);
  for (const id of ['guard-rewrite-limit-input', 'guard-ro-prefixes-input', 'guard-ro-prefixes-save', 'guard-anchor-rules-input', 'guard-anchor-counter', 'guard-anchor-rules-save', 'guard-anchor-rules-clear']) assert.ok(core.includes(`id="${id}"`), id);
  assert.equal((core.match(/class="guard-ro-preset-chk"/g) ?? []).length, 3); assert.match(core, /class="ps-check-pill"/); assert.match(core, /guard-retry-threshold-btn/);
});
test('Wave 3：桌面 15 项、宠物双开关与默认模型状态及禁用联动', () => {
  const added = ['composerAurora', 'pointerFx', 'nativeEffortBar', 'modelHoldHint', 'linkInterceptor'];
  for (const [enabled, mascot] of [[false, true], [true, false], [true, true]]) {
    const data = overview({ settings: mergeSettings({ layer2Cdp: { enabled, mascot }, defaultModel: { enabled: true, modelLabel: '<模型>' } }) });
    const html = settingsHtml('desktop', { data });
    const grid = html.split('窗口与交互增强')[1].split('桌面宠物伴侣')[0];
    assert.equal((grid.match(/data-toggle-key="layer2Cdp\./g) ?? []).length, 15);
    const items = buildSettingsSearchIndex(data);
    for (const prop of [...added, 'mascotQuickChat', 'mascotPrewarm']) {
      const key = `layer2Cdp.${prop}`;
      const input = html.match(new RegExp(`<input[^>]*data-toggle-key="${key}"[^>]*>`))?.[0];
      assert.ok(input, key);
      const disabled = !enabled || (prop.startsWith('mascot') && !mascot);
      assert.equal(input.includes('disabled'), disabled, key);
      assert.equal(items.find((item) => item.id === key).disabled, disabled, key);
      if (disabled) assert.ok(items.find((item) => item.id === key).disabledReason);
    }
    assert.match(html, /id="settings-open-default-model-btn"/);
    assert.match(html, /&lt;模型&gt;/); assert.doesNotMatch(html, /<模型>/);
    assert.equal(searchSettingsItems(data, 'defaultModel')[0].id, 'defaultModel');
  }
  assert.match(settingsHtml('desktop'), /默认新建对话模型[\s\S]*未设置/);
  assert.match(settingsHtml('desktop', { data: overview({ settings: mergeSettings({ defaultModel: { enabled: false, modelLabel: 'Gemini' } }) }) }), /Gemini · 已暂停/);
});

test('Wave 3：五类通知、四项 CLI 展示与压缩锚点依赖在页面和搜索中一致', () => {
  const eventKeys = ['done', 'error', 'waiting', 'stalled', 'lowQuota'];
  const cliKeys = ['showQuota', 'showContext', 'showTps', 'showCacheTtl'];
  for (const enabled of [false, true]) {
    const data = overview({ settings: mergeSettings({ notifications: { radarEnabled: enabled, events: { done: false, error: true, waiting: false, stalled: true, lowQuota: true } }, modules: { compactRehydrate: enabled }, guardrails: { compactAnchorRulesEnabled: true } }) });
    const html = settingsHtml('core', { data });
    assert.match(html, /data-toggle-key="telemetry.contextXrayEnabled"/);
    const events = [...html.matchAll(/<input[^>]*class="notif-event-chk" data-notif-event="([^"]+)"[^>]*>/g)];
    assert.deepEqual(events.map((m) => m[1]), eventKeys);
    const fields = [...html.matchAll(/<input[^>]*class="cli-hud-field-chk" data-cli-hud-key="([^"]+)"[^>]*>/g)];
    assert.deepEqual(fields.map((m) => m[1]), cliKeys);
    const items = buildSettingsSearchIndex(data);
    for (const [input, key] of events) {
      assert.equal(input.includes('disabled'), !enabled, key);
      assert.equal(input.includes(' checked'), data.settings.notifications.events[key], key);
      const item = items.find((item) => item.id === `notifications.events.${key}`);
      assert.equal(item.disabled, !enabled); assert.equal(item.checked, data.settings.notifications.events[key]);
    }
    for (const [input, key] of fields) {
      assert.equal(input.includes(' checked'), data.settings.cliHud[key], key);
      assert.equal(items.find((item) => item.id === `cliHud.${key}`).checked, data.settings.cliHud[key]);
    }
    const anchor = html.match(/<input[^>]*data-toggle-key="guardrails.compactAnchorRulesEnabled"[^>]*>/)?.[0];
    assert.ok(anchor); assert.equal(anchor.includes('disabled'), !enabled); assert.ok(anchor.includes(' checked'));
    const item = items.find((item) => item.id === 'guardrails.compactAnchorRulesEnabled');
    assert.equal(item.disabled, !enabled);
    if (!enabled) {
      assert.equal(item.disabledReason, '需先开启压缩后自动续接');
      assert.match(html, /需先开启压缩后自动续接/);
    }
  }
  // 新胶囊和依赖提示也使用同一三语表，确认计数占位符已实填。
  for (const pack of packs) {
    const uiText = (key, params, fallback) => registry.tPlugin(pack.code, key, params, fallback);
    const html = settingsHtml('core', { uiText, data: overview({ settings: mergeSettings({ modules: { compactRehydrate: false } }) }) });
    for (const key of [...eventKeys.map((key) => `set.notifications.${key}`), ...cliKeys.map((key) => `set.cliHud.${key}`), 'set.guard.compactRequired']) assert.ok(html.includes(esc(pack.pluginUi[key])), key);
    const storage = settingsHtml('diagnostics', { uiText, storageScan: storageScan(), storageSelectedIds: ['safe'], storageConfirmOpen: true });
    assert.ok(storage.includes(esc(registry.tPlugin(pack.code, 'set.storage.confirmHint', { count: 1 }))));
    assert.doesNotMatch(storage, /\{count\}/);
  }
});

test('Wave 3 交互：通知保存完整五态、CLI 只改选中项，禁用控件不写入', async () => {
  const h = appHarness();
  const keys = ['done', 'error', 'waiting', 'stalled', 'lowQuota'];
  for (const selected of keys) {
    const nodes = keys.map((key) => new Input('', { class: 'notif-event-chk', 'data-notif-event': key, checked: key === selected }));
    h.mount(...nodes); fire(nodes[keys.indexOf(selected)], 'change'); await tick();
    assert.deepEqual(h.calls.at(-1), { name: 'app_settings', args: { action: 'update', patch: { notifications: { events: Object.fromEntries(keys.map((key) => [key, key === selected])) } } } });
  }
  const nodes = keys.map((key) => new Input('', { class: 'notif-event-chk', 'data-notif-event': key, checked: false }));
  h.mount(...nodes); fire(nodes[0], 'change'); await tick();
  assert.deepEqual(h.calls.at(-1).args.patch.notifications.events, Object.fromEntries(keys.map((key) => [key, false])));
  for (const key of ['showQuota', 'showContext', 'showTps', 'showCacheTtl']) for (const checked of [false, true]) {
    const input = new Input('', { class: 'cli-hud-field-chk', 'data-cli-hud-key': key, checked });
    h.mount(input); fire(input, 'change'); await tick();
    assert.deepEqual(h.calls.at(-1).args.patch, { cliHud: { [key]: checked } });
  }
  const disabled = new Input('', { class: 'notif-event-chk', 'data-notif-event': 'done', checked: true, disabled: true });
  h.mount(disabled); const before = h.calls.length; fire(disabled, 'change'); await tick(); assert.equal(h.calls.length, before);
});

test('Wave 3 交互：新增开关及胶囊均可从搜索切换，依赖关闭时不写入', async () => {
  const h = appHarness(() => null, true);
  h.api.seed({ overview: overview({ settings: mergeSettings({ layer2Cdp: { enabled: true }, modules: { compactRehydrate: true } }) }) }); h.api.render();
  const input = h.document.getElementById('settings-search-input');
  const keys = ['layer2Cdp.composerAurora', 'layer2Cdp.pointerFx', 'layer2Cdp.nativeEffortBar', 'layer2Cdp.modelHoldHint', 'layer2Cdp.linkInterceptor', 'layer2Cdp.mascotQuickChat', 'layer2Cdp.mascotPrewarm', 'workspaceUx.pathHoverPreviewEnabled', 'workspaceUx.sidebarTreeEnabled', 'telemetry.contextXrayEnabled',
    ...['done', 'error', 'waiting', 'stalled', 'lowQuota'].map((key) => `notifications.events.${key}`), ...['showQuota', 'showContext', 'showTps', 'showCacheTtl'].map((key) => `cliHud.${key}`)];
  for (const key of keys) {
    input.value = key; fire(input, 'input');
    const toggle = h.document.getElementById('settings-search-results').querySelector(`input[data-toggle-key="${key}"]`);
    assert.ok(toggle, key); assert.equal(toggle.disabled, false, key); toggle.checked = !toggle.checked;
    fire(toggle, 'change'); await tick();
    const value = key.split('.').reduce((patch, part) => patch[part], h.calls.at(-1).args.patch);
    assert.equal(value, toggle.checked, key);
  }
  h.api.seed({ overview: overview({ settings: mergeSettings({ modules: { compactRehydrate: false } }) }), settingsSection: 'core', settingsSearchQuery: '' }); h.api.render();
  const pageToggle = h.document.querySelector('input[data-toggle-key="guardrails.compactAnchorRulesEnabled"]');
  const before = h.calls.length; assert.equal(pageToggle.disabled, true); fire(pageToggle, 'change');
  const search = h.document.getElementById('settings-search-input'); search.value = 'guardrails.compactAnchorRulesEnabled'; fire(search, 'input');
  const searchToggle = h.document.getElementById('settings-search-results').querySelector('input[data-toggle-key="guardrails.compactAnchorRulesEnabled"]');
  assert.equal(searchToggle.disabled, true); fire(searchToggle, 'change'); await tick(); assert.equal(h.calls.length, before);
});

test('Wave 3 交互：默认模型配置按钮进入 quota Tab', () => {
  const h = appHarness(); const button = new Element('settings-open-default-model-btn');
  h.mount(button); fire(button);
  assert.equal(h.api.state().activeTab, 'quota'); assert.match(h.root.innerHTML, /id="model-lab-mount"/); assert.equal(h.calls.length, 0);
});

test('设置与顶栏：3 顶栏 Tab、7 设置导航（含独立备份与导入，无独立运行诊断菜单）、9 宠物、模型/effort 与诊断顺序保持兼容', () => {
  const h = appHarness(); h.api.render();
  const tabs = [...h.root.innerHTML.matchAll(/data-tab="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(tabs, ['overview', 'quota', 'settings']);
  const desktop = settingsHtml('desktop');
  assert.equal((desktop.match(/class="ps-nav-item settings-sec-jump-btn/g) ?? []).length, 7);
  assert.match(desktop, /class="ps-nav-item settings-sec-jump-btn[^"]*"[\s\S]*?data-settings-sec="backup"/);
  assert.doesNotMatch(desktop, /class="ps-nav-item settings-sec-jump-btn[^"]*"[^>]*data-settings-sec="diagnostics"/);
  assert.doesNotMatch(desktop, /data-settings-sec="interaction"/);
  assert.match(settingsHtml('home'), /data-settings-sec="diagnostics"/);
  assert.match(desktop, /选择出战宠物（最多 6 只）/);
  for (const name of ['棱镜光灵', '量子星狐', '星云猫头鹰', '琉璃水滴灵', '星云小猫', '赛博柴犬', '极光幼龙', '星糖月兔', '四芒星灵']) assert.ok(desktop.includes(name), name);
  assert.match(desktop, /id="mascot-model-select"/); assert.match(desktop, /mascot-effort-btn/);
  assert.match(settingsHtml('diagnostics'), /安全与合规自检[\s\S]*桌面增强连接[\s\S]*自动化执行日志/);
  assert.match(settingsHtml('diagnostics'), /id="conflict-doctor-refresh-btn"/);
  assert.match(settingsHtml('diagnostics'), /data-settings-sec="home">返回概览/);
  assert.doesNotMatch(read('src/app-ui/settings-view.ts'), /📊|<style\b/);
});
test('流光显示位置配置切换与插件冲突刷新检测交互', async () => {
  const h = appHarness((name, args) => {
    if (name === 'app_settings') return { settings: mergeSettings(args.patch) };
    if (name === 'app_conflict_doctor') {
      return {
        ok: true,
        report: {
          scannedAtMs: 1700000000000,
          installedPluginsCount: 3,
          conflicts: [],
          skillFootprint: { totalSkills: 2, totalBytes: 2048, estTokens: 512, topSkills: [] },
          cliHudState: { wiredToPrism: false, scriptPath: '', scriptReady: false }
        }
      };
    }
    return null;
  }, true);
  h.api.seed({ overview: overview({ settings: mergeSettings({ layer2Cdp: { enabled: true, composerAurora: true, auroraPlacement: 'composer' } }) }), settingsSection: 'desktop' });
  h.api.render();
  const convBtn = h.document.querySelectorAll('.aurora-placement-btn').find((node) => node.dataset.auroraPlacement === 'conversation_bottom');
  assert.ok(convBtn);
  fire(convBtn); await tick();
  assert.deepEqual(
    h.calls.filter((c) => c.name === 'app_settings').map((c) => c.args),
    [{ action: 'update', patch: { layer2Cdp: { auroraPlacement: 'conversation_bottom' } } }]
  );
  // 切换至运行诊断页并点击「刷新检测」，应携带 forceRefresh: true 重扫并清除历史冲突提示
  h.api.seed({
    overview: overview({
      conflictDoctor: {
        scannedAtMs: 1600000000000,
        installedPluginsCount: 4,
        conflicts: [{ pluginName: 'agy-fast', severity: 'warn', category: 'mcp_overlap', summary: 'old conflict' }],
        skillFootprint: { totalSkills: 2, totalBytes: 2048, estTokens: 512, topSkills: [] },
        cliHudState: { wiredToPrism: false, scriptPath: '', scriptReady: false }
      }
    }),
    settingsSection: 'diagnostics'
  });
  h.api.render();
  assert.match(h.root.innerHTML, /old conflict/);
  const refreshBtn = h.document.getElementById('conflict-doctor-refresh-btn');
  assert.ok(refreshBtn);
  fire(refreshBtn); await tick();
  assert.deepEqual(
    h.calls.filter((c) => c.name === 'app_conflict_doctor').map((c) => c.args),
    [{ forceRefresh: true }]
  );
  assert.match(h.root.innerHTML, /未检测到冲突插件/);
});
test('设置：抽屉两列表单、统一下拉、标签胶囊及空标签提示', () => {
  const html = settingsHtml('desktop', { taxonomyStore: taxonomy(), snippetsList: [{ id: 's', trigger: 'review', title: '<script>', content: '</textarea><script>', scope: 'global' }], snippetEditingId: 's' });
  assert.match(html, /id="settings-snippets-drawer"/); assert.match(html, /id="settings-autorules-drawer"/);
  assert.equal((html.match(/class="ps-drawer-form-grid"/g) ?? []).length, 2);
  assert.match(html, /id="autorule-tags"[^>]*>[\s\S]*class="autorule-tag-chk" data-tag-id="t1"/);
  assert.doesNotMatch(html, /<select id="autorule-tags"|<script>|<style\b/);
  assert.match(html, /&lt;\/textarea&gt;&lt;script&gt;/); assert.match(settingsHtml('desktop'), /在会话右键菜单创建标签/);
});
test('视觉 P2-1：桌面增强全部 9 个分组统一为抽屉模型，标题左组与右侧摘要/箭头分离，独立操作按钮位于按钮行内', () => {
  const desktop = settingsHtml('desktop'); const core = settingsHtml('core');
  const summaries = [...desktop.matchAll(/<summary class="ps-row ps-drawer-summary">([\s\S]*?)<\/summary>/g)];
  assert.equal(summaries.length, 9);
  const expectedLabels = [
    '窗口与交互增强',
    '桌面宠物伴侣',
    '默认新建对话模型',
    '文件与快览',
    '空间与分区导航',
    '输入与提示词增强',
    ';; 常用片段管理',
    '分区列表与排序',
    '自动归类规则管理'
  ];
  for (const [index, label] of expectedLabels.entries()) {
    assert.match(summaries[index][1], /^<span class="ps-nav-left"><svg[\s\S]*?<\/svg><span>/);
    assert.ok(summaries[index][1].includes(`<span>${label}</span></span><span class="ps-drawer-summary-end">`), label);
    assert.ok(summaries[index][1].includes('<svg class="ps-drawer-chev"'), label);
  }
  for (const [html, id] of [[desktop, 'folders-refresh-btn'], [desktop, 'folder-add-btn'], [desktop, 'autorules-refresh-btn'], [desktop, 'autorule-add-btn'], [core, 'guard-ro-prefixes-save']]) {
    assert.match(html, new RegExp(`<div class="ps-btn-row">\\s*<button[^>]*id="${id}"[^>]*>[^<]+</button>\\s*</div>`), id);
  }
});
test('视觉 P2-2：磁盘候选项标题与相对路径分层，模板精简保持多行输入原文', () => {
  const scan = storageScan(); scan.items[0] = { ...scan.items[0], label: 'Electron GPU & Code Cache', bytes: 297.5 * 1024 ** 2, relPath: 'GPUCache/cache', reason: '可重新生成' };
  const html = settingsHtml('diagnostics', { storageScan: scan });
  assert.match(html, /<span class="ps-check-copy"><span class="ps-check-label">Electron GPU &amp; Code Cache · 297\.5 MB<\/span><span class="ps-check-detail"[^>]*>GPUCache\/cache · 可重新生成<\/span><\/span>/);
  const content = '  第一行\n    <保留缩进>\n';
  const snippet = settingsHtml('desktop', { snippetsList: [{ id: 'spaces', trigger: 'spaces', title: '多行正文', content, scope: 'global' }], snippetEditingId: 'spaces' });
  assert.ok(snippet.includes(`>${esc(content)}</textarea>`));
  const core = settingsHtml('core', { readonlyCustomPrefixesDraft: content, compactAnchorRulesDraft: content });
  assert.equal((core.match(new RegExp(`>${esc(content)}</textarea>`, 'g')) ?? []).length, 2);
});
test('设置：锚点 N/5 和 X/400，任一超限禁止保存；存储初始全不选且保护项禁用', () => {
  const anchor = settingsHtml('core', { compactAnchorRulesDraft: '一\n二' }); assert.match(anchor, /2\/5 条 · 3\/400 字符/);
  for (const draft of ['a\n'.repeat(6), 'x'.repeat(401)]) { const html = settingsHtml('core', { compactAnchorRulesDraft: draft }); assert.match(html, /id="guard-anchor-counter"[^>]*is-danger/); assert.match(html, /id="guard-anchor-rules-save"[^>]*disabled/); }
  const html = settingsHtml('diagnostics', { storageScan: storageScan() });
  assert.doesNotMatch(html, /class="storage-item-chk"[^>]*checked|id="storage-confirm-clean-btn"/);
  assert.match(html, /data-storage-id="protected" disabled/); assert.match(html, /id="storage-request-clean-btn"[^>]*disabled/);
  assert.match(html, /ps-shield-note/); assert.match(html, /ps-storage-cats/); assert.match(html, /ps-storage-summary/);
  const confirm = settingsHtml('diagnostics', { storageScan: storageScan(), storageSelectedIds: ['safe', 'protected', 'stale'], storageConfirmOpen: true });
  assert.match(confirm, /class="ps-confirm-bar"/); assert.match(confirm, /即将清理 1 项/); assert.match(confirm, /id="storage-confirm-clean-btn"/);
});

test('app：快捷键、全部开关、数值阈值上下限与非法输入', async () => {
  let settings = mergeSettings({});
  const h = appHarness((name, args) => name === 'app_settings' ? { settings: settings = mergeSettings({ ...settings, ...Object.fromEntries(Object.entries(args.patch).map(([key, val]) => [key, { ...settings[key], ...val }])) }) } : null);
  const shortcut = button('', { class: 'ux-shortcut-btn', 'data-ux-shortcut': 'mod+k' }); h.mount(shortcut); fire(shortcut); await tick(); assert.equal(h.api.state().overview.settings.workspaceUx.quickSwitcherShortcut, 'mod+k');
  for (const group of ['workspaceUx', 'performance', 'guardrails', 'layer2Cdp', 'telemetry', 'modules']) for (const [key, val] of Object.entries(settings[group])) if (typeof val === 'boolean') {
    const toggle = new Input('', { 'data-toggle-key': `${group}.${key}`, checked: !val }); h.mount(toggle); fire(toggle, 'change'); await tick(); assert.equal(h.calls.at(-1).args.patch[group][key], !val);
  }
  const numbers = [['guard-rewrite-limit-input', 'guardrails', 'wholeFileRewriteLineLimit', 100, 2000]];
  for (const [id, group, key, min, max] of numbers) for (const [value, expected] of [['-9', min], ['99999', max]]) { const input = new Input(id, { value }); h.mount(input); fire(input, 'change'); await tick(); assert.equal(h.calls.at(-1).args.patch[group][key], expected); }
  for (const [cls, attr, group, key, raw, expected] of [['guard-rewrite-limit-btn', 'data-line-limit', 'guardrails', 'wholeFileRewriteLineLimit', '800', 800], ['guard-retry-threshold-btn', 'data-retry-threshold', 'guardrails', 'retryStormThreshold', '99', 8]]) { const btn = button('', { class: cls, [attr]: raw }); h.mount(btn); fire(btn); await tick(); assert.equal(h.calls.at(-1).args.patch[group][key], expected); }
  const before = h.calls.length; for (const value of ['', 'NaN', 'Infinity']) { const input = new Input('guard-rewrite-limit-input', { value }); h.mount(input); fire(input, 'change'); await tick(); } assert.equal(h.calls.length, before);
});
test('app：只读预设全取消仍保存空数组；前缀显示后端过滤数量', async () => {
  const h = appHarness((_name, args) => ({ settings: mergeSettings(args.patch) }));
  const checks = ['git_read', 'fs_read', 'test_check'].map((preset) => new Input('', { class: 'guard-ro-preset-chk', 'data-preset': preset, checked: false })); h.mount(...checks); fire(checks[0], 'change'); await tick();
  assert.deepEqual(h.calls[0].args.patch.guardrails.readonlyCommandPresets, []);
  const input = new Textarea('guard-ro-prefixes-input', { value: 'git status\nrm -rf\n\n' }); const save = button('guard-ro-prefixes-save'); h.mount(input, save); const writes = h.root.writes; fire(input, 'input'); assert.equal(h.root.writes, writes); fire(save); await tick();
  assert.deepEqual(h.calls.at(-1).args.patch.guardrails.readonlyCommandCustomPrefixes, ['git status', 'rm -rf']); assert.match(h.api.state().readonlyCustomPrefixesTip, /过滤或合并 1 条/);
});
test('app：红线锚点输入 IME 不重绘，实时计数/超限状态，保存与清空', async () => {
  const h = appHarness((_name, args) => ({ settings: mergeSettings(args.patch) }));
  const input = new Textarea('guard-anchor-rules-input', { value: '一\n二' }); const counter = new Element('guard-anchor-counter'); const save = button('guard-anchor-rules-save');
  h.mount(input, counter, save); h.document.activeElement = input; fire(h.root, 'compositionstart'); const writes = h.root.writes;
  fire(input, 'input'); assert.equal(counter.textContent, '2/5 条 · 3/400 字符'); assert.equal(h.root.writes, writes);
  input.value = 'x'.repeat(401); fire(input, 'input'); assert.equal(save.disabled, true); assert.equal(counter.classList.contains('is-danger'), true); await h.api.saveAnchorRules(); assert.equal(h.calls.length, 0);
  input.value = '保留测试\n禁止盲写'; fire(input, 'input'); assert.equal(save.disabled, false); assert.equal(counter.classList.contains('is-danger'), false);
  fire(h.root, 'compositionend'); h.document.activeElement = null; fire(save); await tick(); assert.deepEqual(h.calls.at(-1).args.patch.guardrails.compactAnchorRules, ['保留测试', '禁止盲写']);
  const clear = button('guard-anchor-rules-clear'); h.mount(clear); fire(clear); await tick(); assert.deepEqual(h.calls.at(-1).args.patch.guardrails.compactAnchorRules, []); assert.equal(h.api.state().compactAnchorRulesDraft, '');
});
test('app：片段抽屉按需 list，编辑、取消、upsert、delete、reset 与串行写保护', async () => {
  const item = { id: 's1', trigger: 'review', title: '审查', content: '检查边界', scope: 'global', tags: ['code'] };
  const h = appHarness((_name, args) => ({ ok: true, items: args.action === 'delete' ? [] : [item] }));
  const drawer = new Element('settings-snippets-drawer'); drawer.open = true; h.mount(drawer); fire(drawer, 'toggle'); await until(() => h.api.state().snippetsList !== null); assert.equal(h.calls[0].args.action, 'list');
  const edit = button('', { class: 'snippet-edit-btn', 'data-snippet-id': 's1' }); h.mount(edit); fire(edit); assert.equal(h.api.state().snippetEditingId, 's1'); assert.match(h.root.innerHTML, /id="snippet-trigger"[^>]*value="review"/);
  const cancel = button('snippet-cancel-edit-btn'); h.mount(cancel); fire(cancel); assert.equal(h.api.state().snippetEditingId, null);
  const save = button('snippet-save-btn'); const fields = [new Input('snippet-trigger', { value: ';;new' }), new Input('snippet-title', { value: '新片段' }), new Select('snippet-scope', { value: 'project' }), new Textarea('snippet-content', { value: '测试正文' })];
  h.mount(...fields, save); fire(save); await tick(); const upsert = h.calls.find((c) => c.args.action === 'upsert'); assert.equal(upsert.args.snippet.projectKey, '/work/a'); assert.equal(upsert.args.snippet.scope, 'project');
  const del = button('', { class: 'snippet-delete-btn', 'data-snippet-id': 's1' }); h.mount(del); fire(del); await tick(); assert.ok(h.calls.some((c) => c.args.action === 'delete' && c.args.id === 's1'));
  const reset = button('snippets-reset-btn'); h.mount(reset); fire(reset); await tick(); assert.ok(h.calls.some((c) => c.args.action === 'reset'));
  const refresh = button('snippets-refresh-btn'); h.mount(refresh); fire(refresh); await tick(); assert.equal(h.calls.at(-1).args.action, 'list');
  const slow = deferred(); const serial = appHarness(() => slow.promise); const pending = serial.api.controlSnippets('upsert', { snippet: item }); await serial.api.controlSnippets('reset'); assert.equal(serial.calls.length, 1); slow.resolve({ ok: true, items: [item] }); await pending;
});
test('app：片段空输入阻止请求，自动归类规则标签提交/翻转/删除并显示 ReDoS 提示', async () => {
  const h = appHarness((_name, args) => args.rule?.pattern === '(a+)+$' ? { ok: false, error: 'ReDoS 拦截：嵌套量词' } : { ok: true, store: taxonomy() });
  const save = button('snippet-save-btn'); h.mount(save); fire(save); assert.equal(h.calls.length, 0); assert.match(h.api.state().snippetsTip, /必填/);
  const drawer = new Element('settings-autorules-drawer'); drawer.open = true; h.mount(drawer); fire(drawer, 'toggle'); await until(() => h.api.state().taxonomyStore !== null);
  const add = button('autorule-add-btn'); h.mount(new Input('autorule-name', { value: '规则' }), new Input('autorule-pattern', { value: '(a+)+$' }), new Select('autorule-match-type', { value: 'regex' }), new Select('autorule-folder', { value: 'child' }), new Input('', { class: 'autorule-tag-chk', 'data-tag-id': 't2', checked: true }), add);
  fire(add); await tick(); assert.deepEqual(h.calls.at(-1).args.rule, { name: '规则', enabled: true, matchType: 'regex', pattern: '(a+)+$', targetFolderId: 'child', projectKey: '/work/a', addTags: ['t2'] }); assert.match(h.api.state().taxonomyRulesTip, /ReDoS/);
  const toggle = button('', { class: 'autorule-toggle-btn', 'data-rule-id': 'r1' }); h.mount(toggle); fire(toggle); await tick(); assert.equal(h.calls.at(-1).args.rule.enabled, false);
  const del = button('', { class: 'autorule-delete-btn', 'data-rule-id': 'r1' }); h.mount(del); fire(del); await tick(); assert.deepEqual(h.calls.at(-1).args, { action: 'delete_rule', ruleId: 'r1' });
  const refresh = button('autorules-refresh-btn'); h.mount(refresh); fire(refresh); await tick(); assert.equal(h.calls.at(-1).args.action, 'get');
});
test('app：存储扫描不自动勾选/清理，二次确认只提交安全 ID，回执后重新扫描', async () => {
  const h = appHarness((_name, args) => args.action === 'scan' ? storageScan() : { ok: true, freedBytes: 1024, skipped: [{ id: 'x', reason: 'changed' }], auditLogPath: '/audit/cleanup.jsonl' });
  const scan = button('storage-scan-btn'); h.mount(scan); fire(scan); await until(() => !h.api.state().storageScanning);
  assert.deepEqual(plain(h.api.state().storageSelectedIds), []); assert.equal(h.api.state().storageConfirmOpen, false); assert.ok(h.calls.every((c) => c.args.action === 'scan'));
  const select = button('storage-select-safe-btn'); h.mount(select); fire(select); assert.deepEqual(plain(h.api.state().storageSelectedIds), ['safe']);
  await h.api.cleanStorage(); assert.equal(h.calls.length, 1);
  const request = button('storage-request-clean-btn'); h.mount(request); fire(request); assert.equal(h.api.state().storageConfirmOpen, true); assert.equal(h.calls.length, 1);
  const cancel = button('storage-cancel-clean-btn'); h.mount(cancel); fire(cancel); assert.equal(h.api.state().storageConfirmOpen, false);
  const request2 = button('storage-request-clean-btn'); h.mount(request2); fire(request2);
  h.api.seed({ storageSelectedIds: ['safe', 'protected', 'stale'] }); const confirm = button('storage-confirm-clean-btn'); h.mount(confirm); fire(confirm); fire(confirm);
  await until(() => h.calls.filter((c) => c.args.action === 'scan').length === 2); await tick();
  assert.equal(h.calls.filter((c) => c.args.action === 'clean').length, 1); assert.deepEqual(h.calls.find((c) => c.args.action === 'clean').args.itemIds, ['safe']);
  assert.match(h.api.state().storageTip, /1024 B.*1 项.*\/audit\/cleanup.jsonl/); assert.deepEqual(plain(h.api.state().storageSelectedIds), []); assert.equal(h.api.state().storageConfirmOpen, false);
});
test('app：取消存储勾选即关闭确认，旧扫描失效，清理部分失败仍显示回执并重扫', async () => {
  const h = appHarness(); h.api.seed({ storageScan: storageScan(), storageSelectedIds: ['safe'], storageConfirmOpen: true });
  const check = new Input('', { class: 'storage-item-chk', 'data-storage-id': 'safe', checked: false }); h.mount(check); fire(check, 'change'); assert.equal(h.api.state().storageConfirmOpen, false); assert.deepEqual(plain(h.api.state().storageSelectedIds), []);
  const clear = button('storage-clear-sel-btn'); h.mount(clear); fire(clear); assert.equal(h.calls.length, 0);
  const pending = []; const race = appHarness(() => { const d = deferred(); pending.push(d); return d.promise; }); const a = race.api.scanStorage(); const b = race.api.scanStorage(); pending[1].resolve({ ...storageScan(), scannedAtMs: 2 }); await b; pending[0].resolve(storageScan()); await a; assert.equal(race.api.state().storageScan.scannedAtMs, 2);
  const failed = appHarness((_name, args) => args.action === 'clean' ? { ok: false, freedBytes: 512, skipped: [], error: 'Audit log unavailable' } : storageScan());
  failed.api.seed({ storageScan: storageScan(), storageSelectedIds: ['safe'], storageConfirmOpen: true }); await failed.api.cleanStorage(); assert.match(failed.api.state().storageTip, /512 B.*Audit log unavailable/); assert.equal(failed.calls.at(-1).args.action, 'scan');
});

test('app 静态契约：保留工具接线、防竞态、交互入口与已下线视图清退', () => {
  for (const name of ['app_storage_audit', 'app_session_taxonomy', 'app_snippets_control']) assert.ok(appSource.includes(`'${name}'`), name);
  for (const removed of ['radar-xray-view', 'workspace-sessions-view', 'app_get_resource_sentinel', 'app_get_radar', 'app_audit_token_tax', 'app_antigravity_ignore', 'app_inspect_worktrees', 'interactionRules']) {
    assert.ok(!appSource.includes(removed), `app.ts 不应再引用已下线模块/工具: ${removed}`);
  }
  for (const prefix of ['snippets', 'taxonomy', 'storage']) { assert.ok(appSource.includes(`++${prefix}ReqSeq`)); assert.ok(appSource.includes(`seq !== ${prefix}ReqSeq`)); }
  for (const name of stateNames.filter((name) => !name.endsWith('ReqSeq'))) assert.ok(appSource.includes(name));
  const views = read('src/app-ui/settings-view.ts');
  const ids = [...views.matchAll(/(?:id: '([^']+)'|id="([^"]+)")/g)].map((m) => m[1] || m[2]).filter((id) => /^(?:(?:settings-(?:snippets|folders|autorules)-drawer)|snippets-|snippet-|folders-|folder-|autorules-|autorule-|storage-|guard-(?:rewrite-limit-input|ro-|anchor-))/.test(id));
  for (const id of ids.filter((id) => !id.endsWith('-out') && !['autorule-tags'].includes(id))) assert.ok(appSource.includes(`'${id}'`), id);
});
test('三语：pluginUi 全键一致、零空值、占位符一致且 tPlugin 实际切换', () => {
  const keys = Object.keys(packs[0].pluginUi).sort();
  const params = (text) => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();
  for (const pack of packs) {
    assert.deepEqual(Object.keys(pack.pluginUi).sort(), keys, pack.code);
    for (const key of keys) { assert.ok(typeof pack.pluginUi[key] === 'string' && pack.pluginUi[key].trim(), `${pack.code}:${key}`); assert.deepEqual(params(pack.pluginUi[key]), params(packs[0].pluginUi[key]), `${pack.code}:${key}`); }
  }
  for (const [code, pack] of [['zh-CN', packs[0]], ['zh-TW', packs[1]], ['en', packs[2]]]) {
    assert.equal(registry.tPlugin(code, 'tab.settings'), pack.pluginUi['tab.settings']);
    const text = registry.tPlugin(code, 'set.guard.counter', { lines: 2, chars: 40 }); assert.match(text, /2\/5/); assert.match(text, /40\/400/); assert.doesNotMatch(text, /\{\w+\}/);
  }
  assert.notEqual(registry.tPlugin('en', 'tab.settings'), registry.tPlugin('zh-CN', 'tab.settings'));
});
test('B1：共享表去重、列映射与顺序一致，已下线页签词条已清理', async () => {
  const { PLUGIN_UI_ROWS, buildPluginUi } = await importTs('src/i18n/locales/plugin-ui-table.ts');
  assert.ok(PLUGIN_UI_ROWS.length > 0);
  const rowKeys = new Set(PLUGIN_UI_ROWS.map((row) => row[0]));
  assert.equal(rowKeys.size, PLUGIN_UI_ROWS.length);
  for (const removed of ['tab.radar', 'tab.workspace', 'settings.interaction.title', 'set.search.interaction']) {
    assert.equal(rowKeys.has(removed), false, `已下线文案键不应残留: ${removed}`);
  }
  for (const [index, pack] of packs.entries()) {
    const dictionary = buildPluginUi(index + 1);
    assert.deepEqual(dictionary, pack.pluginUi);
    assert.deepEqual(PLUGIN_UI_ROWS.map((row) => [row[0], row[index + 1]]), Object.entries(dictionary));
  }
});
test('视觉 CSS：抽屉、存储分行与设置网格样式保持一致', () => {
  const css = read('src/app-ui/styles.css'); const phase = css.slice(css.indexOf('/* ================= 设置抽屉与性能网格组件'));
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const body = phase.match(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`))?.[1];
    assert.ok(body, selector); return body;
  };
  assert.match(rule('.ps-drawer-summary'), /list-style:\s*none/);
  assert.match(rule('.ps-drawer-summary::-webkit-details-marker'), /display:\s*none/);
  assert.match(rule('.ps-drawer-chev'), /flex-shrink:\s*0/);
  assert.match(rule('.ps-drawer[open] > .ps-drawer-summary .ps-drawer-chev'), /transform:\s*rotate\(180deg\)/);
  assert.match(rule('.ps-check-copy'), /display:\s*flex;\s*flex-direction:\s*column/);
  assert.match(rule('.ps-check-row .ps-check-detail'), /white-space:\s*normal;\s*overflow-wrap:\s*anywhere/);
  assert.doesNotMatch(phase, /\.rx-|\.ws-/);
});
test('CSS：完整单源语义 Token、设计源双主题值、几何与响应式，新增区块零脏色', async () => {
  const css = read('src/app-ui/styles.css'); const phase = css.slice(css.indexOf('/* ================= 设置抽屉与性能网格组件'));
  assert.ok(phase.length > 1000); assert.doesNotMatch(phase, /#[\da-f]{3,8}\b|rgba?\(|hsla?\(|var\(--(?:ps|p)-/i);
  const names = 'canvas surface surface-subtle surface-hover border border-strong text text-secondary text-muted accent accent-surface accent-border accent-text accent-contrast ok ok-surface ok-text warning warning-surface danger danger-surface radius-card radius-control radius-pill shadow-card shadow-sticky motion-fast ease-standard'.split(' ');
  const rootBlock = css.match(/:root,\s*:root\[data-theme="dark"\]\s*\{([^}]+)\}/)?.[1]; const lightBlock = css.match(/html\[data-prism-scheme="light"\],\s*:root\[data-theme="light"\]\s*\{([^}]+)\}/)?.[1];
  for (const block of [rootBlock, lightBlock]) { assert.ok(block); for (const name of names) assert.ok(block.includes(`--${name}:`), name); }
  assert.ok(rootBlock.includes('--shadow-sticky: 0 10px 20px -12px rgba(0, 0, 0, 0.55), 0 2px 6px rgba(0, 0, 0, 0.28);'));
  assert.ok(lightBlock.includes('--shadow-sticky: 0 8px 18px -12px rgba(15, 23, 42, 0.16), 0 1px 3px rgba(15, 23, 42, 0.06);'));
  for (const name of ['surface', 'surface-subtle', 'border', 'text', 'text-secondary', 'accent', 'ok', 'warning']) assert.ok(phase.includes(`var(--${name})`), name);
  assert.match(css, /--ps-canvas:\s*var\(--canvas\)/); assert.match(css, /--radius-card:\s*12px/); assert.match(css, /--radius-control:\s*8px/); assert.match(css, /--motion-fast:\s*120ms/);
  assert.match(phase, /font-variant-numeric:\s*tabular-nums/); assert.match(phase, /border:\s*1px solid var\(--border\)/); assert.match(phase, /overflow-wrap:\s*anywhere/); assert.match(phase, /max-width:\s*779px/); assert.match(phase, /prefers-reduced-motion:\s*reduce/);
  for (const cls of ['ps-drawer', 'ps-drawer-body', 'ps-drawer-form-grid', 'ps-check-pill', 'ps-shield-note', 'ps-confirm-bar', 'ps-storage-cats', 'ps-storage-summary']) assert.ok(phase.includes(`.${cls}`), cls);
  const designBlocks = [...read('design/tokens.css').matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);
  for (const [theme, source] of [['crystal', designBlocks[0]], ['obsidian', designBlocks[1]]]) {
    const actual = css.match(new RegExp(`:root\\[data-prism-theme="${theme}"\\] \\{([^}]+)\\}`))?.[1]; assert.ok(actual);
    const values = (block) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
    for (const [name, value] of Object.entries(values(actual))) assert.equal(value, values(source)[name], `${theme}:${name}`);
  }
  assert.doesNotMatch(read('src/app-ui/settings-view.ts'), /<style\b/i);
  const parsed = await build({ stdin: { contents: css, loader: 'css' }, write: false, logLevel: 'silent' }); assert.equal(parsed.errors.length, 0);
});

// 两套注册表在同一次内存打包中加载，以验证文案和预留语言列表确实共享单一真源。
const localeRegistriesResult = await build({
  stdin: {
    contents: `export * as appRegistry from './src/i18n/app-registry.js';
export * as hostRegistry from './src/i18n/registry.js';`,
    resolveDir: ROOT,
    loader: 'ts'
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
  target: 'node22'
});
const { appRegistry, hostRegistry } = await import(`data:text/javascript;base64,${Buffer.from(localeRegistriesResult.outputFiles[0].text).toString('base64')}`);

test('B1：轻量注册表复用三语文案与预留语言，全部词条、插值及语言兜底兼容', () => {
  assert.deepEqual(appRegistry.BUILTIN_APP_LOCALE_PACKS.map((pack) => pack.code), ['zh-CN', 'zh-TW', 'en']);
  assert.equal(appRegistry.RESERVED_FUTURE_LOCALES, hostRegistry.RESERVED_FUTURE_LOCALES);
  assert.deepEqual(appRegistry.RESERVED_FUTURE_LOCALES.map((slot) => slot.code), ['ja', 'ko', 'de', 'fr', 'es']);
  for (const host of hostRegistry.BUILTIN_LOCALE_PACKS) {
    const app = appRegistry.getAppLocalePack(host.code);
    assert.equal(app.pluginUi, host.pluginUi, `${host.code} 必须复用同一个文案对象`);
    assert.deepEqual(app, {
      code: host.code, name: host.name, nativeName: host.nativeName,
      direction: host.direction, builtin: host.builtin, pluginUi: host.pluginUi
    });
  }
  const locales = ['zh-CN', 'zh-TW', 'en', ' zh-CN ', 'ZH-TW', 'zh-tw-x', 'zh-HK', 'ZH-MO', 'zh-Hant-TW', 'x-hant', 'zh', 'zh-SG', 'zh-Hans-CN', 'en-US', 'ja', 'unknown', '', '   '];
  for (const code of locales) {
    assert.equal(appRegistry.getAppLocalePack(code).code, hostRegistry.getLocalePack(code).code, code);
    for (const [key, text] of Object.entries(hostRegistry.getLocalePack(code).pluginUi)) {
      const params = Object.fromEntries([...text.matchAll(/\{(\w+)\}/g)].map((match, index) => [match[1], index % 2 ? '测试值' : 0]));
      assert.equal(appRegistry.tPlugin(code, key), hostRegistry.tPlugin(code, key), `${code}:${key}`);
      assert.equal(appRegistry.tPlugin(code, key, params), hostRegistry.tPlugin(code, key, params), `${code}:${key}:params`);
    }
  }
});

test('B1：自定义完整包与轻量包注册、覆盖、清理和缺失文案回退兼容，丢弃宿主词典引用', () => {
  const fullPack = {
    code: '  x-b1-custom  ', name: 'Custom', nativeName: '自定义', direction: 'rtl', builtin: false,
    exact: { Settings: '宿主设置' }, patterns: [{ pattern: '^Host (.+)$', replace: '宿主 $1' }],
    pluginUi: { 'b1.custom': '{name}: {count}/{count}; {missing}', 'b1.empty': '', 'stage.failed': null },
    exactCount: 1, patternCount: 1, extraHostData: { mustNotRetain: true }
  };
  const lightPack = {
    code: 'x-b1-light', name: 'Light', nativeName: '轻量', direction: 'ltr',
    pluginUi: { 'b1.custom': '轻量 {count}' }
  };
  const englishKey = '__b1.englishFallback';
  const englishDictionary = hostRegistry.getLocalePack('en').pluginUi;
  englishDictionary[englishKey] = 'English fallback {count}';
  try {
    for (const api of [appRegistry, hostRegistry]) {
      for (const invalid of [null, undefined, {}, { code: 42 }, { code: '' }, { code: '  ' }]) {
        assert.doesNotThrow(() => api.registerLocalePack(invalid));
      }
      api.registerLocalePack(fullPack);
    }
    appRegistry.registerLocalePack(lightPack);
    hostRegistry.registerLocalePack({ ...lightPack, exact: {}, patterns: [] });
    assert.equal(fullPack.code, '  x-b1-custom  ');
    const stored = appRegistry.getAppLocalePack('x-b1-custom');
    assert.notEqual(stored, fullPack);
    assert.deepEqual(Object.keys(stored).sort(), ['code', 'name', 'nativeName', 'direction', 'builtin', 'pluginUi', 'exactCount', 'patternCount'].sort());
    assert.equal(stored.pluginUi, fullPack.pluginUi);
    assert.equal(stored.exactCount, 1);
    assert.equal(stored.patternCount, 1);
    for (const value of [fullPack.exact, fullPack.patterns, fullPack.extraHostData]) assert.ok(!Object.values(stored).includes(value));
    const cases = [
      ['b1.custom', { name: '测试', count: 0 }, undefined, '测试: 0/0; {missing}'],
      ['b1.empty', undefined, 'fallback', ''],
      ['stage.failed', undefined, 'fallback', cn.LOCALE_ZH_CN.pluginUi['stage.failed']],
      ['stage.saved', undefined, 'fallback', cn.LOCALE_ZH_CN.pluginUi['stage.saved']],
      [englishKey, { count: 2 }, 'fallback', 'English fallback 2'],
      ['b1.unknown', { count: 3 }, 'Fallback {count}/{count}', 'Fallback 3/3'],
      ['b1.unknown', undefined, '', ''],
      ['b1.unknown', undefined, undefined, 'b1.unknown']
    ];
    for (const [key, params, fallback, expected] of cases) {
      assert.equal(appRegistry.tPlugin(' x-b1-custom ', key, params, fallback), expected, key);
      assert.equal(appRegistry.tPlugin(' x-b1-custom ', key, params, fallback), hostRegistry.tPlugin(' x-b1-custom ', key, params, fallback), key);
    }
    assert.equal(appRegistry.tPlugin(lightPack.code, 'b1.custom', { count: 5 }), hostRegistry.tPlugin(lightPack.code, 'b1.custom', { count: 5 }));
    for (const api of [appRegistry, hostRegistry]) api.registerLocalePack({ ...fullPack, pluginUi: { 'b1.custom': '覆盖 {count}' } });
    assert.equal(appRegistry.tPlugin('x-b1-custom', 'b1.custom', { count: 4 }), '覆盖 4');
    assert.equal(appRegistry.tPlugin('x-b1-custom', 'b1.custom', { count: 4 }), hostRegistry.tPlugin('x-b1-custom', 'b1.custom', { count: 4 }));
    for (const api of [appRegistry, hostRegistry]) api.clearCustomLocalePacks();
    for (const code of ['x-b1-custom', lightPack.code]) {
      assert.equal(appRegistry.getAppLocalePack(code).code, 'en');
      assert.equal(appRegistry.tPlugin(code, 'stage.saved'), hostRegistry.tPlugin(code, 'stage.saved'));
    }
  } finally {
    delete englishDictionary[englishKey];
    appRegistry.clearCustomLocalePacks();
    hostRegistry.clearCustomLocalePacks();
  }
});

test('B1：内置代码覆盖与清理遵循 builtin 标记，前缀兜底仍使用原内置包', () => {
  const original = hostRegistry.BUILTIN_LOCALE_PACKS[0];
  try {
    for (const builtin of [true, false]) {
      const override = { ...original, builtin, pluginUi: { 'stage.saved': '覆盖内置文案' } };
      for (const api of [appRegistry, hostRegistry]) api.registerLocalePack(override);
      assert.equal(appRegistry.tPlugin('zh-CN', 'stage.saved'), '覆盖内置文案');
      assert.equal(appRegistry.tPlugin('zh-Hans-CN', 'stage.saved'), original.pluginUi['stage.saved']);
      assert.equal(appRegistry.tPlugin('zh-Hans-CN', 'stage.saved'), hostRegistry.tPlugin('zh-Hans-CN', 'stage.saved'));
      for (const api of [appRegistry, hostRegistry]) api.clearCustomLocalePacks();
      assert.equal(appRegistry.tPlugin('zh-CN', 'stage.saved'), builtin ? '覆盖内置文案' : original.pluginUi['stage.saved']);
      for (const code of ['zh-CN', 'zh-TW', 'en']) assert.equal(appRegistry.tPlugin(code, 'stage.saved'), hostRegistry.tPlugin(code, 'stage.saved'));
    }
  } finally {
    appRegistry.registerLocalePack(original);
    hostRegistry.registerLocalePack(original);
  }
});

test('B1：生产参数内存打包隔离宿主词典，HTML 严格小于 990,000 B、1 MB 与 980 KiB', async (t) => {
  // 与 scripts/build.mjs 的前端构建参数、标签转义和 HTML 模板保持一致，全程不写入 dist。
  const [uiResult, cssResult] = await Promise.all([
    build({
      entryPoints: [join(ROOT, 'src/app-ui/app.ts')],
      bundle: true,
      write: false,
      metafile: true,
      platform: 'browser',
      charset: 'utf8',
      format: 'esm',
      target: 'es2022',
      minify: true,
      sourcemap: false
    }),
    transform(read('src/app-ui/styles.css'), { loader: 'css', minify: true })
  ]);
  const inputs = Object.keys(uiResult.metafile.inputs).map((path) => path.replaceAll('\\', '/'));
  for (const forbidden of ['src/i18n/locales/host-settings-zh.ts', 'src/i18n/registry.ts', 'src/i18n/locales/zh-CN.ts', 'src/i18n/locales/zh-TW.ts', 'src/i18n/locales/en.ts']) {
    assert.ok(!inputs.some((path) => path === forbidden || path.endsWith(`/${forbidden}`)), `App 不应打包 ${forbidden}`);
  }
  assert.ok(inputs.some((path) => path.endsWith('src/i18n/app-registry.ts')));
  assert.ok(inputs.some((path) => path.endsWith('src/i18n/locales/plugin-ui-table.ts')));
  const safeJs = uiResult.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');
  const safeCss = cssResult.code.replace(/<\/style>/gi, '<\\/style>');
  const html = `<!DOCTYPE html>
<html lang="zh-CN" data-prism-theme="obsidian">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light dark" />
  <title>Agy Prism Suite</title>
  <style>${safeCss}</style>
</head>
<body>
  <div id="app" class="prism-root"></div>
  <script type="module">${safeJs}</script>
</body>
</html>
`;
  const bytes = Buffer.byteLength(html, 'utf8');
  t.diagnostic(`MCP App HTML: ${bytes} bytes; minified JS: ${Buffer.byteLength(safeJs, 'utf8')} bytes; minified CSS: ${Buffer.byteLength(safeCss, 'utf8')} bytes`);
  assert.ok(bytes < 1_000_000, `HTML ${bytes} bytes exceeds the < 1_000_000 byte gate`);
  assert.ok(bytes < 980 * 1024, `HTML ${bytes} bytes exceeds the < 980 KiB budget`);
  assert.ok(bytes < 990_000, `HTML ${bytes} bytes exceeds the < 990_000 byte budget`);
});

test('插件设置页三标签布局统一：全屏铺满无窄宽留白且默认模型页对齐 ADG 卡片容器', () => {
  const css = read('src/app-ui/styles.css');
  const pageWrap = css.match(/\.ps-page-wrap\s*\{([^}]+)\}/)?.[1] || '';
  const mainRule = css.match(/\.ps-main\s*\{([^}]+)\}/)?.[1] || '';
  const mainInner = css.match(/\.ps-main-inner\s*\{([^}]+)\}/)?.[1] || '';
  assert.match(pageWrap, /max-width:\s*none/, '总览与默认模型页容器应全宽铺满，避免大屏左右留白');
  assert.match(pageWrap, /flex:\s*1 1 auto/);
  assert.match(pageWrap, /background:\s*var\(--ps-canvas\)/);
  assert.match(pageWrap, /padding:\s*16px 20px 28px/);
  assert.match(mainRule, /align-items:\s*stretch/);
  assert.match(mainRule, /background:\s*var\(--ps-canvas\)/);
  assert.match(mainRule, /padding:\s*16px 20px 28px/, '偏好设置主区边距应与前两页签保持一致');
  assert.match(mainInner, /max-width:\s*none/, '偏好设置内层容器应铺满可用宽度，取消 892px 留白截断');

  const h = appHarness();
  h.api.seed({ activeTab: 'quota' });
  h.api.render();
  assert.match(h.root.innerHTML, /class="ov-shell ps-quota-shell"/);
  assert.match(h.root.innerHTML, /class="ps-card ps-quota-default-card"/);
  assert.match(h.root.innerHTML, /id="model-lab-mount" class="ps-quota-lab-mount"/);
  assert.equal(h.root.classList.contains('is-quota-shell'), true);
  assert.equal(h.document.documentElement.classList.contains('ps-lock-viewport'), true);
  // 离开默认模型页后应解除单屏锁高，恢复其余页签正常滚动
  h.api.seed({ activeTab: 'overview' });
  h.api.render();
  assert.equal(h.root.classList.contains('is-quota-shell'), false);
  assert.equal(h.document.documentElement.classList.contains('ps-lock-viewport'), false);
  assert.match(css, /html\.ps-lock-viewport\s*\{[\s\S]*height:\s*100dvh;[\s\S]*overflow:\s*hidden;/);
  assert.match(css, /\.prism-root\.is-quota-shell\s+\.mlab-table-wrap[\s\S]*container-type:\s*size;[\s\S]*container-name:\s*mlab-stage;/);
  assert.match(css, /--mlab-avail-w:\s*calc\(100cqi[\s\S]*--mlab-avail-h:\s*calc\(100cqb/);
});

test('设置页分区列表与手动排序：按 sortOrder 渲染、边界禁用、搜索直达及上下移/拖拽/增改删全链路', async () => {
  const store = {
    version: 1,
    updatedAtMs: 1,
    folders: [
      folder('f-second', null, { name: '二号分区', sortOrder: 1 }),
      folder('f-first', null, { name: '一号分区', sortOrder: 0 }),
      folder('f-third', null, { name: '三号分区', sortOrder: 2 }),
      folder('f-sub-b', 'f-first', { name: '子B', sortOrder: 1 }),
      folder('f-sub-a', 'f-first', { name: '子A', sortOrder: 0 })
    ],
    tags: [],
    autoRules: [],
    sessions: { s1: { conversationId: 's1', folderId: 'f-sub-a', updatedAtMs: 1 } },
    orderMap: {}
  };
  const html = settingsHtml('desktop', { taxonomyStore: store, taxonomyProjectLabels: { '/work/a': '主项目A' } });
  assert.match(html, /id="settings-folders-drawer"/);
  assert.ok(html.includes('主项目A'));
  // DOM 顺序必须严格遵循手动 sortOrder：一号 -> 二号 -> 三号，子A -> 子B
  assert.ok(html.indexOf('data-folder-id="f-first"') < html.indexOf('data-folder-id="f-second"'));
  assert.ok(html.indexOf('data-folder-id="f-second"') < html.indexOf('data-folder-id="f-third"'));
  assert.ok(html.indexOf('data-folder-id="f-sub-a"') < html.indexOf('data-folder-id="f-sub-b"'));
  // 自动归类目标分区下拉同步使用友好项目名与手动顺序
  assert.ok(html.indexOf('<option value="f-first">主项目A / 一号分区</option>') < html.indexOf('<option value="f-second">主项目A / 二号分区</option>'));
  // 首项禁上移、末项禁下移，且仅专用手柄可拖拽
  assert.match(html, /class="ps-btn[^"]*folder-move-up-btn" data-folder-id="f-first"[^>]*disabled/);
  assert.match(html, /class="ps-btn[^"]*folder-move-down-btn" data-folder-id="f-third"[^>]*disabled/);
  assert.match(html, /class="ps-folder-drag-handle" draggable="true" data-folder-id="f-first"/);

  // 搜索「分区列表」可直达 settings-folders-drawer
  const hits = searchSettingsItems(overview(), '分区 排序', { esc, fmtTime: String, uiText });
  assert.ok(hits.some((item) => item.id === 'taxonomyFolders' && item.drawerId === 'settings-folders-drawer'));

  // 交互：抽屉展开懒加载、点击下移提交 reorder_folders、拖拽同级重排与跨层级拒绝
  const h = appHarness((_name, args) => ({ ok: true, store, projectLabels: { '/work/a': '主项目A' } }));
  const drawer = new Element('settings-folders-drawer'); drawer.open = true; h.mount(drawer);
  fire(drawer, 'toggle'); await until(() => h.api.state().taxonomyStore !== null);
  assert.equal(h.calls.at(-1).args.action, 'get');

  const downBtn = button('', { class: 'folder-move-down-btn', 'data-folder-id': 'f-first', 'data-project-key': '/work/a', 'data-parent-id': '' });
  h.mount(downBtn); fire(downBtn); await tick();
  assert.deepEqual(h.calls.at(-1).args, {
    action: 'reorder_folders',
    projectKey: '/work/a',
    parentId: null,
    orderedFolderIds: ['f-second', 'f-first', 'f-third']
  });
  assert.match(h.api.state().taxonomyFoldersTip, /一号分区.*第 2 位/);

  // 拖拽：把 f-third 拖到 f-first 上半区（before）
  const handle = new Element('', { class: 'ps-folder-drag-handle', draggable: 'true', 'data-folder-id': 'f-third', 'data-project-key': '/work/a', 'data-parent-id': '' });
  const targetRow = new Element('', { class: 'ps-folder-row', 'data-folder-id': 'f-first', 'data-project-key': '/work/a', 'data-parent-id': '' });
  const childRow = new Element('', { class: 'ps-folder-row', 'data-folder-id': 'f-sub-a', 'data-project-key': '/work/a', 'data-parent-id': 'f-first' });
  h.mount(handle, targetRow, childRow);
  const dt = { effectAllowed: '', dropEffect: '', setData() {} };
  fire(handle, 'dragstart', { dataTransfer: dt });
  // 跨父级 dragover 拒绝，不设 data-drop-pos
  const crossEv = fire(childRow, 'dragover', { clientY: 5, dataTransfer: dt });
  assert.equal(crossEv.defaultPrevented, false);
  assert.equal(childRow.dataset.dropPos, undefined);
  // 同级有效 dragover 放行并标记 before，drop 提交新顺序
  const overEv = fire(targetRow, 'dragover', { clientY: 5, dataTransfer: dt });
  assert.equal(overEv.defaultPrevented, true);
  assert.equal(targetRow.dataset.dropPos, 'before');
  fire(targetRow, 'drop', { clientY: 5, dataTransfer: dt });
  await tick();
  assert.deepEqual(h.calls.at(-1).args, {
    action: 'reorder_folders',
    projectKey: '/work/a',
    parentId: null,
    orderedFolderIds: ['f-third', 'f-first', 'f-second']
  });

  // 新增、重命名、删除分区
  const addBtn = button('folder-add-btn');
  h.mount(new Select('folder-create-project', { value: '/work/a' }), new Select('folder-create-parent', { value: '' }), new Input('folder-create-name', { value: '新建区' }), addBtn);
  fire(addBtn); await tick();
  assert.deepEqual(h.calls.at(-1).args, { action: 'create_folder', name: '新建区', projectKey: '/work/a', parentId: null });

  const saveRenameBtn = button('', { class: 'folder-rename-save-btn', 'data-folder-id': 'f-first' });
  h.mount(new Input('folder-rename-input', { value: '改名区', 'data-folder-id': 'f-first' }), saveRenameBtn);
  fire(saveRenameBtn); await tick();
  assert.deepEqual(h.calls.at(-1).args, { action: 'rename_folder', folderId: 'f-first', name: '改名区' });

  const delBtn = button('', { class: 'folder-delete-btn', 'data-folder-id': 'f-third' });
  h.mount(delBtn); fire(delBtn); await tick();
  assert.deepEqual(h.calls.at(-1).args, { action: 'delete_folder', folderId: 'f-third' });
});
