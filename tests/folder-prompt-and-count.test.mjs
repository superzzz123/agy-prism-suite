import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
  const dir = mkdtempSync(join(tmpdir(), 'agy-fp-mod-'));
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

test('formatCompactCount：999 及以下正常显示，超过 999 显示 999+', async () => {
  const { mod, cleanup } = await importTs('src/cdp-layer/sidebar-switcher.ts');
  try {
    assert.equal(mod.formatCompactCount(0), '0');
    assert.equal(mod.formatCompactCount(-3), '0');
    assert.equal(mod.formatCompactCount(Number.NaN), '0');
    assert.equal(mod.formatCompactCount(1), '1');
    assert.equal(mod.formatCompactCount(90), '90');
    assert.equal(mod.formatCompactCount(999), '999');
    assert.equal(mod.formatCompactCount(1000), '999+');
    assert.equal(mod.formatCompactCount(2548), '999+');
  } finally {
    cleanup();
  }
});

test('SessionSearchService.listAllSessions 自动翻页拉全量、短缓存去重并在变更时失效', async () => {
  const { mod, cleanup } = await importTs('src/core/session-search.ts');
  const appDataDir = mkdtempSync(join(tmpdir(), 'agy-ls-pages-'));
  let listCalls = 0;
  let server = null;
  const savedAddr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const savedCsrf = process.env.ANTIGRAVITY_CSRF_TOKEN;

  try {
    const makeConv = (i, projectId) => ({
      id: `11111111-1111-4111-8111-${String(i).padStart(12, '0')}`,
      metadata: { createTime: '2026-12-17T00:00:00Z', projectId },
      annotations: { title: `会话 ${i}` },
      state: { summary: `摘要 ${i}`, updateTime: '2026-12-17T01:00:00Z' }
    });
    const page1 = Array.from({ length: 100 }, (_, i) => makeConv(i + 1, 'proj-home'));
    const page2 = Array.from({ length: 100 }, (_, i) => makeConv(i + 101, i < 80 ? 'proj-home' : 'proj-misc'));
    const page3 = Array.from({ length: 35 }, (_, i) => makeConv(i + 201, 'proj-recap'));

    server = createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => { body += chunk; });
      req.on('end', () => {
        const parsed = body ? JSON.parse(body) : {};
        res.setHeader('Content-Type', 'application/json');
        if (req.url?.endsWith('/ListConversations')) {
          listCalls += 1;
          if (!parsed.pageToken) {
            res.end(JSON.stringify({ conversations: page1, nextPageToken: 'tok-2' }));
          } else if (parsed.pageToken === 'tok-2') {
            res.end(JSON.stringify({ conversations: page2, nextPageToken: 'tok-3' }));
          } else {
            res.end(JSON.stringify({ conversations: page3, nextPageToken: '' }));
          }
          return;
        }
        if (req.url?.endsWith('/CreateConversation')) {
          res.end(JSON.stringify({
            conversation: makeConv(999, parsed.projectId || 'proj-home')
          }));
          return;
        }
        res.statusCode = 404;
        res.end('{}');
      });
    });
    await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));
    const addr = server.address();
    process.env.ANTIGRAVITY_LS_ADDRESS = `127.0.0.1:${addr.port}`;
    process.env.ANTIGRAVITY_CSRF_TOKEN = 'test-csrf-token';

    const svc = new mod.SessionSearchService(appDataDir);
    const first = await svc.listAllSessions();
    assert.equal(first.length, 235, '应跨 3 页拉取全部 235 条会话，而不是截断在 100 条');
    assert.equal(listCalls, 3);

    // 命中短时缓存，不重复发起 RPC
    const second = await svc.listAllSessions();
    assert.equal(second.length, 235);
    assert.equal(listCalls, 3);

    // 创建会话后缓存立即失效
    const created = await svc.createConversation({ projectId: 'proj-home' });
    assert.equal(created.ok, true);
    const third = await svc.listAllSessions();
    assert.equal(third.length, 235);
    assert.equal(listCalls, 6);
  } finally {
    if (savedAddr === undefined) delete process.env.ANTIGRAVITY_LS_ADDRESS;
    else process.env.ANTIGRAVITY_LS_ADDRESS = savedAddr;
    if (savedCsrf === undefined) delete process.env.ANTIGRAVITY_CSRF_TOKEN;
    else process.env.ANTIGRAVITY_CSRF_TOKEN = savedCsrf;
    if (server) await new Promise((r) => server.close(r));
    rmSync(appDataDir, { recursive: true, force: true });
    cleanup();
  }
});

