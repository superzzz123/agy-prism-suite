import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const tick = () => new Promise((resolve) => setImmediate(resolve));
const plain = (value) => JSON.parse(JSON.stringify(value));
function deferred() {
  let resolve; let reject;
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
}
async function until(predicate) {
  for (let i = 0; i < 200; i++) { if (predicate()) return; await tick(); }
  assert.fail('异步回执未完成');
}
function fixture(t) {
  const temp = realpathSync(mkdtempSync(join(tmpdir(), 'prism-startup-')));
  const appDir = join(temp, 'app'); const cacheDir = join(temp, 'cache');
  mkdirSync(join(appDir, 'conversations'), { recursive: true });
  mkdirSync(cacheDir);
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  return { temp, appDir, cacheDir };
}
async function importTs(path, extra = '') {
  const result = await build({ stdin: { contents: read(path) + extra, resolveDir: dirname(join(ROOT, path)), loader: 'ts' },
    bundle: true, write: false, platform: 'node', format: 'esm', target: 'node22' });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}
const [{ readVarint, decodeFields }, { SqliteAnalyticsService }, { QuotaService }, { mergeSettings }, { discoverLsEndpoints, callLanguageServerRpc }] = await Promise.all([
  importTs('src/core/protobuf.ts', '\nexport { readVarint };'), importTs('src/core/sqlite-analytics.ts'),
  importTs('src/core/quota-service.ts'), importTs('src/shared/settings.ts'), importTs('src/core/ls-client.ts')
]);

function varint(value) {
  let n = BigInt(value); const out = [];
  do { const byte = Number(n & 127n); n >>= 7n; out.push(byte | (n ? 128 : 0)); } while (n);
  return Buffer.from(out);
}
const scalar = (field, value) => Buffer.concat([varint(field * 8), varint(value)]);
const blob = (field, value) => { const bytes = typeof value === 'string' ? Buffer.from(value) : value; return Buffer.concat([varint(field * 8 + 2), varint(bytes.length), bytes]); };
const timestamp = (ms) => Buffer.concat([scalar(1, Math.floor(ms / 1000)), scalar(2, ms % 1000 * 1e6)]);
const NOW = Math.floor(Date.now() / 1000) * 1000;
function generation(input = 100) {
  const breakdown = blob(1, Buffer.concat([blob(1, 'SECRET_CONTEXT_LABEL'), scalar(4, 500), blob(5, Buffer.concat([blob(1, 'SECRET_CHILD_PROMPT'), scalar(3, 400)]))]));
  const context = Buffer.concat([scalar(1, 700), scalar(4, 10000), blob(3, breakdown)]);
  const usage = Buffer.concat([scalar(2, input), scalar(5, 50), scalar(3, 40), scalar(9, 10), scalar(10, 30)]);
  return Buffer.concat([blob(1, Buffer.concat([blob(4, usage), blob(9, blob(10, context)), blob(21, 'gemini-pro'),
    blob(11, scalar(2, 100e6)), blob(12, scalar(1, 1))])), scalar(2, 0)]);
}
function createDb(appDir, id = 'session-a', input = 100) {
  const path = join(appDir, 'conversations', `${id}.db`);
  const db = new DatabaseSync(path);
  db.exec('CREATE TABLE gen_metadata(idx INTEGER, data BLOB); CREATE TABLE steps(idx INTEGER, step_type INTEGER, status INTEGER, metadata BLOB, step_payload BLOB);');
  db.prepare('INSERT INTO gen_metadata VALUES (?, ?)').run(0, generation(input));
  db.prepare('INSERT INTO steps VALUES (?, ?, ?, ?, ?)').run(0, 1, 3,
    Buffer.concat([blob(1, timestamp(NOW)), blob(7, timestamp(NOW + 1000))]), blob(1, 'SECRET_CONVERSATION_BODY'));
  db.prepare('INSERT INTO steps VALUES (?, ?, ?, ?, ?)').run(1, 1, 3, blob(99, 'SECRET_UNUSED_METADATA'), blob(1, 'SECRET_PROMPT'));
  db.close();
  return path;
}
function createSummaries(appDir) {
  const db = new DatabaseSync(join(appDir, 'conversation_summaries.db'));
  db.exec('CREATE TABLE conversation_summaries(conversation_id TEXT, title TEXT, last_modified_time TEXT, step_count INTEGER, parent_conversation_id TEXT);');
  db.prepare('INSERT INTO conversation_summaries VALUES (?, ?, ?, ?, ?)').run('session-a', 'SECRET_TITLE', new Date(NOW).toISOString(), 2, '');
  db.close();
}
function service(appDir, cacheDir) {
  const value = new SqliteAnalyticsService(appDir, cacheDir ? { cacheDir } : undefined);
  // 隔离 CLI 根目录，禁止测试扫描开发者真实会话。
  value.cliDir = join(appDir, 'isolated-cli');
  return value;
}

