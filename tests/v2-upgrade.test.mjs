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
        { modelId: 'gemini-4-neon', label: 'Gemini 4 Neon', state: 'available' },
        { modelId: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', state: 'available' }
      ]
    }),
    'gemini-4-hydrogen-low'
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

  // 1. 品牌同款多面三棱镜排第 1 位设为默认，原 12 节竖柱改名光阶，并包含新增四芒星晶样式
  assert.equal(CONTEXT_VIZ_SPECS.length, 9);
  assert.equal(CONTEXT_VIZ_SPECS[0].id, 'prism');
  assert.equal(CONTEXT_VIZ_SPECS[0].short, '棱镜');
  const barsSpec = CONTEXT_VIZ_SPECS.find((s) => s.id === 'bars');
  assert.ok(barsSpec, '原 12 节分格柱应改名为 bars');
  assert.equal(barsSpec.short, '光阶');
  const starSpec = CONTEXT_VIZ_SPECS.find((s) => s.id === 'star');
  assert.ok(starSpec, '应包含新增四芒星上下文余量可视化样式');
  assert.equal(starSpec.short, '四芒星');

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

  // 6. 分栏切换防闪白渲染卫生门禁（FX 像素预算 + 休眠隐藏 + 布局退避 + 宠物 GPU translate3d）
  const fxSrc = readFileSync(join(ROOT, 'src/cdp-layer/prism-fx.ts'), 'utf8');
  assert.match(fxSrc, /FX_MAX_PIXEL_BUDGET/, '全屏 FX 画布必须限制像素预算防止 4K 纹理撑爆合成器');
  assert.match(fxSrc, /pauseForLayoutShift/, '全屏 FX 画布必须在分栏伸缩时瞬时退让');
  assert.match(fxSrc, /display:none/, '全屏 FX 画布空闲时必须移出 GPU 合成树');
  const mascotSrc = readFileSync(join(ROOT, 'src/cdp-layer/prism-mascot.ts'), 'utf8');
  assert.match(mascotSrc, /translate3d\(/, '宠物舞台定位应使用 GPU translate3d 避免布局重排');
});

test('宿主页 Toast 通知栏：顶部居中避让顶栏与底部输入框、同组状态升级与零底栏遮挡门禁', async () => {
  const {
    classifyToastTone,
    computeHostToastAnchor,
    resolveToastGroupKey
  } = await importTs('src/cdp-layer/host-toast.ts');

  // 1. 常规窗口（有左侧对话列表、顶栏 42px）：对齐主对话区水平中心，并避开顶栏
  const normal = computeHostToastAnchor({
    composerRect: { left: 320, right: 1320, top: 760, bottom: 880, width: 1000, height: 120 },
    headerBottom: 42,
    viewportWidth: 1440
  });
  assert.equal(normal.top, 52);
  assert.equal(normal.left, 820);
  assert.equal(normal.maxWidth, 520);

  // 2. 右侧打开辅助面板：自动收缩并对齐中间对话区中心，不压左右两栏
  const withSidePane = computeHostToastAnchor({
    composerRect: { left: 280, right: 980, top: 760, bottom: 880, width: 700, height: 120 },
    headerBottom: 44,
    viewportWidth: 1440
  });
  assert.equal(withSidePane.top, 54);
  assert.equal(withSidePane.left, 630);
  assert.equal(withSidePane.maxWidth, 520);

  // 3. 窄视口（320px）无输入框回退：不越界且保留 16px 安全边距
  const narrow = computeHostToastAnchor({
    composerRect: null,
    headerBottom: null,
    viewportWidth: 320
  });
  assert.equal(narrow.top, 54);
  assert.equal(narrow.left, 160);
  assert.equal(narrow.maxWidth, 288);

  // 4. AI 智能起名同组升级与语义色调分类
  assert.equal(classifyToastTone('正在使用 AI 生成标题…'), 'loading');
  assert.equal(classifyToastTone('AI 已更新标题：⚙️ 本地AI工具 | 清理残留与缓存'), 'success');
  assert.equal(classifyToastTone('AI 起名未生效：skipped_locked'), 'warning');
  assert.equal(resolveToastGroupKey('正在使用 AI 生成标题…'), 'auto-title');
  assert.equal(resolveToastGroupKey('AI 已更新标题：⚙️ 本地AI工具 | 清理残留与缓存'), 'auto-title');
  assert.equal(resolveToastGroupKey('AI 起名未生效：error'), 'auto-title');

  // 5. 回归门禁：injected-client 中不再硬编码遮挡底部输入框工具栏的 bottom:24px Toast
  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');
  assert.ok(!clientSrc.includes('left:50%;bottom:24px'), '宿主 Toast 不应继续硬编码在 bottom:24px 遮挡底部工具栏');
  assert.match(clientSrc, /new HostToastManager\(/, '应通过 HostToastManager 统一管理宿主页通知栏');
});

test('桌面宠物防遮挡与点击穿透：画布穿透、Queued Messages 自动抬升与底层按钮避让门禁', async () => {
  const { resolveEffectiveAnchorTop, hasUnderlyingInteractiveControl } = await importTs('src/cdp-layer/prism-mascot.ts');

  // 1. 静态门禁：画布必须永久 pointer-events: none，交互收束到精准热区并支持 pointer capture 与隐藏/避让穿透
  const mascotSrc = readFileSync(join(ROOT, 'src/cdp-layer/prism-mascot.ts'), 'utf8');
  assert.match(mascotSrc, /canvas\s*\{(?:[^}]|\$\{[^}]+\})*pointer-events:\s*none/, '宠物 canvas 必须为 pointer-events: none，严禁整块空白区吞点击');
  assert.match(mascotSrc, /\.pet-hit\s*\{(?:[^}]|\$\{[^}]+\})*pointer-events:\s*auto/, '宠物交互必须收束到紧贴躯干的 .pet-hit 精准热区');
  assert.match(mascotSrc, /setPointerCapture/, '宠物热区拖拽应使用 setPointerCapture 保证拖出热区后仍顺滑');
  assert.match(mascotSrc, /lostpointercapture/, '宠物热区应监听 lostpointercapture 清理拖拽状态');
  assert.match(mascotSrc, /-webkit-user-select:\s*none/, '拖拽热区应包含 -webkit-user-select: none 兼容 Safari/WebKit');
  assert.match(mascotSrc, /:host\(\[data-pass-through="1"\]\)\s*\.pet-hit/, '命中底层原生控件时必须支持整体穿透避让');
  assert.match(mascotSrc, /:host\(\[data-hidden="1"\]\)\s*\.pet-hit/, '隐藏态必须禁用热区点击，杜绝隐形遮挡');

  // 2. 行为单测：构造轻量 DOM 节点验证上方 Queued Messages 卡片自动抬升，且不误把聊天滚动消息流当卡片
  const makeNode = ({
    id = '',
    tagName = 'DIV',
    rect = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 },
    textContent = '',
    scrollHeight = rect.height,
    clientHeight = rect.height,
    isMessage = false,
    interactive = false,
    cursor = 'default',
    overflowY = 'visible'
  }) => {
    const node = {
      id,
      tagName,
      dataset: {},
      textContent,
      scrollHeight,
      clientHeight,
      parentElement: null,
      children: [],
      _style: { overflowY, cursor, backgroundColor: 'rgb(255, 255, 255)', borderTopWidth: '1px', borderBottomWidth: '1px', boxShadow: 'none' },
      getBoundingClientRect: () => ({ ...rect }),
      contains(target) {
        if (target === node) return true;
        return node.children.some((c) => c.contains(target));
      },
      matches(sel) {
        if (isMessage && sel.includes('agent-response')) return true;
        if (interactive && (sel.includes('button') || sel.includes('role="button"'))) return true;
        return false;
      },
      querySelector(sel) {
        if (isMessage && sel.includes('agent-response')) return node;
        if (interactive && sel.includes('button')) return node;
        for (const c of node.children) {
          const hit = c.querySelector(sel);
          if (hit) return hit;
        }
        return null;
      },
      closest(sel) {
        let cur = node;
        while (cur) {
          if (cur.matches(sel)) return cur;
          cur = cur.parentElement;
        }
        return null;
      },
      getAttribute() {
        return null;
      }
    };
    return node;
  };
  const append = (parent, child) => {
    child.parentElement = parent;
    parent.children.push(child);
    return child;
  };

  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  try {
    const root = makeNode({ id: 'root', rect: { left: 0, top: 0, right: 1200, bottom: 900, width: 1200, height: 900 } });
    const footerWrap = append(root, makeNode({ rect: { left: 100, top: 680, right: 900, bottom: 880, width: 800, height: 200 } }));
    const composer = append(footerWrap, makeNode({ rect: { left: 100, top: 780, right: 900, bottom: 880, width: 800, height: 100 }, textContent: 'input' }));

    globalThis.window = {
      innerHeight: 900,
      innerWidth: 1200,
      getComputedStyle: (el) => el._style || { overflowY: 'visible', cursor: 'default', backgroundColor: 'transparent', borderTopWidth: '0px', borderBottomWidth: '0px', boxShadow: 'none' }
    };
    globalThis.document = {
      body: root,
      documentElement: root,
      elementsFromPoint: () => []
    };

    // 场景 A：无上方卡片时，停靠基准紧贴 composer 顶边
    const plain = resolveEffectiveAnchorTop(composer);
    assert.equal(plain.top, 780);
    assert.equal(plain.stackEls.length, 0);

    // 场景 B：上方紧邻 Queued Messages 卡片（72px 高，间距 8px）时，自动抬升至卡片顶边
    const queuedCard = append(
      footerWrap,
      makeNode({
        rect: { left: 100, top: 700, right: 900, bottom: 772, width: 800, height: 72 },
        textContent: 'Queued Messages 1 Waiting on 1 subagent'
      })
    );
    const lifted = resolveEffectiveAnchorTop(composer);
    assert.equal(lifted.top, 700, '存在 Queued Messages 卡片时，宠物锚点必须抬升到卡片顶边之外');
    assert.equal(lifted.stackEls.length, 1);
    assert.equal(lifted.stackEls[0], queuedCard);

    // 场景 C：再往上是聊天消息流节点时，绝不把消息流误判为停靠卡片继续抬升
    append(
      footerWrap,
      makeNode({
        rect: { left: 100, top: 610, right: 900, bottom: 690, width: 800, height: 80 },
        textContent: 'assistant reply',
        isMessage: true
      })
    );
    const ignoreMsg = resolveEffectiveAnchorTop(composer);
    assert.equal(ignoreMsg.top, 700, '不应将聊天消息气泡误判为输入框停靠卡片');

    // 场景 C2：深层嵌套（14 层）滚动对话区中的 Markdown 表格行 <tr> 紧贴输入框上方时，绝不能让宠物爬到表格上！
    const scrollFeed = append(
      root,
      makeNode({
        rect: { left: 100, top: 60, right: 900, bottom: 770, width: 800, height: 710 },
        scrollHeight: 2400,
        clientHeight: 710,
        overflowY: 'auto'
      })
    );
    let wrapper = scrollFeed;
    for (let d = 0; d < 12; d++) {
      wrapper = append(wrapper, makeNode({ rect: { left: 100, top: 400, right: 900, bottom: 768, width: 800, height: 368 } }));
    }
    const tableEl = append(wrapper, makeNode({ tagName: 'TABLE', rect: { left: 100, top: 480, right: 900, bottom: 768, width: 800, height: 288 } }));
    const tbodyEl = append(tableEl, makeNode({ tagName: 'TBODY', rect: { left: 100, top: 480, right: 900, bottom: 768, width: 800, height: 288 } }));
    const trRow2 = append(tbodyEl, makeNode({ tagName: 'TR', rect: { left: 100, top: 678, right: 900, bottom: 768, width: 800, height: 90 }, textContent: '00:18 - 00:28 表格内容行' }));
    const tdCell = append(trRow2, makeNode({ tagName: 'TD', rect: { left: 500, top: 678, right: 900, bottom: 768, width: 400, height: 90 }, textContent: '8 种光学可视化' }));

    // 构造无 Queued Messages、仅上方为聊天表格的场景
    const cleanWrap = append(root, makeNode({ rect: { left: 100, top: 780, right: 900, bottom: 880, width: 800, height: 100 } }));
    const cleanComposer = append(cleanWrap, makeNode({ rect: { left: 100, top: 780, right: 900, bottom: 880, width: 800, height: 100 }, textContent: 'input' }));
    globalThis.document.elementsFromPoint = () => [tdCell, trRow2, tbodyEl, tableEl, wrapper, scrollFeed];
    const tableProbe = resolveEffectiveAnchorTop(cleanComposer);
    assert.equal(tableProbe.top, 780, '绝不应把聊天内容中的深层嵌套表格行 <tr> 误判为停靠卡片导致宠物爬到表格上');
    assert.equal(tableProbe.stackEls.length, 0);

    // 场景 D：底层命中原生按钮时返回 true，命中普通背景或宠物自身 host 时返回 false
    const ownHost = makeNode({ id: 'agy-prism-l2-mascot-host', rect: { left: 600, top: 640, right: 864, bottom: 708, width: 264, height: 68 } });
    const deleteBtn = makeNode({
      tagName: 'BUTTON',
      rect: { left: 820, top: 730, right: 844, bottom: 754, width: 24, height: 24 },
      interactive: true,
      cursor: 'pointer'
    });
    const plainBg = makeNode({
      tagName: 'DIV',
      rect: { left: 100, top: 100, right: 900, bottom: 700, width: 800, height: 600 },
      interactive: false,
      cursor: 'default'
    });

    globalThis.document.elementsFromPoint = () => [ownHost, deleteBtn, plainBg];
    assert.equal(hasUnderlyingInteractiveControl(830, 740, ownHost), true, '下方存在删除/编辑等按钮时必须识别为可交互控件并穿透');

    globalThis.document.elementsFromPoint = () => [ownHost, plainBg];
    assert.equal(hasUnderlyingInteractiveControl(700, 660, ownHost), false, '下方为普通非交互背景时不应误触发穿透');
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
  }
});