test('sidecar list_switcher_sessions 优先调用 listAllSessions 返回超 100 条完整列表', async () => {
  const { mod: sidecarMod, cleanup } = await importTs('src/cdp-layer/sidecar.ts');
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-sidecar-all-'));
  try {
    const allItems = Array.from({ length: 145 }, (_, idx) => ({
      conversationId: `22222222-2222-4222-8222-${String(idx + 1).padStart(12, '0')}`,
      title: `会话 ${idx + 1}`,
      preview: '',
      lastModifiedMs: 1_700_000_000_000 + idx * 1000,
      stepCount: 2,
      workspace: idx < 110 ? 'home-repo' : '杂项',
      projectId: idx < 110 ? 'proj-home' : 'proj-misc',
      pinned: false,
      starred: false,
      archived: false,
      isSubagent: false
    }));
    let usedListAll = false;
    const replies = [];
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
        readSummariesMap: () => new Map(),
        resolveSessionWorkspaceDir: () => '',
        listRecentWorkspaces: () => [],
        listRecentSessionFiles: () => []
      },
      searchService: {
        listSessions: async () => allItems.slice(0, 100),
        listAllSessions: async () => { usedListAll = true; return allItems; },
        updateSessionAnnotations: async () => ({ ok: true }),
        createConversation: async () => ({ ok: true, conversationId: 'new-1' })
      }
    };

    await sidecarMod.dispatchLayer2BridgeMessage(
      { type: 'list_switcher_sessions', docGen: 'doc-1', skipFiles: true },
      ctx
    );
    assert.equal(usedListAll, true);
    const resp = replies.find((r) => r.type === 'switcher_sessions_result');
    assert.ok(resp?.data?.ok);
    assert.equal(resp.data.sessions.length, 145, '应完整返回 145 条会话而非截断为 100 条');
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
    cleanup();
  }
});

test('分区提示词存储、重命名保留、控制动作、脱敏备份与超长裁剪', async () => {
  const taxMod = await importTs('src/core/session-taxonomy.ts');
  const ctrlMod = await importTs('src/core/control-actions.ts');
  const backupMod = await importTs('src/core/config-backup.ts');
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-tax-prompt-'));
  try {
    let store = { version: 1, updatedAtMs: 0, folders: [], tags: [], autoRules: [], sessions: {}, orderMap: {} };
    const created = taxMod.mod.createFolder(store, {
      projectKey: 'proj-1',
      name: 'agy-prism-suite插件',
      customPrompt: '第一行\r\n第二行\u0000含控制符'
    });
    store = created.store;
    assert.equal(created.folder.customPrompt, '第一行\n第二行含控制符');

    // 重命名分区不丢失已有提示词
    const renamed = taxMod.mod.renameFolder(store, created.folder.id, 'prism插件开发', '#007AFF');
    store = renamed.store;
    assert.equal(renamed.folder.customPrompt, '第一行\n第二行含控制符');

    // 超长提示词裁剪至 4000 字符
    const longText = 'A'.repeat(4500);
    const updated = taxMod.mod.setFolderPrompt(store, created.folder.id, longText);
    assert.equal(updated.folder.customPrompt.length, 4000);

    // 通过 controlTaxonomy 保存与清空
    taxMod.mod.saveTaxonomyStore(dataDir, store);
    const mockSessions = { updateSessionAnnotations: async () => ({ ok: true }) };
    const setRes = await ctrlMod.mod.controlTaxonomy(
      dataDir,
      { action: 'set_folder_prompt', folderId: created.folder.id, customPrompt: '包含密钥 ghp_1234567890abcdef1234567890abcdef1234 需脱敏' },
      mockSessions
    );
    assert.equal(setRes.ok, true);
    const reloaded = taxMod.mod.loadTaxonomyStore(dataDir);
    assert.equal(reloaded.folders[0].customPrompt, '包含密钥 ghp_1234567890abcdef1234567890abcdef1234 需脱敏');

    // 脱敏导出备份应自动脱敏分区提示词中的敏感凭据，完整备份原样保留
    const sanitized = backupMod.mod.exportConfigBackup(dataDir, { mode: 'sanitized', saveToFile: false });
    const backupPayload = JSON.parse(sanitized.json);
    assert.ok(!backupPayload.sessionTaxonomy.folders[0].customPrompt.includes('ghp_1234567890abcdef'));
    const fullBackup = backupMod.mod.exportConfigBackup(dataDir, { mode: 'full', saveToFile: false });
    const fullPayload = JSON.parse(fullBackup.json);
    assert.equal(fullPayload.sessionTaxonomy.folders[0].customPrompt, '包含密钥 ghp_1234567890abcdef1234567890abcdef1234 需脱敏');

    // 清空提示词后移除 customPrompt 字段
    await ctrlMod.mod.controlTaxonomy(
      dataDir,
      { action: 'set_folder_prompt', folderId: created.folder.id, customPrompt: '   ' },
      mockSessions
    );
    const afterClear = taxMod.mod.loadTaxonomyStore(dataDir);
    assert.equal(afterClear.folders[0].customPrompt, undefined);
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
    taxMod.cleanup();
    ctrlMod.cleanup();
    backupMod.cleanup();
  }
});

