import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

function encodeVarint(val) {
  let v = BigInt(val);
  const out = [];
  do {
    let b = Number(v & 0x7fn);
    v >>= 7n;
    if (v > 0n) b |= 0x80;
    out.push(b);
  } while (v > 0n);
  return Buffer.from(out);
}
function pbVarint(fieldNum, val) {
  return Buffer.concat([encodeVarint((fieldNum << 3) | 0), encodeVarint(val)]);
}
function pbBytes(fieldNum, bufOrStr) {
  const buf = typeof bufOrStr === 'string' ? Buffer.from(bufOrStr, 'utf8') : bufOrStr;
  return Buffer.concat([encodeVarint((fieldNum << 3) | 2), encodeVarint(buf.length), buf]);
}
function pbTimestamp(ms) {
  const sec = Math.floor(ms / 1000);
  const nanos = Math.round((ms % 1000) * 1_000_000);
  return Buffer.concat([pbVarint(1, sec), pbVarint(2, nanos)]);
}
function pbDuration(ms) {
  const sec = Math.floor(ms / 1000);
  const nanos = Math.round((ms % 1000) * 1_000_000);
  return Buffer.concat([pbVarint(1, sec), pbVarint(2, nanos)]);
}
function pbStepMeta(createdMs, completedMs) {
  const parts = [];
  if (createdMs != null) parts.push(pbBytes(1, pbTimestamp(createdMs)));
  if (completedMs != null) parts.push(pbBytes(7, pbTimestamp(completedMs)));
  return Buffer.concat(parts);
}
function pbGenBlob({
  stepIndices,
  model = 'gemini-4-neon',
  inputTokens = 0,
  cacheReadTokens = 0,
  outputTokens = 0,
  thinkingTokens = 0,
  ttftMs = 1000,
  streamingMs = 2000,
  usedTokens = 20_000,
  maxTokens = 200_000
}) {
  const usage = Buffer.concat([
    pbVarint(2, inputTokens),
    pbVarint(3, outputTokens),
    pbVarint(5, cacheReadTokens),
    pbVarint(9, thinkingTokens)
  ]);
  const ctx = Buffer.concat([pbVarint(1, usedTokens), pbVarint(4, maxTokens)]);
  const start = pbBytes(10, ctx);
  const chat = Buffer.concat([
    pbBytes(4, usage),
    pbBytes(9, start),
    pbBytes(11, pbDuration(ttftMs)),
    pbBytes(12, pbDuration(streamingMs)),
    pbBytes(21, model)
  ]);
  return Buffer.concat([
    pbBytes(1, chat),
    ...stepIndices.map((idx) => pbVarint(2, idx))
  ]);
}

