import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

async function importTsModule(relPath) {
  const dir = mkdtempSync(join(tmpdir(), 'agy-compat-v239-'));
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

function createFakeEl({ testid = '', className = '', tag = 'DIV', textContent = '', rect = { left: 0, top: 0, width: 100, height: 30, right: 100, bottom: 30 }, attrs = {} } = {}) {
  const attrMap = new Map(Object.entries(attrs));
  if (testid) attrMap.set('data-testid', testid);
  const el = {
    tagName: tag,
    className,
    textContent,
    parentElement: null,
    children: [],
    getBoundingClientRect: () => rect,
    getAttribute: (k) => attrMap.get(k) ?? null,
    hasAttribute: (k) => attrMap.has(k),
    matches(sel) {
      return sel.split(',').some((part) => {
        const s = part.trim();
        if (s.startsWith('.')) return className.split(/\s+/).includes(s.slice(1));
        const mTest = /^\[data-testid="([^"]+)"\]$/.exec(s);
        if (mTest) return testid === mTest[1];
        const mClsContains = /^\[class\*="([^"]+)"\]$/.exec(s);
        if (mClsContains) return className.includes(mClsContains[1]);
        const mTagAttr = /^([a-z]+)\[([^=\]]+)="([^"]+)"\]$/i.exec(s);
        if (mTagAttr) return tag.toLowerCase() === mTagAttr[1].toLowerCase() && attrMap.get(mTagAttr[2]) === mTagAttr[3];
        const mAttr = /^\[([^=\]]+)="([^"]+)"\]$/.exec(s);
        if (mAttr) return attrMap.get(mAttr[1]) === mAttr[2];
        const mAttrOnly = /^\[([^=\]]+)\]$/.exec(s);
        if (mAttrOnly) return attrMap.has(mAttrOnly[1]);
        return tag.toLowerCase() === s.toLowerCase();
      });
    },
    closest(sel) {
      let cur = el;
      while (cur) {
        if (cur.matches(sel)) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    querySelector(sel) {
      const list = el.querySelectorAll(sel);
      return list[0] ?? null;
    },
    querySelectorAll(sel) {
      const out = [];
      const walk = (node) => {
        for (const ch of node.children) {
          if (ch.matches(sel)) out.push(ch);
          walk(ch);
        }
      };
      walk(el);
      return out;
    }
  };
  return el;
}

