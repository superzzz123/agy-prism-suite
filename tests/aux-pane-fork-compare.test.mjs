import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import esbuild from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

async function importTs(relPath) {
  const result = await esbuild.build({
    entryPoints: [join(repoRoot, relPath)],
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false
  });
  const code = result.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

function varint(n) {
  const out = [];
  let v = BigInt(n);
  while (v >= 0x80n) {
    out.push(Number((v & 0x7fn) | 0x80n));
    v >>= 7n;
  }
  out.push(Number(v));
  return Buffer.from(out);
}
function fieldVarint(num, val) {
  return Buffer.concat([varint((num << 3) | 0), varint(val)]);
}
function fieldBytes(num, buf) {
  return Buffer.concat([varint((num << 3) | 2), varint(buf.length), buf]);
}
function fieldString(num, str) {
  return fieldBytes(num, Buffer.from(str, 'utf8'));
}
function makeGenBlob({ stepIdx, model, inputTokens, cacheReadTokens, outputTokens, execId, reqId }) {
  const usage = Buffer.concat([
    fieldVarint(2, inputTokens),
    fieldVarint(3, outputTokens),
    fieldVarint(5, cacheReadTokens),
    fieldString(11, reqId)
  ]);
  const ctx = Buffer.concat([fieldVarint(1, inputTokens + cacheReadTokens), fieldVarint(4, 200_000)]);
  const start = fieldBytes(10, ctx);
  const chat = Buffer.concat([
    fieldBytes(4, usage),
    fieldBytes(9, start),
    fieldString(21, model)
  ]);
  return Buffer.concat([
    fieldBytes(1, chat),
    fieldVarint(2, stepIdx),
    fieldString(4, execId)
  ]);
}
function makeParentRefBlob(parentId, forkStepIndex) {
  return Buffer.concat([
    fieldString(1, parentId),
    fieldVarint(2, forkStepIndex),
    fieldVarint(3, 4),
    fieldVarint(4, 15),
    fieldVarint(5, 2),
    fieldString(6, parentId)
  ]);
}
function makeMetaBlob(projectId, worktreeId) {
  const parts = [fieldString(18, projectId)];
  if (worktreeId) parts.push(fieldString(19, worktreeId));
  return Buffer.concat(parts);
}
function createConvDb(dbPath, cid, opts) {
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE trajectory_meta (trajectory_id TEXT PRIMARY KEY, cascade_id TEXT, trajectory_type INTEGER, source INTEGER);
    CREATE TABLE trajectory_metadata_blob (id TEXT PRIMARY KEY, data BLOB);
    CREATE TABLE parent_references (idx INTEGER PRIMARY KEY, data BLOB);
    CREATE TABLE steps (idx INTEGER PRIMARY KEY, step_type INTEGER DEFAULT 0, status INTEGER DEFAULT 0);
    CREATE TABLE gen_metadata (idx INTEGER PRIMARY KEY, data BLOB, size INTEGER DEFAULT 0);
  `);
  db.prepare('INSERT INTO trajectory_meta VALUES (?, ?, ?, 1)').run(cid, cid, opts.trajectoryType ?? 4);
  db.prepare('INSERT INTO trajectory_metadata_blob VALUES (?, ?)').run('main', makeMetaBlob('proj-1', opts.worktreeId || ''));
  if (opts.parentId) {
    db.prepare('INSERT INTO parent_references (idx, data) VALUES (?, ?)').run(0, makeParentRefBlob(opts.parentId, opts.forkStepIndex));
  }
  for (const g of opts.gens) {
    const blob = makeGenBlob(g);
    db.prepare('INSERT INTO gen_metadata (idx, data, size) VALUES (?, ?, ?)').run(g.stepIdx, blob, blob.length);
  }
  db.close();
}

test('F9: MCP Server open_prism_dashboard 声明官方 global + aux_pane 双入口且无冗余侧栏壳', () => {
  const serverSrc = readFileSync(join(repoRoot, 'src/mcp/server.ts'), 'utf8');
  assert.match(serverSrc, /type:\s*'global'/);
  assert.match(serverSrc, /type:\s*'aux_pane'/);
  assert.doesNotMatch(serverSrc, /open_prism_monitor/);
});

test('F9: Hooks CLI 输出官方 systemMessage.metadata.user_markdown（零模型上下文冗余）', () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-f9-hook-data-'));
  const workDir = mkdtempSync(join(tmpdir(), 'agy-f9-hook-work-'));
  try {
    const startStdout = execFileSync(process.execPath, [join(repoRoot, 'dist', 'hook-session-start.mjs')], {
      input: JSON.stringify({ conversationId: 'conv-start-1', cwd: repoRoot }),
      encoding: 'utf8',
      timeout: 8000,
      env: { ...process.env, PLUGIN_DATA: dataDir }
    });
    const startJson = JSON.parse(startStdout);
    assert.ok(startJson?.injectSteps?.[0]?.systemMessage?.systemMessage);
    assert.match(startJson?.injectSteps?.[0]?.systemMessage?.metadata?.user_markdown || '', /Prism Suite/);

    const transcript = join(workDir, 'transcript.jsonl');
    writeFileSync(
      transcript,
      [
        JSON.stringify({ type: 'USER_INPUT', content: '优化 Fork 分支对比卡片' }),
        JSON.stringify({ type: 'PLANNER_RESPONSE', content: '已完成后端聚合并补充双口径视图。' }),
        JSON.stringify({ type: 'CHECKPOINT', step_index: 4, created_at: '2026-12-10T08:00:00Z' }),
        JSON.stringify({ type: 'USER_INPUT', content: '请执行单测校验' })
      ].join('\n') + '\n',
      'utf8'
    );
    const rehydrateStdout = execFileSync(process.execPath, [join(repoRoot, 'dist', 'hook-compact-rehydrate.mjs')], {
      input: JSON.stringify({ conversationId: 'conv-cp-f9', transcriptPath: transcript, workspacePaths: [workDir] }),
      encoding: 'utf8',
      timeout: 8000,
      env: { ...process.env, PLUGIN_DATA: dataDir }
    });
    const rehydrateJson = JSON.parse(rehydrateStdout);
    const userMd = rehydrateJson?.injectSteps?.[0]?.systemMessage?.metadata?.user_markdown || '';
    assert.match(userMd, /Prism Suite 压缩恢复已触发/);
    assert.match(userMd, /检查点/);
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(workDir, { recursive: true, force: true });
  }
});

test('F9: 同源 Fork 多分支双口径聚合（own 净增 vs inclusive 含继承）与工作台对比视图渲染', async () => {
  const desktopDir = mkdtempSync(join(tmpdir(), 'agy-f9-desk-'));
  const cacheDir = mkdtempSync(join(tmpdir(), 'agy-f9-cache-'));
  const prevHome = process.env.HOME;
  process.env.HOME = desktopDir;
  try {
    mkdirSync(join(desktopDir, 'conversations'), { recursive: true });
    const rootCid = '11111111-1111-4111-8111-111111111111';
    const forkCidA = '22222222-2222-4222-8222-222222222222';
    const forkCidB = '33333333-3333-4333-8333-333333333333';
    const soloCid = '44444444-4444-4444-8444-444444444444';

    const sharedGen = {
      stepIdx: 1,
      model: 'gemini-3.8-flash',
      inputTokens: 1000,
      cacheReadTokens: 2000,
      outputTokens: 500,
      execId: 'exec-shared-0001',
      reqId: 'req-shared-0001'
    };

    createConvDb(join(desktopDir, 'conversations', `${rootCid}.db`), rootCid, {
      gens: [sharedGen]
    });
    createConvDb(join(desktopDir, 'conversations', `${forkCidA}.db`), forkCidA, {
      parentId: rootCid,
      forkStepIndex: 2,
      worktreeId: 'wt-branch-a',
      gens: [
        sharedGen,
        { stepIdx: 4, model: 'claude-sonnet-4-5', inputTokens: 800, cacheReadTokens: 1200, outputTokens: 400, execId: 'exec-fork-a-0002', reqId: 'req-fork-a-0002' }
      ]
    });
    createConvDb(join(desktopDir, 'conversations', `${forkCidB}.db`), forkCidB, {
      parentId: rootCid,
      forkStepIndex: 2,
      gens: [
        sharedGen,
        { stepIdx: 5, model: 'gemini-3.8-pro', inputTokens: 600, cacheReadTokens: 400, outputTokens: 300, execId: 'exec-fork-b-0003', reqId: 'req-fork-b-0003' }
      ]
    });
    createConvDb(join(desktopDir, 'conversations', `${soloCid}.db`), soloCid, {
      gens: [
        { stepIdx: 1, model: 'gemini-3.8-flash', inputTokens: 300, cacheReadTokens: 0, outputTokens: 100, execId: 'exec-solo-0004', reqId: 'req-solo-0004' }
      ]
    });

    const analyticsMod = await importTs('src/core/sqlite-analytics.ts');
    const svc = new analyticsMod.SqliteAnalyticsService(desktopDir, { cacheDir, cliDir: join(desktopDir, 'cli-empty') });
    const rich = svc.getRichUsageDashboard('30d', 100);

    assert.ok(Array.isArray(rich.forkFamilies), '应输出 forkFamilies 数组');
    assert.equal(rich.forkFamilies.length, 1, '独立无分支会话不应混入 forkFamilies');
    const fam = rich.forkFamilies[0];
    assert.equal(fam.rootConversationId, rootCid);
    assert.equal(fam.branchCount, 3);

    const branchA = fam.branches.find((b) => b.conversationId === forkCidA);
    assert.ok(branchA);
    assert.equal(branchA.role, 'fork');
    assert.equal(branchA.worktreeId, 'wt-branch-a');
    assert.equal(branchA.own.requests, 1, '净增口径应只计分叉后新增请求');
    assert.equal(branchA.own.totalTokens, 2400);
    assert.equal(branchA.inclusive.requests, 2, '含继承历史口径应计入父会话拷贝轮次');
    assert.equal(branchA.inclusive.totalTokens, 5900);

    const overviewMod = await importTs('src/app-ui/usage-overview.ts');
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const htmlOwn = overviewMod.renderOverviewForkCompareCard(rich.forkFamilies, 'own', esc, 'zh-CN');
    const htmlIncl = overviewMod.renderOverviewForkCompareCard(rich.forkFamilies, 'inclusive', esc, 'zh-CN');
    assert.match(htmlOwn, /同源 Fork 多分支对比/);
    assert.match(htmlOwn, /仅看净增量/);
    assert.match(htmlOwn, /WT/);
    assert.match(htmlOwn, /2\.4K|2,400/);
    assert.match(htmlIncl, /5\.9K|5,900/);
    assert.equal(overviewMod.renderOverviewForkCompareCard([], 'own', esc, 'zh-CN'), '');
  } finally {
    if (prevHome === undefined) delete process.env.HOME;
    else process.env.HOME = prevHome;
    rmSync(desktopDir, { recursive: true, force: true });
    rmSync(cacheDir, { recursive: true, force: true });
  }
});
