import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import fs, { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

// 本文件只运行隔离目录中从当前源码编译的产物，宿主配置与真实会话均不参与测试。
const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const suiteDir = realpathSync(mkdtempSync(join(tmpdir(), 'prism-phase12-wiring-')));
const bundleDir = join(suiteDir, 'bundles');
const testHome = join(suiteDir, 'home');
mkdirSync(testHome);
const originalEnv = { ...process.env };
Object.assign(process.env, {
  HOME: testHome, USERPROFILE: testHome, PLUGIN_DATA: join(suiteDir, 'default-data'),
  ANTIGRAVITY_APP_DATA_DIR: join(testHome, '.gemini', 'antigravity'),
  ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:1', ANTIGRAVITY_CSRF_TOKEN: 'test-csrf',
  AGY_PRISM_SIDECAR_NO_AUTOSTART: '1', AGY_PRISM_NO_AUTO_RELAUNCH: '1'
});
delete process.env.PRISM_MASCOT_WORKER;
delete process.env.PRISM_TITLE_WORKER;
test.after(() => {
  for (const key of Object.keys(process.env)) if (!(key in originalEnv)) delete process.env[key];
  Object.assign(process.env, originalEnv);
  rmSync(suiteDir, { recursive: true, force: true });
});
await build({
  entryPoints: Object.fromEntries(Object.entries({
    server: 'src/mcp/server.ts', rehydrate: 'src/hooks/compact-rehydrate.ts',
    sessions: 'src/core/session-search.ts', sidecar: 'src/cdp-layer/sidecar.ts',
    settings: 'src/shared/settings.ts', analytics: 'src/core/sqlite-analytics.ts', radar: 'src/core/radar-service.ts'
  }).map(([name, path]) => [name, join(repoRoot, path)])),
  bundle: true, platform: 'node', format: 'esm', target: 'node22', outdir: bundleDir, outExtension: { '.js': '.mjs' },
  // 测试产物暴露生命周期入口；生产模块不增加调试接口。
  plugins: [{ name: 'sidecar-test-lifecycle', setup(builder) {
    builder.onLoad({ filter: /\/cdp-layer\/sidecar\.ts$/ }, (args) => ({ loader: 'ts', contents: readFileSync(args.path, 'utf8')
      + '\nexport { syncSettings, watchSettingsChanges, activeSessions, attachTarget };' }));
  } }]
});
const moduleAt = (name) => import(pathToFileURL(join(bundleDir, name + '.mjs')).href);
const { SessionSearchService, loadLocalProjectLabels, groupSessionsByLifecycle } = await moduleAt('sessions');
const { SqliteAnalyticsService } = await moduleAt('analytics');
const { DEFAULT_SETTINGS } = await moduleAt('settings');
const sidecar = await moduleAt('sidecar');
const { scanRadarSnapshot } = await moduleAt('radar');

test('Wave 2B 设置目录监听：原子替换与无文件名事件在 40ms 合并，关闭取消待处理任务，失败静默降级', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let callback; let observed; let closed = 0; let updates = 0; let onError;
  const originalWatch = fs.watch;
  const watcher = { close() { closed++; }, on(name, fn) { assert.equal(name, 'error'); onError = fn; return this; } };
  fs.watch = (path, fn) => { observed = path; callback = fn; return watcher; };
  syncBuiltinESMExports();
  t.after(() => { fs.watch = originalWatch; syncBuiltinESMExports(); });
  const stop = sidecar.watchSettingsChanges(() => { updates++; });
  assert.equal(observed, process.env.PLUGIN_DATA);
  callback('rename', 'settings.json.tmp'); t.mock.timers.tick(40); assert.equal(updates, 0);
  callback('rename', 'settings.json'); callback('change', Buffer.from('settings.json'));
  t.mock.timers.tick(39); assert.equal(updates, 0); t.mock.timers.tick(1); assert.equal(updates, 1);
  callback('rename', null); t.mock.timers.tick(40); assert.equal(updates, 2);
  callback('change', undefined); t.mock.timers.tick(40); assert.equal(updates, 3);
  callback('rename', 'settings.json'); stop(); t.mock.timers.tick(40); assert.equal(updates, 3); assert.equal(closed, 1);
  stop(); assert.equal(closed, 1);
  sidecar.watchSettingsChanges(() => { updates++; }); callback('change', 'settings.json'); onError(new Error('Watcher unavailable'));
  t.mock.timers.tick(40); assert.equal(updates, 3); assert.equal(closed, 2);
  fs.watch = () => { throw new Error('Unsupported watcher'); }; syncBuiltinESMExports();
  assert.doesNotThrow(() => sidecar.watchSettingsChanges(() => {})());
});

test('Wave 2B 活页热切：多窗口立即收到小动作，不断线；异步替换未来文档脚本并合并未回执更新', async (t) => {
  const originalWebSocket = globalThis.WebSocket; const sockets = [];
  class MockSocket extends EventTarget {
    static OPEN = 1;
    readyState = 1; messages = []; closed = false;
    constructor() { super(); sockets.push(this); }
    send(json) { this.messages.push(JSON.parse(json)); }
    close() { this.closed = true; this.readyState = 3; }
    ack(message, identifier) { this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ id: message.id, result: { identifier } }) })); }
  }
  globalThis.WebSocket = MockSocket;
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.after(() => { sidecar.activeSessions.clear(); globalThis.WebSocket = originalWebSocket; });
  const data = process.env.PLUGIN_DATA;
  const originalFiles = new Map(['settings.json', 'layer2-status.json'].map((name) => {
    const path = join(data, name); return [path, existsSync(path) ? readFileSync(path) : null];
  }));
  t.after(() => {
    for (const [path, content] of originalFiles) {
      if (content === null) rmSync(path, { force: true }); else writeFileSync(path, content);
    }
  });
  const initial = { layer2Cdp: { enabled: true, mascot: false, mascotPrewarm: false }, appearance: { theme: 'paper', accentPreset: 'iris' } };
  put(bundleDir, 'cdp-client.js', 'window.fixtureLoaded = true;'); settings(data, initial);
  const baseline = sidecar.syncSettings().settings;
  for (const id of ['first', 'second']) {
    sidecar.attachTarget({ id, webSocketDebuggerUrl: 'ws://127.0.0.1:1/devtools/page/' + id }, baseline);
    sockets.at(-1).dispatchEvent(new Event('open'));
  }
  const firstAdd = sockets.map((socket) => socket.messages.find((entry) => entry.method === 'Page.addScriptToEvaluateOnNewDocument'));
  // 第二个窗口故意保留首次注册回执，验证热更新不会遗留多个脚本。
  sockets[0].ack(firstAdd[0], 'first-old-script');
  const sessions = [...sidecar.activeSessions.values()]; sessions.forEach((session, index) => { session.mainContextId = index + 10; });
  const before = sockets.map((socket) => socket.messages.length);
  settings(data, { ...initial, appearance: { theme: 'obsidian', accentPreset: 'amber' } });
  assert.equal(sidecar.syncSettings().structuralChanged, false);
  for (const [index, socket] of sockets.entries()) {
    const messages = socket.messages.slice(before[index]); assert.equal(messages.length, 1);
    const action = messages[0]; assert.equal(action.method, 'Runtime.evaluate'); assert.equal(action.params.contextId, index + 10);
    assert.ok(Buffer.byteLength(action.params.expression) < 480);
    const payload = JSON.parse(action.params.expression.match(/\?\.\((.*)\)$/)[1]);
    assert.deepEqual(payload, { type: 'theme_updated', docGen: sessions[index].docGen, customThemeEnabled: false, themeMode: 'obsidian', accentPreset: 'amber', cornerStyle: 'balanced', ambientIntensity: 70, surfacePolish: true, prismBubbleStyle: 'subtle', streamInkFade: true, wallpaperPreset: 'none', wallpaperOpacity: 16, auroraStrokeWidth: 2 });
    assert.equal(socket.closed, false);
  }
  await Promise.resolve();
  assert.deepEqual(sockets[0].messages.slice(before[0]).map((entry) => entry.method), [
    'Runtime.evaluate', 'Page.removeScriptToEvaluateOnNewDocument', 'Page.addScriptToEvaluateOnNewDocument'
  ]);
  assert.equal(sockets[0].messages.at(-2).params.identifier, 'first-old-script');
  assert.equal(sockets[1].messages.length, before[1] + 1);
  settings(data, { ...initial, appearance: { theme: 'crystal', accentPreset: 'cobalt' } }); sidecar.syncSettings(); await Promise.resolve();
  const pendingAdd = sockets[0].messages.filter((entry) => entry.method === 'Page.addScriptToEvaluateOnNewDocument').at(-1);
  sockets[0].ack(pendingAdd, 'first-warm-script'); sockets[1].ack(firstAdd[1], 'second-old-script');
  for (const [index, socket] of sockets.entries()) {
    const add = socket.messages.at(-1); assert.equal(add.method, 'Page.addScriptToEvaluateOnNewDocument');
    assert.match(add.params.source, /"themeMode":"crystal"/); assert.match(add.params.source, /"accentPreset":"cobalt"/);
    assert.equal(sidecar.activeSessions.get(index === 0 ? 'first' : 'second'), sessions[index]);
    assert.equal(socket.messages.filter((entry) => entry.method === 'Runtime.evaluate' && entry.params.expression.includes('window.fixtureLoaded')).length, 1);
    assert.equal(socket.closed, false);
    socket.ack(add, `current-script-${index}`);
  }
  const beforeRapid = sockets.map((socket) => socket.messages.length);
  // 同一轮内的旧任务不能短暂注册过期脚本，只为最终主题登记一次。
  settings(data, { ...initial, appearance: { theme: 'paper', accentPreset: 'iris' } }); sidecar.syncSettings();
  settings(data, { ...initial, appearance: { theme: 'aurora', accentPreset: 'amber' } }); sidecar.syncSettings();
  await Promise.resolve();
  for (const [index, socket] of sockets.entries()) {
    const registrations = socket.messages.slice(beforeRapid[index]).filter((entry) => entry.method === 'Page.addScriptToEvaluateOnNewDocument');
    assert.equal(registrations.length, 1); assert.match(registrations[0].params.source, /"themeMode":"aurora"/);
    socket.ack(registrations[0], `aurora-script-${index}`);
  }
  // 切换语言与外挂语言包更新必须走零闪屏热更新：不关闭连接、不销毁分区树，仅下发 localization_updated 并异步刷新新文档脚本。
  const beforeLocale = sockets.map((socket) => socket.messages.length);
  settings(data, {
    ...initial,
    appearance: { theme: 'aurora', accentPreset: 'amber' },
    localization: { enabled: true, locale: 'en', translateHostUi: true, translatePluginUi: true }
  });
  assert.equal(sidecar.syncSettings().structuralChanged, false);
  for (const [index, socket] of sockets.entries()) {
    const messages = socket.messages.slice(beforeLocale[index]);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].method, 'Runtime.evaluate');
    assert.equal(messages[0].params.contextId, index + 10);
    const payload = JSON.parse(messages[0].params.expression.match(/\?\.\((.*)\)$/)[1]);
    assert.deepEqual(payload, {
      type: 'localization_updated',
      docGen: sessions[index].docGen,
      localization: { enabled: true, locale: 'en', translateHostUi: true, translatePluginUi: true },
      customLocalePack: null
    });
    assert.equal(socket.closed, false);
    assert.equal(sidecar.activeSessions.get(index === 0 ? 'first' : 'second'), sessions[index]);
  }
  await Promise.resolve();
  for (const socket of sockets) {
    const add = socket.messages.at(-1);
    assert.equal(add.method, 'Page.addScriptToEvaluateOnNewDocument');
    assert.match(add.params.source, /"locale":"en"/);
    socket.ack(add, 'locale-en-script');
  }
  // 外挂自定义语言包内容变化同样走热更新，携带最新 customLocalePack
  const customPackPath = put(data, 'locales/ja.json', JSON.stringify({
    code: 'ja', name: 'Japanese', nativeName: '日本語', exact: { Projects: 'プロジェクト' }, patterns: [], pluginUi: {}
  }));
  const beforeCustom = sockets.map((socket) => socket.messages.length);
  settings(data, {
    ...initial,
    appearance: { theme: 'aurora', accentPreset: 'amber' },
    localization: { enabled: true, locale: 'ja', translateHostUi: true, translatePluginUi: true }
  });
  assert.equal(sidecar.syncSettings().structuralChanged, false);
  const customPayload = JSON.parse(sockets[0].messages.slice(beforeCustom[0])[0].params.expression.match(/\?\.\((.*)\)$/)[1]);
  assert.equal(customPayload.type, 'localization_updated');
  assert.equal(customPayload.customLocalePack?.code, 'ja');
  assert.equal(customPayload.customLocalePack?.exact?.Projects, 'プロジェクト');
  await Promise.resolve();
  sockets.forEach((socket, idx) => socket.ack(socket.messages.at(-1), `locale-ja-${idx}`));
  rmSync(customPackPath, { force: true });

  settings(data, { ...initial, performance: { domTurboEnabled: !baseline.performance.domTurboEnabled } });
  assert.equal(sidecar.syncSettings().structuralChanged, true); assert.equal(sidecar.activeSessions.size, 0);
  t.mock.timers.tick(80); assert.ok(sockets.every((socket) => socket.closed));
  settings(data, { layer2Cdp: { enabled: false } }); sidecar.syncSettings();
  const writes = t.mock.method(fs, 'writeFileSync'); syncBuiltinESMExports();
  try {
    sidecar.syncSettings(); sidecar.syncSettings();
    assert.equal(writes.mock.callCount(), 0, '重复无文件名事件不能回写状态文件形成循环');
  } finally { writes.mock.restore(); syncBuiltinESMExports(); }
});

test('Wave 2B 注入依赖缓存：同签名复用脚本文本与应用扫描，修改文件失效并保持新文档配置独立', (t) => {
  const client = put(bundleDir, 'cdp-client.js', 'window.cacheFixture = 1;');
  const read = fs.readFileSync; const readdir = fs.readdirSync; let bundleReads = 0; let appScans = 0;
  fs.readFileSync = (path, ...args) => { if (String(path) === client) bundleReads++; return read(path, ...args); };
  fs.readdirSync = (path, ...args) => { if (String(path).includes('Applications')) appScans++; return readdir(path, ...args); };
  syncBuiltinESMExports();
  t.after(() => { fs.readFileSync = read; fs.readdirSync = readdir; syncBuiltinESMExports(); });
  const one = sidecar.buildInjectSource(DEFAULT_SETTINGS, 'cache-one'); const scans = appScans;
  const two = sidecar.buildInjectSource({ ...DEFAULT_SETTINGS, appearance: { ...DEFAULT_SETTINGS.appearance, theme: 'paper' } }, 'cache-two');
  assert.equal(bundleReads, 1); assert.equal(appScans, scans);
  assert.match(one, /"docGen":"cache-one"/); assert.match(two, /"docGen":"cache-two"/); assert.match(two, /"themeMode":"paper"/);
  writeFileSync(client, 'window.cacheFixture = 222;');
  assert.match(sidecar.buildInjectSource(DEFAULT_SETTINGS, 'cache-three'), /window.cacheFixture = 222/); assert.equal(bundleReads, 2);
  writeFileSync(client, 'window.cacheFixture = 333;');
  fs.utimesSync(client, new Date(), new Date(Date.now() + 2000));
  assert.match(sidecar.buildInjectSource(DEFAULT_SETTINGS, 'cache-four'), /window.cacheFixture = 333/); assert.equal(bundleReads, 3);
});

