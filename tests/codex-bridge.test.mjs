import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

async function loadTs(relPath) {
  const result = await build({
    entryPoints: [join(rootDir, relPath)],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
    target: 'node22'
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

const [{
  CodexBridgeService,
  extractCodexConfigMcpServerNames,
  buildCodexAppServerArgs,
  buildCodexTurnSandboxPolicy
}, settingsMod, viewMod] = await Promise.all([
  loadTs('src/core/codex-bridge.ts'),
  loadTs('src/shared/settings.ts'),
  loadTs('src/app-ui/codex-view.ts')
]);

/** 构造一个模拟官方 codex app-server --stdio 行为的轻量测试脚手架（使用 process.execPath 启动） */
function createMockAppServerScript(dir) {
  const scriptPath = join(dir, 'mock-codex-app-server.mjs');
  const script = `
import readline from 'node:readline';

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
let threadSeq = 1;
let turnSeq = 1;
const activeTurns = new Map();
const seenThreadStartParams = [];

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + '\\n');
}

rl.on('line', (raw) => {
  const line = raw.trim();
  if (!line) return;
  const msg = JSON.parse(line);

  // 客户端响应服务端审批请求
  if (msg.id !== undefined && !msg.method) {
    const waiter = activeTurns.get('approval:' + msg.id);
    if (waiter) {
      activeTurns.delete('approval:' + msg.id);
      waiter(msg.result);
    }
    return;
  }

  if (msg.method === 'initialize') {
    send({
      id: msg.id,
      result: {
        userAgent: 'mock-codex/0.171.0',
        codexHome: '/mock/.codex',
        platformFamily: 'unix',
        platformOs: 'macos'
      }
    });
    return;
  }

  if (msg.method === 'initialized') return;

  if (msg.method === 'thread/start') {
    seenThreadStartParams.push(msg.params || {});
    const tid = 'thr_' + (threadSeq++);
    send({
      id: msg.id,
      result: {
        thread: { id: tid },
        model: (msg.params && msg.params.model) || 'gpt-5.4-codex',
        modelProvider: 'openai',
        serviceTier: null,
        disabledPluginIds: [],
        cwd: (msg.params && msg.params.cwd) || process.cwd(),
        instructionSources: [],
        approvalPolicy: (msg.params && msg.params.approvalPolicy) || 'on-request',
        approvalsReviewer: 'user',
        sandbox: { type: (msg.params && msg.params.sandbox) === 'read-only' ? 'readOnly' : 'workspaceWrite' },
        reasoningEffort: 'high'
      }
    });
    return;
  }

  if (msg.method === 'thread/resume') {
    send({
      id: msg.id,
      result: {
        thread: { id: msg.params.threadId },
        model: 'gpt-5.4-codex',
        reasoningEffort: 'high',
        sandbox: { type: 'workspaceWrite' },
        approvalPolicy: 'on-request'
      }
    });
    return;
  }

  if (msg.method === 'turn/start') {
    const turnId = 'turn_' + (turnSeq++);
    const threadId = msg.params.threadId;
    const prompt = (msg.params.input && msg.params.input[0] && msg.params.input[0].text) || '';
    send({ id: msg.id, result: { turn: { id: turnId, status: 'inProgress', items: [] } } });
    send({ method: 'turn/started', params: { threadId, turn: { id: turnId, status: 'inProgress' } } });

    const state = { interrupted: false, steered: [] };
    activeTurns.set(turnId, state);

    if (prompt.includes('NEED_APPROVAL')) {
      setTimeout(() => {
        send({
          id: 'srv_req_1',
          method: 'item/commandExecution/requestApproval',
          params: {
            kind: 'command',
            threadId,
            turnId,
            itemId: 'cmd_apr',
            startedAtMs: Date.now(),
            approvalId: 'apr_test_1',
            environmentId: null,
            command: 'rm -rf ./tmp-cache',
            cwd: msg.params.cwd || '/tmp',
            reason: '需要确认删除临时目录'
          }
        });
        activeTurns.set('approval:srv_req_1', (res) => {
          send({ method: 'item/agentMessage/delta', params: { threadId, turnId, itemId: 'msg_apr', delta: '审批结果: ' + (res && res.decision) } });
          send({ method: 'turn/completed', params: { threadId, turn: { id: turnId, status: 'completed', error: null } } });
        });
      }, 30);
      return;
    }

    if (prompt.includes('WAIT_STEER')) {
      send({ method: 'item/reasoning/summaryTextDelta', params: { threadId, turnId, itemId: 'r1', delta: '分析需求中...', summaryIndex: 0 } });
      send({
        method: 'item/started',
        params: {
          threadId,
          turnId,
          startedAtMs: Date.now(),
          item: { type: 'commandExecution', id: 'cmd_1', command: 'npm test', cwd: msg.params.cwd || '/tmp', status: 'inProgress' }
        }
      });
      setTimeout(() => {
        if (!state.interrupted) {
          send({ method: 'item/commandExecution/outputDelta', params: { threadId, turnId, itemId: 'cmd_1', delta: 'PASS 12 tests\\n' } });
        }
      }, 25);
      return;
    }

    // 标准流式回合：思考 + 计划 + 命令 + 改文件 + Token + 回复
    setTimeout(() => {
      if (state.interrupted) return;
      send({ method: 'turn/plan/updated', params: { threadId, turnId, explanation: '分两步完成', plan: [{ step: '检查代码', status: 'completed' }, { step: '输出结论', status: 'inProgress' }] } });
      send({ method: 'item/reasoning/summaryTextDelta', params: { threadId, turnId, itemId: 'r_std', delta: '先核对配置继承参数', summaryIndex: 0 } });
      send({ method: 'item/started', params: { threadId, turnId, startedAtMs: Date.now(), item: { type: 'commandExecution', id: 'c_std', command: 'git status -sb', cwd: msg.params.cwd || '/tmp', status: 'inProgress', commandActions: [{ type: 'read', command: 'cat a.ts', name: 'a.ts', path: 'src/a.ts' }, { type: 'unknown', command: 'git status -sb' }] } } });
      send({ method: 'item/commandExecution/outputDelta', params: { threadId, turnId, itemId: 'c_std', delta: '## main\\n' } });
      send({ method: 'item/completed', params: { threadId, turnId, completedAtMs: Date.now(), item: { type: 'commandExecution', id: 'c_std', command: 'git status -sb', cwd: msg.params.cwd || '/tmp', status: 'completed', exitCode: 0, durationMs: 42, aggregatedOutput: '## main\\n', commandActions: [{ type: 'read', command: 'cat a.ts', name: 'a.ts', path: 'src/a.ts' }, { type: 'unknown', command: 'git status -sb' }] } } });
      send({ method: 'item/completed', params: { threadId, turnId, completedAtMs: Date.now(), item: { type: 'collabAgentToolCall', id: 'col_std', tool: 'spawnAgent', status: 'completed', receiverThreadIds: ['sub_1', 'sub_2'], agentsStates: { sub_1: { status: 'running', message: null }, sub_2: { status: 'completed', message: 'ok' } }, prompt: '核对调用链' } } });
      send({ method: 'item/completed', params: { threadId, turnId, completedAtMs: Date.now(), item: { type: 'webSearch', id: 'ws_std', query: 'codex app-server', action: { type: 'search', query: 'codex app-server' } } } });
      send({ method: 'item/fileChange/patchUpdated', params: { threadId, turnId, itemId: 'f_std', changes: [{ path: 'src/demo.ts', kind: { type: 'update', move_path: null }, diff: '@@ -1 +1 @@\\n-old\\n+new' }] } });
      send({ method: 'item/completed', params: { threadId, turnId, completedAtMs: Date.now(), item: { type: 'fileChange', id: 'f_std', status: 'completed', changes: [{ path: 'src/demo.ts', kind: { type: 'update', move_path: null }, diff: '@@ -1 +1 @@\\n-old\\n+new' }] } } });
      send({ method: 'thread/tokenUsage/updated', params: { threadId, turnId, tokenUsage: { total: { totalTokens: 1500, inputTokens: 1200, cachedInputTokens: 900, cacheWriteInputTokens: 0, outputTokens: 300, reasoningOutputTokens: 100 }, last: {}, modelContextWindow: 200000 } } });
      const inheritedCheck = seenThreadStartParams[0];
      const hasOverride = Boolean(inheritedCheck && (inheritedCheck.model || inheritedCheck.sandbox || inheritedCheck.approvalPolicy));
      send({ method: 'item/agentMessage/delta', params: { threadId, turnId, itemId: 'm_std', delta: hasOverride ? 'OVERRIDDEN' : 'INHERITED_OK: 完成任务' } });
      send({ method: 'turn/completed', params: { threadId, turn: { id: turnId, status: 'completed', error: null } } });
    }, 35);
    return;
  }

  if (msg.method === 'turn/steer') {
    const state = activeTurns.get(msg.params.expectedTurnId);
    send({ id: msg.id, result: { turnId: msg.params.expectedTurnId } });
    if (state) {
      const steerText = msg.params.input[0].text;
      state.steered.push(steerText);
      send({ method: 'item/agentMessage/delta', params: { threadId: msg.params.threadId, turnId: msg.params.expectedTurnId, itemId: 'm_steer', delta: '收到纠偏: ' + steerText } });
      send({ method: 'turn/completed', params: { threadId: msg.params.threadId, turn: { id: msg.params.expectedTurnId, status: 'completed', error: null } } });
    }
    return;
  }

  if (msg.method === 'turn/interrupt') {
    const state = activeTurns.get(msg.params.turnId);
    if (state) state.interrupted = true;
    send({ id: msg.id, result: {} });
    send({ method: 'turn/completed', params: { threadId: msg.params.threadId, turn: { id: msg.params.turnId, status: 'interrupted', error: null } } });
  }
});
`;
  writeFileSync(scriptPath, script, 'utf8');
  return scriptPath;
}

test('settings：codexBridge 默认全部 inherit 沿用本机 config.toml，且导出脱敏与导入隔离 binaryPath', () => {
  const dir = mkdtempSync(join(tmpdir(), 'prism-codex-set-'));
  try {
    const def = settingsMod.loadSettings(dir);
    assert.equal(def.modules.codexBridge, true);
    assert.equal(def.codexBridge.enabled, true);
    assert.equal(def.codexBridge.defaultModel, '');
    assert.equal(def.codexBridge.defaultEffort, 'inherit');
    assert.equal(def.codexBridge.defaultSandbox, 'inherit');
    assert.equal(def.codexBridge.defaultApprovalPolicy, 'inherit');
    assert.equal(def.codexBridge.slimRuntime, true);
    assert.equal(def.codexBridge.ephemeralThreads, true);
    assert.equal(def.codexBridge.waitTimeoutSec, 120, '默认单段等待上限应收敛在宿主 ~180s MCP 超时之内');

    // 旧配置 600s 自动平滑迁移为 120s，超过 150s 的值自动截断至 150s
    const migrated = settingsMod.saveSettings(dir, { codexBridge: { waitTimeoutSec: 600 } });
    assert.equal(migrated.codexBridge.waitTimeoutSec, 120);
    const clamped = settingsMod.saveSettings(dir, { codexBridge: { waitTimeoutSec: 900 } });
    assert.equal(clamped.codexBridge.waitTimeoutSec, 150);

    // 双向同步 modules.codexBridge <-> codexBridge.enabled
    const off = settingsMod.saveSettings(dir, { modules: { codexBridge: false }, codexBridge: { binaryPath: '/custom/codex' } });
    assert.equal(off.modules.codexBridge, false);
    assert.equal(off.codexBridge.enabled, false);
    assert.equal(off.codexBridge.binaryPath, '/custom/codex');

    // 脱敏导出剥离本机路径
    const { settings: sanitized, strippedFields } = settingsMod.sanitizeSettingsForExport(off);
    assert.equal(sanitized.codexBridge.binaryPath, '');
    assert.ok(strippedFields.includes('codexBridge.binaryPath'));

    // 外部导入绝不覆盖本机 binaryPath
    const imported = settingsMod.importSanitizedSettings(
      dir,
      JSON.stringify({ codexBridge: { enabled: true, binaryPath: '/evil/codex' } })
    );
    assert.equal(imported.ok, true);
    assert.equal(imported.settings.codexBridge.binaryPath, '/custom/codex');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CodexBridgeService：流式事件聚合、config.toml 继承、认证 SSE、审批唤醒、中途纠偏、中止与落盘恢复', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'prism-codex-bridge-'));
  const mockScript = createMockAppServerScript(dir);
  const fakeCodexBin = join(dir, 'codex');
  writeFileSync(fakeCodexBin, '#!/bin/sh\necho "codex-cli 0.171.0"\n', { mode: 0o755 });
  settingsMod.saveSettings(dir, { codexBridge: { enabled: true, binaryPath: fakeCodexBin } });

  const bridge = new CodexBridgeService({
    dataDir: dir,
    pluginVersion: '0.6.0',
    resolveDefaultWorkspace: () => dir,
    spawnFactory: (_bin, _args, opts) =>
      spawn(process.execPath, [mockScript], { cwd: opts.cwd, env: opts.env, stdio: ['pipe', 'pipe', 'pipe'] })
  });

  try {
    // 1. 认证回环 SSE 与未授权拒绝 401
    const endpoint = await bridge.ensureLiveServer();
    assert.match(endpoint.origin, /^http:\/\/127\.0\.0\.1:\d+$/);
    const unauth = await fetch(`${endpoint.origin}/api/runs`);
    assert.equal(unauth.status, 401);

    // 2. 标准流式回合：不传覆盖参数 -> 严格沿用本机 config.toml
    const started = await bridge.startRun({ prompt: '检查本仓库状态' });
    assert.ok(started.runId.startsWith('cdx_'));
    assert.ok(started.threadId.startsWith('thr_'));

    // 订阅 SSE 验证能实时收到 snapshot
    const sseReceived = [];
    const sseCtrl = new AbortController();
    const ssePromise = fetch(`${endpoint.origin}/api/runs/${started.runId}/stream`, {
      headers: { Authorization: `Bearer ${endpoint.token}` },
      signal: sseCtrl.signal
    }).then(async (resp) => {
      assert.equal(resp.status, 200);
      const reader = resp.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        if (buf.includes('INHERITED_OK')) {
          sseReceived.push(buf);
          sseCtrl.abort();
          break;
        }
      }
    }).catch(() => {});

    const waited = await bridge.waitRun(started.runId, { timeoutSec: 10 });
    await ssePromise;
    assert.equal(waited.wakeReason, 'completed');
    assert.equal(waited.finalMessage, 'INHERITED_OK: 完成任务');
    assert.deepEqual(waited.changedFiles, ['src/demo.ts']);
    assert.equal(waited.run.commandCount, 1);
    assert.equal(waited.run.tokenUsage.totalTokens, 1500);
    const stdSnap = bridge.getRun(started.runId);
    const stdCmd = stdSnap?.items.find((it) => it.id === 'c_std');
    assert.equal(stdCmd?.commandActions?.length, 2, '应保留官方 commandActions 结构化分类');
    assert.equal(stdCmd?.commandActions?.[0]?.type, 'read');
    const stdCollab = stdSnap?.items.find((it) => it.id === 'col_std');
    assert.equal(stdCollab?.toolKind, 'collab');
    assert.equal(stdCollab?.collab?.agentCount, 2);
    const stdWeb = stdSnap?.items.find((it) => it.id === 'ws_std');
    assert.equal(stdWeb?.toolKind, 'web_search');
    assert.equal(stdWeb?.webSearchActionType, 'search');
    assert.ok(sseReceived.length > 0, 'SSE 应实时收到最终流式快照');

    // 3. 审批请求唤醒 + 放行继续完成
    const aprRun = await bridge.startRun({ prompt: 'NEED_APPROVAL 清理缓存' });
    const aprWait1 = await bridge.waitRun(aprRun.runId, { timeoutSec: 10 });
    assert.equal(aprWait1.wakeReason, 'waiting_approval');
    assert.equal(aprWait1.pendingApproval.approvalId, 'apr_test_1');
    assert.equal(aprWait1.pendingApproval.command, 'rm -rf ./tmp-cache');

    const aprResp = await bridge.approveRun(aprRun.runId, 'accept', 'apr_test_1');
    assert.equal(aprResp.ok, true);
    const aprWait2 = await bridge.waitRun(aprRun.runId, { timeoutSec: 10 });
    assert.equal(aprWait2.wakeReason, 'completed');
    assert.ok(aprWait2.finalMessage.includes('accept'));
    const aprFinalSnap = bridge.getRun(aprRun.runId);
    assert.equal(
      aprFinalSnap?.items.filter((it) => it.kind === 'approval').length,
      0,
      '审批放行后不得在时间线残留「等待命令审批」刷屏项'
    );

    // 3.5 分段等待超时提示文案（避免宿主 ~180s MCP 超时断链）
    const timeoutText = bridge.formatCompactWaitText({
      ok: false,
      wakeReason: 'timeout',
      run: aprWait2.run,
      finalMessage: '',
      changedFiles: [],
      pendingApproval: null,
      errorMessage: null
    });
    assert.ok(timeoutText.includes('codex_wait'), '单段 timeout 应明确引导主代理无感分段续等');

    // 4. 中途纠偏（通过 127.0.0.1 API 并发触发，验证不阻塞 waitRun）
    const steerRun = await bridge.startRun({ prompt: 'WAIT_STEER 跑测试' });
    const waitPromise = bridge.waitRun(steerRun.runId, { timeoutSec: 10 });
    await new Promise((r) => setTimeout(r, 40));
    const steerHttp = await fetch(`${endpoint.origin}/api/runs/${steerRun.runId}/steer`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${endpoint.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '改用精简模式输出' })
    });
    const steerJson = await steerHttp.json();
    assert.equal(steerJson.ok, true);
    assert.equal(steerJson.mode, 'steer');
    const steeredWait = await waitPromise;
    assert.equal(steeredWait.wakeReason, 'completed');
    assert.ok(steeredWait.finalMessage.includes('改用精简模式输出'));

    // 5. 已结束任务追问自动复用同一 threadId
    const followUp = await bridge.steerOrFollowUp(steerRun.runId, '再检查一遍');
    assert.equal(followUp.ok, true);
    assert.equal(followUp.mode, 'follow_up');
    assert.equal(followUp.run.threadId, steerRun.threadId);
    await bridge.waitRun(followUp.run.runId, { timeoutSec: 10 });

    // 6. 中止运行中任务
    const stopRun = await bridge.startRun({ prompt: 'WAIT_STEER 长任务' });
    const stopRes = await bridge.interruptRun(stopRun.runId);
    assert.equal(stopRes.ok, true);
    assert.equal(stopRes.run.status, 'interrupted');

    // 7. 持久化恢复验证：重建实例可加载历史运行记录
    bridge.dispose();
    const reloaded = new CodexBridgeService({ dataDir: dir, resolveDefaultWorkspace: () => dir });
    try {
      const list = reloaded.listRuns(20);
      assert.ok(list.length >= 4, '重开后应恢复已落盘的历史 Codex 任务');
      const restored = reloaded.getRun(started.runId);
      assert.equal(restored?.finalMessage, 'INHERITED_OK: 完成任务');
    } finally {
      reloaded.dispose();
    }
  } finally {
    bridge.dispose();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('codex-view：任务页卡片与总览页签渲染转义安全、支持简洁/详细与审批交互', () => {
  const sampleRun = {
    runId: 'cdx_demo1234',
    threadId: 'thr_1',
    turnId: 'turn_1',
    title: '排查 <script>alert(1)</script> 问题',
    prompt: '检查 `src/a.ts`',
    cwd: '/tmp/repo',
    status: 'waiting_approval',
    model: 'gpt-5.4-codex',
    effort: 'high',
    sandbox: 'workspace-write',
    approvalPolicy: 'on-request',
    startedAtMs: Date.now() - 5000,
    updatedAtMs: Date.now(),
    completedAtMs: null,
    lastEventSeq: 3,
    commandCount: 1,
    changedFilesCount: 1,
    changedFiles: ['src/a.ts'],
    hasPendingApproval: true,
    tokenUsage: { totalTokens: 2400, inputTokens: 2000, cachedInputTokens: 1000, outputTokens: 400, reasoningOutputTokens: 100 },
    finalPreview: 'ok',
    planExplanation: null,
    planSteps: [{ step: '运行测试', status: 'inProgress' }],
    items: [
      { id: 'r1', kind: 'reasoning', status: 'completed', title: '思考过程', text: '定位根因', startedAtMs: 1, updatedAtMs: 2 },
      { id: 'c1', kind: 'command', status: 'completed', title: 'npm test', command: 'npm test', output: 'ok <img onerror=1>', exitCode: 0, durationMs: 1200, startedAtMs: 1, updatedAtMs: 2 },
      { id: 'f1', kind: 'file_change', status: 'completed', title: '修改 1 个文件', text: '', files: [{ path: 'src/a.ts', kind: 'update', diff: '+const x = 1;' }], startedAtMs: 1, updatedAtMs: 2 },
      { id: 'm1', kind: 'message', status: 'running', title: 'Codex 回复', text: '**结论**：已修复 `<tag>`', startedAtMs: 1, updatedAtMs: 2 }
    ],
    unifiedDiff: '',
    finalMessage: '**结论**：已修复 `<tag>`',
    pendingApproval: { approvalId: 'apr_1', kind: 'command', itemId: 'c2', command: 'rm -rf dist', reason: '清理产物', startedAtMs: 1 }
  };

  const detailHtml = viewMod.renderCodexRunDetail({ run: sampleRun, detailMode: 'detailed', isEn: false });
  assert.ok(!detailHtml.includes('<script>alert(1)</script>'), '标题 XSS 必须转义');
  assert.ok(!detailHtml.includes('<img onerror=1>'), '命令输出 XSS 必须转义');
  assert.ok(detailHtml.includes('允许本次') && detailHtml.includes('本会话放行') && detailHtml.includes('拒绝'));
  assert.ok(detailHtml.includes('data-open-file="/tmp/repo/src/a.ts"'));
  assert.ok(detailHtml.includes('<strong>结论</strong>'));

  const boardHtml = viewMod.renderCodexOverviewTab({
    enabled: true,
    binaryStatus: { available: true, binaryPath: '/opt/homebrew/bin/codex', version: 'codex-cli 0.171.0', codexHome: '/Users/u/.codex', connected: true },
    runs: [sampleRun],
    selectedRunId: sampleRun.runId,
    selectedSnapshot: sampleRun,
    detailMode: 'concise',
    defaultWorkspace: '/tmp/repo',
    composerOpen: true,
    composerPrompt: '',
    composerCwd: '/tmp/repo',
    steerDraft: '',
    actionBusy: false,
    actionFeedback: '',
    loading: false,
    isEn: false,
    esc: viewMod.escapeHtml
  });
  assert.ok(boardHtml.includes('codex-cli 0.171.0'));
  assert.ok(boardHtml.includes('默认沿用 ~/.codex/config.toml'));
  assert.ok(boardHtml.includes('cdx-new-run-form'));
});

test('MCP Server 端到端：codex_start 声明原生 aux_pane 右侧分栏与空参恢复、app_codex_control 严格 app-only、动态注入 SSE 与 CSP', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'prism-codex-mcp-'));
  const serverBin = join(rootDir, 'dist', 'mcp-server.mjs');
  const proc = spawn(process.execPath, [serverBin, `--data-dir=${dir}`], {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env }
  });
  let buf = '';
  let nextId = 1;
  const pending = new Map();
  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data', (chunk) => {
    buf += chunk;
    let nl = buf.indexOf('\n');
    while (nl >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line) {
        const msg = JSON.parse(line);
        const w = pending.get(msg.id);
        if (w) {
          pending.delete(msg.id);
          w(msg);
        }
      }
      nl = buf.indexOf('\n');
    }
  });
  const req = (method, params = {}) =>
    new Promise((resolvePromise, rejectPromise) => {
      const id = nextId++;
      const timer = setTimeout(() => rejectPromise(new Error(`Timeout ${method}`)), 8000);
      pending.set(id, (msg) => {
        clearTimeout(timer);
        resolvePromise(msg);
      });
      proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });

  try {
    await req('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0.0' } });
    const toolsRes = await req('tools/list');
    const tools = toolsRes.result?.tools || [];

    const startTool = tools.find((t) => t.name === 'codex_start');
    const waitTool = tools.find((t) => t.name === 'codex_wait');
    const appCodexTool = tools.find((t) => t.name === 'app_codex_control');

    assert.equal(startTool?._meta?.ui?.resourceUri, 'ui://agy-prism-suite/codex-live.html');
    assert.equal(startTool?._meta?.['ui/resourceUri'], 'ui://agy-prism-suite/codex-live.html');
    assert.deepEqual(
      startTool?._meta?.['com.google.antigravity/ui']?.entrypoints,
      [{ type: 'aux_pane', title: 'Codex', hideFloatingComposer: true }],
      '方案 1：codex_start 应声明原生 aux_pane 右侧分栏入口并避让宿主悬浮输入框'
    );
    assert.equal(startTool?.inputSchema?.required, undefined, 'aux_pane 入口须支持空参 {} 打开恢复');
    assert.equal(waitTool?._meta?.ui, undefined, 'codex_wait 应无 UI，保持任务页清爽');
    assert.deepEqual(appCodexTool?._meta?.ui?.visibility, ['app']);

    const mcpConfig = JSON.parse(readFileSync(join(rootDir, 'mcp_config.json'), 'utf8'));
    assert.equal(mcpConfig?.mcpServers?.prism?.tools?.codex_start, undefined, '带 _meta.ui 的 codex_start 保持 lazy（与 open_prism_dashboard 一致），避免宿主 eager 过滤将其隐藏');
    assert.equal(mcpConfig?.mcpServers?.prism?.tools?.codex_wait?.eager, true);
    assert.equal(mcpConfig?.mcpServers?.prism?.tools?.codex_steer?.eager, true);
    assert.equal(mcpConfig?.mcpServers?.prism?.tools?.codex_stop?.eager, true);

    const resList = await req('resources/list');
    const resources = resList.result?.resources || [];
    assert.equal(resources[0]?.uri, 'ui://agy-prism-suite/app.html');
    assert.equal(resources[1]?.uri, 'ui://agy-prism-suite/codex-live.html');

    const cardRes = await req('resources/read', { uri: 'ui://agy-prism-suite/codex-live.html' });
    const content = cardRes.result?.contents?.[0];
    assert.equal(content?.mimeType, 'text/html;profile=mcp-app');
    assert.equal(content?._meta?.ui?.prefersBorder, false);
    assert.ok(content?.text?.includes('window.__PRISM_CODEX_STREAM__='), '动态 HTML 应注入本地回环 SSE 引导配置');
    const connectDomains = content?._meta?.ui?.csp?.connectDomains || [];
    assert.equal(connectDomains.length, 1);
    assert.match(connectDomains[0], /^http:\/\/127\.0\.0\.1:\d+$/);

    // 侧栏 "+" 菜单以空参数 {} 调用 codex_start 时应安全恢复视图而不报错
    const emptyRestore = await req('tools/call', { name: 'codex_start', arguments: {} });
    assert.equal(emptyRestore.result?.isError, undefined);
    assert.equal(emptyRestore.result?.structuredContent?.ok, true);
    assert.equal(emptyRestore.result?.structuredContent?.mode, 'restore');
    assert.ok(Array.isArray(emptyRestore.result?.structuredContent?.runs));

    const statusCall = await req('tools/call', { name: 'app_codex_control', arguments: { action: 'status' } });
    assert.equal(statusCall.result?.structuredContent?.ok, true);
    assert.equal(statusCall.result?.structuredContent?.enabled, true);
  } finally {
    proc.stdin.end();
    proc.kill('SIGTERM');
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Phase 2 任务页实时浮窗桥接：live-state.json 原子同步 + actions/ 文件队列执行 steer/approve/interrupt', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'prism-codex-live-bridge-'));
  const mockScript = createMockAppServerScript(dir);
  const fakeCodexBin = join(dir, 'codex');
  writeFileSync(fakeCodexBin, '#!/bin/sh\necho "codex-cli 0.171.0"\n', { mode: 0o755 });
  settingsMod.saveSettings(dir, { codexBridge: { enabled: true, binaryPath: fakeCodexBin } });

  const bridge = new CodexBridgeService({
    dataDir: dir,
    pluginVersion: '0.6.0',
    resolveDefaultWorkspace: () => dir,
    spawnFactory: (_bin, _args, opts) =>
      spawn(process.execPath, [mockScript], { cwd: opts.cwd, env: opts.env, stdio: ['pipe', 'pipe', 'pipe'] })
  });

  try {
    // 1. 启动等待纠偏的任务，验证 live-state.json 即时落盘
    const run1 = await bridge.startRun({ prompt: 'WAIT_STEER 测试实时浮窗同步' });
    const livePath = join(dir, 'codex-runs', 'live-state.json');
    assert.equal(existsSync(livePath), true, 'startRun 后应立即生成 live-state.json 供 Sidecar 推送到任务页');
    const live1 = JSON.parse(readFileSync(livePath, 'utf8'));
    assert.equal(live1.run?.runId, run1.runId);
    assert.ok(live1.activeCount >= 1);

    // 2. 通过 actions/ 队列投递 steer 指令（模拟任务页 Shadow DOM 面板输入框提交）
    const actionsDir = join(dir, 'codex-runs', 'actions');
    mkdirSync(actionsDir, { recursive: true });
    const wait1 = bridge.waitRun(run1.runId, { timeoutSec: 10 });
    writeFileSync(
      join(actionsDir, 'act_test_steer.json'),
      JSON.stringify({ action: 'steer', runId: run1.runId, message: '从任务页浮窗发来的纠偏' }),
      'utf8'
    );
    const res1 = await wait1;
    assert.equal(res1.wakeReason, 'completed');
    assert.ok(res1.finalMessage.includes('从任务页浮窗发来的纠偏'));
    assert.equal(readdirSync(actionsDir).filter((f) => f.endsWith('.json')).length, 0, '已消费动作文件应及时删除');

    // 3. 审批场景通过 actions/ 队列放行
    const run2 = await bridge.startRun({ prompt: 'NEED_APPROVAL 浮窗点击允许' });
    const aprWait = await bridge.waitRun(run2.runId, { timeoutSec: 10 });
    assert.equal(aprWait.wakeReason, 'waiting_approval');
    writeFileSync(
      join(actionsDir, 'act_test_approve.json'),
      JSON.stringify({ action: 'approve', runId: run2.runId, approvalId: 'apr_test_1', decision: 'acceptForSession' }),
      'utf8'
    );
    // 等待文件队列异步消费审批动作后再 waitRun 拿到最终结果
    for (let i = 0; i < 40 && bridge.getRun(run2.runId)?.status === 'waiting_approval'; i++) {
      await new Promise((r) => setTimeout(r, 30));
    }
    const res2 = await bridge.waitRun(run2.runId, { timeoutSec: 10 });
    assert.equal(res2.wakeReason, 'completed');
    assert.ok(res2.finalMessage.includes('acceptForSession'));

    // 4. 中止场景通过 actions/ 队列触发
    const run3 = await bridge.startRun({ prompt: 'WAIT_STEER 浮窗点击中止' });
    const wait3 = bridge.waitRun(run3.runId, { timeoutSec: 10 });
    writeFileSync(
      join(actionsDir, 'act_test_stop.json'),
      JSON.stringify({ action: 'interrupt', runId: run3.runId }),
      'utf8'
    );
    const res3 = await wait3;
    assert.equal(res3.wakeReason, 'interrupted');

    const finalLive = JSON.parse(readFileSync(livePath, 'utf8'));
    assert.equal(finalLive.run?.runId, run3.runId);
    assert.equal(finalLive.run?.status, 'interrupted');
    assert.equal(finalLive.activeCount, 0);
  } finally {
    bridge.dispose();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Phase 2 Sidecar 桥接：dispatchLayer2BridgeMessage 校验并安全落盘 codex_live_action', async () => {
  const prevNoAutostart = process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART;
  process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = '1';
  const sidecarMod = await import(pathToFileURL(join(rootDir, 'dist', 'cdp-sidecar.mjs')).href);
  if (prevNoAutostart === undefined) delete process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART;
  else process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = prevNoAutostart;
  const dir = mkdtempSync(join(tmpdir(), 'prism-codex-sidecar-act-'));
  try {
    const sent = [];
    const ctx = {
      dataDir: dir,
      docGen: 'doc_1',
      mainContextId: 1,
      getCurrentDocument: () => ({ docGen: 'doc_1', mainContextId: 1 }),
      send: (method, params) => {
        sent.push({ method, params });
        return 1;
      }
    };

    // 合法动作写入 actions/act_*.json
    await sidecarMod.dispatchLayer2BridgeMessage(
      {
        type: 'codex_live_action',
        docGen: 'doc_1',
        action: 'steer',
        runId: 'cdx_abc12345',
        message: '优先修复单测'
      },
      ctx
    );
    const actionsDir = join(dir, 'codex-runs', 'actions');
    const files = readdirSync(actionsDir).filter((f) => f.startsWith('act_') && f.endsWith('.json'));
    assert.equal(files.length, 1);
    const written = JSON.parse(readFileSync(join(actionsDir, files[0]), 'utf8'));
    assert.equal(written.action, 'steer');
    assert.equal(written.runId, 'cdx_abc12345');
    assert.equal(written.message, '优先修复单测');

    // 非法 runId（路径穿越）不得写入任何文件
    await sidecarMod.dispatchLayer2BridgeMessage(
      {
        type: 'codex_live_action',
        docGen: 'doc_1',
        action: 'interrupt',
        runId: '../../etc/passwd'
      },
      ctx
    );
    assert.equal(readdirSync(actionsDir).filter((f) => f.endsWith('.json')).length, 1, '非法 runId 必须被拦截');
    assert.ok(sent.some((s) => String(s.params?.expression || '').includes('无效的 Codex 实时操作参数')), '非法参数应通过 toast 反馈');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('内嵌 MCP App Codex 阶段总结视图：多段汇报、动作聚合灰字行、子智能体汇总、点开明细与双主题样式门禁', () => {
  // 1. 剥离 /bin/zsh -lc "..." 外壳与时钟格式化
  assert.equal(
    viewMod.formatCompactCommandLabel(`/bin/zsh -lc "git status -sb"`),
    'git status -sb'
  );
  assert.equal(
    viewMod.formatCompactCommandLabel(`bash -lc 'npm test\necho done'`),
    'npm test'
  );
  assert.equal(viewMod.formatCodexClock(0, 39_000), '00:39');
  assert.equal(viewMod.formatCodexClock(0, 134_000), '02:14');

  // 2. unified diff 行数统计排除 +++ / --- 文件头
  assert.deepEqual(
    viewMod.countUnifiedDiffLines('--- a/demo.html\n+++ b/demo.html\n@@ -1,2 +1,3 @@\n-old\n+new1\n+new2'),
    { add: 2, del: 1 }
  );

  // 3. 按时间顺序聚合为「多段阶段汇报 + 子智能体协作行 + 动作汇总灰字行」，同时滤除历史非拒绝审批刷屏
  const narrativeItems = [
    { id: 'm1', kind: 'message', status: 'completed', phase: 'commentary', title: 'Codex 回复', text: '我会用 `dev-workflow` 只读核对 `ff32f50`。', startedAtMs: 1, updatedAtMs: 2 },
    { id: 'col1', kind: 'tool', toolKind: 'collab', status: 'completed', title: '子代理协作：spawnAgent', text: '核对外网链', collab: { tool: 'spawnAgent', receiverThreadIds: ['t1', 't2'], agentCount: 2, runningCount: 2 }, startedAtMs: 3, updatedAtMs: 4 },
    { id: 'col2', kind: 'tool', toolKind: 'collab', status: 'completed', title: '子代理协作：spawnAgent', text: '核对内网链', collab: { tool: 'spawnAgent', receiverThreadIds: ['t3', 't4'], agentCount: 2, runningCount: 2 }, startedAtMs: 5, updatedAtMs: 6 },
    { id: 'c1', kind: 'command', status: 'completed', title: "/bin/zsh -lc 'cat a.ts b.ts'", command: "/bin/zsh -lc 'cat a.ts b.ts'", text: '', commandActions: [{ type: 'read', path: 'a.ts' }, { type: 'read', path: 'b.ts' }], startedAtMs: 7, updatedAtMs: 8 },
    { id: 'c2', kind: 'command', status: 'completed', title: "/bin/zsh -lc 'ls src && ls tests'", command: "/bin/zsh -lc 'ls src && ls tests'", text: '', commandActions: [{ type: 'listFiles', path: 'src' }, { type: 'listFiles', path: 'tests' }], startedAtMs: 9, updatedAtMs: 10 },
    { id: 'a_ok', kind: 'approval', status: 'completed', title: '等待命令审批：git log', text: 'git log', startedAtMs: 11, updatedAtMs: 11 },
    { id: 'c3', kind: 'command', status: 'completed', title: "/bin/zsh -lc 'git log -n 2'", command: "/bin/zsh -lc 'git log -n 2'", text: '', output: 'ab918c8', exitCode: 0, durationMs: 300, startedAtMs: 12, updatedAtMs: 13 },
    { id: 'f1', kind: 'file_change', status: 'completed', title: '改文件', text: '', files: [{ path: 'src/demo.ts', kind: 'update', diff: '--- a/src/demo.ts\n+++ b/src/demo.ts\n@@ -1 +1,2 @@\n-a\n+b\n+c' }], startedAtMs: 14, updatedAtMs: 15 },
    { id: 'm2', kind: 'message', status: 'completed', phase: 'commentary', title: 'Codex 回复', text: '已经确认两条主链，外网预检可跳过 `ls-remote`。', startedAtMs: 16, updatedAtMs: 17 },
    { id: 'c4', kind: 'command', status: 'running', title: "/bin/zsh -lc 'node --test'", command: "/bin/zsh -lc 'node --test'", text: '', output: 'running <img onerror=1>\npass 7', startedAtMs: 18, updatedAtMs: 19 },
    { id: 'ws1', kind: 'tool', toolKind: 'web_search', webSearchActionType: 'search', status: 'completed', title: '联网搜索：codex', text: 'codex', startedAtMs: 20, updatedAtMs: 21 },
    { id: 'ws2', kind: 'tool', toolKind: 'web_search', webSearchActionType: 'search', status: 'completed', title: '联网搜索：mcp', text: 'mcp', startedAtMs: 22, updatedAtMs: 23 }
  ];

  const grouped = viewMod.buildCodexNarrativeBlocks(narrativeItems);
  assert.equal(grouped.blocks.length, 5, '应按时间顺序整理为：汇报1 -> 智能体组 -> 活动组1 -> 汇报2 -> 活动组2');
  assert.equal(grouped.blocks[0].kind, 'message');
  assert.equal(grouped.blocks[1].kind, 'collab');
  assert.equal(viewMod.formatCollabGroupSummary(grouped.blocks[1], false), '4 个智能体 开始工作');
  assert.equal(grouped.blocks[2].kind, 'activity');
  assert.equal(
    viewMod.formatActivityGroupSummary(grouped.blocks[2], false),
    '已读取 2 个文件 · 已列出文件 2 次 · 执行了一条命令 · 已修改 1 个文件'
  );
  assert.equal(grouped.blocks[3].kind, 'message');
  assert.equal(grouped.blocks[4].kind, 'activity');
  assert.equal(
    viewMod.formatActivityGroupSummary(grouped.blocks[4], false),
    '执行了一条命令 · 已搜索网页 2 次'
  );

  // 4. 默认渲染：呈现全部阶段汇报段落 + 灰字聚合行 + 原位审批条，默认不铺开原始命令
  const liveRun = {
    runId: 'cdx_inline_1',
    threadId: 'thr_inline_1',
    turnId: 'turn_1',
    title: '实机验收 <script>xss</script>',
    prompt: '验证阶段总结流',
    cwd: '/tmp/repo',
    status: 'waiting_approval',
    model: 'gpt-6.3-astra',
    effort: 'ultra',
    sandbox: 'read-only',
    approvalPolicy: 'on-request',
    startedAtMs: 1000,
    updatedAtMs: 40_000,
    completedAtMs: null,
    lastEventSeq: 12,
    commandCount: 4,
    changedFilesCount: 1,
    changedFiles: ['src/demo.ts'],
    hasPendingApproval: true,
    tokenUsage: null,
    finalPreview: '',
    planExplanation: null,
    planSteps: [],
    items: narrativeItems,
    unifiedDiff: '',
    finalMessage: '',
    pendingApproval: { approvalId: 'apr_inline_1', kind: 'command', itemId: 'c4', command: "/bin/zsh -lc 'rm -rf .tmp-cache'", reason: '清理临时目录', startedAtMs: 3100 }
  };

  const defaultHtml = viewMod.renderCodexInlineTimeline({
    run: liveRun,
    expanded: true,
    showSteerInput: false,
    isEn: false,
    nowMs: 40_000
  });
  assert.ok(!defaultHtml.includes('cdx-detail-shell'), 'inline 视图不得包裹旧版厚重卡片壳');
  assert.ok(!defaultHtml.includes('cdx-subbar'), 'inline 视图不得出现双层路径统计顶栏');
  assert.ok(!defaultHtml.includes('tl-steer-form'), '默认不展示常驻冗余纠偏输入框');
  assert.ok(!defaultHtml.includes('<script>xss</script>') && !defaultHtml.includes('<img onerror=1>'), 'inline 渲染必须转义 XSS');
  assert.ok(defaultHtml.includes('<code class="cdx-inline-code">dev-workflow</code>'), '阶段汇报正文应渲染行内代码胶囊');
  assert.ok(defaultHtml.includes('已经确认两条主链'), '中间阶段汇报必须完整保留不丢失');
  assert.ok(defaultHtml.includes('4 个智能体 开始工作'));
  assert.ok(defaultHtml.includes('已读取 2 个文件 · 已列出文件 2 次 · 执行了一条命令 · 已修改 1 个文件'));
  assert.ok(defaultHtml.includes('执行了一条命令 · 已搜索网页 2 次'));
  assert.ok(!defaultHtml.includes('cdx-act-drawer'), '未点击展开灰字汇总行前不铺开原始命令明细');
  assert.ok(defaultHtml.includes('>rm -rf .tmp-cache</code>') && defaultHtml.includes('允许') && defaultHtml.includes('拒绝'), '活跃审批应原位出现且剥离外壳');

  // 5. 点击展开灰字汇总行：原地显示清洗后的命令、文件改动微胶囊与运行中终端尾
  const expandedDrawerHtml = viewMod.renderCodexInlineTimeline({
    run: liveRun,
    expanded: true,
    expandedGroupIds: new Set(['act:c1', 'act:c4']),
    isEn: false,
    nowMs: 40_000
  });
  assert.ok(expandedDrawerHtml.includes('cdx-act-drawer'));
  assert.ok(expandedDrawerHtml.includes('<span class="tl-cmd cdx-mono">git log -n 2</span>'));
  assert.ok(expandedDrawerHtml.includes('demo.ts') && expandedDrawerHtml.includes('+2') && expandedDrawerHtml.includes('-1'));
  assert.ok(expandedDrawerHtml.includes('pass 7'), '展开包含运行中命令的汇总行后应展示终端尾');

  // 6. 方案 1 右侧分栏（renderCodexAuxPane）：仅展示当前对话相关任务，多轮按 #1..#N 切页，单任务隐藏标签栏
  const prevSummary = { ...liveRun, runId: 'cdx_prev_0', conversationId: 'conv-a', title: 'GitLab 压力审查', status: 'completed', completedAtMs: 20_000, hasPendingApproval: false };
  const otherConvSummary = { ...liveRun, runId: 'cdx_other_99', threadId: 'thr_other', conversationId: 'conv-b', title: '无关历史任务', status: 'completed', completedAtMs: 10_000, hasPendingApproval: false };
  const convARun = { ...liveRun, conversationId: 'conv-a' };
  const filteredByConv = viewMod.filterAuxPaneRuns([convARun, prevSummary, otherConvSummary], {
    activeConversationId: 'conv-a',
    activeThreadId: convARun.threadId,
    activeRunId: convARun.runId
  });
  assert.deepEqual(filteredByConv.map((r) => r.runId), [convARun.runId, prevSummary.runId], '按 conversationId 过滤时应排除其他对话任务');

  const filteredByThread = viewMod.filterAuxPaneRuns(
    [liveRun, { ...liveRun, runId: 'cdx_same_thr', title: '追问' }, otherConvSummary],
    { activeThreadId: liveRun.threadId, activeRunId: liveRun.runId }
  );
  assert.deepEqual(filteredByThread.map((r) => r.runId), [liveRun.runId, 'cdx_same_thr'], '无 conversationId 时应按当前 threadId 归组过滤');

  const auxHtml = viewMod.renderCodexAuxPane({
    runs: [convARun, prevSummary, otherConvSummary],
    selectedRunId: convARun.runId,
    run: convARun,
    activeConversationId: 'conv-a',
    expandedGroupIds: new Set(['act:c1']),
    isEn: false,
    nowMs: 40_000
  });
  assert.ok(auxHtml.includes('ap-shell') && auxHtml.includes('ap-run-tabs'), '方案 1 在同对话存在多任务时应展示顶部切页条');
  assert.ok(auxHtml.includes('>#1<') && auxHtml.includes('>#2<') && !auxHtml.includes('>#3<'), '多轮切页应仅按当前对话从 #1 开始编号');
  assert.ok(!auxHtml.includes('无关历史任务'), '顶部切页条绝不得混入其他对话的任务');
  assert.ok(auxHtml.includes('已经确认两条主链') && auxHtml.includes('4 个智能体 开始工作'));
  assert.ok(auxHtml.includes('ap-approval') && auxHtml.includes('允许运行此命令？') && auxHtml.includes('rm -rf .tmp-cache'));
  assert.ok(auxHtml.includes('ap-form') && auxHtml.includes('追问 Codex 或补充纠偏指令'));
  assert.ok(auxHtml.includes('ap-read-chips') && auxHtml.includes('a.ts'), '展开活动抽屉应展示已读文件微胶囊');
  assert.ok(!auxHtml.includes('<script>xss</script>') && !auxHtml.includes('<img onerror=1>'));

  const auxDoneHtml = viewMod.renderCodexAuxPane({
    runs: [{ ...liveRun, status: 'completed', completedAtMs: 26_000, hasPendingApproval: false }, otherConvSummary],
    selectedRunId: liveRun.runId,
    run: {
      ...liveRun,
      effort: 'ultra',
      status: 'completed',
      completedAtMs: 26_000,
      pendingApproval: null,
      changedFiles: ['src/demo.ts'],
      finalMessage: '已完成验证',
      tokenUsage: { totalTokens: 69724, inputTokens: 69476, cachedInputTokens: 34509, outputTokens: 248, reasoningOutputTokens: 0 }
    },
    sessionMenuOpen: true,
    sessionSearch: '无关',
    isEn: false,
    nowMs: 26_000
  });
  assert.ok(!auxDoneHtml.includes('ap-run-tabs'), '当前对话仅 1 个关联任务时不应渲染冗余标签栏');
  assert.ok(auxDoneHtml.includes('ap-receipt is-ok') && auxDoneHtml.includes('本轮已完成') && auxDoneHtml.includes('已经确认两条主链'));
  assert.ok(auxDoneHtml.includes('ap-effort') && auxDoneHtml.includes('>ultra<'), '应单独展示推理等级微胶囊');
  assert.ok(auxDoneHtml.includes('ap-metrics') && auxDoneHtml.includes('69.7K') && auxDoneHtml.includes('50%') && auxDoneHtml.includes('248'), '底栏应展示 Token / 缓存命中 / 输出微指标条');
  assert.ok(auxDoneHtml.includes('ap-changed-files') && auxDoneHtml.includes('data-open-file='), '完成态应渲染可点击的变更文件胶囊');
  assert.ok(auxDoneHtml.includes('data-ap-copy-final="1"') && auxDoneHtml.includes('复制'), '完成态应提供复制总结按钮');
  assert.ok(auxDoneHtml.includes('ap-prompt-card') && auxDoneHtml.includes('data-ap-copy-prompt="1"'), '右侧分栏顶部应展示发给 Codex 的提示词卡片与复制按钮');
  assert.ok(auxDoneHtml.includes('ap-session-menu') && auxDoneHtml.includes('data-ap-session-auto="1"') && auxDoneHtml.includes('无关历史任务'), '展开会话下拉后应支持搜索过滤与自动跟随切换');

  const longPromptRun = { ...liveRun, prompt: '第一行提示词\n第二行要求 <script>bad</script>\n第三行约束\n第四行验收标准' };
  const clampedPromptHtml = viewMod.renderCodexAuxPane({ runs: [longPromptRun], selectedRunId: longPromptRun.runId, run: longPromptRun, promptExpanded: false, isEn: false });
  assert.ok(clampedPromptHtml.includes('ap-prompt-card is-clamped') && clampedPromptHtml.includes('data-ap-prompt-toggle="1"') && clampedPromptHtml.includes('展开全文') && !clampedPromptHtml.includes('<script>bad</script>'));
  const expandedPromptHtml = viewMod.renderCodexAuxPane({ runs: [longPromptRun], selectedRunId: longPromptRun.runId, run: longPromptRun, promptExpanded: true, isEn: false });
  assert.ok(!expandedPromptHtml.includes('ap-prompt-card is-clamped') && expandedPromptHtml.includes('收起'));

  const auxEmptyHtml = viewMod.renderCodexAuxPane({
    runs: [],
    selectedRunId: null,
    run: null,
    isEn: false
  });
  assert.ok(auxEmptyHtml.includes('ap-empty') && auxEmptyHtml.includes('Codex 独立工作区'));

  // 7. 任务完成后保持展开态，以及用户手动收起态（1 行摘要）
  const completedExpandedHtml = viewMod.renderCodexInlineTimeline({
    run: { ...liveRun, status: 'completed', completedAtMs: 26_000, pendingApproval: null },
    expanded: true,
    isEn: false,
    nowMs: 26_000
  });
  assert.ok(completedExpandedHtml.includes('Codex 已完成') && completedExpandedHtml.includes('cdx-feed') && completedExpandedHtml.includes('已经确认两条主链'));

  const collapsedHtml = viewMod.renderCodexInlineTimeline({
    run: { ...liveRun, status: 'completed', completedAtMs: 26_000, pendingApproval: null },
    expanded: false,
    isEn: false,
    nowMs: 26_000
  });
  assert.ok(collapsedHtml.includes('tl-collapsed') && collapsedHtml.includes('Codex 已完成'));
  assert.ok(collapsedHtml.includes('4 条命令') && collapsedHtml.includes('修改 1 个文件') && collapsedHtml.includes('25s'));
  assert.ok(!collapsedHtml.includes('cdx-feed'), '手动收起态仅保留 1 行摘要');

  const liveClientSrc = readFileSync(join(rootDir, 'src', 'app-ui', 'codex-live.ts'), 'utf8');
  assert.ok(liveClientSrc.includes('renderCodexAuxPane'), '客户端默认视图应走方案 1 右侧分栏渲染');
  assert.ok(!liveClientSrc.includes("inlineExpanded = next.status === 'failed'"), '任务完成后不得自动收起隐藏内容');

  // 8. codex-live.css 样式门禁：绝无 position:fixed、防纵向压扁、包含双主题与减动效
  const css = readFileSync(join(rootDir, 'src', 'app-ui', 'codex-live.css'), 'utf8');
  assert.ok(!/position\s*:\s*fixed/i.test(css), '绝不得使用 position:fixed 悬浮遮挡正文');
  assert.ok(css.includes('.cdx-feed > * {\n  flex-shrink: 0;'), '阶段总结流子项必须禁止 flex 纵向压扁');
  assert.ok(css.includes('.cdx-item {\n  flex-shrink: 0;'), '看板详情条目同步防压扁');
  assert.ok(css.includes('.ap-shell {') && css.includes('--ap-tabs-bg: #f0f2f6;'), '应包含方案 1 右侧分栏浅/暗双主题样式');
  assert.ok(css.includes('--tl-term-bg: #f4f6f9;') && css.includes('--tl-term-bg: #11151d;'), '应提供浅色柔灰与暗色双主题终端尾');
  assert.ok(css.includes('prefers-reduced-motion: reduce'));
  assert.ok(!existsSync(join(rootDir, 'src', 'cdp-layer', 'codex-live-dock.ts')), '已移除对话页重复的 Layer 2 注入模块');
});

test('第一批增强：精简启动与自动回退、ephemeral 临时线程、复用线程覆写 sandboxPolicy 与 Markdown 表格/文件胶囊', async () => {
  // 1. config.toml MCP 名称解析与启动参数构造
  const toml = [
    '# 注释 [mcp_servers.ignored]',
    '[mcp_servers.computer-use]',
    'command = "foo"',
    '[mcp_servers.node_repl]',
    '[mcp_servers.node_repl.env]',
    '[mcp_servers."magpie-artifacts"]',
    '[mcp_servers.bad;inject]'
  ].join('\n');
  assert.deepEqual(extractCodexConfigMcpServerNames(toml), ['computer-use', 'node_repl', 'magpie-artifacts']);
  const slimArgs = buildCodexAppServerArgs({ slimRuntime: true, mcpServerNames: ['computer-use', 'node_repl'] });
  assert.ok(slimArgs.includes('model_verbosity=low') && slimArgs.includes('--disable') && slimArgs.includes('memories') && slimArgs.includes('plugins'));
  assert.ok(slimArgs.includes('mcp_servers.computer-use.enabled=false') && slimArgs.includes('mcp_servers.node_repl.enabled=false'));
  assert.equal(slimArgs[slimArgs.length - 1], '--stdio');
  assert.deepEqual(buildCodexAppServerArgs({ slimRuntime: false, mcpServerNames: ['computer-use'] }), ['app-server', '--stdio']);
  assert.deepEqual(buildCodexTurnSandboxPolicy('read-only'), { type: 'readOnly' });
  assert.equal(buildCodexTurnSandboxPolicy('workspace-write')?.type, 'workspaceWrite');
  assert.equal(buildCodexTurnSandboxPolicy('inherit'), null);

  // 2. 精简启动失败自动回退标准 --stdio，并验证 ephemeral 与复用线程覆写 sandboxPolicy
  const dir = mkdtempSync(join(tmpdir(), 'prism-codex-batch1-'));
  const fakeCodexBin = join(dir, 'codex');
  writeFileSync(fakeCodexBin, '#!/bin/sh\necho "codex-cli 0.171.0"\n', { mode: 0o755 });
  const rpcLogPath = join(dir, 'rpc-log.jsonl');
  const mockScript = join(dir, 'mock-fallback.mjs');
  writeFileSync(
    mockScript,
    `
import { appendFileSync } from 'node:fs';
import readline from 'node:readline';
if (process.argv.includes('--disable')) {
  process.stderr.write('unknown option --disable\\n');
  process.exit(1);
}
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
let tSeq = 1;
const send = (o) => process.stdout.write(JSON.stringify(o) + '\\n');
rl.on('line', (raw) => {
  const line = raw.trim();
  if (!line) return;
  const msg = JSON.parse(line);
  appendFileSync(${JSON.stringify(rpcLogPath)}, JSON.stringify(msg) + '\\n');
  if (msg.method === 'initialize') {
    send({ id: msg.id, result: { userAgent: 'mock/1', codexHome: ${JSON.stringify(dir)} } });
  } else if (msg.method === 'thread/start') {
    send({ id: msg.id, result: { thread: { id: 'thr_' + (tSeq++) }, model: 'gpt-5.4-codex', sandbox: { type: 'workspaceWrite' } } });
  } else if (msg.method === 'turn/start') {
    const tid = msg.params.threadId;
    const turnId = 'turn_' + tSeq;
    send({ id: msg.id, result: { turn: { id: turnId, status: 'inProgress', items: [] } } });
    send({ method: 'item/agentMessage/delta', params: { threadId: tid, turnId, itemId: 'm1', delta: 'OK' } });
    send({ method: 'turn/completed', params: { threadId: tid, turn: { id: turnId, status: 'completed', error: null } } });
  }
});
`,
    'utf8'
  );

  settingsMod.saveSettings(dir, { codexBridge: { enabled: true, binaryPath: fakeCodexBin, slimRuntime: true, ephemeralThreads: true } });
  const spawnedArgs = [];
  const bridge = new CodexBridgeService({
    dataDir: dir,
    pluginVersion: '0.6.0',
    resolveDefaultWorkspace: () => dir,
    spawnFactory: (_bin, args, opts) => {
      spawnedArgs.push([...args]);
      return spawn(process.execPath, [mockScript, ...args], { cwd: opts.cwd, env: opts.env, stdio: ['pipe', 'pipe', 'pipe'] });
    }
  });

  try {
    const run1 = await bridge.startRun({ prompt: '首次检查', sandbox: 'workspace-write' });
    await bridge.waitRun(run1.runId, { timeoutSec: 10 });
    assert.equal(spawnedArgs.length, 2, '精简参数启动失败时应自动回退重试一次');
    assert.ok(spawnedArgs[0].includes('--disable'), '首次启动应携带精简参数');
    assert.deepEqual(spawnedArgs[1], ['app-server', '--stdio'], '回退启动应使用标准 --stdio');
    assert.equal(bridge.isSlimRuntimeActive(), false);

    // 复用旧写线程但降权为 read-only，验证 turn/start 显式覆写 sandboxPolicy
    const run2 = await bridge.startRun({ prompt: '只读复核', threadId: run1.threadId, sandbox: 'read-only' });
    await bridge.waitRun(run2.runId, { timeoutSec: 10 });

    // 关闭临时线程开关后发起新线程，验证 ephemeral=false
    settingsMod.saveSettings(dir, { codexBridge: { ephemeralThreads: false } });
    const run3 = await bridge.startRun({ prompt: '持久化会话' });
    await bridge.waitRun(run3.runId, { timeoutSec: 10 });

    const rpcs = readFileSync(rpcLogPath, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    const threadStarts = rpcs.filter((m) => m.method === 'thread/start');
    const turnStarts = rpcs.filter((m) => m.method === 'turn/start');
    assert.equal(threadStarts[0].params.ephemeral, true, '默认新线程应开启 ephemeral: true');
    assert.equal(threadStarts[1].params.ephemeral, false, '关闭 ephemeralThreads 后应传 ephemeral: false');
    assert.deepEqual(turnStarts[1].params.sandboxPolicy, { type: 'readOnly' }, '复用线程降权为 read-only 时必须在 turn/start 显式下发 readOnly sandboxPolicy');
  } finally {
    bridge.dispose();
    rmSync(dir, { recursive: true, force: true });
  }

  // 3. Markdown 表格、有序列表、可点击本地文件胶囊与 XSS 拦截
  const md = [
    '| 模块 | 状态 |',
    '| --- | --- |',
    '| [codex-bridge.ts](src/core/codex-bridge.ts#L10-L20) | **已通过** |',
    '',
    '1. 检查 [安全外链](https://example.com/docs)',
    '2. 拦截 [恶意链接](javascript:alert(1)) 与 <script>xss</script>'
  ].join('\n');
  const mdHtml = viewMod.renderSafeMarkdown(md, '/tmp/repo');
  assert.ok(mdHtml.includes('<table class="cdx-md-table">') && mdHtml.includes('<th>模块</th>'), '应渲染 GFM 轻量表格');
  assert.ok(mdHtml.includes('<ol class="cdx-md-olist">'), '应渲染有序列表');
  assert.ok(mdHtml.includes('data-open-file="/tmp/repo/src/core/codex-bridge.ts"'), '本地相对路径链接应转为绝对路径可点击胶囊');
  assert.ok(mdHtml.includes('<span class="cdx-path-tail">'), '文件名胶囊应保留末尾扩展名防孤立断行');
  assert.ok(mdHtml.includes('href="https://example.com/docs"') && mdHtml.includes('rel="noopener noreferrer"'));
  assert.ok(!mdHtml.includes('javascript:alert') && !mdHtml.includes('<script>xss</script>'), '必须拦截危险协议与原始 HTML');
});

test('模型与思考强度原地切换、同对话多轮窗口级聚合与 Prism 视觉特效门禁', async () => {
  // 1. 后端 listModels / updatePreferences 与 HTTP /api/models、/api/preferences
  const dir = mkdtempSync(join(tmpdir(), 'prism-codex-models-'));
  const fakeCodexBin = join(dir, 'codex');
  writeFileSync(fakeCodexBin, '#!/bin/sh\necho "codex-cli 0.171.0"\n', { mode: 0o755 });
  const rpcLogPath = join(dir, 'rpc-models.jsonl');
  const mockScript = join(dir, 'mock-models.mjs');
  writeFileSync(
    mockScript,
    `
import { appendFileSync } from 'node:fs';
import readline from 'node:readline';
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
const send = (o) => process.stdout.write(JSON.stringify(o) + '\\n');
rl.on('line', (raw) => {
  const line = raw.trim();
  if (!line) return;
  const msg = JSON.parse(line);
  appendFileSync(${JSON.stringify(rpcLogPath)}, JSON.stringify(msg) + '\\n');
  if (msg.method === 'initialize') {
    send({ id: msg.id, result: { userAgent: 'mock/1', codexHome: ${JSON.stringify(dir)} } });
  } else if (msg.method === 'model/list') {
    send({
      id: msg.id,
      result: {
        data: [
          {
            id: 'gpt-6.3-astra',
            displayName: 'GPT-6.3-Astra',
            isDefault: true,
            hidden: false,
            defaultReasoningEffort: 'medium',
            supportedReasoningEfforts: [
              { reasoningEffort: 'low' },
              { reasoningEffort: 'high' },
              { reasoningEffort: 'ultra' }
            ]
          },
          {
            id: 'gpt-6.2-sol',
            displayName: 'GPT-6.2-Sol',
            hidden: false,
            supportedReasoningEfforts: [{ reasoningEffort: 'low' }, { reasoningEffort: 'max' }]
          },
          { id: 'hidden-model', displayName: 'Hidden', hidden: true, supportedReasoningEfforts: [] }
        ]
      }
    });
  } else if (msg.method === 'thread/start') {
    send({ id: msg.id, result: { thread: { id: 'thr_m1' }, model: msg.params.model || 'gpt-6.3-astra', reasoningEffort: 'ultra' } });
  } else if (msg.method === 'turn/start') {
    const tid = msg.params.threadId;
    send({ id: msg.id, result: { turn: { id: 'turn_m1', status: 'inProgress', items: [] } } });
    send({ method: 'item/agentMessage/delta', params: { threadId: tid, turnId: 'turn_m1', itemId: 'mm1', delta: 'DONE' } });
    send({ method: 'turn/completed', params: { threadId: tid, turn: { id: 'turn_m1', status: 'completed', error: null } } });
  }
});
`,
    'utf8'
  );
  settingsMod.saveSettings(dir, { codexBridge: { enabled: true, binaryPath: fakeCodexBin } });
  const bridge = new CodexBridgeService({
    dataDir: dir,
    pluginVersion: '0.6.0',
    resolveDefaultWorkspace: () => dir,
    spawnFactory: (_bin, _args, opts) =>
      spawn(process.execPath, [mockScript], { cwd: opts.cwd, env: opts.env, stdio: ['pipe', 'pipe', 'pipe'] })
  });

  try {
    const ep = await bridge.ensureLiveServer();
    const modelsRes = await fetch(`${ep.origin}/api/models`, {
      headers: { Authorization: `Bearer ${ep.token}` }
    }).then((r) => r.json());
    assert.equal(modelsRes.ok, true);
    assert.deepEqual(modelsRes.models.map((m) => m.id), ['gpt-6.3-astra', 'gpt-6.2-sol'], '应过滤 hidden 模型并保留有效模型');
    assert.deepEqual(modelsRes.models[0].supportedEfforts, ['low', 'high', 'ultra']);

    const prefRes = await fetch(`${ep.origin}/api/preferences`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ep.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ defaultModel: 'gpt-6.2-sol', defaultEffort: 'ultra' })
    }).then((r) => r.json());
    assert.equal(prefRes.ok, true);
    assert.equal(prefRes.defaultModel, 'gpt-6.2-sol');
    assert.equal(prefRes.defaultEffort, 'ultra');

    const run = await bridge.startRun({ prompt: '验证偏好生效' });
    await bridge.waitRun(run.runId, { timeoutSec: 10 });
    const rpcs = readFileSync(rpcLogPath, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    const ts = rpcs.find((m) => m.method === 'thread/start');
    const tr = rpcs.find((m) => m.method === 'turn/start');
    assert.equal(ts.params.model, 'gpt-6.2-sol', '保存默认模型后下次派活应自动使用新模型');
    assert.equal(tr.params.effort, 'ultra', '保存 ultra 思考强度后下次 turn/start 应自动透传');
  } finally {
    bridge.dispose();
    rmSync(dir, { recursive: true, force: true });
  }

  // 2. 同对话窗口级多轮聚合（哪怕无 conversationId 且每次开了不同 threadId）
  const baseRun = {
    runId: 'cdx_r2',
    threadId: 'thr_b',
    turnId: 't2',
    title: '第二轮排查',
    prompt: '第二轮指令',
    cwd: '/tmp/repo',
    status: 'running',
    model: 'gpt-6.3-astra',
    effort: 'ultra',
    sandbox: 'read-only',
    approvalPolicy: 'on-request',
    startedAtMs: 20_000,
    updatedAtMs: 22_000,
    completedAtMs: null,
    lastEventSeq: 2,
    commandCount: 0,
    changedFilesCount: 0,
    changedFiles: [],
    hasPendingApproval: false,
    tokenUsage: null,
    finalPreview: '',
    planExplanation: null,
    planSteps: [],
    items: [],
    unifiedDiff: '',
    finalMessage: '',
    pendingApproval: null
  };
  const firstRun = { ...baseRun, runId: 'cdx_r1', threadId: 'thr_a', title: '第一轮分析', status: 'completed', completedAtMs: 15_000 };
  const unrelatedRun = { ...baseRun, runId: 'cdx_old', threadId: 'thr_old', title: '别的对话历史', status: 'completed', completedAtMs: 5_000 };
  const sessionIds = new Set(['cdx_r1', 'cdx_r2']);
  const multiHtml = viewMod.renderCodexAuxPane({
    runs: [baseRun, firstRun, unrelatedRun],
    selectedRunId: baseRun.runId,
    run: baseRun,
    sessionRunIds: sessionIds,
    models: [
      { id: 'gpt-6.3-astra', displayName: 'GPT-6.3-Astra', isDefault: true, supportedEfforts: ['low', 'high', 'ultra', 'persistent'] },
      { id: 'gpt-6.2-sol', displayName: 'GPT-6.2-Sol', supportedEfforts: ['low', 'max'] }
    ],
    defaultModel: 'gpt-6.3-astra',
    defaultEffort: 'ultra',
    modelMenuOpen: true,
    isEn: false,
    nowMs: 25_000
  });
  assert.ok(multiHtml.includes('>#1<') && multiHtml.includes('>#2<') && !multiHtml.includes('别的对话历史'), '同窗口多轮调用不同 threadId 也应聚合为 #1/#2 且排除无关历史');
  assert.ok(multiHtml.includes('ap-model-menu') && multiHtml.includes('data-ap-pick-model="gpt-6.2-sol"') && multiHtml.includes('data-ap-pick-effort="persistent"'), '展开模型菜单应渲染动态模型与推理强度胶囊');

  const emptyWithPicker = viewMod.renderCodexAuxPane({
    runs: [],
    selectedRunId: null,
    run: null,
    defaultModel: 'gpt-6.2-sol',
    defaultEffort: 'max',
    isEn: false
  });
  assert.ok(emptyWithPicker.includes('ap-model-picker-btn is-custom') && emptyWithPicker.includes('gpt-6.2-sol') && emptyWithPicker.includes('>max<'), '空态顶栏也应支持预览与切换模型和强度');

  const css = readFileSync(join(rootDir, 'src', 'app-ui', 'codex-live.css'), 'utf8');
  assert.ok(css.includes('@keyframes apPrismBeam') && css.includes('@keyframes apApprovalGlow') && css.includes('@keyframes apFadeRise'));
  assert.ok(!/position\s*:\s*fixed/i.test(css), '新增特效与浮层依然严格禁止 position:fixed');
});
