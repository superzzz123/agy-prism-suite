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
        const mTestContains = /^\[data-testid\*="([^"]+)"\]$/.exec(s);
        if (mTestContains) return testid.includes(mTestContains[1]);
        const mClsContains = /^\[class\*="([^"]+)"\]$/.exec(s);
        if (mClsContains) return className.includes(mClsContains[1]);
        const mAriaContains = /^button\[aria-label\*="([^"]+)"(?:\s+i)?\]$/i.exec(s);
        if (mAriaContains) {
          return tag.toUpperCase() === 'BUTTON' && String(attrMap.get('aria-label') || '').toLowerCase().includes(mAriaContains[1].toLowerCase());
        }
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

test('v2.40 宿主选择器真源：识别原生 scroll-to-top 与侧栏内联 Plugins 入口', async () => {
  const { mod, cleanup } = await importTsModule('src/cdp-layer/host-selectors.ts');
  try {
    assert.ok(mod.HOST_SELECTORS.scrollTopButton, '必须登记 v2.40 原生 scrollTopButton 锚点');
    const root = createFakeEl({ tag: 'BODY' });
    const inlinePlugin = createFakeEl({ testid: 'sidebar-plugins-item' });
    const topBtn = createFakeEl({ tag: 'BUTTON', attrs: { 'aria-label': 'Scroll to top' } });
    for (const ch of [inlinePlugin, topBtn]) {
      ch.parentElement = root;
      root.children.push(ch);
    }
    const snap = mod.probeHostCompatSnapshot(root);
    assert.equal(snap.hasPluginRowGroup, true, '应识别 v2.40 侧栏内联 Plugins 条目');
    assert.equal(snap.hasNativeScrollTop, true, '应识别 v2.40 悬浮 Scroll-to-Top 按钮');
  } finally {
    cleanup();
  }
});

test('v2.40 Layer 2 契约：原生滚动按钮避让与弹窗退让、右键放行 Mute Tab/Save Image、Diff 属性跳过与压缩上限对齐', async () => {
  const domTurboSrc = readFileSync(join(rootDir, 'src/cdp-layer/dom-turbo.ts'), 'utf8');
  const prismFxSrc = readFileSync(join(rootDir, 'src/cdp-layer/prism-fx.ts'), 'utf8');
  const switcherSrc = readFileSync(join(rootDir, 'src/cdp-layer/sidebar-switcher.ts'), 'utf8');
  const ctxMenuSrc = readFileSync(join(rootDir, 'src/cdp-layer/context-menus.ts'), 'utf8');
  const domI18nSrc = readFileSync(join(rootDir, 'src/cdp-layer/dom-i18n.ts'), 'utf8');
  const surfaceSrc = readFileSync(join(rootDir, 'src/cdp-layer/host-surface-polish.ts'), 'utf8');
  const compactSrc = readFileSync(join(rootDir, 'src/cdp-layer/compact-trigger.ts'), 'utf8');

  // 1. dom-turbo 避让原生 Scroll-to-Top 与模态弹窗，并监听原生滚动按钮防拽回
  assert.match(domTurboSrc, /NATIVE_SCROLL_TOP_SELECTOR/);
  assert.match(domTurboSrc, /HOST_MODAL_OVERLAY_SELECTOR/);
  assert.match(domTurboSrc, /onNativeScrollControlIntent/);

  // 2. prism-fx 扫描原生 dialog[open] 并为 scroll-to-top 与内联插件项换肤
  assert.match(prismFxSrc, /'dialog\[open\]'/);
  assert.match(prismFxSrc, /\[data-testid="scroll-to-top"\]/);
  assert.match(prismFxSrc, /\[data-testid="sidebar-plugins-item"\]/);

  // 3. sidebar-switcher 兼容内联插件包裹层并在侧栏兄弟 style/class 变化时同步几何
  assert.match(switcherSrc, /sidebar-plugins-item/);
  assert.match(switcherSrc, /this\.observedSidebar\.contains\(record\.target\)/);

  // 4. context-menus 放行内置浏览器标签栏（Mute Tab）与对话内 <img>（Save Image）
  assert.match(ctxMenuSrc, /\[role="tablist"\],\s*\[role="tab"\]/);
  assert.match(ctxMenuSrc, /target\.tagName === 'IMG'/);

  // 5. dom-i18n 属性跳过列表含 diff-view；host-surface-polish 含繁体停止執行；compact-trigger 排除 floating-composer/dialog
  const skipAttrBlock = domI18nSrc.slice(domI18nSrc.indexOf('SKIP_ATTR_ANCESTOR_SELECTOR'));
  assert.match(skipAttrBlock, /\[data-testid\*="diff-view"\]/);
  assert.match(surfaceSrc, /停止執行/);
  assert.match(compactSrc, /floating-composer/);
  assert.match(compactSrc, /dialog\[open\]/);

  // 6. 上下文压缩上限对齐逻辑验证
  const { mod: guardMod, cleanup } = await importTsModule('src/cdp-layer/context-guard.ts');
  try {
    assert.equal(
      guardMod.resolveEffectiveContextUsagePercent(
        { contextUsagePercent: 42 },
        { ceilingSource: 'observed_median', observedCeilingTokens: 500_000, usagePercent: 84 }
      ),
      84,
      '观测到有效压缩上限时应采用更高压缩上限百分比对齐 CLI v1.5.30'
    );
    assert.equal(
      guardMod.resolveEffectiveContextUsagePercent(
        { contextUsagePercent: 42 },
        { ceilingSource: 'reported_max', observedCeilingTokens: 1_000_000, usagePercent: 42 }
      ),
      42
    );
  } finally {
    cleanup();
  }
});