function put(root, name, content) {
  const path = join(root, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  return path;
}
function fixture() {
  const temp = mkdtempSync(join(suiteDir, 'case-'));
  const work = join(temp, 'workspace');
  const data = join(temp, 'data');
  mkdirSync(work); mkdirSync(data);
  return { temp, work, data };
}
function settings(data, patch = {}) {
  writeFileSync(join(data, 'settings.json'), JSON.stringify(patch));
}
function hook(name, input, data) {
  const started = performance.now();
  const result = spawnSync(process.execPath, [join(bundleDir, name + '.mjs')], {
    input: JSON.stringify(input), encoding: 'utf8', timeout: 10_000, env: { ...process.env, PLUGIN_DATA: data }
  });
  const duration = performance.now() - started;
  const serverPath = 'src/mcp/server.ts';
  return { output: JSON.parse(result.stdout), duration };
}

async function startServer(t, data, work) {
  const bootstrap = put(data, 'mock-official.mjs', [
    "globalThis.fetch = async (url, options) => {",
    " const path = String(url); const body = JSON.parse(options?.body || '{}');",
    " if (path.endsWith('/ListConversations')) return Response.json({conversations: [{ id: 'session-a', annotations: { title: '测试会话' }, metadata: {projectId: 'project-a'} }]});",
    " if (path.endsWith('/UpdateConversation')) return new Response('official sync unavailable', {status: 503});",
    " throw new Error('Unexpected endpoint: ' + path);",
    "};"
  ].join('\n'));
  const child = spawn(process.execPath, ['--import', bootstrap, join(bundleDir, 'server.mjs'), '--data-dir=' + data], {
    cwd: work, env: { ...process.env, PLUGIN_DATA: data }, stdio: ['pipe', 'pipe', 'pipe']
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  const pending = new Map();
  const lines = createInterface({ input: child.stdout });
  lines.on('line', (line) => {
    const message = JSON.parse(line);
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id); clearTimeout(request.timer);
    if (message.error) request.reject(new Error(JSON.stringify(message.error)));
    else request.resolve(message.result);
  });
  let id = 0;
  const rpc = (method, params = {}) => new Promise((resolve, reject) => {
    const next = ++id;
    const timer = setTimeout(() => { pending.delete(next); reject(new Error('RPC timeout ' + method + ': ' + stderr)); }, 15_000);
    pending.set(next, { resolve, reject, timer });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: next, method, params }) + '\n');
  });
  t.after(async () => {
    for (const item of pending.values()) { clearTimeout(item.timer); item.reject(new Error('Server closed')); }
    lines.close();
    if (child.exitCode === null) { const exited = once(child, 'exit'); child.kill('SIGTERM'); await exited; }
  });
  await rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'wiring-test', version: '1' } });
  return { rpc, call: (name, args = {}) => rpc('tools/call', { name, arguments: args }) };
}

test('Stage 2A MCP：保留的 App 专用工具真实调用、原子落盘、官方同步降级与已下线工具清退', async (t) => {
  const { data, work } = fixture();
  const { rpc, call } = await startServer(t, data, work);
  const list = (await rpc('tools/list')).tools;
  const retainedNames = ['app_storage_audit', 'app_session_taxonomy'];
  const removedNames = [
    'app_audit_token_tax', 'app_antigravity_ignore', 'app_get_resource_sentinel',
    'app_inspect_worktrees', 'app_file_quicklook', 'app_get_radar', 'app_manage_session',
    'app_burn_audit', 'app_context_vault', 'app_cli_hud_control', 'app_snippets_control'
  ];
  const modelVisible = list.filter((tool) => !tool._meta?.ui?.visibility || tool._meta.ui.visibility.includes('model'));
  for (const name of retainedNames) {
    assert.deepEqual(list.find((tool) => tool.name === name)?._meta.ui.visibility, ['app'], name);
    assert.ok(!modelVisible.some((tool) => tool.name === name));
  }
  for (const name of removedNames) {
    assert.equal(list.find((tool) => tool.name === name), undefined, `已下线工具不应再暴露: ${name}`);
  }
  for (const tool of list.filter((item) => item.name.startsWith('app_'))) assert.deepEqual(tool._meta?.ui?.visibility, ['app'], tool.name);

  const storage = await call('app_storage_audit', { action: 'scan' });
  assert.ok(Array.isArray(storage.structuredContent.items));
  for (const itemIds of [undefined, [], [' '], ['id', 5]]) {
    assert.equal((await call('app_storage_audit', { action: 'clean', ...(itemIds === undefined ? {} : { itemIds }) })).isError, true);
  }
  const dry = await call('app_storage_audit', { action: 'clean', itemIds: ['not-a-candidate'], dryRun: true });
  assert.deepEqual(dry.structuredContent.cleanedIds, []);

  const tax = async (args) => {
    const result = await call('app_session_taxonomy', args);
    assert.equal(result.isError, false, JSON.stringify(result));
    return result.structuredContent;
  };
  const folder = (await tax({ action: 'create_folder', projectKey: 'project-a', name: '工作' })).folder;
  const nested = (await tax({ action: 'create_folder', projectKey: 'project-a', name: '子目录', parentId: folder.id })).folder;
  await tax({ action: 'rename_folder', folderId: folder.id, name: '新目录', color: '#336699' });
  await tax({ action: 'move_folder', folderId: nested.id, parentId: null });
  const tag = (await tax({ action: 'upsert_tag', name: '待处理' })).tag;
  const assigned = await tax({ action: 'assign', conversationId: 'session-a', folderId: folder.id, projectKey: 'project-a', tags: [tag.id] });
  assert.match(assigned.syncWarning, /official sync unavailable/);
  const saved = JSON.parse(readFileSync(join(data, 'session-taxonomy.json'), 'utf8'));
  assert.equal(saved.sessions['session-a'].folderId, folder.id);
  await tax({ action: 'reorder', folderKey: folder.id, orderedConversationIds: ['session-a'] });
  const rule = (await tax({ action: 'upsert_rule', rule: { name: '规则', enabled: true, matchType: 'keyword', pattern: '修复', addTags: [tag.id] } })).rule;
  await tax({ action: 'delete_rule', ruleId: rule.id });
  assert.match((await tax({ action: 'delete_tag', tagIdOrName: tag.id })).syncWarning, /official sync unavailable/);
  const folder2 = (await tax({ action: 'create_folder', projectKey: 'project-a', name: '二号目录' })).folder;
  const reorderedFolders = await tax({ action: 'reorder_folders', projectKey: 'project-a', parentId: null, orderedFolderIds: [folder2.id, nested.id, folder.id] });
  assert.equal(typeof reorderedFolders.projectLabels, 'object');
  const orderById = Object.fromEntries(reorderedFolders.store.folders.map((item) => [item.id, item.sortOrder]));
  assert.deepEqual([orderById[folder2.id], orderById[nested.id], orderById[folder.id]], [0, 1, 2]);
  assert.equal((await call('app_session_taxonomy', { action: 'reorder_folders', projectKey: 'project-a', parentId: null })).isError, true);
  const deleted = await tax({ action: 'delete_folder', folderId: folder.id });
  assert.equal(deleted.store.sessions['session-a'].folderId, null);
  assert.match(deleted.syncWarning, /official sync unavailable/);
  assert.equal((await tax({ action: 'get' })).store.folders.length, 2);
  assert.equal((await call('app_session_taxonomy', { action: 'assign', conversationId: 'bad', tags: 1 })).isError, true);
  assert.ok(!readdirSync(data).some((name) => name.endsWith('.tmp')));
});

test('Stage 2A PreInvocation：压缩后恢复正文脱敏与检查点去重', () => {
  const { data, work } = fixture();
  const transcript = put(work, 'transcript.jsonl', [
    { type: 'USER_INPUT', content: '保留任务 api_key=super-secret-123456' },
    { type: 'CHECKPOINT', step_index: 9, created_at: 'new-checkpoint' }
  ].map(JSON.stringify).join('\n') + '\n');
  settings(data, { modules: { compactRehydrate: true } });
  const input = { conversationId: 'rehydrate-a', transcriptPath: transcript, cwd: work };
  const restored = hook('rehydrate', input, data).output;
  const text = restored.injectSteps.at(-1).systemMessage.systemMessage;
  assert.match(text, /保留任务/);
  assert.doesNotMatch(text, /super-secret/);
  assert.deepEqual(hook('rehydrate', input, data).output, {});
  put(work, 'transcript.jsonl', JSON.stringify({ type: 'USER_INPUT', content: '普通轮次' }) + '\n');
  assert.deepEqual(hook('rehydrate', input, data).output, {});
  settings(data, { modules: { compactRehydrate: false } });
  assert.deepEqual(hook('rehydrate', input, data).output, {});
});

test('Stage 2A SessionSearch：标签清洗双向透传、空值清空与官方创建端点回退', async (t) => {
  const { temp } = fixture();
  const appData = join(temp, 'app-data');
  put(appData, 'daemon/hub_123.json', JSON.stringify({ pid: process.pid, csrfToken: 'second-csrf', httpPort: 2 }));
  const service = new SessionSearchService(appData);
  const calls = [];
  let conversations = [{
    id: 'session-a', metadata: { tags: ['backend', ' shared ', 'bad\u0000tag'] },
    annotations: { title: 'title', tags: [' ui ', 'shared', 5, '', 'ui'], conversationGroupId: '\u0001 group \n' }
  }, { id: 'legacy', annotations: { title: '旧会话' } }];
  let creation = { conversation: { id: 'created-a' } };
  let firstStatus = 0;
  let networkFail = false;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url: String(url), options, body: JSON.parse(options.body) });
    if (String(url).endsWith('/ListConversations')) return Response.json({ conversations });
    if (String(url).endsWith('/UpdateConversation')) return Response.json({ conversation: { id: 'session-a' } });
    assert.match(String(url), /\/product\.v1\.ConversationService\/CreateConversation$/);
    if (String(url).startsWith('http://127.0.0.1:1/')) {
      if (networkFail) throw new Error('offline');
      if (firstStatus) return new Response('', { status: firstStatus });
    }
    return Response.json(creation);
  });
  const listed = await service.listSessions();
  assert.deepEqual(listed[0].tags, ['ui', 'shared', 'backend', 'badtag']);
  assert.equal(listed[0].conversationGroupId, 'group');
  assert.ok(!Object.hasOwn(listed[1], 'tags')); assert.ok(!Object.hasOwn(listed[1], 'conversationGroupId'));
  conversations = [{ id: 'session-a', metadata: { tags: ['meta'] }, annotations: { tags: 'bad' } }];
  assert.deepEqual((await service.listSessions())[0].tags, ['meta']);
  await service.updateSessionAnnotations('session-a', { tags: [' a ', 'a', 'bad\u0000tag', 'z'.repeat(100)], conversationGroupId: ' \u0000group\n' });
  assert.deepEqual(calls.at(-1).body.annotations, { tags: ['a', 'badtag', 'z'.repeat(64)], conversationGroupId: 'group' });
  await service.updateSessionAnnotations('session-a', { tags: [], conversationGroupId: '' });
  assert.deepEqual(calls.at(-1).body.annotations, { tags: [], conversationGroupId: '' });
  await service.updateSessionAnnotations('session-a', { tags: Array.from({ length: 80 }, (_, i) => 't' + i), conversationGroupId: 'x'.repeat(180), pinned: false, starred: true, archived: false, title: ' title ' });
  assert.equal(calls.at(-1).body.annotations.tags.length, 50); assert.equal(calls.at(-1).body.annotations.conversationGroupId.length, 128);
  assert.equal(calls.at(-1).body.annotations.pinned, false); assert.equal(calls.at(-1).body.annotations.title, 'title');
  for (const response of [{ conversation: { id: 'nested' }, conversationId: 'fallback', id: 'last' }, { conversationId: 'middle' }, { id: 'last' }]) {
    creation = response;
    const created = await service.createConversation({ title: 'new', initialPrompt: 'hello', projectId: 'proj-1', workspaceUri: 'file:///workspace' });
    assert.equal(created.ok, true); assert.equal(created.conversationId, response.conversation?.id || response.conversationId || response.id);
    assert.deepEqual(calls.at(-1).body, { projectId: 'proj-1', title: 'new', prompt: [{ text: 'hello' }] });
    assert.equal(calls.at(-1).options.headers['Connect-Protocol-Version'], '1');
    assert.equal(calls.at(-1).options.headers['Content-Type'], 'application/json');
    assert.equal(calls.at(-1).options.headers['x-antigravity-csrf-token'], 'test-csrf');
    assert.ok(calls.at(-1).options.signal instanceof AbortSignal);
  }
  creation = { conversation: { id: 'idle-empty' } };
  assert.equal((await service.createConversation({ projectId: 'proj-1' })).ok, true);
  assert.deepEqual(calls.at(-1).body, { projectId: 'proj-1' });
  for (const status of [401, 403]) {
    firstStatus = status;
    assert.equal((await service.createConversation()).ok, true);
    assert.match(calls.at(-1).url, /127\.0\.0\.1:2/);
    assert.equal(calls.at(-1).options.headers['x-antigravity-csrf-token'], 'second-csrf');
  }
  firstStatus = 0; networkFail = true;
  assert.equal((await service.createConversation()).ok, true);
  networkFail = false; firstStatus = 500;
  const before = calls.length;
  assert.equal((await service.createConversation()).ok, false); assert.equal(calls.length, before + 1);
  firstStatus = 0; creation = {};
  assert.equal((await service.createConversation()).ok, false);
});

