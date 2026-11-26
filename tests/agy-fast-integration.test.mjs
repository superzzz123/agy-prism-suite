import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

function createBridgeClient(dataDir) {
  const proc = spawn('node', [join(rootDir, 'dist', 'agy-fast-bridge.mjs'), `--data-dir=${dataDir}`], {
    stdio: ['pipe', 'pipe', 'pipe']
  });
  let nextId = 1;
  const pending = new Map();
  let buf = '';

  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data', (chunk) => {
    buf += chunk;
    let idx = buf.indexOf('\n');
    while (idx >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (line) {
        const msg = JSON.parse(line);
        const w = pending.get(msg.id);
        if (w) {
          pending.delete(msg.id);
          w(msg);
        }
      }
      idx = buf.indexOf('\n');
    }
  });

  const call = (method, params = {}) =>
    new Promise((res) => {
      const id = nextId++;
      pending.set(id, res);
      proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });

  const notify = (method, params = {}) => {
    proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`);
  };

  const close = () => {
    try {
      proc.stdin.end();
      proc.kill('SIGTERM');
    } catch {
      // 忽略清理异常
    }
  };

  return { call, notify, close };
}

test('agy-fast 上游桥接：完整 5 工具运行与单工具/总开关实时门控', async () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-fast-bridge-d-'));
  const workDir = mkdtempSync(join(tmpdir(), 'agy-fast-bridge-w-'));
  const demoFile = join(workDir, 'sample-service.ts');
  writeFileSync(
    demoFile,
    'export interface UserCard { id: string; }\nexport function formatUser(u: UserCard) {\n  return `user:${u.id}`;\n}\n',
    'utf8'
  );

  const client = createBridgeClient(dataDir);
  try {
    const init = await client.call('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'bridge-test', version: '1.0.0' }
    });
    assert.ok(init.result?.serverInfo?.name, '上游 MCP 应正常握手');
    client.notify('notifications/initialized');

    // 1. 默认全开：应暴露全部 5 个核心工具
    const listAll = await client.call('tools/list');
    const allNames = (listAll.result?.tools || []).map((t) => t.name).sort();
    assert.deepEqual(allNames, ['apply_edits', 'batch_search', 'quick_outline', 'read_slices', 'run_checks']);

    // 2. 实测上游特有能力：fuzzy 模糊路径检索 + quick_outline + bestEffort 编辑
    const searchRes = await client.call('tools/call', {
      name: 'batch_search',
      arguments: {
        cwd: workDir,
        queries: [
          { type: 'fuzzy', pattern: 'sample svc' },
          { type: 'text', pattern: 'formatUser' }
        ]
      }
    });
    const searchTxt = searchRes.result?.content?.[0]?.text || '';
    assert.ok(searchTxt.includes('sample-service.ts'), 'fuzzy 与 text 检索应命中目标文件');

    const outlineRes = await client.call('tools/call', {
      name: 'quick_outline',
      arguments: { cwd: workDir, paths: ['sample-service.ts'] }
    });
    assert.ok((outlineRes.result?.content?.[0]?.text || '').includes('formatUser'));

    const editRes = await client.call('tools/call', {
      name: 'apply_edits',
      arguments: {
        cwd: workDir,
        bestEffort: true,
        edits: [
          { path: 'sample-service.ts', hunks: [{ target: 'user:${u.id}', replacement: 'uid:${u.id}' }] }
        ]
      }
    });
    assert.ok(!editRes.result?.isError);
    assert.ok(readFileSync(demoFile, 'utf8').includes('uid:${u.id}'));

    // 3. 动态关闭单个工具 runChecks：tools/list 立即隐藏且 tools/call 被拦截，其余工具不受影响
    writeFileSync(
      join(dataDir, 'settings.json'),
      JSON.stringify({ fastSuite: { enabled: true, tools: { runChecks: false } } })
    );
    const listFiltered = await client.call('tools/list');
    const filteredNames = (listFiltered.result?.tools || []).map((t) => t.name);
    assert.ok(!filteredNames.includes('run_checks'), '关闭单工具后 tools/list 应隐藏 run_checks');
    assert.ok(filteredNames.includes('quick_outline'), '其余已开启工具应保持可用');

    const blockedRun = await client.call('tools/call', {
      name: 'run_checks',
      arguments: { cwd: workDir, commands: [{ command: 'echo ok' }] }
    });
    assert.equal(blockedRun.result?.isError, true);
    assert.ok((blockedRun.result?.content?.[0]?.text || '').includes('关闭'));

    // 4. 关闭总开关 fastSuite.enabled：tools/list 归空且任意调用全部拦截
    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ fastSuite: { enabled: false } }));
    const listEmpty = await client.call('tools/list');
    assert.deepEqual(listEmpty.result?.tools || [], []);

    const blockedOutline = await client.call('tools/call', {
      name: 'quick_outline',
      arguments: { cwd: workDir, paths: ['sample-service.ts'] }
    });
    assert.equal(blockedOutline.result?.isError, true);
  } finally {
    client.close();
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(workDir, { recursive: true, force: true });
  }
});

test('agy-fast 桥接 CLI 直调模式与单工具开关拦截', () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-fast-cli-d-'));
  const workDir = mkdtempSync(join(tmpdir(), 'agy-fast-cli-w-'));
  const file = join(workDir, 'cli-demo.ts');
  writeFileSync(file, 'export function cliTarget() { return 42; }\n', 'utf8');

  try {
    const okRun = spawnSync(
      'node',
      [join(rootDir, 'dist', 'agy-fast-bridge.mjs'), `--data-dir=${dataDir}`, '--cli', 'outline', file],
      { encoding: 'utf8', timeout: 8000 }
    );
    assert.equal(okRun.status, 0, `CLI outline 应成功退出: ${okRun.stderr}`);
    assert.ok(okRun.stdout.includes('cliTarget'));

    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ fastSuite: { tools: { quickOutline: false } } }));
    const blockedRun = spawnSync(
      'node',
      [join(rootDir, 'dist', 'agy-fast-bridge.mjs'), `--data-dir=${dataDir}`, '--cli', 'outline', file],
      { encoding: 'utf8', timeout: 8000 }
    );
    assert.equal(blockedRun.status, 2);
    assert.ok(blockedRun.stderr.includes('关闭'));
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(workDir, { recursive: true, force: true });
  }
});

test('agy-fast 上游同步元数据与主规则标记块完整性', () => {
  const vendorDir = join(rootDir, 'vendor', 'agy-fast');
  const metaPath = join(vendorDir, 'upstream.json');
  assert.ok(existsSync(metaPath), '应存在 vendor/agy-fast/upstream.json');
  const meta = JSON.parse(readFileSync(metaPath, 'utf8'));
  assert.ok(meta.version && meta.version !== '未同步');
  assert.ok(!existsSync(join(vendorDir, 'dist', 'updater.mjs')), '托管区不应包含后台自动更新器 updater.mjs');

  const rules = readFileSync(join(rootDir, 'rules', 'AGENTS.md'), 'utf8');
  assert.ok(rules.includes('<!-- BEGIN:AGY-FAST-UPSTREAM -->'));
  assert.ok(rules.includes('<!-- END:AGY-FAST-UPSTREAM -->'));
  assert.ok(rules.includes('agy-prism-suite_fast'));
  assert.ok(rules.includes('dist/agy-fast-bridge.mjs'));

  const mcpCfg = JSON.parse(readFileSync(join(rootDir, 'mcp_config.json'), 'utf8'));
  assert.ok(mcpCfg.mcpServers?.fast?.tools?.batch_search?.eager === true);
});
