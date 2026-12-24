import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs, { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { runDoctor } from '../scripts/doctor.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const suiteDir = realpathSync(mkdtempSync(join(tmpdir(), 'prism-first-install-fixes-')));
const bundleDir = join(suiteDir, 'bundles');
const testHome = join(suiteDir, 'home');
mkdirSync(testHome, { recursive: true });
const originalEnv = { ...process.env };
Object.assign(process.env, {
  HOME: testHome,
  USERPROFILE: testHome,
  PLUGIN_DATA: join(suiteDir, 'default-data'),
  ANTIGRAVITY_APP_DATA_DIR: join(testHome, '.gemini', 'antigravity'),
  ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:1',
  ANTIGRAVITY_CSRF_TOKEN: 'test-csrf',
  AGY_PRISM_SIDECAR_NO_AUTOSTART: '1',
  AGY_PRISM_NO_AUTO_RELAUNCH: '1'
});
test.after(() => {
  for (const key of Object.keys(process.env)) if (!(key in originalEnv)) delete process.env[key];
  Object.assign(process.env, originalEnv);
  rmSync(suiteDir, { recursive: true, force: true });
});

await build({
  entryPoints: Object.fromEntries(
    Object.entries({
      agyCli: 'src/core/agy-cli.ts',
      resolver: 'src/core/taxonomy-project-resolver.ts',
      analytics: 'src/core/sqlite-analytics.ts',
      sidebar: 'src/cdp-layer/sidebar-switcher.ts',
      sidecar: 'src/cdp-layer/sidecar.ts',
      server: 'src/mcp/server.ts',
      settingsView: 'src/app-ui/settings-view.ts',
      settings: 'src/shared/settings.ts',
      i18n: 'src/i18n/app-registry.ts'
    }).map(([name, path]) => [name, join(ROOT, path)])
  ),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  outdir: bundleDir,
  outExtension: { '.js': '.mjs' },
  plugins: [
    {
      name: 'sidecar-taxonomy-watch-exports',
      setup(builder) {
        builder.onLoad({ filter: /\/cdp-layer\/sidecar\.ts$/ }, (args) => ({
          loader: 'ts',
          contents:
            readFileSync(args.path, 'utf8') +
            '\nexport { watchTaxonomyChanges, pushTaxonomyUpdateToActiveSessions, activeSessions };'
        }));
      }
    }
  ]
});

const loadMod = (name) => import(pathToFileURL(join(bundleDir, `${name}.mjs`)).href);
const agyCli = await loadMod('agyCli');
const resolver = await loadMod('resolver');
const { SqliteAnalyticsService } = await loadMod('analytics');
const sidebar = await loadMod('sidebar');
const sidecar = await loadMod('sidecar');
const settingsView = await loadMod('settingsView');
const { mergeSettings } = await loadMod('settings');
const i18n = await loadMod('i18n');

const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uiText = (key, params, fallback) => i18n.tPlugin('zh-CN', key, params, fallback);

test('agy-cli 统一探测：覆盖 ~/.local/bin/agy、AGY_BIN、Node 同级目录、Windows .cmd 解包与缺失提示', async () => {
  // 1. POSIX ~/.local/bin/agy 命中
  const localBin = '/Users/dev/.local/bin/agy';
  const hitLocal = agyCli.resolveAgyCliInvocation({
    platform: 'darwin',
    homeDir: '/Users/dev',
    env: {},
    execPath: '/usr/bin/node',
    existsSyncImpl: (p) => p === localBin,
    execFileSyncImpl: (cmd, args) => {
      assert.equal(cmd, localBin);
      assert.deepEqual(args, ['--version']);
      return 'agy 2.1.0\n';
    }
  });
  assert.deepEqual(hitLocal, { command: localBin, prefixArgs: [], resolvedPath: localBin, version: 'agy 2.1.0' });

  // 2. AGY_BIN 优先级高于 ~/.local/bin/agy 与 /opt/homebrew/bin/agy
  const customBin = '/custom/bin/agy';
  const hitEnv = agyCli.resolveAgyCliInvocation({
    platform: 'darwin',
    homeDir: '/Users/dev',
    env: { AGY_BIN: customBin },
    execPath: '/usr/bin/node',
    existsSyncImpl: (p) => p === customBin || p === localBin || p === '/opt/homebrew/bin/agy',
    execFileSyncImpl: (cmd) => (cmd === customBin ? 'agy 2.2.0' : (() => { throw new Error('unexpected'); })())
  });
  assert.equal(hitEnv?.command, customBin);

  // 3. Node 同级目录（如 nvm / volta / fnm）命中
  const nvmNode = '/Users/dev/.nvm/versions/node/v22.14.0/bin/node';
  const nvmAgy = '/Users/dev/.nvm/versions/node/v22.14.0/bin/agy';
  const hitNodeSibling = agyCli.resolveAgyCliInvocation({
    platform: 'linux',
    homeDir: '/Users/dev',
    env: {},
    execPath: nvmNode,
    existsSyncImpl: (p) => p === nvmAgy,
    execFileSyncImpl: (cmd) => {
      assert.equal(cmd, nvmAgy);
      return 'agy 2.3.0';
    }
  });
  assert.equal(hitNodeSibling?.resolvedPath, nvmAgy);

  // 4. Windows .cmd shim 自动解包为 node + script，不直接 spawn .cmd
  const winCmd = 'C:\\Users\\dev\\.local\\bin\\agy.cmd';
  const hitWin = agyCli.resolveAgyCliInvocation({
    platform: 'win32',
    homeDir: 'C:\\Users\\dev',
    env: { LOCALAPPDATA: 'C:\\Users\\dev\\AppData\\Local' },
    execPath: 'C:\\Program Files\\nodejs\\node.exe',
    existsSyncImpl: (p) => p === winCmd || p.endsWith('cli.mjs'),
    readFileSyncImpl: () => '@ECHO off\n"%dp0%\\node_modules\\agy\\cli.mjs" %*\n',
    execFileSyncImpl: (cmd, args) => {
      if (cmd === 'where.exe') throw new Error('not in PATH');
      assert.equal(cmd, 'C:\\Program Files\\nodejs\\node.exe');
      assert.equal(args.at(-1), '--version');
      assert.ok(args[0].endsWith('cli.mjs'));
      return 'agy 2.4.0';
    }
  });
  assert.equal(hitWin?.command, 'C:\\Program Files\\nodejs\\node.exe');
  assert.equal(hitWin?.resolvedPath, winCmd);

  // 4b. Windows .cmd 解包边界：绝不把 node.exe 误判为 agy；支持 %dp0%\*.exe、正斜杠与无分隔符 %dp0%
  const nodeSameDirCmd = 'C:\\Program Files\\nodejs\\agy.cmd';
  const shimOnlyNodeExe = agyCli.resolveWindowsCmdShim(nodeSameDirCmd, {
    execPath: 'C:\\Program Files\\nodejs\\node.exe',
    existsSyncImpl: (p) => p === nodeSameDirCmd || p === 'C:\\Program Files\\nodejs\\node.exe',
    readFileSyncImpl: () => '@ECHO off\nIF EXIST "%~dp0\\node.exe" (\n  "%~dp0\\node.exe" "%~dp0\\node_modules\\agy\\bin\\agy" %*\n)\n'
  });
  assert.equal(shimOnlyNodeExe, null, 'shim 含 node.exe 且无 .js/.mjs/.cjs 后缀时绝不可误返回 node.exe');

  const shimWithRealExe = agyCli.resolveWindowsCmdShim(nodeSameDirCmd, {
    execPath: 'C:\\Program Files\\nodejs\\node.exe',
    existsSyncImpl: (p) =>
      p === nodeSameDirCmd ||
      p === 'C:\\Program Files\\nodejs\\node.exe' ||
      p === 'C:\\Program Files\\nodejs\\bin\\agy.exe',
    readFileSyncImpl: () => '@ECHO off\nIF EXIST "%~dp0\\node.exe" (\n  echo skip\n)\n"%dp0%\\bin\\agy.exe" %*\n'
  });
  assert.deepEqual(shimWithRealExe, { command: 'C:\\Program Files\\nodejs\\bin\\agy.exe', prefixArgs: [] });

  const shimForwardSlash = agyCli.resolveWindowsCmdShim(winCmd, {
    execPath: 'C:\\Program Files\\nodejs\\node.exe',
    existsSyncImpl: (p) => p === winCmd || p === 'C:\\Users\\dev\\.local\\bin\\node_modules\\agy\\cli.mjs',
    readFileSyncImpl: () => '@ECHO off\n"%~dp0/node_modules/agy/cli.mjs" %*\n'
  });
  assert.deepEqual(shimForwardSlash, {
    command: 'C:\\Program Files\\nodejs\\node.exe',
    prefixArgs: ['C:\\Users\\dev\\.local\\bin\\node_modules\\agy\\cli.mjs']
  });

  const shimNoSlashDp0 = agyCli.resolveWindowsCmdShim(winCmd, {
    execPath: 'C:\\Program Files\\nodejs\\node.exe',
    existsSyncImpl: (p) => p === winCmd || p === 'C:\\Users\\dev\\.local\\bin\\node_modules\\agy\\cli.mjs',
    readFileSyncImpl: () => '@ECHO off\nSET dp0=%~dp0\n"%dp0%node_modules\\agy\\cli.mjs" %*\n'
  });
  assert.deepEqual(shimNoSlashDp0, {
    command: 'C:\\Program Files\\nodejs\\node.exe',
    prefixArgs: ['C:\\Users\\dev\\.local\\bin\\node_modules\\agy\\cli.mjs']
  });

  // 5. 全部缺失返回 null 且错误文案包含明确安装/AGY_BIN 指引
  const missing = agyCli.probeAgyCliStatus({
    platform: 'darwin',
    homeDir: '/Users/dev',
    env: {},
    execPath: '/usr/bin/node',
    existsSyncImpl: () => false,
    execFileSyncImpl: () => { throw new Error('ENOENT'); }
  });
  assert.equal(missing.available, false);
  assert.match(agyCli.formatMissingAgyCliError('zh-CN'), /未找到本机 agy CLI 可执行文件[\s\S]*AGY_BIN/);
  assert.match(agyCli.formatMissingAgyCliError('en'), /AGY_BIN/);

  // 5b. 异步探测 probeAgyCliStatusAsync 支持 Windows %APPDATA%\npm\agy.cmd 解包，不直接 spawn .cmd
  const npmWinCmd = 'C:\\Users\\dev\\AppData\\Roaming\\npm\\agy.cmd';
  let asyncCalls = 0;
  const asyncHit = await agyCli.probeAgyCliStatusAsync({
    platform: 'win32',
    homeDir: 'C:\\Users\\dev',
    env: { APPDATA: 'C:\\Users\\dev\\AppData\\Roaming', LOCALAPPDATA: 'C:\\Users\\dev\\AppData\\Local' },
    execPath: 'C:\\Program Files\\nodejs\\node.exe',
    existsSyncImpl: (p) => p === npmWinCmd || p.endsWith('agy-cli.mjs'),
    readFileSyncImpl: () => '@ECHO off\n"%~dp0\\node_modules\\agy\\agy-cli.mjs" %*\n',
    execFileAsyncImpl: async (cmd, args) => {
      asyncCalls++;
      if (cmd === 'where.exe') throw new Error('not in PATH');
      assert.equal(cmd, 'C:\\Program Files\\nodejs\\node.exe');
      assert.equal(args.at(-1), '--version');
      assert.ok(args[0].endsWith('agy-cli.mjs'));
      return 'agy 2.5.0\n';
    }
  });
  assert.equal(asyncHit.available, true);
  assert.equal(asyncHit.path, npmWinCmd);
  assert.equal(asyncHit.version, 'agy 2.5.0');
  assert.ok(asyncCalls >= 1);

  // 5c. 异步探测单飞去重、缓存复用与并发 forceRefresh 防旧探测乱序覆写新缓存
  agyCli.clearAgyCliCache();
  try {
    const sharedBin = '/Users/dev/.local/bin/agy';
    const baseOpts = {
      platform: 'darwin',
      homeDir: '/Users/dev',
      env: { AGY_BIN: sharedBin },
      execPath: '/usr/bin/node',
      useCache: true,
      existsSyncImpl: (p) => p === sharedBin
    };

    // 单飞去重：同键并发发起两次，底层只探测一次；完成后再查直接命中缓存
    let singleFlightCalls = 0;
    let releaseFirst;
    const firstGate = new Promise((resolve) => { releaseFirst = resolve; });
    const p1 = agyCli.resolveAgyCliInvocationAsync({
      ...baseOpts,
      execFileAsyncImpl: async () => {
        singleFlightCalls++;
        await firstGate;
        return 'agy 2.7.0\n';
      }
    });
    const p2 = agyCli.resolveAgyCliInvocationAsync({
      ...baseOpts,
      execFileAsyncImpl: async () => {
        singleFlightCalls++;
        return 'agy 2.7.0\n';
      }
    });
    releaseFirst();
    const [r1, r2] = await Promise.all([p1, p2]);
    assert.equal(singleFlightCalls, 1, '同键并发异步探测应单飞去重');
    assert.equal(r1?.version, 'agy 2.7.0');
    assert.deepEqual(r2, r1);

    let cachedProbeCalls = 0;
    const rCached = await agyCli.resolveAgyCliInvocationAsync({
      ...baseOpts,
      execFileAsyncImpl: async () => {
        cachedProbeCalls++;
        return 'agy 2.7.1\n';
      }
    });
    assert.equal(cachedProbeCalls, 0, 'TTL 内应直接命中模块级缓存');
    assert.equal(rCached?.version, 'agy 2.7.0');

    // 乱序竞态：旧探测 A（先发后完，失败返回 null）不得覆写后发先完的 forceRefresh 探测 B（返回可用）
    agyCli.clearAgyCliCache();
    let rejectStaleA;
    const staleAGate = new Promise((_, reject) => { rejectStaleA = reject; });
    let probeACalls = 0;
    const staleA = agyCli.resolveAgyCliInvocationAsync({
      ...baseOpts,
      execFileAsyncImpl: async () => {
        probeACalls++;
        await staleAGate;
        return '';
      }
    });
    const freshB = await agyCli.resolveAgyCliInvocationAsync({
      ...baseOpts,
      forceRefresh: true,
      execFileAsyncImpl: async () => 'agy 2.8.0\n'
    });
    assert.equal(freshB?.version, 'agy 2.8.0');

    // 放行旧探测 A 使其失败返回 null
    rejectStaleA(new Error('ENOENT'));
    const staleAResult = await staleA;
    assert.equal(staleAResult, null);
    assert.ok(probeACalls >= 1);

    // 后续普通读取必须依然命中 B 的可用缓存，绝不能被旧探测 A 覆写为 60s 负缓存
    let afterRaceCalls = 0;
    const afterRace = await agyCli.resolveAgyCliInvocationAsync({
      ...baseOpts,
      execFileAsyncImpl: async () => {
        afterRaceCalls++;
        return 'agy 9.9.9\n';
      }
    });
    assert.equal(afterRaceCalls, 0, '旧探测返回不得污染新缓存');
    assert.equal(afterRace?.version, 'agy 2.8.0');

    // 5d. 默认异步子进程探测在子进程输出大量 stderr（>128KB，超过 OS 管道缓冲区）时不得死锁或超时
    if (process.platform !== 'win32') {
      const noisyBin = join(suiteDir, 'noisy-stderr-agy');
      writeFileSync(
        noisyBin,
        `#!${process.execPath}\nprocess.stderr.write('W'.repeat(160 * 1024));\nprocess.stdout.write('agy 3.0.0-stderr-ok\\n');\n`,
        { mode: 0o755 }
      );
      agyCli.clearAgyCliCache();
      const noisyHit = await agyCli.resolveAgyCliInvocationAsync({
        env: { AGY_BIN: noisyBin, PATH: '' },
        homeDir: testHome,
        timeoutMs: 5000,
        forceRefresh: true
      });
      assert.equal(noisyHit?.resolvedPath, noisyBin);
      assert.equal(noisyHit?.version, 'agy 3.0.0-stderr-ok');
    }

    // 5e. 多 cacheKey 并发独立互不覆盖单飞/缓存，且内部同步抛错不触发分叉 UnhandledPromiseRejection
    agyCli.clearAgyCliCache();
    let releaseKeyA;
    const gateKeyA = new Promise((resolve) => { releaseKeyA = resolve; });
    const binA = '/Users/dev/bin-a/agy';
    const binB = '/Users/dev/bin-b/agy';
    const pKeyA = agyCli.resolveAgyCliInvocationAsync({
      platform: 'darwin',
      homeDir: '/Users/dev',
      env: { AGY_BIN: binA },
      execPath: '/usr/bin/node',
      useCache: true,
      existsSyncImpl: (p) => p === binA,
      execFileAsyncImpl: async () => { await gateKeyA; return 'agy-a 1.0.0'; }
    });
    const resKeyB = await agyCli.resolveAgyCliInvocationAsync({
      platform: 'darwin',
      homeDir: '/Users/dev',
      env: { AGY_BIN: binB },
      execPath: '/usr/bin/node',
      useCache: true,
      existsSyncImpl: (p) => p === binB,
      execFileAsyncImpl: async () => 'agy-b 2.0.0'
    });
    assert.equal(resKeyB?.version, 'agy-b 2.0.0');
    releaseKeyA();
    const resKeyA = await pKeyA;
    assert.equal(resKeyA?.version, 'agy-a 1.0.0');
    let hitCacheACalls = 0;
    const cachedKeyA = await agyCli.resolveAgyCliInvocationAsync({
      platform: 'darwin',
      homeDir: '/Users/dev',
      env: { AGY_BIN: binA },
      execPath: '/usr/bin/node',
      useCache: true,
      existsSyncImpl: (p) => p === binA,
      execFileAsyncImpl: async () => { hitCacheACalls++; return 'unexpected'; }
    });
    assert.equal(hitCacheACalls, 0, 'keyB 完成不得阻塞或丢弃并发 keyA 的缓存写回');
    assert.equal(cachedKeyA?.version, 'agy-a 1.0.0');

    let unhandledCount = 0;
    const onUnhandled = () => { unhandledCount++; };
    process.on('unhandledRejection', onUnhandled);
    try {
      await assert.rejects(
        () =>
          agyCli.resolveAgyCliInvocationAsync({
            platform: 'darwin',
            homeDir: '/Users/dev',
            env: { AGY_BIN: '/boom/agy' },
            execPath: '/usr/bin/node',
            useCache: true,
            existsSyncImpl: () => { throw new Error('fs boom'); }
          }),
        /fs boom/
      );
      await new Promise((r) => setTimeout(r, 10));
      assert.equal(unhandledCount, 0, '内部抛错不得通过分叉 finally 产生 UnhandledPromiseRejection');
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  } finally {
    agyCli.clearAgyCliCache();
  }

  // 6. doctor.mjs 在 ~/.local/bin/agy 实际存在时优先探测成功
  const doctorDir = mkdtempSync(join(suiteDir, 'doctor-'));
  mkdirSync(join(doctorDir, 'dist'));
  writeFileSync(join(doctorDir, 'dist', 'mcp-server.mjs'), '');
  writeFileSync(join(doctorDir, 'dist', 'app.html'), '');
  const doctorCalls = [];
  const docReport = await runDoctor({
    platform: 'darwin',
    homeDir: '/Users/tester',
    env: {},
    quiet: true,
    rootDir: doctorDir,
    pluginsDir: join(doctorDir, 'plugins'),
    lsEndpoints: [],
    existsSync: (p) => p === '/Users/tester/.local/bin/agy',
    execFileSync: (bin) => {
      doctorCalls.push(bin);
      if (bin === '/Users/tester/.local/bin/agy') return 'agy 2.1.0';
      throw new Error('absent');
    }
  });
  assert.equal(docReport.agyCliOk, true);
  assert.deepEqual(doctorCalls, ['/Users/tester/.local/bin/agy']);

  // 6b. Windows 下 doctor.mjs 遇到 AGY_BIN 指向 .cmd 时必须解包为 node + script 执行，绝不裸跑 .cmd（防 Node 22 EINVAL）
  const winDoctorCmd = 'C:\\Users\\tester\\AppData\\Roaming\\npm\\agy.cmd';
  const winDoctorCalls = [];
  const winDocReport = await runDoctor({
    platform: 'win32',
    homeDir: 'C:\\Users\\tester',
    env: { AGY_BIN: winDoctorCmd },
    execPath: 'C:\\Program Files\\nodejs\\node.exe',
    quiet: true,
    rootDir: doctorDir,
    pluginsDir: join(doctorDir, 'plugins'),
    lsEndpoints: [],
    existsSync: (p) => p === winDoctorCmd || p.endsWith('cli.mjs'),
    readFileSync: () => '@ECHO off\n"%dp0%\\node_modules\\agy\\cli.mjs" %*\n',
    execFileSync: (bin, args) => {
      winDoctorCalls.push({ bin, args });
      assert.notEqual(bin, winDoctorCmd, '不得直接 spawn .cmd');
      if (bin === 'C:\\Program Files\\nodejs\\node.exe' && args[0]?.endsWith('cli.mjs')) return 'agy 2.6.0';
      throw new Error('absent');
    }
  });
  assert.equal(winDocReport.agyCliOk, true);
  assert.equal(winDoctorCalls.length, 1);
  assert.equal(winDoctorCalls[0].bin, 'C:\\Program Files\\nodejs\\node.exe');

  // 7. 源码静态检查：三大核心服务均复用 agy-cli.ts，无重复 findAgyBinary 实现
  for (const rel of ['src/core/auto-title-service.ts', 'src/core/mascot-assistant.ts', 'src/core/thought-summary.ts']) {
    const src = readFileSync(join(ROOT, rel), 'utf8');
    assert.ok(src.includes("./agy-cli.js"), `${rel} 应复用 agy-cli.ts`);
    assert.equal(src.includes('function findAgyBinary'), false, `${rel} 不应保留重复 findAgyBinary`);
  }
});

test('路径↔UUID 双向归一化：MCP app_session_taxonomy 自动转 UUID、兼容历史路径键分区与侧栏合并拖拽', async (t) => {
  const caseDir = mkdtempSync(join(suiteDir, 'proj-norm-'));
  const dataDir = join(caseDir, 'data');
  const appData = join(caseDir, 'app-data');
  // 使用真实存在且非临时目录的目录做 listRecentWorkspaces 检验（只读，不写入任何文件，且路径不能含 agy-prism- 临时前缀）。
  const realWsDir = dirname(process.execPath);
  const sharedWsDir = dirname(realWsDir);
  mkdirSync(dataDir, { recursive: true });
  mkdirSync(appData, { recursive: true });

  const uuidSingle = 'c0f80911-7432-4f95-b49c-5b7ecd9e9e6d';
  const uuidSharedA = '11111111-2222-4333-8444-555555555551';
  const uuidSharedB = '11111111-2222-4333-8444-555555555552';
  const uuidOther = '99999999-8888-4777-8666-555555555555';

  const dbPath = join(appData, 'conversation_summaries.db');
  const db = new DatabaseSync(dbPath);
  try {
    db.exec(`CREATE TABLE conversation_summaries (conversation_id TEXT PRIMARY KEY, title TEXT, last_modified_time TEXT,
      step_count INTEGER, parent_conversation_id TEXT, project_id TEXT, workspace_uris TEXT);
      CREATE TABLE conversations_fts (conversation_id TEXT, project TEXT, workspace TEXT);`);
    const ins = db.prepare('INSERT INTO conversation_summaries VALUES (?, ?, ?, ?, ?, ?, ?)');
    const fts = db.prepare('INSERT INTO conversations_fts VALUES (?, ?, ?)');
    const now = Date.now();
    ins.run('conv-home-1', '首装排查', new Date(now - 1000).toISOString(), 3, '', uuidSingle, JSON.stringify([pathToFileURL(realWsDir).href]));
    fts.run('conv-home-1', 'home-repo', '');
    ins.run('conv-shared-a', '共享A', new Date(now - 2000).toISOString(), 2, '', uuidSharedA, JSON.stringify([pathToFileURL(sharedWsDir).href]));
    fts.run('conv-shared-a', 'shared-a', '');
    ins.run('conv-shared-b', '共享B', new Date(now - 3000).toISOString(), 2, '', uuidSharedB, JSON.stringify([pathToFileURL(sharedWsDir).href]));
    fts.run('conv-shared-b', 'shared-b', '');
    ins.run('conv-other', '其他项目', new Date(now - 4000).toISOString(), 2, '', uuidOther, JSON.stringify([]));
    fts.run('conv-other', 'other-proj', '');
  } finally {
    db.close();
  }

  // 1. listRecentWorkspaces 对唯一 UUID 路径携带 projectId，多项目共享目录标记 sharedProjects 且不臆测
  const analytics = new SqliteAnalyticsService(appData);
  const recent = analytics.listRecentWorkspaces(10);
  const singleWs = recent.find((w) => w.path === realWsDir);
  const sharedWs = recent.find((w) => w.path === sharedWsDir);
  assert.ok(singleWs, '单项目工作区应出现在 recentWorkspaces 中');
  assert.ok(sharedWs, '共享多项目工作区应出现在 recentWorkspaces 中');
  assert.equal(singleWs?.projectId, uuidSingle);
  assert.equal(singleWs?.sharedProjects, undefined);
  assert.equal(sharedWs?.projectId, undefined);
  assert.equal(sharedWs?.sharedProjects, true);

  // 跨平台路径键归一化：Windows 折叠 .. 与重复分隔符、UNC 严格幂等、POSIX 下正确处理 Windows file:// 与远程主机名
  assert.equal(resolver.normalizeWorkspacePathKey('C:\\Users\\Dev\\work\\..\\repo\\\\'), 'c:/users/dev/repo');
  assert.equal(resolver.normalizeWorkspacePathKey('C:\\\\\\\\'), 'c:/');
  assert.equal(resolver.normalizeWorkspacePathKey('file:///C:/Users/Alice/My%20Repo'), 'c:/users/alice/my repo');
  assert.equal(resolver.normalizeWorkspacePathKey('file:///c%3A/Users/Alice/My%20Repo/'), 'c:/users/alice/my repo');
  const uncNorm = resolver.normalizeWorkspacePathKey('\\\\Server\\Share\\Repo\\sub\\..\\');
  assert.equal(uncNorm, 'unc://server/share/repo');
  assert.equal(resolver.normalizeWorkspacePathKey(uncNorm), 'unc://server/share/repo', 'UNC 路径归一化必须严格幂等');
  assert.equal(resolver.normalizeWorkspacePathKey('\\\\?\\UNC\\Server\\Share\\Repo'), 'unc://server/share/repo', 'Windows 扩展 UNC 前缀应正确剥离');
  assert.equal(resolver.normalizeWorkspacePathKey('\\\\?\\C:\\Users\\Dev\\Repo'), 'c:/users/dev/repo', 'Windows 扩展盘符前缀应正确剥离');
  assert.equal(resolver.normalizeWorkspacePathKey('file://Server/Share/My%20Repo'), 'unc://server/share/my repo', 'file:// UNC 不得丢弃主机名');
  assert.equal(resolver.normalizeWorkspacePathKey('file://server'), '', '无 share 的远程 file:// URI 不得伪装为本地 POSIX 路径');
  assert.equal(resolver.normalizeWorkspacePathKey('file://Server/Share/..'), '', 'UNC 越过 share 根的 .. 应拒绝');
  assert.equal(resolver.normalizeWorkspacePathKey('//Users/Alice/App'), '/Users/Alice/App', 'POSIX 双斜杠不得误判为 UNC 小写化');
  assert.equal(resolver.normalizeWorkspacePathKey('file://localhost//Users/Alice/App'), '/Users/Alice/App', '本地 file:// 双斜杠不得误判 UNC');
  assert.equal(resolver.normalizeWorkspacePathKey('file:///work/C#App'), '', '含未编码 # 的 file:// URI 应拒绝防截断碰撞');
  assert.equal(resolver.normalizeWorkspacePathKey('/home/dev//work/./a/../App/'), '/home/dev/work/App');
  assert.equal(resolver.normalizeWorkspacePathKey('///'), '/');
  assert.equal(resolver.normalizeWorkspacePathKey('team\\web'), '');

  // 2. 启动真实 MCP Server 验证 app_session_taxonomy 路径归一化与历史路径分区兼容
  const bootstrap = join(dataDir, 'mock-ls.mjs');
  writeFileSync(
    bootstrap,
    `globalThis.fetch = async (url) => {
      if (String(url).endsWith('/ListConversations')) return Response.json({ conversations: [] });
      if (String(url).endsWith('/UpdateConversation')) return Response.json({ conversation: { id: 'conv-home-1' } });
      return Response.json({});
    };`
  );
  const child = spawn(process.execPath, ['--import', bootstrap, join(bundleDir, 'server.mjs'), `--data-dir=${dataDir}`], {
    env: { ...process.env, PLUGIN_DATA: dataDir, ANTIGRAVITY_APP_DATA_DIR: appData },
    stdio: ['pipe', 'pipe', 'pipe']
  });
  const pending = new Map();
  const lines = createInterface({ input: child.stdout });
  lines.on('line', (line) => {
    const msg = JSON.parse(line);
    const req = pending.get(msg.id);
    if (!req) return;
    pending.delete(msg.id);
    clearTimeout(req.timer);
    if (msg.error) req.reject(new Error(JSON.stringify(msg.error)));
    else req.resolve(msg.result);
  });
  let seq = 0;
  const rpc = (method, params = {}) =>
    new Promise((resolvePromise, rejectPromise) => {
      const id = ++seq;
      const timer = setTimeout(() => { pending.delete(id); rejectPromise(new Error(`timeout ${method}`)); }, 10_000);
      pending.set(id, { resolve: resolvePromise, reject: rejectPromise, timer });
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  t.after(async () => {
    lines.close();
    if (child.exitCode === null) { const ex = once(child, 'exit'); child.kill('SIGTERM'); await ex; }
  });
  await rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1' } });

  // 2a. 传入目录路径（含尾部斜杠和 file:// URI）建分区 -> 自动归一化为官方 UUID
  const c1 = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'create_folder', projectKey: `${realWsDir}/`, name: '首装路径分区' }
  });
  assert.equal(c1.isError, false, JSON.stringify(c1));
  assert.equal(c1.structuredContent.folder.projectKey, uuidSingle);
  assert.equal(c1.structuredContent.projectLabels[uuidSingle], 'home-repo');
  assert.equal(c1.structuredContent.projectAliases[realWsDir], uuidSingle);

  const c2 = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'create_folder', projectKey: pathToFileURL(realWsDir).href, name: 'URI路径分区' }
  });
  assert.equal(c2.structuredContent.folder.projectKey, uuidSingle);

  // 2b. 写入历史遗留的路径键脏数据（模拟修复前已创建的 session-taxonomy.json）
  const legacyStore = JSON.parse(readFileSync(join(dataDir, 'session-taxonomy.json'), 'utf8'));
  legacyStore.folders.push({
    id: 'legacy-path-folder',
    name: '历史路径分区',
    projectKey: realWsDir,
    parentId: null,
    sortOrder: 9,
    createdAtMs: 1,
    updatedAtMs: 1
  });
  writeFileSync(join(dataDir, 'session-taxonomy.json'), JSON.stringify(legacyStore, null, 2));

  // 用真实会话的 UUID 将其分配到历史路径分区 -> 同项目放行
  const assignOk = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'assign', conversationId: 'conv-home-1', folderId: 'legacy-path-folder', projectKey: uuidSingle }
  });
  assert.equal(assignOk.isError, false, JSON.stringify(assignOk));
  assert.equal(assignOk.structuredContent.store.sessions['conv-home-1'].folderId, 'legacy-path-folder');

  // 跨项目会话分配到历史路径分区 -> 严格拦截
  const assignCross = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'assign', conversationId: 'conv-other', folderId: 'legacy-path-folder', projectKey: uuidOther }
  });
  assert.equal(assignCross.isError, true);

  // 2c. 在历史路径分区下以官方 UUID 创建子分区（模拟侧栏右键「新建子分区」）-> 同项目对齐放行，跨项目严格拦截
  const subOk = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'create_folder', name: '历史分区的子分区', parentId: 'legacy-path-folder', projectKey: uuidSingle }
  });
  assert.equal(subOk.isError, false, JSON.stringify(subOk));
  assert.equal(subOk.structuredContent.folder.parentId, 'legacy-path-folder');
  assert.equal(subOk.structuredContent.folder.projectKey, realWsDir);

  const subCross = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'create_folder', name: '跨项目非法子分区', parentId: 'legacy-path-folder', projectKey: uuidOther }
  });
  assert.equal(subCross.isError, true);

  // 2d. 同项目历史路径分区与新建 UUID 分区共存时，允许互换排序且不改写旧目录原键；跨项目排序即使伪造参数也严格拦截
  const c1Id = c1.structuredContent.folder.id;
  const c2Id = c2.structuredContent.folder.id;
  const reorderMixed = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'reorder_folders', projectKey: uuidSingle, parentId: null, orderedFolderIds: ['legacy-path-folder', c2Id, c1Id] }
  });
  assert.equal(reorderMixed.isError, false, JSON.stringify(reorderMixed));
  const afterMixedFolders = reorderMixed.structuredContent.store.folders;
  assert.equal(afterMixedFolders.find((f) => f.id === 'legacy-path-folder').sortOrder, 0);
  assert.equal(afterMixedFolders.find((f) => f.id === 'legacy-path-folder').projectKey, realWsDir, '排序不得改写旧目录原键');
  assert.equal(afterMixedFolders.find((f) => f.id === c2Id).sortOrder, 1);
  assert.equal(afterMixedFolders.find((f) => f.id === c1Id).sortOrder, 2);

  const otherFolderRes = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'create_folder', projectKey: uuidOther, name: '他项目分区' }
  });
  const otherFolderId = otherFolderRes.structuredContent.folder.id;
  const reorderCrossSpoof = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: {
      action: 'reorder_folders',
      projectKey: uuidSingle,
      parentId: null,
      orderedFolderIds: ['legacy-path-folder', otherFolderId],
      equivalentProjectKeys: [uuidSingle, uuidOther]
    }
  });
  assert.equal(reorderCrossSpoof.isError, true, '外部参数绝不能注入 equivalentProjectKeys 绕过跨项目排序校验');

  // 2e. 必须修回归：共享目录历史分区不得被任一单项目 UUID 写入；assign 缺省或伪造 projectKey 必须按服务端摘要拦截跨项目挂目录；
  // 非 UUID 路径变体对历史分区合法对齐；混合旧路径+UUID 下新建分区排末尾且支持同项目 move_folder 同步子树
  const currentDiskStore = JSON.parse(readFileSync(join(dataDir, 'session-taxonomy.json'), 'utf8'));
  currentDiskStore.folders.push({
    id: 'shared-legacy-folder',
    name: '共享目录历史分区',
    projectKey: sharedWsDir,
    parentId: null,
    sortOrder: 0,
    createdAtMs: 1,
    updatedAtMs: 1
  });
  writeFileSync(join(dataDir, 'session-taxonomy.json'), JSON.stringify(currentDiskStore, null, 2));

  const sharedAssignBlocked = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'assign', conversationId: 'conv-shared-a', folderId: 'shared-legacy-folder', projectKey: uuidSharedA }
  });
  assert.equal(sharedAssignBlocked.isError, true, '多项目共享目录历史分区不得被单项目 UUID 静默写入');

  const sharedSubBlocked = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'create_folder', name: '非法共享子分区', parentId: 'shared-legacy-folder', projectKey: uuidSharedB }
  });
  assert.equal(sharedSubBlocked.isError, true, '多项目共享目录历史分区不得被单项目 UUID 建子目录');

  const assignOmitCrossBlocked = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'assign', conversationId: 'conv-home-1', folderId: otherFolderId }
  });
  assert.equal(assignOmitCrossBlocked.isError, true, 'assign 省略 projectKey 时必须由服务端摘要拦截跨项目挂目录');

  const assignSpoofCrossBlocked = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'assign', conversationId: 'conv-home-1', folderId: otherFolderId, projectKey: uuidOther }
  });
  assert.equal(assignSpoofCrossBlocked.isError, true, 'assign 伪造目标目录 projectKey 仍必须被服务端真实归属拦截');

  const subVariantOk = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'create_folder', name: '变体路径子分区', parentId: 'legacy-path-folder', projectKey: `${realWsDir}/` }
  });
  assert.equal(subVariantOk.isError, false, '非 UUID 路径变体对同项目历史分区建子目录应自动对齐成功');

  const prependedUuidFolder = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'create_folder', name: '首位新分区', projectKey: uuidSingle }
  });
  assert.equal(prependedUuidFolder.isError, false);
  assert.equal(prependedUuidFolder.structuredContent.folder.sortOrder, 0, '新建顶级分区默认排在同级第一位置（sortOrder=0）');
  const topOrdersAfterPrepend = prependedUuidFolder.structuredContent.store.folders
    .filter((f) => (f.parentId ?? null) === null && (f.projectKey === uuidSingle || f.id === 'legacy-path-folder'))
    .map((f) => f.sortOrder)
    .sort((a, b) => a - b);
  assert.equal(new Set(topOrdersAfterPrepend).size, topOrdersAfterPrepend.length, '混合历史与 UUID 分区共存时顺延后的同级 sortOrder 必须严格唯一不撞车');

  const moveMixedOk = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'move_folder', folderId: 'legacy-path-folder', parentId: c1Id }
  });
  assert.equal(moveMixedOk.isError, false, '同项目历史路径分区应支持移入 UUID 父分区并同步子树 projectKey');
  assert.equal(moveMixedOk.structuredContent.folder.projectKey, uuidSingle);
  assert.equal(
    moveMixedOk.structuredContent.store.folders.find((f) => f.id === subOk.structuredContent.folder.id)?.projectKey,
    uuidSingle,
    '迁移历史父分区时后代子树 projectKey 必须同步迁移保持父子同键'
  );
  const moveCrossBlocked = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'move_folder', folderId: 'legacy-path-folder', parentId: otherFolderId }
  });
  assert.equal(moveCrossBlocked.isError, true, '跨项目 move_folder 必须严格拦截');

  // 回归：move_folder 伪造外部 args.projectKey=other 绝不能跨项目劫持目录与子树
  const moveCrossSpoofBlocked = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'move_folder', folderId: 'legacy-path-folder', parentId: otherFolderId, projectKey: uuidOther }
  });
  assert.equal(moveCrossSpoofBlocked.isError, true, 'move_folder 伪造目标 projectKey 必须严格拦截跨项目劫持');

  // 回归：共享目录历史分区传入目录原键作为 projectKey 也绝不能绕过真实 UUID 校验写入
  const sharedExactBypassBlocked = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'assign', conversationId: 'conv-shared-a', folderId: 'shared-legacy-folder', projectKey: sharedWsDir }
  });
  assert.equal(sharedExactBypassBlocked.isError, true, 'assign 传入非 UUID 目录原键不得跳过真实 UUID 归属校验');

  // 回归：迁移历史路径子树到官方 UUID 父目录时，绑定的 autoRules 必须同步迁移 projectKey 不被重读丢弃
  const migrateRuleStore = JSON.parse(readFileSync(join(dataDir, 'session-taxonomy.json'), 'utf8'));
  migrateRuleStore.folders.push({
    id: 'legacy-rule-folder',
    name: '带规则历史分区',
    projectKey: realWsDir,
    parentId: null,
    sortOrder: 8,
    createdAtMs: 1,
    updatedAtMs: 1
  });
  migrateRuleStore.autoRules.push({
    id: 'rule-legacy-migrate',
    name: '历史规则',
    enabled: true,
    projectKey: realWsDir,
    matchType: 'keyword',
    pattern: '首装',
    targetFolderId: 'legacy-rule-folder',
    addTags: []
  });
  writeFileSync(join(dataDir, 'session-taxonomy.json'), JSON.stringify(migrateRuleStore, null, 2));
  const moveWithRule = await rpc('tools/call', {
    name: 'app_session_taxonomy',
    arguments: { action: 'move_folder', folderId: 'legacy-rule-folder', parentId: c1Id }
  });
  assert.equal(moveWithRule.isError, false);
  const migratedRule = moveWithRule.structuredContent.store.autoRules.find((r) => r.id === 'rule-legacy-migrate');
  assert.equal(migratedRule?.projectKey, uuidSingle, '迁移子树时绑定规则的 projectKey 必须同步迁移');

  // 回归：历史旧名分区应归并到唯一官方 UUID 写入 projectAliases，不污染 projectLabels
  const nameStore = {
    version: 1,
    updatedAtMs: 1,
    folders: [{ id: 'legacy-name-folder', name: '旧名分区', projectKey: 'home-repo', parentId: null, sortOrder: 0, createdAtMs: 1, updatedAtMs: 1 }],
    tags: [],
    autoRules: [],
    sessions: {},
    orderMap: {}
  };
  const nameIdx = resolver.collectProjectIdentityIndex(analytics.readSummariesMap(), [], nameStore);
  assert.equal(nameIdx.projectAliases['home-repo'], uuidSingle);
  assert.equal(Object.hasOwn(nameIdx.projectLabels, 'home-repo'), false);

  // 3. 侧栏分组与拖拽解析：历史路径分区与真实 UUID 会话归并为同一分组，零幽灵分组，且支持拖入
  const index = resolver.collectProjectIdentityIndex(analytics.readSummariesMap(), [], assignOk.structuredContent.store);
  assert.equal(Object.hasOwn(index.projectLabels, realWsDir), false, '可归并的历史路径键不应污染 projectLabels 成为独立项目');
  const groups = sidebar.buildSidebarProjectGroups(
    assignOk.structuredContent.store.folders,
    [{ conversationId: 'conv-home-1', title: '首装排查', projectId: uuidSingle, projectKey: uuidSingle, workspace: 'home-repo', lastModifiedMs: Date.now() }],
    { taxonomy: assignOk.structuredContent.store, activeProject: uuidSingle, projectLabels: index.projectLabels, projectAliases: index.projectAliases }
  );
  assert.equal(groups.length, 1, '历史路径分区应与真实 UUID 会话合并为单一项目，不产生 0 会话幽灵分组');
  assert.equal(groups[0].projectKey, uuidSingle);
  assert.equal(groups[0].label, 'home-repo');
  assert.equal(groups[0].tree.roots.length, 3);
  assert.equal(groups[0].tree.roots.find((f) => f.id === 'legacy-path-folder')?.sessions.length, 1);

  // 拖拽同项目 UUID 会话到历史路径键目录 -> 放行；跨项目 UUID 会话 -> 拒绝
  const dragOk = sidebar.resolveDragDropAction(
    { kind: 'sessions', conversationIds: ['conv-home-1'], projectKey: uuidSingle, projectKeys: [uuidSingle] },
    { kind: 'folder', folderId: 'legacy-path-folder', projectKey: realWsDir },
    { projectLabels: index.projectLabels, projectAliases: index.projectAliases }
  );
  assert.equal(dragOk?.type, 'move_sessions');
  const dragCross = sidebar.resolveDragDropAction(
    { kind: 'sessions', conversationIds: ['conv-other'], projectKey: uuidOther, projectKeys: [uuidOther] },
    { kind: 'folder', folderId: 'legacy-path-folder', projectKey: realWsDir },
    { projectLabels: index.projectLabels, projectAliases: index.projectAliases }
  );
  assert.equal(dragCross, null);
});