test('Stage 2A Sidecar：配置热重载、九类桥接回执、跨文档失效与本地降级', async (t) => {
  const { data, work, temp } = fixture();
  const source = readFileSync(join(repoRoot, 'src/cdp-layer/sidecar.ts'), 'utf8');
  for (const literal of ['performance: settings.performance', 'workspaceUx: settings.workspaceUx',
    'window.__AGY_PRISM_L2_CONFIG__', 'window.__AGY_PRISM_L2_CFG__', "process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART !== '1'"]) assert.ok(source.includes(literal), literal);
  put(bundleDir, 'cdp-client.js', 'window.fixtureLoaded = true;');
  const configSource = sidecar.buildInjectSource(DEFAULT_SETTINGS, 'doc-a');
  const config = JSON.parse(configSource.split('window.__AGY_PRISM_L2_CONFIG__ = ')[1].split(';\n')[0]);
  assert.deepEqual(config.performance, DEFAULT_SETTINGS.performance);
  assert.deepEqual(config.workspaceUx, DEFAULT_SETTINGS.workspaceUx);
  for (const key of ['theme', 'accentPreset', 'localization', 'domTurboEnabled', 'workspaceUx']) {
    const changed = structuredClone(DEFAULT_SETTINGS);
    if (key === 'domTurboEnabled') changed.performance[key] = !changed.performance[key];
    if (key === 'workspaceUx') changed.workspaceUx = { ...changed.workspaceUx, testSetting: true };
    if (key === 'theme') changed.appearance.theme = changed.appearance.theme === 'paper' ? 'obsidian' : 'paper';
    if (key === 'accentPreset') changed.appearance.accentPreset = changed.appearance.accentPreset === 'amber' ? 'cobalt' : 'amber';
    if (key === 'localization') changed.localization.locale = changed.localization.locale === 'en' ? 'zh-TW' : 'en';
    const structural = ['domTurboEnabled', 'workspaceUx'].includes(key);
    assert.equal(sidecar.computeSettingsFingerprint(changed) !== sidecar.computeSettingsFingerprint(DEFAULT_SETTINGS), structural, key);
    assert.equal(sidecar.computeHotAppearanceFingerprint(changed) !== sidecar.computeHotAppearanceFingerprint(DEFAULT_SETTINGS), ['theme', 'accentPreset'].includes(key), key);
    assert.equal(sidecar.computeHotLocalizationFingerprint(changed) !== sidecar.computeHotLocalizationFingerprint(DEFAULT_SETTINGS), key === 'localization', key);
  }
  const importOnly = spawnSync(process.execPath, ['--input-type=module', '-e', 'await import(' + JSON.stringify(pathToFileURL(join(bundleDir, 'sidecar.mjs')).href) + ')'], {
    env: process.env, encoding: 'utf8', timeout: 3000
  });
  assert.equal(importOnly.status, 0, importOnly.stderr); assert.equal(importOnly.stdout, '');
  assert.equal(existsSync(join(process.env.PLUGIN_DATA, 'layer2-status.json')), false);

  execFileSync('git', ['init', '-q'], { cwd: work });
  const file = put(work, 'sample.ts', 'const one = 1;\nconst two = 2;\n');
  put(work, '.env', 'API_KEY=hidden');
  put(work, 'package.json', '{"name":"fixture"}');
  put(testHome, '.gemini/antigravity/brain/session-a/.system_generated/logs/transcript.jsonl',
    [{ type: 'USER_INPUT', content: '实现安全接线 api_key=super-secret-123456' }, { type: 'PLANNER_RESPONSE', content: '完成验证'.repeat(200) }].map(JSON.stringify).join('\n'));
  const replies = [];
  let document = { docGen: 'doc-a', mainContextId: 7 };
  let offline = false;
  const updates = [];
  const service = {
    listSessions: async () => { if (offline) throw new Error('LS offline'); return [{ conversationId: 'session-a', title: '会话 A', workspace: 'project-a',
      lastModifiedMs: Date.now(), preview: '', stepCount: 0, pinned: false, starred: false, archived: false }]; },
    updateSessionAnnotations: async (id, annotations) => { updates.push({ id, annotations }); return { ok: false, error: 'official offline' }; },
    createConversation: async (options) => ({ ok: true, conversationId: 'new-a', conversation: { id: 'new-a', annotations: { title: options.title } } })
  };
  const ctx = {
    docGen: 'doc-a', mainContextId: 7, dataDir: data, getCurrentDocument: () => document,
    searchService: service,
    analyticsService: {
      resolveSessionWorkspaceDir: () => work, listRecentWorkspaces: () => [{ path: work, name: 'project-a' }],
      readSummariesMap: () => new Map([['local-a', { conversationId: 'local-a', title: '本地摘要', lastModifiedMs: 123, stepCount: 2,
        parentConversationId: '', projectId: 'project-a', workspacePaths: [work] }]]),
      listRecentSessionFiles: () => [{ conversationId: 'radar-local', mtimeMs: Date.now(), source: 'desktop' }],
      getActiveSessionMetrics: () => null
    },
    send: (method, params) => {
      assert.equal(method, 'Runtime.evaluate'); assert.equal(params.contextId, 7);
      const payload = JSON.parse(params.expression.slice(params.expression.indexOf('?.(') + 3, -1));
      replies.push(payload); return replies.length;
    }
  };
  const dispatch = async (type, args = {}) => {
    replies.length = 0;
    await sidecar.dispatchLayer2BridgeMessage({ docGen: 'doc-a', type, requestId: 'req-' + type, ...args }, ctx);
    const result = replies.at(-1);
    assert.ok(result, type); assert.equal(result.requestId, 'req-' + type); assert.equal(result.docGen, 'doc-a');
    return result;
  };
  await sidecar.dispatchLayer2BridgeMessage({ docGen: 'old', type: 'quote_session_summary', conversationId: 'session-a' }, ctx);
  assert.deepEqual(replies, []);
  document = { docGen: 'doc-a', mainContextId: 8 };
  await sidecar.dispatchLayer2BridgeMessage({ docGen: 'doc-a', type: 'quote_session_summary', conversationId: 'session-a' }, ctx);
  assert.deepEqual(replies, []); document = { docGen: 'doc-a', mainContextId: 7 };

  const quick = await dispatch('file_quicklook', { filePath: file, startLine: 2, endLine: 2 });
  assert.equal(quick.type, 'file_quicklook_result'); assert.equal(quick.payload.rootDir, work); assert.equal(quick.payload.relPath, 'sample.ts');
  assert.equal(quick.payload.content.trim(), 'const two = 2;');
  assert.equal((await dispatch('file_quicklook', { filePath: join(work, '.env') })).payload.blocked, true);
  const outside = put(temp, 'elsewhere/file.txt', 'outside root fallback');
  const outsideQuick = await dispatch('file_quicklook', { filePath: outside });
  assert.equal(outsideQuick.payload.ok, false, '超出已授权工作区范围的 filePath 必须被安全拦截');
  assert.match(outsideQuick.payload.error || '', /安全拦截|超出/);
  assert.equal((await dispatch('file_quicklook', { relPath: 'sample.ts', mode: 'invalid' })).payload.ok, false);

  // open_local_file 路径解析回归：工作区内外本地绝对路径、file:// URI、..前缀文件与软链均放行，非法协议/相对路径/空字节拒绝
  const dotDotFile = put(work, '..config', 'ok');
  const escapedLink = join(work, 'escape-link.txt');
  symlinkSync(outside, escapedLink);
  const allowedFileUri = sidecar.resolveAuthorizedOpenLocalFile(`${pathToFileURL(file).href}#L2`, [work]);
  assert.ok(allowedFileUri, '合法 file:// URI + 行号锚点应通过校验');
  assert.equal(allowedFileUri.path, file);
  assert.equal(allowedFileUri.line, 2);
  assert.ok(sidecar.resolveAuthorizedOpenLocalFile(dotDotFile, [work]), '.. 前缀合法文件不应被误杀');
  const outsideFile = sidecar.resolveAuthorizedOpenLocalFile(`${outside}#L3`, [work]);
  assert.ok(outsideFile, '工作区范围之外的本地文件应允许打开');
  assert.equal(outsideFile.path, outside);
  assert.equal(outsideFile.line, 3);
  const escapedResult = sidecar.resolveAuthorizedOpenLocalFile(`${escapedLink}#L1`, [work]);
  assert.ok(escapedResult, '指向工作区外的软链应允许打开');
  assert.equal(escapedResult.path, escapedLink);
  assert.equal(escapedResult.line, 1);
  assert.equal(sidecar.resolveAuthorizedOpenLocalFile('relative/path.txt'), null, '相对路径应拒绝');
  assert.equal(sidecar.resolveAuthorizedOpenLocalFile('vscode-remote://ssh-remote+host/tmp/a.txt'), null, '远程 URI 应拒绝');
  assert.equal(sidecar.resolveAuthorizedOpenLocalFile(`${file}\0bad`), null, '含空字节路径应拒绝');

  const taxonomy = await dispatch('session_taxonomy');
  assert.equal(taxonomy.type, 'session_taxonomy_result'); assert.equal(taxonomy.data.action, 'get'); assert.equal(taxonomy.data.sessions.length, 1);
  const folder = (await dispatch('session_taxonomy', { action: 'create_folder', name: '项目', projectKey: 'project-a' })).data.folder;
  const tag = (await dispatch('session_taxonomy', { action: 'upsert_tag', name: '标签' })).data.tag;
  const assigned = await dispatch('session_taxonomy', { action: 'assign', conversationId: 'session-a', folderId: folder.id, tags: [tag.id] });
  assert.equal(assigned.data.ok, true); assert.match(assigned.data.syncWarning, /official offline/);
  assert.deepEqual(updates.at(-1).annotations, { conversationGroupId: folder.id, tags: ['标签'] });
  const switcher = await dispatch('list_switcher_sessions', { filter: 'sample', maxFiles: 10 });
  assert.equal(switcher.type, 'switcher_sessions_result');
  assert.deepEqual(Object.keys(switcher.data).sort(), ['ok', 'sessions', 'taxonomy', 'activeProject', 'projectLabels', 'projectAliases', 'rootDir', 'files', 'fileTree', 'radarCounts', 'generatedAtMs'].sort());
  assert.equal(switcher.data.sessions.find((item) => item.conversationId === 'session-a').folderId, folder.id);
  assert.equal(switcher.data.files[0].relPath, 'sample.ts');
  assert.equal(switcher.data.activeProject, 'project-a');
  assert.equal(switcher.data.radarCounts.total, 1);
  offline = true;
  const fallback = await dispatch('list_switcher_sessions');
  assert.equal(fallback.data.ok, true); assert.ok(fallback.data.sessions.some((item) => item.conversationId === 'local-a'));
  assert.ok(fallback.data.sessions.some((item) => item.conversationId === 'radar-local'));
  offline = false;
  await dispatch('session_taxonomy', { action: 'reorder', folderKey: folder.id, orderedConversationIds: ['session-a'] });
  const folderB = (await dispatch('session_taxonomy', { action: 'create_folder', name: '项目二', projectKey: 'project-a' })).data.folder;
  const reorderedBridge = await dispatch('session_taxonomy', { action: 'reorder_folders', projectKey: 'project-a', parentId: null, orderedFolderIds: [folderB.id, folder.id] });
  assert.equal(reorderedBridge.data.ok, true);
  assert.deepEqual(
    reorderedBridge.data.store.folders.sort((a, b) => a.sortOrder - b.sortOrder).map((item) => item.id),
    [folderB.id, folder.id]
  );
  assert.match((await dispatch('session_taxonomy', { action: 'delete_tag', tagIdOrName: tag.id })).data.syncWarning, /official offline/);
  const deletedFolder = await dispatch('session_taxonomy', { action: 'delete_folder', folderId: folder.id });
  assert.equal(deletedFolder.data.store.sessions['session-a'].folderId, null);
  assert.equal(updates.at(-1).annotations.conversationGroupId, '');

  const ignore = await dispatch('add_antigravity_ignore', { filePath: file });
  assert.equal(ignore.type, 'add_antigravity_ignore_result'); assert.equal(ignore.result.ok, true);
  assert.ok(replies.some((item) => item.type === 'toast'));
  assert.match(readFileSync(join(work, '.antigravityignore'), 'utf8'), /sample\.ts/);
  const quote = await dispatch('quote_session_summary', { conversationId: 'session-a', maxChars: 350, title: '摘要 A' });
  assert.equal(quote.type, 'quote_session_summary_result'); assert.equal(quote.ok, true, JSON.stringify(quote));
  assert.equal(quote.chip.kind, 'session_summary'); assert.ok(quote.chip.content.length <= 350);
  assert.ok(quote.chip.estTokens > 0); assert.doesNotMatch(quote.chip.content, /super-secret/);
  assert.equal((await dispatch('quote_session_summary', { conversationId: '../unsafe' })).ok, false);
  assert.equal((await dispatch('quote_session_summary', { conversationId: 'missing' })).ok, false);

  const sessionAction = await dispatch('session_action', { conversationId: 'session-a', tags: [], conversationGroupId: '', pinned: true });
  assert.equal(sessionAction.type, 'session_action_result'); assert.equal(sessionAction.ok, false);
  assert.deepEqual(updates.at(-1).annotations.tags, []); assert.equal(updates.at(-1).annotations.conversationGroupId, '');
  service.updateSessionAnnotations = async () => ({ ok: true });
  assert.equal((await dispatch('session_action', { conversationId: 'session-a', tags: ['ready'], conversationGroupId: 'group' })).ok, true);
  const created = await dispatch('create_conversation', { title: '新会话', initialPrompt: 'hello' });
  assert.equal(created.type, 'create_conversation_result'); assert.equal(created.ok, true);
  assert.equal(created.conversationId, 'new-a'); assert.equal(created.conversation.annotations.title, '新会话');
  const targetFolder = (await dispatch('session_taxonomy', { action: 'create_folder', projectKey: 'proj-folder', name: '新建会话分区' })).data.folder;
  const createdInFolder = await dispatch('create_conversation', { projectKey: 'proj-folder', folderId: targetFolder.id });
  assert.equal(createdInFolder.ok, true);
  assert.equal(createdInFolder.folderId, targetFolder.id);
  assert.equal(createdInFolder.store.sessions['new-a'].folderId, targetFolder.id);
  assert.equal(JSON.parse(readFileSync(join(data, 'session-taxonomy.json'), 'utf8')).sessions['new-a'].folderId, targetFolder.id);
  // 同一分区已有刚创建的无对话内容空白会话时，再次新建应直接复用而不重复调用 createConversation
  let duplicateCalls = 0;
  const origCreate = service.createConversation;
  service.createConversation = async (...args) => { duplicateCalls++; return origCreate(...args); };
  const reusedInFolder = await dispatch('create_conversation', { projectKey: 'proj-folder', folderId: targetFolder.id });
  assert.equal(reusedInFolder.ok, true);
  assert.equal(reusedInFolder.reused, true);
  assert.equal(reusedInFolder.conversationId, 'new-a');
  assert.equal(duplicateCalls, 0, '同分区存在空白会话时不应重复新建');
  // 若带有初始提问内容，则仍应新建独立会话
  const createdWithPrompt = await dispatch('create_conversation', { projectKey: 'proj-folder', folderId: targetFolder.id, initialPrompt: '继续排查' });
  assert.equal(createdWithPrompt.ok, true);
  assert.equal(createdWithPrompt.reused, undefined);
  assert.equal(duplicateCalls, 1);
  service.createConversation = async () => ({ ok: false, error: 'offline' });
  assert.equal((await dispatch('create_conversation')).ok, false); assert.ok(replies.some((item) => item.type === 'toast'));

  for (const nextDocument of [{ docGen: 'doc-b', mainContextId: 7 }, { docGen: 'doc-a', mainContextId: 8 }]) {
    let complete;
    service.createConversation = () => new Promise((resolve) => { complete = resolve; });
    replies.length = 0;
    const pending = sidecar.dispatchLayer2BridgeMessage({ docGen: 'doc-a', type: 'create_conversation', requestId: 'late' }, ctx);
    document = nextDocument;
    complete({ ok: true, conversationId: 'late' });
    await pending;
    assert.deepEqual(replies, [], '请求执行期间文档或主上下文变化后禁止回包');
    document = { docGen: 'doc-a', mainContextId: 7 };
  }
});

