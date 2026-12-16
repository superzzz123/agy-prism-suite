import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

async function importTsModule(relPath) {
  const dir = mkdtempSync(join(tmpdir(), 'agy-compat-v241-'));
  const outFile = join(dir, 'mod.mjs');
  await build({
    entryPoints: [join(rootDir, relPath)],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: outFile
  });
  const mod = await import(pathToFileURL(outFile).href);
  return { mod, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

test('P0-1 v2.41.1 新对话页展开右侧 Side Panel：舞台水平边界扣减与防误判', async () => {
  const { mod: homeMod, cleanup: cleanHome } = await importTsModule('src/cdp-layer/home-studio.ts');
  const { mod: selMod, cleanup: cleanSel } = await importTsModule('src/cdp-layer/host-selectors.ts');
  try {
    assert.ok(selMod.HOST_SELECTORS.sidePanelContainer, '必须登记 sidePanelContainer 锚点');
    const sel = selMod.buildHostSelector('sidePanelContainer');
    assert.match(sel, /data-side-panel-focus-scope="true"/);
    assert.match(sel, /overview-panel/);

    // 场景 1：无 conversation-view 回退分支，左侧栏 240px + 右侧 Side Panel 从 x=960 展开（总宽 1440）
    const fallbackWithRight = homeMod.resolveHomeStageHorizontalBounds({
      viewportWidth: 1440,
      composerRect: { left: 340, right: 860 },
      convViewRect: null,
      leftSidebarRect: { right: 240, width: 240 },
      rightSidePanelRects: [{ left: 960, width: 480, height: 820 }]
    });
    assert.deepEqual(fallbackWithRight, { stageLeft: 240, stageWidth: 720 });

    // 场景 2：有 conversation-view 但右侧 Side Panel 以覆层叠进右半区
    const overlayRight = homeMod.resolveHomeStageHorizontalBounds({
      viewportWidth: 1440,
      composerRect: { left: 300, right: 780 },
      convViewRect: { left: 240, width: 1200, height: 860 },
      leftSidebarRect: null,
      rightSidePanelRects: [{ left: 900, width: 520, height: 800 }]
    });
    assert.deepEqual(overlayRight, { stageLeft: 240, stageWidth: 660 });

    // 场景 3：忽略小尺寸气泡或压在输入框左侧的非右侧元素，不误裁剪
    const ignoreNoise = homeMod.resolveHomeStageHorizontalBounds({
      viewportWidth: 1440,
      composerRect: { left: 420, right: 980 },
      convViewRect: null,
      leftSidebarRect: { right: 240, width: 240 },
      rightSidePanelRects: [
        { left: 1020, width: 120, height: 80 },
        { left: 260, width: 300, height: 600 }
      ]
    });
    assert.deepEqual(ignoreNoise, { stageLeft: 240, stageWidth: 1200 });

    // 源码与构建产物接线核验
    const clientSrc = readFileSync(join(rootDir, 'src/cdp-layer/injected-client.ts'), 'utf8');
    assert.match(clientSrc, /resolveHomeStageHorizontalBounds/);
    assert.match(clientSrc, /observedStageContainers/);
  } finally {
    cleanHome();
    cleanSel();
  }
});

test('P0-2 原生 Context/Quota 指示器（含 v2.41 企业版）：缩放保降档、选择器扩充与顶部胶囊避让', async () => {
  const { mod: uxMod, cleanup: cleanUx } = await importTsModule('src/cdp-layer/ux-polish.ts');
  const { mod: selMod, cleanup: cleanSel } = await importTsModule('src/cdp-layer/host-selectors.ts');
  const { mod: compMod, cleanup: cleanComp } = await importTsModule('src/cdp-layer/composer-enhancements.ts');
  try {
    // 1. 缩放宽屏/中屏时原生指示器存在必须保持降档（不再被 ResizeObserver 刷回 full）
    assert.equal(uxMod.resolveBarDensity(760), 'full');
    assert.equal(uxMod.resolveBarDensity(760, { nativeIndicatorActive: true }), 'compact');
    assert.equal(uxMod.resolveBarDensity(520), 'compact');
    assert.equal(uxMod.resolveBarDensity(520, { nativeIndicatorActive: true }), 'icons');
    assert.equal(uxMod.resolveBarDensity(320, { nativeIndicatorActive: true }), 'minimal');

    // 2. 企业版 v2.41 context-window-indicator 选择器覆盖
    const indSel = selMod.buildHostSelector('nativeContextIndicator');
    assert.match(indSel, /context-window-indicator/);
    assert.match(indSel, /composer-context-window/);

    // 3. 分支胶囊避让输入框上沿原生指示器（宽裕右移、窄屏上抬）
    const composerRect = { left: 300, top: 600, right: 900, width: 600 };
    assert.deepEqual(
      compMod.computeBranchPillPosition(composerRect, null),
      { left: 312, top: 574 }
    );
    const shiftedRight = compMod.computeBranchPillPosition(composerRect, {
      left: 306, top: 574, right: 440, bottom: 596
    });
    assert.deepEqual(shiftedRight, { left: 448, top: 574 });
    const shiftedUp = compMod.computeBranchPillPosition(
      { left: 300, top: 600, right: 560, width: 260 },
      { left: 306, top: 574, right: 450, bottom: 596 }
    );
    assert.deepEqual(shiftedUp, { left: 312, top: 550 });

    // 4. applyBarDensity 内部直接消费 barHost.dataset.nativeIndicator
    const clientSrc = readFileSync(join(rootDir, 'src/cdp-layer/injected-client.ts'), 'utf8');
    assert.match(clientSrc, /const nativeIndicatorActive = barHost\.dataset\.nativeIndicator === '1';\s*const nextDensity = resolveBarDensity\(w, \{ nativeIndicatorActive \}\);/);
  } finally {
    cleanUx();
    cleanSel();
    cleanComp();
  }
});

test('P0-3 官方插件主题覆盖层（overlay）探测、自动礼让与暗亮亮度兜底', async () => {
  const { mod: fxMod, cleanup } = await importTsModule('src/cdp-layer/prism-fx.ts');
  try {
    // 1. 透明背景不得误判成纯黑，十六进制与 rgb 亮度准确计算
    assert.equal(fxMod.parseCssColorLuminance('rgba(0, 0, 0, 0)'), null);
    assert.equal(fxMod.parseCssColorLuminance('transparent'), null);
    assert.ok(fxMod.parseCssColorLuminance('#f8fafc') > 200);
    assert.ok(fxMod.parseCssColorLuminance('#0b0f17') < 30);

    // 2. 探测宿主 <head> 内的插件主题覆盖层，同时忽略 agy-prism-* 自身样式
    const fakeDoc = {
      documentElement: { getAttribute: () => null },
      body: { getAttribute: () => null },
      head: {
        children: [
          { tagName: 'STYLE', id: 'agy-prism-l2-style', textContent: ':root { --background: #111; }', hasAttribute: () => false, getAttribute: () => null },
          { tagName: 'STYLE', id: 'plugin-theme-overlay', textContent: ':root { --background: #f5f7fb; }', hasAttribute: () => false, getAttribute: () => null }
        ]
      }
    };
    const detected = fxMod.detectHostPluginThemeOverlay(fakeDoc);
    assert.deepEqual(detected, { active: true, mode: 'light' });

    // 3. 仅有 Prism 自身样式时不得误判为宿主覆盖层
    const onlyPrismDoc = {
      documentElement: { getAttribute: () => null },
      body: { getAttribute: () => null },
      head: {
        children: [
          { tagName: 'STYLE', id: 'agy-prism-l2-style', textContent: ':root { --background: #111; }', hasAttribute: () => false, getAttribute: () => null }
        ]
      }
    };
    assert.deepEqual(fxMod.detectHostPluginThemeOverlay(onlyPrismDoc), { active: false, mode: null });

    // 4. 覆盖层只改变量不改 body.theme-dark 类时，按覆盖层亮度正确判为浅色防反色
    assert.equal(
      fxMod.resolveHostColorDarkness({
        bodyClasses: ['theme-dark'],
        computedBgVar: '#f8fafc',
        pluginOverlay: { active: true, mode: null }
      }),
      false
    );
    // 覆盖层显式声明 light 模式时优先采用
    assert.equal(
      fxMod.resolveHostColorDarkness({
        bodyClasses: ['theme-dark'],
        pluginOverlay: { active: true, mode: 'light' }
      }),
      false
    );
    // 无覆盖层时维持原有 body 类优先级
    assert.equal(
      fxMod.resolveHostColorDarkness({
        bodyClasses: ['theme-dark'],
        computedBgColor: 'rgba(0, 0, 0, 0)',
        pluginOverlay: { active: false, mode: null }
      }),
      true
    );

    // 5. injected-client 已接入 headThemeObs 并在检测到覆盖层时礼让为 host 通道
    const clientSrc = readFileSync(join(rootDir, 'src/cdp-layer/injected-client.ts'), 'utf8');
    assert.match(clientSrc, /detectHostPluginThemeOverlay/);
    assert.match(clientSrc, /headThemeObs\.observe\(document\.head, \{ childList: true \}\)/);
  } finally {
    cleanup();
  }
});

test('P0-4 v2.40.1/v2.41.1 SQLite 减写延迟落盘：单轮统计微标阶梯重试与命中即停', async () => {
  const { mod: statsMod, cleanup } = await importTsModule('src/cdp-layer/turn-stats-badge.ts');
  try {
    let probes = 0;
    const sched = new statsMod.TurnStatsFlushRetryScheduler(() => {
      probes += 1;
    }, [15, 45, 90]);

    const baseTurn = [{ turnIndex: 1, endMs: 1000, totalTokens: 500, subagentCount: 0 }];
    sched.arm('conv-a', baseTurn);
    assert.equal(sched.isArmed(), true);

    // 收到相同数据不取消，等待第 1 次探测
    assert.equal(sched.notifyTelemetry('conv-a', baseTurn), false);
    await new Promise((r) => setTimeout(r, 28));
    assert.equal(probes, 1, '首次延迟后应触发第 1 次探测');
    assert.equal(sched.isArmed(), true);

    // 新一轮已落盘到达后应立即取消后续 2 次探测
    const nextTurns = [...baseTurn, { turnIndex: 2, endMs: 2500, totalTokens: 1200, subagentCount: 1 }];
    assert.equal(sched.notifyTelemetry('conv-a', nextTurns), true);
    assert.equal(sched.isArmed(), false);
    await new Promise((r) => setTimeout(r, 85));
    assert.equal(probes, 1, '命中落盘后不得再触发多余探测');

    // 切换会话时必须立即取消
    sched.arm('conv-a', nextTurns);
    sched.notifyTelemetry('conv-b', []);
    assert.equal(sched.isArmed(), false);
    sched.cancel();

    const clientSrc = readFileSync(join(rootDir, 'src/cdp-layer/injected-client.ts'), 'utf8');
    assert.match(clientSrc, /TurnStatsFlushRetryScheduler/);
    assert.match(clientSrc, /turnStatsFlushRetry\.arm\(/);
    assert.match(clientSrc, /turnStatsFlushRetry\.notifyTelemetry\(/);
  } finally {
    cleanup();
  }
});

test('P1-1 v2.41.1 手动刷新套餐/配额控件识别、长按守卫子按钮放行与模型页脚槽位加固', async () => {
  const { mod: selMod, cleanup } = await importTsModule('src/cdp-layer/host-selectors.ts');
  try {
    const mkBtn = ({ testid = '', aria = '', title = '', text = '', inContext = false, inPrism = false } = {}) => {
      const btn = {
        tagName: 'BUTTON',
        textContent: text,
        getAttribute: (k) => (k === 'data-testid' ? testid : k === 'aria-label' ? aria : k === 'title' ? title : null),
        closest(sel) {
          if (sel.includes('agy-prism')) return inPrism ? {} : null;
          if (sel.includes('button')) return btn;
          if (sel.includes('quota') || sel.includes('portal')) return inContext ? {} : null;
          return null;
        }
      };
      return btn;
    };

    assert.equal(selMod.isHostQuotaRefreshControl(mkBtn({ testid: 'refresh-quota-button' })), true);
    assert.equal(selMod.isHostQuotaRefreshControl(mkBtn({ aria: 'Refresh plan and quota' })), true);
    assert.equal(selMod.isHostQuotaRefreshControl(mkBtn({ text: '刷新套餐' })), true);
    assert.equal(selMod.isHostQuotaRefreshControl(mkBtn({ text: 'Refresh', inContext: true })), true);
    assert.equal(selMod.isHostQuotaRefreshControl(mkBtn({ text: 'Refresh', inContext: false })), false, '非配额/设置区的普通刷新按钮不得误触发');
    assert.equal(selMod.isHostQuotaRefreshControl(mkBtn({ aria: 'Refresh quota', inPrism: true })), false, '必须排除插件自身按钮防循环触发');

    const clientSrc = readFileSync(join(rootDir, 'src/cdp-layer/injected-client.ts'), 'utf8');
    assert.match(clientSrc, /isHostQuotaRefreshControl/);
    assert.match(clientSrc, /innerBtn && innerBtn !== btn && btn\.contains\(innerBtn\)/);
    const barSrc = readFileSync(join(rootDir, 'src/cdp-layer/codex-effort-bar.ts'), 'utf8');
    assert.match(barSrc, /檢視用量/);
    assert.match(barSrc, /Refresh\\s\+\(\?:plan\|quota\)/);
  } finally {
    cleanup();
  }
});

test('P1-3 v2.41.1 内联交互组件保护、插件卡片链接放行与低开销模态弹窗属性观察', async () => {
  const { mod: ctxMod, cleanup: cleanCtx } = await importTsModule('src/cdp-layer/context-menus.ts');
  const { mod: turboMod, cleanup: cleanTurbo } = await importTsModule('src/cdp-layer/dom-turbo.ts');
  try {
    // 1. 插件卡片与内联交互组件内的链接不得被 linkInterceptor 劫持
    const mkLinkNode = (wrapperSelectorHit) => ({
      nodeType: 1,
      tagName: 'A',
      getAttribute: (k) => (k === 'href' ? 'https://antigravity.google/plugins/example' : null),
      closest(sel) {
        if (sel === 'a[href]') return this;
        if (sel.includes('plugin-card') && wrapperSelectorHit === 'plugin-card') return {};
        if (sel.includes('inline-widget') && wrapperSelectorHit === 'inline-widget') return {};
        if (sel.includes('conversation-view') && wrapperSelectorHit === 'conversation-view') return {};
        return null;
      }
    });
    assert.equal(ctxMod.extractConversationUrlAtPoint(mkLinkNode('plugin-card'), 10, 10, {}), null, '插件卡片链接须交由宿主弹窗打开');
    assert.equal(ctxMod.extractConversationUrlAtPoint(mkLinkNode('inline-widget'), 10, 10, {}), null, '内联交互组件链接须放行');
    assert.equal(
      ctxMod.extractConversationUrlAtPoint(mkLinkNode('conversation-view'), 10, 10, {}),
      'https://antigravity.google/plugins/example',
      '普通对话链接保持正常拦截'
    );

    // 2. DomTurbo 历史折叠保护内联交互组件，且观察器包含 aria-modal/data-open/hidden 低频开关属性
    const turboSrc = readFileSync(join(rootDir, 'src/cdp-layer/dom-turbo.ts'), 'utf8');
    assert.match(turboSrc, /attributeFilter:\s*\['open',\s*'aria-modal',\s*'data-open',\s*'hidden'\]/);
    assert.match(turboSrc, /INLINE_WIDGET_PROTECTED_SELECTOR/);
    assert.ok(typeof turboMod.DomTurboController === 'function');

    // 3. 右键菜单放行内联交互组件（保留 Add to Chat 等原生交互）
    const ctxSrc = readFileSync(join(rootDir, 'src/cdp-layer/context-menus.ts'), 'utf8');
    assert.match(ctxSrc, /inline-widget[\s\S]*agent-embed/);
  } finally {
    cleanCtx();
    cleanTurbo();
  }
});

test('P1-2 v2.41.1 及 v2.38–v2.40 简繁宿主汉化词条完整对齐', async () => {
  const { mod: regMod, cleanup } = await importTsModule('src/i18n/registry.ts');
  try {
    const zhCN = regMod.getLocalePack('zh-CN');
    const zhTW = regMod.getLocalePack('zh-TW');
    const pairs = [
      ['Refresh plan and quota', '刷新套餐与配额', '重新整理方案與配額'],
      ['Plan updated', '套餐已更新', '方案已更新'],
      ['Reveal', '在文件管理器中显示', '在檔案管理員中顯示'],
      ['Continue with Google Drive', '使用 Google 云端硬盘继续', '使用 Google 雲端硬碟繼續'],
      ['MCP Store', 'MCP 商店', 'MCP 商店'],
      ['Allowed by organization', '组织已允许', '組織已允許'],
      ['Blocked by organization', '已被组织禁用', '已被組織停用'],
      ['Context window indicator', '上下文窗口指示器', '上下文視窗指示器'],
      ['Open Browser', '打开内置浏览器', '開啟內建瀏覽器'],
      ['Hide name and email', '隐藏姓名和邮箱', '隱藏姓名與電子郵件'],
      ['Hide snow', '隐藏雪花', '隱藏雪花'],
      ['Theme overlay', '主题覆盖层', '主題覆蓋層'],
      ['Add to Chat', '添加到对话', '加入對話'],
      ['Refresh quota and credits data', '刷新配额与积分数据', '重新整理配額與點數資料']
    ];
    for (const [enText, expectCn, expectTw] of pairs) {
      assert.equal(regMod.translateHostText(enText, zhCN), expectCn, `zh-CN 缺失或不一致: ${enText}`);
      assert.equal(regMod.translateHostText(enText, zhTW), expectTw, `zh-TW 缺失或不一致: ${enText}`);
    }
  } finally {
    cleanup();
  }
});