test('Protobuf：32/53 位、超长饱和、偏移和每个截断边界与旧解码器精确等价', () => {
  const oracle = (bytes, start) => {
    let value = 0n; let shift = 0n; let next = start;
    while (next < bytes.length && shift <= 63n) {
      const byte = bytes[next++]; value |= BigInt(byte & 127) << shift;
      if (!(byte & 128)) break; shift += 7n;
    }
    return { value: value > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(value), next };
  };
  const values = [0n, 127n, 128n, 2n ** 28n - 1n, 2n ** 31n, 2n ** 32n - 1n, 2n ** 32n,
    2n ** 35n - 1n, 2n ** 49n, 2n ** 53n - 1n, 2n ** 53n, 2n ** 63n, 2n ** 64n - 1n, 2n ** 80n];
  for (let i = 0n; i < 300n; i++) values.push((i * 6364136223846793005n) & (2n ** 70n - 1n));
  for (const value of values) {
    const bytes = Buffer.concat([Buffer.from([1, 2]), varint(value)]);
    for (let end = 2; end <= bytes.length; end++) assert.deepEqual(readVarint(bytes.subarray(0, end), 2), oracle(bytes.subarray(0, end), 2));
  }
  for (const bytes of [Buffer.alloc(15, 255), Buffer.alloc(12, 128), Buffer.from([255, 128, 0])]) {
    assert.deepEqual(readVarint(bytes, 0), oracle(bytes, 0));
  }
  assert.equal(decodeFields(scalar(1, 2n ** 53n)).get(1)[0], Number.MAX_SAFE_INTEGER);
  const safe = values.filter((n) => n <= BigInt(Number.MAX_SAFE_INTEGER)).map(varint);
  const original = globalThis.BigInt;
  try {
    globalThis.BigInt = () => { throw new Error('安全整数不应分配 BigInt'); };
    for (const bytes of safe) readVarint(bytes, 0);
  } finally { globalThis.BigInt = original; }
});

test('SQLite：冷启动索引跳过重解码、全部历史接口等价、主库/WAL 变更自动失效且不持久化正文', (t) => {
  const { appDir, cacheDir } = fixture(t); const path = createDb(appDir); createSummaries(appDir);
  const first = service(appDir, cacheDir);
  const rich = first.getRichUsageDashboard('all', 160);
  const detailed = first.getDetailedUsageBundle(); const analytics = first.getUsageAnalytics();
  assert.equal(rich.totalTokens, 190); assert.equal(rich.recentRequests[0].timestampMs, NOW);
  const index = join(cacheDir, 'analytics-index-v1.json');
  assert.equal(statSync(index).mode & 0o777, 0o600);
  assert.doesNotMatch(readFileSync(index, 'utf8'), /SECRET_|categories|children|title|prompt|step_payload/i);
  assert.equal(readdirSync(cacheDir).length, 1, '仅收尾原子落盘，无残余临时文件');
  const cold = service(appDir, cacheDir);
  const readDb = cold.readConversationDb.bind(cold); let reads = 0;
  cold.readConversationDb = (...args) => { reads++; return readDb(...args); };
  assert.equal(cold.getRichUsageDashboard('all', 160).totalTokens, rich.totalTokens);
  assert.deepEqual({ ...cold.getDetailedUsageBundle(), generatedAtMs: 0 }, { ...detailed, generatedAtMs: 0 });
  assert.deepEqual({ ...cold.getUsageAnalytics(), generatedAtMs: 0 }, { ...analytics, generatedAtMs: 0 });
  assert.equal(reads, 0, '三个历史入口直接复用磁盘统计，不重新打开会话库');
  const cached = cold.getRichUsageDashboard('all', 160);
  assert.equal(cold.getRichUsageDashboard('all', 160), cached, '文件指纹未变直接复用聚合');
  const writer = new DatabaseSync(path);
  writer.exec('PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0;');
  writer.prepare('UPDATE gen_metadata SET data=?').run(generation(200));
  assert.equal(cold.getRichUsageDashboard('all').totalTokens, 290);
  assert.equal(reads, 1, 'WAL 变化立即失效，不受目录 TTL 和聚合 TTL 遮挡');
  writer.close();
  const mainWriter = new DatabaseSync(path);
  mainWriter.prepare('UPDATE gen_metadata SET data=?').run(generation(300)); mainWriter.close();
  assert.equal(cold.getRichUsageDashboard('all').totalTokens, 390);
  const full = cold.getActiveSessionMetrics('session-a', { strict: true });
  assert.equal(full.categories[0].label, 'SECRET_CONTEXT_LABEL', '单会话仍完整解析 X-Ray 分类');
  assert.equal(cold.readSummariesMap(), cold.readSummariesMap(), '摘要表按指纹只读取一次');
  const summariesWriter = new DatabaseSync(join(appDir, 'conversation_summaries.db'));
  summariesWriter.exec('PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0;');
  summariesWriter.prepare('UPDATE conversation_summaries SET title=?').run('NEW_TITLE');
  assert.equal(cold.readSummariesMap().get('session-a').title, 'NEW_TITLE'); summariesWriter.close();
});

