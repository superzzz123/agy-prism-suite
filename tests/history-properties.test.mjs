import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import ts from 'typescript';

const dir = mkdtempSync(join(tmpdir(), 'prism-history-'));
after(() => rmSync(dir, { recursive: true, force: true }));
let serial = 0;

// 仅在测试构建中导出内部函数。截断 sidecar 的服务初始化，避免访问真实会话。
async function load(file, extra = '', before = '') {
  const path = resolve(file + '.ts');
  let contents = readFileSync(path, 'utf8');
  if (before) {
    assert.ok(contents.includes(before), before);
    contents = contents.split(before)[0];
  }
  if (extra) contents += '\nexport { ' + extra + ' };';
  const outfile = join(dir, ++serial + '.mjs');
  await build({ stdin: { contents, loader: 'ts', resolveDir: dirname(path) },
    bundle: true, platform: 'node', format: 'esm', outfile });
  return import(pathToFileURL(outfile).href);
}

const home = await load('src/cdp-layer/home-studio');
const analytics = await load('src/core/sqlite-analytics');
const bool = [false, true];

test('33a1c2c / 52d59a3 工作台不同锚点下保持可见区、输入区和卡片边界', () => {
  for (const stageWidth of [320, 280, 332, 390, 489, 490, 680, 1440]) {
    for (const height of [210, 83, 84, 209.9, 210.5, 252, 270, 429, 430, 860]) {
      for (const view of ['studio', 'minimal']) for (const hasNativeHomeGreeting of bool) {
        for (const composerLeft of [-40, 20, stageWidth / 2]) {
          const m = home.computeHomeStudioLayoutMetrics({ stageWidth, stageTop: 10, stageLeft: 0,
            composerTop: height + 98, composerLeft, composerWidth: stageWidth - 40, hasNativeHomeGreeting }, view);
          assert.equal(m.visible, height >= 84);
          assert.equal(m.suppressNativeHome, height >= 210 && view !== 'minimal');
          if (!m.visible) continue;
          assert.ok(m.shellTop >= 0 && m.shellTop + m.shellHeight <= height, JSON.stringify(m));
          assert.ok(m.shellLeft >= 0 && m.shellLeft + m.cardWidth <= stageWidth, JSON.stringify(m));
          assert.equal(m.cardHeight > 0, !m.hideCard);
        }
      }
    }
  }
});

test('58dac27 跨项目只有最近 15 秒内未编辑且未改标签或分区的托管空壳可以丢弃', async (t) => {
  const { findRelocatableBlankConversation: find, recentEmptyCreatedByDir: records } =
    await load('src/cdp-layer/sidecar', 'findRelocatableBlankConversation, recentEmptyCreatedByDir', 'interface CdpTarget {');
  const now = 200000;
  t.mock.method(Date, 'now', () => now);
  const conversationId = 'draft-session-1';
  for (const age of [-1, 0, 14999, 15000, 15001]) for (const tagged of bool) for (const folderId of ['a', 'b', null]) {
    for (const project of ['beta', 'alpha']) for (const change of [{}, { title: '人工标题' }, { stepCount: 1 },
      { preview: '消息' }, { hasChildForks: true }, { lastUserInputStepIndex: 0 }, { notFullyIdle: true }]) {
      records.set('dir', [{ conversationId, projectId: 'alpha', projectKey: 'alpha', folderId: 'a', createdAtMs: now - age }]);
      const row = { conversationId, projectId: 'alpha', title: '', stepCount: 0, ...change };
      const meta = { tags: tagged ? ['keep'] : [], folderId };
      const hit = find('dir', new Map([[conversationId, row]]), { folders: [], sessions: { [conversationId]: meta } },
        { activeConversationId: conversationId, resolvedProjectId: project, rawProjectKey: project,
          targetFolderId: 'c', targetFolderProjectKey: project });
      const eligible = age >= 0 && age <= 15000 && !tagged && folderId === 'a' && !Object.keys(change).length;
      assert.equal(Boolean(hit), eligible, JSON.stringify({ age, tagged, folderId, change, project }));
      assert.equal(Boolean(hit?.canDiscardOnProjectSwitch), eligible && project === 'beta');
    }
  }
});

