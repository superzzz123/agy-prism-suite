import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

async function loadModules() {
  const outDir = mkdtempSync(join(tmpdir(), 'agy-f7-polish-'));
  await esbuild.build({
    entryPoints: [
      join(repoRoot, 'src/cdp-layer/host-surface-polish.ts'),
      join(repoRoot, 'src/shared/settings.ts')
    ],
    outdir: outDir,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    outExtension: { '.js': '.mjs' }
  });
  return {
    polish: await import(pathToFileURL(join(outDir, 'cdp-layer/host-surface-polish.mjs')).href),
    settings: await import(pathToFileURL(join(outDir, 'shared/settings.mjs')).href),
    cleanup: () => rmSync(outDir, { recursive: true, force: true })
  };
}

test('F7 Smoked Obsidian 纯 CSS 精修层：零全局容器模糊/定位干扰、三档气泡、13-stop Scrim 与关闭完全可逆', async () => {
  const mods = await loadModules();
  try {
    // 关闭时 100% 返回空字符串
    assert.equal(mods.polish.buildHostSurfacePolishCss({ enabled: false, isDark: true }), '');

    // 默认 subtle 档彻底移除用户消息外层整行背景框，保持原生气泡简洁
    const cssSubtle = mods.polish.buildHostSurfacePolishCss({
      enabled: true,
      isDark: true,
      accentPreset: 'cobalt',
      cornerStyle: 'balanced',
      ambientIntensity: 70,
      bubbleStyle: 'subtle',
      motionLevel: 'full'
    });
    assert.doesNotMatch(cssSubtle, /\[data-testid="user-message(?:-bubble)?"\]/);

    const cssPrism = mods.polish.buildHostSurfacePolishCss({
      enabled: true,
      isDark: true,
      accentPreset: 'prism',
      cornerStyle: 'balanced',
      ambientIntensity: 70,
      bubbleStyle: 'prism',
      motionLevel: 'full'
    });
    assert.match(cssPrism, /font-variant-numeric:\s*tabular-nums/);
    assert.match(cssPrism, /\[data-testid="user-message-bubble"\]::before/);
    assert.doesNotMatch(cssPrism, /\[data-testid="user-message"\]/);
    assert.match(cssPrism, /mask-composite:\s*exclude/);
    assert.match(cssPrism, /conic-gradient\(/);
    assert.match(cssPrism, /changed-files-card/);
    assert.doesNotMatch(cssPrism, /\[data-testid="worked-for-collapsible"\]/);
    assert.doesNotMatch(cssPrism, /\[data-testid="step-plan-chip"\]\s*\{[^}]*border-color:/);
    assert.match(cssPrism, /approve-button/);
    assert.match(cssPrism, /conversation-row-sidebar/);
    assert.match(cssPrism, /prefers-reduced-motion:\s*reduce/);
    // 严格遵守合规门禁：零 backdrop-filter，零宿主全局容器选择器
    assert.doesNotMatch(cssPrism, /backdrop-filter/i);
    assert.doesNotMatch(cssPrism, /(?:^|\n)\s*(?:html|body|main|aside|#root|#app)\s*\{/i);

    // 13-stop Scrim 检查
    const scrim = mods.polish.buildSmoothScrimGradient(true, 0.7);
    assert.equal((scrim.match(/rgba\(/g) || []).length, 13);

    // motionLevel = off 时禁用停止按钮旋转动画
    const cssNoMotion = mods.polish.buildHostSurfacePolishCss({
      enabled: true,
      isDark: false,
      accentPreset: 'mono',
      bubbleStyle: 'aurora',
      motionLevel: 'off'
    });
    assert.doesNotMatch(cssNoMotion, /@keyframes agy-prism-stop-orbit/);
    assert.match(cssNoMotion, /\[data-testid="user-message-bubble"\]/);
    assert.doesNotMatch(cssNoMotion, /\[data-testid="user-message"\]/);
    assert.match(cssNoMotion, /radial-gradient/);

    // 设置持久化校验
    const merged = mods.settings.mergeSettings({
      appearance: { surfacePolish: false, prismBubbleStyle: 'prism' }
    });
    assert.equal(merged.appearance.surfacePolish, false);
    assert.equal(merged.appearance.prismBubbleStyle, 'prism');
  } finally {
    mods.cleanup();
  }
});