function sessionBridgeFixture() {
  const paths = fixture();
  const sessions = [{ conversationId: 'history-' + basename(paths.temp), title: '历史会话',
    lastModifiedMs: Date.now() - 3 * 86_400_000, preview: '', stepCount: 2, workspace: '历史项目',
    conversationGroupId: 'official-folder', isSubagent: false, pinned: false, starred: false, archived: false }];
  const summaries = new Map(sessions.map((item) => [item.conversationId, {
    ...item, parentConversationId: '', projectId: 'history-project', workspacePaths: [paths.work]
  }]));
  const recentFiles = [];
  const replies = [];
  const ctx = {
    docGen: 'history-doc', mainContextId: 7, dataDir: paths.data,
    getCurrentDocument: () => ({ docGen: 'history-doc', mainContextId: 7 }),
    searchService: { listSessions: async () => sessions, updateSessionAnnotations: async () => ({ ok: true }) },
    // 仅替换会话来源；分类落盘、雷达时间推导与文件遍历均使用真实实现。
    analyticsService: {
      resolveSessionWorkspaceDir: () => paths.work, listRecentWorkspaces: () => [{ path: paths.work, name: '历史项目' }],
      readSummariesMap: () => summaries, listRecentSessionFiles: () => recentFiles, getActiveSessionMetrics: () => null
    },
    send: (method, params) => {
      assert.equal(method, 'Runtime.evaluate'); assert.equal(params.contextId, 7);
      replies.push(JSON.parse(params.expression.slice(params.expression.indexOf('?.(') + 3, -1)));
      return replies.length;
    }
  };
  const dispatch = async (type, args = {}) => {
    replies.length = 0;
    await sidecar.dispatchLayer2BridgeMessage({ docGen: 'history-doc', requestId: type, type, ...args }, ctx);
    assert.equal(replies.length, 1, type);
    assert.equal(replies[0].docGen, 'history-doc'); assert.equal(replies[0].requestId, type);
    return replies[0].data;
  };
  return { ...paths, sessions, summaries, recentFiles, analytics: ctx.analyticsService, dispatch };
}

test('Stage 2A Sidecar：分类时间不污染历史会话，跨分区清除排序且显式排序仍生效', async () => {
  const { data, sessions, summaries, recentFiles, dispatch } = sessionBridgeFixture();
  const { conversationId: cid, lastModifiedMs } = sessions[0];
  const tax = async (args) => {
    const result = await dispatch('session_taxonomy', args);
    assert.equal(result.ok, true, JSON.stringify(result));
    return result;
  };
  const folderA = (await tax({ action: 'create_folder', projectKey: 'history-project', name: '分区 A' })).folder;
  const folderB = (await tax({ action: 'create_folder', projectKey: 'history-project', name: '分区 B' })).folder;
  const started = Date.now();
  await tax({ action: 'assign', conversationId: cid, folderId: folderA.id });
  const ordered = await tax({ action: 'reorder', folderKey: folderA.id, orderedConversationIds: [cid] });
  assert.equal(ordered.store.sessions[cid].sortOrder, 0);
  const tagged = await tax({ action: 'assign', conversationId: cid, tags: ['保留标签'] });
  assert.equal(tagged.session.sortOrder, 0, '同分区仅修改标签必须保留排序');
  await tax({ action: 'assign', conversationId: cid, folderId: folderB.id });
  const saved = JSON.parse(readFileSync(join(data, 'session-taxonomy.json'), 'utf8'));
  assert.equal(saved.sessions[cid].sortOrder, undefined);
  assert.equal(Object.hasOwn(saved.sessions[cid], 'sortOrder'), false);
  assert.equal(saved.sessions[cid].folderId, folderB.id);
  assert.deepEqual(saved.orderMap[folderA.id], []);
  assert.ok(saved.sessions[cid].updatedAtMs >= started && saved.sessions[cid].updatedAtMs <= Date.now());

  // 无雷达、历史雷达以及零时间雷达都不能把分类操作时间当成对话时间。
  for (const radarTime of [undefined, lastModifiedMs, 0]) {
    recentFiles.splice(0, recentFiles.length, ...(radarTime === undefined ? []
      : [{ conversationId: cid, mtimeMs: radarTime, source: 'desktop' }]));
    const switcher = await dispatch('list_switcher_sessions');
    assert.equal(switcher.ok, true, JSON.stringify(switcher));
    for (const result of [switcher, await tax({ action: 'get' })]) {
      const item = result.sessions.find((entry) => entry.conversationId === cid);
      assert.equal(item.updatedAtMs, lastModifiedMs);
      assert.equal(item.lastModifiedMs, lastModifiedMs);
      assert.equal(item.folderId, folderB.id); assert.equal(item.sortOrder, undefined);
      assert.deepEqual(item.tags, ['保留标签']);
    }
    assert.deepEqual(switcher.taxonomy.sessions[cid], saved.sessions[cid]);
  }
  const explicit = await tax({ action: 'assign', conversationId: cid, folderId: folderA.id, sortOrder: 7 });
  assert.equal(explicit.session.sortOrder, 7, '移动分区时显式排序必须生效');
  assert.equal(JSON.parse(readFileSync(join(data, 'session-taxonomy.json'), 'utf8')).sessions[cid].sortOrder, 7);
  for (const result of [await dispatch('list_switcher_sessions'), await tax({ action: 'get' })]) {
    assert.equal(result.sessions.find((item) => item.conversationId === cid).sortOrder, 7);
  }
  await tax({ action: 'assign', conversationId: cid, folderId: null });
  for (const result of [await dispatch('list_switcher_sessions'), await tax({ action: 'get' })]) {
    const item = result.sessions.find((entry) => entry.conversationId === cid);
    assert.equal(item.folderId, null, '显式清空分组不能回退到官方旧分组');
    assert.equal(item.sortOrder, undefined);
  }

  // 官方缺少时间时仅补摘要时间，两个来源都无时间时不能使用分类操作时间兜底。
  sessions[0].lastModifiedMs = 0;
  for (const result of [await dispatch('list_switcher_sessions'), await tax({ action: 'get' })]) {
    const item = result.sessions.find((entry) => entry.conversationId === cid);
    assert.equal(item.updatedAtMs, lastModifiedMs); assert.equal(item.lastModifiedMs, 0);
  }
  summaries.delete(cid);
  const withoutTime = await dispatch('list_switcher_sessions');
  assert.equal(withoutTime.sessions[0].updatedAtMs, 0);
  recentFiles.length = 0;
  for (const result of [await dispatch('list_switcher_sessions'), await tax({ action: 'get' })]) {
    const item = result.sessions.find((entry) => entry.conversationId === cid);
    assert.equal(item.updatedAtMs, undefined); assert.equal(item.lastModifiedMs, 0);
  }
});

test('Stage 2A Sidecar：skipFiles 跳过目录读取，筛选与子目录请求保留文件契约', async (t) => {
  const { data, work, temp, sessions, dispatch } = sessionBridgeFixture();
  put(work, 'keep.ts', 'const kept = true;');
  put(work, 'other.txt', '其他文件');
  put(work, 'nested/child.ts', 'const child = true;');
  const assigned = await dispatch('session_taxonomy', { action: 'assign', conversationId: sessions[0].conversationId, folderId: null, tags: ['文件测试'] });
  assert.equal(assigned.ok, true);
  const reads = [];
  const originalReaddir = fs.readdirSync;
  t.mock.method(fs, 'readdirSync', (path, options) => {
    if (path === work || path === join(work, 'nested')) reads.push(path);
    return originalReaddir(path, options);
  });
  // 同步内置模块的具名导出，让已加载的 sidecar 也走目录读取计数器。
  syncBuiltinESMExports();
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });
  const baseline = await dispatch('list_switcher_sessions');
  assert.equal(baseline.ok, true); assert.equal(baseline.fileTree.ok, true);
  assert.deepEqual(baseline.files.map((item) => item.relPath), ['nested', 'keep.ts', 'other.txt']);
  assert.deepEqual(baseline.files, baseline.fileTree.entries);
  assert.deepEqual(reads, [work]);

  for (const args of [{}, { relDir: '  ', filter: '  ' }, { rootDir: join(temp, 'missing') }]) {
    reads.length = 0;
    const result = await dispatch('list_switcher_sessions', { skipFiles: true, ...args });
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(Object.hasOwn(result, 'files'), false);
    assert.equal(Object.hasOwn(result, 'fileTree'), false);
    for (const key of ['sessions', 'taxonomy', 'radarCounts', 'projectLabels']) assert.deepEqual(result[key], baseline[key], key);
    assert.deepEqual(reads, [], '纯会话请求不能遍历工作区目录');
  }
  for (const [args, expectedPaths, directory] of [
    [{ skipFiles: true, filter: 'keep' }, ['keep.ts'], work],
    [{ skipFiles: true, relDir: 'nested' }, ['nested/child.ts'], join(work, 'nested')],
    [{ skipFiles: false }, ['nested', 'keep.ts', 'other.txt'], work]
  ]) {
    reads.length = 0;
    const result = await dispatch('list_switcher_sessions', args);
    assert.equal(result.ok, true); assert.equal(result.fileTree.ok, true);
    assert.deepEqual(result.files.map((item) => item.relPath), expectedPaths);
    assert.deepEqual(result.files, result.fileTree.entries);
    assert.deepEqual(reads, [directory]);
  }
  const invalid = await dispatch('list_switcher_sessions', { skipFiles: 'true' });
  assert.equal(invalid.ok, false); assert.match(invalid.error, /skipFiles/);
  assert.deepEqual(JSON.parse(readFileSync(join(data, 'session-taxonomy.json'), 'utf8')), baseline.taxonomy);
});

test('Stage 2A 构建：两处浏览器产物显式保留 UTF-8 且内联标签转义不变', () => {
  const source = readFileSync(join(repoRoot, 'scripts/build.mjs'), 'utf8');
  const configs = [...source.matchAll(/^  (?:const uiResult = )?await build\(\{([\s\S]*?)^  \}\);/gm)].map((match) => match[1]);
  assert.equal(configs.length, 2);
  for (const marker of ["outfile: resolve(distDir, 'cdp-client.js')", "entryPoints: [resolve(rootDir, 'src/app-ui/app.ts')]"]) {
    const config = configs.find((item) => item.includes(marker));
    assert.ok(config, marker);
    assert.match(config, /platform: 'browser'/);
    assert.match(config, /^\s*charset: 'utf8',?$/m, marker);
  }
  assert.ok(source.includes("const jsCode = uiResult.outputFiles[0].text;"));
  assert.ok(source.includes("const htmlOut = resolve(distDir, 'app.html');"));
  assert.ok(source.includes("const safeJs = jsCode.replace(/<\\/script>/gi, '<\\\\/script>');"));
  assert.ok(source.includes("const safeCss = cssCode.replace(/<\\/style>/gi, '<\\\\/style>');"));
  assert.ok(source.includes('<script type="module">${safeJs}</script>'));
  assert.ok(source.includes('<style>${safeCss}</style>'));
});

test('Stage 2A Sidecar：雷达已读回执保持活跃状态、持久化与非法会话防护', async (t) => {
  const { data, work, temp } = fixture();
  const brainRoot = join(testHome, '.gemini', 'antigravity', 'brain');
  const ids = Object.fromEntries(['a', 'b', 'c', 'd'].map((key) => [key, 'radar-' + basename(temp) + '-' + key]));
  const updatedAtMs = Date.now() - 1000;
  t.after(() => {
    for (const cid of Object.values(ids)) rmSync(join(brainRoot, cid), { recursive: true, force: true });
  });
  for (const [cid, status, toolName] of [
    [ids.a, 'DONE', ''], [ids.b, 'RUNNING', 'run_command'], [ids.c, 'WAITING', 'ask_question'], [ids.d, 'DONE', '']
  ]) {
    // 完成会话以无待执行工具的最终响应结尾；运行与待回答会话保留未完成的工具调用。
    const events = [
      { step_index: 1, source: 'USER', type: 'USER_INPUT', content: '测试请求', created_at: new Date(updatedAtMs - 1000).toISOString() },
      { step_index: 2, source: 'MODEL', type: 'PLANNER_RESPONSE', status, content: '测试响应', created_at: new Date(updatedAtMs).toISOString(),
        ...(toolName ? { tool_calls: [{ name: toolName, args: {} }] } : {}) }
    ];
    put(brainRoot, cid + '/.system_generated/logs/transcript.jsonl', events.map(JSON.stringify).join('\n') + '\n');
  }
  const sessions = Object.values(ids).map((conversationId) => ({
    conversationId, title: conversationId, lastModifiedMs: updatedAtMs, stepCount: 2, preview: '', workspace: '雷达测试项目',
    isSubagent: false, pinned: false, starred: false, archived: false
  }));
  const replies = [];
  const ctx = {
    docGen: 'radar-doc', mainContextId: 7, dataDir: data,
    getCurrentDocument: () => ({ docGen: 'radar-doc', mainContextId: 7 }),
    searchService: { listSessions: async () => sessions },
    // 只替换会话索引输入；状态推导、已读回执和持久化均走真实实现。
    analyticsService: {
      resolveSessionWorkspaceDir: () => work, listRecentWorkspaces: () => [{ path: work, name: '雷达测试项目' }],
      readSummariesMap: () => new Map(sessions.map((item) => [item.conversationId, {
        ...item, parentConversationId: '', projectId: 'radar-project', workspacePaths: [work]
      }])),
      listRecentSessionFiles: () => sessions.map((item) => ({ conversationId: item.conversationId, mtimeMs: updatedAtMs, source: 'desktop' })),
      getActiveSessionMetrics: () => null
    },
    send: (method, params) => {
      assert.equal(method, 'Runtime.evaluate'); assert.equal(params.contextId, 7);
      replies.push(JSON.parse(params.expression.slice(params.expression.indexOf('?.(') + 3, -1)));
      return replies.length;
    }
  };
  const dispatch = async (type, args = {}) => {
    replies.length = 0;
    await sidecar.dispatchLayer2BridgeMessage({ docGen: 'radar-doc', type, requestId: 'radar-' + type, ...args }, ctx);
    assert.equal(replies.length, 1, type);
    const result = replies[0];
    assert.equal(result.docGen, 'radar-doc'); assert.equal(result.requestId, 'radar-' + type);
    return result;
  };
  const list = async (args = {}) => {
    const result = await dispatch('list_switcher_sessions', args);
    assert.equal(result.type, 'switcher_sessions_result'); assert.equal(result.data.ok, true, JSON.stringify(result));
    assert.equal(result.data.sessions.length, 4);
    return result.data;
  };
  const stateOf = (snapshot, cid) => snapshot.sessions.find((item) => item.conversationId === cid)?.state;
  const stateFile = join(data, 'radar-state.json');
  const readAcknowledged = () => JSON.parse(readFileSync(stateFile, 'utf8')).acknowledgedDoneTsByCid;
  const initial = await list();
  for (const [cid, state] of [[ids.a, 'unread_done'], [ids.b, 'running'], [ids.c, 'waiting_input'], [ids.d, 'unread_done']]) {
    assert.equal(stateOf(initial, cid), state, cid);
  }
  assert.equal(initial.radarCounts.unreadDone, 2);
  assert.equal(existsSync(stateFile), false, '只读扫描不能创建已读状态文件');

  // 在尚无状态文件时检查非法输入，避免只比较已有内容而漏掉意外写盘。
  for (const activeConversationId of ['../escape', '', '   ']) {
    const result = await list({ activeConversationId });
    assert.equal(stateOf(result, ids.a), 'unread_done');
    assert.equal(result.radarCounts.unreadDone, 2);
    assert.equal(existsSync(stateFile), false);
  }
  for (const args of [{ conversationId: '../escape' }, { conversationId: '' }, {}]) {
    const result = await dispatch('ack_radar_session', args);
    assert.equal(result.type, 'ack_radar_session_result'); assert.equal(result.ok, false);
    assert.match(result.error, /conversationId/);
    assert.equal(existsSync(stateFile), false);
  }

  const autoAckStarted = Date.now();
  const active = await list({ activeConversationId: ' ' + ids.a + ' ' });
  assert.equal(stateOf(active, ids.a), 'idle');
  assert.equal(active.radarCounts.unreadDone, initial.radarCounts.unreadDone - 1);
  const acknowledgedAtMs = readAcknowledged()[ids.a];
  assert.ok(acknowledgedAtMs >= Math.max(autoAckStarted, updatedAtMs) && acknowledgedAtMs <= Date.now());
  const persisted = await list();
  assert.equal(stateOf(persisted, ids.a), 'idle'); assert.equal(persisted.radarCounts.unreadDone, 1);
  const savedState = readFileSync(stateFile, 'utf8');
  for (const [cid, state] of [[ids.b, 'running'], [ids.c, 'waiting_input']]) {
    const result = await list({ activeConversationId: cid });
    assert.equal(stateOf(result, cid), state); assert.equal(stateOf(result, ids.a), 'idle');
    assert.equal(result.radarCounts.unreadDone, 1);
    assert.equal(Object.hasOwn(readAcknowledged(), cid), false);
    assert.equal(readFileSync(stateFile, 'utf8'), savedState);
  }
  assert.equal((await list({ activeConversationId: '../escape' })).radarCounts.unreadDone, 1);
  assert.equal(readFileSync(stateFile, 'utf8'), savedState);

  const ack = await dispatch('ack_radar_session', { conversationId: ' ' + ids.d + ' ', updatedAtMs });
  assert.deepEqual(ack, { type: 'ack_radar_session_result', ok: true, conversationId: ids.d,
    docGen: 'radar-doc', requestId: 'radar-ack_radar_session' });
  assert.equal(readAcknowledged()[ids.d], updatedAtMs);
  const afterAck = await list();
  assert.equal(stateOf(afterAck, ids.d), 'idle'); assert.equal(stateOf(afterAck, ids.a), 'idle');
  assert.equal(afterAck.radarCounts.unreadDone, 0);

  const defaultAckStarted = Date.now();
  const defaultAck = await dispatch('ack_radar_session', { conversationId: ids.d });
  assert.deepEqual(defaultAck, ack);
  const defaultAckTs = readAcknowledged()[ids.d];
  assert.ok(defaultAckTs >= defaultAckStarted && defaultAckTs <= Date.now());
  assert.equal((await list()).radarCounts.unreadDone, 0);
  assert.deepEqual(Object.keys(readAcknowledged()).sort(), [ids.a, ids.d].sort());
});

