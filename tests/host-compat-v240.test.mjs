import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

async function importTsModule(relPath) {
  const dir = mkdtempSync(join(tmpdir(), 'agy-compat-v240-'));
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

function createFakeEl({
  testid = '',
  id = '',
  className = '',
  tag = 'DIV',
  textContent = '',
  rect = { left: 0, top: 0, width: 100, height: 30, right: 100, bottom: 30 },
  attrs = {},
  naturalWidth = 0,
  naturalHeight = 0
} = {}) {
  const attrMap = new Map(Object.entries(attrs));
  if (testid) attrMap.set('data-testid', testid);
  const el = {
    nodeType: 1,
    tagName: tag.toUpperCase(),
    id,
    className,
    textContent,
    hidden: false,
    style: {},
    parentElement: null,
    children: [],
    childNodes: [],
    naturalWidth,
    naturalHeight,
    getBoundingClientRect: () => rect,
    getAttribute: (k) => (attrMap.has(k) ? attrMap.get(k) : null),
    hasAttribute: (k) => attrMap.has(k),
    setAttribute: (k, v) => attrMap.set(k, String(v)),
    removeAttribute: (k) => attrMap.delete(k),
    appendChild(ch) {
      ch.parentElement = el;
      el.children.push(ch);
      el.childNodes.push(ch);
      return ch;
    },
    matches(sel) {
      return sel.split(',').some((part) => {
        const s = part.trim();
        if (!s) return false;
        if (s === 'dialog[open]') return el.tagName === 'DIALOG' && attrMap.has('open');
        if (s.startsWith('#')) return el.id === s.slice(1);
        if (s.startsWith('.')) return el.className.split(/\s+/).includes(s.slice(1));
        const mIdPrefix = /^\[id\^="([^"]+)"\]$/.exec(s);
        if (mIdPrefix) return el.id.startsWith(mIdPrefix[1]);
        const mTest = /^\[data-testid="([^"]+)"\]$/.exec(s);
        if (mTest) return attrMap.get('data-testid') === mTest[1];
        const mTestContains = /^\[data-testid\*="([^"]+)"\]$/.exec(s);
        if (mTestContains) return String(attrMap.get('data-testid') || '').includes(mTestContains[1]);
        const mClsContains = /^\[class\*="([^"]+)"\]$/.exec(s);
        if (mClsContains) return el.className.includes(mClsContains[1]);
        const mAriaContains = /^button\[aria-label\*="([^"]+)"(?:\s+i)?\]$/i.exec(s);
        if (mAriaContains) {
          return el.tagName === 'BUTTON' && String(attrMap.get('aria-label') || '').toLowerCase().includes(mAriaContains[1].toLowerCase());
        }
        const mAttr = /^\[([^=\]]+)="([^"]+)"\]$/.exec(s);
        if (mAttr) return attrMap.get(mAttr[1]) === mAttr[2];
        const mAttrOnly = /^\[([^=\]]+)\]$/.exec(s);
        if (mAttrOnly) return attrMap.has(mAttrOnly[1]);
        return el.tagName.toLowerCase() === s.toLowerCase();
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
      return el.querySelectorAll(sel)[0] ?? null;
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

test('v2.40 宿主选择器真源：识别原生 scroll-to-top、侧栏内联 Plugins 与简繁回底译文', async () => {
  const { mod, cleanup } = await importTsModule('src/cdp-layer/host-selectors.ts');
  try {
    assert.ok(mod.HOST_SELECTORS.scrollTopButton, '必须登记 v2.40 原生 scrollTopButton 锚点');
    const bottomSel = mod.buildHostSelector('scrollBottomButton');
    assert.match(bottomSel, /滚动到底部/);
    assert.match(bottomSel, /捲動至底部/);
    assert.match(bottomSel, /Back to bottom/i);

    const root = createFakeEl({ tag: 'BODY' });
    root.appendChild(createFakeEl({ testid: 'sidebar-plugins-item' }));
    root.appendChild(createFakeEl({ tag: 'BUTTON', attrs: { 'aria-label': 'Scroll to top' } }));
    const snap = mod.probeHostCompatSnapshot(root);
    assert.equal(snap.hasPluginRowGroup, true, '应识别 v2.40 侧栏内联 Plugins 条目');
    assert.equal(snap.hasNativeScrollTop, true, '应识别 v2.40 悬浮 Scroll-to-Top 按钮');
  } finally {
    cleanup();
  }
});

