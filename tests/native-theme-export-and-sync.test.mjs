import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

async function loadModules() {
  const outDir = mkdtempSync(join(tmpdir(), 'agy-native-theme-export-'));
  await esbuild.build({
    entryPoints: [
      join(repoRoot, 'src/core/theme-exporter.ts'),
      join(repoRoot, 'src/cdp-layer/prism-fx.ts')
    ],
    outdir: outDir,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    outExtension: { '.js': '.mjs' }
  });
  return {
    exporter: await import(pathToFileURL(join(outDir, 'core/theme-exporter.mjs')).href),
    prismFx: await import(pathToFileURL(join(outDir, 'cdp-layer/prism-fx.mjs')).href),
    cleanup: () => rmSync(outDir, { recursive: true, force: true })
  };
}

test('一键导出官方原生 /theme 主题插件：23 套配色 + 动画 SVG 壁纸符合规范并通过 agy plugin validate --strict', async () => {
  const mods = await loadModules();
  const pluginsRoot = mkdtempSync(join(tmpdir(), 'agy-native-plugins-'));
  try {
    const res = mods.exporter.exportNativeThemePlugin({
      pluginsDir: pluginsRoot,
      includeWallpaper: true,
      wallpaperPreset: 'nebula',
      locale: 'zh-CN'
    });
    assert.equal(res.ok, true, res.error || res.message);
    assert.equal(res.themeCount, 23);
    assert.equal(res.wallpaperCount, 23);
    assert.ok(res.pluginDir && existsSync(join(res.pluginDir, 'plugin.json')));

    const manifest = JSON.parse(readFileSync(join(res.pluginDir, 'plugin.json'), 'utf8'));
    assert.deepEqual(Object.keys(manifest).sort(), ['description', 'logo', 'name', 'version']);
    assert.equal(manifest.name, 'prism-native-themes');
    assert.ok(existsSync(join(res.pluginDir, 'assets/logo.svg')));

    const themeFiles = readdirSync(join(res.pluginDir, 'themes')).filter((f) => f.endsWith('.json'));
    assert.equal(themeFiles.length, 23);
    const opaqueHex6 = /^#[0-9a-f]{6}$/i;
    for (const file of themeFiles) {
      const fullPath = join(res.pluginDir, 'themes', file);
      const raw = readFileSync(fullPath, 'utf8');
      assert.ok(Buffer.byteLength(raw, 'utf8') <= 64 * 1024, `${file} 超过 64 KiB 上限`);
      const t = JSON.parse(raw);
      assert.ok(t.mode === 'dark' || t.mode === 'light');
      assert.equal(mods.exporter.RESERVED_NATIVE_THEME_LABELS.has(t.label), false, `${file} label 不得撞保留名`);
      for (const coreKey of ['background', 'foreground', 'primary', 'primaryForeground', 'codeForeground']) {
        assert.match(t.seeds[coreKey], opaqueHex6, `${file} core seed ${coreKey} 必须为不透明 #rrggbb`);
      }
      assert.ok(
        mods.exporter.computeHexContrastRatio(t.seeds.foreground, t.seeds.background) >= 4.5,
        `${file} foreground/background 应满足 WCAG AA >= 4.5:1`
      );
      assert.ok(
        mods.exporter.computeHexContrastRatio(t.seeds.primaryForeground, t.seeds.primary) >= 4.5,
        `${file} primaryForeground/primary 应满足 WCAG AA >= 4.5:1`
      );
      assert.ok(t.wallpapers?.home?.src?.startsWith('assets/'));
      const svgPath = join(res.pluginDir, t.wallpapers.home.src);
      const svg = readFileSync(svgPath, 'utf8');
      assert.ok(Buffer.byteLength(svg, 'utf8') <= 512 * 1024);
      assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
      assert.match(svg, /@keyframes/);
      assert.match(svg, /prefers-reduced-motion:reduce/);
      assert.doesNotMatch(svg, /<!DOCTYPE|<script/i);
    }

    // 验证 Gemini Carbon / Neon / Helium 三套元素配色完整导出、不与原插件 label 冲突且仅用纯矢量壁纸
    const gCarbon = JSON.parse(readFileSync(join(res.pluginDir, 'themes', 'gemini-carbon.json'), 'utf8'));
    const gNeon = JSON.parse(readFileSync(join(res.pluginDir, 'themes', 'gemini-neon.json'), 'utf8'));
    const gHelium = JSON.parse(readFileSync(join(res.pluginDir, 'themes', 'gemini-helium.json'), 'utf8'));
    assert.equal(gCarbon.label, 'Prism · Gemini Carbon');
    assert.equal(gCarbon.mode, 'dark');
    assert.equal(gCarbon.seeds.background, '#1b1c20');
    assert.equal(gCarbon.seeds.cardBorder, '#e2c07d26');
    assert.equal(gNeon.label, 'Prism · Gemini Neon');
    assert.equal(gNeon.mode, 'dark');
    assert.equal(gNeon.seeds.background, '#1a1c25');
    assert.equal(gNeon.seeds.primary, '#b84967');
    assert.equal(gHelium.label, 'Prism · Gemini Helium');
    assert.equal(gHelium.mode, 'light');
    assert.equal(gHelium.seeds.background, '#c4cddb');
    assert.equal(gHelium.seeds.primary, '#3566c6');
    assert.ok(mods.exporter.computeHexContrastRatio(gHelium.seeds.primaryForeground, gHelium.seeds.primary) >= 4.6);

    // 路径穿越与符号链接防护
    const badName = mods.exporter.exportNativeThemePlugin({ pluginsDir: pluginsRoot, pluginDirName: '../escape' });
    assert.equal(badName.ok, false);

    const outsideDir = mkdtempSync(join(tmpdir(), 'agy-outside-'));
    try {
      const symTarget = join(pluginsRoot, 'sym-theme-link');
      symlinkSync(outsideDir, symTarget);
      const symRes = mods.exporter.exportNativeThemePlugin({ pluginsDir: pluginsRoot, pluginDirName: 'sym-theme-link' });
      assert.equal(symRes.ok, false);
    } finally {
      rmSync(outsideDir, { recursive: true, force: true });
    }

    // 若本机已安装 agy CLI，直接跑官方 agy plugin validate --strict 真实校验导出包
    let hasAgy = false;
    try {
      execFileSync('agy', ['--version'], { stdio: 'ignore' });
      hasAgy = true;
    } catch {
      hasAgy = false;
    }
    if (hasAgy) {
      const out = execFileSync('agy', ['plugin', 'validate', '--strict', res.pluginDir], { encoding: 'utf8' });
      assert.match(out, /themes 23/i);
      assert.match(out, /Validation passed/i);
    }
  } finally {
    rmSync(pluginsRoot, { recursive: true, force: true });
    mods.cleanup();
  }
});