test('6d0c844 有会话内容时，欢迎词和空白标题不能触发工作台', () => {
  for (const urlConversationId of ['', 'a']) for (const hasNativeHomeGreeting of bool) {
    for (const isRunning of bool) for (const hasTurns of bool) for (const hasRichContent of bool) {
      const actual = home.isBlankNewConversationStage({ urlConversationId, hasNativeHomeGreeting,
        isRunning, hasTurns, hasRichContent, knownSessionTokens: 12 });
      assert.equal(actual, !isRunning && !hasTurns && !hasRichContent && (!urlConversationId || hasNativeHomeGreeting));
    }
  }
});

test('4816477 草稿只在回访空编辑器时预览，已发送内容不再恢复', async () => {
  const { resolveDraftRestorePreview: restore } = await load('src/cdp-layer/composer-enhancements');
  for (const isNewChat of bool) for (const hasLeftConversation of bool) for (const editor of ['', '正在输入']) {
    for (const currentPageSessionId of ['page', 'next']) for (const sent of ['', 'latest', 'recent']) {
      const text = ' 记录\r\n两行\u200b ';
      const actual = restore({ conversationId: 'id', isNewChat, hasLeftConversation, currentPageSessionId,
        currentEditorText: editor, stored: { text, originSessionId: 'page' },
        latestSentUserMessageText: sent === 'latest' ? '记录\n两行' : '',
        recentlySubmittedText: sent === 'recent' ? '记录\n两行' : '' });
      const empty = !isNewChat && !editor;
      assert.deepEqual(actual, { preview: empty && !sent && (hasLeftConversation || currentPageSessionId !== 'page') ? text : null,
        shouldClearStored: empty && Boolean(sent) });
    }
  }
});

test('e79c956 菜单重排仍按标签匹配，异步操作失败后同一文档继续串行', async () => {
  const { findMatchingNativeItem: match, runSerializedNativeMenuOp: run } =
    await load('src/cdp-layer/native-fork-menu', 'runSerializedNativeMenuOp');
  const items = ['Archive', 'Fork', 'Rename'].map(label => ({ label }));
  for (let n = 0; n < items.length; n++) {
    items.push(items.shift());
    for (let index = -1; index <= items.length; index++) {
      assert.equal(match(items, { label: '  FoRk  ', index })?.label, 'Fork');
      assert.equal(match(items, { label: 'Absent', index }), null);
    }
  }
  const trace = [];
  globalThis.document = {};
  try {
    const ids = Array.from({ length: 25 }, (_, i) => i);
    const results = await Promise.allSettled(ids.map(i => run(async () => {
      trace.push('start' + i);
      await Promise.resolve();
      trace.push('end' + i);
      if (i % 5 === 0) throw Error('test');
    })));
    assert.equal(results.filter(r => r.status === 'rejected').length, 5);
    assert.deepEqual(trace, ids.flatMap(i => ['start' + i, 'end' + i]));
  } finally {
    delete globalThis.document;
  }
});

test('f867507 完整缓存重复投影时混合轮归子会话，继承轮不重复计费', () => {
  for (let forkBase = 1; forkBase <= 30; forkBase++) {
    const indices = [[], [0], [forkBase - 1], [forkBase], [0, forkBase], [forkBase, 0], [forkBase + 1]];
    const generations = indices.map((stepIndices, i) => ({ stepIndices, inputTokens: i + 1 }));
    const full = { generations, forkRecord: { forkBase }, stepsMeta: [{ idx: 0 }] };
    const copy = structuredClone(full);
    for (let j = 0; j < 3; j++) {
      const light = analytics.SqliteAnalyticsService.projectLightweightDb(full);
      assert.deepEqual(light.inheritedGenerations, generations.slice(1, 3));
      assert.deepEqual(light.generations, [generations[0], ...generations.slice(3)]);
      assert.deepEqual(full, copy);
    }
  }
});

function generation(stepIndices, i) {
  return { stepIndices, timestampMs: 4000 * i, inputTokens: i + 1, outputTokens: 2, cacheReadTokens: 3,
    thinkingTokens: 0, durationMs: null, streamingMs: null, ttftMs: null, modelName: 'Unknown' };
}