function radarTimeFixture(t) {
  const base = sessionBridgeFixture();
  const now = Date.now();
  const oldMs = now - 20 * 3_600_000;
  const mtimeMs = now - 2000;
  const cid = base.sessions[0].conversationId;
  const brainRoot = join(testHome, '.gemini', 'antigravity', 'brain');
  base.sessions[0].lastModifiedMs = oldMs;
  base.summaries.get(cid).lastModifiedMs = oldMs;
  // 模拟移动分区写入 .db-wal 后，会话文件索引只刷新了 mtime。
  base.recentFiles.push({ conversationId: cid, mtimeMs, source: 'desktop' });
  t.after(() => {
    rmSync(join(brainRoot, cid), { recursive: true, force: true });
    rmSync(base.temp, { recursive: true, force: true });
  });
  const transcript = (updatedAtMs = oldMs, status = 'DONE') => {
    const events = [
      { step_index: 1, source: 'USER', type: 'USER_INPUT', content: '历史请求', created_at: new Date(updatedAtMs - 1000).toISOString() },
      { step_index: 2, source: 'MODEL', type: 'PLANNER_RESPONSE', status, content: '会话响应', created_at: new Date(updatedAtMs).toISOString(),
        ...(status === 'RUNNING' ? { tool_calls: [{ name: 'run_command', args: {} }] } : {}) }
    ];
    put(brainRoot, cid + '/.system_generated/logs/transcript.jsonl', events.map(JSON.stringify).join('\n') + '\n');
  };
  const scan = () => {
    const snapshot = scanRadarSnapshot(base.analytics, { dataDir: base.data, brainRoot, nowMs: now });
    assert.equal(snapshot.items.length, 1);
    assert.equal(snapshot.items[0].conversationId, cid);
    return snapshot.items[0];
  };
  const list = async () => {
    const result = await base.dispatch('list_switcher_sessions', { skipFiles: true });
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.sessions.length, 1);
    assert.equal(result.sessions[0].conversationId, cid);
    return result.sessions[0];
  };
  return { ...base, cid, brainRoot, oldMs, mtimeMs, transcript, scan, list };
}

test('P1-1 雷达与切换列表：老会话完成时间不受 .db-wal mtime 污染', async (t) => {
  const { analytics, oldMs, transcript, scan, list } = radarTimeFixture(t);
  transcript();
  analytics.getActiveSessionMetrics = () => ({ lastModifiedMs: oldMs });
  const radarItem = scan();
  assert.equal(radarItem.updatedAtMs, oldMs);
  assert.equal(radarItem.state, 'idle', '20 小时前完成的会话不能因移动分区变成 unread_done');
  const item = await list();
  assert.equal(item.updatedAtMs, oldMs);
  assert.equal(item.lastModifiedMs, oldMs);
  assert.equal(item.state, 'idle');
});

test('P1-1 雷达与切换列表：仅摘要时间存在时仍免疫 .db-wal mtime 污染', async (t) => {
  const { sessions, cid, brainRoot, oldMs, scan, list } = radarTimeFixture(t);
  sessions[0].lastModifiedMs = 0;
  // 不创建会话目录，确保任务进度与 metrics 都缺失，真实内容时间仅来自摘要。
  assert.equal(existsSync(join(brainRoot, cid)), false);
  const radarItem = scan();
  assert.equal(radarItem.updatedAtMs, oldMs);
  assert.equal(radarItem.state, 'idle');
  const item = await list();
  assert.equal(item.updatedAtMs, oldMs);
  assert.equal(item.lastModifiedMs, 0);
  assert.equal(item.state, 'idle');
});

test('P1-1 切换列表：非活跃态保留官方时间，实时运行进度采用较新雷达时间', async (t) => {
  for (const state of ['idle', 'unread_done', 'running']) {
    await t.test(state, async (t) => {
      const { analytics, oldMs, mtimeMs, transcript, scan, list } = radarTimeFixture(t);
      // 用真实扫描制造晚于官方时间的雷达结果，不能只验证官方与雷达时间相等的情况。
      if (state === 'idle') analytics.getActiveSessionMetrics = () => ({ lastModifiedMs: mtimeMs });
      else transcript(mtimeMs, state === 'running' ? 'RUNNING' : 'DONE');
      const radarItem = scan();
      assert.equal(radarItem.state, state);
      assert.equal(radarItem.updatedAtMs, mtimeMs);
      assert.ok(radarItem.updatedAtMs > oldMs);
      const item = await list();
      assert.equal(item.updatedAtMs, state === 'running' ? mtimeMs : oldMs);
      assert.equal(item.lastModifiedMs, oldMs);
      assert.equal(item.state, state);
    });
  }
});

test('P1-1 雷达与切换列表：完全缺失内容时间时仍回退文件 mtime', async (t) => {
  const { sessions, summaries, cid, brainRoot, mtimeMs, scan, list } = radarTimeFixture(t);
  sessions[0].lastModifiedMs = 0;
  summaries.clear();
  assert.equal(existsSync(join(brainRoot, cid)), false);
  const radarItem = scan();
  assert.equal(radarItem.updatedAtMs, mtimeMs);
  assert.equal(radarItem.state, 'idle');
  const item = await list();
  assert.equal(item.updatedAtMs, mtimeMs);
  assert.equal(item.lastModifiedMs, 0);
  assert.equal(item.state, 'idle');
});

test('Stage 2A Sidecar：切换列表的雷达扫描传入 100 条上限且雷达上限放宽至 100', async () => {
  const source = readFileSync(join(repoRoot, 'src/cdp-layer/sidecar.ts'), 'utf8');
  const switcher = source.slice(source.indexOf("case 'list_switcher_sessions': {"), source.indexOf("case 'add_antigravity_ignore': {"));
  assert.match(switcher, /scanRadarSnapshot\(analytics,\s*\{[^}]*\blimit:\s*100\s*[,}]/);
  const { scanRadarSnapshot } = await import(pathToFileURL(join(bundleDir, 'radar.mjs')).href).catch(async () => {
    const out = await build({
      entryPoints: [join(repoRoot, 'src/core/radar-service.ts')],
      bundle: true, platform: 'node', format: 'esm', target: 'node22', write: false
    });
    return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
  });
  const { data } = fixture();
  const now = Date.now();
  const recentFiles = Array.from({ length: 110 }, (_, idx) => ({
    conversationId: `limit-check-${idx}`, mtimeMs: now - idx * 1000, source: 'desktop'
  }));
  const summaries = new Map(recentFiles.map((item) => [item.conversationId, {
    conversationId: item.conversationId, title: item.conversationId, lastModifiedMs: item.mtimeMs,
    stepCount: 2, parentConversationId: ''
  }]));
  const stubAnalytics = {
    readSummariesMap: () => summaries,
    listRecentSessionFiles: (n) => recentFiles.slice(0, n),
    getActiveSessionMetrics: () => null
  };
  assert.equal(scanRadarSnapshot(stubAnalytics, { dataDir: data, brainRoot: join(data, 'empty-brain'), nowMs: now }).items.length, 18);
  assert.equal(scanRadarSnapshot(stubAnalytics, { dataDir: data, brainRoot: join(data, 'empty-brain'), limit: 100, nowMs: now }).items.length, 100);
  assert.equal(scanRadarSnapshot(stubAnalytics, { dataDir: data, brainRoot: join(data, 'empty-brain'), limit: 200, nowMs: now }).items.length, 100);
});

test('P1-2 CDP：严格端口白名单与远端宿主特征筛选，拒绝业务网页及子页面', async (t) => {
  const cid = '35765ce4-4404-45aa-98bd-585725aeb9ae';
  const pid = '47aa6cb7-a7ab-46cb-adfc-e18beeed95cf';
  const target = (id, url, title = '', extra = {}) => ({ id, type: 'page', url, title,
    webSocketDebuggerUrl: 'ws://127.0.0.1:9222/devtools/page/' + id, ...extra });
  const hosts = [
    target('conversation', `https://127.0.0.1:51068/c/${cid}?project=${pid}`, '🧩 agy-prism-suite - home-repo - Antigravity'),
    target('home', 'https://127.0.0.1:51068/', 'Antigravity')
  ];
  const denied = [
    ...['', 'Setup', 'Acme', 'Demo - Antigravity'].map((title, i) => target('setup-' + i, 'http://127.0.0.1:8088/setup', title)),
    target('local-business', 'http://localhost:3000/'),
    target('secure-business', 'https://127.0.0.1:8443/setup', 'Setup'),
    { ...hosts[0], id: 'iframe', type: 'iframe' },
    { ...hosts[0], id: 'child', parentId: ' parent-window ' },
    ...['devtools://inspector', 'plugin://app', 'data:text/html,test', 'about:blank', 'blob:http://localhost/id',
      'vscode-webview://view', 'chrome-extension://id/app.html', 'chrome://newtab', 'javascript:alert(1)',
      'ftp://localhost/app.html', 'https://example.com/', 'not a URL', ' ']
      .map((url, i) => target('scheme-' + i, url, 'Antigravity')),
    target('missing-url', undefined), target('non-page', hosts[0].url, 'Antigravity', { type: 'worker' })
  ];
  let responseTargets = [...denied, ...hosts, { ...hosts[0], id: 7 }, { ...hosts[0], webSocketDebuggerUrl: undefined }, null];
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    assert.equal(options.redirect, 'error'); assert.ok(options.signal instanceof AbortSignal);
    return Response.json(responseTargets);
  });
  for (const hubPorts of [undefined, new Set(), new Set([51068, 51069])]) {
    for (const item of denied) assert.equal(sidecar.isAntigravityHostTarget(item, hubPorts), false, JSON.stringify(item));
    for (const item of hosts) assert.equal(sidecar.isAntigravityHostTarget(item, hubPorts), true, item.id);
    assert.deepEqual((await sidecar.listHubTargets(9222, hubPorts ? { hubPorts } : undefined)).map((item) => item.id), ['conversation', 'home']);
  }
  const fake = target('fake', `https://127.0.0.1:8088/c/${cid}`, 'Fake - Antigravity');
  const devtools = target('devtools-path', 'https://127.0.0.1:51068/devtools/inspector', 'Antigravity');
  responseTargets = [fake, devtools, ...hosts];
  assert.equal(sidecar.isAntigravityHostTarget(fake, new Set([51068])), false);
  assert.equal(sidecar.isAntigravityHostTarget(devtools, new Set([51068])), false);
  assert.deepEqual((await sidecar.listHubTargets(9222, { hubPorts: new Set([51068]) })).map((item) => item.id), ['conversation', 'home']);
  for (const url of [
    'file:///Applications/Antigravity.app/Contents/Resources/app/index.html',
    'file:///C:/Program%20Files/Antigravity/resources/app.asar/workbench.html',
    'vscode-file://vscode-app/Applications/Antigravity.app/Contents/Resources/app/workbench.html',
    'app://main',
    'antigravity://main',
    'http://antigravity.local/'
  ]) {
    assert.equal(sidecar.isAntigravityHostTarget(target('shell', url)), true, url);
    assert.equal(sidecar.isAntigravityHostTarget(target('shell-child', url, '', { parentId: 'parent' })), false, url);
  }
  for (const url of [
    'file:///app.html',
    'file:///Users/alice/Downloads/evil.html',
    'file:///tmp/poc.html',
    'file://evil.host/Applications/Antigravity.app/Contents/Resources/app/index.html',
    'file:///Applications/Antigravity.app/Contents/Resources/app/../../evil.html',
    'vscode-file:///app.html',
    'vscode-file://vscode-app/Users/alice/Downloads/evil.html'
  ]) {
    assert.equal(sidecar.isAntigravityHostTarget(target('untrusted-local', url, 'Antigravity')), false, `不应信任任意本地文件 target: ${url}`);
  }
  for (const url of ['https://localhost:51068/', 'https://[::1]:51068/', `https://127.0.0.1:51068/c/${cid}`,
    `https://127.0.0.1:51068/?project=${pid}`, 'http://localhost:51069/new', 'http://localhost:51069/settings/profile',
    'http://localhost:51069/automations', 'http://localhost:51069/customizations/tools', 'http://localhost:51069/workbench']) {
    assert.equal(sidecar.isAntigravityHostTarget(target('route', url, 'Antigravity')), true, url);
  }
  assert.equal(sidecar.isAntigravityHostTarget(target('https-route', `https://localhost:51068/c/${cid}`)), true);
  assert.equal(sidecar.isAntigravityHostTarget(target('http-route', `http://localhost:51069/c/${cid}`)), false);
  assert.equal(sidecar.isAntigravityHostTarget(target('bad-id', 'https://localhost:51068/c/not-a-uuid')), false);
  assert.equal(sidecar.isAntigravityHostTarget(target('bad-project', 'https://localhost:51068/?project=not-a-uuid')), false);
  assert.equal(sidecar.isAntigravityHostTarget(target('default-https', 'https://localhost/'), new Set([443])), true);
  assert.equal(sidecar.isAntigravityHostTarget(target('default-http', 'http://localhost/'), new Set([80])), true);
});