test('v2.40 上下文压缩上限对齐：下限护栏防早压雪崩、clamp 边界与弹框压缩按钮联动', async () => {
  const [
    { mod: guardMod, cleanup: c1 },
    { mod: popMod, cleanup: c2 }
  ] = await Promise.all([
    importTsModule('src/cdp-layer/context-guard.ts'),
    importTsModule('src/cdp-layer/popover-views.ts')
  ]);
  try {
    // 1. 合理实测压缩上限（500K / 1M >= 35%）采纳压缩线百分比 84%
    assert.equal(
      guardMod.resolveEffectiveContextUsagePercent(
        { contextUsagePercent: 42, contextMaxTokens: 1_000_000 },
        { ceilingSource: 'observed_median', observedCeilingTokens: 500_000, usagePercent: 84 }
      ),
      84
    );

    // 2. 低位手动 /compact 样本（100K / 1M < 35%）必须被下限护栏拒绝，杜绝自动早压雪崩
    assert.equal(
      guardMod.resolveEffectiveContextUsagePercent(
        { contextUsagePercent: 8.5, contextMaxTokens: 1_000_000 },
        { ceilingSource: 'observed_median', observedCeilingTokens: 100_000, usagePercent: 85 }
      ),
      8.5
    );

    // 3. 关闭 contextXray 时仅采用原始窗口占比
    assert.equal(
      guardMod.resolveEffectiveContextUsagePercent(
        { contextUsagePercent: 42, contextMaxTokens: 1_000_000 },
        { ceilingSource: 'observed_median', observedCeilingTokens: 500_000, usagePercent: 84 },
        { contextXrayEnabled: false }
      ),
      42
    );

    // 4. 异常超界百分比必须 clamp 到 [0, 100]
    assert.equal(
      guardMod.resolveEffectiveContextUsagePercent(
        { contextUsagePercent: -10, contextMaxTokens: 200_000 },
        { ceilingSource: 'observed_median', observedCeilingTokens: 150_000, usagePercent: 135 }
      ),
      100
    );

    // 5. popover-views 上下文弹框与压缩上限口径联动：窗口 42% 但实测上限达 84% 时必须显示「压缩」按钮与压缩线提示
    const ctxPopHtml = popMod.renderPopoverBodyHtml({
      kind: 'context',
      isDark: true,
      session: {
        conversationId: 'c1',
        title: 'Test',
        modelName: 'gemini-4-neon',
        contextUsedTokens: 420_000,
        contextMaxTokens: 1_000_000,
        contextUsagePercent: 42,
        totalInputTokens: 200_000,
        totalCacheReadTokens: 220_000,
        totalOutputTokens: 12_000,
        estimatedCostUsd: 0.5,
        cacheHitRate: 0.5,
        generationCount: 5,
        categories: [],
        recentTurns: []
      },
      contextXray: {
        ceilingSource: 'observed_median',
        observedCeilingTokens: 500_000,
        usagePercent: 84,
        compactionCount: 1,
        compactedPrompts: 0,
        retainedPrompts: 5,
        skills: [],
        toolCategoryBytes: { read_search: 0, terminal: 0, edit_write: 0, other: 0 },
        heaviestSteps: [],
        hotFiles: [],
        topContributors: []
      },
      quotaGroups: [],
      quotaState: 'available',
      modelLabel: 'Gemini 4 Neon',
      vizStyle: 'vial',
      subTrack: 'comp',
      trendMode: 'total',
      speedChart: 'line',
      heatmapMetric: 'tokens',
      usageFilter: 'all',
      usageView: 'summary',
      compactNotice: ''
    });
    assert.match(ctxPopHtml, /data-act="compact"/, '逼近实测压缩线时弹框必须展现一键压缩按钮');
    assert.match(ctxPopHtml, /逼近实测压缩线|Near observed compact ceiling/);
  } finally {
    c1();
    c2();
  }
});

