import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = '1';
process.env.AGY_PRISM_NO_AUTO_RELAUNCH = '1';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

async function loadModules() {
  const outDir = mkdtempSync(join(tmpdir(), 'agy-f6-oklch-'));
  await esbuild.build({
    entryPoints: [
      join(repoRoot, 'src/shared/settings.ts'),
      join(repoRoot, 'src/cdp-layer/prism-fx.ts'),
      join(repoRoot, 'src/cdp-layer/sidecar.ts')
    ],
    outdir: outDir,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    outExtension: { '.js': '.mjs' }
  });
  return {
    settings: await import(pathToFileURL(join(outDir, 'shared/settings.mjs')).href),
    prismFx: await import(pathToFileURL(join(outDir, 'cdp-layer/prism-fx.mjs')).href),
    sidecar: await import(pathToFileURL(join(outDir, 'cdp-layer/sidecar.mjs')).href),
    cleanup: () => rmSync(outDir, { recursive: true, force: true })
  };
}

test('F6 OKLCH 五阶光学表面、银钛单色自适应反相、三档圆角、光学强度与宿主变量全桥接', async () => {
  const mods = await loadModules();
  try {
    // 1. 设置默认值、向后兼容与零闪屏热更新指纹隔离
    const def = mods.settings.mergeSettings({});
    assert.equal(def.appearance.cornerStyle, 'balanced');
    assert.equal(def.appearance.ambientIntensity, 70);

    const monoSharp = mods.settings.mergeSettings({
      appearance: { accentPreset: 'mono', cornerStyle: 'sharp', ambientIntensity: 0 }
    });
    assert.equal(monoSharp.appearance.accentPreset, 'mono');
    assert.equal(monoSharp.appearance.cornerStyle, 'sharp');
    assert.equal(monoSharp.appearance.ambientIntensity, 0);

    // 修改圆角与光学强度只改变热更新指纹，不触发结构重注指纹变化
    assert.equal(
      mods.sidecar.computeSettingsFingerprint(def),
      mods.sidecar.computeSettingsFingerprint(monoSharp),
      '圆角与光学强度热更新不应触发整页结构重注'
    );
    assert.notEqual(
      mods.sidecar.computeHotAppearanceFingerprint(def),
      mods.sidecar.computeHotAppearanceFingerprint(monoSharp)
    );

    // 2. 银钛单色按暗/亮自适应反相（保证高可读对比度）
    const monoDark = mods.prismFx.resolveAccentPalette('mono', true);
    const monoLight = mods.prismFx.resolveAccentPalette('mono', false);
    assert.notEqual(monoDark.hex, monoLight.hex);
    assert.equal(monoDark.hex, '#d4dce8');
    assert.equal(monoLight.hex, '#27272e');

    // 3. 旗舰 4 套（obsidian/pine/crystal/paper）OKLCH 五阶梯队 + 宿主全变量桥接
    const cssObsidian = mods.prismFx.buildFullHostThemeCss('obsidian', 'mono', true, {
      cornerStyle: 'soft',
      ambientIntensity: 100
    });
    assert.match(cssObsidian, /--prism-surface-0:\s*oklch\(/);
    assert.match(cssObsidian, /--prism-surface-4:\s*oklch\(/);
    assert.match(cssObsidian, /--prism-radius-xl:\s*20px/);
    assert.match(cssObsidian, /--vscode-editor-background:/);
    assert.match(cssObsidian, /--editor-diff-insertedLineBackground:/);
    assert.match(cssObsidian, /--sash-hover-border:/);
    assert.match(cssObsidian, /--sdk-color-accent:\s*#d4dce8/);
    assert.match(cssObsidian, /--nux-radius-lg:\s*16px/);

    // 4. ambientIntensity = 0 纯净无光晕模式 + host 模式下仍注入圆角与氛围变量
    const cssMatte = mods.prismFx.buildFullHostThemeCss('crystal', 'mono', true, {
      cornerStyle: 'sharp',
      ambientIntensity: 0
    });
    assert.match(cssMatte, /--home-glow:\s*none\s*!important/);
    assert.match(cssMatte, /--prism-radius-xl:\s*12px/);
    assert.match(cssMatte, /--sdk-color-accent:\s*#27272e/);

    const cssHost = mods.prismFx.buildFullHostThemeCss('host', 'prism', true, {
      cornerStyle: 'sharp',
      ambientIntensity: 35,
      isDark: false
    });
    assert.match(cssHost, /--prism-radius-md:\s*6px/);
    assert.match(cssHost, /--prism-ambient-scale:\s*0\.35/);
  } finally {
    mods.cleanup();
  }
});