test('SQLite：无 cacheDir 零落盘，损坏索引和符号链接安全降级', (t) => {
  const { appDir, cacheDir, temp } = fixture(t); createDb(appDir);
  service(appDir).getRichUsageDashboard(); assert.deepEqual(readdirSync(cacheDir), []);
  assert.equal(existsSync(join(appDir, 'analytics-index-v1.json')), false);
  const index = join(cacheDir, 'analytics-index-v1.json');
  writeFileSync(index, '{broken');
  assert.equal(service(appDir, cacheDir).getRichUsageDashboard('all').totalTokens, 190);
  const outside = join(temp, 'outside.json'); writeFileSync(outside, 'DO_NOT_REPLACE');
  rmSync(index); symlinkSync(outside, index);
  assert.equal(service(appDir, cacheDir).getRichUsageDashboard('all').totalTokens, 190);
  assert.equal(readFileSync(outside, 'utf8'), 'DO_NOT_REPLACE');
  const alias = join(temp, 'cache-alias'); symlinkSync(cacheDir, alias, 'dir');
  service(appDir, alias).getRichUsageDashboard('all');
  assert.equal(readFileSync(outside, 'utf8'), 'DO_NOT_REPLACE');
  service(appDir, join(alias, 'nested-cache')).getRichUsageDashboard('all');
  assert.equal(existsSync(join(cacheDir, 'nested-cache')), false, '祖先软链不能绕过缓存目录校验');
});

test('SQLite：501 会话无 FIFO 雪崩，1200/1500 LRU 保留刚命中的记录并报告冷启动耗时', (t) => {
  const { appDir, cacheDir } = fixture(t); const path = createDb(appDir);
  for (let i = 0; i < 500; i++) copyFileSync(path, join(appDir, 'conversations', `session-${i}.db`));
  const first = service(appDir, cacheDir); let reads = 0;
  const original = first.readConversationDb.bind(first);
  first.readConversationDb = (...args) => { reads++; return original(...args); };
  const started = performance.now(); const fresh = first.getRichUsageDashboard('all'); const parseMs = performance.now() - started;
  assert.equal(reads, 501); assert.equal(fresh.scannedSessions, 501);
  first.getUsageAnalytics(600); first.getDetailedUsageBundle(600);
  assert.equal(reads, 501, '超过旧 500 上限后继续扫描不重复解码');
  const coldStart = performance.now(); const cold = service(appDir, cacheDir);
  cold.readConversationDb = () => assert.fail('磁盘命中不应打开 SQLite');
  assert.equal(cold.getRichUsageDashboard('all').totalTokens, fresh.totalTokens);
  const coldMs = performance.now() - coldStart;
  const hotStart = performance.now(); cold.getRichUsageDashboard('all'); const hotMs = performance.now() - hotStart;
  t.diagnostic(`501 sessions: parse=${parseMs.toFixed(2)}ms disk-cold=${coldMs.toFixed(2)}ms aggregate-hot=${hotMs.toFixed(2)}ms`);
  // 用实际解析记录填满容量，再访问真实库验证命中提升和尾部淘汰。
  const lru = service(appDir); const parsed = lru.readConversationDb(path);
  for (let i = 0; i < 1199; i++) lru.dbCache.set(`old-${i}`, parsed);
  lru.readConversationDb(path);
  const extra = createDb(appDir, 'newest'); lru.readConversationDb(extra);
  assert.equal(lru.dbCache.size, 1200); assert.ok(lru.dbCache.has(path)); assert.equal(lru.dbCache.has('old-0'), false);
  lru.readHistoricalDb(path);
  for (let i = 0; i < 1499; i++) lru.historicalCache.set(`old-${i}`, parsed);
  lru.readHistoricalDb(path); lru.readHistoricalDb(extra);
  assert.equal(lru.historicalCache.size, 1500); assert.ok(lru.historicalCache.has(path)); assert.equal(lru.historicalCache.has('old-0'), false);
});

const quotaSnapshot = (at = Date.now()) => ({ fetchedAtMs: at, state: 'available', source: 'daemon_file', lsVersion: '1', endpointHost: '',
  account: { name: '', emailMasked: '', tier: '', planName: '' }, models: [], nextResetAtMs: null,
  groups: [{ displayName: 'Pool', buckets: [{ window: '5h', remainingPercent: 80, resetAtMs: null }] }] });

test('Quota：旧盘缓存立即 SWR 返回，并发复用、强刷等待、失败静默及完整脱敏落盘', async (t) => {
  const { cacheDir } = fixture(t); const path = join(cacheDir, 'quota-latest.json');
  writeFileSync(path, JSON.stringify(quotaSnapshot(Date.now() - 3600000)));
  const quota = new QuotaService(cacheDir); const pending = deferred(); let calls = 0;
  quota.fetchFresh = () => { calls++; return pending.promise; };
  const start = performance.now(); const cached = await quota.getQuota({ forceRefresh: false }); const elapsed = performance.now() - start;
  assert.equal(cached.groups[0].primaryBucket.remainingPercent, 80); assert.equal(calls, 1);
  assert.equal(await quota.getQuota(), cached); assert.ok(elapsed < 100, `SWR 首屏 ${elapsed}ms`);
  let forceDone = false; const force = quota.getQuota({ forceRefresh: true }).then(() => { forceDone = true; });
  await tick(); assert.equal(forceDone, false);
  const fresh = quotaSnapshot(); fresh.account.name = 'SECRET_ACCOUNT'; fresh.account.emailMasked = 'SECRET_EMAIL'; fresh.endpointHost = 'SECRET_ENDPOINT';
  fresh.groups[0].description = 'SECRET_DESCRIPTION'; fresh.groups[0].buckets[0].remainingPercent = 75;
  pending.resolve(fresh); await force;
  assert.equal((await quota.getQuota()).groups[0].buckets[0].remainingPercent, 75);
  const saved = JSON.parse(readFileSync(path, 'utf8'));
  assert.ok(saved.account); assert.ok(saved.models); assert.ok(saved.groups[0].primaryBucket);
  assert.doesNotMatch(JSON.stringify(saved), /SECRET_/); assert.equal(statSync(path).mode & 0o777, 0o600);
  const forced = new QuotaService(cacheDir); let forceCalls = 0;
  forced.fetchFresh = async () => { forceCalls++; return fresh; };
  await forced.getQuota({ forceRefresh: true }); assert.equal(forceCalls, 1);
  const failing = new QuotaService(cacheDir); failing.fetchFresh = async () => { throw new Error('offline'); };
  assert.equal((await failing.getQuota()).state, 'available'); await tick();
  writeFileSync(path, JSON.stringify({ ...quotaSnapshot(), groups: [{ buckets: [{ remainingPercent: 'bad' }] }] }));
  const invalid = new QuotaService(cacheDir); invalid.fetchFresh = async () => fresh;
  assert.equal(await invalid.getQuota(), fresh, '非法盘缓存必须刷新');
  t.diagnostic(`quota SWR first response=${elapsed.toFixed(2)}ms`);
});