test('轮次分配与线性参考模型等价，重复下标、逆序时间和缺失锚点下生成记录守恒', () => {
  let seed = 1212;
  const rand = n => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % n;
  for (let k = 0; k < 400; k++) {
    const stepsMeta = Array.from({ length: rand(22) }, () => ({ idx: rand(24), stepType: 14, status: 3,
      createdMs: 4000 * (rand(20) + 1), completedMs: null }));
    const generations = Array.from({ length: 1 + rand(36) }, (_, i) =>
      generation(Array.from({ length: rand(5) }, () => rand(36) - 5), i));
    const steps = stepsMeta.toSorted((a, b) => a.idx - b.idx);
    const expected = Array.from({ length: steps.length || 1 }, () => []);
    for (const g of generations) {
      let target = -1;
      for (const idx of [g.stepIndices.at(-1), ...g.stepIndices]) {
        target = steps.findIndex((s, i) => idx >= s.idx && (idx === s.idx || !steps[i + 1] || idx < steps[i + 1].idx));
        if (target >= 0) break;
      }
      if (target < 0 && g.timestampMs) target = steps.findLastIndex(s => s.createdMs <= g.timestampMs + 1000);
      expected.at(target).push(g);
    }
    const actual = analytics.buildConversationTurnSummaries({ stepsMeta, generations });
    assert.deepEqual(actual.map(s => [s.generationCount, s.inputTokens]),
      expected.map(gs => [gs.length, gs.reduce((n, g) => n + g.inputTokens, 0)]));
    for (const s of actual) {
      if (s.startedAtMs != null && s.completedAtMs != null) assert.ok(s.completedAtMs >= s.startedAtMs);
    }
  }
});

test('86c0573 空与非空热力图无断日，当日 96 个时间片计数守恒', () => {
  for (const range of ['today', '7d', '30d', 'all']) for (const count of [0, 1, 9]) {
    const now = Date.now();
    const dashboard = analytics.SqliteAnalyticsService.prototype.getRichUsageDashboard.call({
      richCache: new Map(), readSummariesMap: () => new Map(), flushHistoricalCache() {},
      listDbFiles: (_, source) => count && source === 'desktop'
        ? [{ conversationId: 'fixture', filePath: join(dir, 'fixture.db'), mtimeMs: now, source }] : [],
      readHistoricalDb: () => ({ generations: Array.from({ length: count }, (_, i) => ({
        ...generation([i], i), timestampMs: now, modelName: 'example' })) })
    }, range);
    const days = dashboard.heatmap53w.map(h => Date.parse(h.date));
    assert.ok(days.length >= 365 && days.length <= 371);
    assert.ok(days.slice(1).every((d, i) => d - days[i] === 86400000));
    assert.equal(dashboard.heatmap.length, range === 'all' ? days.length : 28);
    assert.equal(dashboard.todayQuarterSlots.length, 96);
    assert.equal(dashboard.todayQuarterSlots.reduce((n, s) => n + s.requests, 0), count);
  }
});

test('3d47c9c 自动备份前的修改识别与非空状态行数一致', async () => {
  const { inspectGitDirtyStatus } = await load('src/core/self-update', 'inspectGitDirtyStatus');
  mkdirSync(join(dir, '.git'));
  for (const sep of ['\n', '\r\n']) for (let n = 0; n <= 48; n++) {
    const stdout = [' ', ...Array.from({ length: n }, (_, i) => (i % 2 ? ' M ' : '?? ') + '文件 ' + i), ''].join(sep);
    assert.deepEqual(await inspectGitDirtyStatus(dir, async args => {
      assert.deepEqual(args, ['status', '--porcelain']);
      return { stdout };
    }), { dirty: n > 0, count: n });
  }
});

