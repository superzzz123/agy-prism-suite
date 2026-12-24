import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs, { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
async function importTs(path) {
  const result = await build({ entryPoints: [join(repoRoot, path)], bundle: true, write: false, platform: 'node', format: 'esm', target: 'node22' });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}
const taxonomy = await importTs('src/core/session-taxonomy.ts');
const { extractQuickLookSymbols, parseCsvPreview, buildFileQuickLook } = await importTs('src/core/file-preview-service.ts');
const { loadTaxonomyStore, saveTaxonomyStore, normalizeTaxonomyStore, createFolder, renameFolder, setProjectStyle, moveFolder, reorderFolders, compareFolders, deleteFolder, upsertTag, deleteTag,
  assignSessionTaxonomy, reorderSessionsInFolder, upsertAutoRule, deleteAutoRule, evaluateAutoRules, buildOfficialSyncAnnotations } = taxonomy;
const { controlTaxonomy } = await importTs('src/core/control-actions.ts');

function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), 'prism-phase12-'));
  const root = join(temp, 'workspace');
  const outside = join(temp, 'outside');
  mkdirSync(root);
  mkdirSync(outside);
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  return { temp, root, outside };
}
function put(root, name, content) {
  const path = join(root, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  return path;
}
function empty() { return { version: 1, updatedAtMs: 0, folders: [], tags: [], autoRules: [], sessions: {}, orderMap: {} }; }
function freeze(value) {
  if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
}
function hierarchy() {
  let store = empty();
  const folders = [];
  for (let level = 0; level < 4; level += 1) {
    const result = createFolder(freeze(store), { projectKey: 'project-a', parentId: folders.at(-1)?.id, name: `目录${level + 1}` });
    store = result.store;
    folders.push(result.folder);
  }
  return { store, folders };
}
const ruleInput = { name: '规则', enabled: true, matchType: 'keyword', pattern: 'bug', addTags: [] };

test('M12 分类存储原子写入、缺失与损坏降级', (t) => {
  const { temp } = fixture(t);
  const dataDir = join(temp, 'data', 'nested');
  assert.deepEqual(loadTaxonomyStore(dataDir), empty());
  const { store, folders } = hierarchy();
  const assigned = assignSessionTaxonomy(store, 'conversation-1', { folderId: folders[3].id, tags: ['代码', '代码'] }).store;
  saveTaxonomyStore(dataDir, freeze(assigned));
  const loaded = loadTaxonomyStore(dataDir);
  assert.equal(loaded.version, 1);
  assert.equal(loaded.folders.length, 4);
  assert.equal(loaded.sessions['conversation-1'].folderId, folders[3].id);
  assert.deepEqual(loaded.sessions['conversation-1'].tags, ['代码']);
  assert.deepEqual(readdirSync(dataDir), ['session-taxonomy.json']);
  const oldText = readFileSync(join(dataDir, 'session-taxonomy.json'), 'utf8');
  const cyclic = { ...assigned };
  cyclic.sessions = cyclic;
  assert.throws(() => saveTaxonomyStore(dataDir, cyclic));
  assert.equal(readFileSync(join(dataDir, 'session-taxonomy.json'), 'utf8'), oldText);
  assert.deepEqual(readdirSync(dataDir), ['session-taxonomy.json']);
  writeFileSync(join(dataDir, 'session-taxonomy.json'), '{broken');
  assert.deepEqual(loadTaxonomyStore(dataDir), empty());
});

test('M12 原子替换失败清理临时文件', (t) => {
  const { temp } = fixture(t);
  const dataDir = join(temp, 'data');
  mkdirSync(join(dataDir, 'session-taxonomy.json'), { recursive: true });
  assert.throws(() => saveTaxonomyStore(dataDir, empty()));
  assert.deepEqual(readdirSync(dataDir), ['session-taxonomy.json']);
});

test('M12 加载净化损坏字段、重复节点、跨项目父节点与环', (t) => {
  const { root } = fixture(t);
  const folder = (id, parentId, projectKey = 'a') => ({ id, name: id, parentId, projectKey, sortOrder: 'bad' });
  put(root, 'session-taxonomy.json', JSON.stringify({ version: 99,
    folders: [folder('a', 'b'), folder('b', 'c'), folder('c', 'a'), folder('self', 'self'), folder('foreign', 'a', 'b'), folder('orphan', 'missing'), folder('a', null), null],
    tags: [{ id: 'tag', name: ' 开发 ' }, { id: 'tag', name: '重复' }, null],
    sessions: { one: { folderId: 'missing', tags: [' 开发 ', '', 1, '开发'], sortOrder: 'bad' }, two: { folderId: 'a' } },
    orderMap: { missing: ['one'], a: ['two', 'one', 'two'], '': ['one'] },
    autoRules: [{ ...ruleInput, id: 'bad', matchType: 'regex', pattern: '(.+)+' }, { ...ruleInput, id: 'good', targetFolderId: 'missing' }] }));
  const store = loadTaxonomyStore(root);
  assert.equal(store.version, 1);
  assert.equal(store.folders.length, 6);
  for (const folder of store.folders) {
    const seen = new Set();
    let current = folder;
    while (current) {
      assert.equal(seen.has(current.id), false);
      seen.add(current.id);
      current = store.folders.find((item) => item.id === current.parentId);
    }
  }
  assert.equal(store.folders.find((item) => item.id === 'foreign').parentId, null);
  assert.equal(store.folders.find((item) => item.id === 'orphan').parentId, null);
  assert.deepEqual(store.sessions.one.tags, ['开发']);
  assert.equal(store.sessions.one.folderId, null);
  assert.deepEqual(store.orderMap.a, ['two']);
  assert.equal(store.orderMap.missing, undefined);
  assert.deepEqual(store.autoRules.map((rule) => rule.id), ['good']);
  assert.equal(store.autoRules[0].targetFolderId, undefined);
});

test('M12 四层目录创建、重命名、移动保持旧引用不可变', () => {
  const { store, folders } = hierarchy();
  const before = JSON.stringify(store);
  const renamed = renameFolder(freeze(store), folders[3].id, ' 新名称 ', '#aabbcc');
  assert.equal(renamed.folder.name, '新名称');
  assert.equal(renamed.folder.color, '#aabbcc');
  assert.equal(renamed.folder.createdAtMs, folders[3].createdAtMs);
  const moved = moveFolder(freeze(renamed.store), folders[3].id, folders[0].id, 12);
  assert.equal(moved.folder.parentId, folders[0].id);
  assert.equal(moved.folder.sortOrder, 12);
  assert.equal(moveFolder(moved.store, folders[3].id, null).folder.parentId, null);
  assert.equal(JSON.stringify(store), before);
  assert.throws(() => renameFolder(store, 'missing', '名称'), /目录不存在/);
  assert.throws(() => createFolder(store, { projectKey: 'a', name: ' ' }), /不能为空/);
});

test('M12 防自环、子孙环、丢失父目录及跨项目创建移动', () => {
  const { store, folders } = hierarchy();
  const other = createFolder(store, { projectKey: 'other', name: '其他项目' });
  assert.throws(() => moveFolder(store, folders[0].id, folders[0].id), /自身|成环/);
  assert.throws(() => moveFolder(store, folders[0].id, folders[3].id), /子孙|成环/);
  assert.throws(() => moveFolder(other.store, folders[0].id, other.folder.id), /其他项目/);
  assert.throws(() => createFolder(store, { projectKey: 'other', parentId: folders[0].id, name: '错误' }), /其他项目/);
  assert.throws(() => createFolder(store, { projectKey: 'project-a', parentId: 'missing', name: '错误' }), /不存在/);
  assert.throws(() => moveFolder(store, folders[0].id, 'missing'), /不存在/);
});

test('M12 原子层级移动 moveFolder：支持跨层精准插入 orderedFolderIds、换父级自动末尾追加与 32 层嵌套上限拦截', () => {
  let store = normalizeTaxonomyStore(null);
  const a = createFolder(store, { projectKey: 'p1', name: 'A', sortOrder: 0 }); store = a.store;
  const b = createFolder(store, { projectKey: 'p1', name: 'B', sortOrder: 1 }); store = b.store;
  const c = createFolder(store, { projectKey: 'p1', name: 'C', sortOrder: 2 }); store = c.store;
  const sub1 = createFolder(store, { projectKey: 'p1', parentId: a.folder.id, name: 'Sub1', sortOrder: 0 }); store = sub1.store;
  const sub2 = createFolder(store, { projectKey: 'p1', parentId: a.folder.id, name: 'Sub2', sortOrder: 1 }); store = sub2.store;

  // 1. 不传 sortOrder 与 orderedFolderIds 移入其他父分区时自动追加至末尾，不与已有子分区撞号
  const nestedC = moveFolder(store, c.folder.id, a.folder.id);
  assert.equal(nestedC.folder.parentId, a.folder.id);
  assert.equal(nestedC.folder.sortOrder, 2);
  store = nestedC.store;

  // 2. 跨层移出至顶级并带 orderedFolderIds 精准插到 A 与 B 之间
  const promoted = moveFolder(store, sub2.folder.id, null, undefined, undefined, [a.folder.id, sub2.folder.id, b.folder.id]);
  assert.equal(promoted.folder.parentId, null);
  assert.equal(promoted.folder.sortOrder, 1);
  const rootOrder = promoted.store.folders
    .filter((item) => item.parentId === null)
    .sort(compareFolders)
    .map((item) => item.id);
  assert.deepEqual(rootOrder, [a.folder.id, sub2.folder.id, b.folder.id]);
  store = promoted.store;

  // 3. orderedFolderIds 包含非目标层兄弟时必须拒绝
  assert.throws(
    () => moveFolder(store, sub1.folder.id, b.folder.id, undefined, undefined, [a.folder.id, sub1.folder.id]),
    /同一层级/
  );

  // 4. 构造深度 31 的链 + 高度 2 的子树，拖入底端将达到深度 33 超过 32 层上限，必须拦截
  let deepStore = normalizeTaxonomyStore(null);
  let prevId = null;
  for (let i = 0; i <= 31; i += 1) {
    const res = createFolder(deepStore, { projectKey: 'p-deep', parentId: prevId, name: `L${i}`, sortOrder: 0 });
    deepStore = res.store;
    prevId = res.folder.id;
  }
  const subRoot = createFolder(deepStore, { projectKey: 'p-deep', name: 'SR', sortOrder: 1 }); deepStore = subRoot.store;
  const subChild = createFolder(deepStore, { projectKey: 'p-deep', parentId: subRoot.folder.id, name: 'SC', sortOrder: 0 }); deepStore = subChild.store;
  assert.throws(() => moveFolder(deepStore, subRoot.folder.id, prevId), /不能超过 32 层/);
});

test('M12 删除整棵目录仅移动会话，保留标签并清理排序与自动规则目标', () => {
  let { store, folders } = hierarchy();
  const independent = createFolder(store, { projectKey: 'project-a', name: '独立目录' });
  store = independent.store;
  for (const [index, folder] of folders.entries()) store = assignSessionTaxonomy(store, `session-${index}`, { folderId: folder.id, tags: ['保留标签'] }).store;
  store = assignSessionTaxonomy(store, 'untouched', { folderId: independent.folder.id, tags: ['其他'] }).store;
  store = reorderSessionsInFolder(store, folders[3].id, ['session-3']);
  store = upsertAutoRule(store, { ...ruleInput, targetFolderId: folders[3].id, addTags: ['保留标签'] }).store;
  const before = JSON.stringify(store);
  const deleted = deleteFolder(freeze(store), folders[0].id);
  assert.deepEqual(new Set(deleted.removedFolderIds), new Set(folders.map((item) => item.id)));
  assert.equal(deleted.movedSessionIds.length, 4);
  assert.equal(Object.keys(deleted.store.sessions).length, 5);
  for (const id of deleted.movedSessionIds) {
    assert.equal(deleted.store.sessions[id].folderId, null);
    assert.deepEqual(deleted.store.sessions[id].tags, ['保留标签']);
  }
  assert.equal(deleted.store.sessions.untouched, store.sessions.untouched);
  assert.equal(deleted.store.orderMap[folders[3].id], undefined);
  assert.equal(deleted.store.autoRules[0].targetFolderId, undefined);
  assert.deepEqual(deleted.store.autoRules[0].addTags, ['保留标签']);
  assert.equal(JSON.stringify(store), before);
});

test('M12 标签新增更新删除并级联清理会话及规则', () => {
  const created = upsertTag(empty(), { name: ' 开发 ', color: '#abc', description: '说明' });
  const reused = upsertTag(freeze(created.store), { name: '开发', color: '#def' });
  assert.equal(reused.tag.id, created.tag.id);
  assert.equal(reused.tag.description, '说明');
  const updated = upsertTag(reused.store, { id: created.tag.id, name: '研发' });
  let store = assignSessionTaxonomy(updated.store, 'a', { tags: [created.tag.id, '研发', '保留'] }).store;
  store = assignSessionTaxonomy(store, 'b', { tags: ['保留'] }).store;
  store = upsertAutoRule(store, { ...ruleInput, addTags: [created.tag.id, '研发', '保留'] }).store;
  const before = JSON.stringify(store);
  const removed = deleteTag(freeze(store), '研发');
  assert.equal(removed.removed, true);
  assert.deepEqual(removed.affectedSessionIds, ['a']);
  assert.deepEqual(removed.store.sessions.a.tags, ['保留']);
  assert.deepEqual(removed.store.autoRules[0].addTags, ['保留']);
  assert.equal(removed.store.sessions.b, store.sessions.b);
  assert.equal(deleteTag(removed.store, 'missing').removed, false);
  assert.equal(deleteTag(store, created.tag.id).removed, true);
  assert.equal(JSON.stringify(store), before);
});

test('M12 会话归类与同分区排序拒绝跨项目、跨目录混排', () => {
  const { store: base, folders } = hierarchy();
  let store = base;
  for (const id of ['a', 'b', 'c']) store = assignSessionTaxonomy(store, id, { projectKey: 'project-a', folderId: folders[0].id, tags: ['x', ' x '], sortOrder: 10 }).store;
  store = assignSessionTaxonomy(store, 'other', { folderId: folders[1].id }).store;
  assert.throws(() => assignSessionTaxonomy(store, 'bad', { folderId: folders[0].id, projectKey: 'foreign' }), /同一项目/);
  assert.throws(() => assignSessionTaxonomy(store, 'bad', { folderId: 'missing' }), /不存在/);
  const sorted = reorderSessionsInFolder(freeze(store), folders[0].id, ['c', 'a', 'c']);
  assert.deepEqual(sorted.orderMap[folders[0].id], ['c', 'a', 'b']);
  assert.deepEqual(['c', 'a', 'b'].map((id) => sorted.sessions[id].sortOrder), [0, 1, 2]);
  assert.equal(sorted.sessions.other, store.sessions.other);
  assert.equal(store.sessions.a.sortOrder, 10);
  assert.throws(() => reorderSessionsInFolder(store, folders[0].id, ['other']), /同一目录/);
  assert.throws(() => reorderSessionsInFolder(store, folders[0].id, ['missing']), /同一目录/);
  const moved = assignSessionTaxonomy(sorted, 'c', { folderId: null });
  assert.deepEqual(moved.session.tags, ['x']);
  assert.deepEqual(moved.store.orderMap[folders[0].id], ['a', 'b']);
  assert.deepEqual(reorderSessionsInFolder(moved.store, '', ['c']).orderMap[''], ['c']);
});

test('M12 自动规则关键词、正则、项目隔离与首个有效目录', () => {
  let { store, folders } = hierarchy();
  const inputs = [
    { ...ruleInput, id: 'first', projectKey: 'project-a', targetFolderId: folders[0].id, addTags: ['代码'] },
    { ...ruleInput, id: 'second', matchType: 'regex', pattern: '^BUG-[0-9]+', targetFolderId: folders[3].id, addTags: ['代码', '复核'] },
    { ...ruleInput, id: 'disabled', enabled: false, addTags: ['不应出现'] },
    { ...ruleInput, id: 'foreign', projectKey: 'other', addTags: ['其他项目'] }
  ];
  for (const input of inputs) store = upsertAutoRule(freeze(store), input).store;
  const before = JSON.stringify(store);
  assert.deepEqual(evaluateAutoRules('BUG-123 排查', 'project-a', store), { matchedRuleIds: ['first', 'second'], folderId: folders[0].id, tags: ['代码', '复核'] });
  const foreign = evaluateAutoRules('BUG-123 排查', 'other', store);
  assert.equal(foreign.folderId, undefined);
  assert.deepEqual(foreign.matchedRuleIds, ['second', 'foreign']);
  assert.deepEqual(evaluateAutoRules('普通标题', 'project-a', store), { matchedRuleIds: [], tags: [] });
  const updated = upsertAutoRule(store, { ...inputs[0], pattern: 'feature' });
  assert.equal(updated.store.autoRules.length, 4);
  assert.equal(evaluateAutoRules('BUG-123', 'project-a', updated.store).folderId, folders[3].id);
  assert.equal(deleteAutoRule(store, 'first').removed, true);
  assert.equal(deleteAutoRule(store, 'missing').removed, false);
  assert.equal(JSON.stringify(store), before);
});

for (const pattern of ['(.+)+', '(.*)*', '(\\w+)+', '(a{1,3})+', '((a+))+$', '(a|aa)+$', '[', 'x'.repeat(201)]) {
  test(`M12 拒绝危险或非法正则 ${pattern.slice(0, 40)}`, () => {
    assert.throws(() => upsertAutoRule(empty(), { ...ruleInput, matchType: 'regex', pattern }), /正则/);
    assert.deepEqual(evaluateAutoRules('a'.repeat(2000) + '!', 'a', { ...empty(), autoRules: [{ ...ruleInput, id: 'bad', matchType: 'regex', pattern }] }), { matchedRuleIds: [], tags: [] });
  });
}

test('M12 允许安全的可选分组正则 (fix|bug)?', () => {
  const { store } = upsertAutoRule(empty(), { ...ruleInput, id: 'opt', matchType: 'regex', pattern: '^(fix|bug)?[-:]\\d+', addTags: ['排查'] });
  assert.deepEqual(evaluateAutoRules('fix-42 排查', 'p', store), { matchedRuleIds: ['opt'], tags: ['排查'] });
});

test('M12 官方同步转换标签标识、去重及无效目录降级', () => {
  const { store: base, folders } = hierarchy();
  const tag = upsertTag(base, { name: '研发' });
  const assigned = assignSessionTaxonomy(tag.store, 'session', { folderId: folders[3].id, tags: [tag.tag.id, '研发', ' 旧标签 ', '旧标签'] });
  assert.deepEqual(buildOfficialSyncAnnotations('session', assigned.store), { conversationGroupId: folders[3].id, tags: ['研发', '旧标签'] });
  assert.deepEqual(buildOfficialSyncAnnotations('session', { ...assigned.store, folders: [] }), { conversationGroupId: '', tags: ['研发', '旧标签'] });
  assert.deepEqual(buildOfficialSyncAnnotations('missing', assigned.store), { conversationGroupId: '', tags: [] });
});

test('M12 分区同级手动排序：同项目同层重排、遗漏保留尾部、跨层/跨项目拦截与删后新建序号防冲突', () => {
  let store = empty();
  const f1 = createFolder(freeze(store), { projectKey: 'project-a', name: '甲' }); store = f1.store;
  const f2 = createFolder(freeze(store), { projectKey: 'project-a', name: '乙' }); store = f2.store;
  const f3 = createFolder(freeze(store), { projectKey: 'project-a', name: '丙' }); store = f3.store;
  const sub1 = createFolder(freeze(store), { projectKey: 'project-a', parentId: f1.folder.id, name: '子1' }); store = sub1.store;
  const sub2 = createFolder(freeze(store), { projectKey: 'project-a', parentId: f1.folder.id, name: '子2' }); store = sub2.store;
  const other = createFolder(freeze(store), { projectKey: 'project-b', name: '他项' }); store = other.store;

  // 顶级同级部分重排：传入 [f3, f1]，遗漏的 f2 保留在尾部且重算连续 sortOrder
  const reorderedTop = reorderFolders(freeze(store), 'project-a', null, [f3.folder.id, f1.folder.id]);
  const topIds = reorderedTop.folders
    .filter((item) => item.projectKey === 'project-a' && item.parentId === null)
    .sort(compareFolders)
    .map((item) => [item.id, item.sortOrder]);
  assert.deepEqual(topIds, [[f3.folder.id, 0], [f1.folder.id, 1], [f2.folder.id, 2]]);
  // 子分区与其他项目不受影响
  assert.deepEqual(
    reorderedTop.folders.filter((item) => item.parentId === f1.folder.id).sort(compareFolders).map((item) => [item.id, item.sortOrder]),
    [[sub2.folder.id, 0], [sub1.folder.id, 1]]
  );
  assert.equal(reorderedTop.folders.find((item) => item.id === other.folder.id).sortOrder, 0);

  // 子分区同级重排
  const reorderedChild = reorderFolders(freeze(reorderedTop), 'project-a', f1.folder.id, [sub2.folder.id, sub1.folder.id]);
  assert.deepEqual(
    reorderedChild.folders.filter((item) => item.parentId === f1.folder.id).sort(compareFolders).map((item) => [item.id, item.sortOrder]),
    [[sub2.folder.id, 0], [sub1.folder.id, 1]]
  );

  // 跨层级、跨项目、未知 ID 严格拒绝
  assert.throws(() => reorderFolders(reorderedChild, 'project-a', null, [f1.folder.id, sub1.folder.id]), /同一项目同一层级/);
  assert.throws(() => reorderFolders(reorderedChild, 'project-a', null, [f1.folder.id, other.folder.id]), /同一项目同一层级/);
  assert.throws(() => reorderFolders(reorderedChild, 'project-a', null, ['missing-folder']), /同一项目同一层级/);
  assert.throws(() => reorderFolders(reorderedChild, 'project-a', other.folder.id, [sub1.folder.id]), /其他项目的父目录/);

  // 删除首项后新建分区，默认置顶到第一位置（sortOrder = 0），已有兄弟顺延不撞车
  const deleted = deleteFolder(reorderedChild, f3.folder.id).store;
  const f4 = createFolder(deleted, { projectKey: 'project-a', name: '丁' });
  assert.equal(f4.folder.sortOrder, 0);
  const topOrderAfterCreate = f4.store.folders
    .filter((item) => item.projectKey === 'project-a' && item.parentId === null)
    .sort(compareFolders)
    .map((item) => [item.id, item.sortOrder]);
  assert.deepEqual(topOrderAfterCreate, [[f4.folder.id, 0], [f1.folder.id, 1], [f2.folder.id, 2]]);
});

test('M12 文件路径牢笼与受限、敏感路径均返回锁定', async (t) => {
  const { root, outside } = fixture(t);
  put(root, 'allowed.txt', '可见文本');
  put(outside, 'outside.txt', '外部文本');
  for (const name of ['.env', '.env.local', 'token.json', 'id_rsa', 'prod.pem', '.git/config', 'node_modules/pkg/a.txt', '.ssh/key.txt', '.aws/config', '.kube/config']) put(root, name, '不能返回');
  symlinkSync(join(outside, 'outside.txt'), join(root, 'link.txt'));
  symlinkSync(outside, join(root, 'linked-dir'));
  for (const path of ['../outside/outside.txt', join(outside, 'outside.txt'), '..\\outside\\outside.txt', 'C:\\outside.txt',
    'bad\0path', '.env', '.env.local', 'token.json', 'id_rsa', 'prod.pem', '.git/config', 'node_modules/pkg/a.txt', '.ssh/key.txt',
    '.aws/config', '.kube/config', 'link.txt', 'linked-dir/outside.txt', 'missing.txt', '.']) {
    const result = await buildFileQuickLook(root, path, { includeDiff: true });
    assert.equal(result.ok, false, path);
    assert.equal(result.blocked, true, path);
    assert.equal(result.mode, 'locked');
    assert.deepEqual(result.availableModes, ['locked']);
    assert.equal(result.content, '');
    assert.deepEqual(result.symbols, []);
    assert.equal(result.gitDiff, undefined);
  }
  put(root, '.env.example', 'PUBLIC_VALUE=example');
  assert.equal((await buildFileQuickLook(root, '.env.example')).ok, true);
});

test('M12 不存在的敏感文件先于 lstat/realpath 拦截且不暴露本机绝对路径', async (t) => {
  const { root } = fixture(t);
  const realRoot = realpathSync(root);
  for (const path of ['.env', 'nested/.env.production', 'missing/id_rsa', 'certs/prod.pem', '.ssh/id_ed25519', '.aws/credentials', '.git/config', 'token.json']) {
    const result = await buildFileQuickLook(root, path, { includeDiff: true });
    assert.equal(result.ok, false, path);
    assert.equal(result.blocked, true, path);
    assert.equal(result.mode, 'locked', path);
    assert.deepEqual(result.availableModes, ['locked']);
    assert.equal(result.content, '');
    assert.match(result.error ?? '', /禁止预览敏感文件/);
    assert.equal((result.error ?? '').includes(root), false, `错误信息不得暴露绝对路径: ${result.error}`);
    assert.equal((result.error ?? '').includes(realRoot), false, `错误信息不得暴露真实绝对路径: ${result.error}`);
    assert.equal(/\bENOENT\b/i.test(result.error ?? ''), false, `敏感文件预检不应回退到 ENOENT: ${result.error}`);
  }
  const missingNormal = await buildFileQuickLook(root, 'not-exist-regular.txt');
  assert.equal(missingNormal.ok, false);
  assert.equal(missingNormal.blocked, true);
  assert.equal(missingNormal.mode, 'locked');
  assert.equal((missingNormal.error ?? '').includes(root), false);
  assert.equal((missingNormal.error ?? '').includes(realRoot), false);
});

test('M12 文件在校验与打开之间被替换时拒绝返回内容', async (t) => {
  const { root, outside } = fixture(t);
  const path = put(root, 'race.txt', '原始内容');
  const privatePath = put(outside, 'private.txt', '不应泄露的外部内容');
  const original = fs.openSync;
  let replaced = false;
  fs.openSync = function (candidate, ...args) {
    if (!replaced && candidate === realpathSync(path)) {
      replaced = true;
      rmSync(path);
      symlinkSync(privatePath, path);
    }
    return original.call(this, candidate, ...args);
  };
  syncBuiltinESMExports();
  try {
    const result = await buildFileQuickLook(root, 'race.txt');
    assert.equal(replaced, true);
    assert.equal(result.blocked, true);
    assert.equal(result.content, '');
  } finally { fs.openSync = original; syncBuiltinESMExports(); }
});

test('M12 精确行区间、默认窗口、上限与空文件', async (t) => {
  const { root } = fixture(t);
  put(root, 'lines.txt', Array.from({ length: 620 }, (_, index) => `第${index + 1}行`).join('\r\n') + '\r\n');
  const first = await buildFileQuickLook(root, 'lines.txt');
  assert.equal(first.startLine, 1);
  assert.equal(first.endLine, 250);
  assert.equal(first.totalLines, 620);
  assert.equal(first.truncated, true);
  const page = await buildFileQuickLook(root, 'lines.txt', { startLine: 101, endLine: 103 });
  assert.equal(page.content, '第101行\n第102行\n第103行');
  assert.equal(page.startLine, 101);
  assert.equal(page.endLine, 103);
  assert.equal(page.totalLines, 620);
  assert.equal(page.redacted, false);
  assert.equal((await buildFileQuickLook(root, 'lines.txt', { startLine: 101, endLine: 9000 })).endLine, 600);
  assert.equal((await buildFileQuickLook(root, 'lines.txt', { startLine: -3, endLine: 2 })).startLine, 1);
  assert.equal((await buildFileQuickLook(root, 'lines.txt', { startLine: 620 })).endLine, 620);
  const beyond = await buildFileQuickLook(root, 'lines.txt', { startLine: 900 });
  assert.equal(beyond.content, '');
  assert.equal(beyond.endLine, 899);
  put(root, 'empty.txt', '');
  const emptyFile = await buildFileQuickLook(root, 'empty.txt');
  assert.equal(emptyFile.totalLines, 0);
  assert.equal(emptyFile.endLine, 0);
  assert.equal(emptyFile.truncated, false);
});

test('M12 跨分页 PEM、续行 Bearer 与键值脱敏保留行号', async (t) => {
  const { root } = fixture(t);
  const lines = ['开始', '-----BEGIN PRIVATE KEY-----', 'PRIVATE_MATERIAL_ALPHA', 'PRIVATE_MATERIAL_BETA', '-----END PRIVATE KEY-----',
    'Authorization: Bearer', '', '  abcdefghijklmnop1234567890', 'api_key =', '  key_material_12345', 'token:', '  token_material_12345',
    'password=inline_password_12345', 'const visible = true;', '// Authorization: Bearer', 'visible_comment_follower'];
  put(root, 'notes.txt', lines.join('\n'));
  const result = await buildFileQuickLook(root, 'notes.txt');
  assert.equal(result.redacted, true);
  assert.equal(result.totalLines, lines.length);
  for (const value of ['PRIVATE_MATERIAL', 'abcdefghijklmnop', 'key_material', 'token_material', 'inline_password']) assert.equal(result.content.includes(value), false, value);
  assert.match(result.content, /visible_comment_follower/);
  assert.match(result.content, /const visible = true/);
  const middle = await buildFileQuickLook(root, 'notes.txt', { startLine: 3, endLine: 4 });
  assert.equal(middle.content, '[REDACTED_PRIVATE_KEY]\n[REDACTED_PRIVATE_KEY]');
  assert.equal(middle.startLine, 3);
  assert.equal(middle.endLine, 4);
  assert.equal((await buildFileQuickLook(root, 'notes.txt', { startLine: 8, endLine: 8 })).content.trim(), '[REDACTED]');
  assert.equal((await buildFileQuickLook(root, 'notes.txt', { startLine: 14, endLine: 14 })).redacted, false);
});

const outlines = [
  ['typescript', 'export interface Thing {}\nexport type Id = string;\nexport class Worker {}\nexport async function run() {}\nexport const mapper = () => 1;', ['Thing', 'Id', 'Worker', 'run', 'mapper']],
  ['tsx', 'export const Widget = () => <div />;\nfunction render() {}', ['Widget', 'render']],
  ['javascript', 'export default class Runner {}\nasync function run() {}\nconst value = 1;', ['Runner', 'run', 'value']],
  ['jsx', 'export function Widget() { return <div />; }', ['Widget']],
  ['java', 'public class Demo {\n  public static void run(String[] args) {}\n}\ninterface Runner {}', ['Demo', 'run', 'Runner']],
  ['python', 'class Worker:\n  async def run(self):\n    pass\ndef helper():\n  pass', ['Worker', 'run', 'helper']],
  ['go', 'type Worker struct {}\nfunc (w *Worker) Run() {}\nfunc main() {}\ntype Runner interface {}', ['Worker', 'Run', 'main', 'Runner']],
  ['rust', 'pub struct Worker {}\npub async fn run() {}\npub trait Runner {}\ntype Id = u64;\nconst LIMIT: usize = 3;', ['Worker', 'run', 'Runner', 'Id', 'LIMIT']],
  ['markdown', '# 可见标题\n```python\n# 隐藏标题\n```\n## 子标题\n~~~\n# 也隐藏\n~~~\n### 末尾', ['可见标题', '子标题', '末尾']],
  ['json', '{\n  "first": {"nested": 1},\n  "second": 2, "third": 3\n}', ['first', 'second', 'third']]
];
for (const [language, content, expected] of outlines) {
  test(`M12 ${language} 结构大纲按行排序`, () => {
    const symbols = extractQuickLookSymbols(content, language);
    assert.deepEqual(symbols.map((symbol) => symbol.name), expected);
    assert.ok(symbols.every((symbol, index) => symbol.line >= 1 && (!index || symbol.line >= symbols[index - 1].line)));
    if (language === 'markdown') assert.deepEqual(symbols.map((symbol) => [symbol.line, symbol.depth]), [[1, 1], [5, 2], [9, 3]]);
    if (language === 'python') assert.deepEqual(symbols.map((symbol) => [symbol.name, symbol.kind]), [['Worker', 'class'], ['run', 'method'], ['helper', 'function']]);
    if (language === 'go') assert.deepEqual(symbols.map((symbol) => [symbol.name, symbol.kind]), [['Worker', 'type'], ['Run', 'method'], ['main', 'function'], ['Runner', 'interface']]);
  });
}

test('M12 Markdown 支持 source 与 rendered 模式切换且保持脱敏', async (t) => {
  const { root } = fixture(t);
  put(root, 'guide.md', '# 标题\n\nAuthorization: Bearer supersecret_markdown_token_12345\n');
  const rendered = await buildFileQuickLook(root, 'guide.md', { mode: 'rendered' });
  assert.equal(rendered.ok, true);
  assert.equal(rendered.mode, 'rendered');
  assert.deepEqual(rendered.availableModes, ['source', 'rendered']);
  assert.equal(rendered.redacted, true);
  assert.equal(rendered.content.includes('supersecret_markdown_token_12345'), false);
  assert.deepEqual(rendered.symbols.map((s) => s.name), ['标题']);
});
test('M12 大纲最多三百项且不识别无关语言', () => {
  assert.equal(extractQuickLookSymbols(Array.from({ length: 400 }, (_, index) => `const value${index} = 1;`).join('\n'), 'typescript').length, 300);
  assert.deepEqual(extractQuickLookSymbols('普通文本', 'text'), []);
});

test('M12 JSON 先脱敏后格式化、再分页；非法 JSON 回退源码', async (t) => {
  const { root } = fixture(t);
  put(root, 'data.json', '{"name":"可见","password":"hidden_password_123","nested":{"count":2}}');
  const result = await buildFileQuickLook(root, 'data.json', { mode: 'rendered' });
  assert.equal(result.mode, 'rendered');
  assert.deepEqual(result.availableModes, ['source', 'rendered']);
  assert.equal(JSON.parse(result.content).password, '[REDACTED]');
  assert.equal(result.redacted, true);
  assert.equal(result.totalLines, 7);
  assert.deepEqual(result.symbols.map((symbol) => symbol.name), ['name', 'password', 'nested']);
  const page = await buildFileQuickLook(root, 'data.json', { mode: 'rendered', startLine: 2, endLine: 3 });
  assert.equal(page.content, result.content.split('\n').slice(1, 3).join('\n'));
  put(root, 'bad.json', '{bad json');
  const invalid = await buildFileQuickLook(root, 'bad.json', { mode: 'rendered' });
  assert.equal(invalid.ok, true);
  assert.equal(invalid.mode, 'source');
  assert.equal(invalid.content, '{bad json');
});

test('M12 RFC4180 引号、字段内逗号、转义、换行与精确截断', () => {
  const result = parseCsvPreview('\uFEFFname,note,extra\r\n"Alice, A","said ""hello""",\r\nBob,"line1\r\nline2",end\r\n', 1);
  assert.deepEqual(result.headers, ['name', 'note', 'extra']);
  assert.deepEqual(result.rows, [['Alice, A', 'said "hello"', '']]);
  assert.equal(result.totalRows, 2);
  assert.equal(result.truncated, true);
  assert.equal(parseCsvPreview('a,b\n1,"line1\nline2"').rows[0][1], 'line1\nline2');
  assert.deepEqual(parseCsvPreview('a\tb\n1\t2').rows, [['1', '2']]);
  assert.deepEqual(parseCsvPreview(''), { headers: [], rows: [], totalRows: 0, truncated: false });
  assert.equal(parseCsvPreview('h\na\nb\n').totalRows, 2);
  const many = 'h\n' + Array.from({ length: 550 }, (_, index) => index).join('\n');
  assert.equal(parseCsvPreview(many).rows.length, 100);
  assert.equal(parseCsvPreview(many, 9999).rows.length, 500);
  assert.equal(parseCsvPreview(many, 9999).totalRows, 550);
});

test('M12 CSV 与 TSV 快览表格逐单元格脱敏', async (t) => {
  const { root } = fixture(t);
  put(root, 'data.csv', 'name,note\nA,"api_key=hidden_csv_12345"\nB,"Bearer abcdefghijklmnop12345"');
  const csv = await buildFileQuickLook(root, 'data.csv', { mode: 'table' });
  assert.equal(csv.mode, 'table');
  assert.deepEqual(csv.availableModes, ['source', 'table']);
  assert.equal(csv.tableData.totalRows, 2);
  assert.equal(JSON.stringify(csv).includes('hidden_csv_12345'), false);
  assert.equal(JSON.stringify(csv).includes('abcdefghijklmnop12345'), false);
  put(root, 'data.tsv', 'name\tnote\nA\t"line1\nline2"');
  const tsv = await buildFileQuickLook(root, 'data.tsv', { mode: 'table' });
  assert.deepEqual(tsv.tableData.rows, [['A', 'line1\nline2']]);
});

test('M12 图片白名单严格校验魔数、大小与未知二进制', async (t) => {
  const { root } = fixture(t);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
  put(root, 'pixel.png', png);
  const image = await buildFileQuickLook(root, 'pixel.png');
  assert.equal(image.ok, true);
  assert.equal(image.mode, 'image');
  assert.equal(image.imageMime, 'image/png');
  assert.deepEqual(Buffer.from(image.imageDataUrl.split(',')[1], 'base64'), png);
  for (const [name, bytes, mime] of [['photo.jpg', Buffer.from([0xff, 0xd8, 0xff]), 'image/jpeg'], ['photo.jpeg', Buffer.from([0xff, 0xd8, 0xff]), 'image/jpeg'],
    ['animated.gif', Buffer.from('GIF89a'), 'image/gif'], ['pixel.webp', Buffer.from('RIFF1234WEBP'), 'image/webp']]) {
    put(root, name, bytes);
    const preview = await buildFileQuickLook(root, name);
    assert.equal(preview.imageMime, mime);
    assert.equal(preview.ok, true);
  }
  put(root, 'fake.png', 'not an image');
  const fake = await buildFileQuickLook(root, 'fake.png');
  assert.equal(fake.ok, false);
  assert.equal(fake.mode, 'locked');
  assert.deepEqual(fake.availableModes, ['locked']);
  assert.equal(fake.imageDataUrl, undefined);
  assert.match(fake.error, /魔数/);
  put(root, 'huge.png', Buffer.concat([png, Buffer.alloc(1_048_577 - png.length)]));
  const huge = await buildFileQuickLook(root, 'huge.png');
  assert.equal(huge.ok, false);
  assert.equal(huge.imageDataUrl, undefined);
  assert.match(huge.error, /1 MB/);
  put(root, 'binary.dat', Buffer.from([1, 0, 2]));
  const bin = await buildFileQuickLook(root, 'binary.dat');
  assert.equal(bin.ok, false);
  assert.equal(bin.binary, true);
  assert.equal(bin.mode, 'locked');
  assert.deepEqual(bin.availableModes, ['locked']);
});

test('M12 SVG 在生成图片数据前脱敏并移除内联脚本', async (t) => {
  const { root } = fixture(t);
  put(root, 'image.svg', '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)">\n<script>alert(1)</script>\n<text>api_key=svg_key_12345678</text>\n</svg>');
  const result = await buildFileQuickLook(root, 'image.svg');
  assert.equal(result.ok, true);
  assert.equal(result.imageMime, 'image/svg+xml');
  const svg = Buffer.from(result.imageDataUrl.split(',')[1], 'base64').toString('utf8');
  assert.equal(/script|onload|svg_key_12345678/.test(svg), false);
  assert.match(svg, /REDACTED/);
  assert.equal(result.content.includes('svg_key_12345678'), false);
  assert.deepEqual(result.availableModes, ['image', 'source']);
  put(root, 'bad.svg', '<svg>\0</svg>');
  assert.equal((await buildFileQuickLook(root, 'bad.svg')).imageDataUrl, undefined);
  put(root, 'not-svg.svg', '<html>text</html>');
  assert.equal((await buildFileQuickLook(root, 'not-svg.svg')).ok, false);
});

const gitEnv = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null',
  GIT_AUTHOR_NAME: 'Fixture', GIT_AUTHOR_EMAIL: 'fixture@example.invalid', GIT_COMMITTER_NAME: 'Fixture', GIT_COMMITTER_EMAIL: 'fixture@example.invalid' };