test('原生 /theme 动效伴侣主色联动：指针粒子色板、桌宠光晕与正常水位圆环自动跟随宿主主色', async () => {
  const mods = await loadModules();
  try {
    const amberPal = mods.prismFx.resolveHostHarmonizedAccentPalette([245, 158, 11], true);
    assert.equal(amberPal.hex, '#f59e0b');
    assert.equal(amberPal.rgb, '245, 158, 11');
    assert.notEqual(amberPal.hex2, amberPal.hex, '应派生和谐双色粒子副色');
    assert.equal(amberPal.fg, '#0f172a');

    const indigoPal = mods.prismFx.resolveHostHarmonizedAccentPalette([79, 70, 229], true);
    assert.equal(indigoPal.hex, '#4f46e5');
    assert.equal(indigoPal.fg, '#ffffff');

    // 验证源码已接入桌宠 hostAccentRgb 与正常水位圆环主色联动
    const mascotSrc = readFileSync(join(repoRoot, 'src/cdp-layer/prism-mascot.ts'), 'utf8');
    const clientSrc = readFileSync(join(repoRoot, 'src/cdp-layer/injected-client.ts'), 'utf8');
    assert.match(mascotSrc, /hostAccentRgb\?: readonly \[number, number, number\] \| null/);
    assert.match(clientSrc, /hostAccentRgb:/);
    assert.match(clientSrc, /hostPrimaryForVial/);
  } finally {
    mods.cleanup();
  }
});
