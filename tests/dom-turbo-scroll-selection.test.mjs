import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
let modSeq = 0;

async function importTs(relPath) {
  const result = await build({
    entryPoints: [join(repoRoot, relPath)],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
    target: 'node22'
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}#${++modSeq}`);
}

const { DomTurboController, DOM_TURBO_TURN_ATTR } = await importTs('src/cdp-layer/dom-turbo.ts');
const { ImeCompositionGuard } = await importTs('src/cdp-layer/ux-polish.ts');

function createMockEventTarget() {
  const listeners = new Map();
  return {
    listeners,
    addEventListener(type, fn, opts = false) {
      const list = listeners.get(type) ?? [];
      list.push({ fn, capture: typeof opts === 'boolean' ? opts : Boolean(opts?.capture) });
      listeners.set(type, list);
    },
    removeEventListener(type, fn, opts = false) {
      const capture = typeof opts === 'boolean' ? opts : Boolean(opts?.capture);
      const list = listeners.get(type);
      if (!list) return;
      listeners.set(type, list.filter((item) => !(item.fn === fn && item.capture === capture)));
    },
    dispatch(type, event = {}) {
      const ev = { type, ...event };
      for (const item of [...(listeners.get(type) ?? [])]) {
        item.fn(ev);
      }
      return ev;
    }
  };
}

function createDomTurboEnv(t, { turnCount = 10, shortHeight = 40 } = {}) {
  let now = 1_700_000_000_000;
  t.mock.method(Date, 'now', () => now);
  const advance = (ms) => { now += ms; };

  const winTarget = createMockEventTarget();
  let selectionText = '';
  const win = {
    ...winTarget,
    innerWidth: 1200,
    innerHeight: 800,
    getComputedStyle: () => ({ overflowY: 'auto', display: 'block', visibility: 'visible', opacity: '1', transform: 'none' }),
    getSelection: () => ({ isCollapsed: selectionText.length === 0, toString: () => selectionText }),
    matchMedia: () => ({ matches: false })
  };

  const scrollerTarget = createMockEventTarget();
  const scroller = {
    ...scrollerTarget,
    scrollTop: 1200,
    scrollHeight: 2000,
    clientHeight: 600,
    getBoundingClientRect: () => ({ left: 200, right: 1100, top: 60, bottom: 660, width: 900, height: 600 }),
    scrollTo: ({ top }) => { scroller.scrollTop = top; }
  };

  const turns = Array.from({ length: turnCount }, (_, idx) => {
    const attrs = new Map([['data-testid', idx % 2 === 0 ? 'user-message' : 'agent-response']]);
    const styleProps = new Map();
    return {
      tagName: 'DIV',
      isConnected: true,
      offsetHeight: idx === 0 ? shortHeight : 180,
      parentElement: scroller,
      style: {
        get containIntrinsicBlockSize() { return styleProps.get('contain-intrinsic-block-size') || ''; },
        set containIntrinsicBlockSize(v) { styleProps.set('contain-intrinsic-block-size', v); },
        removeProperty(k) { styleProps.delete(k); }
      },
      getAttribute: (k) => attrs.get(k) ?? null,
      setAttribute: (k, v) => attrs.set(k, String(v)),
      removeAttribute: (k) => attrs.delete(k),
      closest: () => null,
      querySelector: () => null,
      contains: () => false,
      compareDocumentPosition: () => 0
    };
  });

  const docTarget = createMockEventTarget();
  const doc = {
    ...docTarget,
    defaultView: win,
    body: {
      appendChild: () => {},
      querySelectorAll: () => []
    },
    head: { appendChild: () => {} },
    documentElement: {
      getAttribute: () => null,
      setAttribute: () => {},
      removeAttribute: () => {}
    },
    createElement: (tag) => {
      const el = {
        tagName: tag.toUpperCase(),
        id: '',
        style: {},
        textContent: '',
        shadowRoot: null,
        remove: () => {},
        getBoundingClientRect: () => ({ left: 0, right: 120, top: 0, bottom: 30, width: 120, height: 30 }),
        attachShadow() {
          this.shadowRoot = {
            addEventListener: () => {},
            removeEventListener: () => {},
            querySelector: () => null,
            innerHTML: ''
          };
          return this.shadowRoot;
        }
      };
      return el;
    },
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    scrollingElement: null
  };

  const ctrl = new DomTurboController({
    document: doc,
    domTurboEnabled: true,
    antiScrollJumpEnabled: true,
    findTurnElements: () => turns,
    findScrollContainer: () => scroller
  });
  t.after(() => ctrl.dispose());

  return {
    ctrl,
    doc,
    win,
    scroller,
    turns,
    advance,
    setSelection: (text) => { selectionText = text; }
  };
}

test('DomTurboController：拖动右侧滚动条超过 350ms 绝不被拉回原点', (t) => {
  const env = createDomTurboEnv(t);
  // 先上滚超过 160px 进入防跳底锁态
  env.scroller.dispatch('wheel', { deltaY: -120 });
  env.scroller.scrollTop = 600;
  env.scroller.dispatch('scroll');
  assert.equal(env.ctrl.getScrollLockState().locked, true);

  // 停顿后按住右侧滚动条轨道缓慢向下拖动 1200ms
  env.advance(1000);
  env.scroller.dispatch('pointerdown', { button: 0, clientX: 1094, clientY: 260 });
  env.advance(600);
  env.win.dispatch('pointermove', { buttons: 1, clientX: 1094, clientY: 360 });
  env.scroller.scrollTop = 860;
  env.scroller.dispatch('scroll');
  assert.equal(env.scroller.scrollTop, 860, '拖动滚动条超过 350ms 时不得被强制拉回 600');

  env.advance(600);
  env.win.dispatch('pointermove', { buttons: 1, clientX: 1094, clientY: 460 });
  env.scroller.scrollTop = 1040;
  env.scroller.dispatch('scroll');
  assert.equal(env.scroller.scrollTop, 1040, '持续拖动滚动条应持续跟随用户位置');

  env.win.dispatch('pointerup');
});

test('DomTurboController：正文拖选文字向下自动滚屏不被拉回，且划词期间不新增 content-visibility 标记', (t) => {
  const env = createDomTurboEnv(t, { turnCount: 8 });
  env.scroller.dispatch('wheel', { deltaY: -150 });
  env.scroller.scrollTop = 500;
  env.scroller.dispatch('scroll');
  assert.equal(env.ctrl.getScrollLockState().locked, true);

  // 停顿 1s 后在正文左侧按下左键拖选文字并触发向下自动滚屏
  env.advance(1000);
  const textNodeEl = { closest: () => null };
  env.scroller.dispatch('pointerdown', { button: 0, clientX: 380, clientY: 280, target: textNodeEl });
  env.advance(500);
  env.scroller.scrollTop = 780;
  env.scroller.dispatch('scroll');
  assert.equal(env.scroller.scrollTop, 780, '正文拖选触发向下自动滚屏时绝不可弹回 500');

  // 划词持有选区期间，新增轮次并 sync 时暂缓为新历史轮次贴 turbo 属性，避免选区断裂
  env.setSelection('已选中的跨段文本');
  const freshTurn = {
    ...env.turns[0],
    offsetHeight: 160,
    style: { containIntrinsicBlockSize: '', removeProperty() {} },
    _attrs: new Map([['data-testid', 'agent-response']]),
    getAttribute(k) { return this._attrs.get(k) ?? null; },
    setAttribute(k, v) { this._attrs.set(k, String(v)); },
    removeAttribute(k) { this._attrs.delete(k); }
  };
  env.turns.unshift(freshTurn);
  env.ctrl.sync();
  assert.equal(freshTurn.getAttribute(DOM_TURBO_TURN_ATTR), null, '持有选区期间不应给未标记轮次新加 content-visibility');

  env.win.dispatch('pointerup');
});

test('DomTurboController：中文输入法组合态与窗口失焦不再封杀滚轮/触摸板滚动', (t) => {
  const env = createDomTurboEnv(t);
  env.scroller.dispatch('wheel', { deltaY: -120 });
  env.scroller.scrollTop = 500;
  env.scroller.dispatch('scroll');
  assert.equal(env.ctrl.getScrollLockState().locked, true);

  // 模拟输入法处于组合态（compositionstart 未结束）
  env.doc.dispatch('compositionstart');
  env.advance(1000);
  env.scroller.dispatch('wheel', { deltaY: 160 });
  env.scroller.scrollTop = 760;
  env.scroller.dispatch('scroll');
  assert.equal(env.scroller.scrollTop, 760, 'IME 组合态下鼠标滚轮向下滚动必须正常生效，不得弹回');

  // 模拟窗口失焦自动解除 ImeCompositionGuard 组合态
  const ime = new ImeCompositionGuard();
  const unbind = ime.attach(env.doc);
  env.doc.dispatch('compositionstart');
  assert.equal(ime.isComposing(), true);
  env.win.dispatch('blur');
  assert.equal(ime.isComposing(), false, 'window.blur 必须自动解除 ImeCompositionGuard 组合态防卡死');
  unbind();
});

test('DomTurboController：短消息记录真实高度避免 240px 跳变，且流式自动追底仍被可靠拦截', (t) => {
  const env = createDomTurboEnv(t, { turnCount: 10, shortHeight: 40 });
  assert.equal(env.turns[0].style.containIntrinsicBlockSize, 'auto 40px', '40px 短消息也应记录实测高度');

  env.scroller.dispatch('wheel', { deltaY: -120 });
  env.scroller.scrollTop = 500;
  env.scroller.dispatch('scroll');
  assert.equal(env.ctrl.getScrollLockState().locked, true);

  // 超过 750ms 意图窗口后，无用户意图的自动跳底仍应被准确拉回锚点
  env.advance(900);
  env.scroller.scrollTop = 1350;
  env.scroller.dispatch('scroll');
  assert.equal(env.scroller.scrollTop, 500, '非用户意图的流式自动跳底仍必须稳定拉回锚点');
});