function git(root, args, input) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', timeout: 4000, windowsHide: true, env: gitEnv, input }).trim();
}
function snapshot(root, paths) {
  git(root, ['init', '--initial-branch=main']);
  git(root, ['add', '--', ...paths]);
  const head = git(root, ['commit-tree', git(root, ['write-tree'])], '差异测试基线\n');
  git(root, ['update-ref', 'refs/heads/main', head]);
}

test('M12 真实 Git 差异统计、单文件范围、无仓库降级', async (t) => {
  const { root } = fixture(t);
  put(root, 'notes.txt', 'old line\nkeep\n');
  put(root, 'other.txt', 'unchanged\n');
  snapshot(root, ['notes.txt', 'other.txt']);
  put(root, 'notes.txt', 'new line\nkeep\npassword=diff_password_12345\n');
  put(root, 'other.txt', 'other changes\n');
  const result = await buildFileQuickLook(root, 'notes.txt', { mode: 'diff' });
  assert.equal(result.mode, 'diff');
  assert.equal(result.gitDiff.available, true);
  assert.equal(result.gitDiff.changed, true);
  assert.equal(result.gitDiff.addedLines, 2);
  assert.equal(result.gitDiff.removedLines, 1);
  assert.equal(result.gitDiff.unifiedDiff.includes('diff_password_12345'), false);
  assert.equal(result.gitDiff.unifiedDiff.includes('other changes'), false);
  assert.equal(result.redacted, true);
  const plain = fixture(t);
  put(plain.root, 'plain.txt', '内容');
  assert.deepEqual((await buildFileQuickLook(plain.root, 'plain.txt', { includeDiff: true })).gitDiff,
    { available: false, changed: false, addedLines: 0, removedLines: 0, unifiedDiff: '' });
});