test('Sidecar 实时推送 session-taxonomy.json：原子替换监听、防抖去重与多窗口 taxonomy_updated 广播', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let callback;
  let closed = 0;
  let hits = 0;
  const originalWatch = fs.watch;
  fs.watch = (_path, fn) => {
    callback = fn;
    return { close() { closed++; }, on() { return this; } };
  };
  syncBuiltinESMExports();
  t.after(() => { fs.watch = originalWatch; syncBuiltinESMExports(); sidecar.activeSessions.clear(); });

  const stop = sidecar.watchTaxonomyChanges(() => { hits++; });
  callback('rename', 'settings.json');
  callback('rename', 'session-taxonomy.json.tmp.123');
  t.mock.timers.tick(50);
  assert.equal(hits, 0, '非 session-taxonomy.json 或 .tmp 临时文件不应触发刷新');

  callback('rename', 'session-taxonomy.json');
  callback('change', 'session-taxonomy.json');
  t.mock.timers.tick(39);
  assert.equal(hits, 0);
  t.mock.timers.tick(1);
  assert.equal(hits, 1);
  stop();
  assert.equal(closed, 1);

  // 无活跃窗口时不提前推进指纹；窗口上线后 force=false 仍可正常推送
  const dataDir = process.env.PLUGIN_DATA;
  mkdirSync(dataDir, { recursive: true });
  const taxPath = join(dataDir, 'session-taxonomy.json');
  writeFileSync(
    taxPath,
    JSON.stringify({
      version: 1,
      updatedAtMs: 123456,
      folders: [{ id: 'f1', name: '实时分区', projectKey: 'c0f80911-7432-4f95-b49c-5b7ecd9e9e6d', parentId: null, sortOrder: 0, createdAtMs: 1, updatedAtMs: 1 }],
      tags: [],
      autoRules: [],
      sessions: {},
      orderMap: {}
    })
  );
  sidecar.activeSessions.clear();
  assert.equal(sidecar.pushTaxonomyUpdateToActiveSessions(false), false);

  const sent = [];
  sidecar.activeSessions.set('win-1', {
    docGen: 'doc-live-1',
    mainContextId: 7,
    send: (method, params) => { sent.push({ method, params }); return sent.length; }
  });
  assert.equal(sidecar.pushTaxonomyUpdateToActiveSessions(false), true, '无窗口时未推进指纹，窗口就绪后应推送');
  assert.equal(sent.length, 1);
  const payload = JSON.parse(sent[0].params.expression.match(/\?\.\((.*)\)$/)[1]);
  assert.equal(payload.type, 'taxonomy_updated');
  assert.equal(payload.docGen, 'doc-live-1');
  assert.equal(payload.taxonomy.folders[0].name, '实时分区');
  assert.equal(typeof payload.projectLabels, 'object');
  assert.equal(typeof payload.projectAliases, 'object');

  // 文件指纹未变化时不重复推送
  assert.equal(sidecar.pushTaxonomyUpdateToActiveSessions(false), false);
  assert.equal(sent.length, 1);

  // 多窗口场景：首个窗口发送抛错时不得中断对健康窗口的广播，且全部不可写（返回 -1）时不提前锁死指纹
  writeFileSync(
    taxPath,
    JSON.stringify({
      version: 1,
      updatedAtMs: 999999,
      folders: [{ id: 'f2', name: '容错分区', projectKey: 'c0f80911-7432-4f95-b49c-5b7ecd9e9e6d', parentId: null, sortOrder: 0, createdAtMs: 1, updatedAtMs: 2 }],
      tags: [],
      autoRules: [],
      sessions: {},
      orderMap: {}
    })
  );
  sidecar.activeSessions.clear();
  sidecar.activeSessions.set('win-unwritable', {
    docGen: 'doc-closed',
    mainContextId: 1,
    send: () => -1
  });
  assert.equal(sidecar.pushTaxonomyUpdateToActiveSessions(false), false, '全窗口不可写时不得假推进指纹');

  const okReceived = [];
  sidecar.activeSessions.clear();
  sidecar.activeSessions.set('win-broken', {
    docGen: 'doc-broken',
    mainContextId: 2,
    send: () => { throw new Error('ws half-closed'); }
  });
  sidecar.activeSessions.set('win-healthy', {
    docGen: 'doc-healthy',
    mainContextId: 3,
    send: (method, params) => { okReceived.push({ method, params }); return 1; }
  });
  assert.equal(sidecar.pushTaxonomyUpdateToActiveSessions(false), true, '首个窗口抛错后健康窗口仍应收到广播');
  assert.equal(okReceived.length, 1);
  const healthyPayload = JSON.parse(okReceived[0].params.expression.match(/\?\.\((.*)\)$/)[1]);
  assert.equal(healthyPayload.docGen, 'doc-healthy');
  assert.equal(healthyPayload.taxonomy.folders[0].name, '容错分区');
});