test('1f331e2 / 16d53a5 宠物顺序稳定、去重幂等，上限六只，图标与物种逐一对应', async () => {
  const { ALL_MASCOT_SPECIES: all, normalizeMascotRoster: roster } = await load('src/shared/settings');
  const { MASCOT_ROSTER: fixtures } = await load('design/fixtures/settings-sections');
  assert.deepEqual(fixtures.map(f => f.id).sort(), [...all].sort());
  assert.ok(fixtures.every(f => f.icon?.trim()));
  assert.equal(fixtures.find(f => f.id === 'quad-star').icon, 'sparkle');
  for (const [i, fallback] of all.entries()) for (const duo of bool) {
    const rotated = [...all.slice(i), ...all.slice(0, i)];
    for (let n = 0; n <= all.length; n++) {
      const input = rotated.slice(0, n).flatMap(s => [s, null, s, 'unknown']);
      const result = roster(input, fallback, duo);
      assert.deepEqual(result, rotated.slice(0, n ? Math.min(n, 6) : duo ? 2 : 1));
      assert.deepEqual(roster(result, fallback, duo), result);
    }
  }
});

test('e3d22ce 任务活跃阶段、工具运行与流式思考状态互斥', async () => {
  const task = await load('src/core/task-progress');
  const phases = ['thinking', 'running_tool', 'waiting_subagent', 'completed', 'idle', 'error', null];
  assert.deepEqual(phases.filter(task.isRunningTaskPhase), phases.slice(0, 3));
  for (let stepType = 0; stepType < 32; stepType++) for (let status = 0; status <= 9; status++) {
    const step = { stepType, status };
    assert.equal(task.isTailStepStreamingThinking(step), [0, 15].includes(stepType) && status === 8);
    assert.equal(task.isTailStepRunningTool(step), status === 2);
  }
});

test('d21bc49 Windows 进程清单单条与数组等价，主窗口识别与辅助进程次序无关', async () => {
  const { parseWindowsProcessSnapshot: parse, detectWindowsDesktopHost: host } = await load('src/cdp-layer/host-relauncher');
  for (let pid = 10; pid <= 80; pid++) {
    const exe = 'C:\\Program Files\\Antigravity\\Antigravity.exe';
    const main = { ProcessId: String(pid), ParentProcessId: 1, ExecutablePath: exe, CommandLine: '"' + exe + '"' };
    const child = { ...main, ProcessId: pid + 1, CommandLine: main.CommandLine + ' --type=renderer' };
    assert.deepEqual(parse(JSON.stringify(main)), parse(JSON.stringify([main])));
    for (const entries of [[child, main], [main, child]]) {
      const found = host(parse(JSON.stringify(entries)));
      assert.equal(found.pid, pid);
      assert.equal(found.state, 'bare');
    }
  }
});

test('41de2ba 遍历七个后台模块的进程调用，逐个校验隐藏控制台选项', () => {
  for (const name of ['core/agy-fast-sync', 'core/auto-title-service', 'core/mascot-assistant', 'hooks/auto-title',
    'hooks/session-start', 'mcp/agy-fast-bridge', 'mcp/fast-tools']) {
    const path = 'src/' + name + '.ts';
    const file = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
    let calls = 0;
    function visit(node) {
      if (ts.isCallExpression(node) && /^(spawn|spawnSync|execFile|execFileAsync|execFileSync)$/.test(node.expression.getText())) {
        const opts = node.arguments.find(ts.isObjectLiteralExpression);
        const hide = opts?.properties.find(p => p.name?.getText() === 'windowsHide');
        assert.equal(hide?.initializer?.kind, ts.SyntaxKind.TrueKeyword, path + ' @ ' + node.getStart());
        calls++;
      }
      ts.forEachChild(node, visit);
    }
    visit(file);
    assert.ok(calls > 0, path);
  }
});

test('2c69925 / da6f9d7 普通多字节请求在每个字节边界分片后仍逐条完整交付', async () => {
  const { createStdioFrameParser } = await load('src/mcp/protocol');
  const requests = ['中文', '🪴', 'A + B'].map((text, id) => ({ id, method: 'example', jsonrpc: '2.0', params: { text } }));
  for (const framed of bool) {
    const bytes = Buffer.from(requests.map(r => {
      const json = JSON.stringify(r);
      return framed ? 'Content-Length: ' + Buffer.byteLength(json) + '\r\n\r\n' + json : json + '\n';
    }).join(''));
    for (let i = 0; i <= bytes.length; i++) {
      const result = [];
      const parser = createStdioFrameParser(req => result.push(req));
      parser.push(bytes.subarray(0, i));
      parser.push(bytes.subarray(i));
      assert.deepEqual(result, requests);
    }
  }
});

