import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
let importId = 0;
async function importTs(path) {
  const result = await build({ entryPoints: [join(ROOT, path)], bundle: true, write: false, format: 'esm', platform: 'node', target: 'node22' });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}#${++importId}`);
}
const preview = await importTs('src/cdp-layer/quick-preview.ts');
const sidebar = await importTs('src/cdp-layer/sidebar-switcher.ts');
const { PRISM_THEME_IDS } = await importTs('src/shared/themes.ts');
const { resolveLayer2SurfacePalette } = await importTs('src/cdp-layer/prism-fx.ts');
const { escapeHtml, highlightCodeLine, renderSafeMarkdownHtml, renderJsonTreeHtml, estimatePreviewTokens, buildLineSelectionQuote, computeLineSelectionRange } = preview;
const { parseQuickSwitcherQuery, filterAndRankSessions, buildProjectFolderTree, buildSidebarProjectGroups, resolveProjectDisplayName, matchQuickSwitcherShortcut, resolveFiveStateBadge, resolveDragDropAction } = sidebar;
const { classifySessionTimeBucket, formatSessionTimeDisplay, resolveSessionStatusVisual, resolveSessionTimeColor } = sidebar;

const statusCases = [
  ['running', 'running', '运行中', false, true, false, 'ok'],
  ['waiting_input', 'waiting', '待输入', false, false, false, 'warn'],
  ['waiting_approval', 'waiting', '待批准', false, false, false, 'warn'],
  ['unread_done', 'unread', '未读', false, false, true, 'accent'],
  ['idle', 'read', '已读', true, false, false, 'muted'],
  ['error', 'error', '异常', false, false, false, 'danger'],
  ['stalled', 'error', '停滞', false, false, false, 'danger'],
];

function sessionClock(t) {
  const clock = { now: new Date(2026, 10, 28, 15).getTime(), recent: new Date(2026, 10, 28, 14, 55).getTime(),
    today: new Date(2026, 10, 28, 9, 7).getTime(), week: new Date(2026, 10, 25, 12).getTime(), older: new Date(2026, 10, 20, 12).getTime() };
  t.mock.method(Date, 'now', () => clock.now);
  return clock;
}

const folder = (id, parentId = null, extra = {}) => ({ id, parentId, projectKey: 'prism', name: id, sortOrder: 0, createdAtMs: 1, updatedAtMs: 1, ...extra });
const session = (id, extra = {}) => ({ conversationId: id, title: id, workspace: 'prism', state: 'idle', updatedAtMs: 10, ...extra });
const taxonomy = (extra = {}) => ({ version: 1, updatedAtMs: 1, folders: [], tags: [], sessions: {}, orderMap: {}, autoRules: [], ...extra });
const payload = (extra = {}) => ({ ok: true, rootDir: '/project', relPath: 'src/main.ts', fileName: 'main.ts', extension: '.ts', language: 'ts',
  mode: 'source', availableModes: ['source', 'diff'], sizeBytes: 128, mtimeMs: 10, startLine: 42, endLine: 44, totalLines: 44,
  truncated: false, redacted: false, content: 'const a = 1;\nconst b = 2;\nconst a = b;', symbols: [{ name: 'a', kind: 'const', line: 42 }], ...extra });

test('查询：全前缀、引号词组、中文、别名与大小写去重', () => {
  const query = parseQuickSwitcherQuery('@"Prism Space" @当前项目 @CURRENT #标星 #已标星 #starred #置顶 #pinned #"紧急 修复" /"研发/联调" /未分组 /ungrouped !等待 !waiting !运行中 "中文 Bug" bug BUG');
  assert.deepEqual(query.projects, ['prism space', 'current']);
  assert.deepEqual(query.tags, ['starred', 'pinned', '紧急 修复']);
  assert.deepEqual(query.folders, ['研发/联调', 'ungrouped']);
  assert.deepEqual(query.states, ['waiting', 'running']);
  assert.deepEqual(query.keywords, ['中文 bug', 'bug']);
  assert.deepEqual(parseQuickSwitcherQuery('   ').keywords, []);
  assert.deepEqual(parseQuickSwitcherQuery("@'中文 项目' #测试 #测试 !报错 !停滞 !未读 !空闲").states, ['error', 'stalled', 'unread_done', 'idle']);
  assert.deepEqual(parseQuickSwitcherQuery('"未闭合 词组').keywords, ['未闭合 词组']);
  assert.deepEqual(parseQuickSwitcherQuery('"a\\"b"').keywords, ['a"b']);
});

test('过滤：分类覆盖优先、清空原标签与分区，组合过滤兼容标签名称及标识', () => {
  const store = taxonomy({ folders: [folder('开发'), folder('联调', '开发')], tags: [{ id: 'urgent', name: '紧急', createdAtMs: 1 }],
    sessions: { a: { conversationId: 'a', folderId: '联调', tags: ['urgent'], sortOrder: 3, updatedAtMs: 30 }, b: { conversationId: 'b', folderId: null, tags: [], updatedAtMs: 20 } } });
  const items = [session('a', { title: '修复中文搜索', folderId: '开发', tags: ['old'], state: 'running', pinned: true, starred: true }),
    session('b', { folderId: '开发', tags: ['old'], state: 'waiting_input' }), session('other', { workspace: 'other', tags: ['urgent'], state: 'running' })];
  const before = JSON.stringify([items, store]);
  const result = filterAndRankSessions(items, store, '@当前项目 #紧急 #标星 #置顶 /开发/联调 !运行中 中文', 'prism');
  assert.equal(result.length, 1); assert.equal(result[0].conversationId, 'a');
  assert.equal(result[0].folderPath, '开发/联调'); assert.equal(result[0].updatedAtMs, 10);
  assert.deepEqual(result[0].tags, ['urgent']); assert.equal(result[0].sortOrder, 3);
  assert.deepEqual(filterAndRankSessions(items, store, '/未分组 !waiting', 'prism').map((item) => item.conversationId), ['b']);
  assert.equal(filterAndRankSessions(items, store, '#old').length, 0);
  assert.equal(filterAndRankSessions(items, store, '@current').length, 0);
  assert.equal(filterAndRankSessions(items, store, parseQuickSwitcherQuery('@other #urgent')).length, 1);
  assert.equal(JSON.stringify([items, store]), before);
});

for (const [alias, states] of Object.entries({ 运行中: ['running'], 等待: ['waiting_approval', 'waiting_input'], 报错: ['error'], 停滞: ['stalled'], 未读: ['unread_done'], 空闲: ['idle'], unread: ['unread_done'] })) {
  test(`过滤：状态别名 ${alias}`, () => {
    const items = ['running', 'waiting_approval', 'waiting_input', 'error', 'stalled', 'unread_done', 'idle'].map((state) => session(state, { state }));
    assert.deepEqual(new Set(filterAndRankSessions(items, null, `!${alias}`).map((item) => item.state)), new Set(states));
  });
}

test('排序：状态优先，随后标题匹配、置顶、标星、当前项目与更新时间', () => {
  const items = [session('summary', { preview: 'bug', pinned: true }), session('partial', { title: 'a bug', pinned: true }),
    session('exact', { title: 'bug' }), session('error', { preview: 'bug', state: 'error' })];
  assert.deepEqual(filterAndRankSessions(items, null, 'bug').map((item) => item.conversationId), ['error', 'exact', 'partial', 'summary']);
  const ranked = [session('old', { workspace: 'x', updatedAtMs: 1 }), session('recent', { workspace: 'x', updatedAtMs: 20 }),
    session('current'), session('star', { workspace: 'x', starred: true }), session('pin', { workspace: 'x', pinned: true }),
    session('running', { state: 'running' }), session('unread', { state: 'unread_done' })];
  assert.deepEqual(filterAndRankSessions(ranked, null, '', 'prism').map((item) => item.conversationId), ['running', 'unread', 'pin', 'star', 'current', 'recent', 'old']);
});

test('目录树：多级目录、计数、槽位手工排序、目录 sortOrder 与未分组', () => {
  const folders = [folder('z', null, { sortOrder: 2 }), folder('root', null, { sortOrder: 1 }), folder('sub', 'root'), folder('leaf', 'sub')];
  const items = [session('a', { folderId: 'leaf', sortOrder: 0 }), session('b', { folderId: 'leaf', sortOrder: 1 }),
    session('c', { folderId: 'leaf', sortOrder: -1, updatedAtMs: 20 }), session('orphan', { folderId: 'missing' }), session('plain'), session('foreign', { workspace: 'x', folderId: 'leaf' })];
  const result = buildProjectFolderTree(folders, items, { projectKey: 'prism', taxonomy: taxonomy({ orderMap: { leaf: ['b', 'a'], ungrouped: ['plain', 'orphan'] } }) });
  assert.deepEqual(result.roots.map((node) => node.id), ['root', 'z']);
  assert.deepEqual(result.roots[0].children[0].children[0].sessions.map((item) => item.conversationId), ['c', 'b', 'a']);
  assert.equal(result.roots[0].totalSessionCount, 3); assert.equal(result.totalSessionCount, 5);
  assert.deepEqual(result.ungrouped.map((item) => item.conversationId), ['plain', 'orphan']);
  assert.equal(result.roots[1].totalSessionCount, 0);
});

test('目录树：环内节点全部降级为根，保留后代，跨项目父节点与未知分区不串组', () => {
  const folders = [folder('a', 'b'), folder('b', 'c'), folder('c', 'a'), folder('child', 'a'), folder('self', 'self'), folder('missing', 'absent'), folder('foreign', 'child', { projectKey: 'x' })];
  const items = [session('leaf', { folderId: 'child' }), session('x', { folderId: 'foreign' })];
  const result = buildProjectFolderTree(folders, items);
  assert.deepEqual(new Set(result.cycleFolderIds), new Set(['a', 'b', 'c', 'self']));
  assert.equal(result.roots.find((node) => node.id === 'a').totalSessionCount, 1);
  assert.equal(result.roots.find((node) => node.id === 'a').children[0].id, 'child');
  assert.equal(result.roots.find((node) => node.id === 'foreign').parentId, null);
  assert.deepEqual(result.ungrouped.map((item) => item.conversationId), ['x']);
});

test('目录树：超长链采用迭代遍历，无递归栈依赖', () => {
  const folders = Array.from({ length: 1800 }, (_, index) => folder(`f${index}`, index ? `f${index - 1}` : null));
  const result = buildProjectFolderTree(folders, [session('deep', { folderId: 'f1799' })]);
  let node = result.roots[0]; let depth = 1;
  while (node.children.length) { node = node.children[0]; depth++; }
  assert.equal(depth, 1800); assert.equal(result.roots[0].totalSessionCount, 1); assert.equal(node.sessions[0].conversationId, 'deep');
});

for (const isMac of [true, false]) {
  for (const shortcut of ['mod+shift+k', 'mod+k', 'alt+space']) {
    test(`快捷键：${isMac ? 'macOS' : 'Win/Linux'} ${shortcut} 与全部 IME 保护`, () => {
      const event = shortcut === 'alt+space' ? { key: ' ', altKey: true } : { key: 'K', [isMac ? 'metaKey' : 'ctrlKey']: true, shiftKey: shortcut.includes('shift') };
      assert.equal(matchQuickSwitcherShortcut(event, shortcut, isMac), true);
      for (const block of [{ isComposing: true }, { keyCode: 229 }, { key: 'Process' }, { repeat: true }]) assert.equal(matchQuickSwitcherShortcut({ ...event, ...block }, shortcut, isMac), false);
      assert.equal(matchQuickSwitcherShortcut({ ...event, [isMac ? 'ctrlKey' : 'metaKey']: true }, shortcut, isMac), false);
      assert.equal(matchQuickSwitcherShortcut({ ...event, shiftKey: !event.shiftKey }, shortcut, isMac), false);
    });
  }
}

test('五态微标：保留七种原始语义，等待与故障归为同色组，无强制动画', () => {
  const badges = ['running', 'waiting_approval', 'waiting_input', 'stalled', 'error', 'unread_done', 'idle'].map(resolveFiveStateBadge);
  assert.equal(new Set(badges.map((badge) => badge.color)).size, 5);
  assert.equal(badges[1].color, badges[2].color); assert.equal(badges[3].color, badges[4].color);
  assert.equal(badges[0].pulse, true); assert.equal(resolveFiveStateBadge().state, 'idle');
  for (const badge of badges) assert.ok(badge.label);
});

for (const [language, code, token] of [
  ['ts', 'export const count: Number = 42;', 'keyword'], ['tsx', 'const el = <div>hello</div>', 'keyword'], ['js', 'function foo() { return 1; }', 'function'], ['jsx', 'render(<View />)', 'function'],
  ['java', '@Override public String run() { return "ok"; }', 'type'], ['go', 'func main() { return 1 }', 'keyword'], ['rust', 'fn main() { let n = 2; }', 'keyword'],
  ['c', 'int main() { return 3; }', 'number'], ['cpp', 'class Demo {}; // note', 'comment'], ['py', 'def run(): # 说明', 'comment'], ['json', '{"key": 12}', 'key'],
  ['css', '.panel { color: #ffffff; width: 12px; }', 'number'], ['html', '<div title="x">hi</div>', 'type'], ['xml', '<node />', 'type'],
  ['sh', 'echo "hello" # 注释', 'string'], ['bash', '# 注释', 'comment'], ['sql', 'SELECT id FROM users -- 注释', 'keyword'], ['yaml', 'name: "空间" # 注释', 'key'],
  ['md', '`code`', 'string'], ['diff', '+added', 'add'], ['diff', '-removed', 'del'], ['diff', '@@ -1 +2 @@', 'meta'],
]) {
  test(`着色：${language} ${token}，原文不会变成可执行标签`, () => {
    assert.ok(highlightCodeLine(code, language).includes(`class="tok-${token}"`));
    const dangerous = '</span><script>alert(1)</script><img src=x onerror=alert(1)>';
    const html = highlightCodeLine(dangerous, language);
    assert.doesNotMatch(html, /<(?:script|img)\b/i);
    assert.match(html, /&lt;/);
    assert.ok(!/<\w+[^>]+\son(?:click|error)=/i.test(html));
  });
}

test('Markdown：标题、嵌套与任务列表、围栏、行内样式、引用、分割线和 GFM 表格', () => {
  const html = renderSafeMarkdownHtml('# 标题\n\n## 次级\n\n- 外层\n  - 内层\n- [x] 已完成\n- [ ] 待办\n\n1. 顺序\n2. 第二\n\n> 引用\n> **粗体** *斜体* ~~删除~~ `内联`\n\n---\n\n```ts\nconst n = 42;\n```\n\n| 名称 | 值 |\n| :--- | ---: |\n| **中文** | 12 |');
  for (const tag of ['h1', 'h2', 'ul', 'ol', 'li', 'blockquote', 'strong', 'em', 'del', 'code', 'pre', 'hr', 'table', 'thead', 'tbody', 'th', 'td']) assert.ok(html.includes(`<${tag}`), tag);
  assert.match(html, /type="checkbox" disabled checked/); assert.match(html, /tok-keyword/);
  assert.match(html, /<li>外层<ul><li>内层<\/li><\/ul><\/li>/);
  for (let level = 1; level <= 6; level++) assert.match(renderSafeMarkdownHtml('#'.repeat(level) + ' h'), new RegExp(`<h${level}>h</h${level}>`));
});

for (const url of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'java script:alert(1)', 'java\tscript:alert(1)', 'java\nscript:alert(1)', 'vbscript:evil', 'data:text/html,<svg/onload=evil>',
  'javascript&#58;alert(1)', '&#106;avascript:alert(1)', 'java&#x09;script:alert(1)', 'javascript&colon;alert(1)', '%6a%61vascript:alert(1)', 'javascript%3aalert(1)', '//evil.test', '\\evil.test', '&amp;#106;avascript:alert(1)']) {
  test(`Markdown：拒绝协议及编码绕过 ${JSON.stringify(url)}`, () => {
    const html = renderSafeMarkdownHtml(`[测试](${url})`);
    assert.doesNotMatch(html, /<a\b/i);
    assert.doesNotMatch(html, /<(script|svg|iframe|object)\b/i);
  });
}

test('Markdown：只生成安全链接，原始 HTML 和事件属性均为文本', () => {
  for (const url of ['https://example.test/a', 'http://example.test', 'mailto:a@example.test', '#标题', './a.md', '../a.md', '/docs/a', 'docs/a.md']) {
    assert.ok(renderSafeMarkdownHtml(`[链接](${url})`).includes(`href="${url}"`));
  }
  const attacks = '<script>alert(1)</script> <iframe src="x"></iframe> <svg onload="bad"></svg> <object data="x"></object> <img src=x onerror="bad"> <b onclick="bad">点</b>';
  const html = renderSafeMarkdownHtml(attacks + '\n\n```html\n' + attacks + '\n```');
  assert.doesNotMatch(html, /<(script|iframe|svg|object|img|b)\b/i);
  assert.doesNotMatch(html, /<[a-z][^>]*\son\w+\s*=/i);
  assert.match(html, /&lt;script&gt;/);
  assert.equal(escapeHtml('&<>"\''), '&amp;&lt;&gt;&quot;&#39;');
});

test('JSON：折叠树、数组、空对象、原文转义、非法输入和深度防御', () => {
  const value = { '<img onerror=evil>': ['<script>bad</script>', 12, true, null, {}] };
  const tree = renderJsonTreeHtml(JSON.stringify(value));
  assert.equal(tree.ok, true); assert.match(tree.html, /<details open><summary>/); assert.match(tree.html, /&lt;img/);
  assert.doesNotMatch(tree.html, /<(img|script)\b/); assert.deepEqual(JSON.parse(tree.formatted), value);
  assert.equal(renderJsonTreeHtml('null').ok, true); assert.equal(renderJsonTreeHtml('{invalid').ok, false);
  assert.equal(renderJsonTreeHtml('['.repeat(1000) + '0' + ']'.repeat(1000)).ok, false);
  assert.equal(renderJsonTreeHtml(JSON.stringify(Array(20_001).fill(0))).ok, false);
});

test('行选区：单行、正反向 Shift、锚点、越界与非有限值', () => {
  assert.deepEqual(computeLineSelectionRange(null, 42, false, 1, 100), { anchorLine: 42, startLine: 42, endLine: 42 });
  assert.deepEqual(computeLineSelectionRange(42, 78, true, 1, 100), { anchorLine: 42, startLine: 42, endLine: 78 });
  assert.deepEqual(computeLineSelectionRange(78, 42, true, 1, 100), { anchorLine: 78, startLine: 42, endLine: 78 });
  assert.deepEqual(computeLineSelectionRange(78, 42, false, 1, 100), { anchorLine: 42, startLine: 42, endLine: 42 });
  assert.deepEqual(computeLineSelectionRange(-100, 200, true, 42, 44), { anchorLine: 42, startLine: 42, endLine: 44 });
  assert.deepEqual(computeLineSelectionRange(null, NaN, true, 42, 44), { anchorLine: 42, startLine: 42, endLine: 42 });
});

test('行引用：来源、正反向选区、baseLine 偏移、clamp 与中英文 Token', () => {
  const lines = ['第一行', 'const b = 1;', '末行'];
  const forward = buildLineSelectionQuote('src/demo.ts', lines, 42, 44, { baseLine: 42, nowMs: 123 });
  const reverse = buildLineSelectionQuote('src/demo.ts', lines, 99, -10, { baseLine: 42, nowMs: 123 });
  assert.deepEqual(reverse, forward); assert.equal(forward.kind, 'file_lines'); assert.equal(forward.label, 'demo.ts#L42-L44');
  assert.equal(forward.sourcePath, 'src/demo.ts'); assert.equal(forward.createdAtMs, 123);
  assert.equal(forward.content, '来源：src/demo.ts#L42-L44\n' + lines.join('\n'));
  assert.equal(forward.estTokens, estimatePreviewTokens(forward.content));
  assert.equal(buildLineSelectionQuote('C:\\src\\demo.ts', lines, 2, 2).label, 'demo.ts#L2');
  assert.equal(buildLineSelectionQuote('empty', [], 4, -1).startLine, 1);
  assert.equal(estimatePreviewTokens(''), 1); assert.equal(estimatePreviewTokens('abcd'), 1);
  assert.equal(estimatePreviewTokens('中文abcd'), 3); assert.ok(estimatePreviewTokens('中文') > estimatePreviewTokens('ab'));
});

test('拖拽：单选、多选、去重、任意分区、清空分类与添加标签', () => {
  const drag = { kind: 'sessions', conversationIds: ['a', 'b', 'a'], sourceFolderId: 'old', projectKey: 'prism' };
  const original = JSON.stringify(drag);
  assert.deepEqual(resolveDragDropAction(drag, { kind: 'folder', folderId: 'deep', projectKey: 'prism' }), { type: 'move_sessions', conversationIds: ['a', 'b'], folderId: 'deep', projectKey: 'prism' });
  assert.equal(resolveDragDropAction(drag, { kind: 'folder', folderId: null }).folderId, null);
  assert.deepEqual(resolveDragDropAction({ kind: 'sessions', conversationIds: ['a'] }, { kind: 'tag', tagId: 'urgent' }), { type: 'add_tag', conversationIds: ['a'], tagId: 'urgent' });
  assert.equal(resolveDragDropAction(drag, { kind: 'folder', projectKey: 'other' }), null);
  assert.equal(resolveDragDropAction({ ...drag, projectKey: undefined, projectKeys: ['prism', 'other'] }, { kind: 'folder', projectKey: 'prism' }), null);
  assert.equal(resolveDragDropAction({ kind: 'sessions', conversationIds: [] }, { kind: 'folder' }), null);
  assert.equal(JSON.stringify(drag), original);
});

test('拖拽：同分区前后排序保留多选相对顺序，拒绝跨组和无效目标', () => {
  const drag = { kind: 'sessions', conversationIds: ['c', 'b'], sourceFolderId: 'f' };
  const target = { kind: 'reorder', folderId: 'f', conversationId: 'd', position: 'after' };
  const options = { currentOrderedIds: ['a', 'b', 'c', 'd'] };
  assert.deepEqual(resolveDragDropAction(drag, target, options).orderedIds, ['a', 'd', 'b', 'c']);
  assert.deepEqual(resolveDragDropAction(drag, { ...target, conversationId: 'a', position: 'before' }, options).orderedIds, ['b', 'c', 'a', 'd']);
  for (const invalid of [{ ...target, folderId: 'other' }, { ...target, conversationId: 'b' }, { ...target, conversationId: 'absent' }]) assert.equal(resolveDragDropAction(drag, invalid, options), null);
  assert.equal(resolveDragDropAction(drag, { ...target, position: 'before' }, options), null);
  assert.equal(resolveDragDropAction({ ...drag, sourceFolderIds: ['f', null] }, target, options), null);
  assert.deepEqual(options.currentOrderedIds, ['a', 'b', 'c', 'd']);
});

test('拖拽：底部三格的动作和文件路径芯片，不携带文件正文', () => {
  for (const action of ['quote_summary', 'pin_or_archive', 'export_md']) {
    const result = resolveDragDropAction({ kind: 'sessions', conversationIds: ['a', 'b'], allPinned: true }, { kind: 'dock', action });
    assert.equal(result.type, action); assert.deepEqual(result.conversationIds, ['a', 'b']);
    if (action === 'pin_or_archive') assert.equal(result.archive, true);
  }
  const result = resolveDragDropAction({ kind: 'file', relPath: '.\\src\\中文.ts' }, { kind: 'input' }, { nowMs: 123 });
  assert.equal(result.type, 'add_quote_chip'); assert.equal(result.chip.kind, 'file_path');
  assert.equal(result.chip.content, '@src/中文.ts'); assert.equal(result.chip.label, '@src/中文.ts'); assert.equal(result.chip.createdAtMs, 123);
  for (const path of ['../secret', '/absolute', 'C:\\absolute', 'a/../../b', 'a\nb', 'a//b', '']) assert.equal(resolveDragDropAction({ kind: 'file', relPath: path }, { kind: 'input' }), null);
  assert.equal(resolveDragDropAction({ kind: 'file', relPath: 'a' }, { kind: 'dock', action: 'export_md' }), null);
});

test('主题：二十四主题 × 深浅 × 五档强调色完整对齐语义色板，底色实心且覆盖拒绝注入', () => {
  assert.equal(PRISM_THEME_IDS.length, 24);
  const accents = [undefined, 'prism', 'iris', 'amber', 'cobalt', 'model'];
  const solids = ['sidebarBg', 'panelBg', 'cardBg', 'surfaceRaised', 'surfaceSelected', 'surfaceWell', 'text', 'muted', 'accent', 'accentFg', 'ok', 'warn', 'danger'];
  for (const mode of PRISM_THEME_IDS) for (const dark of [true, false]) for (const accent of accents) {
    const expected = resolveLayer2SurfacePalette(mode, dark, accent);
    const theme = preview.resolveSpaceTheme(mode, dark, undefined, accent);
    assert.deepEqual(theme, { ...expected, cardBg: expected.surfaceRaised }, `${mode}/${dark}/${accent}`);
    for (const key of solids) assert.match(theme[key], /^#(?:[\da-f]{3}|[\da-f]{6})$/i, `${mode}:${key}`);
  }
  const aurora = preview.resolveSpaceTheme('aurora', false);
  assert.equal(aurora.sidebarBg, '#0c1224'); assert.equal(aurora.panelBg, '#111930'); assert.equal(aurora.isDark, true);
  const base = preview.resolveSpaceTheme('crystal', false);
  for (const invalid of ['transparent', '#1234', '#12345600', '#123456ff', 'red', 'rgba(1,2,3,.5)', '#123;display:none', '</style><script>bad</script>', '#fff\n', null, 123]) {
    const overrides = Object.fromEntries(['panelBg', 'cardBg', 'border', 'text', 'muted', 'accent'].map((key) => [key, invalid]));
    assert.deepEqual(preview.resolveSpaceTheme('crystal', false, overrides), base);
  }
  const injected = { sidebarBg: '</style>', shadow: 'url(x)', isDark: true, panelBg: '#123456', cardBg: '#aBc', accent: '#ABCDEF' };
  assert.deepEqual(preview.resolveSpaceTheme('crystal', false, injected), { ...base, panelBg: '#123456', cardBg: '#aBc', surfaceRaised: '#aBc', accent: '#ABCDEF' });
  for (const mode of ['unknown', 'toString', '__proto__']) for (const dark of [true, false]) {
    const pal = resolveLayer2SurfacePalette(mode, dark);
    assert.deepEqual(preview.resolveSpaceTheme(mode, dark), { ...pal, cardBg: pal.surfaceRaised });
  }
});

test('架构与合规：零外部运行时依赖、Shadow 隔离、无宿主危险样式、清理与减弱动画', () => {
  const paths = ['src/cdp-layer/quick-preview.ts', 'src/cdp-layer/sidebar-switcher.ts'];
  const blocked = [['app', 'asar'].join('.'), ['cloudcode', 'pa'].join('-'), ['state', 'vscdb'].join('.'), ['SendUser', 'CascadeMessage'].join(''), ['code', 'sign'].join(''), ['GPL', '3.0'].join('-')];
  for (const path of paths) {
    const source = readFileSync(join(ROOT, path), 'utf8');
    for (const word of blocked) assert.equal(source.includes(word), false, `${path}: ${word}`);
    assert.doesNotMatch(source, /(?:parentElement|parentNode|row|document\.body)\.style\s*[.=]/);
    assert.doesNotMatch(source, /backdrop-filter|setInterval\s*\(|requestAnimationFrame\s*\(/);
    assert.doesNotMatch(source, /#0b0d12|#252a36|<meter\b|\.quote-action/);
    assert.match(source, /attachShadow\(\{ mode: 'open' \}\)/); assert.match(source, /position:fixed/);
    assert.match(source, /prefers-reduced-motion/); assert.match(source, /motion === 'off'/);
    assert.match(source, /120ms cubic-bezier\(0\.2, 0, 0, 1\)/);
    assert.match(source, /dispose\(\): void/); assert.match(source, /destroy\(\): void \{ this\.dispose\(\); \}/);
    assert.match(source, /removeEventListener/); assert.match(source, /clearTimeout/);
    assert.match(source, /isComposing.*keyCode === 229.*key === 'Process'/);
    for (const match of source.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) { assert.ok(match[1].startsWith('.')); assert.ok(match[1].endsWith('.js')); }
    for (const match of source.matchAll(/export (?:class|interface) \w+/g)) assert.match(source.slice(Math.max(0, match.index - 140), match.index), /\/\*\*[^]*@author wangrong[^]*\*\//);
  }
  const sidebarSource = readFileSync(join(ROOT, paths[1]), 'utf8');
  assert.match(sidebarSource, /observer\?\.disconnect\(\)/); assert.doesNotMatch(sidebarSource, /HOVER_CARD_HOST_ID|HoverIntentController/);
  assert.match(sidebarSource, /entry\.badge\.remove\(\)/); assert.match(sidebarSource, /onOpenUngroupedContextMenu/); assert.match(sidebarSource, /onNewSession/);
});

// 仅模拟本模块依赖的 DOM 能力；业务事件通过真实注册的处理器驱动，不替换控制器方法。
function domHarness(t) {
  const names = ['document', 'window', 'navigator', 'Node', 'Element', 'HTMLElement', 'MutationObserver', 'ResizeObserver', 'setTimeout', 'clearTimeout'];
  const originals = new Map(names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const targets = [];
  const observers = [];
  const resizeObservers = [];
  const storage = new Map();
  const timers = new Map();
  const cleanup = [];
  let timerId = 0;
  let now = 0;
  let doc;
  class Target {
    listeners = new Map();
    constructor() { targets.push(this); }
    addEventListener(type, fn, options = false) {
      const set = this.listeners.get(type) ?? new Map(); set.set(fn, typeof options === 'boolean' ? { capture: options } : { ...options }); this.listeners.set(type, set);
    }
    removeEventListener(type, fn, options = false) {
      const capture = typeof options === 'boolean' ? options : !!options.capture;
      if (!!this.listeners.get(type)?.get(fn)?.capture === capture) this.listeners.get(type)?.delete(fn);
    }
    dispatchEvent(event) { for (const fn of [...(this.listeners.get(event.type)?.keys() ?? [])]) fn.call(this, event); return !event.defaultPrevented; }
  }
  class Node extends Target {
    nodeType = 0; parentNode = null; childNodes = [];
    get parentElement() { return this.parentNode instanceof Element ? this.parentNode : null; }
    get nextSibling() { return this.parentNode?.childNodes[this.parentNode.childNodes.indexOf(this) + 1] ?? null; }
    get children() { return this.childNodes.filter((node) => node instanceof Element); }
    get isConnected() { return this === doc?.body || !!this.parentNode?.isConnected || !!this.host?.isConnected; }
    get textContent() { return this.childNodes.map((child) => child.textContent).join(''); }
    set textContent(value) { for (const child of this.childNodes) child.parentNode = null; this.childNodes = []; if (value) this.appendChild(new Text(String(value))); }
    appendChild(node) {
      if (node.nodeType === 11 && !node.host) { for (const child of [...node.childNodes]) this.appendChild(child); return node; }
      node.remove(); this.childNodes.push(node); node.parentNode = this; return node;
    }
    prepend(node) { this.appendChild(node); this.childNodes.splice(this.childNodes.indexOf(node), 1); this.childNodes.unshift(node); }
    insertBefore(node, reference) {
      if (!reference) return this.appendChild(node);
      assert.equal(reference.parentNode, this); node.remove();
      this.childNodes.splice(this.childNodes.indexOf(reference), 0, node); node.parentNode = this; return node;
    }
    remove() { if (this.parentNode) this.parentNode.childNodes.splice(this.parentNode.childNodes.indexOf(this), 1); this.parentNode = null; }
    replaceWith(node) {
      if (!this.parentNode) return;
      const parent = this.parentNode; const index = parent.childNodes.indexOf(this);
      const next = node.nodeType === 11 ? [...node.childNodes] : [node];
      for (const child of next) { child.remove(); child.parentNode = parent; }
      parent.childNodes.splice(index, 1, ...next); this.parentNode = null;
    }
    contains(node) { for (let item = node; item; item = item.parentNode) if (item === this) return true; return false; }
    normalize() {
      for (const child of [...this.childNodes]) child.normalize();
      for (let index = this.childNodes.length - 1; index > 0; index--) {
        const child = this.childNodes[index]; const previous = this.childNodes[index - 1];
        if (child instanceof Text && previous instanceof Text) { previous.data += child.data; child.remove(); }
      }
    }
    querySelectorAll(selector) {
      const results = [];
      const visit = (node) => { for (const child of node.children) { if (child.matches(selector)) results.push(child); visit(child); } };
      visit(this); return results;
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  }
  class Text extends Node {
    nodeType = 3;
    constructor(data) { super(); this.data = data; }
    get textContent() { return this.data; }
    set textContent(data) { this.data = data; }
  }
  const decode = (value) => value.replace(/&(amp|lt|gt|quot|#39);/g, (_, entity) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[entity]);
  class Element extends Node {
    nodeType = 1; attrs = new Map(); style = Object.defineProperty({}, 'setProperty', { value(name, value) { this[name] = String(value); }, enumerable: false, configurable: true }); shadowRoot = null; value = ''; inert = false; scrollTop = 0;
    constructor(tag) {
      super(); this.tagName = tag.toUpperCase();
      const key = (name) => 'data-' + name.replace(/[A-Z]/g, (char) => '-' + char.toLowerCase());
      this.dataset = new Proxy({}, { get: (_, name) => this.getAttribute(key(name)) ?? undefined, set: (_, name, value) => { this.setAttribute(key(name), String(value)); return true; }, has: (_, name) => this.hasAttribute(key(name)) });
      this.classList = { contains: (value) => this.className.split(/\s+/).includes(value), add: (...values) => { this.className = [...new Set([...this.className.split(/\s+/).filter(Boolean), ...values])].join(' '); },
        remove: (...values) => { this.className = this.className.split(/\s+/).filter((value) => !values.includes(value)).join(' '); },
        toggle: (value, force) => { const next = force ?? !this.classList.contains(value); next ? this.classList.add(value) : this.classList.remove(value); return next; } };
    }
    get id() { return this.getAttribute('id') ?? ''; } set id(value) { this.setAttribute('id', value); }
    get className() { return this.getAttribute('class') ?? ''; } set className(value) { this.setAttribute('class', value); }
    get open() { return this.hasAttribute('open'); } set open(value) { value ? this.setAttribute('open', '') : this.removeAttribute('open'); }
    get hidden() { return this.hasAttribute('hidden'); } set hidden(value) { value ? this.setAttribute('hidden', '') : this.removeAttribute('hidden'); }
    get disabled() { return this.hasAttribute('disabled'); }
    setAttribute(name, value) { this.attrs.set(name, String(value)); if (name === 'value') this.value = String(value); }
    getAttribute(name) { return this.attrs.get(name) ?? null; }
    hasAttribute(name) { return this.attrs.has(name); }
    removeAttribute(name) { this.attrs.delete(name); }
    matches(selector) {
      return selector.split(',').some((part) => {
        const text = part.trim();
        const tag = text.match(/^[\w-]+/); if (tag && this.tagName !== tag[0].toUpperCase()) return false;
        for (const match of text.replace(/\[[^\]]*\]/g, '').matchAll(/([.#])([\w-]+)/g)) if (match[1] === '.' ? !this.classList.contains(match[2]) : this.id !== match[2]) return false;
        for (const match of text.matchAll(/\[([\w-]+)(?:(\*=|\^=|=)["']?([^"'\]]*)["']?)?\]/g)) {
          const value = this.getAttribute(match[1]); if (value === null) return false;
          if (match[2] === '=' && value !== match[3]) return false;
          if (match[2] === '*=' && !value.includes(match[3])) return false;
          if (match[2] === '^=' && !value.startsWith(match[3])) return false;
        }
        return true;
      });
    }
    closest(selector) { for (let node = this; node; node = node.parentElement) if (node.matches(selector)) return node; return null; }
    attachShadow() { const root = new Root(); root.host = this; this.shadowRoot = root; return root; }
    focus() { let top = this; while (top.parentNode) top = top.parentNode; if (top.host) { top.activeElement = this; doc.activeElement = top.host; } else doc.activeElement = this; }
    select() { this.selectionStart = 0; this.selectionEnd = this.value.length; }
    scrollIntoView(options) { this.scrolled = options; }
    getBoundingClientRect() { return this.rect ?? { left: 20, right: 240, top: 100, bottom: 130, width: 220, height: 30 }; }
    get innerHTML() { return this.childNodes.map(serialize).join(''); }
    set innerHTML(html) { parseInto(this, html); }
  }
  class Root extends Node {
    nodeType = 11; activeElement = null;
    get innerHTML() { return this.childNodes.map(serialize).join(''); }
    set innerHTML(html) { parseInto(this, html); }
  }
  function serialize(node) {
    if (node instanceof Text) return escapeHtml(node.data);
    return `<${node.tagName.toLowerCase()}${[...node.attrs].map(([name, value]) => ` ${name}="${escapeHtml(value)}"`).join('')}>${node.innerHTML}</${node.tagName.toLowerCase()}>`;
  }
  function parseInto(root, html) {
    root.textContent = '';
    const stack = [root];
    for (const part of html.match(/<[^>]*>|[^<]+/g) ?? []) {
      if (part.startsWith('</')) { if (stack.length > 1) stack.pop(); }
      else if (part.startsWith('<')) {
        const tag = part.match(/^<([\w-]+)/)?.[1]; if (!tag) continue;
        const element = new Element(tag);
        for (const match of part.slice(tag.length + 1).matchAll(/([\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) element.setAttribute(match[1], decode(match[2] ?? match[3] ?? match[4] ?? ''));
        stack.at(-1).appendChild(element);
        if (!['input', 'img', 'hr', 'br', 'meta', 'link'].includes(tag) && !part.endsWith('/>')) stack.push(element);
      } else stack.at(-1).appendChild(new Text(decode(part)));
    }
  }
  doc = new Target(); doc.body = new Element('body'); doc.documentElement = new Element('html'); doc.documentElement.appendChild(doc.body); doc.activeElement = null;
  doc.createElement = (tag) => new Element(tag); doc.createTextNode = (value) => new Text(value); doc.createDocumentFragment = () => new Root();
  doc.querySelectorAll = (selector) => doc.body.querySelectorAll(selector); doc.querySelector = (selector) => doc.body.querySelector(selector);
  doc.createTreeWalker = (root) => {
    const nodes = [];
    const visit = (node) => { for (const child of node.childNodes) child instanceof Text ? nodes.push(child) : visit(child); };
    visit(root); let index = -1;
    return { currentNode: null, nextNode() { this.currentNode = nodes[++index] ?? null; return this.currentNode; } };
  };
  const win = new Target(); win.innerWidth = 1200; win.innerHeight = 900; win.matchMedia = () => ({ matches: false });
  win.localStorage = { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)) };
  class Observer {
    active = false;
    constructor(callback) { this.callback = callback; observers.push(this); }
    observe(target, options) { this.active = true; this.target = target; this.options = options; }
    disconnect() { this.active = false; }
  }
  class ResizeObserver {
    active = false; targets = new Set();
    constructor(callback) { this.callback = callback; resizeObservers.push(this); }
    observe(target) { this.active = true; this.targets.add(target); }
    disconnect() { this.active = false; this.targets.clear(); }
  }
  const globals = { document: doc, window: win, navigator: { platform: 'MacIntel' }, Node, Element, HTMLElement: Element, MutationObserver: Observer, ResizeObserver,
    setTimeout: (callback, delay) => { const id = ++timerId; timers.set(id, { callback, at: now + delay }); return id; }, clearTimeout: (id) => timers.delete(id) };
  for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  t.after(() => { try { for (const dispose of cleanup) dispose(); } finally { for (const [name, descriptor] of originals) descriptor ? Object.defineProperty(globalThis, name, descriptor) : delete globalThis[name]; } });
  const tick = (milliseconds) => {
    const end = now + milliseconds;
    while (true) {
      const next = [...timers].filter(([, item]) => item.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      now = next[1].at; timers.delete(next[0]); next[1].callback();
    }
    now = end;
  };
  const emit = (listenerTarget, type, properties = {}) => {
    const event = new Event(type, { cancelable: true });
    const target = properties.target ?? listenerTarget;
    const path = properties.path ?? [target, listenerTarget];
    for (const [name, value] of Object.entries({ key: '', keyCode: 0, button: 0, ...properties, target, composedPath: () => path })) Object.defineProperty(event, name, { value, configurable: true });
    listenerTarget.dispatchEvent(event); return event;
  };
  return { doc, win, timers, observers, resizeObservers, storage, tick, emit, cleanup, root: (id) => doc.querySelector(`#${id}`)?.shadowRoot,
    listenerCount: () => targets.reduce((count, target) => count + [...target.listeners.values()].reduce((sum, set) => sum + set.size, 0), 0) };
}

const flush = () => new Promise(setImmediate);
const request = (body) => ({ rootDir: body.rootDir, relPath: body.relPath, payload: body });

test('QuickLook：同文件异步逆序、跨 Tab、编号回执、关闭与卸载后拒绝迟到结果', async (t) => {
  const h = domHarness(t); const pending = [];
  const controller = new preview.QuickLookPreviewController({ onRequestPreview: (req) => new Promise((resolve) => pending.push({ req, resolve })) });
  h.cleanup.push(() => controller.dispose());
  const req = { rootDir: '/project', relPath: 'src/main.ts' };
  controller.openFile(req); controller.openFile(req);
  assert.equal(pending.length, 2); assert.notEqual(pending[0].req.requestId, pending[1].req.requestId);
  pending[1].resolve(payload({ content: 'new response' })); await flush();
  pending[0].resolve(payload({ content: 'old response' })); await flush();
  let root = h.root(preview.QUICK_PREVIEW_HOST_ID);
  assert.match(root.querySelector('.content').textContent, /new response/);
  controller.renderPayload({ ...payload({ content: 'obsolete push' }), requestId: pending[0].req.requestId });
  assert.doesNotMatch(root.querySelector('.content').textContent, /obsolete/);
  controller.openFile({ rootDir: '/project', relPath: 'other.ts' });
  controller.openFile(request(payload({ relPath: 'active.ts', content: 'keep active' })));
  const activeContent = root.querySelector('.content').innerHTML;
  pending[2].resolve(payload({ relPath: 'other.ts', content: 'background' })); await flush();
  assert.equal(root.querySelector('.content').innerHTML, activeContent);
  controller.openFile({ rootDir: '/project', relPath: 'late.ts' }); controller.close();
  pending[3].resolve(payload({ relPath: 'late.ts' })); await flush();
  assert.equal(controller.isOpen(), false); assert.equal(h.listenerCount(), 0);
  controller.openFile({ rootDir: '/project', relPath: 'late.ts' });
  pending[4].resolve(payload({ relPath: 'late.ts', content: 'reopened' })); await flush();
  root = h.root(preview.QUICK_PREVIEW_HOST_ID); assert.match(root.querySelector('.content').textContent, /reopened/);
  controller.dispose(); controller.destroy(); controller.openFile(request(payload()));
  assert.equal(controller.isOpen(), false); assert.equal(controller.getActiveTabKey(), null); assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0);
});

test('QuickLook：行号高亮、外部当前行、大纲跳转、移动缩放、页签上限与主题更新', (t) => {
  const h = domHarness(t); const external = [];
  const controller = new preview.QuickLookPreviewController({ themeMode: 'crystal', onOpenExternal: (req) => { external.push(req); } });
  h.cleanup.push(() => controller.dispose()); controller.openFile(request(payload()));
  const host = h.doc.querySelector(`#${preview.QUICK_PREVIEW_HOST_ID}`); const root = host.shadowRoot;
  assert.equal(root.querySelector('footer'), null);
  assert.equal(root.querySelector('.quote-float-bar'), null);
  h.emit(root, 'click', { target: root.querySelector('[data-line="44"]') });
  h.emit(root, 'click', { target: root.querySelector('[data-line="42"]'), shiftKey: true });
  assert.equal(root.querySelectorAll('.selected').length, 3);
  assert.equal(root.querySelector('[data-quote]'), null);
  h.emit(root, 'click', { target: root.querySelector('[data-external]') }); assert.equal(external[0].line, 42);
  const select = root.querySelector('[data-outline]'); select.value = '43'; h.emit(root, 'change', { target: select });
  assert.equal(root.querySelector('[data-code-line="43"]').scrolled.block, 'center'); assert.equal(h.timers.size, 1);
  h.tick(150); assert.equal(h.timers.size, 0);
  h.emit(root, 'pointerdown', { target: root.querySelector('header'), button: 0, pointerId: 1, clientX: 0, clientY: 0 });
  h.emit(h.win, 'pointermove', { pointerId: 1, clientX: -2000, clientY: -2000 });
  assert.equal(host.style.left, '8px'); assert.equal(host.style.top, '8px'); h.emit(h.win, 'pointerup');
  h.emit(root, 'pointerdown', { target: root.querySelector('.resize'), button: 0, pointerId: 2, clientX: 0, clientY: 0 });
  h.emit(h.win, 'pointermove', { pointerId: 2, clientX: 5000, clientY: 5000 });
  assert.equal(host.style.width, '1184px'); assert.equal(host.style.height, '884px');
  h.win.innerWidth = 360; h.win.innerHeight = 640; h.emit(h.win, 'resize');
  assert.equal(host.style.width, '344px'); assert.equal(host.style.height, '624px');
  for (let index = 0; index < 10; index++) controller.openFile(request(payload({ relPath: `file-${index}.ts` })));
  assert.equal(root.querySelectorAll('[data-tab]').length, 8);
  h.emit(root, 'click', { target: root.querySelector('[data-close-tab="7"]') }); assert.equal(root.querySelectorAll('[data-tab]').length, 7);
  controller.updateOptions({ themeMode: 'obsidian', motionLevel: 'off' });
  assert.ok(root.querySelector('style').textContent.includes(`--panel:${resolveLayer2SurfacePalette('obsidian', true).panelBg};`)); assert.match(root.querySelector('style').textContent, /animation:none!important/);
  controller.dispose(); assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0);
});

test('QuickLook：页内查找跨着色片段、结果导航、IME 忽略及两级 Esc', (t) => {
  const h = domHarness(t); const controller = new preview.QuickLookPreviewController(); h.cleanup.push(() => controller.dispose());
  controller.openFile(request(payload())); const host = h.doc.querySelector(`#${preview.QUICK_PREVIEW_HOST_ID}`); const root = host.shadowRoot;
  const key = (values) => h.emit(h.doc, 'keydown', { target: host, path: [host], ...values });
  key({ key: 'f', ctrlKey: true }); assert.equal(root.querySelector('.find').hidden, false);
  const input = root.querySelector('[data-find]'); input.value = 'const a'; h.emit(root, 'input', { target: input });
  assert.equal(root.querySelector('[data-count]').textContent, '1 / 2'); assert.ok(root.querySelectorAll('mark').length > 2);
  key({ key: 'Enter' }); assert.equal(root.querySelector('[data-count]').textContent, '2 / 2');
  key({ key: 'Enter', shiftKey: true }); assert.equal(root.querySelector('[data-count]').textContent, '1 / 2');
  for (const guard of [{ isComposing: true }, { keyCode: 229 }, { key: 'Process' }]) key({ key: 'Escape', ...guard });
  assert.equal(controller.isOpen(), true); assert.equal(root.querySelector('.find').hidden, false);
  key({ key: 'Escape' }); assert.equal(controller.isOpen(), true); assert.equal(root.querySelector('.find').hidden, true); assert.equal(root.querySelectorAll('mark').length, 0);
  key({ key: 'f', metaKey: true }); assert.equal(root.querySelector('[data-count]').textContent, '1 / 2');
  key({ key: 'Escape' });
  key({ key: 'Escape' }); assert.equal(controller.isOpen(), false); assert.equal(h.listenerCount(), 0);
});

test('QuickLook：JSON、CSV、Markdown、白名单图片及 Diff，所有错误均有锁定空态', (t) => {
  const h = domHarness(t); const controller = new preview.QuickLookPreviewController(); h.cleanup.push(() => controller.dispose());
  const open = (changes) => { controller.openFile(request(payload(changes))); return h.root(preview.QUICK_PREVIEW_HOST_ID).querySelector('.content'); };
  assert.ok(open({ relPath: 'a.json', language: 'json', mode: 'rendered', content: '{"a":[1,2]}', availableModes: ['source', 'rendered'] }).querySelector('details'));
  const csv = open({ relPath: 'a.csv', mode: 'table', content: 'name,note\n中文,"a,b"\nother,"line1\nline2"', availableModes: ['source', 'table'] });
  assert.equal(csv.querySelectorAll('td')[1].textContent, 'a,b'); assert.equal(csv.querySelectorAll('td')[3].textContent, 'line1\nline2');
  const markdown = open({ relPath: 'a.md', mode: 'rendered', content: '# 标题\n<script>bad</script>', availableModes: ['source', 'rendered'] });
  assert.ok(markdown.querySelector('h1')); assert.equal(markdown.querySelector('script'), null);
  const svg = open({ relPath: 'a.svg', mode: 'image', content: '', imageDataUrl: 'data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E', availableModes: ['source', 'image'] });
  assert.ok(svg.querySelector('img')); assert.equal(svg.querySelector('svg'), null);
  svg.querySelector('img').onerror(); assert.ok(svg.querySelector('.locked'));
  assert.ok(open({ relPath: 'external.png', mode: 'image', imageDataUrl: 'https://external.test/a.png' }).querySelector('.locked'));
  const diff = open({ relPath: 'a.diff', mode: 'diff', gitDiff: { available: true, changed: true, addedLines: 1, removedLines: 1, unifiedDiff: '@@ -1 +1 @@\n-old\n+new' } });
  assert.ok(diff.querySelector('.diff-add')); assert.ok(diff.querySelector('.diff-del')); assert.ok(diff.querySelector('.diff-meta'));
  const commitDiff = open({ relPath: 'commit.java', mode: 'diff', gitDiff: { available: true, changed: true, addedLines: 16, removedLines: 0, unifiedDiff: '@@ -1 +1 @@\n+line', source: 'commit', commitHash: 'bda8a4a45' } });
  assert.match(commitDiff.querySelector('.diff-meta').textContent, /最近提交 bda8a4a45 · \+16 \/ -0 行变更/);
  const emptyDiff = open({ relPath: 'clean.java', mode: 'diff', gitDiff: { available: true, changed: false, addedLines: 0, removedLines: 0, unifiedDiff: '' } });
  assert.ok(emptyDiff.querySelector('.locked')); assert.match(emptyDiff.textContent, /暂无 Git 变更/);
  // 对齐 file-preview-service.ts 后端契约：二进制图片、已脱敏可读文件、分页截断大文件均应正常渲染，不被误锁，且不再渲染底部 footer。
  const png = open({ relPath: 'logo.png', mode: 'image', binary: true, content: '', imageDataUrl: 'data:image/png;base64,iVBORw0KGgo=', availableModes: ['image'] });
  assert.ok(png.querySelector('img')); assert.equal(png.querySelector('.locked'), null);
  const redactedView = open({ relPath: 'safe.ts', redacted: true, content: 'const token = "[REDACTED]";' });
  assert.equal(redactedView.querySelector('.locked'), null);
  assert.match(redactedView.textContent, /\[REDACTED\]/);
  assert.equal(h.root(preview.QUICK_PREVIEW_HOST_ID).querySelector('footer'), null);
  const pagedView = open({ relPath: 'big.ts', truncated: true, startLine: 1, endLine: 250, totalLines: 800, content: 'const line = 1;' });
  assert.equal(pagedView.querySelector('.locked'), null);
  assert.equal(h.root(preview.QUICK_PREVIEW_HOST_ID).querySelector('footer'), null);
  // 真正禁止预览的状态（ok:false、blocked、非图片 binary、locked、超 2MB）必须展示锁定空态且不泄露正文。
  for (const state of [{ ok: false }, { blocked: true }, { binary: true, mode: 'source' }, { mode: 'locked' }]) {
    const body = open({ relPath: JSON.stringify(state), content: 'DO_NOT_SHOW', ...state }); assert.ok(body.querySelector('.locked')); assert.doesNotMatch(body.textContent, /DO_NOT_SHOW/);
  }
  // 支持不先 openFile 直接 renderPayload 独立开窗渲染。
  controller.close();
  controller.renderPayload(payload({ relPath: 'direct.ts', content: 'export const direct = true;' }));
  assert.equal(controller.isOpen(), true);
  assert.match(h.root(preview.QUICK_PREVIEW_HOST_ID).querySelector('.content').textContent, /direct = true/);
  controller.dispose(); assert.equal(h.listenerCount(), 0);
});

function sidebarRow(h, id, link = true) {
  const row = h.doc.createElement('div'); row.setAttribute('data-testid', 'conversation-row-sidebar');
  row.style.cssText = 'color:red;';
  if (link) row.innerHTML = `<a href="/c/${id}"><span data-testid="conversation-title">会话 ${id}</span></a>`;
  else { row.setAttribute('data-conversation-id', id); row.setAttribute('aria-label', `会话 ${id}`); }
  h.doc.body.appendChild(row); return row;
}

test('Sidebar：真实快捷键、实时筛选、IME 延后刷新、方向键/Enter/交接与关闭清理', async (t) => {
  const h = domHarness(t); const switched = []; const handoffs = [];
  const controller = new sidebar.SidebarSwitcherController({ isMac: true, sidebarBadgesEnabled: false,
    onSwitchSession: (id) => { switched.push(id); }, onCopyHandoff: (item) => { handoffs.push(item.conversationId); },
    initialData: { activeProject: 'prism', sessions: [session('a', { title: '中文一', state: 'running' }), session('b', { title: '中文二', starred: true })] } });
  h.cleanup.push(() => controller.dispose());
  for (const guard of [{ isComposing: true }, { keyCode: 229 }, { key: 'Process' }]) h.emit(h.doc, 'keydown', { key: 'k', metaKey: true, shiftKey: true, ...guard });
  assert.equal(h.root(sidebar.QUICK_SWITCHER_HOST_ID), undefined);
  h.emit(h.doc, 'keydown', { key: 'k', metaKey: true, shiftKey: true });
  let root = h.root(sidebar.QUICK_SWITCHER_HOST_ID); const host = root.host;
  assert.equal(root.querySelectorAll('[data-filter]').length, 6); assert.equal(root.querySelectorAll('[data-index]').length, 2);
  const input = root.querySelector('[data-search]');
  h.emit(root, 'compositionstart', { target: input }); input.value = '中文二'; h.emit(root, 'input', { target: input, isComposing: true });
  controller.setData({ sessions: [session('a', { title: '中文一', state: 'running' }), session('b', { title: '中文二', starred: true })] });
  assert.equal(root.querySelectorAll('[data-index]').length, 2);
  h.emit(root, 'compositionend', { target: input }); assert.equal(root.querySelectorAll('[data-index]').length, 1);
  input.value = ''; h.emit(root, 'input', { target: input });
  const key = (values) => h.emit(h.doc, 'keydown', { target: host, path: [input, root, host], ...values });
  key({ key: 'ArrowDown' }); assert.equal(root.querySelector('[aria-selected="true"]').dataset.session, 'b');
  key({ key: 'Enter', metaKey: true }); assert.deepEqual(handoffs, ['b']); assert.ok(h.root(sidebar.QUICK_SWITCHER_HOST_ID));
  key({ key: 'Enter' }); assert.deepEqual(switched, ['b']); assert.equal(h.root(sidebar.QUICK_SWITCHER_HOST_ID), undefined);
  controller.openSwitcher(); root = h.root(sidebar.QUICK_SWITCHER_HOST_ID);
  h.emit(root, 'click', { target: root.querySelector('[data-filter="#标星"]') });
  assert.equal(root.querySelector('[data-filter="#标星"]').getAttribute('aria-pressed'), 'true');
  assert.equal(root.querySelectorAll('[data-index]').length, 1); assert.equal(root.querySelector('[data-session]').dataset.session, 'b');
  h.emit(h.doc, 'pointerdown', { target: h.doc.body }); assert.equal(h.root(sidebar.QUICK_SWITCHER_HOST_ID), undefined);
  controller.dispose(); controller.destroy(); controller.openSwitcher(); await flush();
  assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0); assert.equal(h.doc.body.querySelectorAll('[id]').length, 0);
});

test('Sidebar：宿主链接/属性识别、实时尾标复用、虚拟行回收、无旧悬浮简介与完整卸载', async (t) => {
  const h = domHarness(t); const row = sidebarRow(h, 'a'); const plain = sidebarRow(h, 'b', false);
  const store = taxonomy({ folders: [folder('工作')], tags: [{ id: 'tag', name: '中文标签', createdAtMs: 1 }] });
  const controller = new sidebar.SidebarSwitcherController({ initialData: { taxonomy: store, sessions: [session('a', { folderId: '工作', tags: ['tag', '二', '三'], state: 'running', preview: '<img src=x>' }), session('b', { state: 'error' })] } });
  h.cleanup.push(() => controller.dispose());
  const badge = row.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`);
  assert.equal(badge.getAttribute(sidebar.SIDEBAR_BADGE_ATTR), '1');
  assert.equal(badge.getAttribute('data-sidebar-live'), '1');
  assert.equal(badge.querySelector('[data-sidebar-status-text]').textContent, '运行中');
  assert.equal(badge.querySelector('[data-sidebar-time-bucket]'), null);
  assert.equal(badge.querySelector('[data-sidebar-folder]'), null);
  assert.equal(badge.querySelector('[data-sidebar-tag]'), null);
  assert.equal(row.style.cssText, 'color:red;');
  assert.equal(plain.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`).querySelector('[data-sidebar-status-text]').textContent, '异常');
  controller.syncSidebarBadges(); assert.equal(row.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`), badge);
  h.emit(h.doc, 'pointerover', { target: row, relatedTarget: null });
  h.tick(1000);
  assert.equal(h.timers.size, 0);
  assert.equal(h.root('agy-prism-l2-sidebar-hover-card'), undefined);
  row.querySelector('a').setAttribute('href', '/c/b'); controller.syncSidebarBadges();
  assert.match(row.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`).getAttribute('aria-label'), /异常/);
  plain.remove(); h.observers[0].callback([{ target: h.doc.body }]); await flush();
  assert.equal(plain.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`), null);
  h.observers[0].callback([{ target: h.doc.body }]); controller.dispose(); await flush();
  assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0); assert.ok(h.observers.every((observer) => !observer.active));
  assert.equal(row.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`), null); assert.equal(row.style.cssText, 'color:red;');
});

test('Sidebar：关停微标断开观察器，主题和功能开关即时生效', (t) => {
  const h = domHarness(t); const row = sidebarRow(h, 'a');
  const controller = new sidebar.SidebarSwitcherController({ edgeDockEnabled: true, sidebarTreeEnabled: false, themeMode: 'crystal', initialData: { sessions: [session('a', { state: 'running' })] } }); h.cleanup.push(() => controller.dispose());
  assert.ok(row.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`));
  controller.openSwitcher(); controller.toggleEdgeDock(true);
  controller.updateOptions({ sidebarBadgesEnabled: false, quickSwitcherEnabled: false, themeMode: 'obsidian', motionLevel: 'off' });
  assert.equal(row.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`), null); assert.ok(h.observers.every((observer) => !observer.active));
  assert.equal(h.root(sidebar.QUICK_SWITCHER_HOST_ID), undefined);
  const root = h.root(sidebar.EDGE_DOCK_HOST_ID); assert.ok(root.querySelector('style').textContent.includes(`--panel:${resolveLayer2SurfacePalette('obsidian', true).panelBg};`)); assert.match(root.querySelector('style').textContent, /animation:none!important/);
  controller.updateOptions({ edgeDockEnabled: false }); assert.equal(h.root(sidebar.EDGE_DOCK_HOST_ID), undefined);
  controller.updateOptions({ sidebarBadgesEnabled: true }); assert.ok(row.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`));
  controller.dispose(); assert.equal(h.listenerCount(), 0);
});

test('Sidebar：抽屉分区折叠、标签名称筛选、内联建子分区、文件与优先雷达', async (t) => {
  const h = domHarness(t); const created = []; const opened = []; const files = [];
  const store = taxonomy({ folders: [folder('root'), folder('sub', 'root')], tags: [{ id: 'tag-id', name: '中文', createdAtMs: 1 }] });
  const controller = new sidebar.SidebarSwitcherController({ edgeDockEnabled: true, sidebarBadgesEnabled: false,
    onCreateFolder: (item) => { created.push(item); }, onOpenFile: (item) => { opened.push(item); }, onRequestFiles: (item) => { files.push(item); },
    initialData: { rootDir: '/project', activeProject: 'prism', taxonomy: store, sessions: [session('a', { folderId: 'sub', tags: ['中文'], state: 'running' }), session('b', { folderId: 'root' })],
      files: [{ name: 'main.ts', relPath: 'src/main.ts', kind: 'file', size: 10, mtimeMs: 0, extension: '.ts', sensitive: false }] } });
  h.cleanup.push(() => controller.dispose()); controller.toggleEdgeDock(true);
  const root = h.root(sidebar.EDGE_DOCK_HOST_ID); assert.equal(root.querySelector('.drawer').inert, false);
  let folderNode = root.querySelector('[data-folder-node="root"]'); folderNode.open = false; h.emit(root, 'toggle', { target: folderNode });
  controller.setData({}); assert.equal(root.querySelector('[data-folder-node="root"]').open, false);
  h.emit(root, 'click', { target: root.querySelector('[data-tag-filter="tag-id"]') });
  assert.equal(root.querySelectorAll('[data-session]').length, 1); assert.equal(root.querySelector('[data-session]').dataset.session, 'a');
  h.emit(root, 'click', { target: root.querySelector('[data-new-parent="sub"]') });
  const form = root.querySelector('.new-folder'); const input = form.querySelector('input'); input.value = '新子分区';
  h.emit(root, 'compositionstart', { target: input });
  controller.setData({}); assert.equal(root.querySelector('.new-folder'), form); assert.equal(input.value, '新子分区');
  h.emit(root, 'submit', { target: form }); assert.equal(created.length, 0);
  h.emit(root, 'compositionend', { target: input }); h.emit(root, 'submit', { target: form }); await flush();
  assert.deepEqual(created, [{ name: '新子分区', projectKey: 'prism', parentId: 'sub' }]); assert.equal(root.querySelector('.new-folder'), null);
  h.emit(root, 'click', { target: root.querySelector('[data-edge-tab="files"]') });
  const dir = root.querySelector('[data-file-dir="src"]'); dir.open = true; h.emit(root, 'toggle', { target: dir });
  assert.deepEqual(files, [{ rootDir: '/project', relDir: 'src' }]);
  h.emit(root, 'click', { target: root.querySelector('[data-file="src/main.ts"]') }); assert.deepEqual(opened, [{ rootDir: '/project', relPath: 'src/main.ts' }]);
  h.emit(root, 'click', { target: root.querySelector('[data-edge-tab="radar"]') });
  assert.equal(root.querySelectorAll('[data-session]').length, 1); assert.equal(root.querySelector('[data-session]').dataset.session, 'a');
  controller.toggleEdgeDock(false); assert.equal(root.querySelector('.drawer').inert, true);
  controller.dispose(); assert.equal(h.listenerCount(), 0);
});

test('Sidebar：多选拖拽、排序/分类/标签/三格投放、120ms 收起和宿主输入框文件引用', (t) => {
  const h = domHarness(t); const drops = []; const quotes = [];
  const store = taxonomy({ folders: [folder('one'), folder('two', 'one')], tags: [{ id: 'tag', name: '标签', createdAtMs: 1 }] });
  const controller = new sidebar.SidebarSwitcherController({ edgeDockEnabled: true, sidebarBadgesEnabled: false, onDropAction: (action) => { drops.push(action); }, onAddQuoteChip: (chip) => quotes.push(chip),
    initialData: { activeProject: 'prism', rootDir: '/project', taxonomy: store, sessions: ['a', 'b', 'c'].map((id) => session(id, { folderId: 'one' })),
      files: [{ name: 'a.ts', relPath: 'a.ts', kind: 'file', size: 1, mtimeMs: 1, extension: '.ts', sensitive: false }] } });
  h.cleanup.push(() => controller.dispose()); controller.toggleEdgeDock(true);
  const root = h.root(sidebar.EDGE_DOCK_HOST_ID);
  h.emit(root, 'click', { target: root.querySelector('[data-session="a"]') });
  h.emit(root, 'click', { target: root.querySelector('[data-session="b"]'), metaKey: true });
  assert.equal(root.querySelectorAll('[aria-selected="true"]').filter((node) => node.hasAttribute('data-session')).length, 2);
  const transfer = { effectAllowed: '', dropEffect: '', data: {}, setData(type, value) { this.data[type] = value; }, setDragImage(node) { this.image = node; } };
  const start = (target) => h.emit(root, 'dragstart', { target, dataTransfer: transfer });
  const drop = (element, host = root.host) => {
    const event = { target: host, path: [element, element.parentNode, host], dataTransfer: transfer, clientY: 1000 };
    assert.equal(h.emit(h.doc, 'dragover', event).defaultPrevented, true); h.emit(h.doc, 'drop', event);
  };
  start(root.querySelector('[data-session="a"]'));
  let zone = h.root(sidebar.DROPZONE_HOST_ID); assert.equal(zone.querySelectorAll('[data-dock-action]').length, 3); assert.match(transfer.image.textContent, /移动 2 条对话/);
  assert.equal(transfer.image.closest('.card'), null);
  drop(zone.querySelector('[data-dock-action="quote_summary"]'), zone.host);
  assert.equal(drops[0].type, 'quote_summary'); assert.deepEqual(drops[0].conversationIds, ['a', 'b']); assert.equal(quotes.length, 0);
  h.tick(119); h.emit(h.doc, 'dragend'); assert.ok(h.root(sidebar.DROPZONE_HOST_ID)); h.tick(1); assert.equal(h.root(sidebar.DROPZONE_HOST_ID), undefined);
  start(root.querySelector('[data-session="a"]')); drop(root.querySelector('[data-session="c"]'));
  assert.deepEqual(drops.at(-1).orderedIds, ['c', 'a', 'b']);
  start(root.querySelector('[data-session="a"]')); drop(root.querySelector('[data-folder="two"]'));
  assert.equal(drops.at(-1).type, 'move_sessions'); assert.equal(drops.at(-1).folderId, 'two');
  start(root.querySelector('[data-session="a"]')); drop(root.querySelector('[data-tag="tag"]'));
  assert.equal(drops.at(-1).type, 'add_tag');
  for (const action of ['pin_or_archive', 'export_md']) {
    start(root.querySelector('[data-session="a"]')); zone = h.root(sidebar.DROPZONE_HOST_ID); drop(zone.querySelector(`[data-dock-action="${action}"]`), zone.host); assert.equal(drops.at(-1).type, action);
  }
  controller.updateOptions({ onDropAction: undefined, motionLevel: 'off' });
  h.emit(root, 'click', { target: root.querySelector('[data-edge-tab="files"]') }); start(root.querySelector('[data-file="a.ts"]'));
  const input = h.doc.createElement('textarea'); input.style.cssText = 'color:blue;'; h.doc.body.appendChild(input);
  assert.equal(h.emit(h.doc, 'dragover', { target: input, path: [input], dataTransfer: transfer }).defaultPrevented, true);
  h.emit(h.doc, 'drop', { target: input, path: [input], dataTransfer: transfer });
  assert.equal(quotes[0].kind, 'file_path'); assert.equal(quotes[0].content, '@a.ts'); assert.equal(input.style.cssText, 'color:blue;'); assert.equal(input.hasAttribute('data-drop-active'), false);
  // 宿主输入框卡片外框 (.surface-composer-card) 同样可接收文件拖放并零样式污染。
  const composerCard = h.doc.createElement('div'); composerCard.className = 'surface-composer-card'; composerCard.style.cssText = 'color:green;'; h.doc.body.appendChild(composerCard);
  start(root.querySelector('[data-file="a.ts"]'));
  assert.equal(h.emit(h.doc, 'dragover', { target: composerCard, path: [composerCard], dataTransfer: transfer }).defaultPrevented, true);
  h.emit(h.doc, 'drop', { target: composerCard, path: [composerCard], dataTransfer: transfer });
  assert.equal(quotes.length, 2); assert.equal(composerCard.style.cssText, 'color:green;');
  assert.equal(h.root(sidebar.DROPZONE_HOST_ID), undefined);
  controller.dispose(); assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0);
});

test('两控制器共存：QuickLook 获得焦点时 Esc 先关闭查找，悬停与拖拽计时器可销毁', (t) => {
  const h = domHarness(t);
  const switcher = new sidebar.SidebarSwitcherController({ edgeDockEnabled: true, sidebarBadgesEnabled: false });
  const quick = new preview.QuickLookPreviewController(); h.cleanup.push(() => switcher.dispose(), () => quick.dispose());
  switcher.openSwitcher(); quick.openFile(request(payload()));
  const host = h.root(preview.QUICK_PREVIEW_HOST_ID).host;
  h.emit(h.doc, 'keydown', { key: 'f', ctrlKey: true, target: host, path: [host] });
  h.emit(h.doc, 'keydown', { key: 'Escape', target: host, path: [host] });
  assert.ok(h.root(sidebar.QUICK_SWITCHER_HOST_ID)); assert.equal(quick.isOpen(), true);
  assert.equal(host.shadowRoot.querySelector('.find').hidden, true);
  const switcherHost = h.root(sidebar.QUICK_SWITCHER_HOST_ID).host;
  assert.ok(Number(switcherHost.style.cssText.match(/z-index:(\d+)/)[1]) > Number(host.style.cssText.match(/z-index:(\d+)/)[1]));
  h.emit(h.doc, 'keydown', { key: 'Escape', target: switcherHost, path: [switcherHost] });
  assert.equal(h.root(sidebar.QUICK_SWITCHER_HOST_ID), undefined); assert.equal(quick.isOpen(), true);
  switcher.dispose(); quick.dispose(); assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0);
});

test('项目友好名：映射、工作区、项目键与未归属回退均去掉空白', () => {
  assert.equal(resolveProjectDisplayName('uuid', { uuid: ' home-repo ' }, 'workspace'), 'home-repo');
  assert.equal(resolveProjectDisplayName('uuid', { uuid: ' ' }, ' workspace '), 'workspace');
  assert.equal(resolveProjectDisplayName(' uuid ', undefined, ' '), 'uuid');
  assert.equal(resolveProjectDisplayName(' ', { ' ': '' }, ''), '未归属项目');
});

test('项目友好名：UUID、projectId 与历史 workspace 目录兼容 @home-repo 和普通搜索', () => {
  const labels = { 'uuid-home': 'home-repo', 'uuid-other': 'other-repo' };
  const store = taxonomy({ folders: [folder('root', null, { projectKey: 'uuid-home', name: '开发' }), folder('legacy', 'root', { projectKey: 'home-repo', name: '即可' })] });
  const items = [session('modern', { projectId: 'uuid-home', workspace: 'home-repo', folderId: 'legacy' }),
    session('legacy', { workspace: 'home-repo', folderId: 'legacy' }), session('foreign', { projectKey: 'uuid-other', workspace: 'other-repo', folderId: 'legacy' })];
  const before = JSON.stringify([items, store, labels]);
  for (const query of ['@home-repo', '@HOME-REPO', 'home-repo', '@home-repo /开发/即可']) {
    const results = filterAndRankSessions(items, store, query, '', labels);
    assert.deepEqual(new Set(results.map((item) => item.conversationId)), new Set(['modern', 'legacy']));
    assert.equal(results.find((item) => item.conversationId === 'modern').projectKey, 'uuid-home');
    assert.ok(results.every((item) => item.projectLabel === 'home-repo' && item.folderPath === '开发/即可'));
  }
  for (const active of ['uuid-home', 'home-repo', 'HOME-REPO']) for (const query of ['@当前项目', '@current']) {
    assert.equal(filterAndRankSessions(items, store, query, active, labels).length, 2);
  }
  assert.equal(filterAndRankSessions(items, store, '@uuid-other', '', labels)[0].folderId, null);
  assert.equal(filterAndRankSessions([session('fallback', { projectId: 'uuid-home', workspace: 'home-repo', folderId: 'legacy' })], store, '@home-repo').length, 1);
  assert.equal(filterAndRankSessions([session('label', { projectKey: 'uuid', projectLabel: 'friendly', workspace: undefined })], null, 'friendly').length, 1);
  assert.equal(JSON.stringify([items, store, labels]), before);
});

test('项目分组：活跃置顶、递归计数、空目录、未归属与历史友好名归并去重', () => {
  const labels = { 'uuid-home': 'home-repo', 'uuid-z': 'Z', 'uuid-a': 'A' };
  const folders = [folder('root', null, { projectKey: 'uuid-home' }), folder('legacy', 'root', { projectKey: 'home-repo' }), folder('empty', null, { projectKey: 'home-repo' })];
  const items = [session('h1', { projectKey: 'uuid-home', workspace: 'home-repo', folderId: 'legacy' }), session('h2', { workspace: 'home-repo' }),
    session('z', { projectId: 'uuid-z', workspace: 'Z' }), session('a', { projectId: 'uuid-a', workspace: 'A' }), session('none', { workspace: undefined })];
  const before = JSON.stringify([folders, items]);
  const groups = buildSidebarProjectGroups(folders, items, { activeProject: 'Z', projectLabels: labels });
  assert.deepEqual(groups.map((group) => group.projectKey), ['uuid-z', 'uuid-home', 'uuid-a', '']);
  assert.equal(groups[0].isActive, true); assert.ok(groups.slice(1).every((group) => !group.isActive));
  const home = groups[1]; assert.equal(home.label, 'home-repo'); assert.equal(home.totalSessionCount, 2);
  const root = home.tree.roots.find((node) => node.id === 'root'); assert.equal(root.totalSessionCount, 1);
  assert.equal(root.children[0].id, 'legacy'); assert.equal(root.children[0].sessions[0].projectKey, 'uuid-home');
  assert.equal(home.tree.roots.find((node) => node.id === 'empty').totalSessionCount, 0);
  assert.equal(home.tree.ungrouped.length, 1); assert.equal(groups.at(-1).label, '未归属项目');
  assert.equal(JSON.stringify([folders, items]), before);
  assert.equal(buildSidebarProjectGroups(folders, items).filter((group) => group.label === 'home-repo').length, 1);
});

test('项目分组过滤：保留命中叶子的祖先及命中空目录，剪掉无关分支并重新计数', () => {
  const folders = [folder('root'), folder('nested', 'root'), folder('empty', 'root', { name: '待办空目录' }), folder('unrelated')];
  const items = [session('one', { title: '修复 needle', folderId: 'nested' }), session('two', { folderId: 'nested' }), session('plain'), session('foreign', { workspace: 'other' })];
  const options = { taxonomy: taxonomy({ orderMap: { nested: ['two', 'one'] } }), activeProject: 'prism' };
  const all = buildSidebarProjectGroups(folders, items, options)[0];
  assert.equal(all.totalSessionCount, 3); assert.equal(all.tree.roots.length, 2);
  const match = buildSidebarProjectGroups(folders, items, { ...options, filterQuery: 'needle' });
  assert.equal(match.length, 1); assert.equal(match[0].totalSessionCount, 1); assert.equal(match[0].tree.roots.length, 1);
  assert.equal(match[0].tree.roots[0].totalSessionCount, 1); assert.equal(match[0].tree.roots[0].children.length, 1);
  assert.equal(match[0].tree.roots[0].children[0].sessions[0].conversationId, 'one');
  const empty = buildSidebarProjectGroups(folders, items, { ...options, filterQuery: '待办' })[0];
  assert.equal(empty.totalSessionCount, 0); assert.equal(empty.tree.roots[0].children[0].id, 'empty');
  const byFolder = buildSidebarProjectGroups(folders, items, { ...options, filterQuery: '/nested' })[0];
  assert.equal(byFolder.totalSessionCount, 2); assert.deepEqual(byFolder.tree.roots[0].children[0].sessions.map((item) => item.conversationId), ['two', 'one']);
  assert.deepEqual(buildSidebarProjectGroups(folders, items, { ...options, filterQuery: 'missing' }), []);
});

test('项目别名拖放：UUID 与友好名双向兼容，不误放同名真实项目或混合项目', () => {
  const options = { projectLabels: { 'uuid-home': 'home-repo', 'uuid-other': 'other-repo' }, currentOrderedIds: ['a', 'b', 'c'] };
  for (const [source, target] of [['uuid-home', 'home-repo'], ['home-repo', 'uuid-home']]) {
    const drag = { kind: 'sessions', conversationIds: ['a'], sourceFolderId: 'f', projectKey: source, projectKeys: [source, target] };
    assert.equal(resolveDragDropAction(drag, { kind: 'folder', folderId: 'child', projectKey: target }, options).type, 'move_sessions');
    assert.deepEqual(resolveDragDropAction(drag, { kind: 'reorder', folderId: 'f', projectKey: target, conversationId: 'c', position: 'after' }, options).orderedIds, ['b', 'c', 'a']);
    assert.equal(resolveDragDropAction({ ...drag, projectKeys: [source, 'uuid-other'] }, { kind: 'folder', projectKey: target }, options), null);
  }
  const labels = { a: 'same-name', b: 'same-name' };
  assert.equal(resolveDragDropAction({ kind: 'sessions', conversationIds: ['x'], projectKey: 'a' }, { kind: 'folder', projectKey: 'b' }, { projectLabels: labels }), null);
  assert.equal(buildSidebarProjectGroups([], [session('x', { projectKey: 'a' }), session('y', { projectKey: 'b' })], { projectLabels: labels }).length, 2);
});

function nativeSidebar(h, fallback = false) {
  const anchor = h.doc.createElement('div'); anchor.setAttribute(fallback ? 'data-sidebar-scroll-container' : 'data-testid', fallback ? 'true' : 'conversation-list-sidebar');
  anchor.rect = { left: 14.5, top: 82.25, right: 294.75, bottom: 692.75, width: 280.25, height: 610.5 };
  anchor.style = Object.freeze({ cssText: 'position:relative;overflow:auto;height:610.5px;' });
  anchor.innerHTML = '<div class="virtual-list"><div data-testid="conversation-row-sidebar" data-cascade-id="a"><a draggable="false"><span data-testid="conversation-title">宿主会话</span></a></div></div>';
  const virtual = anchor.children[0]; virtual.style = Object.freeze({ cssText: 'position:absolute;transform:translateY(100px);' });
  h.doc.body.appendChild(anchor); return anchor;
}

function treeFixture(h, options = {}) {
  const anchor = nativeSidebar(h);
  const data = { activeProject: 'uuid-home', activeConversationId: 'b', projectLabels: { 'uuid-home': 'home-repo', other: '其他项目' },
    taxonomy: taxonomy({ folders: [folder('root', null, { projectKey: 'uuid-home', name: '开发', color: '#23a' }),
      folder('sub', 'root', { projectKey: 'home-repo', name: '即可', color: 'red;position:fixed' }), folder('empty', null, { projectKey: 'uuid-home', name: '待办空目录' }), folder('foreign', null, { projectKey: 'other' })],
      tags: [{ id: 'urgent', name: '紧急', createdAtMs: 1 }], orderMap: { sub: ['a', 'b', 'c'] } }),
    sessions: ['a', 'b', 'c'].map((id) => session(id, { title: `会话 ${id}`, projectKey: 'uuid-home', workspace: 'home-repo', folderId: 'sub', tags: ['urgent', '二', '三'], pinned: id === 'a', starred: id === 'a' }))
      .concat([session('plain', { projectKey: 'uuid-home', workspace: 'home-repo' }), session('foreign', { projectKey: 'other', workspace: '其他项目' })]) };
  const controller = new sidebar.SidebarSwitcherController({ sidebarBadgesEnabled: false, initialData: data, ...options });
  h.cleanup.push(() => controller.dispose());
  return { anchor, data, controller, root: h.root(sidebar.SIDEBAR_TREE_HOST_ID) };
}

test('侧栏树几何：真实虚拟容器像素对齐、ResizeObserver 与窗口同步，宿主零改写', async (t) => {
  const h = domHarness(t); const anchor = nativeSidebar(h);
  const navigation = h.doc.createElement('div'); navigation.setAttribute('role', 'navigation');
  h.doc.body.appendChild(navigation); navigation.appendChild(anchor);
  const nativeHtml = anchor.innerHTML; const children = [...anchor.childNodes]; const nativeStyle = anchor.style.cssText;
  const controller = new sidebar.SidebarSwitcherController({ sidebarBadgesEnabled: false, defaultSidebarViewMode: 'tree' }); h.cleanup.push(() => controller.dispose());
  const host = h.root(sidebar.SIDEBAR_TREE_HOST_ID).host;
  assert.equal(host.parentNode, navigation); assert.ok(host.shadowRoot);
  assert.deepEqual([host.style.left, host.style.top, host.style.width, host.style.height], ['14.5px', '82.25px', '280.25px', '610.5px']);
  assert.equal(h.resizeObservers.length, 1); assert.ok(h.resizeObservers[0].targets.has(anchor));
  anchor.rect = { ...anchor.rect, left: 30, width: 300, height: 500 }; h.resizeObservers[0].callback();
  assert.deepEqual([host.style.left, host.style.width, host.style.height], ['30px', '300px', '500px']);
  anchor.rect.top = 120; h.emit(h.win, 'resize'); assert.equal(host.style.top, '120px');
  anchor.rect.left = 40; h.observers[0].callback([{ target: anchor }]); await flush(); assert.equal(host.style.left, '40px');
  for (const rect of [{ width: 119, height: 500 }, { width: 300, height: 79 }]) {
    Object.assign(anchor.rect, rect); h.resizeObservers[0].callback(); assert.equal(host.style.display, 'none');
  }
  Object.assign(anchor.rect, { width: 120, height: 80 }); h.resizeObservers[0].callback(); assert.equal(host.style.display, 'block');
  anchor.remove(); h.observers[0].callback([{ target: h.doc.body }]); await flush();
  assert.equal(host.style.display, 'none'); assert.equal(h.resizeObservers[0].active, false);
  const replacement = nativeSidebar(h, true); h.observers[0].callback([{ target: h.doc.body }]); await flush();
  assert.equal(host.style.display, 'block'); assert.equal(host.parentNode, replacement.parentNode);
  assert.ok(h.resizeObservers.at(-1).targets.has(replacement));
  assert.equal(anchor.innerHTML, nativeHtml); assert.deepEqual(anchor.childNodes, children); assert.equal(anchor.style.cssText, nativeStyle);
  assert.equal(anchor.children[0].style.cssText, 'position:absolute;transform:translateY(100px);');
  assert.equal(anchor.querySelector('a').getAttribute('draggable'), 'false');
});

test('侧栏树视图：无分区原生、有分区首次引导、显式切换持久化与 29px 透传', (t) => {
  const h = domHarness(t); nativeSidebar(h);
  const controller = new sidebar.SidebarSwitcherController({ sidebarBadgesEnabled: false }); h.cleanup.push(() => controller.dispose());
  const root = h.root(sidebar.SIDEBAR_TREE_HOST_ID); const host = root.host;
  assert.equal(controller.getSidebarViewMode(), 'native'); assert.equal(host.style.height, '29px'); assert.equal(host.style.pointerEvents, 'none');
  assert.equal(root.querySelector('[data-view-mode="native"]').getAttribute('aria-selected'), 'true');
  const css = root.querySelector('style').textContent;
  assert.match(css, /\.tree-toolbar\{[^}]*height:var\(--toolbar-height,29px\)[^}]*background:transparent;pointer-events:none/);
  assert.match(css, /\.tree-panel\{[^}]*pointer-events:auto/);
  assert.match(css, /\[data-mode=native\] \.tree-panel\{display:none\}/); assert.match(css, /overflow-y:auto;overscroll-behavior:contain/);
  assert.equal(h.emit(root, 'wheel').defaultPrevented, false);
  controller.setData({ taxonomy: taxonomy({ folders: [folder('f')] }), sessions: [session('a')] });
  assert.equal(controller.getSidebarViewMode(), 'tree'); assert.equal(host.style.pointerEvents, 'none'); assert.equal(h.storage.size, 0);
  h.emit(root, 'click', { target: root.querySelector('[data-view-mode="native"]') });
  assert.equal(controller.getSidebarViewMode(), 'native'); assert.equal(h.storage.get(sidebar.SIDEBAR_VIEW_MODE_STORAGE_KEY), 'native');
  assert.equal(root.querySelector('[data-view-mode="native"]').getAttribute('aria-label'), '原生列表');
  assert.equal(root.querySelector('[data-view-mode="tree"]').getAttribute('aria-label'), '分区');
  assert.equal(root.querySelectorAll('.tree-hint').length, 0); assert.equal(host.style.height, '29px');
  controller.setData({ taxonomy: taxonomy({ folders: [folder('f'), folder('g')] }) }); assert.equal(controller.getSidebarViewMode(), 'native');
  assert.equal(root.querySelector('[data-view-mode="native"]').getAttribute('aria-label'), '原生列表'); assert.equal(root.querySelectorAll('.tree-hint').length, 0); controller.dispose();
  const restored = new sidebar.SidebarSwitcherController({ defaultSidebarViewMode: 'tree', initialData: { taxonomy: taxonomy({ folders: [folder('f')] }) } });
  h.cleanup.push(() => restored.dispose()); assert.equal(restored.getSidebarViewMode(), 'native');
  restored.setSidebarViewMode('tree'); assert.equal(h.storage.get(sidebar.SIDEBAR_VIEW_MODE_STORAGE_KEY), 'tree');
});

test('侧栏树视图：默认配置优先于引导，存储拒绝读写仍能切换，无 ResizeObserver 可恢复锚点', async (t) => {
  const h = domHarness(t); delete globalThis.ResizeObserver;
  h.win.localStorage = { getItem() { throw new Error('Storage blocked'); }, setItem() { throw new Error('Storage blocked'); } };
  const controller = new sidebar.SidebarSwitcherController({ sidebarBadgesEnabled: false, defaultSidebarViewMode: 'native', initialData: { taxonomy: taxonomy({ folders: [folder('f')] }) } });
  h.cleanup.push(() => controller.dispose());
  assert.equal(controller.getSidebarViewMode(), 'native'); assert.equal(h.root(sidebar.SIDEBAR_TREE_HOST_ID), undefined);
  nativeSidebar(h); h.observers[0].callback([{ target: h.doc.body }]); await flush();
  const host = h.root(sidebar.SIDEBAR_TREE_HOST_ID).host; assert.equal(host.style.display, 'block');
  controller.setSidebarViewMode('tree'); assert.equal(controller.getSidebarViewMode(), 'tree'); assert.equal(host.style.height, '610.5px');
  controller.setData({}); assert.equal(controller.getSidebarViewMode(), 'tree'); assert.equal(h.resizeObservers.length, 0);
});

test('侧栏树结构：友好项目名、多级目录、颜色安全、当前会话和两枚标签，记忆手动折叠', (t) => {
  const h = domHarness(t); const { controller, root } = treeFixture(h);
  controller.setProjectScope('all');
  let group = root.querySelector('[data-project-group="uuid-home"]'); assert.equal(group.open, true);
  assert.equal(group.querySelector('.project-name').textContent, 'home-repo'); assert.equal(group.querySelector('.count').textContent, '4');
  assert.equal(root.querySelector('[data-project-group="other"]').open, false);
  const parent = root.querySelector('[data-folder-node="root"]'); assert.equal(parent.querySelector('.count').textContent, '3');
  assert.equal(parent.querySelector('[data-folder-node="sub"]').parentNode, parent);
  assert.equal(parent.querySelector('.folder-icons').getAttribute('style'), 'color:#23a');
  assert.equal(root.querySelector('[data-folder-node="sub"]').querySelector('.folder-icons').getAttribute('style'), null);
  const current = root.querySelector('[data-session="b"]'); assert.equal(current.getAttribute('aria-current'), 'true');
  assert.equal(current.querySelectorAll('.tag').length, 2); assert.equal(current.getAttribute('draggable'), 'true');
  assert.equal(root.querySelector('[data-session="a"]').querySelector('.session-mark').textContent, '⌃☆');
  assert.equal(group.querySelector('[data-ungrouped]').open, true);
  group.open = false; h.emit(root, 'toggle', { target: group }); parent.open = false; h.emit(root, 'toggle', { target: parent });
  controller.setData({}); group = root.querySelector('[data-project-group="uuid-home"]'); assert.equal(group.open, false);
  assert.equal(root.querySelector('[data-folder-node="root"]').open, false);
  controller.updateOptions({ dragDropEnabled: false }); assert.equal(root.querySelector('[data-session="a"]').getAttribute('draggable'), 'false');
  const css = root.querySelector('style').textContent; assert.match(css, /\.tree-scroll summary:hover>\.tree-actions button,\.tree-scroll summary:focus-within>\.tree-actions button\{opacity:1;pointer-events:auto\}/);
  for (const themeMode of PRISM_THEME_IDS) {
    controller.updateOptions({ themeMode, isDark: true });
    assert.ok(root.querySelector('style').textContent.includes(`--panel:var(--sidebar-bg);`));
  }
});

test('侧栏树过滤：IME 不销毁输入、实时目录过滤、清空恢复折叠及滚动位置', (t) => {
  const h = domHarness(t); const { controller, root } = treeFixture(h);
  controller.setProjectScope('all');
  const group = root.querySelector('[data-project-group="uuid-home"]'); group.open = false; h.emit(root, 'toggle', { target: group });
  const input = root.querySelector('[data-tree-search]'); const body = root.querySelector('.tree-scroll'); body.scrollTop = 123;
  input.focus(); h.emit(root, 'compositionstart', { target: input }); input.value = '待办';
  h.emit(root, 'input', { target: input, isComposing: true }); controller.setData({});
  assert.equal(root.querySelectorAll('[data-session]').length, 5); assert.equal(root.querySelector('[data-tree-search]'), input);
  h.emit(root, 'compositionend', { target: input });
  assert.equal(root.querySelectorAll('[data-session]').length, 0); assert.equal(root.querySelector('[data-project-group]').open, true);
  assert.ok(root.querySelector('[data-folder-node="empty"]')); assert.equal(root.querySelector('[data-folder-node="root"]'), null);
  assert.equal(body.scrollTop, 123); assert.equal(root.activeElement, input);
  input.value = '会话 b'; h.emit(root, 'input', { target: input }); assert.equal(root.querySelectorAll('[data-session]').length, 1);
  assert.equal(root.querySelector('[data-session]').dataset.session, 'b');
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="clear-filter"]') });
  assert.equal(input.value, ''); assert.equal(root.querySelectorAll('[data-session]').length, 5); assert.equal(root.querySelector('[data-project-group="uuid-home"]').open, false);
  assert.equal(body.scrollTop, 123);
});

test('原生行微标：data-cascade-id 识别、链接优先、去常驻胶囊、回收与悬停路径跟分类开关同步', (t) => {
  const h = domHarness(t); const { anchor, controller, data } = treeFixture(h, { sidebarBadgesEnabled: true, defaultSidebarViewMode: 'native' });
  const row = anchor.querySelector('[data-testid="conversation-row-sidebar"]');
  const titleEl = row.querySelector('[data-testid="conversation-title"]');
  // 普通已读行不再插入常驻分区/标签/已读胶囊，仅打托管状态属性
  assert.equal(row.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`), null);
  assert.equal(row.getAttribute(sidebar.SIDEBAR_MANAGED_ATTR), '1');
  assert.equal(row.getAttribute(sidebar.SIDEBAR_STATE_ATTR), 'idle');
  // 悬停标题 480ms 后显示完整分区路径「开发 / 即可」
  h.emit(h.doc, 'pointerover', { target: titleEl, pointerType: 'mouse' });
  h.tick(480);
  const tip = () => h.root(sidebar.NATIVE_ROW_TOOLTIP_HOST_ID)?.querySelector('.native-row-tip');
  assert.ok(tip());
  assert.equal(tip().querySelector('.path').textContent, '开发 / 即可');
  // 虚拟行改绑无分区会话 plain：即时隐藏旧提示且再次悬停省略分区行
  row.querySelector('a').setAttribute('href', '/c/plain'); controller.syncSidebarBadges();
  assert.equal(tip(), undefined);
  h.emit(h.doc, 'pointerover', { target: titleEl, pointerType: 'mouse' });
  h.tick(480);
  assert.equal(tip().querySelector('.path'), null);
  // 链接优先于 data-cascade-id，无链接时回退 data-cascade-id
  row.querySelector('a').removeAttribute('href'); row.setAttribute('data-cascade-id', 'b'); row.setAttribute('data-conversation-id', 'plain');
  controller.syncSidebarBadges();
  h.emit(h.doc, 'pointerover', { target: titleEl, pointerType: 'mouse' });
  h.tick(480);
  assert.equal(tip().querySelector('.path').textContent, '开发 / 即可');
  row.removeAttribute('data-cascade-id'); controller.syncSidebarBadges();
  assert.equal(row.getAttribute(sidebar.SIDEBAR_MANAGED_ATTR), '1');
  row.setAttribute('data-cascade-id', 'a'); controller.setData({ taxonomy: data.taxonomy });
  controller.updateOptions({ taxonomyEnabled: false });
  assert.equal(h.root(sidebar.SIDEBAR_TREE_HOST_ID), undefined);
  h.emit(h.doc, 'pointerover', { target: titleEl, pointerType: 'mouse' });
  h.tick(480);
  assert.equal(tip().querySelector('.path'), null);
  controller.dispose();
  assert.equal(row.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`), null);
  assert.equal(row.hasAttribute(sidebar.SIDEBAR_MANAGED_ATTR), false);
  assert.equal(row.querySelector('a').getAttribute('draggable'), 'false');
});

test('侧栏树管理：项目与子目录创建、内联重命名及二次删除、刷新回调与 IME 保护', async (t) => {
  const h = domHarness(t); const created = []; const renamed = []; const deleted = []; let refreshed = 0;
  const { controller, root } = treeFixture(h, { onCreateFolder: (item) => { created.push(item); }, onRenameFolder: (item) => { renamed.push(item); },
    onDeleteFolder: (item) => { deleted.push(item); }, onRequestRefresh: () => { refreshed++; } });
  controller.setProjectScope('all');
  const click = (selector) => h.emit(root, 'click', { target: root.querySelector(selector) });
  const openMenu = (folderId) => click(`[data-tree-action="folder-menu"][data-folder-id="${folderId}"]`);
  const clickMenu = (selector) => h.emit(root, 'click', { target: root.querySelector('.folder-action-menu').querySelector(selector) });
  openMenu('sub');
  clickMenu('[data-tree-action="create"][data-folder-id="sub"]');
  let form = root.querySelector('.tree-editor'); let input = form.querySelector('input'); input.value = '新子分区';
  assert.equal(form.parentNode.dataset.folderNode, 'sub');
  h.emit(root, 'compositionstart', { target: input }); controller.setData({}); h.emit(root, 'submit', { target: form });
  assert.equal(created.length, 0); assert.equal(root.querySelector('.tree-editor'), form); assert.equal(input.value, '新子分区');
  h.emit(root, 'compositionend', { target: input }); h.emit(root, 'submit', { target: form }); await flush();
  assert.deepEqual(created[0], { name: '新子分区', parentId: 'sub', projectKey: 'home-repo' });
  click('[data-tree-action="create"][data-project="other"]'); form = root.querySelector('.tree-editor');
  assert.equal(form.parentNode.dataset.projectGroup, 'other'); form.querySelector('input').value = '项目顶级'; h.emit(root, 'submit', { target: form }); await flush();
  assert.deepEqual(created[1], { name: '项目顶级', parentId: null, projectKey: 'other' });
  openMenu('sub');
  clickMenu('[data-tree-action="rename"][data-folder-id="sub"]'); form = root.querySelector('.tree-editor'); input = form.querySelector('input'); assert.equal(input.value, '即可');
  input.value = '  新名字  '; controller.setData({}); assert.equal(root.querySelector('.tree-editor'), form);
  h.emit(root, 'submit', { target: form }); h.emit(root, 'submit', { target: form }); await flush();
  assert.deepEqual(renamed, [{ folderId: 'sub', name: '新名字', projectKey: 'home-repo' }]);
  openMenu('sub');
  clickMenu('[data-tree-action="delete"][data-folder-id="sub"]'); form = root.querySelector('.tree-editor');
  assert.equal(deleted.length, 0); assert.match(form.textContent, /仅将会话移回未分组，不删除对话/);
  click('[data-tree-action="cancel-editor"]'); assert.equal(root.querySelector('.tree-editor'), null); assert.equal(deleted.length, 0);
  openMenu('sub');
  clickMenu('[data-tree-action="delete"][data-folder-id="sub"]'); form = root.querySelector('.tree-editor'); h.emit(root, 'submit', { target: form }); await flush();
  assert.deepEqual(deleted, [{ folderId: 'sub', projectKey: 'home-repo' }]); assert.equal(refreshed, 4);
  controller.setSidebarViewMode('native'); click('[data-view-mode="tree"]'); h.emit(root, 'click', { target: root.querySelector('[data-project-group="uuid-home"]').querySelector('[data-tree-action="create"]') }); assert.equal(controller.getSidebarViewMode(), 'tree'); assert.ok(root.querySelector('.new-folder'));
  // Esc 关闭内联编辑表单，且从原生切回分区树触发一次刷新。
  assert.equal(refreshed, 5);
  assert.equal(h.emit(h.doc, 'keydown', { key: 'Escape', target: h.doc.body, path: [h.doc.body] }).defaultPrevented, false);
  assert.ok(root.querySelector('.tree-editor'));
  h.emit(h.doc, 'keydown', { key: 'Escape', target: root.host, path: [root.querySelector('.tree-editor'), root, root.host] });
  assert.equal(root.querySelector('.tree-editor'), null);
});

test('侧栏树管理失败：保留输入可重试，缺少可选回调时动作禁用', async (t) => {
  const h = domHarness(t); let refreshes = 0;
  const { controller, root } = treeFixture(h, { onRenameFolder: () => Promise.reject(new Error('Rename failed')), onRequestRefresh: () => { refreshes++; } });
  controller.setProjectScope('all');
  assert.equal(root.querySelector('.tree-footer'), null, '已移除底部重复视图栏，列表自然延伸至宿主设置上方');
  assert.equal(root.querySelector('[data-project-group="uuid-home"]').querySelector('[data-tree-action="create"]').disabled, true);
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="folder-menu"][data-folder-id="sub"]') });
  const menu = root.querySelector('.folder-action-menu');
  assert.equal(menu.querySelector('[data-tree-action="delete"]').disabled, true);
  h.emit(root, 'click', { target: menu.querySelector('[data-tree-action="rename"][data-folder-id="sub"]') });
  const form = root.querySelector('.tree-editor'); form.querySelector('input').value = '保留输入'; h.emit(root, 'submit', { target: form }); await flush();
  assert.equal(root.querySelector('.tree-editor'), form); assert.equal(form.querySelector('input').value, '保留输入'); assert.equal(form.dataset.pending, 'false');
  assert.match(root.querySelector('.status').textContent, /操作未完成/); assert.equal(refreshes, 0);
});

test('侧栏树选择：单击立即切换，Meta/Ctrl 切换与 Shift 区间仅多选，取消不切换', (t) => {
  const h = domHarness(t); const switched = []; const { root } = treeFixture(h, { onSwitchSession: (id) => { switched.push(id); } });
  const click = (id, modifiers = {}) => h.emit(root, 'click', { target: root.querySelector(`[data-session="${id}"]`), ...modifiers });
  const selected = () => root.querySelectorAll('[data-session]').filter((item) => item.getAttribute('aria-selected') === 'true').map((item) => item.dataset.session);
  const original = root.querySelector('[data-session="a"]'); click('a'); assert.deepEqual(switched, ['a']); assert.deepEqual(selected(), ['a']); assert.equal(root.querySelector('[data-session="a"]'), original);
  assert.equal(root.querySelector('.tree-selection').hidden, true); click('b', { metaKey: true }); assert.deepEqual(selected(), ['a', 'b']);
  assert.equal(root.querySelector('.tree-selection').hidden, false); assert.match(root.querySelector('.tree-selection').textContent, /已选 2 条/);
  click('a', { ctrlKey: true }); assert.deepEqual(selected(), ['b']);
  click('c', { shiftKey: true }); assert.deepEqual(selected(), ['a', 'b', 'c']); assert.deepEqual(switched, ['a']);
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="clear-selection"]') }); assert.deepEqual(selected(), []); assert.equal(root.querySelector('.tree-selection').hidden, true);
  click('b'); assert.deepEqual(switched, ['a', 'b']);
});

test('侧栏树悬停与右键：悬停不弹出悬浮简介，右键正常回调且 Shift 右键放行', (t) => {
  const h = domHarness(t); const menus = []; const { root } = treeFixture(h, { onOpenSessionContextMenu: (item) => { menus.push(item); } });
  const item = root.querySelector('[data-session="a"]'); const path = [item.querySelector('.title'), item, root, root.host];
  h.emit(h.doc, 'pointerover', { target: root.host, path, relatedTarget: null }); h.tick(1000);
  assert.equal(h.timers.size, 0); assert.equal(h.root('agy-prism-l2-sidebar-hover-card'), undefined);
  const event = h.emit(root, 'contextmenu', { target: item.querySelector('.title'), clientX: 88, clientY: 123 });
  assert.equal(event.defaultPrevented, true); assert.deepEqual(menus, [{ conversationId: 'a', title: '会话 a', clientX: 88, clientY: 123 }]);
  assert.equal(h.emit(root, 'contextmenu', { target: item, shiftKey: true }).defaultPrevented, false); assert.equal(menus.length, 1);
});

test('侧栏树拖拽：直接多选拖入深层与未分组、同目录排序、标签及三格投放并延时收起', async (t) => {
  const h = domHarness(t); const drops = []; let refreshes = 0;
  const { root } = treeFixture(h, { onDropAction: (action) => { drops.push(action); }, onRequestRefresh: () => { refreshes++; } });
  h.emit(root, 'click', { target: root.querySelector('[data-session="a"]'), metaKey: true });
  h.emit(root, 'click', { target: root.querySelector('[data-session="b"]'), ctrlKey: true });
  const transfer = { data: {}, setData(type, value) { this.data[type] = value; }, setDragImage(node) { this.image = node; } };
  const start = () => h.emit(root, 'dragstart', { target: root.querySelector('[data-session="a"]'), dataTransfer: transfer });
  const drop = (element, host = root.host) => {
    const args = { target: host, path: [element, element.parentNode, host], dataTransfer: transfer, clientY: 999 };
    assert.equal(h.emit(h.doc, 'dragover', args).defaultPrevented, true); assert.equal(element.dataset.dropActive, 'true');
    h.emit(h.doc, 'drop', args); assert.equal(element.hasAttribute('data-drop-active'), false);
  };
  start(); assert.deepEqual(JSON.parse(transfer.data['application/x-agy-prism-sidebar']).conversationIds, ['a', 'b']);
  assert.match(transfer.image.textContent, /移动 2 条对话/); drop(root.querySelector('[data-session="c"]'));
  assert.deepEqual(drops.at(-1).orderedIds, ['c', 'a', 'b']);
  start(); drop(root.querySelector('[data-drop-kind="folder"][data-folder="sub"]')); assert.equal(drops.at(-1).folderId, 'sub'); assert.equal(drops.at(-1).projectKey, 'home-repo');
  start(); drop(root.querySelector('[data-drop-kind="folder"][data-folder=""][data-project="uuid-home"]')); assert.equal(drops.at(-1).folderId, null);
  start(); drop(root.querySelector('[data-drop-kind="tag"]')); assert.equal(drops.at(-1).type, 'add_tag'); assert.equal(drops.at(-1).tagId, 'urgent');
  for (const action of ['quote_summary', 'pin_or_archive', 'export_md']) {
    start(); const zone = h.root(sidebar.DROPZONE_HOST_ID); assert.equal(zone.querySelectorAll('[data-dock-action]').length, 3);
    drop(zone.querySelector(`[data-dock-action="${action}"]`), zone.host); assert.equal(drops.at(-1).type, action);
    assert.equal(zone.querySelector('.dropzone').dataset.closing, 'true'); h.tick(119); h.emit(h.doc, 'dragend'); assert.ok(h.root(sidebar.DROPZONE_HOST_ID));
    h.tick(1); assert.equal(h.root(sidebar.DROPZONE_HOST_ID), undefined);
  }
  start(); const foreign = root.querySelector('[data-drop-kind="folder"][data-folder="foreign"]');
  assert.equal(h.emit(h.doc, 'dragover', { target: root.host, path: [foreign, root.host], dataTransfer: transfer }).defaultPrevented, false);
  h.emit(h.doc, 'dragend'); h.tick(120); await flush(); assert.equal(refreshes, 7);
});

test('侧栏树卸载：独立开关、分类开关、迟到观察回调及 dispose 清空全部计时器和 Shadow Host', async (t) => {
  const h = domHarness(t); const { controller, root } = treeFixture(h, { edgeDockEnabled: true });
  assert.ok(h.observers.some((observer) => observer.active)); assert.ok(h.resizeObservers.some((observer) => observer.active));
  controller.updateOptions({ sidebarTreeEnabled: false }); assert.equal(h.root(sidebar.SIDEBAR_TREE_HOST_ID), undefined); assert.ok(h.resizeObservers.every((observer) => !observer.active));
  assert.ok(h.observers.every((observer) => !observer.active));
  controller.updateOptions({ sidebarTreeEnabled: true }); assert.ok(h.root(sidebar.SIDEBAR_TREE_HOST_ID));
  controller.updateOptions({ taxonomyEnabled: false }); assert.equal(h.root(sidebar.SIDEBAR_TREE_HOST_ID), undefined); assert.ok(h.resizeObservers.every((observer) => !observer.active));
  controller.updateOptions({ taxonomyEnabled: true }); const tree = h.root(sidebar.SIDEBAR_TREE_HOST_ID);
  controller.openSwitcher(); controller.toggleEdgeDock(true);
  const item = tree.querySelector('[data-session="a"]');
  const transfer = { setData() {}, setDragImage() {} }; h.emit(tree, 'dragstart', { target: item, dataTransfer: transfer });
  h.emit(h.doc, 'dragend'); assert.equal(h.timers.size, 1);
  h.observers.at(-1).callback([{ target: h.doc.body }]); controller.dispose(); controller.destroy();
  for (const observer of h.resizeObservers) observer.callback(); await flush(); h.tick(1000);
  assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0); assert.ok(h.observers.every((observer) => !observer.active)); assert.ok(h.resizeObservers.every((observer) => !observer.active));
  assert.equal(h.doc.body.querySelectorAll('[id^="agy-prism-"]').length, 0);
  assert.equal(root.host.isConnected, false); controller.setSidebarViewMode('tree'); controller.syncSidebarTreeGeometry(); assert.equal(h.root(sidebar.SIDEBAR_TREE_HOST_ID), undefined);
});

test('项目改名：显示名映射与历史 workspace 不同时仍归并目录、搜索当前项目与递归路径', () => {
  const projectLabels = { uuid: '新的友好名' };
  const folders = [folder('root', null, { projectKey: 'uuid' }), folder('old', 'root', { projectKey: 'home-repo' }), folder('empty', 'root', { projectKey: 'home-repo' })];
  const items = [session('modern', { projectKey: 'uuid', workspace: 'home-repo', folderId: 'old' }), session('legacy', { workspace: 'home-repo', folderId: 'old' })];
  const store = taxonomy({ folders });
  for (const query of ['@新的友好名', '@home-repo', '新的友好名', 'home-repo', '@current /root/old']) {
    assert.equal(filterAndRankSessions(items, store, query, 'home-repo', projectLabels).length, 2);
  }
  const groups = buildSidebarProjectGroups(folders, items, { projectLabels, activeProject: 'home-repo' });
  assert.equal(groups.length, 1); assert.equal(groups[0].projectKey, 'uuid'); assert.equal(groups[0].label, '新的友好名');
  assert.equal(groups[0].isActive, true); assert.equal(groups[0].tree.roots[0].totalSessionCount, 2);
  assert.equal(groups[0].tree.roots[0].children.length, 2);
  const filtered = buildSidebarProjectGroups(folders, items, { projectLabels, activeProject: 'home-repo', filterQuery: '@current empty' });
  assert.equal(filtered.length, 1); assert.equal(filtered[0].tree.roots[0].children[0].id, 'empty');
  assert.equal(resolveProjectDisplayName('toString', {}), 'toString');
  assert.equal(filterAndRankSessions([session('named', { workspace: 'toString' })], null, '@toString').length, 1);
});

test('目录裁剪回归：含非命中会话的兄弟目录和根目录均被移除', () => {
  const folders = [folder('root'), folder('hit', 'root'), folder('unrelated', 'root'), folder('other-root')];
  const items = [session('hit', { folderId: 'hit', title: 'needle' }), session('miss', { folderId: 'unrelated', title: 'other' }), session('miss-root', { folderId: 'other-root', title: 'other' })];
  const tree = buildSidebarProjectGroups(folders, items, { filterQuery: 'needle' })[0].tree;
  assert.equal(tree.totalSessionCount, 1); assert.deepEqual(tree.roots.map((item) => item.id), ['root']);
  assert.deepEqual(tree.roots[0].children.map((item) => item.id), ['hit']); assert.equal(tree.roots[0].totalSessionCount, 1);
});

test('侧栏树折叠：浏览器初次 toggle 不污染偏好，切换活跃项目和过滤后只尊重手动操作', (t) => {
  const h = domHarness(t); const { controller, root } = treeFixture(h);
  controller.setProjectScope('all');
  const notifyInitialToggles = () => { for (const details of root.querySelectorAll('details[open]')) h.emit(root, 'toggle', { target: details }); };
  notifyInitialToggles(); controller.setData({ activeProject: 'other' });
  assert.equal(root.querySelector('[data-project-group="uuid-home"]').open, false); assert.equal(root.querySelector('[data-project-group="other"]').open, true);
  const home = root.querySelector('[data-project-group="uuid-home"]'); home.open = true; h.emit(root, 'toggle', { target: home });
  const input = root.querySelector('[data-tree-search]'); input.value = '@home-repo'; h.emit(root, 'input', { target: input }); notifyInitialToggles();
  input.value = ''; h.emit(root, 'input', { target: input }); notifyInitialToggles(); controller.setData({ activeProject: 'other' });
  assert.equal(root.querySelector('[data-project-group="uuid-home"]').open, true); assert.equal(root.querySelector('[data-project-group="other"]').open, true);
});

test('侧栏树新建会话快捷按钮：项目、分区与未分组行内按钮精确传递归属参数', (t) => {
  const h = domHarness(t); const created = [];
  const { controller, root } = treeFixture(h, { onNewSession: (item) => created.push(item) });
  controller.setProjectScope('all');
  const projBtn = root.querySelector('[data-project-group="uuid-home"]').querySelector('summary').querySelector('[data-tree-action="new-session"]');
  const folderBtn = root.querySelector('[data-folder-node="sub"]').querySelector('summary').querySelector('[data-tree-action="new-session"]');
  const ungroupedBtn = root.querySelector('[data-ungrouped="uuid-home"]').querySelector('summary').querySelector('[data-tree-action="new-session"]');
  assert.ok(projBtn && folderBtn && ungroupedBtn);
  h.emit(root, 'click', { target: projBtn });
  h.emit(root, 'click', { target: folderBtn });
  h.emit(root, 'click', { target: ungroupedBtn });
  assert.deepEqual(created, [
    { projectKey: 'uuid-home', folderId: null },
    { projectKey: 'home-repo', folderId: 'sub', folderName: '即可' },
    { projectKey: 'uuid-home', folderId: null }
  ]);
});

test('侧栏树拖拽回归：同步分类回执保留拖拽源，松手后补绘，改名工作区别名可投放', async (t) => {
  const h = domHarness(t); const drops = []; const fixture = treeFixture(h); const { controller, data, root } = fixture;
  controller.setData({ projectLabels: { 'uuid-home': '新显示名', other: '其他项目' } });
  controller.updateOptions({ onDropAction: (action) => {
    drops.push(action);
    controller.setData({ taxonomy: { ...data.taxonomy, sessions: { a: { conversationId: 'a', folderId: null, updatedAtMs: 99 } } } });
  } });
  const item = root.querySelector('[data-session="a"]'); const transfer = { setData() {}, setDragImage() {} };
  h.emit(root, 'dragstart', { target: item, dataTransfer: transfer }); controller.setData({}); assert.equal(root.querySelector('[data-session="a"]'), item);
  const target = root.querySelector('[data-drop-kind="folder"][data-folder=""][data-project="uuid-home"]');
  // 历史抽屉仍可能把 workspace 名作为投放键，解析层必须接受同项目旧别名。
  target.dataset.project = 'home-repo';
  const args = { target: root.host, path: [target, root.host], dataTransfer: transfer };
  assert.equal(h.emit(h.doc, 'dragover', args).defaultPrevented, true); h.emit(h.doc, 'drop', args); await flush();
  assert.equal(drops[0].folderId, null); assert.equal(drops[0].projectKey, 'uuid-home');
  assert.equal(root.querySelector('[data-session="a"]').closest('[data-ungrouped]').dataset.ungrouped, 'uuid-home');
});

test('侧栏树历史目录投放：输出目录原始项目键，真实分类服务接受并更新归属', async (t) => {
  const { assignSessionTaxonomy } = await importTs('src/core/session-taxonomy.ts');
  const h = domHarness(t); const drops = []; const { controller, data, root } = treeFixture(h);
  let store = data.taxonomy;
  controller.updateOptions({ onDropAction: (action) => {
    drops.push(action); store = assignSessionTaxonomy(store, action.conversationIds[0], { folderId: action.folderId, projectKey: action.projectKey }).store;
    controller.setData({ taxonomy: store });
  } });
  const transfer = { setData() {}, setDragImage() {} };
  h.emit(root, 'dragstart', { target: root.querySelector('[data-session="plain"]'), dataTransfer: transfer });
  const target = root.querySelector('[data-drop-kind="folder"][data-folder="sub"]');
  const args = { target: root.host, path: [target, root.host], dataTransfer: transfer };
  assert.equal(h.emit(h.doc, 'dragover', args).defaultPrevented, true); h.emit(h.doc, 'drop', args); await flush();
  assert.equal(drops[0].projectKey, 'home-repo'); assert.equal(store.sessions.plain.folderId, 'sub');
  assert.equal(root.querySelector('[data-session="plain"]').closest('[data-folder-node]').dataset.folderNode, 'sub');
});

// 通过渲染后的样式声明验证视觉契约；交互一律走注册的事件处理器。
function cssRule(root, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = root.querySelector('style').textContent.replace(/\/\*[\s\S]*?\*\//g, '').match(new RegExp('(?:^|})\\s*' + escaped + '\\{([^}]*)\\}'));
  assert.ok(match, `缺少样式规则：${selector}`); return match[1];
}

function cssDeclarations(root, selector) {
  return Object.fromEntries(cssRule(root, selector).split(';').filter(Boolean).map((declaration) => {
    const colon = declaration.indexOf(':'); return [declaration.slice(0, colon), declaration.slice(colon + 1)];
  }));
}

function treeKey(h, root, key, target = root.activeElement, extra = {}) {
  return h.emit(h.doc, 'keydown', { key, target: root.host, path: [target, root, root.host], ...extra });
}

test('顶部页签切换零漂移回归：统一盒模型、原生透明页签顶栏、2px 激活短线与右靠定位按钮', (t) => {
  const h = domHarness(t); const { root } = treeFixture(h);
  assert.equal(cssRule(root, '*'), 'box-sizing:border-box');
  assert.deepEqual(cssDeclarations(root, '.tree-toolbar'), {
    '--nt-edge': '18px', '--nt-right': '18px',
    position: 'relative', height: 'var(--toolbar-height,29px)', 'min-height': 'var(--toolbar-height,29px)',
    padding: '0 var(--toolbar-pad-right,52px) 0 var(--toolbar-pad-left,64px)', display: 'flex',
    'align-items': 'stretch', 'justify-content': 'space-between', gap: '6px',
    background: 'transparent', 'pointer-events': 'none',
  });
  assert.deepEqual(cssDeclarations(root, '.sidebar-tree[data-mode=native] .tree-toolbar'), {
    background: 'transparent', 'pointer-events': 'none',
  });
  assert.equal(cssRule(root, '.sidebar-tree[data-mode=native]'), 'background:transparent');
  assert.equal(cssRule(root, '.sidebar-tree[data-mode=native] .tree-panel'), 'display:none');
  assert.equal(cssRule(root, '.sidebar-tree[data-mode=tree] .tree-toolbar'), 'display:none');
  assert.equal(cssDeclarations(root, '.pt-bar').height, '49px');
  assert.equal(cssDeclarations(root, '.pt-tabs').height, '37px');
  assert.equal(cssDeclarations(root, '.pt-project-name')['font-size'], '14px');
  assert.equal(cssDeclarations(root, '.pt-project-name')['font-weight'], '500');
  assert.equal(cssDeclarations(root, '.pt-project-name')['line-height'], '20px');
  assert.equal(cssDeclarations(root, '.pt-project-name')['letter-spacing'], '-.1px');
  assert.equal(cssDeclarations(root, '.pt-brand').width, '19px');
  assert.equal(cssDeclarations(root, '.pt-brand').height, '19px');
  assert.equal(root.querySelector('.tree-footer'), null);
  assert.equal(cssDeclarations(root, '.tree-selection').bottom, '8px');
  assert.doesNotMatch(root.querySelector('style').textContent, /\.tree-footer\b/);
  assert.doesNotMatch(root.querySelector('style').textContent, /\.tree-hint\b/);
  const tablist = cssDeclarations(root, '.tree-toolbar [role=tablist]');
  assert.equal(tablist.display, 'inline-flex'); assert.equal(tablist.gap, '18px');
  assert.equal(tablist.background, 'transparent'); assert.equal(tablist['border-radius'], '0');
  assert.equal(tablist['pointer-events'], 'auto');
  const activeBar = cssDeclarations(root, '.tree-toolbar [role=tab][aria-selected=true]::after');
  assert.equal(activeBar.height, '2px'); assert.equal(activeBar.background, 'var(--nt-tab-line)');
  const locateBtnCss = cssDeclarations(root, '.tree-toolbar .tree-locate-btn');
  assert.equal(locateBtnCss['margin-left'], 'auto'); assert.equal(locateBtnCss['pointer-events'], 'auto');
  const modeGroupCss = cssDeclarations(root, '.tree-mode-group');
  assert.equal(modeGroupCss['pointer-events'], 'none', '中段空白区域保持透传不拦截宿主事件');
  const toggleBtn = root.querySelector('[data-tree-action="toggle-filter"]');
  assert.equal(toggleBtn.getAttribute('aria-expanded'), 'false');
  assert.equal(toggleBtn.getAttribute('aria-controls'), 'tree-filter');
  for (const act of ['toggle-filter', 'locate-current', 'toggle-options-menu', 'toggle-running', 'toggle-status-menu', 'collapse-all']) {
    assert.ok(root.querySelector('.tree-header').querySelector(`[data-tree-action="${act}"]`), `顶栏缺少 ${act} 控件`);
  }
});

test('顶部页签切换零漂移回归：切换模式及增删 0/1/12 个分区保持双 Tab 恒定并完整清理', (t) => {
  const h = domHarness(t); const anchor = nativeSidebar(h); const nativeHtml = anchor.innerHTML; const nativeStyle = anchor.style.cssText;
  const controller = new sidebar.SidebarSwitcherController({ sidebarBadgesEnabled: false, defaultSidebarViewMode: 'native',
    initialData: { activeProject: 'prism', sessions: [session('a')], taxonomy: taxonomy() } });
  h.cleanup.push(() => controller.dispose());
  const root = h.root(sidebar.SIDEBAR_TREE_HOST_ID); const host = root.host;
  const initialTabHtml = root.querySelector('[role="tablist"]').innerHTML.replace(/ aria-selected="(?:true|false)"/g, '');
  for (const width of [256, 456]) {
    anchor.rect = { ...anchor.rect, width, right: anchor.rect.left + width }; h.resizeObservers[0].callback();
    for (const mode of ['native', 'tree', 'native']) {
      h.emit(root, 'click', { target: root.querySelector(`[data-view-mode="${mode}"]`) });
      for (const count of [0, 1, 12, 1, 0]) {
        controller.setData({ taxonomy: taxonomy({ folders: Array.from({ length: count }, (_, index) => folder(`分区${index}`)) }) });
        const tablist = root.querySelector('[role="tablist"]'); const tabs = tablist.querySelectorAll('[role="tab"]');
        assert.equal(controller.getSidebarViewMode(), mode); assert.equal(root.querySelector('.sidebar-tree').dataset.mode, mode);
        assert.equal(tablist.getAttribute('aria-label'), '切换会话视图'); assert.deepEqual(tablist.childNodes, tabs);
        assert.equal(tabs[0].getAttribute('aria-label'), '原生列表');
        assert.equal(tabs[0].querySelector('.tab-label-full').textContent, '原生列表');
        assert.equal(tabs[0].querySelector('.tab-label-short').textContent, '列表');
        assert.equal(tabs[1].getAttribute('aria-label'), '分区');
        assert.ok(tabs.every((tab) => tab.querySelector('svg.view-tab-ico')), '每个切换标签应配语义线性图标');
        assert.equal(root.querySelectorAll('.tree-hint').length, 0);
        // 选中态是唯一允许变化的属性，文本与子节点不随模式和分区数量变化。
        assert.equal(tablist.innerHTML.replace(/ aria-selected="(?:true|false)"/g, ''), initialTabHtml);
        for (const tab of tabs) assert.equal(tab.getAttribute('aria-selected'), String(tab.dataset.viewMode === mode));
        assert.equal(root.querySelectorAll('[data-folder-node]').length, count);
        assert.deepEqual([host.style.left, host.style.top, host.style.width], ['14.5px', '82.25px', `${width}px`]);
        assert.equal(host.style.height, mode === 'native' ? '29px' : '610.5px'); assert.equal(host.style.pointerEvents, 'none');
      }
    }
  }
  assert.equal(anchor.innerHTML, nativeHtml); assert.equal(anchor.style.cssText, nativeStyle);
  controller.setSidebarViewMode('tree');
  assert.ok(h.listenerCount() > 0);
  controller.dispose(); assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0); assert.equal(h.root(sidebar.SIDEBAR_TREE_HOST_ID), undefined);
  assert.ok(h.observers.every((observer) => !observer.active)); assert.ok(h.resizeObservers.every((observer) => !observer.active));
  h.tick(1000); h.emit(h.win, 'resize'); assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0);
});

test('顶部页签切换零漂移回归：解析 CSS 验证 256–456px 全宽区间四级压缩与宿主右侧按钮避让', (t) => {
  const h = domHarness(t); const { controller, root } = treeFixture(h);
  const toolbar = cssDeclarations(root, '.tree-toolbar'); const native = cssDeclarations(root, '.sidebar-tree[data-mode=native] .tree-toolbar');
  const parseCssPx = (value) => {
    const varFallback = /var\([^,]+,\s*([0-9.]+)px\)/.exec(value);
    return varFallback ? parseFloat(varFallback[1]) : parseFloat(value);
  };
  const style = { ...toolbar, ...native };
  const [top, right, bottom, left] = style.padding.split(' ').map(parseCssPx);
  assert.deepEqual([top, right, bottom, left], [0, 52, 0, 64]);
  assert.equal(style['justify-content'], 'space-between');
  assert.equal(style['pointer-events'], 'none');
  // 256–456px 全区间校验中段可用宽度均覆盖对应压缩档位，永不覆盖右侧原生按钮
  for (let width = 256; width <= 456; width += 2) {
    const c = sidebar.resolveSidebarHeaderClearance(null, { left: 0, right: width, top: 0, width, height: 600 });
    const required = { full: 176, short: 136, icon: 82, tight: 68 }[c.compactTier];
    assert.ok(c.padLeft + required <= width - c.padRight, `width=${width} tier=${c.compactTier} 不应侵入右侧按钮`);
  }
  controller.dispose(); assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0);
});

test('旗舰侧栏：原生透明避让、定稿页签顶栏与两行树顶栏、对称中轴对齐、矢量图标与相对时间', (t) => {
  const h = domHarness(t); const { controller, root, data, anchor } = treeFixture(h, { themeMode: 'aurora' });
  const nativeHtml = anchor.innerHTML;
  assert.match(root.querySelector('style').textContent, /--sidebar-bg:#0c1224;/);
  assert.match(cssRule(root, '.sidebar-tree'), /background:transparent/);
  assert.match(cssRule(root, '.tree-toolbar'), /background:transparent;pointer-events:none/);
  assert.match(cssRule(root, '.tree-panel'), /background-color:var\(--pt-paper\);background-image:none;.*pointer-events:auto/);
  assert.doesNotMatch(cssRule(root, '.sidebar-tree'), /border-radius/);
  assert.doesNotMatch(cssRule(root, '.tree-toolbar'), /border-bottom:/);
  controller.setSidebarViewMode('native');
  assert.equal(root.host.style.height, '29px'); assert.equal(root.host.style.pointerEvents, 'none');
  assert.match(cssRule(root, '.sidebar-tree[data-mode=native]'), /background:transparent/);
  const native = cssRule(root, '.sidebar-tree[data-mode=native] .tree-toolbar');
  assert.equal(native, 'background:transparent;pointer-events:none');
  const tablist = cssRule(root, '.tree-toolbar [role=tablist]');
  for (const property of ['display:inline-flex', 'align-items:stretch', 'gap:18px', 'background:transparent', 'pointer-events:auto']) assert.ok(tablist.includes(property), property);
  assert.match(cssRule(root, '.tree-toolbar [role=tab][aria-selected=true]'), /color:var\(--nt-accent\).*font-weight:600/);
  assert.match(cssRule(root, '.tree-toolbar [role=tab][aria-selected=true]::after'), /height:2px.*background:var\(--nt-tab-line\)/);
  controller.setSidebarViewMode('tree');
  assert.equal(root.querySelector('[data-tree-action="toggle-filter"]').querySelector('svg').getAttribute('width'), '17');
  assert.equal(root.querySelector('[data-pt-fold="true"]').querySelector('svg').getAttribute('width'), '16');
  assert.equal(cssDeclarations(root, '.tree-scroll .pt-section>summary.pt-heading').height, '34px');
  const actions = cssRule(root, '.tree-actions');
  for (const property of ['position:absolute', 'top:50%', 'transform:translateY(-50%)', 'pointer-events:none']) assert.ok(actions.includes(property));
  const actionButtons = root.querySelectorAll('.tree-actions').flatMap((bar) => bar.children);
  assert.ok(actionButtons.length >= 6);
  for (const button of actionButtons) {
    const svg = button.querySelector('svg');
    assert.ok(svg, `动作按钮 ${button.dataset.treeAction} 缺少 SVG 图标`);
    assert.equal(button.textContent, '', `动作按钮 ${button.dataset.treeAction} 不应混入裸文本符号`);
    assert.deepEqual(button.childNodes, [svg]);
  }
  for (const node of root.querySelectorAll('[data-folder-node]')) {
    const summary = node.querySelector('summary'); assert.equal(summary.dataset.hasActions, 'true');
    assert.equal(summary.querySelector('.tree-chevron').getAttribute('width'), '16');
    for (const icon of summary.querySelector('.folder-icons').querySelectorAll('svg')) assert.ok(['15', '17'].includes(icon.getAttribute('width')));
  }
  assert.match(cssRule(root, '.tree-session[data-current=true]'), /color:var\(--pt-active-fg\);background:var\(--pt-active-bg\)/);
  const now = new Date(2026, 10, 28, 15).getTime(); t.mock.method(Date, 'now', () => now);
  const age = { a: 0, b: 5 * 60_000, c: 7 * 3600_000, plain: 3 * 86400_000 };
  controller.setData({ sessions: data.sessions.map((item) => ({ ...item, updatedAtMs: now - (age[item.conversationId] ?? 0) })) });
  for (const [id, time] of Object.entries({ a: '刚刚', b: '5m', c: '08:00', plain: '3天前' })) assert.equal(root.querySelector(`[data-session="${id}"]`).querySelector('.session-time').textContent, time);
  assert.equal(anchor.innerHTML, nativeHtml); assert.equal(h.timers.size, 0);
});

test('#125 / #149 选中态：定稿淡靛蓝当前行、左中轴竖条、柔和多选及快捷弹窗高亮隔离', (t) => {
  const h = domHarness(t); const { controller, root } = treeFixture(h);
  const css = root.querySelector('style').textContent;
  const current = '.tree-session[data-current=true]'; const selected = '.tree-session[aria-selected=true]';
  const hover = `${current}:hover`;
  assert.equal(cssDeclarations(root, '.tree-session').position, 'relative');
  assert.equal(cssDeclarations(root, '.tree-session')['min-height'], 'var(--rh)');
  assert.equal(cssDeclarations(root, '.tree-session')['border-radius'], '7px');
  assert.equal(cssDeclarations(root, '.tree-session:hover').background, 'var(--pt-hover)');
  assert.equal(cssDeclarations(root, current).background, 'var(--pt-active-bg)');
  assert.equal(cssDeclarations(root, current).color, 'var(--pt-active-fg)');
  assert.match(cssRule(root, `${current}::before`), /width:3px;height:13px;background:var\(--pt-active-bar\)/);
  assert.match(cssRule(root, `${current} .title`), /color:var\(--pt-active-fg\);font-weight:500/);
  assert.match(cssDeclarations(root, selected).background, /color-mix\(in srgb,var\(--pt-accent\)/);
  assert.equal(cssDeclarations(root, selected)['box-shadow'], undefined);
  assert.equal(cssDeclarations(root, hover).background, 'var(--pt-active-hover)');
  assert.match(cssDeclarations(root, `${selected}:hover`).background, /color-mix\(in srgb,var\(--pt-accent\)/);
  // 同等优先级依靠后声明覆盖；当前标识层级高于多选态与悬停态。
  assert.ok(css.indexOf('.tree-session{') > css.indexOf('.session-row{'));
  assert.ok(css.indexOf('.tree-session:hover{') > css.indexOf('button:hover{'));
  assert.ok(css.indexOf(`${current}{`) > css.indexOf('.tree-session:hover{'));
  assert.ok(css.indexOf(`${selected}{`) > css.indexOf('.session-row[aria-selected=true]{'));
  assert.ok(css.indexOf(`${selected}{`) < css.indexOf(`${current}{`));
  assert.ok(css.indexOf(`${hover}{`) > css.indexOf(`${selected}{`));
  const row = (id) => root.querySelector(`[data-session="${id}"]`);
  assert.equal(row('b').dataset.current, 'true'); assert.equal(row('b').getAttribute('aria-selected'), 'false');
  h.emit(root, 'click', { target: row('a') });
  assert.equal(row('a').getAttribute('aria-selected'), 'true'); assert.equal(row('a').dataset.current, 'false');
  h.emit(root, 'click', { target: row('b'), metaKey: true });
  assert.deepEqual(root.querySelectorAll('.tree-session').filter((item) => item.getAttribute('aria-selected') === 'true').map((item) => item.dataset.session), ['a', 'b']);
  assert.equal(row('b').dataset.current, 'true');
  for (const id of ['a', 'b']) assert.ok(row(id).classList.contains('session-row'));
  controller.openSwitcher(); const switcher = h.root(sidebar.QUICK_SWITCHER_HOST_ID);
  assert.equal(switcher.querySelector('.tree-session'), null);
  assert.match(cssDeclarations(switcher, '.session-row[aria-selected=true]').background, /color-mix\(in srgb,var\(--accent\)/);
  assert.match(cssDeclarations(switcher, '.session-row[aria-selected=true]')['border-color'], /color-mix\(in srgb,var\(--accent\)/);
  assert.equal(cssDeclarations(switcher, '.session-row[aria-selected=true]')['box-shadow'], undefined);
});

test('#125 树形缩进：定稿统一列宽变量、子目录短弯线与内联微卡片零溢出', (t) => {
  const h = domHarness(t); const { controller, root } = treeFixture(h, { onCreateFolder: () => {} });
  controller.setProjectScope('all');
  const branch = cssDeclarations(root, '.tree-scroll .folder,.tree-scroll .ungrouped');
  const panel = cssDeclarations(root, '.tree-panel');
  const row = cssDeclarations(root, '.tree-session');
  const editor = cssDeclarations(root, '.tree-editor');
  assert.equal(branch['border-left'], '0');
  assert.equal(panel['--edge'], '18px');
  assert.equal(panel['--inset'], '10px');
  assert.equal(panel['--title-x'], '44px');
  assert.equal(panel['--step'], '10px');
  assert.equal(panel['--deep-step'], '14px');
  assert.equal(row.width, 'calc(100% - var(--row-left) - var(--inset))');
  assert.match(cssRule(root, '.tree-scroll .pt-sub-node>.tree-session::after'), /border-width:0 0 1px 1px;border-bottom-left-radius:6px/);
  assert.equal(editor.width, 'calc(100% - 2 * var(--inset))');
  assert.equal(cssRule(root, '*'), 'box-sizing:border-box');
  assert.equal(root.querySelector('[data-folder-node="sub"]').parentNode, root.querySelector('[data-folder-node="root"]'));
  assert.equal(root.querySelector('[data-session="a"]').parentNode, root.querySelector('[data-folder-node="sub"]'));
  assert.equal(root.querySelector('[data-session="plain"]').parentNode, root.querySelector('[data-ungrouped="uuid-home"]'));
  // 项目通过行内加号创建，分区通过 Finder 菜单创建子分区，内联微卡片始终挂载在目标容器 summary 之后
  const projectGroup = root.querySelector('[data-project-group="uuid-home"]');
  h.emit(root, 'click', { target: projectGroup.querySelector('[data-tree-action="create"]') });
  let form = root.querySelector('.tree-editor');
  assert.equal(form.parentNode, projectGroup); assert.equal(projectGroup.querySelector('summary').nextSibling, form);
  h.emit(root, 'click', { target: form.querySelector('[data-tree-action="cancel-editor"]') });
  for (const folderId of ['root', 'sub']) {
    const container = root.querySelector(`[data-folder-node="${folderId}"]`);
    h.emit(root, 'click', { target: container.querySelector('[data-tree-action="folder-menu"]') });
    h.emit(root, 'click', { target: root.querySelector('.folder-action-menu').querySelector(`[data-tree-action="create"][data-folder-id="${folderId}"]`) });
    form = root.querySelector('.tree-editor');
    assert.equal(form.parentNode, container); assert.equal(container.querySelector('summary').nextSibling, form);
    h.emit(root, 'click', { target: form.querySelector('[data-tree-action="cancel-editor"]') });
  }
});

test('定稿搜索栏：顶栏第一行原地替换、点 🔍 或按 / 展开、高亮与 Esc 退出还原', (t) => {
  const h = domHarness(t); const { controller, root } = treeFixture(h);
  controller.setProjectScope('all');
  const filter = root.querySelector('#tree-filter');
  const input = root.querySelector('[data-tree-search]');
  const toggle = root.querySelector('[data-tree-action="toggle-filter"]');
  const closeBtn = root.querySelector('[data-tree-action="close-search"]');
  assert.equal(filter.hidden, true); assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(root.querySelector('.pt-project').hidden, false);
  h.emit(root, 'click', { target: toggle.querySelector('svg') });
  assert.equal(filter.hidden, false); assert.equal(root.querySelector('.pt-project').hidden, true);
  assert.equal(root.activeElement, input); assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  h.emit(root, 'click', { target: closeBtn });
  assert.equal(filter.hidden, true); assert.equal(root.querySelector('.pt-project').hidden, false);
  const summary = root.querySelector('summary'); summary.focus();
  assert.equal(treeKey(h, root, '/').defaultPrevented, true); assert.equal(filter.hidden, false); assert.equal(root.activeElement, input);
  input.value = '会话 b'; h.emit(root, 'input', { target: input });
  assert.equal(root.querySelectorAll('[data-session]').length, 1);
  assert.ok(root.querySelector('.pt-resultline'));
  assert.ok(root.querySelector('[data-session="b"]').innerHTML.includes('<mark>'));
  assert.equal(treeKey(h, root, 'Escape', input, { isComposing: true }).defaultPrevented, false); assert.equal(input.value, '会话 b');
  assert.equal(treeKey(h, root, 'Escape', input).defaultPrevented, true);
  assert.equal(input.value, ''); assert.equal(filter.hidden, true); assert.equal(root.activeElement, toggle);
  assert.equal(root.querySelectorAll('[data-session]').length, 5);
  assert.equal(h.emit(h.doc, 'keydown', { key: '/', target: h.doc.body }).defaultPrevented, false); assert.equal(filter.hidden, true);
});

test('分区禁用双击误触：双击分区名不新建也不重命名，新建由按钮/右键纳管，Finder 菜单重命名可用', async (t) => {
  const h = domHarness(t); const created = []; const renamed = [];
  const { controller, root } = treeFixture(h, {
    onNewSession: (value) => { created.push(value); },
    onRenameFolder: (value) => { renamed.push(value); },
  });
  const folderNode = root.querySelector('[data-folder-node="sub"]'); const name = folderNode.querySelector('.folder-name');
  assert.equal(h.emit(root, 'click', { target: name, detail: 1 }).defaultPrevented, true);
  assert.equal(folderNode.open, false); assert.equal(folderNode.dataset.renderedOpen, 'false'); assert.ok(controller.closedFolders.has('sub'));
  // 双击分区与未分组名称均不再触发新建会话或打开重命名编辑器
  assert.equal(h.emit(root, 'dblclick', { target: name, detail: 2 }).defaultPrevented, false);
  const ungroupedName = root.querySelector('[data-ungrouped="uuid-home"]').querySelector('.folder-name');
  assert.equal(h.emit(root, 'dblclick', { target: ungroupedName, detail: 2 }).defaultPrevented, false);
  await flush();
  assert.equal(created.length, 0);
  assert.equal(root.querySelector('.tree-editor'), null);
  // 通过悬停新建图标按钮可正常新建会话
  const newBtn = folderNode.querySelector('button[data-tree-action="new-session"]');
  h.emit(root, 'click', { target: newBtn }); await flush();
  assert.deepEqual(created, [{ projectKey: 'home-repo', folderId: 'sub', folderName: '即可' }]);
  // 通过 Finder 更多菜单重命名仍可正常编辑并保存分区名称
  h.emit(root, 'click', { target: folderNode.querySelector('button[data-tree-action="folder-menu"]') });
  h.emit(root, 'click', { target: root.querySelector('.folder-action-menu').querySelector('[data-tree-action="rename"][data-folder-id="sub"]') });
  const editor = root.querySelector('.tree-editor'); const input = editor.querySelector('input');
  assert.equal(editor.parentNode, folderNode); assert.equal(editor.dataset.editor, 'rename');
  assert.equal(input.value, '即可');
  input.value = '按钮新名称'; h.emit(root, 'submit', { target: editor }); await flush();
  assert.deepEqual(renamed, [{ folderId: 'sub', name: '按钮新名称', projectKey: 'home-repo' }]);
  assert.equal(root.querySelector('.tree-editor'), null);
});

test('Wave 2B 分区单击：文字、箭头、图标和空白同步翻转，按钮与非左键不翻转，原生 toggle 兼容键盘', (t) => {
  const h = domHarness(t); const { controller, root } = treeFixture(h, { onRenameFolder() {} });
  controller.setProjectScope('all');
  for (const selector of ['[data-folder-node="sub"]', '[data-project-group="uuid-home"]', '[data-ungrouped="uuid-home"]']) {
    const details = root.querySelector(selector); const summary = details.querySelector('summary');
    for (const target of [summary.querySelector('.folder-name,.project-name'), summary.querySelector('.tree-chevron'), summary, summary.querySelector('.count')]) {
      const before = details.open;
      assert.equal(h.emit(root, 'click', { target }).defaultPrevented, true);
      assert.equal(details.open, !before); assert.equal(details.dataset.renderedOpen, String(!before));
      if (details.dataset.folderNode) assert.equal(controller.closedFolders.has(details.dataset.folderNode), before);
      if ('projectGroup' in details.dataset) assert.equal(controller.projectOpen.get(details.dataset.projectGroup), !before);
      if ('ungrouped' in details.dataset) assert.equal(controller.ungroupedClosed.has(details.dataset.ungrouped), before);
      h.emit(root, 'toggle', { target: details }); assert.equal(details.open, !before);
    }
    const open = details.open;
    h.emit(root, 'click', { target: summary, button: 2 });
    h.emit(root, 'click', { target: summary.querySelector('.tree-actions').querySelector('button') });
    for (const tag of ['input', 'textarea']) {
      const field = h.doc.createElement(tag); summary.appendChild(field);
      assert.equal(h.emit(root, 'click', { target: field }).defaultPrevented, false); field.remove();
    }
    assert.equal(details.open, open);
    details.open = !open; h.emit(root, 'toggle', { target: details });
    assert.equal(details.dataset.renderedOpen, String(!open));
  }
  assert.equal(cssDeclarations(root, '.tree-scroll details>summary')['user-select'], 'none');
  assert.equal(cssDeclarations(root, '.tree-scroll details>summary')['-webkit-user-select'], 'none');
});

test('Wave 2B 分区绘制：相同 HTML 保留节点、焦点和滚动，重建宿主后仍能绘制', (t) => {
  const h = domHarness(t); const { controller, root, data } = treeFixture(h);
  const body = root.querySelector('.tree-scroll'); const node = root.querySelector('[data-folder-node="sub"]');
  const summary = node.querySelector('summary'); summary.focus(); body.scrollTop = 91;
  controller.setData(structuredClone(data)); controller.setData({});
  assert.equal(root.querySelector('[data-folder-node="sub"]'), node); assert.equal(root.activeElement, summary); assert.equal(body.scrollTop, 91);
  controller.updateOptions({ sidebarTreeEnabled: false }); controller.updateOptions({ sidebarTreeEnabled: true });
  const replacement = h.root(sidebar.SIDEBAR_TREE_HOST_ID);
  assert.notEqual(replacement, root); assert.ok(replacement.querySelector('[data-folder-node="sub"]'));
});

test('Wave 2B 指针保护：按下期间合并快照，松手后的 click 先落账再补绘，取消和卸载无残留', (t) => {
  const h = domHarness(t); const { controller, root, data } = treeFixture(h);
  const details = root.querySelector('[data-folder-node="sub"]'); const name = details.querySelector('.folder-name');
  h.emit(root, 'pointerdown', { target: name });
  controller.setData({ sessions: data.sessions.map((entry) => ({ ...entry, title: '更新后 ' + entry.title })) });
  controller.setData({}); assert.equal(controller.treeRenderPending, true);
  assert.equal(root.querySelector('[data-folder-node="sub"]'), details);
  h.emit(h.doc, 'pointerup', { target: name });
  assert.equal(controller.treePointerActive, false); assert.equal(name.isConnected, true);
  h.emit(root, 'click', { target: name }); assert.equal(details.open, false); assert.ok(controller.closedFolders.has('sub'));
  h.tick(0);
  const updated = root.querySelector('[data-folder-node="sub"]');
  assert.notEqual(updated, details); assert.equal(updated.open, false); assert.match(updated.textContent, /更新后 会话/);
  assert.equal(controller.treeRenderPending, false); assert.equal(h.timers.size, 0);
  for (const type of ['pointercancel', 'blur']) {
    h.emit(root, 'pointerdown', { target: updated.querySelector('summary') }); controller.setData({});
    h.emit(type === 'blur' ? h.win : h.doc, type);
    assert.equal(controller.treePointerActive, false); assert.equal(controller.treeRenderPending, false);
  }
  h.emit(root, 'pointerdown', { target: updated }); controller.setData({}); h.emit(h.doc, 'pointerup');
  controller.dispose(); h.tick(0); assert.equal(h.timers.size, 0); assert.equal(h.listenerCount(), 0);
});

test('Wave 2B 筛选：手动折叠和展开在刷新后不弹回，退出筛选恢复原偏好', (t) => {
  const h = domHarness(t); const { controller, root } = treeFixture(h);
  controller.setProjectScope('all');
  let folder = root.querySelector('[data-folder-node="sub"]');
  h.emit(root, 'click', { target: folder.querySelector('summary') });
  const input = root.querySelector('[data-tree-search]'); input.value = '@当前项目'; h.emit(root, 'input', { target: input });
  for (const selector of ['[data-project-group="uuid-home"]', '[data-folder-node="sub"]', '[data-ungrouped="uuid-home"]']) {
    const details = root.querySelector(selector); assert.equal(details.open, true);
    h.emit(root, 'click', { target: details.querySelector('summary') });
  }
  controller.setData({});
  for (const selector of ['[data-project-group="uuid-home"]', '[data-folder-node="sub"]', '[data-ungrouped="uuid-home"]']) {
    const details = root.querySelector(selector); assert.equal(details.open, false);
    h.emit(root, 'click', { target: details.querySelector('summary') });
  }
  controller.setData({}); assert.equal(root.querySelector('[data-folder-node="sub"]').open, true);
  input.value = ''; h.emit(root, 'input', { target: input });
  assert.equal(root.querySelector('[data-folder-node="sub"]').open, false);
  assert.equal(root.querySelector('[data-project-group="uuid-home"]').open, true);
  assert.equal(root.querySelector('[data-ungrouped="uuid-home"]').open, true);
});

test('Wave 2B 项目别名：官方 labels 补齐后迁移项目与未分组折叠态，筛选快照同样归一化', (t) => {
  const h = domHarness(t); nativeSidebar(h);
  const controller = new sidebar.SidebarSwitcherController({ sidebarBadgesEnabled: false, defaultSidebarViewMode: 'tree', initialData: {
    activeProject: 'home-repo', sessions: [session('a', { workspace: 'home-repo' })],
  } }); h.cleanup.push(() => controller.dispose());
  const root = h.root(sidebar.SIDEBAR_TREE_HOST_ID);
  controller.setProjectScope('all');
  for (const selector of ['[data-project-group="home-repo"]', '[data-ungrouped="home-repo"]']) h.emit(root, 'click', { target: root.querySelector(selector).querySelector('summary') });
  const input = root.querySelector('[data-tree-search]'); input.value = '@当前项目'; h.emit(root, 'input', { target: input });
  h.emit(root, 'click', { target: root.querySelector('[data-project-group]').querySelector('summary') });
  controller.setData({ projectLabels: { 'uuid-home': 'home-repo' } });
  assert.equal(root.querySelector('[data-project-group="uuid-home"]').open, false);
  assert.equal(controller.projectOpen.has('home-repo'), false);
  input.value = ''; h.emit(root, 'input', { target: input });
  assert.equal(root.querySelector('[data-project-group="uuid-home"]').open, false);
  assert.equal(root.querySelector('[data-ungrouped="uuid-home"]').open, false);
  assert.equal(controller.ungroupedClosed.has('home-repo'), false);
});

test('旗舰键盘树：上下仅遍历可见行、左右展开回父级、Enter 切换、F2 编辑及表单保护', (t) => {
  const h = domHarness(t); const switched = [];
  const { controller, root } = treeFixture(h, { onSwitchSession: (id) => { switched.push(id); }, onRenameFolder() {} });
  let parent = root.querySelector('[data-folder-node="root"]'); let summary = parent.querySelector('summary'); summary.focus();
  treeKey(h, root, 'ArrowLeft'); assert.equal(parent.open, false); assert.equal(parent.dataset.renderedOpen, 'false');
  controller.setData({}); parent = root.querySelector('[data-folder-node="root"]'); assert.equal(parent.open, false);
  summary = parent.querySelector('summary'); summary.focus(); treeKey(h, root, 'ArrowRight'); assert.equal(parent.open, true); assert.equal(parent.dataset.renderedOpen, 'true');
  treeKey(h, root, 'ArrowRight'); let sub = root.querySelector('[data-folder-node="sub"]'); assert.equal(root.activeElement, sub.querySelector('summary'));
  treeKey(h, root, 'ArrowDown'); assert.equal(root.activeElement.dataset.session, 'a');
  treeKey(h, root, 'ArrowDown'); assert.equal(root.activeElement.dataset.session, 'b');
  treeKey(h, root, 'ArrowUp'); assert.equal(root.activeElement.dataset.session, 'a'); assert.equal(root.activeElement.scrolled.block, 'nearest');
  treeKey(h, root, 'Enter'); assert.deepEqual(switched, ['a']);
  treeKey(h, root, 'ArrowLeft'); assert.equal(root.activeElement, sub.querySelector('summary'));
  treeKey(h, root, 'ArrowLeft'); assert.equal(sub.open, false);
  treeKey(h, root, 'ArrowDown'); assert.equal(root.activeElement.parentNode.dataset.folderNode, 'empty');
  treeKey(h, root, 'ArrowUp'); assert.equal(root.activeElement, sub.querySelector('summary'));
  treeKey(h, root, 'ArrowLeft'); assert.equal(root.activeElement, summary);
  treeKey(h, root, 'ArrowRight'); assert.equal(root.activeElement, sub.querySelector('summary'));
  treeKey(h, root, 'F2'); let editor = root.querySelector('.tree-editor'); const input = editor.querySelector('input');
  assert.equal(editor.dataset.folderId, 'sub'); assert.equal(sub.open, true); assert.equal(input.value, '即可'); assert.equal(input.selectionEnd, 2);
  for (const key of ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Enter', 'F2', '/']) assert.equal(treeKey(h, root, key, input).defaultPrevented, false, key);
  assert.equal(root.activeElement, input); treeKey(h, root, 'Escape', input); assert.equal(root.querySelector('.tree-editor'), null);
  sub = root.querySelector('[data-folder-node="sub"]'); sub.querySelector('summary').focus(); treeKey(h, root, '/'); assert.equal(root.activeElement, root.querySelector('[data-tree-search]'));
  controller.setSidebarViewMode('native'); assert.equal(treeKey(h, root, 'ArrowDown', root.querySelector('[data-view-mode="native"]')).defaultPrevented, false);
});

function springFixture(h, options = {}) {
  const fixture = treeFixture(h, { motionLevel: 'off', ...options }); const { root } = fixture;
  const transfer = { setData() {}, setDragImage() {} };
  const close = (id) => { const node = root.querySelector(`[data-folder-node="${id}"]`); node.open = false; h.emit(root, 'toggle', { target: node }); return node; };
  const start = () => h.emit(root, 'dragstart', { target: root.querySelector('[data-session="plain"]'), dataTransfer: transfer });
  const over = (node, detailsOnly = false) => {
    const summary = node.querySelector('summary');
    return h.emit(h.doc, 'dragover', { target: root.host, path: detailsOnly ? [node, root, root.host] : [summary.querySelector('svg'), summary, node, root, root.host], dataTransfer: transfer });
  };
  return { ...fixture, transfer, close, start, over };
}

test('旗舰拖拽：持续悬停 450ms 仅临时预览展开，重复事件不延期、结束后还原折叠态、换目标重新计时', (t) => {
  const h = domHarness(t); const { controller, root, close, start, over } = springFixture(h);
  let target = close('empty'); start(); assert.equal(over(target).defaultPrevented, true);
  h.tick(300); over(target); h.tick(149); assert.equal(target.open, false); assert.equal(h.timers.size, 1);
  h.tick(1); assert.equal(target.open, true); assert.equal(target.dataset.renderedOpen, 'true'); assert.equal(h.timers.size, 0);
  assert.equal(controller.closedFolders.has('empty'), true, '临时弹簧预览不得改写用户折叠偏好');
  h.emit(h.doc, 'dragend'); assert.equal(target.open, false, '拖拽结束后应自动还原原折叠态');
  controller.setData({}); assert.equal(root.querySelector('[data-folder-node="empty"]').open, false);
  target = root.querySelector('[data-folder-node="empty"]'); const other = close('root'); start(); over(target); h.tick(200);
  assert.equal(over(other, true).defaultPrevented, true); assert.equal(h.timers.size, 1);
  h.tick(250); assert.equal(target.open, false); assert.equal(other.open, false);
  h.tick(199); assert.equal(other.open, false); h.tick(1); assert.equal(other.open, true); assert.equal(h.timers.size, 0);
  h.emit(h.doc, 'dragend'); assert.equal(other.open, false); assert.equal(h.timers.size, 0);
});

test('旗舰拖拽：同目录图标间移动保留计时，移出影子树和无效目标立即撤销', (t) => {
  const h = domHarness(t); const { controller, root, close, start, over } = springFixture(h);
  controller.setProjectScope('all');
  const target = close('empty'); start(); over(target); h.tick(100);
  h.emit(root, 'dragleave', { target: target.querySelector('summary'), relatedTarget: target.querySelector('.folder-icons') }); assert.equal(h.timers.size, 1);
  h.emit(root, 'dragleave', { target: target, relatedTarget: root.querySelector('[data-session="plain"]') }); assert.equal(h.timers.size, 0);
  h.tick(500); assert.equal(target.open, false);
  over(target); assert.equal(h.timers.size, 1);
  assert.equal(over(close('foreign')).defaultPrevented, false); assert.equal(h.timers.size, 0);
  over(target); h.emit(h.doc, 'dragover', { target: h.doc.body, path: [h.doc.body] }); assert.equal(h.timers.size, 0);
  over(target); h.emit(h.doc, 'dragleave', { target: root.host, path: [target, root, root.host], relatedTarget: null }); assert.equal(h.timers.size, 0);
  h.emit(h.doc, 'dragend'); h.tick(1000); assert.equal(target.open, false);
});

for (const ending of ['dragend', 'drop', 'blur', 'escape', 'disable', 'dispose']) {
  test(`旗舰拖拽清理：${ending} 撤销待展开定时器，之后不再打开目录`, async (t) => {
    const h = domHarness(t); const { controller, root, close, start, over } = springFixture(h);
    const target = close('empty'); start(); over(target); h.tick(449); assert.equal(h.timers.size, 1);
    if (ending === 'blur') h.emit(h.win, 'blur');
    else if (ending === 'escape') treeKey(h, root, 'Escape', target.querySelector('summary'));
    else if (ending === 'disable') controller.updateOptions({ dragDropEnabled: false });
    else if (ending === 'dispose') controller.dispose();
    else h.emit(h.doc, ending, { target: h.doc.body, path: [h.doc.body] });
    assert.equal(h.timers.size, 0); h.tick(1000); await flush(); assert.equal(target.open, false);
    controller.dispose(); assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0);
  });
}

test('旗舰原生行：普通无胶囊、未读去重圆点、实时态替换时间并结束后恢复、主题热更新与行复用', (t) => {
  const h = domHarness(t); const row = sidebarRow(h, 'a');
  const timeBox = h.doc.createElement('span'); const time = h.doc.createElement('time'); time.textContent = '7h'; timeBox.appendChild(time); row.appendChild(timeBox);
  const hostUnreadDot = h.doc.createElement('span'); hostUnreadDot.className = 'w-2 h-2 rounded-full bg-blue-500'; row.appendChild(hostUnreadDot);
  const store = taxonomy({ folders: [folder('f', null, { name: '工作分区' })] });
  const controller = new sidebar.SidebarSwitcherController({ sidebarTreeEnabled: false, themeMode: 'aurora', initialData: { taxonomy: store, sessions: [session('a')] } });
  h.cleanup.push(() => controller.dispose()); const badgeNode = () => row.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`);
  // 普通已读行不插胶囊，保留原生时间，宿主未读点未误隐藏
  assert.equal(badgeNode(), null);
  assert.equal(row.getAttribute(sidebar.SIDEBAR_STATE_ATTR), 'idle');
  assert.equal(time.getAttribute(sidebar.NATIVE_TIME_ATTR), '1');
  assert.equal(time.hasAttribute(sidebar.NATIVE_TIME_HIDDEN_ATTR), false);
  // 未读完成：左侧圆点 + 加粗由状态样式接管，隐藏宿主重复未读点，保留宿主原生时间
  controller.setData({ sessions: [session('a', { state: 'unread_done', folderId: 'f' })] });
  assert.equal(badgeNode(), null);
  assert.equal(row.getAttribute(sidebar.SIDEBAR_STATE_ATTR), 'unread_done');
  assert.equal(time.hasAttribute(sidebar.NATIVE_TIME_HIDDEN_ATTR), false);
  assert.equal(hostUnreadDot.getAttribute(sidebar.NATIVE_UNREAD_HIDDEN_ATTR), '1');
  // 5 种实时状态：插入单一图标 + 短文字尾标，临时隐藏原生时间；主题强调色热更新同步写入样式表
  for (const [state, label] of [['running', '运行中'], ['waiting_approval', '待批准'], ['waiting_input', '待输入'], ['error', '异常'], ['stalled', '停滞']]) {
    controller.setData({ sessions: [session('a', { state })] });
    const badge = badgeNode();
    assert.ok(badge);
    assert.equal(badge.dataset.state, state);
    assert.equal(badge.querySelector('[data-sidebar-status-text]').textContent, label);
    assert.ok(badge.querySelector('svg.agy-live-ico'));
    assert.equal(badge.nextSibling, time);
    assert.equal(badge.parentNode, timeBox);
    assert.equal(time.getAttribute(sidebar.NATIVE_TIME_HIDDEN_ATTR), '1');
  }
  // 强调色热更新生效；移除时间节点后实时尾标仍挂于 row 尾，新时间节点出现后重新紧贴其前
  controller.updateOptions({ accentPreset: 'iris' });
  assert.ok(h.doc.querySelector('[data-agy-prism-sidebar-status-style]').textContent.includes(resolveLayer2SurfacePalette('aurora', true, 'iris').accent));
  time.remove(); controller.syncSidebarBadges();
  assert.equal(badgeNode().parentNode, row); assert.equal(badgeNode().nextSibling, null);
  const replacement = h.doc.createElement('span'); replacement.setAttribute('data-testid', 'relative-time'); replacement.textContent = '2m';
  timeBox.appendChild(replacement); controller.syncSidebarBadges();
  assert.equal(badgeNode().nextSibling, replacement);
  assert.equal(replacement.getAttribute(sidebar.NATIVE_TIME_HIDDEN_ATTR), '1');
  // 实时态结束后恢复宿主时间显示并移除尾标；空快照清空托管属性
  controller.setData({ sessions: [session('a', { state: 'idle', tags: ['标签'] })] });
  assert.equal(badgeNode(), null);
  assert.equal(replacement.hasAttribute(sidebar.NATIVE_TIME_HIDDEN_ATTR), false);
  controller.setData({ sessions: [] });
  assert.equal(badgeNode(), null);
  assert.equal(row.hasAttribute(sidebar.SIDEBAR_MANAGED_ATTR), false);
  assert.equal(replacement.hasAttribute(sidebar.NATIVE_TIME_ATTR), false);
  assert.equal(hostUnreadDot.hasAttribute(sidebar.NATIVE_UNREAD_HIDDEN_ATTR), false);
  assert.equal(row.style.cssText, 'color:red;'); assert.equal(h.timers.size, 0);
});

test('旗舰切换面板：全屏遮罩点击关闭、Esc 键帽、主按钮以及水位条三段边界', (t) => {
  const h = domHarness(t); const switched = [];
  const controller = new sidebar.SidebarSwitcherController({ sidebarBadgesEnabled: false, sidebarTreeEnabled: false, isMac: true, themeMode: 'aurora', onSwitchSession: (id) => { switched.push(id); }, initialData: { sessions: [session('a')] } });
  h.cleanup.push(() => controller.dispose()); h.emit(h.doc, 'keydown', { key: 'k', metaKey: true, shiftKey: true });
  const root = h.root(sidebar.QUICK_SWITCHER_HOST_ID); assert.match(root.host.style.cssText, /inset:0;/);
  assert.match(cssRule(root, '.switcher-backdrop'), /inset:0.*place-items:center;background:var\(--scrim\)/);
  assert.match(cssRule(root, '.card'), /background:var\(--panel\);border:1px solid var\(--border-strong\).*box-shadow:var\(--shadow\)/);
  assert.match(cssRule(root, '.switcher'), /width:min\(680px,92vw\);height:min\(480px,76vh\)/);
  assert.match(cssRule(root, '.switcher:before'), /height:1px;background:linear-gradient/);
  assert.equal(root.querySelector('.search-field').querySelector('svg').getAttribute('width'), '15');
  assert.equal(root.querySelector('.kbd-close').querySelector('kbd').textContent, 'Esc');
  assert.deepEqual(root.querySelector('.switcher-footer').querySelectorAll('kbd').map((item) => item.textContent), ['↑', '↓', '↵', '⌘↵', 'Esc']);
  assert.match(cssRule(root, '.actions [data-action=switch]'), /background:var\(--accent\);color:var\(--accent-fg\);font-weight:600/);
  assert.match(cssRule(root, '.filters button'), /border-radius:999px;background:var\(--raised\)/);
  assert.match(cssRule(root, '.filters button[aria-pressed=true]'), /background:var\(--accent-soft\);border-color:var\(--accent\);color:var\(--accent\)/);
  assert.match(cssRule(root, '.session-row[aria-selected=true]'), /background:color-mix\(in srgb,var\(--accent\).*var\(--selected\)\).*border-color:color-mix\(in srgb,var\(--accent\)/);
  for (const [percent, expected, value] of [[-1, 'ok', 0], [64.99, 'ok', 64.99], [65, 'warn', 65], [85, 'warn', 85], [85.01, 'danger', 85.01], [91, 'danger', 91], [120, 'danger', 100], [NaN, 'ok', 0], [Infinity, 'ok', 0], [undefined, 'ok', 0]]) {
    controller.setData({ sessions: [session('a', { contextUsagePercent: percent })] });
    const bar = root.querySelector('.token-meter'); assert.equal(bar.dataset.level, expected); assert.equal(bar.getAttribute('role'), 'progressbar');
    assert.equal(bar.getAttribute('aria-valuemin'), '0'); assert.equal(bar.getAttribute('aria-valuemax'), '100'); assert.equal(bar.getAttribute('aria-valuenow'), String(value));
    assert.equal(bar.querySelector('.token-meter-fill').getAttribute('style'), `width:${value}%`); assert.equal(root.querySelector('meter'), null);
  }
  assert.match(cssRule(root, '.token-meter'), /height:6px;border-radius:999px/);
  assert.equal(cssRule(root, '.token-meter[data-level=ok] .token-meter-fill'), 'background:linear-gradient(90deg,#2dd4bf,#38bdf8)');
  assert.equal(cssRule(root, '.token-meter[data-level=warn] .token-meter-fill'), 'background:#f59e0b');
  assert.equal(cssRule(root, '.token-meter[data-level=danger] .token-meter-fill'), 'background:#f43f5e');
  h.emit(root, 'click', { target: root.querySelector('.switcher') }); assert.equal(h.root(sidebar.QUICK_SWITCHER_HOST_ID), root);
  h.emit(root, 'click', { target: root.querySelector('.switcher-backdrop') }); assert.equal(h.root(sidebar.QUICK_SWITCHER_HOST_ID), undefined);
  controller.openSwitcher(); const next = h.root(sidebar.QUICK_SWITCHER_HOST_ID); h.emit(next, 'click', { target: next.querySelector('[data-action="switch"]') }); assert.deepEqual(switched, ['a']);
  controller.openSwitcher(); const last = h.root(sidebar.QUICK_SWITCHER_HOST_ID); h.emit(last, 'click', { target: last.querySelector('.kbd-close').querySelector('kbd') }); assert.equal(h.root(sidebar.QUICK_SWITCHER_HOST_ID), undefined);
});

test('旗舰 QuickLook：换行按页签保留，已移除底部状态栏与引用浮条，保留大纲与棋盘格', async (t) => {
  const h = domHarness(t); const toasts = [];
  const controller = new preview.QuickLookPreviewController({ themeMode: 'aurora', onShowToast: (text) => toasts.push(text) });
  h.cleanup.push(() => controller.dispose()); controller.openFile(request(payload())); const root = h.root(preview.QUICK_PREVIEW_HOST_ID);
  const click = (selector, extra = {}) => h.emit(root, 'click', { target: root.querySelector(selector), ...extra });
  assert.equal(root.querySelector('[data-wrap]').getAttribute('aria-pressed'), 'false');
  assert.equal(root.querySelector('footer'), null);
  assert.equal(root.querySelector('.quote-float-bar'), null);
  click('[data-wrap]'); assert.equal(root.querySelector('[data-wrap]').getAttribute('aria-pressed'), 'true'); assert.equal(root.querySelector('.content').dataset.wrap, 'true');
  assert.match(root.querySelector('style').textContent, /\.content\[data-wrap=true\] \.source,\.content\[data-wrap=true\] \.line\{white-space:pre-wrap;overflow-wrap:anywhere;min-width:0\}/);
  click('[data-line="42"]'); click('[data-line="44"]', { shiftKey: true });
  const source = root.querySelector('.source');
  assert.equal(source.children.length, 3); assert.ok(source.children.every((line) => line.classList.contains('line')));
  assert.equal(root.querySelector('.quote-float-bar'), null); assert.equal(root.querySelector('[data-quote]'), null); assert.equal(root.querySelector('.quote-action'), null);
  controller.openFile(request(payload({ relPath: 'second.ts' }))); assert.equal(root.querySelector('[data-wrap]').getAttribute('aria-pressed'), 'false');
  click('[data-tab="0"]'); assert.equal(root.querySelector('[data-wrap]').getAttribute('aria-pressed'), 'true'); click('[data-wrap]'); assert.equal(root.querySelector('.content').dataset.wrap, 'false');
  assert.match(cssRule(root, '.modes'), /background:var\(--well\);border:1px solid var\(--border\);padding:2px;border-radius:8px/);
  assert.match(cssRule(root, '.modes [aria-pressed=true]'), /background:var\(--raised\)/);
  assert.match(cssRule(root, '.outline-wrap select'), /appearance:none.*background:var\(--raised\)/); assert.equal(root.querySelector('.outline-wrap').querySelector('svg').getAttribute('width'), '12');
  assert.match(cssRule(root, '.gutter'), /border-right:1px solid color-mix\(in srgb,var\(--border\) 60%,transparent\)/);
  assert.match(cssRule(root, 'header'), /background:var\(--panel\);background:color-mix\(in srgb,var\(--raised\) 55%,var\(--panel\)\)/);
  controller.openFile(request(payload({ relPath: 'image.png', mode: 'image', availableModes: ['image'], content: '', imageDataUrl: 'data:image/png;base64,iVBORw0KGgo=' })));
  assert.ok(root.querySelector('.image-wrap').querySelector('img')); assert.match(cssRule(root, '.image-wrap'), /background-image:conic-gradient\(var\(--raised\).*background-size:16px 16px/);
  assert.equal(toasts.length, 0); assert.equal(h.timers.size, 0);
});

test('旗舰 QuickLook 外部打开失败：通过 toast 提示，关闭后迟到失败不弹提示', async (t) => {
  const h = domHarness(t); const toasts = [];
  let rejectOpen;
  const controller = new preview.QuickLookPreviewController({
    onOpenExternal: () => new Promise((_, reject) => { rejectOpen = reject; }),
    onShowToast: (text) => toasts.push(text),
  });
  h.cleanup.push(() => controller.dispose()); controller.openFile(request(payload())); const root = h.root(preview.QUICK_PREVIEW_HOST_ID);
  h.emit(root, 'click', { target: root.querySelector('[data-external]') });
  rejectOpen(new Error('failed')); await flush();
  assert.equal(toasts.at(-1), '外部编辑器打开失败');
  h.emit(root, 'click', { target: root.querySelector('[data-external]') });
  controller.close();
  rejectOpen(new Error('late')); await flush();
  assert.equal(toasts.length, 1); assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0);
});

test('旗舰切换器与投放：91% 玫瑰红、无悬停简介与三格副提示', (t) => {
  const h = domHarness(t); const { controller, root, data } = treeFixture(h, { themeMode: 'aurora', onSessionAction() {}, onCopyHandoff() {} });
  controller.setData({ sessions: data.sessions.map((item) => ({ ...item, contextUsagePercent: 91 })) });
  controller.openSwitcher();
  const quick = h.root(sidebar.QUICK_SWITCHER_HOST_ID);
  assert.equal(quick.querySelector('.token-meter').dataset.level, 'danger'); assert.equal(quick.querySelector('meter'), null);
  controller.closeSwitcher();
  const item = root.querySelector('[data-session="a"]');
  const transfer = { setData() {}, setDragImage() {} }; h.emit(root, 'dragstart', { target: item, dataTransfer: transfer });
  const zone = h.root(sidebar.DROPZONE_HOST_ID); const targets = zone.querySelectorAll('[data-dock-action]'); assert.equal(targets.length, 3);
  assert.deepEqual(targets.map((target) => target.querySelector('small').textContent), ['写入引用托盘', '按住 ⌥ 归档', '导出纯文本 MD']);
  for (const target of targets) assert.equal(target.querySelector('svg').getAttribute('width'), '16');
  assert.match(zone.querySelector('style').textContent, /--panel:#111930;/); h.emit(h.doc, 'dragend'); h.tick(120); assert.equal(h.timers.size, 0);
});

test('旗舰热更新与层级：全部已挂载浮层响应主题明暗与强调色，保留节点并尊重关闭动效', (t) => {
  const h = domHarness(t); const { controller, root } = treeFixture(h, { edgeDockEnabled: true });
  const quick = new preview.QuickLookPreviewController(); h.cleanup.push(() => quick.dispose()); quick.openFile(request(payload()));
  controller.openSwitcher(); controller.toggleEdgeDock(true);
  const item = root.querySelector('[data-session="a"]');
  const ids = [sidebar.SIDEBAR_TREE_HOST_ID, sidebar.EDGE_DOCK_HOST_ID, sidebar.QUICK_SWITCHER_HOST_ID];
  const mounted = ids.map((id) => h.root(id)); assert.ok(mounted.every(Boolean)); const quickRoot = h.root(preview.QUICK_PREVIEW_HOST_ID);
  h.emit(quickRoot, 'click', { target: quickRoot.querySelector('[data-line="42"]') });
  h.emit(quickRoot, 'click', { target: quickRoot.querySelector('[data-wrap]') });
  h.emit(h.doc, 'keydown', { key: 'f', ctrlKey: true, target: quickRoot.host, path: [quickRoot.host] });
  const find = quickRoot.querySelector('[data-find]'); find.value = 'const'; h.emit(quickRoot, 'input', { target: find });
  const code = quickRoot.querySelector('.source'); const selected = quickRoot.querySelector('.selected'); const marks = quickRoot.querySelectorAll('mark');
  let dark = true;
  for (const [themeMode, accentPreset, nextDark] of [['aurora', 'cobalt', false], ['crystal', 'iris', true], ['host', 'amber', false], ['host', 'amber', true]]) {
    dark = nextDark; const options = { themeMode, accentPreset, isDark: () => dark, motionLevel: 'off' };
    controller.updateOptions(options); quick.updateOptions(options); const pal = resolveLayer2SurfacePalette(themeMode, dark, accentPreset);
    for (const current of [...mounted, quickRoot]) {
      const css = current.querySelector('style').textContent;
      for (const [token, value] of [['panel', pal.panelBg], ['raised', pal.surfaceRaised], ['well', pal.surfaceWell], ['selected', pal.surfaceSelected], ['accent', pal.accent], ['accent-fg', pal.accentFg], ['shadow', pal.shadow]]) assert.ok(css.includes(`--${token}:${value};`), token);
      assert.match(css, /animation:none!important;transition:none!important/); assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
    }
    ids.forEach((id, index) => assert.equal(h.root(id), mounted[index])); assert.equal(h.timers.size, 0);
    assert.equal(quickRoot.querySelector('.source'), code); assert.equal(quickRoot.querySelector('.selected'), selected);
    assert.deepEqual(quickRoot.querySelectorAll('mark'), marks); assert.equal(quickRoot.activeElement, find);
    assert.equal(quickRoot.querySelector('.content').dataset.wrap, 'true');
  }
  dark = false; controller.updateOptions({ accentPreset: 'cobalt' }); quick.updateOptions({ accentPreset: 'cobalt' });
  const live = resolveLayer2SurfacePalette('host', false, 'cobalt');
  for (const current of [...mounted, quickRoot]) assert.ok(current.querySelector('style').textContent.includes(`--panel:${live.panelBg};`));
  const z = (view) => Number(view.host.style.cssText.match(/z-index:(\d+)/)[1]);
  assert.ok(z(mounted[0]) < z(mounted[1])); assert.deepEqual(mounted.slice(1).map(z), [2147483605, 2147483630]);
  assert.equal(z(quickRoot), 2147483620);
  const transfer = { setData() {}, setDragImage() {} }; h.emit(root, 'dragstart', { target: item, dataTransfer: transfer });
  const zone = h.root(sidebar.DROPZONE_HOST_ID); assert.equal(z(zone), 2147483640);
  controller.updateOptions({ themeMode: 'aurora', accentPreset: 'prism' }); assert.equal(h.root(sidebar.DROPZONE_HOST_ID), zone);
  assert.match(zone.querySelector('style').textContent, /--panel:#111930;.*--accent:#2dd4bf;/);
  h.emit(h.doc, 'dragend'); assert.equal(h.root(sidebar.DROPZONE_HOST_ID), undefined); assert.equal(h.timers.size, 0);
  controller.dispose(); quick.dispose(); assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0);
});

test('旗舰减少动效：保留拖拽悬停功能，投放坞无退出等待，空闲不保留计时器', (t) => {
  const h = domHarness(t); h.win.matchMedia = (query) => ({ matches: query === '(prefers-reduced-motion: reduce)' });
  const { root, close, start, over } = springFixture(h, { motionLevel: 'full' });
  const target = close('empty'); start(); over(target); h.tick(450); assert.equal(target.open, true);
  h.emit(h.doc, 'dragend'); assert.equal(h.root(sidebar.DROPZONE_HOST_ID), undefined); assert.equal(h.timers.size, 0);
  assert.match(root.querySelector('style').textContent, /@media\(prefers-reduced-motion:reduce\)\{\*,\*::before,\*::after\{animation:none!important;transition:none!important/);
  h.tick(10_000); assert.equal(h.timers.size, 0);
});

test('#132 时间：两小时闭区间、分钟截断与轻度未来时间', () => {
  const now = new Date(2026, 10, 28, 15).getTime();
  for (const [age, text] of [[-60_000, '刚刚'], [0, '刚刚'], [59_999, '刚刚'], [60_000, '1m'], [59 * 60_000, '59m'], [60 * 60_000, '1h'], [120 * 60_000, '2h']]) {
    assert.equal(classifySessionTimeBucket(now - age, now), 'recent');
    assert.deepEqual(formatSessionTimeDisplay(now - age, now), { bucket: 'recent', shortLabel: '近期', groupLabel: '近期', text });
  }
  assert.deepEqual(formatSessionTimeDisplay(now - 120 * 60_000 - 1, now), { bucket: 'today', shortLabel: '今天', groupLabel: '今天', text: '12:59' });
});

test('#132 时间：本地零点、昨日与二至六天、七天外及跨年短日期', () => {
  const now = new Date(2026, 10, 28, 15).getTime(); const midnight = new Date(2026, 10, 28).getTime();
  assert.deepEqual(formatSessionTimeDisplay(midnight, now), { bucket: 'today', shortLabel: '今天', groupLabel: '今天', text: '00:00' });
  assert.deepEqual(formatSessionTimeDisplay(midnight - 1, now), { bucket: 'week', shortLabel: '本周', groupLabel: '本周', text: '昨天' });
  assert.equal(classifySessionTimeBucket(midnight - 60 * 60_000, midnight + 60 * 60_000), 'recent');
  for (let days = 1; days <= 6; days++) {
    const time = new Date(2026, 10, 28 - days).getTime();
    assert.deepEqual(formatSessionTimeDisplay(time, now), { bucket: 'week', shortLabel: '本周', groupLabel: '本周', text: days === 1 ? '昨天' : `${days}天前` });
  }
  assert.equal(classifySessionTimeBucket(new Date(2026, 10, 22).getTime() - 1, now), 'older');
  assert.deepEqual(formatSessionTimeDisplay(new Date(2026, 10, 21).getTime(), now), { bucket: 'older', shortLabel: '较久', groupLabel: '较久远', text: '11/21' });
  assert.equal(formatSessionTimeDisplay(new Date(2026, 0, 2).getTime(), now).text, '01/02');
  assert.equal(formatSessionTimeDisplay(new Date(2025, 0, 2).getTime(), now).text, '25/01/02');
  assert.equal(formatSessionTimeDisplay(new Date(2005, 0, 2).getTime(), now).text, '05/01/02');
  for (const timestamp of [undefined, NaN, Infinity, -Infinity, 0, -1, 8.64e15 + 1]) {
    assert.equal(classifySessionTimeBucket(timestamp, now), 'older');
    assert.deepEqual(formatSessionTimeDisplay(timestamp, now), { bucket: 'older', shortLabel: '较久', groupLabel: '较久远', text: '—' });
  }
});

test('#132 时间：夏令时切换仍按本地自然日划界', () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = 'America/New_York';
    for (const [month, day] of [[2, 9], [10, 2]]) {
      const now = new Date(2026, month, day, 0, 15).getTime();
      const sixDays = new Date(2026, month, day - 6).getTime();
      assert.equal(classifySessionTimeBucket(sixDays, now), 'week');
      assert.equal(formatSessionTimeDisplay(sixDays, now).text, '6天前');
      assert.equal(classifySessionTimeBucket(sixDays - 1, now), 'older');
      assert.equal(formatSessionTimeDisplay(new Date(2026, month, day - 1, 0).getTime(), now).text, '昨天');
    }
  } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous; }
});

test('#132 状态：七种状态在深浅色板中的几何、动效、标题和可读文字', () => {
  const light = Object.freeze(resolveLayer2SurfacePalette('crystal', false));
  const dark = Object.freeze(resolveLayer2SurfacePalette('aurora', true));
  for (const [state, kind, shortLabel, hollow, pulse, boldTitle, color] of statusCases) {
    const visuals = [light, dark].map((pal) => {
      const visual = resolveSessionStatusVisual(state, pal);
      assert.deepEqual([visual.state, visual.kind, visual.shortLabel, visual.hollow, visual.pulse, visual.boldTitle], [state, kind, shortLabel, hollow, pulse, boldTitle]);
      assert.equal(visual.dotColor, pal[color]); assert.ok(visual.label); assert.ok(visual.pillText);
      assert.ok(visual.pillBg.includes(pal[color])); assert.ok(visual.pillBorder.includes(pal[color]));
      if (hollow) assert.equal(visual.haloColor, 'transparent'); else assert.ok(visual.haloColor.includes(pal[color]));
      return visual;
    });
    assert.notEqual(visuals[0].pillBg, visuals[1].pillBg); assert.notEqual(visuals[0].pillText, visuals[1].pillText);
    if (kind === 'waiting') assert.equal(visuals[0].pillText, '#92400e');
  }
  assert.deepEqual(resolveSessionStatusVisual(), resolveSessionStatusVisual('idle', resolveLayer2SurfacePalette('host', true)));
  for (const [state] of statusCases) {
    const obsidian = resolveLayer2SurfacePalette('obsidian', true, 'iris');
    assert.equal(resolveSessionStatusVisual(state, obsidian).dotColor, obsidian[statusCases.find((item) => item[0] === state)[6]]);
  }
  for (const pal of [light, dark]) {
    assert.equal(resolveSessionTimeColor('recent', pal), pal.accent);
    assert.equal(resolveSessionTimeColor('today', pal), pal.isDark ? '#7dd3fc' : '#2563eb');
    assert.equal(resolveSessionTimeColor('week', pal), pal.muted);
    assert.equal(resolveSessionTimeColor('older', pal), `color-mix(in srgb, ${pal.muted} 72%, transparent)`);
  }
});

test('#132 旧契约：resolveFiveStateBadge 的完整返回值保持不变', () => {
  const expected = { running: ['#2dd4bf', '运行中', true], waiting_input: ['#f59e0b', '等待输入', false], waiting_approval: ['#f59e0b', '等待批准', false],
    unread_done: ['#60a5fa', '未读完成', false], idle: ['#94a3b8', '空闲', false], error: ['#f87171', '报错', false], stalled: ['#f87171', '停滞', false] };
  for (const [state, [color, label, pulse]] of Object.entries(expected)) assert.deepEqual(resolveFiveStateBadge(state), { state, color, label, pulse });
  assert.deepEqual(resolveFiveStateBadge(), { state: 'idle', color: '#94a3b8', label: '空闲', pulse: false });
});

test('#132 查询：is 状态与时间中英文别名、大小写、去重和原前缀兼容', () => {
  const states = { running: 'running', waiting: 'waiting', waiting_input: 'waiting_input', waiting_approval: 'waiting_approval', unread: 'unread_done', read: 'idle', error: 'error', stalled: 'stalled',
    运行中: 'running', 等待: 'waiting', 待输入: 'waiting_input', 待批准: 'waiting_approval', 未读: 'unread_done', 已读: 'idle', 异常: 'error', 停滞: 'stalled' };
  for (const [token, value] of Object.entries(states)) {
    const result = parseQuickSwitcherQuery(`IS:${token.toUpperCase()} is:${token}`);
    assert.deepEqual(result.states, [value]); assert.deepEqual(result.times, []); assert.deepEqual(result.keywords, []);
  }
  for (const [token, value] of Object.entries({ recent: 'recent', 近期: 'recent', today: 'today', 今天: 'today', week: 'week', 本周: 'week', older: 'older', 较久: 'older', 较久远: 'older' })) {
    const result = parseQuickSwitcherQuery(`IS:${token.toUpperCase()} is:${token}`);
    assert.deepEqual(result.times, [value]); assert.deepEqual(result.states, []); assert.deepEqual(result.keywords, []);
  }
  assert.deepEqual(parseQuickSwitcherQuery('!已读 !read !待输入 !待批准 !异常').states, ['idle', 'waiting_input', 'waiting_approval', 'error']);
  const raw = '@当前项目 #标星 /未分组 !运行中 is:today "中文 词组"';
  assert.deepEqual(parseQuickSwitcherQuery(raw), { raw, projects: ['current'], tags: ['starred'], folders: ['ungrouped'], states: ['running'], keywords: ['中文 词组'], times: ['today'] });
  assert.deepEqual(parseQuickSwitcherQuery('is:unknown is:').keywords, ['is:unknown', 'is:']);
});

test('#132 过滤：时间档并集与状态关键词交集、第六参数定时、空目录裁剪', (t) => {
  const clock = sessionClock(t);
  const items = ['recent', 'today', 'week', 'older'].flatMap((bucket) => ['unread_done', 'idle'].map((state) =>
    Object.freeze(session(`${bucket}-${state}`, { state, title: `中文 ${bucket}`, updatedAtMs: clock[bucket], folderId: 'full', tags: ['tag'] }))));
  const store = taxonomy({ folders: [folder('full'), folder('empty', null, { name: '中文' })] });
  const before = JSON.stringify([items, store]);
  for (const bucket of ['recent', 'today', 'week', 'older']) {
    const query = `@current #tag /full is:unread is:${bucket} 中文`;
    assert.deepEqual(filterAndRankSessions(Object.freeze(items), store, query, 'prism', undefined, clock.now).map((item) => item.conversationId), [`${bucket}-unread_done`]);
    assert.deepEqual(filterAndRankSessions(items, store, `is:read is:${bucket}`, '', undefined, clock.now).map((item) => item.conversationId), [`${bucket}-idle`]);
    const groups = buildSidebarProjectGroups(store.folders, items, { taxonomy: store, filterQuery: `is:${bucket}` });
    assert.deepEqual(groups[0].tree.roots.map((node) => node.id), ['full']); assert.equal(groups[0].totalSessionCount, 2);
    assert.deepEqual(buildSidebarProjectGroups([folder('empty')], [], { filterQuery: `is:${bucket}` }), []);
  }
  assert.deepEqual(filterAndRankSessions(items, store, 'is:read is:recent is:older', '', undefined, clock.now).map((item) => item.conversationId), ['recent-idle', 'older-idle']);
  assert.equal(filterAndRankSessions(items, store, 'is:unread is:recent absent', '', undefined, clock.now).length, 0);
  const waiting = [session('input', { state: 'waiting_input' }), session('approval', { state: 'waiting_approval' }), session('read')];
  assert.deepEqual(new Set(filterAndRankSessions(waiting, null, 'is:waiting').map((item) => item.conversationId)), new Set(['input', 'approval']));
  assert.equal(JSON.stringify([items, store]), before);
});

test('#132 行视觉：树、切换器与 Edge 共用七态、四档时间，窄栏约束与主题热更新', (t) => {
  const h = domHarness(t); const clock = sessionClock(t);
  const { controller, root, anchor } = treeFixture(h, { edgeDockEnabled: true, themeMode: 'crystal' });
  const buckets = ['recent', 'today', 'week', 'older'];
  const items = statusCases.map(([state], index) => session(state, { state, title: '很长的会话标题'.repeat(20), projectKey: 'uuid-home', folderId: 'sub',
    updatedAtMs: clock[buckets[index % 4]], tags: ['很长的标签'.repeat(10), '第二个标签'] }));
  controller.setData({ activeConversationId: '', sessions: items }); controller.openSwitcher(); controller.toggleEdgeDock(true);
  const views = [root, h.root(sidebar.QUICK_SWITCHER_HOST_ID), h.root(sidebar.EDGE_DOCK_HOST_ID)];
  for (const view of views) {
    for (const [index, [state, kind, label, hollow, pulse]] of statusCases.entries()) {
      const row = view.querySelector(`[data-session="${state}"]`); const dot = row.querySelector('.status-dot');
      assert.equal(row.dataset.state, state); assert.equal(row.dataset.statusKind, kind); assert.equal(dot.classList.contains('dot'), true);
      assert.equal(dot.dataset.hollow, String(hollow)); assert.equal(dot.dataset.pulse, String(pulse));
      assert.equal(row.querySelector('.status-pill').textContent, label);
      assert.equal(row.querySelector('.session-time').dataset.timeBucket, buckets[index % 4]);
      assert.equal(row.querySelector('.session-time').textContent, formatSessionTimeDisplay(items[index].updatedAtMs, clock.now).text);
    }
    assert.match(cssRule(view, '.status-dot'), /width:7px;height:7px;border-radius:50%;flex:none/);
    assert.equal(cssRule(view, '.status-dot[data-hollow=true]'), 'background:transparent!important;border:1.5px solid var(--status-color);box-shadow:none');
    assert.equal(cssRule(view, '.status-dot[data-pulse=true]'), 'animation:status-pulse 2s ease-in-out infinite');
    assert.equal(cssRule(view, '.tree-session[data-status-kind=unread] .title,.session-row[data-status-kind=unread] .title'), 'font-weight:600');
    assert.match(view.querySelector('style').textContent, /@keyframes status-pulse\{0%,100%\{box-shadow:0 0 0 0 var\(--status-halo\)\}50%\{box-shadow:0 0 0 3px var\(--status-halo\)\}\}/);
    assert.deepEqual(cssDeclarations(view, '.status-pill'), { flex: 'none', 'font-size': '10px', 'line-height': '14px', padding: '0 4px', 'border-radius': '999px',
      border: '1px solid var(--pill-border)', background: 'var(--pill-bg)', color: 'var(--pill-text)', 'white-space': 'nowrap' });
  }
  anchor.rect = { ...anchor.rect, width: 256 }; controller.syncSidebarTreeGeometry(); assert.equal(root.host.style.width, '256px');
  assert.equal(cssDeclarations(root, '.tree-session .row-title')['min-width'], '0');
  assert.equal(cssDeclarations(root, '.tree-session .row-title').overflow, 'hidden');
  assert.deepEqual(cssDeclarations(root, '.title'), { 'white-space': 'nowrap', overflow: 'hidden', 'text-overflow': 'ellipsis', flex: '1', 'min-width': '0' });
  const rowNodes = views.map((view) => view.querySelector('[data-session="unread_done"]'));
  rowNodes[0].focus();
  for (const [themeMode, isDark, accentPreset] of [['aurora', true, 'iris'], ['crystal', false, 'cobalt'], ['obsidian', true, 'prism']]) {
    controller.updateOptions({ themeMode, isDark, accentPreset, motionLevel: 'off' });
    const pal = resolveLayer2SurfacePalette(themeMode, isDark, accentPreset);
    views.forEach((view, index) => {
      assert.equal(view.querySelector('[data-session="unread_done"]'), rowNodes[index]);
      for (const [state] of statusCases) {
        const visual = resolveSessionStatusVisual(state, pal); const css = cssDeclarations(view, `.session-row[data-state=${state}]`);
        assert.deepEqual(css, { '--status-color': visual.dotColor, '--status-halo': visual.haloColor, '--pill-text': visual.pillText, '--pill-bg': visual.pillBg, '--pill-border': visual.pillBorder });
      }
      for (const bucket of buckets) assert.equal(cssDeclarations(view, `.session-time[data-time-bucket=${bucket}]`).color, resolveSessionTimeColor(bucket, pal));
      assert.match(view.querySelector('style').textContent, /\*,\*::before,\*::after\{animation:none!important;transition:none!important/);
    });
    assert.equal(root.activeElement, rowNodes[0]);
  }
  assert.equal(h.timers.size, 0);
});

test('#132 思源纯净会话流：彻底移除时间分隔线、保留行尾时间戳、键盘直达与拖拽排序', async (t) => {
  const h = domHarness(t); const clock = sessionClock(t); const drops = [];
  const { controller, root, data } = treeFixture(h, { onDropAction: (action) => { drops.push(action); }, motionLevel: 'off' });
  const buckets = ['recent', 'older', 'recent', 'today', 'week']; const ids = ['a', 'b', 'c', 'd', 'e'];
  const items = ids.map((id, index) => session(id, { projectKey: 'uuid-home', folderId: 'sub', updatedAtMs: clock[buckets[index]] }));
  items.push(session('parent', { projectKey: 'uuid-home', folderId: 'root', updatedAtMs: clock.week }), session('plain', { projectKey: 'uuid-home', updatedAtMs: clock.older }));
  controller.setData({ sessions: items, taxonomy: { ...data.taxonomy, orderMap: { sub: ids } } });
  const sub = root.querySelector('[data-folder-node="sub"]');
  assert.equal(root.querySelectorAll('.tree-time-divider').length, 0, '已彻底移除近期/今天/本周时间分隔线');
  assert.deepEqual(sub.children.filter((node) => node.hasAttribute('data-session')).map((node) => node.dataset.session), ids);
  assert.deepEqual(
    ids.map((id) => root.querySelector(`[data-session="${id}"]`).querySelector('.session-time').dataset.timeBucket),
    buckets
  );
  sub.querySelector('summary').focus();
  for (const id of ids) { treeKey(h, root, 'ArrowDown'); assert.equal(root.activeElement.dataset.session, id); }
  for (const id of [...ids].reverse().slice(1)) { treeKey(h, root, 'ArrowUp'); assert.equal(root.activeElement.dataset.session, id); }
  treeKey(h, root, 'ArrowUp'); assert.equal(root.activeElement, sub.querySelector('summary'));
  const transfer = { setData() {}, setDragImage() {} }; const row = root.querySelector('[data-session="b"]');
  h.emit(root, 'dragstart', { target: row, dataTransfer: transfer });
  const target = root.querySelector('[data-session="d"]'); const args = { target: root.host, path: [target, sub, root, root.host], clientY: 999, dataTransfer: transfer };
  assert.equal(h.emit(h.doc, 'dragover', args).defaultPrevented, true); h.emit(h.doc, 'drop', args); await flush();
  assert.deepEqual(drops[0].orderedIds, ['a', 'c', 'd', 'b', 'e']); assert.deepEqual(drops[0].conversationIds, ['b']);
  assert.equal(sub.querySelector('[data-session="b"]'), row); assert.equal(h.timers.size, 0);
});

test('#132 树快筛：状态与时间菜单多选、文本交集、清空、Esc 与卸载归零', (t) => {
  const h = domHarness(t); const clock = sessionClock(t); const { controller, root, data } = treeFixture(h);
  controller.setProjectScope('all');
  const settings = { a: ['running', 'recent'], b: ['unread_done', 'recent'], c: ['waiting_input', 'today'], plain: ['idle', 'older'], foreign: ['waiting_approval', 'week'] };
  controller.setData({ activeConversationId: '', sessions: data.sessions.map((item) => ({ ...item, state: settings[item.conversationId][0], updatedAtMs: clock[settings[item.conversationId][1]] })) });
  const input = root.querySelector('[data-tree-search]');
  const statusBtn = root.querySelector('[data-tree-action="toggle-status-menu"]');
  const pop = root.querySelector('.pt-pop');
  const ids = () => root.querySelectorAll('[data-session]').map((row) => row.dataset.session).sort();
  const openStatusMenu = () => { if (pop.hidden) h.emit(root, 'click', { target: statusBtn }); };
  const clickOp = (op) => { openStatusMenu(); h.emit(root, 'click', { target: pop.querySelector(`[data-pt-op="${op}"]`) }); };
  assert.equal(pop.hidden, true);
  for (const [value, expected] of [['running', ['a']], ['waiting', ['c', 'foreign']], ['unread_done', ['b']], ['idle', ['plain']]]) {
    clickOp(`status:${value}`); assert.deepEqual(ids(), expected);
    assert.equal(root.querySelector('[data-folder-node="empty"]'), null);
    clickOp(`status:${value}`); assert.equal(ids().length, 5);
  }
  for (const [value, expected] of [['recent', ['a', 'b']], ['today', ['c']], ['week', ['foreign']], ['older', ['plain']]]) {
    clickOp(`time:${value}`); assert.deepEqual(ids(), expected);
  }
  clickOp('status:all'); assert.equal(ids().length, 5);
  clickOp('status:unread_done'); clickOp('time:recent');
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-filter"]') });
  input.value = '"会话 b'; h.emit(root, 'input', { target: input }); assert.deepEqual(ids(), ['b']);
  for (const extra of [{ isComposing: true }, { keyCode: 229 }]) assert.equal(treeKey(h, root, 'Escape', input, extra).defaultPrevented, false);
  treeKey(h, root, 'Escape', input); assert.equal(input.value, ''); assert.equal(root.querySelector('#tree-filter').hidden, true);
  // 退出搜索后再次按 Esc 清空状态与时间筛选
  treeKey(h, root, 'Escape', statusBtn); assert.equal(ids().length, 5);
  clickOp('status:running'); clickOp('time:recent');
  controller.dispose(); controller.dispose();
  for (const key of ['treeQuery', 'treeStatusFilter', 'treeTimeFilter', 'query', 'tagFilter']) assert.equal(controller[key], '');
  assert.equal(controller.treeFilterOpen, false); assert.equal(h.root(sidebar.SIDEBAR_TREE_HOST_ID), undefined);
  assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0); h.tick(1000); assert.equal(h.timers.size, 0);
});

test('#132 原生行状态与悬停详情：七态单一标记、展开实时算四档时间与分区标签、主题更新与零残留', (t) => {
  const h = domHarness(t); const clock = sessionClock(t); const buckets = ['recent', 'today', 'week', 'older'];
  const originals = new Map(); const rows = new Map(statusCases.map(([state]) => {
    const row = sidebarRow(h, state); row.style = Object.freeze({ cssText: 'color:red;' });
    const time = h.doc.createElement('time'); time.textContent = '36m'; row.appendChild(time);
    originals.set(state, { html: row.innerHTML, time, link: row.querySelector('a') }); return [state, row];
  }));
  const missing = sidebarRow(h, 'unknown'); const store = taxonomy({ folders: [folder('root', null, { name: '版本' }), folder('f', 'root', { name: '末级分区' })] });
  const items = statusCases.map(([state], index) => session(state, { state, updatedAtMs: clock[buckets[index % 4]],
    ...(state === 'idle' ? {} : { folderId: 'f', tags: ['一', '二'] }) }));
  const controller = new sidebar.SidebarSwitcherController({ sidebarTreeEnabled: false, initialData: { sessions: items, taxonomy: store } });
  h.cleanup.push(() => controller.dispose());
  for (const [themeMode, isDark, accentPreset] of [['crystal', false, 'cobalt'], ['aurora', true, 'iris']]) {
    controller.updateOptions({ themeMode, isDark, accentPreset });
    for (const [index, [state, kind, label]] of statusCases.entries()) {
      const row = rows.get(state);
      const isLive = ['running', 'waiting_approval', 'waiting_input', 'error', 'stalled'].includes(state);
      const badge = row.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`);
      assert.equal(row.getAttribute(sidebar.SIDEBAR_STATE_ATTR), state);
      assert.equal(row.querySelector('a'), originals.get(state).link);
      assert.equal(row.style.cssText, 'color:red;');
      if (isLive) {
        assert.ok(badge);
        assert.equal(badge.dataset.state, state);
        assert.equal(badge.dataset.kind, kind);
        assert.equal(badge.querySelector('[data-sidebar-status-text]').textContent, label);
        assert.equal(badge.nextSibling, originals.get(state).time);
        assert.equal(originals.get(state).time.getAttribute(sidebar.NATIVE_TIME_HIDDEN_ATTR), '1');
        controller.syncSidebarBadges(); assert.equal(row.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`), badge);
      } else {
        assert.equal(badge, null);
        assert.equal(originals.get(state).time.hasAttribute(sidebar.NATIVE_TIME_HIDDEN_ATTR), false);
      }
      // 悬停标题 480ms 后校验完整路径、状态、时间分组与标签
      const titleEl = row.querySelector('[data-testid="conversation-title"]');
      h.emit(h.doc, 'pointerover', { target: titleEl, pointerType: 'mouse' });
      h.tick(480);
      const tip = h.root(sidebar.NATIVE_ROW_TOOLTIP_HOST_ID)?.querySelector('.native-row-tip');
      assert.ok(tip);
      const bucket = buckets[index % 4];
      assert.equal(tip.querySelector('[data-tip-state]').textContent, label);
      assert.equal(tip.querySelector('[data-tip-bucket]').dataset.tipBucket, bucket);
      assert.equal(tip.querySelector('[data-tip-bucket]').textContent, { recent: '近期', today: '今天', week: '本周', older: '较久' }[bucket]);
      if (state === 'idle') {
        assert.equal(tip.querySelector('.path'), null);
        assert.equal(tip.querySelector('.tags'), null);
      } else {
        assert.equal(tip.querySelector('.path').textContent, '版本 / 末级分区');
        assert.deepEqual(tip.querySelectorAll('.tip-tag').map((el) => el.textContent), ['一', '二']);
      }
      h.emit(h.doc, 'pointerout', { target: titleEl, relatedTarget: h.doc.body });
      assert.equal(h.root(sidebar.NATIVE_ROW_TOOLTIP_HOST_ID), undefined);
    }
  }
  assert.equal(missing.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`), null);
  assert.equal(missing.hasAttribute(sidebar.SIDEBAR_MANAGED_ATTR), false);
  assert.equal(h.doc.querySelectorAll('[data-agy-prism-sidebar-status-style]').length, 1);
  const css = h.doc.querySelector('[data-agy-prism-sidebar-status-style]').textContent;
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/); assert.match(css, /animation: none !important/);
  const recycled = rows.get('running'); recycled.querySelector('a').setAttribute('href', '/c/unknown'); controller.syncSidebarBadges();
  assert.equal(recycled.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`), null);
  assert.equal(originals.get('running').time.hasAttribute(sidebar.NATIVE_TIME_HIDDEN_ATTR), false);
  recycled.querySelector('a').setAttribute('href', '/c/running');
  controller.dispose();
  for (const [state, row] of rows) assert.equal(row.innerHTML, originals.get(state).html);
  assert.equal(h.doc.querySelector('[data-agy-prism-sidebar-status-style]'), null); assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0);
});

test('#132 原生微标：实时尾标复用，跨时间档展开取最新值，状态变更恢复原生时间与关闭零残留', (t) => {
  const h = domHarness(t); const clock = sessionClock(t); const row = sidebarRow(h, 'a'); const nativeHtml = row.innerHTML;
  const titleEl = row.querySelector('[data-testid="conversation-title"]');
  const updatedAtMs = clock.now - 120 * 60_000;
  const controller = new sidebar.SidebarSwitcherController({ sidebarTreeEnabled: false, initialData: { sessions: [session('a', { state: 'running', updatedAtMs })] } });
  h.cleanup.push(() => controller.dispose());
  const badge = () => row.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`); let previous = badge();
  controller.setData({}); assert.equal(badge(), previous);
  // 跨时间档推进时钟后展开提示，实时取最新时间分组
  for (const [now, bucket, label] of [[clock.now, 'recent', '近期'], [clock.now + 1, 'today', '今天'], [new Date(2026, 10, 29, 15).getTime(), 'week', '本周'], [new Date(2026, 11, 5, 15).getTime(), 'older', '较久']]) {
    clock.now = now;
    h.emit(h.doc, 'pointerover', { target: titleEl, pointerType: 'mouse' });
    h.tick(480);
    const tip = h.root(sidebar.NATIVE_ROW_TOOLTIP_HOST_ID)?.querySelector('.native-row-tip');
    assert.equal(tip.querySelector('[data-tip-bucket]').dataset.tipBucket, bucket);
    assert.equal(tip.querySelector('[data-tip-bucket]').textContent, label);
    h.emit(h.doc, 'pointerout', { target: titleEl, relatedTarget: h.doc.body });
  }
  controller.setData({ sessions: [session('a', { state: 'idle', updatedAtMs })] });
  assert.equal(badge(), null);
  assert.equal(row.getAttribute(sidebar.SIDEBAR_STATE_ATTR), 'idle');
  controller.setData({ sessions: [] }); assert.equal(badge(), null); assert.equal(row.innerHTML, nativeHtml);
  assert.equal(h.doc.querySelector('[data-agy-prism-sidebar-status-style]'), null);
  controller.setData({ sessions: [session('a', { state: 'running' })] }); assert.ok(badge()); controller.updateOptions({ sidebarBadgesEnabled: false });
  assert.equal(row.innerHTML, nativeHtml); assert.equal(h.doc.querySelector('[data-agy-prism-sidebar-status-style]'), null);
});

for (const canSwitch of [false, true]) {
  test(`#132 点击未读：不可变乐观回执同步所有视图，onSwitchSession ${canSwitch ? '存在时关闭' : '缺省时保留弹窗'}`, (t) => {
    const h = domHarness(t); const clock = sessionClock(t); const receipts = []; const switches = [];
    const { controller, root, anchor, data } = treeFixture(h, { sidebarBadgesEnabled: true, edgeDockEnabled: true,
      onAcknowledgeSession: (id, updatedAtMs) => { receipts.push([id, updatedAtMs]); }, onSwitchSession: canSwitch ? (id) => { switches.push(id); } : undefined });
    const items = Object.freeze(data.sessions.map((item) => Object.freeze({ ...item, state: item.conversationId === 'a' ? 'unread_done' : item.state, updatedAtMs: clock.recent })));
    const snapshot = JSON.stringify(items);
    controller.setData({ sessions: items, taxonomy: { ...data.taxonomy, sessions: { a: { conversationId: 'a', updatedAtMs: clock.now + 60_000 } } } });
    controller.openSwitcher(); controller.toggleEdgeDock(true);
    const row = root.querySelector('[data-session="a"]'); row.focus();
    const nativeRow = anchor.querySelector('[data-testid="conversation-row-sidebar"]');
    assert.equal(row.dataset.state, 'unread_done'); assert.equal(nativeRow.getAttribute(sidebar.SIDEBAR_STATE_ATTR), 'unread_done');
    h.emit(root, 'click', { target: row.querySelector('.title') });
    assert.deepEqual(receipts, [['a', clock.recent]]); assert.deepEqual(switches, canSwitch ? ['a'] : []);
    assert.equal(JSON.stringify(items), snapshot); assert.equal(items[0].state, 'unread_done'); assert.notEqual(controller.data.sessions, items);
    assert.notEqual(controller.data.sessions[0], items[0]); assert.equal(controller.data.sessions[1], items[1]);
    assert.equal(root.querySelector('[data-session="a"]').dataset.state, 'idle'); assert.equal(root.querySelector('[data-session="a"]').dataset.statusKind, 'read');
    assert.equal(root.activeElement, root.querySelector('[data-session="a"]'));
    assert.equal(nativeRow.getAttribute(sidebar.SIDEBAR_STATE_ATTR), 'idle');
    assert.equal(anchor.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`), null);
    assert.equal(h.root(sidebar.EDGE_DOCK_HOST_ID).querySelector('[data-session="a"]').querySelector('.status-pill').textContent, '已读');
    const switcher = h.root(sidebar.QUICK_SWITCHER_HOST_ID);
    if (canSwitch) assert.equal(switcher, undefined); else assert.equal(switcher.querySelector('[data-session="a"]').dataset.state, 'idle');
    h.emit(root, 'click', { target: root.querySelector('[data-session="a"]') }); controller.setData({ activeConversationId: 'a' });
    assert.equal(receipts.length, 1); assert.equal(h.timers.size, 0);
  });
}

test('#132 活跃会话：setData 自动确认新快照，缺少时间戳不伪造时间，回调失败不阻断本地已读', (t) => {
  const h = domHarness(t); const clock = sessionClock(t); const receipts = [];
  const { controller, root, anchor, data } = treeFixture(h, { sidebarBadgesEnabled: true, edgeDockEnabled: true,
    onAcknowledgeSession: (id, updatedAtMs) => { receipts.push([id, updatedAtMs]); if (id === 'b') throw new Error('Receipt failed'); } });
  const items = Object.freeze(data.sessions.map((item) => Object.freeze({ ...item, state: ['a', 'b'].includes(item.conversationId) ? 'unread_done' : 'idle', updatedAtMs: item.conversationId === 'b' ? undefined : clock.recent })));
  controller.setData({ activeConversationId: '', sessions: items }); assert.deepEqual(receipts, []);
  controller.openSwitcher(); controller.setData({ activeConversationId: 'a' });
  assert.deepEqual(receipts, [['a', clock.recent]]); assert.equal(controller.data.sessions[0].state, 'idle'); assert.equal(items[0].state, 'unread_done');
  assert.equal(anchor.querySelector('[data-testid="conversation-row-sidebar"]').getAttribute(sidebar.SIDEBAR_STATE_ATTR), 'idle');
  assert.equal(root.querySelector('[data-session="a"]').dataset.state, 'idle');
  assert.equal(h.root(sidebar.QUICK_SWITCHER_HOST_ID).querySelector('[data-session="a"]').dataset.state, 'idle');
  assert.equal(h.root(sidebar.EDGE_DOCK_HOST_ID).querySelector('[data-session="a"]').dataset.state, 'idle');
  controller.setData({}); assert.equal(receipts.length, 1);
  controller.setData({ activeConversationId: 'b' }); assert.deepEqual(receipts.at(-1), ['b', undefined]);
  assert.equal(root.querySelector('[data-session="b"]').querySelector('.status-pill').textContent, '已读'); assert.equal(items[1].state, 'unread_done');
  controller.setData({ activeConversationId: 'missing' }); assert.equal(receipts.length, 2);
  controller.setData({ activeConversationId: 'a', sessions: Object.freeze([Object.freeze(session('a', { state: 'unread_done', updatedAtMs: clock.now }))]) });
  assert.deepEqual(receipts.at(-1), ['a', clock.now]); assert.equal(root.querySelector('[data-session="a"]').dataset.state, 'idle');
  controller.dispose(); controller.setData({ activeConversationId: 'b', sessions: items }); assert.equal(receipts.length, 3);
  assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0); assert.equal(h.doc.querySelector('[data-agy-prism-sidebar-status-style]'), null);
});

test('#149 真实回复时间：移入老会话不刷新时间，忽略分类时间及残留会话 sortOrder', (t) => {
  const clock = sessionClock(t);
  const items = Object.freeze([
    Object.freeze(session('old', { updatedAtMs: clock.older, sortOrder: -100 })),
    Object.freeze(session('middle', { updatedAtMs: clock.week, lastModifiedMs: clock.today, folderId: 'f', sortOrder: -10 })),
    Object.freeze(session('new', { updatedAtMs: clock.recent, lastModifiedMs: clock.week, folderId: 'f', sortOrder: 999 })),
    Object.freeze(session('missing-time', { updatedAtMs: undefined, folderId: 'f', sortOrder: -999 })),
  ]);
  const store = taxonomy({ folders: [folder('f')], sessions: {
    old: { conversationId: 'old', folderId: 'f', sortOrder: -999, updatedAtMs: clock.now + 99_000 },
    'missing-time': { conversationId: 'missing-time', updatedAtMs: clock.now },
  } });
  const before = JSON.stringify([items, store]);
  const result = buildProjectFolderTree(store.folders, items, { taxonomy: store }).roots[0].sessions;
  assert.deepEqual(result.map((item) => [item.conversationId, item.updatedAtMs]), [
    ['new', clock.recent], ['middle', clock.today], ['old', clock.older], ['missing-time', 0],
  ]);
  assert.deepEqual(filterAndRankSessions(items, store, 'is:recent').map((item) => item.conversationId), ['new']);
  assert.deepEqual(filterAndRankSessions(items, store, 'is:older').map((item) => item.conversationId), ['old', 'missing-time']);
  assert.equal(result.find((item) => item.conversationId === 'old').folderId, 'f');
  assert.equal(JSON.stringify([items, store]), before);
});

test('#149 槽位保序：手工相对顺序与新中老会话时间槽位独立，输入置换结果确定', () => {
  const base = [session('manual-new', { updatedAtMs: 100 }), session('manual-middle', { updatedAtMs: 60 }), session('manual-old', { updatedAtMs: 20 }),
    session('incoming-new', { updatedAtMs: 120, sortOrder: 999 }), session('incoming-middle', { updatedAtMs: 80, sortOrder: -999 }), session('incoming-old', { updatedAtMs: 10, sortOrder: -9999 })];
  const manualOrders = [['manual-old', 'manual-new', 'manual-middle'], ['manual-middle', 'manual-old', 'manual-new'], ['manual-new', 'manual-middle', 'manual-old']];
  for (const key of ['f', 'ungrouped', '']) {
    const folders = key === 'f' ? [folder('f')] : [];
    for (const order of manualOrders) {
      const store = taxonomy({ folders, orderMap: { [key]: ['missing', ...order, order[0]] } });
      for (let offset = 0; offset < base.length; offset++) {
        const items = [...base.slice(offset), ...base.slice(0, offset)].reverse().map((item) => ({ ...item, folderId: key === 'f' ? 'f' : null }));
        const before = JSON.stringify([items, store]);
        const tree = buildProjectFolderTree(folders, items, { taxonomy: store });
        const result = key === 'f' ? tree.roots[0].sessions : tree.ungrouped;
        assert.deepEqual(result.map((item) => item.conversationId), ['incoming-new', order[0], 'incoming-middle', order[1], order[2], 'incoming-old']);
        assert.deepEqual(result.filter((item) => item.conversationId.startsWith('manual-')).map((item) => item.conversationId), order);
        assert.equal(new Set(result.map((item) => item.conversationId)).size, base.length);
        assert.equal(JSON.stringify([items, store]), before);
      }
    }
  }
  // 无显式手工列表时同时间按标识稳定排序，不能用历史 sortOrder 打破时间主序。
  assert.deepEqual(buildProjectFolderTree([], [session('b', { sortOrder: -1 }), session('a', { sortOrder: 99 })]).ungrouped.map((item) => item.conversationId), ['a', 'b']);
});

test('#149 当前树会话：双主题定稿浅色/深色适配、左中轴竖条与键盘细环，单击多选共存', (t) => {
  const h = domHarness(t); const { controller, root } = treeFixture(h);
  const current = '.tree-session[data-current=true]'; const selected = '.tree-session[aria-selected=true]';
  h.emit(root, 'click', { target: root.querySelector('[data-session="b"]') });
  const row = root.querySelector('[data-session="b"]'); row.focus();
  for (const [themeMode, isDark, accentPreset] of [['crystal', false, undefined], ['crystal', false, 'cobalt'], ['aurora', true, 'iris']]) {
    controller.updateOptions({ themeMode, isDark, accentPreset });
    assert.equal(root.querySelector('[data-session="b"]'), row); assert.equal(root.activeElement, row);
    assert.equal(row.dataset.current, 'true'); assert.equal(row.getAttribute('aria-selected'), 'true');
    assert.equal(cssDeclarations(root, '.tree-session').position, 'relative');
    const curDecl = cssDeclarations(root, current);
    assert.equal(curDecl.background, 'var(--pt-active-bg)');
    assert.equal(curDecl['border-color'], 'transparent');
    assert.equal(curDecl.color, 'var(--pt-active-fg)');
    assert.match(cssRule(root, `${current}::before`), /width:3px;height:13px;background:var\(--pt-active-bar\)/);
    assert.match(cssRule(root, `${current} .title`), /color:var\(--pt-active-fg\);font-weight:500/);
    assert.equal(cssDeclarations(root, `${current}:hover`).background, 'var(--pt-active-hover)');
    assert.equal(cssRule(root, '.tree-session:focus'), 'outline:none');
    assert.deepEqual(cssDeclarations(root, '.tree-session:focus-visible'), { outline: '2px solid var(--pt-focus-ring)', 'outline-offset': '-2px' });
    const css = root.querySelector('style').textContent;
    if (!isDark && !accentPreset) {
      assert.match(css, /--pt-active-bg:#edf0ff;/);
      assert.match(css, /--pt-active-fg:#3547af;/);
      assert.match(css, /--pt-active-bar:#5965d0;/);
    }
    assert.ok(css.indexOf('.session-row[aria-selected=true]{') < css.indexOf(`${selected}{`));
    assert.ok(css.indexOf(`${selected}{`) < css.indexOf(`${current}{`));
    assert.ok(css.indexOf(`${selected}:hover{`) < css.indexOf(`${current}:hover{`));
    assert.equal(cssDeclarations(root, selected)['box-shadow'], undefined);
  }
});

test('#149 原生当前态：虚拟行转移、无微标仍高亮、主题热更新与关闭卸载不污染宿主', (t) => {
  const h = domHarness(t); const first = sidebarRow(h, 'a'); const second = sidebarRow(h, 'b', false);
  const original = [first.innerHTML, second.innerHTML];
  for (const row of [first, second]) row.style = Object.freeze({ cssText: 'color:red;' });
  const controller = new sidebar.SidebarSwitcherController({ sidebarTreeEnabled: false, initialData: { sessions: [session('a'), session('b')], activeConversationId: 'a' } });
  h.cleanup.push(() => controller.dispose());
  const attr = sidebar.SIDEBAR_ACTIVE_ATTR; assert.equal(attr, 'data-agy-prism-sidebar-active');
  const active = () => h.doc.querySelectorAll(`[${attr}="1"]`);
  const style = () => h.doc.querySelector('[data-agy-prism-sidebar-status-style]');
  assert.deepEqual(active(), [first]); const sheet = style();
  for (const [themeMode, isDark, accentPreset] of [['host', false, undefined], ['crystal', false, 'cobalt'], ['aurora', true, 'iris']]) {
    controller.updateOptions({ themeMode, isDark, accentPreset });
    assert.equal(style(), sheet); assert.equal(h.doc.querySelectorAll('[data-agy-prism-sidebar-status-style]').length, 1);
    assert.doesNotMatch(sheet.textContent, /linear-gradient|radial-gradient|inset 0 0 0 1px/);
    assert.doesNotMatch(sheet.textContent, /transform:|z-index:|backdrop-filter/);
    assert.ok(sheet.textContent.includes('background-image: none !important;'));
    assert.ok(sheet.textContent.includes('box-shadow: none !important;'));
    assert.ok(sheet.textContent.includes('[data-testid="conversation-row-sidebar"]:hover {'));
    assert.ok(sheet.textContent.includes('[data-testid="conversation-row-sidebar"]:focus-visible,'));
    if (!isDark && !accentPreset) {
      assert.ok(sheet.textContent.includes('background-color: #e5eaff !important;'));
      assert.ok(sheet.textContent.includes('color: #3547af !important;'));
      assert.ok(sheet.textContent.includes('background:#5965d0;'));
    }
  }
  controller.setData({ activeConversationId: 'b' }); assert.deepEqual(active(), [second]); assert.equal(first.hasAttribute(attr), false);
  controller.setData({ activeConversationId: 'a', sessions: [] }); assert.deepEqual(active(), [first]); assert.equal(style(), sheet);
  assert.equal(first.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`), null);
  first.querySelector('a').setAttribute('href', '/c/unknown'); controller.syncSidebarBadges(); assert.deepEqual(active(), []); assert.equal(style(), null);
  first.querySelector('a').setAttribute('href', '/c/a'); controller.syncSidebarBadges(); assert.deepEqual(active(), [first]); assert.ok(style());
  first.remove(); controller.syncSidebarBadges(); assert.equal(first.hasAttribute(attr), false); assert.equal(style(), null);
  h.doc.body.appendChild(first); controller.syncSidebarBadges(); assert.equal(first.getAttribute(attr), '1');
  first.querySelector('a').removeAttribute('href'); first.removeAttribute('data-cascade-id'); controller.syncSidebarBadges();
  assert.equal(first.hasAttribute(attr), false); assert.equal(style(), null);
  first.querySelector('a').setAttribute('href', '/c/a');
  controller.setData({ sessions: [session('a'), session('b')] }); controller.updateOptions({ sidebarBadgesEnabled: false });
  assert.deepEqual(active(), []); assert.equal(style(), null); assert.equal(controller.activeRows.size, 0);
  controller.updateOptions({ sidebarBadgesEnabled: true }); assert.deepEqual(active(), [first]);
  controller.dispose(); controller.dispose(); controller.syncSidebarBadges();
  assert.deepEqual(active(), []); assert.equal(style(), null); assert.equal(controller.activeRows.size, 0);
  assert.deepEqual([first.innerHTML, second.innerHTML], original); assert.ok([first, second].every((row) => row.style.cssText === 'color:red;'));
  assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0);
});

test('侧栏会话已移除悬浮简介：原生行与树行悬停均零计时器、零悬浮浮层', (t) => {
  const h = domHarness(t); const native = sidebarRow(h, 'a');
  const { controller, root } = treeFixture(h, { sidebarBadgesEnabled: true });
  assert.equal('HOVER_CARD_HOST_ID' in sidebar, false);
  h.emit(h.doc, 'pointerover', { target: native });
  h.emit(h.doc, 'pointerover', { target: root.host, path: [root.querySelector('[data-session="a"]'), root, root.host] });
  h.tick(1500);
  assert.equal(h.timers.size, 0);
  assert.equal(h.root('agy-prism-l2-sidebar-hover-card'), undefined);
  controller.dispose(); assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0);
});

test('#149 快速切换器右侧预览：七态药丸、精准时间与主题响应完整保留', (t) => {
  const h = domHarness(t); const clock = sessionClock(t); const { controller, data } = treeFixture(h, { onSessionAction() {}, onCopyHandoff() {} });
  for (const [state, , label, hollow, pulse] of statusCases) {
    controller.setData({ sessions: data.sessions.map((item) => ({ ...item, state, updatedAtMs: clock.today })) });
    controller.openSwitcher(); const quick = h.root(sidebar.QUICK_SWITCHER_HOST_ID);
    const status = quick.querySelector('.preview-status');
    assert.equal(status.dataset.state, state); assert.equal(status.querySelector('.status-pill').textContent, label);
    assert.doesNotMatch(status.textContent, /空闲/); assert.match(status.textContent, /开发\/即可/);
    assert.equal(status.querySelector('.session-time').textContent, '09:07');
    assert.equal(status.querySelector('.session-time').getAttribute('title'), new Date(clock.today).toLocaleString());
    const dot = status.querySelector('.dot.status-dot'); assert.equal(dot.dataset.hollow, String(hollow)); assert.equal(dot.dataset.pulse, String(pulse));
    assert.match(cssRule(quick, '.status-dot'), /width:7px;height:7px/);
    for (const [themeMode, isDark] of [['crystal', false], ['aurora', true]]) {
      controller.updateOptions({ themeMode, isDark }); const visual = resolveSessionStatusVisual(state, resolveLayer2SurfacePalette(themeMode, isDark));
      assert.equal(cssDeclarations(quick, `.preview-status[data-state=${state}]`)['--pill-text'], visual.pillText);
    }
    controller.closeSwitcher();
  }
});

test('#149 树右键：会话、分区（含展开区）、未分组与项目准确回调，Shift 和输入框放行，留白拦截裸菜单', (t) => {
  const h = domHarness(t); const sessions = []; const folders = []; const ungrouped = []; const projects = [];
  const { root, controller } = treeFixture(h, {
    onOpenSessionContextMenu: (item) => sessions.push(item),
    onOpenFolderContextMenu: (item) => folders.push(item),
    onOpenUngroupedContextMenu: (item) => ungrouped.push(item),
    onOpenProjectContextMenu: (item) => projects.push(item)
  });
  // 单项目模式下右键顶栏项目按钮也能打开项目右键菜单
  h.emit(root, 'contextmenu', { target: root.querySelector('.pt-project'), clientX: 40, clientY: 20 });
  assert.deepEqual(projects.pop(), { projectKey: 'uuid-home', projectLabel: 'home-repo', clientX: 40, clientY: 20 });
  controller.setProjectScope('all');
  const targets = [
    root.querySelector('[data-session="a"]').querySelector('.title'),
    root.querySelector('[data-folder-node="sub"]').querySelector('.folder-name'),
    root.querySelector('[data-folder-node="sub"]'),
    root.querySelector('[data-ungrouped]').querySelector('summary'),
    root.querySelector('[data-project-group="uuid-home"]').querySelector('.project-name')
  ];
  for (const target of targets) {
    const event = h.emit(root, 'contextmenu', { target, clientX: 98, clientY: 123 });
    assert.equal(event.defaultPrevented, true); assert.equal(event.cancelBubble, true);
    assert.equal(h.emit(root, 'contextmenu', { target, shiftKey: true }).defaultPrevented, false);
  }
  assert.deepEqual(sessions, [{ conversationId: 'a', title: '会话 a', clientX: 98, clientY: 123 }]);
  assert.deepEqual(folders, [
    { folderId: 'sub', folderName: '即可', projectKey: 'uuid-home', clientX: 98, clientY: 123 },
    { folderId: 'sub', folderName: '即可', projectKey: 'uuid-home', clientX: 98, clientY: 123 }
  ]);
  assert.deepEqual(ungrouped, [{ projectKey: 'uuid-home', projectLabel: 'home-repo', clientX: 98, clientY: 123 }]);
  assert.deepEqual(projects, [{ projectKey: 'uuid-home', projectLabel: 'home-repo', clientX: 98, clientY: 123 }]);
  for (const target of [root.querySelector('.tree-panel'), root.querySelector('.tree-scroll')]) {
    const event = h.emit(root, 'contextmenu', { target }); assert.equal(event.defaultPrevented, true); assert.equal(event.cancelBubble, true);
    assert.equal(h.emit(root, 'contextmenu', { target, shiftKey: true }).defaultPrevented, false);
  }
  assert.equal(h.emit(root, 'contextmenu', { target: root.querySelector('[data-tree-search]') }).defaultPrevented, false);
  const textarea = h.doc.createElement('textarea'); root.querySelector('.tree-panel').appendChild(textarea);
  assert.equal(h.emit(root, 'contextmenu', { target: textarea }).defaultPrevented, false);
  controller.updateOptions({ onOpenFolderContextMenu: undefined, onOpenUngroupedContextMenu: undefined, onOpenProjectContextMenu: undefined });
  for (const target of [root.querySelector('[data-folder-node="sub"]').querySelector('summary'), root.querySelector('[data-ungrouped]').querySelector('summary'), root.querySelector('[data-project-group]').querySelector('summary')]) assert.equal(h.emit(root, 'contextmenu', { target }).defaultPrevented, true);
  assert.equal(folders.length, 2); assert.equal(ungrouped.length, 1); assert.equal(projects.length, 1);
});

test('#149 公开树操作：项目别名展开折叠隔离，内联创建、重命名与删除确认复用', async (t) => {
  const h = domHarness(t); const created = []; const renamed = []; const deleted = [];
  const { controller, root } = treeFixture(h, { onCreateFolder: (item) => created.push(item), onRenameFolder: (item) => renamed.push(item), onDeleteFolder: (item) => deleted.push(item) });
  controller.setProjectScope('all');
  const details = (key) => root.querySelector(`[data-project-group="${key}"]`);
  const openStates = (key) => [details(key), ...details(key).querySelectorAll('details')].map((node) => node.open);
  controller.setAllFoldersOpen('other', true); controller.setAllFoldersOpen('home-repo', false);
  assert.ok(openStates('uuid-home').every((open) => !open)); assert.ok(openStates('other').every(Boolean));
  controller.setData({}); assert.ok(openStates('uuid-home').every((open) => !open));
  controller.setAllFoldersOpen('uuid-home', true); assert.ok(openStates('uuid-home').every(Boolean));
  controller.setAllFoldersOpen('other', false); assert.ok(openStates('other').every((open) => !open));
  controller.setSidebarViewMode('native'); controller.openCreateFolderEditor('home-repo');
  assert.equal(controller.getSidebarViewMode(), 'tree'); let form = root.querySelector('.tree-editor');
  assert.equal(form.parentNode, details('uuid-home')); assert.equal(form.dataset.project, 'uuid-home'); assert.equal(form.dataset.parent, '');
  form.querySelector('input').value = '顶级'; h.emit(root, 'submit', { target: form }); await flush();
  assert.deepEqual(created[0], { name: '顶级', projectKey: 'uuid-home', parentId: null });
  controller.setAllFoldersOpen('home-repo', false); controller.openCreateFolderEditor('uuid-home', 'sub');
  form = root.querySelector('.tree-editor'); assert.equal(form.parentNode.dataset.folderNode, 'sub');
  assert.equal(details('uuid-home').open, true); assert.equal(root.querySelector('[data-folder-node="root"]').open, true);
  assert.equal(root.querySelector('[data-folder-node="sub"]').open, true); form.querySelector('input').value = '子级';
  h.emit(root, 'submit', { target: form }); await flush(); assert.deepEqual(created[1], { name: '子级', projectKey: 'home-repo', parentId: 'sub' });
  controller.openRenameFolderEditor('sub'); form = root.querySelector('.tree-editor'); const input = form.querySelector('input');
  assert.equal(input.value, '即可'); assert.equal(root.activeElement, input); assert.equal(input.selectionEnd, input.value.length);
  controller.openRenameFolderEditor('missing'); controller.openDeleteFolderConfirm('missing'); assert.equal(root.querySelector('.tree-editor'), form);
  input.value = '新名'; h.emit(root, 'submit', { target: form }); await flush(); assert.deepEqual(renamed, [{ folderId: 'sub', name: '新名', projectKey: 'home-repo' }]);
  controller.openDeleteFolderConfirm('sub'); form = root.querySelector('.tree-editor'); assert.equal(deleted.length, 0);
  assert.match(form.textContent, /仅将会话移回未分组，不删除对话/);
  h.emit(root, 'click', { target: form.querySelector('[data-tree-action="cancel-editor"]') }); assert.equal(deleted.length, 0);
  controller.openDeleteFolderConfirm('sub'); h.emit(root, 'submit', { target: root.querySelector('.tree-editor') }); await flush();
  assert.deepEqual(deleted, [{ folderId: 'sub', projectKey: 'home-repo' }]);
  controller.setAllFoldersOpen('uuid-home', false); controller.setData({}); assert.ok(openStates('uuid-home').every((open) => !open));
  controller.dispose(); controller.openCreateFolderEditor('uuid-home'); controller.openRenameFolderEditor('sub'); controller.openDeleteFolderConfirm('sub'); controller.setAllFoldersOpen('uuid-home', true);
  assert.equal(h.root(sidebar.SIDEBAR_TREE_HOST_ID), undefined); assert.equal(controller.projectOpen.size, 0); assert.equal(h.listenerCount(), 0);
});

test('#149 观察器：仅观察最近独立侧栏，锚点更换及断开时重新绑定，禁用后不复活', async (t) => {
  const h = domHarness(t); const container = h.doc.createElement('aside'); h.doc.body.appendChild(container);
  const anchor = nativeSidebar(h); container.appendChild(anchor);
  const controller = new sidebar.SidebarSwitcherController({ initialData: { sessions: [session('a')] } }); h.cleanup.push(() => controller.dispose());
  const observer = h.observers[0]; assert.equal(observer.target, container); assert.notEqual(observer.target, h.doc.body);
  assert.equal(observer.options.subtree, true); assert.equal(observer.options.childList, true); assert.equal(observer.options.characterData, undefined);
  const calls = t.mock.method(anchor, 'getBoundingClientRect');
  observer.callback([{ type: 'childList', target: anchor }]); await flush(); assert.equal(calls.mock.callCount(), 1);
  container.remove(); controller.syncSidebarTreeGeometry(); assert.equal(observer.target, h.doc.body);
  const replacement = nativeSidebar(h, true); controller.syncSidebarBadges(); assert.equal(observer.target, replacement);
  const wrapper = h.doc.createElement('div'); wrapper.dataset.testid = 'sidebar'; h.doc.body.appendChild(wrapper); wrapper.appendChild(replacement);
  controller.syncSidebarTreeGeometry(); assert.equal(observer.target, wrapper);
  controller.updateOptions({ sidebarTreeEnabled: false }); assert.equal(observer.target, wrapper);
  wrapper.remove(); const third = nativeSidebar(h); controller.syncSidebarBadges(); assert.equal(observer.target, third);
  controller.updateOptions({ sidebarBadgesEnabled: false }); assert.equal(observer.active, false);
  controller.dispose(); observer.callback([{ target: h.doc.body }]); await flush();
  assert.equal(observer.active, false); assert.equal(controller.observedSidebar, null); assert.equal(h.listenerCount(), 0);
});

test('#149 观察器等待侧栏：聊天流式子节点零同步，侧栏出现后从 body 收窄', async (t) => {
  const h = domHarness(t); const chat = h.doc.createElement('main'); chat.dataset.testid = 'conversation-view'; h.doc.body.appendChild(chat);
  const viewport = h.doc.createElement('div'); viewport.dataset.testid = 'autoscroll-viewport'; h.doc.body.appendChild(viewport);
  const token = h.doc.createElement('span'); chat.appendChild(token);
  const controller = new sidebar.SidebarSwitcherController(); h.cleanup.push(() => controller.dispose()); const observer = h.observers[0];
  assert.equal(observer.target, h.doc.body);
  const queries = t.mock.method(h.doc, 'querySelector'); const lists = t.mock.method(h.doc, 'querySelectorAll');
  for (const target of [chat, viewport, token]) observer.callback([{ type: 'childList', target, addedNodes: [h.doc.createElement('span')] }]);
  await flush(); assert.equal(queries.mock.callCount(), 0); assert.equal(lists.mock.callCount(), 0);
  const anchor = nativeSidebar(h); observer.callback([{ type: 'childList', target: h.doc.body, addedNodes: [anchor] }]); await flush();
  assert.equal(observer.target, anchor); assert.ok(queries.mock.callCount() > 0);
  assert.equal(h.root(sidebar.SIDEBAR_TREE_HOST_ID).host.style.display, 'block');
});

test('#149 scroll：右侧滚动零查询零测量，页面及侧栏祖先才同步', (t) => {
  const h = domHarness(t); const { controller, anchor } = treeFixture(h);
  const ancestor = h.doc.createElement('aside'); h.doc.body.appendChild(ancestor); ancestor.appendChild(anchor); controller.syncSidebarTreeGeometry();
  const chat = h.doc.createElement('div'); chat.dataset.testid = 'autoscroll-viewport'; h.doc.body.appendChild(chat);
  const queries = t.mock.method(h.doc, 'querySelector'); const lists = t.mock.method(h.doc, 'querySelectorAll');
  const measure = t.mock.method(anchor, 'getBoundingClientRect');
  for (let index = 0; index < 40; index++) { h.emit(h.doc, 'scroll', { target: chat }); h.emit(h.doc, 'wheel', { target: chat }); }
  assert.equal(queries.mock.callCount(), 0); assert.equal(lists.mock.callCount(), 0); assert.equal(measure.mock.callCount(), 0);
  for (const target of [h.doc, h.doc.documentElement, h.doc.body, ancestor, anchor]) {
    const before = measure.mock.callCount(); h.emit(h.doc, 'scroll', { target }); assert.equal(measure.mock.callCount(), before + 1);
  }
  controller.updateOptions({ sidebarTreeEnabled: false }); const before = measure.mock.callCount(); const queried = queries.mock.callCount();
  h.emit(h.doc, 'scroll', { target: h.doc }); assert.equal(measure.mock.callCount(), before); assert.equal(queries.mock.callCount(), queried);
  controller.dispose(); assert.equal(h.listenerCount(), 0); assert.equal(h.timers.size, 0);
});

test('侧栏渐进响应式：分区树五档与原生列表 355/356px 及 220px 临界收紧各自生效', (t) => {
  assert.equal(sidebar.resolveSidebarWidthTier(190), 'xs');
  assert.equal(sidebar.resolveSidebarWidthTier(219), 'xs');
  assert.equal(sidebar.resolveSidebarWidthTier(220), 'sm');
  assert.equal(sidebar.resolveSidebarWidthTier(299), 'sm');
  assert.equal(sidebar.resolveSidebarWidthTier(300), 'md');
  assert.equal(sidebar.resolveSidebarWidthTier(379), 'md');
  assert.equal(sidebar.resolveSidebarWidthTier(380), 'lg');
  assert.equal(sidebar.resolveSidebarWidthTier(429), 'lg');
  assert.equal(sidebar.resolveSidebarWidthTier(430), 'xl');
  assert.equal(sidebar.resolveNativeSidebarLayoutTier(220), 'xs');
  assert.equal(sidebar.resolveNativeSidebarLayoutTier(221), 'narrow');
  assert.equal(sidebar.resolveNativeSidebarLayoutTier(355), 'narrow');
  assert.equal(sidebar.resolveNativeSidebarLayoutTier(356), 'wide');
  assert.equal(sidebar.resolveNativeSidebarLayoutTier(425), 'wide');

  const h = domHarness(t);
  const anchor = nativeSidebar(h);
  const row = sidebarRow(h, 'a');
  anchor.appendChild(row);
  const store = taxonomy({ folders: [folder('f', null, { name: '工作分区' })] });
  const controller = new sidebar.SidebarSwitcherController({
    themeMode: 'aurora',
    initialData: { taxonomy: store, sessions: [session('a', { state: 'running', folderId: 'f', tags: ['紧急'] })] }
  });
  h.cleanup.push(() => controller.dispose());
  const root = h.root(sidebar.SIDEBAR_TREE_HOST_ID);
  const badge = () => row.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`);
  const badgeCss = () => h.doc.body.querySelector('[data-agy-prism-sidebar-status-style]')?.textContent || '';
  const treeCss = root.querySelector('style').textContent;

  // 原生行与分区树随 ResizeObserver 实时切换各自宽度档位
  for (const [width, tier, nativeTier] of [[200, 'xs', 'xs'], [260, 'sm', 'narrow'], [355, 'md', 'narrow'], [356, 'md', 'wide'], [425, 'lg', 'wide'], [456, 'xl', 'wide']]) {
    anchor.rect = { ...anchor.rect, width, right: anchor.rect.left + width };
    h.resizeObservers[0].callback();
    assert.equal(badge().dataset.widthTier, tier);
    assert.equal(badge().dataset.nativeLayout, nativeTier);
    assert.equal(row.getAttribute(sidebar.SIDEBAR_COMPACT_ATTR), nativeTier);
    assert.equal(root.querySelector('.sidebar-tree').dataset.widthTier, tier);
    assert.equal(root.querySelector('.sidebar-tree').dataset.nativeLayout, nativeTier);
  }

  // 验证原生行样式表：无常驻胶囊，极窄隐藏实时状态图标保文字与标题，355px 收紧左侧标记横坐标
  const css = badgeCss();
  assert.match(css, /\[data-agy-prism-sidebar-compact="narrow"\]/);
  assert.match(css, /\[data-agy-prism-sidebar-compact="xs"\]/);
  assert.match(css, /\[data-native-layout="xs"\] svg/);
  assert.equal(badge().querySelector('[data-sidebar-tag]'), null);
  assert.equal(badge().querySelector('[data-sidebar-folder]'), null);
  assert.ok(badge().querySelector('[data-sidebar-status-text]'));

  // 分区树继续使用命名 CSS Container Queries + data-width-tier 双保险
  assert.match(treeCss, /container:sidebar-tree \/ inline-size/);
  assert.match(treeCss, /@container sidebar-tree \(max-width: 219px\)/);
  assert.match(treeCss, /@container sidebar-tree \(min-width: 220px\) and \(max-width: 299px\)/);
  assert.match(treeCss, /@container sidebar-tree \(min-width: 300px\) and \(max-width: 379px\)/);
});

test('原生模式透明透出与分区树浅/深主题纸面层级', (t) => {
  const h = domHarness(t);
  nativeSidebar(h);
  const controller = new sidebar.SidebarSwitcherController({
    themeMode: 'host',
    isDark: false,
    defaultSidebarViewMode: 'tree',
    initialData: { activeProject: 'prism', sessions: [session('a')], taxonomy: taxonomy() }
  });
  h.cleanup.push(() => controller.dispose());
  const root = h.root(sidebar.SIDEBAR_TREE_HOST_ID);
  assert.equal(cssDeclarations(root, '.sidebar-tree').background, 'transparent');
  assert.equal(cssDeclarations(root, '.tree-toolbar').background, 'transparent');
  assert.equal(cssDeclarations(root, '.tree-toolbar')['pointer-events'], 'none');
  assert.equal(cssDeclarations(root, '.tree-panel')['background-color'], 'var(--pt-paper)');
  assert.equal(cssDeclarations(root, '.tree-panel')['background-image'], 'none');
  assert.equal(cssDeclarations(root, '.tree-panel')['pointer-events'], 'auto');
  assert.equal(cssDeclarations(root, '.tree-header').background, 'transparent');
  assert.equal(cssDeclarations(root, '.tree-header')['background-image'], 'none');
  assert.equal(cssDeclarations(root, '.sidebar-tree[data-mode=native] .tree-toolbar').background, 'transparent');
  const lightCss = root.querySelector('style').textContent;
  assert.match(lightCss, /--pt-paper:var\(--sidebar-bg\);/);
  assert.doesNotMatch(lightCss, /--pt-header-bg:/);
  assert.doesNotMatch(lightCss, /--pt-footer-bg:/);
  assert.match(lightCss, /--pt-pop-shadow:0 2px 6px rgb\(18 24 44 \/ 5%\), 0 10px 26px rgb\(18 24 44 \/ 11%\);/);
  // 浅色加自定义强调色仍保持浅色柔和阴影与统一侧栏底色，不落入深色重阴影
  controller.updateOptions({ accentPreset: 'cobalt' });
  const lightAccentCss = root.querySelector('style').textContent;
  assert.match(lightAccentCss, /--pt-paper:var\(--sidebar-bg\);/);
  assert.match(lightAccentCss, /--pt-pop-shadow:0 2px 6px rgb\(18 24 44 \/ 5%\), 0 10px 26px rgb\(18 24 44 \/ 11%\);/);
  // crystal 浅色主题沿用自身 --sidebar-bg 而非硬编码纸色
  controller.updateOptions({ themeMode: 'crystal', accentPreset: undefined });
  assert.match(root.querySelector('style').textContent, /--pt-paper:var\(--sidebar-bg\);/);
  controller.updateOptions({ themeMode: 'host', isDark: true });
  const darkCss = root.querySelector('style').textContent;
  assert.match(darkCss, /--pt-paper:var\(--sidebar-bg\);/);
  assert.match(darkCss, /--pt-pop-shadow:0 4px 12px rgba\(0,0,0,0\.36\),0 14px 36px rgba\(0,0,0,0\.48\);/);
});

test('新版线性文件夹图标与「定位到当前会话」双模式（分区树/原生列表）定位及自动展开', (t) => {
  const h = domHarness(t);
  const { controller, root, anchor } = treeFixture(h);
  // 1. 验证定稿单线圆角文件夹图标与定位按钮
  const folderClosed = root.querySelector('.folder-closed');
  const folderOpen = root.querySelector('.folder-open');
  assert.ok(folderClosed?.innerHTML.includes('M2.3 6A2 2'));
  assert.ok(folderOpen?.innerHTML.includes('M2.4 17.8V6.3'));
  const locateBtn = root.querySelector('.pt-actions').querySelector('button[data-tree-action="locate-current"]');
  assert.ok(locateBtn);
  assert.equal(locateBtn.getAttribute('aria-label'), '定位当前会话');

  // 2. 分区树模式：折叠当前会话 'b' 所在的父/子分区并设置不匹配筛选词，点击定位应自动清筛选、逐级展开、居中滚动并脉冲高亮
  controller.closedFolders.add('sub');
  controller.closedFolders.add('root');
  controller.treeQuery = '无匹配筛选词';
  controller.renderSidebarTree();
  assert.equal(root.querySelectorAll('[data-session]').length, 0);

  let scrolledArgs = null;
  const origRender = controller.renderSidebarTree.bind(controller);
  t.mock.method(controller, 'renderSidebarTree', () => {
    origRender();
    const row = root.querySelectorAll('[data-session]').find((el) => el.dataset.session === 'b');
    if (row) row.scrollIntoView = (opts) => { scrolledArgs = opts; };
  });
  h.emit(root, 'click', { target: locateBtn });
  assert.equal(controller.treeQuery, '');
  assert.equal(controller.closedFolders.has('sub'), false);
  assert.equal(controller.closedFolders.has('root'), false);
  assert.equal(root.querySelector('[data-folder-node="sub"]').open, true);
  assert.equal(root.querySelector('[data-folder-node="root"]').open, true);
  assert.deepEqual(scrolledArgs, { block: 'center', behavior: 'smooth' });
  const locatedTreeRow = root.querySelectorAll('[data-session]').find((el) => el.dataset.session === 'b');
  assert.equal(locatedTreeRow.dataset.locatePulse, 'true');
  h.tick(1350);
  assert.equal(locatedTreeRow.dataset.locatePulse, undefined);

  // 3. 原生列表模式：点击定位按钮应居中滚动到对应原生会话行并施加脉冲属性，dispose 后清理干净
  controller.setSidebarViewMode('native');
  const nativeRow = sidebarRow(h, 'b');
  let nativeScrolled = null;
  nativeRow.scrollIntoView = (opts) => { nativeScrolled = opts; };
  anchor.appendChild(nativeRow);
  h.emit(root, 'click', { target: locateBtn });
  assert.deepEqual(nativeScrolled, { block: 'center', behavior: 'smooth' });
  assert.equal(nativeRow.getAttribute(sidebar.SIDEBAR_LOCATE_PULSE_ATTR), '1');
  controller.dispose();
  assert.equal(nativeRow.getAttribute(sidebar.SIDEBAR_LOCATE_PULSE_ATTR), null);
});

test('侧栏分区手动排序：纯函数同级校验、上下移按钮与边界禁用、Alt+方向键及拖拽排序防误拖嵌套', async (t) => {
  // 1. 纯函数 resolveDragDropAction 仅允许同项目同父分区重排，拒绝跨父级、未分组与原地无变化
  assert.deepEqual(
    sidebar.resolveDragDropAction(
      { kind: 'folder', folderId: 'c', parentId: null, projectKey: 'p1' },
      { kind: 'folder', folderId: 'a', parentId: null, projectKey: 'p1', position: 'before' },
      { currentOrderedIds: ['a', 'b', 'c'] }
    ),
    { type: 'reorder_folders', conversationIds: [], projectKey: 'p1', parentId: null, folderId: 'c', orderedIds: ['c', 'a', 'b'] }
  );
  // 紧邻原地 no-op 返回 null
  assert.equal(
    sidebar.resolveDragDropAction(
      { kind: 'folder', folderId: 'a', parentId: null, projectKey: 'p1' },
      { kind: 'folder', folderId: 'b', parentId: null, projectKey: 'p1', position: 'before' },
      { currentOrderedIds: ['a', 'b', 'c'] }
    ),
    null
  );
  // 跨父级、跨项目、未分组一律拒绝
  assert.equal(
    sidebar.resolveDragDropAction(
      { kind: 'folder', folderId: 'sub', parentId: 'a', projectKey: 'p1' },
      { kind: 'folder', folderId: 'b', parentId: null, projectKey: 'p1', position: 'after' },
      { currentOrderedIds: ['sub', 'sub2'] }
    ),
    null
  );
  assert.equal(
    sidebar.resolveDragDropAction(
      { kind: 'folder', folderId: 'a', parentId: null, projectKey: 'p1' },
      { kind: 'folder', folderId: '', parentId: null, projectKey: 'p1', position: 'before' },
      { currentOrderedIds: ['a', 'b'] }
    ),
    null
  );

  // 2. 侧栏分区树：上移/下移按钮（首尾边界禁用）、Alt+ArrowDown 快捷键、拖拽同级重排（不弹 dropzone、不触发弹簧展开）与右键上下文透传 siblingIds
  const h = domHarness(t);
  const reordered = [];
  const dropped = [];
  const ctxMenus = [];
  const { controller, root } = treeFixture(h, {
    onReorderFolders: (payload) => { reordered.push(payload); },
    onDropAction: (action) => { dropped.push(action); },
    onOpenFolderContextMenu: (payload) => { ctxMenus.push(payload); }
  });
  controller.setProjectScope('all');
  // root 与 empty 同属 uuid-home 根级（sortOrder 均为 0，按名称「开发」「待办空目录」排列）
  const homeGroup = root.querySelector('[data-project-group="uuid-home"]');
  const orderedRoots = [...homeGroup.children]
    .filter((el) => el.dataset?.folderNode)
    .map((el) => el.dataset.folderNode);
  assert.equal(orderedRoots.length, 2);
  const [firstId, secondId] = orderedRoots;
  const firstDetails = root.querySelector(`[data-folder-node="${firstId}"]`);
  const secondDetails = root.querySelector(`[data-folder-node="${secondId}"]`);
  h.emit(root, 'click', { target: firstDetails.querySelector('button[data-tree-action="folder-menu"]') });
  const firstMenu = root.querySelector('.folder-action-menu');
  const firstUp = firstMenu.querySelector('button[data-tree-action="move-folder-up"]');
  const firstDown = firstMenu.querySelector('button[data-tree-action="move-folder-down"]');
  assert.equal(firstUp.hasAttribute('disabled'), true);
  assert.equal(firstDown.hasAttribute('disabled'), false);

  // 点击下移触发 onReorderFolders 并关闭菜单
  h.emit(root, 'click', { target: firstDown });
  assert.deepEqual(reordered.at(-1), { projectKey: 'uuid-home', parentId: null, orderedFolderIds: [secondId, firstId] });
  assert.equal(root.querySelector('.folder-action-menu'), null);

  // 打开第二项菜单核验首尾边界禁用态
  h.emit(root, 'click', { target: secondDetails.querySelector('button[data-tree-action="folder-menu"]') });
  const secondMenu = root.querySelector('.folder-action-menu');
  const secondUp = secondMenu.querySelector('button[data-tree-action="move-folder-up"]');
  const secondDown = secondMenu.querySelector('button[data-tree-action="move-folder-down"]');
  assert.equal(secondUp.hasAttribute('disabled'), false);
  assert.equal(secondDown.hasAttribute('disabled'), true);
  h.emit(root, 'click', { target: secondDetails.querySelector('button[data-tree-action="folder-menu"]') });

  // 聚焦第二项按 Alt+ArrowUp 触发上移
  const secondSummary = secondDetails.querySelector('summary');
  secondSummary.focus();
  const keyEv = treeKey(h, root, 'ArrowUp', secondSummary, { altKey: true });
  assert.equal(keyEv.defaultPrevented, true);
  assert.deepEqual(reordered.at(-1), { projectKey: 'uuid-home', parentId: null, orderedFolderIds: [secondId, firstId] });

  // 右键多兄弟根分区时应透传 parentId 与 siblingIds
  h.emit(root, 'contextmenu', { target: secondSummary, clientX: 50, clientY: 60 });
  assert.deepEqual(ctxMenus.at(-1).siblingIds, [firstId, secondId]);
  assert.equal(ctxMenus.at(-1).parentId, null);

  // 拖拽 secondId 到 firstId 上半区：不弹底部投放坞、标记 data-drop-position="before"、drop 产出 reorder_folders
  const firstSummary = firstDetails.querySelector('summary');
  firstSummary.rect = { left: 0, top: 100, right: 200, bottom: 126, width: 200, height: 26 };
  const dt = { effectAllowed: '', dropEffect: '', data: {}, setData(k, v) { this.data[k] = v; } };
  h.emit(root, 'dragstart', { target: secondSummary, dataTransfer: dt });
  assert.equal(h.doc.querySelector(`#${sidebar.DROPZONE_HOST_ID}`), null, '拖拽分区不应弹出底部会话投放坞');
  const overEv = h.emit(h.doc, 'dragover', { target: firstSummary, path: [firstSummary, root, root.host], clientY: 105, dataTransfer: dt });
  assert.equal(overEv.defaultPrevented, true);
  assert.equal(firstSummary.dataset.dropPosition, 'before');
  // 悬停折叠目录不应触发 450ms 自动展开
  firstDetails.open = false;
  h.tick(500);
  assert.equal(firstDetails.open, false);
  h.emit(h.doc, 'drop', { target: firstSummary, path: [firstSummary, root, root.host], clientY: 105, dataTransfer: dt });
  assert.deepEqual(dropped.at(-1), {
    type: 'reorder_folders',
    conversationIds: [],
    projectKey: 'uuid-home',
    parentId: null,
    folderId: secondId,
    orderedIds: [secondId, firstId]
  });
  assert.equal(firstSummary.dataset.dropPosition, undefined);
});

test('侧栏分区任意层级拖拽、弹簧展开保持、Alt+左右键与右键层级菜单', (t) => {
  // 1. 纯函数 resolveFolderDropPosition 三区判定（上 25% before / 中 50% inside / 下 25% after）
  const rect = { top: 100, height: 40 };
  assert.equal(sidebar.resolveFolderDropPosition(104, rect), 'before');
  assert.equal(sidebar.resolveFolderDropPosition(120, rect), 'inside');
  assert.equal(sidebar.resolveFolderDropPosition(136, rect), 'after');

  // 2. 纯函数 resolveDragDropAction 传入 folders 树时：支持拖入设为子分区、跨层插入、拖至项目头提升顶级，严格拦截环/跨项目/超深
  const folders = [
    folder('rootA', null, { projectKey: 'p1', name: '根A', sortOrder: 0 }),
    folder('subA', 'rootA', { projectKey: 'p1', name: '子A', sortOrder: 0 }),
    folder('grandA', 'subA', { projectKey: 'p1', name: '孙A', sortOrder: 0 }),
    folder('rootB', null, { projectKey: 'p1', name: '根B', sortOrder: 1 }),
    folder('other', null, { projectKey: 'p2', name: '他项', sortOrder: 0 })
  ];
  assert.deepEqual(
    sidebar.resolveDragDropAction(
      { kind: 'folder', folderId: 'rootB', parentId: null, projectKey: 'p1' },
      { kind: 'folder', folderId: 'rootA', parentId: null, projectKey: 'p1', position: 'inside' },
      { folders }
    ),
    { type: 'move_folder', conversationIds: [], projectKey: 'p1', parentId: 'rootA', folderId: 'rootB', orderedIds: ['subA', 'rootB'] }
  );
  // 跨级插到根分区之前：subA 提升至顶级并插在 rootA 之前
  assert.deepEqual(
    sidebar.resolveDragDropAction(
      { kind: 'folder', folderId: 'subA', parentId: 'rootA', projectKey: 'p1' },
      { kind: 'folder', folderId: 'rootA', parentId: null, projectKey: 'p1', position: 'before' },
      { folders }
    ),
    { type: 'move_folder', conversationIds: [], projectKey: 'p1', parentId: null, folderId: 'subA', orderedIds: ['subA', 'rootA', 'rootB'] }
  );
  // 拖至项目头提升顶级；已在顶级返回 null
  assert.deepEqual(
    sidebar.resolveDragDropAction(
      { kind: 'folder', folderId: 'grandA', parentId: 'subA', projectKey: 'p1' },
      { kind: 'project_root', parentId: null, projectKey: 'p1', position: 'inside' },
      { folders }
    ),
    { type: 'move_folder', conversationIds: [], projectKey: 'p1', parentId: null, folderId: 'grandA', orderedIds: ['rootA', 'rootB', 'grandA'] }
  );
  assert.equal(
    sidebar.resolveDragDropAction(
      { kind: 'folder', folderId: 'rootA', parentId: null, projectKey: 'p1' },
      { kind: 'project_root', parentId: null, projectKey: 'p1', position: 'inside' },
      { folders }
    ),
    null
  );
  // 禁止拖入自身、拖入子孙、插到子孙旁边、跨项目、原地已是直接子分区
  assert.equal(sidebar.resolveDragDropAction({ kind: 'folder', folderId: 'rootA', parentId: null, projectKey: 'p1' }, { kind: 'folder', folderId: 'grandA', parentId: 'subA', projectKey: 'p1', position: 'inside' }, { folders }), null);
  assert.equal(sidebar.resolveDragDropAction({ kind: 'folder', folderId: 'rootA', parentId: null, projectKey: 'p1' }, { kind: 'folder', folderId: 'grandA', parentId: 'subA', projectKey: 'p1', position: 'before' }, { folders }), null);
  assert.equal(sidebar.resolveDragDropAction({ kind: 'folder', folderId: 'subA', parentId: 'rootA', projectKey: 'p1' }, { kind: 'folder', folderId: 'rootA', parentId: null, projectKey: 'p1', position: 'inside' }, { folders }), null);
  assert.equal(sidebar.resolveDragDropAction({ kind: 'folder', folderId: 'other', parentId: null, projectKey: 'p2' }, { kind: 'folder', folderId: 'rootA', parentId: null, projectKey: 'p1', position: 'inside' }, { folders }), null);

  // 3. 侧栏分区树 DOM 交互：拖入折叠分区中段触发弹簧展开且松手保持展开、拖至项目头升级、防拖入自身子孙、Alt+←/→、更多菜单与右键 moveTargets
  const h = domHarness(t);
  const moved = [];
  const dropped = [];
  const collapsedUpdates = [];
  const ctxMenus = [];
  const { controller, root } = treeFixture(h, {
    onMoveFolder: (payload) => { moved.push(payload); },
    onDropAction: (action) => { dropped.push(action); },
    onSetFoldersCollapsed: (payload) => { collapsedUpdates.push(payload); },
    onOpenFolderContextMenu: (payload) => { ctxMenus.push(payload); }
  });
  controller.setProjectScope('all');
  const rootDetails = root.querySelector('[data-folder-node="root"]');
  const subDetails = root.querySelector('[data-folder-node="sub"]');
  const emptyDetails = root.querySelector('[data-folder-node="empty"]');
  const rootSummary = rootDetails.querySelector('summary');
  const subSummary = subDetails.querySelector('summary');
  const emptySummary = emptyDetails.querySelector('summary');
  const projectSummary = root.querySelector('[data-project-group="uuid-home"]').querySelector('summary');
  const dt = { effectAllowed: '', dropEffect: '', data: {}, setData(k, v) { this.data[k] = v; } };

  // 折叠 root，将 empty 拖到 root 中段（clientY=113, rect=[100..126] -> ratio=0.5）
  rootDetails.open = false;
  h.emit(root, 'toggle', { target: rootDetails });
  rootSummary.rect = { left: 0, top: 100, right: 200, bottom: 126, width: 200, height: 26 };
  h.emit(root, 'dragstart', { target: emptySummary, dataTransfer: dt });
  const overInside = h.emit(h.doc, 'dragover', { target: rootSummary, path: [rootSummary, root, root.host], clientY: 113, dataTransfer: dt });
  assert.equal(overInside.defaultPrevented, true);
  assert.equal(rootSummary.dataset.dropPosition, 'inside');
  assert.equal(rootSummary.dataset.dropActive, 'true');
  assert.ok(rootSummary.dataset.dropHint);
  // 悬停 450ms 弹簧展开折叠目标分区
  h.tick(500);
  assert.equal(rootDetails.open, true);
  // 松手 drop：产出 move_folder，并保持目标父分区展开（不会在 finishDrag 回折）
  h.emit(h.doc, 'drop', { target: rootSummary, path: [rootSummary, root, root.host], clientY: 113, dataTransfer: dt });
  assert.deepEqual(dropped.at(-1), {
    type: 'move_folder',
    conversationIds: [],
    projectKey: 'uuid-home',
    parentId: 'root',
    folderId: 'empty',
    orderedIds: ['sub', 'empty']
  });
  assert.equal(rootDetails.open, true, '拖入子分区后目标父分区应保持展开');
  assert.equal(rootSummary.dataset.dropPosition, undefined);
  assert.equal(rootSummary.dataset.dropHint, undefined);
  h.tick(80);
  assert.ok(collapsedUpdates.some((u) => u.root === false), '展开目标父分区应持久化折叠状态');

  // 拖拽 sub 到项目头 summary：提升为顶级分区
  h.emit(root, 'dragstart', { target: subSummary, dataTransfer: dt });
  const overProjRoot = h.emit(h.doc, 'dragover', { target: projectSummary, path: [projectSummary, root, root.host], clientY: 50, dataTransfer: dt });
  assert.equal(overProjRoot.defaultPrevented, true);
  assert.equal(projectSummary.dataset.dropPosition, 'inside');
  h.emit(h.doc, 'drop', { target: projectSummary, path: [projectSummary, root, root.host], clientY: 50, dataTransfer: dt });
  assert.equal(dropped.at(-1).type, 'move_folder');
  assert.equal(dropped.at(-1).folderId, 'sub');
  assert.equal(dropped.at(-1).parentId, null);

  // 禁止将父分区 root 拖入自身子分区 empty
  const dropCountBeforeCycle = dropped.length;
  const freshRootSummary = root.querySelector('[data-folder-node="root"]').querySelector('summary');
  const freshEmptySummary = root.querySelector('[data-folder-node="empty"]').querySelector('summary');
  freshEmptySummary.rect = { left: 0, top: 150, right: 200, bottom: 176, width: 200, height: 26 };
  h.emit(root, 'dragstart', { target: freshRootSummary, dataTransfer: dt });
  const cycleOver = h.emit(h.doc, 'dragover', { target: freshEmptySummary, path: [freshEmptySummary, root, root.host], clientY: 163, dataTransfer: dt });
  assert.equal(cycleOver.defaultPrevented, false);
  h.emit(h.doc, 'drop', { target: freshEmptySummary, path: [freshEmptySummary, root, root.host], clientY: 163, dataTransfer: dt });
  assert.equal(dropped.length, dropCountBeforeCycle);

  // Alt+ArrowLeft 将子分区 empty 移出至顶级，Alt+ArrowRight 再缩进为上一兄弟的子分区
  const emptySummaryBeforeKey = root.querySelector('[data-folder-node="empty"]').querySelector('summary');
  emptySummaryBeforeKey.focus();
  const leftEv = treeKey(h, root, 'ArrowLeft', emptySummaryBeforeKey, { altKey: true });
  assert.equal(leftEv.defaultPrevented, true);
  assert.equal(moved.at(-1).folderId, 'empty');
  assert.equal(moved.at(-1).parentId, null);

  const emptySummaryAfterLeft = root.querySelector('[data-folder-node="empty"]').querySelector('summary');
  emptySummaryAfterLeft.focus();
  const rightEv = treeKey(h, root, 'ArrowRight', emptySummaryAfterLeft, { altKey: true });
  assert.equal(rightEv.defaultPrevented, true);
  assert.equal(moved.at(-1).folderId, 'empty');
  assert.equal(moved.at(-1).parentId, 'root');

  // 更多菜单：子分区展示「移至顶级分区」按钮并触发 onMoveFolder；右键菜单透传 moveTargets 且排除自身与子孙
  h.emit(root, 'click', { target: root.querySelector('[data-folder-node="empty"]').querySelector('button[data-tree-action="folder-menu"]') });
  const moveRootBtn = root.querySelector('.folder-action-menu').querySelector('button[data-tree-action="move-folder-root"]');
  assert.ok(moveRootBtn, '子分区的更多菜单应提供移至顶级分区入口');
  h.emit(root, 'click', { target: moveRootBtn });
  assert.equal(moved.at(-1).folderId, 'empty');
  assert.equal(moved.at(-1).parentId, null);

  h.emit(root, 'contextmenu', { target: root.querySelector('[data-folder-node="root"]').querySelector('summary'), clientX: 80, clientY: 90 });
  const ctxPayload = ctxMenus.at(-1);
  assert.ok(Array.isArray(ctxPayload.moveTargets) && ctxPayload.moveTargets.length >= 2);
  assert.equal(ctxPayload.moveTargets.some((item) => item.id === 'root'), false, '右键移动目标不得包含自身');

  // 各级默认文件夹图标色应统一为顶级强调色 --pt-accent
  const styleText = root.querySelector('style').textContent;
  assert.match(styleText, /--pt-sub-folder:var\(--pt-accent\)/);
  assert.match(styleText, /--pt-sub-folder-void:var\(--pt-accent\)/);
});

test('侧栏分区树首屏加载态：未收到会话快照前显示加载提示而非误报空匹配，收到空数组后正常显示空态', (t) => {
  const h = domHarness(t);
  nativeSidebar(h);
  const controller = new sidebar.SidebarSwitcherController({
    defaultSidebarViewMode: 'tree',
    sidebarBadgesEnabled: false
  });
  h.cleanup.push(() => controller.dispose());
  const root = h.root(sidebar.SIDEBAR_TREE_HOST_ID);
  assert.match(root.querySelector('.tree-scroll').innerHTML, /正在加载分区…/);
  assert.doesNotMatch(root.querySelector('.tree-scroll').innerHTML, /没有匹配的项目或会话/);

  controller.setData({ sessions: [] });
  assert.match(root.querySelector('.tree-scroll').innerHTML, /没有匹配的项目或会话/);
});

test('项目行快速状态筛选：纯函数计数、单选与多选并集匹配、不可变目录裁剪', () => {
  const { matchesProjectStatusFilter, countProjectSessionsByStatus, filterProjectTreeByStatus } = sidebar;
  assert.equal(matchesProjectStatusFilter('unread_done', 'unread_done'), true);
  assert.equal(matchesProjectStatusFilter('running', 'running'), true);
  assert.equal(matchesProjectStatusFilter('waiting_input', 'waiting'), true);
  assert.equal(matchesProjectStatusFilter('waiting_approval', 'waiting'), true);
  assert.equal(matchesProjectStatusFilter('error', 'issue'), true);
  assert.equal(matchesProjectStatusFilter('stalled', 'issue'), true);
  assert.equal(matchesProjectStatusFilter('idle', 'idle'), true);
  assert.equal(matchesProjectStatusFilter('idle', 'attention'), false);
  // 多选并集（OR）：同时选未读 + 运行中
  assert.equal(matchesProjectStatusFilter('unread_done', ['unread_done', 'running']), true);
  assert.equal(matchesProjectStatusFilter('running', ['unread_done', 'running']), true);
  assert.equal(matchesProjectStatusFilter('idle', ['unread_done', 'running']), false);
  for (const activeState of ['unread_done', 'running', 'waiting_input', 'waiting_approval', 'error', 'stalled']) {
    assert.equal(matchesProjectStatusFilter(activeState, 'attention'), true);
  }
  const store = taxonomy({ folders: [folder('root'), folder('child', 'root'), folder('empty')] });
  const items = [
    session('u1', { state: 'unread_done', folderId: 'child' }),
    session('r1', { state: 'running', folderId: 'child' }),
    session('wi', { state: 'waiting_input', folderId: 'root' }),
    session('wa', { state: 'waiting_approval' }),
    session('er', { state: 'error', folderId: 'child' }),
    session('st', { state: 'stalled' }),
    session('id', { state: 'idle' }),
  ];
  const tree = buildProjectFolderTree(store.folders, items, { taxonomy: store });
  const before = JSON.stringify(tree);
  assert.deepEqual(countProjectSessionsByStatus(tree), {
    total: 7, unread_done: 1, running: 1, waiting: 2, waiting_input: 1, waiting_approval: 1,
    issue: 2, error: 1, stalled: 1, idle: 1, attention: 6,
  });
  const unreadTree = filterProjectTreeByStatus(tree, 'unread_done');
  assert.equal(unreadTree.totalSessionCount, 1);
  assert.deepEqual(unreadTree.roots.map((n) => n.id), ['root']);
  assert.equal(unreadTree.roots[0].totalSessionCount, 1);
  assert.deepEqual(unreadTree.roots[0].children.map((n) => n.id), ['child']);
  assert.equal(unreadTree.ungrouped.length, 0);
  const multiTree = filterProjectTreeByStatus(tree, ['unread_done', 'running', 'waiting']);
  assert.equal(multiTree.totalSessionCount, 4);
  assert.equal(filterProjectTreeByStatus(tree, 'waiting').totalSessionCount, 2);
  assert.equal(filterProjectTreeByStatus(tree, 'issue').totalSessionCount, 2);
  assert.equal(filterProjectTreeByStatus(tree, 'attention').totalSessionCount, 6);
  assert.equal(filterProjectTreeByStatus(tree, 'idle').totalSessionCount, 1);
  assert.equal(JSON.stringify(tree), before, '项目状态筛选不能原地修改原目录树');
});

test('项目行快速状态筛选：未读/运行中置顶多选叠加、柔和浅底勾选样式、一键清空与自动展开恢复', (t) => {
  const h = domHarness(t);
  const { controller, root, data } = treeFixture(h, { onNewSession: () => {}, onCreateFolder: () => {} });
  controller.setProjectScope('all');
  controller.setData({
    activeConversationId: '',
    sessions: [
      session('u1', { title: '未读一', state: 'unread_done', projectKey: 'uuid-home', workspace: 'home-repo', folderId: 'sub' }),
      session('u2', { title: '未读二', state: 'unread_done', projectKey: 'uuid-home', workspace: 'home-repo' }),
      session('r1', { title: '运行一', state: 'running', projectKey: 'uuid-home', workspace: 'home-repo', folderId: 'sub' }),
      session('w1', { title: '待批准', state: 'waiting_approval', projectKey: 'uuid-home', workspace: 'home-repo', folderId: 'root' }),
      session('i1', { title: '已读一', state: 'idle', projectKey: 'uuid-home', workspace: 'home-repo' }),
      session('o1', { title: '他项未读', state: 'unread_done', projectKey: 'other', workspace: '其他项目' }),
      session('o2', { title: '他项已读', state: 'idle', projectKey: 'other', workspace: '其他项目' }),
    ],
    taxonomy: data.taxonomy
  });

  const homeGroup = () => root.querySelector('[data-project-group="uuid-home"]');
  const otherGroup = () => root.querySelector('[data-project-group="other"]');
  const homeFilters = () => homeGroup().querySelector('.project-status-filters');

  // 1. 排布顺序：未读第 1、运行中第 2、更多状态第 3，未选中为素净透明底+圆点，预留右侧 52px 防遮挡
  const chips = homeFilters().querySelectorAll('button');
  assert.equal(chips.length, 3);
  assert.equal(chips[0].dataset.projectStatusBtn, 'unread_done');
  assert.equal(chips[0].querySelector('.psf-label').textContent, '未读');
  assert.equal(chips[0].querySelector('.psf-num').textContent, '2');
  assert.ok(chips[0].querySelector('.psf-dot'));
  assert.equal(chips[0].querySelector('.psf-check-badge'), null);
  assert.equal(chips[1].dataset.projectStatusBtn, 'running');
  assert.equal(chips[1].querySelector('.psf-label').textContent, '运行中');
  assert.equal(chips[1].querySelector('.psf-num').textContent, '1');
  assert.equal(chips[2].dataset.projectStatusMore, 'uuid-home');
  assert.equal(chips[2].dataset.alertKind, 'waiting');
  assert.equal(chips[2].querySelector('.psf-num').textContent, '1');
  assert.match(root.querySelector('style').textContent, /@container sidebar-tree \(max-width: 245px\)/);

  // 2. 点击「未读」勾选：仅筛 uuid-home，不影响 other；左侧圆点切换为 11px 实心小勾框，胶囊采用柔和浅底实边（不突兀）
  h.emit(root, 'click', { target: chips[0] });
  assert.deepEqual(controller.getProjectStatusFilters('home-repo'), ['unread_done']);
  assert.equal(homeFilters().dataset.hasActive, 'true');
  assert.equal(homeGroup().querySelector('[data-project-status-btn="unread_done"]').getAttribute('aria-pressed'), 'true');
  assert.ok(homeGroup().querySelector('[data-project-status-btn="unread_done"]').querySelector('.psf-check-badge'));
  assert.equal(homeGroup().querySelector('[data-project-status-btn="running"]').querySelector('.psf-check-badge'), null);
  assert.equal(homeGroup().querySelector('[data-project-status-btn="running"]').querySelector('.psf-num').textContent, '1');
  assert.deepEqual(homeGroup().querySelectorAll('[data-session]').map((el) => el.dataset.session).sort(), ['u1', 'u2']);
  assert.equal(homeGroup().querySelector('.count').textContent, '2');
  assert.match(homeGroup().querySelector('.count').getAttribute('title'), /已筛选（未读）：2 \/ 共 5 条/);
  assert.equal(otherGroup().querySelector('.count').textContent, '2');
  // 样式克制高辨识契约：未选中透明素底，选中柔和 color-mix 浅底 + 语义边框 + 实心小勾框
  assert.equal(cssDeclarations(root, '.psf-chip').background, 'transparent');
  assert.match(cssDeclarations(root, '.psf-chip[aria-pressed=true]').background, /^color-mix\(in srgb,var\(--status-color,var\(--pt-accent\)\)/);
  assert.equal(cssDeclarations(root, '.psf-chip[aria-pressed=true]').color, 'var(--pill-text,var(--pt-accent))');
  assert.equal(cssDeclarations(root, '.psf-check-badge').width, '11px');

  // 3. 再点「运行中」多选叠加：同时显示未读 + 运行中（u1, u2, r1），两个胶囊都亮起勾选框并出现一键清空 × 按钮
  h.emit(root, 'click', { target: homeGroup().querySelector('[data-project-status-btn="running"]') });
  assert.deepEqual(controller.getProjectStatusFilters('uuid-home'), ['unread_done', 'running']);
  assert.equal(homeGroup().querySelector('[data-project-status-btn="unread_done"]').getAttribute('aria-pressed'), 'true');
  assert.equal(homeGroup().querySelector('[data-project-status-btn="running"]').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(homeGroup().querySelectorAll('[data-session]').map((el) => el.dataset.session).sort(), ['r1', 'u1', 'u2']);
  assert.equal(homeGroup().querySelector('.count').textContent, '3');
  assert.ok(homeGroup().querySelector('.psf-clear-btn'));

  // 4. 取消勾选「未读」：仅剩「运行中」生效，空「未分组」自动隐藏；再点「运行中」恢复全部 5 条
  h.emit(root, 'click', { target: homeGroup().querySelector('[data-project-status-btn="unread_done"]') });
  assert.deepEqual(controller.getProjectStatusFilters('uuid-home'), ['running']);
  assert.deepEqual(homeGroup().querySelectorAll('[data-session]').map((el) => el.dataset.session), ['r1']);
  assert.equal(homeGroup().querySelector('[data-ungrouped]'), null);
  assert.equal(homeGroup().querySelector('.psf-clear-btn'), null);
  h.emit(root, 'click', { target: homeGroup().querySelector('[data-project-status-btn="running"]') });
  assert.deepEqual(controller.getProjectStatusFilters('uuid-home'), []);
  assert.equal(homeGroup().querySelectorAll('[data-session]').length, 5);

  // 5. 多选叠加后点一键清空 × 直接归零
  h.emit(root, 'click', { target: homeGroup().querySelector('[data-project-status-btn="unread_done"]') });
  h.emit(root, 'click', { target: homeGroup().querySelector('[data-project-status-btn="running"]') });
  h.emit(root, 'click', { target: homeGroup().querySelector('.psf-clear-btn') });
  assert.deepEqual(controller.getProjectStatusFilters('uuid-home'), []);
  assert.equal(homeGroup().querySelectorAll('[data-session]').length, 5);

  // 6. 在原本折叠的项目 other 上点击「未读」：自动展开展示未读，点开最后一条未读后保留项目行并展示空态，点「显示全部」恢复折叠态
  assert.equal(otherGroup().open, false);
  h.emit(root, 'click', { target: otherGroup().querySelector('[data-project-status-btn="unread_done"]') });
  assert.equal(otherGroup().open, true);
  assert.deepEqual(otherGroup().querySelectorAll('[data-session]').map((el) => el.dataset.session), ['o1']);
  h.emit(root, 'click', { target: otherGroup().querySelector('[data-session="o1"]') });
  assert.ok(otherGroup());
  assert.equal(otherGroup().querySelectorAll('[data-session]').length, 0);
  const emptyBox = otherGroup().querySelector('.project-filter-empty');
  assert.ok(emptyBox);
  assert.match(emptyBox.textContent, /暂无「未读」会话/);
  h.emit(root, 'click', { target: emptyBox.querySelector('[data-project-status-clear]') });
  assert.deepEqual(controller.getProjectStatusFilters('other'), []);
  assert.equal(otherGroup().open, false);
});

test('项目行其他状态多选菜单：连续勾选保活、需关注快捷组、智能预警、键盘/Esc 与定位联动', (t) => {
  const h = domHarness(t);
  const { controller, root, data } = treeFixture(h);
  controller.setProjectScope('all');
  controller.setData({
    activeConversationId: 'id1',
    sessions: [
      session('u1', { state: 'unread_done', projectKey: 'uuid-home', workspace: 'home-repo', folderId: 'sub' }),
      session('wi', { state: 'waiting_input', projectKey: 'uuid-home', workspace: 'home-repo', folderId: 'sub' }),
      session('wa', { state: 'waiting_approval', projectKey: 'uuid-home', workspace: 'home-repo', folderId: 'root' }),
      session('er', { state: 'error', projectKey: 'uuid-home', workspace: 'home-repo', folderId: 'root' }),
      session('st', { state: 'stalled', projectKey: 'uuid-home', workspace: 'home-repo' }),
      session('id1', { state: 'idle', projectKey: 'uuid-home', workspace: 'home-repo', folderId: 'sub' }),
    ],
    taxonomy: data.taxonomy
  });

  const homeGroup = () => root.querySelector('[data-project-group="uuid-home"]');
  const moreBtn = () => homeGroup().querySelector('[data-project-status-more="uuid-home"]');

  // 存在 error/stalled 时，更多状态按钮优先以 error 红色预警并显示 waiting+issue 总数 4
  assert.equal(moreBtn().dataset.alertKind, 'error');
  assert.equal(moreBtn().querySelector('.psf-num').textContent, '4');

  // 打开浮动下拉菜单（位于 Shadow DOM 根内，不被 .tree-scroll 裁剪），带多选说明标头与复选框项
  h.emit(root, 'click', { target: moreBtn() });
  const menu = () => root.querySelector('.project-status-menu');
  assert.ok(menu());
  assert.match(menu().querySelector('.psf-menu-header').textContent, /多选状态（可叠加）/);
  assert.equal(moreBtn().getAttribute('aria-expanded'), 'true');
  assert.deepEqual(
    menu().querySelectorAll('.psf-menu-item').map((el) => [el.dataset.projectStatusPreset || el.dataset.projectStatusToggle, el.querySelector('.psf-menu-count').textContent]),
    [['attention', '5'], ['waiting', '2'], ['issue', '2'], ['idle', '1']]
  );

  // 后台 setData 推送新快照时，不关闭已打开的菜单并原地刷新计数
  controller.setData({});
  assert.ok(menu());

  // 连续多选勾选「待输入 / 待批准」+「异常 / 停滞」：点击后保持菜单打开以便连续勾选，行内按钮汇总为 +2 并显示 4 条结果
  h.emit(root, 'click', { target: menu().querySelector('[data-project-status-toggle="waiting"]') });
  assert.ok(menu(), '多选勾选单个其他状态时应保持菜单打开方便继续勾选');
  assert.equal(moreBtn().dataset.otherActive, 'true');
  assert.match(moreBtn().textContent, /待处理/);
  h.emit(root, 'click', { target: menu().querySelector('[data-project-status-toggle="issue"]') });
  assert.ok(menu());
  assert.deepEqual(controller.getProjectStatusFilters('uuid-home'), ['waiting', 'issue']);
  assert.match(moreBtn().textContent, /\+2/);
  assert.deepEqual(homeGroup().querySelectorAll('[data-session]').map((el) => el.dataset.session).sort(), ['er', 'st', 'wa', 'wi']);

  // 菜单内点击右上角「清空筛选」立即清空并关闭菜单
  h.emit(root, 'click', { target: menu().querySelector('.psf-menu-clear-link') });
  assert.equal(menu(), null);
  assert.deepEqual(controller.getProjectStatusFilters('uuid-home'), []);

  // 重新打开菜单，键盘导航按 Enter 触发「仅看需关注（非已读）」：同步勾上 4 个活跃态，隐藏已读 id1
  h.emit(root, 'click', { target: moreBtn() });
  treeKey(h, root, 'ArrowDown', moreBtn());
  assert.equal(root.activeElement.dataset.projectStatusPreset, 'attention');
  treeKey(h, root, 'Enter', root.activeElement);
  assert.ok(menu());
  assert.deepEqual(controller.getProjectStatusFilters('uuid-home'), ['unread_done', 'running', 'waiting', 'issue']);
  assert.equal(homeGroup().querySelector('[data-project-status-btn="unread_done"]').getAttribute('aria-pressed'), 'true');
  assert.equal(homeGroup().querySelector('[data-project-status-btn="running"]').getAttribute('aria-pressed'), 'true');
  assert.equal(homeGroup().querySelectorAll('[data-session]').length, 5);
  assert.equal(homeGroup().querySelector('[data-session="id1"]'), null);

  // 按 Escape 关闭菜单并归还焦点至触发按钮
  treeKey(h, root, 'Escape', menu());
  assert.equal(menu(), null);
  assert.equal(root.activeElement, moreBtn());

  // 「定位到当前会话」遇到被项目行筛选隐藏的活跃会话 id1 时，自动清除该项目筛选并定位高亮
  assert.equal(controller.locateCurrentSession(), true);
  assert.deepEqual(controller.getProjectStatusFilters('uuid-home'), []);
  assert.ok(homeGroup().querySelector('[data-session="id1"]'));

  // 打开菜单选择「异常 / 停滞」后点行内独立清空按钮 × 直接取消
  h.emit(root, 'click', { target: moreBtn() });
  h.emit(root, 'click', { target: menu().querySelector('[data-project-status-toggle="issue"]') });
  h.emit(root, 'click', { target: homeGroup().querySelector('.psf-clear-btn') });
  assert.deepEqual(controller.getProjectStatusFilters('uuid-home'), []);
  assert.equal(menu(), null);

  // 点击外部关闭、滚动关闭
  h.emit(root, 'click', { target: moreBtn() });
  assert.ok(menu());
  h.emit(h.doc, 'pointerdown', { target: h.doc.body, path: [h.doc.body] });
  assert.equal(menu(), null);
  h.emit(root, 'click', { target: moreBtn() });
  assert.ok(menu());
  h.emit(root.querySelector('.tree-scroll'), 'scroll');
  assert.equal(menu(), null);

  // 双层叠加折叠快照：先项目快筛 -> 再全局搜索 -> 先清项目快筛 -> 再清全局搜索，原始折叠态不丢失
  const sub = root.querySelector('[data-folder-node="sub"]');
  h.emit(root, 'click', { target: sub.querySelector('summary') });
  assert.equal(root.querySelector('[data-folder-node="sub"]').open, false);
  controller.setProjectStatusFilter('uuid-home', ['waiting', 'issue']);
  assert.equal(root.querySelector('[data-folder-node="sub"]').open, true);
  const searchInput = root.querySelector('[data-tree-search]');
  searchInput.value = 'wi'; h.emit(root, 'input', { target: searchInput });
  controller.setProjectStatusFilter('uuid-home', '');
  searchInput.value = ''; h.emit(root, 'input', { target: searchInput });
  assert.equal(root.querySelector('[data-folder-node="sub"]').open, false);

  // 卸载归零
  controller.setProjectStatusFilter('uuid-home', ['unread_done', 'running']);
  controller.dispose();
  assert.deepEqual(controller.getProjectStatusFilters('uuid-home'), []);
  assert.equal(h.listenerCount(), 0);
  assert.equal(h.timers.size, 0);
});

test('侧栏控制器混合原键分区排序：历史路径分区与新 UUID 分区共存时上下移与拖拽输出统一 UUID projectKey 及完整兄弟顺序，跨项目严格拦截', (t) => {
  const h = domHarness(t);
  nativeSidebar(h);
  const uuid = 'c0f80911-7432-4f95-b49c-5b7ecd9e9e6d';
  const uuidOther = '99999999-8888-4777-8666-555555555555';
  const legacyPath = '/Users/dev/work/home-repo';
  const reordered = [];
  const dropped = [];

  const controller = new sidebar.SidebarSwitcherController({
    sidebarBadgesEnabled: false,
    defaultSidebarViewMode: 'tree',
    initialData: {
      activeProject: uuid,
      projectLabels: { [uuid]: 'home-repo', [uuidOther]: 'other-repo' },
      projectAliases: { [legacyPath]: uuid },
      taxonomy: taxonomy({
        folders: [
          folder('f-legacy', null, { projectKey: legacyPath, name: '历史路径分区', sortOrder: 0 }),
          folder('f-uuid', null, { projectKey: uuid, name: '新版 UUID 分区', sortOrder: 1 }),
          folder('f-other', null, { projectKey: uuidOther, name: '他项目分区', sortOrder: 0 })
        ]
      }),
      sessions: [
        session('s-home', { projectId: uuid, projectKey: uuid, workspace: 'home-repo', folderId: 'f-legacy' }),
        session('s-other', { projectId: uuidOther, projectKey: uuidOther, workspace: 'other-repo', folderId: 'f-other' })
      ]
    },
    onReorderFolders: (payload) => { reordered.push(payload); },
    onDropAction: (action) => { dropped.push(action); }
  });
  h.cleanup.push(() => controller.dispose());

  const root = h.root(sidebar.SIDEBAR_TREE_HOST_ID);
  controller.setProjectScope('all');
  const homeGroup = root.querySelector(`[data-project-group="${uuid}"]`);
  assert.ok(homeGroup, '历史路径分区与 UUID 分区应合并在统一 UUID 项目分组下');
  assert.equal(root.querySelector(`[data-project-group="${legacyPath}"]`), null, '不得渲染历史路径幽灵分组');
  const orderedRoots = [...homeGroup.children]
    .filter((el) => el.dataset?.folderNode)
    .map((el) => el.dataset.folderNode);
  assert.deepEqual(orderedRoots, ['f-legacy', 'f-uuid']);

  // 1. Finder 菜单下移（reorderSiblingFolder）：混合原键兄弟应输出归一化 UUID projectKey 与完整互换顺序
  const legacyDetails = root.querySelector('[data-folder-node="f-legacy"]');
  const uuidDetails = root.querySelector('[data-folder-node="f-uuid"]');
  const otherDetails = root.querySelector('[data-folder-node="f-other"]');
  h.emit(root, 'click', { target: legacyDetails.querySelector('button[data-tree-action="folder-menu"]') });
  const legacyDown = root.querySelector('.folder-action-menu').querySelector('button[data-tree-action="move-folder-down"]');
  assert.equal(legacyDown.hasAttribute('disabled'), false);
  h.emit(root, 'click', { target: legacyDown });
  assert.deepEqual(reordered.at(-1), {
    projectKey: uuid,
    parentId: null,
    orderedFolderIds: ['f-uuid', 'f-legacy']
  });

  // 2. 快捷键 Alt+ArrowUp 上移新版 UUID 分区（越过历史路径分区）
  const uuidSummary = uuidDetails.querySelector('summary');
  uuidSummary.focus();
  const keyEv = treeKey(h, root, 'ArrowUp', uuidSummary, { altKey: true });
  assert.equal(keyEv.defaultPrevented, true);
  assert.deepEqual(reordered.at(-1), {
    projectKey: uuid,
    parentId: null,
    orderedFolderIds: ['f-uuid', 'f-legacy']
  });

  // 3. 拖拽新版 UUID 分区到历史路径分区上半区（resolveDrop 放行同项目混合原键互换）
  const legacySummary = legacyDetails.querySelector('summary');
  legacySummary.rect = { left: 0, top: 100, right: 200, bottom: 126, width: 200, height: 26 };
  uuidSummary.rect = { left: 0, top: 130, right: 200, bottom: 156, width: 200, height: 26 };
  const dt = { effectAllowed: '', dropEffect: '', data: {}, setData(k, v) { this.data[k] = v; } };
  h.emit(root, 'dragstart', { target: uuidSummary, dataTransfer: dt });
  const overBefore = h.emit(h.doc, 'dragover', { target: legacySummary, path: [legacySummary, root, root.host], clientY: 105, dataTransfer: dt });
  assert.equal(overBefore.defaultPrevented, true);
  assert.equal(legacySummary.dataset.dropPosition, 'before');
  h.emit(h.doc, 'drop', { target: legacySummary, path: [legacySummary, root, root.host], clientY: 105, dataTransfer: dt });
  assert.deepEqual(dropped.at(-1), {
    type: 'reorder_folders',
    conversationIds: [],
    projectKey: uuid,
    parentId: null,
    folderId: 'f-uuid',
    orderedIds: ['f-uuid', 'f-legacy']
  });

  // 4. 反向拖拽历史路径分区到新版 UUID 分区下半区
  h.emit(root, 'dragstart', { target: legacySummary, dataTransfer: dt });
  const overAfter = h.emit(h.doc, 'dragover', { target: uuidSummary, path: [uuidSummary, root, root.host], clientY: 152, dataTransfer: dt });
  assert.equal(overAfter.defaultPrevented, true);
  assert.equal(uuidSummary.dataset.dropPosition, 'after');
  h.emit(h.doc, 'drop', { target: uuidSummary, path: [uuidSummary, root, root.host], clientY: 152, dataTransfer: dt });
  assert.deepEqual(dropped.at(-1), {
    type: 'reorder_folders',
    conversationIds: [],
    projectKey: uuid,
    parentId: null,
    folderId: 'f-legacy',
    orderedIds: ['f-uuid', 'f-legacy']
  });

  // 5. 跨项目拖拽（uuidOther -> legacyPath）必须严格拦截
  const dropCountBeforeCross = dropped.length;
  const otherSummary = otherDetails.querySelector('summary');
  h.emit(root, 'dragstart', { target: otherSummary, dataTransfer: dt });
  const overCross = h.emit(h.doc, 'dragover', { target: legacySummary, path: [legacySummary, root, root.host], clientY: 105, dataTransfer: dt });
  assert.equal(overCross.defaultPrevented, false);
  h.emit(h.doc, 'drop', { target: legacySummary, path: [legacySummary, root, root.host], clientY: 105, dataTransfer: dt });
  assert.equal(dropped.length, dropCountBeforeCross, '跨项目分区拖拽不得产出排序动作');

  // 6. 筛选态下（隐藏同项目其他兄弟分区）通过快捷键触发排序仍应基于完整未过滤兄弟集合输出完整顺序，且支持子分区排序
  controller.setData({
    taxonomy: taxonomy({
      folders: [
        folder('f-legacy', null, { projectKey: legacyPath, name: '历史路径分区', sortOrder: 0 }),
        folder('f-uuid', null, { projectKey: uuid, name: '新版 UUID 分区', sortOrder: 1 }),
        folder('f-sub-a', 'f-legacy', { projectKey: legacyPath, name: '子分区甲', sortOrder: 0 }),
        folder('f-sub-b', 'f-legacy', { projectKey: legacyPath, name: '子分区乙', sortOrder: 1 })
      ]
    })
  });
  const searchInput = root.querySelector('[data-tree-search]');
  searchInput.value = 's-home';
  h.emit(root, 'input', { target: searchInput });
  assert.equal(root.querySelector('[data-folder-node="f-uuid"]'), null, '筛选态应隐藏不匹配的兄弟分区');
  const filteredLegacyDetails = root.querySelector('[data-folder-node="f-legacy"]');
  assert.ok(filteredLegacyDetails, '筛选态应保留命中会话的历史路径分区');
  const filteredLegacySummary = filteredLegacyDetails.querySelector('summary');
  filteredLegacySummary.focus();
  const filteredMoveEv = treeKey(h, root, 'ArrowDown', filteredLegacySummary, { altKey: true });
  assert.equal(filteredMoveEv.defaultPrevented, true);
  assert.deepEqual(
    reordered.at(-1),
    { projectKey: uuid, parentId: null, orderedFolderIds: ['f-uuid', 'f-legacy'] },
    '筛选态隐藏兄弟分区时下移仍必须保留全部同项目兄弟 ID'
  );
  // 清除筛选后验证历史路径父分区下的子分区下移排序保留正确 parentId
  searchInput.value = '';
  h.emit(root, 'input', { target: searchInput });
  const subADetails = root.querySelector('[data-folder-node="f-sub-a"]');
  h.emit(root, 'click', { target: subADetails.querySelector('button[data-tree-action="folder-menu"]') });
  const subADown = root.querySelector('.folder-action-menu').querySelector('button[data-tree-action="move-folder-down"]');
  h.emit(root, 'click', { target: subADown });
  assert.deepEqual(reordered.at(-1), {
    projectKey: legacyPath,
    parentId: 'f-legacy',
    orderedFolderIds: ['f-sub-b', 'f-sub-a']
  });
});

test('侧栏分区分页：每分区默认展示前 10 条、点击查看更多步进翻页/全部展开/收起及定位自动扩页', (t) => {
  const h = domHarness(t);
  assert.equal(sidebar.DEFAULT_FOLDER_PAGE_SIZE, 10);
  const now = Date.now();
  const folderManySessions = Array.from({ length: 25 }, (_, i) =>
    session(`m-${String(i + 1).padStart(2, '0')}`, {
      title: `分区对话 ${i + 1}`,
      projectKey: 'uuid-home',
      workspace: 'home-repo',
      folderId: 'many',
      updatedAtMs: now - i * 60_000
    })
  );
  const folderSmallSessions = Array.from({ length: 6 }, (_, i) =>
    session(`s-${i + 1}`, {
      title: `小分区对话 ${i + 1}`,
      projectKey: 'uuid-home',
      workspace: 'home-repo',
      folderId: 'small',
      updatedAtMs: now - i * 60_000
    })
  );
  const ungroupedSessions = Array.from({ length: 14 }, (_, i) =>
    session(`u-${String(i + 1).padStart(2, '0')}`, {
      title: `未分组对话 ${i + 1}`,
      projectKey: 'uuid-home',
      workspace: 'home-repo',
      updatedAtMs: now - i * 60_000
    })
  );

  const data = {
    activeProject: 'uuid-home',
    activeConversationId: 'm-23',
    projectLabels: { 'uuid-home': 'home-repo' },
    taxonomy: taxonomy({
      folders: [
        folder('many', null, { projectKey: 'uuid-home', name: '超长分区', sortOrder: 0 }),
        folder('small', null, { projectKey: 'uuid-home', name: '精简分区', sortOrder: 1 })
      ]
    }),
    sessions: [...folderManySessions, ...folderSmallSessions, ...ungroupedSessions]
  };
  const anchor = h.doc.createElement('aside');
  anchor.setAttribute('data-testid', 'conversation-list-sidebar');
  anchor.getBoundingClientRect = () => ({ left: 0, top: 0, width: 320, height: 720, right: 320, bottom: 720 });
  h.doc.body.appendChild(anchor);
  const controller = new sidebar.SidebarSwitcherController({
    defaultSidebarViewMode: 'tree',
    initialData: data
  });
  h.cleanup.push(() => controller.dispose());
  const root = h.root(sidebar.SIDEBAR_TREE_HOST_ID);

  // 1. 初始状态：超长分区展示前 10 条（标题总数仍为 25），小分区 6 条无分页条，未分组展示前 10 条
  const manyNode = () => root.querySelector('[data-folder-node="many"]');
  const smallNode = () => root.querySelector('[data-folder-node="small"]');
  const ungroupedNode = () => root.querySelector('[data-ungrouped="uuid-home"]');
  assert.equal(manyNode().querySelector('.count').textContent, '25');
  assert.equal(manyNode().querySelectorAll('[data-session]').length, 10);
  assert.equal(smallNode().querySelectorAll('[data-session]').length, 6);
  assert.equal(smallNode().querySelector('[data-folder-pager]'), null, '不超过 10 条的分区不显示分页条');
  assert.equal(ungroupedNode().querySelectorAll('[data-session]').length, 10);

  const manyPager1 = manyNode().querySelector('[data-folder-pager="folder:many"]');
  assert.ok(manyPager1, '超长分区应渲染分页条');
  assert.match(manyPager1.querySelector('[data-tree-action="folder-show-more"]').textContent, /查看剩余 15 条/);
  assert.ok(manyPager1.querySelector('[data-tree-action="folder-show-all"]'), '剩余超过 10 条时应提供全部展开按钮');
  assert.equal(manyPager1.querySelector('.pager-progress').textContent, '10/25');
  const pagerMoreDecl = cssDeclarations(root, '.tree-folder-pager .pager-more-btn');
  assert.equal(pagerMoreDecl.border, '0', '分页链接应彻底去掉方框边框');
  assert.equal(pagerMoreDecl.background, 'transparent', '分页链接默认态应保持透明无底框');
  assert.equal(pagerMoreDecl.color, 'var(--pt-more-fg)', '分页链接默认色应使用弱灰次要色');

  // 2. 点击「查看剩余」步进展示到 20 条，且不影响未分组分页
  h.emit(root, 'click', { target: manyPager1.querySelector('[data-tree-action="folder-show-more"]') });
  assert.equal(manyNode().querySelectorAll('[data-session]').length, 20);
  assert.equal(ungroupedNode().querySelectorAll('[data-session]').length, 10, '其他分区独立分页互不干扰');
  const manyPager2 = manyNode().querySelector('[data-folder-pager="folder:many"]');
  assert.match(manyPager2.querySelector('[data-tree-action="folder-show-more"]').textContent, /查看剩余 5 条/);
  assert.equal(manyPager2.querySelector('[data-tree-action="folder-show-all"]'), null, '剩余 <=10 条时不再重复显示全部按钮');
  assert.ok(manyPager2.querySelector('[data-tree-action="folder-collapse-more"]'), '展开超 10 条后应提供收起按钮');
  assert.equal(manyPager2.querySelector('.pager-progress').textContent, '20/25');

  // 3. 再点一次「查看更多」展示全部 25 条，并切换为「收起至前 10 条」
  h.emit(root, 'click', { target: manyPager2.querySelector('[data-tree-action="folder-show-more"]') });
  assert.equal(manyNode().querySelectorAll('[data-session]').length, 25);
  const manyPager3 = manyNode().querySelector('[data-folder-pager="folder:many"]');
  assert.equal(manyPager3.querySelector('[data-tree-action="folder-show-more"]'), null);
  assert.match(manyPager3.querySelector('[data-tree-action="folder-collapse-more"]').textContent, /收起至前 10 条/);

  // 4. 点收起还原为 10 条，再测试「定位当前会话」自动扩页命中第 23 条（m-23）
  h.emit(root, 'click', { target: manyPager3.querySelector('[data-tree-action="folder-collapse-more"]') });
  assert.equal(manyNode().querySelectorAll('[data-session]').length, 10);
  assert.equal(root.querySelector('[data-session="m-23"]'), null, '收起后第 23 条应回到隐藏状态');
  assert.equal(controller.locateCurrentSession(), true, '定位隐藏在第 23 条的当前会话应自动扩页成功');
  assert.ok(root.querySelector('[data-session="m-23"]'), '定位后 m-23 应已可见');
  assert.equal(manyNode().querySelectorAll('[data-session]').length, 25);

  // 5. 未分组点击查看更多展开至全部 14 条；一键全部折叠后重置分页回默认 10 条
  h.emit(root, 'click', { target: ungroupedNode().querySelector('[data-tree-action="folder-show-more"]') });
  assert.equal(ungroupedNode().querySelectorAll('[data-session]').length, 14);
  controller.setAllTreeNodesOpen(false);
  controller.setAllTreeNodesOpen(true);
  assert.equal(manyNode().querySelectorAll('[data-session]').length, 10, '一键全部折叠后再展开应还原清爽前 10 条');
  assert.equal(ungroupedNode().querySelectorAll('[data-session]').length, 10);

  // 6. 点击「全部」一步展开 25 条
  h.emit(root, 'click', { target: manyNode().querySelector('[data-tree-action="folder-show-all"]') });
  assert.equal(manyNode().querySelectorAll('[data-session]').length, 25);
});

test('新建会话与外部切换会话时自动清理旧选区，杜绝两个会话同时高亮选中', (t) => {
  const h = domHarness(t);
  let newSessionCalls = 0;
  const { controller, root, data } = treeFixture(h, {
    onSwitchSession: (id) => controller.setData({ activeConversationId: id }),
    onNewSession: () => { newSessionCalls++; }
  });
  controller.setProjectScope('all');
  const highlightedIds = () => root.querySelectorAll('.tree-session')
    .filter((row) => row.dataset.current === 'true' || row.getAttribute('aria-selected') === 'true')
    .map((row) => row.dataset.session);
  const selectedIds = () => root.querySelectorAll('.tree-session')
    .filter((row) => row.getAttribute('aria-selected') === 'true')
    .map((row) => row.dataset.session);

  // 1. 单击选中会话 a 后，仅 a 高亮，且保留单选锚点以支持后续 Ctrl/Cmd 多选
  h.emit(root, 'click', { target: root.querySelector('[data-session="a"]') });
  assert.deepEqual(highlightedIds(), ['a']);
  assert.deepEqual(selectedIds(), ['a']);

  // 2. 外部新建会话（先到达新 activeConversationId，再拉回包含新会话的 sessions）：旧会话 a 立即取消选中，仅新会话高亮
  controller.setData({ activeConversationId: 'new-chat-1' });
  assert.deepEqual(selectedIds(), [], '新建会话切换 activeConversationId 后不得残留旧会话选中态');
  assert.deepEqual(highlightedIds(), [], '新会话尚未拉回列表时不应残留旧会话高亮');
  const nextSessions = [
    session('new-chat-1', { title: 'new-chat...', folderId: 'sub', updatedAtMs: 9999 }),
    ...data.sessions
  ];
  controller.setData({ sessions: nextSessions, activeConversationId: 'new-chat-1' });
  assert.deepEqual(highlightedIds(), ['new-chat-1'], '新建会话加载后只能唯一高亮新会话');
  assert.equal(root.querySelector('[data-session="a"]').getAttribute('aria-selected'), 'false');
  assert.equal(root.querySelector('[data-session="new-chat-1"]').dataset.current, 'true');

  // 3. 切回空白新建页（activeConversationId 置空）时，清空选中态
  h.emit(root, 'click', { target: root.querySelector('[data-session="a"]') });
  assert.deepEqual(highlightedIds(), ['a']);
  controller.setData({ activeConversationId: '' });
  assert.deepEqual(highlightedIds(), [], '空白新建对话页不得保留旧会话选中高亮');

  // 4. 在选中状态下点击分区树「+ 新建会话」按钮立即清选，随后回传新会话仍仅唯一高亮
  h.emit(root, 'click', { target: root.querySelector('[data-session="b"]') });
  assert.deepEqual(selectedIds(), ['b']);
  const folderNewBtn = root.querySelector('[data-folder-node="sub"]').querySelector('[data-tree-action="new-session"]');
  h.emit(root, 'click', { target: folderNewBtn });
  assert.equal(newSessionCalls, 1);
  assert.deepEqual(selectedIds(), [], '点击分区新建会话按钮应立即清理旧选区');
  controller.setData({
    sessions: [session('new-chat-2', { title: 'new-chat-2', folderId: 'sub', updatedAtMs: 10000 }), ...nextSessions],
    activeConversationId: 'new-chat-2'
  });
  assert.deepEqual(highlightedIds(), ['new-chat-2']);

  // 5. 多选期间同会话后台轮询不破坏多选，但切会话/新建会话会清空多选
  h.emit(root, 'click', { target: root.querySelector('[data-session="a"]') });
  h.emit(root, 'click', { target: root.querySelector('[data-session="b"]'), metaKey: true });
  assert.deepEqual(selectedIds(), ['a', 'b']);
  controller.setData({ sessions: [session('new-chat-2', { title: 'new-chat-2', folderId: 'sub', updatedAtMs: 10000 }), ...nextSessions] });
  assert.deepEqual(selectedIds(), ['a', 'b'], '未切换活跃会话的列表轮询应保持多选状态');
  controller.setData({ activeConversationId: 'new-chat-2' });
  assert.deepEqual(selectedIds(), [], '活跃会话变更后应退出旧多选，避免多行与当前会话叠加高亮');
  assert.deepEqual(highlightedIds(), ['new-chat-2']);

  // 6. 选中 a 后通过键盘 Enter 激活 b，也应清理 a 的旧选中态
  h.emit(root, 'click', { target: root.querySelector('[data-session="a"]') });
  assert.deepEqual(highlightedIds(), ['a']);
  const rowB = root.querySelector('[data-session="b"]');
  h.emit(h.doc, 'keydown', { key: 'Enter', target: root.host, path: [rowB, root, root.host] });
  assert.deepEqual(highlightedIds(), ['b'], '键盘 Enter 切换会话后只能唯一高亮目标会话');
});

test('侧栏分区工具栏层级：始终高于宿主粘性顶栏且严格低于宿主全局 z-50 弹窗', (t) => {
  const h = domHarness(t);
  const anchor = nativeSidebar(h);
  const stickyHeader = h.doc.createElement('div');
  stickyHeader.className = 'sticky top-0 z-10';
  stickyHeader.rect = { left: 14.5, top: 82.25, width: 280.25, height: 29, right: 294.75, bottom: 111.25 };
  anchor.prepend(stickyHeader);

  const highStickyHeader = h.doc.createElement('div');
  highStickyHeader.className = 'sticky top-0 z-30';
  highStickyHeader.rect = { left: 14.5, top: 84, width: 280.25, height: 29, right: 294.75, bottom: 113 };

  const hostModal = h.doc.createElement('div');
  hostModal.className = 'fixed z-50';
  hostModal.rect = { left: 14.5, top: 82.25, width: 280.25, height: 300, right: 294.75, bottom: 382.25 };
  anchor.appendChild(hostModal);

  const prevComputed = h.win.getComputedStyle;
  const styleMap = new Map([
    [stickyHeader, { display: 'flex', visibility: 'visible', position: 'sticky', zIndex: '10' }],
    [highStickyHeader, { display: 'flex', visibility: 'visible', position: 'sticky', zIndex: '30' }],
    [hostModal, { display: 'block', visibility: 'visible', position: 'fixed', zIndex: '50' }]
  ]);
  h.win.getComputedStyle = (node) => styleMap.get(node) ?? prevComputed(node);
  t.after(() => { h.win.getComputedStyle = prevComputed; });

  assert.equal(sidebar.SIDEBAR_TREE_BASE_Z_INDEX, 25);
  assert.equal(sidebar.resolveSidebarTreeZIndex(anchor, anchor.parentElement), 25, 'z-10 粘性顶栏时保持安全基准层 25，且忽略 z-50 弹窗');

  anchor.prepend(highStickyHeader);
  assert.equal(sidebar.resolveSidebarTreeZIndex(anchor, anchor.parentElement), 31, '宿主粘性顶栏升至 z-30 时应动态抬升到 31');

  const controller = new sidebar.SidebarSwitcherController({ defaultSidebarViewMode: 'tree' });
  h.cleanup.push(() => controller.dispose());
  controller.syncSidebarTreeGeometry();
  const host = h.root(sidebar.SIDEBAR_TREE_HOST_ID).host;
  assert.equal(host.style.zIndex, '31', 'syncSidebarTreeGeometry 应同步应用动态安全 z-index');
  assert.ok(Number(host.style.zIndex) < 50, '侧栏浮层 z-index 必须严格低于宿主 z-50 弹窗');
  assert.ok(Number(host.style.cssText.match(/z-index:(\d+)/)[1]) >= 25, '初始挂载层级也应高于宿主 z-10/z-20 粘性顶栏');
});

test('新版侧栏分组/排序兼容：动态避让左右原生按钮、窄栏三级压缩与多分组粘性层级', (t) => {
  const h = domHarness(t);
  const anchor = nativeSidebar(h);
  const header = h.doc.createElement('div');
  header.setAttribute('data-testid', 'section-header');
  header.className = 'sticky top-0 z-10';
  header.rect = { left: 14.5, top: 82.25, width: 320, height: 24, right: 334.5, bottom: 106.25 };
  const h2 = h.doc.createElement('h2');
  const titleBtn = h.doc.createElement('button');
  titleBtn.textContent = '项目';
  titleBtn.rect = { left: 26, top: 84, width: 38, height: 20, right: 64, bottom: 104 };
  h2.appendChild(titleBtn);
  const addBtn = h.doc.createElement('button');
  addBtn.setAttribute('data-testid', 'sidebar-add-project-button');
  addBtn.rect = { left: 274.5, top: 84, width: 20, height: 20, right: 294.5, bottom: 104 };
  const customizeBtn = h.doc.createElement('button');
  customizeBtn.setAttribute('data-testid', 'customize-sidebar-button');
  customizeBtn.rect = { left: 298.5, top: 84, width: 20, height: 20, right: 318.5, bottom: 104 };
  header.appendChild(h2);
  header.appendChild(addBtn);
  header.appendChild(customizeBtn);
  anchor.prepend(header);

  // 1. 320px 侧栏 + 短标题：完整模式（「原生列表 / 分区」+ 定位按钮），不碰左侧标题也不碰右侧双按钮
  anchor.rect = { left: 14.5, top: 82.25, width: 320, height: 610.5, right: 334.5, bottom: 692.75 };
  const wide = sidebar.resolveSidebarHeaderClearance(anchor, anchor.rect);
  assert.equal(wide.compactTier, 'full');
  assert.equal(wide.toolbarHeight, 29);
  assert.equal(wide.padLeft, 58);
  assert.equal(wide.padRight, 64);

  // 1b. 中段不足 176px 但 >= 136px：先缩为「列表 / 分区」（short 档）
  anchor.rect = { left: 14.5, top: 82.25, width: 300, height: 610.5, right: 314.5, bottom: 692.75 };
  header.rect = { left: 14.5, top: 82.25, width: 300, height: 24, right: 314.5, bottom: 106.25 };
  titleBtn.rect = { left: 26, top: 84, width: 72, height: 20, right: 98, bottom: 104 };
  addBtn.rect = { left: 254.5, top: 84, width: 20, height: 20, right: 274.5, bottom: 104 };
  customizeBtn.rect = { left: 278.5, top: 84, width: 20, height: 20, right: 298.5, bottom: 104 };
  const shortTier = sidebar.resolveSidebarHeaderClearance(anchor, anchor.rect);
  assert.equal(shortTier.compactTier, 'short');
  assert.ok(shortTier.padLeft + 136 <= anchor.rect.width - shortTier.padRight, 'short 档不应侵入右侧原生按钮安全区');

  // 2. 长标题 Projects (Archived) + 中等侧栏 300px：自动切换 icon 档且严格保护右侧按钮
  titleBtn.rect = { left: 26, top: 84, width: 120, height: 20, right: 146, bottom: 104 };
  const medium = sidebar.resolveSidebarHeaderClearance(anchor, anchor.rect);
  assert.equal(medium.compactTier, 'icon');
  assert.equal(medium.padLeft, 140);
  assert.equal(medium.padRight, 64);
  assert.ok(medium.padLeft + 82 <= anchor.rect.width - medium.padRight, 'icon 档不应侵入右侧原生按钮安全区');

  // 3. 窄侧栏 230px + 长标题 Conversations：降级 tight 档，右侧原生分组/排序按钮绝不退让
  anchor.rect = { left: 14.5, top: 82.25, width: 230, height: 610.5, right: 244.5, bottom: 692.75 };
  header.rect = { left: 14.5, top: 82.25, width: 230, height: 24, right: 244.5, bottom: 106.25 };
  titleBtn.rect = { left: 26, top: 84, width: 96, height: 20, right: 122, bottom: 104 };
  addBtn.rect = { left: 184.5, top: 84, width: 20, height: 20, right: 204.5, bottom: 104 };
  customizeBtn.rect = { left: 208.5, top: 84, width: 20, height: 20, right: 228.5, bottom: 104 };
  const narrow = sidebar.resolveSidebarHeaderClearance(anchor, anchor.rect);
  assert.equal(narrow.compactTier, 'tight');
  assert.equal(narrow.padRight, 64);
  assert.ok(narrow.padLeft + 68 <= anchor.rect.width - narrow.padRight, 'tight 档必须优先保住右侧原生按钮完全可点');

  // 4. 控制器同步几何应把动态 CSS 变量与压缩档位写入 Shadow DOM .sidebar-tree
  const controller = new sidebar.SidebarSwitcherController({
    sidebarBadgesEnabled: false,
    defaultSidebarViewMode: 'tree',
    initialData: { activeProject: 'prism', sessions: [session('a')], taxonomy: taxonomy({ folders: [folder('f')] }) }
  });
  h.cleanup.push(() => controller.dispose());
  const root = h.root(sidebar.SIDEBAR_TREE_HOST_ID);
  const section = root.querySelector('.sidebar-tree');
  assert.equal(root.host.style.pointerEvents, 'none');
  assert.equal(section.dataset.toolbarCompact, 'tight');
  assert.equal(section.style['--toolbar-height'], '29px');
  assert.equal(section.style['--toolbar-pad-right'], '64px');
  assert.equal(section.style['--toolbar-pad-left'], `${narrow.padLeft}px`);

  // 5. 多分组累加粘性 section-header (z-60) 应安全抬升至 61（<= 95），同时仍忽略普通 fixed z-50 弹窗
  const prevComputed = h.win.getComputedStyle;
  const hostModal = h.doc.createElement('div');
  hostModal.className = 'fixed z-50';
  hostModal.rect = { left: 14.5, top: 82.25, width: 230, height: 300, right: 244.5, bottom: 382.25 };
  anchor.appendChild(hostModal);
  const styleMap = new Map([
    [header, { display: 'flex', visibility: 'visible', position: 'sticky', zIndex: '60' }],
    [hostModal, { display: 'block', visibility: 'visible', position: 'fixed', zIndex: '50' }]
  ]);
  h.win.getComputedStyle = (node) => styleMap.get(node) ?? prevComputed(node);
  t.after(() => { h.win.getComputedStyle = prevComputed; });
  assert.equal(sidebar.SIDEBAR_TREE_STICKY_HEADER_MAX_Z_INDEX, 95);
  assert.equal(sidebar.resolveSidebarTreeZIndex(anchor, anchor.parentElement), 61);
});

test('新版侧栏分组/排序联动：分区模式下点选原生分组/排序/归档/收件箱自动切至列表视图，排除父级触发器与禁用项', (t) => {
  const h = domHarness(t);
  nativeSidebar(h);
  const toasts = [];
  const controller = new sidebar.SidebarSwitcherController({
    sidebarBadgesEnabled: false,
    defaultSidebarViewMode: 'tree',
    initialData: { activeProject: 'prism', sessions: [session('a')], taxonomy: taxonomy({ folders: [folder('f')] }) },
    onShowToast: (msg) => toasts.push(msg)
  });
  h.cleanup.push(() => controller.dispose());
  assert.equal(controller.getSidebarViewMode(), 'tree');

  const menu = h.doc.createElement('div');
  menu.setAttribute('data-testid', 'customize-sidebar-menu');
  menu.setAttribute('role', 'menu');
  const groupByTrigger = h.doc.createElement('div');
  groupByTrigger.setAttribute('data-testid', 'customize-group-by');
  groupByTrigger.setAttribute('role', 'menuitem');
  groupByTrigger.setAttribute('aria-haspopup', 'menu');
  const sortByDisabled = h.doc.createElement('div');
  sortByDisabled.setAttribute('data-testid', 'filter-sort-by');
  sortByDisabled.setAttribute('role', 'menuitem');
  sortByDisabled.setAttribute('aria-disabled', 'true');
  sortByDisabled.setAttribute('data-disabled', '');
  const groupStatusOption = h.doc.createElement('div');
  groupStatusOption.setAttribute('data-testid', 'customize-group-by-option-status');
  groupStatusOption.setAttribute('role', 'menuitemradio');
  const groupStatusLabel = h.doc.createElement('span');
  groupStatusLabel.textContent = '状态';
  groupStatusOption.appendChild(groupStatusLabel);
  const archivedCheckbox = h.doc.createElement('div');
  archivedCheckbox.setAttribute('data-testid', 'customize-archived-only');
  archivedCheckbox.setAttribute('role', 'menuitemcheckbox');
  const sortUpdatedOption = h.doc.createElement('div');
  sortUpdatedOption.setAttribute('data-testid', 'filter-sort-by-last_updated');
  sortUpdatedOption.setAttribute('role', 'menuitemradio');
  menu.appendChild(groupByTrigger);
  menu.appendChild(sortByDisabled);
  menu.appendChild(archivedCheckbox);
  h.doc.body.appendChild(menu);
  h.doc.body.appendChild(groupStatusOption);
  h.doc.body.appendChild(sortUpdatedOption);

  // 1. 识别函数严守边界：子菜单触发器、禁用项、插件自身节点绝不误判
  assert.equal(sidebar.isNativeSidebarCustomizeSelection(groupByTrigger), false);
  assert.equal(sidebar.isNativeSidebarCustomizeSelection(sortByDisabled), false);
  assert.equal(sidebar.isNativeSidebarCustomizeSelection(h.root(sidebar.SIDEBAR_TREE_HOST_ID).host), false);
  assert.equal(sidebar.isNativeSidebarCustomizeSelection(groupStatusLabel), true);
  assert.equal(sidebar.isNativeSidebarCustomizeSelection(archivedCheckbox), true);
  assert.equal(sidebar.isNativeSidebarCustomizeSelection(sortUpdatedOption), true);

  // 2. 点击父级触发器与禁用项不切换模式
  h.emit(h.doc, 'click', { button: 0, target: groupByTrigger });
  h.emit(h.doc, 'click', { button: 0, target: sortByDisabled });
  h.tick(200);
  assert.equal(controller.getSidebarViewMode(), 'tree');
  assert.equal(toasts.length, 0);

  // 3. 在分区模式下点击「按状态分组」选项 -> 自动切至原生列表视图并轻提示
  h.emit(h.doc, 'click', { button: 0, target: groupStatusLabel });
  assert.equal(controller.getSidebarViewMode(), 'tree', '不应同步拦截宿主事件，需在下一拍切换');
  h.tick(10);
  assert.equal(controller.getSidebarViewMode(), 'native');
  assert.equal(toasts.length, 1);
  assert.match(toasts[0], /原生列表|native list/);
  h.tick(150);

  // 4. 已在原生列表模式下再次切换排序方式：不弹多余提示，保持原生列表
  h.emit(h.doc, 'click', { button: 0, target: sortUpdatedOption });
  h.tick(150);
  assert.equal(controller.getSidebarViewMode(), 'native');
  assert.equal(toasts.length, 1);

  // 5. 切回分区模式后勾选「仅看已归档」同样自动切至原生列表，且 dispose 清理所有监听与定时器
  controller.setSidebarViewMode('tree');
  h.emit(h.doc, 'click', { button: 0, target: archivedCheckbox });
  h.tick(10);
  assert.equal(controller.getSidebarViewMode(), 'native');
  assert.equal(toasts.length, 2);
  controller.dispose();
  assert.equal(h.listenerCount(), 0);
  assert.equal(h.timers.size, 0);
});

test('新版两行顶栏：项目范围计数、运行中快捷筛选、状态多选菜单、按需未读清理条与窄栏媒体规则', (t) => {
  const h = domHarness(t);
  const acked = [];
  const { controller, root, data } = treeFixture(h, {
    onAcknowledgeSession: (id, ts) => acked.push([id, ts]),
  });
  controller.setData({
    activeConversationId: '',
    sessions: [
      session('r1', { state: 'running', projectKey: 'uuid-home', workspace: 'home-repo', folderId: 'sub' }),
      session('w1', { state: 'waiting_input', projectKey: 'uuid-home', workspace: 'home-repo', folderId: 'sub' }),
      session('e1', { state: 'error', projectKey: 'uuid-home', workspace: 'home-repo', folderId: 'root' }),
      session('u1', { state: 'unread_done', projectKey: 'uuid-home', workspace: 'home-repo', folderId: 'root', updatedAtMs: 5000 }),
      session('u2', { state: 'unread_done', projectKey: 'other', workspace: 'other', updatedAtMs: 6000 }),
      session('id1', { state: 'idle', projectKey: 'uuid-home', workspace: 'home-repo' }),
    ],
    taxonomy: data.taxonomy,
  });
  // 1. 默认单项目范围（home-repo）：顶栏显示项目名 + 5 条，运行中 1 条，搜索栏与未读清理条默认零占位隐藏
  assert.equal(root.querySelector('.pt-project-name').textContent, 'home-repo');
  assert.equal(root.querySelector('.pt-project').querySelector('.pt-count').textContent, '5');
  const runningBtn = root.querySelector('[data-tree-action="toggle-running"]');
  assert.equal(runningBtn.querySelector('.n').textContent, '1');
  assert.equal(runningBtn.getAttribute('aria-pressed'), 'false');
  const unreadBar = root.querySelector('.tree-unread-bar');
  const clearUnread = root.querySelector('[data-tree-action="clear-unread"]');
  assert.equal(root.querySelector('#tree-filter').hidden, true);
  assert.equal(unreadBar.hidden, true);

  // 2. 点击「运行中」仅展示运行中会话，再点恢复
  h.emit(root, 'click', { target: runningBtn });
  assert.equal(runningBtn.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(root.querySelectorAll('[data-session]').map((el) => el.dataset.session), ['r1']);
  assert.ok(root.querySelector('[data-session="r1"]').querySelector('.pt-wave'));
  h.emit(root, 'click', { target: runningBtn });
  assert.equal(runningBtn.getAttribute('aria-pressed'), 'false');
  assert.equal(root.querySelectorAll('[data-session]').length, 5);

  // 3. 切到「全部项目」后按状态筛选「未读」：按需露出未读清理条，一键标记当前范围内 2 条未读
  controller.setProjectScope('all');
  assert.equal(root.querySelector('.pt-project-name').textContent, '全部项目');
  assert.equal(root.querySelector('.pt-project').querySelector('.pt-count').textContent, '6');
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-status-menu"]') });
  h.emit(root, 'click', { target: root.querySelector('.pt-pop').querySelector('[data-pt-op="status:unread_done"]') });
  assert.equal(unreadBar.hidden, false, '进入未读筛选且存在未读时应露出按需清理条');
  assert.equal(clearUnread.hidden, false);
  h.emit(root, 'click', { target: clearUnread });
  assert.equal(acked.length, 2);
  assert.equal(unreadBar.hidden, true, '未读归零后清理条自动收起');
  assert.equal(clearUnread.hidden, true);

  // 4. 恢复全部视图并验证 355px/300px 响应式容器查询规则与未分组托盘图标
  h.emit(root, 'click', { target: root.querySelector('.pt-pop').querySelector('[data-pt-op="status:all"]') });
  assert.equal(root.querySelectorAll('[data-session]').length, 6);
  assert.match(root.querySelector('style').textContent, /@container sidebar-tree \(max-width: 355px\)/);
  assert.match(root.querySelector('style').textContent, /@container sidebar-tree \(max-width: 300px\)/);
  assert.ok(root.querySelector('[data-ungrouped]').querySelector('.pt-symbol').querySelector('svg'));
});

test('Apple HIG Finder 7 色菜单与新建/重命名选色透传持久化', async (t) => {
  const h = domHarness(t);
  const created = [];
  const renamed = [];
  const { controller, root } = treeFixture(h, {
    onCreateFolder: (payload) => { created.push(payload); return true; },
    onRenameFolder: (payload) => { renamed.push(payload); return true; },
  });
  controller.setProjectScope('all');
  // 1. 打开 sub 的 Finder 7 色菜单，核验 7 色圆点 + 重置点与更改图标菜单项，点击红色标签即时乐观换色并透传 color
  const moreBtn = root.querySelector('[data-folder-node="sub"]').querySelector('[data-tree-action="folder-menu"]');
  h.emit(root, 'click', { target: moreBtn });
  const menu = root.querySelector('.folder-action-menu');
  assert.ok(menu);
  assert.equal(menu.querySelectorAll('[data-folder-color-pick]').length, sidebar.APPLE_FOLDER_COLORS.length + 1);
  assert.ok(menu.querySelector('[data-tree-action="pick-folder-icon"]'), '分区更多菜单应提供更改图标 / Emoji 入口');
  h.emit(root, 'click', { target: menu.querySelector('[data-folder-color-pick="#FF3B30"]') });
  await flush();
  assert.equal(root.querySelector('.folder-action-menu'), null);
  assert.deepEqual(renamed.at(-1), { folderId: 'sub', name: '即可', projectKey: 'home-repo', color: '#FF3B30' });
  assert.equal(root.querySelector('[data-folder-node="sub"]').querySelector('.folder-icons').getAttribute('style'), 'color:#FF3B30');

  // 2. 从项目行加号新建分区并点选紫色圆点，验证透传 color
  h.emit(root, 'click', { target: root.querySelector('[data-project-group="uuid-home"]').querySelector('[data-tree-action="create"]') });
  const form = root.querySelector('.tree-editor');
  form.querySelector('input').value = '紫色需求';
  h.emit(root, 'click', { target: form.querySelector('[data-editor-color="#AF52DE"]') });
  assert.equal(form.querySelector('[data-editor-color="#AF52DE"]').getAttribute('aria-pressed'), 'true');
  h.emit(root, 'submit', { target: form });
  await flush();
  assert.deepEqual(created.at(-1), { name: '紫色需求', parentId: null, projectKey: 'uuid-home', color: '#AF52DE' });

  // 3. 菜单 Esc 与外部点击关闭
  h.emit(root, 'click', { target: root.querySelector('[data-folder-node="root"]').querySelector('[data-tree-action="folder-menu"]') });
  assert.ok(root.querySelector('.folder-action-menu'));
  treeKey(h, root, 'Escape', root.querySelector('.folder-action-menu'));
  assert.equal(root.querySelector('.folder-action-menu'), null);
  h.emit(root, 'click', { target: root.querySelector('[data-folder-node="root"]').querySelector('[data-tree-action="folder-menu"]') });
  h.emit(h.doc, 'pointerdown', { target: h.doc.body, path: [h.doc.body] });
  assert.equal(root.querySelector('.folder-action-menu'), null);
  controller.dispose();
  assert.equal(h.listenerCount(), 0);
});

test('Apple HIG Quick Move 快速归档：悬停归档钮、⌘⇧M 快捷键、输入过滤与键盘提交及多选原位底栏', async (t) => {
  const h = domHarness(t);
  const dropped = [];
  const { controller, root } = treeFixture(h, {
    isMac: true,
    onDropAction: (action) => { dropped.push(action); },
  });
  // 1. 点击会话行悬停归档钮打开 Quick Move 浮窗（不误触发切换会话）
  const quickMoveBtn = root.querySelector('[data-session="a"]').querySelector('[data-tree-action="quick-move"]');
  assert.ok(quickMoveBtn);
  h.emit(root, 'click', { target: quickMoveBtn });
  let pop = root.querySelector('.quick-move-pop');
  assert.ok(pop);
  const qmInput = pop.querySelector('[data-quick-move-input]');
  assert.equal(root.activeElement, qmInput);
  // 输入过滤定位「待办空目录」，按 Enter 提交 move_sessions
  qmInput.value = '待办';
  h.emit(root, 'input', { target: qmInput });
  assert.equal(pop.querySelectorAll('[data-quick-move-folder]').length, 1);
  assert.equal(pop.querySelector('[data-quick-move-folder]').dataset.quickMoveFolder, 'empty');
  treeKey(h, root, 'Enter', qmInput);
  await flush();
  assert.equal(root.querySelector('.quick-move-pop'), null);
  assert.deepEqual(dropped.at(-1), { type: 'move_sessions', conversationIds: ['a'], folderId: 'empty', projectKey: 'uuid-home' });

  // 2. 多选同项目两条对话：底栏原位变形展示 .tree-selection，按 ⌘⇧M 批量快速归档至未分组
  h.emit(root, 'click', { target: root.querySelector('[data-session="a"]') });
  h.emit(root, 'click', { target: root.querySelector('[data-session="c"]'), metaKey: true });
  assert.equal(root.querySelector('.sidebar-tree').dataset.multiSelect, 'true');
  assert.equal(root.querySelector('.tree-selection').hidden, false);
  const shortcutEv = h.emit(h.doc, 'keydown', { key: 'm', metaKey: true, shiftKey: true, target: root.host, path: [root, root.host] });
  assert.equal(shortcutEv.defaultPrevented, true);
  pop = root.querySelector('.quick-move-pop');
  assert.ok(pop);
  assert.match(pop.querySelector('.qm-title').textContent, /移动 2 条对话至分区/);
  h.emit(root, 'click', { target: pop.querySelector('[data-quick-move-folder=""]') });
  await flush();
  assert.equal(root.querySelector('.quick-move-pop'), null);
  assert.deepEqual(dropped.at(-1), { type: 'move_sessions', conversationIds: ['a', 'c'], folderId: null, projectKey: 'uuid-home' });
  assert.equal(root.querySelector('.sidebar-tree').dataset.multiSelect, 'false');

  // 3. ⌘⇧M 打开后按 Esc 关闭并清理所有监听器
  h.emit(h.doc, 'keydown', { key: 'M', metaKey: true, shiftKey: true, target: root.host, path: [root, root.host] });
  assert.ok(root.querySelector('.quick-move-pop'));
  treeKey(h, root, 'Escape', root.querySelector('[data-quick-move-input]'));
  assert.equal(root.querySelector('.quick-move-pop'), null);
  controller.dispose();
  assert.equal(h.listenerCount(), 0);
});

test('思源纯净树流与 Emoji / 颜色选择器：项目默认稳态配色、图标点击防误折叠、中英文搜索与持久化', async (t) => {
  const h = domHarness(t);
  const renamed = [];
  const projectStyled = [];
  const { controller, root } = treeFixture(h, {
    onRenameFolder: (payload) => { renamed.push(payload); return true; },
    onUpdateProjectStyle: (payload) => { projectStyled.push(payload); return true; },
  });
  controller.setProjectScope('all');

  // 1. 项目头具备稳定默认配色与立体图标，多项目通过两端内缩分隔线隔断
  assert.equal(sidebar.resolveDefaultProjectColor('uuid-home'), sidebar.resolveDefaultProjectColor('uuid-home'));
  assert.match(sidebar.resolveDefaultProjectColor('uuid-home'), /^#[0-9A-F]{6}$/i);
  assert.match(root.querySelector('style').textContent, /\.project-group\+\.project-group::before\{[^}]*height:1px;background:/);
  const projGroup = root.querySelector('[data-project-group="uuid-home"]');
  const projTrigger = projGroup.querySelector('[data-icon-picker-kind="project"]');
  assert.ok(projTrigger.querySelector('svg.project-cube-ico'), '未设 Emoji 时项目应展示彩色立体图标');
  assert.equal(projGroup.open, true);

  // 2. 单击项目图标弹出思源风选择器，且绝不误折叠项目 <details>
  h.emit(root, 'click', { target: projTrigger.querySelector('svg') });
  assert.equal(projGroup.open, true, '点击项目图标打开选择器时不得折叠项目');
  let pop = root.querySelector('.icon-picker-pop');
  assert.ok(pop);
  const searchInput = pop.querySelector('[data-icon-picker-search]');
  assert.equal(root.activeElement, searchInput);

  // 3. 中英文实时搜索过滤 Emoji（保留输入框焦点），选定 💼 后乐观渲染并透传 onUpdateProjectStyle
  searchInput.value = '工作';
  h.emit(root, 'input', { target: searchInput });
  const matchedBtns = pop.querySelectorAll('[data-ip-emoji]');
  assert.ok(matchedBtns.length >= 1 && matchedBtns.length < 20);
  assert.ok(matchedBtns.some((btn) => btn.dataset.ipEmoji === '💼'));
  h.emit(root, 'click', { target: pop.querySelector('[data-ip-emoji="💼"]') });
  await flush();
  assert.equal(root.querySelector('.icon-picker-pop'), null);
  assert.deepEqual(projectStyled.at(-1), { projectKey: 'uuid-home', icon: '💼' });
  assert.equal(root.querySelector('[data-project-group="uuid-home"]').querySelector('.project-emoji-icon').textContent, '💼');

  // 4. 单击分区图标弹出选择器（不误折叠分区），搜索英文 "bug" 选定 🐛 后乐观刷新并透传 onRenameFolder
  const folderNode = root.querySelector('[data-folder-node="sub"]');
  assert.equal(folderNode.open, true);
  h.emit(root, 'click', { target: folderNode.querySelector('[data-icon-picker-kind="folder"]') });
  assert.equal(folderNode.open, true, '点击分区图标打开选择器时不得折叠分区');
  pop = root.querySelector('.icon-picker-pop');
  const folderSearch = pop.querySelector('[data-icon-picker-search]');
  folderSearch.value = 'bug';
  h.emit(root, 'input', { target: folderSearch });
  assert.ok(pop.querySelector('[data-ip-emoji="🐛"]'));
  h.emit(root, 'click', { target: pop.querySelector('[data-ip-emoji="🐛"]') });
  await flush();
  assert.deepEqual(renamed.at(-1), { folderId: 'sub', name: '即可', projectKey: 'home-repo', icon: '🐛' });
  assert.equal(root.querySelector('[data-folder-node="sub"]').querySelector('.folder-emoji-icon').textContent, '🐛');

  // 5. 切到颜色标签页点击绿色：同步清空 Emoji 切回绿色双层文件夹，并透传 color + icon:''
  h.emit(root, 'click', { target: root.querySelector('[data-folder-node="sub"]').querySelector('[data-icon-picker-kind="folder"]') });
  pop = root.querySelector('.icon-picker-pop');
  h.emit(root, 'click', { target: pop.querySelector('[data-ip-tab="color"]') });
  assert.equal(pop.querySelectorAll('[data-ip-color]').length, sidebar.APPLE_FOLDER_COLORS.length);
  h.emit(root, 'click', { target: pop.querySelector('[data-ip-color="#34C759"]') });
  await flush();
  assert.deepEqual(renamed.at(-1), { folderId: 'sub', name: '即可', projectKey: 'home-repo', color: '#34C759', icon: '' });
  assert.equal(root.querySelector('[data-folder-node="sub"]').querySelector('.folder-icons').getAttribute('style'), 'color:#34C759');

  // 6. 随机表情 + 恢复默认按钮 + Esc 与外部点击关闭
  controller.openIconPicker({ kind: 'project', projectKey: 'uuid-home', clientX: 80, clientY: 120 });
  pop = root.querySelector('.icon-picker-pop');
  assert.ok(pop);
  h.emit(root, 'click', { target: pop.querySelector('[data-ip-action="random"]') });
  await flush();
  assert.ok(projectStyled.at(-1).icon && projectStyled.at(-1).icon !== '💼');

  controller.openIconPicker({ kind: 'project', projectKey: 'uuid-home', clientX: 80, clientY: 120 });
  pop = root.querySelector('.icon-picker-pop');
  h.emit(root, 'click', { target: pop.querySelector('[data-ip-action="clear"]') });
  await flush();
  assert.deepEqual(projectStyled.at(-1), { projectKey: 'uuid-home', icon: '', color: '' });
  assert.ok(root.querySelector('[data-project-group="uuid-home"]').querySelector('svg.project-cube-ico'));

  controller.openIconPicker({ kind: 'project', projectKey: 'uuid-home', clientX: 80, clientY: 120 });
  treeKey(h, root, 'Escape', root.querySelector('.icon-picker-pop'));
  assert.equal(root.querySelector('.icon-picker-pop'), null);

  controller.openIconPicker({ kind: 'project', projectKey: 'uuid-home', clientX: 80, clientY: 120 });
  h.emit(h.doc, 'pointerdown', { target: h.doc.body, path: [h.doc.body] });
  assert.equal(root.querySelector('.icon-picker-pop'), null);
  controller.dispose();
  assert.equal(h.listenerCount(), 0);
});

test('定稿分区树交互：聚焦按日分组、重复日期合并、空子目录显隐、密度选项与底栏宿主设置去重', async (t) => {
  const h = domHarness(t);
  const clock = sessionClock(t);
  const renamed = [];
  const anchor = nativeSidebar(h);
  // 模拟宿主底部已存在可见设置按钮 -> 插件底栏文案自动切换为「视图」避免出现两个「设置」
  const hostFooterSettings = h.doc.createElement('button');
  hostFooterSettings.setAttribute('aria-label', 'Settings');
  hostFooterSettings.rect = { left: 16, top: 700, right: 120, bottom: 730, width: 104, height: 30 };
  anchor.parentElement.appendChild(hostFooterSettings);

  const data = {
    activeProject: 'proj-a',
    activeConversationId: 'w2',
    projectLabels: { 'proj-a': 'alpha-space', 'proj-b': 'beta-space' },
    taxonomy: taxonomy({
      folders: [
        folder('sec-1', null, { projectKey: 'proj-a', name: '第一区', sortOrder: 0 }),
        folder('sub-empty', 'sec-1', { projectKey: 'proj-a', name: '空子区', sortOrder: 0 }),
        folder('sub-full', 'sec-1', { projectKey: 'proj-a', name: '满子区', sortOrder: 1 }),
        folder('sec-2', null, { projectKey: 'proj-a', name: '第二区', sortOrder: 1 }),
      ],
      orderMap: { 'sec-2': ['w1', 'w2', 'w3', 'w4'] }
    }),
    sessions: [
      session('v1', { title: '子区会话', projectKey: 'proj-a', folderId: 'sub-full', updatedAtMs: clock.today }),
      session('w1', { title: '今日进展', projectKey: 'proj-a', folderId: 'sec-2', state: 'running', updatedAtMs: clock.recent }),
      session('w2', { title: '昨日任务甲', projectKey: 'proj-a', folderId: 'sec-2', updatedAtMs: clock.week }),
      session('w3', { title: '昨日任务乙', projectKey: 'proj-a', folderId: 'sec-2', updatedAtMs: clock.week - 60_000 }),
      session('w4', { title: '早期记录', projectKey: 'proj-a', folderId: 'sec-2', updatedAtMs: clock.older }),
      session('b1', { title: '另一项目对话', projectKey: 'proj-b', updatedAtMs: clock.today }),
    ]
  };
  const controller = new sidebar.SidebarSwitcherController({
    sidebarBadgesEnabled: false,
    defaultSidebarViewMode: 'tree',
    initialData: data,
    onRenameFolder: (payload) => { renamed.push(payload); return true; },
  });
  h.cleanup.push(() => controller.dispose());
  const root = h.root(sidebar.SIDEBAR_TREE_HOST_ID);
  const pop = root.querySelector('.pt-pop');

  // 1. 单项目默认范围、移除底部重复视图栏、隐藏空未分组、空子目录不折叠且隐藏计数与箭头
  assert.equal(controller.getProjectScope(), 'proj-a');
  assert.equal(root.querySelector('.pt-project-name').textContent, 'alpha-space');
  assert.equal(root.querySelector('.pt-project').querySelector('.pt-count').textContent, '5');
  assert.equal(root.querySelector('[data-ungrouped]'), null, '全部分类且无未分组会话时不显示空未分组');
  assert.equal(root.querySelector('.tree-footer'), null, '不再渲染底部重复视图栏，仅保留宿主底部设置');
  const emptySub = root.querySelector('[data-folder-node="sub-empty"]');
  assert.equal(emptySub.dataset.empty, 'true');
  assert.equal(emptySub.open, false);
  h.emit(root, 'click', { target: emptySub.querySelector('summary') });
  assert.equal(emptySub.open, false, '空子目录点击不应展开空白区域');

  // 2. 默认不合并重复日期（每条对话直接显示日期），手动开启「合并重复日期」后相邻重复日期弱隐
  assert.equal(root.querySelector('[data-session="w2"]').querySelector('.pt-right').classList.contains('pt-repeat'), false);
  assert.equal(root.querySelector('[data-session="w3"]').querySelector('.pt-right').classList.contains('pt-repeat'), false);
  assert.equal(root.querySelector('[data-session="w4"]').querySelector('.pt-right').classList.contains('pt-repeat'), false);

  // 3. 项目切换菜单：274px 四列布局（图标/名称/数字/独立勾选列），仅项目行使用四列
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-project-menu"]') });
  assert.equal(pop.hidden, false);
  assert.equal(pop.dataset.menuKind, 'project');
  const projectRows = pop.querySelectorAll('.pt-pop-project-row');
  assert.equal(projectRows.length, 3, '全部项目 + 2 个项目行均采用四列网格');
  assert.equal(projectRows[0].querySelector('.pt-pop-check').innerHTML, '', '未选中项目也保留独立勾选列');
  assert.ok(projectRows[1].querySelector('.pt-pop-check').querySelector('svg'), '当前项目勾选列显示对勾');
  assert.equal(projectRows[1].getAttribute('title'), 'alpha-space');
  assert.equal(pop.querySelector('[data-pt-op="pick-scope-icon"]').classList.contains('pt-pop-project-row'), false, '操作项不使用四列项目行');
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-project-menu"]') });

  // 4. 顶栏「…」首项动态「只看「第二区」」进入聚焦按日分组，吸顶标题栏提供「显示所有分区」，支持按钮/菜单/Esc 退出并还原滚动位置
  const scroller = root.querySelector('.tree-scroll');
  scroller.scrollTop = 64;
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-options-menu"]') });
  assert.equal(pop.hidden, false);
  assert.equal(pop.dataset.menuKind, 'options');
  // 宿主底部已存在可见设置按钮时，不重复显示「打开宿主设置」
  assert.equal(pop.querySelector('[data-pt-op="open-host-settings"]'), null);
  assert.equal(pop.querySelectorAll('[data-pt-op="switch-native"]').length, 1, '原生列表只保留一个菜单项');
  const menuFocusBtn = pop.querySelector('[data-tree-action="toggle-focus-current"]');
  assert.ok(menuFocusBtn);
  assert.equal(menuFocusBtn.textContent, '只看「第二区」');
  h.emit(root, 'click', { target: menuFocusBtn });
  assert.equal(root.querySelector('[data-folder-node="sec-1"]'), null);
  assert.ok(root.querySelector('.pt-byday'));
  assert.ok(root.querySelectorAll('.pt-date').length >= 2);
  const focusedSection = root.querySelector('[data-folder-node="sec-2"]');
  assert.equal(focusedSection.dataset.focused, 'true');
  const stickyExitBtn = focusedSection.querySelector('.pt-focus-exit');
  assert.ok(stickyExitBtn);
  assert.equal(stickyExitBtn.textContent, '显示所有分区');
  // 点击吸顶标题非按钮区域不会误折叠已聚焦分区
  h.emit(root, 'click', { target: focusedSection.querySelector('summary') });
  assert.equal(focusedSection.open, true);
  // Esc 退出聚焦并还原滚动位置
  treeKey(h, root, 'Escape', stickyExitBtn);
  assert.ok(root.querySelector('[data-folder-node="sec-1"]'));
  assert.equal(scroller.scrollTop, 64);

  // 5. 合并后的「…」选项菜单：行间距分段选择、会话排序子菜单、显示切换与恢复初始视图
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-options-menu"]') });
  h.emit(root, 'click', { target: pop.querySelector('[data-pt-op="density:tight"]') });
  assert.equal(root.querySelector('.sidebar-tree').dataset.density, 'tight');
  assert.equal(pop.hidden, false, '行间距分段点击原地更新高亮便于连续对比');
  assert.equal(pop.querySelector('[data-pt-op="density:tight"]').getAttribute('aria-pressed'), 'true');
  h.emit(root, 'click', { target: pop.querySelector('[data-pt-op="toggle:merge"]') });
  assert.equal(root.querySelector('[data-session="w2"]').querySelector('.pt-right').classList.contains('pt-repeat'), false);
  assert.equal(root.querySelector('[data-session="w3"]').querySelector('.pt-right').classList.contains('pt-repeat'), true);
  assert.equal(root.querySelector('[data-session="w4"]').querySelector('.pt-right').classList.contains('pt-repeat'), false);
  h.emit(root, 'click', { target: pop.querySelector('[data-pt-op="toggle:empty"]') });
  assert.equal(root.querySelector('[data-folder-node="sub-empty"]'), null);
  h.emit(root, 'click', { target: pop.querySelector('[data-pt-op="toggle:time"]') });
  assert.equal(root.querySelector('.sidebar-tree').dataset.showTime, 'false');
  // 进入会话排序子菜单选择按标题排序，再从子菜单验证 ArrowLeft 返回主菜单
  h.emit(root, 'click', { target: pop.querySelector('[data-pt-op="open-sort-submenu"]') });
  assert.ok(pop.querySelector('[data-pt-op="sort:title"]'));
  assert.ok(pop.querySelector('[data-tree-action="toggle-fifo"]'));
  h.emit(root, 'click', { target: pop.querySelector('[data-pt-op="sort:title"]') });
  assert.equal(pop.hidden, true);
  // 再次打开「…」确认摘要显示「按标题」，点击恢复初始视图还原全部状态
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-options-menu"]') });
  assert.match(pop.querySelector('[data-pt-op="open-sort-submenu"]').textContent, /按标题/);
  h.emit(root, 'click', { target: pop.querySelector('[data-pt-op="reset-view"]') });
  assert.equal(root.querySelector('.sidebar-tree').dataset.density, '');
  assert.equal(root.querySelector('.sidebar-tree').dataset.showTime, 'true');
  assert.equal(root.querySelector('[data-session="w3"]').querySelector('.pt-right').classList.contains('pt-repeat'), false);
  assert.ok(root.querySelector('[data-folder-node="sub-empty"]'));

  // 宿主无可见设置按钮且提供回调时，在「…」底部提供备用「打开宿主设置」入口
  let openedSettings = 0;
  hostFooterSettings.remove();
  controller.updateOptions({ onOpenSettings: () => { openedSettings += 1; } });
  controller.syncSidebarTreeGeometry();
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-options-menu"]') });
  const fallbackSettingsBtn = pop.querySelector('[data-pt-op="open-host-settings"]');
  assert.ok(fallbackSettingsBtn);
  h.emit(root, 'click', { target: fallbackSettingsBtn });
  assert.equal(openedSettings, 1);

  // 6. 图标选择器可选预设矢量图标（不硬编码分区中文名）
  h.emit(root, 'click', { target: root.querySelector('[data-folder-node="sec-1"]').querySelector('[data-icon-picker-kind="folder"]') });
  const iconPop = root.querySelector('.icon-picker-pop');
  assert.ok(iconPop.querySelector('[data-ip-vector="svg:versions"]'));
  h.emit(root, 'click', { target: iconPop.querySelector('[data-ip-vector="svg:versions"]') });
  await flush();
  assert.deepEqual(renamed.at(-1), { folderId: 'sec-1', name: '第一区', projectKey: 'proj-a', icon: 'svg:versions' });

  // 7. 跨项目定位：切到 proj-b 后定位 proj-a 内的 w2 自动切回并高亮
  controller.setProjectScope('proj-b');
  assert.equal(root.querySelector('[data-session="w2"]'), null);
  assert.equal(controller.locateCurrentSession(), true);
  assert.equal(controller.getProjectScope(), 'proj-a');
  assert.ok(root.querySelector('[data-session="w2"]'));
});

test('分区树顶栏「列表」页签：面板内按日平铺展示、隐藏折叠钮、支持筛选排序分页定位，原生列表从菜单进入', (t) => {
  const h = domHarness(t);
  nativeSidebar(h);
  const clock = sessionClock(t);
  const store = taxonomy({
    folders: [
      folder('sec-a', null, { projectKey: 'proj-a', name: '分区甲', sortOrder: 0 }),
      folder('sec-b', null, { projectKey: 'proj-a', name: '分区乙', sortOrder: 1 }),
    ]
  });
  const baseSessions = [
    session('s-run', { title: '进行中的排查', projectKey: 'proj-a', folderId: 'sec-b', state: 'running', updatedAtMs: clock.today - 3_600_000 }),
    session('s-t1', { title: '今日较新会话', projectKey: 'proj-a', folderId: 'sec-a', updatedAtMs: clock.recent }),
    session('s-t2', { title: '今日较早会话', projectKey: 'proj-a', folderId: 'sec-b', updatedAtMs: clock.today }),
    session('s-y1', { title: '昨日会话一', projectKey: 'proj-a', folderId: 'sec-a', updatedAtMs: new Date(2026, 10, 27, 12).getTime() }),
    session('s-old', { title: '更早历史会话', projectKey: 'proj-a', folderId: 'sec-b', updatedAtMs: clock.older }),
  ];
  const controller = new sidebar.SidebarSwitcherController({
    sidebarBadgesEnabled: false,
    defaultSidebarViewMode: 'tree',
    initialData: {
      activeProject: 'proj-a',
      activeConversationId: 's-t1',
      projectLabels: { 'proj-a': 'alpha-space' },
      taxonomy: store,
      sessions: baseSessions,
    }
  });
  h.cleanup.push(() => controller.dispose());
  const root = h.root(sidebar.SIDEBAR_TREE_HOST_ID);
  const treeTab = root.querySelector('[data-layout-mode="tree"]');
  const listTab = root.querySelector('[data-layout-mode="list"]');
  const foldBtn = root.querySelector('[data-pt-fold="true"]');
  const pop = root.querySelector('.pt-pop');

  // 1. 点击顶栏「列表」页签：停留在面板内，不跳转到宿主原生列表
  assert.equal(controller.getSidebarViewMode(), 'tree');
  assert.equal(controller.getTreeLayoutMode(), 'tree');
  assert.equal(foldBtn.hidden, false);
  h.emit(root, 'click', { target: listTab });
  assert.equal(controller.getSidebarViewMode(), 'tree', '点击列表页签不得跳出到宿主原生列表');
  assert.equal(controller.getTreeLayoutMode(), 'list');
  assert.equal(listTab.getAttribute('aria-selected'), 'true');
  assert.equal(listTab.getAttribute('aria-pressed'), 'true');
  assert.equal(treeTab.getAttribute('aria-selected'), 'false');
  assert.equal(foldBtn.hidden, true, '列表视图隐藏全部折叠按钮');
  assert.ok(root.querySelector('.pt-alt'));
  assert.equal(root.querySelector('details'), null, '列表视图平铺展示，不渲染分区折叠容器');

  // 2. 按日分组与排序：运行中居「今天」首位；默认不隐藏行尾日期，开启合并重复日期后非今日行尾重复日期弱隐
  const dateHeaders = root.querySelectorAll('.pt-date').map((el) => el.textContent);
  assert.equal(dateHeaders[0], '今天');
  assert.ok(dateHeaders.includes('昨天'));
  const orderedIds = root.querySelectorAll('.tree-session').map((el) => el.dataset.session);
  assert.deepEqual(orderedIds, ['s-run', 's-t1', 's-t2', 's-y1', 's-old']);
  assert.equal(root.querySelector('[data-session="s-t1"]').querySelector('.pt-right').classList.contains('pt-repeat'), false);
  assert.equal(root.querySelector('[data-session="s-y1"]').querySelector('.pt-right').classList.contains('pt-repeat'), false);
  assert.equal(root.querySelector('[data-session="s-old"]').querySelector('.pt-right').classList.contains('pt-repeat'), false);

  // 3. 通过「…」开启合并重复日期后弱隐非今日日期；切换按标题排序时隐藏日期眉标并恢复行尾时间显示
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-options-menu"]') });
  assert.equal(pop.querySelector('[data-tree-action="collapse-all"]'), null, '列表模式选项菜单隐藏分区展开/折叠项');
  h.emit(root, 'click', { target: pop.querySelector('[data-pt-op="toggle:merge"]') });
  assert.equal(root.querySelector('[data-session="s-t1"]').querySelector('.pt-right').classList.contains('pt-repeat'), false);
  assert.equal(root.querySelector('[data-session="s-y1"]').querySelector('.pt-right').classList.contains('pt-repeat'), true);
  assert.equal(root.querySelector('[data-session="s-old"]').querySelector('.pt-right').classList.contains('pt-repeat'), true);
  h.emit(root, 'click', { target: pop.querySelector('[data-pt-op="open-sort-submenu"]') });
  h.emit(root, 'click', { target: pop.querySelector('[data-pt-op="sort:title"]') });
  assert.equal(root.querySelectorAll('.pt-date').length, 0);
  assert.equal(root.querySelector('[data-session="s-y1"]').querySelector('.pt-right').classList.contains('pt-repeat'), false);
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-options-menu"]') });
  h.emit(root, 'click', { target: pop.querySelector('[data-pt-op="open-sort-submenu"]') });
  h.emit(root, 'click', { target: pop.querySelector('[data-pt-op="sort:default"]') });
  assert.ok(root.querySelectorAll('.pt-date').length >= 2);

  // 4. 运行中筛选与搜索在列表模式内正常工作
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-running"]') });
  assert.deepEqual(root.querySelectorAll('.tree-session').map((el) => el.dataset.session), ['s-run']);
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-running"]') });
  const searchInput = root.querySelector('[data-tree-search]');
  searchInput.value = '昨日';
  h.emit(root, 'input', { target: searchInput });
  assert.deepEqual(root.querySelectorAll('.tree-session').map((el) => el.dataset.session), ['s-y1']);
  assert.ok(root.querySelector('.pt-resultline'));
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="clear-filter"]') });

  // 5. 「…」首项「只看「分区甲」」在列表模式下点击切回分区聚焦视图，吸顶按钮可退出聚焦
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-options-menu"]') });
  const focusMenuBtn = pop.querySelector('[data-tree-action="toggle-focus-current"]');
  assert.equal(focusMenuBtn.textContent, '只看「分区甲」');
  h.emit(root, 'click', { target: focusMenuBtn });
  assert.equal(controller.getTreeLayoutMode(), 'tree');
  assert.ok(root.querySelector('[data-folder-node="sec-a"]'));
  assert.equal(root.querySelector('[data-folder-node="sec-b"]'), null);
  const exitBtn = root.querySelector('.pt-focus-exit');
  assert.ok(exitBtn);
  h.emit(root, 'click', { target: exitBtn });
  assert.ok(root.querySelector('[data-folder-node="sec-b"]'));

  // 6. 大列表（>50 条）分页步进与定位自动扩容
  h.emit(root, 'click', { target: listTab });
  const manySessions = Array.from({ length: 58 }, (_, idx) => session(`bulk-${idx}`, {
    title: `批量会话 ${idx}`,
    projectKey: 'proj-a',
    folderId: 'sec-a',
    updatedAtMs: clock.today - idx * 60_000,
  }));
  controller.setData({ activeConversationId: 'bulk-55', sessions: manySessions });
  assert.equal(root.querySelectorAll('.tree-session').length, sidebar.DEFAULT_FLAT_LIST_PAGE_SIZE);
  const pagerBtn = root.querySelector('[data-tree-action="folder-show-more"]');
  assert.ok(pagerBtn);
  assert.equal(pagerBtn.dataset.pageStep, String(sidebar.DEFAULT_FLAT_LIST_PAGE_SIZE));
  assert.equal(controller.locateCurrentSession(), true);
  assert.ok(root.querySelector('[data-session="bulk-55"]'), '定位超出首屏分页的会话时自动扩容');

  // 7. 切回「分区」页签恢复分区树与折叠按钮；从「…」菜单显式「切换为原生列表」仍可进入宿主原生视图
  h.emit(root, 'click', { target: treeTab });
  assert.equal(controller.getTreeLayoutMode(), 'tree');
  assert.equal(foldBtn.hidden, false);
  assert.ok(root.querySelector('[data-folder-node="sec-a"]'));
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-options-menu"]') });
  const nativeBtns = pop.querySelectorAll('[data-pt-op="switch-native"]');
  assert.equal(nativeBtns.length, 1);
  h.emit(root, 'click', { target: nativeBtns[0] });
  assert.equal(controller.getSidebarViewMode(), 'native');
});

test('原生列表交互与去重：单一标记、未读与当前短线优先、无时间留空、虚拟行复用与从按日列表返回分区树', (t) => {
  const h = domHarness(t);
  const clock = sessionClock(t);
  const anchor = nativeSidebar(h);
  anchor.innerHTML = '';
  const makeRow = (id, title, { timeText = '', withUnreadDot = false, withKebab = false } = {}) => {
    const row = h.doc.createElement('div');
    row.setAttribute('data-testid', 'conversation-row-sidebar');
    row.setAttribute('data-cascade-id', id);
    row.style = Object.freeze({ cssText: 'color:red;' });
    const link = h.doc.createElement('a');
    link.setAttribute('href', `/c/${id}`);
    const span = h.doc.createElement('span');
    span.setAttribute('data-testid', 'conversation-title');
    span.textContent = title;
    link.appendChild(span);
    row.appendChild(link);
    if (withUnreadDot) {
      const dot = h.doc.createElement('span');
      dot.className = 'w-2 h-2 rounded-full bg-blue-500';
      row.appendChild(dot);
    }
    if (timeText) {
      const time = h.doc.createElement('time');
      time.textContent = timeText;
      row.appendChild(time);
    }
    if (withKebab) {
      const kebab = h.doc.createElement('button');
      kebab.setAttribute('data-testid', 'conversation-kebab');
      row.appendChild(kebab);
    }
    anchor.appendChild(row);
    return row;
  };

  const unreadRow = makeRow('u1', '分区树开发交接与实现', { withUnreadDot: true });
  const readNoTimeRow = makeRow('nt1', 'Untitled Conversation');
  const activeUnreadRow = makeRow('au1', '前端下拉框适配修改', { timeText: '51m', withUnreadDot: true });
  const liveRow = makeRow('r1', 'acx-operation 临时打包与提测', { timeText: '36m', withKebab: true });
  const store = taxonomy({
    folders: [folder('root', null, { projectKey: 'proj-a', name: '版本' }), folder('sub', 'root', { projectKey: 'proj-a', name: '认款优化' })]
  });
  const controller = new sidebar.SidebarSwitcherController({
    sidebarBadgesEnabled: true,
    defaultSidebarViewMode: 'tree',
    themeMode: 'host',
    isDark: false,
    initialData: {
      activeProject: 'proj-a',
      activeConversationId: 'au1',
      projectLabels: { 'proj-a': 'home-repo' },
      taxonomy: store,
      sessions: [
        session('u1', { title: '分区树开发交接与实现', projectKey: 'proj-a', state: 'unread_done', updatedAtMs: undefined }),
        session('nt1', { title: 'Untitled Conversation', projectKey: 'proj-a', state: 'idle', updatedAtMs: undefined }),
        session('au1', { title: '前端下拉框适配修改', projectKey: 'proj-a', state: 'unread_done', updatedAtMs: clock.recent, folderId: 'sub' }),
        session('r1', { title: 'acx-operation 临时打包与提测', projectKey: 'proj-a', state: 'running', updatedAtMs: clock.recent, folderId: 'sub' })
      ]
    }
  });
  h.cleanup.push(() => controller.dispose());
  const root = h.root(sidebar.SIDEBAR_TREE_HOST_ID);

  // 1. 分区树 → 按日列表 → 原生列表 → 原生顶栏点击「分区」：必须回到分区树（而非按日列表）
  h.emit(root, 'click', { target: root.querySelector('[data-layout-mode="list"]') });
  assert.equal(controller.getTreeLayoutMode(), 'list');
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-options-menu"]') });
  h.emit(root, 'click', { target: root.querySelector('.pt-pop').querySelector('[data-pt-op="switch-native"]') });
  assert.equal(controller.getSidebarViewMode(), 'native');
  assert.equal(controller.getTreeLayoutMode(), 'list');
  h.emit(root, 'click', { target: root.querySelector('.tree-toolbar').querySelector('[data-view-mode="tree"]') });
  assert.equal(controller.getSidebarViewMode(), 'tree');
  assert.equal(controller.getTreeLayoutMode(), 'tree', '从按日列表进入原生列表后点「分区」必须回到分区树');
  assert.ok(root.querySelector('[data-folder-node="root"]'));

  // 2. 切回原生列表核验单行唯一标记与时间规则
  controller.setSidebarViewMode('native');
  assert.equal(unreadRow.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`), null, '未读完成不插右侧胶囊');
  assert.equal(unreadRow.querySelector('.rounded-full').getAttribute(sidebar.NATIVE_UNREAD_HIDDEN_ATTR), '1', '宿主重复未读圆点必须隐藏');
  assert.equal(readNoTimeRow.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`), null, '无时间普通行留空且不补假时间');
  assert.equal(readNoTimeRow.querySelector('time'), null);
  // 当前会话与未读重合：active 属性优先（短线优先于圆点）且隐藏宿主未读点
  assert.equal(activeUnreadRow.getAttribute(sidebar.SIDEBAR_ACTIVE_ATTR), '1');
  assert.equal(activeUnreadRow.querySelector('.rounded-full').getAttribute(sidebar.NATIVE_UNREAD_HIDDEN_ATTR), '1');
  assert.equal(activeUnreadRow.querySelector('time').hasAttribute(sidebar.NATIVE_TIME_HIDDEN_ATTR), false);
  const styleText = h.doc.querySelector('[data-agy-prism-sidebar-status-style]').textContent;
  assert.match(styleText, /background-color: #e5eaff !important;/);
  assert.match(styleText, /color: #3547af !important;/);
  assert.match(styleText, /background:#5965d0;/);
  assert.doesNotMatch(styleText, /linear-gradient|radial-gradient|inset 0 0 0 1px/);

  // 3. 实时态替代宿主时间，结束后恢复宿主时间；虚拟行复用彻底清理旧实时尾标
  assert.equal(liveRow.querySelector('time').getAttribute(sidebar.NATIVE_TIME_HIDDEN_ATTR), '1');
  assert.equal(liveRow.querySelector('[data-sidebar-status-text]').textContent, '运行中');
  controller.setData({
    sessions: controller.data.sessions.map((s) => (s.conversationId === 'r1' ? { ...s, state: 'idle' } : s))
  });
  assert.equal(liveRow.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`), null);
  assert.equal(liveRow.querySelector('time').hasAttribute(sidebar.NATIVE_TIME_HIDDEN_ATTR), false);

  // 4. 切回 running 后测试虚拟行复用（DOM 复用为另一个普通会话 nt1）
  controller.setData({
    sessions: controller.data.sessions.map((s) => (s.conversationId === 'r1' ? { ...s, state: 'waiting_approval' } : s))
  });
  assert.equal(liveRow.querySelector('[data-sidebar-status-text]').textContent, '待批准');
  liveRow.querySelector('a').setAttribute('href', '/c/nt1');
  liveRow.setAttribute('data-cascade-id', 'nt1');
  controller.syncSidebarBadges();
  assert.equal(liveRow.querySelector(`[${sidebar.SIDEBAR_BADGE_ATTR}]`), null);
  assert.equal(liveRow.querySelector('time').hasAttribute(sidebar.NATIVE_TIME_HIDDEN_ATTR), false);
  assert.equal(liveRow.getAttribute(sidebar.SIDEBAR_STATE_ATTR), 'idle');

  // 5. 关闭侧栏增强后所有托管属性、隐藏属性和样式表完全还原
  controller.updateOptions({ sidebarBadgesEnabled: false });
  assert.equal(h.doc.querySelector('[data-agy-prism-sidebar-status-style]'), null);
  for (const r of [unreadRow, readNoTimeRow, activeUnreadRow, liveRow]) {
    assert.equal(r.hasAttribute(sidebar.SIDEBAR_MANAGED_ATTR), false);
    assert.equal(r.hasAttribute(sidebar.SIDEBAR_ACTIVE_ATTR), false);
    assert.equal(r.hasAttribute(sidebar.SIDEBAR_STATE_ATTR), false);
    assert.equal(r.querySelector(`[${sidebar.NATIVE_TIME_HIDDEN_ATTR}]`), null);
    assert.equal(r.querySelector(`[${sidebar.NATIVE_UNREAD_HIDDEN_ATTR}]`), null);
    assert.equal(r.style.cssText, 'color:red;');
  }
});

test('原生列表悬停与聚焦提示：480ms 延迟、完整路径与截断全文、宿主 tooltip 让位、即时取消与原生 title 还原', (t) => {
  const h = domHarness(t);
  const clock = sessionClock(t);
  const anchor = nativeSidebar(h);
  const row = anchor.querySelector('[data-testid="conversation-row-sidebar"]');
  const link = row.querySelector('a');
  link.setAttribute('href', '/c/a');
  const titleEl = row.querySelector('[data-testid="conversation-title"]');
  titleEl.textContent = 'ac9-45-1 分支检出与 SQL 基线检查超长截断标题';
  titleEl.setAttribute('title', '宿主原title');
  titleEl.scrollWidth = 320;
  titleEl.clientWidth = 180;
  row.rect = { left: 24, top: 200, right: 400, bottom: 230, width: 376, height: 30 };
  titleEl.rect = { left: 68, top: 205, right: 248, bottom: 225, width: 180, height: 20 };

  const store = taxonomy({
    folders: [folder('root', null, { projectKey: 'p1', name: '版本' }), folder('sub', 'root', { projectKey: 'p1', name: '认款优化' })],
    tags: [{ id: 't1', name: '高优', createdAtMs: 1 }]
  });
  const controller = new sidebar.SidebarSwitcherController({
    sidebarBadgesEnabled: true,
    defaultSidebarViewMode: 'native',
    initialData: {
      activeProject: 'p1',
      taxonomy: store,
      sessions: [
        session('a', { title: 'ac9-45-1 分支检出与 SQL 基线检查超长截断标题', projectKey: 'p1', folderId: 'sub', tags: ['t1'], state: 'idle', updatedAtMs: clock.now - 36 * 60_000 })
      ]
    }
  });
  h.cleanup.push(() => controller.dispose());
  const tipHost = () => h.root(sidebar.NATIVE_ROW_TOOLTIP_HOST_ID);

  // 1. 479ms 内快速划过不显示，离开立即清零计时器并还原宿主 title
  h.emit(h.doc, 'pointerover', { target: titleEl, pointerType: 'mouse' });
  assert.equal(titleEl.hasAttribute('title'), false, '悬停期间临时抑止浏览器原生 title 防双浮层');
  h.tick(479);
  assert.equal(tipHost(), undefined);
  h.emit(h.doc, 'pointerout', { target: titleEl, relatedTarget: h.doc.body });
  assert.equal(h.timers.size, 0);
  assert.equal(titleEl.getAttribute('title'), '宿主原title');

  // 2. 满 480ms 展开紧凑提示：含截断全文、完整路径、状态、实时相对时间、时间分组与标签，并绑定无障碍 aria-describedby
  h.emit(h.doc, 'pointerover', { target: titleEl, pointerType: 'mouse' });
  h.tick(480);
  let tip = tipHost().querySelector('.native-row-tip');
  assert.ok(tip);
  assert.equal(tip.querySelector('strong').textContent, 'ac9-45-1 分支检出与 SQL 基线检查超长截断标题');
  assert.equal(tip.querySelector('.path').textContent, '版本 / 认款优化');
  assert.equal(tip.querySelector('[data-tip-state]').textContent, '已读');
  assert.equal(tip.querySelector('[data-tip-time]').textContent, '36m');
  assert.equal(tip.querySelector('[data-tip-bucket]').textContent, '近期');
  assert.equal(tip.querySelector('.tip-tag').textContent, '高优');
  assert.equal(link.getAttribute('aria-describedby'), 'agy-prism-l2-native-row-tip-sr');
  assert.ok(h.doc.querySelector('#agy-prism-l2-native-row-tip-sr'));

  // 3. Esc、滚动、右键菜单、切换视图均立即取消提示并还原无障碍与原生 title
  h.emit(h.doc, 'keydown', { key: 'Escape', target: h.doc.body, path: [h.doc.body] });
  assert.equal(tipHost(), undefined);
  assert.equal(link.hasAttribute('aria-describedby'), false);
  assert.equal(h.doc.querySelector('#agy-prism-l2-native-row-tip-sr'), null);
  assert.equal(titleEl.getAttribute('title'), '宿主原title');

  // 4. 键盘聚焦触发提示，滚动立即取消
  h.emit(h.doc, 'keydown', { key: 'Tab', target: h.doc.body, path: [h.doc.body] });
  h.emit(h.doc, 'focusin', { target: link });
  h.tick(480);
  assert.ok(tipHost());
  h.emit(h.doc, 'scroll', { target: anchor });
  assert.equal(tipHost(), undefined);

  // 5. 右键菜单打开立即取消提示
  h.emit(h.doc, 'pointerover', { target: titleEl, pointerType: 'mouse' });
  h.tick(480);
  assert.ok(tipHost());
  h.emit(h.doc, 'contextmenu', { target: titleEl });
  assert.equal(tipHost(), undefined);

  // 6. 存在可见宿主原生 [role="tooltip"] 时自动让位，避免双浮层
  const hostTooltip = h.doc.createElement('div');
  hostTooltip.setAttribute('role', 'tooltip');
  hostTooltip.textContent = '宿主自带提示';
  h.doc.body.appendChild(hostTooltip);
  h.emit(h.doc, 'pointerover', { target: titleEl, pointerType: 'mouse' });
  h.tick(480);
  assert.equal(tipHost(), undefined, '宿主已有可见 tooltip 时应自动让位');
  hostTooltip.remove();

  // 7. 切到分区树视图时立即隐藏且不再响应原生行悬停
  h.emit(h.doc, 'pointerover', { target: titleEl, pointerType: 'mouse' });
  h.tick(480);
  assert.ok(tipHost());
  controller.setSidebarViewMode('tree');
  assert.equal(tipHost(), undefined);
  h.emit(h.doc, 'pointerover', { target: titleEl, pointerType: 'mouse' });
  h.tick(480);
  assert.equal(tipHost(), undefined);

  controller.dispose();
  assert.equal(titleEl.getAttribute('title'), '宿主原title');
  assert.equal(h.timers.size, 0);
  assert.equal(h.listenerCount(), 0);
});

test('图标选择器布局防重叠、Top Layer 托管与 496 精选 Emoji 扩展库', async (t) => {
  const h = domHarness(t);
  const renamed = [];
  const { controller, root } = treeFixture(h, {
    onRenameFolder: (payload) => { renamed.push(payload); return true; },
  });

  // 1. 扩充后的 Emoji 词库具备 10 个分类、400+ 去重表情、每组 8 列整行对齐且关键词齐全
  assert.equal(sidebar.CURATED_EMOJI_GROUPS.length, 10);
  const allEmojis = sidebar.CURATED_EMOJI_GROUPS.flatMap((g) => g.items);
  assert.ok(allEmojis.length >= 400, `期望至少 400 个精选 Emoji，实际为 ${allEmojis.length}`);
  const seen = new Set();
  for (const g of sidebar.CURATED_EMOJI_GROUPS) {
    assert.ok(g.icon, `分类 ${g.id} 应具备导航图标`);
    assert.equal(g.items.length % 8, 0, `分类 ${g.id} 数量应为 8 的倍数避免尾行参差`);
    for (const item of g.items) {
      assert.equal(seen.has(item.emoji), false, `发现重复 Emoji: ${item.emoji}`);
      seen.add(item.emoji);
      assert.ok(item.keywords.trim().length > 0, `Emoji ${item.emoji} 缺少检索关键词`);
    }
  }

  // 2. 样式防重叠：预设矢量图标 2 列网格 + inline-flex 单行不换行 + Top Layer 重置
  const styleText = root.querySelector('style').textContent;
  assert.match(styleText, /\.icon-picker-pop\{[^}]*inset:auto;margin:0;/);
  assert.match(styleText, /\.ip-vector-grid\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\);/);
  assert.match(styleText, /\.ip-vector-btn\{display:inline-flex;align-items:center;[^}]*min-width:0;[^}]*white-space:nowrap;/);

  // 3. 打开分区图标选择器：展示 10 分类快捷导航栏 + 2 列预设矢量图标，支持分类跳转与搜索自动隐藏分类条
  h.emit(root, 'click', { target: root.querySelector('[data-folder-node="sub"]').querySelector('[data-icon-picker-kind="folder"]') });
  const pop = root.querySelector('.icon-picker-pop');
  assert.ok(pop);
  const catBtns = pop.querySelectorAll('[data-ip-cat]');
  assert.equal(catBtns.length, sidebar.CURATED_EMOJI_GROUPS.length);
  assert.equal(catBtns[0].getAttribute('aria-pressed'), 'true');
  assert.equal(pop.querySelectorAll('.ip-vector-btn').length, sidebar.BUILTIN_FOLDER_SVG_ICONS.length);
  assert.ok(pop.querySelector('.ip-vector-btn')?.querySelector('.ip-vector-label'));

  const scrollBox = pop.querySelector('.ip-scroll');
  const natureGroup = scrollBox.querySelector('[data-ip-group="nature"]');
  assert.ok(natureGroup);
  natureGroup.offsetTop = 640;
  h.emit(root, 'click', { target: pop.querySelector('[data-ip-cat="nature"]') });
  assert.equal(pop.querySelector('[data-ip-cat="nature"]').getAttribute('aria-pressed'), 'true');
  assert.equal(pop.querySelector('[data-ip-cat="common"]').getAttribute('aria-pressed'), 'false');
  assert.equal(scrollBox.scrollTop, 638);

  // 4. 搜索时自动隐藏分类条，并支持直接粘贴词库外任意 Emoji（含 ZWJ/国旗）一键应用
  assert.equal(sidebar.extractCustomEmojiCandidate('🫧'), '🫧');
  assert.equal(sidebar.extractCustomEmojiCandidate('🧑‍🚀'), '🧑‍🚀');
  assert.equal(sidebar.extractCustomEmojiCandidate('🇨🇳'), '🇨🇳');
  assert.equal(sidebar.extractCustomEmojiCandidate('bug'), '');
  assert.equal(sidebar.extractCustomEmojiCandidate('hello 😀'), '');

  const searchInput = pop.querySelector('[data-icon-picker-search]');
  searchInput.value = '🫧';
  h.emit(root, 'input', { target: searchInput });
  assert.equal(pop.querySelector('.ip-cat-bar').hidden, true);
  const customBtn = pop.querySelector('.ip-custom-btn[data-ip-emoji="🫧"]');
  assert.ok(customBtn, '粘贴词库外 Emoji 应展示快捷直接使用按钮');
  h.emit(root, 'click', { target: customBtn });
  await flush();
  assert.deepEqual(renamed.at(-1), { folderId: 'sub', name: '即可', projectKey: 'home-repo', icon: '🫧' });

  // 5. 最近使用持久化：重新打开后「最近使用」分组展示 🫧，且模拟原生 Popover API 时正常调用 showPopover/hidePopover
  let showCalls = 0;
  let hideCalls = 0;
  const origCreate = h.doc.createElement.bind(h.doc);
  h.doc.createElement = (tag) => {
    const el = origCreate(tag);
    if (tag === 'div') {
      el.showPopover = () => { showCalls += 1; el._popoverOpen = true; };
      el.hidePopover = () => { hideCalls += 1; el._popoverOpen = false; };
      const origMatches = el.matches.bind(el);
      el.matches = (sel) => (sel === ':popover-open' ? Boolean(el._popoverOpen) : origMatches(sel));
    }
    return el;
  };
  h.emit(root, 'click', { target: root.querySelector('[data-folder-node="sub"]').querySelector('[data-icon-picker-kind="folder"]') });
  const pop2 = root.querySelector('.icon-picker-pop');
  assert.equal(showCalls, 1);
  assert.equal(pop2.getAttribute('popover'), 'manual');
  const recentGroup = pop2.querySelector('[data-ip-group="recent"]');
  assert.ok(recentGroup?.querySelector('[data-ip-emoji="🫧"]'), '应展示最近使用的 🫧');

  // 搜索框回车应用自定义 Emoji 并触发 hidePopover 关闭
  const search2 = pop2.querySelector('[data-icon-picker-search]');
  search2.value = '🧑‍🚀';
  h.emit(root, 'input', { target: search2 });
  treeKey(h, root, 'Enter', search2);
  await flush();
  assert.equal(hideCalls, 1);
  assert.deepEqual(renamed.at(-1), { folderId: 'sub', name: '即可', projectKey: 'home-repo', icon: '🧑‍🚀' });

  controller.dispose();
  assert.equal(h.listenerCount(), 0);
});

test('侧栏 999+ 计数格式化与分区专属提示词标识/多行编辑弹窗实机 DOM 交互', async (t) => {
  const h = domHarness(t);
  const savedPrompts = [];
  const generatedCalls = [];
  let shouldFailSave = false;

  const { controller, root } = treeFixture(h, {
    onSetFolderPrompt: async (payload) => {
      savedPrompts.push(payload);
      return !shouldFailSave;
    },
    onGenerateFolderPrompt: async (payload) => {
      generatedCalls.push(payload);
      return {
        ok: true,
        mode: 'flash',
        prompt: 'AI 提炼草稿：本分区聚焦核心模块迭代与回归测试。',
        sampledCount: 4,
        totalMatchingCount: 4
      };
    }
  });

  const sessions = [
    ...Array.from({ length: 1002 }, (_, i) =>
      session(`h-f-${i}`, { workspace: 'home-repo', projectKey: 'home-repo', folderId: 'parent', updatedAtMs: 10000 - i })
    ),
    ...Array.from({ length: 3 }, (_, i) =>
      session(`h-u-${i}`, { workspace: 'home-repo', projectKey: 'home-repo', updatedAtMs: 500 - i })
    ),
    ...Array.from({ length: 25 }, (_, i) =>
      session(`m-${i}`, { workspace: 'misc', projectKey: 'misc', updatedAtMs: 400 - i })
    )
  ];
  const store = taxonomy({
    folders: [
      folder('parent', null, { projectKey: 'home-repo', name: '个人插件', customPrompt: '父分区规则：保持简洁' }),
      folder('child', 'parent', { projectKey: 'home-repo', name: 'agy-prism-suite插件' })
    ]
  });

  controller.setData({
    sessions,
    taxonomy: store,
    activeProject: 'home-repo',
    projectLabels: { 'home-repo': 'home-repo', misc: '杂项' }
  });
  assert.ok(root);

  // 1. 顶栏项目计数、分区计数与未分组计数：>999 显示 999+，<=999 正常显示
  const headerCount = root.querySelector('.pt-project')?.querySelector('.pt-count');
  assert.equal(headerCount?.textContent, '999+');
  assert.match(headerCount?.title ?? '', /1005/);
  const parentNode = root.querySelector('[data-folder-node="parent"]');
  const parentSummary = parentNode?.querySelector('summary');
  assert.equal(parentSummary?.querySelector('.count')?.textContent, '999+');
  const ungroupedSummary = root.querySelector('[data-ungrouped="home-repo"]')?.querySelector('summary');
  assert.equal(ungroupedSummary?.querySelector('.count')?.textContent, '3');

  // 2. 项目下拉菜单：全部项目与 home-repo 均为 999+，杂项为 25
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-project-menu"]') });
  const pop = root.querySelector('.pt-pop');
  assert.equal(pop.querySelector('[data-pt-op="scope:all"]')?.querySelector('.pt-pop-num')?.textContent, '999+');
  assert.equal(pop.querySelector('[data-pt-op="scope:home-repo"]')?.querySelector('.pt-pop-num')?.textContent, '999+');
  assert.equal(pop.querySelector('[data-pt-op="scope:misc"]')?.querySelector('.pt-pop-num')?.textContent, '25');

  // 3. 有提示词的父分区展示微标，无提示词的子分区不展示微标
  assert.ok(parentSummary?.querySelector('.folder-prompt-badge'));
  assert.equal(root.querySelector('[data-folder-node="child"]')?.querySelector('summary')?.querySelector('.folder-prompt-badge'), null);

  // 4. 打开子分区提示词弹窗：展示父分区继承预览，保存失败时保留输入并显示内联错误，重试成功后关闭并立即亮起微标
  const findModalHost = () => h.doc.body.children.find((el) => el.id === sidebar.FOLDER_PROMPT_HOST_ID) ?? null;
  controller.openFolderPromptModal('child');
  const modalHost = findModalHost();
  assert.ok(modalHost, '应挂载分区提示词编辑弹窗');
  const modalRoot = modalHost.shadowRoot;
  assert.match(modalRoot.querySelector('.fp-inherited')?.textContent ?? '', /父分区规则：保持简洁/);
  const textarea = modalRoot.querySelector('[data-folder-prompt-input]');
  assert.equal((textarea.getAttribute('placeholder') ?? '').includes('agy-prism-suite'), false, '占位文案应为通用提示');
  textarea.value = '手工初稿内容';
  h.emit(modalRoot, 'input', { target: textarea });

  // 4.1 一键 AI 提炼：填充草稿、展示状态条与还原按钮，可一键还原原内容
  const aiBtn = modalRoot.querySelector('[data-fp-action="generate"]');
  assert.ok(aiBtn, '应展示一键 AI 提炼按钮');
  h.emit(modalRoot, 'click', { target: aiBtn });
  await flush();
  assert.equal(generatedCalls.length, 1);
  assert.equal(generatedCalls[0].folderId, 'child');
  assert.equal(textarea.value, 'AI 提炼草稿：本分区聚焦核心模块迭代与回归测试。');
  assert.equal(modalRoot.querySelector('[data-fp-notice]')?.hidden, false);
  const undoBtn = modalRoot.querySelector('[data-fp-action="restore-draft"]');
  assert.equal(undoBtn?.hidden, false, '覆盖已有内容时应提供还原按钮');
  h.emit(modalRoot, 'click', { target: undoBtn });
  assert.equal(textarea.value, '手工初稿内容', '点击还原应恢复覆盖前的原文');

  textarea.value = '专门开发 agy-prism-suite 插件';
  h.emit(modalRoot, 'input', { target: textarea });
  assert.equal(modalRoot.querySelector('[data-fp-counter]')?.textContent, `${textarea.value.length} / 4000`);

  shouldFailSave = true;
  h.emit(modalRoot, 'click', { target: modalRoot.querySelector('[data-fp-action="save"]') });
  await flush();
  assert.equal(modalRoot.querySelector('[data-fp-error]')?.hidden, false, '保存失败应在弹窗内显示报错');
  assert.equal(textarea.value, '专门开发 agy-prism-suite 插件', '保存失败必须保留用户输入');

  shouldFailSave = false;
  h.emit(modalRoot, 'click', { target: modalRoot.querySelector('[data-fp-action="save"]') });
  await flush();
  assert.equal(findModalHost(), null, '保存成功后应自动关闭弹窗');
  assert.deepEqual(savedPrompts.at(-1), {
    folderId: 'child',
    projectKey: 'home-repo',
    customPrompt: '专门开发 agy-prism-suite 插件'
  });
  assert.ok(root.querySelector('[data-folder-node="child"]')?.querySelector('summary')?.querySelector('.folder-prompt-badge'), '保存后子分区应立即出现提示词微标');

  controller.dispose();
  assert.equal(h.listenerCount(), 0);
});

test('分区折叠态固定与持久化：重注/换端口恢复、筛选聚焦交叉防丢、退出筛选/编辑/恢复视图不擅自展开', async (t) => {
  const h = domHarness(t);
  const persistedBatches = [];
  const { controller, root, data } = treeFixture(h, {
    onRenameFolder: () => true,
    onSetFoldersCollapsed: (batch) => { persistedBatches.push(batch); return true; }
  });
  controller.setProjectScope('all');

  // 1. 手动折叠 root、sub、未分组与当前项目，并展开非活跃项目 other；立即写入 localStorage 并经防抖同步给后端
  h.emit(root, 'click', { target: root.querySelector('[data-folder-node="sub"]').querySelector('summary') });
  h.emit(root, 'click', { target: root.querySelector('[data-folder-node="root"]').querySelector('summary') });
  h.emit(root, 'click', { target: root.querySelector('[data-ungrouped="uuid-home"]').querySelector('summary') });
  h.emit(root, 'click', { target: root.querySelector('[data-project-group="uuid-home"]').querySelector('summary') });
  h.emit(root, 'click', { target: root.querySelector('[data-project-group="other"]').querySelector('summary') });
  assert.equal(root.querySelector('[data-folder-node="sub"]').open, false);
  assert.equal(root.querySelector('[data-folder-node="root"]').open, false);
  assert.equal(root.querySelector('[data-ungrouped="uuid-home"]').open, false);
  assert.equal(root.querySelector('[data-project-group="uuid-home"]').open, false);
  assert.equal(root.querySelector('[data-project-group="other"]').open, true);
  const savedRaw = h.storage.get(sidebar.SIDEBAR_FOLD_STATE_STORAGE_KEY);
  assert.ok(savedRaw, '手动折叠应立即同步写入 localStorage');
  const saved = JSON.parse(savedRaw);
  assert.ok(saved.closedFolders.includes('root') && saved.closedFolders.includes('sub'));
  assert.ok(saved.ungroupedClosed.includes('uuid-home'));
  assert.equal(saved.projectOpen['uuid-home'], false);
  assert.equal(saved.projectOpen.other, true);
  h.tick(60);
  assert.deepEqual(persistedBatches.at(-1), { sub: true, root: true }, '连续折叠应合并批量落盘');

  // 2. 筛选期间（临时全展开）进入「只看此分区」再退出：不得丢失筛选前的折叠态
  controller.setData({
    sessions: data.sessions.map((s) => (s.conversationId === 'a' ? { ...s, state: 'running' } : s))
  });
  controller.setProjectScope('uuid-home');
  const runningBtn = root.querySelector('[data-tree-action="toggle-running"]');
  h.emit(root, 'click', { target: runningBtn });
  assert.equal(root.querySelector('[data-folder-node="root"]').open, true, '筛选期临时展开命中分区');
  assert.equal(root.querySelector('[data-folder-node="sub"]').open, true);
  // 筛选临时展开绝不能污染 localStorage
  const duringFilterSaved = JSON.parse(h.storage.get(sidebar.SIDEBAR_FOLD_STATE_STORAGE_KEY));
  assert.ok(duringFilterSaved.closedFolders.includes('root') && duringFilterSaved.closedFolders.includes('sub'));
  const focusBtn = root.querySelector('[data-folder-node="root"]').querySelector('[data-tree-action="focus-folder"]');
  h.emit(root, 'click', { target: focusBtn });
  assert.equal(root.querySelector('[data-folder-node="root"]').dataset.focused, 'true');
  assert.equal(root.querySelector('[data-folder-node="root"]').open, true);
  h.emit(root, 'click', { target: root.querySelector('.pt-focus-exit') });
  assert.equal(root.querySelector('[data-folder-node="root"]').open, false, '筛选转聚焦再退出后原折叠分区必须保持折叠');
  assert.equal(root.querySelector('[data-folder-node="sub"]').open, false, '筛选转聚焦再退出后子分区也必须保持折叠');

  // 3. 筛选期间切换活跃会话后退出筛选：不得自动展开该会话所在分区
  h.emit(root, 'click', { target: runningBtn });
  controller.setData({ activeConversationId: 'a' });
  h.emit(root, 'click', { target: runningBtn });
  assert.equal(root.querySelector('[data-folder-node="root"]').open, false, '退出筛选不应因活跃会话变化而擅自展开');
  assert.equal(root.querySelector('[data-folder-node="sub"]').open, false);

  // 4. 在折叠分区上打开内联重命名编辑器并按 Esc 取消：原分区必须回到折叠态
  const batchCountBeforeEdit = persistedBatches.length;
  controller.openRenameFolderEditor('root');
  assert.ok(root.querySelector('.tree-editor'));
  assert.equal(root.querySelector('[data-folder-node="root"]').open, true, '编辑期间临时展示表单');
  treeKey(h, root, 'Escape', root.querySelector('.tree-editor').querySelector('input'));
  assert.equal(root.querySelector('.tree-editor'), null);
  assert.equal(root.querySelector('[data-folder-node="root"]').open, false, '取消编辑后必须恢复折叠态');
  h.tick(60);
  assert.equal(persistedBatches.length, batchCountBeforeEdit, '临时打开内联表单不应写盘修改折叠态');

  // 5. 「恢复初始视图」仅重置密度/筛选，不清空用户手动折叠状态
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-options-menu"]') });
  h.emit(root, 'click', { target: root.querySelector('.pt-pop').querySelector('[data-pt-op="reset-view"]') });
  assert.equal(root.querySelector('[data-folder-node="root"]').open, false, '恢复初始视图不得展开已折叠分区');
  assert.equal(root.querySelector('[data-folder-node="sub"]').open, false);

  // 6. 模拟 Sidecar 热重启 / 重注（同源 localStorage 保留，但后端快照里 collapsed 仍为 false）：重启后立即恢复全部折叠态
  controller.dispose();
  assert.equal(h.timers.size, 0);
  const reloaded = new sidebar.SidebarSwitcherController({
    sidebarBadgesEnabled: false,
    defaultSidebarViewMode: 'tree',
    initialData: structuredClone(data)
  });
  h.cleanup.push(() => reloaded.dispose());
  reloaded.setProjectScope('all');
  const reloadedRoot = h.root(sidebar.SIDEBAR_TREE_HOST_ID);
  assert.equal(reloadedRoot.querySelector('[data-folder-node="root"]').open, false, '重注后 root 必须保持折叠');
  assert.equal(reloadedRoot.querySelector('[data-folder-node="sub"]').open, false, '重注后 sub 必须保持折叠');
  assert.equal(reloadedRoot.querySelector('[data-ungrouped="uuid-home"]').open, false, '重注后未分组必须保持折叠');
  assert.equal(reloadedRoot.querySelector('[data-project-group="uuid-home"]').open, false, '重注后已折叠项目组必须保持折叠');
  assert.equal(reloadedRoot.querySelector('[data-project-group="other"]').open, true, '重注后已展开项目组必须保持展开');
  reloaded.dispose();

  // 7. 模拟 Antigravity 换新 Hub 端口（localStorage 完全为空），仅依靠磁盘 session-taxonomy.json 的 folder.collapsed 恢复
  h.storage.clear();
  const diskData = structuredClone(data);
  diskData.taxonomy.folders = diskData.taxonomy.folders.map((f) => (
    f.id === 'root' || f.id === 'sub' ? { ...f, collapsed: true } : { ...f, collapsed: false }
  ));
  const freshOrigin = new sidebar.SidebarSwitcherController({
    sidebarBadgesEnabled: false,
    defaultSidebarViewMode: 'tree',
    initialData: diskData
  });
  h.cleanup.push(() => freshOrigin.dispose());
  const freshRoot = h.root(sidebar.SIDEBAR_TREE_HOST_ID);
  assert.equal(freshRoot.querySelector('[data-folder-node="root"]').open, false, '跨端口新源必须从 folder.collapsed 恢复折叠');
  assert.equal(freshRoot.querySelector('[data-folder-node="sub"]').open, false);
  assert.equal(freshRoot.querySelector('[data-folder-node="empty"]').open, true);

  // 8. 一键全部折叠/展开应立即批量持久化，dispose 前未发出的防抖改动也会立即 flush
  const batchSyncs = [];
  freshOrigin.updateOptions({ onSetFoldersCollapsed: (batch) => { batchSyncs.push(batch); } });
  freshOrigin.setAllTreeNodesOpen(false);
  assert.equal(batchSyncs.length, 1);
  assert.equal(batchSyncs[0].empty, true);
  assert.equal(batchSyncs[0].root, true);
  freshOrigin.setAllTreeNodesOpen(true);
  assert.equal(batchSyncs.length, 2);
  assert.equal(batchSyncs[1].empty, false);
  assert.equal(batchSyncs[1].root, false);
  // 单点折叠后不等 50ms 防抖直接 dispose -> 应立即 flush
  h.emit(freshRoot, 'click', { target: freshRoot.querySelector('[data-folder-node="empty"]').querySelector('summary') });
  assert.equal(batchSyncs.length, 2);
  freshOrigin.dispose();
  assert.equal(batchSyncs.length, 3, 'dispose 前应 flush 挂起的折叠同步');
  assert.deepEqual(batchSyncs[2], { empty: true });
  assert.equal(h.timers.size, 0);
  assert.equal(h.listenerCount(), 0);
});

test('侧栏回归：批量移动别名分区与刷新、Windows 路径退出聚焦、图标选择器切换与缓存、矢量图标选色保留及混合变更重算', async (t) => {
  const h = domHarness(t);
  const dropActions = [];
  let refreshCount = 0;
  const renamedFolders = [];
  const winKey = 'C:\\Users\\dev\\repo[1]"a"';
  const legacyProjectKey = '/Users/dev/home-repo';
  const canonicalProjectKey = 'uuid-home';

  const sidebarWrap = h.doc.createElement('aside');
  const siblingNode = h.doc.createElement('div');
  siblingNode.className = 'native-plugins-section';
  const anchorNode = nativeSidebar(h);
  sidebarWrap.appendChild(siblingNode);
  sidebarWrap.appendChild(anchorNode);
  h.doc.body.appendChild(sidebarWrap);

  const initialData = {
    activeProject: canonicalProjectKey,
    activeConversationId: 's1',
    projectAliases: { [legacyProjectKey]: canonicalProjectKey },
    projectLabels: { [canonicalProjectKey]: 'Home Repo', [winKey]: 'Win Repo' },
    sessions: [
      session('s1', { workspace: canonicalProjectKey, projectKey: canonicalProjectKey, folderId: 'f-svg', updatedAtMs: 200 }),
      session('s2', { workspace: canonicalProjectKey, projectKey: canonicalProjectKey, updatedAtMs: 180 }),
      session('w1', { workspace: winKey, projectKey: winKey, updatedAtMs: 150 })
    ],
    taxonomy: taxonomy({
      folders: [
        folder('f-legacy', null, { projectKey: legacyProjectKey, name: '旧路径分区', sortOrder: 0, icon: '🔥' }),
        folder('f-svg', null, { projectKey: canonicalProjectKey, name: '矢量分区', sortOrder: 1, icon: 'svg:rocket', color: '#007aff' })
      ],
      sessions: {
        s1: { conversationId: 's1', folderId: 'f-svg', tags: [], sortOrder: 0, updatedAtMs: 200 }
      }
    })
  };

  const controller = new sidebar.SidebarSwitcherController({
    sidebarBadgesEnabled: false,
    defaultSidebarViewMode: 'tree',
    initialData,
    onDropAction: async (action) => { dropActions.push(action); },
    onRequestRefresh: async () => { refreshCount += 1; },
    onRenameFolder: (payload) => { renamedFolders.push(payload); return true; }
  });
  h.cleanup.push(() => controller.dispose());
  controller.setProjectScope('all');
  const root = h.root(sidebar.SIDEBAR_TREE_HOST_ID);

  // 1. 批量移动到旧路径别名分区：必须传 targetFolder.projectKey 并在完成后调用 onRequestRefresh
  h.emit(root, 'click', { target: root.querySelector('[data-session="s1"]'), metaKey: true });
  h.emit(root, 'click', { target: root.querySelector('[data-session="s2"]'), metaKey: true });
  const batchSelect = root.querySelector('[data-tree-batch-folder]');
  assert.ok(batchSelect, '选中多条会话后应显示批量移动下拉');
  batchSelect.value = 'f-legacy';
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="batch-move-folder"]') });
  await flush();
  assert.equal(dropActions.length, 1);
  assert.deepEqual(dropActions[0], {
    type: 'move_sessions',
    conversationIds: ['s1', 's2'],
    folderId: 'f-legacy',
    projectKey: legacyProjectKey
  });
  assert.equal(refreshCount, 1, '批量移动完成后应触发 onRequestRefresh');

  // 2. Windows 路径含反斜杠/引号/方括号的未分组：聚焦后退出不得抛 CSS 选择器 SyntaxError
  const winUngrouped = [...root.querySelectorAll('[data-ungrouped]')].find((el) => el.dataset.ungrouped === winKey);
  assert.ok(winUngrouped, '应渲染含特殊字符的 Windows 项目未分组');
  const focusWinBtn = winUngrouped.querySelector('[data-tree-action="focus-folder"]');
  assert.ok(focusWinBtn);
  h.emit(root, 'click', { target: focusWinBtn });
  assert.ok(root.querySelector('.pt-focus-exit'));
  assert.doesNotThrow(() => {
    h.emit(root, 'click', { target: root.querySelector('.pt-focus-exit') });
  });
  assert.equal(root.querySelector('.pt-focus-exit'), null);

  // 3. 图标选择器：直接从分区 A 切到分区 B 时重置搜索与页签、关闭顶栏菜单；轮询 setData 内容不变时不重建 .ip-scroll DOM
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-options-menu"]') });
  assert.equal(root.querySelector('.pt-pop')?.hidden, false, '顶栏菜单应打开');
  const fLegacyIconBtn = root.querySelector('[data-folder-node="f-legacy"]').querySelector('[data-icon-picker-kind="folder"]');
  const fSvgIconBtn = root.querySelector('[data-folder-node="f-svg"]').querySelector('[data-icon-picker-kind="folder"]');
  h.emit(root, 'click', { target: fLegacyIconBtn });
  assert.equal(root.querySelector('.pt-pop')?.hidden, true, '打开图标选择器应关闭顶栏菜单');
  let pop = root.querySelector('.icon-picker-pop');
  assert.ok(pop);
  const searchEl = pop.querySelector('[data-icon-picker-search]');
  searchEl.value = '猫';
  h.emit(root, 'input', { target: searchEl });
  const scrollEl = pop.querySelector('.ip-scroll');
  const markerChild = scrollEl.childNodes[0];
  assert.ok(markerChild);
  // 模拟 15s 轮询推送无关状态变化：.ip-scroll 内容签名未变时不应重建内部 DOM 节点
  controller.setData({ activeConversationId: 's1' });
  assert.equal(pop.querySelector('.ip-scroll').childNodes[0], markerChild, '相同列表 HTML 不应重建 .ip-scroll 子节点');

  // 直接点分区 B 图标按钮：应重置查询并切到新目标
  h.emit(root, 'click', { target: fSvgIconBtn });
  pop = root.querySelector('.icon-picker-pop');
  assert.equal(pop.querySelector('[data-icon-picker-search]')?.value, '', '切换目标应清空上个目标的搜索词');

  // 4. 选色时：svg:* 预设矢量图标应保留，普通 Emoji 图标应清除
  h.emit(root, 'click', { target: pop.querySelector('[data-ip-tab="color"]') });
  const colorChip = pop.querySelector('[data-ip-color]');
  assert.ok(colorChip);
  const pickedColor = colorChip.dataset.ipColor;
  h.emit(root, 'click', { target: colorChip });
  await flush();
  const svgColorRename = renamedFolders.at(-1);
  assert.equal(svgColorRename.folderId, 'f-svg');
  assert.equal(svgColorRename.color, pickedColor);
  assert.equal(svgColorRename.icon, undefined, '选择颜色时不应覆盖清除 svg:* 预设矢量图标');

  h.emit(root, 'click', { target: fLegacyIconBtn });
  pop = root.querySelector('.icon-picker-pop');
  h.emit(root, 'click', { target: pop.querySelector('[data-ip-tab="color"]') });
  h.emit(root, 'click', { target: pop.querySelector(`[data-ip-color="${pickedColor}"]`) });
  await flush();
  const emojiColorRename = renamedFolders.at(-1);
  assert.equal(emojiColorRename.folderId, 'f-legacy');
  assert.equal(emojiColorRename.color, pickedColor);
  assert.equal(emojiColorRename.icon, '', '选择颜色时应清除普通自定义 Emoji');

  // 5. MutationObserver 混合批次：先 childList 后兄弟节点 class 变更，不得因短路漏掉 siblingTransitionRecheck
  controller.setSidebarViewMode('tree');
  const activeObserver = h.observers.find((obs) => obs.active && obs.target === sidebarWrap);
  assert.ok(activeObserver, '应挂载在侧栏父容器上的 MutationObserver');
  const timersBefore = h.timers.size;
  const dummyChild = h.doc.createElement('div');
  anchorNode.appendChild(dummyChild);
  activeObserver.callback([
    { type: 'childList', target: anchorNode },
    { type: 'attributes', attributeName: 'class', target: siblingNode }
  ]);
  assert.equal(h.timers.size, timersBefore + 1, '混合变更批次中兄弟节点 class 变更应调度 220ms 过渡复检计时器');
  await flush();
  anchorNode.rect = { ...anchorNode.rect, top: 155 };
  h.tick(230);
  assert.equal(root.host.style.top, '155px', '过渡复检计时器触发后应重新同步侧栏几何 top 偏移');

  controller.dispose();
  assert.equal(h.timers.size, 0);
  assert.equal(h.listenerCount(), 0);
});

test('合并重复日期默认取消勾选：旧缓存未显式勾选时不沿用 true，手动勾选后持久生效', (t) => {
  const h = domHarness(t);
  nativeSidebar(h);
  const clock = sessionClock(t);
  const data = {
    activeProject: 'proj-a',
    activeConversationId: 'w1',
    projectLabels: { 'proj-a': 'alpha-space' },
    taxonomy: taxonomy({ folders: [folder('sec-1', null, { projectKey: 'proj-a', name: '分区一', sortOrder: 0 })] }),
    sessions: [
      session('w1', { title: '今日对话', projectKey: 'proj-a', folderId: 'sec-1', updatedAtMs: clock.recent }),
      session('w2', { title: '昨日甲', projectKey: 'proj-a', folderId: 'sec-1', updatedAtMs: clock.week }),
      session('w3', { title: '昨日乙', projectKey: 'proj-a', folderId: 'sec-1', updatedAtMs: clock.week - 60_000 })
    ]
  };

  // 1. 历史版本未显式切换、仅随其他偏好保存的 mergeRepeatDates: true，升级后保持默认关闭
  h.win.localStorage.setItem(sidebar.SIDEBAR_PREFS_STORAGE_KEY, JSON.stringify({
    layoutMode: 'tree',
    sortMode: 'default',
    showTime: true,
    mergeRepeatDates: true,
    showEmptyFolders: true,
    density: 'tight'
  }));
  const first = new sidebar.SidebarSwitcherController({ sidebarBadgesEnabled: false, defaultSidebarViewMode: 'tree', initialData: data });
  const firstRoot = h.root(sidebar.SIDEBAR_TREE_HOST_ID);
  assert.equal(firstRoot.querySelector('.sidebar-tree').dataset.density, 'tight', '其他已保存偏好应继续保留');
  assert.equal(firstRoot.querySelector('[data-session="w3"]').querySelector('.pt-right').classList.contains('pt-repeat'), false, '历史隐式 true 不应继续隐藏日期');

  // 2. 用户在新版本显式勾选「合并重复日期」后写入显式标记，重新挂载应保持开启
  h.emit(firstRoot, 'click', { target: firstRoot.querySelector('[data-tree-action="toggle-options-menu"]') });
  h.emit(firstRoot, 'click', { target: firstRoot.querySelector('.pt-pop').querySelector('[data-pt-op="toggle:merge"]') });
  assert.equal(firstRoot.querySelector('[data-session="w3"]').querySelector('.pt-right').classList.contains('pt-repeat'), true);
  const saved = JSON.parse(h.win.localStorage.getItem(sidebar.SIDEBAR_PREFS_STORAGE_KEY));
  assert.equal(saved.mergeRepeatDates, true);
  assert.equal(saved.mergeRepeatDatesExplicit, true);
  first.dispose();

  const second = new sidebar.SidebarSwitcherController({ sidebarBadgesEnabled: false, defaultSidebarViewMode: 'tree', initialData: data });
  h.cleanup.push(() => second.dispose());
  const secondRoot = h.root(sidebar.SIDEBAR_TREE_HOST_ID);
  assert.equal(secondRoot.querySelector('[data-session="w3"]').querySelector('.pt-right').classList.contains('pt-repeat'), true, '显式开启后的偏好应在重启后生效');
});

test('插件侧栏支持直接添加项目：顶栏按钮/项目菜单/空态触发原生按钮、新增 0 会话项目即时透出并自动切至新项目', async (t) => {
  const h = domHarness(t);
  const anchor = nativeSidebar(h);
  const clock = sessionClock(t);

  // 宿主原生侧栏顶栏包含 sidebar-add-project-button（在 tree 模式下被浮层遮盖，但 DOM 仍可被插件直调）
  const header = h.doc.createElement('div');
  header.setAttribute('data-testid', 'section-header');
  const addBtn = h.doc.createElement('button');
  addBtn.setAttribute('data-testid', 'sidebar-add-project-button');
  let nativeAddClicks = 0;
  addBtn.click = () => { nativeAddClicks += 1; };
  header.appendChild(addBtn);
  anchor.prepend(header);

  const uuidA = 'aaaaaaaa-1111-4222-8333-444444444444';
  const uuidNew = 'bbbbbbbb-1111-4222-8333-555555555555';
  const fiberItems = [{ id: `header-${uuidA}`, projectId: uuidA, label: 'alpha-space' }];
  anchor.__reactFiber$test = { memoizedProps: { items: fiberItems }, return: null };

  const toasts = [];
  let refreshCount = 0;
  const createdSessions = [];
  const controller = new sidebar.SidebarSwitcherController({
    sidebarBadgesEnabled: false,
    defaultSidebarViewMode: 'tree',
    initialData: {
      activeProject: uuidA,
      activeConversationId: 's1',
      projectLabels: { [uuidA]: 'alpha-space' },
      hostProjects: [uuidA],
      taxonomy: taxonomy({ folders: [folder('f1', null, { projectKey: uuidA, name: '分区一' })] }),
      sessions: [session('s1', { title: '已有会话', projectKey: uuidA, folderId: 'f1', updatedAtMs: clock.recent })]
    },
    onNewSession: (payload) => { createdSessions.push(payload); },
    onCreateFolder: () => true,
    onRequestRefresh: () => { refreshCount += 1; },
    onShowToast: (msg) => { toasts.push(msg); }
  });
  h.cleanup.push(() => controller.dispose());
  const root = h.root(sidebar.SIDEBAR_TREE_HOST_ID);
  const pop = root.querySelector('.pt-pop');

  // 1. 顶栏直达「添加项目」按钮：停留在分区树模式直接触发宿主新建项目按钮，无需切回原生列表
  const topAddBtn = root.querySelector('.pt-actions').querySelector('[data-tree-action="add-project"]');
  assert.ok(topAddBtn, '顶栏右侧操作区应提供「添加项目」按钮');
  h.emit(root, 'click', { target: topAddBtn });
  assert.equal(nativeAddClicks, 1, '点击顶栏按钮应直接触发宿主 sidebar-add-project-button');
  assert.equal(controller.getSidebarViewMode(), 'tree', '宿主按钮可用时应保持在分区树模式，不强切原生列表');

  // 2. 模拟用户在弹窗/系统目录选择器中新增一个 0 会话、0 分区的空项目，经 window focus 回流后即时透出并切至新项目
  fiberItems.push({ id: `header-${uuidNew}`, projectId: uuidNew, label: 'new-empty-app' });
  h.emit(h.win, 'focus', {});
  await flush();
  assert.equal(controller.getProjectScope(), uuidNew, '单项目视图下新增项目后应自动切到新项目');
  assert.equal(root.querySelector('.pt-project-name').textContent, 'new-empty-app');
  assert.equal(root.querySelector('.pt-project').querySelector('.pt-count').textContent, '0');
  assert.ok(root.querySelector('.pt-empty-project'), '0 会话空项目应提供快捷新建会话/新建分区入口');
  assert.equal(toasts.filter((m) => m.includes('new-empty-app')).length, 1, '新增项目成功提示应仅弹出一次');
  assert.ok(refreshCount >= 1, '检测到新项目后应同步刷新上层缓存');

  // 点击空项目快捷「新建会话」按钮，projectKey 指向新建空项目 UUID
  const emptyNewChatBtn = root.querySelector('.pt-empty-project').querySelector('[data-tree-action="new-session"]');
  assert.ok(emptyNewChatBtn);
  h.emit(root, 'click', { target: emptyNewChatBtn });
  assert.equal(createdSessions.at(-1)?.projectKey, uuidNew);

  // 3. 项目下拉菜单在单项目与「全部项目」范围下均始终提供「添加项目」项，且点击关闭菜单并触发原生按钮
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-project-menu"]') });
  assert.equal(pop.hidden, false);
  const menuAddBtn = pop.querySelector('[data-pt-op="add-project"]');
  assert.ok(menuAddBtn, '项目下拉菜单应包含「添加项目」操作');
  assert.equal(menuAddBtn.classList.contains('pt-pop-project-row'), false);
  h.emit(root, 'click', { target: menuAddBtn });
  assert.equal(pop.hidden, true, '点击菜单「添加项目」后应关闭菜单');
  assert.equal(nativeAddClicks, 2);

  controller.setProjectScope('all');
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-project-menu"]') });
  assert.ok(pop.querySelector('[data-pt-op="add-project"]'), '「全部项目」模式下下拉菜单也应保留「添加项目」');
  h.emit(root, 'click', { target: root.querySelector('[data-tree-action="toggle-project-menu"]') });

  // 4. buildSidebarProjectGroups 在无筛选时保留 0 会话 hostProjects，搜索筛选时自动过滤空项目
  const groupsNoFilter = buildSidebarProjectGroups([], [], {
    hostProjects: [uuidNew],
    projectLabels: { [uuidNew]: 'new-empty-app' }
  });
  assert.equal(groupsNoFilter.length, 1);
  assert.equal(groupsNoFilter[0].projectKey, uuidNew);
  assert.equal(groupsNoFilter[0].label, 'new-empty-app');
  const groupsWithFilter = buildSidebarProjectGroups([], [], {
    hostProjects: [uuidNew],
    projectLabels: { [uuidNew]: 'new-empty-app' },
    filterQuery: 'nonexistent'
  });
  assert.equal(groupsWithFilter.length, 0, '搜索过滤态下无匹配会话的空项目不应干扰结果');

  // 5. fallback 按钮命中（无 data-testid 时按 aria-label 命中）与内联表单自动让位
  addBtn.remove();
  const fallbackBtn = h.doc.createElement('button');
  fallbackBtn.setAttribute('aria-label', '新建项目');
  let fallbackClicks = 0;
  fallbackBtn.click = () => {
    fallbackClicks += 1;
    const inlineInput = h.doc.createElement('input');
    anchor.appendChild(inlineInput);
    h.doc.activeElement = inlineInput;
  };
  header.appendChild(fallbackBtn);
  assert.equal(controller.triggerAddProject(), true);
  assert.equal(fallbackClicks, 1, '无 data-testid 时应回退命中中文 aria-label 按钮');
  h.tick(90);
  assert.equal(controller.getSidebarViewMode(), 'native', '若宿主在原生侧栏内展开内联输入框，应自动让位至原生列表避免被遮挡');

  // 6. 宿主侧栏彻底无可用新建项目按钮时：自动切至原生列表并给出明确提示，不留死按钮
  fallbackBtn.remove();
  controller.setSidebarViewMode('tree');
  const prevToastCount = toasts.length;
  assert.equal(controller.triggerAddProject(), false);
  assert.equal(controller.getSidebarViewMode(), 'native');
  assert.equal(toasts.length, prevToastCount + 1);
  assert.match(toasts.at(-1), /添加项目/);

  // 7. 无项目无会话空态提供可点击「添加项目」按钮，且卸载彻底清空全部计时器与监听
  controller.setSidebarViewMode('tree');
  controller.setData({ sessions: [], hostProjects: [], activeProject: '', taxonomy: taxonomy() });
  let customAddCalls = 0;
  controller.updateOptions({ onAddProject: () => { customAddCalls += 1; return true; } });
  const emptyAddBtn = root.querySelector('.tree-scroll').querySelector('[data-tree-action="add-project"]');
  assert.ok(emptyAddBtn, '空态应提供「添加项目」快捷入口');
  h.emit(root, 'click', { target: emptyAddBtn });
  assert.equal(customAddCalls, 1);

  controller.dispose();
  assert.equal(h.timers.size, 0);
  assert.equal(h.listenerCount(), 0);
});

test('窄栏防按钮重叠回归：项目行弹性展开操作钮、分级容器查询收紧及分区行悬停让位', (t) => {
  const h = domHarness(t);
  const { controller, root } = treeFixture(h);
  controller.setProjectScope('all');
  const css = root.querySelector('style').textContent;

  // 1. 项目行 .tree-actions 覆写为弹性流内零宽展开，与 .project-status-filters 物理隔离不重叠
  const projActions = cssDeclarations(root, '.tree-scroll .project-group>summary>.tree-actions');
  assert.equal(projActions.position, 'static');
  assert.equal(projActions['margin-left'], 'auto');
  assert.equal(projActions['max-width'], '0');
  assert.equal(cssDeclarations(root, '.tree-scroll .project-group>summary>.tree-chevron')['margin-left'], '0');
  assert.match(css, /\.tree-scroll \.project-group>summary:hover>\.tree-actions,\.tree-scroll \.project-group>summary:focus-within>\.tree-actions\{max-width:60px;padding-left:6px;margin-right:4px;overflow:visible\}/);

  // 2. 分区与子分区悬停/聚焦时为右侧绝对定位操作按钮预留右距，防止遮挡长名称或计数
  assert.match(css, /\.tree-scroll \.pt-section:not\(\[data-focused=true\]\)>summary\.pt-heading:hover>\.count/);
  assert.match(css, /\.tree-scroll \.pt-sub-node>summary\.pt-sub:hover>\.count/);
  assert.match(css, /\.tree-scroll \.pt-sub-node\[data-empty=true\]>summary\.pt-sub:hover/);

  // 3. 响应式容器查询按 395px -> 355px -> 300px -> 245px -> 219px 严格降序层叠，确保窄栏规则生效
  const idx395 = css.indexOf('@container sidebar-tree (max-width: 395px)');
  const idx355 = css.indexOf('@container sidebar-tree (max-width: 355px)', idx395);
  const idx300 = css.indexOf('@container sidebar-tree (max-width: 300px)', idx355);
  const idx245 = css.indexOf('@container sidebar-tree (max-width: 245px)', idx300);
  const idx219 = css.indexOf('@container sidebar-tree (max-width: 219px)', idx245);
  assert.ok(idx395 > 0 && idx355 > idx395 && idx300 > idx355 && idx245 > idx300 && idx219 > idx245,
    `容器查询应按宽度降序排列以便窄栏覆盖宽栏，实际位置: ${[idx395, idx355, idx300, idx245, idx219].join(',')}`);

  // 4. 项目行更多状态下拉打开/关闭时同步维护 data-menu-open 属性，无需 :has() 即可保活触发区
  const homeGroup = root.querySelector('[data-project-group="uuid-home"]');
  const filters = () => root.querySelector('[data-project-group="uuid-home"]').querySelector('.project-status-filters');
  const moreBtn = () => homeGroup.querySelector('[data-project-status-more="uuid-home"]');
  assert.equal(filters().dataset.menuOpen, 'false');
  h.emit(root, 'click', { target: moreBtn() });
  assert.equal(filters().dataset.menuOpen, 'true');
  h.emit(h.doc, 'pointerdown', { target: h.doc.body, path: [h.doc.body] });
  assert.equal(filters().dataset.menuOpen, 'false');

  controller.dispose();
  assert.equal(h.timers.size, 0);
  assert.equal(h.listenerCount(), 0);
});

test('全部项目模式层级区分：项目容器头与内缩分区树（缩进、左侧归属竖线、胶囊计数与去分区通栏线）', (t) => {
  const h = domHarness(t);
  const { controller, root } = treeFixture(h);
  controller.setProjectScope('all');
  const css = root.querySelector('style').textContent;

  // 1. 项目头高于内嵌分区、带边框与胶囊计数，且展开态带强调色提示
  const projSummary = cssDeclarations(root, '.tree-scroll .project-group>summary');
  const nestedFolderHeading = cssDeclarations(root, '.tree-scroll .project-group>.pt-section>summary.pt-heading');
  assert.equal(projSummary.height, '36px');
  assert.equal(nestedFolderHeading.height, '30px');
  assert.match(projSummary.border, /^1px solid /);
  assert.equal(cssDeclarations(root, '.tree-scroll .project-group>summary>.project-name')['font-weight'], '700');
  assert.equal(cssDeclarations(root, '.tree-scroll .project-group>.pt-section>summary.pt-heading .folder-name')['font-weight'], '500');
  assert.equal(cssDeclarations(root, '.tree-scroll .project-group>summary>.count')['border-radius'], '999px');
  assert.match(css, /\.tree-scroll details\.project-group\[open\]>summary\{[^}]*--pt-accent/);

  // 2. 项目内分区向右缩进（--pg-indent），左侧通过项目图标正下方竖线串联，并移除分区间通栏横线
  assert.match(css, /\.tree-scroll \.project-group>\.pt-section\{[^}]*--axis:calc\(var\(--edge\) \+ 8px \+ var\(--pg-indent\)\)/);
  assert.match(css, /\.tree-scroll \.project-group>\.pt-section::after\{[^}]*left:var\(--pg-spine-x\)[^}]*width:1\.5px/);
  assert.equal(cssDeclarations(root, '.tree-scroll .project-group>.pt-section+.pt-section::before').display, 'none');

  // 3. 单项目视图顶层分区仍维持 34px 高度不受影响
  assert.equal(cssDeclarations(root, '.tree-scroll .pt-section>summary.pt-heading').height, '34px');

  controller.dispose();
  assert.equal(h.timers.size, 0);
  assert.equal(h.listenerCount(), 0);
});