test('Quota：SWR 背景连接和超时不会阻止独立 Node 进程退出', async (t) => {
  const { temp, cacheDir } = fixture(t); writeFileSync(join(cacheDir, 'quota-latest.json'), JSON.stringify(quotaSnapshot()));
  const bundle = join(temp, 'quota.mjs');
  // 受限执行环境禁止监听本机端口；用持有事件循环的假连接验证真实 SWR 的 socket.unref 调用。
  await build({ entryPoints: [join(ROOT, 'src/core/quota-service.ts')], outfile: bundle, bundle: true, platform: 'node', format: 'esm', target: 'node22',
    plugins: [{ name: 'pending-http', setup(b) {
      b.onResolve({ filter: /^node:http$/ }, () => ({ path: 'pending-http', namespace: 'mock' }));
      b.onLoad({ filter: /.*/, namespace: 'mock' }, () => ({ contents: `import { EventEmitter } from 'node:events';
        export function request() { const req = new EventEmitter(); const handle = setInterval(() => {}, 60000);
          req.end = () => queueMicrotask(() => req.emit('socket', { unref() { handle.unref(); console.log('BACKGROUND_UNREF'); } })); return req; }` }));
    } }] });
  const child = spawn(process.execPath, ['--input-type=module', '-e', `import { QuotaService } from ${JSON.stringify(pathToFileURL(bundle).href)}; await new QuotaService(${JSON.stringify(cacheDir)}).getQuota(); console.log('SWR_READY');`],
    { env: { ...process.env, ANTIGRAVITY_APP_DATA_DIR: temp, ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:12345', ANTIGRAVITY_CSRF_TOKEN: 'test-only' }, stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(() => { if (child.exitCode === null) child.kill(); });
  let stdout = ''; let stderr = ''; child.stdout.on('data', (s) => { stdout += s; }); child.stderr.on('data', (s) => { stderr += s; });
  const start = performance.now();
  const exitCode = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { child.kill(); reject(new Error('后台 SWR 阻止进程退出')); }, 1500);
    child.on('error', reject); child.on('close', (code) => { clearTimeout(timeout); resolve(code); });
  });
  assert.equal(exitCode, 0, stderr); assert.match(stdout, /SWR_READY/); assert.match(stdout, /BACKGROUND_UNREF/);
  t.diagnostic(`SWR child exit=${(performance.now() - start).toFixed(2)}ms (simulated pending socket)`);
});

test('LS：最新存活 Hub 优先，默认 2000ms 且调用方仍能覆盖', async (t) => {
  const { appDir } = fixture(t); const daemon = join(appDir, 'daemon'); mkdirSync(daemon);
  for (const [name, port, time, pid] of [['hub_1.json', 12341, 1000, process.pid], ['hub_2.json', 12342, 3000, process.pid], ['hub_3.json', 12343, 4000, 0]]) {
    const path = join(daemon, name); writeFileSync(path, JSON.stringify({ pid, httpPort: port, csrfToken: 'test' })); utimesSync(path, time, time);
  }
  assert.deepEqual(discoverLsEndpoints(appDir).filter((e) => e.source === 'daemon_file').map((e) => e.endpointHost), ['127.0.0.1:12342', '127.0.0.1:12341']);
  const originalAddress = process.env.ANTIGRAVITY_LS_ADDRESS; const originalToken = process.env.ANTIGRAVITY_CSRF_TOKEN;
  const originalDir = process.env.ANTIGRAVITY_APP_DATA_DIR;
  process.env.ANTIGRAVITY_LS_ADDRESS = '127.0.0.1:12345'; process.env.ANTIGRAVITY_CSRF_TOKEN = 'test'; process.env.ANTIGRAVITY_APP_DATA_DIR = appDir;
  t.after(() => { for (const [key, value] of Object.entries({ ANTIGRAVITY_LS_ADDRESS: originalAddress, ANTIGRAVITY_CSRF_TOKEN: originalToken, ANTIGRAVITY_APP_DATA_DIR: originalDir })) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  } });
  const timeouts = [];
  t.mock.method(AbortSignal, 'timeout', (ms) => { timeouts.push(ms); return new AbortController().signal; });
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ok: true }));
  await callLanguageServerRpc('GetUserStatus'); await callLanguageServerRpc('GetUserStatus', {}, 321); await callLanguageServerRpc('GetUserStatus', {}, { timeoutMs: 456 });
  assert.deepEqual(timeouts, [2000, 321, 456]);
});