test('v2.37-v2.39 集中式三层宿主选择器真源：primary/fallback 分层解析、Forked 横幅与原生指示器探测', async () => {
  const { mod, cleanup } = await importTsModule('src/cdp-layer/host-selectors.ts');
  try {
    assert.ok(Object.keys(mod.HOST_SELECTORS).length >= 16, '应集中登记至少 16 个核心宿主锚点');
    assert.match(mod.buildHostSelector('sideQuestionButton'), /side-question-toolbar-button/);
    const sidePanelSelector = mod.buildHostSelector('sideQuestionPanel');
    assert.match(sidePanelSelector, /side-question-panel/);
    assert.match(sidePanelSelector, /data-side-panel-focus-scope="true"/);
    assert.match(sidePanelSelector, /subagent-tab-conversation/);
    assert.doesNotMatch(sidePanelSelector, /aux-pane-split/, 'aux-pane-split 是包裹主对话区与辅助栏的外层分栏容器，绝不可列入侧栏排除选择器');
    assert.match(mod.buildHostSelector('customWindowControls'), /custom-window-controls/);
    assert.match(mod.buildHostSelector('sidebarPluginRow'), /group\/plugin-row/);
    assert.match(mod.buildHostSelector('modelSelectorIcon'), /model-selector-icon/);

    const root = createFakeEl({ tag: 'BODY' });
    const header = createFakeEl({ tag: 'HEADER', rect: { left: 0, top: 0, width: 1200, height: 42, right: 1200, bottom: 42 } });
    const forkedBanner = createFakeEl({
      testid: 'forked-from-banner',
      textContent: 'Forked from previous chat',
      rect: { left: 260, top: 42, width: 940, height: 29, right: 1200, bottom: 71 }
    });
    const winCtrls = createFakeEl({ testid: 'custom-window-controls' });
    const pluginRow = createFakeEl({ className: 'flex group/plugin-row items-center' });
    const floating = createFakeEl({ testid: 'floating-composer' });
    const composer = createFakeEl({ className: 'surface-composer-card' });
    const nativeIndicator = createFakeEl({
      testid: 'context-usage-indicator',
      rect: { left: 500, top: 700, width: 64, height: 20, right: 564, bottom: 720 }
    });
    composer.children.push(nativeIndicator);
    nativeIndicator.parentElement = composer;
    const legacySideBtn = createFakeEl({ testid: 'side-question-button' });

    for (const child of [header, forkedBanner, winCtrls, pluginRow, floating, composer, legacySideBtn]) {
      child.parentElement = root;
      root.children.push(child);
    }

    const hitSideFallback = mod.queryHostSelector(root, 'sideQuestionButton', false);
    assert.equal(hitSideFallback?.tier, 'fallback', '旧版 side-question-button 应平稳回退至 fallback 层');
    assert.equal(mod.detectForkedBannerBottom(root), 71, '应准确识别 v2.39 Forked from 29px 横幅底边');
    assert.equal(mod.hasNativeComposerIndicator(composer), true, '应探测到 v2.38 原生上下文指示器');
    assert.equal(mod.isFloatingComposerElement(floating), true, '应识别 v2.36 悬浮输入框');
    assert.equal(mod.isFloatingComposerElement(composer), false, '主输入框不应被误判为悬浮输入框');

    const snapshot = mod.probeHostCompatSnapshot(root);
    assert.equal(snapshot.hasForkedBanner, true);
    assert.equal(snapshot.hasCustomWindowControls, true);
    assert.equal(snapshot.hasNativeContextIndicator, true);
    assert.equal(snapshot.hasPluginRowGroup, true);
  } finally {
    cleanup();
  }
});

test('v2.39 Toast 避让与自定义窗口控制栏主题同步契约', async () => {
  const toastMod = await importTsModule('src/cdp-layer/host-toast.ts');
  const fxMod = await importTsModule('src/cdp-layer/prism-fx.ts');
  try {
    const anchor = toastMod.mod.computeHostToastAnchor({
      composerRect: { left: 300, right: 980, top: 680, bottom: 760, width: 680, height: 80 },
      headerBottom: 73, // 44px 顶栏 + 29px Forked from 横幅
      viewportWidth: 1280
    });
    assert.equal(anchor.top, 83, 'Forked from 横幅下顶部 Toast 应顺延至横幅下方 10px 处避免遮挡');

    const css = fxMod.mod.buildFullHostThemeCss('obsidian', 'prism', true);
    assert.match(css, /\[data-testid="custom-window-controls"\]/, '全站换肤应同步 v2.37+ 自绘窗口控制栏文字与悬停底色');
    assert.match(css, /\[class\*="group\/plugin-row"\]/, '全站换肤应兼容 v2.38/v2.39 侧栏插件行色彩衔接');

    const sidebarSrc = readFileSync(join(rootDir, 'src/cdp-layer/sidebar-switcher.ts'), 'utf8');
    assert.match(sidebarSrc, /queryHostSelector.*sidebarContainer/, 'sidebar-switcher 应接入集中式宿主选择器真源');
    assert.match(sidebarSrc, /group\\\/plugin-row/, 'sidebar-switcher 应防范误将 group/plugin-row 当成整栏父容器');
  } finally {
    toastMod.cleanup();
    fxMod.cleanup();
  }
});

