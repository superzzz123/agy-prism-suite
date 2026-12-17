import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

async function importTs(relPath) {
  const res = await esbuild({
    entryPoints: [join(ROOT, relPath)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22'
  });
  const b64 = Buffer.from(res.outputFiles[0].text, 'utf8').toString('base64');
  return import(`data:text/javascript;base64,${b64}`);
}

test('1. 空弹层防白块回归：实底与不透明规则跳过空壳/隐藏/过渡节点并透明化空补全占位', () => {
  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');

  assert.match(
    clientSrc,
    /const visiblePopupGuard =[\s\S]*:not\(:empty\):not\(\[hidden\]\):not\(\[aria-hidden="true"\]\):not\(\[data-closed\]\):not\(\[data-state="closed"\]\):not\(\[data-starting-style\]\):not\(\[data-ending-style\]\):not\(\[data-arrow\]\):not\(\[data-focus-guard\]\)/,
    '实底/不透明弹层守卫必须排除空节点、隐藏态、关闭态、入退场过渡、箭头与焦点守卫'
  );
  assert.match(
    clientSrc,
    /\[data-mention-menu\]\$\{visiblePopupGuard\}/,
    'data-mention-menu 仅在非空且可见时应用实底与 opacity:1'
  );
  assert.match(
    clientSrc,
    /\[data-testid="slash-command-menu"\]\$\{visiblePopupGuard\}/,
    'slash-command-menu 仅在非空且可见时应用实底与 opacity:1'
  );
  assert.match(
    clientSrc,
    /\[data-base-ui-portal\] \[data-side\]:not\(\[role="menu"\]\):not\(\[role="listbox"\]\):not\(\[role="dialog"\]\) > div:not\(\[role="tooltip"\]\)[\s\S]*\$\{genericPortalDivContentGuard\}/,
    'Base UI 宽泛子 div 必须限定包含真实交互内容且非 tooltip 外壳'
  );
  assert.match(
    clientSrc,
    /const emptyLeafShellSelector = ':is\(div, span, ul, ol, section\):empty';/,
    '空壳检测仅限定空容器元素，不得把单子项 input/img/canvas/iframe 误判为空壳'
  );
  assert.match(
    clientSrc,
    /\[data-mention-menu\]:is\(:empty, :has\(> :only-child\$\{emptyLeafShellSelector\}\), :has\(> :only-child > :only-child\$\{emptyLeafShellSelector\}\)\)[\s\S]*background-color:\s*transparent\s*!important;[\s\S]*box-shadow:\s*none\s*!important;[\s\S]*pointer-events:\s*none\s*!important;/,
    '空斜杠/提及补全容器必须重置为透明无边框且不拦截指针事件，防止输入框光标下方出现白块'
  );
});

test('2. 首页工作台弹层置顶策略：斜杠菜单与宿主弹层居于卡片上层而不隐藏卡片，且第二帧幂等无震荡', async () => {
  const {
    HOME_STUDIO_OVERLAY_RAISE_ATTR,
    collectHomeStudioOverlayLiftTargets,
    computeHomeStudioOverlayAvoidance
  } = await importTs('src/cdp-layer/home-studio.ts');
  const { resolveOverlayLiftTarget } = await importTs('src/cdp-layer/prism-fx.ts');

  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');
  assert.match(
    clientSrc,
    /\[\$\{HOME_STUDIO_OVERLAY_RAISE_ATTR\}="1"\]\s*\{\s*z-index:\s*40\s*!important;\s*\}/,
    '宿主页安全 CSS 应仅调整被临时标记的非全局弹层 z-index，不触碰 position/transform'
  );

  const stageRect = { left: 420, top: 110, right: 1120, bottom: 580 };
  const attrs = new Map();
  const fakeLiftEl = {
    hasAttribute(name) { return attrs.has(name); },
    setAttribute(name, val) { attrs.set(name, val); },
    removeAttribute(name) { attrs.delete(name); }
  };

  // 第一帧：斜杠菜单被非全局容器封死（rootZ=null）但可安全抬升 -> 抬升弹层且绝不隐藏工作台卡片
  const frame1Scan = {
    hasActiveOverlay: true,
    minOverlayZ: null,
    hasZeroOrAutoOverlay: true,
    overlayRects: [{ left: 400, top: 520, right: 1120, bottom: 760 }],
    hostOverlays: [
      {
        left: 400,
        top: 520,
        right: 1120,
        bottom: 760,
        rootZ: null,
        isTypeahead: true,
        liftTarget: fakeLiftEl,
        canElevate: true
      }
    ]
  };
  const d1 = computeHomeStudioOverlayAvoidance(stageRect, frame1Scan);
  assert.deepEqual(d1, { zIndex: 1, overlapsOverlay: true, shouldYieldHide: false });
  const t1 = collectHomeStudioOverlayLiftTargets(stageRect, frame1Scan);
  assert.deepEqual(t1, [fakeLiftEl]);
  fakeLiftEl.setAttribute(HOME_STUDIO_OVERLAY_RAISE_ATTR, '1');

  // 第二帧：抬升后计算得到 rootZ=40，依然幂等保持抬升目标和 zIndex=1，绝不出现加删震荡
  const frame2Scan = {
    hasActiveOverlay: true,
    minOverlayZ: 40,
    hasZeroOrAutoOverlay: false,
    overlayRects: [{ left: 400, top: 520, right: 1120, bottom: 760 }],
    hostOverlays: [
      {
        left: 400,
        top: 520,
        right: 1120,
        bottom: 760,
        rootZ: 40,
        isTypeahead: true,
        liftTarget: fakeLiftEl,
        canElevate: true
      }
    ]
  };
  const d2 = computeHomeStudioOverlayAvoidance(stageRect, frame2Scan);
  assert.deepEqual(d2, { zIndex: 1, overlapsOverlay: true, shouldYieldHide: false });
  const t2 = collectHomeStudioOverlayLiftTargets(stageRect, frame2Scan);
  assert.deepEqual(t2, [fakeLiftEl]);

  // 校验 resolveOverlayLiftTarget：绝不触碰受保护全局容器，允许非全局定位层叠容器安全抬升
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  try {
    const body = { tagName: 'BODY', parentElement: null };
    const html = { tagName: 'HTML', parentElement: null };
    const styleMap = new Map();
    const makeEl = (opts = {}) => ({
      tagName: (opts.tag || 'DIV').toUpperCase(),
      id: opts.id || '',
      parentElement: opts.parent || body,
      matches(sel) {
        return sel.split(',').some((part) => {
          const s = part.trim();
          if (s === '#root') return this.id === 'root';
          if (s === '#app') return this.id === 'app';
          return false;
        });
      }
    });
    const rootEl = makeEl({ id: 'root', parent: body });
    const protectedSlash = makeEl({ parent: rootEl });
    const localIsoWrap = makeEl({ id: 'composer-shell', parent: body });
    const localSlash = makeEl({ parent: localIsoWrap });

    styleMap.set(rootEl, { zIndex: 'auto', isolation: 'isolate', position: 'relative', display: 'block' });
    styleMap.set(protectedSlash, { zIndex: '50', position: 'absolute', display: 'block' });
    styleMap.set(localIsoWrap, { zIndex: 'auto', isolation: 'isolate', position: 'relative', display: 'block' });
    styleMap.set(localSlash, { zIndex: '50', position: 'absolute', display: 'block' });

    globalThis.window = { getComputedStyle: (el) => styleMap.get(el) || { zIndex: 'auto', position: 'static', display: 'block' } };
    globalThis.document = { body, documentElement: html };

    assert.equal(resolveOverlayLiftTarget(protectedSlash), null, '被 #root 层叠上下文封死时绝不可触碰 #root');
    assert.equal(resolveOverlayLiftTarget(localSlash), localIsoWrap, '被非全局隔离定位容器封死时应返回该非全局层叠节点以安全抬升');
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
  }
});

test('3. 可滚动输入与消息内容框溢出浅提示：边界判定、模式避让、零文字虚化、亮暗样式与可逆卸载', async () => {
  const {
    SCROLL_AFFORDANCE_ATTR,
    SCROLL_AFFORDANCE_BEFORE_ATTR,
    SCROLL_AFFORDANCE_MODE_ATTR,
    buildScrollAffordanceCss,
    computeScrollOverflowEdge,
    resolveScrollAffordanceStrategy
  } = await importTs('src/cdp-layer/scroll-affordance.ts');

  // 3a. 纵向溢出边界、亚像素误差过滤与首尾内边距容差（防止底部 padding 误判成还有隐藏内容）
  assert.equal(computeScrollOverflowEdge({ scrollTop: 0, clientHeight: 160, scrollHeight: 163 }), '');
  assert.equal(computeScrollOverflowEdge({ scrollTop: 0, clientHeight: 160, scrollHeight: 320 }), 'bottom');
  assert.equal(computeScrollOverflowEdge({ scrollTop: 48, clientHeight: 160, scrollHeight: 320 }), 'both');
  assert.equal(computeScrollOverflowEdge({ scrollTop: 159, clientHeight: 160, scrollHeight: 320 }), 'top');
  assert.equal(computeScrollOverflowEdge({ scrollTop: 0, clientHeight: 20, scrollHeight: 120 }), '');
  assert.equal(
    computeScrollOverflowEdge({ scrollTop: 150, clientHeight: 160, scrollHeight: 320, paddingTop: 8, paddingBottom: 10 }),
    'top',
    '光标滚至最后一行仅剩底部 padding 未滚出时，不得误判底部仍有隐藏内容'
  );
  assert.equal(
    computeScrollOverflowEdge({ scrollTop: 0, clientHeight: 160, scrollHeight: 172, paddingTop: 6, paddingBottom: 8 }),
    '',
    '仅由首尾内边距导致的微小总高溢出不得误判为可滚动'
  );

  // 3b. 布局策略：用户消息气泡采用 sticky-hint 且 prism 避让 ::before；主输入框与编辑区绝不使用 mask-image 虚化文字
  assert.deepEqual(
    resolveScrollAffordanceStrategy({
      role: 'user-message',
      isContentEditable: false,
      isTextarea: false,
      display: 'block',
      flexDirection: 'row',
      hasBorderY: true,
      isPrismBubbleHost: false
    }),
    { mode: 'sticky-hint', allowBeforePseudo: true, allowInsetHint: false }
  );
  assert.deepEqual(
    resolveScrollAffordanceStrategy({
      role: 'user-message',
      isContentEditable: false,
      isTextarea: false,
      display: 'flex',
      flexDirection: 'column',
      hasBorderY: true,
      isPrismBubbleHost: true
    }),
    { mode: 'sticky-hint', allowBeforePseudo: false, allowInsetHint: false }
  );
  assert.deepEqual(
    resolveScrollAffordanceStrategy({
      role: 'composer',
      isContentEditable: true,
      isTextarea: false,
      display: 'block',
      flexDirection: 'row',
      hasBorderY: false,
      hasBoxShadow: false,
      isComposerCardRoot: false,
      isPrismBubbleHost: false
    }),
    { mode: 'inset-hint', allowBeforePseudo: false, allowInsetHint: true }
  );
  assert.deepEqual(
    resolveScrollAffordanceStrategy({
      role: 'composer',
      isContentEditable: false,
      isTextarea: false,
      display: 'flex',
      flexDirection: 'column',
      hasBorderY: false,
      hasBoxShadow: true,
      isComposerCardRoot: true,
      isPrismBubbleHost: false
    }),
    { mode: 'scrollbar-only', allowBeforePseudo: false, allowInsetHint: false },
    '主输入框外层卡片或自带阴影容器必须退回 scrollbar-only，绝不覆盖聚焦边框投影'
  );

  // 3c. CSS 亮暗双态、零 mask-image 文字虚化、减弱动态效果与零宿主全局容器污染
  const lightCss = buildScrollAffordanceCss(false);
  const darkCss = buildScrollAffordanceCss(true);
  assert.doesNotMatch(lightCss, /mask-image/i, '绝不可对输入框或消息区施加 mask-image 导致文字被虚化');
  assert.doesNotMatch(darkCss, /mask-image/i, '暗色模式同样禁止对输入框或消息区施加 mask-image');
  assert.match(lightCss, new RegExp(`\\[${SCROLL_AFFORDANCE_ATTR}="bottom"\\]\\[${SCROLL_AFFORDANCE_MODE_ATTR}="inset-hint"\\]`));
  assert.match(lightCss, new RegExp(`\\[${SCROLL_AFFORDANCE_MODE_ATTR}="sticky-hint"\\]\\[${SCROLL_AFFORDANCE_ATTR}="bottom"\\]::after`));
  assert.match(lightCss, new RegExp(`\\[${SCROLL_AFFORDANCE_BEFORE_ATTR}="1"\\]`));
  assert.match(lightCss, /pointer-events:\s*none;/);
  assert.match(lightCss, /@media \(prefers-reduced-motion: reduce\)/);
  assert.notEqual(lightCss, darkCss, '亮暗模式应使用不同对比度的柔和边缘提示色');

  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');
  assert.match(clientSrc, /new ScrollAffordanceController\(/);
  assert.match(clientSrc, /scrollAffordanceCtrl\.dispose\(\)/);

  // 3d. 控制器二次扫描幂等校验：主输入框启用 inset-hint 后，下次扫描读到自身 inset box-shadow 绝不得震荡降级
  const { ScrollAffordanceController } = await importTs('src/cdp-layer/scroll-affordance.ts');
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevHtmlEl = globalThis.HTMLElement;
  try {
    class MockEl {
      constructor(opts = {}) {
        this.tagName = (opts.tag || 'DIV').toUpperCase();
        this.isConnected = true;
        this.isContentEditable = Boolean(opts.contentEditable);
        this.scrollTop = opts.scrollTop ?? 0;
        this.clientHeight = opts.clientHeight ?? 140;
        this.scrollHeight = opts.scrollHeight ?? 320;
        this.attrs = new Map(Object.entries(opts.attrs || {}));
        this.children = [];
        this.parent = null;
      }
      append(child) {
        child.parent = this;
        this.children.push(child);
        return child;
      }
      getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
      setAttribute(k, v) { this.attrs.set(k, String(v)); }
      hasAttribute(k) { return this.attrs.has(k); }
      removeAttribute(k) { this.attrs.delete(k); }
      contains(other) {
        if (other === this) return true;
        return this.children.some((c) => c.contains(other));
      }
      matches(sel) {
        return sel.split(',').some((raw) => {
          const s = raw.trim();
          if (s === '[data-testid="agent-input-box"]') return this.getAttribute('data-testid') === 'agent-input-box';
          if (s === '[data-lexical-editor]') return this.hasAttribute('data-lexical-editor');
          if (s === '[contenteditable="true"]') return this.getAttribute('contenteditable') === 'true';
          if (s === 'div') return this.tagName === 'DIV';
          return false;
        });
      }
      closest(sel) {
        let cur = this;
        while (cur) {
          if (cur.matches(sel)) return cur;
          cur = cur.parent;
        }
        return null;
      }
      querySelector(sel) {
        for (const c of this.children) {
          if (c.matches(sel)) return c;
          const nested = c.querySelector(sel);
          if (nested) return nested;
        }
        return null;
      }
      querySelectorAll(sel) {
        const out = [];
        const walk = (node) => {
          for (const c of node.children) {
            if (c.matches(sel)) out.push(c);
            walk(c);
          }
        };
        walk(this);
        return out;
      }
      remove() { this.isConnected = false; }
    }

    const composerRoot = new MockEl({ attrs: { 'data-testid': 'agent-input-box' }, clientHeight: 180, scrollHeight: 180 });
    const editorEl = composerRoot.append(
      new MockEl({
        contentEditable: true,
        attrs: { 'data-lexical-editor': 'true', contenteditable: 'true' },
        scrollTop: 170,
        clientHeight: 140,
        scrollHeight: 320
      })
    );
    const head = { appendChild(node) { node.isConnected = true; } };
    const doc = {
      head,
      createElement: () => new MockEl({ tag: 'STYLE' }),
      getElementById: () => null,
      addEventListener: () => {},
      removeEventListener: () => {},
      querySelectorAll: (sel) => (sel.includes('agent-input-box') ? [composerRoot] : [])
    };
    globalThis.HTMLElement = MockEl;
    globalThis.document = doc;
    globalThis.window = {
      addEventListener: () => {},
      removeEventListener: () => {},
      getComputedStyle: (el) => ({
        display: 'block',
        flexDirection: 'row',
        visibility: 'visible',
        overflowY: el === editorEl ? 'auto' : 'visible',
        paddingTop: '8px',
        paddingBottom: '10px',
        borderTopWidth: '0px',
        borderBottomWidth: '0px',
        boxShadow: el.getAttribute(SCROLL_AFFORDANCE_MODE_ATTR) === 'inset-hint' ? 'inset 0 1px 0 rgba(0,0,0,0.1)' : 'none'
      })
    };

    const ctrl = new ScrollAffordanceController({ enabled: true, isDark: false });
    ctrl.start();
    // 滚到底部仅剩 10px paddingBottom 未滚出：只应显示 top，且采用 inset-hint
    assert.equal(editorEl.getAttribute(SCROLL_AFFORDANCE_ATTR), 'top');
    assert.equal(editorEl.getAttribute(SCROLL_AFFORDANCE_MODE_ATTR), 'inset-hint');

    // 二次扫描时 computedStyle 已含 inset-hint 自身阴影，必须保持 inset-hint 幂等不震荡
    ctrl.scan();
    assert.equal(editorEl.getAttribute(SCROLL_AFFORDANCE_ATTR), 'top');
    assert.equal(editorEl.getAttribute(SCROLL_AFFORDANCE_MODE_ATTR), 'inset-hint');

    ctrl.dispose();
    assert.equal(editorEl.hasAttribute(SCROLL_AFFORDANCE_ATTR), false, '卸载后必须完全清除提示属性');
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
    globalThis.HTMLElement = prevHtmlEl;
  }
});

test('4. 切换模型焦点滞留修复：切模后释放模型按钮焦点并归还主输入框，拦截键盘误切且保留 Tab 导航', async () => {
  const {
    ModelSwitchFocusGuard,
    shouldBlockModelTriggerKeydown,
    shouldTransferFocusToComposer
  } = await importTs('src/cdp-layer/model-focus-guard.ts');

  // 4a. 键盘防误触纯函数矩阵
  assert.equal(
    shouldBlockModelTriggerKeydown({
      key: ' ',
      metaKey: false,
      ctrlKey: false,
      altKey: false,
      isTriggerFocused: true,
      isMenuOpen: false,
      isModelLabOpen: false,
      isWithinReleaseWindow: true,
      isRecentTabNav: false,
      wasMouseOrSwitchFocus: true
    }),
    'block_and_focus_composer',
    '刚切换模型后焦点留在按钮上按空格必须拦截并归还主输入框'
  );
  assert.equal(
    shouldBlockModelTriggerKeydown({
      key: 'Enter',
      metaKey: false,
      ctrlKey: false,
      altKey: false,
      isTriggerFocused: true,
      isMenuOpen: false,
      isModelLabOpen: false,
      isWithinReleaseWindow: false,
      isRecentTabNav: false,
      wasMouseOrSwitchFocus: true
    }),
    'block_and_focus_composer',
    '鼠标点选或切换模型残留的非 Tab 焦点按回车必须拦截防止误开/误切模型'
  );
  assert.equal(
    shouldBlockModelTriggerKeydown({
      key: 'Enter',
      metaKey: false,
      ctrlKey: false,
      altKey: false,
      isTriggerFocused: true,
      isMenuOpen: false,
      isModelLabOpen: false,
      isWithinReleaseWindow: true,
      isRecentTabNav: true,
      wasMouseOrSwitchFocus: false
    }),
    'passthrough',
    '用户显式按 Tab 键盘导航至模型按钮后按 Enter 必须放行'
  );
  assert.equal(
    shouldBlockModelTriggerKeydown({
      key: '/',
      metaKey: true,
      ctrlKey: false,
      altKey: false,
      isTriggerFocused: true,
      isMenuOpen: false,
      isModelLabOpen: false,
      isWithinReleaseWindow: true,
      isRecentTabNav: false,
      wasMouseOrSwitchFocus: true
    }),
    'passthrough',
    '⌘/ 等系统快捷键必须放行'
  );
  assert.equal(
    shouldBlockModelTriggerKeydown({
      key: 'a',
      metaKey: false,
      ctrlKey: false,
      altKey: false,
      isTriggerFocused: true,
      isMenuOpen: false,
      isModelLabOpen: false,
      isWithinReleaseWindow: true,
      isRecentTabNav: false,
      wasMouseOrSwitchFocus: true
    }),
    'focus_composer_only',
    '模型按钮滞留焦点时输入普通字符应立即把焦点切回主输入框'
  );

  // 4b. 焦点转移策略：不抢模态框或其他输入框焦点
  assert.deepEqual(
    shouldTransferFocusToComposer({
      activeIsModelTrigger: true,
      activeIsBodyOrNull: false,
      hasBlockingModalOrOverlay: false,
      isMenuOpen: false,
      isModelLabOpen: false,
      isRecentTabNav: false
    }),
    { shouldBlurTrigger: true, shouldFocusComposer: true }
  );
  assert.deepEqual(
    shouldTransferFocusToComposer({
      activeIsModelTrigger: true,
      activeIsBodyOrNull: false,
      hasBlockingModalOrOverlay: true,
      isMenuOpen: false,
      isModelLabOpen: false,
      isRecentTabNav: false
    }),
    { shouldBlurTrigger: true, shouldFocusComposer: false }
  );
  assert.deepEqual(
    shouldTransferFocusToComposer({
      activeIsModelTrigger: false,
      activeIsBodyOrNull: false,
      hasBlockingModalOrOverlay: false,
      isMenuOpen: false,
      isModelLabOpen: false,
      isRecentTabNav: false
    }),
    { shouldBlurTrigger: false, shouldFocusComposer: false }
  );

  // 4c. 控制器端到端闭环：模拟原生菜单关闭回焦、思考条切档后关闭菜单、以及滞留焦点敲 Space 拦截
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevHtmlEl = globalThis.HTMLElement;
  const prevNode = globalThis.Node;
  const prevElement = globalThis.Element;
  try {
    class FakeNode {
      contains(other) { return other === this; }
    }
    class FakeElement extends FakeNode {
      closest() { return null; }
      hasAttribute() { return false; }
      getAttribute() { return null; }
      getBoundingClientRect() { return { width: 120, height: 32 }; }
    }
    class FakeHTMLElement extends FakeElement {
      constructor(label = '') {
        super();
        this.isConnected = true;
        this.textContent = label;
        this.blurCount = 0;
        this.focusCount = 0;
      }
      blur() {
        this.blurCount += 1;
        if (doc.activeElement === this) doc.activeElement = doc.body;
      }
      focus() {
        this.focusCount += 1;
        doc.activeElement = this;
      }
    }

    const winListeners = new Map();
    const docListeners = new Map();
    const addMap = (m, type, fn) => {
      if (!m.has(type)) m.set(type, new Set());
      m.get(type).add(fn);
    };
    const delMap = (m, type, fn) => m.get(type)?.delete(fn);
    const emit = (m, type, ev) => {
      for (const fn of m.get(type) || []) fn(ev);
    };

    const body = new FakeHTMLElement();
    const html = new FakeHTMLElement();
    const trigger = new FakeHTMLElement('Gemini 4 Neon 高');
    const editor = new FakeHTMLElement();
    const doc = {
      body,
      documentElement: html,
      activeElement: trigger,
      querySelectorAll: () => [],
      addEventListener: (t, fn) => addMap(docListeners, t, fn),
      removeEventListener: (t, fn) => delMap(docListeners, t, fn)
    };
    const win = {
      addEventListener: (t, fn) => addMap(winListeners, t, fn),
      removeEventListener: (t, fn) => delMap(winListeners, t, fn)
    };
    globalThis.Node = FakeNode;
    globalThis.Element = FakeElement;
    globalThis.HTMLElement = FakeHTMLElement;
    globalThis.document = doc;
    globalThis.window = win;

    let menuOpen = true;
    const guard = new ModelSwitchFocusGuard({
      findModelTrigger: () => trigger,
      findVisibleNativeModelMenu: () => null,
      isNativeModelMenuOpen: () => menuOpen,
      isModelLabOpen: () => false,
      getComposerEditor: () => editor
    });
    guard.start();

    // 菜单展开态切思考档时，绝不提前夺焦
    guard.notifyModelSwitched({ menuStillOpen: true });
    assert.equal(doc.activeElement, trigger);

    // 菜单关闭且宿主异步将焦点拉回模型按钮 -> 立即释放并聚焦主输入框
    menuOpen = false;
    trigger.textContent = 'Gemini 4 Neon 极高';
    guard.observeHostModelTransitions();
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(doc.activeElement, editor, '切模后应自动把焦点移出模型按钮并聚焦主输入框');
    assert.ok(trigger.blurCount >= 1);

    // 模拟 Base UI 延迟退场把焦点再次拉回模型按钮，focusin 捕获期立即弹回主输入框
    doc.activeElement = trigger;
    emit(docListeners, 'focusin', { target: trigger });
    assert.equal(doc.activeElement, editor, '保护窗内延迟回焦至模型按钮应立即转回主输入框');

    // 模拟极端竞态下焦点仍在模型按钮且用户敲空格：拦截空格防止重新弹出模型菜单并聚焦输入框
    doc.activeElement = trigger;
    let prevented = false;
    let stopped = false;
    emit(winListeners, 'keydown', {
      key: ' ',
      metaKey: false,
      ctrlKey: false,
      altKey: false,
      target: trigger,
      preventDefault() { prevented = true; },
      stopImmediatePropagation() { stopped = true; }
    });
    assert.equal(prevented, true);
    assert.equal(stopped, true);
    assert.equal(doc.activeElement, editor);

    guard.dispose();
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
    globalThis.HTMLElement = prevHtmlEl;
    globalThis.Node = prevNode;
    globalThis.Element = prevElement;
  }

  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');
  assert.match(clientSrc, /new ModelSwitchFocusGuard\(/);
  assert.match(clientSrc, /modelFocusGuardRef\?\.notifyModelSwitched\(\{ menuStillOpen: true \}\)/);
  assert.match(clientSrc, /modelFocusGuardRef\?\.notifyModelLabClosed\(wasSwitched\)/);
});

test('5. 插件自动更新检查与多端温和提示：6小时节流缓存、关闭零联网、忽略版本与三端接线验证', async () => {
  const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');

  const {
    AUTO_UPDATE_CHECK_INTERVAL_MS,
    checkPluginUpdateIfDue,
    clearCachedPluginUpdateCheck,
    isPluginUpdateDismissed,
    readCachedPluginUpdateCheck,
    readPluginUpdateState,
    resolvePluginUpdateIdentity,
    shouldRunAutoPluginUpdateCheck
  } = await importTs('src/core/self-update.ts');
  const { mergeSettings } = await importTs('src/shared/settings.ts');

  // 5a. 设置默认值与归一化
  const defSettings = mergeSettings({});
  assert.equal(defSettings.updates.autoCheck, true, '默认应开启插件自动更新检查');
  assert.equal(defSettings.updates.dismissedVersion, '');
  const customSettings = mergeSettings({ updates: { autoCheck: false, dismissedVersion: '0.5.4' } });
  assert.equal(customSettings.updates.autoCheck, false);
  assert.equal(customSettings.updates.dismissedVersion, '0.5.4');

  // 5b. 节流与退避纯函数校验
  const t0 = 1_780_000_000_000;
  assert.equal(
    shouldRunAutoPluginUpdateCheck({ enabled: false, lastCheckedAtMs: null, lastFailedAtMs: null, nowMs: t0 }),
    false,
    '关闭自动检查开关时绝不发起自动检查'
  );
  assert.equal(
    shouldRunAutoPluginUpdateCheck({ enabled: true, lastCheckedAtMs: null, lastFailedAtMs: null, nowMs: t0 }),
    true
  );
  assert.equal(
    shouldRunAutoPluginUpdateCheck({
      enabled: true,
      lastCheckedAtMs: t0 - 60_000,
      lastFailedAtMs: null,
      nowMs: t0
    }),
    false,
    '6 小时节流窗内不得重复联网'
  );
  assert.equal(
    shouldRunAutoPluginUpdateCheck({
      enabled: true,
      lastCheckedAtMs: t0 - AUTO_UPDATE_CHECK_INTERVAL_MS - 1000,
      lastFailedAtMs: null,
      nowMs: t0
    }),
    true,
    '超过 6 小时应允许重新检查'
  );
  assert.equal(
    shouldRunAutoPluginUpdateCheck({
      enabled: true,
      lastCheckedAtMs: null,
      lastFailedAtMs: t0 - 10 * 60_000,
      nowMs: t0
    }),
    false,
    '检查失败后 1 小时退避期内不应反复重试'
  );

  // 5c. 端到端缓存复用、忽略版本与新版本重新唤醒提示
  const tmp = mkdtempSync(join(tmpdir(), 'agy-prism-autoupdate-'));
  const pluginDir = join(tmp, 'plugin');
  const dataDir = join(tmp, 'data');
  try {
    mkdirSync(join(pluginDir, 'dist'), { recursive: true });
    writeFileSync(join(pluginDir, 'plugin.json'), JSON.stringify({ name: 'agy-prism-suite', version: '0.5.3' }), 'utf8');
    writeFileSync(join(pluginDir, 'package.json'), JSON.stringify({ name: 'agy-prism-suite', version: '0.5.3' }), 'utf8');
    writeFileSync(join(pluginDir, 'dist', 'build-meta.json'), JSON.stringify({ version: '0.5.3', commit: 'aaaa111' }), 'utf8');

    let fetchCount = 0;
    const mockFetch = async (url) => {
      fetchCount += 1;
      if (String(url).includes('/releases?per_page=10')) {
        return new Response(
          JSON.stringify([
            {
              tag_name: 'v0.5.4',
              name: 'v0.5.4 交互体验优化',
              published_at: '2026-12-16T08:00:00Z',
              html_url: 'https://github.com/superzzz123/agy-prism-suite/releases/tag/v0.5.4',
              body: '### 优化\n- 修复输入框白块与焦点滞留\n- 新增更新提醒',
              assets: []
            }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Not Found', { status: 404 });
    };

    // 开关关闭时：绝不发起网络请求
    const offRes = await checkPluginUpdateIfDue(pluginDir, dataDir, {
      settings: mergeSettings({ updates: { autoCheck: false } }),
      nowMs: t0,
      deps: { fetchImpl: mockFetch }
    });
    assert.equal(offRes.checked, false);
    assert.equal(fetchCount, 0);
    assert.equal(offRes.notice, null);

    // 首次到期检查：发起网络请求、持久化缓存并返回 notice
    const first = await checkPluginUpdateIfDue(pluginDir, dataDir, {
      settings: mergeSettings({ updates: { autoCheck: true } }),
      nowMs: t0,
      deps: { fetchImpl: mockFetch }
    });
    assert.equal(first.checked, true);
    assert.equal(first.fromCache, false);
    assert.equal(fetchCount, 1);
    assert.ok(first.notice, '发现 v0.5.4 时应生成轻量 notice');
    assert.equal(first.notice.versionId, '0.5.4');
    assert.equal(first.notice.currentVersion, '0.5.3');
    assert.equal(resolvePluginUpdateIdentity(first.result), '0.5.4');

    // 本地只读缓存命中
    const localState = readPluginUpdateState(pluginDir, defSettings);
    const cached = readCachedPluginUpdateCheck(dataDir, localState);
    assert.ok(cached && cached.hasUpdate && cached.latestVersion === '0.5.4');

    // 10 分钟后再次调用：直接复用缓存，零网络请求
    const second = await checkPluginUpdateIfDue(pluginDir, dataDir, {
      settings: mergeSettings({ updates: { autoCheck: true } }),
      nowMs: t0 + 10 * 60_000,
      deps: { fetchImpl: mockFetch }
    });
    assert.equal(second.checked, false);
    assert.equal(second.fromCache, true);
    assert.equal(fetchCount, 1);
    assert.equal(second.notice?.versionId, '0.5.4');

    // 用户忽略 v0.5.4 后不再提示
    assert.equal(isPluginUpdateDismissed(first.result, '0.5.4'), true);
    assert.equal(isPluginUpdateDismissed(first.result, 'v0.5.4'), true);
    const dismissed = await checkPluginUpdateIfDue(pluginDir, dataDir, {
      settings: mergeSettings({ updates: { autoCheck: true, dismissedVersion: '0.5.4' } }),
      nowMs: t0 + 20 * 60_000,
      deps: { fetchImpl: mockFetch }
    });
    assert.equal(dismissed.notice, null, '已忽略的目标版本不应再弹出提示');

    // 清理缓存后本地只读返回 null
    clearCachedPluginUpdateCheck(dataDir);
    assert.equal(readCachedPluginUpdateCheck(dataDir, localState), null);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }

  // 5d. 三端 UI 与桥接静态接线检查
  const serverSrc = readFileSync(join(ROOT, 'src/mcp/server.ts'), 'utf8');
  const appSrc = readFileSync(join(ROOT, 'src/app-ui/app.ts'), 'utf8');
  const settingsViewSrc = readFileSync(join(ROOT, 'src/app-ui/settings-view.ts'), 'utf8');
  const toastSrc = readFileSync(join(ROOT, 'src/cdp-layer/host-toast.ts'), 'utf8');
  const homeStudioSrc = readFileSync(join(ROOT, 'src/cdp-layer/home-studio.ts'), 'utf8');
  const sidecarSrc = readFileSync(join(ROOT, 'src/cdp-layer/sidecar.ts'), 'utf8');
  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');

  assert.match(serverSrc, /'set_auto_check',\s*'dismiss_update'/);
  assert.match(serverSrc, /readCachedPluginUpdateCheck/);
  assert.match(appSrc, /hydrateOverviewPluginUpdate/);
  assert.match(appSrc, /plugin-update-banner/);
  assert.match(settingsViewSrc, /id="plugin-auto-check-toggle"/);
  assert.match(toastSrc, /export interface HostToastShowOptions/);
  assert.match(homeStudioSrc, /data-open-plugin-update="1"/);
  assert.match(sidecarSrc, /pollPluginUpdateCheck/);
  assert.match(sidecarSrc, /case 'dismiss_plugin_update':/);
  assert.match(clientSrc, /action\.type === 'plugin_update_available'/);

  // 5e. 防止更新横幅按钮被错绑到 settings 分支导致总览页死绑定，且 .ps-btn-ghost 样式与搜索索引完备
  const overviewBranchStart = appSrc.indexOf("if (activeTab === 'overview') {");
  const quotaBranchStart = appSrc.indexOf("if (activeTab === 'quota') {");
  assert.ok(overviewBranchStart > 0 && quotaBranchStart > overviewBranchStart);
  const overviewBranch = appSrc.slice(overviewBranchStart, quotaBranchStart);
  assert.match(overviewBranch, /plugin-update-banner-open/, '总览页横幅打开按钮必须在 overview 分支绑定');
  assert.match(overviewBranch, /plugin-update-banner-dismiss/, '总览页横幅忽略按钮必须在 overview 分支绑定');
  const cssSrc = readFileSync(join(ROOT, 'src/app-ui/styles.css'), 'utf8');
  assert.match(cssSrc, /\.ps-btn-ghost\s*\{/, 'styles.css 必须定义 .ps-btn-ghost 样式');
  assert.match(settingsViewSrc, /updates\.autoCheck/, '设置搜索索引应包含 updates.autoCheck');

  // 5f. Model Lab 悬停详情卡对 amountUnit 严格转义防 DOM XSS，且支持裸标签 Gemini Pro Orchestrator
  const { resolveOrchestratorSubVariant } = await importTs('src/app-ui/model-lab.ts');
  assert.equal(resolveOrchestratorSubVariant({ label: 'Gemini Pro Orchestrator' }), 'carbon');
  const mlabSrc = readFileSync(join(ROOT, 'src/app-ui/model-lab.ts'), 'utf8');
  assert.match(mlabSrc, /class="mlab-bio-pct">\$\{esc\(meterText\)\}/, 'Model Lab 计数配额文案必须经 esc() 转义防 XSS');
});
