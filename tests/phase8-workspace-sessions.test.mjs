import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

async function importTs(path) {
  const result = await build({ entryPoints: [join(repoRoot, path)], bundle: true, write: false, platform: 'node', format: 'esm', target: 'node22' });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

const { listWorkspaceTree, readWorkspaceFilePreview } = await importTs('src/core/workspace-tree.ts');
const { groupSessionsByLifecycle, SessionSearchService } = await importTs('src/core/session-search.ts');

function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), 'prism-phase8-'));
  const root = join(temp, 'workspace');
  const outside = join(temp, 'workspace-outside');
  mkdirSync(root);
  mkdirSync(outside);
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  return { temp, root, outside };
}

function put(root, name, content = '') {
  const path = join(root, name);
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, content);
  return path;
}

test('M8.1 目录树：目录优先、不区分大小写排序、筛选与敏感标记', (t) => {
  const { root } = fixture(t);
  for (const name of ['z-dir', 'A-dir', '.git', 'node_modules', '__pycache__', '.ssh', '.aws', '.gnupg', '.kube']) mkdirSync(join(root, name));
  for (const name of ['beta.ts', 'Alpha.md', '.env', '.DS_Store']) put(root, name, 'text');
  put(root, 'A-dir/child.ts', 'const n = 1;');
  const result = listWorkspaceTree(root);
  assert.equal(result.ok, true);
  assert.equal(result.rootDir, realpathSync(root));
  assert.deepEqual(result.entries.map((e) => e.name), ['A-dir', 'z-dir', '.env', 'Alpha.md', 'beta.ts']);
  assert.equal(result.entries.find((e) => e.name === '.env').sensitive, true);
  assert.equal(result.entries.find((e) => e.name === 'beta.ts').extension, '.ts');
  assert.ok(result.entries.every((e) => Number.isFinite(e.mtimeMs) && Number.isFinite(e.size)));
  assert.deepEqual(listWorkspaceTree(root, '', { filter: 'ALPHA' }).entries.map((e) => e.name), ['Alpha.md']);
  const child = listWorkspaceTree(root, 'A-dir');
  assert.equal(child.relDir, 'A-dir');
  assert.equal(child.entries[0].relPath, 'A-dir/child.ts');
  assert.equal(listWorkspaceTree(root, 'beta.ts').ok, false);
});

test('M8.1 目录树：默认上限、上下界截断及筛选后计数', (t) => {
  const { root } = fixture(t);
  for (let i = 0; i < 325; i++) put(root, `file-${String(i).padStart(3, '0')}.txt`);
  for (const [maxEntries, expected] of [[undefined, 120], [2, 10], [1_000, 300], [NaN, 120], [10.9, 10]]) {
    const result = listWorkspaceTree(root, '', { maxEntries });
    assert.equal(result.entries.length, expected);
    assert.equal(result.totalMatched, 325);
    assert.equal(result.truncated, true);
  }
  const filtered = listWorkspaceTree(root, '', { filter: 'file-32', maxEntries: 10 });
  assert.equal(filtered.totalMatched, 5);
  assert.equal(filtered.truncated, false);
});

