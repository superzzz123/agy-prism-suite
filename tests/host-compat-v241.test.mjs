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
