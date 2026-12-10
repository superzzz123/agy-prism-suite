import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import * as esbuild from 'esbuild';

process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = '1';
process.env.AGY_PRISM_NO_AUTO_RELAUNCH = '1';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

function encodeVarint(value) {
  const bytes = [];
  let v = BigInt(value);
  while (v >= 0x80n) {
    bytes.push(Number((v & 0x7fn) | 0x80n));
    v >>= 7n;
  }
  bytes.push(Number(v));
  return Buffer.from(bytes);
}
function encodeLenField(fieldNo, payload) {
  const buf = typeof payload === 'string' ? Buffer.from(payload, 'utf8') : Buffer.from(payload);
  return Buffer.concat([encodeVarint((fieldNo << 3) | 2), encodeVarint(buf.length), buf]);
}
function encodeVarintField(fieldNo, value) {
  return Buffer.concat([encodeVarint((fieldNo << 3) | 0), encodeVarint(value)]);
}

async function loadModules() {
  const outDir = mkdtempSync(join(tmpdir(), 'agy-f4-fork-ui-'));
  await esbuild.build({
    entryPoints: [
      join(repoRoot, 'src/core/sqlite-analytics.ts'),
      join(repoRoot, 'src/core/session-taxonomy.ts'),
      join(repoRoot, 'src/cdp-layer/sidecar.ts'),
      join(repoRoot, 'src/cdp-layer/sidebar-switcher.ts'),
      join(repoRoot, 'src/cdp-layer/prism-fx.ts'),
      join(repoRoot, 'src/i18n/host-registry.ts'),
      join(repoRoot, 'src/i18n/locales/host-zh-CN.ts'),
      join(repoRoot, 'src/i18n/locales/host-zh-TW.ts')
    ],
    outdir: outDir,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    outExtension: { '.js': '.mjs' }
  });
  return {
    analytics: await import(pathToFileURL(join(outDir, 'core/sqlite-analytics.mjs')).href),
    taxonomy: await import(pathToFileURL(join(outDir, 'core/session-taxonomy.mjs')).href),
    sidecar: await import(pathToFileURL(join(outDir, 'cdp-layer/sidecar.mjs')).href),
    switcher: await import(pathToFileURL(join(outDir, 'cdp-layer/sidebar-switcher.mjs')).href),
    prismFx: await import(pathToFileURL(join(outDir, 'cdp-layer/prism-fx.mjs')).href),
    hostReg: await import(pathToFileURL(join(outDir, 'i18n/host-registry.mjs')).href),
    zhCN: await import(pathToFileURL(join(outDir, 'i18n/locales/host-zh-CN.mjs')).href),
    zhTW: await import(pathToFileURL(join(outDir, 'i18n/locales/host-zh-TW.mjs')).href),
    cleanup: () => rmSync(outDir, { recursive: true, force: true })
  };
}