test('M8.1 路径牢笼：非法根、父目录段、绝对相对路径、空字节与目录软链全部拦截', (t) => {
  const { root, outside } = fixture(t);
  put(root, 'text.txt', 'inside');
  put(outside, 'outside.txt', 'never disclose');
  mkdirSync(join(root, 'child'));
  for (const invalid of ['', '.', 'relative/path', `${root}\0`, join(root, 'missing'), join(root, 'text.txt')]) {
    assert.equal(listWorkspaceTree(invalid).ok, false);
    assert.equal(readWorkspaceFilePreview(invalid, 'text.txt').ok, false);
  }
  for (const invalid of ['../workspace-outside', 'child/../../workspace-outside', 'child\\..\\..\\workspace-outside', outside, 'C:\\outside', 'child\0']) {
    assert.equal(listWorkspaceTree(root, invalid).ok, false, invalid);
    const preview = readWorkspaceFilePreview(root, invalid);
    assert.equal(preview.ok, false, invalid);
    assert.equal(preview.blocked, true, invalid);
    assert.equal(preview.content, '');
  }
  symlinkSync(outside, join(root, 'outside-link'), 'dir');
  symlinkSync(join(root, 'child'), join(root, 'inside-link'), 'dir');
  symlinkSync(join(outside, 'outside.txt'), join(root, 'outside-file'));
  symlinkSync(join(root, 'text.txt'), join(root, 'inside-file'));
  symlinkSync(join(root, 'missing'), join(root, 'broken'));
  const names = listWorkspaceTree(root).entries.map((e) => e.name);
  assert.ok(!names.includes('outside-link') && !names.includes('outside-file') && !names.includes('broken'));
  assert.ok(!names.includes('inside-link') && !names.includes('inside-file'), '所有符号链接均从目录树隐藏，与路径牢笼保持一致');
  for (const path of ['outside-link', 'inside-link']) assert.equal(listWorkspaceTree(root, path).ok, false);
  for (const path of ['outside-file', 'inside-file', 'outside-link/outside.txt']) {
    assert.equal(readWorkspaceFilePreview(root, path).blocked, true);
  }
  put(root, 'child/inside.txt', 'inside');
  assert.equal(readWorkspaceFilePreview(root, 'inside-link/inside.txt').blocked, true);
  // 受限目录黑名单必须在路径解析层拦截，防止直传 .git/.ssh/node_modules 绕过目录过滤。
  put(root, '.git/HEAD', 'ref: refs/heads/main');
  put(root, '.git/FETCH_HEAD', 'https://token:secret@example.com/repo.git');
  put(root, '.ssh/id_custom', 'private');
  put(root, 'node_modules/pkg/index.js', 'module.exports = 1;');
  put(root, 'sub/.git/HEAD', 'ref: refs/heads/sub');
  for (const dir of ['.git', '.ssh', 'node_modules', 'sub/.git']) {
    assert.equal(listWorkspaceTree(root, dir).ok, false, `受限目录不可直接遍历: ${dir}`);
  }
  for (const file of ['.git/HEAD', '.git/FETCH_HEAD', '.ssh/id_custom', 'node_modules/pkg/index.js', 'sub/.git/HEAD']) {
    const blocked = readWorkspaceFilePreview(root, file);
    assert.equal(blocked.ok, false, file);
    assert.equal(blocked.blocked, true, file);
    assert.equal(blocked.content, '');
  }
  // 大小写变体、.docker 与直接将受限目录作为 rootDir 也必须被拦截
  put(root, '.docker/config.json', '{"auths":{"x":{"auth":"secret"}}}');
  assert.equal(listWorkspaceTree(root, '.docker').ok, false);
  assert.equal(readWorkspaceFilePreview(root, '.docker/config.json').blocked, true);
  assert.equal(listWorkspaceTree(join(root, '.git')).ok, false, '受限目录不可作为 rootDir');
  assert.equal(readWorkspaceFilePreview(join(root, '.git'), 'HEAD').blocked, true, '受限目录作为 rootDir 时不可预览');
  assert.equal(readWorkspaceFilePreview(root, '.GIT/FETCH_HEAD').blocked, true, '大小写变体 .GIT 不可绕过受限目录检查');
});

test('M8.1 安全预览：准确行切片、换行、语言、默认和上下界', (t) => {
  const { root } = fixture(t);
  const text = Array.from({ length: 450 }, (_, i) => `line ${i + 1}`).join('\r\n');
  put(root, 'source.ts', `${text}\r\n`);
  const result = readWorkspaceFilePreview(root, 'source.ts', { startLine: 11, maxLines: 10 });
  assert.equal(result.ok, true);
  assert.equal(result.language, 'typescript');
  assert.equal(result.startLine, 11);
  assert.equal(result.endLine, 20);
  assert.equal(result.totalLines, 450);
  assert.equal(result.content, Array.from({ length: 10 }, (_, i) => `line ${i + 11}`).join('\n'));
  assert.equal(result.truncated, true);
  assert.equal(result.redacted, false);
  assert.equal(readWorkspaceFilePreview(root, 'source.ts').endLine, 200);
  assert.equal(readWorkspaceFilePreview(root, 'source.ts', { maxLines: 1 }).endLine, 10);
  assert.equal(readWorkspaceFilePreview(root, 'source.ts', { maxLines: 900 }).endLine, 400);
  assert.equal(readWorkspaceFilePreview(root, 'source.ts', { startLine: -5, maxLines: NaN }).endLine, 200);
  assert.equal(readWorkspaceFilePreview(root, 'source.ts', { startLine: 451 }).content, '');
  put(root, 'empty.txt');
  const empty = readWorkspaceFilePreview(root, 'empty.txt');
  assert.equal(empty.ok, true);
  assert.equal(empty.totalLines, 0);
  assert.equal(empty.endLine, 0);
  assert.equal(empty.truncated, false);
  for (const [extension, language] of Object.entries({ tsx: 'tsx', js: 'javascript', mjs: 'javascript', json: 'json', md: 'markdown', css: 'css', html: 'html', py: 'python', java: 'java', go: 'go', rs: 'rust', sh: 'shell', yaml: 'yaml', yml: 'yaml', sql: 'sql', txt: 'text' })) {
    put(root, `source.${extension}`, 'hello');
    assert.equal(readWorkspaceFilePreview(root, `source.${extension}`).language, language);
  }
});