test('M12 差异中新增和删除的 PEM、续行凭据均脱敏', async (t) => {
  const { root } = fixture(t);
  const before = ['-----BEGIN PRIVATE KEY-----', 'OLD_PRIVATE_MATERIAL', '-----END PRIVATE KEY-----', 'Authorization: Bearer', 'old_bearer_1234567890', 'api_key=', 'old_key_1234567890'];
  const after = ['-----BEGIN PRIVATE KEY-----', 'NEW_PRIVATE_MATERIAL', '-----END PRIVATE KEY-----', 'Authorization: Bearer', 'new_bearer_1234567890', 'api_key=', 'new_key_1234567890'];
  put(root, 'notes.txt', before.join('\n') + '\n');
  snapshot(root, ['notes.txt']);
  put(root, 'notes.txt', after.join('\n') + '\n');
  const result = await buildFileQuickLook(root, 'notes.txt', { includeDiff: true });
  for (const fragment of ['OLD_PRIVATE', 'NEW_PRIVATE', 'old_bearer', 'new_bearer', 'old_key', 'new_key']) assert.equal(result.gitDiff.unifiedDiff.includes(fragment), false, fragment);
  assert.equal(result.gitDiff.addedLines, 3);
  assert.equal(result.gitDiff.removedLines, 3);
});

