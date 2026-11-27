import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

async function importTs(relPath) {
  const res = await esbuild({
    entryPoints: [join(ROOT, relPath)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22'
  });
  return import(`data:text/javascript;base64,${Buffer.from(res.outputFiles[0].text, 'utf8').toString('base64')}`);
}

test('任务进度引擎：叶子节点去重计分、update_steps 解析与工具轨迹统计', async () => {
  const { parseMarkdownChecklistLeaves, TaskProgressService } = await importTs('src/core/task-progress.ts');

  const md = [
    '- [ ] 父任务（含子项不应重复计分）',
    '  - [x] 子项 1',
    '  - [/] 子项 2',
    '  - [ ] 子项 3',
    '- [x] 独立完成项'
  ].join('\n');
  const leaves = parseMarkdownChecklistLeaves(md);
  assert.equal(leaves.length, 4);
  assert.equal(leaves.filter((l) => l.status === 'done').length, 2);
  assert.equal(leaves.filter((l) => l.status === 'in_progress').length, 1);

  const brainDir = mkdtempSync(join(tmpdir(), 'agy-prism-task-'));
  try {
    const cid = 'conv-demo-001';
    const logDir = join(brainDir, cid, '.system_generated', 'logs');
    mkdirSync(logDir, { recursive: true });
    const now = new Date().toISOString();
    const lines = [
      JSON.stringify({ step_index: 1, source: 'USER', type: 'USER_INPUT', status: 'DONE', created_at: now }),
      JSON.stringify({
        step_index: 2,
        source: 'MODEL',
        type: 'PLANNER_RESPONSE',
        status: 'DONE',
        created_at: now,
        tool_calls: [
          {
            name: 'update_steps',
            args: {
              // 模拟真实 Antigravity transcript.jsonl 中 steps 被编码为 JSON 字符串的格式
              steps: JSON.stringify([
                { title: '调研代码', status: 'done' },
                { title: '实现核心功能', status: 'in_progress' },
                { title: '执行验证', status: 'pending' }
              ])
            }
          },
          { name: 'update_focus', args: { focus: '正在实现核心模块' } },
          { name: 'read_file', args: { Path: '/tmp/foo/demo.ts' } }
        ]
      })
    ];
    writeFileSync(join(logDir, 'transcript.jsonl'), `${lines.join('\n')}\n`, 'utf8');

    const svc = new TaskProgressService(brainDir);
    const snap = svc.getTaskProgress(cid);
    assert.ok(snap);
    assert.equal(snap.source, 'steps');
    assert.equal(snap.totalSteps, 3);
    assert.equal(snap.completedSteps, 1);
    assert.equal(snap.percent, 33);
    assert.equal(snap.headline, '正在实现核心模块');
    assert.equal(snap.toolCallCount, 1);
    assert.equal(snap.recentTimeline.length, 1);
    assert.match(snap.recentTimeline[0].label, /demo\.ts/);
  } finally {
    rmSync(brainDir, { recursive: true, force: true });
  }
});

test('5 套动效主题、强调色、宠物角色与增强开关持久化校验', async () => {
  const { loadSettings, saveSettings } = await importTs('src/shared/settings.ts');
  const dir = mkdtempSync(join(tmpdir(), 'agy-prism-settings-'));
  try {
    const saved = saveSettings(dir, {
      appearance: { theme: 'aurora', motionLevel: 'subtle', accentPreset: 'iris' },
      layer2Cdp: {
        enabled: true,
        mascot: true,
        mascotSpecies: 'quantum-fox',
        mascotDuo: true,
        taskProgress: true,
        unreadBadge: true,
        codeFold: true
      }
    });
    assert.equal(saved.appearance.theme, 'aurora');
    assert.equal(saved.appearance.motionLevel, 'subtle');
    assert.equal(saved.appearance.accentPreset, 'iris');
    assert.equal(saved.layer2Cdp.mascotSpecies, 'quantum-fox');
    assert.equal(saved.layer2Cdp.mascotDuo, true);
    assert.equal(saved.layer2Cdp.codeFold, true);

    const reloaded = loadSettings(dir);
    assert.equal(reloaded.appearance.theme, 'aurora');
    assert.equal(reloaded.layer2Cdp.mascotSpecies, 'quantum-fox');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('全量系统设置及下拉选择项翻译覆盖与自适应 SVG 品牌图标校验', async () => {
  const { getLocalePack, translateHostText } = await importTs('src/i18n/registry.ts');
  const zhCN = getLocalePack('zh-CN');
  const zhTW = getLocalePack('zh-TW');

  // 系统设置常见项与下拉选择项
  assert.equal(translateHostText('Always Proceed', zhCN), '始终自动执行');
  assert.equal(translateHostText('Request Review', zhCN), '每次请求审核');
  assert.equal(translateHostText('Proceed in Sandbox', zhCN), '仅在沙盒内自动执行');
  assert.equal(translateHostText('Send Immediately', zhCN), '立即打断并发送');
  assert.equal(translateHostText('Bottom Panel', zhCN), '底部面板');
  assert.equal(translateHostText('Side Panel', zhCN), '侧边面板');
  assert.equal(translateHostText('Outside of folders file access policy', zhCN), '工作区外文件访问策略');
  assert.equal(translateHostText('Browser JavaScript execution policy', zhCN), '浏览器 JavaScript 执行策略');
  assert.equal(
    translateHostText('Controls whether terminal commands require your approval before running.', zhCN),
    '控制终端命令在执行前是否需要你的手动确认。'
  );
  assert.equal(translateHostText('Always Proceed', zhTW), '始終自動執行');
  assert.equal(translateHostText('Started 3 subagents', zhCN), '已启动 3 个子代理');
  assert.equal(translateHostText('Ask anything, @ to mention, / for actions', zhCN), '随便问点什么，@ 提及文件，/ 触发快捷指令');

  // 词典规模校验（确保全量系统设置词典真正载入）
  assert.ok(Object.keys(zhCN.exact).length >= 520, `zh-CN 词条数应 >= 520，当前 ${Object.keys(zhCN.exact).length}`);

  // 全新自适应 SVG 图标检查：无深黑实底框、支持 prefers-color-scheme: dark、含棱镜多面体与折射光谱
  const svg = readFileSync(join(ROOT, 'assets', 'logo.svg'), 'utf8');
  assert.match(svg, /prefers-color-scheme:\s*dark/);
  assert.ok(!svg.includes('#090c14'), '新图标不应包含沉重深黑底框');
  assert.match(svg, /<polygon/);
});

test('新建对话默认模型持久化、全客户端换肤安全门禁与高密度用量引擎校验', async () => {
  const { loadSettings, saveSettings } = await importTs('src/shared/settings.ts');
  const { buildFullHostThemeCss } = await importTs('src/cdp-layer/prism-fx.ts');
  const { SqliteAnalyticsService } = await importTs('src/core/sqlite-analytics.ts');

  // 1. 新建对话默认模型与思考强度持久化
  const dir = mkdtempSync(join(tmpdir(), 'agy-prism-defmodel-'));
  try {
    const saved = saveSettings(dir, {
      defaultModel: {
        enabled: true,
        modelLabel: 'Gemini 4 Neon',
        effort: 'xhigh',
        elementSymbol: 'Ne'
      }
    });
    assert.equal(saved.defaultModel.enabled, true);
    assert.equal(saved.defaultModel.modelLabel, 'Gemini 4 Neon');
    assert.equal(saved.defaultModel.effort, 'xhigh');
    assert.equal(saved.defaultModel.elementSymbol, 'Ne');

    const loaded = loadSettings(dir);
    assert.equal(loaded.defaultModel.modelLabel, 'Gemini 4 Neon');
    assert.equal(loaded.defaultModel.elementSymbol, 'Ne');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  // 2. 全 Antigravity 客户端换肤：必须覆盖真实 30+ 顶层变量，且严禁引入破坏 Portal 的属性或 :has()
  const pineCss = buildFullHostThemeCss('pine', 'prism', true);
  assert.match(pineCss, /--background:/);
  assert.match(pineCss, /--sidebar:/);
  assert.match(pineCss, /--content:/);
  assert.match(pineCss, /--onyx-raised:/);
  assert.match(pineCss, /--editor-code-block-background:/);
  assert.ok(!pineCss.includes('backdrop-filter'), '全客户端主题禁止对宿主祖先使用 backdrop-filter');
  assert.ok(!pineCss.includes(':has('), '全客户端主题禁止使用顶层 :has() 选择器');

  const hostCss = buildFullHostThemeCss('host', 'prism', true);
  assert.ok(!hostCss.includes('--background:'), 'host 原生跟随模式不得覆盖宿主背景变量');

  // 3. 高密度全局用量引擎 4 档时间范围与自适应热力图结构校验
  const analytics = new SqliteAnalyticsService();
  const rich30d = analytics.getRichUsageDashboard('30d', 20);
  assert.equal(rich30d.range, '30d');
  assert.ok(Array.isArray(rich30d.trendBuckets) && rich30d.trendBuckets.length > 0);
  assert.ok(Array.isArray(rich30d.heatmap) && (rich30d.heatmap.length === 28 || rich30d.heatmap.length >= 364));
  assert.equal(rich30d.hourlyDistribution.length, 24);
  assert.ok(typeof rich30d.estimatedCacheSavedUsd === 'number');
  assert.ok(typeof rich30d.currentStreakDays === 'number');

  // 4. 新建空白会话严格模式清零校验（绝不回退误读旧会话！）
  assert.equal(analytics.getActiveSessionMetrics('', { strict: true }), null);
  assert.equal(analytics.getActiveSessionMetrics('non-existent-new-conv-id-000', { strict: true }), null);

  // 5. 宠物低成本模型选择与双宠兜底播报校验
  const { selectCheapestFastCliModel, buildLocalFallbackReply } = await importTs('src/core/mascot-assistant.ts');
  assert.equal(
    selectCheapestFastCliModel({
      models: [
        { modelId: 'gemini-3-pro', label: 'Gemini 3 Pro', state: 'available' },
        { modelId: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite', state: 'available' }
      ]
    }),
    'gemini-2.5-flash-lite'
  );
  const fb = buildLocalFallbackReply({
    kind: 'session_summary',
    species: 'prism-sprite',
    duo: true,
    session: null,
    taskProgress: null,
    quota: null,
    todayUsage: null
  });
  assert.match(fb.reply, /空白对话/);
  assert.ok(Boolean(fb.partnerReply), '双宠模式应返回伙伴接梗对白');

  // 6. 上下文弹窗增量标签确认已移除三角 Δ 符号
  const popSrc = readFileSync(join(ROOT, 'src/cdp-layer/popover-views.ts'), 'utf8');
  assert.ok(!popSrc.includes('增量 Δ'), '增量按钮不应再含三角符号 Δ');
  assert.ok(!popSrc.includes('产出 / Δ'), '速度明细表头不应再含三角符号 Δ');
});

test('本轮 12 项视觉与交互修复门禁：品牌棱镜默认态、跨平台文件右键、侧边栏防崩溃与多周期热力图', async () => {
  const { CONTEXT_VIZ_SPECS } = await importTs('src/app-ui/context-visuals.ts');
  const { normalizeLocalFilePath } = await importTs('src/core/file-actions.ts');
  const { SqliteAnalyticsService } = await importTs('src/core/sqlite-analytics.ts');

  // 1. 品牌同款多面三棱镜排第 1 位设为默认，原 12 节竖柱改名光阶
  assert.equal(CONTEXT_VIZ_SPECS.length, 8);
  assert.equal(CONTEXT_VIZ_SPECS[0].id, 'prism');
  assert.equal(CONTEXT_VIZ_SPECS[0].short, '棱镜');
  const barsSpec = CONTEXT_VIZ_SPECS.find((s) => s.id === 'bars');
  assert.ok(barsSpec, '原 12 节分格柱应改名为 bars');
  assert.equal(barsSpec.short, '光阶');

  // 2. 跨平台本地路径清洗（macOS file:// + 行号、Windows 盘符路径）
  const macParsed = normalizeLocalFilePath('file:///Users/demo/project/src/app.ts#L120-L145');
  assert.equal(macParsed.path, '/Users/demo/project/src/app.ts');
  assert.equal(macParsed.line, 120);
  const winParsed = normalizeLocalFilePath('file:///C:/Users/Alice/work/main.ts#L42');
  assert.equal(winParsed.path, 'C:\\Users\\Alice\\work\\main.ts');
  assert.equal(winParsed.line, 42);

  // 3. 侧边栏防撑爆 CSS、对称 KPI、订阅徽标、多周期热力图与设置页去土味 Emoji 门禁
  const css = readFileSync(join(ROOT, 'src/app-ui/styles.css'), 'utf8');
  assert.match(css, /canvas\.cviz-vial-canvas\s*\{[^}]*width:\s*58px/);
  assert.match(css, /canvas\.cviz-prism-canvas/);
  assert.match(css, /\.overview-kpi-grid/);
  assert.match(css, /\.plan-tier-badge/);
  assert.match(css, /\.hm-cal-30d/);
  assert.match(css, /\.sec-icon-badge/);

  const settingsSrc = readFileSync(join(ROOT, 'src/app-ui/settings-view.ts'), 'utf8');
  assert.ok(!settingsSrc.includes('📊'), '核心监控模块标题不应保留土味 📊 Emoji');

  const menuSrc = readFileSync(join(ROOT, 'src/cdp-layer/context-menus.ts'), 'utf8');
  assert.ok(!menuSrc.includes('📌'), '对话列表右键菜单不应含花哨 Emoji 图标');
  assert.ok(!menuSrc.includes('⭐'), '对话列表右键菜单不应含花哨 Emoji 图标');
  assert.match(menuSrc, /在资源管理器中显示/);
  assert.match(menuSrc, /在 Finder 中显示/);

  // 4. 多周期热力图数据结构校验（今日 96 格 / 近 7 天 × 24h / 智能裁剪周历）
  const analytics = new SqliteAnalyticsService();
  const rich = analytics.getRichUsageDashboard('30d', 20);
  assert.equal(rich.todayQuarterSlots?.length, 96);
  assert.equal(rich.weeklyHourMatrix?.length, 7);
  assert.equal(rich.weeklyHourMatrix?.[0]?.hours?.length, 24);
  assert.ok((rich.trimmedWeeksHeatmap?.length ?? 0) >= 84 && (rich.trimmedWeeksHeatmap?.length ?? 0) <= 378);

  // 5. 上下文变化折线图与顶栏严格单行不换行门禁
  const popSrc2 = readFileSync(join(ROOT, 'src/cdp-layer/popover-views.ts'), 'utf8');
  assert.match(popSrc2, /data-ctx-interactive="1"/, '上下文变化图应升级为交互式面积折线图');
  assert.match(popSrc2, /cvCtxAreaGrad/, '上下文变化折线图应包含渐变面积填充');
  assert.match(popSrc2, /\.cv-top-pills\s*\{[^}]*flex-wrap:\s*nowrap/, '弹框顶栏应强制单行不换行');
});
