import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

async function loadLayer2Modules() {
  const outDir = mkdtempSync(join(tmpdir(), 'agy-compat-v2431-l2-'));
  await esbuild.build({
    entryPoints: [
      join(repoRoot, 'src/cdp-layer/host-selectors.ts'),
      join(repoRoot, 'src/cdp-layer/compact-trigger.ts'),
      join(repoRoot, 'src/cdp-layer/home-studio.ts'),
      join(repoRoot, 'src/cdp-layer/model-hold-hint.ts'),
      join(repoRoot, 'src/cdp-layer/native-fork-menu.ts'),
      join(repoRoot, 'src/cdp-layer/prism-fx.ts'),
      join(repoRoot, 'src/cdp-layer/host-surface-polish.ts'),
      join(repoRoot, 'src/cdp-layer/sidebar-switcher.ts'),
      join(repoRoot, 'src/cdp-layer/context-menus.ts')
    ],
    outdir: outDir,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    outExtension: { '.js': '.mjs' }
  });
  return {
    selectors: await import(pathToFileURL(join(outDir, 'host-selectors.mjs')).href),
    compact: await import(pathToFileURL(join(outDir, 'compact-trigger.mjs')).href),
    home: await import(pathToFileURL(join(outDir, 'home-studio.mjs')).href),
    holdHint: await import(pathToFileURL(join(outDir, 'model-hold-hint.mjs')).href),
    forkMenu: await import(pathToFileURL(join(outDir, 'native-fork-menu.mjs')).href),
    fx: await import(pathToFileURL(join(outDir, 'prism-fx.mjs')).href),
    polish: await import(pathToFileURL(join(outDir, 'host-surface-polish.mjs')).href),
    sidebar: await import(pathToFileURL(join(outDir, 'sidebar-switcher.mjs')).href),
    ctxMenu: await import(pathToFileURL(join(outDir, 'context-menus.mjs')).href),
    cleanup: () => rmSync(outDir, { recursive: true, force: true })
  };
}

