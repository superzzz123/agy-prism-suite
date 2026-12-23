import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import * as esbuild from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

async function loadModules() {
  const outDir = mkdtempSync(join(tmpdir(), 'agy-model-merge-cache-'));
  await esbuild.build({
    entryPoints: [
      join(repoRoot, 'src/core/sqlite-analytics.ts'),
      join(repoRoot, 'src/core/context-xray.ts')
    ],
    outdir: outDir,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    outExtension: { '.js': '.mjs' }
  });
  return {
    sqlite: await import(pathToFileURL(join(outDir, 'sqlite-analytics.mjs')).href),
    xray: await import(pathToFileURL(join(outDir, 'context-xray.mjs')).href),
    cleanup: () => rmSync(outDir, { recursive: true, force: true })
  };
}

function encodeVarint(val) {
  const out = [];
  let v = BigInt(val);
  while (v >= 0x80n) {
    out.push(Number((v & 0x7fn) | 0x80n));
    v >>= 7n;
  }
  out.push(Number(v));
  return Buffer.from(out);
}
function pbVarint(fieldNum, val) {
  return Buffer.concat([encodeVarint((fieldNum << 3) | 0), encodeVarint(val)]);
}
function pbBytes(fieldNum, buf) {
  const payload = Buffer.isBuffer(buf) ? buf : Buffer.from(String(buf), 'utf8');
  return Buffer.concat([encodeVarint((fieldNum << 3) | 2), encodeVarint(payload.length), payload]);
}
function buildGenBlob({ stepIdx, model, input, cache, output }) {
  const usage = Buffer.concat([
    pbVarint(2, input),
    pbVarint(3, output),
    pbVarint(5, cache)
  ]);
  const ctx = Buffer.concat([pbVarint(1, input + cache), pbVarint(4, 200_000)]);
  const start = pbBytes(10, ctx);
  const chat = Buffer.concat([
    pbBytes(4, usage),
    pbBytes(9, start),
    pbBytes(21, model)
  ]);
  return Buffer.concat([pbBytes(1, chat), pbVarint(2, stepIdx)]);
}

test('新旧 Gemini 模型名统计归并：去 4 前缀合并排行与趋势，保留非 Gemini 4 模型不变', async () => {
  const mods = await loadModules();
  const fakeHome = mkdtempSync(join(tmpdir(), 'agy-merge-home-'));
  const appDir = join(fakeHome, '.gemini', 'antigravity');
  const prevHome = process.env.HOME;
  process.env.HOME = fakeHome;
  try {
    const canon = mods.sqlite.canonicalizeModelNameForStats;
    assert.equal(canon('Gemini 4 Neon (High)'), 'Gemini Neon (High)');
    assert.equal(canon('Gemini 4.0 Neon (High)'), 'Gemini Neon (High)');
    assert.equal(canon('Gemini Neon (High)'), 'Gemini Neon (High)');
    assert.equal(canon('gemini-4-hydrogen-low'), 'gemini-hydrogen-low');
    assert.equal(canon('gemini_4_hydrogen-low'), 'gemini-hydrogen-low');
    assert.equal(canon('gemini-hydrogen-low'), 'gemini-hydrogen-low');
    assert.equal(canon('gemini-4-carbon'), 'gemini-carbon');
    assert.equal(canon('Gemini 4 Argon'), 'Gemini Argon');
    assert.equal(canon('gemini-helium-high'), 'gemini-helium-high');
    assert.equal(canon('claude-sonnet-5-5'), 'claude-sonnet-5-5');
    assert.equal(canon('gemini-3.1-flash-lite'), 'gemini-3.1-flash-lite');
    assert.equal(canon('Gemini Pro Orchestrator (Neon)'), 'Gemini Pro Orchestrator (Neon)');

    // 构造真实 SQLite 会话数据库：同一模型的新旧名称应合并为单条模型排行记录
    const convDir = join(appDir, 'conversations');
    mkdirSync(convDir, { recursive: true });
    const dbPath = join(convDir, 'merge-test-conv.db');
    const db = new DatabaseSync(dbPath);
    db.exec('CREATE TABLE gen_metadata (idx INTEGER PRIMARY KEY, data BLOB, size INTEGER DEFAULT 0);');
    const ins = db.prepare('INSERT INTO gen_metadata (idx, data, size) VALUES (?, ?, ?)');
    for (const [idx, row] of [
      [0, buildGenBlob({ stepIdx: 0, model: 'gemini-4-neon-high', input: 1000, cache: 2000, output: 300 })],
      [1, buildGenBlob({ stepIdx: 1, model: 'gemini-neon-high', input: 1500, cache: 3500, output: 500 })],
      [2, buildGenBlob({ stepIdx: 2, model: 'Gemini 4 Carbon (Medium)', input: 800, cache: 1200, output: 200 })],
      [3, buildGenBlob({ stepIdx: 3, model: 'Gemini Carbon (Medium)', input: 1200, cache: 2800, output: 400 })]
    ]) {
      ins.run(idx, row, row.length);
    }
    db.close();

    const svc = new mods.sqlite.SqliteAnalyticsService(appDir);
    const globalStats = svc.getUsageAnalytics(10);
    const globalNames = globalStats.models.map((m) => m.modelName).sort();
    assert.deepEqual(globalNames, ['Gemini Carbon (Medium)', 'gemini-neon-high']);
    const neonRow = globalStats.models.find((m) => m.modelName === 'gemini-neon-high');
    assert.equal(neonRow.requests, 2);
    assert.equal(neonRow.inputTokens, 2500);
    assert.equal(neonRow.cacheReadTokens, 5500);

    const rich = svc.getRichUsageDashboard('today', 10);
    const richNames = rich.models.map((m) => m.modelName).sort();
    assert.deepEqual(richNames, ['Gemini Carbon (Medium)', 'gemini-neon-high']);
    assert.equal(rich.models.find((m) => m.modelName === 'Gemini Carbon (Medium)').requests, 2);
  } finally {
    if (prevHome === undefined) delete process.env.HOME;
    else process.env.HOME = prevHome;
    rmSync(fakeHome, { recursive: true, force: true });
    mods.cleanup();
  }
});