test('P1-2 CDP：仅从存活 Hub 或显式地址发现端口，损坏与缺失文件静默降级', async (t) => {
  const source = readFileSync(join(repoRoot, 'src/cdp-layer/sidecar.ts'), 'utf8');
  const start = source.indexOf('function discoverActiveHubPorts()');
  const end = source.indexOf('/** 轻量消费', start);
  assert.ok(start > source.indexOf('async function pollLoop()') && end > start);
  assert.ok(source.includes('listHubTargets(port, { hubPorts: discoverActiveHubPorts() })'));
  const compiled = await build({ stdin: { contents: [
    "import { existsSync, readdirSync, readFileSync } from 'node:fs';",
    "import { homedir } from 'node:os'; import { join } from 'node:path';",
    source.slice(start, end), 'export { discoverActiveHubPorts };'
  ].join('\n'), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', write: false });
  const { discoverActiveHubPorts } = await import('data:text/javascript;base64,' + Buffer.from(compiled.outputFiles[0].text).toString('base64'));
  const { temp } = fixture();
  const before = { appData: process.env.ANTIGRAVITY_APP_DATA_DIR, address: process.env.ANTIGRAVITY_LS_ADDRESS };
  t.after(() => {
    process.env.ANTIGRAVITY_APP_DATA_DIR = before.appData;
    process.env.ANTIGRAVITY_LS_ADDRESS = before.address;
  });
  process.env.ANTIGRAVITY_APP_DATA_DIR = temp;
  process.env.ANTIGRAVITY_LS_ADDRESS = '127.0.0.1:53068';
  for (const [name, contents] of Object.entries({
    'hub_alive.json': { pid: 101, httpsPort: 51068, httpPort: 51069 },
    'hub_protected.json': { pid: 102, httpsPort: 52068 },
    'hub_dead.json': { pid: 103, httpsPort: 8088 },
    'hub_bad_pid.json': { pid: -1, httpsPort: 8443 },
    'hub_bad_ports.json': { pid: 101, httpsPort: 65536, httpPort: '3000' },
    'hub_fraction.json': { pid: 101, httpsPort: 0, httpPort: 3.5 },
    'unrelated.json': { pid: 101, httpPort: 3000 }
  })) put(temp, 'daemon/' + name, JSON.stringify(contents));
  put(temp, 'daemon/hub_broken.json', '{');
  t.mock.method(process, 'kill', (pid, signal) => {
    assert.equal(signal, 0);
    if (pid !== 101) throw Object.assign(new Error('probe'), { code: pid === 102 ? 'EPERM' : 'ESRCH' });
    return true;
  });
  assert.deepEqual([...discoverActiveHubPorts()].sort((a, b) => a - b), [51068, 51069, 52068, 53068]);
  process.env.ANTIGRAVITY_APP_DATA_DIR = join(temp, 'missing');
  delete process.env.ANTIGRAVITY_LS_ADDRESS;
  assert.deepEqual([...discoverActiveHubPorts()], []);
  process.env.ANTIGRAVITY_LS_ADDRESS = 'https://[::1]:443/';
  assert.deepEqual([...discoverActiveHubPorts()], [443]);
  process.env.ANTIGRAVITY_LS_ADDRESS = 'localhost:65536';
  assert.deepEqual([...discoverActiveHubPorts()], []);
  process.env.ANTIGRAVITY_LS_ADDRESS = 'http://localhost/path:3000';
  assert.deepEqual([...discoverActiveHubPorts()], []);
});

function projectDatabaseFixture() {
  const base = fixture();
  const appData = join(base.temp, 'app-data');
  mkdirSync(appData);
  // 临时目录会被项目映射过滤；Node 所在目录仅用于真实目录的只读校验，不向其中写文件。
  const projectDir = dirname(process.execPath);
  const ids = { home: '47aa6cb7-a7ab-46cb-adfc-e18beeed95cf', daily: '27584a17-918d-453a-a56a-8af6ac372111',
    misc: '004b92bb-23c0-451c-b36b-82ad57c0a222', personal: '11111111-1111-4111-8111-111111111111',
    bare: '22222222-2222-4222-8222-222222222222', duplicateA: '33333333-3333-4333-8333-333333333333',
    duplicateB: '44444444-4444-4444-8444-444444444444' };
  const now = Date.now();
  const paths = [projectDir, base.work];
  const rows = [
    ['home-first', ids.home, paths, now - 6000, ''],
    ['home-fts', ids.home, paths, now - 9000, 'home-repo'],
    ['home-last', ids.home, paths, now - 4000, ''],
    ['daily-active', ids.daily, paths, now - 1000, 'home-repo-daily-recap'],
    ['home-unlisted', ids.home, paths, now, ''],
    ['misc', ids.misc, [], now - 5000, '杂项'],
    ['personal-unlisted', ids.personal, [], now - 7000, '个人'],
    ['bare', ids.bare, [], now - 7000, ''],
    ['directory-only', '', paths, now - 8000, ''],
    ['label-only', '', [], now - 8000, '无 UUID 项目'],
    ['duplicate-a', ids.duplicateA, [], now - 8000, '同名项目'],
    ['duplicate-b', ids.duplicateB, [], now - 8000, '同名项目']
  ];
  const dbPath = join(appData, 'conversation_summaries.db');
  const db = new DatabaseSync(dbPath);
  try {
    db.exec(`CREATE TABLE conversation_summaries (conversation_id TEXT PRIMARY KEY, title TEXT, last_modified_time TEXT,
      step_count INTEGER, parent_conversation_id TEXT, project_id TEXT, workspace_uris TEXT);
      CREATE TABLE conversations_fts (conversation_id TEXT, project TEXT, workspace TEXT);`);
    const insert = db.prepare('INSERT INTO conversation_summaries VALUES (?, ?, ?, ?, ?, ?, ?)');
    const fts = db.prepare('INSERT INTO conversations_fts VALUES (?, ?, ?)');
    for (const [cid, pid, directories, lastMs, label] of rows) {
      insert.run(cid, cid, new Date(lastMs).toISOString(), 2, '', pid, JSON.stringify(directories.map((path) => pathToFileURL(path).href)));
      if (label) fts.run(cid, label, '');
    }
  } finally { db.close(); }
  const conversations = rows.filter(([cid]) => !cid.endsWith('unlisted') && !cid.startsWith('duplicate')).map(([cid, pid, , lastMs]) => ({
    id: cid, annotations: { title: cid }, state: { updateTime: new Date(lastMs).toISOString() },
    metadata: { projectId: cid === 'home-first' || cid === 'bare' ? '' : pid ? ' ' + pid + ' ' : '' }
  }));
  conversations.push({ id: 'legacy-path', metadata: { projectId: ' /legacy/workspace ' } }, { id: 'unbound' });
  return { ...base, ids, projectDir, appData, dbPath, conversations, databaseBytes: readFileSync(dbPath) };
}

test('P1-2 会话映射：真实 SQLite 保留官方 UUID、FTS 优先级与项目目录双键', async (t) => {
  const { ids, projectDir, appData, dbPath, conversations, databaseBytes } = projectDatabaseFixture();
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.ok(String(url).endsWith('/ListConversations'));
    return Response.json({ conversations });
  });
  const service = new SessionSearchService(appData);
  const labels = loadLocalProjectLabels(appData);
  assert.equal(labels[ids.home], 'home-repo · ' + basename(projectDir));
  assert.equal(labels[ids.daily], 'home-repo-daily-recap · ' + basename(projectDir));
  assert.equal(labels[ids.misc], '杂项'); assert.equal(labels[ids.personal], '个人');
  const listed = await service.listSessions();
  const grouped = await service.listGroupedSessions({ includeArchived: true });
  for (const sessions of [listed, grouped.items]) {
    const byId = new Map(sessions.map((item) => [item.conversationId, item]));
    for (const [cid, pid] of [['home-first', ids.home], ['home-fts', ids.home], ['home-last', ids.home], ['daily-active', ids.daily], ['misc', ids.misc]]) {
      assert.equal(byId.get(cid).projectId, pid, cid); assert.equal(byId.get(cid).workspace, labels[pid], cid);
    }
    for (const [cid, workspace] of [['directory-only', basename(projectDir)], ['label-only', '无 UUID 项目'], ['legacy-path', '/legacy/workspace']]) {
      assert.equal(byId.get(cid).projectId, workspace, cid); assert.equal(byId.get(cid).workspace, workspace, cid);
    }
    assert.equal(byId.get('bare').projectId, ids.bare); assert.equal(byId.get('bare').workspace, '');
    assert.equal(byId.get('unbound').workspace, ''); assert.equal(byId.get('unbound').projectId, undefined);
  }
  for (const pid of [ids.home, ids.daily, ids.misc, ids.personal]) assert.equal(grouped.projectLabels[pid], labels[pid]);
  for (const key of [ids.home, ids.daily, labels[ids.home], labels[ids.daily], basename(projectDir)]) {
    assert.equal(grouped.projectPaths[key], projectDir, key);
  }
  assert.ok(!Object.hasOwn(grouped.projectPaths, ids.misc));
  assert.ok(grouped.recentWorkspaces.some((item) => item.path === projectDir));
  assert.equal(grouped.byProject.find((item) => item.projectId === ids.home).total, 3);
  assert.equal(grouped.byProject.find((item) => item.projectId === ids.daily).total, 1);
  const sameName = Object.freeze(listed.slice(0, 2).map((item, i) => Object.freeze({ ...item, projectId: i ? ids.daily : ids.home, workspace: '同名项目' })));
  const distinct = groupSessionsByLifecycle(sameName);
  assert.equal(distinct.byProject.length, 2);
  assert.deepEqual(distinct.projectLabels, { [ids.home]: '同名项目', [ids.daily]: '同名项目' });
  assert.deepEqual(loadLocalProjectLabels(join(appData, 'missing')), {});
  assert.deepEqual(readFileSync(dbPath), databaseBytes, '项目映射只能只读访问数据库');
});

test('P1-2 桥接：项目 UUID 真源、同目录最新活跃项目与分类别名消歧', async (t) => {
  const { ids, appData, data, work, temp, conversations, dbPath, databaseBytes } = projectDatabaseFixture();
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (String(url).endsWith('/ListConversations')) return Response.json({ conversations });
    if (String(url).endsWith('/UpdateConversation')) return Response.json({ conversation: { id: 'home-first' } });
    throw new Error('Unexpected endpoint: ' + url);
  });
  const service = new SessionSearchService(appData);
  const analytics = new SqliteAnalyticsService(appData);
  let sessionOverride;
  const replies = [];
  const ctx = { docGen: 'projects', mainContextId: 1, dataDir: data,
    getCurrentDocument: () => ({ docGen: 'projects', mainContextId: 1 }), analyticsService: analytics,
    searchService: { listSessions: (options) => sessionOverride ? Promise.resolve(sessionOverride) : service.listSessions(options),
      updateSessionAnnotations: (...args) => service.updateSessionAnnotations(...args) },
    send: (_method, params) => { replies.push(JSON.parse(params.expression.slice(params.expression.indexOf('?.(') + 3, -1))); return replies.length; }
  };
  const dispatch = async (type, args = {}) => {
    const body = Object.freeze({ docGen: 'projects', type, requestId: 'projects-' + type, ...args });
    const before = structuredClone(body);
    await sidecar.dispatchLayer2BridgeMessage(body, ctx);
    assert.deepEqual(body, before, '规范化不能修改桥接入参');
    const result = replies.at(-1).data;
    assert.ok(result.projectLabels, JSON.stringify(result));
    return result;
  };
  const switcher = await dispatch('list_switcher_sessions', { rootDir: work, maxFiles: 1 });
  assert.equal(switcher.ok, true); assert.equal(switcher.activeProject, ids.daily);
  for (const [pid, label] of [[ids.home, 'home-repo'], [ids.daily, 'home-repo-daily-recap'], [ids.misc, '杂项'], [ids.personal, '个人']]) {
    assert.equal(switcher.projectLabels[pid], label);
  }
  const get = await dispatch('session_taxonomy');
  assert.equal(get.ok, true);
  for (const sessions of [switcher.sessions, get.sessions]) {
    for (const [cid, pid] of [['home-first', ids.home], ['daily-active', ids.daily], ['misc', ids.misc], ['bare', ids.bare]]) {
      const item = sessions.find((entry) => entry.conversationId === cid);
      assert.equal(item.projectId, pid, cid); assert.equal(item.projectKey, pid, cid);
      if (cid !== 'bare') assert.notEqual(item.workspace, pid, cid);
    }
    assert.equal(sessions.find((item) => item.conversationId === 'legacy-path').projectKey, '/legacy/workspace');
  }
  const home = (await dispatch('session_taxonomy', { action: 'create_folder', name: '工作', projectKey: 'home-repo' })).folder;
  assert.equal(home.projectKey, ids.home);
  const child = await dispatch('session_taxonomy', { action: 'create_folder', name: '子目录', projectKey: 'home-repo', parentId: home.id });
  assert.equal(child.folder.projectKey, ids.home);
  const assigned = await dispatch('session_taxonomy', { action: 'assign', conversationId: 'home-first', folderId: home.id, projectKey: 'home-repo' });
  assert.equal(assigned.ok, true); assert.equal(assigned.store.sessions['home-first'].folderId, home.id);
  const rule = Object.freeze({ name: '自动分类', enabled: true, matchType: 'keyword', pattern: '修复', addTags: [], targetFolderId: home.id, projectKey: 'home-repo' });
  assert.equal((await dispatch('session_taxonomy', { action: 'upsert_rule', rule })).rule.projectKey, ids.home);
  assert.equal((await dispatch('session_taxonomy', { action: 'upsert_rule', projectKey: 'home-repo',
    rule: Object.freeze({ ...rule, projectKey: undefined }) })).rule.projectKey, ids.home);
  const ambiguous = await dispatch('session_taxonomy', { action: 'create_folder', name: '同名顶层', projectKey: '同名项目' });
  assert.equal(ambiguous.folder.projectKey, '同名项目', '多个 UUID 同名时不能猜测归属');
  const duplicate = (await dispatch('session_taxonomy', { action: 'create_folder', name: '指定项目', projectKey: ids.duplicateB })).folder;
  assert.equal((await dispatch('session_taxonomy', { action: 'create_folder', name: '同名子目录', projectKey: '同名项目', parentId: duplicate.id })).folder.projectKey, ids.duplicateB);
  assert.equal((await dispatch('session_taxonomy', { action: 'assign', conversationId: 'duplicate-b', projectKey: '同名项目', folderId: duplicate.id })).ok, true);
  const mismatch = await dispatch('session_taxonomy', { action: 'assign', conversationId: 'misc', projectKey: '杂项', folderId: home.id });
  assert.equal(mismatch.ok, false); assert.equal(mismatch.projectLabels[ids.misc], '杂项');

  // 模拟升级前已保存的友好名目录；新规范化不得改写旧目录，也不能让它覆盖会话的官方 UUID。
  const saved = (await dispatch('session_taxonomy')).store;
  saved.folders.push({ ...home, id: 'legacy-folder', projectKey: 'home-repo' }, { ...home, id: 'manual-folder', projectKey: '手工项目' });
  put(data, 'session-taxonomy.json', JSON.stringify(saved));
  assert.equal((await dispatch('session_taxonomy', { action: 'create_folder', name: '旧目录子项', projectKey: 'home-repo', parentId: 'legacy-folder' })).folder.projectKey, 'home-repo');
  assert.equal((await dispatch('session_taxonomy', { action: 'assign', conversationId: 'home-first', projectKey: 'home-repo', folderId: 'legacy-folder' })).ok, true);
  assert.equal((await dispatch('session_taxonomy', { action: 'assign', conversationId: 'daily-active', projectKey: 'home-repo', folderId: 'legacy-folder' })).ok, false, '他项目会话即使传入历史目录原名也不得跨项目写入');
  const normalized = await dispatch('list_switcher_sessions', { rootDir: work, maxFiles: 1 });
  assert.equal(normalized.sessions.find((item) => item.conversationId === 'home-first').projectKey, ids.home);
  assert.equal(normalized.sessions.find((item) => item.conversationId === 'daily-active').projectKey, ids.daily);
  assert.equal(normalized.activeProject, ids.daily); assert.equal(normalized.projectLabels['手工项目'], '手工项目');

  const listed = await service.listSessions();
  const daily = listed.find((item) => item.conversationId === 'daily-active');
  const homeSession = listed.find((item) => item.conversationId === 'home-first');
  sessionOverride = Object.freeze([
    Object.freeze({ ...homeSession, workspace: ids.home, projectId: undefined }),
    Object.freeze({ ...daily, workspace: ids.daily }),
    Object.freeze({ ...daily, conversationId: 'folder-only', projectId: '旧名称', workspace: '', folderId: home.id }),
    Object.freeze({ ...homeSession, conversationId: 'subagent', isSubagent: true, lastModifiedMs: Date.now() + 2000 }),
    Object.freeze({ ...homeSession, conversationId: 'archived', archived: true, lastModifiedMs: Date.now() + 1000 })
  ]);
  for (const result of [await dispatch('session_taxonomy'), await dispatch('list_switcher_sessions', { rootDir: join(temp, 'unmatched'), maxFiles: 1 })]) {
    assert.equal(result.sessions.find((item) => item.conversationId === 'home-first').workspace, 'home-repo');
    assert.equal(result.sessions.find((item) => item.conversationId === 'daily-active').workspace, 'home-repo-daily-recap');
    const folderOnly = result.sessions.find((item) => item.conversationId === 'folder-only');
    assert.equal(folderOnly.projectId, ids.home); assert.equal(folderOnly.projectKey, ids.home); assert.equal(folderOnly.workspace, 'home-repo');
    if (result.activeProject) assert.equal(result.activeProject, ids.daily);
  }
  sessionOverride = [homeSession];
  assert.equal((await dispatch('list_switcher_sessions', { rootDir: work, maxFiles: 1 })).activeProject, ids.home, '列表中存在优先于较新的离线摘要');
  assert.equal((await dispatch('list_switcher_sessions', { rootDir: join(temp, 'unmatched'), maxFiles: 1 })).activeProject, ids.home);
  sessionOverride = [];
  const fallback = await dispatch('list_switcher_sessions', { rootDir: work, maxFiles: 1 });
  assert.equal(fallback.ok, true); assert.equal(fallback.projectLabels[ids.home], 'home-repo');
  assert.equal(fallback.sessions.find((item) => item.conversationId === 'daily-active').projectKey, ids.daily);
  assert.equal(fallback.sessions.find((item) => item.conversationId === 'misc').workspace, '杂项');
  assert.deepEqual(readFileSync(dbPath), databaseBytes, '桥接读取不得修改官方摘要库');
});