function makeFakeElement(opts = {}) {
  const attrs = new Map(Object.entries(opts.attrs || {}));
  const el = {
    tagName: (opts.tagName || 'DIV').toUpperCase(),
    id: opts.id || '',
    className: opts.className || '',
    textContent: opts.textContent ?? '',
    children: opts.children || [],
    parentElement: opts.parentElement || null,
    getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
    hasAttribute: (k) => attrs.has(k),
    matches: (sel) => Boolean(opts.matchesFn?.(sel)),
    closest: (sel) => {
      if (opts.closestFn) return opts.closestFn(sel);
      let cur = el;
      while (cur) {
        if (cur.matches?.(sel)) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    querySelector: (sel) => opts.querySelectorFn?.(sel) ?? null,
    querySelectorAll: (sel) => opts.querySelectorAllFn?.(sel) ?? [],
    getBoundingClientRect: () => opts.rect || { left: 0, top: 0, right: 120, bottom: 32, width: 120, height: 32 }
  };
  return el;
}

test('P0-3: 原生中文化 DOM 选择器与正则（/compact、未命名会话、模型提示、Fork 菜单、时间与上下文指示器）', async () => {
  const mods = await loadLayer2Modules();
  try {
    // 1. /compact 图标优先于英文文本，支持纯中文选项
    const prevDoc = globalThis.document;
    const prevWin = globalThis.window;
    try {
      const zhIconOption = makeFakeElement({
        textContent: '压缩当前对话上下文',
        querySelectorFn: (sel) => (sel.includes('collapse_all') ? { tagName: 'SVG' } : null),
        rect: { left: 10, top: 10, right: 200, bottom: 42, width: 190, height: 32 }
      });
      const zhTextOption = makeFakeElement({
        textContent: '压缩对话 释放上下文窗口',
        rect: { left: 10, top: 44, right: 200, bottom: 76, width: 190, height: 32 }
      });
      globalThis.window = {
        getComputedStyle: () => ({ display: 'flex', visibility: 'visible', opacity: '1' })
      };
      globalThis.document = {
        querySelectorAll: () => [zhTextOption, zhIconOption]
      };
      const found = mods.compact.findCompactTypeaheadOption();
      assert.equal(found, zhIconOption, '含 collapse_all 图标的中文 /compact 选项应获得最高分');

      globalThis.document = { querySelectorAll: () => [zhTextOption] };
      assert.equal(mods.compact.findCompactTypeaheadOption(), zhTextOption, '纯中文「压缩对话」兜底也应命中');
    } finally {
      globalThis.document = prevDoc;
      globalThis.window = prevWin;
    }

    // 2. 新建空白会话标题、模型悬停提示与原生 Fork 菜单中文措辞
    assert.equal(mods.home.isUntitledConversationTitle('新建对话'), true);
    assert.equal(mods.home.isUntitledConversationTitle('新增對話'), true);
    assert.equal(mods.home.isUntitledConversationTitle('修复登录超时问题'), false);

    assert.equal(mods.holdHint.isModelTooltipText('切换模型 ⌘/'), true);
    assert.equal(mods.holdHint.isModelTooltipText('切換模型 ⌘/'), true);
    assert.equal(mods.holdHint.resolveHoldHintText('切换模型 ⌘/', 'zh-CN'), '长按元素选择器');

    assert.equal(mods.forkMenu.isNativeForkMenuLabel('从此处分支'), true);
    assert.equal(mods.forkMenu.isNativeForkMenuLabel('复刻对话'), true);

    // 3. HOST_SELECTORS 中文本地化覆盖检查
    assert.ok(mods.selectors.buildHostSelector('nativeContextIndicator').includes('上下文'));
    assert.ok(mods.selectors.buildHostSelector('scrollTopButton').includes('滚动到顶部'));
    assert.ok(mods.selectors.buildHostSelector('responseActions', true).includes('[role="toolbar"]'));
    assert.ok(mods.selectors.buildHostSelector('modelSelectorTrigger').includes('切换模型'));

    // 4. turn-stats-badge 与 injected-client 源码检查（中文相对时间与去重模型选择器）
    const turnSrc = readFileSync(join(repoRoot, 'src/cdp-layer/turn-stats-badge.ts'), 'utf8');
    assert.match(turnSrc, /minutes/);
    assert.match(turnSrc, /加载\(?:更早\|更多\|历史\)|加载\(\?:更早\|更多\|历史\)/);
    const injSrc = readFileSync(join(repoRoot, 'src/cdp-layer/injected-client.ts'), 'utf8');
    assert.match(injSrc, /编排器/);
    assert.match(injSrc, /极高\|極高/);
  } finally {
    mods.cleanup();
  }
});

test('P0-4: 侧栏排除远程控制配对电脑（Paired Remote Control Computers）分组与头部锚点', async () => {
  const mods = await loadLayer2Modules();
  try {
    const validUuid = '11111111-1111-4111-8111-111111111111';
    const fakeContainer = {
      __reactFiber$1: {
        memoizedProps: {
          items: [
            { id: `header-${validUuid}`, projectId: validUuid, label: 'home-repo', type: 'project' },
            { id: 'header-remote-computers', label: 'Remote Computers', type: 'remote' },
            { id: 'header-paired-1', label: 'Mac Studio', deviceId: 'dev-123' },
            { id: 'header-computer-lab', label: 'Lab Linux', isRemote: true }
          ]
        },
        return: null
      },
      querySelector: () => null,
      querySelectorAll: () => []
    };
    const fakeDoc = {
      querySelectorAll: (sel) => (sel.includes('conversation-list-sidebar') ? [fakeContainer] : []),
      querySelector: () => null
    };
    const extracted = mods.selectors.extractHostSidebarProjects(fakeDoc);
    assert.deepEqual(extracted.projectKeys, [validUuid]);
    assert.equal(extracted.labels[validUuid], 'home-repo');

    // resolveSidebarHeaderClearance 跳过远程电脑分组头，定位到真实 Projects 分组头
    const remoteHeader = makeFakeElement({
      attrs: { 'data-section-id': 'remote-computers' },
      textContent: 'Remote Computers',
      rect: { left: 0, top: 0, right: 280, bottom: 32, width: 280, height: 32 }
    });
    const projectTitle = makeFakeElement({
      textContent: 'Projects',
      rect: { left: 10, top: 6, right: 90, bottom: 26, width: 80, height: 20 }
    });
    const projectHeader = makeFakeElement({
      attrs: { 'data-section-id': 'main-section-header' },
      textContent: 'Projects',
      querySelectorFn: () => projectTitle,
      querySelectorAllFn: () => [],
      rect: { left: 0, top: 4, right: 280, bottom: 36, width: 280, height: 32 }
    });
    const fakeAnchor = makeFakeElement({
      querySelectorAllFn: () => [remoteHeader, projectHeader],
      rect: { left: 0, top: 0, right: 320, bottom: 600, width: 320, height: 600 }
    });
    const clearance = mods.sidebar.resolveSidebarHeaderClearance(fakeAnchor, {
      left: 0, right: 320, top: 0, width: 320, height: 600
    });
    assert.equal(clearance.padLeft, 98, '应依据真实 Projects 标题右缘而非远程电脑头计算安全留白');
  } finally {
    mods.cleanup();
  }
});

test('P0-5: 外部 Markdown 图片点击加载卡与增强文件查看器免于拦截、折叠与虚拟化', async () => {
  const mods = await loadLayer2Modules();
  try {
    // extractConversationUrlAtPoint 遇到外部图片占位卡或 file-viewer 时直接放行返回 null
    const externalImgCard = makeFakeElement({
      attrs: { 'data-testid': 'external-image-placeholder' },
      matchesFn: (sel) => sel.includes('external-image') || sel.includes('conversation-view'),
      closestFn: (sel) => {
        if (sel.includes('external-image')) return externalImgCard;
        if (sel.includes('conversation-view')) return externalImgCard;
        return null;
      }
    });
    assert.equal(mods.ctxMenu.extractConversationUrlAtPoint(externalImgCard, 10, 10, {}), null);

    const fileViewerLink = makeFakeElement({
      tagName: 'A',
      attrs: { href: 'https://example.com' },
      closestFn: (sel) => {
        if (sel.includes('file-viewer')) return fileViewerLink;
        if (sel.includes('conversation-view')) return fileViewerLink;
        if (sel === 'a[href]') return fileViewerLink;
        return null;
      }
    });
    assert.equal(mods.ctxMenu.extractConversationUrlAtPoint(fileViewerLink, 10, 10, {}), null);

    const domTurboSrc = readFileSync(join(repoRoot, 'src/cdp-layer/dom-turbo.ts'), 'utf8');
    assert.match(domTurboSrc, /external-image/);
    const uxSrc = readFileSync(join(repoRoot, 'src/cdp-layer/ux-polish.ts'), 'utf8');
    assert.match(uxSrc, /file-viewer/);
  } finally {
    mods.cleanup();
  }
});

test('P0-6 + P1-2 + P1-5: /theme 光栅壁纸与精简种子探测、Restricted Mode 保护、独立 Usage 刷新与 Strong Contrast 兼容', async () => {
  const mods = await loadLayer2Modules();
  try {
    // 1. 光栅 data:image/png 壁纸（非消息内图）被识别为官方壁纸；消息内图片绝不误判
    const msgImg = makeFakeElement({
      tagName: 'IMG',
      className: 'object-cover',
      attrs: { src: 'data:image/png;base64,AAA' },
      closestFn: (sel) => (sel.includes('agent-response') ? {} : null)
    });
    const bgWallpaperImg = makeFakeElement({
      tagName: 'IMG',
      className: 'object-cover',
      attrs: { src: 'data:image/png;base64,BBB' },
      closestFn: () => null
    });
    const docOnlyMsgImg = {
      documentElement: makeFakeElement({}),
      body: makeFakeElement({}),
      head: { children: [] },
      querySelectorAll: () => [msgImg]
    };
    assert.equal(mods.fx.detectHostPluginThemeOverlay(docOnlyMsgImg).active, false, '消息内普通图片不得误判为官方壁纸');

    const docWithRasterWallpaper = {
      documentElement: makeFakeElement({}),
      body: makeFakeElement({}),
      head: { children: [] },
      querySelectorAll: () => [bgWallpaperImg]
    };
    const rasterState = mods.fx.detectHostPluginThemeOverlay(docWithRasterWallpaper);
    assert.equal(rasterState.active, true);
    assert.equal(rasterState.hasWallpaper, true);

    // 2. 放宽后的官方 theme seed style（仅有 --background + --foreground，无 --home-glow）可被识别
    const seedStyle = {
      tagName: 'STYLE',
      id: 'official-theme-1',
      textContent: ':root { --background: #10141c; --foreground: #f4f6fa; }',
      hasAttribute: () => false,
      getAttribute: () => ''
    };
    const docWithSeed = {
      documentElement: makeFakeElement({}),
      body: makeFakeElement({}),
      head: { children: [seedStyle] },
      querySelectorAll: () => []
    };
    const seedState = mods.fx.detectHostPluginThemeOverlay(docWithSeed);
    assert.equal(seedState.active, true);
    assert.equal(seedState.mode, 'dark');

    // 3. Restricted Mode 横幅探测
    const restrictedBanner = makeFakeElement({
      attrs: { role: 'alert', 'data-testid': 'workspace-trust-banner' },
      textContent: 'Restricted Mode: Trust this workspace to enable plugins',
      rect: { left: 0, top: 44, right: 900, bottom: 86, width: 900, height: 42 }
    });
    const docWithRestricted = {
      querySelectorAll: (sel) => (sel.includes('workspace-trust') ? [restrictedBanner] : [])
    };
    assert.equal(mods.selectors.detectRestrictedModeBannerBottom(docWithRestricted), 86);

    // 4. P1-2: 独立 Usage 设置页里的 Refresh / 刷新按钮被识别，无关设置页的 Refresh 被拦截
    const usagePanel = makeFakeElement({
      tagName: 'SECTION',
      attrs: { role: 'tabpanel' },
      textContent: 'Usage & Quota summary for your plan',
      matchesFn: (sel) => sel.includes('tabpanel') || sel.includes('section')
    });
    const usageRefreshBtn = makeFakeElement({
      tagName: 'BUTTON',
      textContent: '刷新',
      parentElement: usagePanel,
      matchesFn: (sel) => sel.includes('button')
    });
    assert.equal(mods.selectors.isHostQuotaRefreshControl(usageRefreshBtn), true);

    const mcpPanel = makeFakeElement({
      tagName: 'SECTION',
      attrs: { role: 'tabpanel' },
      textContent: 'MCP Servers list',
      matchesFn: (sel) => sel.includes('tabpanel') || sel.includes('section')
    });
    const mcpRefreshBtn = makeFakeElement({
      tagName: 'BUTTON',
      textContent: '刷新',
      parentElement: mcpPanel,
      matchesFn: (sel) => sel.includes('button')
    });
    assert.equal(mods.selectors.isHostQuotaRefreshControl(mcpRefreshBtn), false);

    // 5. P1-5: Strong Contrast 探测与边框保护 + prism-fx.ts 零裸 .theme-light 判定
    assert.equal(
      mods.fx.detectHostStrongContrast({
        documentElement: makeFakeElement({ attrs: { 'data-contrast': 'strong' } }),
        body: makeFakeElement({})
      }),
      true
    );
    const normalPolish = mods.polish.buildHostSurfacePolishCss({ enabled: true, isDark: true, strongContrast: false });
    const strongPolish = mods.polish.buildHostSurfacePolishCss({ enabled: true, isDark: true, strongContrast: true });
    assert.match(normalPolish, /border-color:\s*transparent/);
    assert.doesNotMatch(strongPolish, /border-color:\s*transparent/);

    const normalThemeCss = mods.fx.buildFullHostThemeCss('obsidian', 'prism', true, { isDark: true, strongContrast: false });
    const strongThemeCss = mods.fx.buildFullHostThemeCss('obsidian', 'prism', true, { isDark: true, strongContrast: true });
    assert.match(normalThemeCss, /--border:[^;]+!important/);
    assert.doesNotMatch(strongThemeCss, /--border:[^;]+!important/);

    const fxSrc = readFileSync(join(repoRoot, 'src/cdp-layer/prism-fx.ts'), 'utf8');
    assert.doesNotMatch(
      fxSrc,
      /!\s*document\.body\.classList\.contains\(['"]theme-light['"]\)/,
      'prism-fx.ts 不应再使用裸 !document.body.classList.contains("theme-light") 判断宿主暗亮态'
    );
  } finally {
    mods.cleanup();
  }
});
