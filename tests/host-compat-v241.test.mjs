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