test('权威对话状态判定：运行中免疫中途单步报错与长思考，最终回复覆盖中间报错，跃迁未读与步数已读水位精准无误报', async (t) => {
  const { classifySessionRadarState, scanRadarSnapshot, acknowledgeRadarSession } = await moduleAt('radar');
  const now = Date.now();

  // 1. 官方 RUN_STATE_RUNNING：即便刚经历工具单步报错或超过 90 秒深度思考，仍必须判为 running 而非 error/stalled/idle
  const runningAfterToolErr = classifySessionRadarState({
    phase: 'error',
    headline: '执行遇到异常',
    lastToolName: 'run_command',
    lastStepStatus: 'ERROR',
    updatedAtMs: now - 120_000,
    stalledThresholdSec: 90,
    runState: 'RUN_STATE_RUNNING',
    nowMs: now
  });
  assert.equal(runningAfterToolErr.state, 'running', '权威运行中不得因单步工具报错或 120s 长思考误报为异常或停滞');

  // 2. 官方 RUN_STATE_IDLE 且任务已产出最终回复：不应误报异常
  const completedClean = classifySessionRadarState({
    phase: 'completed',
    headline: '本轮响应已完成',
    lastToolName: '',
    lastStepStatus: 'DONE',
    updatedAtMs: now - 10_000,
    stalledThresholdSec: 90,
    runState: 'RUN_STATE_IDLE',
    tailStep: { status: 3, stepType: 15, hasErrorDetails: false, hasPermissions: false },
    isActiveConversation: true,
    nowMs: now
  });
  assert.equal(completedClean.state, 'idle', '当前正在查看的已完成会话应直接归为已读');

  // 3. 已读后仅改标题/移分区导致 updatedAtMs 小幅前进但 stepCount 未增长：不得重新翻回 unread_done
  const renamedNoNewStep = classifySessionRadarState({
    phase: 'completed',
    headline: '本轮响应已完成',
    lastToolName: '',
    lastStepStatus: 'DONE',
    updatedAtMs: now - 1_000,
    stalledThresholdSec: 90,
    acknowledgedAtMs: now - 20_000,
    acknowledgedStepCount: 12,
    stepCount: 12,
    runState: 'RUN_STATE_IDLE',
    nowMs: now
  });
  assert.equal(renamedNoNewStep.state, 'idle', '步数水位未增长的元数据刷新不能将已读会话误翻为未读');

  // 4. 后台会话从 running 跃迁至 completed（即使超过 3 小时仍保持未读），点击确认后永久变已读
  const { data, temp } = fixture();
  const brainRoot = join(testHome, '.gemini', 'antigravity', 'brain');
  const cid = 'auth-state-' + basename(temp);
  t.after(() => {
    rmSync(join(brainRoot, cid), { recursive: true, force: true });
    rmSync(temp, { recursive: true, force: true });
  });
  const writeEvents = (events) =>
    put(brainRoot, cid + '/.system_generated/logs/transcript.jsonl', events.map(JSON.stringify).join('\n') + '\n');

  writeEvents([
    { step_index: 1, source: 'USER_EXPLICIT', type: 'USER_INPUT', content: '执行任务', created_at: new Date(now - 60_000).toISOString() },
    { step_index: 2, source: 'MODEL', type: 'GENERIC', status: 'ERROR', content: '命令失败准备重试', created_at: new Date(now - 50_000).toISOString() }
  ]);
  let stepCount = 2;
  let runStatus = 'CASCADE_RUN_STATUS_RUNNING';
  const stubAnalytics = {
    readSummariesMap: () => new Map([[cid, {
      conversationId: cid, title: '权威状态回归', lastModifiedMs: now - 50_000, stepCount, parentConversationId: '', runStatus
    }]]),
    listRecentSessionFiles: () => [{ conversationId: cid, mtimeMs: now - 50_000, source: 'desktop' }],
    getActiveSessionMetrics: () => null,
    readConversationTailStep: () => ({ status: runStatus === 'CASCADE_RUN_STATUS_RUNNING' ? 2 : 3, stepType: 15, hasErrorDetails: false, hasPermissions: false })
  };

  // 第 1 次扫描：虽最后一条为 ERROR，但官方 runState=RUN_STATE_RUNNING -> 必须判为 running
  const snap1 = scanRadarSnapshot(stubAnalytics, {
    dataDir: data, brainRoot, nowMs: now, runStateByCid: new Map([[cid, 'RUN_STATE_RUNNING']])
  });
  assert.equal(snap1.items[0].state, 'running');
  assert.equal(existsSync(join(data, 'radar-state.json')), false, '只读扫描不得创建持久化文件');

  // 第 2 次扫描：模型修复错误并输出最终回复后切回 IDLE（且发生在后台、距今已超 4 小时）-> 跃迁未读保持 unread_done
  stepCount = 4;
  runStatus = 'CASCADE_RUN_STATUS_IDLE';
  writeEvents([
    { step_index: 1, source: 'USER_EXPLICIT', type: 'USER_INPUT', content: '执行任务', created_at: new Date(now - 60_000).toISOString() },
    { step_index: 2, source: 'MODEL', type: 'GENERIC', status: 'ERROR', content: '命令失败准备重试', created_at: new Date(now - 50_000).toISOString() },
    { step_index: 3, source: 'MODEL', type: 'PLANNER_RESPONSE', status: 'DONE', content: '已修复并完成任务', created_at: new Date(now - 30_000).toISOString() }
  ]);
  const snap2 = scanRadarSnapshot(stubAnalytics, {
    dataDir: data, brainRoot, nowMs: now + 4 * 3600_000, runStateByCid: new Map([[cid, 'RUN_STATE_IDLE']])
  });
  assert.equal(snap2.items[0].state, 'unread_done', '后台从运行中跃迁到最终回复后应准确标记为未读，且不被中途报错误判为异常');

  // 第 3 次扫描：用户点击确认已读后永久转 idle
  acknowledgeRadarSession(data, cid, now, stepCount);
  const snap3 = scanRadarSnapshot(stubAnalytics, {
    dataDir: data, brainRoot, nowMs: now + 4 * 3600_000 + 1000, runStateByCid: new Map([[cid, 'RUN_STATE_IDLE']])
  });
  assert.equal(snap3.items[0].state, 'idle', '确认已读后应清除未读跃迁并保持已读');
});

test('新建对话防重：目标范围已有无内容空白会话时直接复用，产生对话内容后再新建', async (t) => {
  const { temp, data } = fixture();
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const summaries = new Map([
    ['empty-cid-1', {
      conversationId: 'empty-cid-1', title: '', preview: '', lastModifiedMs: Date.now() - 2000,
      stepCount: 0, lastUserInputStepIndex: -1, parentConversationId: '', projectId: 'proj-alpha',
      runStatus: 'CASCADE_RUN_STATUS_IDLE'
    }]
  ]);
  let createCalls = 0;
  const replies = [];
  const ctx = {
    docGen: 'dedup-doc', mainContextId: 3, dataDir: data,
    getCurrentDocument: () => ({ docGen: 'dedup-doc', mainContextId: 3 }),
    searchService: {
      listSessions: async () => [],
      updateSessionAnnotations: async () => ({ ok: true }),
      createConversation: async () => { createCalls++; return { ok: true, conversationId: `fresh-cid-${createCalls}` }; }
    },
    analyticsService: { readSummariesMap: () => summaries },
    send: (_m, params) => {
      replies.push(JSON.parse(params.expression.slice(params.expression.indexOf('?.(') + 3, -1)));
      return replies.length;
    }
  };
  const dispatch = async (body) => {
    replies.length = 0;
    await sidecar.dispatchLayer2BridgeMessage({ docGen: 'dedup-doc', requestId: 'req', ...body }, ctx);
    return replies.at(-1);
  };
  // 1. 项目未分组已存在空白会话 empty-cid-1 -> 直接复用，零调用 createConversation
  const r1 = await dispatch({ type: 'create_conversation', projectId: 'proj-alpha', projectKey: 'proj-alpha' });
  assert.equal(r1.ok, true); assert.equal(r1.reused, true); assert.equal(r1.conversationId, 'empty-cid-1');
  assert.equal(createCalls, 0);
  // 2. 该会话产生对话步骤后 -> 再次新建应正常创建新会话
  summaries.set('empty-cid-1', { ...summaries.get('empty-cid-1'), stepCount: 2, lastUserInputStepIndex: 0, title: '真实问题' });
  const r2 = await dispatch({ type: 'create_conversation', projectId: 'proj-alpha', projectKey: 'proj-alpha' });
  assert.equal(r2.ok, true); assert.equal(r2.reused, undefined); assert.equal(r2.conversationId, 'fresh-cid-1');
  assert.equal(createCalls, 1);
  // 3. 刚创建完还没落库时再次连点 -> 通过热追踪同样复用 fresh-cid-1，不产生第二个空白会话
  const r3 = await dispatch({ type: 'create_conversation', projectId: 'proj-alpha', projectKey: 'proj-alpha' });
  assert.equal(r3.ok, true); assert.equal(r3.reused, true); assert.equal(r3.conversationId, 'fresh-cid-1');
  assert.equal(createCalls, 1);
});