// 独立最小 DOM 夹具：执行真实 app.ts 的事件与渲染，统计根节点重建。
class Element extends EventTarget {
  constructor(id = '', attrs = {}) {
    super(); this.id = id; this.attrs = { ...attrs }; this.value = attrs.value ?? ''; this.checked = Boolean(attrs.checked); this.disabled = Boolean(attrs.disabled); this.open = false; this.nodes = []; this.textContent = ''; this.style = {};
    this.dataset = Object.fromEntries(Object.entries(attrs).filter(([key]) => key.startsWith('data-')).map(([key, value]) => [key.slice(5).replace(/-([a-z])/g, (_, char) => char.toUpperCase()), value]));
    const classes = new Set((attrs.class ?? '').split(/\s+/).filter(Boolean));
    this.classList = { add: (...v) => v.forEach((x) => classes.add(x)), remove: (...v) => v.forEach((x) => classes.delete(x)), contains: (v) => classes.has(v), toggle: (v, force) => { const next = force ?? !classes.has(v); if (next) classes.add(v); else classes.delete(v); return next; } };
  }
  getAttribute(key) { return key === 'id' ? this.id : this.attrs[key] ?? null; }
  setAttribute(key, value) { this.attrs[key] = value; }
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
  remove() { if (this.parentNode) this.parentNode.nodes = this.parentNode.nodes.filter((n) => n !== this); }
  appendChild(node) { node.parentNode = this; this.nodes.push(node); return node; }
  select() {}
}
class Input extends Element { tagName = 'input'; type = 'text'; }
class Textarea extends Input { tagName = 'textarea'; }
class Select extends Input { tagName = 'select'; }
function fire(el, type = 'click', props = {}) { const ev = new Event(type, { cancelable: true }); Object.assign(ev, props); el.dispatchEvent(ev); return ev; }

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
      stack.at(-1).appendChild(node);
      if (!/^(input|br|hr|img|meta|link|area|wbr)$/.test(tag) && !raw.endsWith('/')) stack.push(node);
    }
  };
}

const stateNames = ['overview', 'analyticsData', 'activeTab', 'settingsSection', 'usageRange', 'activeModelLab', 'toolInputReceived', 'pendingAppearanceUpdates'];
const appBundle = await build({ stdin: { contents: `${read('src/app-ui/app.ts')}
export const testApi = { app, bindEvents, render, refreshOverview, updateSettingPatch, ensureAnalyticsLoaded, ensureConflictDoctorLoaded,
state: () => ({${stateNames.join(',')}}), seed: (v: any) => {${stateNames.map((name) => `if ('${name}' in v) ${name} = v.${name};`).join('')}} };`,
resolveDir: join(ROOT, 'src/app-ui'), loader: 'ts' }, bundle: true, write: false, platform: 'browser', format: 'cjs', target: 'es2023',
plugins: [{ name: 'mock-host', setup(b) {
  b.onResolve({ filter: /^@modelcontextprotocol\/ext-apps\/app-with-deps$/ }, () => ({ path: 'host', namespace: 'mock' }));
  b.onLoad({ filter: /.*/, namespace: 'mock' }, () => ({ contents: 'export class App { async connect() {} getHostContext() { return {}; } callServerTool(request) { return globalThis.__call(request); } } export function applyDocumentTheme() {} export function applyHostStyleVariables() {}' }));
} }] });
function overview(patch = {}) {
  return { mode: 'dashboard', pluginVersion: '0.3.0', dataDir: '/test', activeSession: null, settings: mergeSettings({}),
    quota: { ...quotaSnapshot(), groups: [] }, complianceChecks: [], hookAudits: [], conflictDoctor: null, ...patch };
}
function appHarness(handler = () => null) {
  const root = new Element('app'); const calls = []; const timers = []; let timerSeq = 0;
  const document = Object.assign(new EventTarget(), { activeElement: null, hidden: false, documentElement: new Element('html'), body: new Element('body'),
    getElementById: (id) => id === 'app' ? root : root.querySelector(`#${id}`), querySelector: (s) => root.querySelector(s),
    querySelectorAll: (s) => root.querySelectorAll(s), createElement: (tag) => { const node = new Element(); node.tagName = tag; return node; } });
  attachHtmlParser(root, document);
  const context = { module: { exports: {} }, document, Event, HTMLElement: Element, HTMLInputElement: Input, HTMLTextAreaElement: Textarea, HTMLSelectElement: Select,
    window: { setTimeout: (fn, ms) => { const id = ++timerSeq; timers.push({ id, fn, ms }); return id; }, setInterval: () => ++timerSeq,
      clearTimeout() {}, clearInterval() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) }, console,
    __call: async ({ name, arguments: args }) => { calls.push({ name, args: plain(args) }); return { structuredContent: await handler(name, args) }; } };
  runInNewContext(appBundle.outputFiles[0].text, context);
  return { api: context.module.exports.testApi, root, calls, document, timers };
}
function richFixture(t, range = '30d') {
  const { appDir } = fixture(t); createDb(appDir);
  return service(appDir).getRichUsageDashboard(range);
}