test('M8.1 安全预览：Bearer 与 sk 凭据脱敏，敏感文件在读取前拒绝', (t) => {
  const { root } = fixture(t);
  const token = 'abcdef0123456789abcdef0123456789';
  put(root, 'sample.js', `Authorization: Bearer ${token}\nconst value = 'sk-${token}';\nplain text`);
  const result = readWorkspaceFilePreview(root, 'sample.js');
  assert.equal(result.ok, true);
  assert.equal(result.redacted, true);
  assert.ok(!result.content.includes(token));
  assert.match(result.content, /Bearer \[REDACTED\]/);
  assert.match(result.content, /\[REDACTED_TOKEN\]/);
  put(root, 'wrapped.txt', `Authorization: Bearer\n\n${token}\nplain text\npassword =\n${token}`);
  const wrapped = readWorkspaceFilePreview(root, 'wrapped.txt', { startLine: 3 });
  assert.equal(wrapped.redacted, true);
  assert.ok(!wrapped.content.includes(token), '分页起点不能泄露上一行声明的凭据');
  assert.equal(wrapped.content, '[REDACTED]\nplain text\npassword =\n[REDACTED]');
  assert.equal(wrapped.totalLines, 6);
  assert.equal(wrapped.endLine, 6);
  for (const name of ['.env', '.env.local', '.git/config', 'id_rsa', '.ssh/config', '.aws/credentials', 'private.pem']) {
    put(root, name, 'must remain unread');
    const blocked = readWorkspaceFilePreview(root, name);
    assert.equal(blocked.ok, false, name);
    assert.equal(blocked.blocked, true, name);
    assert.equal(blocked.content, '');
  }
  put(root, 'normal-code.ts', [
    '// verify password:',
    'export function verifyUser() {',
    '  const secret =',
    '    loadFromVault();',
    '  return secret;',
    '}'
  ].join('\n'));
  const normalCode = readWorkspaceFilePreview(root, 'normal-code.ts');
  assert.equal(normalCode.ok, true);
  assert.equal(normalCode.redacted, false, '普通注释与多行代码调用不应被误脱敏');
  assert.ok(normalCode.content.includes('export function verifyUser() {'));
  assert.ok(normalCode.content.includes('loadFromVault();'));
  put(root, 'config.yaml', 'password:\n  username: alice\n');
  const yaml = readWorkspaceFilePreview(root, 'config.yaml');
  assert.equal(yaml.ok, true);
  assert.equal(yaml.redacted, false, 'YAML 相邻配置键不应被误脱敏');
  assert.ok(yaml.content.includes('username: alice'));
  put(root, '.env.example', 'NAME=example');
  assert.equal(readWorkspaceFilePreview(root, '.env.example').ok, true);

  // 多行 PEM 私钥即使从中间行开始分页预览，也必须整体脱敏不得泄露密钥体
  put(root, 'inline-pem.txt', [
    'header line',
    '-----BEGIN RSA PRIVATE KEY-----',
    'MIIEowIBAAKCAQEASecretPemBodyLineOne',
    'MIIEowIBAAKCAQEASecretPemBodyLineTwo',
    '-----END RSA PRIVATE KEY-----',
    'footer line'
  ].join('\n'));
  const pemMid = readWorkspaceFilePreview(root, 'inline-pem.txt', { startLine: 3, maxLines: 10 });
  assert.equal(pemMid.ok, true);
  assert.equal(pemMid.redacted, true);
  assert.ok(!pemMid.content.includes('SecretPemBodyLineOne'), 'PEM 私钥中间分页不得泄露正文');
  assert.ok(!pemMid.content.includes('SecretPemBodyLineTwo'), 'PEM 私钥中间分页不得泄露正文');
});

