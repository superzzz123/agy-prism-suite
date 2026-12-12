// 从仓库根目录运行，可用 PLAYWRIGHT_MODULE 指定已有的 Playwright 安装。
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

// 只构建样式函数和控制器，不执行宿主注入入口。
const source = readFileSync('src/cdp-layer/injected-client.ts', 'utf8');
const fn = source.slice(source.indexOf('function buildHostSafeCss('), source.indexOf('function buildInlineBarShadowCss('));
assert.match(fn, /return .*buildFullHostThemeCss/);
const script = await build({ stdin: { loader: 'ts', resolveDir: process.cwd() + '/src/cdp-layer', contents: `
  import { resolveAccentPalette, resolveOpaquePopupBg, buildFullHostThemeCss } from './prism-fx';
  import { buildHoldHintHostCss } from './model-hold-hint';
  import { HOME_STUDIO_NATIVE_HIDDEN_ATTR } from './home-studio';
  export * as home from './home-studio';
  export * as fx from './prism-fx';
  export * as stats from './turn-stats-badge';
  export * as polish from './host-surface-polish';
  export * as menu from './context-menus';
  export * as sidebar from './sidebar-switcher';
  export * as selectors from './host-selectors';
  export * as turbo from './dom-turbo';
  export * as lab from '../app-ui/model-lab';
  export ` + fn }, write: false, bundle: true, platform: 'browser', format: 'iife', globalName: 'prism' });
