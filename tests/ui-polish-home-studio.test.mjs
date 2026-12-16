import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

async function importTs(relPath) {
  const result = await esbuild.build({
    entryPoints: [join(ROOT, relPath)],
    bundle: true,
    platform: 'node',
    format: 'esm',
    external: ['node:sqlite'],
    write: false
  });
  const code = result.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

test('1. 弹出菜单退让防穿透与清晰高对比选中高亮门禁', async () => {
  const { buildFullHostThemeCss } = await importTs('src/cdp-layer/prism-fx.ts');
  const { buildMenuCss } = await importTs('src/cdp-layer/context-menus.ts');
  const { PRISM_THEME_IDS } = await importTs('src/shared/theme-ids.ts');

  const parseHex = (hex) => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16)
  ];
  const colorDelta = (a, b) => {
    const [r1, g1, b1] = parseHex(a);
    const [r2, g2, b2] = parseHex(b);
    return Math.abs(r1 - r2) + Math.abs(g1 - g2) + Math.abs(b1 - b2);
  };

  for (const theme of PRISM_THEME_IDS) {
    if (theme === 'host') continue;
    const css = buildFullHostThemeCss(theme, 'prism', true);
    const popoverHex = css.match(/--popover:\s*(#[0-9a-f]{6})\s*!important;/i)?.[1];
    const secondaryHex = css.match(/--secondary:\s*(#[0-9a-f]{6})\s*!important;/i)?.[1];
    const accentHex = css.match(/--accent:\s*(#[0-9a-f]{6})\s*!important;/i)?.[1];
    assert.ok(popoverHex, `${theme} 必须声明实底 --popover`);
    assert.match(css, /--popover-foreground:\s*#[0-9a-f]{6}\s*!important;/i, `${theme} 必须声明 --popover-foreground`);
    assert.ok(secondaryHex, `${theme} 必须声明 --secondary`);
    assert.ok(accentHex, `${theme} 必须声明 --accent`);
    assert.ok(
      colorDelta(popoverHex, secondaryHex) >= 20,
      `${theme} 的 --secondary (${secondaryHex}) 与弹框底色 --popover (${popoverHex}) 对比过低，会导致原生 .bg-secondary 选中行不可见`
    );
    assert.ok(
      colorDelta(popoverHex, accentHex) >= 20,
      `${theme} 的 --accent (${accentHex}) 与弹框底色 --popover (${popoverHex}) 对比过低，会导致悬停/高亮项不可见`
    );
  }

  const menuCssDark = buildMenuCss('obsidian', true, 'prism');
  const menuCssLight = buildMenuCss('crystal', false, 'prism');
  assert.match(menuCssDark, /button\.item:hover,\s*button\.item\.is-sub-open,\s*button\.item:focus-visible/, '自建菜单应覆盖 hover/展开/键盘聚焦态');
  assert.match(menuCssDark, /inset 0 0 0 1px /, '自建菜单高亮应带 1px 细描边');
  assert.match(menuCssLight, /inset 0 0 0 1px /, '浅色主题自建菜单高亮应带 1px 细描边');
  assert.doesNotMatch(menuCssDark, /inset (?:2\.5|3)px 0 0 /, '自建菜单不应再叠加左侧竖直强调条');
  assert.doesNotMatch(menuCssLight, /inset (?:2\.5|3)px 0 0 /, '浅色主题自建菜单不应再叠加左侧竖直强调条');

  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');
  const fxSrc = readFileSync(join(ROOT, 'src/cdp-layer/prism-fx.ts'), 'utf8');
  const polishSrc = readFileSync(join(ROOT, 'src/cdp-layer/host-surface-polish.ts'), 'utf8');
  const distClient = readFileSync(join(ROOT, 'dist/cdp-client.js'), 'utf8');

  assert.match(
    clientSrc,
    /\[data-radix-popper-content-wrapper\]\s*\[data-state="open"\]:not\(\[role="menuitem"\]\)/,
    '不得把展开态菜单项误刷成与面板相同的实底背景'
  );
  assert.match(
    clientSrc,
    /\[role="menu"\]\s*\[role="menuitem"\]:not\(\[aria-disabled="true"\]\):not\(\[data-disabled\]\):hover/,
    '应为宿主原生菜单项提供清晰悬停与展开态高亮规则'
  );
  assert.match(
    clientSrc,
    /\[id\^="typeahead-item-"\]\[role="option"\]\[aria-selected="true"\]/,
    '应为斜杠/技能/@提及 Typeahead 选中项提供高对比高亮'
  );
  assert.match(
    clientSrc,
    /\[id\^="typeahead-item-"\]\[aria-selected="true"\]\s*\.w-full\.bg-secondary/,
    '必须清除 Typeahead 选中项内层 .bg-secondary 实色遮挡以透出外层高亮'
  );
  assert.match(
    clientSrc,
    /\[id\^="typeahead-item-"\]\[role="option"\]\[aria-selected="false"\]:hover/,
    'Typeahead 未选中项在鼠标静置悬停时应降级为轻柔底色，避免与键盘选中项双高亮混淆'
  );
  assert.doesNotMatch(clientSrc, /inset (?:2\.5|3)px 0 0 /, '原生菜单/补全项/侧栏行不应再叠加左侧竖直强调条');
  assert.doesNotMatch(polishSrc, /inset (?:2\.5|3)px 0 0 |conversation-row-sidebar"\]\[aria-current="page"\]::before/, '精修层侧栏行不应再叠加左侧竖直强调条');
  assert.doesNotMatch(polishSrc, /conversation-row-sidebar"\]:hover|conversation-row-sidebar"\]\[aria-current="page"\]/, '精修层不得与统一样式重复覆盖原生会话行背景与描边');
  assert.match(polishSrc, /conversation-row-sidebar"\]\[data-subagent="true"\]::after/, '精修层应保留原生侧栏子代理轻标识');
  assert.match(clientSrc, /buildNativeSidebarRowCss\(/, 'injected-client 原生会话行样式应复用 prism-fx 统一真源');
  assert.match(fxSrc, /scanVisibleOverlayPortals/, 'PrismInteractiveFx 应具备活跃弹层扫描与退让机制');
  assert.match(fxSrc, /\[data-mention-menu\]/, '弹层扫描应识别斜杠/提及补全菜单以防光学层与桌宠穿透');
  assert.match(fxSrc, /if \(!overlaySuppressed && this\.pointerOpacity > 0\.02 && this\.cachedRects\.length > 0\)/, '弹层打开时禁止透画背后侧栏卡片边框');
  const rectsBlock = fxSrc.slice(fxSrc.indexOf('private refreshTargetRects()'), fxSrc.indexOf('private ensureRunning()'));
  assert.doesNotMatch(rectsBlock, /conversation-row-sidebar/, '侧栏对话列表不得再由鼠标特效绘制背后边框线条');
  assert.doesNotMatch(rectsBlock, /user-message/, '用户消息外层容器不得再由鼠标特效绘制整行大框扫光');
  assert.match(rectsBlock, /conversation-list-sidebar/, '应主动排除侧边栏容器内部元素');
  assert.ok(distClient.includes('data-popup-open'), '构建产物应包含原生菜单项展开态高亮规则');
  assert.ok(distClient.includes('typeahead-item-'), '构建产物应包含斜杠/提及 Typeahead 选中高亮规则');
  const distPolishStart = distClient.indexOf('Smoked Obsidian 纯 CSS 组件精修层');
  const distPolishEnd = distClient.indexOf('prefers-reduced-motion: reduce', distPolishStart);
  assert.ok(distPolishStart > 0 && distPolishEnd > distPolishStart, '构建产物应包含宿主组件精修 CSS 区块');
  const distPolishBlock = distClient.slice(distPolishStart, distPolishEnd);
  assert.doesNotMatch(distPolishBlock, /\[data-testid="worked-for-collapsible"\]/, '构建产物精修层不得对 worked-for-collapsible 注入外边框');
  assert.doesNotMatch(distPolishBlock, /\[data-testid="step-plan-chip"\]\s*\{[^}]*border-color:/, '构建产物 step-plan-chip 不应残留无效 border-color 声明');
});

test('2. 选择模型与思考弹窗置前：桌宠与分支胶囊安全层级退让单测', async () => {
  const { computeSafeMascotZIndex } = await importTs('src/cdp-layer/prism-mascot.ts');

  const noOverlay = computeSafeMascotZIndex(0, { hasActiveOverlay: false, minOverlayZ: null, hasZeroOrAutoOverlay: false });
  assert.equal(noOverlay.zIndex, 19);
  assert.equal(noOverlay.hideForZeroOverlay, false);

  const highPortal = computeSafeMascotZIndex(10, { hasActiveOverlay: true, minOverlayZ: 50, hasZeroOrAutoOverlay: false });
  assert.ok(highPortal.zIndex < 50 && highPortal.zIndex >= 19, `应在 composer 之上且低于 z-50 弹窗，实际 ${highPortal.zIndex}`);
  assert.equal(highPortal.hideForZeroOverlay, false);

  const lowPortal = computeSafeMascotZIndex(10, { hasActiveOverlay: true, minOverlayZ: 12, hasZeroOrAutoOverlay: false });
  assert.equal(lowPortal.zIndex, 11, '低于基准层的弹窗应把桌宠压到 minOverlayZ - 1');
  assert.equal(lowPortal.hideForZeroOverlay, false);

  const autoPortal = computeSafeMascotZIndex(10, { hasActiveOverlay: true, minOverlayZ: null, hasZeroOrAutoOverlay: true });
  assert.equal(autoPortal.zIndex, 0);
  assert.equal(autoPortal.hideForZeroOverlay, true, '根层 auto/0 弹窗应触发重叠平滑退让隐匿');

  const mascotSrc = readFileSync(join(ROOT, 'src/cdp-layer/prism-mascot.ts'), 'utf8');
  const branchSrc = readFileSync(join(ROOT, 'src/cdp-layer/composer-enhancements.ts'), 'utf8');
  assert.ok(!mascotSrc.includes('z-index:2147482600'), '桌宠主容器不得再写死超高 z-index:2147482600');
  assert.match(mascotSrc, /data-overlay-behind="1"/, '弹层重叠时桌宠应关闭热区避免拦截点击');
  assert.ok(!branchSrc.includes('z-index:2147482410'), '分支/草稿胶囊应同步降层避免遮挡模型弹窗');
});

test('3. 思考等级切换条上下结构与加高轨道门禁', async () => {
  const barSrc = readFileSync(join(ROOT, 'src/cdp-layer/codex-effort-bar.ts'), 'utf8');
  const distClient = readFileSync(join(ROOT, 'dist/cdp-client.js'), 'utf8');

  assert.match(barSrc, /\.cm-wrap\s*\{[\s\S]*flex-direction:\s*column;/, '思考等级条应采用上下纵向布局');
  assert.match(barSrc, /class="cm-head"[\s\S]*class="cm-label"[\s\S]*class="cm-level-text"/, '上方应承载小字思考标题与当前级别按钮');
  assert.match(barSrc, /--track-h:\s*24px;[\s\S]*--thumb-size:\s*26px;/, '下方切换条应采用 24px 饱满轨道与 26px 滑块');
  assert.ok(distClient.includes('cm-head') && distClient.includes('--track-h: 24px') || distClient.includes('--track-h:24px'), '构建产物应包含上下结构与 24px 轨道');
});

test('4. 新建对话空白页光学 Studio 工作台：无背景画布与切 Tab 尺寸恒定门禁', async () => {
  const {
    HOME_STUDIO_HOST_ID,
    HOME_STUDIO_NATIVE_HIDDEN_ATTR,
    buildHomeStudioCss,
    collectNativeHomeWelcomeTargets,
    computeHomeStudioLayoutMetrics,
    formatCompactCost,
    formatCompactTokens,
    formatDateBadge,
    formatTokenBookMetaphor,
    isBlankNewConversationStage,
    isUntitledConversationTitle,
    resolveTimeGreeting
  } = await importTs('src/cdp-layer/home-studio.ts');
  const { resolveAccentPalette, resolveLayer2SurfacePalette } = await importTs('src/cdp-layer/prism-fx.ts');
  process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = '1';
  const { dispatchLayer2BridgeMessage } = await import('../dist/cdp-sidecar.mjs');

  assert.equal(HOME_STUDIO_HOST_ID, 'agy-prism-l2-home-stage');
  assert.equal(formatCompactTokens(0), '0');
  assert.equal(formatCompactTokens(15_400), '15.4K');
  assert.equal(formatCompactTokens(2_450_000), '2.45M');
  assert.equal(formatCompactCost(1.234), '$1.23');
  assert.match(formatTokenBookMetaphor(520_000, false), /《三体》/);
  assert.match(formatTokenBookMetaphor(520_000, true), /Three-Body/);
  assert.ok(resolveTimeGreeting(new Date('2026-12-10T10:00:00'), false).includes('上午好'));
  assert.ok(resolveTimeGreeting(new Date('2026-12-10T21:00:00'), true).includes('Good evening'));
  assert.match(formatDateBadge(new Date('2026-12-10T10:00:00'), false), /12月10日/);
  assert.match(formatDateBadge(new Date('2026-12-10T10:00:00'), true), /Dec 10/);

  // 空白新建对话判定：覆盖无 UUID 首页、带 /c/<uuid> 的 Untitled Conversation 以及防止老对话加载瞬间误闪
  assert.equal(isUntitledConversationTitle('Untitled Conversation'), true);
  assert.equal(isUntitledConversationTitle('未命名对话'), true);
  assert.equal(isUntitledConversationTitle('Prism Suite 优化'), false);
  assert.equal(isBlankNewConversationStage({ urlConversationId: '', hasTurns: false }), true);
  assert.equal(
    isBlankNewConversationStage({
      urlConversationId: '1333cd80-b8a2-474c-96e5-c587aed689cc',
      hasTurns: false,
      headerTitle: 'Untitled Conversation'
    }),
    true,
    '带 UUID 的新建 Untitled Conversation 空对话必须激活光学 Studio 工作台'
  );
  assert.equal(
    isBlankNewConversationStage({
      urlConversationId: '1333cd80-b8a2-474c-96e5-c587aed689cc',
      hasTurns: false,
      headerTitle: 'Prism Suite 排查',
      knownSessionTitle: 'Prism Suite 排查',
      knownSessionTokens: 12000
    }),
    false,
    '切入已有历史记录的老对话在加载瞬间不应误闪空白工作台'
  );
  assert.equal(
    isBlankNewConversationStage({ urlConversationId: '', hasTurns: true }),
    false,
    '已有对话轮次后必须立即退出空白工作台'
  );
  assert.equal(
    isBlankNewConversationStage({ urlConversationId: 'abc12345678', hasTurns: false, isRunning: true }),
    false,
    '对话开始运行后必须立即退出空白工作台'
  );

  const palDark = resolveLayer2SurfacePalette('obsidian', true, 'prism');
  const accentDark = resolveAccentPalette('prism', true);
  const studioCss = buildHomeStudioCss(palDark, accentDark, 'balanced', 0.7);
  assert.ok(!studioCss.includes('backdrop-filter'), '新建对话工作台严禁使用 backdrop-filter');
  assert.ok(!studioCss.includes(':has('), '新建对话工作台严禁使用 :has()');
  assert.match(studioCss, /font-variant-numeric:\s*tabular-nums;/, '动态数字应启用 tabular-nums');
  assert.match(studioCss, /prefers-reduced-motion:\s*reduce/, '应兼容减弱动态效果无障碍模式');
  assert.match(studioCss, /\.hs-ctx-strip/, '应提供工作区与实时状态语境胶囊条样式');
  assert.match(studioCss, /\.hs-recent-item/, '应提供最近会话快捷续聊样式');
  assert.match(studioCss, /\.hs-body-slot\s*\{[\s\S]*flex:\s*1 1 auto;[\s\S]*min-height:\s*0;[\s\S]*overflow-y:\s*auto;/, '内容区应为固定卡片内的弹性滚动槽，防止切 Tab 撑缩卡片');
  assert.match(studioCss, /\.hs-ranges\[data-hidden="1"\]\s*\{[\s\S]*visibility:\s*hidden;/, '隐藏周期切换器应默认占位防头部高度/排版抖动');
  assert.match(studioCss, /\.hs-shell\[data-compact="1"\]\s+\.hs-kpi\b/, '紧凑档应具备 KPI 紧凑间距规则防止底栏裁切');
  assert.match(studioCss, /\.hs-shell\[data-hidden-card="1"\]\[data-native-restored="1"\]/, '收起卡片还原原生欢迎区时应提供顶部轻量停靠样式防双问候重叠');
  assert.doesNotMatch(studioCss, /\.hs-canvas\b/, '新建会话不应再保留整屏背景画布样式');

  // 布局几何纯函数校验：宽高与纵坐标仅取决于窗口锚点，切换 Tab 完全不变
  const anchor = {
    stageLeft: 260,
    stageTop: 52,
    stageWidth: 1120,
    stageHeight: 820,
    composerLeft: 440,
    composerTop: 710,
    composerWidth: 740,
    composerBottom: 820,
    hasNativeHomeGreeting: true
  };
  const mStudio = computeHomeStudioLayoutMetrics(anchor, 'studio');
  assert.equal(mStudio.visible, true);
  assert.equal(mStudio.hideCard, false);
  assert.equal(mStudio.suppressNativeHome, true, '工作台展开态必须请求零重排隐藏宿主原生欢迎区');
  assert.equal(mStudio.cardWidth, 668);
  assert.ok(mStudio.cardHeight > 0 && mStudio.cardHeight <= 472, `卡片应锁定固定高度，实际 ${mStudio.cardHeight}`);
  assert.deepEqual(
    computeHomeStudioLayoutMetrics(anchor, 'studio'),
    mStudio,
    '同一锚点下应返回完全一致的恒定卡片尺寸与坐标'
  );
  const mMinimal = computeHomeStudioLayoutMetrics(anchor, 'minimal');
  assert.equal(mMinimal.hideCard, true);
  assert.equal(mMinimal.cardHeight, 0);
  assert.equal(mMinimal.suppressNativeHome, false, '收起卡片时必须还原宿主原生欢迎区与快捷引导列表');
  assert.equal(mMinimal.shellTop, 8, '存在宿主原生欢迎区且收起卡片时应贴顶停靠，避免落到页面中部重叠');

  // 紧凑档高度门禁：availH=380 时卡片高度应不低于 252px 以完整展示 2 行 6 格 KPI
  const compactAnchor = {
    stageLeft: 260,
    stageTop: 52,
    stageWidth: 1080,
    stageHeight: 600,
    composerLeft: 420,
    composerTop: 520,
    composerWidth: 680,
    composerBottom: 600,
    hasNativeHomeGreeting: true
  };
  const mCompact = computeHomeStudioLayoutMetrics(compactAnchor, 'studio');
  assert.equal(mCompact.compact, true);
  assert.equal(mCompact.hideCard, false);
  assert.ok(mCompact.cardHeight >= 252, `紧凑档卡片高度应足够展示全部 6 格 KPI，实际 ${mCompact.cardHeight}`);

  // 宿主原生欢迎区精准收集单测：覆盖嵌套包装与同级兄弟提示列表，且绝不触碰标题栏/主输入框/全局容器
  assert.equal(HOME_STUDIO_NATIVE_HIDDEN_ATTR, 'data-agy-prism-home-native-hidden');
  const makeMockEl = (tag, opts = {}) => {
    const el = {
      tagName: tag.toUpperCase(),
      id: opts.id || '',
      testid: opts.testid || '',
      role: opts.role || '',
      rect: opts.rect || { top: 0, bottom: 0, height: 0, width: 0 },
      parentElement: null,
      children: [],
      append(child) {
        child.parentElement = el;
        el.children.push(child);
        return child;
      },
      contains(other) {
        for (let cur = other; cur; cur = cur.parentElement) if (cur === el) return true;
        return false;
      },
      getBoundingClientRect() { return el.rect; },
      matches(sel) {
        return sel.split(',').some((raw) => {
          const s = raw.trim();
          if (s.startsWith('#')) return el.id === s.slice(1);
          const tidEq = s.match(/^\[data-testid="([^"]+)"\]$/);
          if (tidEq) return el.testid === tidEq[1];
          const tidHas = s.match(/^\[data-testid\*="([^"]+)"\]$/);
          if (tidHas) return el.testid.includes(tidHas[1]);
          const roleEq = s.match(/^\[role="([^"]+)"\]$/);
          if (roleEq) return el.role === roleEq[1];
          return el.tagName === s.toUpperCase();
        });
      },
      closest(sel) {
        for (let cur = el; cur; cur = cur.parentElement) if (cur.matches(sel)) return cur;
        return null;
      },
      querySelector(sel) {
        for (const child of el.children) {
          if (child.matches(sel)) return child;
          const hit = child.querySelector(sel);
          if (hit) return hit;
        }
        return null;
      }
    };
    return el;
  };
  const convView = makeMockEl('div', { testid: 'conversation-view', rect: { top: 0, bottom: 860, height: 860, width: 1100 } });
  const headerEl = convView.append(makeMockEl('header', { role: 'banner', rect: { top: 0, bottom: 48, height: 48, width: 1100 } }));
  const stackEl = convView.append(makeMockEl('div', { rect: { top: 48, bottom: 840, height: 792, width: 1100 } }));
  const logoEl = stackEl.append(makeMockEl('div', { rect: { top: 120, bottom: 164, height: 44, width: 44 } }));
  const greetingWrap = stackEl.append(makeMockEl('div', { rect: { top: 170, bottom: 224, height: 54, width: 520 } }));
  greetingWrap.append(makeMockEl('h1', { testid: 'home-greeting', rect: { top: 172, bottom: 220, height: 48, width: 500 } }));
  const suggestionsEl = stackEl.append(makeMockEl('div', { rect: { top: 236, bottom: 390, height: 154, width: 560 } }));
  const composerDock = stackEl.append(makeMockEl('div', { rect: { top: 690, bottom: 810, height: 120, width: 740 } }));
  const composerEl = composerDock.append(makeMockEl('div', { testid: 'agent-input-box', rect: { top: 696, bottom: 804, height: 108, width: 740 } }));
  const mockDoc = { querySelector: (sel) => convView.querySelector(sel) };

  const targets = collectNativeHomeWelcomeTargets(convView, composerEl, mockDoc, 48);
  assert.ok(targets.includes(logoEl), '应包含同级原生 Logo 区块');
  assert.ok(targets.includes(greetingWrap), '应包含原生 home-greeting 容器');
  assert.ok(targets.includes(suggestionsEl), '应包含 home-greeting 下方原生快捷引导项容器');
  assert.ok(!targets.includes(convView) && !targets.includes(stackEl), '绝不可隐藏对话区外层或主输入框祖先容器');
  assert.ok(!targets.includes(headerEl), '绝不可隐藏顶部标题栏');
  assert.ok(!targets.includes(composerDock) && !targets.includes(composerEl), '绝不可隐藏主输入框及其父容器');

  const emptyDoc = { querySelector: () => null };
  assert.deepEqual(collectNativeHomeWelcomeTargets(convView, composerEl, emptyDoc, 48), [], '无原生 home-greeting 的纯空白页不触碰任何宿主节点');

  const homeSrc = readFileSync(join(ROOT, 'src/cdp-layer/home-studio.ts'), 'utf8');
  assert.match(homeSrc, /z-index:2;/, '新建对话舞台必须固定在低层级 z-index:2，绝不遮挡桌宠或弹窗');
  assert.match(homeSrc, /hasActiveBrowserHole/, '必须豁免宿主 Browser Hole 防止遮挡内嵌浏览器');
  assert.match(homeSrc, /@author wangrong/, '导出类与接口必须包含 @author wangrong 标识');
  assert.match(homeSrc, /data-tab="recent"/, '新建对话工作台应提供最近会话 Tab');
  assert.doesNotMatch(homeSrc, /createElement\(['"]canvas['"]\)|drawOpticalCanvas|leftCloud|rightCloud/, '新建会话不应再创建或绘制任何整屏装饰背景画布');
  assert.match(homeSrc, /this\.cardEl\.style\.height = `\$\{metrics\.cardHeight\}px`/, '应按恒定几何高度锁定工作台卡片');
  const switchTabBlock = homeSrc.slice(homeSrc.indexOf('private switchTab('), homeSrc.indexOf('private bindShellControls()'));
  assert.doesNotMatch(switchTabBlock, /applyStageGeometry/, '切换内容标签时不应触发整块卡片重新定位或改高度');

  // 侧车桥接 home_studio_stats 单元测试
  let capturedEval = '';
  const mockAnalytics = {
    getRichUsageDashboard(range) {
      return {
        range,
        generatedAtMs: 1700000000000,
        activeSessionsInRange: 12,
        totalRequests: 88,
        totalTokens: 1_250_000,
        totalInputTokens: 300_000,
        totalCacheReadTokens: 800_000,
        totalOutputTokens: 150_000,
        overallCacheHitRate: 72.7,
        estimatedTotalCostUsd: 4.56,
        activeDaysCount: 9,
        currentStreakDays: 4,
        heatmap53w: [{ date: '2026-12-10', tokens: 120000, requests: 10, level: 3 }],
        trendBuckets: [{ label: '12-10', tokens: 120000, requests: 10 }],
        models: [
          {
            modelName: 'Gemini 4 Neon',
            requests: 50,
            inputTokens: 200_000,
            cacheReadTokens: 600_000,
            outputTokens: 100_000,
            thinkingTokens: 20_000,
            cacheHitRate: 75,
            estimatedCostUsd: 3.1,
            sharePercent: 72
          }
        ]
      };
    }
  };
  await dispatchLayer2BridgeMessage(
    { type: 'home_studio_stats', docGen: 'g1', requestId: 'r1', range: '7d' },
    {
      docGen: 'g1',
      mainContextId: 1,
      getCurrentDocument: () => ({ docGen: 'g1', mainContextId: 1 }),
      analyticsService: mockAnalytics,
      send: (_method, params) => {
        capturedEval = String(params?.expression || '');
        return 1;
      }
    }
  );
  assert.match(capturedEval, /home_studio_stats_result/, '侧车应回传 home_studio_stats_result');
  assert.match(capturedEval, /"totalTokens":1250000/, '回传应包含总 Token 数');
  assert.match(capturedEval, /"modelName":"Gemini 4 Neon"/, '回传应包含主力模型分布');

  const distClient = readFileSync(join(ROOT, 'dist/cdp-client.js'), 'utf8');
  const distSidecar = readFileSync(join(ROOT, 'dist/cdp-sidecar.mjs'), 'utf8');
  assert.ok(distClient.includes('agy-prism-l2-home-stage'), 'dist/cdp-client.js 应打包新建对话光学工作台');
  assert.ok(distClient.includes('data-agy-prism-home-native-hidden'), 'dist/cdp-client.js 应打包原生欢迎区零重排可逆隐藏逻辑');
  assert.ok(distClient.includes('data-overlay-yield'), 'dist/cdp-client.js 应打包新建对话工作台弹层退让隐匿样式');
  assert.ok(distSidecar.includes('home_studio_stats_result'), 'dist/cdp-sidecar.mjs 应打包侧车统计桥接');
});

test('5. 新建对话工作台避让斜杠/提及菜单与低层级宿主弹层回归门禁', async () => {
  const {
    buildHomeStudioCss,
    computeHomeStudioOverlayAvoidance
  } = await importTs('src/cdp-layer/home-studio.ts');
  const {
    resolveAccentPalette,
    resolveLayer2SurfacePalette,
    resolveRootStackingZIndex,
    scanVisibleOverlayPortals
  } = await importTs('src/cdp-layer/prism-fx.ts');

  const stageRect = { left: 440, top: 120, right: 1108, bottom: 590 };

  // 5a. 斜杠命令 Typeahead 菜单与工作台底边重叠：
  //     - 若被全局容器封死且无法安全抬升（canElevate=false），兜底隐匿卡片避免挡住菜单；
  //     - 若可安全抬升或本身具备正根层级（如 z-index: 50），优先让斜杠菜单居上而保留卡片可见不隐藏。
  const slashOverlapUnliftable = computeHomeStudioOverlayAvoidance(stageRect, {
    hasActiveOverlay: true,
    minOverlayZ: null,
    hasZeroOrAutoOverlay: true,
    overlayRects: [{ left: 390, top: 530, right: 1140, bottom: 790 }],
    hostOverlays: [{ left: 390, top: 530, right: 1140, bottom: 790, rootZ: null, isTypeahead: true, canElevate: false }]
  });
  assert.deepEqual(slashOverlapUnliftable, { zIndex: 0, overlapsOverlay: true, shouldYieldHide: true });

  const slashOverlapLiftable = computeHomeStudioOverlayAvoidance(stageRect, {
    hasActiveOverlay: true,
    minOverlayZ: null,
    hasZeroOrAutoOverlay: true,
    overlayRects: [{ left: 390, top: 530, right: 1140, bottom: 790 }],
    hostOverlays: [{ left: 390, top: 530, right: 1140, bottom: 790, rootZ: null, isTypeahead: true, canElevate: true }]
  });
  assert.deepEqual(slashOverlapLiftable, { zIndex: 1, overlapsOverlay: true, shouldYieldHide: false });

  const slashOverlapHigh = computeHomeStudioOverlayAvoidance(stageRect, {
    hasActiveOverlay: true,
    minOverlayZ: 50,
    hasZeroOrAutoOverlay: false,
    overlayRects: [{ left: 390, top: 530, right: 1140, bottom: 790 }],
    hostOverlays: [{ left: 390, top: 530, right: 1140, bottom: 790, rootZ: 50, isTypeahead: true }]
  });
  assert.deepEqual(slashOverlapHigh, { zIndex: 2, overlapsOverlay: true, shouldYieldHide: false });

  // 5b. 根层 z-index = 2 的宿主下拉框重叠时，将工作台降至 zIndex = 1 让弹层居上且不隐藏卡片
  const lowDropdown = computeHomeStudioOverlayAvoidance(stageRect, {
    hasActiveOverlay: true,
    minOverlayZ: 2,
    hasZeroOrAutoOverlay: false,
    overlayRects: [{ left: 460, top: 500, right: 680, bottom: 660 }],
    hostOverlays: [{ left: 460, top: 500, right: 680, bottom: 660, rootZ: 2, isTypeahead: false }]
  });
  assert.deepEqual(lowDropdown, { zIndex: 1, overlapsOverlay: true, shouldYieldHide: false });

  // 5c. 处于更高根层级（z-index: 50）的普通宿主弹框重叠时仅禁点击热区、不闪烁隐匿
  const highModal = computeHomeStudioOverlayAvoidance(stageRect, {
    hasActiveOverlay: true,
    minOverlayZ: 50,
    hasZeroOrAutoOverlay: false,
    overlayRects: [{ left: 460, top: 500, right: 760, bottom: 720 }],
    hostOverlays: [{ left: 460, top: 500, right: 760, bottom: 720, rootZ: 50, isTypeahead: false }]
  });
  assert.deepEqual(highModal, { zIndex: 2, overlapsOverlay: true, shouldYieldHide: false });

  // 5d. 侧边栏等不与工作台重叠的远端弹层不得误触退让
  const sidebarMenu = computeHomeStudioOverlayAvoidance(stageRect, {
    hasActiveOverlay: true,
    minOverlayZ: null,
    hasZeroOrAutoOverlay: true,
    overlayRects: [{ left: 16, top: 180, right: 240, bottom: 420 }],
    hostOverlays: [{ left: 16, top: 180, right: 240, bottom: 420, rootZ: null, isTypeahead: false }]
  });
  assert.deepEqual(sidebarMenu, { zIndex: 2, overlapsOverlay: false, shouldYieldHide: false });

  // 5e. CSS 退让与无障碍门禁
  const studioCss = buildHomeStudioCss(
    resolveLayer2SurfacePalette('obsidian', true, 'prism'),
    resolveAccentPalette('prism', true),
    'balanced',
    0.7
  );
  assert.match(studioCss, /\.hs-shell\[data-overlay-behind="1"\]/, '工作台应支持重叠时关闭交互热区');
  assert.match(studioCss, /\.hs-shell\[data-overlay-yield="1"\][\s\S]*opacity:\s*0\s*!important;[\s\S]*visibility:\s*hidden\s*!important;/, '工作台应支持重叠低层/斜杠菜单时平滑隐匿');
  assert.match(studioCss, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.hs-shell\[data-overlay-yield="1"\]\s*\{\s*transform:\s*none\s*!important;/, '减弱动态效果下退让隐匿不得带位移');

  // 5f. 模拟宿主 DOM 验证 resolveRootStackingZIndex 层叠上下文封印与孤立 Typeahead 兜底扫描
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  try {
    const body = { tagName: 'BODY', parentElement: null };
    const html = { tagName: 'HTML', parentElement: null };
    const styleMap = new Map();
    const makeNode = (opts = {}) => ({
      tagName: (opts.tag || 'DIV').toUpperCase(),
      id: opts.id || '',
      role: opts.role || '',
      testid: opts.testid || '',
      ariaSelected: opts.ariaSelected || '',
      parentElement: opts.parent || body,
      children: [],
      rect: opts.rect || { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 },
      getAttribute(name) {
        if (name === 'role') return this.role || null;
        if (name === 'data-testid') return this.testid || null;
        if (name === 'aria-selected') return this.ariaSelected || null;
        return null;
      },
      getBoundingClientRect() { return this.rect; },
      matches(sel) {
        return sel.split(',').some((raw) => {
          const s = raw.trim();
          if (s === '#root') return this.id === 'root';
          if (s === '[id^="typeahead-item-"]') return this.id.startsWith('typeahead-item-');
          if (s === '[role="listbox"]') return this.role === 'listbox';
          if (s === '[role="menu"]') return this.role === 'menu';
          return false;
        });
      },
      closest() { return null; },
      contains(other) {
        for (let cur = other; cur; cur = cur.parentElement) if (cur === this) return true;
        return false;
      },
      querySelector() { return null; }
    });

    const isolatedAncestor = makeNode({ id: 'conv-stage', parent: body });
    const slashPanel = makeNode({
      parent: isolatedAncestor,
      rect: { left: 390, top: 530, right: 1140, bottom: 790, width: 750, height: 260 }
    });
    const slashOpt = makeNode({
      id: 'typeahead-item-0',
      role: 'option',
      ariaSelected: 'true',
      parent: slashPanel,
      rect: { left: 398, top: 538, right: 1132, bottom: 572, width: 734, height: 34 }
    });
    const freeAncestor = makeNode({ id: 'plain-wrap', parent: body });
    const freePortal = makeNode({ parent: freeAncestor });

    styleMap.set(isolatedAncestor, { zIndex: 'auto', isolation: 'isolate', position: 'relative' });
    styleMap.set(slashPanel, { zIndex: '50', position: 'absolute', display: 'block', visibility: 'visible', opacity: '1' });
    styleMap.set(slashOpt, { zIndex: 'auto', position: 'static', display: 'block', visibility: 'visible', opacity: '1' });
    styleMap.set(freeAncestor, { zIndex: 'auto', position: 'relative' });
    styleMap.set(freePortal, { zIndex: '50', position: 'fixed' });

    globalThis.window = {
      innerWidth: 1440,
      innerHeight: 900,
      getComputedStyle: (el) => styleMap.get(el) || { zIndex: 'auto', position: 'static', display: 'block', visibility: 'visible', opacity: '1' }
    };
    globalThis.document = {
      body,
      documentElement: html,
      querySelectorAll(sel) {
        if (sel.includes('typeahead-item-')) return [slashOpt];
        return [];
      }
    };

    assert.equal(
      resolveRootStackingZIndex(slashPanel),
      null,
      '祖先存在 isolation: isolate 且 z-index: auto 时，内层 z-index: 50 必须被判定为根层 auto/null'
    );
    assert.equal(
      resolveRootStackingZIndex(freePortal),
      50,
      '普通 position: relative; z-index: auto 祖先不应截断内层 z-index: 50'
    );

    const scan = scanVisibleOverlayPortals({ includePluginOverlays: false });
    assert.equal(scan.hasActiveOverlay, true, '无标准 listbox 外壳的 typeahead-item-* 斜杠菜单必须被兜底扫到');
    assert.equal(scan.hasZeroOrAutoOverlay, true, '被 isolation 祖先封死的斜杠菜单必须标记 hasZeroOrAutoOverlay');
    assert.equal(scan.hostOverlays.length, 1);
    assert.equal(scan.hostOverlays[0].isTypeahead, true);
    assert.equal(scan.hostOverlays[0].rootZ, null);
    assert.equal(scan.hostOverlays[0].top, 530);

    assert.equal(scan.hostOverlays[0].canElevate, true, '非全局定位隔离祖先应允许临时抬升使斜杠菜单居上');
    assert.equal(scan.hostOverlays[0].liftTarget, isolatedAncestor);
    const avoidance = computeHomeStudioOverlayAvoidance(stageRect, scan);
    assert.deepEqual(avoidance, { zIndex: 1, overlapsOverlay: true, shouldYieldHide: false });
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
  }
});