test('v2.40 DomTurbo 事件驱动运行时：MutationObserver 自动避让原生回顶、响应 dialog[open] 显隐、忽略小非模态气泡且完整清理监听', async () => {
  const { mod, cleanup } = await importTsModule('src/cdp-layer/dom-turbo.ts');
  try {
    const docListeners = new Map();
    const scrollerListeners = new Map();
    const bodyChildren = [];
    const extraElements = [];
    const observerRecordsCbs = [];

    class FakeMutationObserver {
      constructor(cb) {
        this.cb = cb;
        this.disconnected = false;
        this.observedOpts = null;
        observerRecordsCbs.push(this);
      }
      observe(_target, opts) {
        this.observedOpts = opts;
      }
      disconnect() {
        this.disconnected = true;
      }
      trigger(records) {
        if (!this.disconnected) this.cb(records);
      }
    }

    const addListener = (map, type, fn) => {
      const list = map.get(type) || [];
      list.push(fn);
      map.set(type, list);
    };
    const removeListener = (map, type, fn) => {
      const list = map.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    };

    const makeElement = (tag, opts = {}) => {
      const el = createFakeEl({
        tag,
        id: opts.id || '',
        className: opts.className || '',
        rect: opts.rect || { left: 260, top: 60, width: 900, height: 740, right: 1160, bottom: 800 },
        attrs: opts.attrs || {}
      });
      el.scrollTop = opts.scrollTop ?? 0;
      el.scrollHeight = opts.scrollHeight ?? 3000;
      el.clientHeight = opts.clientHeight ?? 800;
      el.shadowRoot = null;
      el.attachShadow = () => {
        const sr = { innerHTML: '', querySelector: () => null, addEventListener: () => {}, removeEventListener: () => {} };
        el.shadowRoot = sr;
        return sr;
      };
      el.remove = () => {
        const idx = bodyChildren.indexOf(el);
        if (idx >= 0) bodyChildren.splice(idx, 1);
      };
      el.addEventListener = (type, fn) => addListener(scrollerListeners, type, fn);
      el.removeEventListener = (type, fn) => removeListener(scrollerListeners, type, fn);
      return el;
    };

    const scroller = makeElement('div', { attrs: { 'data-testid': 'autoscroll-viewport' }, scrollTop: 2200, scrollHeight: 3000, clientHeight: 800 });
    const nativeTopBtn = makeElement('button', {
      attrs: { 'data-testid': 'scroll-to-top', 'aria-label': 'Scroll to top' },
      rect: { left: 1080, top: 736, width: 56, height: 36, right: 1136, bottom: 772 }
    });
    const nativeBottomBtnCn = makeElement('button', {
      attrs: { 'aria-label': '滚动到底部' },
      rect: { left: 1080, top: 736, width: 56, height: 36, right: 1136, bottom: 772 }
    });
    const settingsDialog = makeElement('dialog', {
      attrs: {},
      rect: { left: 200, top: 100, width: 800, height: 600, right: 1000, bottom: 700 }
    });
    const smallPopover = makeElement('div', {
      attrs: { role: 'dialog' },
      rect: { left: 40, top: 40, width: 160, height: 80, right: 200, bottom: 120 }
    });

    const win = {
      innerWidth: 1200,
      innerHeight: 860,
      MutationObserver: FakeMutationObserver,
      getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1', overflowY: 'auto' }),
      addEventListener() {},
      removeEventListener() {}
    };
    const body = createFakeEl({ tag: 'BODY' });
    body.appendChild = (ch) => {
      ch.parentElement = body;
      bodyChildren.push(ch);
      return ch;
    };
    const head = { appendChild() {}, querySelector: () => null };
    const doc = {
      body,
      head,
      documentElement: makeElement('html'),
      defaultView: win,
      scrollingElement: null,
      createElement: (tag) => makeElement(tag),
      getElementById: (id) => bodyChildren.find((c) => c.id === id) || null,
      addEventListener: (type, fn) => addListener(docListeners, type, fn),
      removeEventListener: (type, fn) => removeListener(docListeners, type, fn),
      querySelector: (sel) => extraElements.find((e) => e.matches(sel)) ?? null,
      querySelectorAll: (sel) => extraElements.filter((e) => e.matches(sel))
    };

    const ctrl = new mod.DomTurboController({
      document: doc,
      domTurboEnabled: true,
      antiScrollJumpEnabled: true,
      findScrollContainer: () => scroller,
      findTurnElements: () => []
    });
    const bodyObserver = observerRecordsCbs[0];
    assert.ok(bodyObserver, '应注册根 MutationObserver');
    assert.equal(bodyObserver.observedOpts?.attributes, true, '必须监听 dialog open 属性变更');
    assert.ok(bodyObserver.observedOpts?.attributeFilter?.includes('open'), 'attributeFilter 必须包含 open');
    assert.ok(!bodyObserver.observedOpts?.attributeFilter?.includes('style'), '严禁在 document.body 根观察器监听高频 style 属性');
    assert.ok(!bodyObserver.observedOpts?.attributeFilter?.includes('class'), '严禁在 document.body 根观察器监听高频 class 属性');

    // 上滚锁定并挂载 jumpHost
    for (const fn of scrollerListeners.get('wheel') || []) fn({ type: 'wheel', deltaY: -120 });
    scroller.scrollTop = 1400;
    for (const fn of scrollerListeners.get('scroll') || []) fn({ type: 'scroll' });
    assert.equal(ctrl.getScrollLockState().locked, true);
    const jumpHost = bodyChildren.find((c) => c.id === mod.DOM_TURBO_JUMP_HOST_ID);
    assert.ok(jumpHost, '锁定态应自动挂载自绘回底按钮');

    // 1. 仅通过真实 MutationObserver 投递新增原生 Scroll-to-Top 按钮（绝不直调私有 positionJump）
    extraElements.push(nativeTopBtn);
    bodyObserver.trigger([{ type: 'childList', target: body, addedNodes: [nativeTopBtn], removedNodes: [] }]);
    await new Promise((r) => setTimeout(r, 70));
    const bottomPx = Number.parseFloat(jumpHost.style.bottom);
    assert.ok(bottomPx >= (win.innerHeight - nativeTopBtn.getBoundingClientRect().top), `动态出现原生回顶按钮后应自动抬升避让，实得 bottom=${bottomPx}`);

    // 2. 插入小型非模态 [role="dialog"] 气泡（左上角、不重叠）：绝不误隐藏自绘回底按钮
    extraElements.push(smallPopover);
    bodyObserver.trigger([{ type: 'childList', target: body, addedNodes: [smallPopover], removedNodes: [] }]);
    await new Promise((r) => setTimeout(r, 70));
    assert.notEqual(jumpHost.style.display, 'none', '小型非模态 [role="dialog"] 不应误隐藏回底按钮');
    extraElements.pop();

    // 3. 通过真实 attributes='open' 突变打开原生 <dialog open>：自绘回底按钮自动隐藏
    extraElements.push(settingsDialog);
    settingsDialog.setAttribute('open', '');
    bodyObserver.trigger([{ type: 'attributes', attributeName: 'open', target: settingsDialog, addedNodes: [], removedNodes: [] }]);
    await new Promise((r) => setTimeout(r, 70));
    assert.equal(jumpHost.style.display, 'none', 'dialog[open] 打开后应由 MutationObserver 自动隐藏回底按钮');

    // 4. 关闭 <dialog open>：自绘回底按钮自动恢复显示
    settingsDialog.removeAttribute('open');
    bodyObserver.trigger([{ type: 'attributes', attributeName: 'open', target: settingsDialog, addedNodes: [], removedNodes: [] }]);
    await new Promise((r) => setTimeout(r, 70));
    assert.notEqual(jumpHost.style.display, 'none', 'dialog 关闭后应自动恢复回底按钮');
    extraElements.pop();

    // 5. 点击原生 Scroll-to-Top 按钮应授予滚动意图窗口，放行宿主滚至顶部 0 而绝不拽回旧锚点 1400
    for (const fn of [...(docListeners.get('click') || [])]) fn({ type: 'click', target: nativeTopBtn });
    scroller.scrollTop = 0;
    for (const fn of scrollerListeners.get('scroll') || []) fn({ type: 'scroll' });
    assert.equal(scroller.scrollTop, 0, '点击原生回顶按钮后滚至顶部绝不能被拽回旧锚点');

    // 点击简体译文「滚动到底部」原生按钮，必须立即解除锁定
    for (const fn of [...(docListeners.get('click') || [])]) fn({ type: 'click', target: nativeBottomBtnCn });
    assert.equal(ctrl.getScrollLockState().locked, false, '点击中文 aria-label 滚动到底部按钮必须解除锁定');

    // 6. dispose() 后所有 doc/scroller 监听器必须被真实 removeEventListener 清零
    ctrl.dispose();
    assert.equal(bodyObserver.disconnected, true);
    for (const [ev, list] of docListeners.entries()) {
      assert.equal(list.length, 0, `dispose() 后 document.${ev} 监听器必须清空`);
    }
    for (const [ev, list] of scrollerListeners.entries()) {
      assert.equal(list.length, 0, `dispose() 后 scroller.${ev} 监听器必须清空`);
    }
  } finally {
    cleanup();
  }
});

