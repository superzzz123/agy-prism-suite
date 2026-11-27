import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  COPY_RECEIPT_FILE,
  PLUGIN_NAME,
  extractPrismMcpState,
  refreshRunningAntigravity,
  runInstall
} from '../scripts/install.mjs';
import { runDoctor } from '../scripts/doctor.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

function makeTempDir(prefix) {
  return mkdtempSync(join(tmpdir(), prefix));
}

function startMockLsServer(handler) {
  return new Promise((resolvePromise) => {
    const server = http.createServer(async (req, res) => {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const bodyText = Buffer.concat(chunks).toString('utf8');
      const body = bodyText.trim() ? JSON.parse(bodyText) : {};
      const method = String(req.url || '').split('/').pop() || '';
      const reply = await handler({ method, body, headers: req.headers });
      res.writeHead(reply.status ?? 200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(reply.data ?? {}));
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolvePromise({
        server,
        endpoint: {
          baseUrl: `http://127.0.0.1:${port}`,
          endpointHost: `127.0.0.1:${port}`,
          csrfToken: 'test-csrf-token',
          source: 'env'
        },
        close: () => new Promise((r) => server.close(() => r()))
      });
    });
  });
}

test('install.mjs：软链安装幂等更新且拒绝覆盖未知普通目录', async () => {
  const tempRoot = makeTempDir('agy-prism-install-link-');
  const pluginsDir = join(tempRoot, 'plugins');
  try {
    const res1 = await runInstall({
      rootDir,
      pluginsDir,
      mode: 'link',
      noEnable: true,
      noRefresh: true,
      quiet: true
    });
    assert.equal(res1.installMode, 'link');
    const target = join(pluginsDir, PLUGIN_NAME);
    assert.ok(lstatSync(target).isSymbolicLink());
    assert.equal(resolve(dirname(target), readlinkSync(target)), rootDir);

    // 重复执行幂等通过
    const res2 = await runInstall({
      rootDir,
      pluginsDir,
      mode: 'link',
      noEnable: true,
      noRefresh: true,
      quiet: true
    });
    assert.equal(res2.installMode, 'link');

    // 替换为未知普通目录时应安全拒绝覆盖
    rmSync(target, { force: true });
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, 'plugin.json'), JSON.stringify({ name: 'other-plugin' }), 'utf8');
    await assert.rejects(
      () =>
        runInstall({
          rootDir,
          pluginsDir,
          mode: 'link',
          noEnable: true,
          noRefresh: true,
          quiet: true
        }),
      /拒绝覆盖/
    );
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('install.mjs：原子复制模式仅拷贝运行时文件、可原地升级且通过插件校验', async () => {
  const tempRoot = makeTempDir('agy-prism-install-copy-');
  const pluginsDir = join(tempRoot, 'plugins');
  try {
    const res1 = await runInstall({
      rootDir,
      pluginsDir,
      mode: 'copy',
      noEnable: true,
      noRefresh: true,
      quiet: true
    });
    assert.equal(res1.installMode, 'copy');
    const target = join(pluginsDir, PLUGIN_NAME);
    assert.ok(!lstatSync(target).isSymbolicLink());
    assert.ok(existsSync(join(target, 'plugin.json')));
    assert.ok(existsSync(join(target, 'dist', 'mcp-server.mjs')));
    assert.ok(existsSync(join(target, 'dist', 'app.html')));
    assert.ok(existsSync(join(target, 'vendor', 'agy-fast', 'dist', 'mcp-server.mjs')));
    assert.ok(existsSync(join(target, COPY_RECEIPT_FILE)));

    // 确认不包含 node_modules、.git、.tmp 与 docs/screenshots
    assert.ok(!existsSync(join(target, 'node_modules')));
    assert.ok(!existsSync(join(target, '.git')));
    assert.ok(!existsSync(join(target, '.tmp')));
    assert.ok(!existsSync(join(target, 'docs')));

    // 确认没有残留 staging/backup 临时目录
    const leftover = readdirSync(pluginsDir).filter((n) => n.startsWith(`.${PLUGIN_NAME}.`));
    assert.deepEqual(leftover, []);

    // 二次运行默认模式（auto）应识别收据文件并原子更新
    const res2 = await runInstall({
      rootDir,
      pluginsDir,
      mode: 'auto',
      noEnable: true,
      noRefresh: true,
      quiet: true
    });
    assert.equal(res2.installMode, 'copy');

    // 若本机安装了 agy CLI，验证原子复制产物也能通过严格校验
    let hasAgy = false;
    try {
      execFileSync('agy', ['--version'], { stdio: 'pipe', timeout: 3000 });
      hasAgy = true;
    } catch {
      hasAgy = false;
    }
    if (hasAgy) {
      execFileSync('agy', ['plugin', 'validate', '--strict', target], {
        stdio: 'pipe',
        timeout: 8000
      });
    }
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('install.mjs 与 doctor.mjs：向本机 LS 发送热刷新并准确判定 Prism Suite 全局入口状态', async () => {
  const calls = [];
  let readyAfterRefresh = false;

  const mock = await startMockLsServer(({ method, body }) => {
    calls.push({ method, body });
    if (method === 'RetrieveUserQuotaSummary') {
      return { data: { response: { groups: [{ displayName: 'Gemini' }] } } };
    }
    if (method === 'GetAllPlugins') {
      return {
        data: {
          plugins: [
            {
              name: PLUGIN_NAME,
              path: `file:///tmp/${PLUGIN_NAME}`,
              disabled: false,
              mcpServers: [{ serverName: `${PLUGIN_NAME}_prism` }, { serverName: `${PLUGIN_NAME}_fast` }]
            }
          ]
        }
      };
    }
    if (method === 'RefreshMcpServers') {
      if (body?.serverName === `${PLUGIN_NAME}_prism`) {
        readyAfterRefresh = true;
      }
      return { data: {} };
    }
    if (method === 'GetMcpServerStates') {
      if (!readyAfterRefresh) {
        return { data: { states: [] } };
      }
      return {
        data: {
          states: [
            {
              spec: { serverName: `${PLUGIN_NAME}_prism` },
              status: 'MCP_SERVER_STATUS_READY',
              toolUiMeta: {
                open_prism_dashboard: {
                  resourceUri: 'ui://agy-prism-suite/app.html',
                  entrypoints: [{ type: 'MCP_APP_ENTRYPOINT_TYPE_GLOBAL', title: 'Prism Suite' }]
                }
              }
            },
            {
              spec: { serverName: `${PLUGIN_NAME}_fast` },
              status: 'MCP_SERVER_STATUS_READY'
            }
          ]
        }
      };
    }
    return { status: 404, data: {} };
  });

  const tempRoot = makeTempDir('agy-prism-doctor-');
  const pluginsDir = join(tempRoot, 'plugins');

  try {
    // 1. 先核验未加载态
    const beforeDoctor = await runDoctor({
      rootDir,
      pluginsDir,
      lsEndpoints: [mock.endpoint],
      quiet: true
    });
    assert.equal(beforeDoctor.lsConnected, true);
    assert.equal(beforeDoctor.pluginDiscovered, true);
    assert.equal(beforeDoctor.prismReady, false);
    assert.equal(beforeDoctor.hasGlobalEntrypoint, false);

    // 2. 执行热刷新后应调用 GetAllPlugins + RefreshMcpServers(prism, fast) + GetMcpServerStates
    const refreshRes = await refreshRunningAntigravity({
      endpoints: [mock.endpoint],
      settleMs: 10
    });
    assert.equal(refreshRes.connected, true);
    assert.equal(refreshRes.pluginDiscovered, true);
    assert.equal(refreshRes.prismReady, true);
    assert.equal(refreshRes.fastReady, true);
    assert.equal(refreshRes.hasGlobalEntrypoint, true);
    assert.deepEqual(refreshRes.refreshedServers, [`${PLUGIN_NAME}_prism`, `${PLUGIN_NAME}_fast`]);
    assert.ok(calls.some((c) => c.method === 'RefreshMcpServers' && c.body?.serverName === `${PLUGIN_NAME}_prism`));

    // 3. 刷新后再跑 doctor，应准确识别为就绪
    const afterDoctor = await runDoctor({
      rootDir,
      pluginsDir,
      lsEndpoints: [mock.endpoint],
      quiet: true
    });
    assert.equal(afterDoctor.prismReady, true);
    assert.equal(afterDoctor.fastReady, true);
    assert.equal(afterDoctor.hasGlobalEntrypoint, true);

    // 4. 空状态解析健壮性
    const emptyState = extractPrismMcpState({});
    assert.equal(emptyState.prismStatus, 'NOT_LOADED');
    assert.equal(emptyState.hasGlobalEntrypoint, false);
  } finally {
    await mock.close();
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('跨用户无全局 node 兼容：src/ 不再硬编码 spawn("node") 启动子进程', () => {
  const srcRoot = join(rootDir, 'src');
  const offending = [];

  function walk(dir) {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) {
        walk(full);
      } else if (extname(entry) === '.ts') {
        const text = readFileSync(full, 'utf8');
        if (/\b(?:spawn|spawnSync|execFile|execFileSync)\(\s*['"]node['"]/.test(text)) {
          offending.push(relative(rootDir, full));
        }
      }
    }
  }

  walk(srcRoot);
  assert.deepEqual(offending, [], `以下源码仍硬编码 'node' 子进程调用，应改用 process.execPath: ${offending.join(', ')}`);
});
