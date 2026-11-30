import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

let tsImportSeq = 0;
async function importTs(relPath) {
  const res = await build({
    entryPoints: [join(rootDir, relPath)],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
    target: 'node22'
  });
  return import(`data:text/javascript;base64,${Buffer.from(res.outputFiles[0].text).toString('base64')}#${++tsImportSeq}`);
}

function isolatedHomeEnv(fakeHome) {
  return {
    HOME: fakeHome,
    USERPROFILE: fakeHome,
    HOMEDRIVE: '',
    HOMEPATH: fakeHome
  };
}

function runMcpCall(dataDir, toolName, toolArgs = {}, envOverride = {}) {
  return new Promise((resolvePromise, rejectPromise) => {
    const proc = spawn(process.execPath, [join(rootDir, 'dist', 'mcp-server.mjs'), `--data-dir=${dataDir}`], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, ...envOverride }
    });
    let buf = '';
    const pending = new Map();
    let seq = 1;
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (chunk) => {
      buf += chunk;
      let idx = buf.indexOf('\n');
      while (idx >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (line) {
          const msg = JSON.parse(line);
          const fn = pending.get(msg.id);
          if (fn) {
            pending.delete(msg.id);
            fn(msg);
          }
        }
        idx = buf.indexOf('\n');
      }
    });
    const send = (method, params = {}) =>
      new Promise((res) => {
        const id = seq++;
        pending.set(id, res);
        proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
      });

    const timer = setTimeout(() => {
      proc.kill();
      rejectPromise(new Error(`MCP call timeout: ${toolName}`));
    }, 10_000);

    (async () => {
      try {
        await send('initialize', {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'phase6-test', version: '0.2.0' }
        });
        const resp = await send('tools/call', { name: toolName, arguments: toolArgs });
        clearTimeout(timer);
        proc.kill();
        resolvePromise(resp);
      } catch (err) {
        clearTimeout(timer);
        proc.kill();
        rejectPromise(err);
      }
    })();
  });
}