test('v2.40 运行时组件门禁：prism-fx 全屏 dialog 退让、surface-polish 繁体按钮、compact-trigger 排除浮框/弹窗、dom-i18n 跳过 diff-view', async () => {
  const [
    { mod: fxMod, cleanup: c1 },
    { mod: surfaceMod, cleanup: c2 },
    { mod: compactMod, cleanup: c3 },
    { mod: i18nMod, cleanup: c4 },
    { mod: cnMod, cleanup: c5 }
  ] = await Promise.all([
    importTsModule('src/cdp-layer/prism-fx.ts'),
    importTsModule('src/cdp-layer/host-surface-polish.ts'),
    importTsModule('src/cdp-layer/compact-trigger.ts'),
    importTsModule('src/cdp-layer/dom-i18n.ts'),
    importTsModule('src/i18n/locales/host-zh-CN.ts')
  ]);
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  try {
    // 1. buildHostSurfacePolishCss 含繁体「停止執行」且无顶层 :has()
    const polishCss = surfaceMod.buildHostSurfacePolishCss({
      enabled: true,
      isDark: true,
      accentPreset: 'emerald',
      motionLevel: 'full'
    });
    assert.match(polishCss, /停止執行/);
    assert.doesNotMatch(polishCss, /:has\(/);

    // 2. scanVisibleOverlayPortals 不跳过铺满视口的原生 <dialog open>
    const fullScreenDialog = createFakeEl({
      tag: 'DIALOG',
      attrs: { open: '' },
      rect: { left: 0, top: 0, width: 1200, height: 860, right: 1200, bottom: 860 }
    });
    globalThis.window = {
      innerWidth: 1200,
      innerHeight: 860,
      getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1', zIndex: '50' })
    };
    globalThis.document = {
      body: createFakeEl({ tag: 'BODY' }),
      documentElement: createFakeEl({ tag: 'HTML' }),
      querySelectorAll: (sel) => (fullScreenDialog.matches(sel) ? [fullScreenDialog] : [])
    };
    const overlayRes = fxMod.scanVisibleOverlayPortals({ includePluginOverlays: false });
    assert.equal(overlayRes.hasActiveOverlay, true, '铺满视口的原生 <dialog open> 必须被识别为活跃覆盖层');
    assert.equal(overlayRes.minOverlayZ, 50);

    // 3. findMainComposerAndEditor 严格跳过 .agy-floating-composer 与 dialog[open]，命中主对话编辑器
    const root = createFakeEl({ tag: 'MAIN' });
    const floatingWrap = createFakeEl({ className: 'agy-floating-composer' });
    const floatingCard = createFakeEl({ testid: 'agent-input-box', rect: { left: 0, top: 0, width: 400, height: 80, right: 400, bottom: 80 } });
    const floatingEditor = createFakeEl({ attrs: { 'data-lexical-editor': 'true', contenteditable: 'true' }, rect: { left: 0, top: 0, width: 380, height: 40, right: 380, bottom: 40 } });
    floatingCard.appendChild(floatingEditor);
    floatingWrap.appendChild(floatingCard);

    const modalWrap = createFakeEl({ tag: 'DIALOG', attrs: { open: '' } });
    const modalCard = createFakeEl({ testid: 'agent-input-box', rect: { left: 0, top: 0, width: 400, height: 80, right: 400, bottom: 80 } });
    const modalEditor = createFakeEl({ attrs: { 'data-lexical-editor': 'true', contenteditable: 'true' }, rect: { left: 0, top: 0, width: 380, height: 40, right: 380, bottom: 40 } });
    modalCard.appendChild(modalEditor);
    modalWrap.appendChild(modalCard);

    const mainCard = createFakeEl({ testid: 'agent-input-box', rect: { left: 0, top: 600, width: 600, height: 100, right: 600, bottom: 700 } });
    const mainEditor = createFakeEl({ id: 'main-editor', attrs: { 'data-lexical-editor': 'true', contenteditable: 'true' }, rect: { left: 0, top: 610, width: 580, height: 60, right: 580, bottom: 670 } });
    mainCard.appendChild(mainEditor);

    root.appendChild(floatingWrap);
    root.appendChild(modalWrap);
    root.appendChild(mainCard);
    globalThis.document = {
      body: root,
      querySelectorAll: (sel) => root.querySelectorAll(sel),
      querySelector: (sel) => root.querySelector(sel)
    };
    const found = compactMod.findMainComposerAndEditor(null);
    assert.equal(found.editor?.id, 'main-editor', '必须跳过悬浮框与 dialog[open] 并精准选中主对话编辑器');

    // 4. HostDomTranslator 跳过 diff-view 内属性翻译，同时正确翻译带千分位的 remaining 文本
    const diffContainer = createFakeEl({ testid: 'code-diff-view-pane' });
    const diffBtn = createFakeEl({ tag: 'BUTTON', attrs: { 'aria-label': 'Mute Tab', title: 'Save Image' } });
    diffContainer.appendChild(diffBtn);
    const normalBtn = createFakeEl({ tag: 'BUTTON', attrs: { 'aria-label': 'Mute Tab', title: '1,200 remaining' } });
    const pageBody = createFakeEl({ tag: 'BODY' });
    pageBody.appendChild(diffContainer);
    pageBody.appendChild(normalBtn);
    const prevNode = globalThis.Node;
    globalThis.Node = { ELEMENT_NODE: 1, TEXT_NODE: 3 };
    globalThis.document = {
      body: pageBody,
      addEventListener() {},
      removeEventListener() {}
    };
    globalThis.window = {
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout
    };
    try {
      const translator = new i18nMod.HostDomTranslator();
      translator.apply(cnMod.HOST_LOCALE_ZH_CN);
      await new Promise((r) => setTimeout(r, 40));
      assert.equal(diffBtn.getAttribute('aria-label'), 'Mute Tab', 'diff-view 内元素属性必须跳过不被翻译');
      assert.equal(diffBtn.getAttribute('title'), 'Save Image');
      assert.equal(normalBtn.getAttribute('aria-label'), '静音标签页');
      assert.equal(normalBtn.getAttribute('title'), '剩余 1,200');
      translator.apply(null);
    } finally {
      globalThis.Node = prevNode;
    }
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
    c1(); c2(); c3(); c4(); c5();
  }
});

test('v2.40 PrismContextMenuController 运行时右键放行：dialog[open]、browser-tab、文件 tab 优先菜单与大图/小图标分流', async () => {
  const { mod, cleanup } = await importTsModule('src/cdp-layer/context-menus.ts');
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevHtmlEl = globalThis.HTMLElement;
  try {
    const docListeners = new Map();
    const bodyChildren = [];
    const body = createFakeEl({ tag: 'BODY' });
    body.appendChild = (ch) => { bodyChildren.push(ch); return ch; };
    globalThis.HTMLElement = Object;
    globalThis.window = {
      innerWidth: 1200,
      innerHeight: 800,
      getSelection: () => ({ toString: () => '' }),
      getComputedStyle: () => ({ overflowY: 'auto', display: 'block', visibility: 'visible', opacity: '1' }),
      addEventListener() {},
      removeEventListener() {}
    };
    globalThis.document = {
      body,
      createElement: (tag) => {
        const el = createFakeEl({ tag });
        el.attachShadow = () => {
          const sr = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {} };
          el.shadowRoot = sr;
          return sr;
        };
        el.remove = () => {};
        return el;
      },
      getElementById: () => null,
      addEventListener: (t, fn) => {
        const list = docListeners.get(t) || [];
        list.push(fn);
        docListeners.set(t, list);
      },
      removeEventListener() {}
    };

    const ctrl = new mod.PrismContextMenuController({
      themeMode: 'prism-obsidian',
      isDark: () => true,
      resolveWorkspaceRoot: () => '/repo',
      onFileAction: () => {}
    });
    const ctxHandlers = docListeners.get('contextmenu') || [];
    assert.ok(ctxHandlers.length > 0);
    const dispatchRightClick = (target) => {
      let prevented = false;
      const ev = {
        target,
        clientX: 100,
        clientY: 100,
        shiftKey: false,
        preventDefault() { prevented = true; },
        stopPropagation() {},
        stopImmediatePropagation() {},
        composedPath: () => [target]
      };
      for (const fn of ctxHandlers) fn(ev);
      return prevented;
    };

    // 1. dialog[open] 内带 data-uri 文件元素必须放行给原生菜单
    const openDialog = createFakeEl({ tag: 'DIALOG', attrs: { open: '' } });
    const dialogFile = createFakeEl({ attrs: { 'data-uri': 'file:///repo/a.ts' } });
    openDialog.appendChild(dialogFile);
    assert.equal(dispatchRightClick(dialogFile), false, 'dialog[open] 内右键必须放行');

    // 2. 内置浏览器标签页放行保留 Mute Tab
    const browserTab = createFakeEl({ testid: 'browser-tab-0', attrs: { role: 'tab' } });
    assert.equal(dispatchRightClick(browserTab), false, 'browser-tab 必须放行保留原生 Mute Tab');

    // 3. 宿主文件标签页（role="tab" + data-uri）必须仍弹出 Prism 文件菜单
    const fileTab = createFakeEl({ attrs: { role: 'tab', 'data-uri': 'file:///repo/app.ts' } });
    assert.equal(dispatchRightClick(fileTab), true, '带 data-uri 的文件标签页应保留 Prism 文件右键菜单');

    // 4. 对话内大图（320x200）放行保留 Save Image；小图标（16x16）不因 img 规则提前放行
    const conv = createFakeEl({ testid: 'conversation-view' });
    const msg = createFakeEl({ testid: 'agent-response', textContent: 'hello' });
    const bigImg = createFakeEl({ tag: 'IMG', rect: { left: 0, top: 0, width: 320, height: 200, right: 320, bottom: 200 }, naturalWidth: 640, naturalHeight: 400 });
    const smallIcon = createFakeEl({ tag: 'IMG', rect: { left: 0, top: 0, width: 16, height: 16, right: 16, bottom: 16 }, naturalWidth: 16, naturalHeight: 16 });
    msg.appendChild(bigImg);
    msg.appendChild(smallIcon);
    conv.appendChild(msg);
    assert.equal(dispatchRightClick(bigImg), false, '对话内大图必须放行保留原生 Save Image');
    assert.equal(dispatchRightClick(smallIcon), true, '16x16 小图标不应误按大图放行');

    ctrl.destroy();
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
    globalThis.HTMLElement = prevHtmlEl;
    cleanup();
  }
});