test('缓存倒计时与压缩 / 子代理状态隔离：压缩后抑制过期保活告警，子代理小上下文不误清主缓存计时', async () => {
  const mods = await loadModules();
  try {
    const now = 1_750_000_000_000;
    const baseTurns = [
      { idx: 1, timestampMs: now - 160_000, usedTokens: 60_000, deltaTokens: 60_000, inputTokens: 10_000, cacheReadTokens: 50_000, outputTokens: 800, thinkingTokens: 0, cacheHitRate: 83.3, costUsd: 0.02, tps: 50, ttftMs: 400, streamingMs: 1000, durationMs: 1400, modelName: 'gemini-neon-high', status: 'ok' },
      { idx: 2, timestampMs: now - 140_000, usedTokens: 68_000, deltaTokens: 8_000, inputTokens: 8_000, cacheReadTokens: 60_000, outputTokens: 900, thinkingTokens: 0, cacheHitRate: 88.2, costUsd: 0.02, tps: 52, ttftMs: 380, streamingMs: 1000, durationMs: 1380, modelName: 'gemini-neon-high', status: 'ok' }
    ];

    // 1. 压缩后尚未发起下一轮：禁止报 expiring / expired，强制静音为 unknown 并提示待下一轮重建缓存
    const postCompact = mods.xray.computeCacheTtlStatus({
      modelName: 'gemini-neon-high',
      turns: baseTurns,
      lastRequestAtMs: now - 165_000,
      contextEstimatedAfterCompaction: true,
      nowMs: now
    });
    assert.equal(postCompact.state, 'unknown');
    assert.equal(postCompact.remainingSec, null);
    assert.match(postCompact.latestDropReason || '', /压缩|compacted/i);

    // 1b. latestCompactionAtMs 晚于上一轮请求时间戳时同样抑制过期告警
    const compactByTs = mods.xray.computeCacheTtlStatus({
      modelName: 'gemini-neon-high',
      turns: baseTurns,
      lastRequestAtMs: now - 165_000,
      latestCompactionAtMs: now - 30_000,
      nowMs: now
    });
    assert.equal(compactByTs.state, 'unknown');
    assert.equal(compactByTs.remainingSec, null);

    // 2. Swarm / 子代理小上下文插队并在下一轮回弹：不计入短间隔掉缓存 shortGapDrops
    const interleavedTurns = [
      ...baseTurns,
      // 子代理小上下文轮次（仅 8K < 68K * 40%，低命中）
      { idx: 3, timestampMs: now - 120_000, usedTokens: 8_000, deltaTokens: -60_000, inputTokens: 7_500, cacheReadTokens: 500, outputTokens: 400, thinkingTokens: 0, cacheHitRate: 6.2, costUsd: 0.01, tps: 60, ttftMs: 300, streamingMs: 800, durationMs: 1100, modelName: 'gemini-neon-high', status: 'ok' },
      // 主会话继续（回弹到 74K >= 68K * 75%，高命中保持）
      { idx: 4, timestampMs: now - 80_000, usedTokens: 74_000, deltaTokens: 66_000, inputTokens: 6_000, cacheReadTokens: 68_000, outputTokens: 700, thinkingTokens: 0, cacheHitRate: 91.9, costUsd: 0.02, tps: 55, ttftMs: 350, streamingMs: 900, durationMs: 1250, modelName: 'gemini-neon-high', status: 'ok' }
    ];
    const isolatedMid = mods.xray.computeCacheTtlStatus({
      modelName: 'gemini-neon-high',
      turns: interleavedTurns,
      lastRequestAtMs: now - 80_000,
      subagentActive: true,
      nowMs: now
    });
    assert.equal(isolatedMid.shortGapDrops, 0, '子代理小上下文插队回弹不得误报短间隔掉缓存');
    assert.equal(isolatedMid.state, 'warm');

    // 3. 子代理活跃期间末尾出现小上下文轮次：主会话 TTL 锚点保持在主轮次（now - 140s），不被子代理轮次（now - 5s）误重置
    const trailingSubagentTurns = [
      ...baseTurns,
      { idx: 3, timestampMs: now - 5_000, usedTokens: 9_000, deltaTokens: -59_000, inputTokens: 8_500, cacheReadTokens: 500, outputTokens: 300, thinkingTokens: 0, cacheHitRate: 5.5, costUsd: 0.01, tps: 60, ttftMs: 280, streamingMs: 600, durationMs: 880, modelName: 'gemini-neon-high', status: 'ok' }
    ];
    const trailingTtl = mods.xray.computeCacheTtlStatus({
      modelName: 'gemini-neon-high',
      turns: trailingSubagentTurns,
      lastRequestAtMs: now - 5_000,
      subagentActive: true,
      nowMs: now
    });
    assert.equal(trailingTtl.lastRequestAtMs, now - 140_000, '活跃子代理末尾小轮次不得覆写主会话缓存计时锚点');
    assert.equal(trailingTtl.elapsedSec, 140);
    assert.equal(trailingTtl.shortGapDrops, 0);
  } finally {
    mods.cleanup();
  }
});
