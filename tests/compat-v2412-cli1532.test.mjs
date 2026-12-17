import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';

process.env.AGY_PRISM_BRIDGE_NO_AUTOSTART = '1';
process.env.AGY_PRISM_SERVER_NO_AUTOSTART = '1';
process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = '1';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

async function importTsModule(relPath) {
  const dir = mkdtempSync(join(tmpdir(), 'agy-v2412-'));
  const outFile = join(dir, 'mod.mjs');
  await build({
    entryPoints: [join(rootDir, relPath)],
    bundle: true,
    format: 'esm',
    platform: 'node',
    external: ['node:sqlite'],
    outfile: outFile
  });
  const mod = await import(pathToFileURL(outFile).href);
  return { mod, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

test('v2.41.2 模型与思考档：裸词 Extra 识别分组、Orchestrator 防误判与下划线单价边界', async () => {
  const { mod: elMod, cleanup: c1 } = await importTsModule('src/shared/elements-catalog.ts');
  const { mod: barMod, cleanup: c2 } = await importTsModule('src/cdp-layer/codex-effort-bar.ts');
  const { mod: labMod, cleanup: c3 } = await importTsModule('src/app-ui/model-lab.ts');
  const { mod: mascotMod, cleanup: c4 } = await importTsModule('src/core/mascot-assistant.ts');
  const { mod: sqlMod, cleanup: c5 } = await importTsModule('src/core/sqlite-analytics.ts');
  try {
    const xhighSpec = elMod.HEAT_SPECS.find((h) => h.id === 'xhigh');
    const highSpec = elMod.HEAT_SPECS.find((h) => h.id === 'high');
    assert.equal(xhighSpec.matchRegex.test('Gemini 4 Neon (Extra)'), true);
    assert.equal(xhighSpec.matchRegex.test('Gemini 4 Hydrogen Extra'), true);
    assert.equal(highSpec.matchRegex.test('Gemini 4 Neon (Extra)'), false);

    assert.equal(barMod.detectHeatLevelFromLabel('Gemini 4 Neon (Extra)'), 'xhigh');
    assert.equal(barMod.detectHeatLevelFromLabel('Gemini 4 Hydrogen Extra'), 'xhigh');
    assert.equal(barMod.normalizeModelFamilyKey('Gemini 4 Neon (Extra)'), 'Gemini 4 Neon');
    assert.equal(barMod.normalizeModelFamilyKey('Gemini 4 Hydrogen Extra'), 'Gemini 4 Hydrogen');

    const group = barMod.resolveCurrentModelEffortGroup(
      [
        { label: 'Gemini 4 Neon (Low)' },
        { label: 'Gemini 4 Neon (Medium)' },
        { label: 'Gemini 4 Neon (High)' },
        { label: 'Gemini 4 Neon (Extra)' }
      ],
      'Gemini 4 Neon (Extra)'
    );
    assert.equal(group.familyLabel, 'Gemini 4 Neon');
    assert.equal(group.currentHeat, 'xhigh');
    assert.equal(group.variantByHeat.xhigh?.label, 'Gemini 4 Neon (Extra)');

    // Orchestrator 标签带 (Extra) 不得被误判为子变体 'extra'
    assert.equal(labMod.resolveOrchestratorSubVariant({ label: 'Orchestrator (Extra)', modelId: 'gemini-pro-orchestrator' }), 'carbon');

    // 个人套餐仅含 Orchestrator (Argon) 时，桌宠最低成本模型不得误选 gemini-4-argon-low
    const picked = mascotMod.selectCheapestFastCliModel(
      {
        models: [
          { modelId: 'gemini-pro-orchestrator-argon', label: 'Orchestrator (Argon)', state: 'available' },
          { modelId: 'gemini-4-carbon-medium', label: 'Gemini 4 Carbon (Medium)', state: 'available' }
        ]
      },
      'low'
    );
    assert.equal(picked, 'gemini-4-carbon-low');

    // 下划线风格模型枚举名准确命中对应单价档位
    assert.equal(sqlMod.resolveStaticModelPricing('MODEL_CLAUDE_OPUS_5_5').inputPerM, 15.0);
    assert.equal(sqlMod.resolveStaticModelPricing('MODEL_CLAUDE_SONNET_5_5').inputPerM, 3.0);
    assert.equal(sqlMod.resolveStaticModelPricing('MODEL_GEMINI_4_HYDROGEN_HIGH').inputPerM, 0.3);
  } finally {
    c1();
    c2();
    c3();
    c4();
    c5();
  }
});

test('CLI 1.5.31 scratch 目录短路、URI 含 #/?/%XX 容错解码与 SQLite 摘要防旧值遮蔽', async () => {
  const { mod: pathMod, cleanup: c1 } = await importTsModule('src/shared/path-key.ts');
  const { mod: fileMod, cleanup: c2 } = await importTsModule('src/core/file-actions.ts');
  try {
    assert.equal(pathMod.isStandaloneScratchPath('/Users/demo/.gemini/antigravity/brain/abc-123/scratch'), true);
    assert.equal(pathMod.isStandaloneScratchPath('C:\\Users\\demo\\.gemini\\antigravity-cli\\brain\\abc-123\\scratch'), true);
    assert.equal(pathMod.isStandaloneScratchPath('/Users/demo/work/scratch'), false);

    // 编码与未编码的 # / ? / % 路径均正确解析
    assert.equal(
      pathMod.parseFileUriToLocalPath('file:///Users/demo/c%23/100%25/SKILL.md')?.path,
      '/Users/demo/c#/100%/SKILL.md'
    );
    assert.equal(
      pathMod.parseFileUriToLocalPath('file:///Users/demo/C#/SKILL.md#L12')?.path,
      '/Users/demo/C#/SKILL.md'
    );
    assert.equal(
      pathMod.parseFileUriToLocalPath('file:///Users/demo/skills/SKILL.md?v=1')?.path,
      '/Users/demo/skills/SKILL.md'
    );
    assert.equal(
      pathMod.parseFileUriToLocalPath('file:///Users/demo/100%_raw/SKILL.md')?.path,
      '/Users/demo/100%_raw/SKILL.md'
    );
    assert.deepEqual(
      fileMod.normalizeLocalFilePath('file:///Users/demo/c%23/SKILL.md#L8', { platform: 'darwin', isWsl: false, isRemoteSsh: false, wslDistro: null }),
      { path: '/Users/demo/c#/SKILL.md', line: 8, col: undefined }
    );

    // 源码核验：session-start、compact-rehydrate 均已接入 scratch 短路
    const startSrc = readFileSync(join(rootDir, 'src/hooks/session-start.ts'), 'utf8');
    assert.match(startSrc, /isStandaloneScratchPath/);
    const rehydrateSrc = readFileSync(join(rootDir, 'src/hooks/compact-rehydrate.ts'), 'utf8');
    assert.match(rehydrateSrc, /isStandaloneScratchPath/);

    // 真实 SQLite 行为验证：单会话 steps 是步数真源（覆盖滞后摘要且支持回滚降低），文件/WAL mtime 不污染真实消息时间
    const { mod: sqlMod, cleanup: c3 } = await importTsModule('src/core/sqlite-analytics.ts');
    const { DatabaseSync } = await import('node:sqlite');
    const sqlDir = mkdtempSync(join(tmpdir(), 'agy-sql-truth-'));
    try {
      const convDir = join(sqlDir, 'conversations');
      mkdirSync(convDir, { recursive: true });
      const cid = '11111111-1111-1111-1111-111111111111';
      const oldSummaryIso = '2026-12-01T10:00:00.000Z';
      const oldSummaryMs = Date.parse(oldSummaryIso);
      const sumDb = new DatabaseSync(join(sqlDir, 'conversation_summaries.db'));
      sumDb.exec('CREATE TABLE conversation_summaries (conversation_id TEXT PRIMARY KEY, title TEXT, step_count INTEGER, last_modified_time TEXT)');
      sumDb.prepare('INSERT INTO conversation_summaries VALUES (?, ?, ?, ?)').run(cid, '老会话', 2, oldSummaryIso);
      sumDb.close();

      const convDbPath = join(convDir, `${cid}.db`);
      const convDb = new DatabaseSync(convDbPath);
      convDb.exec('CREATE TABLE steps (idx INTEGER PRIMARY KEY, step_type INTEGER, status INTEGER, metadata BLOB)');
      for (let i = 0; i < 6; i++) convDb.prepare('INSERT INTO steps VALUES (?, 1, 3, NULL)').run(i);
      convDb.close();

      const analytics = new sqlMod.SqliteAnalyticsService(sqlDir);
      const metrics = analytics.getActiveSessionMetrics(cid, { strict: true });
      assert.equal(metrics?.stepCount, 6, '摘要步数滞后时应以单会话库 steps 数量为准');
      assert.equal(metrics?.lastModifiedMs, oldSummaryMs, '文件 mtime 刷新不得覆盖真实摘要/消息时间');

      // 回滚撤销使单会话库 steps 从 6 降为 3 时，不得被旧摘要或 Math.max 卡死在高值
      const sumDb2 = new DatabaseSync(join(sqlDir, 'conversation_summaries.db'));
      sumDb2.prepare('UPDATE conversation_summaries SET step_count = 9 WHERE conversation_id = ?').run(cid);
      sumDb2.close();
      const convDb2 = new DatabaseSync(convDbPath);
      convDb2.exec('DELETE FROM steps WHERE idx >= 3');
      convDb2.close();
      const analytics2 = new sqlMod.SqliteAnalyticsService(sqlDir);
      const rolledBack = analytics2.getActiveSessionMetrics(cid, { strict: true });
      assert.equal(rolledBack?.stepCount, 3, '回滚后步数应反映单会话库真实步数 3');
    } finally {
      c3();
      rmSync(sqlDir, { recursive: true, force: true });
    }
  } finally {
    c1();
    c2();
  }
});

test('conflict-doctor 扫描官方 Theme Plugins（themes/*.json）与 skills.json / plugins.json 清单', async () => {
  const { mod: docMod, cleanup } = await importTsModule('src/core/conflict-doctor.ts');
  const sandbox = mkdtempSync(join(tmpdir(), 'agy-doc-v2412-'));
  try {
    const fakeHome = join(sandbox, 'home');
    const pluginRoot = join(fakeHome, '.gemini', 'config', 'plugins', 'agy-prism-suite');
    const themePluginDir = join(fakeHome, '.gemini', 'config', 'plugins', 'aurora-theme-pack');
    const extSkillsRoot = join(fakeHome, 'team-skills', 'custom-lint');
    const extPluginDir = join(fakeHome, 'team-plugins', 'ext-theme-plugin');
    for (const d of [
      pluginRoot,
      join(themePluginDir, 'themes'),
      extSkillsRoot,
      join(extPluginDir, 'themes'),
      join(extPluginDir, 'skills', 'ext-skill')
    ]) {
      mkdirSync(d, { recursive: true });
    }
    writeFileSync(join(themePluginDir, 'plugin.json'), JSON.stringify({ name: 'aurora-theme-pack' }));
    writeFileSync(join(themePluginDir, 'themes', 'aurora-dark.json'), JSON.stringify({ id: 'aurora-dark', mode: 'dark' }));
    writeFileSync(join(extSkillsRoot, 'SKILL.md'), 'S'.repeat(240));
    writeFileSync(join(extPluginDir, 'plugin.json'), JSON.stringify({ name: 'ext-theme-plugin' }));
    writeFileSync(join(extPluginDir, 'themes', 'paper-light.json'), JSON.stringify({ id: 'paper-light', mode: 'light' }));
    writeFileSync(join(extPluginDir, 'skills', 'ext-skill', 'SKILL.md'), 'E'.repeat(160));
    // 全局 skills.json 与 plugins.json 使用 ~/ 路径并含 JSONC 注释与尾逗号
    writeFileSync(
      join(fakeHome, '.gemini', 'config', 'skills.json'),
      `{\n  // external skills\n  "entries": [{ "path": "~/team-skills", }],\n}\n`
    );
    writeFileSync(
      join(fakeHome, '.gemini', 'config', 'plugins.json'),
      `{\n  "entries": [{ "path": "~/team-plugins/ext-theme-plugin", }],\n}\n`
    );

    const report = docMod.runConflictDoctor(pluginRoot, { homeDir: fakeHome, locale: 'zh-CN' });
    assert.equal(report.themePluginCount, 2);
    assert.ok(report.conflicts.some((c) => c.pluginName === 'aurora-theme-pack' && c.category === 'theme_overlap'));
    assert.ok(report.conflicts.some((c) => c.pluginName === 'ext-theme-plugin' && c.category === 'theme_overlap'));
    const names = report.skillFootprint.topSkills.map((s) => s.name);
    assert.ok(names.includes('custom-lint'), '应解析 skills.json 中 ~/ 外部技能');
    assert.ok(names.includes('ext-theme-plugin/ext-skill'), '应解析 plugins.json 中 ~/ 外部插件自带技能');
  } finally {
    cleanup();
    rmSync(sandbox, { recursive: true, force: true });
  }
});

test('MCP App hideFloatingComposer、1MiB 载荷裁剪与 agy-fast-bridge Content-Length 双帧解析', async () => {
  const { mod: bridgeMod, cleanup: c1 } = await importTsModule('src/mcp/agy-fast-bridge.ts');
  const { mod: serverMod, cleanup: c2 } = await importTsModule('src/mcp/server.ts');
  try {
    // 1. open_prism_dashboard aux_pane 声明 hideFloatingComposer: true
    const serverSrc = readFileSync(join(rootDir, 'src/mcp/server.ts'), 'utf8');
    assert.match(serverSrc, /\{\s*type:\s*'aux_pane',\s*title:\s*'Prism Suite',\s*hideFloatingComposer:\s*true\s*\}/);

    // 2. 超 1 MiB 载荷被裁剪至安全阈值内
    const hugeTurns = Array.from({ length: 300 }, (_, i) => ({
      index: i,
      userText: 'U'.repeat(2500),
      assistantText: 'A'.repeat(2500),
      tokens: 100
    }));
    const trimmed = serverMod.boundDashboardStructuredContent(
      {
        mode: 'dashboard',
        activeSession: {
          conversationId: 'c1',
          allTurns: hugeTurns,
          recentTurns: hugeTurns.slice(-18),
          turnSummaries: Array.from({ length: 80 }, (_, i) => ({ turnIndex: i, summary: 'X'.repeat(400) }))
        },
        pluginUpdateCachedCheck: {
          ok: true,
          summaryMarkdown: 'R'.repeat(50_000),
          entries: Array.from({ length: 20 }, (_, i) => ({ version: `0.${i}.0`, body: 'B'.repeat(4000) }))
        },
        hookAudits: Array.from({ length: 25 }, (_, i) => ({ tsMs: i, detail: 'D'.repeat(2000) }))
      },
      200_000
    );
    assert.ok(Buffer.byteLength(JSON.stringify(trimmed), 'utf8') <= 200_000, '超限 structuredContent 必须被安全裁剪');

    // 3. agy-fast-bridge 双帧解析器：完整解出分片 Content-Length 帧与 NDJSON 帧
    const received = [];
    const parser = bridgeMod.createBridgeFrameParser((msg, _raw, mode) => {
      received.push({ msg, mode });
    });
    const framed = bridgeMod.encodeBridgeFrame({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'apply_edits' } }, 'content-length');
    parser.push(framed.subarray(0, 12));
    parser.push(framed.subarray(12));
    parser.push(bridgeMod.encodeBridgeFrame({ jsonrpc: '2.0', id: 8, method: 'tools/list' }, 'ndjson'));
    assert.equal(received.length, 2);
    assert.equal(received[0].mode, 'content-length');
    assert.equal(received[0].msg.params.name, 'apply_edits');
    assert.equal(received[1].mode, 'ndjson');
    assert.equal(received[1].msg.method, 'tools/list');
  } finally {
    c1();
    c2();
  }
});

test('Layer 2 v2.41.2：官方主题壁纸探测、配额刷新防误触发、DomTurbo 折叠解锁与简繁词条补齐', async () => {
  const { mod: fxMod, cleanup: c1 } = await importTsModule('src/cdp-layer/prism-fx.ts');
  const { mod: selMod, cleanup: c2 } = await importTsModule('src/cdp-layer/host-selectors.ts');
  const { mod: regMod, cleanup: c3 } = await importTsModule('src/i18n/registry.ts');
  const { mod: sidecarMod, cleanup: c4 } = await importTsModule('src/cdp-layer/sidecar.ts');
  try {
    // 1. 官方 Theme Plugin 样式变量（含 --home-glow 与 --background）及壁纸 DOM 探测
    const seedDoc = {
      documentElement: { getAttribute: () => null },
      body: { getAttribute: () => null },
      head: {
        children: [
          {
            tagName: 'STYLE',
            id: '',
            textContent: ':root { --background: #fafafa; --home-glow: rgba(120,180,255,0.2); }',
            hasAttribute: () => false,
            getAttribute: () => null
          }
        ]
      },
      querySelector: () => ({ closest: () => null })
    };
    assert.deepEqual(fxMod.detectHostPluginThemeOverlay(seedDoc), { active: true, mode: 'light', hasWallpaper: true });

    // 2. 配额刷新控件：放行通知横幅中的 Refresh，拒绝普通 MCP 对话框中的 Refresh
    const mkDialogBtn = (dialogText, role = 'dialog') => {
      const btn = {
        tagName: 'BUTTON',
        textContent: 'Refresh',
        getAttribute: () => null,
        closest(sel) {
          if (sel.includes('agy-prism')) return null;
          if (sel.includes('button')) return btn;
          if (sel.includes(`[role="${role}"]`)) return { textContent: dialogText };
          return null;
        }
      };
      return btn;
    };
    assert.equal(selMod.isHostQuotaRefreshControl(mkDialogBtn('MCP Servers list and status', 'dialog')), false);
    assert.equal(selMod.isHostQuotaRefreshControl(mkDialogBtn('Google AI Pro quota usage', 'dialog')), true);
    assert.equal(selMod.isHostQuotaRefreshControl(mkDialogBtn('Quota warning', 'alert')), true);

    // 3. DomTurbo 单卡点击解锁接线、捕获阶段配额刷新监听与 Sidecar MDM 策略函数校验
    const turboSrc = readFileSync(join(rootDir, 'src/cdp-layer/dom-turbo.ts'), 'utf8');
    assert.match(turboSrc, /onFoldedCardClick/);
    assert.match(turboSrc, /elicitation/);
    const clientSrc = readFileSync(join(rootDir, 'src/cdp-layer/injected-client.ts'), 'utf8');
    assert.match(clientSrc, /addListener\(document, 'click', onHostQuotaRefreshClick, \{ capture: true, passive: true \}\)/);
    assert.equal(typeof sidecarMod.readManagedAdminPolicy, 'function');

    // 4. 新增简繁宿主汉化词条验证
    const zhCN = regMod.getLocalePack('zh-CN');
    const zhTW = regMod.getLocalePack('zh-TW');
    const pairs = [
      ['Preparing tool calls', '正在准备工具调用', '正在準備工具呼叫'],
      ['Preparing 4 tool calls', '正在准备 4 个工具调用', '正在準備 4 個工具呼叫'],
      ['Show tool arguments', '展开工具参数', '展開工具參數'],
      ['Hide tool arguments', '收起工具参数', '收合工具參數'],
      ['Decline', '拒绝', '拒絕'],
      [
        'Connection lost. Showing the last loaded version while reconnecting…',
        '连接已断开，重连期间继续显示上次加载的内容…',
        '連線已中斷，重新連線期間持續顯示上次載入的版本…'
      ],
      ['Strong contrast', '高对比度', '高對比度'],
      ['Wallpaper', '壁纸', '桌布']
    ];
    for (const [enText, cn, tw] of pairs) {
      assert.equal(regMod.translateHostText(enText, zhCN), cn, `zh-CN 缺失: ${enText}`);
      assert.equal(regMod.translateHostText(enText, zhTW), tw, `zh-TW 缺失: ${enText}`);
    }
  } finally {
    c1();
    c2();
    c3();
    c4();
  }
});

test('Hooks、MCP 桥接与冲突诊断边界回归：Schema、邮箱报错脱敏、1MiB 硬上限、双帧冲突与清单继承过滤', async () => {
  process.env.AGY_PRISM_SERVER_NO_AUTOSTART = '1';
  process.env.AGY_PRISM_BRIDGE_NO_AUTOSTART = '1';
  const { mod: serverMod, cleanup: c1 } = await importTsModule('src/mcp/server.ts');
  const { mod: bridgeMod, cleanup: c2 } = await importTsModule('src/mcp/agy-fast-bridge.ts');
  const { mod: docMod, cleanup: c3 } = await importTsModule('src/core/conflict-doctor.ts');
  const sandbox = mkdtempSync(join(tmpdir(), 'agy-batch2-reg-'));
  try {
    // 1. app_session_taxonomy Schema 必须包含 set_project_style 与 icon 字段
    const serverSrc = readFileSync(join(rootDir, 'src/mcp/server.ts'), 'utf8');
    const taxMatch = /name:\s*'app_session_taxonomy'[\s\S]*?_meta:\s*\{\s*ui:/m.exec(serverSrc);
    assert.ok(taxMatch, '应定位到 app_session_taxonomy Schema');
    assert.match(taxMatch[0], /'set_project_style'/);
    assert.match(taxMatch[0], /\bicon:\s*\{\s*type:\s*'string'\s*\}/);

    // 2. applyQuotaAccountPrivacy 同步脱敏 errorMessage 中的邮箱地址
    const masked = serverMod.applyQuotaAccountPrivacy(
      {
        fetchedAtMs: Date.now(),
        source: 'env',
        lsVersion: '2.41.2',
        endpointHost: '127.0.0.1',
        state: 'no_permission',
        errorMessage: '403 Forbidden for alice@example.com on project',
        account: { name: 'Alice', emailMasked: 'al***@example.com', tier: 'pro', planName: 'Pro' },
        groups: [],
        models: [],
        nextResetAtMs: null
      },
      true
    );
    assert.equal(masked.account.name, '');
    assert.equal(masked.account.emailMasked, '');
    assert.ok(!masked.errorMessage.includes('alice@example.com'), '开启隐私隐藏时报错正文不得泄漏邮箱');

    // 3. boundDashboardStructuredContent 即使 richUsage 极大也必须满足最终硬上限
    const hugeOverview = {
      quota: { groups: [], models: [] },
      richUsage: {
        recentRequests: Array.from({ length: 200 }, (_, i) => ({ id: i, text: 'R'.repeat(3000) })),
        recentSessions: Array.from({ length: 120 }, (_, i) => ({ id: i, title: 'S'.repeat(3000) })),
        heatmap: Array.from({ length: 371 }, (_, i) => ({ date: `2026-01-${i}`, tokens: i, pad: 'H'.repeat(500) })),
        trendBuckets: Array.from({ length: 60 }, (_, i) => ({ label: `d${i}`, tokens: i }))
      },
      detailedUsage: { pad: 'D'.repeat(80000) },
      activeCustomLocalePack: { code: 'ja', exact: { a: 'b' } }
    };
    const bounded = serverMod.boundDashboardStructuredContent(hugeOverview, 120_000);
    assert.ok(Buffer.byteLength(JSON.stringify(bounded), 'utf8') <= 120_000, '裁剪后字节数必须严格 <= maxBytes');

    // 4. agy-fast-bridge 遇到冲突双 Content-Length 头时安全丢弃防走私，后续合法 NDJSON 帧可继续解析
    const received = [];
    const parser = bridgeMod.createBridgeFrameParser((msg, _raw, mode) => received.push({ msg, mode }));
    parser.push('Content-Length: 10\r\nContent-Length: 99\r\n\r\n{"bad":1}');
    assert.equal(received.length, 0, '冲突 Content-Length 帧必须被丢弃');
    parser.push(bridgeMod.encodeBridgeFrame({ jsonrpc: '2.0', id: 11, method: 'tools/list' }, 'ndjson'));
    assert.equal(received.length, 1);
    assert.equal(received[0].msg.id, 11);

    // 5. conflict-doctor：字符串内含 ", }" 不被误改、菱形继承不丢项、plugins.json inherits 遵守 exclude、路径过滤按段匹配
    const fakeHome = join(sandbox, 'home');
    const pluginRoot = join(fakeHome, '.gemini', 'config', 'plugins', 'agy-prism-suite');
    const cfgDir = join(fakeHome, '.gemini', 'config');
    const baseSkillsDir = join(fakeHome, 'shared-skills');
    const sA = join(baseSkillsDir, 'alpha');
    const sB = join(baseSkillsDir, 'beta');
    const extPluginRoot = join(fakeHome, 'ext-plugins');
    const pKeep = join(extPluginRoot, 'keep-theme');
    const pSkip = join(extPluginRoot, 'skip-theme');
    for (const d of [pluginRoot, cfgDir, sA, sB, join(pKeep, 'themes'), join(pSkip, 'themes')]) {
      mkdirSync(d, { recursive: true });
    }
    writeFileSync(join(sA, 'SKILL.md'), 'A'.repeat(100));
    writeFileSync(join(sB, 'SKILL.md'), 'B'.repeat(120));
    writeFileSync(join(pKeep, 'plugin.json'), JSON.stringify({ name: 'keep-theme', description: 'a, } valid' }));
    writeFileSync(join(pKeep, 'themes', 'a.json'), '{"name":"a, }"}');
    writeFileSync(join(pSkip, 'plugin.json'), JSON.stringify({ name: 'skip-theme' }));
    writeFileSync(join(pSkip, 'themes', 'b.json'), '{}');

    // 菱形继承：root -> (branch1 -> base[include alpha], branch2 -> base[include beta])
    writeFileSync(join(fakeHome, 'base-skills.json'), `\uFEFF{\n  "entries": [{ "path": "~/shared-skills", "note": "x, }" }],\n}`);
    writeFileSync(join(fakeHome, 'branch1.json'), JSON.stringify({ inherits: [{ path: '~/base-skills.json', include_only: ['alpha'] }] }));
    writeFileSync(join(fakeHome, 'branch2.json'), JSON.stringify({ inherits: [{ path: '~/base-skills.json', include_only: ['beta'] }] }));
    writeFileSync(
      join(cfgDir, 'skills.json'),
      JSON.stringify({ inherits: [{ path: '~/branch1.json' }, { path: '~/branch2.json' }] })
    );
    writeFileSync(join(fakeHome, 'base-plugins.json'), JSON.stringify({ entries: [{ path: '~/ext-plugins' }] }));
    writeFileSync(
      join(cfgDir, 'plugins.json'),
      JSON.stringify({ inherits: [{ path: '~/base-plugins.json', exclude: ['skip-theme'] }] })
    );

    const report = docMod.runConflictDoctor(pluginRoot, { homeDir: fakeHome });
    const skillNames = report.skillFootprint.topSkills.map((s) => s.name);
    assert.ok(skillNames.includes('alpha') && skillNames.includes('beta'), '菱形继承两个分支的技能均应保留');
    assert.equal(report.themePluginCount, 1, 'plugins.json inherits 中被 exclude 的主题插件不得被计入');
    assert.ok(report.conflicts.some((c) => c.pluginName === 'keep-theme' && c.category === 'theme_overlap'));
    assert.ok(!report.conflicts.some((c) => c.pluginName === 'skip-theme'));
  } finally {
    c1();
    c2();
    c3();
    rmSync(sandbox, { recursive: true, force: true });
  }
});