async function importTsModules(entries) {
  const dir = mkdtempSync(join(tmpdir(), 'agy-turn-stats-mod-'));
  const loaded = {};
  await Promise.all(
    Object.entries(entries).map(async ([key, relPath]) => {
      const outFile = join(dir, `${key}.mjs`);
      await build({
        entryPoints: [join(rootDir, relPath)],
        bundle: true,
        format: 'esm',
        platform: 'node',
        external: ['node:sqlite'],
        outfile: outFile
      });
      loaded[key] = await import(pathToFileURL(outFile).href);
    })
  );
  return { mods: loaded, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

let cached = null;
async function getMods() {
  if (!cached) {
    cached = await importTsModules({
      analytics: 'src/core/sqlite-analytics.ts',
      subagent: 'src/core/subagent-graph.ts',
      badge: 'src/cdp-layer/turn-stats-badge.ts',
      settings: 'src/shared/settings.ts',
      settingsView: 'src/app-ui/settings-view.ts'
    });
  }
  return cached.mods;
}

test.after(() => {
  cached?.cleanup();
});

function createConversationDb(filePath, { steps, gens, parentRef }) {
  mkdirSync(dirname(filePath), { recursive: true });
  const db = new DatabaseSync(filePath);
  db.exec(`
    CREATE TABLE steps (idx INTEGER PRIMARY KEY, step_type INTEGER, status INTEGER, metadata BLOB);
    CREATE TABLE gen_metadata (idx INTEGER PRIMARY KEY, data BLOB);
    CREATE TABLE parent_references (idx INTEGER PRIMARY KEY, data BLOB);
  `);
  const insStep = db.prepare('INSERT INTO steps (idx, step_type, status, metadata) VALUES (?, ?, ?, ?)');
  for (const s of steps) {
    insStep.run(s.idx, s.stepType, s.status ?? 3, pbStepMeta(s.createdMs, s.completedMs));
  }
  const insGen = db.prepare('INSERT INTO gen_metadata (idx, data) VALUES (?, ?)');
  gens.forEach((g, idx) => {
    insGen.run(idx, pbGenBlob(g));
  });
  if (parentRef) {
    const refBlob = Buffer.concat([
      pbBytes(1, parentRef.parentCid),
      pbVarint(2, parentRef.forkStepIndex),
      pbVarint(5, 2),
      pbBytes(6, parentRef.parentCid)
    ]);
    db.prepare('INSERT INTO parent_references (idx, data) VALUES (0, ?)').run(refBlob);
  }
  db.close();
}

test('单会话多轮 SQLite 聚合：精确计算端到端耗时、纯模型耗时、Token 分项与 Fork 继承标记', async (t) => {
  const { analytics } = await getMods();
  const baseDir = mkdtempSync(join(tmpdir(), 'agy-turn-sql-'));
  t.after(() => rmSync(baseDir, { recursive: true, force: true }));

  const convDir = join(baseDir, 'conversations');
  const cid = 'aaaaaaaa-1111-4111-8111-111111111111';
  const parentCid = '00000000-0000-4000-8000-000000000001';
  const t0 = 1_765_400_000_000;

  createConversationDb(join(convDir, `${cid}.db`), {
    parentRef: { parentCid, forkStepIndex: 3 },
    steps: [
      // 第 1 轮（继承自父会话，idx 0..2）：耗时 20s，2 次 LLM 请求（纯模型 12s，工具等待 8s）
      { idx: 0, stepType: 14, status: 3, createdMs: t0, completedMs: t0 + 10 },
      { idx: 1, stepType: 15, status: 3, createdMs: t0 + 500, completedMs: t0 + 8_000 },
      { idx: 2, stepType: 15, status: 3, createdMs: t0 + 14_000, completedMs: t0 + 20_000 },
      // 第 2 轮（本分支新增，idx 4..6）：耗时 15s，高缓存命中
      { idx: 4, stepType: 14, status: 3, createdMs: t0 + 60_000, completedMs: t0 + 60_010 },
      { idx: 5, stepType: 132, status: 3, createdMs: t0 + 62_000, completedMs: t0 + 66_000 },
      { idx: 6, stepType: 15, status: 3, createdMs: t0 + 66_500, completedMs: t0 + 75_000 },
      // 第 3 轮（正在流式思考，status=8）
      { idx: 7, stepType: 14, status: 3, createdMs: t0 + 120_000, completedMs: t0 + 120_010 },
      { idx: 8, stepType: 15, status: 8, createdMs: t0 + 120_500, completedMs: null }
    ],
    gens: [
      { stepIndices: [1], inputTokens: 10_000, cacheReadTokens: 40_000, outputTokens: 800, thinkingTokens: 300, ttftMs: 1_500, streamingMs: 4_500 },
      { stepIndices: [2], inputTokens: 5_000, cacheReadTokens: 60_000, outputTokens: 1_200, thinkingTokens: 400, ttftMs: 1_000, streamingMs: 5_000 },
      { stepIndices: [6], inputTokens: 2_000, cacheReadTokens: 98_000, outputTokens: 600, thinkingTokens: 150, ttftMs: 1_200, streamingMs: 4_800 }
    ]
  });

  const svc = new analytics.SqliteAnalyticsService(baseDir, join(baseDir, 'cli'), join(baseDir, 'cache'));
  const metrics = svc.getActiveSessionMetrics(cid, { strict: true });
  assert.ok(metrics?.turnSummaries, '应生成 turnSummaries');
  assert.equal(metrics.turnSummaries.length, 3);

  const [turn1, turn2, turn3] = metrics.turnSummaries;
  assert.equal(turn1.turnIndex, 1);
  assert.equal(turn1.inherited, true, '分叉点前的历史轮次应保留并标记 inherited=true');
  assert.equal(turn1.wallDurationMs, 20_000);
  assert.equal(turn1.modelDurationMs, 12_000);
  assert.equal(turn1.toolAndWaitMs, 8_000);
  assert.equal(turn1.inputTokens, 15_000);
  assert.equal(turn1.cacheReadTokens, 100_000);
  assert.equal(turn1.totalInputTokens, 115_000);
  assert.equal(turn1.outputTokens, 2_000);
  assert.equal(turn1.thinkingTokens, 700);
  assert.equal(turn1.totalTokens, 117_000);
  assert.equal(turn1.generationCount, 2);
  assert.equal(turn1.status, 'completed');

  assert.equal(turn2.turnIndex, 2);
  assert.equal(turn2.inherited, undefined);
  assert.equal(turn2.wallDurationMs, 15_000);
  assert.equal(turn2.modelDurationMs, 6_000);
  assert.equal(turn2.toolAndWaitMs, 9_000);
  assert.equal(turn2.totalInputTokens, 100_000);
  assert.equal(turn2.cacheHitRate, 98);
  assert.equal(turn2.outputTokens, 600);
  assert.equal(turn2.totalTokens, 100_600);
  assert.equal(turn2.status, 'completed');

  assert.equal(turn3.turnIndex, 3);
  assert.equal(turn3.status, 'running', '末轮仍在流式思考时应标记为 running');
});

test('本轮子代理合并：按首次派发 stepIndex 合并子代理与孙子代理，免疫后续 CHECKPOINT 污染', async (t) => {
  const { analytics, subagent } = await getMods();
  const baseDir = mkdtempSync(join(tmpdir(), 'agy-turn-sub-'));
  t.after(() => rmSync(baseDir, { recursive: true, force: true }));

  const parentCid = 'bbbbbbbb-2222-4222-8222-222222222222';
  const subA = 'cccccccc-3333-4333-8333-333333333333';
  const grandA1 = 'dddddddd-4444-4444-8444-444444444444';
  const subB = 'eeeeeeee-5555-4555-8555-555555555555';
  const t0 = 1_765_410_000_000;

  createConversationDb(join(baseDir, 'conversations', `${parentCid}.db`), {
    steps: [
      { idx: 0, stepType: 14, status: 3, createdMs: t0, completedMs: t0 + 10 },
      { idx: 2, stepType: 15, status: 3, createdMs: t0 + 1_000, completedMs: t0 + 5_000 },
      { idx: 6, stepType: 15, status: 3, createdMs: t0 + 10_000, completedMs: t0 + 18_000 },
      { idx: 10, stepType: 14, status: 3, createdMs: t0 + 50_000, completedMs: t0 + 50_010 },
      { idx: 14, stepType: 15, status: 3, createdMs: t0 + 52_000, completedMs: t0 + 62_000 }
    ],
    gens: [
      { stepIndices: [2, 6], inputTokens: 4_000, cacheReadTokens: 16_000, outputTokens: 1_000, thinkingTokens: 200, ttftMs: 1_000, streamingMs: 3_000 },
      { stepIndices: [14], inputTokens: 1_000, cacheReadTokens: 19_000, outputTokens: 500, thinkingTokens: 100, ttftMs: 800, streamingMs: 2_200 }
    ]
  });

  // 写入父会话 transcript.jsonl：第 1 轮 step 2 派发 subA，第 2 轮 step 12 派发 subB，且第 2 轮含旧 subA 的 CHECKPOINT 噪音
  const logDir = join(baseDir, 'brain', parentCid, '.system_generated', 'logs');
  mkdirSync(logDir, { recursive: true });
  writeFileSync(
    join(logDir, 'transcript.jsonl'),
    [
      JSON.stringify({ step_index: 2, type: 'PLANNER_RESPONSE', created_at: new Date(t0 + 2_000).toISOString(), tool_calls: [{ name: 'invoke_subagent', args: { Role: 'Code Researcher' } }] }),
      JSON.stringify({ step_index: 3, type: 'GENERIC', created_at: new Date(t0 + 2_500).toISOString(), content: `Created the following subagent: {"conversationId":"${subA}"}` }),
      JSON.stringify({ step_index: 12, type: 'PLANNER_RESPONSE', created_at: new Date(t0 + 52_000).toISOString(), tool_calls: [{ name: 'invoke_subagent', args: { Role: 'Test Runner' } }] }),
      JSON.stringify({ step_index: 13, type: 'GENERIC', created_at: new Date(t0 + 52_500).toISOString(), content: `Created the following subagent: {"conversationId":"${subB}"}` }),
      JSON.stringify({ step_index: 15, type: 'CHECKPOINT', created_at: new Date(t0 + 62_000).toISOString(), content: `Snapshot mentions {"conversationId":"${subA}"}` })
    ].join('\n'),
    'utf8'
  );

  const refs = subagent.extractSubagentTurnRefsFromTranscript(parentCid, join(baseDir, 'brain'));
  assert.equal(refs.length, 2);
  assert.equal(refs.find((r) => r.conversationId === subA)?.stepIndex, 2);
  assert.equal(refs.find((r) => r.conversationId === subB)?.stepIndex, 12);

  const svc = new analytics.SqliteAnalyticsService(baseDir, join(baseDir, 'cli'), join(baseDir, 'cache'));
  const baseSession = svc.getActiveSessionMetrics(parentCid, { strict: true });

  const mockAttribution = {
    parentConversationId: parentCid,
    parentTitle: 'Test',
    parentTokens: 41_500,
    parentCostUsd: 0.05,
    subagentTotalTokens: 13_500,
    subagentCostUsd: 0.02,
    combinedTotalTokens: 55_000,
    combinedCostUsd: 0.07,
    subagentSharePercent: 24.5,
    subagentCount: 3,
    activeSubagentCount: 0,
    modelConsistency: { status: 'consistent', primaryModel: 'gemini-4-neon', plannerModel: '', executionModel: '', distinctModels: ['gemini-4-neon'], switchCount: 0, switches: [], summary: '' },
    nodes: [
      {
        conversationId: subA, title: 'Researcher', role: 'Code Researcher', depth: 1, parentConversationId: parentCid,
        modelName: 'gemini-4-neon', inputTokens: 2_000, cacheReadTokens: 6_000, outputTokens: 500, thinkingTokens: 100,
        totalTokens: 8_500, cacheHitRate: 75, estimatedCostUsd: 0.01, generationCount: 3, phase: 'completed', lastModifiedMs: t0 + 15_000
      },
      {
        conversationId: grandA1, title: 'Sub-Helper', role: 'Grandchild', depth: 2, parentConversationId: subA,
        modelName: 'gemini-4-flash', inputTokens: 500, cacheReadTokens: 1_500, outputTokens: 200, thinkingTokens: 50,
        totalTokens: 2_200, cacheHitRate: 75, estimatedCostUsd: 0.004, generationCount: 1, phase: 'completed', lastModifiedMs: t0 + 14_000
      },
      {
        conversationId: subB, title: 'Runner', role: 'Test Runner', depth: 1, parentConversationId: parentCid,
        modelName: 'gemini-4-flash', inputTokens: 800, cacheReadTokens: 1_800, outputTokens: 200, thinkingTokens: 0,
        totalTokens: 2_800, cacheHitRate: 69.2, estimatedCostUsd: 0.006, generationCount: 2, phase: 'completed', lastModifiedMs: t0 + 60_000
      }
    ]
  };

  const merged = subagent.mergeSubagentsIntoTurnSummaries(baseSession, mockAttribution, {
    brainRoot: join(baseDir, 'brain'),
    runState: 'RUN_STATE_IDLE'
  });

  const [t1, t2] = merged.turnSummaries;
  // 第 1 轮：主对话 (4000+16000+1000=21000) + subA (8500) + grandA1 (2200) = 31700
  assert.equal(t1.subagentCount, 2);
  assert.equal(t1.mainTotalTokens, 21_000);
  assert.equal(t1.subagentTotalTokens, 10_700);
  assert.equal(t1.totalTokens, 31_700);
  assert.equal(t1.totalInputTokens, 30_000);
  assert.equal(t1.outputTokens, 1_700);
  assert.equal(t1.thinkingTokens, 350);
  assert.equal(t1.generationCount, 5);

  // 第 2 轮：主对话 (20500) + subB (2800) = 23300（绝不被旧 CHECKPOINT 混入 subA）
  assert.equal(t2.subagentCount, 1);
  assert.equal(t2.subagentTotalTokens, 2_800);
  assert.equal(t2.totalTokens, 23_300);
  assert.equal(t2.status, 'completed');

  // 运行中态守卫：服务端仍在运行或子代理活跃时末轮标记为 running
  const runningMerged = subagent.mergeSubagentsIntoTurnSummaries(baseSession, mockAttribution, {
    brainRoot: join(baseDir, 'brain'),
    runState: 'RUN_STATE_RUNNING'
  });
  assert.equal(runningMerged.turnSummaries[1].status, 'running');
});

test('分项微标格式化与悬停明细浮层 HTML 渲染（含 XSS 防护与中英双语）', async () => {
  const { badge } = await getMods();
  assert.equal(badge.formatTurnDuration(450), '450ms');
  assert.equal(badge.formatTurnDuration(18_722), '18.7s');
  assert.equal(badge.formatTurnDuration(284_124), '4m 44s');
  assert.equal(badge.formatTurnDuration(3_720_000), '1h 2m');
  assert.equal(badge.formatTurnDuration(null), '--');

  assert.equal(badge.formatCompactTokens(544), '544');
  assert.equal(badge.formatCompactTokens(264_100), '264.1K');
  assert.equal(badge.formatCompactTokens(2_210_602), '2.21M');

  const sampleTurn = {
    turnIndex: 2,
    startStepIdx: 10,
    endStepIdx: 30,
    startedAtMs: 1_765_410_000_000,
    completedAtMs: 1_765_410_018_700,
    wallDurationMs: 18_700,
    modelDurationMs: 14_200,
    toolAndWaitMs: 4_500,
    avgTtftMs: 1_300,
    streamingTps: 62.5,
    inputTokens: 5_100,
    cacheReadTokens: 259_000,
    totalInputTokens: 264_100,
    outputTokens: 666,
    thinkingTokens: 220,
    totalTokens: 264_766,
    cacheHitRate: 98.1,
    generationCount: 4,
    estimatedCostUsd: 0.0454,
    mainInputTokens: 4_000,
    mainCacheReadTokens: 220_000,
    mainOutputTokens: 500,
    mainThinkingTokens: 180,
    mainTotalTokens: 224_500,
    mainGenerationCount: 2,
    mainCostUsd: 0.036,
    subagentCount: 1,
    subagentInputTokens: 1_100,
    subagentCacheReadTokens: 39_000,
    subagentOutputTokens: 166,
    subagentThinkingTokens: 40,
    subagentTotalTokens: 40_266,
    subagentGenerationCount: 2,
    subagentCostUsd: 0.0094,
    subagents: [
      {
        conversationId: 'sub-1',
        role: '<script>alert(1)</script>调研员',
        modelName: 'gemini-4-flash',
        inputTokens: 1_100,
        cacheReadTokens: 39_000,
        outputTokens: 166,
        thinkingTokens: 40,
        totalTokens: 40_266,
        generationCount: 2,
        estimatedCostUsd: 0.0094
      }
    ],
    modelName: 'gemini-4-neon',
    models: ['gemini-4-neon', 'gemini-4-flash'],
    status: 'completed'
  };

  const zhParts = badge.formatTurnInlineBadgeParts(sampleTurn, 'zh-CN');
  assert.equal(zhParts.durationText, '18.7s');
  assert.equal(zhParts.inputText, '↑264.1K');
  assert.equal(zhParts.outputText, '↓666');
  assert.equal(zhParts.cacheText, '98% 缓存');
  assert.equal(zhParts.cacheTone, 'ok');
  assert.equal(zhParts.subagentText, '含1子代理');

  const enParts = badge.formatTurnInlineBadgeParts(sampleTurn, 'en');
  assert.equal(enParts.cacheText, '98% cache');
  assert.equal(enParts.subagentText, '+1 sub');

  const html = badge.renderTurnStatsTooltipHtml(sampleTurn, 'zh-CN');
  assert.ok(html.includes('第 2 轮对话统计'));
  assert.ok(html.includes('18.7s'));
  assert.ok(html.includes('模型 14.2s'));
  assert.ok(html.includes('工具/等待 4.5s'));
  assert.ok(html.includes('259,000'));
  assert.ok(html.includes('5,100'));
  assert.ok(html.includes('666'));
  assert.ok(html.includes('含思考 220'));
  assert.ok(html.includes('本轮子代理已合并（1 个）'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;调研员'));
  assert.ok(!html.includes('<script>alert(1)</script>'), '角色名必须严格 HTML 转义');
});

test('DOM 操作栏归一化与多轮抗错位对齐（含同轮多回复去重、加载更早消息尾对齐、/btw 排除）', async () => {
  const { badge } = await getMods();

  // 构建轻量模拟 DOM 节点树，支持 parentElement / children / contains / compareDocumentPosition
  let seq = 0;
  function makeNode({ tag = 'DIV', attrs = {}, text = '', rect = { height: 28, width: 220, top: 0, left: 0 }, children = [] } = {}) {
    const attrMap = new Map(Object.entries(attrs));
    const node = {
      _order: ++seq,
      tagName: tag,
      parentElement: null,
      children: [],
      get textContent() {
        if (this.children.length === 0) return text;
        return [text, ...this.children.map((c) => c.textContent)].filter(Boolean).join(' ');
      },
      getBoundingClientRect: () => rect,
      getAttribute: (k) => attrMap.get(k) ?? null,
      hasAttribute: (k) => attrMap.has(k),
      matches(sel) {
        return sel.split(',').some((raw) => {
          const s = raw.trim();
          const mAttr = /^([a-z0-9]*)?\[([^=\]]+)(?:="([^"]*)")?\]$/i.exec(s);
          if (mAttr) {
            if (mAttr[1] && mAttr[1].toUpperCase() !== this.tagName) return false;
            if (mAttr[3] !== undefined) return this.getAttribute(mAttr[2]) === mAttr[3];
            return this.hasAttribute(mAttr[2]);
          }
          if (/^[a-z0-9]+$/i.test(s)) return this.tagName === s.toUpperCase();
          return false;
        });
      },
      closest(sel) {
        let cur = this;
        while (cur) {
          if (cur.matches(sel)) return cur;
          cur = cur.parentElement;
        }
        return null;
      },
      contains(other) {
        let cur = other;
        while (cur) {
          if (cur === this) return true;
          cur = cur.parentElement;
        }
        return false;
      },
      querySelector(sel) {
        return this.querySelectorAll(sel)[0] ?? null;
      },
      querySelectorAll(sel) {
        const out = [];
        const walk = (n) => {
          for (const c of n.children) {
            if (c.matches(sel)) out.push(c);
            walk(c);
          }
        };
        walk(this);
        return out;
      },
      compareDocumentPosition(other) {
        if (this === other) return 0;
        return this._order < other._order ? 4 : 2;
      }
    };
    for (const c of children) {
      c.parentElement = node;
      node.children.push(c);
    }
    return node;
  }

  // 场景 1：[aria-label="回复操作"] 只包图标按钮，同级兄弟是 "3 分钟前" -> 应自动提升至共同紧凑横行
  const btnCopy = makeNode({ tag: 'BUTTON', attrs: { 'aria-label': '复制' } });
  const btnGood = makeNode({ tag: 'BUTTON', attrs: { 'aria-label': '赞一个' } });
  const actionsWrap = makeNode({ tag: 'DIV', attrs: { 'aria-label': '回复操作' }, children: [btnCopy, btnGood] });
  const timeSpan = makeNode({ tag: 'SPAN', text: '3 分钟前' });
  const outerBar = makeNode({ tag: 'DIV', children: [actionsWrap, timeSpan] });
  const msgCard = makeNode({ tag: 'DIV', attrs: { 'data-testid': 'agent-response' }, children: [outerBar] });
  assert.equal(badge.resolveActionRowMountHost(actionsWrap), outerBar, '应提升挂载至含「3 分钟前」的紧凑横行');
  assert.equal(badge.resolveActionRowMountHost(btnGood), outerBar, '从赞按钮 fallback 也应归一化到同一横行');
  assert.ok(msgCard.contains(outerBar));

  // 场景 1b：若父容器内的子元素纵向堆叠（两行 top 差 >= 16px），绝不可误爬到纵排父容器导致换行
  const stackedRowA = makeNode({
    tag: 'DIV',
    attrs: { 'aria-label': '回复操作' },
    rect: { height: 24, width: 180, top: 100, left: 0 },
    children: [makeNode({ tag: 'BUTTON', attrs: { 'aria-label': '赞一个' }, rect: { height: 24, width: 24, top: 100, left: 0 } })]
  });
  const stackedRowB = makeNode({
    tag: 'SPAN',
    text: '3 分钟前',
    rect: { height: 18, width: 60, top: 130, left: 0 }
  });
  makeNode({ tag: 'DIV', rect: { height: 50, width: 220, top: 100, left: 0 }, children: [stackedRowA, stackedRowB] });
  assert.equal(badge.resolveActionRowMountHost(stackedRowA), stackedRowA, '遇到纵向堆叠父容器时应停留在当前水平操作行');

  // 场景 1c：若外层容器只包着唯一一层含按钮与相对时间的水平子行，应下沉到最内层避免被子容器顶部间距错位
  const innerCopy = makeNode({ tag: 'BUTTON', attrs: { 'aria-label': '复制' }, rect: { height: 24, width: 24, top: 24, left: 0 } });
  const innerGood = makeNode({ tag: 'BUTTON', attrs: { 'aria-label': '赞一个' }, rect: { height: 24, width: 24, top: 24, left: 28 } });
  const innerTime = makeNode({ tag: 'SPAN', text: '5 分钟前', rect: { height: 16, width: 52, top: 28, left: 60 } });
  const innerTightRow = makeNode({
    tag: 'DIV',
    rect: { height: 24, width: 240, top: 24, left: 0 },
    children: [innerCopy, innerGood, innerTime]
  });
  const outerSingleWrap = makeNode({
    tag: 'DIV',
    attrs: { 'aria-label': '回复操作' },
    rect: { height: 48, width: 480, top: 0, left: 0 },
    children: [innerTightRow]
  });
  assert.equal(badge.resolveActionRowMountHost(outerSingleWrap), innerTightRow, '单子层外框应自动下沉到最内层紧凑操作行');

  // 场景 1d：纵向中心线闭环校准（含图标优先、零漂移稳态、布局复位归零与异常极值夹紧）
  const svgIcon = makeNode({ tag: 'SVG', rect: { height: 16, width: 16, top: 28, left: 4 } });
  const paddedBtn = makeNode({ tag: 'BUTTON', rect: { height: 40, width: 24, top: 8, left: 0 }, children: [svgIcon] });
  const normalBtn = makeNode({ tag: 'BUTTON', rect: { height: 24, width: 24, top: 24, left: 28 } });
  const calTime = makeNode({ tag: 'SPAN', text: '5 分钟前', rect: { height: 16, width: 52, top: 28, left: 60 } });
  const calBadge = makeNode({
    tag: 'SPAN',
    attrs: { [badge.TURN_STATS_BADGE_ATTR]: '1' },
    rect: { height: 24, width: 240, top: 6, left: 580 }
  });
  const calRow = makeNode({
    tag: 'DIV',
    rect: { height: 48, width: 840, top: 0, left: 0 },
    children: [paddedBtn, normalBtn, calTime, calBadge]
  });
  assert.equal(badge.computeTurnBadgeVerticalOffset(calRow, calBadge), 18, '应按原生图标与相对时间中线精准下移 18px');

  // 稳态二次校准：已应用 18px 偏移后 badge 到达 top=24（中线 36），应稳定保持 18px 零抖动
  const alignedBadge = makeNode({
    tag: 'SPAN',
    attrs: { [badge.TURN_STATS_BADGE_ATTR]: '1', [badge.TURN_STATS_OFFSET_Y_ATTR]: '18' },
    rect: { height: 24, width: 240, top: 24, left: 580 }
  });
  const calRowSteady = makeNode({ tag: 'DIV', children: [paddedBtn, normalBtn, calTime, alignedBadge] });
  assert.equal(badge.computeTurnBadgeVerticalOffset(calRowSteady, alignedBadge), 18, '二次复核已对齐时应维持原偏移不抖动');

  // 宿主自行对齐后（原偏移 18px 叠加导致 badge 下冲到 top=42），闭环计算应回落清零为 0
  const overshotBadge = makeNode({
    tag: 'SPAN',
    attrs: { [badge.TURN_STATS_BADGE_ATTR]: '1', [badge.TURN_STATS_OFFSET_Y_ATTR]: '18' },
    rect: { height: 24, width: 240, top: 42, left: 580 }
  });
  const calRowReset = makeNode({ tag: 'DIV', children: [paddedBtn, normalBtn, calTime, overshotBadge] });
  assert.equal(badge.computeTurnBadgeVerticalOffset(calRowReset, overshotBadge), 0, '宿主自行对齐后应自动归零偏移量');

  // 隐藏元素（宽高为 0）安全跳过；极小亚像素误差（< 0.75px）归零
  const hiddenBadge = makeNode({
    tag: 'SPAN',
    attrs: { [badge.TURN_STATS_BADGE_ATTR]: '1' },
    rect: { height: 0, width: 0, top: 0, left: 0 }
  });
  assert.equal(badge.computeTurnBadgeVerticalOffset(calRow, hiddenBadge), null, '不可见元素不得写入纵向偏移');
  const microDriftBadge = makeNode({
    tag: 'SPAN',
    attrs: { [badge.TURN_STATS_BADGE_ATTR]: '1' },
    rect: { height: 24, width: 240, top: 23.6, left: 580 }
  });
  const calRowMicro = makeNode({ tag: 'DIV', children: [normalBtn, calTime, microDriftBadge] });
  assert.equal(badge.computeTurnBadgeVerticalOffset(calRowMicro, microDriftBadge), 0, '小于 0.75px 的细微偏差应归零');

  // 验证单行右对齐纯净无边框样式契约（方案 A：无外框零底色、单行不折行、支持纵向对齐偏移变量、悬停轻底色）
  const darkPalette = {
    isDark: true,
    sidebarBg: '#101218',
    panelBg: '#14171f',
    surfaceRaised: '#1c202a',
    surfaceSelected: '#242936',
    surfaceWell: '#0f1218',
    border: 'rgba(255,255,255,0.08)',
    borderStrong: 'rgba(255,255,255,0.14)',
    scrim: 'rgba(0,0,0,0.5)',
    shadow: '0 8px 24px rgba(0,0,0,0.4)',
    text: '#f1f5f9',
    muted: '#94a3b8',
    accent: '#2dd4bf',
    accentFg: '#04131c',
    accentSoft: 'rgba(45,212,191,0.16)',
    ok: '#34d399',
    warn: '#fbbf24',
    danger: '#fb7185'
  };
  const hostCss = badge.buildTurnStatsBadgeHostCss(darkPalette, 'full');
  const lightHostCss = badge.buildTurnStatsBadgeHostCss({ ...darkPalette, isDark: false }, 'full');
  for (const css of [hostCss, lightHostCss]) {
    assert.ok(css.includes('flex-wrap: nowrap !important'), '操作栏必须保持单行不折行');
    assert.ok(css.includes('margin-left: auto !important'), '微标必须自动推至同一行最右侧');
    assert.ok(css.includes('background-color: transparent;'), '默认态应为透明无底色');
    assert.ok(css.includes('border: none;'), '默认态应彻底去掉外边框');
    assert.ok(css.includes('box-shadow: none;'), '默认态应去掉内高光与阴影');
    assert.ok(css.includes('border-radius: 6px;'), '微标圆角应与原生图标按钮保持 6px 一致');
    assert.ok(css.includes('transform: translateY(var(--ap-ts-oy, 0px));'), '应支持闭环纵向对齐偏移量变量');
    assert.ok(css.includes(':focus-visible'), '键盘聚焦态必须保留清晰焦点环');
    assert.ok(css.includes('.ap-ts-sep'), '分项之间应采用精致细竖线分隔');
  }

  // 回归校验：悬停明细卡片默认隐藏态必须不拦截鼠标/滚轮事件，防止透明砖块挡住代码复制按钮与文本选区
  const tooltipCss = badge.buildTurnStatsTooltipShadowCss(
    {
      isDark: true,
      sidebarBg: '#101218',
      panelBg: '#14171f',
      surfaceRaised: '#1c202a',
      surfaceSelected: '#242936',
      surfaceWell: '#0f1218',
      border: 'rgba(255,255,255,0.08)',
      borderStrong: 'rgba(255,255,255,0.14)',
      scrim: 'rgba(0,0,0,0.5)',
      shadow: '0 8px 24px rgba(0,0,0,0.4)',
      text: '#f1f5f9',
      muted: '#94a3b8',
      accent: '#2dd4bf',
      accentFg: '#04131c',
      accentSoft: 'rgba(45,212,191,0.16)',
      ok: '#34d399',
      warn: '#fbbf24',
      danger: '#fb7185'
    },
    'full'
  );
  const baseCardBlock = tooltipCss.match(/\.ts-card\s*\{([\s\S]*?)\}/)?.[1] ?? '';
  const visibleCardBlock = tooltipCss.match(/\.ts-card\[data-visible="1"\]\s*\{([\s\S]*?)\}/)?.[1] ?? '';
  assert.ok(baseCardBlock.includes('pointer-events: none;'), '隐藏态 .ts-card 必须为 pointer-events: none');
  assert.ok(baseCardBlock.includes('visibility: hidden;'), '隐藏态 .ts-card 必须为 visibility: hidden');
  assert.ok(!baseCardBlock.includes('pointer-events: auto;'), '隐藏态 .ts-card 绝不可开启 pointer-events: auto');
  assert.ok(visibleCardBlock.includes('pointer-events: auto;'), '仅 data-visible="1" 显式可见时才允许 pointer-events: auto');
  assert.ok(visibleCardBlock.includes('visibility: visible;'), '可见态 .ts-card 必须恢复 visibility: visible');

  // 场景 2：侧边 /btw 面板内的操作栏必须被排除
  const btwBtn = makeNode({ tag: 'BUTTON', attrs: { 'aria-label': 'Good response' } });
  const btwRow = makeNode({ tag: 'DIV', attrs: { 'aria-label': 'Response actions' }, children: [btwBtn] });
  makeNode({ tag: 'DIV', attrs: { 'data-testid': 'side-question-panel' }, children: [btwRow] });
  assert.equal(badge.resolveActionRowMountHost(btwRow), null, '/btw 侧栏面板中的操作栏不得被挂载');

  // 场景 3：同轮多回复去重 + 末轮 running 跳过 + 加载更早消息尾对齐
  const u1 = makeNode({ tag: 'DIV', attrs: { 'data-testid': 'user-message' } });
  const r1Mid = makeNode({ tag: 'DIV' });
  const r1Final = makeNode({ tag: 'DIV' });
  const u2 = makeNode({ tag: 'DIV', attrs: { 'data-testid': 'user-message' } });
  const r2Final = makeNode({ tag: 'DIV' });
  const u3 = makeNode({ tag: 'DIV', attrs: { 'data-testid': 'user-message' } });
  const r3Running = makeNode({ tag: 'DIV' });

  const mkTurn = (turnIndex, status = 'completed') => ({
    turnIndex, startStepIdx: turnIndex * 10, endStepIdx: turnIndex * 10 + 5,
    startedAtMs: 1000, completedAtMs: 5000, wallDurationMs: 4000, modelDurationMs: 3000, toolAndWaitMs: 1000,
    avgTtftMs: 500, streamingTps: 40,
    inputTokens: 1000, cacheReadTokens: 4000, totalInputTokens: 5000, outputTokens: 200, thinkingTokens: 0, totalTokens: 5200,
    cacheHitRate: 80, generationCount: 1, estimatedCostUsd: 0.01,
    mainInputTokens: 1000, mainCacheReadTokens: 4000, mainOutputTokens: 200, mainThinkingTokens: 0, mainTotalTokens: 5200, mainGenerationCount: 1, mainCostUsd: 0.01,
    subagentCount: 0, subagentInputTokens: 0, subagentCacheReadTokens: 0, subagentOutputTokens: 0, subagentThinkingTokens: 0, subagentTotalTokens: 0, subagentGenerationCount: 0, subagentCostUsd: 0,
    modelName: 'gemini-4-neon', models: ['gemini-4-neon'], status
  });

  const aligned = badge.alignActionRowsToTurns({
    actionRows: [r1Mid, r1Final, r2Final, r3Running],
    userMessages: [u1, u2, u3],
    turnSummaries: [mkTurn(1), mkTurn(2), mkTurn(3, 'running')]
  });
  assert.equal(aligned.length, 2, '第 1 轮两条回复应去重仅保留最后一条，第 3 轮 running 应跳过');
  assert.equal(aligned[0].row, r1Final);
  assert.equal(aligned[0].turn.turnIndex, 1);
  assert.equal(aligned[1].row, r2Final);
  assert.equal(aligned[1].turn.turnIndex, 2);

  // 场景 4：加载更早消息（页面仅显示后 2 轮，但 SQLite 有 4 轮）-> 尾对齐到第 3、4 轮
  const tailAligned = badge.alignActionRowsToTurns({
    actionRows: [r1Final, r2Final],
    userMessages: [u1, u2],
    turnSummaries: [mkTurn(1), mkTurn(2), mkTurn(3), mkTurn(4)],
    hasLoadOlderBanner: true
  });
  assert.deepEqual(tailAligned.map((x) => x.turn.turnIndex), [3, 4], '仅渲染近期轮次时应尾对齐防错位');
});

test('设置项默认值、持久化与设置中心检索命中', async (t) => {
  const { settings, settingsView } = await getMods();
  const dir = mkdtempSync(join(tmpdir(), 'agy-turn-cfg-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  assert.equal(settings.DEFAULT_SETTINGS.layer2Cdp.turnStats, true);
  // 旧配置缺少 turnStats 时默认开启
  writeFileSync(join(dir, 'settings.json'), JSON.stringify({ layer2Cdp: { enabled: true } }), 'utf8');
  assert.equal(settings.loadSettings(dir).layer2Cdp.turnStats, true);

  settings.saveSettings(dir, { layer2Cdp: { turnStats: false } });
  assert.equal(settings.loadSettings(dir).layer2Cdp.turnStats, false);

  const merged = settings.mergeSettings({ layer2Cdp: { enabled: true, turnStats: true } });
  const hits = settingsView.searchSettingsItems({ settings: merged, layer2Status: { state: 'connected' } }, '耗时');
  assert.ok(hits.some((item) => item.id === 'layer2Cdp.turnStats'), '设置中心搜索「耗时」应命中 layer2Cdp.turnStats');
});