test('UI：首屏 richUsage 直接水合，ToolInput 阻止重复请求；侧栏 100ms 兜底和显式范围切换', async (t) => {
  const rich = richFixture(t); const payload = overview({ richUsage: rich });
  const h = appHarness((name) => name === 'app_get_analytics' ? { ...rich, richUsage: { ...rich, range: '7d' } } : payload);
  h.api.app.ontoolinput({}); await tick();
  assert.ok(h.api.state().toolInputReceived);
  h.timers.find((timer) => timer.ms === 100).fn(); await tick();
  assert.equal(h.calls.length, 0);
  h.api.app.ontoolresult({ structuredContent: payload }); await tick();
  assert.equal(h.api.state().analyticsData.richUsage, rich);
  assert.equal(h.calls.filter((c) => c.name === 'app_get_analytics').length, 0);
  await h.api.refreshOverview(false);
  assert.equal(h.calls.filter((c) => c.name === 'app_get_analytics').length, 0);
  await h.api.ensureAnalyticsLoaded(true, '7d');
  assert.equal(h.calls.filter((c) => c.name === 'app_get_analytics').length, 1);
  assert.equal(h.api.state().analyticsData.richUsage.range, '7d');
  const sidebar = appHarness(() => payload); await tick();
  sidebar.timers.find((timer) => timer.ms === 100).fn(); await until(() => sidebar.api.state().overview);
  assert.deepEqual(sidebar.calls.map((c) => c.name), ['app_get_overview']);
  const fallback = appHarness(() => payload); fallback.api.app.ontoolinput({}); await tick();
  fallback.timers.find((timer) => timer.ms === 4000).fn(); await until(() => fallback.api.state().overview);
  assert.deepEqual(fallback.calls.map((c) => c.name), ['app_get_overview']);
});

test('UI：无 richUsage 时按需查询，停用用量不查询，范围快切丢弃过期回执', async (t) => {
  const rich = richFixture(t); const pending = { '7d': deferred(), all: deferred() };
  const h = appHarness((name, args) => args.range in pending ? pending[args.range].promise : { ...rich, richUsage: rich });
  h.api.app.ontoolresult({ structuredContent: overview() });
  await until(() => h.api.state().analyticsData);
  assert.equal(h.calls.filter((c) => c.name === 'app_get_analytics').length, 1);
  const first = h.api.ensureAnalyticsLoaded(true, '7d'); const second = h.api.ensureAnalyticsLoaded(true, 'all');
  pending.all.resolve({ ...rich, richUsage: { ...rich, range: 'all' } }); await second;
  pending['7d'].resolve({ ...rich, richUsage: { ...rich, range: '7d' } }); await first;
  assert.equal(h.api.state().analyticsData.richUsage.range, 'all');
  const disabled = appHarness(); disabled.api.app.ontoolresult({ structuredContent: overview({ settings: mergeSettings({ modules: { usageDashboard: false } }) }) });
  await tick(); assert.equal(disabled.calls.length, 0);
});

test('UI：主题/强调色同步变更属性及活动标记，持久化成功不重建根节点和 ModelLab', async (t) => {
  const pending = []; let saved = mergeSettings({ appearance: { customThemeEnabled: true } });
  const h = appHarness((name, args) => { const wait = deferred(); pending.push({ ...wait, args }); return wait.promise; });
  h.api.seed({ overview: overview({ settings: saved }), activeTab: 'settings', settingsSection: 'appearance' }); h.api.render();
  let destroyed = 0; let notified = 0;
  const widget = { destroy: () => destroyed++, setAnimated: () => notified++ }; h.api.seed({ activeModelLab: widget });
  const writes = h.root.writes; const start = performance.now();
  fire(h.root.querySelector('.theme-pick-btn[data-theme="crystal"]'));
  assert.equal(h.document.documentElement.getAttribute('data-prism-theme'), 'crystal');
  assert.equal(h.document.documentElement.getAttribute('data-prism-scheme'), 'light');
  const themeMs = performance.now() - start;
  fire(h.root.querySelector('.accent-pick-btn[data-accent="amber"]'));
  assert.equal(h.document.documentElement.getAttribute('data-prism-accent'), 'amber');
  assert.equal(h.root.querySelector('.accent-pick-btn[data-accent="amber"]').getAttribute('aria-pressed'), 'true');
  assert.equal(h.root.querySelectorAll('.ps-theme-active-dot').length, 1);
  assert.ok(h.root.querySelector('.theme-pick-btn[data-theme="crystal"]').querySelector('.ps-theme-active-dot'));
  assert.equal(h.root.querySelector('.theme-pick-btn[data-theme="obsidian"]').getAttribute('aria-pressed'), 'false');
  assert.ok(h.root.querySelector('#quick-theme-btn').querySelector('span').textContent.length > 0);
  assert.equal(h.root.writes, writes); assert.equal(destroyed, 0); assert.ok(notified >= 2);
  await until(() => pending.length === 1);
  saved = { ...saved, appearance: { ...saved.appearance, ...pending[0].args.patch.appearance } }; pending[0].resolve({ settings: saved });
  await until(() => pending.length === 2);
  assert.equal(h.document.documentElement.getAttribute('data-prism-accent'), 'amber', '旧主题回执不覆盖新强调色');
  saved = { ...saved, appearance: { ...saved.appearance, ...pending[1].args.patch.appearance } }; pending[1].resolve({ settings: saved });
  await until(() => h.api.state().pendingAppearanceUpdates === 0);
  assert.equal(h.root.writes, writes); assert.equal(h.api.state().activeModelLab, widget); assert.equal(destroyed, 0);
  fire(h.root.querySelector('#quick-theme-btn')); const quick1 = h.api.state().overview.settings.appearance.theme;
  fire(h.root.querySelector('#quick-theme-btn')); assert.notEqual(h.api.state().overview.settings.appearance.theme, quick1, '连续快捷切换读取当前乐观值');
  assert.equal(h.root.writes, writes);
  t.diagnostic(`theme synchronous DOM update=${themeMs.toFixed(3)}ms root rebuilds=0 ModelLab destroys=0`);
});