test('F4 Fork 自动继承父分区与标签、极速筛选、29px 溢出修复与简繁词条翻译', async () => {
  const mods = await loadModules();
  const sandbox = mkdtempSync(join(tmpdir(), 'agy-f4-box-'));
  const agyDir = join(sandbox, 'antigravity');
  const dataDir = join(sandbox, 'plugin-data');
  mkdirSync(join(agyDir, 'conversations'), { recursive: true });
  mkdirSync(dataDir, { recursive: true });

  try {
    const projectId = '11111111-1111-4111-8111-111111111111';
    const parentCid = 'aaaaaaaa-1111-4111-8111-111111111111';
    const forkAutoCid = 'bbbbbbbb-2222-4222-8222-222222222222';
    const forkManualCid = 'cccccccc-3333-4333-8333-333333333333';

    const db = new DatabaseSync(join(agyDir, 'conversation_summaries.db'));
    db.exec(`
      CREATE TABLE conversation_summaries (
        conversation_id TEXT PRIMARY KEY,
        title TEXT,
        last_modified_time TEXT,
        step_count INTEGER,
        parent_conversation_id TEXT,
        project_id TEXT,
        workspace_uris TEXT,
        raw_summary BLOB
      );
    `);
    const ins = db.prepare('INSERT INTO conversation_summaries VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    ins.run(parentCid, '父方案探索', new Date(Date.now() - 60_000).toISOString(), 12, '', projectId, '[]', encodeVarintField(29, 1));
    ins.run(forkAutoCid, '自动继承分支', new Date(Date.now() - 20_000).toISOString(), 14, '', projectId, '[]', encodeLenField(24, parentCid));
    ins.run(forkManualCid, '手动移区分支', new Date().toISOString(), 16, '', projectId, '[]', encodeLenField(24, parentCid));
    db.close();

    // 初始化两个分区：父会话在 folderA 且带 tag-core；forkManualCid 手工放在 folderB
    let store = mods.taxonomy.loadTaxonomyStore(dataDir);
    const fA = mods.taxonomy.createFolder(store, { projectKey: projectId, name: '核心架构' });
    store = fA.store;
    const fB = mods.taxonomy.createFolder(store, { projectKey: projectId, name: '实验区' });
    store = fB.store;
    store = mods.taxonomy.assignSessionTaxonomy(store, parentCid, { folderId: fA.folder.id, tags: ['tag-core'] }).store;
    store = mods.taxonomy.assignSessionTaxonomy(store, forkManualCid, { folderId: fB.folder.id, tags: ['tag-exp'] }).store;
    mods.taxonomy.saveTaxonomyStore(dataDir, store);

    const analytics = new mods.analytics.SqliteAnalyticsService(agyDir, dataDir);
    const officialSessions = [
      { conversationId: parentCid, title: '父方案探索', lastModifiedMs: Date.now() - 60_000, stepCount: 12, preview: '', workspace: 'Demo', projectId, isSubagent: false, pinned: false, starred: false, archived: false },
      { conversationId: forkAutoCid, title: '自动继承分支', lastModifiedMs: Date.now() - 20_000, stepCount: 14, preview: '', workspace: 'Demo', projectId, isSubagent: false, pinned: false, starred: false, archived: false },
      { conversationId: forkManualCid, title: '手动移区分支', lastModifiedMs: Date.now(), stepCount: 16, preview: '', workspace: 'Demo', projectId, isSubagent: false, pinned: false, starred: false, archived: false }
    ];

    let capturedPayload = null;
    const ctx = {
      docGen: 'doc-f4',
      mainContextId: 1,
      getCurrentDocument: () => ({ docGen: 'doc-f4', mainContextId: 1 }),
      send: (_method, params) => {
        const expr = String(params?.expression || '');
        const m = expr.match(/window\.__agyPrismLayer2RunAction\?\.\((.*)\)$/);
        if (m) capturedPayload = JSON.parse(m[1]);
        return 1;
      },
      dataDir,
      analyticsService: analytics,
      searchService: {
        listSessions: async () => officialSessions,
        updateSessionAnnotations: async () => ({ ok: true }),
        createConversation: async () => ({ ok: true })
      }
    };

    await mods.sidecar.dispatchLayer2BridgeMessage(
      { docGen: 'doc-f4', requestId: 'req-f4-1', type: 'list_switcher_sessions', skipFiles: true },
      ctx
    );

    assert.equal(capturedPayload?.data?.ok, true);
    const list = capturedPayload.data.sessions;
    const autoFork = list.find((s) => s.conversationId === forkAutoCid);
    const manualFork = list.find((s) => s.conversationId === forkManualCid);
    const parent = list.find((s) => s.conversationId === parentCid);

    assert.equal(autoFork?.folderId, fA.folder.id, '新建 Fork 应自动继承父会话分区');
    assert.deepEqual(autoFork?.tags, ['tag-core'], '新建 Fork 应自动继承父会话标签');
    assert.equal(autoFork?.forkedFromConversationId, parentCid);
    assert.equal(manualFork?.folderId, fB.folder.id, '已手工移区的 Fork 不得被父分区覆盖');
    assert.equal(parent?.childForkIds?.length, 2, '父会话应透出全部子分支 ID');

    // 2. 验证极速切换器 !forked 与 !worktree 过滤
    const mockSessions = [
      { conversationId: parentCid, title: '父会话', projectKey: projectId, updatedAtMs: 100 },
      { conversationId: forkAutoCid, title: '分支 A', projectKey: projectId, forkedFromConversationId: parentCid, updatedAtMs: 200 },
      { conversationId: forkManualCid, title: '分支 B', projectKey: projectId, forkedFromConversationId: parentCid, worktreeBranch: 'feat/wt-1', updatedAtMs: 300 }
    ];
    const forkedOnly = mods.switcher.filterAndRankSessions(mockSessions, null, '!forked', projectId);
    assert.equal(forkedOnly.length, 2);
    const wtOnly = mods.switcher.filterAndRankSessions(mockSessions, null, '!worktree', projectId);
    assert.equal(wtOnly.length, 1);
    assert.equal(wtOnly[0].conversationId, forkManualCid);

    // 3. 验证 29px Forked from 顶栏防溢出 CSS 在自定义主题与跟随宿主原色（host）下均生效
    const cssObsidian = mods.prismFx.buildFullHostThemeCss('obsidian', 'prism', true);
    const cssHost = mods.prismFx.buildFullHostThemeCss('host', 'prism', false);
    assert.match(cssObsidian, /\[data-testid="conversation-view"\]\s*>\s*div\.self-stretch\.min-h-0/);
    assert.match(cssObsidian, /flex-direction:\s*column/);
    assert.match(cssHost, /\[data-testid="conversation-view"\]\s*>\s*div\.self-stretch\.min-h-0/);

    // 4. 验证 v2.39 Fork 简/繁词条与动态模板
    assert.equal(mods.hostReg.translateHostText('Fork from here', mods.zhCN.HOST_LOCALE_ZH_CN), '从此轮创建分支');
    assert.equal(mods.hostReg.translateHostText('Forked from Auth Refactor', mods.zhCN.HOST_LOCALE_ZH_CN), '分支自 Auth Refactor');
    assert.equal(mods.hostReg.translateHostText('Fork in Git worktree', mods.zhTW.HOST_LOCALE_ZH_TW), '在 Git Worktree 建立分支');
    assert.equal(mods.hostReg.translateHostText('Forked from Auth Refactor', mods.zhTW.HOST_LOCALE_ZH_TW), '分支自 Auth Refactor');
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
    mods.cleanup();
  }
});