test('文件树刷新只移除缺失的直接子项及后代，保留同名前缀、孤立缓存与其他目录', async () => {
  const { mergeFileTree } = await load('src/cdp-layer/sidebar-switcher', 'mergeFileTree');
  for (const relDir of ['', 'src', 'src/嵌套']) for (let mask = 0; mask < 32; mask++) {
    const prefix = relDir ? relDir + '/' : '';
    const children = ['a', 'ab', 'a.b', '手册', '手册2'].map(x => prefix + x);
    const paths = ['other/file', prefix + 'orphan/x', ...children.flatMap(x => [x + '/d/f', x, x + '/d'])];
    const files = new Map(paths.map(relPath => [relPath, { relPath }]));
    const entries = [...children.filter((_, i) => mask & (1 << i)), prefix + '新增'].map(relPath => ({ relPath, fresh: true }));
    const reference = new Map(files);
    for (const x of children) {
      if (entries.some(file => file.relPath === x)) continue;
      for (const path of reference.keys()) if (path === x || path.startsWith(x + '/')) reference.delete(path);
    }
    for (const file of entries) reference.set(file.relPath, file);
    for (let pass = 0; pass < 2; pass++) {
      mergeFileTree(files, { relDir, entries });
      assert.deepEqual([...files], [...reference]);
    }
  }
});

test('859d5ad 常用标题分组规则对大小写、数字和不同分隔符保持准确匹配', async () => {
  const { normalizeTaxonomyStore, upsertAutoRule, evaluateAutoRules } = await load('src/core/session-taxonomy');
  for (const prefix of ['Work', 'bug', '笔记']) for (const sep of ['-', '_', ' ']) {
    const { store, rule } = upsertAutoRule(normalizeTaxonomyStore(null), {
      name: '编号', enabled: true, matchType: 'regex', pattern: '^(' + prefix + ')' + sep + '[0-9]{2}$', addTags: []
    });
    for (let n = 0; n < 125; n++) {
      const hits = evaluateAutoRules(prefix.toUpperCase() + sep + n, 'demo', store).matchedRuleIds;
      assert.deepEqual(hits, n >= 10 && n < 100 ? [rule.id] : []);
    }
  }
});

test('c423e8c 提示管理器销毁后无残留定时任务，重复销毁幂等', async (t) => {
  const { HostToastManager } = await load('src/cdp-layer/host-toast');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.window = { setTimeout, clearTimeout, addEventListener() {}, removeEventListener() {} };
  try {
    for (let n = 0; n <= 25; n++) {
      const manager = new HostToastManager({ isDark: () => false });
      const seen = [];
      for (let i = 1; i <= 25; i++) manager.scheduleTimer(() => seen.push(i), i);
      t.mock.timers.tick(n);
      assert.equal(manager.pendingTimers.size, 25 - n);
      manager.destroy();
      manager.destroy();
      t.mock.timers.tick(30);
      assert.deepEqual(seen, Array.from({ length: n }, (_, i) => i + 1));
      assert.equal(manager.pendingTimers.size, 0);
    }
  } finally {
    delete globalThis.window;
  }
});

test('e3d22ce 严格模式缺少当前会话时不得用其他会话的用量填充', () => {
  const service = {
    desktopDir: dir, cliDir: dir,
    listDbFiles() { assert.fail('严格模式不应该查询其他会话'); }
  };
  for (const size of [0, 1, 64, 4096]) {
    const preloadedSummaries = new Map(Array.from({ length: size }, (_, i) => ['old-' + i, { parentConversationId:'parent' }]));
    for (const id of [undefined, '', '  ', 'new-session-1', 'new-session-2']) {
      assert.equal(analytics.SqliteAnalyticsService.prototype.getActiveSessionMetrics.call(service, id,
        { strict:true, preloadedSummaries }), null);
    }
  }
});