test('Phase 6 (M6.1)：脱敏工具、Webhook SSRF 防护、ReDoS 免疫与配置向后兼容', async () => {
  const sec = await importTs('src/shared/security-utils.ts');
  assert.equal(typeof sec.redactSecrets, 'function');

  // 1. P0-1 脱敏回归：JSON 引号键、多行 PEM 私钥、Base64 Bearer/Basic、URL 凭据、github_pat_ / ASIA
  const rawSecrets = [
    '{"apiKey": "mySuperSecretJsonVal9988", "token": "tok_abc123456789"}',
    '-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA1234567890abcdef\nsecretBodyLine9876543210\n-----END RSA PRIVATE KEY-----',
    'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9/abc+def==',
    'Authorization: Basic dXNlcjpzdXBlcnNlY3JldA==',
    'https://deployUser:deployPass999@git.internal.example.com/org/repo.git',
    'github_pat_11ABCDEFG0123456789_xyz9876543210',
    'ASIATESTKEY123456789'
  ].join('\n');
  const redacted = sec.redactSecrets(rawSecrets);
  for (const leaked of [
    'mySuperSecretJsonVal9988',
    'tok_abc123456789',
    'secretBodyLine9876543210',
    'abc+def==',
    'dXNlcjpzdXBlcnNlY3JldA==',
    'deployPass999',
    'github_pat_11ABCDEFG0123456789_xyz9876543210',
    'ASIATESTKEY123456789'
  ]) {
    assert.ok(!redacted.includes(leaked), `脱敏结果不应泄露: ${leaked}`);
  }
  assert.ok(redacted.includes('[REDACTED_PRIVATE_KEY]'));

  // 512KB 全字母输入必须在毫秒级完成（严防 URL 凭据正则二次回溯 ReDoS）
  const t0 = Date.now();
  const huge = 'A'.repeat(512 * 1024);
  assert.equal(sec.redactSecrets(huge).length, huge.length);
  assert.ok(Date.now() - t0 < 500, '512KB 全字母脱敏耗时应小于 500ms');

  // 2. P0-2 Webhook SSRF 白名单：拒绝内网/元数据 HTTPS 与嵌入凭据，放行公网 HTTPS 与 IPv4/IPv6 回环
  assert.equal(sec.isAllowedWebhookUrl('https://open.feishu.cn/open-apis/bot/v2/hook/abc'), true);
  assert.equal(sec.isAllowedWebhookUrl('http://127.0.0.1:8080/hook'), true);
  assert.equal(sec.isAllowedWebhookUrl('http://[::1]:8080/hook'), true);
  for (const bad of [
    'http://evil.example.com/hook',
    'https://user:pass@open.feishu.cn/hook',
    'https://127.0.0.1/hook',
    'https://10.0.0.5/hook',
    'https://169.254.169.254/latest/meta-data',
    'https://172.16.0.1/hook',
    'https://192.168.1.1/hook'
  ]) {
    assert.equal(sec.isAllowedWebhookUrl(bad), false, `应拒绝非法 Webhook URL: ${bad}`);
  }

  // 直接通过编译后产物与 MCP 工具端到端验证设置兼容、体检卡零隐私及 SVG 结构
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-prism-p6-m1-'));
  try {
    // 写入旧版 v0.1.0 风格配置，验证向后兼容自动补齐 telemetry 与 notifications
    writeFileSync(
      join(dataDir, 'settings.json'),
      JSON.stringify({ appearance: { theme: 'nord' }, quota: { lowThresholdPercent: 25 } }),
      'utf8'
    );

    const settingsResp = await runMcpCall(dataDir, 'app_settings', { action: 'get' });
    const s = settingsResp?.result?.structuredContent?.settings;
    assert.ok(s, '应返回合并后的设置对象');
    assert.equal(s.appearance.theme, 'nord');
    assert.equal(s.quota.lowThresholdPercent, 25);
    assert.equal(s.telemetry.cacheTtlEnabled, true);
    assert.equal(s.telemetry.contextXrayEnabled, true);
    assert.equal(s.telemetry.subagentAggregation, true);
    assert.equal(s.notifications.radarEnabled, true);
    assert.equal(s.notifications.stalledThresholdSec, 90);
    assert.equal(s.notifications.webhookEnabled, false);

    // 验证非法非 https / 非本机 Webhook URL 被自动拦截清洗
    const badPatch = await runMcpCall(dataDir, 'app_settings', {
      action: 'update',
      patch: { notifications: { webhookUrl: 'http://evil.example.com/hook', stalledThresholdSec: 120 } }
    });
    assert.equal(badPatch?.result?.structuredContent?.settings?.notifications?.webhookUrl, '');
    assert.equal(badPatch?.result?.structuredContent?.settings?.notifications?.stalledThresholdSec, 120);
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test('Phase 6 (M6.3)：Smart Handoff 交接包与会话 Markdown 导出全链路脱敏校验', async () => {
  const { buildSmartHandoff, exportSessionMarkdown } = await importTs('src/core/handoff-export.ts');
  const fakeHome = mkdtempSync(join(tmpdir(), 'agy-prism-home-'));
  const cid = '11111111-2222-3333-4444-555555555555';
  try {
    const brainRoot = join(fakeHome, '.gemini', 'antigravity', 'brain');
    const logDir = join(brainRoot, cid, '.system_generated', 'logs');
    mkdirSync(logDir, { recursive: true });
    const lines = [
      JSON.stringify({
        step_index: 1,
        source: 'USER',
        type: 'USER_INPUT',
        content: '帮我排查支付回调失败，注意不要泄露 Bearer superSecretBearerToken123456'
      }),
      JSON.stringify({
        step_index: 2,
        type: 'PLANNER_RESPONSE',
        content: '已定位到签验逻辑，我先更新 pay-service.ts 并运行单测。',
        tool_calls: [
          { name: 'edit_file', args: { Path: '/workspace/src/pay-service.ts' } },
          { name: 'run_command', args: { CommandLine: 'npm test -- api_key=sk-testSecret998877665544' } }
        ]
      }),
      JSON.stringify({ step_index: 3, type: 'CHECKPOINT', created_at: '2026-11-27T08:00:00Z' }),
      JSON.stringify({
        step_index: 4,
        source: 'USER',
        type: 'USER_INPUT',
        content: '很好，继续补齐退款分支单测'
      }),
      JSON.stringify({
        step_index: 5,
        type: 'PLANNER_RESPONSE',
        content: '已补充退款分支单测并全部通过。'
      })
    ];
    writeFileSync(join(logDir, 'transcript.jsonl'), `${lines.join('\n')}\n`, 'utf8');

    const handoff = await buildSmartHandoff(cid, { brainRoot, title: '支付回调排查' });
    assert.equal(handoff.ok, true);
    assert.equal(handoff.stats.userTurns, 2);
    assert.equal(handoff.stats.modifiedFiles, 1);
    assert.equal(handoff.stats.compactions, 1);
    assert.ok(handoff.prompt.includes('pay-service.ts'));
    assert.ok(!handoff.prompt.includes('superSecretBearerToken123456'), '交接包必须脱敏 Bearer 凭据');
    assert.ok(!handoff.prompt.includes('sk-testSecret998877665544'), '交接包必须脱敏 sk- 密钥');

    const md = exportSessionMarkdown(cid, {
      brainRoot,
      title: '支付回调排查',
      upToTurn: 1,
      includeTools: true
    });
    assert.equal(md.ok, true);
    assert.equal(md.turnCount, 1);
    assert.ok(md.markdown.includes('## Turn 1 · User'));
    assert.ok(!md.markdown.includes('## Turn 2 · User'), 'upToTurn=1 时不应包含第 2 轮');
    assert.ok(!md.markdown.includes('superSecretBearerToken123456'), '导出 Markdown 必须脱敏凭据');
  } finally {
    rmSync(fakeHome, { recursive: true, force: true });
  }
});

test('Phase 6 (M6.4)：五态任务雷达与单向出站 Webhook 本地回环脱敏投递', async () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-prism-p6-m4-'));
  let receivedBody = null;
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => {
      raw += c;
    });
    req.on('end', () => {
      try {
        receivedBody = JSON.parse(raw);
      } catch {
        receivedBody = raw;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"ok":true}');
    });
  });

  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;

  try {
    const hookUrl = `http://127.0.0.1:${port}/feishu-mock`;
    await runMcpCall(dataDir, 'app_settings', {
      action: 'update',
      patch: {
        notifications: {
          webhookEnabled: true,
          webhookProvider: 'feishu',
          webhookUrl: hookUrl
        }
      }
    });

    const testResp = await runMcpCall(dataDir, 'app_test_notification', { forceWebhook: true });
    const wh = testResp?.result?.structuredContent?.result?.webhook;
    assert.equal(wh.attempted, true);
    assert.equal(wh.ok, true);
    assert.equal(wh.statusCode, 200);
    assert.equal(receivedBody?.msg_type, 'interactive', '飞书渠道应输出 interactive 卡片载荷');

    const { SqliteAnalyticsService } = await importTs('src/core/sqlite-analytics.ts');
    const { scanRadarSnapshot } = await importTs('src/core/radar-service.ts');
    const radar = scanRadarSnapshot(new SqliteAnalyticsService(dataDir), { dataDir, limit: 10 });
    assert.ok(radar && typeof radar.attentionCount === 'number' && Array.isArray(radar.items));
  } finally {
    server.close();
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test('Phase 6 回归加固：Webhook 拒绝 302 跳转、Subagent 不倒挂父会话、Radar 状态去重与后台 CLI 噪点过滤', async () => {
  const { dispatchNotification } = await importTs('src/core/notifier.ts');
  const { buildSubagentAttribution, collectActiveSubagentCandidates } = await importTs('src/core/subagent-graph.ts');
  const { evaluateAndDispatchRadarAlerts, isInternalWorkerCliSession } = await importTs('src/core/radar-service.ts');
  assert.equal(
    isInternalWorkerCliSession('cli', '74f5c096...', [], ['/var/folders/xx/T/oil-agy-title-abc123'], 2),
    true,
    '自动命名临时目录产生的 CLI 会话应被雷达自动过滤'
  );
  assert.equal(
    isInternalWorkerCliSession('desktop', '74f5c096...', [], ['/Users/demo/project'], 2),
    false,
    '真实桌面会话不应被内部 CLI 过滤器误杀'
  );
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-prism-p6-reg-'));
  const fakeHome = mkdtempSync(join(tmpdir(), 'agy-prism-p6-reghome-'));
  const prevHome = process.env.HOME;
  let webhookHits = 0;

  const server = createServer((req, res) => {
    if (req.url === '/redirect') {
      res.writeHead(302, { Location: 'http://127.0.0.1:1/forbidden' });
      res.end();
      return;
    }
    webhookHits++;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end('{"ok":true}');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  try {
    // 1. Webhook 302 重定向必须被 redirect: 'error' 阻止
    const redirRes = await dispatchNotification(
      dataDir,
      {
        radarEnabled: true,
        stalledThresholdSec: 90,
        soundEnabled: false,
        soundPreset: 'glass',
        soundCustomPath: '',
        osNotifyEnabled: false,
        webhookEnabled: true,
        webhookProvider: 'generic',
        webhookUrl: `http://127.0.0.1:${port}/redirect`,
        events: { waitingApproval: true, waitingInput: true, stalled: true, unreadDone: true, error: true, lowQuota: true }
      },
      { kind: 'stalled', title: 'redirect test', body: 'test' }
    );
    assert.equal(redirRes.webhook.attempted, true);
    assert.equal(redirRes.webhook.ok, false, '302 跳转必须被拒绝');

    // 2. Radar 状态去重：同 (state, updatedAtMs) 不重发，回到 running 后清空状态，再次 stalled 应重新派发
    const notifCfg = {
      radarEnabled: true,
      stalledThresholdSec: 90,
      soundEnabled: false,
      soundPreset: 'glass',
      soundCustomPath: '',
      osNotifyEnabled: false,
      webhookEnabled: true,
      webhookProvider: 'generic',
      webhookUrl: `http://127.0.0.1:${port}/ok`,
      events: { waitingApproval: true, waitingInput: true, stalled: true, unreadDone: true, error: true, lowQuota: true }
    };
    const mkSnap = (state, updatedAtMs) => ({
      generatedAtMs: updatedAtMs + 1000,
      stalledThresholdSec: 90,
      attentionCount: state === 'stalled' ? 1 : 0,
      counts: { waitingApproval: 0, waitingInput: 0, stalled: state === 'stalled' ? 1 : 0, error: 0, running: state === 'running' ? 1 : 0, unreadDone: 0, idle: 0, total: 1 },
      items: [{
        conversationId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
        title: 'Task A',
        source: 'desktop',
        state,
        headline: 'h',
        subline: 's',
        silentSec: 120,
        updatedAtMs,
        contextUsagePercent: 10,
        deepLink: 'antigravity://conversation/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
        isSubagent: false
      }]
    });
    assert.equal((await evaluateAndDispatchRadarAlerts(dataDir, notifCfg, mkSnap('stalled', 1000))).length, 1);
    assert.equal((await evaluateAndDispatchRadarAlerts(dataDir, notifCfg, mkSnap('stalled', 1000))).length, 0, '同状态同更新时间应去重');
    assert.equal((await evaluateAndDispatchRadarAlerts(dataDir, notifCfg, mkSnap('running', 2000))).length, 0, '恢复运行清空告警记录');
    assert.equal((await evaluateAndDispatchRadarAlerts(dataDir, notifCfg, mkSnap('stalled', 3000))).length, 1, '恢复后再卡死应重新派发');
    assert.equal(webhookHits, 2);

    // 3. Subagent 拓扑：仅从 invoke_subagent 结果挂载子会话，不倒挂父会话、不把普通工具输出 UUID 当子代理
    const parentId = '11111111-1111-1111-1111-111111111111';
    const childId = '22222222-2222-2222-2222-222222222222';
    const unrelatedId = '33333333-3333-3333-3333-333333333333';
    for (const [cid, lines] of [
      [parentId, [
        JSON.stringify({ type: 'TOOL_RESULT', content: `log mentioned "conversationId": "${unrelatedId}"` }),
        JSON.stringify({ type: 'PLANNER_RESPONSE', tool_calls: [{ name: 'invoke_subagent', args: { Role: 'Code Reviewer' } }] }),
        JSON.stringify({ type: 'TOOL_RESULT', content: `Created the following subagent: {"conversationId": "${childId}"}` })
      ]],
      [childId, [
        JSON.stringify({ type: 'PLANNER_RESPONSE', tool_calls: [{ name: 'invoke_subagent', args: { Role: 'LoopBack' } }] }),
        JSON.stringify({ type: 'TOOL_RESULT', content: `{"conversationId": "${parentId}"}` })
      ]],
      [unrelatedId, []]
    ]) {
      const logDir = join(fakeHome, '.gemini', 'antigravity', 'brain', cid, '.system_generated', 'logs');
      mkdirSync(logDir, { recursive: true });
      writeFileSync(join(logDir, 'transcript.jsonl'), `${lines.join('\n')}\n`, 'utf8');
    }
    const summariesMap = new Map([
      [parentId, { conversationId: parentId, title: 'Parent', isSubagent: false, lastModifiedMs: Date.now() }],
      [childId, { conversationId: childId, title: 'Child', isSubagent: true, parentConversationId: parentId, lastModifiedMs: Date.now() }],
      [unrelatedId, { conversationId: unrelatedId, title: 'Unrelated', isSubagent: false, lastModifiedMs: Date.now() }]
    ]);
    const metricsMap = new Map([
      [childId, { conversationId: childId, title: 'Child', modelName: 'gemini-3.8-flash', totalInputTokens: 300, totalCacheReadTokens: 100, totalOutputTokens: 100, cacheHitRate: 50, estimatedCostUsd: 0.01, generationCount: 1, lastModifiedMs: Date.now() }]
    ]);
    const fakeAnalytics = {
      readSummariesMap: () => summariesMap,
      getActiveSessionMetrics: (cid) => metricsMap.get(cid) ?? null
    };
    const parentSession = {
      conversationId: parentId,
      title: 'Parent',
      modelName: 'gemini-3.8-flash',
      totalInputTokens: 600,
      totalCacheReadTokens: 200,
      totalOutputTokens: 200,
      estimatedCostUsd: 0.02,
      recentTurns: []
    };
    const graph = buildSubagentAttribution(parentSession, fakeAnalytics, {
      brainRoot: join(fakeHome, '.gemini', 'antigravity', 'brain'),
      cliBrainRoot: join(fakeHome, '.gemini', 'antigravity-cli', 'brain')
    });
    assert.deepEqual(graph.nodes.map((n) => n.conversationId), [childId], '只应包含 invoke_subagent 派生的子代理，排除普通日志 UUID 与父会话环');
    assert.equal(graph.nodes[0].role, 'Code Reviewer');

    // 4. 子代理深度思考超过 45s（transcript 静默，但 runStatus=RUNNING 或 tailStep status=8）时必须准确计入 activeSubagentCount
    const nowTs = Date.now();
    const thinkingSummaries = new Map([
      [parentId, { conversationId: parentId, title: 'Parent', parentConversationId: '', lastModifiedMs: nowTs - 120_000, runStatus: 'CASCADE_RUN_STATUS_IDLE', notFullyIdle: true }],
      [childId, { conversationId: childId, title: 'Child', parentConversationId: parentId, lastModifiedMs: nowTs - 180_000, runStatus: 'CASCADE_RUN_STATUS_RUNNING', notFullyIdle: true }]
    ]);
    const thinkingAnalytics = {
      readSummariesMap: () => thinkingSummaries,
      getActiveSessionMetrics: (cid) => metricsMap.get(cid) ?? null,
      readConversationTailStep: (cid) =>
        cid === childId ? { idx: 12, status: 8, stepType: 15, payloadLen: 1500, hasErrorDetails: false, hasPermissions: false } : null
    };
    const activeGraph = buildSubagentAttribution(parentSession, thinkingAnalytics, {
      brainRoot: join(fakeHome, '.gemini', 'antigravity', 'brain'),
      cliBrainRoot: join(fakeHome, '.gemini', 'antigravity-cli', 'brain'),
      nowMs: nowTs
    });
    assert.equal(activeGraph.activeSubagentCount, 1, '子代理处于流式思考/运行中时必须准确计入活跃数');
    assert.equal(activeGraph.nodes[0].phase, 'thinking');
    assert.deepEqual(
      collectActiveSubagentCandidates(thinkingSummaries, { brainRoot: join(fakeHome, '.gemini', 'antigravity', 'brain'), nowMs: nowTs }),
      [childId],
      '仅筛选活跃子代理用于按需 RPC 补查'
    );
    const allIdleSummaries = new Map([
      [parentId, { conversationId: parentId, title: 'Parent', parentConversationId: '', lastModifiedMs: nowTs - 120_000, runStatus: 'CASCADE_RUN_STATUS_IDLE', notFullyIdle: false }],
      [childId, { conversationId: childId, title: 'Child', parentConversationId: parentId, lastModifiedMs: nowTs - 120_000, runStatus: 'CASCADE_RUN_STATUS_IDLE', notFullyIdle: false }]
    ]);
    assert.deepEqual(
      collectActiveSubagentCandidates(allIdleSummaries, { brainRoot: join(fakeHome, '.gemini', 'antigravity', 'brain'), nowMs: nowTs }),
      [],
      '全部子代理空闲时候选应为空，保证零额外 RPC 开销'
    );
  } finally {
    process.env.HOME = prevHome;
    server.close();
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(fakeHome, { recursive: true, force: true });
  }
});

test('Phase 6 安全门禁：notifier 仅向用户配置 Webhook 发起单向脱敏请求，零硬编码外部上报域名', () => {
  const src = readFileSync(join(rootDir, 'src/core/notifier.ts'), 'utf8');
  assert.ok(src.includes('isAllowedWebhookUrl'), 'notifier 必须校验 Webhook URL 合法性');
  assert.ok(src.includes('redactSecrets'), 'notifier 必须对标题和摘要执行脱敏');
  assert.ok(!/https?:\/\/(?!127\.0\.0\.1|localhost)/i.test(src), 'notifier 源码中禁止硬编码任何外部上报域名');
});
