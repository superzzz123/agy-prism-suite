import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

function encodeVarint(value) {
  const bytes = [];
  let v = value >>> 0;
  while (v >= 0x80) {
    bytes.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  bytes.push(v);
  return Buffer.from(bytes);
}

function pbVarint(field, val) {
  return Buffer.concat([encodeVarint((field << 3) | 0), encodeVarint(val)]);
}

function pbBytes(field, buf) {
  const b = typeof buf === 'string' ? Buffer.from(buf, 'utf8') : Buffer.from(buf);
  return Buffer.concat([encodeVarint((field << 3) | 2), encodeVarint(b.length), b]);
}

function buildGenBlob({
  stepIdx,
  inputTokens,
  cacheReadTokens = 0,
  outputTokens = 100,
  usedTokens = 40_000,
  maxTokens = 200_000,
  model = 'gemini-4-neon',
  altModel = '',
  executionId = '',
  requestId = ''
}) {
  const usage = Buffer.concat([
    pbVarint(2, inputTokens),
    pbVarint(3, outputTokens),
    pbVarint(5, cacheReadTokens),
    ...(requestId ? [pbBytes(11, requestId)] : [])
  ]);
  const ctx = Buffer.concat([pbVarint(1, usedTokens), pbVarint(4, maxTokens)]);
  const start = pbBytes(10, ctx);
  const chat = Buffer.concat([
    pbBytes(4, usage),
    pbBytes(9, start),
    pbBytes(21, model),
    ...(altModel ? [pbBytes(19, altModel)] : [])
  ]);
  return Buffer.concat([
    pbBytes(1, chat),
    pbVarint(2, stepIdx),
    ...(executionId ? [pbBytes(4, executionId)] : [])
  ]);
}

function buildParentRefBlob({ parentCid, forkStepIndex, refType = 2 }) {
  return Buffer.concat([
    pbBytes(1, parentCid),
    pbVarint(2, forkStepIndex),
    pbVarint(3, 4),
    pbVarint(4, 15),
    pbVarint(5, refType),
    pbBytes(6, parentCid)
  ]);
}

async function importModules(entries) {
  const dir = mkdtempSync(join(tmpdir(), 'agy-fork-f2-'));
  await build({
    entryPoints: Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, join(rootDir, v)])),
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    outdir: dir,
    outExtension: { '.js': '.mjs' }
  });
  const mods = {};
  for (const key of Object.keys(entries)) {
    mods[key] = await import(pathToFileURL(join(dir, `${key}.mjs`)).href);
  }
  return { mods, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

test('F2 Fork 血缘只读解析 + 全链路双轨去重防双倍计费 + 零消息新 Fork 继承父水位兜底', async () => {
  const { mods, cleanup } = await importModules({
    analytics: 'src/core/sqlite-analytics.ts',
    subagent: 'src/core/subagent-graph.ts',
    task: 'src/core/task-progress.ts'
  });
  const appDir = mkdtempSync(join(tmpdir(), 'agy-fork-appdata-'));
  const cacheDir = mkdtempSync(join(tmpdir(), 'agy-fork-cache-'));
  const prevHome = process.env.HOME;
  const prevUserProfile = process.env.USERPROFILE;
  process.env.HOME = appDir;
  process.env.USERPROFILE = appDir;
  try {
    const convDir = join(appDir, 'conversations');
    const brainDir = join(appDir, 'brain');
    mkdirSync(convDir, { recursive: true });
    mkdirSync(brainDir, { recursive: true });

    const parentCid = '11111111-1111-4111-8111-111111111111';
    const forkWithDeltaCid = '22222222-2222-4222-8222-222222222222';
    const forkFreshCid = '33333333-3333-4333-8333-333333333333';
    const btwCid = '44444444-4444-4444-8444-444444444444';
    const parentSubagentCid = '55555555-5555-4555-8555-555555555555';
    const ownSubagentCid = '66666666-6666-4666-8666-666666666666';

    // 1. 构建 conversation_summaries.db（含 raw_summary field 24/29 与 conversation_parents）
    const sumDb = new DatabaseSync(join(appDir, 'conversation_summaries.db'));
    sumDb.exec(`
      CREATE TABLE conversation_summaries (
        conversation_id text PRIMARY KEY, title text NOT NULL DEFAULT "", preview text NOT NULL DEFAULT "",
        step_count integer NOT NULL DEFAULT 0, last_modified_time datetime NOT NULL,
        workspace_uris text NOT NULL, status text NOT NULL DEFAULT "",
        project_id text NOT NULL DEFAULT "", parent_conversation_id text NOT NULL DEFAULT "",
        not_fully_idle numeric NOT NULL DEFAULT false, killed numeric NOT NULL DEFAULT false,
        raw_summary blob
      );
      CREATE TABLE conversation_parents (conversation_id TEXT PRIMARY KEY, parent_id TEXT NOT NULL) WITHOUT ROWID;
    `);
    const nowIso = new Date().toISOString();
    const insertSum = sumDb.prepare(
      'INSERT INTO conversation_summaries VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)'
    );
    insertSum.run(parentCid, '主线重构', '', 12, nowIso, JSON.stringify(['/work/app']), 'CASCADE_RUN_STATUS_IDLE', 'proj-1', '', pbVarint(29, 1));
    insertSum.run(forkWithDeltaCid, '分支实验 A', '', 16, nowIso, JSON.stringify(['/work/app']), 'CASCADE_RUN_STATUS_IDLE', 'proj-1', '', pbBytes(24, parentCid));
    insertSum.run(forkFreshCid, '全新空分支 B', '', 11, nowIso, JSON.stringify(['/work/app']), 'CASCADE_RUN_STATUS_IDLE', 'proj-1', '', pbBytes(24, parentCid));
    sumDb.prepare('INSERT INTO conversation_parents VALUES (?, ?)').run(btwCid, parentCid);
    sumDb.close();

    // 2. 构建父会话与两个 Fork 会话 .db（完全模拟 v2.39 物理深拷贝 0..10 步与相同 execution_id/request_id）
    const initConvDb = (cid, { trajectoryType = 4, worktreeId = '', parentRef = null, gens = [], compactStepIdxs = [] }) => {
      const db = new DatabaseSync(join(convDir, `${cid}.db`));
      db.exec(`
        CREATE TABLE trajectory_meta (trajectory_id text PRIMARY KEY, cascade_id text, trajectory_type integer, source integer);
        CREATE TABLE trajectory_metadata_blob (id text PRIMARY KEY, data blob);
        CREATE TABLE parent_references (idx integer PRIMARY KEY, data blob);
        CREATE TABLE steps (idx integer PRIMARY KEY, step_type integer DEFAULT 0, status integer DEFAULT 0, metadata blob, step_payload blob);
        CREATE TABLE gen_metadata (idx integer PRIMARY KEY, data blob, size integer DEFAULT 0);
      `);
      db.prepare('INSERT INTO trajectory_meta VALUES (?, ?, ?, 1)').run(cid, cid, trajectoryType);
      if (worktreeId) {
        db.prepare('INSERT INTO trajectory_metadata_blob VALUES (?, ?)').run('main', Buffer.concat([pbBytes(18, 'proj-1'), pbBytes(19, worktreeId)]));
      }
      if (parentRef) {
        db.prepare('INSERT INTO parent_references VALUES (0, ?)').run(buildParentRefBlob(parentRef));
      }
      const insGen = db.prepare('INSERT INTO gen_metadata VALUES (?, ?, ?)');
      gens.forEach((g, idx) => {
        const blob = buildGenBlob(g);
        insGen.run(idx, blob, blob.length);
      });
      const insStep = db.prepare('INSERT INTO steps (idx, step_type, status) VALUES (?, ?, 3)');
      for (const sIdx of compactStepIdxs) {
        insStep.run(sIdx, 23);
      }
      db.close();
    };

    const sharedParentGen1 = { stepIdx: 3, inputTokens: 1000, cacheReadTokens: 2000, outputTokens: 500, usedTokens: 50_000, maxTokens: 200_000, executionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', requestId: 'req-parent-0001' };
    const sharedParentGen2 = { stepIdx: 9, inputTokens: 2000, cacheReadTokens: 3000, outputTokens: 500, usedTokens: 96_000, maxTokens: 200_000, executionId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', requestId: 'req-parent-0002' };
    const forkOwnGen = { stepIdx: 14, inputTokens: 400, cacheReadTokens: 600, outputTokens: 200, usedTokens: 108_000, maxTokens: 200_000, model: 'gemini-4-neon', altModel: 'gemini-4-hydrogen', executionId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', requestId: 'req-fork-own-01' };

    // 父会话总计 = (1000+2000+500) + (2000+3000+500) = 9000 tokens
    initConvDb(parentCid, { gens: [sharedParentGen1, sharedParentGen2], compactStepIdxs: [5] });
    // Fork A 深拷贝了父 2 条(9000) + 自有 1 条(1200)
    initConvDb(forkWithDeltaCid, {
      worktreeId: 'wt-exp-a',
      parentRef: { parentCid, forkStepIndex: 10 },
      gens: [sharedParentGen1, sharedParentGen2, forkOwnGen],
      compactStepIdxs: [5, 13]
    });
    // Fork B 全新分支：深拷贝父 2 条(9000)，尚未发送任何新消息
    initConvDb(forkFreshCid, {
      parentRef: { parentCid, forkStepIndex: 10 },
      gens: [sharedParentGen1, sharedParentGen2],
      compactStepIdxs: [5]
    });

    const svc = new mods.analytics.SqliteAnalyticsService(appDir, { cacheDir });

    // 验证 summaries 解析 raw_summary field 24/29 且不混淆 parentConversationId，同时读出 conversation_parents
    const summaries = svc.readSummariesMap();
    assert.equal(summaries.get(forkWithDeltaCid)?.parentConversationId, '', '顶级 Fork 绝不应污染子代理字段 parentConversationId');
    assert.equal(summaries.get(forkWithDeltaCid)?.forkedFromConversationId, parentCid, '应从 raw_summary field 24 解析出 Fork 父 ID');
    assert.equal(summaries.get(parentCid)?.hasChildForks, true);
    assert.equal(svc.readBtwParentsMap().get(btwCid), parentCid, '应从 conversation_parents 解析出 /btw 映射');

    // 验证全量聚合彻底消除双倍/三倍计费：正确总计应为 9000(父) + 1200(Fork A 净增量) + 0(Fork B) = 10200！
    const totals = svc.getCumulativeTotals(50);
    assert.equal(totals.totalTokens, 10_200, '全局累计 Token 绝不能因 Fork 深拷贝而翻倍');
    const rich = svc.getRichUsageDashboard('all', 50);
    assert.equal(rich.totalTokens, 10_200, '53 周热力图与总览大盘必须剔除 Fork 继承前缀');
    assert.equal(rich.totalRequests, 3, '请求总数应精确为 3 次（父 2 + Fork A 自有 1），不出现幽灵重复请求');

    // 验证单会话指标：Fork A 净增 1200、继承 9000、仅计分叉后 1 次压缩、识别 worktreeId 与灰路由
    const metricsA = svc.getActiveSessionMetrics(forkWithDeltaCid, { strict: true });
    assert.ok(metricsA);
    assert.equal(metricsA.totalInputTokens + metricsA.totalCacheReadTokens + metricsA.totalOutputTokens, 1200);
    assert.equal(metricsA.inheritedTokens, 9000);
    assert.equal(metricsA.inheritedTurns, 2);
    assert.equal(metricsA.compactionCount, 1, '只统计分叉后 idx >= 11 的本分支压缩次数');
    assert.equal(metricsA.forkMeta?.isFork, true);
    assert.equal(metricsA.forkMeta?.parentConversationId, parentCid);
    assert.equal(metricsA.forkMeta?.parentTitle, '主线重构');
    assert.equal(metricsA.forkMeta?.forkStepIndex, 10);
    assert.equal(metricsA.forkMeta?.worktreeId, 'wt-exp-a');
    assert.equal(metricsA.routedModel, 'gemini-4-neon');

    // 验证全新零消息 Fork B：自有消耗 0，但上下文水位回退展示父分叉点 96000/200000 = 48%！
    const metricsB = svc.getActiveSessionMetrics(forkFreshCid, { strict: true });
    assert.ok(metricsB);
    assert.equal(metricsB.generationCount, 0);
    assert.equal(metricsB.contextUsedTokens, 96_000, '零消息新 Fork 必须继承展示父会话分叉点水位，不能误显 0%');
    assert.equal(metricsB.contextUsagePercent, 48);
    assert.equal(metricsB.contextInheritedFromParent, true);

    // 验证父会话反查到两个子分支
    const metricsParent = svc.getActiveSessionMetrics(parentCid, { strict: true });
    assert.equal(metricsParent?.forkMeta?.childForkIds?.length, 2);

    // 3. 验证 Subagent 与 TaskProgress 分叉边界隔离
    const forkALogs = join(brainDir, forkWithDeltaCid, '.system_generated', 'logs');
    mkdirSync(forkALogs, { recursive: true });
    writeFileSync(
      join(forkALogs, 'transcript.jsonl'),
      [
        JSON.stringify({ step_index: 4, type: 'PLANNER_RESPONSE', tool_calls: [{ name: 'invoke_subagent', args: { Role: 'OldParentSub' } }] }),
        JSON.stringify({ step_index: 5, type: 'TOOL_RESULT', content: `Created the following subagent: {"conversationId":"${parentSubagentCid}"}` }),
        JSON.stringify({ step_index: 12, type: 'USER_INPUT', source: 'USER', content: '在新分支做探索' }),
        JSON.stringify({ step_index: 13, type: 'PLANNER_RESPONSE', tool_calls: [{ name: 'invoke_subagent', args: { Role: 'ForkOwnSub' } }] }),
        JSON.stringify({ step_index: 14, type: 'TOOL_RESULT', content: `Created the following subagent: {"conversationId":"${ownSubagentCid}"}` })
      ].join('\n')
    );
    const refsA = mods.subagent.extractSubagentRefsFromTranscript(forkWithDeltaCid, brainDir);
    assert.deepEqual(refsA, [{ conversationId: ownSubagentCid, role: 'ForkOwnSub' }], 'Fork 应自动跳过分叉点前的父会话历史子代理');

    const forkBLogs = join(brainDir, forkFreshCid, '.system_generated', 'logs');
    mkdirSync(forkBLogs, { recursive: true });
    writeFileSync(join(brainDir, forkFreshCid, 'task.md'), '- [x] 父会话旧步骤\n- [ ] 父会话未完成步骤\n');
    writeFileSync(
      join(forkBLogs, 'transcript.jsonl'),
      [
        JSON.stringify({ step_index: 2, type: 'USER_INPUT', source: 'USER', content: '父会话问题' }),
        JSON.stringify({ step_index: 3, type: 'PLANNER_RESPONSE', tool_calls: [{ name: 'read_file', args: { Path: '/work/app/a.ts' } }] })
      ].join('\n')
    );
    const taskSvc = new mods.task.TaskProgressService(brainDir);
    const snapB = taskSvc.getTaskProgress(forkFreshCid, { runState: 'RUN_STATE_IDLE' });
    assert.equal(snapB?.items?.length ?? 0, 0, '零消息新 Fork 不应把父会话拷贝的旧 task.md 与旧工具记录误展示为本分支进度');
    assert.equal(snapB?.recentTimeline?.length ?? 0, 0);
    assert.equal(snapB?.phase, 'idle');
  } finally {
    if (prevHome === undefined) delete process.env.HOME;
    else process.env.HOME = prevHome;
    if (prevUserProfile === undefined) delete process.env.USERPROFILE;
    else process.env.USERPROFILE = prevUserProfile;
    rmSync(appDir, { recursive: true, force: true });
    rmSync(cacheDir, { recursive: true, force: true });
    cleanup();
  }
});

test('P0-1: 先读取活跃 Fork 会话再聚合历史不击穿 dbCache，且旧版未带版本号磁盘索引自动失效重扫', async () => {
  const { mods, cleanup } = await importModules({
    analytics: 'src/core/sqlite-analytics.ts'
  });
  const appDir = realpathSync(mkdtempSync(join(tmpdir(), 'agy-fork-p01-app-')));
  const cacheDir = realpathSync(mkdtempSync(join(tmpdir(), 'agy-fork-p01-cache-')));
  const prevHome = process.env.HOME;
  const prevUserProfile = process.env.USERPROFILE;
  process.env.HOME = appDir;
  process.env.USERPROFILE = appDir;
  try {
    const convDir = join(appDir, 'conversations');
    mkdirSync(convDir, { recursive: true });

    const parentCid = 'aaaa1111-1111-4111-8111-111111111111';
    const forkCid = 'bbbb2222-2222-4222-8222-222222222222';
    const forkFreshCid = 'cccc3333-3333-4333-8333-333333333333';

    const sumDb = new DatabaseSync(join(appDir, 'conversation_summaries.db'));
    sumDb.exec(`
      CREATE TABLE conversation_summaries (
        conversation_id text PRIMARY KEY, title text NOT NULL DEFAULT "", preview text NOT NULL DEFAULT "",
        step_count integer NOT NULL DEFAULT 0, last_modified_time datetime NOT NULL,
        workspace_uris text NOT NULL, status text NOT NULL DEFAULT "",
        project_id text NOT NULL DEFAULT "", parent_conversation_id text NOT NULL DEFAULT "",
        not_fully_idle numeric NOT NULL DEFAULT false, killed numeric NOT NULL DEFAULT false,
        raw_summary blob
      );
      CREATE TABLE conversation_parents (conversation_id TEXT PRIMARY KEY, parent_id TEXT NOT NULL) WITHOUT ROWID;
    `);
    const nowIso = new Date().toISOString();
    const insertSum = sumDb.prepare(
      'INSERT INTO conversation_summaries VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)'
    );
    insertSum.run(parentCid, '父会话', '', 12, nowIso, JSON.stringify(['/work/app']), 'CASCADE_RUN_STATUS_IDLE', 'proj-1', '', pbVarint(29, 1));
    insertSum.run(forkCid, '子分支 A', '', 16, nowIso, JSON.stringify(['/work/app']), 'CASCADE_RUN_STATUS_IDLE', 'proj-1', '', pbBytes(24, parentCid));
    insertSum.run(forkFreshCid, '空子分支 B', '', 11, nowIso, JSON.stringify(['/work/app']), 'CASCADE_RUN_STATUS_IDLE', 'proj-1', '', pbBytes(24, parentCid));
    sumDb.close();

    const initConvDb = (cid, { parentRef = null, gens = [] }) => {
      const dbPath = join(convDir, `${cid}.db`);
      const db = new DatabaseSync(dbPath);
      db.exec(`
        CREATE TABLE trajectory_meta (trajectory_id text PRIMARY KEY, cascade_id text, trajectory_type integer, source integer);
        CREATE TABLE parent_references (idx integer PRIMARY KEY, data blob);
        CREATE TABLE steps (idx integer PRIMARY KEY, step_type integer DEFAULT 0, status integer DEFAULT 0, metadata blob, step_payload blob);
        CREATE TABLE gen_metadata (idx integer PRIMARY KEY, data blob, size integer DEFAULT 0);
      `);
      db.prepare('INSERT INTO trajectory_meta VALUES (?, ?, 4, 1)').run(cid, cid);
      if (parentRef) {
        db.prepare('INSERT INTO parent_references VALUES (0, ?)').run(buildParentRefBlob(parentRef));
      }
      const insGen = db.prepare('INSERT INTO gen_metadata VALUES (?, ?, ?)');
      gens.forEach((g, idx) => {
        const blob = buildGenBlob(g);
        insGen.run(idx, blob, blob.length);
      });
      db.close();
      return dbPath;
    };

    // 刻意包含 1 条无 executionId/requestId 的父记录（用于暴露双倍计费）与 1 条有 executionId 的父记录（用于暴露父会话归零错挂）
    const parentGenNoDedup = { stepIdx: 3, inputTokens: 1000, cacheReadTokens: 2000, outputTokens: 500 }; // 3500
    const parentGenWithDedup = { stepIdx: 9, inputTokens: 2000, cacheReadTokens: 3000, outputTokens: 500, executionId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', requestId: 'req-p01-parent' }; // 5500
    const forkOwnGen = { stepIdx: 14, inputTokens: 400, cacheReadTokens: 600, outputTokens: 200, executionId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', requestId: 'req-p01-fork' }; // 1200

    const parentDbPath = initConvDb(parentCid, { gens: [parentGenNoDedup, parentGenWithDedup] });
    const forkDbPath = initConvDb(forkCid, { parentRef: { parentCid, forkStepIndex: 10 }, gens: [parentGenNoDedup, parentGenWithDedup, forkOwnGen] });
    const freshDbPath = initConvDb(forkFreshCid, { parentRef: { parentCid, forkStepIndex: 10 }, gens: [parentGenNoDedup, parentGenWithDedup] });

    // 模拟真实时间顺序：子分支晚于父会话修改，使全局聚合先扫描子分支
    const baseSec = Math.floor(Date.now() / 1000);
    utimesSync(parentDbPath, baseSec - 60, baseSec - 60);
    utimesSync(forkDbPath, baseSec - 10, baseSec - 10);
    utimesSync(freshDbPath, baseSec - 5, baseSec - 5);

    const svc = new mods.analytics.SqliteAnalyticsService(appDir, { cacheDir });

    // 关键复现顺序：先读取活跃 Fork 会话（将完整 generations 写入 dbCache），再执行所有历史聚合
    const activeFork = svc.getActiveSessionMetrics(forkCid, { strict: true });
    assert.ok(activeFork);
    assert.equal(activeFork.inheritedTokens, 9000);
    assert.equal(activeFork.totalInputTokens + activeFork.totalCacheReadTokens + activeFork.totalOutputTokens, 1200);
    assert.ok(svc.getActiveSessionMetrics(forkFreshCid, { strict: true }));

    // 历史聚合绝不能因命中 dbCache 而跳过 Fork 前缀切分
    const totals = svc.getCumulativeTotals(50);
    assert.equal(totals.totalTokens, 10_200, '先查活跃 Fork 再查累计不应双倍计费');

    const rich = svc.getRichUsageDashboard('all', 50);
    assert.equal(rich.totalTokens, 10_200, '先查活跃 Fork 再查总览不应双倍计费');
    assert.equal(rich.totalRequests, 3);
    const richParent = rich.recentSessions.find((s) => s.conversationId === parentCid);
    const richFork = rich.recentSessions.find((s) => s.conversationId === forkCid);
    assert.equal(richParent?.totalTokens, 9000, '父会话 Token 不应归零错挂到子 Fork');
    assert.equal(richFork?.totalTokens, 1200, '子 Fork 只应统计自身净增量');

    const detailed = svc.getDetailedUsageBundle(50);
    assert.equal(detailed.totalTokens, 10_200);
    assert.equal(detailed.totalRequests, 3);

    const analytics = svc.getUsageAnalytics(50);
    const analyticsParent = analytics.recentSessions.find((s) => s.conversationId === parentCid);
    const analyticsFork = analytics.recentSessions.find((s) => s.conversationId === forkCid);
    assert.equal(analyticsParent?.totalTokens, 9000);
    assert.equal(analyticsFork?.totalTokens, 1200);

    // 验证磁盘索引已持久化带版本号 v=2，且冷启动读取不漂移
    const indexPath = join(cacheDir, 'analytics-index-v1.json');
    const diskIndex = JSON.parse(readFileSync(indexPath, 'utf8'));
    assert.equal(diskIndex[forkDbPath]?.v, 2);
    assert.equal(diskIndex[forkDbPath]?.summary?.generations?.length, 1);
    assert.equal(diskIndex[freshDbPath]?.summary?.generations?.length, 0);

    const coldSvc = new mods.analytics.SqliteAnalyticsService(appDir, { cacheDir });
    assert.equal(coldSvc.getRichUsageDashboard('all', 50).totalTokens, 10_200);

    // 模拟老版本被污染的磁盘索引（无 v 字段，且 Fork 条目塞入了未切分的 3 条记录）
    const polluted = JSON.parse(readFileSync(indexPath, 'utf8'));
    for (const key of Object.keys(polluted)) {
      delete polluted[key].v;
    }
    polluted[forkDbPath].summary.generations = [
      ['gemini-4-neon', Date.now(), 1000, 2000, 500, 0, 0, null, null, null, 0, 40_000, 200_000],
      ['gemini-4-neon', Date.now(), 2000, 3000, 500, 0, 0, null, null, null, 0, 40_000, 200_000],
      ['gemini-4-neon', Date.now(), 400, 600, 200, 0, 0, null, null, null, 0, 40_000, 200_000]
    ];
    writeFileSync(indexPath, JSON.stringify(polluted), 'utf8');

    const upgradedSvc = new mods.analytics.SqliteAnalyticsService(appDir, { cacheDir });
    const recovered = upgradedSvc.getRichUsageDashboard('all', 50);
    assert.equal(recovered.totalTokens, 10_200, '升级后应自动失效旧版无版本号磁盘索引并重扫 SQLite');
    assert.equal(recovered.totalRequests, 3);
    const rewritten = JSON.parse(readFileSync(indexPath, 'utf8'));
    assert.equal(rewritten[forkDbPath]?.v, 2, '重扫后应覆写为 v=2 洁净索引');
    assert.equal(rewritten[forkDbPath]?.summary?.generations?.length, 1);
  } finally {
    if (prevHome === undefined) delete process.env.HOME;
    else process.env.HOME = prevHome;
    if (prevUserProfile === undefined) delete process.env.USERPROFILE;
    else process.env.USERPROFILE = prevUserProfile;
    rmSync(appDir, { recursive: true, force: true });
    rmSync(cacheDir, { recursive: true, force: true });
    cleanup();
  }
});