test('v2.39 侧栏原生分组/排序选择器真源与简繁中文词条完整覆盖', async () => {
  const selectorsMod = await importTsModule('src/cdp-layer/host-selectors.ts');
  const zhCnMod = await importTsModule('src/i18n/locales/host-zh-CN.ts');
  const zhTwMod = await importTsModule('src/i18n/locales/host-zh-TW.ts');
  try {
    const { HOST_SELECTORS } = selectorsMod.mod;
    assert.ok(HOST_SELECTORS.sidebarSectionHeader?.primary.includes('[data-testid="section-header"]'));
    assert.ok(HOST_SELECTORS.sidebarCustomizeButton?.primary.includes('[data-testid="customize-sidebar-button"]'));
    assert.ok(HOST_SELECTORS.sidebarCustomizeMenu?.primary.includes('[data-testid="customize-sidebar-menu"]'));
    assert.ok(HOST_SELECTORS.sidebarAddProjectButton?.primary.includes('[data-testid="sidebar-add-project-button"]'));
    assert.ok(HOST_SELECTORS.sidebarAddProjectButton?.fallback.includes('button[aria-label="New Project"]'));
    assert.ok(HOST_SELECTORS.sidebarAddProjectButton?.fallback.includes('button[aria-label="新建项目"]'));

    // fallback 选择器在无 data-testid 时平稳命中中英文按钮
    const fallbackDoc = createFakeEl({ tag: 'DIV' });
    const zhBtn = createFakeEl({ tag: 'BUTTON', attrs: { 'aria-label': '新建项目' } });
    zhBtn.parentElement = fallbackDoc;
    fallbackDoc.children.push(zhBtn);
    const hitFallback = selectorsMod.mod.queryHostSelector(fallbackDoc, 'sidebarAddProjectButton', false);
    assert.equal(hitFallback?.tier, 'fallback');
    assert.equal(hitFallback?.element, zhBtn);

    // extractHostSidebarProjects 透出 0 会话真实项目，排除会话行、原型键与非项目分组头
    const sidebarDoc = createFakeEl({ tag: 'BODY' });
    const listBox = createFakeEl({ tag: 'DIV', testid: 'conversation-list-sidebar' });
    const headerRow = createFakeEl({ tag: 'BUTTON' });
    const uuidNew = '11111111-2222-4333-8444-555555555555';
    headerRow.__reactFiber$test = {
      memoizedProps: {
        items: [
          { id: `header-${uuidNew}`, projectId: uuidNew, label: 'new-empty-app' },
          { id: 'header-pinned', label: 'Pinned' },
          { id: 'header-today', label: 'Today' },
          { id: 'header-working', label: 'Working' },
          { id: 'header-__unassigned__', label: 'No Project' },
          { id: 'conv-1', projectId: uuidNew, label: 'Should ignore conversation row' },
          { id: 'header-__proto__', label: 'evil' }
        ]
      },
      return: null
    };
    headerRow.parentElement = listBox;
    listBox.children.push(headerRow);
    listBox.parentElement = sidebarDoc;
    sidebarDoc.children.push(listBox);
    const extracted = selectorsMod.mod.extractHostSidebarProjects(sidebarDoc);
    assert.equal(extracted.labels[uuidNew], 'new-empty-app');
    assert.deepEqual(extracted.projectKeys, [uuidNew], '仅应将真实项目键纳入活跃项目列表，排除 Pinned/Today/Working/No Project');

    const requiredKeys = [
      'Customize Sidebar', 'Group By', 'Sort By', 'Archived Only', 'Inbox Mode',
      'Working Section', 'Auto-Resolve', 'Show Subtitles', 'Locked while grouped by Status',
      'Manual Order', 'Custom Order', 'Last Updated', 'Last Activity', 'Last Prompt',
      'Projects (Archived)', 'Conversations (Archived)', 'Workspaces (Archived)'
    ];
    for (const key of requiredKeys) {
      assert.ok(zhCnMod.mod.HOST_LOCALE_ZH_CN.exact[key], `简体中文词典缺少新版侧栏分组/排序词条: ${key}`);
      assert.ok(zhTwMod.mod.HOST_LOCALE_ZH_TW.exact[key], `繁体中文词典缺少新版侧栏分组/排序词条: ${key}`);
    }
  } finally {
    selectorsMod.cleanup();
    zhCnMod.cleanup();
    zhTwMod.cleanup();
  }
});
