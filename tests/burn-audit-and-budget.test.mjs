import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST_SERVER = join(ROOT, 'dist', 'mcp-server.mjs');
const DIST_FAST_BRIDGE = join(ROOT, 'dist', 'agy-fast-bridge.mjs');
const DIST_SESSION_START = join(ROOT, 'dist', 'hook-session-start.mjs');
const DIST_REHYDRATE = join(ROOT, 'dist', 'hook-compact-rehydrate.mjs');
const DIST_AUTO_TITLE = join(ROOT, 'dist', 'hook-auto-title.mjs');

async function importTsModule(relPath) {
  const res = await esbuild({
    entryPoints: [join(ROOT, relPath)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22'
  });
  const b64 = Buffer.from(res.outputFiles[0].text, 'utf8').toString('base64');
  return import(`data:text/javascript;base64,${b64}`);
}

function startMcpScript(scriptPath, dataDir, extraEnv = {}) {
  const proc = spawn(process.execPath, [scriptPath, `--data-dir=${dataDir}`], {
    cwd: ROOT,
    env: { ...process.env, ...extraEnv },
    stdio: ['pipe', 'pipe', 'pipe']
  });
  let buf = '';
  const pending = new Map();
  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data', (chunk) => {
    buf += chunk;
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.id !== undefined && pending.has(msg.id)) {
        const { resolve } = pending.get(msg.id);
        pending.delete(msg.id);
        resolve(msg);
      }
    }
  });
  let seq = 1;
  const rpc = (method, params) =>
    new Promise((resolve, reject) => {
      const id = seq++;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`RPC timeout: ${method}`));
      }, 8000);
      pending.set(id, {
        resolve: (msg) => {
          clearTimeout(timer);
          resolve(msg);
        }
      });
      proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  const close = () => {
    proc.kill('SIGTERM');
  };
  return { rpc, close };
}