test('M12 嵌套子仓库 Git 差异、暂存变更与 clean 工作区最近提交自动回退', async (t) => {
  const outer = fixture(t);
  put(outer.root, '.gitignore', 'lanes/\n');
  put(outer.root, 'README.md', '# outer\n');
  snapshot(outer.root, ['.gitignore', 'README.md']);

  const nestedRoot = join(outer.root, 'lanes', 'service-a');
  put(nestedRoot, 'src/App.java', 'class App {\n  String ok = "v1";\n}\n');
  snapshot(nestedRoot, ['src/App.java']);

  // 1. 嵌套子仓库中同时存在已暂存与未暂存修改时，应基于子仓库根查到完整工作区差异。
  put(nestedRoot, 'src/App.java', 'class App {\n  String ok = "v2";\n  String extra = "staged";\n}\n');
  git(nestedRoot, ['add', 'src/App.java']);
  const staged = await buildFileQuickLook(outer.root, 'lanes/service-a/src/App.java', { mode: 'diff' });
  assert.equal(staged.gitDiff.available, true);
  assert.equal(staged.gitDiff.changed, true);
  assert.equal(staged.gitDiff.source, 'working');
  assert.equal(staged.gitDiff.addedLines, 2);
  assert.equal(staged.gitDiff.removedLines, 1);

  // 2. 提交后工作区 clean，自动回退展示该文件最近一次提交的差异，且提交内凭据同样脱敏。
  put(nestedRoot, 'src/App.java', 'class App {\n  String ok = "v2";\n  String secret = "password=nested_secret_12345";\n}\n');
  git(nestedRoot, ['add', 'src/App.java']);
  const parent = git(nestedRoot, ['rev-parse', 'HEAD']);
  const nextHead = git(nestedRoot, ['commit-tree', git(nestedRoot, ['write-tree']), '-p', parent], '更新 App\n');
  git(nestedRoot, ['update-ref', 'refs/heads/main', nextHead]);
  const shortHash = git(nestedRoot, ['rev-parse', '--short', 'HEAD']);

  const fallback = await buildFileQuickLook(outer.root, 'lanes/service-a/src/App.java', { mode: 'diff' });
  assert.equal(fallback.gitDiff.available, true);
  assert.equal(fallback.gitDiff.changed, true);
  assert.equal(fallback.gitDiff.source, 'commit');
  assert.equal(fallback.gitDiff.commitHash, shortHash);
  assert.equal(fallback.gitDiff.addedLines, 2);
  assert.equal(fallback.gitDiff.removedLines, 1);
  assert.equal(fallback.gitDiff.unifiedDiff.includes('nested_secret_12345'), false);
  assert.equal(fallback.redacted, true);

  // 3. 外层仓库中被忽略且从未提交过的普通文件应返回 changed: false。
  put(outer.root, 'lanes/untracked.txt', 'hello\n');
  const untracked = await buildFileQuickLook(outer.root, 'lanes/untracked.txt', { includeDiff: true });
  assert.deepEqual(untracked.gitDiff, { available: true, changed: false, addedLines: 0, removedLines: 0, unifiedDiff: '' });
});