test('分区提示词父子拼接、SessionStart/PreInvocation 双保险、事后拖入/换区/编辑与压缩后重注', async () => {
  const taxMod = await importTs('src/core/session-taxonomy.ts');
  const startMod = await importTs('src/hooks/session-start.ts');
  const preMod = await importTs('src/hooks/compact-rehydrate.ts');
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-hook-fp-'));
  const appDataDir = mkdtempSync(join(tmpdir(), 'agy-hook-app-'));
  try {
    // 关闭 fastSuite.sessionSnapshot 以验证分区提示词独立生效
    writeFileSync(
      join(dataDir, 'settings.json'),
      JSON.stringify({ modules: { fastTools: false, compactRehydrate: true }, fastSuite: { enabled: false, sessionSnapshot: false } }),
      'utf8'
    );

    const cid1 = 'aaaaaaaa-1111-4111-8111-111111111111';
    const cid2 = 'bbbbbbbb-2222-4222-8222-222222222222';
    const subCid = 'cccccccc-3333-4333-8333-333333333333';

    let store = { version: 1, updatedAtMs: 0, folders: [], tags: [], autoRules: [], sessions: {}, orderMap: {} };
    const parent = taxMod.mod.createFolder(store, {
      projectKey: 'proj-home',
      name: '个人插件',
      customPrompt: '这是个人开源插件集合，代码风格保持简洁。'
    });
    store = parent.store;
    const mid = taxMod.mod.createFolder(store, {
      projectKey: 'proj-home',
      parentId: parent.folder.id,
      name: 'Antigravity'
    });
    store = mid.store;
    const child = taxMod.mod.createFolder(store, {
      projectKey: 'proj-home',
      parentId: mid.folder.id,
      name: 'agy-prism-suite插件',
      customPrompt: '专门开发 agy-prism-suite，修改后执行 npm test 与 npm run build。'
    });
    store = child.store;
    const otherFolder = taxMod.mod.createFolder(store, {
      projectKey: 'proj-home',
      name: 'billing-guard',
      customPrompt: '这是计费风控平台，后端为 FastAPI。'
    });
    store = otherFolder.store;

    // cid1 创建时即归属于嵌套子分区
    store = taxMod.mod.assignSessionTaxonomy(store, cid1, { projectKey: 'proj-home', folderId: child.folder.id }).store;
    taxMod.mod.saveTaxonomyStore(dataDir, store);

    // 1. SessionStart：即使关闭快照且无工作区 cwd，仍注入父->子合并提示词
    const startRes = startMod.mod.runSessionStartHook(
      JSON.stringify({ conversationId: cid1, rootConversationId: cid1 }),
      { dataDir }
    );
    assert.equal(startRes.injectSteps.length, 1);
    const msg1 = startRes.injectSteps[0].systemMessage.systemMessage;
    assert.ok(msg1.includes('个人插件 / Antigravity / agy-prism-suite插件'));
    assert.ok(msg1.indexOf('个人开源插件集合') < msg1.indexOf('专门开发 agy-prism-suite'), '应按父到子顺序拼接');
    assert.ok(startRes.injectSteps[0].systemMessage.metadata.user_markdown.includes('已加载分区提示词'));

    // 2. 子代理应被跳过
    const subRes = startMod.mod.runSessionStartHook(
      JSON.stringify({ conversationId: subCid, rootConversationId: cid1 }),
      { dataDir }
    );
    assert.equal(subRes.injectSteps.length, 0);

    // 3. 紧接着触发 PreInvocation (invocationNum=0)：同指纹零重复注入
    const preSame = preMod.mod.runPreInvocationHook(
      { conversationId: cid1, rootConversationId: cid1, invocationNum: 0 },
      { dataDir, appDataDir }
    );
    assert.equal(preSame.injectSteps.length, 0);
    assert.equal(preSame.folderPromptResult?.reason, 'already_applied');

    // 4. 工具循环内 invocationNum=2：直接跳过检查
    const preMidTurn = preMod.mod.runPreInvocationHook(
      { conversationId: cid1, rootConversationId: cid1, invocationNum: 2 },
      { dataDir, appDataDir }
    );
    assert.equal(preMidTurn.folderPromptResult, null);

    // 5. cid2 创建时未分组 -> 事后拖入 otherFolder -> 下一轮 PreInvocation 自动补注
    const startUngrouped = startMod.mod.runSessionStartHook(
      JSON.stringify({ conversationId: cid2, rootConversationId: cid2 }),
      { dataDir }
    );
    assert.equal(startUngrouped.injectSteps.length, 0);
    store = taxMod.mod.assignSessionTaxonomy(store, cid2, { projectKey: 'proj-home', folderId: otherFolder.folder.id }).store;
    taxMod.mod.saveTaxonomyStore(dataDir, store);
    const preMovedIn = preMod.mod.runPreInvocationHook(
      { conversationId: cid2, rootConversationId: cid2, invocationNum: 0 },
      { dataDir, appDataDir }
    );
    assert.equal(preMovedIn.injectSteps.length, 1);
    assert.equal(preMovedIn.folderPromptResult?.reason, 'initial');
    assert.ok(preMovedIn.injectSteps[0].systemMessage.systemMessage.includes('FastAPI'));

    // 6. 将 cid2 换到 child 分区 -> 下一轮 PreInvocation 以 folder_changed 补注新分区
    store = taxMod.mod.assignSessionTaxonomy(store, cid2, { projectKey: 'proj-home', folderId: child.folder.id }).store;
    taxMod.mod.saveTaxonomyStore(dataDir, store);
    const preSwitched = preMod.mod.runPreInvocationHook(
      { conversationId: cid2, rootConversationId: cid2, invocationNum: 0 },
      { dataDir, appDataDir }
    );
    assert.equal(preSwitched.injectSteps.length, 1);
    assert.equal(preSwitched.folderPromptResult?.reason, 'folder_changed');
    assert.ok(preSwitched.injectSteps[0].systemMessage.metadata.user_markdown.includes('已切换分区提示词'));

    // 7. 编辑分区提示词 -> 下一轮 PreInvocation 以 prompt_updated 补注新版
    store = taxMod.mod.setFolderPrompt(store, child.folder.id, '新版提示词：增加回归测试').store;
    taxMod.mod.saveTaxonomyStore(dataDir, store);
    const preEdited = preMod.mod.runPreInvocationHook(
      { conversationId: cid2, rootConversationId: cid2, invocationNum: 0 },
      { dataDir, appDataDir }
    );
    assert.equal(preEdited.injectSteps.length, 1);
    assert.equal(preEdited.folderPromptResult?.reason, 'prompt_updated');
    assert.ok(preEdited.injectSteps[0].systemMessage.systemMessage.includes('新版提示词'));

    // 8. 触发 /compact 检查点时，压缩恢复与分区提示词一并重新加载
    const logDir = join(appDataDir, 'brain', cid2, '.system_generated', 'logs');
    mkdirSync(logDir, { recursive: true });
    writeFileSync(
      join(logDir, 'transcript.jsonl'),
      [
        JSON.stringify({ type: 'USER_INPUT', content: '帮我重构分区提示词逻辑' }),
        JSON.stringify({ type: 'CHECKPOINT', step_index: 12, created_at: '2026-12-17T12:00:00Z' })
      ].join('\n') + '\n',
      'utf8'
    );
    const preCompact = preMod.mod.runPreInvocationHook(
      { conversationId: cid2, rootConversationId: cid2, invocationNum: 0 },
      { dataDir, appDataDir }
    );
    assert.equal(preCompact.compactResult.injected, true);
    assert.equal(preCompact.folderPromptResult?.injected, true);
    assert.equal(preCompact.folderPromptResult?.reason, 'post_compact');
    assert.equal(preCompact.injectSteps.length, 2, '应同时注入压缩恢复与重新加载的分区提示词');
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(appDataDir, { recursive: true, force: true });
    taxMod.cleanup();
    startMod.cleanup();
    preMod.cleanup();
  }
});