test('M8.1 安全预览：二进制、超大文件、目录和缺失文件返回结构化失败', (t) => {
  const { root } = fixture(t);
  put(root, 'binary.bin', Buffer.from([65, 0, 66]));
  const binary = readWorkspaceFilePreview(root, 'binary.bin');
  assert.equal(binary.ok, false);
  assert.equal(binary.binary, true);
  assert.equal(binary.error, '不支持预览二进制文件');
  assert.equal(binary.content, '');
  put(root, 'large.txt', Buffer.alloc(512 * 1024 + 1, 65));
  assert.equal(readWorkspaceFilePreview(root, 'large.txt').error, '文件超过 512 KB 预览上限');
  put(root, 'limit.txt', Buffer.alloc(512 * 1024, 65));
  assert.equal(readWorkspaceFilePreview(root, 'limit.txt').ok, true);
  assert.equal(readWorkspaceFilePreview(root, '').blocked, true);
  assert.equal(readWorkspaceFilePreview(root, 'missing').ok, false);
});

const nowMs = 1_800_000_000_000;
const day = 86_400_000;
function session(id, patch = {}) {
  return { conversationId: id, title: id, preview: '', lastModifiedMs: nowMs - day, stepCount: 0, workspace: '/project/a', pinned: false, starred: false, archived: false, isSubagent: false, ...patch };
}

test('M8.1 会话分组：归档优先、置顶星标豁免、阈值边界、子代理过滤与项目统计', () => {
  const sessions = [
    session('dormant-old', { lastModifiedMs: nowMs - 30 * day }),
    session('pinned', { pinned: true, lastModifiedMs: nowMs - 100 * day }),
    session('starred', { starred: true, lastModifiedMs: nowMs - 90 * day }),
    session('archived', { archived: true, pinned: true, workspace: '' }),
    session('active'),
    session('boundary', { lastModifiedMs: nowMs - 14 * day }),
    session('dormant-new', { lastModifiedMs: nowMs - 14 * day - 1, workspace: '' }),
    session('unknown', { lastModifiedMs: 0, workspace: '' }),
    session('future', { lastModifiedMs: nowMs + day }),
    session('child', { isSubagent: true })
  ];
  sessions.forEach(Object.freeze);
  Object.freeze(sessions);
  const result = groupSessionsByLifecycle(sessions, { nowMs });
  assert.equal(result.generatedAtMs, nowMs);
  assert.equal(result.dormantDays, 14);
  assert.deepEqual(result.counts, { active: 6, dormant: 2, archived: 1, total: 9 });
  assert.deepEqual(result.items.map((s) => s.conversationId), ['pinned', 'future', 'active', 'boundary', 'starred', 'unknown', 'dormant-new', 'dormant-old', 'archived']);
  assert.equal(result.items.find((s) => s.conversationId === 'future').idleDays, 0);
  assert.equal(result.items.find((s) => s.conversationId === 'unknown').idleDays, 0);
  assert.equal(result.items.find((s) => s.conversationId === 'dormant-new').idleDays, 14);
  assert.deepEqual(result.byProject, [
    { workspace: '/project/a', active: 5, dormant: 1, archived: 0, total: 6 },
    { workspace: '未绑定工作区', active: 1, dormant: 1, archived: 1, total: 3 }
  ]);
  assert.deepEqual(groupSessionsByLifecycle([], { nowMs }).counts, { active: 0, dormant: 0, archived: 0, total: 0 });
  for (const [value, expected] of [[0, 1], [999, 365], [NaN, 14]]) {
    assert.equal(groupSessionsByLifecycle([], { nowMs, dormantDays: value }).dormantDays, expected);
  }
});