test('UI：乐观保存失败回滚且旧失败不覆盖新选择；诊断按需单飞', async () => {
  const saves = []; const doctor = deferred();
  const h = appHarness((name) => {
    if (name === 'app_conflict_doctor') return doctor.promise;
    const wait = deferred(); saves.push(wait); return wait.promise;
  });
  h.api.seed({ overview: overview({ settings: mergeSettings({ appearance: { customThemeEnabled: true } }) }), activeTab: 'settings', settingsSection: 'appearance' }); h.api.render();
  const original = h.api.state().overview.settings.appearance.theme;
  const writes = h.root.writes;
  const first = h.api.updateSettingPatch({ appearance: { theme: 'crystal' } });
  const second = h.api.updateSettingPatch({ appearance: { theme: 'pine' } });
  await until(() => saves.length === 1); saves[0].reject(new Error('failed')); await first;
  assert.equal(h.document.documentElement.getAttribute('data-prism-theme'), 'pine');
  await until(() => saves.length === 2); saves[1].resolve(null); await second;
  assert.equal(h.document.documentElement.getAttribute('data-prism-theme'), original);
  assert.equal(h.root.writes, writes);
  h.api.seed({ settingsSection: 'diagnostics' }); h.api.render(); h.api.render();
  assert.equal(h.calls.filter((c) => c.name === 'app_conflict_doctor').length, 1);
  doctor.resolve({ ok: true, report: { scannedAtMs: 1, conflicts: [], skillFootprint: { totalSkills: 0, totalBytes: 0, estimatedTokens: 0, items: [] } } });
  await until(() => h.api.state().overview.conflictDoctor);
  h.api.render(); assert.equal(h.calls.filter((c) => c.name === 'app_conflict_doctor').length, 1);
});

const serverMocks = {
  'protocol.js': 'export function startStdioMcpServer(options) { globalThis.__protocol = options; }',
  'quota-service.js': 'export class QuotaService { getQuota() { return globalThis.__services.quota(); } }',
  'sqlite-analytics.js': `export class SqliteAnalyticsService {
    constructor(dir, options) { globalThis.__observed.cacheDir = options?.cacheDir; }
    isSqliteAvailable() { return true; }
    getActiveSessionMetrics() { globalThis.__observed.active++; return { conversationId: 'session-a' }; }
    getRichUsageDashboard(range) { globalThis.__observed.rich++; return { ...globalThis.__services.rich, range }; }
    getDetailedUsageBundle() { globalThis.__observed.detailed++; return {}; }
    getUsageAnalytics() { throw new Error('不允许重复全库扫描'); }
    resolveSessionWorkspaceDir() { return '/test-workspace'; }
    listRecentWorkspaces() { return []; }
  }`,
  'task-progress.js': 'export class TaskProgressService { getTaskProgress() { globalThis.__observed.tasks++; return {}; } }',
  'conflict-doctor.js': 'export function runConflictDoctor() { globalThis.__observed.doctor++; return { conflicts: [], skillFootprint: { totalSkills: 0 } }; }',
  'agy-fast-sync.js': `export function readAgyFastUpstreamState() { globalThis.__observed.upstream++; return {}; }
    export function syncMcpToolLoadingConfig() {} export function checkAgyFastUpstreamUpdate() {}
    export function runAgyFastBenchmark() {} export function syncAgyFastUpstream() {}`,
  'locale-loader.js': `export function buildLocalizationOverviewInfo() { globalThis.__observed.locale++; return {}; }
    export function loadActiveCustomLocalePack() { globalThis.__observed.pack++; return null; }
    export function exportCustomLocaleTemplate() {}
    export function saveCustomLocalePack(_dir, pack) { return pack; }
    export function sanitizeCustomLocalePack(pack) { return pack; }
    export function scanCustomLocalePacks() { return []; }`
};
const serverBundle = await build({ stdin: { contents: `${read('src/mcp/server.ts')}\nexport const testApi = { buildOverview };`,
  loader: 'ts', resolveDir: join(ROOT, 'src/mcp') }, bundle: true, write: false, platform: 'node', format: 'cjs', target: 'node22', external: ['node:sqlite'],
  define: { 'import.meta.url': JSON.stringify(pathToFileURL(join(ROOT, 'src/mcp/server.ts')).href) },
  plugins: [{ name: 'mock-services', setup(b) {
    b.onResolve({ filter: /(?:protocol|quota-service|sqlite-analytics|task-progress|conflict-doctor|agy-fast-sync|locale-loader)\.js$/ }, (args) => {
      const key = args.path.split('/').at(-1); return key in serverMocks ? { path: key, namespace: 'mock' } : undefined;
    });
    b.onLoad({ filter: /.*/, namespace: 'mock' }, (args) => ({ contents: serverMocks[args.path] }));
  } }] });
