import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import { refreshRunningAntigravity } from '../scripts/install.mjs';
import { runDoctor } from '../scripts/doctor.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

async function loadModules() {
  const prevNoAutostart = process.env.AGY_PRISM_BRIDGE_NO_AUTOSTART;
  process.env.AGY_PRISM_BRIDGE_NO_AUTOSTART = '1';
  const outDir = mkdtempSync(join(tmpdir(), 'agy-compat-v2431-'));
  await esbuild.build({
    entryPoints: [
      join(repoRoot, 'src/mcp/agy-fast-bridge.ts'),
      join(repoRoot, 'src/core/agy-cli.ts'),
      join(repoRoot, 'src/core/conflict-doctor.ts'),
      join(repoRoot, 'src/core/cache-cleaner.ts'),
      join(repoRoot, 'src/core/taxonomy-project-resolver.ts'),
      join(repoRoot, 'src/shared/path-key.ts'),
      join(repoRoot, 'src/core/agy-fast-sync.ts')
    ],
    outdir: outDir,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    external: ['node:sqlite'],
    outExtension: { '.js': '.mjs' }
  });
  try {
    return {
      bridge: await import(pathToFileURL(join(outDir, 'mcp/agy-fast-bridge.mjs')).href),
      agyCli: await import(pathToFileURL(join(outDir, 'core/agy-cli.mjs')).href),
      doctor: await import(pathToFileURL(join(outDir, 'core/conflict-doctor.mjs')).href),
      cleaner: await import(pathToFileURL(join(outDir, 'core/cache-cleaner.mjs')).href),
      resolver: await import(pathToFileURL(join(outDir, 'core/taxonomy-project-resolver.mjs')).href),
      pathKey: await import(pathToFileURL(join(outDir, 'shared/path-key.mjs')).href),
      fastSync: await import(pathToFileURL(join(outDir, 'core/agy-fast-sync.mjs')).href),
      cleanup: () => {
        if (prevNoAutostart === undefined) delete process.env.AGY_PRISM_BRIDGE_NO_AUTOSTART;
        else process.env.AGY_PRISM_BRIDGE_NO_AUTOSTART = prevNoAutostart;
        rmSync(outDir, { recursive: true, force: true });
      }
    };
  } catch (err) {
    if (prevNoAutostart === undefined) delete process.env.AGY_PRISM_BRIDGE_NO_AUTOSTART;
    else process.env.AGY_PRISM_BRIDGE_NO_AUTOSTART = prevNoAutostart;
    rmSync(outDir, { recursive: true, force: true });
    throw err;
  }
}

test('P0-1: agy-fast-bridge 为 tools/list 自动补全 MCP 只读/写入 annotations 且尊重上游覆盖', async () => {
  const mods = await loadModules();
  try {
    const enriched = mods.bridge.enrichFastToolAnnotations([
      { name: 'batch_search', description: 'search' },
      { name: 'quick_outline', description: 'outline' },
      { name: 'read_slices', description: 'slices' },
      { name: 'apply_edits', description: 'edit' },
      { name: 'run_checks', description: 'check' },
      { name: 'batch_search', annotations: { openWorldHint: true } },
      { name: 'custom_unknown_tool', description: 'noop' }
    ]);

    assert.equal(enriched[0].annotations.readOnlyHint, true);
    assert.equal(enriched[0].annotations.destructiveHint, false);
    assert.equal(enriched[0].annotations.idempotentHint, true);
    assert.equal(enriched[1].annotations.readOnlyHint, true);
    assert.equal(enriched[2].annotations.readOnlyHint, true);
    assert.equal(enriched[3].annotations.readOnlyHint, false);
    assert.equal(enriched[3].annotations.destructiveHint, false);
    assert.equal(enriched[4].annotations.readOnlyHint, false);
    assert.equal(enriched[4].annotations.destructiveHint, true);
    // 上游若已声明某字段，保留上游声明
    assert.equal(enriched[5].annotations.openWorldHint, true);
    assert.equal(enriched[5].annotations.readOnlyHint, true);
    assert.equal(enriched[6].annotations, undefined);

    // 真实拉起 dist/agy-fast-bridge.mjs 验证 MCP 线上 tools/list 均带完整 annotations
    const tmpData = mkdtempSync(join(tmpdir(), 'agy-bridge-e2e-'));
    try {
      const toolsResp = await new Promise((resolvePromise, rejectPromise) => {
        const child = spawn(process.execPath, [join(repoRoot, 'dist/agy-fast-bridge.mjs'), `--data-dir=${tmpData}`], {
          stdio: ['pipe', 'pipe', 'pipe'],
          env: { ...process.env, AGY_PRISM_BRIDGE_NO_AUTOSTART: '0' }
        });
        let buf = '';
        const timer = setTimeout(() => {
          child.kill('SIGTERM');
          rejectPromise(new Error('bridge tools/list timeout'));
        }, 8000);
        child.stdout.setEncoding('utf8');
        child.stdout.on('data', (chunk) => {
          buf += chunk;
          for (const line of buf.split('\n')) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('{')) continue;
            try {
              const msg = JSON.parse(trimmed);
              if (msg.id === 2) {
                clearTimeout(timer);
                child.kill('SIGTERM');
                resolvePromise(msg);
              }
            } catch {
              // 等待完整行
            }
          }
        });
        child.on('error', (err) => {
          clearTimeout(timer);
          rejectPromise(err);
        });
        child.stdin.write(
          JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'initialize',
            params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } }
          }) + '\n'
        );
        child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} }) + '\n');
        child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }) + '\n');
      });
      const tools = toolsResp?.result?.tools || [];
      const byName = new Map(tools.map((t) => [t.name, t]));
      assert.equal(byName.get('batch_search')?.annotations?.readOnlyHint, true);
      assert.equal(byName.get('quick_outline')?.annotations?.readOnlyHint, true);
      assert.equal(byName.get('read_slices')?.annotations?.readOnlyHint, true);
      assert.equal(byName.get('apply_edits')?.annotations?.readOnlyHint, false);
      assert.equal(byName.get('run_checks')?.annotations?.destructiveHint, true);
    } finally {
      rmSync(tmpData, { recursive: true, force: true });
    }
  } finally {
    mods.cleanup();
  }
});

