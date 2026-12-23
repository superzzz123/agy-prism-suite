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
  const outDir = mkdtempSync(join(tmpdir(), 'agy-native-theme-compat-'));
  await esbuild.build({
    entryPoints: [
      join(repoRoot, 'src/shared/settings.ts'),
      join(repoRoot, 'src/shared/presets.ts'),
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
    presets: await import(pathToFileURL(join(outDir, 'shared/presets.mjs')).href),
    prismFx: await import(pathToFileURL(join(outDir, 'cdp-layer/prism-fx.mjs')).href),
    sidecar: await import(pathToFileURL(join(outDir, 'cdp-layer/sidecar.mjs')).href),
    cleanup: () => rmSync(outDir, { recursive: true, force: true })
  };
}

test('原生 /theme 礼让：customThemeEnabled 默认关闭、预设不强开主题、热切换不触发结构重注', async () => {
  const mods = await loadModules();
  try {
    assert.equal(mods.settings.DEFAULT_SETTINGS.appearance.customThemeEnabled, false);

    const def = mods.settings.mergeSettings({});
    assert.equal(def.appearance.customThemeEnabled, false);
    const enabled = mods.settings.mergeSettings({ appearance: { customThemeEnabled: true } });
    assert.equal(enabled.appearance.customThemeEnabled, true);
    const disabled = mods.settings.mergeSettings({ appearance: { customThemeEnabled: false } });
    assert.equal(disabled.appearance.customThemeEnabled, false);

    // 切换 customThemeEnabled 仅命中热更新指纹，绝不触发结构指纹重注
    assert.equal(
      mods.sidecar.computeSettingsFingerprint(def),
      mods.sidecar.computeSettingsFingerprint(enabled)
    );
    assert.notEqual(
      mods.sidecar.computeHotAppearanceFingerprint(def),
      mods.sidecar.computeHotAppearanceFingerprint(enabled)
    );

    // 所有场景预设均不应强行开启插件配色接管或宿主主题覆写
    for (const preset of mods.presets.PRISM_SCENE_PRESETS) {
      const next = mods.settings.mergeSettings(preset.patch);
      assert.equal(
        next.appearance.customThemeEnabled,
        false,
        `场景预设 ${preset.id} 不应强行开启 customThemeEnabled`
      );
      assert.notEqual(
        preset.patch.layer2Cdp?.theme,
        true,
        `场景预设 ${preset.id} 不应强行开启 layer2Cdp.theme`
      );
    }
  } finally {
    mods.cleanup();
  }
});

test('原生 /theme 色彩适配：解析宿主 --primary 生成和谐流光色带，关闭宿主主题时不覆写 :root 变量', async () => {
  const mods = await loadModules();
  try {
    assert.deepEqual(mods.prismFx.parseCssColorToRgb('#f59e0b'), [245, 158, 11]);
    assert.deepEqual(mods.prismFx.parseCssColorToRgb('#0af'), [0, 170, 255]);
    assert.deepEqual(mods.prismFx.parseCssColorToRgb('rgb(59, 130, 246)'), [59, 130, 246]);
    assert.deepEqual(mods.prismFx.parseCssColorToRgb('rgba(16, 185, 129, 0.85)'), [16, 185, 129]);
    assert.equal(mods.prismFx.parseCssColorToRgb('transparent'), null);
    assert.equal(mods.prismFx.parseCssColorToRgb(''), null);

    // host + follow 模式按宿主 /theme 主色自动派生 5 阶和谐流光色带
    const amberStops = mods.prismFx.resolveAuroraRgbStops({
      themeMode: 'host',
      colorPreset: 'follow',
      hostPrimaryRgb: [245, 158, 11]
    });
    const cobaltStops = mods.prismFx.resolveAuroraRgbStops({
      themeMode: 'host',
      colorPreset: 'follow',
      hostPrimaryRgb: [59, 130, 246]
    });
    const defaultHostStops = mods.prismFx.resolveAuroraRgbStops({
      themeMode: 'host',
      colorPreset: 'follow',
      hostPrimaryRgb: null
    });
    const neutralGrayStops = mods.prismFx.resolveAuroraRgbStops({
      themeMode: 'host',
      colorPreset: 'follow',
      hostPrimaryRgb: [128, 128, 128]
    });

    assert.equal(amberStops.length, 5);
    assert.equal(cobaltStops.length, 5);
    assert.notDeepEqual(amberStops, defaultHostStops, '彩色宿主主色应生成定制流光色带');
    assert.notDeepEqual(amberStops, cobaltStops, '不同宿主主色应生成不同色带');
    assert.deepEqual(neutralGrayStops, defaultHostStops, '低饱和灰阶宿主主色应平滑回退至默认棱镜流光');

    // 关闭宿主主题覆写时，不输出 obsidian 表面变量和 :root 圆角覆写，仅保留基础结构安全样式
    const safeCss = mods.prismFx.buildFullHostThemeCss('obsidian', 'prism', false, {
      cornerStyle: 'sharp',
      ambientIntensity: 80
    });
    assert.doesNotMatch(safeCss, /--prism-surface-0:/);
    assert.doesNotMatch(safeCss, /--prism-radius-xl:/);
    assert.doesNotMatch(safeCss, /--nux-radius-lg:/);
    assert.match(safeCss, /prism-code-fold/, '关闭宿主主题时仍应保留代码折叠等非配色安全样式');
  } finally {
    mods.cleanup();
  }
});
