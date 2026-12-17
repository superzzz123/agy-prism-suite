import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

const savedEnv = {
  AGY_PRISM_SIDECAR_NO_AUTOSTART: process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART,
  AGY_PRISM_NO_AUTO_RELAUNCH: process.env.AGY_PRISM_NO_AUTO_RELAUNCH
};
process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = '1';
process.env.AGY_PRISM_NO_AUTO_RELAUNCH = '1';
test.after(() => {
  for (const [k, v] of Object.entries(savedEnv)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

async function importTs(relPath) {
  const dir = mkdtempSync(join(tmpdir(), 'agy-fold-mod-'));
  const outFile = join(dir, 'mod.mjs');
  await build({
    entryPoints: [join(rootDir, relPath)],
    bundle: true,
    format: 'esm',
    platform: 'node',
    external: ['node:sqlite'],
    outfile: outFile
  });
  const mod = await import(pathToFileURL(outFile).href);
  return { mod, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

test('后端分区折叠态持久化：setFoldersCollapsed 批量写入、无变更零写盘、防原型污染与 Sidecar 桥接', async () => {
  const taxMod = await importTs('src/core/session-taxonomy.ts');
  const ctrlMod = await importTs('src/core/control-actions.ts');
  const sidecarMod = await importTs('src/cdp-layer/sidecar.ts');
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-fold-data-'));

  try {
    const tax = taxMod.mod;
    const ctrl = ctrlMod.mod;
    let store = tax.loadTaxonomyStore(dataDir);
    const createdA = tax.createFolder(store, { projectKey: 'proj-1', name: '分区 A' });
    const createdB = tax.createFolder(createdA.store, { projectKey: 'proj-1', name: '分区 B' });
    store = createdB.store;
    assert.equal(createdA.folder.collapsed, false);
    assert.equal(createdB.folder.collapsed, false);
    tax.saveTaxonomyStore(dataDir, store);

    // 1. 纯函数校验：忽略未知 ID 与危险键，无变化返回原引用
    const noop = tax.setFoldersCollapsed(store, { [createdA.folder.id]: false, missing: true, __proto__: true });
    assert.equal(noop.store, store);
    assert.deepEqual(noop.changedIds, []);

    // 2. controlTaxonomy 批量持久化折叠状态到磁盘
    const stubSessions = { updateSessionAnnotations: async () => ({ ok: true }) };
    const res1 = await ctrl.controlTaxonomy(dataDir, {
      action: 'set_folders_collapsed',
      collapsedById: { [createdA.folder.id]: true, [createdB.folder.id]: false, missing: true }
    }, stubSessions);
    assert.equal(res1.ok, true);
    assert.deepEqual(res1.changedIds, [createdA.folder.id]);
    const reloaded1 = tax.loadTaxonomyStore(dataDir);
    assert.equal(reloaded1.folders.find((f) => f.id === createdA.folder.id)?.collapsed, true);
    assert.equal(reloaded1.folders.find((f) => f.id === createdB.folder.id)?.collapsed, false);

    // 3. 重复提交相同状态不改写 updatedAtMs，非法值报错
    const prevUpdatedAt = reloaded1.updatedAtMs;
    const resNoop = await ctrl.controlTaxonomy(dataDir, {
      action: 'set_folders_collapsed',
      collapsedById: { [createdA.folder.id]: true }
    }, stubSessions);
    assert.equal(resNoop.ok, true);
    assert.deepEqual(resNoop.changedIds, []);
    assert.equal(tax.loadTaxonomyStore(dataDir).updatedAtMs, prevUpdatedAt);

    await assert.rejects(
      () => ctrl.controlTaxonomy(dataDir, { action: 'set_folders_collapsed', collapsedById: { [createdA.folder.id]: 'yes' } }, stubSessions),
      /参数类型无效：collapsedById/
    );

    // 4. Sidecar 桥接 session_taxonomy -> set_folders_collapsed 端到端落盘
    const replies = [];
    const ctx = {
      docGen: 'doc-fold-1',
      mainContextId: 7,
      dataDir,
      getCurrentDocument: () => ({ docGen: 'doc-fold-1', mainContextId: 7 }),
      send: (_method, params) => {
        const expr = String(params?.expression || '');
        const prefix = 'window.__agyPrismLayer2RunAction?.(';
        if (expr.startsWith(prefix) && expr.endsWith(')')) {
          replies.push(JSON.parse(expr.slice(prefix.length, -1)));
        }
        return 1;
      },
      analyticsService: {
        readSummariesMap: () => new Map(),
        resolveSessionWorkspaceDir: () => '',
        listRecentWorkspaces: () => []
      },
      searchService: {
        listSessions: async () => [],
        updateSessionAnnotations: async () => ({ ok: true }),
        createConversation: async () => ({ ok: false })
      }
    };
    await sidecarMod.mod.dispatchLayer2BridgeMessage({
      docGen: 'doc-fold-1',
      requestId: 'req-fold-1',
      type: 'session_taxonomy',
      action: 'set_folders_collapsed',
      collapsedById: { [createdA.folder.id]: false, [createdB.folder.id]: true }
    }, ctx);
    const reply = replies.find((r) => r.type === 'session_taxonomy_result' && r.requestId === 'req-fold-1');
    assert.ok(reply?.data?.ok);
    assert.deepEqual(new Set(reply.data.changedIds), new Set([createdA.folder.id, createdB.folder.id]));
    const reloaded2 = tax.loadTaxonomyStore(dataDir);
    assert.equal(reloaded2.folders.find((f) => f.id === createdA.folder.id)?.collapsed, false);
    assert.equal(reloaded2.folders.find((f) => f.id === createdB.folder.id)?.collapsed, true);
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
    taxMod.cleanup();
    ctrlMod.cleanup();
    sidecarMod.cleanup();
  }
});

test('接线静态门禁：injected-client 与 MCP schema 已接通 set_folders_collapsed', () => {
  const clientSrc = readFileSync(join(rootDir, 'src/cdp-layer/injected-client.ts'), 'utf8');
  const mcpSrc = readFileSync(join(rootDir, 'src/mcp/server.ts'), 'utf8');
  const switcherSrc = readFileSync(join(rootDir, 'src/cdp-layer/sidebar-switcher.ts'), 'utf8');

  assert.match(switcherSrc, /SIDEBAR_FOLD_STATE_STORAGE_KEY/, 'SidebarSwitcherController 必须定义折叠态本地持久化键');
  assert.match(clientSrc, /onSetFoldersCollapsed\s*:/, 'injected-client 必须接入 onSetFoldersCollapsed 回调');
  assert.match(clientSrc, /action:\s*'set_folders_collapsed'/, 'injected-client 必须通过 set_folders_collapsed 持久化到磁盘');
  assert.match(mcpSrc, /'set_folders_collapsed'/, 'MCP app_session_taxonomy schema 必须包含 set_folders_collapsed');
});