function serverHarness(cacheDir, rich) {
  const nativeRequire = createRequire(import.meta.url); const fs = nativeRequire('node:fs');
  const observed = { active: 0, rich: 0, detailed: 0, tasks: 0, doctor: 0, upstream: 0, locale: 0, pack: 0, htmlReads: 0 };
  const htmlPath = join(cacheDir, 'app.html'); writeFileSync(htmlPath, '<html>first</html>');
  const services = { rich, quota: async () => ({ ...quotaSnapshot(), groups: [] }) };
  const sandboxProcess = Object.create(process);
  sandboxProcess.argv = [process.execPath, 'server', '--data-dir', cacheDir];
  sandboxProcess.env = { ...process.env, AGY_PRISM_APP_HTML: htmlPath };
  const context = { module: { exports: {} }, exports: {}, process: sandboxProcess, Buffer, TextDecoder, TextEncoder, URL, console, structuredClone,
    setTimeout, clearTimeout, setInterval, clearInterval, __observed: observed, __services: services,
    require: (id) => id === 'node:fs' ? new Proxy(fs, { get(target, key) {
      if (key === 'readFileSync') return (path, ...args) => { if (path === htmlPath) observed.htmlReads++; return fs.readFileSync(path, ...args); };
      return target[key];
    } }) : nativeRequire(id) };
  runInNewContext(serverBundle.outputFiles[0].text, context);
  return { api: context.module.exports.testApi, protocol: context.__protocol, services, observed, htmlPath };
}

test('MCP：首屏单飞并保留必要字段，按需诊断/明细，settings 纯外观零扫盘及 app.html 指纹缓存', async (t) => {
  const rich = richFixture(t); const { cacheDir } = fixture(t); const h = serverHarness(cacheDir, rich);
  const wait = deferred(); h.services.quota = () => wait.promise;
  const open = h.protocol.callTool('open_prism_dashboard', {});
  const refresh = h.protocol.callTool('app_get_overview', { mode: 'dashboard' });
  wait.resolve({ ...quotaSnapshot(), groups: [] });
  const results = await Promise.all([open, refresh]);
  assert.equal(h.observed.active, 1); assert.equal(h.observed.rich, 1); assert.equal(h.observed.tasks, 0);
  assert.equal(h.observed.detailed, 0); assert.equal(h.observed.doctor, 0); assert.equal(h.observed.cacheDir, cacheDir);
  for (const result of results) {
    const data = result.structuredContent;
    assert.equal(data.taskProgress, null); assert.equal(data.detailedUsage, null); assert.equal(data.conflictDoctor, null);
    for (const key of ['complianceChecks', 'layer2Status', 'settings', 'quota']) assert.ok(data[key], key);
  }
  await h.api.buildOverview('dashboard', { activeTab: 'diagnostics' });
  await h.api.buildOverview('dashboard', { includeDiagnostics: true });
  assert.equal(h.observed.doctor, 1, '30 秒内诊断复用');
  const beforeRich = h.observed.rich;
  const analytics = (await h.protocol.callTool('app_get_analytics', { range: 'all' })).structuredContent;
  assert.equal(h.observed.rich, beforeRich + 1); assert.equal(h.observed.detailed, 0);
  assert.equal(analytics.heatmap.length, 371);
  assert.equal(analytics.richUsage.heatmap53w.length, (rich.heatmap53w ?? rich.heatmap).length);
  assert.equal(analytics.scannedSessions, rich.scannedSessions); assert.equal(typeof analytics.desktopSessions, 'number');
  await h.protocol.callTool('app_get_analytics', { range: 'all', includeDetailedUsage: true });
  assert.equal(h.observed.detailed, 1);
  const before = { ...h.observed };
  const settings = (await h.protocol.callTool('app_settings', { action: 'update', patch: { appearance: { theme: 'pine' } } })).structuredContent;
  assert.deepEqual(Object.keys(settings).sort(), ['dataDir', 'settings']);
  for (const key of ['upstream', 'locale', 'pack']) assert.equal(h.observed[key], before[key]);
  await h.protocol.callTool('app_settings', { action: 'update', patch: { localization: { locale: 'en' } } });
  assert.equal(h.observed.locale, before.locale + 1); assert.equal(h.observed.upstream, before.upstream);
  await h.protocol.callTool('app_settings', { action: 'update', patch: { fastSuite: { enabled: true } } });
  assert.equal(h.observed.upstream, before.upstream + 1); assert.equal(h.observed.locale, before.locale + 1);
  const uri = 'ui://agy-prism-suite/app.html';
  const html = await h.protocol.readResource(uri); await h.protocol.readResource(uri);
  assert.equal(h.observed.htmlReads, 1); assert.equal(html.text, '<html>first</html>');
  writeFileSync(h.htmlPath, '<html>updated content</html>');
  assert.equal((await h.protocol.readResource(uri)).text, '<html>updated content</html>'); assert.equal(h.observed.htmlReads, 2);
  const forceCount = h.observed.rich;
  await Promise.all([h.api.buildOverview('dashboard', { forceRefresh: true }), h.api.buildOverview('dashboard', { forceRefresh: true })]);
  assert.equal(h.observed.rich, forceCount + 2, '强刷绕过首屏单飞');
});