test('设置页首装体验：缺失 agy CLI 告警、桌面增强未开依赖提示、首页真实状态与分区下拉优先使用项目 UUID', () => {
  const uuid = 'c0f80911-7432-4f95-b49c-5b7ecd9e9e6d';
  const baseOverview = {
    mode: 'dashboard',
    pluginVersion: '0.4.1',
    dataDir: '/data',
    activeSession: null,
    settings: mergeSettings({}),
    quota: { fetchedAtMs: 1, source: 'unknown', state: 'unknown', groups: [], models: [], account: null, nextResetAtMs: null },
    recentWorkspaces: [{ name: 'home-repo', path: '/Users/dev/work/home-repo', projectId: uuid }],
    agyCliStatus: { available: false, checkedAtMs: 1 },
    hookAudits: [],
    complianceChecks: []
  };

  // 1. 首页：layer2Cdp 关闭时桌面增强卡片标灰「未开启」且工作区计数为 0/9；自动命名提示缺少 agy CLI
  const homeHtml = settingsView.renderSettingsView({
    data: baseOverview,
    sectionFilter: 'home',
    titlePromptDraft: null,
    esc,
    fmtTime: String,
    uiText
  });
  assert.match(homeHtml, /桌面 0\/17 · 工作区 0\/11/);
  assert.match(homeHtml, /class="ps-badge is-muted">未开启<\/span>/);
  assert.match(homeHtml, /缺少 agy CLI/);

  // 2. 自动命名页：缺失 agy CLI 时渲染醒目告警条和警告徽章
  const atHtml = settingsView.renderSettingsView({
    data: baseOverview,
    sectionFilter: 'autotitle',
    titlePromptDraft: null,
    esc,
    fmtTime: String,
    uiText
  });
  assert.match(atHtml, /未检测到本机 agy CLI/);
  assert.match(atHtml, /AGY_BIN/);
  assert.match(atHtml, /class="ps-badge is-warning">缺少 agy CLI<\/span>/);

  // agy CLI 可用时不展示缺失告警
  const atOkHtml = settingsView.renderSettingsView({
    data: { ...baseOverview, agyCliStatus: { available: true, path: '/opt/homebrew/bin/agy', version: '2.0.0', checkedAtMs: 1 } },
    sectionFilter: 'autotitle',
    titlePromptDraft: null,
    esc,
    fmtTime: String,
    uiText
  });
  assert.doesNotMatch(atOkHtml, /未检测到本机 agy CLI/);

  // 3. 桌面增强页：layer2Cdp 关闭时展示总开关提示、工作区抽屉依赖提示、分区下拉 value 为官方 UUID
  const desktopHtml = settingsView.renderSettingsView({
    data: baseOverview,
    sectionFilter: 'desktop',
    titlePromptDraft: null,
    taxonomyStore: { version: 1, updatedAtMs: 0, folders: [], tags: [], autoRules: [], sessions: {}, orderMap: {} },
    taxonomyProjectLabels: { [uuid]: 'home-repo' },
    taxonomyProjectAliases: { '/Users/dev/work/home-repo': uuid },
    esc,
    fmtTime: String,
    uiText
  });
  assert.match(desktopHtml, /桌面增强总开关当前关闭/);
  assert.match(desktopHtml, /需开启桌面增强/);
  assert.match(desktopHtml, /当前未在侧栏显示分区树（未开启：桌面增强）/);
  assert.match(desktopHtml, new RegExp(`<select id="folder-create-project"[^>]*><option value="${uuid}">home-repo</option></select>`));
  assert.doesNotMatch(desktopHtml, /<option value="\/Users\/dev\/work\/home-repo">/);

  // 4. 历史路径分区与新 UUID 分区共存时合并为单一分组、下拉框不重复旧路径；同名不同目录仓库不误隐藏；共享多项目目录不插裸路径
  const mixedDesktopHtml = settingsView.renderSettingsView({
    data: {
      ...baseOverview,
      recentWorkspaces: [
        { name: 'home-repo', path: '/Users/dev/work/home-repo', projectId: uuid },
        { name: 'home-repo', path: '/Users/dev/oss/home-repo' },
        { name: 'shared-a (shared)', path: '/Users/dev/shared', sharedProjects: true }
      ]
    },
    sectionFilter: 'desktop',
    titlePromptDraft: null,
    taxonomyStore: {
      version: 1,
      updatedAtMs: 1,
      folders: [
        { id: 'f-legacy', name: '历史分区', projectKey: '/Users/dev/work/home-repo', parentId: null, sortOrder: 0, createdAtMs: 1, updatedAtMs: 1 },
        { id: 'f-uuid', name: '新版分区', projectKey: uuid, parentId: null, sortOrder: 1, createdAtMs: 2, updatedAtMs: 2 }
      ],
      tags: [],
      autoRules: [],
      sessions: {},
      orderMap: {}
    },
    taxonomyProjectLabels: { [uuid]: 'home-repo' },
    taxonomyProjectAliases: { '/Users/dev/work/home-repo': uuid },
    esc,
    fmtTime: String,
    uiText
  });
  const groupMatches = mixedDesktopHtml.match(/class="ps-folder-project-group"/g) ?? [];
  assert.equal(groupMatches.length, 1, '同项目历史路径分区与 UUID 分区在设置页应合并为单一分组');
  assert.doesNotMatch(mixedDesktopHtml, /<option value="\/Users\/dev\/work\/home-repo">/, '已归并的旧路径不得在下拉框重复出现');
  assert.match(mixedDesktopHtml, /<option value="\/Users\/dev\/oss\/home-repo">home-repo<\/option>/, '同名不同目录且无 UUID 的仓库不得被误隐藏');
  assert.doesNotMatch(mixedDesktopHtml, /<option value="\/Users\/dev\/shared">/, '共享多项目目录不应插入歧义裸路径');

  // 5. 路径别名大小写口径与服务端严格一致：POSIX 区分大小写防 Linux 串键，Windows 保持大小写不敏感
  const uuidPosix = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee1';
  const uuidWin = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee2';
  const mixedAliases = {
    '/home/dev/App': uuidPosix,
    'C:\\Users\\Dev\\App': uuidWin
  };
  assert.equal(settingsView.resolveSettingsCanonicalProjectKey('/home/dev/App/', mixedAliases), uuidPosix);
  assert.equal(settingsView.resolveSettingsCanonicalProjectKey('/home/dev/app', mixedAliases), '/home/dev/app', 'POSIX 不同大小写路径不得跨项目串键');
  assert.equal(settingsView.resolveSettingsCanonicalProjectKey('c:/users/dev/app/', mixedAliases), uuidWin, 'Windows 路径大小写与斜杠差异应匹配同一 UUID');

  const posixCaseGroups = sidebar.buildSidebarProjectGroups(
    [
      { id: 'f-upper', name: 'UpperApp', projectKey: '/home/dev/App', parentId: null, sortOrder: 0, createdAtMs: 1, updatedAtMs: 1 },
      { id: 'f-lower', name: 'LowerApp', projectKey: '/home/dev/app', parentId: null, sortOrder: 0, createdAtMs: 2, updatedAtMs: 2 }
    ],
    [{ conversationId: 'conv-upper', title: 'Upper', projectId: uuidPosix, projectKey: uuidPosix, workspace: 'App', lastModifiedMs: Date.now() }],
    { projectLabels: { [uuidPosix]: 'App' }, projectAliases: mixedAliases }
  );
  assert.equal(posixCaseGroups.length, 2, 'Linux/POSIX 下 /home/dev/App 与 /home/dev/app 不得合并到同一项目分组');
  assert.equal(posixCaseGroups.find((g) => g.projectKey === uuidPosix)?.tree.roots.map((f) => f.id).join(','), 'f-upper');
  assert.equal(posixCaseGroups.find((g) => g.projectKey === '/home/dev/app')?.tree.roots.map((f) => f.id).join(','), 'f-lower');

  assert.equal(
    sidebar.resolveDragDropAction(
      { kind: 'sessions', conversationIds: ['conv-upper'], projectKey: uuidPosix, projectKeys: [uuidPosix] },
      { kind: 'folder', folderId: 'f-lower', projectKey: '/home/dev/app' },
      { projectLabels: { [uuidPosix]: 'App' }, projectAliases: mixedAliases }
    ),
    null,
    'POSIX 不同大小写目录不得允许跨项目拖入'
  );
  assert.equal(
    sidebar.resolveDragDropAction(
      { kind: 'sessions', conversationIds: ['conv-win'], projectKey: uuidWin, projectKeys: [uuidWin] },
      { kind: 'folder', folderId: 'f-win', projectKey: 'c:\\users\\dev\\app\\' },
      { projectLabels: { [uuidWin]: 'WinApp' }, projectAliases: mixedAliases }
    )?.type,
    'move_sessions',
    'Windows 不同大小写/斜杠路径应允许归并拖入'
  );

  // 6. POSIX 路径键出现在 projectLabels 中时，canonicalProjectKey 与 projectKeyResolver 不得通过小写名称折叠合并不同大小写目录
  const posixPathLabelGroups = sidebar.buildSidebarProjectGroups(
    [
      { id: 'f-path-upper', name: 'Upper', projectKey: '/home/dev/App', parentId: null, sortOrder: 0, createdAtMs: 1, updatedAtMs: 1 },
      { id: 'f-path-lower', name: 'Lower', projectKey: '/home/dev/app', parentId: null, sortOrder: 0, createdAtMs: 2, updatedAtMs: 2 }
    ],
    [],
    { projectLabels: { '/home/dev/App': '/home/dev/App' }, projectAliases: {} }
  );
  assert.equal(posixPathLabelGroups.length, 2, 'projectLabels 含路径键时 POSIX 大小写不同目录绝不得错误合并');
  assert.equal(
    sidebar.resolveDragDropAction(
      { kind: 'sessions', conversationIds: ['conv-l'], projectKey: '/home/dev/app', projectKeys: ['/home/dev/app'] },
      { kind: 'folder', folderId: 'f-path-upper', projectKey: '/home/dev/App' },
      { projectLabels: { '/home/dev/App': '/home/dev/App' }, projectAliases: {} }
    ),
    null,
    'projectLabels 含路径键时 POSIX 不同大小写目录不得允许跨项目拖入'
  );

  // 7. 设置页无 UUID 独立路径带尾斜杠与 recentWorkspaces 无尾斜杠应按规范化路径去重
  const dedupHtml = settingsView.renderSettingsView({
    data: {
      ...baseOverview,
      recentWorkspaces: [{ name: 'oss-repo', path: '/Users/dev/oss/home-repo' }]
    },
    sectionFilter: 'desktop',
    titlePromptDraft: null,
    taxonomyStore: {
      version: 1,
      updatedAtMs: 1,
      folders: [{ id: 'f-slash', name: '带尾斜杠目录', projectKey: '/Users/dev/oss/home-repo/', parentId: null, sortOrder: 0, createdAtMs: 1, updatedAtMs: 1 }],
      tags: [],
      autoRules: [],
      sessions: {},
      orderMap: {}
    },
    taxonomyProjectLabels: { '/Users/dev/oss/home-repo/': '/Users/dev/oss/home-repo/' },
    taxonomyProjectAliases: {},
    esc,
    fmtTime: String,
    uiText
  });
  const selectBlock = dedupHtml.match(/<select id="folder-create-project"[\s\S]*?<\/select>/)?.[0] ?? '';
  assert.equal((selectBlock.match(/<option /g) ?? []).length, 1, '带/不带尾斜杠的同一无 UUID 路径在下拉框中应去重为 1 项');

  // 8. 历史落盘 //server/share/repo 兼容匹配 unc://server/share/repo，且无 UUID 跨项目 assign 必须被阻断
  const uncUuid = 'aaaa1111-2222-4333-8444-555566667777';
  const legacyUncIndex = {
    projectLabels: { [uncUuid]: 'Repo' },
    projectAliases: { 'unc://server/share/repo': uncUuid },
    pathToProjectIds: new Map([['unc://server/share/repo', new Set([uncUuid])]])
  };
  assert.equal(
    resolver.resolveUniqueProjectUuidForPath('//server/share/repo', legacyUncIndex),
    uncUuid,
    '旧版已落盘的 //server/share/repo 键升级后应只读兼容匹配至对应 UUID'
  );
  const legacyAssignStore = {
    version: 1,
    updatedAtMs: 1,
    folders: [{ id: 'f-proj-b', name: 'B', projectKey: '/work/project-b', parentId: null, sortOrder: 0, createdAtMs: 1, updatedAtMs: 1 }],
    tags: [],
    autoRules: [],
    sessions: {},
    orderMap: {}
  };
  const legacySummaries = new Map([['conv-a', { conversationId: 'conv-a', projectId: '/work/project-a', workspacePaths: ['/work/project-a'] }]]);
  const crossNonUuidArgs = resolver.normalizeTaxonomyProjectArgs(
    { action: 'assign', conversationId: 'conv-a', folderId: 'f-proj-b', projectKey: '/work/project-b' },
    legacyAssignStore,
    { projectLabels: {}, projectAliases: {}, pathToProjectIds: new Map() },
    legacySummaries
  );
  assert.equal(crossNonUuidArgs.projectKey, '/work/project-a', '无 UUID 环境下不得借伪造 projectKey 跨项目挂入他项目目录');
});