test('8 种宠物阵容（最多 6 只）、自适应舞台布局、36 种互动剧本与高质感 SVG 图标门禁', async () => {
  const { ALL_MASCOT_SPECIES, MAX_MASCOT_ROSTER, loadSettings, saveSettings } = await importTs('src/shared/settings.ts');
  const {
    renderMascotUiIcon,
    MAX_MASCOT_STAGE_ROSTER,
    MASCOT_SOCIAL_SCRIPTS,
    computeMascotStageLayout
  } = await importTs('src/cdp-layer/prism-mascot.ts');
  const { buildLocalFallbackReply } = await importTs('src/core/mascot-assistant.ts');

  // 1. 物种数量与最多 6 只上限校验
  assert.equal(ALL_MASCOT_SPECIES.length, 9);
  assert.equal(MAX_MASCOT_ROSTER, 6);
  assert.equal(MAX_MASCOT_STAGE_ROSTER, 6);
  assert.ok(MASCOT_SOCIAL_SCRIPTS.length >= 36, `宠物互动剧本应不少于 36 种，当前为 ${MASCOT_SOCIAL_SCRIPTS.length}`);
  assert.equal(new Set(MASCOT_SOCIAL_SCRIPTS).size, MASCOT_SOCIAL_SCRIPTS.length, '互动剧本 ID 不应重复');
  for (const sp of ['nebula-cat', 'cyber-shiba', 'aurora-dragon', 'star-bunny', 'quad-star']) {
    assert.ok(ALL_MASCOT_SPECIES.includes(sp), `应包含新增宠物物种 ${sp}`);
  }

  // 1.1 自适应舞台宽度、动态缩放与安全刚体间距校验（覆盖 1~6 只宽屏与窄窗）
  for (let n = 1; n <= 6; n++) {
    const wide = computeMascotStageLayout(n, 720);
    assert.equal(wide.slots.length, n, `${n} 只宠物应生成 ${n} 个有效站位`);
    const usableWide = wide.stageW - 54;
    if (n >= 2) {
      assert.ok((n - 1) * wide.minGap <= usableWide, `宽屏 ${n} 只刚体总间距不应超出活动宽度`);
    }
    for (const s of wide.slots) {
      assert.ok(s.x >= 24 && s.x <= wide.stageW - 30, `站位 x=${s.x} 必须在活动边界内`);
      assert.ok(s.scale >= 0.6 && s.scale <= 1.1, `缩放比例 ${s.scale} 应处于合理范围`);
    }

    const narrow = computeMascotStageLayout(n, 280);
    assert.ok(narrow.stageW <= 280, `窄窗 ${n} 只舞台宽度 ${narrow.stageW} 严禁超过输入框可用宽度 280`);
    assert.equal(narrow.slots.length, n);
    if (n >= 2) {
      assert.ok((n - 1) * narrow.minGap <= narrow.stageW - 54, `窄窗 ${n} 只刚体防重叠间距必须自适应不与边界冲突`);
    }
  }

  const dir = mkdtempSync(join(tmpdir(), 'agy-prism-roster-'));
  try {
    // 传入 8 只（含重复和非法物种）应自动去重并截断为最多 6 只
    const saved = saveSettings(dir, {
      layer2Cdp: {
        mascot: true,
        mascotRoster: [
          'nebula-cat',
          'cyber-shiba',
          'nebula-cat',
          'unknown-pet',
          'aurora-dragon',
          'star-bunny',
          'prism-sprite',
          'quantum-fox',
          'astro-owl',
          'crystal-slime'
        ]
      }
    });
    assert.deepEqual(saved.layer2Cdp.mascotRoster, [
      'nebula-cat',
      'cyber-shiba',
      'aurora-dragon',
      'star-bunny',
      'prism-sprite',
      'quantum-fox'
    ]);
    assert.equal(saved.layer2Cdp.mascotSpecies, 'nebula-cat');
    assert.equal(saved.layer2Cdp.mascotDuo, true);

    const reloaded = loadSettings(dir);
    assert.deepEqual(reloaded.layer2Cdp.mascotRoster, [
      'nebula-cat',
      'cyber-shiba',
      'aurora-dragon',
      'star-bunny',
      'prism-sprite',
      'quantum-fox'
    ]);

    // 切回单宠时自动同步 mascotDuo=false
    const single = saveSettings(dir, { layer2Cdp: { mascotRoster: ['star-bunny'] } });
    assert.deepEqual(single.layer2Cdp.mascotRoster, ['star-bunny']);
    assert.equal(single.layer2Cdp.mascotSpecies, 'star-bunny');
    assert.equal(single.layer2Cdp.mascotDuo, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  // 2. 新宠助理人设校验
  const catReply = buildLocalFallbackReply({
    kind: 'cheer',
    species: 'nebula-cat',
    duo: true,
    roster: ['nebula-cat', 'cyber-shiba', 'star-bunny', 'aurora-dragon', 'prism-sprite', 'quantum-fox'],
    session: null,
    taskProgress: null,
    quota: null,
    todayUsage: null
  });
  assert.match(catReply.reply, /星云小猫/);

  // 3. 宠物弹框与右键菜单全新渐变 SVG 图标校验（彻底移除土味 Emoji）
  for (const name of ['brand', 'summary', 'usage', 'cheer', 'feed', 'play', 'dock', 'chat']) {
    const svg = renderMascotUiIcon(name, 'test');
    assert.match(svg, /^<svg\b[^>]*viewBox="0 0 20 20"/, `${name} 应输出标准 20x20 SVG`);
    assert.match(svg, /linearGradient/, `${name} 应包含渐变质感层次`);
    assert.match(svg, new RegExp(`pm-test-${name}-`), `${name} 渐变 ID 应按 scope 隔离避免冲突`);
  }

  const mascotSrc = readFileSync(join(ROOT, 'src/cdp-layer/prism-mascot.ts'), 'utf8');
  for (const ugly of ['📊', '📈', '✨ 打气互动', '🍬 投喂', '🎮 ', '💬 打开宠物']) {
    assert.ok(!mascotSrc.includes(ugly), `宠物弹框/右键菜单不应再保留系统原生 Emoji：${ugly}`);
  }
  const settingsViewSrc = readFileSync(join(ROOT, 'src/app-ui/settings-view.ts'), 'utf8');
  assert.match(settingsViewSrc, /选择出战宠物（最多 6 只）/, '设置页应明确展示最多选择 6 只宠物');
  for (const label of ['星云小猫', '赛博柴犬', '极光幼龙', '星糖月兔', '四芒星灵']) {
    assert.ok(settingsViewSrc.includes(label), `设置页应展示新增宠物：${label}`);
  }
});

test('6 宠同台运行时冒烟：36 种互动剧本完整步进与并发气泡限流无越界/无崩溃', async () => {
  const { PrismMascotStage, MASCOT_SOCIAL_SCRIPTS } = await importTs('src/cdp-layer/prism-mascot.ts');

  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancelRaf = globalThis.cancelAnimationFrame;
  const timers = [];

  const makeMockEl = (tag) => {
    const attrs = new Map();
    const children = [];
    const el = {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      dataset: {},
      style: {},
      title: '',
      type: '',
      width: 0,
      height: 0,
      isConnected: true,
      children,
      appendChild(c) {
        children.push(c);
        return c;
      },
      remove() {},
      setAttribute(k, v) {
        attrs.set(k, String(v));
      },
      getAttribute(k) {
        return attrs.get(k) ?? null;
      },
      removeAttribute(k) {
        attrs.delete(k);
      },
      addEventListener() {},
      removeEventListener() {},
      querySelector(sel) {
        if (sel === 'canvas') return mockCanvas;
        if (sel === '.hit-layer') return hitLayer;
        if (sel === '.chat-fab') return chatBtn;
        return null;
      },
      attachShadow() {
        return {
          innerHTML: '',
          querySelector(sel) {
            return el.querySelector(sel);
          }
        };
      },
      getBoundingClientRect() {
        return { left: 100, top: 600, right: 720, bottom: 680, width: 620, height: 80 };
      }
    };
    return el;
  };

  let bubbleDrawCount = 0;
  const mockCtx = {
    setTransform() {},
    clearRect() {},
    save() {},
    restore() {},
    translate() {},
    scale() {},
    rotate() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    arc() {},
    ellipse() {},
    fill() {},
    stroke() {},
    fillRect() {},
    setLineDash() {},
    fillText() {},
    roundRect(_x, _y, _w, h) {
      if (h === 17) bubbleDrawCount++;
    },
    measureText(txt) {
      return { width: String(txt).length * 9 };
    },
    createLinearGradient() {
      return { addColorStop() {} };
    },
    createRadialGradient() {
      return { addColorStop() {} };
    },
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'round',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic'
  };

  const mockCanvas = {
    ...makeMockEl('canvas'),
    getContext() {
      return mockCtx;
    }
  };
  const hitLayer = makeMockEl('div');
  const chatBtn = makeMockEl('button');
  const body = makeMockEl('body');

  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};
  globalThis.window = {
    innerWidth: 1280,
    innerHeight: 800,
    localStorage: { getItem: () => null, setItem: () => {} },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    setTimeout(fn, ms) {
      const id = setTimeout(fn, ms);
      timers.push(id);
      return id;
    },
    clearTimeout(id) {
      clearTimeout(id);
    }
  };
  globalThis.document = {
    hidden: false,
    body,
    documentElement: makeMockEl('html'),
    getElementById: () => null,
    createElement: (tag) => makeMockEl(tag),
    addEventListener() {},
    removeEventListener() {},
    elementsFromPoint: () => []
  };

  const stage = new PrismMascotStage({
    species: 'prism-sprite',
    duo: true,
    roster: ['prism-sprite', 'quantum-fox', 'astro-owl', 'nebula-cat', 'cyber-shiba', 'aurora-dragon'],
    isDark: true,
    animated: false
  });

  try {
    assert.equal(stage.actors.length, 6, '应完整挂载 6 只宠物而非截断或崩溃');
    assert.equal(stage.stageW, 472, '6 只宠物默认宽度应扩展为 472px');

    // 遍历全部 36 种互动剧本，连续模拟 60 帧（3.0s）步进与渲染
    assert.ok(MASCOT_SOCIAL_SCRIPTS.length >= 36);
    for (const kind of MASCOT_SOCIAL_SCRIPTS) {
      stage.triggerSocialInteraction(kind);
      for (let f = 0; f < 60; f++) {
        stage.step(0.05);
      }
      stage.render();
      for (const a of stage.actors) {
        assert.ok(Number.isFinite(a.x) && Number.isFinite(a.y), `剧本 ${kind} 不应产生 NaN 坐标`);
        assert.ok(a.x >= 24 && a.x <= stage.stageW - 30, `剧本 ${kind} 宠物坐标 x=${a.x} 应在舞台边界内`);
      }
    }

    // 验证 6 只同时冒泡时的并发限流（宽屏最多同时渲染 4 条，绝不 6 条全叠成糊块）
    const now = Date.now();
    for (const a of stage.actors) {
      a.bubbleText = '测试并发长气泡文案';
      a.bubbleUntil = now + 5000;
      a.bubbleAt = now + a.id;
    }
    bubbleDrawCount = 0;
    stage.render();
    assert.ok(bubbleDrawCount >= 1 && bubbleDrawCount <= 4, `6 宠并发气泡应限流至 <=4 条，实际渲染 ${bubbleDrawCount}`);

    // 验证窄窗输入框自适应：宽度压到 280 时画布收缩且全部宠物自动回收到新边界内
    const narrowComposer = {
      ...makeMockEl('div'),
      getBoundingClientRect() {
        return { left: 100, top: 600, right: 380, bottom: 680, width: 280, height: 80 };
      }
    };
    stage.syncAnchor(narrowComposer);
    assert.ok(stage.stageW <= 252, `窄窗输入框(280px)下舞台宽度 ${stage.stageW} 应严格收窄不溢出`);
    for (const a of stage.actors) {
      assert.ok(a.x >= 24 && a.x <= stage.stageW - 30, `窄窗收缩后宠物坐标 x=${a.x} 应自动拉回边界内`);
    }
  } finally {
    stage.destroy();
    for (const id of timers) clearTimeout(id);
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
    if (prevRaf === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = prevRaf;
    if (prevCancelRaf === undefined) delete globalThis.cancelAnimationFrame;
    else globalThis.cancelAnimationFrame = prevCancelRaf;
  }
});

test('萌宠健壮性回归：快聊超时自动解锁、切主题实时同步、定时器卸载清零与缩窗道具防越界', async () => {
  const { PrismMascotStage } = await importTs('src/cdp-layer/prism-mascot.ts');

  // 1. 静态门禁：prism-mascot.ts 除 scheduleTimer / chatTimeoutTimer / passThroughTimer 外零裸 window.setTimeout
  const mascotSrc = readFileSync(join(ROOT, 'src/cdp-layer/prism-mascot.ts'), 'utf8');
  const rawTimeouts = mascotSrc.match(/window\.setTimeout\(/g) ?? [];
  assert.equal(
    rawTimeouts.length,
    4,
    `除 scheduleTimer(1)、chatTimeoutTimer(1) 与 passThroughTimer(2) 外不应残留裸 window.setTimeout，当前命中 ${rawTimeouts.length} 处`
  );
  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');
  assert.match(clientSrc, /mascotStage\?\.updateOptions\(\{\s*isDark:\s*nextDark\s*\}\)/, 'host 切主题时必须同步通知 mascotStage');
  assert.match(clientSrc, /prefers-color-scheme:\s*dark/, 'host 模式应同时监听系统 prefers-color-scheme 深浅切换');
  const sidecarSrc = readFileSync(join(ROOT, 'src/cdp-layer/sidecar.ts'), 'utf8');
  assert.match(sidecarSrc, /body\.type === 'mascot_ask'[\s\S]*?try\s*\{[\s\S]*?catch\s*\{[\s\S]*?type:\s*'mascot_reply'/, 'sidecar mascot_ask 必须兜底 catch 回包避免前端锁死');

  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancelRaf = globalThis.cancelAnimationFrame;
  const activeTimers = new Set();

  const makeEl = (tag) => {
    const attrs = new Map();
    const el = {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      dataset: {},
      style: {},
      title: '',
      type: '',
      width: 0,
      height: 0,
      isConnected: true,
      shadowRoot: null,
      children: [],
      appendChild(c) {
        this.children.push(c);
        return c;
      },
      remove() {},
      contains() {
        return false;
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
      },
      getAttribute(k) {
        return attrs.get(k) ?? null;
      },
      removeAttribute(k) {
        attrs.delete(k);
      },
      addEventListener() {},
      removeEventListener() {},
      querySelector(sel) {
        if (sel === 'canvas') return mockCanvas;
        if (sel === '.hit-layer') return hitLayer;
        if (sel === '.chat-fab') return chatBtn;
        return null;
      },
      querySelectorAll() {
        return [];
      },
      attachShadow() {
        const sr = {
          innerHTML: '',
          querySelector(sel) {
            return el.querySelector(sel);
          },
          querySelectorAll() {
            return [];
          }
        };
        el.shadowRoot = sr;
        return sr;
      },
      getBoundingClientRect() {
        return { left: 100, top: 600, right: 720, bottom: 680, width: 620, height: 80 };
      }
    };
    return el;
  };

  const mockCtx = {
    setTransform() {},
    clearRect() {},
    save() {},
    restore() {},
    translate() {},
    scale() {},
    rotate() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    arc() {},
    ellipse() {},
    fill() {},
    stroke() {},
    fillRect() {},
    setLineDash() {},
    fillText() {},
    roundRect() {},
    measureText(txt) {
      return { width: String(txt).length * 9 };
    },
    createLinearGradient() {
      return { addColorStop() {} };
    },
    createRadialGradient() {
      return { addColorStop() {} };
    },
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'round',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic'
  };

  const mockCanvas = { ...makeEl('canvas'), getContext: () => mockCtx };
  const hitLayer = makeEl('div');
  const chatBtn = makeEl('button');
  const body = makeEl('body');

  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};
  globalThis.window = {
    innerWidth: 1280,
    innerHeight: 800,
    localStorage: { getItem: () => null, setItem: () => {} },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    setTimeout(fn, ms) {
      const id = setTimeout(() => {
        activeTimers.delete(id);
        fn();
      }, ms);
      activeTimers.add(id);
      return id;
    },
    clearTimeout(id) {
      activeTimers.delete(id);
      clearTimeout(id);
    }
  };
  globalThis.document = {
    hidden: false,
    body,
    documentElement: makeEl('html'),
    getElementById: () => null,
    createElement: (tag) => makeEl(tag),
    addEventListener() {},
    removeEventListener() {},
    elementsFromPoint: () => []
  };

  let capturedReqId = '';
  const stage = new PrismMascotStage({
    species: 'prism-sprite',
    duo: true,
    roster: ['prism-sprite', 'quantum-fox', 'astro-owl', 'nebula-cat', 'cyber-shiba', 'aurora-dragon'],
    isDark: true,
    animated: false,
    chatTimeoutMs: 100,
    onAskAssistant(req) {
      capturedReqId = req.requestId;
      // 模拟 Sidecar 断链丢回包，永不回调 receiveAssistantReply
    }
  });

  try {
    // 2. 快聊超时自动解锁 + 丢弃迟到旧回包
    stage.openChatPopup();
    stage.dispatchAsk('cheer');
    assert.equal(stage.chatLoading, true, '发问后应进入 loading 态');
    assert.ok(capturedReqId, '应分配有效 requestId');
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(stage.chatLoading, false, '超过 chatTimeoutMs 未回包必须自动解锁 chatLoading');
    assert.equal(stage.pendingReqId, '', '超时后 pendingReqId 必须清空');
    const historyLenAfterTimeout = stage.chatHistory.length;
    assert.ok(stage.chatHistory[historyLenAfterTimeout - 1]?.meta === 'timeout', '应向聊天窗写入超时提示');

    // 迟到的旧包必须被拦截，不得污染对话记录
    stage.receiveAssistantReply({ requestId: capturedReqId, reply: '迟到的过期回复', modelUsed: 'late' });
    assert.equal(stage.chatHistory.length, historyLenAfterTimeout, '已超时的旧 requestId 回包不得再次写入聊天窗');

    // 3. 切主题实时同步（host data-theme + 快聊弹框 + 右键菜单）
    assert.equal(stage.host.dataset.theme, 'dark');
    stage.openMiniMenu(stage.actors[0], 300, 500);
    stage.updateOptions({ isDark: false });
    assert.equal(stage.host.dataset.theme, 'light', 'updateOptions({ isDark: false }) 必须同步更新 host data-theme');
    assert.match(stage.chatHost.shadowRoot.innerHTML, /rgba\(255,\s*255,\s*255,\s*0\.98\)/, '快聊窗应实时切为浅色背景');
    assert.match(stage.menuHost.shadowRoot.innerHTML, /rgba\(255,\s*255,\s*255,\s*0\.98\)/, '右键菜单应实时切为浅色背景');

    // 4. 缩窗舞台道具全量边界保护（trampoline / musical_chairs / laser_chase / paper_plane / orb）
    const narrowComposer = {
      ...makeEl('div'),
      getBoundingClientRect() {
        return { left: 100, top: 600, right: 320, bottom: 680, width: 220, height: 80 };
      }
    };
    const wideComposer = {
      ...makeEl('div'),
      getBoundingClientRect() {
        return { left: 100, top: 600, right: 720, bottom: 680, width: 620, height: 80 };
      }
    };

    // 4a. 抢椅子缩窗：5 张凳子全部留在新宽度内
    stage.syncAnchor(wideComposer);
    stage.triggerSocialInteraction('musical_chairs');
    stage.syncAnchor(narrowComposer);
    assert.ok(stage.stageW <= 192, `缩窗后舞台宽度应收窄，当前 ${stage.stageW}`);
    for (const cx of stage.social.chairXs) {
      assert.ok(cx >= 16 && cx <= stage.stageW - 16, `缩窗后凳子 x=${cx} 必须在 [16, ${stage.stageW - 16}] 内`);
    }

    // 4b. 弹簧床缩窗：自动居中于新宽度
    stage.syncAnchor(wideComposer);
    stage.triggerSocialInteraction('trampoline');
    stage.syncAnchor(narrowComposer);
    assert.equal(stage.social.propX, stage.stageW * 0.5, '弹簧床缩窗后应自动重新居中');

    // 4c. 纸飞机 + 尾迹 + 能量球缩窗：全部拉回画布内
    stage.syncAnchor(wideComposer);
    stage.triggerSocialInteraction('paper_plane');
    stage.social.propX = 440;
    stage.social.planeTrail = [{ x: 430, y: 18 }, { x: 440, y: 18 }];
    stage.orb = { x: 450, y: 30, vx: -50, vy: -80, targetActorIdx: 1, bouncesLeft: 2, color: '#38bdf8', trail: [{ x: 445, y: 32 }] };
    stage.syncAnchor(narrowComposer);
    assert.ok(stage.social.propX <= stage.stageW - 20, `纸飞机缩窗后 propX=${stage.social.propX} 不得越界`);
    for (const pt of stage.social.planeTrail) {
      assert.ok(pt.x <= stage.stageW - 20, `纸飞机尾迹缩窗后 x=${pt.x} 不得越界`);
    }
    assert.ok(stage.orb.x <= stage.stageW - 10, `能量球缩窗后 x=${stage.orb.x} 不得越界`);
    stage.render();

    // 5. 定时器全量追踪与卸载清零
    stage.triggerSocialInteraction('meteor_wish');
    stage.triggerSocialInteraction('nap_yawn');
    stage.setMood('celebrate');
    assert.ok(activeTimers.size > 0, '剧本与庆祝演出应已登记托管定时器');
    stage.destroy();
    assert.equal(activeTimers.size, 0, `destroy() 后必须清空全部挂起定时器，当前残留 ${activeTimers.size} 个`);
  } finally {
    if (!stage.destroyed) stage.destroy();
    for (const id of activeTimers) clearTimeout(id);
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
    if (prevRaf === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = prevRaf;
    if (prevCancelRaf === undefined) delete globalThis.cancelAnimationFrame;
    else globalThis.cancelAnimationFrame = prevCancelRaf;
  }
});

test('长按模型选择：移除上方蓄能胶囊，仅保留模型框整框填充并在填满后弹出元素选择器', () => {
  const src = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');
  const dist = readFileSync(join(ROOT, 'dist/cdp-client.js'), 'utf8');

  // 不再渲染旧版顶部弹出蓄能胶囊与底部细进度条
  assert.ok(!src.includes('hold-pill'), '源码不应再包含 .hold-pill 弹出进度浮层');
  assert.ok(!src.includes('元素实验台蓄能中'), '源码不应再包含蓄能胶囊文案');
  assert.ok(!src.includes('hold-bar-track'), '源码不应再使用旧版底部细条轨道');
  assert.ok(!dist.includes('hold-pill'), '构建产物不应再包含 .hold-pill');
  assert.ok(!dist.includes('元素实验台蓄能中'), '构建产物不应再包含蓄能胶囊文案');

  // 保留模型框整框填充层与推进光锋，填满后弹出元素选择器
  assert.match(src, /\.hold-fill\s*\{[\s\S]*inset:\s*0;[\s\S]*clip-path:\s*inset\(0 100% 0 0\);/);
  assert.match(src, /fillEl\.style\.clipPath\s*=\s*`inset\(0 \$\{\(\(1 - p\) \* 100\)\.toFixed\(2\)\}% 0 0\)`/);
  assert.match(src, /updateVisual\?\.\(1\);[\s\S]*cancelHold\(true\);[\s\S]*openModelLabPopup\(targetTrigger\);/);
  assert.ok(dist.includes('hold-fill-track'), '构建产物应包含整框填充容器 .hold-fill-track');
});

test('弹窗抬升无滚动条、水晶棱镜 v2 特效、移除侧边栏与 21 套深浅扁平主题全链路门禁', async () => {
  const { PRISM_THEME_SPECS, isLightPrismTheme, isDarkPrismTheme } = await importTs('src/shared/themes.ts');
  const { saveSettings, loadSettings } = await importTs('src/shared/settings.ts');
  const { buildFullHostThemeCss, resolveLayer2SurfacePalette } = await importTs('src/cdp-layer/prism-fx.ts');
  const { UNIFIED_POPOVER_HEIGHT, buildStandalonePopoverCss } = await importTs('src/cdp-layer/popover-views.ts');
  const { tPlugin } = await importTs('src/i18n/app-registry.ts');

  // 1. 弹出框高度抬升至 >= 560 且主体弹性排布、防兄弟压扁重叠、无固定截断高度
  assert.ok(UNIFIED_POPOVER_HEIGHT >= 560, `弹窗高度应 >= 560，当前 ${UNIFIED_POPOVER_HEIGHT}`);
  const popCssPaper = buildStandalonePopoverCss(false, 'context', 'paper');
  assert.match(popCssPaper, /\.cv-body\s*\{[\s\S]*display:\s*flex;[\s\S]*flex-direction:\s*column;/);
  assert.match(popCssPaper, /\.cv-body\s*>\s*\*\s*\{[\s\S]*flex-shrink:\s*0;/, '直系子块必须禁止 flex-shrink 压缩，防止用量筛选卡被压扁重叠');
  assert.match(popCssPaper, /\.cv-req-wrap\s*\{[\s\S]*flex:\s*1 1 0;/, '请求明细表必须采用 flex: 1 1 0 仅占剩余高度');
  assert.match(popCssPaper, /\.cv-card-grow\s*\{[\s\S]*flex:\s*1 1 0;/, '弹性生长卡片必须采用 flex: 1 1 0 填满留白');
  assert.match(popCssPaper, /#f4efe3/, '暖纸书卷主题应渗透到独立弹窗配色');
  assert.ok(!popCssPaper.includes('max-height: 116px'), '速度性能表不应再硬编码 116px 截断');
  assert.ok(!popCssPaper.includes('max-height: 132px'), '请求明细表不应再硬编码 132px 截断');
  const popCssFlat = buildStandalonePopoverCss(false, 'context', 'github-light');
  assert.match(popCssFlat, /height:\s*0;/, '扁平主题独立弹窗应移除顶部彩光描边');
  const popSrcAll = readFileSync(join(ROOT, 'src/cdp-layer/popover-views.ts'), 'utf8');
  assert.match(popSrcAll, /cv-card cv-card-grow cv-trend-card/, '上下文趋势卡片应弹性铺满消除底部留白');
  const taskSvcSrc = readFileSync(join(ROOT, 'src/core/task-progress.ts'), 'utf8');
  assert.match(taskSvcSrc, /timeline\.slice\(-12\)\.reverse\(\)/, '任务轨迹应保留最近 12 步避免底部空白');

  // 2. 光学水晶三棱镜 v2 特效检查（双层 3D 轨道 + 内部折射光锥 + 5 色色散 + 微气泡与焦散 + 扫光 + 点击脉冲环）
  const vizSrc = readFileSync(join(ROOT, 'src/app-ui/context-visuals.ts'), 'utf8');
  assert.match(vizSrc, /drawOrbitHalf\(false\)/, '应先画后半轨道形成真 3D 环绕');
  assert.match(vizSrc, /drawOrbitHalf\(true\)/, '应后画前半轨道横跨棱镜前方');
  assert.match(vizSrc, /innerCone/, '应包含棱镜内部折射光锥');
  assert.match(vizSrc, /fanGrad/, '应包含右侧连续光谱色散光雾扇面');
  assert.match(vizSrc, /caustGrad/, '应包含液下焦散折射光带');
  assert.match(vizSrc, /sheenGrad/, '应包含玻璃刻面动态扫光');
  assert.match(vizSrc, /PrismPulseRing/, '应包含点击折射扩散光环');
  assert.match(vizSrc, /prefers-reduced-motion:\s*reduce/, '棱镜动效应尊重系统减弱动态效果偏好');

  // 3. 不保留旧版冗余 open_prism_monitor / renderMonitorShell，通过 open_prism_dashboard 统一承载 global + aux_pane 入口
  const serverSrc = readFileSync(join(ROOT, 'src/mcp/server.ts'), 'utf8');
  const appSrc = readFileSync(join(ROOT, 'src/app-ui/app.ts'), 'utf8');
  const pluginManifest = readFileSync(join(ROOT, 'plugin.json'), 'utf8');
  assert.ok(!serverSrc.includes('open_prism_monitor'), 'MCP server 不应再注册 open_prism_monitor');
  assert.ok(serverSrc.includes("type: 'aux_pane'"), 'open_prism_dashboard 应通过官方 aux_pane 复用承载侧边栏入口');
  assert.ok(!appSrc.includes('renderMonitorShell'), 'app.ts 不应再保留旧版侧边栏渲染壳');
  assert.ok(!pluginManifest.includes('Prism Monitor'), 'plugin.json 推荐提示词不应再提及旧版 Prism Monitor 侧边栏');

  // 4. 24 套深浅、扁平与 Gemini 元素主题（11 套浅色 + 12 套暗色 + 1 套跟随系统）全链路校验
  assert.equal(PRISM_THEME_SPECS.length, 24);
  const lightSpecs = PRISM_THEME_SPECS.filter((t) => t.scheme === 'light');
  const darkSpecs = PRISM_THEME_SPECS.filter((t) => t.scheme === 'dark');
  const autoSpecs = PRISM_THEME_SPECS.filter((t) => t.scheme === 'auto');
  assert.equal(lightSpecs.length, 11, '浅色主题应为 11 套');
  assert.equal(darkSpecs.length, 12, '暗色主题应为 12 套');
  assert.equal(autoSpecs.length, 1, '自适应跟随系统主题应为 1 套');

  const lightIds = ['crystal', 'paper', 'latte', 'dawn', 'sage', 'github-light', 'snow', 'solarized-light', 'stone-light', 'mono-light', 'gemini-helium'];
  const darkIds = ['obsidian', 'pine', 'aurora', 'nord', 'mocha', 'rose-pine', 'tokyo', 'one-dark', 'github-dark', 'mono-dark', 'gemini-carbon', 'gemini-neon'];
  const flatIds = ['github-light', 'snow', 'solarized-light', 'stone-light', 'mono-light', 'one-dark', 'github-dark', 'mono-dark'];
  assert.deepEqual(lightSpecs.map((t) => t.id), lightIds);
  assert.deepEqual(darkSpecs.map((t) => t.id), darkIds);

  for (const id of lightIds) {
    assert.equal(isLightPrismTheme(id), true, `${id} 应归类为浅色主题`);
    assert.equal(isDarkPrismTheme(id), false, `${id} 不应归类为暗色主题`);
    const hostCss = buildFullHostThemeCss(id, 'prism', true);
    assert.match(hostCss, /color-scheme:\s*light/, `${id} 全客户端换肤应声明 light color-scheme`);
    assert.ok(!hostCss.includes('backdrop-filter'), `${id} 全客户端换肤禁止 backdrop-filter`);
    assert.ok(!hostCss.includes(':has('), `${id} 全客户端换肤禁止 :has()`);
  }
  for (const id of darkIds) {
    assert.equal(isDarkPrismTheme(id), true, `${id} 应归类为暗色主题`);
    assert.equal(isLightPrismTheme(id), false, `${id} 不应归类为浅色主题`);
    const hostCss = buildFullHostThemeCss(id, 'prism', true);
    assert.match(hostCss, /color-scheme:\s*dark/, `${id} 全客户端换肤应声明 dark color-scheme`);
    assert.ok(!hostCss.includes('backdrop-filter'), `${id} 全客户端换肤禁止 backdrop-filter`);
    assert.ok(!hostCss.includes(':has('), `${id} 全客户端换肤禁止 :has()`);
  }
  for (const id of flatIds) {
    const hostCss = buildFullHostThemeCss(id, 'prism', true);
    assert.match(hostCss, /--home-glow:\s*none\s*!important/, `${id} 扁平主题应关闭顶部光晕`);
    assert.match(hostCss, /\.surface-composer-card\s*\{[\s\S]*box-shadow:\s*none\s*!important/, `${id} 扁平主题输入框应使用无弥散投影样式`);
  }

  // 全部 21 套主题的三语词条与 WCAG >= 4.5:1 对比度全矩阵门禁
  const relLum = (hex) => {
    const raw = hex.replace('#', '');
    const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
    const [r, g, b] = [0, 2, 4]
      .map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrastRatio = (a, b) => {
    const [l1, l2] = [relLum(a), relLum(b)].sort((x, y) => y - x);
    return (l1 + 0.05) / (l2 + 0.05);
  };
  for (const spec of PRISM_THEME_SPECS) {
    const key = `settings.theme.${spec.id}`;
    assert.equal(tPlugin('zh-CN', key), spec.name, `${key} 简体名称应与单一事实源一致`);
    assert.equal(tPlugin('zh-TW', key), spec.nameTw, `${key} 繁体名称应与单一事实源一致`);
    assert.equal(tPlugin('en', key), spec.nameEn, `${key} 英文名称应与单一事实源一致`);
    for (const accent of [undefined, 'prism', 'iris', 'amber', 'cobalt', 'model']) {
      const pal = resolveLayer2SurfacePalette(spec.id, spec.scheme !== 'light', accent);
      for (const bgKey of ['panelBg', 'surfaceRaised', 'sidebarBg']) {
        assert.ok(contrastRatio(pal.text, pal[bgKey]) >= 4.5, `${spec.id}/${accent} text vs ${bgKey}`);
        assert.ok(contrastRatio(pal.muted, pal[bgKey]) >= 4.5, `${spec.id}/${accent} muted vs ${bgKey}`);
        assert.ok(contrastRatio(pal.accent, pal[bgKey]) >= 4.5, `${spec.id}/${accent} accent vs ${bgKey}`);
        assert.ok(contrastRatio(pal.ok, pal[bgKey]) >= 4.5, `${spec.id}/${accent} ok vs ${bgKey}`);
        assert.ok(contrastRatio(pal.warn, pal[bgKey]) >= 4.5, `${spec.id}/${accent} warn vs ${bgKey}`);
        assert.ok(contrastRatio(pal.danger, pal[bgKey]) >= 4.5, `${spec.id}/${accent} danger vs ${bgKey}`);
      }
      assert.ok(contrastRatio(pal.accentFg, pal.accent) >= 4.5, `${spec.id}/${accent} accentFg vs accent`);
    }
  }

  // 持久化校验新主题
  const dir = mkdtempSync(join(tmpdir(), 'agy-prism-theme21-'));
  try {
    for (const id of [
      'paper', 'latte', 'dawn', 'sage', 'nord',
      'github-light', 'snow', 'solarized-light', 'stone-light', 'mono-light', 'gemini-helium',
      'mocha', 'rose-pine', 'tokyo', 'one-dark', 'github-dark', 'mono-dark', 'gemini-carbon', 'gemini-neon'
    ]) {
      const saved = saveSettings(dir, { appearance: { theme: id } });
      assert.equal(saved.appearance.theme, id);
      assert.equal(loadSettings(dir).appearance.theme, id);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  // CSS 全主题与扁平精简声明检查
  const css = readFileSync(join(ROOT, 'src/app-ui/styles.css'), 'utf8');
  for (const spec of PRISM_THEME_SPECS) {
    assert.match(css, new RegExp(`html\\[data-prism-theme="${spec.id}"\\]`), `styles.css 缺少主题 ${spec.id}`);
  }
  for (const id of flatIds) {
    const block = css.match(new RegExp(`html\\[data-prism-theme="${id}"\\]\\s*\\{([^}]+)\\}`))?.[1];
    assert.ok(block, `未解析到 ${id} 样式块`);
    assert.match(block, /--p-glow:\s*none;/, `${id} 扁平主题应设置 --p-glow: none`);
    assert.match(block, /--p-top-shine:\s*none;/, `${id} 扁平主题应设置 --p-top-shine: none`);
  }
  assert.match(css, /html\[data-prism-scheme="light"\]/);

  // 5. 新版净室全局总览：单行控制带（无重复重扫按钮）+ 双池平铺配额 + 等高 5 格 KPI（失败温和后置）+ 五通道趋势拆分（分指标榜首高亮）+ 53 周光学青热力图 + 融合明细/速度卡
  const appSrc2 = readFileSync(join(ROOT, 'src/app-ui/app.ts'), 'utf8');
  // 额度关闭后先清空缓存，再复用模块化总览；不再直接透传 data.quota。
  assert.match(appSrc2, /const quota = quotaEnabled \? data\.quota : \{[^;]*groups: \[\], models: \[\]/, '停用额度监控时不能继续展示缓存数据');
  assert.match(appSrc2, /renderUsageOverviewSection\(\{\s*quota,/, '全局总览应交由模块化视图渲染经过开关处理的额度');
  assert.doesNotMatch(appSrc2, /reload-analytics-btn/, '应移除全局总览重复的重扫刷新按钮绑定');
  const udSrc = readFileSync(join(ROOT, 'src/app-ui/usage-overview.ts'), 'utf8');
  assert.match(udSrc, /export function renderOverviewQuotaCard\(/, '应导出双池平铺配额模块');
  const { renderOverviewQuotaCard } = await importTs('src/app-ui/usage-overview.ts');
  const quotaOrderHtml = renderOverviewQuotaCard(
    {
      fetchedAtMs: Date.now(),
      source: 'daemon_file',
      lsVersion: 'test',
      endpointHost: '127.0.0.1:0',
      state: 'available',
      account: { name: 'test', emailMasked: 'te***@example.com', tier: 'Pro', planName: 'Pro' },
      groups: [
        {
          groupId: 'group-0',
          displayName: 'Gemini Models',
          description: '',
          state: 'available',
          primaryBucket: null,
          buckets: [
            {
              bucketId: 'b-weekly',
              displayName: 'Weekly',
              description: '',
              window: 'weekly',
              remainingFraction: 0.76,
              remainingPercent: 76,
              resetTime: null,
              resetAtMs: null,
              pacePercentPerHour: 0.95,
              etaExhaustedMs: null,
              state: 'available'
            },
            {
              bucketId: 'b-5h',
              displayName: '5h',
              description: '',
              window: '5h',
              remainingFraction: 0.94,
              remainingPercent: 94,
              resetTime: null,
              resetAtMs: null,
              pacePercentPerHour: 4.33,
              etaExhaustedMs: null,
              state: 'available'
            }
          ]
        }
      ],
      models: [],
      nextResetAtMs: null
    },
    (s) => s
  );
  const idx5h = quotaOrderHtml.indexOf('5 小时窗口');
  const idx7d = quotaOrderHtml.indexOf('7 天周窗口');
  assert.ok(idx5h > -1 && idx7d > -1 && idx5h < idx7d, '双池配额卡应先展示 5 小时窗口再展示 7 天周窗口');
  assert.match(udSrc, /export function renderOverviewKpiStrip\(/, '应导出五格等高 KPI 模块');
  assert.match(udSrc, /export function renderOverviewTrendCard\(/, '应导出五通道趋势与模型拆分模块');
  assert.match(udSrc, /export function renderOverviewHeatmapCard\(/, '应导出 53 周光学青热力图模块');
  assert.match(udSrc, /export function renderOverviewActivityCard\(/, '应导出融合明细与模型速度模块');
  assert.doesNotMatch(udSrc, /reload-analytics-btn/, '全局总览控制带不应重复渲染重扫按钮');
  assert.match(udSrc, /ov-metric-top/, '右侧模型用量列表应按指标维度高亮榜首数值');
  assert.match(udSrc, /ud-chart-stage/, '应包含交互式多系列堆叠柱/折线图');
  assert.match(udSrc, /ud-req-table/, '应包含 10 列精简请求明细表');
  assert.match(udSrc, /ud-speed-table/, '应包含内置吞吐对比条的可排序模型速度表');
  assert.match(udSrc, /data-activity-tab="requests"[\s\S]*data-activity-tab="speed"/, '底部明细卡片应支持请求明细与模型速度页签切换');
  assert.doesNotMatch(udSrc, /ud-kpi-sub \$\{failedRequests > 0 \? 'is-err'/, '请求 KPI 中的失败数不应使用扎眼红色样式');
  assert.doesNotMatch(appSrc2, /\{\s*id:\s*'hooks'/, '运行诊断不应再作为顶层独立页签出现');
  assert.match(appSrc2, /req === 'hooks'[\s\S]*activeTab = 'settings'[\s\S]*settingsSection = 'diagnostics'/, '外部传入 hooks 页签时应平滑定位至偏好设置下的运行诊断分组');
  const settingsViewSrc = readFileSync(join(ROOT, 'src/app-ui/settings-view.ts'), 'utf8');
  assert.doesNotMatch(settingsViewSrc, /\{\s*id:\s*'diagnostics'\s*,\s*label:\s*'运行诊断'/, '设置页左侧菜单不应再增加独立的运行诊断菜单项');
  assert.match(settingsViewSrc, /data-settings-sec="diagnostics"/, '概览页运行状态卡片应保留进入运行诊断的入口');
  assert.match(settingsViewSrc, /安全与合规自检[\s\S]*桌面增强连接[\s\S]*自动化执行日志/, '运行诊断完整内容应下放至偏好设置下');

  const { SqliteAnalyticsService } = await importTs('src/core/sqlite-analytics.ts');
  const richCheck = new SqliteAnalyticsService().getRichUsageDashboard('30d', 20);
  assert.ok(Array.isArray(richCheck.heatmap53w) && richCheck.heatmap53w.length >= 364, '应提供完整 53 周每日热力图数据');
  assert.ok(Array.isArray(richCheck.providerBreakdown), '应提供供应商维度拆分数据');
  assert.ok(Array.isArray(richCheck.sourceBreakdown), '应提供 Agent/来源维度拆分数据');

  // 6. 用量弹框会话热力图空格子可见性与描边门禁（防止在拿铁柔雾等主题下与底色融色隐形）
  const { renderPopoverBodyHtml } = await importTs('src/cdp-layer/popover-views.ts');
  for (const spec of PRISM_THEME_SPECS) {
    if (!spec.popover) continue;
    assert.ok(spec.popover.heatEmptyBg, `${spec.id} 应配置热力图空格底色`);
    assert.ok(spec.popover.heatEmptyBorder, `${spec.id} 应配置热力图空格描边`);
    assert.notEqual(
      spec.popover.heatEmptyBg.toLowerCase(),
      spec.popover.subCardBg.toLowerCase(),
      `${spec.id} 热力图空格底色不可与热力图卡片底色相同`
    );
    assert.notEqual(
      spec.popover.heatEmptyBg.toLowerCase(),
      spec.popover.cardBg.toLowerCase(),
      `${spec.id} 热力图空格底色不可与通用卡片底色相同`
    );
  }
  const nowMs = Date.now();
  const usageHtmlLatte = renderPopoverBodyHtml({
    kind: 'usage',
    isDark: false,
    themeMode: 'latte',
    session: {
      conversationId: 'hm-test',
      title: '热力图测试',
      modelName: 'Gemini 4 Neon',
      generationCount: 2,
      contextUsedTokens: 10000,
      contextMaxTokens: 100000,
      contextPercent: 10,
      totalInputTokens: 2000,
      totalCacheReadTokens: 8000,
      totalOutputTokens: 500,
      totalThinkingTokens: 100,
      cacheHitRate: 80,
      estimatedCostUsd: 0.02,
      compactionCount: 0,
      recentTurns: [],
      allTurns: [
        { idx: 1, timestampMs: nowMs - 60_000, modelName: 'Gemini 4 Neon', inputTokens: 1000, cacheReadTokens: 4000, outputTokens: 250, thinkingTokens: 50, usedTokens: 5000, deltaTokens: 5000, cacheHitRate: 80, costUsd: 0.01, tps: 100, status: 'ok' },
        { idx: 2, timestampMs: nowMs, modelName: 'Gemini 4 Neon', inputTokens: 1000, cacheReadTokens: 4000, outputTokens: 250, thinkingTokens: 50, usedTokens: 10000, deltaTokens: 5000, cacheHitRate: 80, costUsd: 0.01, tps: 120, status: 'ok' }
      ],
      categories: []
    },
    quotaGroups: [],
    quotaState: 'ok',
    modelLabel: 'Gemini 4 Neon',
    vizStyle: 'prism',
    subTrack: 'comp',
    trendMode: 'total',
    speedChart: 'line',
    heatmapMetric: 'tokens',
    usageFilter: 'all',
    usageView: 'requests',
    compactNotice: ''
  });
  assert.match(usageHtmlLatte, /cv-card cv-hm-card/, '热力图容器应使用独立高对比卡片样式');
  assert.match(usageHtmlLatte, /fill="#e4e8f0"\s+stroke="rgba\(76, 79, 105, 0\.22\)"/, 'latte 主题空格子应具备独立色阶与描边');
  assert.match(usageHtmlLatte, /cv-hm-sq is-empty"[^>]*border:1px solid/, '图例第一格应带边框避免隐形');
});

test('原生 /compact 触发器：精准点击内层菜单子项生成原生 Pill，未生成 Pill 时绝不误发纯文本', async () => {
  const { triggerSafeCompact, hasCompactSlashPill, findInteractiveOptionTarget } = await importTs(
    'src/cdp-layer/compact-trigger.ts'
  );

  // 构建轻量模拟 DOM 环境以回归验证 Antigravity 宿主真实结构（外层 option 无 onClick，内层 GJb 子节点挂 onClick）
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  const origMouseEvent = globalThis.MouseEvent;
  const origKeyboardEvent = globalThis.KeyboardEvent;
  const origHTMLElement = globalThis.HTMLElement;

  class MockEvent {
    constructor(type, init = {}) {
      this.type = type;
      Object.assign(this, init);
    }
  }
  class MockEl {
    constructor(tag = 'div') {
      this.tagName = tag.toUpperCase();
      this.textContent = '';
      this.attributes = new Map();
      this.children = [];
      this.parentElement = null;
      this.isConnected = true;
      this.disabled = false;
      this._rect = { width: 120, height: 28 };
      this._clickHandler = null;
    }
    get firstElementChild() {
      return this.children[0] || null;
    }
    appendChild(child) {
      child.parentElement = this;
      this.children.push(child);
      return child;
    }
    setAttribute(k, v) {
      this.attributes.set(k, String(v));
    }
    getAttribute(k) {
      return this.attributes.has(k) ? this.attributes.get(k) : null;
    }
    getBoundingClientRect() {
      return this._rect;
    }
    closest() {
      return null;
    }
    matches() {
      return false;
    }
    focus() {}
    blur() {}
    dispatchEvent() {
      return true;
    }
    click() {
      this._clickHandler?.();
    }
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    }
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => {
        for (const c of n.children) {
          if (sel === '*') out.push(c);
          else if (sel.includes('slashCommand:compact') && c.getAttribute('data-uri') === 'slashCommand:compact') out.push(c);
          else if (sel.includes('collapse_all') && c.getAttribute('data-symbol-name') === 'collapse_all') out.push(c);
          else if (sel.includes('cursor-pointer') && (c.getAttribute('class') || '').includes('cursor-pointer')) out.push(c);
          else if (sel.includes('send-button') && c.getAttribute('data-testid') === 'send-button') out.push(c);
          else if (sel.includes('data-lexical-editor') && c.getAttribute('data-lexical-editor') === 'true') out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
  }

  function setupHarness({ innerSelectWorks = true, lexEnterWorks = false } = {}) {
    const composer = new MockEl('div');
    composer.setAttribute('data-testid', 'agent-input-box');
    const editor = new MockEl('div');
    editor.setAttribute('data-lexical-editor', 'true');
    editor.setAttribute('contenteditable', 'true');
    const sendBtn = new MockEl('button');
    sendBtn.setAttribute('data-testid', 'send-button');
    sendBtn._rect = { width: 0, height: 0 }; // 初始空输入时不可见
    let sendClicks = 0;
    let sentWithPill = false;

    const menuOption = new MockEl('div');
    menuOption.setAttribute('id', 'typeahead-item-0');
    menuOption.setAttribute('role', 'option');
    menuOption.setAttribute('aria-selected', 'true');
    // 复现真实宿主拼接文案（compact 与描述之间无空格）
    menuOption.textContent = 'compactCompact the conversation now (summarize history to free up the context window).';

    const innerRow = new MockEl('div');
    innerRow.setAttribute('class', 'flex w-full cursor-pointer bg-secondary');
    const iconSvg = new MockEl('svg');
    iconSvg.setAttribute('data-symbol-name', 'collapse_all');
    innerRow.appendChild(iconSvg);
    menuOption.appendChild(innerRow);

    let menuOpen = false;
    const convertToNativePill = () => {
      const pill = new MockEl('span');
      pill.setAttribute('data-uri', 'slashCommand:compact');
      editor.children = [pill];
      editor.textContent = 'compact ';
      menuOpen = false;
      menuOption.isConnected = false;
      sendBtn._rect = { width: 28, height: 28 };
    };

    if (innerSelectWorks) {
      innerRow['__reactProps$test'] = { onClick: convertToNativePill };
      innerRow._clickHandler = convertToNativePill;
    }

    const CLEAR_CMD = { type: 'CLEAR_EDITOR_COMMAND' };
    const ENTER_CMD = { type: 'KEY_ENTER_COMMAND' };
    const cmdMap = new Map([
      [CLEAR_CMD, new Set()],
      [ENTER_CMD, new Set()]
    ]);
    editor.__lexicalEditor = {
      _commands: cmdMap,
      dispatchCommand(cmd) {
        if (cmd === CLEAR_CMD) {
          editor.children = [];
          editor.textContent = '';
          menuOpen = false;
          sendBtn._rect = { width: 0, height: 0 };
          return true;
        }
        if (cmd === ENTER_CMD && menuOpen && lexEnterWorks) {
          convertToNativePill();
          return true;
        }
        return false;
      },
      getEditorState: () => ({ toJSON: () => ({ root: { children: [] } }) })
    };

    sendBtn._clickHandler = () => {
      sendClicks++;
      sentWithPill = hasCompactSlashPill(editor);
      editor.children = [];
      editor.textContent = '';
      sendBtn._rect = { width: 0, height: 0 };
    };

    composer.appendChild(editor);
    composer.appendChild(sendBtn);

    globalThis.HTMLElement = MockEl;
    globalThis.MouseEvent = MockEvent;
    globalThis.KeyboardEvent = MockEvent;
    globalThis.window = { setTimeout, getSelection: () => null };
    globalThis.document = {
      execCommand(cmd, _ui, val) {
        if (cmd === 'insertText') {
          editor.textContent += String(val || '');
          if (editor.textContent.trim() === '/compact') {
            menuOpen = true;
            menuOption.isConnected = true;
            sendBtn._rect = { width: 28, height: 28 };
          }
          return true;
        }
        return false;
      },
      createRange: () => ({ selectNodeContents() {}, collapse() {} }),
      querySelectorAll(sel) {
        if (sel.includes('agent-input-box')) return [composer];
        if (sel.includes('role="option"')) return menuOpen ? [menuOption] : [];
        if (sel.includes('send-button')) return [sendBtn];
        if (sel.includes('data-lexical-editor')) return [editor];
        return [];
      }
    };

    return { editor, menuOption, innerRow, getSendState: () => ({ sendClicks, sentWithPill }) };
  }

  try {
    // 场景 1：点击内层 GJb 子节点生成原生 Pill 并发送
    const h1 = setupHarness({ innerSelectWorks: true });
    assert.equal(findInteractiveOptionTarget(h1.menuOption), h1.innerRow, '应优先命中绑定 onClick 的内层交互元素');
    const r1 = await triggerSafeCompact(null);
    assert.equal(r1.ok, true, '内层点击生成原生 Pill 后应成功发送');
    assert.equal(r1.pillCreated, true);
    assert.equal(r1.activationMethod, 'inner_click');
    assert.deepEqual(h1.getSendState(), { sendClicks: 1, sentWithPill: true }, '发送时必须携带原生 slashCommand:compact 节点');

    // 场景 2：点击不生效时自动降级到 Lexical KEY_ENTER_COMMAND 激活菜单项
    const h2 = setupHarness({ innerSelectWorks: false, lexEnterWorks: true });
    const r2 = await triggerSafeCompact(null);
    assert.equal(r2.ok, true, '降级 Lexical KEY_ENTER_COMMAND 应成功生成原生 Pill 并发送');
    assert.equal(r2.activationMethod, 'lexical_enter');
    assert.deepEqual(h2.getSendState(), { sendClicks: 1, sentWithPill: true });

    // 场景 3：菜单始终未能转成原生 Pill 时，必须拒绝提交，绝不把纯文本 /compact 误发给模型！
    const h3 = setupHarness({ innerSelectWorks: false, lexEnterWorks: false });
    const r3 = await triggerSafeCompact(null);
    assert.equal(r3.ok, false, '未生成原生 Pill 时必须返回失败');
    assert.equal(r3.pillCreated, false);
    assert.equal(h3.getSendState().sendClicks, 0, '未生成原生 Pill 时严禁点击发送按钮（防止误发纯文本）');
    assert.equal(h3.editor.textContent, '/compact', '失败时应保留 /compact 方便用户手动点选菜单');

    // 场景 4：dryRun 应生成原生 Pill、检测发送按钮就绪，然后彻底清空复原且零提交
    const h4 = setupHarness({ innerSelectWorks: true });
    const r4 = await triggerSafeCompact(null, { dryRun: true });
    assert.equal(r4.ok, true);
    assert.equal(r4.pillCreated, true);
    assert.equal(r4.sendBtnReady, true);
    assert.equal(r4.restoredEmpty, true);
    assert.equal(h4.getSendState().sendClicks, 0, 'dryRun 绝不能触发真实发送');
    assert.equal(h4.editor.textContent, '', 'dryRun 结束后编辑器应彻底清空');
  } finally {
    globalThis.window = origWindow;
    globalThis.document = origDocument;
    globalThis.MouseEvent = origMouseEvent;
    globalThis.KeyboardEvent = origKeyboardEvent;
    globalThis.HTMLElement = origHTMLElement;
  }
});

test('原生压缩后实时刷新：压缩完成未发下轮消息时立即重算水位，下轮对话后自动无缝校准', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const { SqliteAnalyticsService } = await importTs('src/core/sqlite-analytics.ts');
  const { renderPopoverBodyHtml } = await importTs('src/cdp-layer/popover-views.ts');

  // 简易 protobuf 编码助手（构造真实 steps/gen_metadata 结构）
  const encVarint = (n) => {
    const out = [];
    let v = BigInt(n);
    while (v >= 0x80n) {
      out.push(Number((v & 0x7fn) | 0x80n));
      v >>= 7n;
    }
    out.push(Number(v));
    return Buffer.from(out);
  };
  const fVarint = (field, val) => Buffer.concat([encVarint((field << 3) | 0), encVarint(val)]);
  const fBytes = (field, buf) => {
    const b = typeof buf === 'string' ? Buffer.from(buf, 'utf8') : buf;
    return Buffer.concat([encVarint((field << 3) | 2), encVarint(b.length), b]);
  };
  const makeCat = (label, tokens) => Buffer.concat([fBytes(1, label), fVarint(4, tokens)]);
  const makeGenBlob = ({ stepIdx, used, max, cats }) => {
    const bd = Buffer.concat(cats.map((c) => fBytes(1, makeCat(c.label, c.tokens))));
    const ctx = Buffer.concat([fVarint(1, used), fBytes(3, bd), fVarint(4, max)]);
    const start = fBytes(10, ctx);
    const usage = Buffer.concat([fVarint(2, 2000), fVarint(3, 800), fVarint(5, Math.max(0, used - 2000))]);
    const chat = Buffer.concat([fBytes(4, usage), fBytes(9, start), fBytes(21, 'Gemini 4 Neon (XHigh)')]);
    return Buffer.concat([fBytes(1, chat), fVarint(2, stepIdx)]);
  };
  const makeStepMeta = (tsSec, respTok) => {
    const ts = fVarint(1, tsSec);
    const usage = respTok > 0 ? Buffer.concat([fVarint(3, respTok + 200), fVarint(9, 200), fVarint(10, respTok)]) : null;
    return Buffer.concat([fBytes(1, ts), fBytes(8, ts), ...(usage ? [fBytes(9, usage)] : [])]);
  };

  const tmpRoot = mkdtempSync(join(tmpdir(), 'agy-prism-compact-live-'));
  try {
    const convDir = join(tmpRoot, 'conversations');
    mkdirSync(convDir, { recursive: true });
    const convId = 'conv-compact-realtime-test';
    const dbPath = join(convDir, `${convId}.db`);
    const db = new DatabaseSync(dbPath);
    db.exec(`
      CREATE TABLE gen_metadata (idx INTEGER PRIMARY KEY, data BLOB);
      CREATE TABLE steps (idx INTEGER PRIMARY KEY, step_type INTEGER, status INTEGER, metadata BLOB, step_payload BLOB);
    `);

    const nowSec = Math.floor(Date.now() / 1000);
    // 1) 压缩前最后一轮：469,536 / 512,000（静态基础 45,894 + 对话历史 423,642）
    db.prepare('INSERT INTO gen_metadata (idx, data) VALUES (?, ?)').run(
      0,
      makeGenBlob({
        stepIdx: 202,
        used: 469536,
        max: 512000,
        cats: [
          { label: 'System Prompt', tokens: 3824 },
          { label: 'Skills', tokens: 15171 },
          { label: 'Tools', tokens: 26899 },
          { label: 'Chat Messages', tokens: 423642 }
        ]
      })
    );
    db.prepare('INSERT INTO steps (idx, step_type, status, metadata, step_payload) VALUES (?, ?, ?, ?, ?)').run(
      202,
      15,
      3,
      makeStepMeta(nowSec - 30, 0),
      null
    );
    // 2) 插入进行中的压缩步骤（step_type=23, status=2）
    db.prepare('INSERT INTO steps (idx, step_type, status, metadata, step_payload) VALUES (?, ?, ?, ?, ?)').run(
      204,
      23,
      2,
      makeStepMeta(nowSec - 5, 0),
      null
    );

    const svc = new SqliteAnalyticsService(tmpRoot);
    const during = svc.getActiveSessionMetrics(convId, { strict: true });
    assert.ok(during, '应读取到进行中会话');
    assert.equal(during.compactingInProgress, true, '压缩进行中应标记 compactingInProgress');
    assert.equal(during.contextUsedTokens, 469536, '压缩尚未完成前不应提前下调上下文');
    assert.equal(during.contextEstimatedAfterCompaction, false);

    // 3) 压缩完成（status=3，responseTokens=4205），此时尚未发起下一轮对话（无新 gen_metadata）
    db.prepare('UPDATE steps SET status = 3, metadata = ? WHERE idx = 204').run(makeStepMeta(nowSec, 4205));
    const afterCompact = svc.getActiveSessionMetrics(convId, { strict: true });
    assert.ok(afterCompact);
    assert.equal(afterCompact.compactingInProgress, false, '压缩完成后 compactingInProgress 应归位');
    assert.equal(afterCompact.compactionCount, 1);
    assert.equal(afterCompact.contextEstimatedAfterCompaction, true, '应进入压缩后实时估算态');
    assert.equal(afterCompact.contextUsedTokens, 45894 + 4205, '应立即下调为静态基础 + 压缩摘要精确 token 数');
    assert.equal(afterCompact.contextUsagePercent, 9.8);
    assert.equal(afterCompact.lastCompactionFreedTokens, 469536 - (45894 + 4205));
    const chatCat = afterCompact.categories.find((c) => c.label === 'Chat Messages');
    assert.equal(chatCat?.tokens, 4205, 'Chat Messages 分类应同步缩减为压缩摘要大小');
    assert.equal(afterCompact.allTurns?.length, 1, '不应往真实请求明细 allTurns 注入假请求');

    // 验证上下文弹框渲染：自动隐藏 80% 压缩按钮、显示实时估算标签与绿色压缩释放拐点
    const popHtml = renderPopoverBodyHtml({
      kind: 'context',
      isDark: true,
      themeMode: 'obsidian',
      session: afterCompact,
      quotaGroups: [],
      quotaState: 'ok',
      modelLabel: 'Gemini 4 Neon',
      vizStyle: 'prism',
      subTrack: 'comp',
      trendMode: 'total',
      speedChart: 'line',
      heatmapMetric: 'tokens',
      usageFilter: 'all',
      usageView: 'requests',
      compactNotice: ''
    });
    assert.match(popHtml, /实时估算/, '上下文弹框应展示压缩后实时估算徽标');
    assert.match(popHtml, /已释放 ~419\.4K/, '上下文弹框应提示本次压缩释放量');
    assert.match(popHtml, /data-pt-drop="1"/, '趋势图应即时画出绿色压缩释放拐点');
    assert.doesNotMatch(popHtml, /data-act="compact"/, '压缩降到 9.8% 后应自动收起 80% 压缩按钮');

    // 4) 用户发起下一轮对话，写入新 gen_metadata（stepIdx=206 > 204）后无缝切换回服务端精确值
    db.prepare('INSERT INTO gen_metadata (idx, data) VALUES (?, ?)').run(
      1,
      makeGenBlob({
        stepIdx: 206,
        used: 53120,
        max: 512000,
        cats: [
          { label: 'System Prompt', tokens: 3824 },
          { label: 'Skills', tokens: 15171 },
          { label: 'Tools', tokens: 26899 },
          { label: 'Chat Messages', tokens: 7226 }
        ]
      })
    );
    const afterNextTurn = svc.getActiveSessionMetrics(convId, { strict: true });
    assert.ok(afterNextTurn);
    assert.equal(afterNextTurn.contextEstimatedAfterCompaction, false, '下一轮对话后应自动退出估算态');
    assert.equal(afterNextTurn.contextUsedTokens, 53120, '应无缝切换回服务端精确上报值');
    db.close();
  } finally {
    rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('宠物动效、互动与对话进度联动演出：步骤里程碑、工具分类、高速流式、缓存暴击与无障碍控制门禁', async () => {
  const {
    classifyMascotToolKind,
    deriveProgressMilestone,
    renderMascotUiIcon
  } = await importTs('src/cdp-layer/prism-mascot.ts');

  // 1. 工具类型自动识别
  assert.equal(classifyMascotToolKind('edit_file', '修改样式'), 'code');
  assert.equal(classifyMascotToolKind('batch_search', '检索源码'), 'search');
  assert.equal(classifyMascotToolKind('run_command', '执行构建测试'), 'command');
  assert.equal(classifyMascotToolKind('invoke_subagent', '等子代理回报'), 'subagent');
  assert.equal(classifyMascotToolKind('', ''), 'generic');

  // 2. 对话进度里程碑状态机校验
  const s0 = { phase: 'thinking', completedSteps: 0, totalSteps: 5, percent: 0, toolCallCount: 0, streamingTps: 40, contextUsagePercent: 30, cacheHitRate: 50, generationCount: 1 };
  const s1 = { ...s0, phase: 'running_tool', completedSteps: 1, percent: 20, toolName: 'edit_file' };
  const m1 = deriveProgressMilestone(s0, s1);
  assert.equal(m1.event, 'step_advance');
  assert.equal(m1.toolKind, 'code');
  assert.equal(m1.ratio, 0.2);

  const sHalf = { ...s1, completedSteps: 3, percent: 60 };
  assert.equal(deriveProgressMilestone(s1, sHalf).event, 'halfway', '跨越 50% 应触发过半里程碑');

  const sSprint = { ...sHalf, completedSteps: 4, percent: 80 };
  assert.equal(deriveProgressMilestone(sHalf, sSprint).event, 'sprint', '进入 >=80% 应触发冲刺收尾态');

  const sTurbo = { ...sSprint, streamingTps: 118.8 };
  const mTurbo = deriveProgressMilestone(sSprint, sTurbo);
  assert.equal(mTurbo.event, 'turbo_stream', '流式输出 >=75 tok/s 应触发光速冲浪特效');
  assert.match(mTurbo.label, /119 tok\/s/);

  const sCache = { ...sTurbo, generationCount: 2, cacheHitRate: 95.1 };
  assert.equal(deriveProgressMilestone(sTurbo, sCache).event, 'cache_boost', '新一轮缓存命中 >=85% 应触发翡翠缓存暴击');

  const sHigh = { ...sCache, contextUsagePercent: 84 };
  assert.equal(deriveProgressMilestone(sCache, sHigh).event, 'context_high', '上下文首次 >=80% 应触发高水位预警');

  const sFresh = { ...sHigh, contextUsagePercent: 22 };
  assert.equal(deriveProgressMilestone(sHigh, sFresh).event, 'context_fresh', '压缩后上下文骤降应触发净化泡泡演出');

  const sDone = { ...sSprint, phase: 'completed', completedSteps: 5, percent: 100 };
  assert.equal(deriveProgressMilestone(sSprint, sDone).event, 'grand_celebrate', '完成任务应触发大庆祝烟花盛典');

  const sErr = { ...sSprint, phase: 'error' };
  assert.equal(deriveProgressMilestone(sSprint, sErr).event, 'error_comfort', '异常阶段应触发受惊抖动与伙伴安抚');

  // 3. 新增才艺/暂停恢复 SVG 图标与无障碍/打字/进度链路回归门禁
  for (const icon of ['talent', 'pause', 'resume']) {
    const svg = renderMascotUiIcon(icon, 'motion');
    assert.match(svg, /^<svg\b[^>]*viewBox="0 0 20 20"/);
    assert.match(svg, /linearGradient/);
  }
  const mascotSrc = readFileSync(join(ROOT, 'src/cdp-layer/prism-mascot.ts'), 'utf8');
  assert.match(mascotSrc, /prefers-reduced-motion:\s*reduce/, '宠物动效应尊重系统 prefers-reduced-motion 偏好');
  assert.ok(!mascotSrc.includes('drawProgressTrack('), '不应在宠物脚底绘制突兀的蓝色进度线');
  assert.match(mascotSrc, /emitFirework\(/, '应包含棱镜小烟花礼花演出');
  assert.match(mascotSrc, /notifyUserTyping\(/, '应支持输入框打字节律与发送消息共鸣');
  assert.match(mascotSrc, /petStrokeDist/, '应支持鼠标顺毛抚摸撒娇互动');
  assert.match(mascotSrc, /data-a="pause"/, '右键菜单应提供动效暂停/恢复控制');

  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');
  assert.match(clientSrc, /mascotStage\?\.syncConversationProgress\(/, '宿主页遥测应同步驱动宠物对话进度演出');
  assert.match(clientSrc, /mascotStage\?\.notifyUserTyping\('type'\)/, '宿主页编辑器输入应触发宠物打字共鸣');
});

test('长按防误判时长、模型选择弹框 100% 实底不透明与 Codex 思考等级持续特效门禁', async () => {
  const { buildFullHostThemeCss, resolveOpaquePopupBg } = await importTs('src/cdp-layer/prism-fx.ts');
  const { PRISM_THEME_IDS } = await importTs('src/shared/themes.ts');

  // 1. 全部 21 套主题的实底弹框色均应为 100% 不透明 Hex，且宿主 --glass 禁止半透明 rgba
  for (const id of PRISM_THEME_IDS) {
    const bgDark = resolveOpaquePopupBg(id, true);
    const bgLight = resolveOpaquePopupBg(id, false);
    assert.match(bgDark, /^#[0-9a-f]{6}$/i, `${id} (dark) 实底弹框背景应为不透明 6 位 Hex，当前 ${bgDark}`);
    assert.match(bgLight, /^#[0-9a-f]{6}$/i, `${id} (light) 实底弹框背景应为不透明 6 位 Hex，当前 ${bgLight}`);
    if (id !== 'host') {
      const css = buildFullHostThemeCss(id, 'prism', true);
      const glassMatch = css.match(/--glass:\s*([^;]+);/);
      assert.ok(glassMatch, `${id} 全客户端换肤应声明 --glass`);
      assert.ok(!glassMatch[1].includes('rgba'), `${id} 的 --glass 必须完全不透明，不可含 rgba：${glassMatch[1]}`);
    }
  }

  // 2. 长按防误判策略时长门禁与单击零干扰检查
  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');
  const visualDelay = Number(clientSrc.match(/const MODEL_HOLD_VISUAL_DELAY_MS = (\d+);/)?.[1] || 0);
  const suppressMs = Number(clientSrc.match(/const MODEL_HOLD_SUPPRESS_CLICK_MS = (\d+);/)?.[1] || 0);
  const triggerMs = Number(clientSrc.match(/const MODEL_HOLD_TRIGGER_MS = (\d+);/)?.[1] || 0);
  assert.ok(visualDelay >= 300, `单击宽限保护期应 >= 300ms 防止误判，当前 ${visualDelay}`);
  assert.ok(suppressMs >= 480 && suppressMs > visualDelay, `中断长按拦截 click 阈值应 >= 480ms 且大于视觉延迟，当前 ${suppressMs}`);
  assert.equal(triggerMs, 1024, `总长按检测时长应较原 1280ms 精确减少 20% 为 1024ms，当前 ${triggerMs}`);
  assert.match(clientSrc, /if\s*\(!CFG\.flags\.effortSlider\)\s*return;/, '关闭长按实验台开关时不得拦截模型按钮事件');
  assert.match(clientSrc, /aria-expanded'\) === 'true'/, '原生下拉框展开态点击应直接放行收起');
  assert.match(clientSrc, /\[data-base-ui-portal\]\s*\[role="listbox"\]/, '应强制原生模型选择弹框实底不透明');
  assert.match(clientSrc, /const panelBg = resolveOpaquePopupBg\(themeMode, isDark\);/, 'Model Lab 弹框背景必须使用 100% 不透明实底');
  assert.ok(!clientSrc.includes('rgba(17, 19, 26, 0.98)'), 'Model Lab 暗色弹框不应再带半透明 alpha');
  assert.ok(!clientSrc.includes('rgba(255, 255, 255, 0.985)'), 'Model Lab 浅色弹框不应再带半透明 alpha');

  // 3. Codex 风格思考等级滑块 + 持续流光星云特效（双端样式与无障碍门禁）
  const mlabSrc = readFileSync(join(ROOT, 'src/app-ui/model-lab.ts'), 'utf8');
  const stylesCss = readFileSync(join(ROOT, 'src/app-ui/styles.css'), 'utf8');
  const distClient = readFileSync(join(ROOT, 'dist/cdp-client.js'), 'utf8');
  const distApp = readFileSync(join(ROOT, 'dist/app.html'), 'utf8');

  assert.match(mlabSrc, /type="range"[\s\S]*class="mlab-effort-range"/, '思考等级滑块应采用原生 <input type="range">');
  assert.match(mlabSrc, /CODEX_STAR_SPECS/, '应包含 Codex Ultra 风格星尘粒子定义');
  assert.ok(!mlabSrc.includes('mlab-effort-fx-btn'), '已按要求移除思考条暂停按钮保持界面简洁');
  assert.ok(!mlabSrc.includes('mlab-effort-reset-btn'), '已按要求移除思考条刷新按钮保持界面简洁');
  assert.match(clientSrc, /::-webkit-slider-thumb/, 'Shadow DOM 应独立声明 WebKit 滑块伪元素');
  assert.match(clientSrc, /::-moz-range-thumb/, 'Shadow DOM 应独立声明 Firefox 滑块伪元素');
  assert.match(clientSrc, /@keyframes codexStarDrift/, 'Shadow DOM 应包含星河粒子漂流加速动画');
  assert.match(clientSrc, /@keyframes codexStreamFlow/, 'Shadow DOM 应包含能量流纹持续加速动画');
  assert.match(clientSrc, /@keyframes codexAuroraDrift/, 'Shadow DOM 应包含星云极光持续流动动画');
  assert.match(clientSrc, /@media \(prefers-reduced-motion: no-preference\)[\s\S]*codexStarDrift/, '持续特效必须遵守 prefers-reduced-motion: no-preference');
  assert.match(stylesCss, /@keyframes codexStarDrift/, '全屏 Model Lab 样式应同步包含星河粒子漂流加速动画');
  assert.match(stylesCss, /@media \(prefers-reduced-motion: no-preference\)[\s\S]*codexStarDrift/, '全屏 Model Lab 持续特效必须遵守 prefers-reduced-motion: no-preference');
  assert.match(clientSrc, /\[data-base-ui-portal\]\s*\[data-side\]:not\(\[role="menu"\]\):not\(\[role="listbox"\]\):not\(\[role="dialog"\]\)\s*>\s*\[data-open\]:not\(\[role="tooltip"\]\)/, '应覆盖 Base UI Popover/Menu 真实 [data-side] > [data-open] 弹框容器且绝不误伤 [role="menu"] 内部项');
  assert.match(clientSrc, /:not\(\[role="menuitemcheckbox"\]\):not\(\[role="menuitemradio"\]\):not\(\[role="option"\]\):not\(\[role="separator"\]\):not\(\[role="group"\]\)/, '实底与 opacity 规则不得覆写菜单内部复选/单选/选项/分隔线及禁用项样式');
  assert.match(clientSrc, /\[role="menu"\]\s*\[role="menuitemradio"\]\[aria-checked="true"\]:not\(\[aria-disabled="true"\]\):not\(\[data-disabled\]\)/, '应为原生分组/排序单选菜单项提供柔和当前选中态');
  assert.match(clientSrc, /if \(expectedDocGen && expectedDocGen !== CFG\.docGen\) return;/, '热重载清理应校验 docGen 防止旧连接误杀新版注入脚本');
  const sidecarSrc = readFileSync(join(ROOT, 'src/cdp-layer/sidecar.ts'), 'utf8');
  assert.match(sidecarSrc, /__agyPrismLayer2Cleanup\(\$\{JSON\.stringify\(docGen\)\}\)/, 'sidecar 卸载旧连接时应携带 docGen 防竞态');
  assert.match(clientSrc, /__agyPrismLayer2Cleanup/, '应注册清理函数');
  assert.match(clientSrc, /--track-h:\s*14px;[\s\S]*--thumb-size:\s*18px;/, 'Model Lab 浮层思考等级条应上下加宽便于点击');
  assert.match(clientSrc, /--mlab-pair-w:\s*229px;[\s\S]*grid-template-columns:\s*repeat\(6,\s*minmax\(0,\s*1fr\)\)/, '浮层元素框组与思考等级条应共享同一宽度上下对齐');
  assert.match(stylesCss, /--track-h:\s*16px;[\s\S]*--thumb-size:\s*20px;/, '全屏 Model Lab 思考等级条应上下加宽便于点击');
  assert.match(stylesCss, /--mlab-pair-w:\s*264px;[\s\S]*grid-template-columns:\s*repeat\(6,\s*minmax\(0,\s*1fr\)\)/, '全屏元素框组与思考等级条应共享同一宽度上下对齐');
  assert.match(clientSrc, /\[data-heat="low"\]\s*\{\s*--star-speed:\s*2\.6;[\s\S]*\[data-heat="xhigh"\][\s\S]*--star-speed:\s*0\.92;/, '思考等级提升应以舒缓阶梯加快星尘粒子流动倍速');
  assert.match(clientSrc, /\.mlab-codex-dot\s*\{[\s\S]*width:\s*5\.5px;[\s\S]*height:\s*5\.5px;/, 'Model Lab 思考条四档节点应为明显可点击圆点');
  assert.match(clientSrc, /new ModelMenuEffortIntegrator\(/, '应把 Codex 思考等级拖动条集成到原生模型选择弹框内容中');
  const barSrc = readFileSync(join(ROOT, 'src/cdp-layer/codex-effort-bar.ts'), 'utf8');
  assert.match(barSrc, /flex-direction:\s*column;/, '原生模型选择框内嵌思考等级条应采用上下结构布局');
  assert.match(barSrc, /class="cm-head"/, '上下结构应在上方承载小字思考标题与当前级别');
  assert.match(barSrc, /min-height:\s*58px;/, '原生模型选择框内嵌思考等级条总高应舒展至 58px 以上');
  assert.match(barSrc, /--track-h:\s*24px;/, '下方切换条轨道应具备更高的 24px 饱满触控高度');
  assert.match(barSrc, /\.cm-dot\s*\{[\s\S]*width:\s*6\.5px;[\s\S]*height:\s*6\.5px;/, '原生菜单思考条四档节点应为明显可点击圆点');
  assert.ok(!barSrc.includes('cm-fx-btn') && !barSrc.includes('cm-reset-btn'), '原生模型选择框内嵌思考条应已移除暂停与刷新按钮');
  assert.match(barSrc, /keepMenuOpen:\s*true/, '原生模型选择框切思考等级应开启 keepMenuOpen 避免自动关闭');
  assert.match(barSrc, /setPointerCapture/, '原生菜单滑块拖拽应锁定指针防止越界松手误关闭弹框');
  assert.match(barSrc, /captureOpenMenuControllers/, '切档前应捕获 React 受控开关回调以零闪烁保活');
  assert.match(clientSrc, /if \(options\.keepMenuOpen\)[\s\S]*ctx\.outerUnwrappedSetSelected/, 'keepMenuOpen 模式应优先调用最外层无关闭副作用的 setter');
  assert.match(clientSrc, /extractOpenMenuControllers/, '应支持从展开态菜单 Fiber 提取受控开关回调（含 Base UI store 与 useState）');
  assert.match(clientSrc, /captureTriggerOpenState/, '应快照展开态触发器属性避免误判导致重复开关闪烁');
  assert.match(clientSrc, /bypassModelHoldUntil/, '程序化保活重开菜单时应绕过长按拦截器');
  assert.match(barSrc, /forceKeepOpenViaFiber\(\);/, '切档后应在同一次 React 批处理内同步保活避免关闭刷新');
  assert.match(barSrc, /@keyframes cmStreamFlow/, '原生模型菜单内嵌滑块应包含能量流纹与分级提速');
  assert.ok(distClient.includes('data-agy-prism-model-menu-effort'), '构建产物应包含原生模型菜单内嵌思考等级条');
  assert.ok(distClient.includes('mlab-codex-stream'), '构建产物 dist/cdp-client.js 应包含能量流纹加速特效');
  assert.ok(distApp.includes('mlab-codex-stream'), '构建产物 dist/app.html 应包含能量流纹加速特效');

  // 4. 原生模型选择弹框内嵌思考等级族映射单元测试
  const {
    resolveCurrentModelEffortGroup,
    detectHeatLevelFromLabel,
    normalizeModelFamilyKey
  } = await importTs('src/cdp-layer/codex-effort-bar.ts');
  assert.equal(detectHeatLevelFromLabel('Gemini 4 Neon 极高'), 'xhigh');
  assert.equal(detectHeatLevelFromLabel('Gemini 4 Carbon 中'), 'medium');
  assert.equal(normalizeModelFamilyKey('Gemini 4 Neon (Extra High)'), 'Gemini 4 Neon');
  const neonGroup = resolveCurrentModelEffortGroup(
    [
      { label: 'Gemini 4 Neon (Low)', modelId: 'neon-low' },
      { label: 'Gemini 4 Neon (Medium)', modelId: 'neon-med' },
      { label: 'Gemini 4 Neon (High)', modelId: 'neon-high' },
      { label: 'Gemini 4 Neon (Extra High)', modelId: 'neon-xhigh' },
      { label: 'GPT-OSS 120B (Medium)', modelId: 'gpt-oss' }
    ],
    'Gemini 4 Neon (Extra High)'
  );
  assert.equal(neonGroup?.familyLabel, 'Gemini 4 Neon');
  assert.equal(neonGroup?.currentHeat, 'xhigh');
  assert.deepEqual(neonGroup?.supportedHeats, ['low', 'medium', 'high', 'xhigh']);
  assert.equal(neonGroup?.variantByHeat.high?.modelId, 'neon-high');

  const ossGroup = resolveCurrentModelEffortGroup(
    [
      { label: 'Gemini 4 Neon (High)', modelId: 'neon-high' },
      { label: 'GPT-OSS 120B (Medium)', modelId: 'gpt-oss' }
    ],
    'GPT-OSS 120B (Medium)'
  );
  assert.equal(ossGroup?.familyLabel, 'GPT-OSS 120B');
  assert.deepEqual(ossGroup?.supportedHeats, ['medium']);
});

test('宠物默认模型选择、切换持久化与 agy CLI 结构化输出解析门禁', async () => {
  const { loadSettings, saveSettings } = await importTs('src/shared/settings.ts');
  const {
    selectCheapestFastCliModel,
    resolveMascotCliModel,
    parseJsonReply
  } = await importTs('src/core/mascot-assistant.ts');

  // 1. settings 默认值与持久化校验
  const tmpDir = mkdtempSync(join(tmpdir(), 'agy-prism-mascot-model-'));
  try {
    const def = loadSettings(tmpDir);
    assert.equal(def.layer2Cdp.mascotModel, 'auto');
    assert.equal(def.layer2Cdp.mascotEffort, 'low');

    const saved = saveSettings(tmpDir, {
      layer2Cdp: {
        mascotModel: 'gemini-4-hydrogen',
        mascotEffort: 'medium'
      }
    });
    assert.equal(saved.layer2Cdp.mascotModel, 'gemini-4-hydrogen');
    assert.equal(saved.layer2Cdp.mascotEffort, 'medium');

    const reloaded = loadSettings(tmpDir);
    assert.equal(reloaded.layer2Cdp.mascotModel, 'gemini-4-hydrogen');
    assert.equal(reloaded.layer2Cdp.mascotEffort, 'medium');

    // 非法模型 ID 自动回落 auto
    const sanitized = saveSettings(tmpDir, {
      layer2Cdp: {
        mascotModel: 'bad model with spaces!!',
        mascotEffort: 'invalid'
      }
    });
    assert.equal(sanitized.layer2Cdp.mascotModel, 'auto');
    assert.equal(sanitized.layer2Cdp.mascotEffort, 'low');
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }

  // 2. 自动选型与指定模型解析（对齐当前 agy CLI 合法带 effort 后缀模型 ID）
  assert.equal(selectCheapestFastCliModel(null), 'gemini-4-hydrogen-low');
  assert.equal(
    selectCheapestFastCliModel({
      models: [
        { modelId: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', state: 'exhausted' },
        { modelId: 'gemini-4-argon', label: 'Gemini 4 Argon', state: 'available' }
      ]
    }),
    'gemini-4-argon-low'
  );
  assert.equal(
    resolveMascotCliModel('auto', 'low', {
      models: [{ modelId: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', state: 'available' }]
    }).cliModel,
    'gemini-4-hydrogen-low'
  );
  assert.deepEqual(
    resolveMascotCliModel('gemini-4-hydrogen', 'high', null),
    {
      cliModel: 'gemini-4-hydrogen-high',
      effectiveEffort: 'high',
      displayLabel: 'Gemini 4 Hydrogen (High)'
    }
  );
  // gpt-oss-120b 仅支持 medium，选择 low 时自动对齐 medium
  assert.deepEqual(
    resolveMascotCliModel('gpt-oss-120b', 'low', null),
    {
      cliModel: 'gpt-oss-120b-medium',
      effectiveEffort: 'medium',
      displayLabel: 'GPT-OSS 120B (Medium)'
    }
  );

  // 3. parseJsonReply 优先读取 structured_output、解包双层 JSON、兼容多行 response 并拦截 ERROR
  assert.deepEqual(
    parseJsonReply(JSON.stringify({
      status: 'SUCCESS',
      response: '{"reply":"旧轮"}\n{"reply":"新轮"}\n',
      structured_output: { reply: '星云小猫来啦！', partnerReply: '阿柴报到！' }
    })),
    { reply: '星云小猫来啦！', partnerReply: '阿柴报到！' }
  );
  assert.deepEqual(
    parseJsonReply(JSON.stringify({
      status: 'SUCCESS',
      structured_output: { reply: '{"reply":"解包后的干净文本","partnerReply":"一起加油"}' }
    })),
    { reply: '解包后的干净文本', partnerReply: '一起加油' }
  );
  assert.deepEqual(
    parseJsonReply(JSON.stringify({
      status: 'SUCCESS',
      response: '{"reply":"第一轮"}\n{"reply":"最终轮回复"}\n'
    })),
    { reply: '最终轮回复', partnerReply: undefined }
  );
  assert.equal(
    parseJsonReply(JSON.stringify({
      status: 'ERROR',
      error: 'invalid model selection'
    })),
    null
  );

  // 4. UI 与桥接源码门禁（模型切换集中在设置页，宠物弹窗只简洁展示当前模型）
  const settingsViewSrc = readFileSync(join(ROOT, 'src/app-ui/settings-view.ts'), 'utf8');
  const appSrc = readFileSync(join(ROOT, 'src/app-ui/app.ts'), 'utf8');
  const mascotSrc = readFileSync(join(ROOT, 'src/cdp-layer/prism-mascot.ts'), 'utf8');
  assert.ok(settingsViewSrc.includes('id="mascot-model-select"'), '设置页应包含宠物默认模型下拉选择器');
  assert.ok(settingsViewSrc.includes('mascot-effort-btn'), '设置页应包含宠物思考等级切换按钮');
  assert.ok(appSrc.includes('mascotModel'), '设置页脚本应持久化 mascotModel');
  assert.ok(!mascotSrc.includes('class="model-bar"'), '宠物快聊弹框不应内嵌突兀的模型下拉切换条');
  assert.ok(mascotSrc.includes('当前模型：'), '宠物快聊弹框顶部应简洁展示当前模型');
});

test('工作台顶栏固定几何去重与 Composer 外框 Aurora 任务光效契约门禁', async () => {
  const { renderWorkbenchHeader } = await importTs('src/app-ui/settings-controls.ts');
  const {
    AURORA_BASE_LAP_SEC_FULL,
    AURORA_BASE_LAP_SEC_SUBTLE,
    COMPOSER_AURORA_HOST_ID,
    computeAuroraSpeedRate,
    evalAuroraWaveCrest,
    evalAuroraSecondaryWave
  } = await importTs('src/cdp-layer/prism-fx.ts');

  // 1. 顶栏契约：不含重复品牌 Logo/标题，与左侧导览 12px 左对齐，不随设置页签切换布局类
  const esc = (s) => String(s);
  const tabs = [
    { id: 'overview', label: '全局总览' },
    { id: 'quota', label: '默认模型' },
    { id: 'settings', label: '偏好设置' }
  ];
  const overviewHeader = renderWorkbenchHeader({
    tabs,
    activeTab: 'overview',
    syncedAt: '02:02',
    themeLabelText: '跟随系统',
    refreshLabelText: '刷新数据',
    loadingOverview: false,
    esc
  });
  const settingsHeader = renderWorkbenchHeader({
    tabs,
    activeTab: 'settings',
    syncedAt: '02:02',
    themeLabelText: '跟随系统',
    refreshLabelText: '刷新数据',
    loadingOverview: false,
    esc
  });
  assert.ok(!overviewHeader.includes('ps-header-brand'), '顶栏不应重复渲染插件品牌区');
  assert.ok(!overviewHeader.includes('Agy Prism Suite'), '顶栏不应重复渲染插件名称');
  assert.ok(!settingsHeader.includes('is-sidebar-aligned'), '切到设置页不应改变顶栏容器布局类');

  const css = readFileSync(join(ROOT, 'src/app-ui/styles.css'), 'utf8');
  assert.match(css, /scrollbar-gutter:\s*stable/, '页面应稳定滚动条槽宽防止切页水平抖动');
  assert.match(css, /\.ps-header\s*\{[^}]*padding:\s*0\s+12px/, '顶栏左侧内边距应与侧栏 12px 严格左对齐');
  assert.ok(!css.includes('.ps-header.is-sidebar-aligned'), '样式中不应残留仅设置页生效的顶栏宽度差异规则');

  // 2. Composer 外框波峰 Aurora 契约：整圈连续均匀光谱 + 跟随轮转的柔和波峰（64px 留白无截断）+ TPS 线性倍速 + 平滑渐隐
  assert.equal(COMPOSER_AURORA_HOST_ID, 'agy-prism-l2-composer-aurora');
  assert.equal(AURORA_BASE_LAP_SEC_FULL, 14, '全效模式标准基准单圈周期应为 14s（100 tps = 1x）');
  assert.equal(AURORA_BASE_LAP_SEC_SUBTLE, 21, '柔和模式标准基准单圈周期应为 21s（100 tps = 1x）');
  assert.equal(computeAuroraSpeedRate(null), 1, '无 TPS 采样时应使用 100 tps 默认 1x 基准速度');
  assert.equal(computeAuroraSpeedRate(100), 1, '100 tps 应为 1x 基准速度');
  assert.equal(computeAuroraSpeedRate(50), 0.5, '50 tps 应为一半速度');
  assert.equal(computeAuroraSpeedRate(200), 2, '200 tps 应为两倍速度');
  assert.ok(computeAuroraSpeedRate(30) < computeAuroraSpeedRate(100) && computeAuroraSpeedRate(100) < computeAuroraSpeedRate(180), 'TPS 越低转速应越慢，TPS 越高转速应越快');

  // 验证主/次传播行波包络存在明显波峰波谷、整圈 0/1 首尾无缝闭合且随相位顺向移动
  const samples0 = Array.from({ length: 40 }, (_, i) => evalAuroraWaveCrest(i / 40, 0));
  const samplesShifted = Array.from({ length: 40 }, (_, i) => evalAuroraWaveCrest(i / 40, 0.25));
  const secondary0 = Array.from({ length: 40 }, (_, i) => evalAuroraSecondaryWave(i / 40, 0));
  const secondaryShifted = Array.from({ length: 40 }, (_, i) => evalAuroraSecondaryWave(i / 40, 0.25));
  assert.ok(Math.max(...samples0) - Math.min(...samples0) > 0.55, '主传播波浪包络应形成清晰的波峰与波谷落差');
  assert.ok(Math.max(...secondary0) - Math.min(...secondary0) > 0.5, '叠层二次波浪包络应形成清晰起伏');
  assert.notDeepEqual(samples0, samplesShifted, '主波峰分布应跟随轮转相位顺向传播');
  assert.notDeepEqual(secondary0, secondaryShifted, '叠层二次波峰分布应随相位顺向传播');
  assert.ok(Math.abs(evalAuroraWaveCrest(0, 0.37) - evalAuroraWaveCrest(1, 0.37)) < 1e-9, '主传播波在 u=0 与 u=1 处应无缝衔接');
  assert.ok(Math.abs(evalAuroraSecondaryWave(0, 0.37) - evalAuroraSecondaryWave(1, 0.37)) < 1e-9, '二次传播波在 u=0 与 u=1 处应无缝衔接');

  const fxSrc = readFileSync(join(ROOT, 'src/cdp-layer/prism-fx.ts'), 'utf8');
  assert.ok(!fxSrc.includes('this.height - 2.5'), '不应保留旧版窗口底部 2.5px 光条绘制逻辑');
  assert.match(fxSrc, /AURORA_CANVAS_BLEED\s*=\s*64/, '极光画布四周应留足 64px 羽化空间以彻底消除硬截断');
  assert.match(fxSrc, /createConicGradient/, '极光主光条应使用单次连续圆锥渐变填充，彻底消除分段线段竖纹');
  assert.match(fxSrc, /appendClosedSmoothWaveSubpath/, '外轮廓传播波浪应使用平滑闭合样条绘制而非生硬矩形');
  assert.match(fxSrc, /rgbToOklab/, '极光光谱周期采样应使用 OKLab 感知均匀插值避免互补色过渡发灰');
  assert.ok(!fxSrc.includes('midSamples'), '不应使用分段短线段描边渲染主光条');
  assert.match(fxSrc, /destination-out/, '应通过 destination-out 精准镂空输入框内部');
  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');
  assert.ok(clientSrc.includes('COMPOSER_AURORA_HOST_ID'), '卸载清理列表应登记 Composer Aurora 宿主节点');
  assert.ok(clientSrc.includes('setStreamingTps('), '应将当前对话平均 TPS 同步至极光速度控制');
});

test('宠物快聊零Token常驻预热、真流式直推与对话框实时同步渲染门禁', async () => {
  const {
    parseMascotStreamText,
    warmupMascotSession,
    disposeMascotWarmSession
  } = await importTs('src/core/mascot-assistant.ts');
  const { PrismMascotStage } = await importTs('src/cdp-layer/prism-mascot.ts');

  assert.equal(typeof warmupMascotSession, 'function', '应导出零 Token 后台预热入口 warmupMascotSession');
  assert.equal(typeof disposeMascotWarmSession, 'function', '应导出常驻进程清理入口 disposeMascotWarmSession');

  // 1. 静态链条门禁：后端常驻双向 stream-json + Hook 短路 + Sidecar 零节流直推 + 前端同步流式渲染
  const assistantSrc = readFileSync(join(ROOT, 'src/core/mascot-assistant.ts'), 'utf8');
  const sidecarSrc = readFileSync(join(ROOT, 'src/cdp-layer/sidecar.ts'), 'utf8');
  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');
  const mascotSrc = readFileSync(join(ROOT, 'src/cdp-layer/prism-mascot.ts'), 'utf8');
  const sessionStartHookSrc = readFileSync(join(ROOT, 'src/hooks/session-start.ts'), 'utf8');
  const autoTitleHookSrc = readFileSync(join(ROOT, 'src/hooks/auto-title.ts'), 'utf8');
  const compactHookSrc = readFileSync(join(ROOT, 'src/hooks/compact-rehydrate.ts'), 'utf8');

  assert.match(assistantSrc, /'--input-format',\s*'stream-json'/, '常驻流式 Worker 必须启用官方 --input-format stream-json');
  assert.match(assistantSrc, /'--output-format',\s*'stream-json'/, '宠物快聊后端必须启用 agy stream-json 真流式模式');
  assert.ok(!assistantSrc.includes("'--json-schema'"), '启用 stream-json 时不应再附加会阻塞增量的 --json-schema');
  assert.match(sessionStartHookSrc, /PRISM_MASCOT_WORKER === '1'/, 'SessionStart hook 必须短路宠物内部 Worker');
  assert.match(autoTitleHookSrc, /PRISM_MASCOT_WORKER === '1'/, 'Stop 自动命名 hook 必须短路宠物内部 Worker');
  assert.match(compactHookSrc, /PRISM_MASCOT_WORKER === '1'/, 'PreInvocation hook 必须短路宠物内部 Worker');
  assert.match(sidecarSrc, /onStreamChunk:\s*\(chunk\)\s*=>/, 'Sidecar 必须挂载 onStreamChunk 零节流直推增量');
  assert.ok(!sidecarSrc.includes('streamFlushTimer'), 'Sidecar 不应对流式 chunk 人为加 55ms 节流缓冲');
  assert.match(sidecarSrc, /body\.type === 'mascot_warmup'/, 'Sidecar 必须支持 mascot_warmup 预热请求');
  assert.match(sidecarSrc, /disposeMascotWarmSession\(\)/, 'Sidecar 关闭与退出必须清理常驻流式 Worker');
  assert.match(clientSrc, /action\.type === 'mascot_stream'[\s\S]*?receiveAssistantStream/, '注入端必须把 mascot_stream 分发给 mascotStage.receiveAssistantStream');
  assert.match(clientSrc, /onWarmupAssistant:/, '打开快聊窗应触发后端零 Token 预热');
  assert.ok(!mascotSrc.includes('stepChatTypewriter'), '前端不应在模型流式输出之外再叠加人为慢速模拟打字机');

  // 2. parseMascotStreamText 各种流式中间态与终态清洗边界
  assert.deepEqual(
    parseMascotStreamText('主宠：今天缓存命中率很高！', false, false),
    { reply: '今天缓存命中率很高！' }
  );
  assert.deepEqual(
    parseMascotStreamText('当前上下文很健康，稳步推进中\n伙', true, false),
    { reply: '当前上下文很健康，稳步推进中' },
    '流式末尾出现半截“\\n伙”时必须自动隐藏，避免界面穿帮'
  );
  assert.deepEqual(
    parseMascotStreamText('当前上下文很健康，稳步推进中\n伙伴', true, false),
    { reply: '当前上下文很健康，稳步推进中' },
    '流式末尾出现未带冒号的“\\n伙伴”时必须自动隐藏'
  );
  assert.deepEqual(
    parseMascotStreamText('当前上下文很健康，稳步推进中\n**', true, false),
    { reply: '当前上下文很健康，稳步推进中' },
    '流式末尾出现半截 Markdown 加粗符号时必须自动隐藏'
  );
  assert.deepEqual(
    parseMascotStreamText('当前上下文很健康，稳步推进中\n伙伴：冲鸭！', true, false),
    { reply: '当前上下文很健康，稳步推进中', partnerReply: '冲鸭！' }
  );
  assert.deepEqual(
    parseMascotStreamText('```json\n{"reply":"半截未闭合', true, false),
    { reply: '' },
    '未闭合 JSON 流式中间态应暂缓吐出原始花括号'
  );
  assert.deepEqual(
    parseMascotStreamText('```json\n{"reply":"解包成功","partnerReply":"点赞"}\n```', true, true),
    { reply: '解包成功', partnerReply: '点赞' }
  );

  // 3. 前端 PrismMascotStage 零延迟真流式同步渲染验证（含原地局部 DOM 更新、不抢滚动条、伙伴实时流式与减弱动效）
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancelRaf = globalThis.cancelAnimationFrame;
  const activeTimers = new Set();
  let reducedMotionMatches = false;

  const makeEl = (tag) => {
    const attrs = new Map();
    const classes = new Set();
    const el = {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      textContent: '',
      dataset: {},
      style: {},
      title: '',
      type: '',
      width: 0,
      height: 0,
      scrollTop: 0,
      scrollHeight: 240,
      clientHeight: 160,
      isConnected: true,
      shadowRoot: null,
      children: [],
      parentNode: null,
      get nextSibling() {
        if (!this.parentNode) return null;
        const idx = this.parentNode.children.indexOf(this);
        return idx >= 0 && idx + 1 < this.parentNode.children.length ? this.parentNode.children[idx + 1] : null;
      },
      classList: {
        toggle(cls, force) {
          if (force === undefined) {
            if (classes.has(cls)) classes.delete(cls);
            else classes.add(cls);
          } else if (force) {
            classes.add(cls);
          } else {
            classes.delete(cls);
          }
          el.className = [...classes].join(' ');
        },
        contains(cls) {
          return classes.has(cls);
        }
      },
      appendChild(c) {
        c.parentNode = this;
        this.children.push(c);
        return c;
      },
      insertBefore(c, ref) {
        c.parentNode = this;
        const idx = this.children.indexOf(ref);
        if (idx >= 0) this.children.splice(idx, 0, c);
        else this.children.push(c);
        return c;
      },
      remove() {
        if (this.parentNode) {
          const idx = this.parentNode.children.indexOf(this);
          if (idx >= 0) this.parentNode.children.splice(idx, 1);
          this.parentNode = null;
        }
      },
      contains() {
        return false;
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
      },
      getAttribute(k) {
        return attrs.get(k) ?? null;
      },
      removeAttribute(k) {
        attrs.delete(k);
      },
      addEventListener() {},
      removeEventListener() {},
      querySelector(sel) {
        if (sel === 'canvas') return mockCanvas;
        if (sel === '.hit-layer') return hitLayer;
        if (sel === '.chat-fab') return chatBtn;
        if (sel === '.txt') return this.children.find((c) => c.className.includes('txt')) ?? null;
        if (sel === '.tw-caret') return this.children.find((c) => c.className.includes('tw-caret')) ?? null;
        if (sel === '.meta') return this.children.find((c) => c.className.includes('meta')) ?? null;
        return null;
      },
      querySelectorAll() {
        return [];
      },
      attachShadow() {
        let htmlVal = '';
        let renderCount = 0;
        let msgNodes = new Map();
        const msgsEl = makeEl('div');
        msgsEl.className = 'msgs';
        let loadingEl = null;

        const rebuildNodesFromHtml = (html) => {
          msgNodes = new Map();
          loadingEl = html.includes('class="loading"') ? makeEl('div') : null;
          const re = /<div class="msg ([^"]+)" data-msg-id="([^"]+)"><span class="tag">[^<]*<\/span><span class="txt">([\s\S]*?)<\/span>(<span class="tw-caret"[^>]*><\/span>)?(?:<div class="meta">([\s\S]*?)<\/div>)?<\/div>/g;
          let m = re.exec(html);
          while (m) {
            const msgDiv = makeEl('div');
            for (const c of m[1].split(/\s+/).filter(Boolean)) msgDiv.classList.toggle(c, true);
            msgDiv.setAttribute('data-msg-id', m[2]);
            const txtSpan = makeEl('span');
            txtSpan.className = 'txt';
            txtSpan.textContent = m[3];
            msgDiv.appendChild(txtSpan);
            if (m[4]) {
              const caret = makeEl('span');
              caret.className = 'tw-caret';
              msgDiv.appendChild(caret);
            }
            if (m[5]) {
              const meta = makeEl('div');
              meta.className = 'meta';
              meta.textContent = m[5];
              msgDiv.appendChild(meta);
            }
            msgNodes.set(m[2], msgDiv);
            m = re.exec(html);
          }
        };

        const sr = {
          get innerHTML() {
            return htmlVal;
          },
          set innerHTML(v) {
            htmlVal = String(v);
            renderCount += 1;
            rebuildNodesFromHtml(htmlVal);
          },
          get __renderCount() {
            return renderCount;
          },
          get __msgsEl() {
            return msgsEl;
          },
          get __msgNodes() {
            return msgNodes;
          },
          querySelector(sel) {
            if (sel === '.msgs') return msgsEl;
            if (sel === '.loading') return loadingEl;
            const idMatch = /^\.msg\[data-msg-id="([^"]+)"\]$/.exec(sel);
            if (idMatch) return msgNodes.get(idMatch[1]) ?? null;
            return el.querySelector(sel);
          },
          querySelectorAll() {
            return [];
          }
        };
        el.shadowRoot = sr;
        return sr;
      },
      getBoundingClientRect() {
        return { left: 100, top: 600, right: 720, bottom: 680, width: 620, height: 80 };
      }
    };
    return el;
  };

  const mockCtx = {
    setTransform() {}, clearRect() {}, save() {}, restore() {}, translate() {}, scale() {}, rotate() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {},
    fill() {}, stroke() {}, fillRect() {}, setLineDash() {}, fillText() {}, roundRect() {},
    measureText(txt) { return { width: String(txt).length * 9 }; },
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    globalAlpha: 1, fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'round', font: '', textAlign: 'left', textBaseline: 'alphabetic'
  };

  const mockCanvas = { ...makeEl('canvas'), getContext: () => mockCtx };
  const hitLayer = makeEl('div');
  const chatBtn = makeEl('button');
  const body = makeEl('body');

  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};
  globalThis.window = {
    innerWidth: 1280,
    innerHeight: 800,
    localStorage: { getItem: () => null, setItem: () => {} },
    matchMedia: () => ({
      get matches() {
        return reducedMotionMatches;
      },
      addEventListener() {},
      removeEventListener() {}
    }),
    setTimeout(fn, ms) {
      const id = setTimeout(() => {
        activeTimers.delete(id);
        fn();
      }, ms);
      activeTimers.add(id);
      return id;
    },
    clearTimeout(id) {
      activeTimers.delete(id);
      clearTimeout(id);
    }
  };
  globalThis.document = {
    hidden: false,
    body,
    documentElement: makeEl('html'),
    getElementById: () => null,
    createElement: (tag) => makeEl(tag),
    addEventListener() {},
    removeEventListener() {},
    elementsFromPoint: () => []
  };

  let capturedReqId = '';
  let warmupCount = 0;
  const stage = new PrismMascotStage({
    species: 'prism-sprite',
    duo: true,
    roster: ['prism-sprite', 'quantum-fox'],
    isDark: true,
    animated: false,
    chatTimeoutMs: 800,
    onWarmupAssistant() {
      warmupCount += 1;
    },
    onAskAssistant(req) {
      capturedReqId = req.requestId;
    }
  });

  try {
    stage.openChatPopup();
    assert.equal(warmupCount, 1, '打开快聊弹窗应触发一次后端预热');
    stage.dispatchAsk('cheer');
    const req1 = capturedReqId;
    assert.ok(req1, '应生成有效 requestId');
    assert.ok(stage.chatHost.shadowRoot.innerHTML.includes('class="loading"'), '首字到达前应展示整理中占位行');

    // 第 1 块模型真实增量：零延迟立即呈现到 DOM，不进入模拟慢速队列
    stage.receiveAssistantStream({
      requestId: req1,
      reply: '稳步推进🚀',
      modelUsed: 'gemini-3.8-flash-low'
    });
    const sh = stage.chatHost.shadowRoot;
    assert.ok(!sh.innerHTML.includes('class="loading"'), '流式首字到达后应隐藏独立整理中占位行');
    const petMsg = stage.chatHistory.find((m) => m.role === 'pet');
    assert.equal(petMsg?.text, '稳步推进🚀', '首块模型输出必须零延迟立刻呈现');
    assert.equal(petMsg?.streaming, true, '流式接收期间主宠消息应处于 streaming 态');
    assert.equal(sh.__msgNodes.get(petMsg.id)?.querySelector('.txt')?.textContent, '稳步推进🚀');
    assert.ok(sh.__msgNodes.get(petMsg.id)?.querySelector('.tw-caret'), '流式接收中应显示实时光标');
    const renderCountAfterFirstChunk = sh.__renderCount;

    // 模拟用户往上翻阅历史记录（距离底部 > 48px），验证流式增量不抢滚动条
    sh.__msgsEl.scrollTop = 10;
    sh.__msgsEl.scrollHeight = 320;
    sh.__msgsEl.clientHeight = 160;

    // 第 2 块模型真实增量：原地补丁 DOM，不重建 innerHTML，不抢滚动条
    stage.receiveAssistantStream({
      requestId: req1,
      reply: '稳步推进🚀加油冲！',
      modelUsed: 'gemini-3.8-flash-low'
    });
    assert.equal(sh.__msgNodes.get(petMsg.id)?.querySelector('.txt')?.textContent, '稳步推进🚀加油冲！');
    assert.equal(sh.__renderCount, renderCountAfterFirstChunk, '后续流式增量应原地补丁 DOM，不得整树重建 shadowRoot.innerHTML');
    assert.equal(sh.__msgsEl.scrollTop, 10, '用户向上翻阅历史时流式增量不得强行抢滚动条回底部');

    // 错配的旧 requestId 流包必须被拦截
    stage.receiveAssistantStream({ requestId: 'wrong-req-id', reply: '串台消息' });
    assert.equal(petMsg.text, '稳步推进🚀加油冲！', '错配 requestId 的流包不得覆盖当前消息');

    // 第 3 块增量带出伙伴接梗：伙伴气泡立即同步流式出现并原地增长
    stage.receiveAssistantStream({
      requestId: req1,
      reply: '稳步推进🚀加油冲！',
      partnerReply: '我也在',
      modelUsed: 'gemini-3.8-flash-low'
    });
    const partnerMsg = stage.chatHistory.find((m) => m.role === 'partner');
    assert.ok(partnerMsg && partnerMsg.streaming, '模型吐出伙伴片段时伙伴气泡应立即同步流式出现');
    assert.equal(petMsg.streaming, false, '进入伙伴流式阶段后主宠光标应平滑熄灭并交棒给伙伴');
    const renderCountAfterPartnerMount = sh.__renderCount;
    stage.receiveAssistantStream({
      requestId: req1,
      reply: '稳步推进🚀加油冲！',
      partnerReply: '我也在！',
      modelUsed: 'gemini-3.8-flash-low'
    });
    assert.equal(sh.__msgNodes.get(partnerMsg.id)?.querySelector('.txt')?.textContent, '我也在！');
    assert.equal(sh.__renderCount, renderCountAfterPartnerMount, '伙伴后续增量也应走原地补丁 DOM');

    // 终包到达：零等待立即定格、熄灭光标、挂载 meta、解锁 chatLoading
    stage.receiveAssistantReply({
      requestId: req1,
      reply: '稳步推进🚀加油冲！',
      partnerReply: '我也在！',
      modelUsed: 'gemini-3.8-flash-low'
    });
    assert.equal(stage.chatLoading, false, '终包到达后 chatLoading 应立即解锁');
    assert.equal(petMsg.streaming, false);
    assert.equal(petMsg.meta, 'gemini-3.8-flash-low', '终包到达后应立即挂载模型标识 meta');
    assert.equal(partnerMsg.streaming, false);
    assert.equal(stage.chatStreamState, null, '终包到达后应立即释放 chatStreamState');
    assert.equal(sh.__msgNodes.get(petMsg.id)?.querySelector('.tw-caret'), null, '终包后主宠气泡不应残留闪烁光标');
    assert.equal(sh.__msgNodes.get(partnerMsg.id)?.querySelector('.tw-caret'), null, '终包后伙伴气泡不应残留闪烁光标');

    // 离线直达回复同样即时呈现，不造假模拟延迟
    stage.receiveAssistantReply({ reply: '本地直达秒出文案', modelUsed: 'local' });
    const directMsg = stage.chatHistory[stage.chatHistory.length - 1];
    assert.equal(directMsg.streaming, false, '非流式直达回复应直接呈现而非模拟假打字');
    assert.equal(directMsg.text, '本地直达秒出文案');

    stage.destroy();
    assert.equal(activeTimers.size, 0, `destroy() 后必须清空全部定时器，当前残留 ${activeTimers.size} 个`);
  } finally {
    if (!stage.destroyed) stage.destroy();
  }

  // 4. 减弱动效模式（prefers-reduced-motion: reduce）：流式期间不渲染闪烁光标节点
  reducedMotionMatches = true;
  let reducedReqId = '';
  const reducedStage = new PrismMascotStage({
    species: 'prism-sprite',
    duo: true,
    roster: ['prism-sprite', 'quantum-fox'],
    isDark: true,
    animated: false,
    onAskAssistant(req) {
      reducedReqId = req.requestId;
    }
  });
  try {
    reducedStage.openChatPopup();
    reducedStage.dispatchAsk('cheer');
    reducedStage.receiveAssistantStream({ requestId: reducedReqId, reply: '减弱动效流式直出' });
    const rmMsg = reducedStage.chatHistory.find((m) => m.role === 'pet');
    assert.equal(rmMsg?.text, '减弱动效流式直出', '减弱动效模式下流式增量应实时呈现');
    assert.ok(!reducedStage.chatHost.shadowRoot.innerHTML.includes('class="tw-caret"'), '减弱动效模式下不应渲染闪烁光标节点');
    assert.equal(
      reducedStage.chatHost.shadowRoot.__msgNodes.get(rmMsg?.id)?.querySelector('.tw-caret'),
      null,
      '减弱动效模式下消息 DOM 中不应挂载 .tw-caret'
    );
    reducedStage.receiveAssistantReply({
      requestId: reducedReqId,
      reply: '减弱动效最终正文',
      partnerReply: '伙伴直出',
      modelUsed: 'gemini-3.8-flash-low'
    });
    assert.equal(rmMsg?.text, '减弱动效最终正文');
    assert.equal(reducedStage.chatHistory.find((m) => m.role === 'partner')?.text, '伙伴直出');
    reducedStage.destroy();
    assert.equal(activeTimers.size, 0, '减弱动效场景销毁后定时器必须归零');
  } finally {
    if (!reducedStage.destroyed) reducedStage.destroy();
    for (const id of activeTimers) clearTimeout(id);
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
    if (prevRaf === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = prevRaf;
    if (prevCancelRaf === undefined) delete globalThis.cancelAnimationFrame;
    else globalThis.cancelAnimationFrame = prevCancelRaf;
  }
});

test('长按提速 20%、炫酷棱镜聚能特效与弹出元素选择器后防误弹原生模型框全场景门禁', async () => {
  const { ModelHoldGuard } = await importTs('src/cdp-layer/model-hold-guard.ts');
  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');
  const fxSrc = readFileSync(join(ROOT, 'src/cdp-layer/prism-fx.ts'), 'utf8');
  const distClient = readFileSync(join(ROOT, 'dist/cdp-client.js'), 'utf8');

  const cfg = {
    visualDelayMs: 300,
    suppressClickMs: 480,
    triggerMs: 1024,
    moveTolerancePx: 14,
    boundsMarginPx: 10,
    suppressWindowMs: 480,
    openDebounceMs: 280
  };
  const rect = { left: 100, top: 600, right: 240, bottom: 632 };

  // 1. 常规单击（110ms）与偏慢触控板点击（410ms < 480ms）：完整放行原生 click，绝不吞正常单击
  {
    const g = new ModelHoldGuard(cfg);
    assert.equal(
      g.onPointerDown({
        now: 1000,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        hasModifier: false,
        isModelTrigger: true,
        isNativeMenuOpen: false,
        isModelLabOpen: false,
        isInModelLab: false,
        isBypassed: false,
        isEnabled: true,
        isImeComposing: false,
        clientX: 150,
        clientY: 616,
        triggerRect: rect
      }).action,
      'start_hold'
    );
    assert.equal(g.onTick(1110).showVisual, false, '300ms 单击保护期内不应渲染蓄能视觉');
    assert.deepEqual(g.onPointerUp({ now: 1110, pointerId: 1, isModelTrigger: true }), { cancelHold: true, swallow: false });
    assert.deepEqual(g.onMouseUp({ now: 1111, isModelTrigger: true }), { cancelHold: false, swallow: false });
    assert.deepEqual(g.onClick({ now: 1112, isModelTrigger: true, isInModelLab: false, isModelLabOpen: false }), { swallow: false });

    // 偏慢点击（410ms，已刚进入视觉起势但 < 480ms）松手仍放行原生 click
    g.onPointerDown({
      now: 2000,
      pointerId: 2,
      isPrimary: true,
      button: 0,
      hasModifier: false,
      isModelTrigger: true,
      isNativeMenuOpen: false,
      isModelLabOpen: false,
      isInModelLab: false,
      isBypassed: false,
      isEnabled: true,
      isImeComposing: false,
      clientX: 150,
      clientY: 616,
      triggerRect: rect
    });
    assert.equal(g.onTick(2360).showVisual, true);
    assert.deepEqual(g.onPointerUp({ now: 2410, pointerId: 2, isModelTrigger: true }), { cancelHold: true, swallow: false });
    assert.deepEqual(g.onClick({ now: 2412, isModelTrigger: true, isInModelLab: false, isModelLabOpen: false }), { swallow: false });
  }

  // 2. 长按满 1024ms 弹出元素选择器后，即便用户停顿 1500ms 才松手，pointerup/mouseup/click 全链路拦截，绝不弹出原生模型框
  {
    const g = new ModelHoldGuard(cfg);
    g.onPointerDown({
      now: 5000,
      pointerId: 7,
      isPrimary: true,
      button: 0,
      hasModifier: false,
      isModelTrigger: true,
      isNativeMenuOpen: false,
      isModelLabOpen: false,
      isInModelLab: false,
      isBypassed: false,
      isEnabled: true,
      isImeComposing: false,
      clientX: 160,
      clientY: 616,
      triggerRect: rect
    });
    assert.equal(g.onTick(6023).triggered, false, '未满 1024ms 不应提前触发');
    const done = g.onTick(6024);
    assert.equal(done.triggered, true, '到达 1024ms（减时 20%）应精确触发元素选择器');
    assert.equal(g.isTriggeredHeld(), true);

    // 弹出元素选择器后按住不动 1500ms 再松手（远超旧版 260ms 致命短窗！）
    assert.deepEqual(g.onPointerUp({ now: 7524, pointerId: 7, isModelTrigger: true }), { cancelHold: false, swallow: true });
    assert.deepEqual(g.onMouseUp({ now: 7525, isModelTrigger: true }), { cancelHold: false, swallow: true });
    assert.deepEqual(g.onClick({ now: 7526, isModelTrigger: true, isInModelLab: false, isModelLabOpen: true }), { swallow: true });
    // 哪怕手指松手微偏到父容器触发了幽灵 click，120ms 内同样吸收，绝不误触
    assert.deepEqual(g.onClick({ now: 7540, isModelTrigger: false, isInModelLab: false, isModelLabOpen: true }), { swallow: true });
    // 元素选择器内部的任何点击永远 100% 放行
    assert.deepEqual(g.onClick({ now: 7530, isModelTrigger: false, isInModelLab: true, isModelLabOpen: true }), { swallow: false });
  }

  // 3. 元素选择器打开后：280ms 防抖期内手抖点模型按钮不误关、不弹原生框；超过防抖期点击仅关闭元素选择器，绝不顺手弹出原生模型框
  {
    const g = new ModelHoldGuard(cfg);
    g.markModelLabOpened(10_000);
    // 弹出 120ms 内手抖点击模型按钮
    const bounceDown = g.onPointerDown({
      now: 10_120,
      pointerId: 9,
      isPrimary: true,
      button: 0,
      hasModifier: false,
      isModelTrigger: true,
      isNativeMenuOpen: false,
      isModelLabOpen: true,
      isInModelLab: false,
      isBypassed: false,
      isEnabled: true,
      isImeComposing: false,
      clientX: 160,
      clientY: 616,
      triggerRect: rect
    });
    assert.deepEqual(bounceDown, { action: 'absorb_while_mlab_open', closeModelLab: false, swallow: true });
    assert.equal(g.onMouseDown({ button: 0, hasModifier: false, isModelTrigger: true, isNativeMenuOpen: false, isModelLabOpen: true, isBypassed: false, isEnabled: true, isImeComposing: false }).swallow, true);
    assert.equal(g.onPointerUp({ now: 10_150, pointerId: 9, isModelTrigger: true }).swallow, true);
    assert.equal(g.onMouseUp({ now: 10_151, isModelTrigger: true }).swallow, true);
    assert.equal(g.onClick({ now: 10_152, isModelTrigger: true, isInModelLab: false, isModelLabOpen: true }).swallow, true);

    // 弹出 600ms 后点击模型按钮关闭元素选择器，哪怕拖到按钮外松手也能收紧保护窗并吞掉 click，不弹原生模型框
    const closeDown = g.onPointerDown({
      now: 10_600,
      pointerId: 10,
      isPrimary: true,
      button: 0,
      hasModifier: false,
      isModelTrigger: true,
      isNativeMenuOpen: false,
      isModelLabOpen: true,
      isInModelLab: false,
      isBypassed: false,
      isEnabled: true,
      isImeComposing: false,
      clientX: 160,
      clientY: 616,
      triggerRect: rect
    });
    assert.deepEqual(closeDown, { action: 'absorb_while_mlab_open', closeModelLab: true, swallow: true });
    // 模拟已关闭元素选择器后的紧随 mousedown/pointerup/mouseup/click
    assert.equal(g.onMouseDown({ button: 0, hasModifier: false, isModelTrigger: true, isNativeMenuOpen: false, isModelLabOpen: false, isBypassed: false, isEnabled: true, isImeComposing: false }).swallow, true);
    assert.equal(g.onPointerUp({ now: 10_640, pointerId: 10, isModelTrigger: false }).swallow, true);
    assert.equal(g.onMouseUp({ now: 10_641, isModelTrigger: false }).swallow, true);
    assert.equal(g.onClick({ now: 10_642, isModelTrigger: true, isInModelLab: false, isModelLabOpen: false }).swallow, true);

    // 之后再次正常单击模型按钮应丝滑放行原生模型选择弹框
    assert.equal(
      g.onPointerDown({
        now: 11_200,
        pointerId: 11,
        isPrimary: true,
        button: 0,
        hasModifier: false,
        isModelTrigger: true,
        isNativeMenuOpen: false,
        isModelLabOpen: false,
        isInModelLab: false,
        isBypassed: false,
        isEnabled: true,
        isImeComposing: false,
        clientX: 160,
        clientY: 616,
        triggerRect: rect
      }).action,
      'start_hold'
    );
    assert.equal(g.onPointerUp({ now: 11_290, pointerId: 11, isModelTrigger: true }).swallow, false);
    assert.equal(g.onClick({ now: 11_292, isModelTrigger: true, isInModelLab: false, isModelLabOpen: false }).swallow, false);
  }

  // 4. 误触防护：中途放弃（>= 480ms）吞 click、多指忽略、越界取消、IME 拼字跳过
  {
    const g = new ModelHoldGuard(cfg);
    // 输入法拼字期间不触发长按
    assert.equal(
      g.onPointerDown({
        now: 100,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        hasModifier: false,
        isModelTrigger: true,
        isNativeMenuOpen: false,
        isModelLabOpen: false,
        isInModelLab: false,
        isBypassed: false,
        isEnabled: true,
        isImeComposing: true,
        clientX: 150,
        clientY: 616,
        triggerRect: rect
      }).action,
      'passthrough'
    );

    g.onPointerDown({
      now: 1000,
      pointerId: 1,
      isPrimary: true,
      button: 0,
      hasModifier: false,
      isModelTrigger: true,
      isNativeMenuOpen: false,
      isModelLabOpen: false,
      isInModelLab: false,
      isBypassed: false,
      isEnabled: true,
      isImeComposing: false,
      clientX: 150,
      clientY: 616,
      triggerRect: rect
    });
    g.onTick(1620);
    // 副手指移动与抬起不中断主指蓄能
    assert.equal(g.onPointerMove({ now: 1630, pointerId: 99, clientX: 900, clientY: 900 }).cancelled, false);
    assert.equal(g.onPointerUp({ now: 1635, pointerId: 99, isModelTrigger: false }).cancelHold, false);
    assert.equal(g.isPressing(), true);
    // 主指在 650ms 滑出容差取消：明确反悔，应武装 suppressClick 避免意外弹出原生模型框
    const moved = g.onPointerMove({ now: 1650, pointerId: 1, clientX: 185, clientY: 616 });
    assert.deepEqual(moved, { cancelled: true, armedSuppress: true });
    assert.equal(g.onClick({ now: 1670, isModelTrigger: true, isInModelLab: false, isModelLabOpen: false }).swallow, true);

    // 4b. 死锁自愈：长按触发后若 pointerup 丢失（如滑出窗口松手），超过 15s 或在页面其他位置开启新点击必须立刻解锁
    const gTimeout = new ModelHoldGuard(cfg);
    gTimeout.onPointerDown({
      now: 1000, pointerId: 5, isPrimary: true, button: 0, hasModifier: false,
      isModelTrigger: true, isNativeMenuOpen: false, isModelLabOpen: false, isInModelLab: false,
      isBypassed: false, isEnabled: true, isImeComposing: false, clientX: 150, clientY: 616, triggerRect: rect
    });
    assert.equal(gTimeout.onTick(2024).triggered, true);
    assert.equal(gTimeout.isTriggeredHeld(2500), true);
    assert.equal(gTimeout.onClick({ now: 18_000, isModelTrigger: false, isInModelLab: false, isModelLabOpen: false }).swallow, false, '超过安全超时后绝不可永久吞掉全页点击');
    assert.equal(gTimeout.isTriggeredHeld(18_000), false);

    const gNewClick = new ModelHoldGuard(cfg);
    gNewClick.onPointerDown({
      now: 1000, pointerId: 6, isPrimary: true, button: 0, hasModifier: false,
      isModelTrigger: true, isNativeMenuOpen: false, isModelLabOpen: false, isInModelLab: false,
      isBypassed: false, isEnabled: true, isImeComposing: false, clientX: 150, clientY: 616, triggerRect: rect
    });
    assert.equal(gNewClick.onTick(2024).triggered, true);
    // 丢失原 pointerup，用户直接在正文其他按钮按下并松手，应立刻解除旧锁并完整放行
    assert.equal(
      gNewClick.onPointerDown({
        now: 3000, pointerId: 7, isPrimary: true, button: 0, hasModifier: false,
        isModelTrigger: false, isNativeMenuOpen: false, isModelLabOpen: false, isInModelLab: false,
        isBypassed: false, isEnabled: true, isImeComposing: false, clientX: 400, clientY: 200, triggerRect: null
      }).action,
      'passthrough'
    );
    assert.equal(gNewClick.onMouseUp({ now: 3050, isModelTrigger: false }).swallow, false, '新一次正文点击的 mouseup 不得被旧长按状态吞噬');
    assert.equal(gNewClick.onClick({ now: 3055, isModelTrigger: false, isInModelLab: false, isModelLabOpen: false }).swallow, false, '新一次正文点击的 click 不得被旧长按状态吞噬');
  }

  // 5. 炫酷棱镜聚能特效、物理弹簧缓动、静默收起守卫与构建产物门禁
  assert.match(clientSrc, /\.hold-ring-spin[\s\S]*conic-gradient/, '应包含围绕按钮轮廓旋转的棱镜光束描边');
  assert.match(clientSrc, /@keyframes holdFillShimmer/, '应包含全息流光扫光填充动效');
  assert.match(clientSrc, /@keyframes holdShockwavePrimary[\s\S]*@keyframes holdShockwaveSecondary[\s\S]*@keyframes holdStarburst/, '满格爆发应包含双层异相冲击波与棱镜星芒十字核');
  assert.match(clientSrc, /transition-timing-function:\s*linear\(/, '释放与入场应采用带回退的物理弹簧 linear() 缓动');
  assert.match(clientSrc, /dismissNativeModelMenuSilently/, '打开元素选择器时应具备静默收起原生模型菜单守卫');
  assert.match(clientSrc, /reopenModelMenu:\s*\(\)\s*=>\s*\{\s*\/\/[^\n]*\n\s*if\s*\(openMlabHost\)\s*return;/, '元素选择器打开期间禁止保活回调重开原生模型框');
  assert.match(fxSrc, /emitHoldChargeSpark\(/, 'PrismInteractiveFx 应支持长按蓄能光锋火星与向心聚能粒子');
  assert.ok(distClient.includes('hold-ring-spin'), '构建产物应包含炫酷棱镜旋转光环');
  assert.ok(distClient.includes('hold-starburst'), '构建产物应包含满格星芒爆发特效');

  // 6. Gemini 标志四芒星蓄能随行 + 弧线飞落至元素选择器顶栏星位门禁
  const { GEMINI_FOUR_POINT_STAR_PATH, renderGeminiStarSvg, renderGeminiStarDepthSvg } = await importTs('src/app-ui/model-lab.ts');
  const renderedStar = renderGeminiStarSvg('test-gemini-star');
  assert.ok(renderedStar.includes('<svg class="test-gemini-star"'), 'renderGeminiStarSvg 应输出指定 class 的 SVG');
  assert.ok(renderedStar.includes(GEMINI_FOUR_POINT_STAR_PATH), 'SVG 应包含标准四对称内凹 Gemini 四芒星路径');
  assert.ok(renderedStar.includes('#A855F7') && renderedStar.includes('#581C87') && renderedStar.includes('#DDD6FE'), 'SVG 主色调应为多切面立体宝石紫');
  assert.ok(!renderedStar.includes('url(#'), 'Shadow DOM 中的四芒星 SVG 不可依赖易失效的 linearGradient url(#id)');
  assert.ok(renderGeminiStarDepthSvg().includes(GEMINI_FOUR_POINT_STAR_PATH), '应导出 3D 夹层厚晶壁 SVG');
  const mlabSrc = readFileSync(join(ROOT, 'src/app-ui/model-lab.ts'), 'utf8');
  const stylesCss = readFileSync(join(ROOT, 'src/app-ui/styles.css'), 'utf8');
  const distApp = readFileSync(join(ROOT, 'dist/app.html'), 'utf8');
  assert.match(mlabSrc, /export const GEMINI_FOUR_POINT_STAR_PATH/, 'Model Lab 应定义标准 Gemini 四芒星 SVG 路径');
  assert.match(mlabSrc, /renderGeminiStarSvg\('mlab-gemini-star'\)/, '元素选择器顶栏星位应渲染 Gemini 四芒星 SVG');
  assert.match(mlabSrc, /class="mlab-star-glint"/, '元素选择器顶栏星位应包含着陆后闪烁十字星芒');
  assert.match(mlabSrc, /class="mlab-star-landing-ring"/, '元素选择器顶栏星位应内置着陆涟漪环');
  assert.match(stylesCss, /\.mlab-gemini-star\s*\{/, '全屏工作台样式应同步适配 Gemini 四芒星尺寸与发光');
  assert.match(stylesCss, /@keyframes mlabGeminiStarLand[\s\S]*@keyframes mlabGeminiStarTwinkle[\s\S]*@keyframes mlabGeminiGlintPulse[\s\S]*@keyframes mlabGeminiLandingRing/, '全屏工作台应与弹框保持完全一致的四芒星持续闪烁与涟漪关键帧');
  assert.match(stylesCss, /@media \(prefers-reduced-motion: no-preference\)[\s\S]*\.mlab-sparkle:not\(\.is-awaiting-landing\) \.mlab-gemini-star[\s\S]*mlabGeminiStarTwinkle 1\.9s ease-in-out infinite/, '全屏工作台四芒星应默认持续一致闪烁并遵守 prefers-reduced-motion');
  assert.match(stylesCss, /@keyframes mlabCellSheen[\s\S]*@keyframes mlabCurrentPulse/, '全屏周期表应包含核心元素错峰扫光与当前生效模型呼吸光环');
  assert.match(stylesCss, /\.ps-quota-prism-beam[\s\S]*psQuotaBeamSlide/, '默认模型顶部状态卡应包含光学棱镜折射光带与动态流光');
  assert.match(mlabSrc, /class="mlab-spotlight"[\s\S]*class="mlab-recess-heat-chip"[\s\S]*class="mlab-recess-legend"/, 'Model Lab 应包含随动聚光晕、凹槽思考档位芯片与图例胶囊');
  assert.match(mlabSrc, /class="mlab-cell-z"[\s\S]*class="mlab-cell-sym"[\s\S]*class="mlab-cell-bar"/, '周期表元素格应包含原子序数、符号与配额能量条');
  assert.match(mlabSrc, /is-current-model[\s\S]*is-in-slot/, 'Model Lab 应联动标记当前生效模型格与已投入配方槽格');
  assert.match(clientSrc, /\.hold-gemini-star\s*\{/, '长按蓄能层应包含随光锋推进旋转的 Gemini 四芒星');
  assert.match(clientSrc, /\.gfly-stage\s*\{[\s\S]*width:\s*140px;[\s\S]*perspective:\s*760px;/, '爆炸后应绽放 140px 真 3D 透视紫水晶四芒星舞台');
  assert.match(clientSrc, /\.gfly-star-3d\s*\{[\s\S]*transform-style:\s*preserve-3d;/, '四芒星应采用真 3D preserve-3d 多层厚晶立体结构');
  assert.match(clientSrc, /BLOOM_END_MS\s*=\s*1200;[\s\S]*SPIN_ONE_TURN_END_MS\s*=\s*2500;[\s\S]*rotProgress\s*\*\s*360;/, '应慢速炸出（1200ms）并在竖直态绕 Y 轴慢速立体自转恰好一整圈（1300ms，360°）');
  assert.match(clientSrc, /const rotY = 360;/, '缩小落位段应锁定 360° 正面落位，确保全程严格只转一圈');
  assert.match(clientSrc, /rotateY\(\$\{main\.rotY\.toFixed\(1\)\}deg\)/, '应采用竖直态绕 Y 轴立体旋转而非平面打转');
  assert.match(clientSrc, /launchGeminiStarToModelLab\(/, '满格呼出元素选择器时应发射 Gemini 四芒星沿弧线落位');
  assert.match(clientSrc, /is-awaiting-landing[\s\S]*is-landed/, '元素选择器星位应具备等待着陆隐身与着陆弹性共鸣态');
  assert.match(clientSrc, /@keyframes mlabGeminiStarLand[\s\S]*@keyframes mlabGeminiStarTwinkle[\s\S]*@keyframes mlabGeminiGlintPulse[\s\S]*@keyframes mlabGeminiLandingRing/, '着陆后应具备弹性定格、持续星芒闪烁与涟漪扩散');
  assert.ok(distClient.includes('agy-prism-l2-gemini-fly-host'), '构建产物应包含 Gemini 四芒星弧线飞落浮层');
  assert.ok(distClient.includes('hold-gemini-star'), '构建产物应包含蓄能随行 Gemini 四芒星');
  assert.ok(distApp.includes('mlabGeminiStarTwinkle'), '全屏工作台构建产物 dist/app.html 应包含 Gemini 四芒星持续闪烁关键帧');

  // 7. 回归门禁：严禁把 Base UI Tooltip 悬停触发的 data-popup-open/data-open 误判成模型菜单已展开而阻断长按
  const isMenuOpenFn = clientSrc.match(/function isNativeModelMenuOpen[\s\S]*?\n\}/)?.[0] || '';
  assert.ok(isMenuOpenFn.length > 0, '应存在 isNativeModelMenuOpen 函数');
  assert.ok(!isMenuOpenFn.includes("hasAttribute('data-popup-open')"), 'isNativeModelMenuOpen 绝不可依赖会被 Tooltip 污染的 data-popup-open');
  assert.ok(!isMenuOpenFn.includes("hasAttribute('data-open')"), 'isNativeModelMenuOpen 绝不可依赖会被 Tooltip 污染的 data-open');
  const findMenuFn = clientSrc.match(/function findVisibleNativeModelMenu[\s\S]*?\n\}/)?.[0] || '';
  assert.ok(!findMenuFn.includes('model|模型'), 'findVisibleNativeModelMenu 不可用泛词 model/模型 防止误命中「选择模型 ⌘/」Tooltip');
});

test('模型按钮悬停长按提示：无缝融合原生「选择模型 ⌘/」气泡、去重防误伤与无原生气泡兜底门禁', async () => {
  const {
    HOLD_HINT_ATTR,
    HOLD_HINT_HOST_ID,
    ModelHoldHintController,
    isModelTooltipText,
    resolveHoldHintText
  } = await importTs('src/cdp-layer/model-hold-hint.ts');
  const domI18nSrc = readFileSync(join(ROOT, 'src/cdp-layer/dom-i18n.ts'), 'utf8');
  const distClient = readFileSync(join(ROOT, 'dist/cdp-client.js'), 'utf8');

  // 1. 文本识别与多语种紧凑提示校验
  assert.equal(isModelTooltipText('选择模型 ⌘/'), true);
  assert.equal(isModelTooltipText('Select model ⌘/'), true);
  assert.equal(isModelTooltipText('Select model Ctrl+/'), true);
  assert.equal(isModelTooltipText('選擇模型 ⌘/'), true);
  assert.equal(isModelTooltipText('选择模型（⌘/）'), true);
  assert.equal(isModelTooltipText('添加附件 ⌘U'), false);
  assert.equal(isModelTooltipText('Gemini 4 Neon High Gemini 4 Argon Low Claude 4 Sonnet'), false);

  assert.equal(resolveHoldHintText('选择模型 ⌘/', 'zh-CN'), '长按元素选择器');
  assert.equal(resolveHoldHintText('選擇模型 ⌘/', 'zh-TW'), '長按元素選擇器');
  assert.equal(resolveHoldHintText('Select model ⌘/', 'en'), 'Hold for Element Lab');
  assert.equal(resolveHoldHintText('', 'zh-CN'), '长按打开元素选择器');

  // 2. 轻量 DOM 沙箱验证：原生 Tooltip 融合、嵌套容器去重、翻译动态同步、不误伤下拉菜单、无原生气泡兜底与零重叠
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevHTMLElement = globalThis.HTMLElement;
  const prevElement = globalThis.Element;
  const prevNode = globalThis.Node;

  class FakeNode {
    constructor(nodeType = 1) {
      this.nodeType = nodeType;
      this.childNodes = [];
      this.parentElement = null;
      this.isConnected = true;
    }
    get children() {
      return this.childNodes.filter((n) => n.nodeType === 1);
    }
    appendChild(child) {
      child.parentElement = this;
      child.isConnected = this.isConnected;
      this.childNodes.push(child);
      return child;
    }
    remove() {
      if (this.parentElement) {
        const idx = this.parentElement.childNodes.indexOf(this);
        if (idx >= 0) this.parentElement.childNodes.splice(idx, 1);
        this.parentElement = null;
      }
      this.isConnected = false;
    }
    contains(other) {
      let cur = other;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentElement;
      }
      return false;
    }
  }

  class FakeTextNode extends FakeNode {
    constructor(val) {
      super(3);
      this.nodeValue = val;
    }
    get textContent() {
      return this.nodeValue;
    }
    set textContent(v) {
      this.nodeValue = String(v);
    }
    cloneNode() {
      return new FakeTextNode(this.nodeValue);
    }
  }

  class FakeElement extends FakeNode {
    constructor(tagName = 'div') {
      super(1);
      this.tagName = tagName.toUpperCase();
      this.attrs = new Map();
      this.style = { cssText: '' };
      this.listeners = new Map();
      this._rect = { left: 120, top: 560, width: 140, height: 32, right: 260, bottom: 592 };
      this.shadowRoot = null;
    }
    get id() {
      return this.attrs.get('id') || '';
    }
    set id(v) {
      this.attrs.set('id', String(v));
    }
    get className() {
      return this.attrs.get('class') || '';
    }
    set className(v) {
      this.attrs.set('class', String(v));
    }
    setAttribute(k, v) {
      this.attrs.set(k, String(v));
    }
    getAttribute(k) {
      return this.attrs.has(k) ? this.attrs.get(k) : null;
    }
    hasAttribute(k) {
      return this.attrs.has(k);
    }
    getBoundingClientRect() {
      return this._rect;
    }
    get textContent() {
      return this.childNodes.map((c) => c.textContent).join('');
    }
    set textContent(v) {
      this.childNodes = v ? [new FakeTextNode(String(v))] : [];
    }
    set innerHTML(html) {
      this.childNodes = [];
      if (html.includes('agy-prism-hold-hint-text')) {
        const star = new FakeElement('span');
        star.className = 'agy-prism-hold-hint-star';
        star.textContent = '✦';
        const txt = new FakeElement('span');
        txt.className = 'agy-prism-hold-hint-text';
        this.appendChild(star);
        this.appendChild(txt);
      } else if (html.includes('hold-hint-pop')) {
        const pop = new FakeElement('div');
        pop.className = 'hold-hint-pop';
        pop.setAttribute('role', 'tooltip');
        const accent = new FakeElement('span');
        accent.className = 'accent';
        pop.appendChild(accent);
        this.appendChild(pop);
      }
    }
    attachShadow() {
      this.shadowRoot = new FakeElement('shadow-root');
      return this.shadowRoot;
    }
    addEventListener(type, fn) {
      const list = this.listeners.get(type) || [];
      list.push(fn);
      this.listeners.set(type, list);
    }
    removeEventListener(type, fn) {
      const list = this.listeners.get(type) || [];
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    }
    dispatchEvent(ev) {
      for (const fn of [...(this.listeners.get(ev.type) || [])]) fn(ev);
      return true;
    }
    matches(sel) {
      return sel
        .split(',')
        .map((s) => s.trim())
        .some((part) => {
          if (part === `[${HOLD_HINT_ATTR}]` || part === `[${HOLD_HINT_ATTR}="1"]`) {
            return this.getAttribute(HOLD_HINT_ATTR) === '1';
          }
          if (part === `#${HOLD_HINT_HOST_ID}`) return this.id === HOLD_HINT_HOST_ID;
          if (part === '.agy-prism-hold-hint-text') return this.className.includes('agy-prism-hold-hint-text');
          if (part === '.hold-hint-pop') return this.className.includes('hold-hint-pop');
          if (part === '.accent') return this.className.includes('accent');
          if (part === '[role="tooltip"]') return this.getAttribute('role') === 'tooltip';
          if (part === '[data-base-ui-portal] [data-popup]') return this.hasAttribute('data-popup');
          if (part === '[data-base-ui-portal] [data-side] > [data-open]') return this.hasAttribute('data-open');
          if (part === '[role="option"]' || part === '[role="menuitem"]' || part === '[data-agy-prism-model-menu-effort]') {
            const attr = part.slice(1, -1);
            if (attr.includes('=')) {
              const [k, rawV] = attr.split('=');
              return this.getAttribute(k) === rawV.replace(/"/g, '');
            }
            return this.hasAttribute(attr);
          }
          return false;
        });
    }
    closest(sel) {
      let cur = this;
      while (cur) {
        if (cur.matches?.(sel)) return cur;
        cur = cur.parentElement;
      }
      return null;
    }
    querySelectorAll(sel) {
      const out = [];
      const walk = (node) => {
        for (const c of node.childNodes) {
          if (c.nodeType === 1) {
            if (c.matches(sel)) out.push(c);
            walk(c);
          }
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    }
    cloneNode(deep = false) {
      const copy = new FakeElement(this.tagName);
      for (const [k, v] of this.attrs) copy.attrs.set(k, v);
      copy._rect = { ...this._rect };
      if (deep) {
        for (const c of this.childNodes) copy.appendChild(c.cloneNode(true));
      }
      return copy;
    }
  }

  try {
    const body = new FakeElement('body');
    const docListeners = new Map();
    const winListeners = new Map();

    globalThis.Node = FakeNode;
    globalThis.Element = FakeElement;
    globalThis.HTMLElement = FakeElement;
    globalThis.document = {
      body,
      createElement: (tag) => new FakeElement(tag),
      querySelectorAll: (sel) => body.querySelectorAll(sel),
      querySelector: (sel) => body.querySelector(sel),
      addEventListener: (type, fn) => {
        const list = docListeners.get(type) || [];
        list.push(fn);
        docListeners.set(type, list);
      },
      removeEventListener: (type, fn) => {
        const list = docListeners.get(type) || [];
        const idx = list.indexOf(fn);
        if (idx >= 0) list.splice(idx, 1);
      }
    };
    globalThis.window = {
      innerWidth: 1280,
      innerHeight: 800,
      addEventListener: (type, fn) => {
        const list = winListeners.get(type) || [];
        list.push(fn);
        winListeners.set(type, list);
      },
      removeEventListener: (type, fn) => {
        const list = winListeners.get(type) || [];
        const idx = list.indexOf(fn);
        if (idx >= 0) list.splice(idx, 1);
      }
    };

    // 构造嵌套原生 Tooltip（外层 data-open 包内层 role="tooltip"：选择模型 ⌘/）
    const outerOpen = new FakeElement('div');
    outerOpen.setAttribute('data-open', '');
    const innerTip = new FakeElement('div');
    innerTip.setAttribute('role', 'tooltip');
    const titleSpan = new FakeElement('span');
    titleSpan.textContent = 'Select model ';
    const kbd = new FakeElement('kbd');
    kbd.textContent = '⌘/';
    innerTip.appendChild(titleSpan);
    innerTip.appendChild(kbd);
    outerOpen.appendChild(innerTip);
    body.appendChild(outerOpen);

    // 另放一个展开的模型下拉菜单（绝不可误注入长按提示）
    const dropdown = new FakeElement('div');
    dropdown.setAttribute('data-open', '');
    dropdown._rect = { left: 100, top: 200, width: 280, height: 320, right: 380, bottom: 520 };
    const opt = new FakeElement('div');
    opt.setAttribute('role', 'option');
    opt.textContent = '选择模型';
    dropdown.appendChild(opt);
    body.appendChild(dropdown);

    let enabled = true;
    const trigger = new FakeElement('button');
    const ctrl = new ModelHoldHintController({
      isEnabled: () => enabled,
      isDark: () => false,
      getLocale: () => 'zh-CN',
      isMotionEnabled: () => true,
      isBusyOrBlocked: () => false,
      findModelTrigger: (ev) => (ev.target === trigger ? trigger : null)
    });
    ctrl.start();

    // 英文原文气泡：只向最内层注入 1 次，文案自动匹配英文
    assert.equal(ctrl.scanNativeTooltips(), 1, '嵌套结构仅应命中并增强最内层原生 Tooltip');
    assert.equal(body.querySelectorAll(`[${HOLD_HINT_ATTR}="1"]`).length, 1, '禁止重复注入双徽标');
    assert.equal(dropdown.querySelectorAll(`[${HOLD_HINT_ATTR}="1"]`).length, 0, '不得误伤模型下拉菜单');
    assert.equal(innerTip.querySelector('.agy-prism-hold-hint-text')?.textContent, 'Hold for Element Lab');

    // 当 dom-i18n 将「Select model」翻译为「选择模型」后再次扫描，文案应无缝同步为中文且不重复插入
    titleSpan.textContent = '选择模型 ';
    assert.equal(ctrl.scanNativeTooltips(), 1);
    assert.equal(body.querySelectorAll(`[${HOLD_HINT_ATTR}="1"]`).length, 1);
    assert.equal(innerTip.querySelector('.agy-prism-hold-hint-text')?.textContent, '长按元素选择器');

    // 开关关闭时应彻底清除已注入的提示节点
    enabled = false;
    assert.equal(ctrl.scanNativeTooltips(), 0);
    assert.equal(body.querySelectorAll(`[${HOLD_HINT_ATTR}="1"]`).length, 0, '关闭开关后应无痕移除长按提示');

    // 移除原生气泡、重新开启开关后，悬停 450ms 应浮现 Shadow DOM 兜底胶囊；随后原生气泡出现时兜底自动隐退保持零重叠
    outerOpen.remove();
    enabled = true;
    for (const fn of docListeners.get('pointerover') || []) fn({ target: trigger });
    await new Promise((r) => setTimeout(r, 460));
    const fallbackHost = body.querySelector(`#${HOLD_HINT_HOST_ID}`);
    assert.ok(fallbackHost, '宿主未弹原生 Tooltip 时应浮现 Shadow DOM 兜底长按提示');
    assert.equal(fallbackHost.shadowRoot?.querySelector('.accent')?.textContent, '长按打开元素选择器');

    // 原生 Tooltip 出现后兜底气泡必须立即隐退，保证最多只有一个提示气泡
    body.appendChild(outerOpen);
    outerOpen.isConnected = true;
    innerTip.isConnected = true;
    assert.equal(ctrl.scanNativeTooltips(), 1);
    assert.equal(body.querySelector(`#${HOLD_HINT_HOST_ID}`), null, '原生 Tooltip 出现后应自动收起兜底气泡杜绝双层重叠');

    ctrl.destroy();
    assert.equal(body.querySelectorAll(`[${HOLD_HINT_ATTR}="1"]`).length, 0, '销毁控制器时应清理全部注入徽标');
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
    if (prevHTMLElement === undefined) delete globalThis.HTMLElement;
    else globalThis.HTMLElement = prevHTMLElement;
    if (prevElement === undefined) delete globalThis.Element;
    else globalThis.Element = prevElement;
    if (prevNode === undefined) delete globalThis.Node;
    else globalThis.Node = prevNode;
  }

  // 3. dom-i18n 白名单保护与构建产物校验
  assert.ok(domI18nSrc.includes('[data-agy-prism-hold-hint]'), 'dom-i18n 必须跳过长按提示徽标防止循环重写');
  assert.ok(domI18nSrc.includes('#agy-prism-l2-hold-hint-host'), 'dom-i18n 必须跳过长按兜底浮层');
  assert.ok(distClient.includes('data-agy-prism-hold-hint'), '构建产物应包含悬停长按提示融合逻辑');
});

test('新增四芒星宠物（quad-star）与上下文余量四芒星模式（star）全链路门禁', async () => {
  const { ALL_MASCOT_SPECIES, loadSettings, saveSettings } = await importTs('src/shared/settings.ts');
  const { buildLocalFallbackReply } = await importTs('src/core/mascot-assistant.ts');
  const { renderSettingsIcon } = await importTs('src/app-ui/settings-controls.ts');
  const { CONTEXT_VIZ_SPECS, buildContextVisualsCss } = await importTs('src/app-ui/context-visuals.ts');
  const { renderPopoverBodyHtml, buildStandalonePopoverCss } = await importTs('src/cdp-layer/popover-views.ts');

  // 1. 四芒星宠物物种登记、持久化与人设校验
  assert.ok(ALL_MASCOT_SPECIES.includes('quad-star'), 'ALL_MASCOT_SPECIES 应包含 quad-star');
  const dir = mkdtempSync(join(tmpdir(), 'agy-prism-quad-star-'));
  try {
    const saved = saveSettings(dir, {
      layer2Cdp: {
        mascot: true,
        mascotRoster: ['quad-star', 'prism-sprite']
      }
    });
    assert.deepEqual(saved.layer2Cdp.mascotRoster, ['quad-star', 'prism-sprite']);
    assert.equal(saved.layer2Cdp.mascotSpecies, 'quad-star');
    assert.equal(saved.layer2Cdp.mascotDuo, true);
    const reloaded = loadSettings(dir);
    assert.equal(reloaded.layer2Cdp.mascotSpecies, 'quad-star');
    assert.deepEqual(reloaded.layer2Cdp.mascotRoster, ['quad-star', 'prism-sprite']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  const starReply = buildLocalFallbackReply({
    kind: 'cheer',
    species: 'quad-star',
    duo: false,
    roster: ['quad-star'],
    session: null,
    taskProgress: null,
    quota: null,
    todayUsage: null
  });
  assert.match(starReply.reply, /四芒星灵/);

  const starIconSvg = renderSettingsIcon('four-point-star', 14);
  assert.match(starIconSvg, /^<svg\b[^>]*viewBox="0 0 24 24"/);
  assert.match(starIconSvg, /Q14\.3 9\.7 21\.8 12/);

  const mascotSrc = readFileSync(join(ROOT, 'src/cdp-layer/prism-mascot.ts'), 'utf8');
  assert.match(mascotSrc, /a\.species === 'quad-star'/);
  assert.match(mascotSrc, /private drawQuadStar\(/);

  // 2. 上下文余量四芒星光学可视化、弹窗 9 形态切换栏与底栏迷你四芒星联动校验
  const starSpec = CONTEXT_VIZ_SPECS.find((s) => s.id === 'star');
  assert.ok(starSpec);
  assert.equal(starSpec.label, '四芒星晶');
  assert.equal(starSpec.short, '四芒星');
  assert.match(buildContextVisualsCss(true), /canvas\.cviz-star-canvas/);

  const popCss = buildStandalonePopoverCss(true, 'context', 'obsidian');
  assert.match(popCss, /grid-template-columns:\s*repeat\(9,\s*minmax\(0,\s*1fr\)\)/);

  const popHtml = renderPopoverBodyHtml({
    kind: 'context',
    isDark: true,
    vizStyle: 'star',
    subTrack: 'comp',
    trendMode: 'total',
    speedChartMode: 'tps',
    heatmapMetric: 'tokens',
    usageFilterScope: 'all',
    usageDetailView: 'turns',
    modelLabel: 'Gemini 4 Neon',
    session: null,
    quota: null,
    todayUsage: null,
    richUsage: null,
    usageRange: '30d',
    taskProgress: null,
    contextXray: null,
    compactNotice: null
  });
  assert.match(popHtml, /class="cv-viz-btn is-active" data-viz="star"/);
  assert.ok(popHtml.includes('>四芒星</button>'));

  // 3. Canvas 2D 运行时冒烟：验证 FourPointStarCanvas 深浅主题/多水位与 quad-star 宠物绘制无报错无 NaN
  const { ContextVisualController } = await importTs('src/app-ui/context-visuals.ts');
  const { PrismMascotStage } = await importTs('src/cdp-layer/prism-mascot.ts');
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  let drawOps = 0;
  const make2dCtx = () => ({
    setTransform() {},
    clearRect() {},
    save() {},
    restore() {},
    translate() {},
    scale() {},
    rotate() {},
    beginPath() {},
    closePath() {},
    moveTo(x, y) {
      assert.ok(Number.isFinite(x) && Number.isFinite(y));
      drawOps++;
    },
    lineTo(x, y) {
      assert.ok(Number.isFinite(x) && Number.isFinite(y));
    },
    quadraticCurveTo(cx, cy, x, y) {
      assert.ok(Number.isFinite(cx) && Number.isFinite(cy) && Number.isFinite(x) && Number.isFinite(y));
      drawOps++;
    },
    arc() {},
    ellipse() {},
    roundRect() {},
    rect() {},
    fillRect() {},
    clip() {},
    fill() {
      drawOps++;
    },
    stroke() {
      drawOps++;
    },
    setLineDash() {},
    measureText(t) {
      return { width: String(t).length * 7 };
    },
    fillText() {},
    createLinearGradient() {
      return { addColorStop() {} };
    },
    createRadialGradient() {
      return { addColorStop() {} };
    }
  });
  try {
    const mockCanvas = {
      width: 0,
      height: 0,
      style: {},
      getContext: () => make2dCtx(),
      addEventListener() {},
      removeEventListener() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 122, height: 122 })
    };
    const mockContainer = {
      innerHTML: '',
      querySelector: (sel) => (sel === 'canvas' ? mockCanvas : null)
    };
    globalThis.window = {
      devicePixelRatio: 2,
      innerWidth: 1280,
      innerHeight: 800,
      matchMedia: () => ({ matches: false }),
      localStorage: { getItem: () => null, setItem() {} },
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
      requestAnimationFrame: () => 1,
      cancelAnimationFrame() {},
      addEventListener() {},
      removeEventListener() {}
    };
    globalThis.document = {
      hidden: false,
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
      removeEventListener() {},
      body: { appendChild() {} },
      createElement: () => ({
        id: '',
        className: '',
        dataset: {},
        style: {},
        setAttribute() {},
        removeAttribute() {},
        addEventListener() {},
        removeEventListener() {},
        appendChild() {},
        remove() {},
        attachShadow: () => ({
          innerHTML: '',
          querySelector: (sel) =>
            sel === 'canvas'
              ? mockCanvas
              : {
                  innerHTML: '',
                  style: {},
                  appendChild() {},
                  querySelector: () => null,
                  addEventListener() {},
                  removeEventListener() {}
                }
        })
      })
    };

    const ctrl = new ContextVisualController(mockContainer, 'star');
    for (const [pct, dark] of [[0, true], [42, true], [72, false], [92, true]]) {
      ctrl.update({
        pct,
        usedTokens: pct * 1000,
        maxTokens: 100000,
        cacheHitRate: 60,
        categories: [],
        isDark: dark,
        animated: false
      });
    }
    assert.ok(mockContainer.innerHTML.includes('cviz-star-canvas'), '控制器应挂载四芒星 canvas');
    assert.ok(drawOps > 40, `四芒星渲染应执行完整路径绘制，当前 drawOps=${drawOps}`);
    ctrl.destroy();

    // 验证四芒星宠物在舞台中独立渲染
    const stage = new PrismMascotStage({
      species: 'quad-star',
      roster: ['quad-star'],
      duo: false,
      isDark: true,
      reducedMotion: true,
      onAsk: async () => ({ ok: true, reply: '', modelUsed: 'mock', durationMs: 1 })
    });
    const beforePetOps = drawOps;
    stage.drawQuadStar(make2dCtx(), { phase: 1.2, dir: 1 }, false, false, true);
    stage.drawQuadStar(make2dCtx(), { phase: 2.4, dir: -1 }, true, true, false);
    assert.ok(drawOps > beforePetOps + 15, '四芒星宠物绘制应执行完整轮廓与星芒路径');
    stage.destroy();
  } finally {
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }

  // 4. 底栏胶囊四芒星联动与构建产物校验
  const stylesCss = readFileSync(join(ROOT, 'src/app-ui/styles.css'), 'utf8');
  assert.match(stylesCss, /canvas\.cviz-star-canvas/);
  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');
  assert.ok(clientSrc.includes('ctx-star-group'));
  assert.ok(clientSrc.includes('agy-ctx-star-clip'));

  const distClient = readFileSync(join(ROOT, 'dist/cdp-client.js'), 'utf8');
  const distAppHtml = readFileSync(join(ROOT, 'dist/app.html'), 'utf8');
  assert.ok(distClient.includes('quad-star'), 'dist/cdp-client.js 应包含四芒星宠物');
  assert.ok(distClient.includes('cviz-star-canvas'), 'dist/cdp-client.js 应包含四芒星上下文可视化');
  assert.ok(distClient.includes('ctx-star-group'), 'dist/cdp-client.js 应包含底栏四芒星联动');
  assert.ok(distAppHtml.includes('quad-star'), 'dist/app.html 应包含 quad-star 物种 ID');
  assert.ok(distAppHtml.includes('four-point-star'), 'dist/app.html 应包含四芒星 SVG 图标');
  assert.ok(
    distAppHtml.includes('四芒星灵') || distAppHtml.includes('\\u56DB\\u8292\\u661F\\u7075'),
    'dist/app.html 设置页应包含四芒星灵宠物选项'
  );
});

test('执行态判定与 Composer Aurora 生命周期契约：工具思考间隙不闪烁、暂停/跨轮不残留、仅主输入框生效', async () => {
  const { TaskProgressService, isRunningTaskPhase } = await importTs('src/core/task-progress.ts');
  const {
    detectHostComposerRunState,
    resolveEffectiveExecutionState
  } = await importTs('src/cdp-layer/execution-state.ts');

  const brainDir = mkdtempSync(join(tmpdir(), 'agy-prism-exec-state-'));
  try {
    const t0 = Date.parse('2026-11-29T15:50:00Z');
    const iso = (offsetSec) => new Date(t0 + offsetSec * 1000).toISOString();

    // 1. 工具返回 GENERIC|DONE 后模型深度思考间隙 + 服务端 RUN_STATE_RUNNING：绝不能闪断为 completed
    const cidRunning = 'conv-running-gap-001';
    const runningLogDir = join(brainDir, cidRunning, '.system_generated', 'logs');
    mkdirSync(runningLogDir, { recursive: true });
    writeFileSync(
      join(runningLogDir, 'transcript.jsonl'),
      [
        JSON.stringify({ step_index: 0, source: 'USER_EXPLICIT', type: 'USER_INPUT', status: 'DONE', created_at: iso(0) }),
        JSON.stringify({
          step_index: 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          status: 'DONE',
          created_at: iso(3),
          tool_calls: [{ name: 'run_command', args: { CommandLine: 'npm test' } }]
        }),
        JSON.stringify({ step_index: 2, source: 'MODEL', type: 'GENERIC', status: 'DONE', created_at: iso(25), content: 'ok' })
      ].join('\n') + '\n',
      'utf8'
    );

    const svc = new TaskProgressService(brainDir);
    const snapRunning = svc.getTaskProgress(cidRunning, { runState: 'RUN_STATE_RUNNING', nowMs: t0 + 95_000 });
    assert.ok(snapRunning);
    assert.equal(snapRunning.phase, 'thinking', '服务端 RUN_STATE_RUNNING 期间即使处于工具返回后的长思考间隙也必须保持 thinking');
    assert.equal(isRunningTaskPhase(snapRunning.phase), true);

    // 同一文件未变更但服务端切到 RUN_STATE_IDLE（用户手动暂停/停止）：缓存绝不能冻结旧 running 态
    const snapPausedAfterStop = svc.getTaskProgress(cidRunning, { runState: 'RUN_STATE_IDLE', nowMs: t0 + 96_000 });
    assert.ok(snapPausedAfterStop);
    assert.equal(snapPausedAfterStop.phase, 'paused', '同一 transcript 在服务端转为 IDLE 且无终态回复时必须立刻转为 paused，绝不复用缓存运行态');
    assert.equal(isRunningTaskPhase(snapPausedAfterStop.phase), false);

    // 离线无 runState 兜底时，推进 nowMs 超过超时窗口也不得被文件缓存永久锁死在运行态
    const snapOfflineTimeout = svc.getTaskProgress(cidRunning, { nowMs: t0 + 180_000 });
    assert.ok(snapOfflineTimeout);
    assert.equal(isRunningTaskPhase(snapOfflineTimeout.phase), false, '无 runState 兜底超时后必须退出运行态');

    // 2. 已暂停/结束的任务若遗留 update_steps=in_progress（类似真实暂停会话）：在 IDLE 下必须判为 paused 而非运行中
    const cidPausedSteps = 'conv-paused-steps-002';
    const pausedLogDir = join(brainDir, cidPausedSteps, '.system_generated', 'logs');
    mkdirSync(pausedLogDir, { recursive: true });
    writeFileSync(
      join(pausedLogDir, 'transcript.jsonl'),
      [
        JSON.stringify({ step_index: 0, source: 'USER_EXPLICIT', type: 'USER_INPUT', status: 'DONE', created_at: iso(0) }),
        JSON.stringify({
          step_index: 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          status: 'DONE',
          created_at: iso(5),
          tool_calls: [
            {
              name: 'update_steps',
              args: {
                steps: JSON.stringify([
                  { title: '写文档', status: 'done' },
                  { title: '派发 Codex 任务', status: 'in_progress' }
                ])
              }
            }
          ]
        }),
        JSON.stringify({
          step_index: 2,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          status: 'DONE',
          created_at: iso(20),
          content: '派发失败，已暂停等待你排查 ARC 后继续。'
        })
      ].join('\n') + '\n',
      'utf8'
    );
    const snapPausedSteps = svc.getTaskProgress(cidPausedSteps, { runState: 'RUN_STATE_IDLE', nowMs: t0 + 25_000 });
    assert.ok(snapPausedSteps);
    assert.equal(snapPausedSteps.phase, 'paused', '遗留 in_progress 且服务端 IDLE 的任务必须识别为 paused 而非运行中');
    assert.equal(isRunningTaskPhase(snapPausedSteps.phase), false);

    // 3. 多轮对话 USER_EXPLICIT 边界隔离：第 1 轮遗留的 in_progress 步骤绝不污染第 2 轮已完成的回复
    const cidMultiTurn = 'conv-multi-turn-003';
    const multiLogDir = join(brainDir, cidMultiTurn, '.system_generated', 'logs');
    mkdirSync(multiLogDir, { recursive: true });
    writeFileSync(
      join(multiLogDir, 'transcript.jsonl'),
      [
        JSON.stringify({ step_index: 0, source: 'USER_EXPLICIT', type: 'USER_INPUT', status: 'DONE', created_at: iso(0) }),
        JSON.stringify({
          step_index: 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          status: 'DONE',
          created_at: iso(5),
          tool_calls: [{ name: 'update_steps', args: { steps: JSON.stringify([{ title: '旧轮未完项', status: 'in_progress' }]) } }]
        }),
        JSON.stringify({ step_index: 2, source: 'USER_EXPLICIT', type: 'USER_INPUT', status: 'DONE', created_at: iso(100) }),
        JSON.stringify({
          step_index: 3,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          status: 'DONE',
          created_at: iso(110),
          content: '新的一轮已完整回答完毕。'
        })
      ].join('\n') + '\n',
      'utf8'
    );
    const snapMulti = svc.getTaskProgress(cidMultiTurn, { runState: 'RUN_STATE_IDLE', nowMs: t0 + 120_000 });
    assert.ok(snapMulti);
    assert.equal(snapMulti.phase, 'completed', '第 2 轮（USER_EXPLICIT 起点）应隔离第 1 轮遗留步骤并准确识别为 completed');
    assert.equal(snapMulti.totalSteps, 0);

    // 4. 权威执行态归并：宿主取消按钮 / Fiber / 服务端 runState 优先级、跨会话防串台、单次结束余晖与暂停静默退场
    const runningResolved = resolveEffectiveExecutionState({
      isNewChat: false,
      currentConversationId: cidRunning,
      payloadConversationId: cidRunning,
      host: { hasPrimaryComposer: true, hasCancelButton: true, fiberIsRunning: true, conversationId: cidRunning },
      serverRunState: 'RUN_STATE_IDLE',
      taskProgress: snapPausedAfterStop,
      previousRunning: true
    });
    assert.equal(runningResolved.isRunning, true);
    assert.equal(runningResolved.auroraState, 'working', '主输入框存在可见取消按钮时必须保持 Aurora working');

    const pausedOverride = resolveEffectiveExecutionState({
      isNewChat: false,
      currentConversationId: cidRunning,
      payloadConversationId: cidRunning,
      host: { hasPrimaryComposer: true, hasCancelButton: false, fiberIsRunning: false, conversationId: cidRunning },
      serverRunState: 'RUN_STATE_RUNNING',
      taskProgress: snapRunning,
      previousRunning: true
    });
    assert.equal(pausedOverride.isRunning, false, '宿主主输入框 isRunning=false 且无取消按钮时必须立刻停止运行态，不被过期遥测反压');
    assert.equal(pausedOverride.phase, 'paused');
    assert.equal(pausedOverride.auroraState, 'idle', '手动暂停/取消后 Aurora 必须退场为 idle，不得继续常亮或误播成功绿光');
    assert.equal(pausedOverride.didJustComplete, false);

    const completeEdge = resolveEffectiveExecutionState({
      isNewChat: false,
      currentConversationId: cidMultiTurn,
      payloadConversationId: cidMultiTurn,
      host: { hasPrimaryComposer: true, hasCancelButton: false, fiberIsRunning: false, conversationId: cidMultiTurn },
      serverRunState: 'RUN_STATE_IDLE',
      taskProgress: snapMulti,
      previousRunning: false,
      pendingEndTransition: true
    });
    assert.equal(completeEdge.didJustComplete, true);
    assert.equal(completeEdge.auroraState, 'success', '真实运行结束边沿应触发一次 success 余晖');

    const idleSteady = resolveEffectiveExecutionState({
      isNewChat: false,
      currentConversationId: cidMultiTurn,
      payloadConversationId: cidMultiTurn,
      host: { hasPrimaryComposer: true, hasCancelButton: false, fiberIsRunning: false, conversationId: cidMultiTurn },
      serverRunState: 'RUN_STATE_IDLE',
      taskProgress: snapMulti,
      previousRunning: false,
      pendingEndTransition: false
    });
    assert.equal(idleSteady.auroraState, 'idle', '空闲态后续轮询必须稳定保持 idle，绝不反复重燃余晖');

    const crossConvStale = resolveEffectiveExecutionState({
      isNewChat: false,
      currentConversationId: cidPausedSteps,
      payloadConversationId: cidRunning,
      host: { hasPrimaryComposer: true, hasCancelButton: false, fiberIsRunning: null },
      serverRunState: 'RUN_STATE_RUNNING',
      taskProgress: snapRunning,
      previousRunning: false
    });
    assert.equal(crossConvStale.isRunning, false, '切会话后迟到的旧会话 running 遥测必须被丢弃');
    assert.equal(crossConvStale.auroraState, 'idle');

    // 4.5 思考流式步 (status=8) 与等待活跃子代理协同：
    // 主会话 transcript 尚未落盘思考步，但 SQLite steps 尾部处于 status=8 -> 应精准识别为 thinking 且 thinkingActive=true
    const snapStreamThinking = svc.getTaskProgress(cidMultiTurn, {
      runState: 'RUN_STATE_IDLE',
      tailStep: { idx: 5, status: 8, stepType: 15, payloadLen: 980 },
      nowMs: t0 + 180_000
    });
    assert.equal(snapStreamThinking?.phase, 'thinking', 'SQLite 尾部流式思考步(status=8)应即时识别为 thinking');
    assert.equal(snapStreamThinking?.thinkingActive, true);

    // 主会话派发子代理后自身转 IDLE 且主输入框 fiberIsRunning=false，但有 2 个运行中子代理 -> 必须保持 running(waiting_subagent) 且不触发完成边沿
    const snapWaitingSubagent = svc.getTaskProgress(cidMultiTurn, {
      runState: 'RUN_STATE_IDLE',
      activeSubagentCount: 2,
      activeSubagentThinkingCount: 1,
      nowMs: t0 + 180_000
    });
    assert.equal(snapWaitingSubagent?.phase, 'waiting_subagent');
    assert.equal(snapWaitingSubagent?.activeSubagentCount, 2);
    assert.equal(snapWaitingSubagent?.thinkingActive, true);

    const subagentHolding = resolveEffectiveExecutionState({
      isNewChat: false,
      currentConversationId: cidMultiTurn,
      payloadConversationId: cidMultiTurn,
      host: { hasPrimaryComposer: true, hasCancelButton: false, fiberIsRunning: false, conversationId: cidMultiTurn },
      serverRunState: 'RUN_STATE_IDLE',
      taskProgress: snapWaitingSubagent,
      activeSubagentCount: 2,
      previousRunning: true
    });
    assert.equal(subagentHolding.isRunning, true, '存在运行中子代理时不得误判为已结束');
    assert.equal(subagentHolding.phase, 'waiting_subagent');
    assert.equal(subagentHolding.source, 'subagent_active');
    assert.equal(subagentHolding.didJustComplete, false, '子代理仍在运行时不得触发完成庆祝或假未读');
    assert.equal(subagentHolding.auroraState, 'working');

    // 5. DOM 探测：识别主输入框 input-cancel-button，严格忽略子代理标签页内的取消按钮
    const makeBtn = (testid, visible, inSubagent) => ({
      getBoundingClientRect: () => (visible ? { width: 28, height: 28, left: 0, top: 0, right: 28, bottom: 28 } : { width: 0, height: 0, left: 0, top: 0, right: 0, bottom: 0 }),
      closest: (sel) => (inSubagent && sel.includes('subagent-tab-conversation') ? {} : null),
      getAttribute: (k) => (k === 'data-testid' ? testid : null)
    });
    const subagentComposer = {
      classList: { contains: (c) => c === 'surface-composer-card' },
      closest: (sel) => (sel.includes('subagent-tab-conversation') ? {} : null),
      getBoundingClientRect: () => ({ width: 500, height: 80, left: 600, top: 700, right: 1100, bottom: 780 }),
      querySelectorAll: () => [makeBtn('input-cancel-button', true, true)]
    };
    const mainComposerIdle = {
      classList: { contains: (c) => c === 'surface-composer-card' },
      closest: () => null,
      getBoundingClientRect: () => ({ width: 640, height: 86, left: 260, top: 700, right: 900, bottom: 786 }),
      querySelectorAll: () => [],
      '__reactFiber$test': {
        memoizedProps: { isRunning: false, cancelInvocation: () => {}, cascadeId: cidPausedSteps },
        return: null
      }
    };
    const prevWin = globalThis.window;
    globalThis.window = {
      innerWidth: 1280,
      innerHeight: 900,
      getComputedStyle: () => ({ display: 'flex', visibility: 'visible', opacity: '1' })
    };
    try {
      const probeIdle = detectHostComposerRunState({
        querySelectorAll: () => [subagentComposer, mainComposerIdle]
      });
      assert.equal(probeIdle.hasPrimaryComposer, true);
      assert.equal(probeIdle.hasCancelButton, false, '不得把子代理侧栏的取消按钮误判为主对话运行中');
      assert.equal(probeIdle.fiberIsRunning, false);
      assert.equal(probeIdle.conversationId, cidPausedSteps);

      mainComposerIdle.querySelectorAll = () => [makeBtn('input-cancel-button', true, false)];
      mainComposerIdle['__reactFiber$test'].memoizedProps.isRunning = true;
      const probeRunning = detectHostComposerRunState({
        querySelectorAll: () => [subagentComposer, mainComposerIdle]
      });
      assert.equal(probeRunning.hasCancelButton, true, '必须准确识别 Antigravity 主输入框的 data-testid="input-cancel-button"');
      assert.equal(probeRunning.fiberIsRunning, true);
    } finally {
      if (prevWin === undefined) delete globalThis.window;
      else globalThis.window = prevWin;
    }
  } finally {
    rmSync(brainDir, { recursive: true, force: true });
  }
});

test('用量弹框本会话拆解：左右双栏避免上下文解剖台分类清单被纵向压缩，窄容器自动单列保底', async () => {
  const { renderPopoverBodyHtml, buildStandalonePopoverCss } = await importTs('src/cdp-layer/popover-views.ts');
  const css = buildStandalonePopoverCss(false, 'usage', 'crystal');

  assert.match(css, /\.cv-panel\s*\{[\s\S]*container:\s*cv-panel \/ inline-size;/, '弹窗容器应建立 inline-size 容器查询上下文');
  assert.match(
    css,
    /\.cv-session-stack\s*\{[\s\S]*min-height:\s*184px;[\s\S]*display:\s*grid;[\s\S]*grid-template-columns:\s*minmax\(212px,\s*228px\)\s+minmax\(0,\s*1fr\);[\s\S]*grid-template-rows:\s*minmax\(0,\s*1fr\);/,
    '本会话拆解应采用左右双栏定行网格并设置最小高度，避免上下堆叠挤压分类清单'
  );
  assert.match(
    css,
    /\.cv-cat-list\s*\{[\s\S]*flex:\s*1 1 0;[\s\S]*min-height:\s*0;[\s\S]*overflow-y:\s*auto;[\s\S]*scrollbar-gutter:\s*stable;/,
    '分类清单应占满右栏剩余高度并启用稳定滚动条槽'
  );
  assert.match(
    css,
    /@container cv-panel \(inline-size < 470px\)\s*\{[\s\S]*\.cv-session-stack > \.cv-card-grow\s*\{[\s\S]*min-height:\s*180px;/,
    '窄容器回退单列时应为分类清单保底最小可视高度'
  );

  const nowMs = Date.now();
  const categories = Array.from({ length: 8 }, (_, idx) => ({
    key: `cat-${idx}`,
    label: idx === 0 ? 'System Prompt' : `Context Segment ${idx + 1}`,
    tokens: (idx + 1) * 3500,
    percent: Number((((idx + 1) / 36) * 100).toFixed(1)),
    children: idx === 1 ? [{ label: 'AGENTS.md', tokens: 2400 }, { label: 'SKILL.md', tokens: 1800 }] : []
  }));
  const html = renderPopoverBodyHtml({
    kind: 'usage',
    isDark: false,
    themeMode: 'crystal',
    session: {
      conversationId: 'session-breakdown-layout',
      title: '双栏拆解布局测试',
      modelName: 'Gemini 4 Neon',
      generationCount: 33,
      contextUsedTokens: 224200,
      contextMaxTokens: 512000,
      contextUsagePercent: 43.8,
      totalInputTokens: 292200,
      totalCacheReadTokens: 4720000,
      totalOutputTokens: 54500,
      totalThinkingTokens: 29500,
      cacheHitRate: 94.2,
      estimatedCostUsd: 1.5,
      compactionCount: 0,
      recentTurns: [],
      allTurns: [
        {
          idx: 1,
          timestampMs: nowMs - 120_000,
          modelName: 'Gemini 4 Neon',
          inputTokens: 100000,
          cacheReadTokens: 2000000,
          outputTokens: 25000,
          thinkingTokens: 12000,
          usedTokens: 150000,
          deltaTokens: 150000,
          cacheHitRate: 95.2,
          costUsd: 0.7,
          tps: 105,
          status: 'ok'
        },
        {
          idx: 2,
          timestampMs: nowMs,
          modelName: 'Gemini 4 Neon',
          inputTokens: 192200,
          cacheReadTokens: 2720000,
          outputTokens: 29500,
          thinkingTokens: 17500,
          usedTokens: 224200,
          deltaTokens: 74200,
          cacheHitRate: 93.4,
          costUsd: 0.8,
          tps: 112,
          status: 'ok'
        }
      ],
      categories
    },
    quotaGroups: [],
    quotaState: 'ok',
    modelLabel: 'Gemini 4 Neon',
    vizStyle: 'prism',
    subTrack: 'comp',
    trendMode: 'total',
    speedChart: 'line',
    heatmapMetric: 'tokens',
    usageFilter: 'all',
    usageView: 'session',
    compactNotice: ''
  });

  assert.match(html, /class="cv-card cv-session-summary"/, '左栏 Token 构成卡应挂载 cv-session-summary 样式');
  assert.match(html, /class="cv-donut-head"/, '左栏顶部应并排展示环形图与缓存命中省费卡');
  assert.match(html, /✦ 缓存命中 94\.2%/, '应保留缓存命中率展示');
  assert.match(html, /上下文解剖台 · 分类清单/, '右栏应渲染上下文解剖台分类清单');
  assert.match(html, /8 类 · 224\.2K/, '应显示完整分类数量与总量');
  assert.equal((html.match(/class="cv-cat-item"/g) ?? []).length, 8, '应完整渲染全部 8 个分类条目');
  assert.match(html, /class="cv-cat-lbl">System Prompt<\/span>/, '分类名称应使用防挤压截断容器');
});