test('子代理运行与深度思考监控：主会话等子代理回调保持运行中不误标未读、多级子树聚合、流式思考推进防停滞、子代理审批透传', async (t) => {
  const { classifySessionRadarState, scanRadarSnapshot } = await moduleAt('radar');
  const { data, temp } = fixture();
  const brainRoot = join(testHome, '.gemini', 'antigravity', 'brain');
  const suffix = basename(temp);
  const parentCid = `submon-parent-${suffix}`;
  const childCid = `submon-child-${suffix}`;
  const grandCid = `submon-grand-${suffix}`;
  t.after(() => {
    for (const cid of [parentCid, childCid, grandCid]) {
      rmSync(join(brainRoot, cid), { recursive: true, force: true });
    }
    rmSync(temp, { recursive: true, force: true });
  });

  const now = Date.now();
  const writeTranscript = (cid, events) =>
    put(brainRoot, `${cid}/.system_generated/logs/transcript.jsonl`, `${events.map(JSON.stringify).join('\n')}\n`);

  writeTranscript(parentCid, [
    { step_index: 1, source: 'USER_EXPLICIT', type: 'USER_INPUT', content: '派发子代理分析问题', created_at: new Date(now - 90_000).toISOString() },
    { step_index: 2, source: 'MODEL', type: 'PLANNER_RESPONSE', status: 'DONE', tool_calls: [{ name: 'invoke_subagent', args: { Role: 'Code Auditor' } }], created_at: new Date(now - 80_000).toISOString() },
    { step_index: 3, source: 'MODEL', type: 'PLANNER_RESPONSE', status: 'DONE', content: '已派发子代理，等待返回。', created_at: new Date(now - 70_000).toISOString() }
  ]);
  writeTranscript(childCid, [
    { step_index: 1, source: 'USER_EXPLICIT', type: 'USER_INPUT', content: '审计代码', created_at: new Date(now - 80_000).toISOString() },
    { step_index: 2, source: 'MODEL', type: 'GENERIC', status: 'DONE', content: '读取完成', created_at: new Date(now - 75_000).toISOString() }
  ]);
  writeTranscript(grandCid, [
    { step_index: 1, source: 'USER_EXPLICIT', type: 'USER_INPUT', content: '二级检查', created_at: new Date(now - 60_000).toISOString() }
  ]);

  let summariesMap = new Map([
    [parentCid, { conversationId: parentCid, title: '主控分析任务', lastModifiedMs: now - 70_000, stepCount: 3, parentConversationId: '', runStatus: 'CASCADE_RUN_STATUS_RUNNING', notFullyIdle: true }],
    [childCid, { conversationId: childCid, title: '子代理审计', lastModifiedMs: now - 900_000, stepCount: 1, parentConversationId: parentCid, runStatus: 'CASCADE_RUN_STATUS_RUNNING', notFullyIdle: true }]
  ]);
  let tailSteps = new Map([
    [parentCid, { idx: 3, status: 3, stepType: 15, payloadLen: 200, hasErrorDetails: false, hasPermissions: false }],
    [childCid, { idx: 71, status: 8, stepType: 15, payloadLen: 1200, hasErrorDetails: false, hasPermissions: false }]
  ]);
  const stubAnalytics = {
    readSummariesMap: () => summariesMap,
    listRecentSessionFiles: () => [{ conversationId: parentCid, mtimeMs: now - 70_000, source: 'desktop' }],
    getActiveSessionMetrics: () => null,
    readConversationTailStep: (cid) => tailSteps.get(cid) ?? null
  };

  // 1. 初始主会话自身运行中
  const s1 = scanRadarSnapshot(stubAnalytics, {
    dataDir: data, brainRoot, nowMs: now, runStateByCid: new Map([[parentCid, 'RUN_STATE_RUNNING']])
  });
  assert.equal(s1.items.find((x) => x.conversationId === parentCid)?.state, 'running');

  // 2. 复现核心 Bug：主会话发完过渡消息转 RUN_STATE_IDLE + notFullyIdle=true，子代理正在深度思考(status=8)
  summariesMap = new Map([
    [parentCid, { conversationId: parentCid, title: '主控分析任务', lastModifiedMs: now - 70_000, stepCount: 3, parentConversationId: '', runStatus: 'CASCADE_RUN_STATUS_IDLE', notFullyIdle: true }],
    [childCid, { conversationId: childCid, title: '子代理审计', lastModifiedMs: now - 900_000, stepCount: 1, parentConversationId: parentCid, runStatus: 'CASCADE_RUN_STATUS_RUNNING', notFullyIdle: true }]
  ]);
  const s2 = scanRadarSnapshot(stubAnalytics, {
    dataDir: data, brainRoot, nowMs: now + 30_000,
    runStateByCid: new Map([[parentCid, 'RUN_STATE_IDLE'], [childCid, 'RUN_STATE_RUNNING']])
  });
  const p2 = s2.items.find((x) => x.conversationId === parentCid);
  assert.equal(p2?.state, 'running', '主会话等待运行中子代理回调时必须保持 running，绝不能误标为未读(unread_done)');
  assert.equal(p2?.activeSubagentCount, 1);
  assert.equal(p2?.thinkingActive, true);
  assert.match(p2?.headline ?? '', /子代理思考中/);

  // 3. 深度思考长耗时推进：即便距 summary.lastModifiedMs 已过 10 分钟，只要流式思考 payloadLen 增长就不应误判 stalled
  tailSteps.set(childCid, { idx: 71, status: 8, stepType: 15, payloadLen: 2950, hasErrorDetails: false, hasPermissions: false });
  const s3 = scanRadarSnapshot(stubAnalytics, {
    dataDir: data, brainRoot, nowMs: now + 600_000,
    runStateByCid: new Map([[parentCid, 'RUN_STATE_IDLE'], [childCid, 'RUN_STATE_RUNNING']])
  });
  assert.equal(s3.items.find((x) => x.conversationId === parentCid)?.state, 'running', '流式思考负载持续推进时绝不能误判为停滞');

  // 4. 多级嵌套子代理：一级子代理已 IDLE，二级孙子代理仍在流式思考 -> 根会话仍必须保持 running
  summariesMap = new Map([
    [parentCid, { conversationId: parentCid, title: '主控分析任务', lastModifiedMs: now - 70_000, stepCount: 3, parentConversationId: '', runStatus: 'CASCADE_RUN_STATUS_IDLE', notFullyIdle: true }],
    [childCid, { conversationId: childCid, title: '子代理审计', lastModifiedMs: now + 600_000, stepCount: 72, parentConversationId: parentCid, runStatus: 'CASCADE_RUN_STATUS_IDLE', notFullyIdle: true }],
    [grandCid, { conversationId: grandCid, title: '二级子代理', lastModifiedMs: now + 600_000, stepCount: 5, parentConversationId: childCid, runStatus: 'CASCADE_RUN_STATUS_RUNNING', notFullyIdle: true }]
  ]);
  tailSteps.set(childCid, { idx: 72, status: 3, stepType: 15, payloadLen: 300, hasErrorDetails: false, hasPermissions: false });
  tailSteps.set(grandCid, { idx: 6, status: 8, stepType: 15, payloadLen: 900, hasErrorDetails: false, hasPermissions: false });
  const s4 = scanRadarSnapshot(stubAnalytics, {
    dataDir: data, brainRoot, nowMs: now + 620_000,
    runStateByCid: new Map([[parentCid, 'RUN_STATE_IDLE'], [childCid, 'RUN_STATE_IDLE'], [grandCid, 'RUN_STATE_RUNNING']])
  });
  assert.equal(s4.items.find((x) => x.conversationId === parentCid)?.state, 'running', '多级孙子代理仍在运行时，根会话必须保持 running');

  // 5. 子代理等待审批向上透传：主会话 IDLE，子代理末步挂起 permissions -> 父会话应提示 waiting_approval
  tailSteps.set(grandCid, { idx: 7, status: 2, stepType: 132, payloadLen: 400, hasErrorDetails: false, hasPermissions: true });
  const s5 = scanRadarSnapshot(stubAnalytics, {
    dataDir: data, brainRoot, nowMs: now + 630_000,
    runStateByCid: new Map([[parentCid, 'RUN_STATE_IDLE'], [childCid, 'RUN_STATE_IDLE'], [grandCid, 'RUN_STATE_RUNNING']])
  });
  const p5 = s5.items.find((x) => x.conversationId === parentCid);
  assert.equal(p5?.state, 'waiting_approval', '子代理挂起审批时父会话应透传 waiting_approval');
  assert.match(p5?.headline ?? '', /子代理等待审批/);

  // 6. 全部子代理彻底完成 + 主会话输出最终总结 -> 此时才精准跃迁为 unread_done
  writeTranscript(parentCid, [
    { step_index: 1, source: 'USER_EXPLICIT', type: 'USER_INPUT', content: '派发子代理分析问题', created_at: new Date(now - 90_000).toISOString() },
    { step_index: 4, source: 'MODEL', type: 'PLANNER_RESPONSE', status: 'DONE', content: '全部子代理已完成，这是最终总结报告。', created_at: new Date(now + 650_000).toISOString() }
  ]);
  summariesMap = new Map([
    [parentCid, { conversationId: parentCid, title: '主控分析任务', lastModifiedMs: now + 650_000, stepCount: 4, parentConversationId: '', runStatus: 'CASCADE_RUN_STATUS_IDLE', notFullyIdle: false }],
    [childCid, { conversationId: childCid, title: '子代理审计', lastModifiedMs: now + 640_000, stepCount: 72, parentConversationId: parentCid, runStatus: 'CASCADE_RUN_STATUS_IDLE', notFullyIdle: false }],
    [grandCid, { conversationId: grandCid, title: '二级子代理', lastModifiedMs: now + 640_000, stepCount: 8, parentConversationId: childCid, runStatus: 'CASCADE_RUN_STATUS_IDLE', notFullyIdle: false }]
  ]);
  tailSteps.set(parentCid, { idx: 4, status: 3, stepType: 15, payloadLen: 320, hasErrorDetails: false, hasPermissions: false });
  tailSteps.set(grandCid, { idx: 8, status: 3, stepType: 15, payloadLen: 200, hasErrorDetails: false, hasPermissions: false });
  const s6 = scanRadarSnapshot(stubAnalytics, {
    dataDir: data, brainRoot, nowMs: now + 660_000,
    runStateByCid: new Map([[parentCid, 'RUN_STATE_IDLE'], [childCid, 'RUN_STATE_IDLE'], [grandCid, 'RUN_STATE_IDLE']])
  });
  assert.equal(s6.items.find((x) => x.conversationId === parentCid)?.state, 'unread_done', '全部子代理与主会话彻底完成后应精准转为未读');

  // 7. 僵尸 not_fully_idle=true 防误报：若已知全部子代理都已结束且无活跃流式步，不得被陈旧 not_fully_idle 锁死在 running
  const staleNotIdle = classifySessionRadarState({
    phase: 'completed',
    headline: '本轮响应已完成',
    lastToolName: '',
    lastStepStatus: 'DONE',
    updatedAtMs: now - 30_000,
    stalledThresholdSec: 90,
    runState: 'RUN_STATE_IDLE',
    summaryNotFullyIdle: true,
    hasKnownSubagents: true,
    activeSubagentCount: 0,
    isActiveConversation: true,
    nowMs: now
  });
  assert.equal(staleNotIdle.state, 'idle', '全部已知子代理均已结束时，陈旧 not_fully_idle 标志不得锁死运行态');
});

test('P0-5: 注入脚本具备顶层 Frame 守卫且子 iframe 无法在 mainContextId 确立前抢占特权 Bridge', async (t) => {
  const vm = await import('node:vm');

  // 1. buildInjectSource 在子 iframe 与跨域受限 iframe 中零暴露 docGen、零执行客户端脚本
  put(bundleDir, 'cdp-client.js', 'window.__p05Booted = true;');
  const scriptSrc = sidecar.buildInjectSource(DEFAULT_SETTINGS, 'secret-doc-gen-p05');

  const childWin = { top: {} };
  vm.runInNewContext(scriptSrc, { window: childWin });
  assert.equal(childWin.__AGY_PRISM_L2_CONFIG__, undefined, '子 iframe 不得获取 __AGY_PRISM_L2_CONFIG__');
  assert.equal(childWin.__AGY_PRISM_L2_CFG__, undefined, '子 iframe 不得获取 __AGY_PRISM_L2_CFG__');
  assert.equal(childWin.__p05Booted, undefined, '子 iframe 不得执行注入客户端代码');

  const crossOriginWin = {};
  Object.defineProperty(crossOriginWin, 'top', { get() { throw new Error('SecurityError'); } });
  vm.runInNewContext(scriptSrc, { window: crossOriginWin });
  assert.equal(crossOriginWin.__AGY_PRISM_L2_CONFIG__, undefined, '跨域异常 iframe 必须 fail-closed');
  assert.equal(crossOriginWin.__p05Booted, undefined);

  // e215fa9 连续切换文档时，每个顶层页面都应独立引导并保留本次文档标识。
  for (const generation of ['secret-doc-gen-p05', ...Array.from({ length: 16 }, (_, i) => 'fixture-' + i)]) {
    const topWin = {};
    topWin.top = topWin;
    vm.runInNewContext(sidecar.buildInjectSource(DEFAULT_SETTINGS, generation), { window: topWin });
    assert.equal(topWin.__p05Booted, true, '顶层窗口必须正常引导');
    assert.equal(topWin.__AGY_PRISM_L2_CONFIG__?.docGen, generation);
  }

  // 2. Sidecar Runtime.bindingCalled 绝不允许子 iframe 在 mainContextId === null 窗口期内抢占并锁死 mainContextId
  const originalWebSocket = globalThis.WebSocket;
  const sockets = [];
  class MockSocket extends EventTarget {
    static OPEN = 1;
    readyState = 1; messages = []; closed = false;
    constructor() { super(); sockets.push(this); }
    send(json) { this.messages.push(JSON.parse(json)); }
    close() { this.closed = true; this.readyState = 3; }
    receive(payload) { this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(payload) })); }
  }
  globalThis.WebSocket = MockSocket;
  const data = process.env.PLUGIN_DATA;
  const originalFiles = new Map(['settings.json', 'layer2-status.json'].map((name) => {
    const path = join(data, name); return [path, existsSync(path) ? readFileSync(path) : null];
  }));
  t.after(() => {
    sidecar.activeSessions.clear();
    globalThis.WebSocket = originalWebSocket;
    for (const [path, content] of originalFiles) {
      if (content === null) rmSync(path, { force: true }); else writeFileSync(path, content);
    }
  });

  settings(data, { layer2Cdp: { enabled: true, mascot: false, mascotPrewarm: false } });
  const baseline = sidecar.syncSettings().settings;
  sidecar.attachTarget({ id: 'p05-win', webSocketDebuggerUrl: 'ws://127.0.0.1:1/devtools/page/p05-win' }, baseline);
  const sock = sockets.at(-1);
  sock.dispatchEvent(new Event('open'));
  const session = sidecar.activeSessions.get('p05-win');
  assert.ok(session);
  const frameTreeReq = sock.messages.find((m) => m.method === 'Page.getFrameTree');
  assert.ok(frameTreeReq);

  // 子 iframe 与非默认执行世界先于 Page.getFrameTree 报告创建，并抢跑伪造携带 docGen 的桥接请求
  sock.receive({ method: 'Runtime.executionContextCreated', params: { context: { id: 99, auxData: { isDefault: true, frameId: 'child-iframe' } } } });
  sock.receive({ method: 'Runtime.executionContextCreated', params: { context: { id: 100, auxData: { isDefault: false, frameId: 'main-frame' } } } });
  sock.receive({
    method: 'Runtime.bindingCalled',
    params: { name: '__agyPrismLayer2Bridge', executionContextId: 99, payload: JSON.stringify({ docGen: session.docGen, requestId: 'evil-1', type: 'session_taxonomy', action: 'get' }) }
  });
  sock.receive({
    method: 'Runtime.bindingCalled',
    params: { name: '__agyPrismLayer2Bridge', executionContextId: 100, payload: JSON.stringify({ docGen: session.docGen, requestId: 'evil-iso', type: 'session_taxonomy', action: 'get' }) }
  });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(session.mainContextId, null, 'Page.getFrameTree 回包前绝不允许任意 bindingCalled 锁死 mainContextId');
  assert.equal(sock.messages.some((m) => m.method === 'Runtime.evaluate' && (m.params?.contextId === 99 || m.params?.contextId === 100)), false, '绝不可向子 iframe 或非默认世界回包');

  // 主 Frame 首包若在 Page.getFrameTree 前到达，应暂存；Page.getFrameTree 权威确立后仅放行主 Frame (42) 并彻底丢弃子 iframe (99)
  sock.receive({ method: 'Runtime.executionContextCreated', params: { context: { id: 42, auxData: { isDefault: true, frameId: 'main-frame' } } } });
  sock.receive({
    method: 'Runtime.bindingCalled',
    params: { name: '__agyPrismLayer2Bridge', executionContextId: 42, payload: JSON.stringify({ docGen: session.docGen, requestId: 'main-early', type: 'session_taxonomy', action: 'get' }) }
  });
  sock.receive({ id: frameTreeReq.id, result: { frameTree: { frame: { id: 'main-frame' } } } });
  await new Promise((r) => setTimeout(r, 30));

  assert.equal(session.mainContextId, 42, 'mainContextId 必须仅由权威 Page.getFrameTree + default context 确立');
  const mainReplies = sock.messages.filter((m) => m.method === 'Runtime.evaluate' && m.params?.contextId === 42 && String(m.params?.expression || '').includes('main-early'));
  const evilReplies = sock.messages.filter((m) => m.method === 'Runtime.evaluate' && (String(m.params?.expression || '').includes('evil-1') || String(m.params?.expression || '').includes('evil-iso')));
  assert.equal(mainReplies.length, 1, '权威确立后应准确放行主 Frame 的合法首包');
  assert.equal(evilReplies.length, 0, '子 iframe 与非默认世界的伪造调用必须被彻底丢弃');
});