test('M12 分区自定义 Emoji 图标与项目样式 projectStyles 持久化、清洗及控制动作落盘', async (t) => {
  const { temp } = fixture(t);
  const dataDir = join(temp, 'tax-icons');

  // 1. createFolder / renameFolder 持久化多码点 Emoji、清洗控制字符并支持空串清除
  const created = createFolder(freeze(empty()), { projectKey: 'proj-1', name: '线上排查', color: '#007AFF', icon: '🌐\u0007' });
  assert.equal(created.folder.icon, '🌐');
  const updated = renameFolder(freeze(created.store), created.folder.id, '线上排查', '#34C759', '🗄️');
  assert.equal(updated.folder.icon, '🗄️');
  assert.equal(updated.folder.color, '#34C759');
  const cleared = renameFolder(freeze(updated.store), created.folder.id, '线上排查', '', '');
  assert.equal(cleared.folder.icon, undefined);
  assert.equal(cleared.folder.color, undefined);

  // 2. setProjectStyle 设置、更新、清空与防原型污染键
  const styled1 = setProjectStyle(freeze(updated.store), 'proj-1', { icon: '💼', color: '#5856D6' });
  assert.deepEqual(styled1.style, { icon: '💼', color: '#5856D6' });
  saveTaxonomyStore(dataDir, styled1.store);
  const reloaded = loadTaxonomyStore(dataDir);
  assert.equal(reloaded.folders[0].icon, '🗄️');
  assert.deepEqual(reloaded.projectStyles?.['proj-1'], { icon: '💼', color: '#5856D6' });

  const styledCleared = setProjectStyle(freeze(reloaded), 'proj-1', { icon: '', color: '' });
  assert.equal(styledCleared.style, null);
  assert.equal(styledCleared.store.projectStyles, undefined);
  assert.throws(() => setProjectStyle(freeze(reloaded), '__proto__', { icon: '🚀' }), /invalid_project_key/);

  // 3. control-actions 端到端验证 set_project_style 与 rename_folder(icon)
  const stubSessions = { updateSessionAnnotations: async () => ({ ok: true }) };
  const res1 = await controlTaxonomy(dataDir, { action: 'set_project_style', projectKey: 'proj-2', icon: '🚀', color: '#FF9500' }, stubSessions);
  assert.equal(res1.ok, true);
  assert.deepEqual(loadTaxonomyStore(dataDir).projectStyles?.['proj-2'], { icon: '🚀', color: '#FF9500' });

  const res2 = await controlTaxonomy(dataDir, { action: 'rename_folder', folderId: created.folder.id, name: '新名', icon: '⚡' }, stubSessions);
  assert.equal(res2.ok, true);
  assert.equal(loadTaxonomyStore(dataDir).folders.find((f) => f.id === created.folder.id)?.icon, '⚡');
});
