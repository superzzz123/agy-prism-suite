import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = '1';
process.env.AGY_PRISM_NO_AUTO_RELAUNCH = '1';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

async function importTs(relPath) {
  const result = await esbuild.build({
    entryPoints: [join(repoRoot, relPath)],
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false
  });
  const code = result.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

test('F8: 物理弹簧 linear(...) 预编译与径向 View Transition 降级守卫', async () => {
  const mod = await importTs('src/cdp-layer/motion-springs.ts');

  const bouncy = mod.compileSpringToCssLinear({ stiffness: 320, damping: 18, samples: 24 });
  assert.match(bouncy, /^linear\(0, .+, 1\)$/);
  const nums = bouncy.slice(7, -1).split(',').map((s) => Number(s.trim()));
  assert.equal(nums[0], 0);
  assert.equal(nums[nums.length - 1], 1);
  assert.ok(nums.some((v) => v > 1.005), '欠阻尼弹簧应出现自然轻回弹超调');

  const overdamped = mod.compileSpringToCssLinear({ stiffness: 120, damping: 40, samples: 20 });
  const overNums = overdamped.slice(7, -1).split(',').map((s) => Number(s.trim()));
  assert.ok(overNums.every((v) => v <= 1.001), '过阻尼弹簧不应出现明显超调');

  const fullCss = mod.buildMotionSpringsCss('full');
  assert.match(fullCss, /--prism-spring-snappy: linear\(/);
  assert.match(fullCss, /prefers-reduced-motion: reduce/);

  const offCss = mod.buildMotionSpringsCss('off');
  assert.match(offCss, /--prism-spring-snappy: linear;/);
  assert.match(offCss, /--prism-dur-fast: 0ms;/);

  // 无浏览器环境或 motionLevel === 'off' 时必须同步降级执行 applyTheme
  let applied = 0;
  const usedVt = mod.runRadialThemeTransition(() => {
    applied += 1;
  }, { motionLevel: 'off' });
  assert.equal(usedVt, false);
  assert.equal(applied, 1);
});

test('F8: CSS.highlights 五级水墨流式淡入样式与零 DOM 侵入行为', async () => {
  const mod = await importTs('src/cdp-layer/stream-highlight.ts');
  const darkCss = mod.buildStreamInkHighlightCss(true);
  const lightCss = mod.buildStreamInkHighlightCss(false);
  assert.match(darkCss, /::highlight\(agy-prism-ink-0\)/);
  assert.match(darkCss, /::highlight\(agy-prism-ink-4\)/);
  assert.notEqual(darkCss, lightCss);

  // 无原生 CSS.highlights 时安全降级不报错
  const ctrl = new mod.StreamInkHighlightController({ enabled: true, isDark: true, motionLevel: 'full' });
  assert.equal(ctrl.isActive(), false);
  ctrl.dispose();
});

test('F8: 合规轻壁纸预设解析、Data URI 安全拦截与 4 色主调提取', async () => {
  const mod = await importTs('src/cdp-layer/ambient-wallpaper.ts');

  assert.equal(mod.isSafeWallpaperImageDataUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(mod.isSafeWallpaperImageDataUrl('data:image/webp;base64,UklGRh4='), true);
  assert.equal(mod.isSafeWallpaperImageDataUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(mod.isSafeWallpaperImageDataUrl('javascript:alert(1)'), false);
  assert.equal(mod.isSafeWallpaperImageDataUrl('https://example.com/a.png'), false);

  assert.equal(mod.resolveAmbientWallpaperBackground({ preset: 'none', opacityPercent: 20, isDark: true }), 'none');
  const nebulaDark = mod.resolveAmbientWallpaperBackground({ preset: 'nebula', opacityPercent: 20, isDark: true });
  const nebulaLight = mod.resolveAmbientWallpaperBackground({ preset: 'nebula', opacityPercent: 20, isDark: false });
  assert.match(nebulaDark, /radial-gradient/);
  assert.notEqual(nebulaDark, nebulaLight);

  // 合成以鲜明青蓝像素为主导的 RGBA 缓冲区并验证 4 色主调提取
  const rgba = new Uint8ClampedArray(4 * 400);
  for (let i = 0; i < 400; i += 1) {
    const off = i * 4;
    if (i < 300) {
      rgba[off] = 48; rgba[off + 1] = 188; rgba[off + 2] = 248; rgba[off + 3] = 255;
    } else {
      rgba[off] = 245; rgba[off + 1] = 158; rgba[off + 2] = 11; rgba[off + 3] = 255;
    }
  }
  const colors = mod.extractDominantColorsFromPixels(rgba, 4);
  assert.ok(colors.length >= 2);
  assert.match(colors[0], /^#[0-9a-f]{6}$/);
  assert.equal(colors[0], '#30bcf8');
});

test('F8: 设置归一化与零闪屏热更新指纹（流式水墨、壁纸预设/透明度、流光粗细）', async () => {
  const settingsMod = await importTs('src/shared/settings.ts');
  const sidecarMod = await import('../dist/cdp-sidecar.mjs');

  const normalized = settingsMod.mergeSettings({
    appearance: {
      streamInkFade: false,
      wallpaperPreset: 'glacier',
      wallpaperOpacity: 99,
      auroraStrokeWidth: 3.3
    }
  });
  assert.equal(normalized.appearance.streamInkFade, false);
  assert.equal(normalized.appearance.wallpaperPreset, 'glacier');
  assert.equal(normalized.appearance.wallpaperOpacity, 45);
  assert.equal(normalized.appearance.auroraStrokeWidth, 3.5);

  const clampedLow = settingsMod.mergeSettings({
    appearance: { wallpaperOpacity: -10, auroraStrokeWidth: 0.2, wallpaperPreset: 'invalid' }
  });
  assert.equal(clampedLow.appearance.wallpaperOpacity, 0);
  assert.equal(clampedLow.appearance.auroraStrokeWidth, 1);
  assert.equal(clampedLow.appearance.wallpaperPreset, 'none');

  const base = settingsMod.DEFAULT_SETTINGS;
  const baseStruct = sidecarMod.computeSettingsFingerprint(base);
  const baseHot = sidecarMod.computeHotAppearanceFingerprint(base);
  for (const patch of [
    { streamInkFade: false },
    { wallpaperPreset: 'ember' },
    { wallpaperOpacity: 28 },
    { auroraStrokeWidth: 3 }
  ]) {
    const changed = { ...base, appearance: { ...base.appearance, ...patch } };
    assert.equal(sidecarMod.computeSettingsFingerprint(changed), baseStruct, '热更新外观项不应触发结构重注');
    assert.notEqual(sidecarMod.computeHotAppearanceFingerprint(changed), baseHot, '热更新外观项应刷新热指纹');
  }
});