test('M8.1 批量归档：去重、串行、单条失败继续、恢复 false 与整批上限', async () => {
  const service = new SessionSearchService('/unused');
  const calls = [];
  let inFlight = 0;
  service.updateSessionAnnotations = async (cid, annotations) => {
    assert.equal(inFlight, 0, '必须逐条处理');
    inFlight++;
    calls.push({ cid, annotations });
    await new Promise((resolve) => setImmediate(resolve));
    inFlight--;
    if (cid === 'throws') throw new Error('unexpected failure');
    return cid === 'bad' ? { ok: false, error: 'denied' } : { ok: true };
  };
  const result = await service.batchArchiveSessions([' first ', 'first', 'bad', 'throws', 'last']);
  assert.deepEqual(result, { ok: false, requested: 4, succeeded: 2, failed: 2, errors: [{ conversationId: 'bad', error: 'denied' }, { conversationId: 'throws', error: 'unexpected failure' }] });
  assert.deepEqual(calls.map((c) => c.cid), ['first', 'bad', 'throws', 'last']);
  assert.ok(calls.every((c) => c.annotations.archived === true));
  await service.batchArchiveSessions(['first'], false);
  assert.equal(calls.at(-1).annotations.archived, false);
  const before = calls.length;
  const oversized = await service.batchArchiveSessions(Array.from({ length: 31 }, (_, i) => `c${i}`));
  assert.equal(oversized.ok, false);
  assert.equal(oversized.failed, 31);
  assert.equal(oversized.requested, 31);
  assert.equal(calls.length, before);
  assert.equal((await service.batchArchiveSessions(Array.from({ length: 30 }, (_, i) => `c${i}`))).succeeded, 30);
  assert.deepEqual(await service.batchArchiveSessions([]), { ok: true, requested: 0, succeeded: 0, failed: 0, errors: [] });
});

test('M8.1 官方会话传输：完整分页、归档标注、请求参数与分页失败不返回局部统计', async (t) => {
  const { temp } = fixture(t);
  const env = { ANTIGRAVITY_APP_DATA_DIR: temp, ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:1', ANTIGRAVITY_CSRF_TOKEN: 'phase8-test' };
  const previous = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  Object.assign(process.env, env);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const calls = [];
  let listFailure = false;
  let repeatToken = false;
  // 模拟传输边界，不监听网络端口；实际 RPC 路径、请求头、标注与分页逻辑仍走生产代码。
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const body = JSON.parse(options.body);
    const method = String(url).split('/').pop();
    calls.push({ method, body, headers: options.headers });
    const conversation = (id, archived = false) => ({ id, metadata: { projectId: '/project/a' }, state: { updateTime: '2020-01-01T00:00:00Z' }, annotations: { archived } });
    let data = {};
    let status = 200;
    if (method === 'ListConversations') {
      if (listFailure && body.pageToken) { status = 500; data = { error: 'list unavailable' }; }
      else data = body.pageToken
        ? { conversations: [conversation('second'), conversation('archived', true)], ...(repeatToken ? { nextPageToken: 'page-two' } : {}) }
        : { conversations: [conversation('first')], nextPageToken: 'page-two' };
    } else if (method === 'UpdateConversation') {
      status = body.conversationId === 'fail' ? 500 : 200;
      data = status === 200 ? { conversation: { id: body.conversationId, annotations: body.annotations } } : { error: 'update denied' };
    }
    return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
  });
  const service = new SessionSearchService(temp);
  const grouped = await service.listGroupedSessions({ includeArchived: true });
  assert.deepEqual(grouped.counts, { active: 0, dormant: 2, archived: 1, total: 3 });
  assert.equal(calls.find((c) => c.body.pageToken)?.body.pageToken, 'page-two');
  assert.ok(calls.filter((c) => c.method === 'ListConversations').every((c) => c.body.includeArchived));
  assert.equal((await service.listGroupedSessions({ includeArchived: false })).counts.total, 2);
  const archived = await service.batchArchiveSessions(['first', 'first', 'fail', 'second']);
  assert.equal(archived.requested, 3);
  assert.equal(archived.succeeded, 2);
  assert.equal(archived.errors[0].conversationId, 'fail');
  await service.batchArchiveSessions(['first'], false);
  const updates = calls.filter((c) => c.method === 'UpdateConversation');
  assert.equal(updates.at(-1).body.annotations.archived, false);
  assert.ok(updates.every((c) => c.headers['x-antigravity-csrf-token'] === 'phase8-test'));
  listFailure = true;
  await assert.rejects(service.listGroupedSessions(), /list unavailable/, '第二页失败不能伪装成完整统计');
  listFailure = false;
  repeatToken = true;
  await assert.rejects(service.listGroupedSessions(), /游标重复/);
});