test('UI 静态门禁：右键菜单、分区操作菜单、侧栏标识与弹窗模板齐备且接入 set_folder_prompt', () => {
  const switcherSrc = readFileSync(join(rootDir, 'src/cdp-layer/sidebar-switcher.ts'), 'utf8');
  const menuSrc = readFileSync(join(rootDir, 'src/cdp-layer/context-menus.ts'), 'utf8');
  const clientSrc = readFileSync(join(rootDir, 'src/cdp-layer/injected-client.ts'), 'utf8');
  const mcpSrc = readFileSync(join(rootDir, 'src/mcp/server.ts'), 'utf8');

  assert.ok(switcherSrc.includes('export const FOLDER_PROMPT_HOST_ID'));
  assert.ok(switcherSrc.includes('openFolderPromptModal('));
  assert.ok(switcherSrc.includes('class="folder-prompt-badge"'));
  assert.ok(switcherSrc.includes('data-tree-action="edit-prompt"'));
  assert.ok(switcherSrc.includes('data-fp-action="generate"'));
  assert.ok(switcherSrc.includes('data-fp-action="restore-draft"'));
  assert.equal(switcherSrc.includes('本分区专门开发 agy-prism-suite 插件'), false, '弹窗占位文案应保持通用，不硬编码特定项目');
  assert.ok(switcherSrc.includes('formatCompactCount(projCount)'));
  assert.ok(switcherSrc.includes('formatCompactCount(count)'));
  assert.ok(switcherSrc.includes('formatCompactCount(displayCount)'));
  assert.ok(switcherSrc.includes('formatCompactCount(ungroupedCount)'));
  assert.ok(switcherSrc.includes('formatCompactCount(scopeCounts.total)'));
  assert.ok(menuSrc.includes('onEditFolderPrompt'));
  assert.ok(menuSrc.includes('设置分区提示词…'));
  assert.ok(menuSrc.includes('编辑分区提示词…'));
  assert.ok(clientSrc.includes("action: 'set_folder_prompt'"));
  assert.ok(clientSrc.includes("'generate_folder_prompt'"));
  assert.ok(clientSrc.includes('sidebarSwitcherCtrl?.openFolderPromptModal(folderId)'));
  assert.ok(mcpSrc.includes("'set_folder_prompt'"));
});