test('P0: 内部后台 Worker 环境变量下 MCP 与 agy-fast-bridge 退化为零工具空桩，Hooks 全部早退', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-prism-worker-stub-'));
  try {
    // 1. agy-fast-bridge 在 PRISM_MASCOT_WORKER=1 下不派生上游，返回空工具列表
    const fastStub = startMcpScript(DIST_FAST_BRIDGE, dir, { PRISM_MASCOT_WORKER: '1' });
    try {
      const init = await fastStub.rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't', version: '1' } });
      assert.equal(init.result?.serverInfo?.name, 'agy-prism-suite-fast-stub');
      const tools = await fastStub.rpc('tools/list', {});
      assert.deepEqual(tools.result?.tools, []);
    } finally {
      fastStub.close();
    }

    // 2. mcp-server 在 PRISM_TITLE_WORKER=1 下返回空工具与空资源列表
    const mainStub = startMcpScript(DIST_SERVER, dir, { PRISM_TITLE_WORKER: '1' });
    try {
      const init = await mainStub.rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't', version: '1' } });
      assert.equal(init.result?.serverInfo?.name, 'agy-prism-suite-stub');
      const tools = await mainStub.rpc('tools/list', {});
      assert.deepEqual(tools.result?.tools, []);
      const resources = await mainStub.rpc('resources/list', {});
      assert.deepEqual(resources.result?.resources, []);
    } finally {
      mainStub.close();
    }

    // 3. PRISM_SUMMARY_WORKER=1 下三个 Hooks 全部秒级早退输出 {}
    for (const script of [DIST_SESSION_START, DIST_REHYDRATE, DIST_AUTO_TITLE]) {
      const res = spawnSync(process.execPath, [script], {
        input: JSON.stringify({ conversationId: 'conv-1', cwd: dir }),
        encoding: 'utf8',
        env: { ...process.env, PRISM_SUMMARY_WORKER: '1', PLUGIN_DATA: dir }
      });
      assert.equal(res.status, 0);
      assert.equal(res.stdout.trim(), '{}');
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('P0: 双轨上下文红线评估与 0-Token 长循环缓存重读预警（含压缩清零与去重）', async () => {
  const { evaluateContextThreshold, detectLongLoopBurnWarning } = await importTsModule('src/shared/context-budget.ts');

  // 1M 窗口下 160K 触发软警戒，210K 触发临界红线并提前展示压缩按钮
  const soft1m = evaluateContextThreshold(160_000, 1_000_000, { enabled: true, softK: 150, hardK: 200 });
  assert.equal(soft1m.level, 'warn');
  assert.equal(soft1m.showCompact, false);
  assert.equal(soft1m.triggerSource, 'token_budget');
  assert.ok(soft1m.effectivePctForTone >= 60);

  const hard1m = evaluateContextThreshold(
    210_000,
    1_000_000,
    { enabled: true, softK: 150, hardK: 200 },
    { cacheHitRate: 93.5, totalCacheReadTokens: 25_000_000 }
  );
  assert.equal(hard1m.level, 'critical');
  assert.equal(hard1m.showCompact, true);
  assert.equal(hard1m.triggerSource, 'token_budget');
  assert.equal(hard1m.isLongLoopCacheAmplified, true);
  assert.ok(hard1m.effectivePctForTone >= 80);

  // 小窗口（128K）下 105K 仍由 80% 窗口比例主导
  const smallWin = evaluateContextThreshold(105_000, 128_000, { enabled: true, softK: 150, hardK: 200 });
  assert.equal(smallWin.level, 'critical');
  assert.equal(smallWin.triggerSource, 'window_percent');

  // 关闭绝对 Token 红线时恢复纯百分比逻辑
  const disabledBudget = evaluateContextThreshold(210_000, 1_000_000, { enabled: false, softK: 150, hardK: 200 });
  assert.equal(disabledBudget.level, 'healthy');
  assert.equal(disabledBudget.showCompact, false);

  // 0-Token 长循环护栏：连续 3 步 >=150K 且最新 >=200K 触发一次 hard 提醒
  const mkTurn = (inp, cache) => JSON.stringify({ type: 'PLANNER_RESPONSE', input_tokens: inp, cache_read_tokens: cache });
  const lines = [
    mkTurn(10_000, 150_000),
    mkTurn(12_000, 175_000),
    mkTurn(15_000, 200_000)
  ];
  const warn1 = detectLongLoopBurnWarning(lines, {}, { enabled: true, softK: 150, hardK: 200 });
  assert.ok(warn1);
  assert.equal(warn1.kind, 'context_budget');
  assert.equal(warn1.nextContextBudgetTier, 'hard_200k');
  assert.ok(warn1.markdown.includes('0 Token'));

  // 同档去重：再次调用不再刷屏
  const warnDup = detectLongLoopBurnWarning(
    [...lines, mkTurn(10_000, 220_000)],
    { lastContextBudgetTier: warn1.nextContextBudgetTier },
    { enabled: true, softK: 150, hardK: 200 }
  );
  assert.equal(warnDup, null);

  // 飙升到 360K 触发 heavy 升级提醒
  const warnHeavy = detectLongLoopBurnWarning(
    [...lines, mkTurn(10_000, 360_000)],
    { lastContextBudgetTier: warn1.nextContextBudgetTier },
    { enabled: true, softK: 150, hardK: 200 }
  );
  assert.ok(warnHeavy);
  assert.equal(warnHeavy.nextContextBudgetTier, 'heavy_350k');

  // 压缩 CHECKPOINT 之后立即清零高水位计数，不误报
  const afterCompact = detectLongLoopBurnWarning(
    [...lines, JSON.stringify({ type: 'CHECKPOINT', step_index: 4 }), mkTurn(20_000, 40_000)],
    {},
    { enabled: true, softK: 150, hardK: 200 }
  );
  assert.equal(afterCompact, null);

  // 端到端验证 hook-compact-rehydrate.mjs 输出 strictly 0-token metadata.user_markdown
  const dir = mkdtempSync(join(tmpdir(), 'agy-prism-rehydrate-burn-'));
  try {
    const tp = join(dir, 'transcript.jsonl');
    writeFileSync(tp, `${lines.join('\n')}\n`, 'utf8');
    const hookRun1 = spawnSync(process.execPath, [DIST_REHYDRATE], {
      input: JSON.stringify({ conversationId: 'conv-burn-1', transcriptPath: tp }),
      encoding: 'utf8',
      env: { ...process.env, PLUGIN_DATA: dir }
    });
    assert.equal(hookRun1.status, 0);
    const out1 = JSON.parse(hookRun1.stdout.trim());
    assert.equal(out1.injectSteps?.length, 1);
    assert.equal(out1.injectSteps[0].systemMessage.systemMessage, '');
    assert.ok(out1.injectSteps[0].systemMessage.metadata.user_markdown.includes('长循环缓存重读预警'));

    // 二次运行同档位应静默去重
    const hookRun2 = spawnSync(process.execPath, [DIST_REHYDRATE], {
      input: JSON.stringify({ conversationId: 'conv-burn-1', transcriptPath: tp }),
      encoding: 'utf8',
      env: { ...process.env, PLUGIN_DATA: dir }
    });
    assert.equal(hookRun2.status, 0);
    assert.equal(hookRun2.stdout.trim(), '{}');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('P0: 上下文弹框在 1M 窗口 220K（仅 22%）时即亮出压缩/交接按钮与 200K 红线', async () => {
  const { renderPopoverBodyHtml } = await importTsModule('src/cdp-layer/popover-views.ts');
  const html = renderPopoverBodyHtml({
    kind: 'context',
    isDark: true,
    session: {
      conversationId: 'c-1m',
      title: '1M Window Test',
      source: 'desktop',
      lastModifiedMs: Date.now(),
      stepCount: 40,
      compactionCount: 0,
      modelName: 'gemini-4-neon-xhigh',
      plannerModelName: '',
      executionModelName: '',
      contextUsedTokens: 220_000,
      contextMaxTokens: 1_000_000,
      contextUsagePercent: 22,
      categories: [],
      recentTurns: [
        { idx: 1, timestampMs: Date.now() - 60_000, usedTokens: 120_000, deltaTokens: 120_000, inputTokens: 20_000, cacheReadTokens: 100_000, outputTokens: 1000, thinkingTokens: 0, cacheHitRate: 83.3, costUsd: 0.1, tps: 50, ttftMs: 900, streamingMs: 1000, durationMs: 2000, modelName: 'gemini-4-neon-xhigh' },
        { idx: 2, timestampMs: Date.now(), usedTokens: 220_000, deltaTokens: 100_000, inputTokens: 15_000, cacheReadTokens: 205_000, outputTokens: 1200, thinkingTokens: 0, cacheHitRate: 93.2, costUsd: 0.2, tps: 55, ttftMs: 800, streamingMs: 1000, durationMs: 2000, modelName: 'gemini-4-neon-xhigh' }
      ],
      totalInputTokens: 2_000_000,
      totalCacheReadTokens: 28_000_000,
      totalOutputTokens: 200_000,
      totalThinkingTokens: 0,
      cacheHitRate: 93.3,
      avgTtftMs: 850,
      streamingTps: 52,
      peakTps: 60,
      generationCount: 40,
      subagentCount: 0,
      estimatedCostUsd: 5.2
    },
    quotaGroups: [],
    quotaState: 'available',
    modelLabel: 'Gemini 4 Neon (XHigh)',
    vizStyle: 'prism',
    subTrack: 'comp',
    trendMode: 'total',
    speedChart: 'line',
    heatmapMetric: 'tokens',
    usageFilter: 'all',
    usageView: 'requests',
    compactNotice: '',
    contextBudgetWarnEnabled: true,
    contextBudgetSoftK: 150,
    contextBudgetHardK: 200
  });
  assert.ok(html.includes('data-act="compact"'), '220K/1M 应提前显示一键压缩按钮');
  assert.ok(html.includes('data-act="handoff"'), '220K/1M 应提前显示一键交接按钮');
  assert.ok(html.includes('200K'), '趋势图与状态文案应展示 200K 红线');
  assert.ok(html.includes('放大区') || html.includes('High burn'), '高缓读长循环应提示放大区');
});

test('P1 + P2: 烧额体检引擎（4x 核验/水位分桶/Swarm/真假报错）与零使用子代理基线扫描', async () => {
  const { runBurnAudit } = await importTsModule('src/core/burn-audit.ts');
  const { runConflictDoctor } = await importTsModule('src/core/conflict-doctor.ts');
  const { renderUsageOverviewSection } = await importTsModule('src/app-ui/usage-overview.ts');
  const { renderSettingsDiagnosticsSection } = await importTsModule('src/app-ui/settings-view.ts');

  const dir = mkdtempSync(join(tmpdir(), 'agy-prism-burn-audit-'));
  try {
    const nowMs = Date.now();
    const homeDir = join(dir, 'home');
    const wsDir = join(dir, 'workspace');
    const deskBrain = join(dir, 'desk-brain');
    const cliBrain = join(dir, 'cli-brain');
    const pluginsDir = join(dir, 'plugins');
    const dataDir = join(dir, 'data');
    mkdirSync(join(homeDir, '.agents', 'skills'), { recursive: true });
    mkdirSync(join(wsDir, 'sub'), { recursive: true });
    mkdirSync(dataDir, { recursive: true });

    // 1. 构造桌面端主对话（260K + 380K 高水位）+ Swarm Worker（420K）+ 后台 CLI（32K）
    const writeTranscript = (root, cid, lines) => {
      const logDir = join(root, cid, '.system_generated', 'logs');
      mkdirSync(logDir, { recursive: true });
      writeFileSync(join(logDir, 'transcript.jsonl'), `${lines.join('\n')}\n`, 'utf8');
    };
    const isoNow = new Date(nowMs - 60_000).toISOString();
    writeTranscript(deskBrain, 'main-heavy', [
      JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', created_at: isoNow, content: '<USER_REQUEST> 优化核心引擎 </USER_REQUEST>' }),
      JSON.stringify({ type: 'PLANNER_RESPONSE', source: 'MODEL', created_at: isoNow, model: 'gemini-4-neon-xhigh', input_tokens: 24_000, cache_read_tokens: 0, output_tokens: 500, tool_calls: [{ name: 'invoke_subagent', args: { TypeName: 'active-agent' } }] }),
      JSON.stringify({ type: 'PLANNER_RESPONSE', source: 'MODEL', created_at: isoNow, model: 'gemini-4-neon-xhigh', input_tokens: 10_000, cache_read_tokens: 250_000, output_tokens: 900 }),
      JSON.stringify({ type: 'GENERIC', source: 'MODEL', created_at: isoNow, content: 'Partial edit applied (2/3 file(s) written; 1 file(s) failed)' }),
      JSON.stringify({ type: 'PLANNER_RESPONSE', source: 'MODEL', created_at: isoNow, model: 'gemini-4-neon-xhigh', input_tokens: 15_000, cache_read_tokens: 365_000, output_tokens: 1200 })
    ]);
    writeTranscript(deskBrain, 'swarm-worker-1', [
      JSON.stringify({ type: 'SYSTEM_MESSAGE', source: 'SYSTEM', created_at: isoNow, content: '<SYSTEM_MESSAGE> [swarm] new board message #1 </SYSTEM_MESSAGE>' }),
      JSON.stringify({ type: 'PLANNER_RESPONSE', source: 'MODEL', created_at: isoNow, model: 'gemini-4-neon-xhigh', input_tokens: 20_000, cache_read_tokens: 400_000, output_tokens: 600 })
    ]);
    writeTranscript(cliBrain, 'cli-title-1', [
      JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', created_at: isoNow, content: '生成标题' }),
      JSON.stringify({ type: 'PLANNER_RESPONSE', source: 'MODEL', created_at: isoNow, model: 'gemini-3.8-flash-low', input_tokens: 32_000, cache_read_tokens: 0, output_tokens: 40 })
    ]);

    // 2. 构造 language_server.log（含假阳性 PID 15039、Monitor 监控噪声、以及 6 次 Sidecar 重启）
    const lsLogPath = join(dir, 'language_server.log');
    const logLines = [
      'I1130 14:00:00.000 15039 server.go:1] Started with pid=15039',
      'I1130 14:00:01.000 100 runner.go:961] Monitor sir_flash_lite FINISHED: reason="custom_agent acp check"',
      ...Array.from({ length: 6 }, (_, i) => `I1130 14:10:0${i}.000 1031 sidecar_manager.go:935] Retrying sidecar agy-prism-suite/prism-ui in 1 seconds...`)
    ];
    writeFileSync(lsLogPath, `${logLines.join('\n')}\n`, 'utf8');

    // 3. 构造已启用插件：plugin-idle（2 个零调用子代理）与 plugin-active（1 个已调用子代理）
    mkdirSync(join(pluginsDir, 'plugin-idle', 'agents'), { recursive: true });
    writeFileSync(join(pluginsDir, 'plugin-idle', 'plugin.json'), JSON.stringify({ name: 'plugin-idle' }));
    writeFileSync(join(pluginsDir, 'plugin-idle', 'agents', 'ghost-a.md'), '---\nname: ghost-a\n---\n' + 'x'.repeat(2000));
    writeFileSync(join(pluginsDir, 'plugin-idle', 'agents', 'ghost-b.md'), '---\nname: ghost-b\n---\n' + 'y'.repeat(2000));
    mkdirSync(join(pluginsDir, 'plugin-active', 'agents'), { recursive: true });
    writeFileSync(join(pluginsDir, 'plugin-active', 'plugin.json'), JSON.stringify({ name: 'plugin-active' }));
    writeFileSync(join(pluginsDir, 'plugin-active', 'agents', 'active-agent.md'), '---\nname: active-agent\n---\nhello');

    // 执行 P1 烧额体检
    const audit = runBurnAudit({
      range: '7d',
      workspaceDir: wsDir,
      homeDir,
      desktopBrainRoot: deskBrain,
      cliBrainRoot: cliBrain,
      languageServerLogPath: lsLogPath,
      dataDir,
      locale: 'zh-CN',
      nowMs
    });

    assert.equal(audit.customAgentRisk.status, 'safe', 'Monitor 监控日志行与纯 skills/ 不应误报 4x 风险');
    assert.equal(audit.errorBreakdown.logHttp503Count, 0, 'PID 15039 不应误计为 HTTP 503');
    assert.equal(audit.errorBreakdown.toolEditErrors, 1, '应识别出工具编辑部分失败');
    assert.equal(audit.sidecarHealth.status, 'warn');
    assert.equal(audit.sidecarHealth.restarts24h, 6);
    assert.equal(audit.compactionCount, 0);
    assert.ok(audit.over200kTokenSharePercent > 90, `>200K 占比应 >90%，实测 ${audit.over200kTokenSharePercent}`);
    assert.equal(audit.primaryDriver, 'long_loop_cache');
    assert.equal(audit.cliStep1BaselineMedianTokens, 32_000);
    const swarmSrc = audit.sourceBreakdown.find((s) => s.id === 'swarm_worker');
    assert.equal(swarmSrc?.sessions, 1);
    assert.ok((swarmSrc?.sharePercent ?? 0) > 30);

    // 执行 P2 冲突与零使用子代理扫描
    const doctor = runConflictDoctor(ROOT, {
      pluginsDir,
      globalSkillsDir: join(dir, 'empty-skills'),
      workspaceDir: wsDir,
      desktopBrainRoot: deskBrain,
      languageServerLogPath: lsLogPath,
      dataDir,
      homeDir,
      nowMs,
      locale: 'zh-CN'
    });
    assert.equal(doctor.agentFootprint?.totalAgents, 3);
    assert.equal(doctor.agentFootprint?.idlePluginCount, 1);
    assert.equal(doctor.agentFootprint?.idleAgentCount, 2);
    assert.equal(doctor.agentFootprint?.plugins[0]?.pluginName, 'plugin-idle');
    assert.equal(doctor.agentFootprint?.plugins[0]?.idle, true);
    const activePl = doctor.agentFootprint?.plugins.find((p) => p.pluginName === 'plugin-active');
    assert.equal(activePl?.idle, false);
    assert.equal(activePl?.invocationsRecent, 1);
    assert.equal(doctor.customAgentRisk?.status, 'safe');
    assert.equal(doctor.sidecarHealth?.restarts24h, 6);

    // 验证若工作区存在 .agents/agents/custom.md 则正确亮起 4x 风险告警
    mkdirSync(join(wsDir, '.agents', 'agents'), { recursive: true });
    writeFileSync(join(wsDir, '.agents', 'agents', 'custom.md'), '# custom agent');
    const riskyAudit = runBurnAudit({
      range: '7d',
      workspaceDir: wsDir,
      homeDir,
      desktopBrainRoot: deskBrain,
      cliBrainRoot: cliBrain,
      languageServerLogPath: lsLogPath,
      dataDir,
      locale: 'en',
      nowMs
    });
    assert.equal(riskyAudit.customAgentRisk.status, 'warn');
    assert.equal(riskyAudit.primaryDriver, 'custom_agent_4x');

    // 验证总览与诊断 UI 渲染（展开态 + 中文/英文）
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const ovHtml = renderUsageOverviewSection({
      quota: { fetchedAtMs: nowMs, source: 'unavailable', lsVersion: '', endpointHost: '', state: 'available', account: { name: '', emailMasked: '', tier: '', planName: '' }, groups: [], models: [], nextResetAtMs: null },
      rich: null,
      bundle: null,
      analytics: null,
      burnAudit: audit,
      burnAuditLoading: false,
      burnAuditExpanded: true,
      activeSessionFallbackTps: null,
      activeSessionFallbackTtft: null,
      loadingAnalytics: false,
      state: { range: '7d', chartMetric: 'tokens', chartType: 'bar', selectedSeries: null, speedSortKey: 'tps', speedSortDir: 'desc', heatMetric: 'tokens', activityTab: 'requests', logQuery: '' },
      esc,
      locale: 'zh-CN'
    });
    assert.ok(ovHtml.includes('额度消耗体检'));
    assert.ok(ovHtml.includes('单步上下文水位消耗分桶'));
    assert.ok(ovHtml.includes('4x/ACP：未触发'));
    assert.ok(ovHtml.includes('Swarm'));

    const { DEFAULT_SETTINGS } = await importTsModule('src/shared/settings.ts');
    const diagHtml = renderSettingsDiagnosticsSection({
      data: {
        mode: 'dashboard',
        pluginVersion: '0.3.0',
        dataDir,
        settings: DEFAULT_SETTINGS,
        quota: { fetchedAtMs: nowMs, source: 'unavailable', lsVersion: '', endpointHost: '', state: 'available', account: { name: '', emailMasked: '', tier: '', planName: '' }, groups: [], models: [], nextResetAtMs: null },
        activeSession: null,
        conflictDoctor: doctor,
        layer2Status: { enabled: true, state: 'connected', message: 'ok', launchCommand: '', updatedAtMs: nowMs },
        complianceChecks: []
      },
      esc,
      fmtTime: () => '18:00'
    });
    assert.ok(diagHtml.includes('plugin-idle'));
    assert.ok(diagHtml.includes('Sidecar 24h 重启'));
    assert.ok(diagHtml.includes('零 4x 风险'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('P1: 端到端 MCP app_burn_audit 工具调用返回结构化报告', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-prism-mcp-burn-'));
  const mcp = startMcpScript(DIST_SERVER, dir);
  try {
    await mcp.rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } });
    const res = await mcp.rpc('tools/call', {
      name: 'app_burn_audit',
      arguments: { range: '7d', forceRefresh: true }
    });
    assert.equal(res.result?.isError, undefined);
    const sc = res.result?.structuredContent;
    assert.equal(sc?.ok, true);
    assert.equal(sc?.report?.range, '7d');
    assert.equal(sc?.report?.contextBuckets?.length, 5);
    assert.ok(Array.isArray(sc?.report?.recommendations));
  } finally {
    mcp.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