test('v2.40 简繁中文新增词条与中文 Fork 探测执行全链路匹配', async () => {
  const [
    { mod: cnMod, cleanup: c1 },
    { mod: twMod, cleanup: c2 },
    { mod: forkMod, cleanup: c3 }
  ] = await Promise.all([
    importTsModule('src/i18n/locales/host-zh-CN.ts'),
    importTsModule('src/i18n/locales/host-zh-TW.ts'),
    importTsModule('src/cdp-layer/native-fork-menu.ts')
  ]);
  try {
    const requiredKeys = [
      'Mute Tab',
      'Unmute Tab',
      'Scroll to top',
      'Scroll to bottom',
      'Collapse Plugins',
      'Expand Plugins',
      'Settings Search',
      'Fork in Current Folder',
      'Fork in New Git Worktree',
      'Save Image',
      'Move to Project',
      'Run now',
      'Starting',
      'Quota info unavailable'
    ];
    for (const key of requiredKeys) {
      assert.ok(cnMod.HOST_LOCALE_ZH_CN.exact[key], `简体中文词典缺失 v2.40 词条: ${key}`);
      assert.ok(twMod.HOST_LOCALE_ZH_TW.exact[key], `繁体中文词典缺失 v2.40 词条: ${key}`);
    }

    // 关键回归：简繁新增 Fork 译文必须同时通过 FORK_LABEL_RE 探测匹配与图标识别！
    const cnFolder = cnMod.HOST_LOCALE_ZH_CN.exact['Fork in Current Folder'];
    const cnWorktree = cnMod.HOST_LOCALE_ZH_CN.exact['Fork in New Git Worktree'];
    const twFolder = twMod.HOST_LOCALE_ZH_TW.exact['Fork in Current Folder'];
    const twWorktree = twMod.HOST_LOCALE_ZH_TW.exact['Fork in New Git Worktree'];
    for (const label of [cnFolder, cnWorktree, twFolder, twWorktree, 'Fork in Current Folder', 'Fork in New Git Worktree']) {
      assert.equal(forkMod.isNativeForkMenuLabel(label), true, `中文/英文 Fork 菜单文案必须命中探测正则: ${label}`);
    }
    assert.equal(forkMod.pickNativeForkIcon(cnFolder), 'folder');
    assert.equal(forkMod.pickNativeForkIcon(twFolder), 'folder');
    assert.equal(forkMod.pickNativeForkIcon(cnWorktree), 'diff');
    assert.equal(forkMod.pickNativeForkIcon(twWorktree), 'diff');
  } finally {
    c1(); c2(); c3();
  }
});
