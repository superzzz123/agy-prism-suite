import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const NOW = Date.parse('2026-11-20T12:00:00Z');
const DAY = 86_400_000;

async function importTs(path) {
  const result = await build({ entryPoints: [join(repoRoot, path)], bundle: true, write: false, platform: 'node', format: 'esm', target: 'node22' });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

const { scanStorageWaste, cleanStorageItems } = await importTs('src/core/cache-cleaner.ts');

function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), 'prism-phase10-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const root = join(temp, 'antigravity');
  const data = join(temp, 'plugin-data');
  const electron = join(temp, 'electron');
  const outside = join(temp, 'outside');
  for (const dir of [root, data, electron, outside]) mkdirSync(dir);
  // 扫描和清理始终使用三个显式临时根，任何测试都不依赖宿主的真实配置。
  const options = { antigravityDir: root, dataDir: data, electronUserDataDir: electron, nowMs: NOW };
  return { temp, root, data, electron, outside, options };
}

function put(root, name, content = '') {
  const path = join(root, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  return path;
}

function ageTree(path, days) {
  const stat = lstatSync(path);
  // 修改时间不能沿链接作用于外部目标；目录自身最后设置，避免创建子项刷新时间。
  if (stat.isSymbolicLink()) return;
  if (stat.isDirectory()) for (const name of readdirSync(path)) ageTree(join(path, name), days);
  const timestamp = new Date(NOW - days * DAY);
  utimesSync(path, timestamp, timestamp);
}

function treeContents(root) {
  const entries = [];
  const walk = (path) => {
    const stat = lstatSync(path);
    const name = relative(root, path);
    if (stat.isSymbolicLink()) entries.push([name, '链接', readlinkSync(path)]);
    else if (stat.isDirectory()) {
      entries.push([name, '目录']);
      for (const child of readdirSync(path).sort()) walk(join(path, child));
    } else entries.push([name, '文件', readFileSync(path).toString('base64')]);
  };
  walk(root);
  return entries;
}

function conversationDatabase(root, ids = []) {
  const path = join(root, 'conversation_summaries.db');
  const db = new DatabaseSync(path);
  try {
    db.exec('CREATE TABLE conversation_summaries (conversation_id TEXT PRIMARY KEY)');
    const insert = db.prepare('INSERT INTO conversation_summaries (conversation_id) VALUES (?)');
    for (const id of ids) insert.run(id);
  } finally {
    db.close();
  }
  return path;
}

test('存储审计：六类垃圾完整扫描，三种活跃会话来源和保留期边界全部受保护', (t) => {
  const { temp, root, data, electron, options } = fixture(t);
  const directId = '11111111-1111-4111-8111-111111111111';
  const sqliteId = '22222222-2222-4222-8222-222222222222';
  const protobufId = '33333333-3333-4333-8333-333333333333';
  const orphanId = '44444444-4444-4444-8444-444444444444';
  const expected = [];
  function candidate(base, relPath, category, content, days, child) {
    const path = put(base, child ? `${relPath}/${child}` : relPath, content);
    ageTree(child ? dirname(path) : path, days);
    expected.push({ relPath, category, bytes: Buffer.byteLength(content) });
  }
  candidate(root, `brain/${orphanId}`, 'orphan_brain', '真正过期的孤儿会话产物', 15, 'artifact.md');
  for (const [id, days] of [[directId, 40], [sqliteId, 40], [protobufId, 40], ['exact-boundary', 14], ['young-session', 13]]) {
    put(root, `brain/${id}/artifact.md`, `保留会话 ${id}`);
    ageTree(join(root, 'brain', id), days);
  }
  put(root, 'brain/recent-descendant/fresh.md', '最近仍有更新的会话');
  ageTree(join(root, 'brain/recent-descendant'), 1);
  utimesSync(join(root, 'brain/recent-descendant'), new Date(NOW - 30 * DAY), new Date(NOW - 30 * DAY));
  const database = conversationDatabase(root, [sqliteId]);
  put(root, `conversations/${protobufId}.pb`, Buffer.from([0x0a, 0x03, 0x61, 0x62, 0x63]));
  candidate(root, 'scratch/old-run', 'cli_noise', '旧命令行运行产物', 4, 'output.log');
  for (const [name, days] of [['boundary-run', 3], ['recent-run', 1]]) {
    put(root, `scratch/${name}/output.log`, '保留的命令行运行产物');
    ageTree(join(root, 'scratch', name), days);
  }
  candidate(root, 'cache/download.bin', 'cli_noise', '下载缓存', 1);
  candidate(root, 'html_artifacts/report.html', 'cli_noise', '<html>旧报告</html>', 1);
  candidate(root, 'pricing_ledger_v1.json.bak-old', 'cli_noise', '{"old":true}', 4);
  put(root, 'pricing_ledger_v1.json', '{"active":true}');
  put(root, 'pricing_ledger_v1.json.bak-boundary', '{}');
  ageTree(join(root, 'pricing_ledger_v1.json.bak-boundary'), 3);
  for (const name of ['Cache', 'GPUCache', 'Code Cache']) candidate(electron, name, 'electron_cache', `${name} 缓存`, 1, 'payload.bin');
  candidate(electron, 'crashes', 'crash_dumps', '崩溃转储', 1, 'crash.dmp');
  candidate(root, 'browser_recordings/session-a', 'browser_recordings', '录制数据', 1, 'capture.webm');
  candidate(data, 'wal/expired.snapshot', 'expired_wal', '过期快照', 15);
  for (const [name, days] of [['index.json', 30], ['.index.lock', 30], ['boundary.snapshot', 14], ['recent.snapshot', 1]]) {
    ageTree(put(data, `wal/${name}`, `保留 ${name}`), days);
  }
  const before = treeContents(temp);
  const databaseBefore = readFileSync(database);
  const report = scanStorageWaste({ ...options, activeConversationIds: new Set([directId]) });
  const descriptor = ({ relPath, category, bytes }) => `${category}:${relPath}:${bytes}`;
  assert.equal(report.ok, true);
  assert.equal(report.scannedAtMs, NOW);
  assert.deepEqual(report.items.map(descriptor).sort(), expected.map(descriptor).sort());
  assert.equal(report.items.length, 11);
  assert.ok(report.items.every((item) => item.safeToClean));
  assert.ok(report.items.every((item) => /^[a-f0-9]{24}$/.test(item.id)));
  assert.equal(new Set(report.items.map((item) => item.id)).size, report.items.length);
  assert.equal(report.totalBytes, expected.reduce((sum, item) => sum + item.bytes, 0));
  assert.equal(report.reclaimableBytes, report.totalBytes);
  for (const [category, totals] of Object.entries(report.byCategory)) {
    const items = expected.filter((item) => item.category === category);
    if (category !== 'orphan_worktree') assert.ok(items.length > 0, category);
    assert.equal(totals.count, items.length, category);
    assert.equal(totals.bytes, items.reduce((sum, item) => sum + item.bytes, 0), category);
  }
  assert.equal(report.items.find((item) => item.category === 'orphan_brain').ageDays, 15);
  assert.deepEqual(treeContents(temp), before, '扫描不得修改任一夹具文件或生成额外文件');
  assert.deepEqual(readFileSync(database), databaseBefore, 'SQLite 活跃索引必须只读查询');
});

test('存储审计：临时命名目录允许提前回收，普通新目录仍保留，自定义快照保留期生效', (t) => {
  const { root, data, options } = fixture(t);
  put(root, 'scratch/tmp-current/payload.txt', '临时产物');
  ageTree(join(root, 'scratch/tmp-current'), 1);
  put(root, 'scratch/active-run/payload.txt', '仍需保留');
  ageTree(join(root, 'scratch/active-run'), 1);
  ageTree(put(data, 'wal/expired.snapshot', '八天快照'), 8);
  ageTree(put(data, 'wal/boundary.snapshot', '七天快照'), 7);
  const result = scanStorageWaste({ ...options, walRetentionDays: 7 });
  assert.equal(result.ok, true);
  assert.deepEqual(result.items.map((item) => item.relPath).sort(), ['scratch/tmp-current', 'wal/expired.snapshot']);
});

test('两步清理：预演返回预计回收量但文件树和已有审计日志均不变化', (t) => {
  const { temp, root, data, electron, options } = fixture(t);
  put(root, 'cache/selected.txt', '预演选中的缓存');
  put(root, 'html_artifacts/kept.html', '<html>未选中</html>');
  put(electron, 'Cache/payload.bin', '未选中桌面缓存');
  const scan = scanStorageWaste(options);
  const selected = scan.items.find((item) => item.relPath === 'cache/selected.txt');
  assert.ok(selected?.safeToClean);
  const before = treeContents(temp);
  const result = cleanStorageItems([selected.id], { ...options, dryRun: true });
  assert.equal(result.ok, true);
  assert.equal(result.requestedCount, 1);
  assert.deepEqual(result.cleanedIds, [selected.id]);
  assert.deepEqual(result.skipped, []);
  assert.equal(result.freedBytes, Buffer.byteLength('预演选中的缓存'));
  assert.equal(result.auditLogPath, undefined);
  assert.equal(existsSync(join(data, 'storage-clean-audit.jsonl')), false);
  assert.deepEqual(treeContents(temp), before);
  const audit = put(data, 'storage-clean-audit.jsonl', '{"先前记录":true}\n');
  const second = cleanStorageItems([selected.id], { ...options, dryRun: true });
  assert.deepEqual(second.cleanedIds, [selected.id]);
  assert.equal(readFileSync(audit, 'utf8'), '{"先前记录":true}\n');
  assert.equal(existsSync(join(root, 'cache/selected.txt')), true);
});

test('两步清理：仅删除显式条目并写审计，重复、不存在及穿越标识均进入跳过清单', (t) => {
  const { root, data, electron, outside, options } = fixture(t);
  const selectedPath = put(root, 'cache/selected.txt', '选中的缓存');
  const keptPath = put(root, 'html_artifacts/kept.html', '<html>必须保留</html>');
  const desktopPath = put(electron, 'Cache/payload.bin', '桌面缓存必须保留');
  const externalPath = put(outside, 'passwd', '外部重要文件');
  const scan = scanStorageWaste(options);
  const selected = scan.items.find((item) => item.relPath === 'cache/selected.txt');
  assert.ok(selected?.safeToClean);
  const requested = [selected.id, selected.id, 'unknown-item', '../../etc/passwd'];
  const result = cleanStorageItems(requested, options);
  assert.equal(result.ok, true);
  assert.equal(result.requestedCount, 4);
  assert.deepEqual(result.cleanedIds, [selected.id]);
  assert.equal(result.freedBytes, Buffer.byteLength('选中的缓存'));
  assert.deepEqual(result.skipped.map((item) => item.id), [selected.id, 'unknown-item', '../../etc/passwd']);
  assert.match(result.skipped[0].reason, /重复/);
  assert.ok(result.skipped.slice(1).every((item) => /白名单/.test(item.reason)));
  assert.equal(existsSync(selectedPath), false);
  assert.equal(readFileSync(keptPath, 'utf8'), '<html>必须保留</html>');
  assert.equal(readFileSync(desktopPath, 'utf8'), '桌面缓存必须保留');
  assert.equal(readFileSync(externalPath, 'utf8'), '外部重要文件');
  assert.equal(result.auditLogPath, join(realpathSync(data), 'storage-clean-audit.jsonl'));
  const auditBefore = readFileSync(result.auditLogPath, 'utf8');
  const records = auditBefore.trim().split('\n').map((line) => JSON.parse(line));
  assert.equal(records.length, 1);
  assert.deepEqual(records[0], {
    cleanedAtMs: NOW, freedBytes: result.freedBytes, cleanedIds: [selected.id],
    items: [{ id: selected.id, category: 'cli_noise', relPath: 'cache/selected.txt' }]
  });
  const again = cleanStorageItems([selected.id], options);
  assert.deepEqual(again.cleanedIds, []);
  assert.equal(again.freedBytes, 0);
  assert.equal(again.skipped.length, 1);
  assert.equal(readFileSync(result.auditLogPath, 'utf8'), auditBefore);
});

test('存储铁律：状态库、钥匙串、配置和会话数据库在各扫描位置均零命中且原文完整', (t) => {
  const { temp, root, data, electron, options } = fixture(t);
  const protectedNames = ['state.vscdb', 'state.vscdb.backup', 'state.vscdb-wal', 'Keychain.db', 'settings.json', 'mcp_config.json', 'conversation_summaries.db', 'globalStorage/state.vscdb'];
  const paths = [];
  for (const name of protectedNames) {
    if (name === 'conversation_summaries.db') paths.push(conversationDatabase(root));
    else paths.push(put(root, name, `根目录保护内容 ${name}`));
    // 放入白名单的实际扫描位置，验证保护规则本身，而非仅依赖根目录未被枚举。
    for (const [base, prefix] of [[root, 'cache'], [root, 'html_artifacts'], [data, 'wal']]) {
      const path = put(base, `${prefix}/${name}`, `扫描目录保护内容 ${name}`);
      ageTree(path, 30);
      paths.push(path);
    }
    paths.push(put(electron, name, `桌面用户目录保护内容 ${name}`));
  }
  const before = treeContents(temp);
  const report = scanStorageWaste(options);
  assert.equal(report.ok, true);
  assert.deepEqual(report.items, []);
  assert.equal(report.totalBytes, 0);
  assert.equal(report.reclaimableBytes, 0);
  const result = cleanStorageItems(protectedNames, options);
  assert.equal(result.ok, true);
  assert.deepEqual(result.cleanedIds, []);
  assert.equal(result.skipped.length, protectedNames.length);
  assert.equal(result.freedBytes, 0);
  assert.equal(result.auditLogPath, undefined);
  assert.ok(paths.every((path) => existsSync(path) && lstatSync(path).isFile()));
  assert.deepEqual(treeContents(temp), before);
});

for (const category of ['桌面缓存', '孤儿会话']) {
  for (const protectedName of ['state.vscdb', 'settings.json']) {
    test(`存储铁律：${category}内部藏有${protectedName}时拒绝整项删除`, (t) => {
      const { temp, root, electron, data, options } = fixture(t);
      const base = category === '桌面缓存' ? electron : root;
      const relPath = category === '桌面缓存' ? 'Cache' : 'brain/55555555-5555-4555-8555-555555555555';
      put(base, `${relPath}/payload.bin`, '普通可回收内容');
      const protectedPath = put(base, `${relPath}/nested/${protectedName}`, '绝不能删除的重要内容');
      ageTree(join(base, relPath), 30);
      const before = treeContents(temp);
      const scan = scanStorageWaste(options);
      assert.equal(scan.ok, true);
      assert.equal(scan.items.length, 1);
      const item = scan.items[0];
      assert.equal(item.relPath, relPath);
      assert.equal(item.safeToClean, false);
      assert.match(item.reason, /保护/);
      assert.equal(scan.reclaimableBytes, 0);
      const result = cleanStorageItems([item.id], options);
      assert.equal(result.ok, true);
      assert.deepEqual(result.cleanedIds, []);
      assert.deepEqual(result.skipped.map((entry) => entry.id), [item.id]);
      assert.equal(result.freedBytes, 0);
      assert.equal(existsSync(join(data, 'storage-clean-audit.jsonl')), false);
      assert.equal(existsSync(join(base, relPath)), true);
      assert.equal(readFileSync(protectedPath, 'utf8'), '绝不能删除的重要内容');
      assert.deepEqual(treeContents(temp), before);
    });
  }
}

for (const category of ['桌面缓存', '孤儿会话']) {
  test(`存储铁律：${category}候选自身是目录软链时永不纳入且外部文件完整`, (t) => {
    const { temp, root, electron, outside, options } = fixture(t);
    const external = put(outside, 'important/payload.txt', '外部重要文件不可删除');
    ageTree(outside, 30);
    const link = category === '桌面缓存' ? join(electron, 'Cache') : join(root, 'brain', 'orphan-link');
    mkdirSync(dirname(link), { recursive: true });
    symlinkSync(outside, link, 'dir');
    const before = treeContents(temp);
    const scan = scanStorageWaste(options);
    assert.equal(scan.ok, true);
    assert.deepEqual(scan.items, []);
    const result = cleanStorageItems(['Cache', 'brain/orphan-link', link], options);
    assert.deepEqual(result.cleanedIds, []);
    assert.equal(result.skipped.length, 3);
    assert.equal(result.freedBytes, 0);
    assert.equal(lstatSync(link).isSymbolicLink(), true);
    assert.equal(readFileSync(external, 'utf8'), '外部重要文件不可删除');
    assert.deepEqual(treeContents(temp), before);
  });
}

for (const category of ['桌面缓存', '孤儿会话']) {
  for (const targetType of ['目录', '文件']) {
    test(`存储铁律：${category}内部指向外部${targetType}的软链使整项清理被硬拒`, (t) => {
      const { temp, root, electron, outside, data, options } = fixture(t);
      const external = put(outside, 'important/payload.txt', '外部内容必须百分之百完整');
      const base = category === '桌面缓存' ? electron : root;
      const relPath = category === '桌面缓存' ? 'Cache' : 'brain/66666666-6666-4666-8666-666666666666';
      put(base, `${relPath}/payload.bin`, '本地缓存也必须保留');
      const link = join(base, relPath, 'outside-link');
      symlinkSync(targetType === '目录' ? dirname(external) : external, link, targetType === '目录' ? 'dir' : 'file');
      ageTree(join(base, relPath), 30);
      const before = treeContents(temp);
      const scan = scanStorageWaste(options);
      assert.equal(scan.ok, true);
      assert.equal(scan.items.length, 1);
      const item = scan.items[0];
      assert.equal(item.relPath, relPath);
      assert.equal(item.safeToClean, false);
      assert.match(item.reason, /符号链接/);
      assert.equal(scan.reclaimableBytes, 0);
      for (const dryRun of [true, false]) {
        const result = cleanStorageItems([item.id], { ...options, dryRun });
        assert.equal(result.ok, true);
        assert.deepEqual(result.cleanedIds, []);
        assert.deepEqual(result.skipped.map((entry) => entry.id), [item.id]);
        assert.equal(result.freedBytes, 0);
        assert.equal(result.auditLogPath, undefined);
      }
      assert.equal(existsSync(join(data, 'storage-clean-audit.jsonl')), false);
      assert.equal(lstatSync(link).isSymbolicLink(), true);
      assert.equal(readFileSync(external, 'utf8'), '外部内容必须百分之百完整');
      assert.deepEqual(treeContents(temp), before);
    });
  }
}

test('两步清理：扫描后加入受保护文件时重新检查并拒绝旧候选标识', (t) => {
  const { temp, electron, options } = fixture(t);
  put(electron, 'Cache/payload.bin', '初次扫描可清理');
  const [item] = scanStorageWaste(options).items;
  assert.equal(item.safeToClean, true);
  put(electron, 'Cache/settings.json', '{"important":true}');
  const before = treeContents(temp);
  const result = cleanStorageItems([item.id], options);
  assert.deepEqual(result.cleanedIds, []);
  assert.deepEqual(result.skipped.map((entry) => entry.id), [item.id]);
  assert.equal(result.freedBytes, 0);
  assert.deepEqual(treeContents(temp), before);
});

test('两步清理：扫描后重新活跃的会话受到最新索引保护', (t) => {
  const { temp, root, options } = fixture(t);
  const id = '77777777-7777-4777-8777-777777777777';
  put(root, `brain/${id}/artifact.md`, '稍后重新活跃的会话');
  ageTree(join(root, 'brain', id), 30);
  const [item] = scanStorageWaste(options).items;
  assert.equal(item.safeToClean, true);
  conversationDatabase(root, [id]);
  const before = treeContents(temp);
  const result = cleanStorageItems([item.id], options);
  assert.deepEqual(result.cleanedIds, []);
  assert.deepEqual(result.skipped.map((entry) => entry.id), [item.id]);
  assert.equal(result.freedBytes, 0);
  assert.deepEqual(treeContents(temp), before);
});

test('存储铁律：活跃索引损坏时孤儿候选全部禁止清理', (t) => {
  const { temp, root, options } = fixture(t);
  put(root, 'brain/old-session/artifact.md', '不确定是否活跃的会话');
  ageTree(join(root, 'brain/old-session'), 30);
  put(root, 'conversation_summaries.db', '损坏的数据库');
  const before = treeContents(temp);
  const scan = scanStorageWaste(options);
  assert.equal(scan.ok, true);
  assert.equal(scan.items.length, 1);
  assert.equal(scan.items[0].safeToClean, false);
  assert.match(scan.items[0].reason, /索引读取不完整/);
  assert.equal(scan.reclaimableBytes, 0);
  const result = cleanStorageItems([scan.items[0].id], options);
  assert.deepEqual(result.cleanedIds, []);
  assert.equal(result.skipped.length, 1);
  assert.deepEqual(treeContents(temp), before);
});