test('一键 AI 提炼分区提示词：脱敏采样、父分区上下文去重、空分区提示与离线规则降级', async () => {
  const taxMod = await importTs('src/core/session-taxonomy.ts');
  const genMod = await importTs('src/core/folder-prompt-generator.ts');
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-fp-gen-data-'));
  const appDataDir = mkdtempSync(join(tmpdir(), 'agy-fp-gen-app-'));
  try {
    let store = { version: 1, updatedAtMs: 0, folders: [], tags: [], autoRules: [], sessions: {}, orderMap: {} };
    const parent = taxMod.mod.createFolder(store, {
      projectKey: 'proj-work',
      name: '后端服务',
      customPrompt: '所有改动需遵守只读优先原则。'
    });
    store = parent.store;
    const target = taxMod.mod.createFolder(store, {
      projectKey: 'proj-work',
      parentId: parent.folder.id,
      name: '结算中心'
    });
    store = target.store;
    const emptyFolder = taxMod.mod.createFolder(store, {
      projectKey: 'proj-work',
      name: '空分区'
    });
    store = emptyFolder.store;

    const cid1 = 'dddddddd-1111-4111-8111-111111111111';
    const cid2 = 'eeeeeeee-2222-4222-8222-222222222222';
    store = taxMod.mod.assignSessionTaxonomy(store, cid1, { projectKey: 'proj-work', folderId: target.folder.id }).store;
    store = taxMod.mod.assignSessionTaxonomy(store, cid2, { projectKey: 'proj-work', folderId: target.folder.id }).store;
    taxMod.mod.saveTaxonomyStore(dataDir, store);

    const logDir1 = join(appDataDir, 'brain', cid1, '.system_generated', 'logs');
    mkdirSync(logDir1, { recursive: true });
    writeFileSync(
      join(logDir1, 'transcript.jsonl'),
      [
        JSON.stringify({ type: 'USER_INPUT', content: '排查日账单导出超时，Token 是 ghp_1234567890abcdef1234567890abcdef1234' }),
        JSON.stringify({ type: 'USER_INPUT', content: '修完后跑一下 mvn test 验证结算单测' })
      ].join('\n') + '\n',
      'utf8'
    );

    const summariesByCid = new Map([
      [cid1, { conversationId: cid1, title: '修复日账单导出超时', lastModifiedMs: 2000, workspacePaths: ['/work/billing-service'] }],
      [cid2, { conversationId: cid2, title: '核对优惠券锁定余额逻辑', lastModifiedMs: 1000, workspacePaths: ['/work/billing-service'] }]
    ]);

    // 1. 空分区给出明确友好提示
    const emptyRes = await genMod.mod.generateFolderPromptFromSessions({
      folderId: emptyFolder.folder.id,
      dataDir,
      appDataDir,
      summariesByCid
    });
    assert.equal(emptyRes.ok, false);
    assert.match(emptyRes.error, /暂无可供提炼/);

    // 2. AI 提炼：输入已脱敏、透传父分区提示词，且结构化输出干净
    let capturedPrompt = '';
    const aiRes = await genMod.mod.generateFolderPromptFromSessions({
      folderId: target.folder.id,
      dataDir,
      appDataDir,
      summariesByCid,
      runner: async (prompt) => {
        capturedPrompt = prompt;
        return {
          ok: true,
          raw: JSON.stringify({
            structured_output: {
              prompt: '本分区聚焦结算中心（billing-service），重点处理日账单导出、优惠券锁定与余额核对；改动后请运行 mvn test 校验单测。'
            }
          })
        };
      }
    });
    assert.equal(aiRes.ok, true);
    assert.equal(aiRes.mode, 'flash');
    assert.equal(aiRes.sampledCount, 2);
    assert.equal(aiRes.redacted, true);
    assert.ok(!capturedPrompt.includes('ghp_1234567890abcdef'), '发往 AI 的样本必须先脱敏');
    assert.ok(capturedPrompt.includes('只读优先原则'), '应透传父分区提示词避免重复');
    assert.match(aiRes.prompt, /结算中心/);

    // 3. CLI 异常时自动降级本地规则提炼
    const offlineRes = await genMod.mod.generateFolderPromptFromSessions({
      folderId: target.folder.id,
      dataDir,
      appDataDir,
      summariesByCid,
      runner: async () => ({ ok: false, error: '未检测到本机 agy CLI' })
    });
    assert.equal(offlineRes.ok, true);
    assert.equal(offlineRes.mode, 'offline');
    assert.equal(offlineRes.sampledCount, 2);
    assert.match(offlineRes.prompt, /结算中心/);
    assert.match(offlineRes.prompt, /修复日账单导出超时/);
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(appDataDir, { recursive: true, force: true });
    taxMod.cleanup();
    genMod.cleanup();
  }
});
