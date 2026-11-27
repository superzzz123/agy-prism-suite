import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';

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

test('agy-fast 提速基准输出可视化大盘、结构化 JSON 采集、关闭/切换采样与过期回调丢弃', async () => {
  const settingsSrc = readFileSync(join(rootDir, 'src/app-ui/settings-view.ts'), 'utf8');
  const appSrc = readFileSync(join(rootDir, 'src/app-ui/app.ts'), 'utf8');
  const cssSrc = readFileSync(join(rootDir, 'src/app-ui/styles.css'), 'utf8');
  const distHtml = readFileSync(join(rootDir, 'dist/app.html'), 'utf8');

  // 1) 实测后端 runAgyFastBenchmark 输出结构化 JSON 报告（含 overall / withAgyFast / withoutAgyFast）
  const builtSync = await esbuild({
    entryPoints: [join(rootDir, 'src/core/agy-fast-sync.ts')],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22'
  });
  const { runAgyFastBenchmark } = await import(
    `data:text/javascript;base64,${Buffer.from(builtSync.outputFiles[0].text, 'utf8').toString('base64')}`
  );
  const benchRes = await runAgyFastBenchmark(rootDir, 5);
  assert.equal(benchRes.ok, true, `runAgyFastBenchmark 应成功返回: ${benchRes.error}`);
  assert.equal(benchRes.recent, 5);
  if (benchRes.report) {
    assert.equal(typeof benchRes.report.overall.sessions, 'number');
    assert.equal(typeof benchRes.report.withAgyFast.effectiveTps, 'number');
    assert.equal(typeof benchRes.report.withoutAgyFast.avgCacheHitRate, 'number');
  }

  // 2) 实测 renderSettingsView 三种状态（未打开 / 运行中骨架屏 / 可视化结果大盘）
  const builtSettings = await esbuild({
    entryPoints: [join(rootDir, 'src/app-ui/settings-view.ts')],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22'
  });
  const { renderSettingsView } = await import(
    `data:text/javascript;base64,${Buffer.from(builtSettings.outputFiles[0].text, 'utf8').toString('base64')}`
  );
  const builtDefaults = await esbuild({
    entryPoints: [join(rootDir, 'src/shared/settings.ts')],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22'
  });
  const { DEFAULT_SETTINGS } = await import(
    `data:text/javascript;base64,${Buffer.from(builtDefaults.outputFiles[0].text, 'utf8').toString('base64')}`
  );

  const esc = (s) =>
    String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const baseCtx = {
    data: {
      settings: structuredClone(DEFAULT_SETTINGS),
      agyFastUpstream: { version: 'v0.3.2', commit: '24939e5', syncedAt: '2026-11-27T03:21:00.000Z', repo: 'INK-Q/agy-fast', channel: 'release' },
      localization: { activeLocale: 'zh-CN', activeLocaleName: '简体中文', detectedHostLocales: [], cdpConnected: false, customPacks: [] },
      activeSession: null
    },
    sectionFilter: 'fast',
    titlePromptDraft: null,
    esc,
    fmtTime: () => '11/27 11:30',
    uiText: (_k, _p, fb) => fb || 'agy-fast 代码加速引擎与版本同步'
  };

  // 初始关闭态
  const closedHtml = renderSettingsView({ ...baseCtx, fastActionOutput: null });
  assert.match(closedHtml, /id="fast-action-panel"[^>]*\bhidden\b/);
  assert.match(closedHtml, /id="fast-benchmark-btn"[^>]*aria-expanded="false"[^>]*>运行提速基准（近 10 会话）<\/button>/);

  // 运行中态：显示可视化骨架加载条，同时保留可点击的关闭按钮
  const runningHtml = renderSettingsView({
    ...baseCtx,
    fastActionOutput: {
      action: 'benchmark',
      title: '提速基准可视化报告（近 10 会话）',
      text: '正在离线分析最近 10 个会话的提速基准...',
      running: true,
      recent: 10,
      triggerId: 'fast-benchmark-btn'
    }
  });
  assert.doesNotMatch(runningHtml, /id="fast-action-panel"[^>]*\bhidden\b/);
  assert.match(runningHtml, /class="fb-loading"/);
  assert.match(runningHtml, /id="fast-action-close-btn"[^>]*aria-label="关闭输出结果">关闭<\/button>/);
  assert.doesNotMatch(runningHtml, /id="fast-action-close-btn"[^>]*\bdisabled\b/);

  // 结果展示态：渲染完整可视化组件而非纯文本 <pre>
  const sampleGroup = {
    sessions: 5,
    sessionsWithAgyFast: 5,
    sessionsWithSnapshot: 5,
    llmTurns: 92,
    toolTurns: 88,
    totalToolCalls: 244,
    singleToolTurnRatio: 0.26,
    consecutiveSingleChainsExtraTurns: 4,
    activeTimeSec: 2540,
    llmTimeSec: 1833,
    streamWaitSec: 474,
    toolExecTimeSec: 233,
    totalOutputTokens: 222488,
    effectiveTps: 87.6,
    editFileCalls: 0,
    redundantSameTurnEditFileCalls: 0,
    runCommandCalls: 40,
    readonlySearchRunCommandCalls: 12,
    agyFastToolCalls: { batch_search: 35, apply_edits: 10, read_slices: 0, quick_outline: 5, run_checks: 0 },
    agyEagerCalls: 50,
    agyLazyCalls: 0,
    agyCliCalls: 0,
    mcpSpillCalls: 0,
    agyTruncatedCalls: 6,
    agyMaxResultsCappedCalls: 5,
    agyErrorCalls: 4,
    agyVerifyFailedCalls: 1,
    agyUnpairedResultCalls: 0,
    agyCorruptedArgCalls: 0,
    agyCorruptedArgWastedSec: 0,
    agyCorruptedArgWastedOutTokens: 0,
    swarmWorkerSessions: 0,
    swarmWorkerSessionsWithAgyFast: 0,
    multiMcpTurns: 5,
    multiSameMcpTurns: 0,
    multiDiffMcpTurns: 5,
    multiRunCommandTurns: 2,
    mediaLoadedCount: 0,
    multimodalHighCtxTurns: 0,
    avgContextTokens: 105654,
    over150kContextRatio: 0.17,
    avgCacheHitRate: 0.86,
    over60sGapRatio: 0.12,
    cacheMissAttribution: {
      total: 1,
      planModeSwitch: 0,
      modelSwitch: 0,
      errorRetry: 0,
      activeSlowGap: 0,
      idleOrWaitGap: 0,
      asyncWakeupFast: 0,
      fastReplicaOrPrefixMiss: 1,
      compactionResets: 0,
      contextDilutionTurns: 0,
      sustainedCollapseRuns: 0,
      sustainedCollapseTurns: 0,
      maxConsecutiveMisses: 1
    }
  };
  const sampleWithout = {
    ...sampleGroup,
    sessionsWithAgyFast: 0,
    sessionsWithSnapshot: 0,
    llmTurns: 10,
    toolTurns: 5,
    totalToolCalls: 5,
    singleToolTurnRatio: 1,
    activeTimeSec: 20,
    llmTimeSec: 20,
    streamWaitSec: 0,
    toolExecTimeSec: 0,
    effectiveTps: 22.8,
    agyFastToolCalls: { batch_search: 0, apply_edits: 0, read_slices: 0, quick_outline: 0, run_checks: 0 },
    agyEagerCalls: 0,
    avgContextTokens: 31297,
    avgCacheHitRate: 0.46,
    over60sGapRatio: 0,
    cacheMissAttribution: { ...sampleGroup.cacheMissAttribution, total: 0, fastReplicaOrPrefixMiss: 0 }
  };
  const openHtml = renderSettingsView({
    ...baseCtx,
    fastActionOutput: {
      action: 'benchmark',
      title: '提速基准可视化报告（近 10 会话）',
      text: 'ok',
      running: false,
      recent: 10,
      status: 'ok',
      generatedAtMs: Date.now(),
      benchmark: {
        overall: { ...sampleGroup, sessions: 10, sessionsWithAgyFast: 5, sessionsWithSnapshot: 5 },
        withAgyFast: sampleGroup,
        withoutAgyFast: sampleWithout
      },
      triggerId: 'fast-benchmark-btn'
    }
  });
  assert.doesNotMatch(openHtml, /<pre\b/, '基准可视化视图不应再以纯文本 <pre> 返回');
  assert.match(openHtml, /class="fb-kpi-grid"/, '应渲染顶部 KPI 指标卡片');
  assert.match(openHtml, /class="fb-ring-svg"/, '应渲染缓存命中 SVG 环形仪表');
  assert.match(openHtml, /class="fb-stack-bar"/, '应渲染活跃耗时横向堆叠条');
  assert.match(openHtml, /class="fb-tool-bars"/, '应渲染 5 合 1 工具水平柱状图');
  assert.match(openHtml, /class="fb-health-grid"/, '应渲染健康度状态矩阵');
  assert.match(openHtml, /class="fb-compare-table"/, '应渲染启用/未启用语义化对比表');
  assert.match(openHtml, /data-bench-recent="20"/, '应支持切换采样会话窗口');
  assert.match(openHtml, /id="fast-benchmark-btn"[^>]*aria-expanded="true"[^>]*>关闭提速基准<\/button>/);

  // 3) 源码交互与构建产物校验
  assert.match(settingsSrc, /renderFastActionPanelContent/);
  assert.match(appSrc, /function closeFastActionPanel\(/);
  assert.match(appSrc, /fastActionReqSeq \+= 1;/);
  assert.match(appSrc, /if \(reqId !== fastActionReqSeq\) return;/);
  assert.match(appSrc, /e\.key === 'Escape'[\s\S]*closeFastActionPanel\(true\)/);
  assert.match(cssSrc, /\.fast-action-panel\[hidden\]/);
  assert.match(cssSrc, /@container \(width < 520px\)/);

  for (const token of ['fast-action-panel', 'fast-action-close-btn', 'fb-kpi-grid', 'fb-ring-svg', 'fb-stack-bar', 'fb-tool-bars', 'fb-compare-table']) {
    assert.ok(distHtml.includes(token), `构建产物 dist/app.html 应包含可视化标记 ${token}`);
  }

  // 4) 兼容旧版 MCP 服务端 Markdown 输出的兜底可视化解析校验
  const builtBenchView = await esbuild({
    entryPoints: [join(rootDir, 'src/app-ui/fast-benchmark-view.ts')],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22'
  });
  const { parseLegacyBenchmarkMarkdown } = await import(
    `data:text/javascript;base64,${Buffer.from(builtBenchView.outputFiles[0].text, 'utf8').toString('base64')}`
  );
  const legacyReport = parseLegacyBenchmarkMarkdown(
    [
      '# agy-fast Transcript Benchmark',
      '| Metric | Value |',
      '| :--- | ---: |',
      '| Sessions | 10 |',
      '| Sessions using agy-fast | 6/10 (snapshot: 6) |',
      '| LLM turns | 124 |',
      '| Tool calls | 394 |',
      '| Active time (s) | 4128.0 |',
      '| LLM wait & decode (s) | 2807.0 |',
      '| Multi-tool stream buffer wait (s) | 1093.0 |',
      '| Tool execution time (s) | 228.0 |',
      '| Effective throughput (tok/s) | 91.5 |',
      '| Average Prompt Cache hit rate | 84.0% |',
      '| agy-fast tool calls | 50 (search:35, edit:10, slice:0, outline:5, check:0; eager:50, lazy:0) |',
      '| agy-fast health (spills / budget-truncs / max-results / errs / verify-fails) | 0 / 2 / 1 / 0 / 0 |'
    ].join('\n')
  );
  assert.ok(legacyReport, '旧版 Markdown 基准文本应能兜底解析为结构化可视化数据');
  assert.equal(legacyReport.overall.sessions, 10);
  assert.equal(legacyReport.overall.sessionsWithAgyFast, 6);
  assert.equal(legacyReport.overall.agyFastToolCalls.batch_search, 35);
  assert.equal(legacyReport.overall.agyTruncatedCalls, 2);
});
