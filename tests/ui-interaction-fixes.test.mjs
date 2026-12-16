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
    /\[data-mention-menu\]:is\(:empty, :has\(> :only-child:empty\), :has\(> :only-child > :only-child:empty\)\)[\s\S]*background-color:\s*transparent\s*!important;[\s\S]*box-shadow:\s*none\s*!important;[\s\S]*pointer-events:\s*none\s*!important;/,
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

test('3. 可滚动输入与消息内容框溢出浅提示：边界判定、模式避让、亮暗样式与可逆卸载', async () => {
  const {
    SCROLL_AFFORDANCE_ATTR,
    SCROLL_AFFORDANCE_BEFORE_ATTR,
    SCROLL_AFFORDANCE_MODE_ATTR,
    buildScrollAffordanceCss,
    computeScrollOverflowEdge,
    resolveScrollAffordanceStrategy
  } = await importTs('src/cdp-layer/scroll-affordance.ts');

  // 3a. 纵向溢出边界与亚像素误差过滤
  assert.equal(computeScrollOverflowEdge({ scrollTop: 0, clientHeight: 160, scrollHeight: 163 }), '');
  assert.equal(computeScrollOverflowEdge({ scrollTop: 0, clientHeight: 160, scrollHeight: 320 }), 'bottom');
  assert.equal(computeScrollOverflowEdge({ scrollTop: 48, clientHeight: 160, scrollHeight: 320 }), 'both');
  assert.equal(computeScrollOverflowEdge({ scrollTop: 159, clientHeight: 160, scrollHeight: 320 }), 'top');
  assert.equal(computeScrollOverflowEdge({ scrollTop: 0, clientHeight: 20, scrollHeight: 120 }), '');

  // 3b. 布局策略：块级消息气泡采用 sticky-hint 且在 prism 风格下绝不占用 ::before；contenteditable 不插入 sticky 伪元素
  assert.deepEqual(
    resolveScrollAffordanceStrategy({
      isContentEditable: false,
      isTextarea: false,
      display: 'block',
      flexDirection: 'row',
      hasBorderY: true,
      isPrismBubbleHost: false
    }),
    { mode: 'sticky-hint', allowBeforePseudo: true, allowFadeMask: false }
  );
  assert.deepEqual(
    resolveScrollAffordanceStrategy({
      isContentEditable: false,
      isTextarea: false,
      display: 'flex',
      flexDirection: 'column',
      hasBorderY: true,
      isPrismBubbleHost: true
    }),
    { mode: 'sticky-hint', allowBeforePseudo: false, allowFadeMask: false }
  );
  assert.deepEqual(
    resolveScrollAffordanceStrategy({
      isContentEditable: true,
      isTextarea: false,
      display: 'block',
      flexDirection: 'row',
      hasBorderY: false,
      isPrismBubbleHost: false
    }),
    { mode: 'fade-mask', allowBeforePseudo: false, allowFadeMask: true }
  );

  // 3c. CSS 亮暗双态、减弱动态效果与零宿主全局容器污染
  const lightCss = buildScrollAffordanceCss(false);
  const darkCss = buildScrollAffordanceCss(true);
  assert.match(lightCss, new RegExp(`\\[${SCROLL_AFFORDANCE_MODE_ATTR}="sticky-hint"\\]\\[${SCROLL_AFFORDANCE_ATTR}="bottom"\\]::after`));
  assert.match(lightCss, new RegExp(`\\[${SCROLL_AFFORDANCE_BEFORE_ATTR}="1"\\]`));
  assert.match(lightCss, /pointer-events:\s*none;/);
  assert.match(lightCss, /@media \(prefers-reduced-motion: reduce\)/);
  assert.notEqual(lightCss, darkCss, '亮暗模式应使用不同对比度的柔和边缘提示色');

  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');
  assert.match(clientSrc, /new ScrollAffordanceController\(/);
  assert.match(clientSrc, /scrollAffordanceCtrl\.dispose\(\)/);
});