test('P0-2: CLI >= 1.6.0 自动为隔离 Worker 注入 --no-server，低于 1.6.0 不注入且全部 5 处 spawn 已接入', async () => {
  const mods = await loadModules();
  try {
    assert.equal(mods.agyCli.supportsAgyNoServerFlag('agy 1.6.0'), true);
    assert.equal(mods.agyCli.supportsAgyNoServerFlag('1.6.4'), true);
    assert.equal(mods.agyCli.supportsAgyNoServerFlag('agy-cli v2.0.0-beta'), true);
    assert.equal(mods.agyCli.supportsAgyNoServerFlag('agy 1.5.32'), false);
    assert.equal(mods.agyCli.supportsAgyNoServerFlag('available'), false);
    assert.equal(mods.agyCli.supportsAgyNoServerFlag(''), false);

    assert.deepEqual(
      mods.agyCli.buildIsolatedWorkerAgyArgs({ prefixArgs: ['cli.mjs'], version: 'agy 1.6.4' }, ['--sandbox']),
      ['cli.mjs', '--sandbox', '--no-server']
    );
    assert.deepEqual(
      mods.agyCli.buildIsolatedWorkerAgyArgs({ prefixArgs: [], version: 'agy 1.5.31' }, ['--sandbox']),
      ['--sandbox']
    );
    // 已有 --no-server 不重复插入
    assert.deepEqual(
      mods.agyCli.buildIsolatedWorkerAgyArgs({ prefixArgs: [], version: 'agy 1.6.4' }, ['--no-server', '--sandbox']),
      ['--no-server', '--sandbox']
    );

    for (const rel of [
      'src/core/auto-title-service.ts',
      'src/core/mascot-assistant.ts',
      'src/core/thought-summary.ts',
      'src/core/folder-prompt-generator.ts'
    ]) {
      const src = readFileSync(join(repoRoot, rel), 'utf8');
      assert.match(src, /buildIsolatedWorkerAgyArgs\(/, `${rel} 必须使用 buildIsolatedWorkerAgyArgs`);
    }
  } finally {
    mods.cleanup();
  }
});

test('P1-3: JSONC 解析、CLI 独立主题、hooks/hooks.json 与 needsReview/restrictedMode 诊断', async () => {
  const mods = await loadModules();
  const root = mkdtempSync(join(tmpdir(), 'agy-p13-doctor-'));
  try {
    const configDir = join(root, '.gemini', 'config');
    const pluginsDir = join(configDir, 'plugins');
    const cliDir = join(root, '.gemini', 'antigravity-cli');
    mkdirSync(join(pluginsDir, 'peer-hook-plugin', 'hooks'), { recursive: true });
    mkdirSync(join(cliDir, 'themes'), { recursive: true });

    // 带注释和尾逗号的 JSONC config.json（包含 needsReview 与 restrictedMode）
    writeFileSync(
      join(configDir, 'config.json'),
      `{
        // JSONC 注释
        "restrictedMode": true,
        "plugins": {
          "agy-prism-suite": { "enabled": true, "needsReview": true, },
          "disabled-plugin": { "enabled": false, },
        },
      }`,
      'utf8'
    );
    // 同行插件采用 Agent Plugins 1.1.0 hooks/hooks.json 布局
    writeFileSync(
      join(pluginsDir, 'peer-hook-plugin', 'plugin.json'),
      `{ /* jsonc */ "name": "peer-hook-plugin", }`,
      'utf8'
    );
    writeFileSync(
      join(pluginsDir, 'peer-hook-plugin', 'hooks', 'hooks.json'),
      `{ "hooks": { "SessionStart": [{ "command": "echo hi" }], "Stop": [{ "command": "echo bye" }], }, }`,
      'utf8'
    );
    // CLI 独立主题目录
    writeFileSync(join(cliDir, 'themes', 'midnight.json'), `{ "name": "Midnight" }`, 'utf8');

    const report = mods.doctor.runConflictDoctor(repoRoot, {
      homeDir: root,
      pluginsDir,
      cliDir,
      globalSkillsDir: join(configDir, 'skills'),
      agentsSkillsDir: join(root, '.agents', 'skills')
    });

    assert.ok(report.themePluginCount >= 1, '应计入 ~/.gemini/antigravity-cli/themes/*.json');
    assert.ok(
      report.conflicts.some((c) => c.pluginName === 'agy-prism-suite' && /Needs Review|待审核/i.test(c.summary)),
      '应识别 config.json 中的 needsReview 暂停态'
    );
    assert.ok(
      report.conflicts.some((c) => c.pluginName === 'workspace-trust' && /Restricted Mode|受限模式/i.test(c.summary)),
      '应识别 restrictedMode'
    );
    assert.ok(
      report.conflicts.some((c) => c.pluginName === 'peer-hook-plugin' && c.category === 'hook_overlap'),
      '应识别 hooks/hooks.json 重叠钩子'
    );
    assert.ok(
      report.conflicts.some((c) => c.pluginName === 'antigravity-cli/themes' && c.category === 'theme_overlap'),
      '应提示 CLI 独立主题共存'
    );

    // syncMcpToolLoadingConfig 也支持 JSONC 格式的 mcp_config.json
    const syncRoot = join(root, 'sync-plugin');
    mkdirSync(syncRoot, { recursive: true });
    writeFileSync(
      join(syncRoot, 'mcp_config.json'),
      `{
        // jsonc comment
        "mcpServers": {
          "fast": { "command": "node", "args": ["dist/agy-fast-bridge.mjs"], },
        },
      }`,
      'utf8'
    );
    assert.equal(mods.fastSync.syncMcpToolLoadingConfig(syncRoot, 'eager'), true);
    const updatedMcp = JSON.parse(readFileSync(join(syncRoot, 'mcp_config.json'), 'utf8'));
    assert.equal(updatedMcp.mcpServers.fast.tools.batch_search.eager, true);
  } finally {
    mods.cleanup();
    rmSync(root, { recursive: true, force: true });
  }
});

test('P1-4: 过滤桌面内部自动化项目，且 cache-cleaner 硬性保护 media_cas 与 cli-server.lock', async () => {
  const mods = await loadModules();
  const root = mkdtempSync(join(tmpdir(), 'agy-p14-clean-'));
  try {
    assert.equal(mods.pathKey.isInternalAutomationWorkspacePath('/Users/dev/.gemini/antigravity/automations/job-1'), true);
    assert.equal(mods.pathKey.isInternalAutomationWorkspacePath('/Users/dev/work/test-automation'), false);
    assert.equal(
      mods.pathKey.isInternalAutomationProject({
        projectId: '11111111-1111-4111-8111-111111111111',
        workspacePaths: ['/Users/dev/.gemini/antigravity/automations/daily-sync']
      }),
      true
    );

    // collectProjectIdentityIndex 自动忽略内部自动化项目，保留普通用户项目
    const summaries = new Map([
      [
        'c-auto',
        {
          conversationId: 'c-auto',
          projectId: '11111111-1111-4111-8111-111111111111',
          projectLabel: 'automations',
          workspacePaths: ['/Users/dev/.gemini/antigravity/automations/daily']
        }
      ],
      [
        'c-user',
        {
          conversationId: 'c-user',
          projectId: '22222222-2222-4222-8222-222222222222',
          projectLabel: 'test-automation',
          workspacePaths: ['/Users/dev/work/test-automation']
        }
      ]
    ]);
    const idx = mods.resolver.collectProjectIdentityIndex(summaries);
    assert.equal(idx.projectLabels['11111111-1111-4111-8111-111111111111'], undefined);
    assert.equal(idx.projectLabels['22222222-2222-4222-8222-222222222222'], 'test-automation');

    // cache-cleaner 硬性保护 media_cas 与 cli-server.lock，即便放在 scratch/temp 也不得被纳入清理候选
    const agyDir = join(root, 'antigravity');
    const brainMediaCas = join(agyDir, 'media_cas');
    const lockFile = join(agyDir, 'brain', 'orphan-old', 'cli-server.lock');
    mkdirSync(brainMediaCas, { recursive: true });
    mkdirSync(dirname(lockFile), { recursive: true });
    writeFileSync(join(brainMediaCas, 'blob.bin'), 'x'.repeat(2048));
    writeFileSync(lockFile, '{"pid":1234}');

    const scan = mods.cleaner.scanStorageWaste({
      antigravityDir: agyDir,
      activeConversationIds: new Set(),
      orphanDays: 1,
      nowMs: Date.now() + 10 * 86400_000
    });
    assert.equal(
      scan.items.some((item) => {
        const text = `${item.displayPath || ''} ${item.label || ''} ${item.id || ''}`;
        return text.includes('media_cas') || text.includes('orphan-old');
      }),
      false,
      '包含 media_cas 或 cli-server.lock 的路径绝不可出现在可清理清单中'
    );
  } finally {
    mods.cleanup();
    rmSync(root, { recursive: true, force: true });
  }
});

test('P1-7: 多端点本机 LS 热刷新遍历全部存活端点并上报 pluginNeedsReview，sidecar 严格校验 hub_<pid>.json', async () => {
  const hitsA = [];
  const hitsB = [];
  const makeServer = (hits, pluginMeta) =>
    new Promise((resolveServer) => {
      const srv = http.createServer((req, res) => {
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => {
          const method = req.url?.split('/').pop() || '';
          hits.push(method);
          res.setHeader('Content-Type', 'application/json');
          if (method === 'GetAllPlugins') {
            res.end(JSON.stringify({ plugins: [pluginMeta] }));
            return;
          }
          if (method === 'GetMcpServerStates') {
            res.end(
              JSON.stringify({
                states: [
                  {
                    spec: { serverName: 'agy-prism-suite_prism' },
                    status: 'MCP_SERVER_STATUS_READY',
                    toolUiMeta: { open_prism_dashboard: { entrypoints: [{ type: 'global' }] } }
                  }
                ]
              })
            );
            return;
          }
          res.end(JSON.stringify({ ok: true }));
        });
      });
      srv.listen(0, '127.0.0.1', () => {
        const addr = srv.address();
        resolveServer({ srv, port: addr.port });
      });
    });

  const a = await makeServer(hitsA, { name: 'agy-prism-suite', disabled: false, needsReview: true });
  const b = await makeServer(hitsB, { name: 'agy-prism-suite', disabled: false });
  try {
    const endpoints = [
      { baseUrl: `http://127.0.0.1:${a.port}`, endpointHost: `127.0.0.1:${a.port}`, csrfToken: 'tok-a', source: 'env' },
      { baseUrl: `http://127.0.0.1:${b.port}`, endpointHost: `127.0.0.1:${b.port}`, csrfToken: 'tok-b', source: 'daemon_file' }
    ];
    const res = await refreshRunningAntigravity({ endpoints, settleMs: 0 });
    assert.equal(res.connected, true);
    assert.equal(res.refreshedEndpointCount, 2, '应刷新全部存活 LS 端点，而不在首个 200 后提前结束');
    assert.ok(hitsA.includes('RefreshMcpServers'));
    assert.ok(hitsB.includes('RefreshMcpServers'));
    assert.equal(res.pluginNeedsReview, true);

    const docReport = await runDoctor({
      quiet: true,
      lsEndpoints: [endpoints[0]],
      sqliteAvailable: true
    });
    assert.equal(docReport.pluginNeedsReview, true);

    const sidecarSrc = readFileSync(join(repoRoot, 'src/cdp-layer/sidecar.ts'), 'utf8');
    assert.match(sidecarSrc, /\/\^hub_\\d\+\\\.json\$\//, 'sidecar 守护进程探测必须收紧为 hub_<pid>.json');
  } finally {
    a.srv.close();
    b.srv.close();
  }
});
