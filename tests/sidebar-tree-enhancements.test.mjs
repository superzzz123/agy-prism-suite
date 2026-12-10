import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

const savedSidecarEnv = {
  AGY_PRISM_SIDECAR_NO_AUTOSTART: process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART,
  AGY_PRISM_NO_AUTO_RELAUNCH: process.env.AGY_PRISM_NO_AUTO_RELAUNCH
};
process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = '1';
process.env.AGY_PRISM_NO_AUTO_RELAUNCH = '1';
test.after(() => {
  for (const [k, v] of Object.entries(savedSidecarEnv)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

async function importTs(relPath) {
  const dir = mkdtempSync(join(tmpdir(), 'agy-tree-f1-'));
  const outFile = join(dir, 'mod.mjs');
  await build({
    entryPoints: [join(rootDir, relPath)],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: outFile
  });
  const mod = await import(pathToFileURL(outFile).href);
  return { mod, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

test('F1.1 新增分区默认排在同级第一位置，已有兄弟顺延不撞车，且支持 removeSessionTaxonomy', async () => {
  const { mod, cleanup } = await importTs('src/core/session-taxonomy.ts');
  try {
    let store = { version: 1, updatedAtMs: 0, folders: [], tags: [], autoRules: [], sessions: {}, orderMap: {} };
    const a = mod.createFolder(store, { projectKey: 'proj-1', name: '分区 A' });
    store = a.store;
    const b = mod.createFolder(store, { projectKey: 'proj-1', name: '分区 B' });
    store = b.store;
    const c = mod.createFolder(store, { projectKey: 'proj-1', name: '分区 C' });
    store = c.store;

    const ordered = store.folders
      .filter((f) => f.projectKey === 'proj-1' && f.parentId === null)
      .sort(mod.compareFolders)
      .map((f) => [f.name, f.sortOrder]);
    assert.deepEqual(ordered, [['分区 C', 0], ['分区 B', 1], ['分区 A', 2]]);

    // 子分区同样默认排首位
    const sub1 = mod.createFolder(store, { projectKey: 'proj-1', parentId: c.folder.id, name: '子1' });
    store = sub1.store;
    const sub2 = mod.createFolder(store, { projectKey: 'proj-1', parentId: c.folder.id, name: '子2' });
    store = sub2.store;
    const orderedSubs = store.folders
      .filter((f) => f.parentId === c.folder.id)
      .sort(mod.compareFolders)
      .map((f) => [f.name, f.sortOrder]);
    assert.deepEqual(orderedSubs, [['子2', 0], ['子1', 1]]);

    // 永久删除会话后清理本地归属与 orderMap
    store = mod.assignSessionTaxonomy(store, 'conv-1', { projectKey: 'proj-1', folderId: c.folder.id }).store;
    store = mod.assignSessionTaxonomy(store, 'conv-2', { projectKey: 'proj-1', folderId: c.folder.id }).store;
    store = mod.reorderSessionsInFolder(store, c.folder.id, ['conv-1', 'conv-2']);
    const removed = mod.removeSessionTaxonomy(store, ['conv-1']);
    assert.deepEqual(removed.removedIds, ['conv-1']);
    assert.equal(Object.hasOwn(removed.store.sessions, 'conv-1'), false);
    assert.deepEqual(removed.store.orderMap[c.folder.id], ['conv-2']);
  } finally {
    cleanup();
  }
});

test('F1.3 空白会话跨分区原地迁移防空壳 + 跨项目清理空壳 + F1.4 官方永久删除 delete_conversations', async () => {
  const sidecarMod = await importTs('src/cdp-layer/sidecar.ts');
  const taxMod = await importTs('src/core/session-taxonomy.ts');
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-sidecar-f1-'));
  try {
    const tax = taxMod.mod;
    let store = { version: 1, updatedAtMs: 0, folders: [], tags: [], autoRules: [], sessions: {}, orderMap: {} };
    const fA = tax.createFolder(store, { projectKey: 'proj-alpha', name: '需求 A' });
    store = fA.store;
    const fB = tax.createFolder(store, { projectKey: 'proj-alpha', name: '需求 B' });
    store = fB.store;
    const fOther = tax.createFolder(store, { projectKey: 'proj-beta', name: '项目 B 分区' });
    store = fOther.store;
    tax.saveTaxonomyStore(dataDir, store);

    let seq = 0;
    const createdCalls = [];
    const updatedCalls = [];
    const deletedCalls = [];
    const replies = [];
    const summariesMap = new Map([
      ['existing-alpha', { conversationId: 'existing-alpha', title: '旧对话', lastModifiedMs: 1000, stepCount: 4, parentConversationId: '', projectId: 'proj-alpha', workspacePaths: ['/work/alpha'], projectLabel: 'Alpha' }],
      ['existing-beta', { conversationId: 'existing-beta', title: 'Beta对话', lastModifiedMs: 2000, stepCount: 3, parentConversationId: '', projectId: 'proj-beta', workspacePaths: ['/work/beta'], projectLabel: 'Beta' }]
    ]);

    const ctx = {
      docGen: 'doc-1',
      mainContextId: 1,
      dataDir,
      getCurrentDocument: () => ({ docGen: 'doc-1', mainContextId: 1 }),
      send: (_method, params) => {
        const expr = String(params?.expression || '');
        const idx = expr.indexOf('?.(');
        if (idx >= 0) replies.push(JSON.parse(expr.slice(idx + 3, -1)));
        return 1;
      },
      analyticsService: {
        readSummariesMap: () => summariesMap,
        resolveSessionWorkspaceDir: () => '/work/alpha',
        listRecentWorkspaces: () => [{ name: 'Alpha', path: '/work/alpha', projectId: 'proj-alpha' }]
      },
      searchService: {
        listSessions: async () => [],
        createConversation: async (opts) => {
          seq++;
          createdCalls.push(opts);
          return { ok: true, conversationId: `blank-cid-${seq}` };
        },
        updateSessionAnnotations: async (cid, patch) => {
          updatedCalls.push({ cid, patch });
          return { ok: true };
        },
        deleteConversation: async (cid) => {
          deletedCalls.push(cid);
          return { ok: true };
        }
      }
    };

    const callBridge = async (type, payload = {}) => {
      const before = replies.length;
      await sidecarMod.mod.dispatchLayer2BridgeMessage({ docGen: 'doc-1', type, requestId: `req-${before + 1}`, ...payload }, ctx);
      return replies.slice(before).find((r) => r.requestId === `req-${before + 1}`);
    };

    // 1. 在分区 A 新建空白会话
    const r1 = await callBridge('create_conversation', { projectKey: 'proj-alpha', folderId: fA.folder.id });
    assert.equal(r1.ok, true);
    assert.equal(r1.conversationId, 'blank-cid-1');
    assert.equal(r1.reused, undefined);
    assert.equal(createdCalls.length, 1);

    // 2. 不输入任何内容，直接去同项目分区 B 点新建 -> 必须原地迁移 blank-cid-1，不制造第二个空壳！
    const r2 = await callBridge('create_conversation', {
      projectKey: 'proj-alpha',
      folderId: fB.folder.id,
      activeConversationId: 'blank-cid-1'
    });
    assert.equal(r2.ok, true);
    assert.equal(r2.reused, true);
    assert.equal(r2.relocated, true);
    assert.equal(r2.conversationId, 'blank-cid-1', '同项目未输入空白会话应原地迁移到分区 B 而非重复创建');
    assert.equal(r2.folderId, fB.folder.id);
    assert.equal(createdCalls.length, 1, '绝不应额外调用 CreateConversation');
    assert.equal(tax.loadTaxonomyStore(dataDir).sessions['blank-cid-1']?.folderId, fB.folder.id);

    // 3. 不输入任何内容，切到跨项目 proj-beta 分区点新建 -> 应清理旧空壳预绑定并为 proj-beta 建新会话且传 /work/beta
    const r3 = await callBridge('create_conversation', {
      projectKey: 'proj-beta',
      folderId: fOther.folder.id,
      activeConversationId: 'blank-cid-1',
      workspaceUri: '/work/alpha'
    });
    assert.equal(r3.ok, true);
    assert.equal(r3.conversationId, 'blank-cid-2');
    assert.equal(createdCalls.length, 2);
    assert.equal(createdCalls[1].workspaceUri, '/work/beta', '跨项目新建会话应自动解析目标项目真实工作区路径');
    assert.equal(Object.hasOwn(tax.loadTaxonomyStore(dataDir).sessions, 'blank-cid-1'), false, '跨项目切换后旧零输入空壳预绑定应已清除');

    // 4. 官方永久删除 delete_conversations：调用 DeleteConversation 并同步清理本地归属
    const delRes = await callBridge('delete_conversations', { conversationIds: ['blank-cid-2'] });
    assert.equal(delRes.ok, true);
    assert.deepEqual(delRes.deletedIds, ['blank-cid-2']);
    assert.ok(deletedCalls.includes('blank-cid-2'));
    assert.equal(Object.hasOwn(tax.loadTaxonomyStore(dataDir).sessions, 'blank-cid-2'), false);
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
    sidecarMod.cleanup();
    taxMod.cleanup();
  }
});

test('F1.2 全部展开/折叠、F1.4 永久删除菜单与 F1.5 Ctrl/Shift 批量调分区 UI 接线契约', () => {
  const switcherSrc = readFileSync(join(rootDir, 'src/cdp-layer/sidebar-switcher.ts'), 'utf8');
  const ctxMenuSrc = readFileSync(join(rootDir, 'src/cdp-layer/context-menus.ts'), 'utf8');
  const clientSrc = readFileSync(join(rootDir, 'src/cdp-layer/injected-client.ts'), 'utf8');

  assert.match(switcherSrc, /data-tree-action="expand-all"/, '分区树顶栏必须提供全部展开按钮');
  assert.match(switcherSrc, /data-tree-action="collapse-all"/, '分区树顶栏必须提供全部折叠按钮');
  assert.match(switcherSrc, /setAllTreeNodesOpen\s*\(/, 'SidebarSwitcherController 必须实现全局全部展开/折叠方法');
  assert.match(switcherSrc, /data-tree-batch-folder/, '多选操作栏必须提供直接批量调整分区的目标分区选择器');
  assert.match(switcherSrc, /data-tree-action="batch-move-folder"/, '多选操作栏必须支持一键批量移至目标分区');
  assert.match(switcherSrc, /data-tree-action="confirm-batch-delete"/, '多选操作栏永久删除必须包含原地二次确认');
  assert.match(switcherSrc, /selectedConversationIds/, '多选状态下右键会话必须把全部已选 ID 传递给上下文菜单');

  assert.match(ctxMenuSrc, /buildBatchSidebarMenu\s*\(/, '右键菜单必须支持 Ctrl/Shift 多选后的批量操作菜单');
  assert.match(ctxMenuSrc, /openInlineConfirmDialog\s*\(/, '永久删除必须经过就近二次确认框防误删');
  assert.match(ctxMenuSrc, /Delete Permanently/, '单条与批量右键菜单必须包含永久删除项');

  assert.match(clientSrc, /case 'delete_conversations_result':/, 'injected-client 必须接通 delete_conversations_result 响应');
  assert.match(clientSrc, /result\.relocated/, 'injected-client 必须区分提示空白会话跨分区原地迁移');
});

test('P0-3: 跨项目新建会话绝不静默删除已有未发言会话、已加标签空壳或超期草稿空壳', async (t) => {
  const sidecarMod = await importTs('src/cdp-layer/sidecar.ts');
  const taxMod = await importTs('src/core/session-taxonomy.ts');
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-p03-blank-guard-'));
  let now = 1_700_000_000_000;
  t.mock.method(Date, 'now', () => now);
  try {
    const tax = taxMod.mod;
    let store = tax.loadTaxonomyStore(dataDir);
    const fAlpha = tax.createFolder(store, { projectKey: 'proj-alpha', name: 'Alpha 分区' });
    store = fAlpha.store;
    const fAlpha2 = tax.createFolder(store, { projectKey: 'proj-alpha', name: 'Alpha 分区 2' });
    store = fAlpha2.store;
    const fAlpha3 = tax.createFolder(store, { projectKey: 'proj-alpha', name: 'Alpha 分区 3' });
    store = fAlpha3.store;
    const fBeta = tax.createFolder(store, { projectKey: 'proj-beta', name: 'Beta 分区' });
    store = fBeta.store;
    const tagRes = tax.upsertTag(store, { name: '草稿中', color: '#3b82f6' });
    store = tagRes.store;
    // 用户此前已经存在、且归入 Alpha 分区的未发言会话（从未进入 recentEmptyCreatedByDir）
    store = tax.assignSessionTaxonomy(store, 'user-existing-empty-a', {
      folderId: fAlpha.folder.id,
      projectKey: 'proj-alpha'
    }).store;
    tax.saveTaxonomyStore(dataDir, store);

    let seq = 0;
    const deletedCalls = [];
    const replies = [];
    const summariesMap = new Map([
      ['user-existing-empty-a', { conversationId: 'user-existing-empty-a', title: '', preview: '', lastModifiedMs: now - 60_000, stepCount: 0, parentConversationId: '', projectId: 'proj-alpha', workspacePaths: ['/work/alpha'], projectLabel: 'Alpha' }],
      ['existing-beta', { conversationId: 'existing-beta', title: 'Beta对话', lastModifiedMs: now - 30_000, stepCount: 2, parentConversationId: '', projectId: 'proj-beta', workspacePaths: ['/work/beta'], projectLabel: 'Beta' }]
    ]);

    const ctx = {
      docGen: 'doc-p03',
      mainContextId: 1,
      dataDir,
      getCurrentDocument: () => ({ docGen: 'doc-p03', mainContextId: 1 }),
      send: (_method, params) => {
        const expr = String(params?.expression || '');
        const idx = expr.indexOf('?.(');
        if (idx >= 0) replies.push(JSON.parse(expr.slice(idx + 3, -1)));
        return 1;
      },
      analyticsService: {
        readSummariesMap: () => summariesMap,
        resolveSessionWorkspaceDir: () => '/work/alpha',
        listRecentWorkspaces: () => [{ name: 'Alpha', path: '/work/alpha', projectId: 'proj-alpha' }]
      },
      searchService: {
        listSessions: async () => [],
        createConversation: async () => ({ ok: true, conversationId: `new-cid-${++seq}` }),
        updateSessionAnnotations: async () => ({ ok: true }),
        deleteConversation: async (cid) => {
          deletedCalls.push(cid);
          return { ok: true };
        }
      }
    };

    const callBridge = async (type, payload = {}) => {
      const before = replies.length;
      await sidecarMod.mod.dispatchLayer2BridgeMessage({ docGen: 'doc-p03', type, requestId: `req-${before + 1}`, ...payload }, ctx);
      return replies.slice(before).find((r) => r.requestId === `req-${before + 1}`);
    };

    // 1. 停留在项目 A 已有未发言会话，点击项目 B 新建 -> 绝不删除 user-existing-empty-a，也保留其分区归属
    const r1 = await callBridge('create_conversation', {
      projectKey: 'proj-beta',
      folderId: fBeta.folder.id,
      activeConversationId: 'user-existing-empty-a'
    });
    assert.equal(r1.ok, true);
    assert.equal(deletedCalls.includes('user-existing-empty-a'), false, '绝不可静默删除非近期创建的已有未发言会话');
    assert.equal(
      tax.loadTaxonomyStore(dataDir).sessions['user-existing-empty-a']?.folderId,
      fAlpha.folder.id,
      '已有未发言会话的分区归属必须完整保留'
    );

    // 2. 在项目 A 的空分区 fAlpha2 刚新建空白会话 new-cid-2，用户给它贴上标签后立刻切到项目 B 新建 -> 绝不删除 new-cid-2
    const createdTagged = await callBridge('create_conversation', {
      projectKey: 'proj-alpha',
      folderId: fAlpha2.folder.id
    });
    assert.equal(createdTagged.conversationId, 'new-cid-2');
    let taggedStore = tax.loadTaxonomyStore(dataDir);
    taggedStore = tax.assignSessionTaxonomy(taggedStore, 'new-cid-2', {
      folderId: fAlpha2.folder.id,
      tags: [tagRes.tag.id]
    }).store;
    tax.saveTaxonomyStore(dataDir, taggedStore);
    summariesMap.set('new-cid-2', {
      conversationId: 'new-cid-2', title: '', preview: '', lastModifiedMs: now, stepCount: 0,
      parentConversationId: '', projectId: 'proj-alpha', workspacePaths: ['/work/alpha'], projectLabel: 'Alpha'
    });

    const r2 = await callBridge('create_conversation', {
      projectKey: 'proj-beta',
      folderId: fBeta.folder.id,
      activeConversationId: 'new-cid-2'
    });
    assert.equal(r2.ok, true);
    assert.equal(deletedCalls.includes('new-cid-2'), false, '用户已贴标签的未发言会话绝不可被静默删除');
    assert.deepEqual(tax.loadTaxonomyStore(dataDir).sessions['new-cid-2']?.tags, [tagRes.tag.id]);

    // 3. 在项目 A 的空分区 fAlpha3 刚新建空白会话，过了 20 秒（超过 15s TTL，用户正在输入框写草稿）后切到项目 B 新建 -> 绝不删除
    const createdStale = await callBridge('create_conversation', {
      projectKey: 'proj-alpha',
      folderId: fAlpha3.folder.id
    });
    const staleCid = createdStale.conversationId;
    summariesMap.set(staleCid, {
      conversationId: staleCid, title: '', preview: '', lastModifiedMs: now, stepCount: 0,
      parentConversationId: '', projectId: 'proj-alpha', workspacePaths: ['/work/alpha'], projectLabel: 'Alpha'
    });
    now += 20_000;

    const r3 = await callBridge('create_conversation', {
      projectKey: 'proj-beta',
      folderId: fBeta.folder.id,
      activeConversationId: staleCid
    });
    assert.equal(r3.ok, true);
    assert.equal(deletedCalls.includes(staleCid), false, '超过 15 秒窗口的未发言会话绝不可被静默删除');
    assert.equal(tax.loadTaxonomyStore(dataDir).sessions[staleCid]?.folderId, fAlpha3.folder.id);
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
    sidecarMod.cleanup();
    taxMod.cleanup();
  }
});