test('86c0573 本地日历跨夏令时不得重复、漏日或漏掉当日最后一小时', (t) => {
  const tz = process.env.TZ;
  t.after(() => { if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz; });
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  for (const zone of ['America/New_York', 'Europe/Berlin', 'Asia/Shanghai']) {
    process.env.TZ = zone;
    for (const date of ['2026-03-09', '2026-03-30', '2026-10-25', '2026-11-01', '2026-11-02']) {
      const now = new Date(date + 'T23:55:00').getTime();
      t.mock.timers.setTime(now);
      const svc = Object.assign(Object.create(analytics.SqliteAnalyticsService.prototype), {
        richCache: new Map(), readSummariesMap: () => new Map(), flushHistoricalCache() {},
        listDbFiles: (_, source) => source === 'desktop'
          ? [{ conversationId:'session', source, filePath:join(dir,'sample.db'), mtimeMs:now }] : [],
        readHistoricalDb: () => ({ generations:[{ ...generation([1],1), timestampMs:now }] })
      });
      const daily = svc.getRichUsageDashboard('today');
      const where = zone + ' ' + date;
      assert.equal(daily.todayQuarterSlots.at(-1).requests, 1, where);
      const detailed = svc.getDetailedUsageBundle().heatmap;
      const summary = svc.getUsageAnalytics().heatmap;
      for (const days of [detailed, summary]) {
        assert.equal(days.length, 371);
        assert.equal(days.at(-1).date, date);
        assert.equal(days.at(-1).requests, 1);
        assert.ok(days.slice(1).every((d,i) => Date.parse(d.date) - Date.parse(days[i].date) === 86400000), where);
      }
      assert.ok(detailed.every(d => 'costUsd' in d));
      assert.ok(summary.every(d => !('costUsd' in d)));
      const start = new Date(date + 'T00:00:00');
      start.setDate(start.getDate() - 6);
      // 恰好处于周窗口边界的请求计入本周，边界前一毫秒的请求不计入。
      svc.readHistoricalDb = () => ({ generations:[-1, 0].map((n,i) =>
        ({ ...generation([i],i), timestampMs:start.getTime()+n })) });
      assert.equal(svc.getRichUsageDashboard('7d').totalRequests, 1, where);
    }
  }
});

test('58dac27 同一分区优先复用最后修改的空会话，同一时刻保持原遍历顺序', async () => {
  const { findReusableEmptyConversation: find } = await load('src/cdp-layer/sidecar', 'findReusableEmptyConversation', 'interface CdpTarget {');
  for (let n = 0; n < 90; n++) {
    const rows = Array.from({ length:n }, (_, i) => ({
      conversationId:'row-' + i, title:'', projectId:i % 3 ? 'alpha' : 'beta',
      stepCount: i % 5 === 0 ? 1 : 0, lastModifiedMs:(i * n) % 13
    }));
    for (const order of [rows, rows.toReversed()]) {
      const expected = order.filter(r => r.projectId === 'alpha' && !r.stepCount)
        .sort((a,b) => b.lastModifiedMs - a.lastModifiedMs)[0]?.conversationId ?? null;
      const actual = find('dir', new Map(order.map(r => [r.conversationId, r])), { sessions:{}, folders:[] },
        { resolvedProjectId:'alpha', rawProjectKey:'alpha', targetFolderProjectKey:'alpha', folderId:null });
      assert.equal(actual, expected);
    }
  }
});

test('时间回退按轮次取最后一个合格起点，跨过缓存上限仍保留最近 120 轮', () => {
  for (const n of [1, 119, 120, 121, 500]) {
    const stepsMeta = Array.from({ length:n }, (_, idx) => ({ idx, stepType:14, status:3, completedMs:null,
      createdMs:idx % 7 === 0 ? null : 4000 + (idx * 17 % 31) * 2000 }));
    const generations = Array.from({ length:90 }, (_, i) =>
      ({ ...generation([],i), timestampMs:3000 + Math.floor(i / 3) * 2000 + (i % 3) - 1 }));
    const counts = new Array(n).fill(0);
    for (const g of generations) {
      const last = stepsMeta.findLastIndex(s => s.createdMs != null && g.timestampMs >= s.createdMs - 1000);
      counts[last < 0 ? n - 1 : last]++;
    }
    const out = analytics.buildConversationTurnSummaries({ stepsMeta, generations });
    assert.deepEqual(out.map(s => s.generationCount), counts.slice(-120));
    assert.equal(out.at(-1).turnIndex, n);
  }
});