test('v2.40 DomTurbo 运行时行为：点击原生回底不拽回、避让原生 Scroll-to-Top 且打开弹窗自动隐藏', async () => {
  const { mod, cleanup } = await importTsModule('src/cdp-layer/dom-turbo.ts');
  try {
    const docListeners = new Map();
    const scrollerListeners = new Map();
    const bodyChildren = [];
    const extraElements = [];

    const makeElement = (tag, opts = {}) => {
      const attrs = new Map(Object.entries(opts.attrs || {}));
      const style = {};
      const el = {
        nodeType: 1,
        tagName: tag.toUpperCase(),
        id: opts.id || '',
        className: opts.className || '',
        hidden: false,
        style,
        children: [],
        parentElement: null,
        scrollTop: opts.scrollTop ?? 0,
        scrollHeight: opts.scrollHeight ?? 3000,
        clientHeight: opts.clientHeight ?? 800,
        shadowRoot: null,
        attachShadow() {
          const sr = {
            innerHTML: '',
            querySelector: () => null,
            addEventListener: () => {},
            removeEventListener: () => {}
          };
          el.shadowRoot = sr;
          return sr;
        },
        appendChild(ch) {
          ch.parentElement = el;
          el.children.push(ch);
          return ch;
        },
        remove() {
          const idx = bodyChildren.indexOf(el);
          if (idx >= 0) bodyChildren.splice(idx, 1);
        },
        getBoundingClientRect: () => opts.rect || { left: 260, top: 60, width: 900, height: 740, right: 1160, bottom: 800 },
        getAttribute: (k) => attrs.get(k) ?? null,
        hasAttribute: (k) => attrs.has(k),
        setAttribute: (k, v) => attrs.set(k, String(v)),
        addEventListener(type, fn) {
          const list = scrollerListeners.get(type) || [];
          list.push(fn);
          scrollerListeners.set(type, list);
        },
        removeEventListener() {},
        matches(sel) {
          return sel.split(',').some((part) => {
            const s = part.trim();
            if (s === 'dialog[open]') return el.tagName === 'DIALOG' && attrs.has('open');
            if (s.startsWith('.')) return el.className.split(/\s+/).includes(s.slice(1));
            const mIdPrefix = /^\[id\^="([^"]+)"\]$/.exec(s);
            if (mIdPrefix) return el.id.startsWith(mIdPrefix[1]);
            const mTest = /^\[data-testid="([^"]+)"\]$/.exec(s);
            if (mTest) return attrs.get('data-testid') === mTest[1];
            const mTestContains = /^\[data-testid\*="([^"]+)"\]$/.exec(s);
            if (mTestContains) return String(attrs.get('data-testid') || '').includes(mTestContains[1]);
            const mAria = /^button\[aria-label\*="([^"]+)"(?:\s+i)?\]$/i.exec(s);
            if (mAria) return el.tagName === 'BUTTON' && String(attrs.get('aria-label') || '').toLowerCase().includes(mAria[1].toLowerCase());
            const mAttr = /^\[([^=\]]+)="([^"]+)"\]$/.exec(s);
            if (mAttr) return attrs.get(mAttr[1]) === mAttr[2];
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
        querySelector: () => null,
        querySelectorAll: () => []
      };
      return el;
    };

    const scroller = makeElement('div', { attrs: { 'data-testid': 'autoscroll-viewport' }, scrollTop: 2200, scrollHeight: 3000, clientHeight: 800 });
    const nativeTopBtn = makeElement('button', {
      attrs: { 'data-testid': 'scroll-to-top', 'aria-label': 'Scroll to top' },
      rect: { left: 1080, top: 736, width: 56, height: 36, right: 1136, bottom: 772 }
    });
    const nativeBottomBtn = makeElement('button', {
      attrs: { 'data-testid': 'scroll-to-bottom', 'aria-label': 'Scroll to bottom' },
      rect: { left: 1080, top: 736, width: 56, height: 36, right: 1136, bottom: 772 }
    });
    const settingsDialog = makeElement('dialog', {
      attrs: { open: '' },
      rect: { left: 200, top: 100, width: 800, height: 600, right: 1000, bottom: 700 }
    });

    const win = {
      innerWidth: 1200,
      innerHeight: 860,
      getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1', overflowY: 'auto' }),
      addEventListener() {},
      removeEventListener() {}
    };
    const body = {
      appendChild(ch) { bodyChildren.push(ch); return ch; }
    };
    const head = {
      appendChild() {},
      querySelector: () => null
    };
    const doc = {
      body,
      head,
      documentElement: makeElement('html'),
      defaultView: win,
      scrollingElement: null,
      createElement: (tag) => makeElement(tag),
      getElementById: (id) => bodyChildren.find((c) => c.id === id) || null,
      addEventListener(type, fn) {
        const list = docListeners.get(type) || [];
        list.push(fn);
        docListeners.set(type, list);
      },
      removeEventListener() {},
      querySelector(sel) {
        return extraElements.find((e) => e.matches(sel)) ?? null;
      },
      querySelectorAll(sel) {
        return extraElements.filter((e) => e.matches(sel));
      }
    };

    const ctrl = new mod.DomTurboController({
      document: doc,
      domTurboEnabled: true,
      antiScrollJumpEnabled: true,
      findScrollContainer: () => scroller,
      findTurnElements: () => []
    });
    // 触发一次用户上滚锁定
    for (const fn of scrollerListeners.get('wheel') || []) fn({ type: 'wheel', deltaY: -120 });
    scroller.scrollTop = 1400;
    for (const fn of scrollerListeners.get('scroll') || []) fn({ type: 'scroll' });
    assert.equal(ctrl.getScrollLockState().locked, true, '上滚超过阈值后应进入阅读锚点锁定');

    // 1. 存在可见原生 Scroll-to-Top 按钮时，自绘回底按钮应自动抬升避让而非重叠
    extraElements.push(nativeTopBtn);
    ctrl.positionJump();
    const jumpHost = bodyChildren.find((c) => c.id === mod.DOM_TURBO_JUMP_HOST_ID);
    assert.ok(jumpHost, '锁定态应挂载回底按钮');
    assert.notEqual(jumpHost.style.display, 'none');
    const bottomPx = Number.parseFloat(jumpHost.style.bottom);
    assert.ok(bottomPx >= (win.innerHeight - nativeTopBtn.getBoundingClientRect().top), `应抬升避让原生回顶按钮，实得 bottom=${bottomPx}`);

    // 2. 打开原生 <dialog open> 弹窗时，自绘回底按钮必须隐藏防压盖
    extraElements.push(settingsDialog);
    ctrl.positionJump();
    assert.equal(jumpHost.style.display, 'none', '打开模态弹窗时必须隐藏自绘回底按钮');
    extraElements.pop();

    // 3. 点击原生 Scroll-to-Bottom 按钮应解除锚点锁定，绝不拽回旧阅读位置
    for (const fn of docListeners.get('click') || []) fn({ type: 'click', target: nativeBottomBtn });
    assert.equal(ctrl.getScrollLockState().locked, false, '点击原生回底按钮后必须立即解除锁定');
    ctrl.dispose();
  } finally {
    cleanup();
  }
});

test('v2.40 简繁中文新增词条覆盖与 Fork in Current Folder 图标匹配', async () => {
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
    assert.equal(forkMod.pickNativeForkIcon('Fork in Current Folder'), 'folder');
    assert.equal(forkMod.pickNativeForkIcon('在当前文件夹分支'), 'folder');
    assert.equal(forkMod.pickNativeForkIcon('Fork in New Git Worktree'), 'diff');
  } finally {
    c1(); c2(); c3();
  }
});