const browser = await chromium.launch({headless:true});
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', r => r.abort());
  await page.setContent('<!doctype html><body></body>');
  await page.addScriptTag({content:script.outputFiles[0].text});
  await page.evaluate(css => { window.labStyles = css; }, readFileSync('src/app-ui/styles.css', 'utf8'));
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 860 });
    for (const dark of [false, true]) {
      const out = await page.evaluate(async dark => {
        const { home, fx, stats, polish, menu, selectors, sidebar, turbo, lab } = prism;
        const check = (ok, label) => { if (!ok) throw Error(label); };
        const add = (tag = 'div', root = document.body) => root.appendChild(document.createElement(tag));
        const shadow = css => {
          const root = add().attachShadow({mode:'open'});
          add('style', root).textContent = css;
          return root;
        };
        const opts = { enabled:true, isDark:dark, themeMode:'host', motionLevel:'off', accentPreset:'prism' };
        const pal = fx.resolveLayer2SurfacePalette('host', dark);
        document.body.replaceChildren();
        add('style').textContent = polish.buildHostSurfacePolishCss(opts) + prism.buildHostSafeCss(dark, true, 'host');
        for (const [id, width] of [['worked-for-collapsible', '0px'], ['tool-group-collapsible', '1px']]) {
          const box = add();
          box.dataset.testid = id;
          add().dataset.testid = 'step-plan-chip';
          check(getComputedStyle(box).borderTopWidth === width, '560b2e9 ' + id);
        }
        for (const attr of ['data-mention-menu', 'data-testid']) {
          const root = add();
          root.setAttribute(attr, 'slash-command-menu');
          const rows = [true, false].map(on => {
            const el = add('div', root);
            el.setAttribute('role', 'option');
            el.setAttribute('aria-selected', String(on));
            el.textContent = '选项';
            return getComputedStyle(el);
          });
          check(rows[0].backgroundColor !== rows[1].backgroundColor && rows[0].boxShadow !== 'none', 'dded399 ' + attr);
        }
        const pop = shadow(menu.buildMenuCss('host', dark, 'prism'));
        const buttons = ['item', 'item is-sub-open'].map(cls => {
          const b = add('button', pop);
          b.className = cls;
          b.textContent = '分组';
          return getComputedStyle(b);
        });
        check(buttons[0].backgroundColor !== buttons[1].backgroundColor && buttons[1].boxShadow !== 'none', '1e45351');
        const base = add('button');
        base.style.cssText = 'position:fixed;left:0;top:0;width:140px;height:80px';
        let clicks = 0;
        base.onclick = () => clicks++;
        const tooltip = shadow(stats.buildTurnStatsTooltipShadowCss(pal, 'off'));
        const card = add('div', tooltip);
        card.className = 'ts-card';
        card.style.cssText = 'top:8px;left:8px;height:60px';
        for (const visible of [false,true,false,true,false]) {
          card.dataset.visible = visible ? '1' : '0';
          const target = document.elementFromPoint(28, 28);
          check((target === base) === !visible, '47be656 hit ' + visible + ' ' + target?.tagName);
          target.click();
        }
        check(clicks === 3, '47be656 clicks');
        document.body.replaceChildren();
        for (const [key, spec] of Object.entries(selectors.HOST_SELECTORS)) {
          for (const structural of [true, false]) {
            const tiers = structural ? ['primary','fallback','structural'] : ['primary','fallback'];
            const expected = tiers.flatMap(t => spec[t]);
            check(selectors.buildHostSelector(key, structural) === expected.join(', '), '729652f ' + key);
            for (const winner of expected) {
              const probes = [];
              const hit = selectors.queryHostSelector({querySelector(q) { probes.push(q); return q === winner ? base : null; }}, key, structural);
              check(hit?.element === base && probes.length === expected.indexOf(winner)+1, '729652f order ' + key);
            }
          }
        }
        const ctrl = new sidebar.SidebarSwitcherController({ ...opts, edgeDockEnabled:false, defaultSidebarViewMode:'native' });
        try {
          const sessions = ['a','b','c'].map(conversationId => ({ conversationId, title:conversationId }));
          for (const prev of ['a','b','']) for (const next of ['a','b','']) for (const selected of [[],['a'],['b'],['a','b']]) {
            ctrl.setData({sessions, activeConversationId:prev});
            ctrl.selected = new Set(selected);
            ctrl.batchDeleteConfirmOpen = true;
            ctrl.setData({sessions, activeConversationId:next});
            const keep = prev === next || (selected.length === 1 && selected[0] === next);
            check([...ctrl.selected].join() === (keep ? selected.join() : ''), 'f07e6a2');
            if (!keep) check(!ctrl.batchDeleteConfirmOpen, 'f07e6a2 confirmation');
          }
          for (const type of ['blur','dragend','blur']) {
            ctrl.drag = {};
            ctrl.treePointerActive = ctrl.composing = true;
            (type === 'blur' ? window : document).dispatchEvent(new Event(type));
            check(!ctrl.drag && !ctrl.treePointerActive && (type !== 'blur' || !ctrl.composing), '110c1a8 ' + type);
          }
          const pane = shadow('');
          ctrl.applyStyle(pane.host);
          check(ctrl.currentTheme().isDark === dark && pane.querySelector('style').textContent.includes(pal.text), '697d781');
          for (const role of ['menuitemradio','menuitemcheckbox']) for (const disabled of [true,false]) {
            const root = add();
            root.dataset.testid = 'customize-sidebar-menu';
            const item = add('button',root);
            item.setAttribute('role',role);
            item.setAttribute('aria-disabled',String(disabled));
            ctrl.sidebarViewMode = 'tree';
            item.click();
            await new Promise(resolve => setTimeout(resolve, 10));
            check(ctrl.sidebarViewMode === (disabled ? 'tree' : 'native'), 'bfff8f2 ' + role);
            root.remove();
          }
        } finally { ctrl.dispose(); }
        document.body.replaceChildren();
        const jumpHost = add('button');
        const scroller = add();
        scroller.style.cssText = 'height:100px;overflow-y:auto';
        add('div',scroller).style.height = '129px';
        const jump = {doc:document, jumpHost, scroller, dockAttrTargets:[], observedDock:null};
        for (const key of ['class','data-testid']) {
          const native = add('button');
          native.setAttribute(key, key === 'class' ? 'agy-scroll-bottom' : 'scroll-to-bottom');
          for (const hidden of [false,true,false]) {
            native.hidden = hidden;
            turbo.DomTurboController.prototype.positionJump.call(jump);
            check(scroller.scrollHeight - scroller.clientHeight === 29 && (jumpHost.style.display === 'none') !== hidden, '4b7e427');
          }
          native.remove();
        }
        document.body.replaceChildren();
        const studio = new home.PrismHomeStudioController({...opts, onRequestStats:async () => null});
        try {
          for (const height of [210,251,380,560]) {
            studio.sync(true, { stageLeft:0, stageTop:0, stageWidth:innerWidth, stageHeight:860, composerTop:height + 88,
              composerWidth:innerWidth - 40, composerLeft:20, composerBottom:height + 180 });
            for (const tab of ['overview','models','quotas','recent']) {
              studio.switchTab(tab);
              const rect = studio.cardEl.getBoundingClientRect();
              check(rect.bottom <= height + 1 && rect.right <= innerWidth && rect.left >= 0 && rect.height > 0,
                '33a1c2c ' + JSON.stringify({height,tab,rect}));
              const body = studio.cardEl.querySelector('.hs-body-slot');
              const scroll = getComputedStyle(body).overflowY === 'auto' ? body : studio.cardEl;
              check(body.clientHeight > 0 && getComputedStyle(scroll).overflowY === 'auto', '52d59a3 scroll ' + tab);
              scroll.scrollTop = scroll.scrollHeight;
              check(scroll.scrollHeight - scroll.scrollTop <= scroll.clientHeight + 1, '52d59a3 reach bottom');
              scroll.scrollTop = 0;
            }
          }
        } finally { studio.dispose(); }
        document.body.replaceChildren();
        add('style').textContent = window.labStyles;
        const container = add();
        const picked = [];
        const widget = new lab.ModelLabWidget(container, { locale:dark ? 'en' : 'zh-CN', onModelPicked:(...args) => picked.push(args) });
        widget.setHostModelChoices([{label:'Gemini Pro', modelId:'pro'}]);
        const cells = [...widget.cellBySymbol.values()];
        check(cells.length > 90 && cells.every(c => !c.hasAttribute('title') && c.getAttribute('aria-label')), '6458b29 cells');
        const wrap = container.querySelector('.mlab-table-wrap');
        check(parseFloat(getComputedStyle(wrap).paddingTop) >= 4, '6458b29 padding');
        widget.pendingCommitOutcome = { name:'Gemini Pro', appliedHeat:'medium', symbol:'H', modelId:'pro' };
        widget.destroy();
        widget.destroy();
        check(picked.length === 1 && picked[0][3] === 'pro', 'e57e670');
        return { width:innerWidth, dark, cells:cells.length, clicks };
      }, dark);
      console.log(JSON.stringify(out));
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
