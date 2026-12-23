import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

async function loadModules() {
  const outDir = mkdtempSync(join(tmpdir(), 'agy-v243-helium-'));
  await esbuild.build({
    entryPoints: [
      join(repoRoot, 'src/shared/elements-catalog.ts'),
      join(repoRoot, 'src/shared/auto-title-models.ts'),
      join(repoRoot, 'src/shared/auto-title-presets.ts'),
      join(repoRoot, 'src/core/sqlite-analytics.ts'),
      join(repoRoot, 'src/core/context-xray.ts'),
      join(repoRoot, 'src/core/mascot-assistant.ts'),
      join(repoRoot, 'src/mcp/fast-tools.ts'),
      join(repoRoot, 'src/i18n/locales/host-zh-CN.ts'),
      join(repoRoot, 'src/i18n/locales/host-zh-TW.ts')
    ],
    outdir: outDir,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    outExtension: { '.js': '.mjs' }
  });
  return {
    elements: await import(pathToFileURL(join(outDir, 'shared/elements-catalog.mjs')).href),
    autoTitleModels: await import(pathToFileURL(join(outDir, 'shared/auto-title-models.mjs')).href),
    autoTitlePresets: await import(pathToFileURL(join(outDir, 'shared/auto-title-presets.mjs')).href),
    sqlite: await import(pathToFileURL(join(outDir, 'core/sqlite-analytics.mjs')).href),
    xray: await import(pathToFileURL(join(outDir, 'core/context-xray.mjs')).href),
    mascot: await import(pathToFileURL(join(outDir, 'core/mascot-assistant.mjs')).href),
    fastTools: await import(pathToFileURL(join(outDir, 'mcp/fast-tools.mjs')).href),
    zhCn: await import(pathToFileURL(join(outDir, 'i18n/locales/host-zh-CN.mjs')).href),
    zhTw: await import(pathToFileURL(join(outDir, 'i18n/locales/host-zh-TW.mjs')).href),
    cleanup: () => rmSync(outDir, { recursive: true, force: true })
  };
}

test('v2.43 / Gemini Helium 全栈适配：周期表 He、自动命名、定价、X-Ray 与桌宠模型选择', async () => {
  const mods = await loadModules();
  try {
    // 1. 元素周期表：He 作为 Gemini Helium 模型元素，不再与 Low 催化剂冲突
    const he = mods.elements.FEATURED_BY_SYMBOL.get('He');
    assert.ok(he, 'FEATURED_MODEL_ELEMENTS 应包含 He (Gemini Helium)');
    assert.equal(he.familyKey, 'helium');
    assert.equal(he.matchRegex.test('Gemini Helium (High)'), true);
    assert.equal(he.matchRegex.test('gemini-helium-xhigh'), true);
    assert.equal(he.excludeRegex?.test('Orchestrator (Helium)'), true);
    assert.equal(mods.elements.THINKING_CATALYST_MAP.He, undefined, 'He 不应再与思考催化剂冲突');

    // 2. 自动命名与 CLI 解析：支持 gemini-helium 四档思考等级且不破坏默认模型首位
    assert.equal(mods.autoTitleModels.AUTO_TITLE_MODEL_PRESETS[0].id, 'gemini-4-hydrogen');
    const hePreset = mods.autoTitleModels.AUTO_TITLE_MODEL_PRESETS.find((p) => p.id === 'gemini-helium');
    assert.ok(hePreset, 'AUTO_TITLE_MODEL_PRESETS 应包含 gemini-helium');
    assert.deepEqual(hePreset.supportedEfforts, ['low', 'medium', 'high', 'xhigh']);
    assert.equal(mods.autoTitleModels.resolveCliModelAndEffort('gemini-helium', 'xhigh').cliModel, 'gemini-helium-xhigh');
    assert.ok(mods.autoTitlePresets.getAutoTitleModelDesc(hePreset, 'en').includes('512K'));

    // 3. 离线参考定价与 Context X-Ray 模型族归属
    assert.equal(mods.sqlite.resolveStaticModelPricing('gemini-helium-high').inputPerM, 0.3);
    assert.equal(mods.sqlite.resolveStaticModelPricing('Gemini Helium (Extra)').outputPerM, 2.5);
    assert.equal(mods.xray.inferModelFamily('Gemini Helium (High)'), 'helium');
    assert.equal(mods.xray.resolveDefaultTtlSec('gemini-helium-medium').ttlSec, 180);

    // 4. 桌宠自动挑选极速低耗模型支持 Gemini Helium
    const selected = mods.mascot.selectCheapestFastCliModel(
      {
        capturedAtMs: Date.now(),
        source: 'local',
        models: [
          { modelId: 'gemini-helium-high', label: 'Gemini Helium (High)', state: 'available', remainingPercent: 100 }
        ],
        buckets: []
      },
      'low'
    );
    assert.equal(selected, 'gemini-helium-low');
  } finally {
    mods.cleanup();
  }
});

test('v2.43 / CLI 1.6.0 MCP 工具只读注解与 SQLite PRAGMA temp_store=MEMORY SSD 防护', async () => {
  const mods = await loadModules();
  try {
    // 1. 只读快速检索工具声明 readOnlyHint: true + destructiveHint: false，写/执行工具显式声明非只读
    const byName = new Map(mods.fastTools.FAST_TOOL_DEFINITIONS.map((t) => [t.name, t]));
    for (const roName of ['prism_batch_search', 'prism_quick_outline', 'prism_read_slices']) {
      const def = byName.get(roName);
      assert.equal(def?.annotations?.readOnlyHint, true, `${roName} 应声明 readOnlyHint: true`);
      assert.equal(def?.annotations?.destructiveHint, false, `${roName} 应声明 destructiveHint: false`);
    }
    assert.equal(byName.get('prism_apply_edits')?.annotations?.readOnlyHint, false);
    assert.equal(byName.get('prism_run_checks')?.annotations?.readOnlyHint, false);
    assert.equal(byName.get('prism_run_checks')?.annotations?.destructiveHint, true);

    // 2. server.ts 只读工具也带有 readOnlyHint: true 注解
    const serverSrc = readFileSync(join(repoRoot, 'src/mcp/server.ts'), 'utf8');
    for (const toolName of ['open_prism_dashboard', 'app_get_overview', 'app_get_quota', 'app_get_analytics', 'app_conflict_doctor']) {
      const block = serverSrc.slice(serverSrc.indexOf(`name: '${toolName}'`), serverSrc.indexOf(`name: '${toolName}'`) + 400);
      assert.match(block, /readOnlyHint:\s*true/, `${toolName} 应声明 readOnlyHint: true`);
      assert.match(block, /destructiveHint:\s*false/, `${toolName} 应声明 destructiveHint: false`);
    }

    // 3. 所有只读 SQLite 连接均强制启用 PRAGMA temp_store=MEMORY 避免 SSD 临时排序文件抖动
    for (const rel of ['src/core/sqlite-analytics.ts', 'src/core/fork-lineage.ts', 'src/core/cache-cleaner.ts']) {
      const src = readFileSync(join(repoRoot, rel), 'utf8');
      const opens = [...src.matchAll(/new DatabaseSyncClass\(/g)].length;
      const pragmas = [...src.matchAll(/PRAGMA temp_store=MEMORY/g)].length;
      assert.ok(opens > 0, `${rel} 应包含 DatabaseSyncClass 连接`);
      assert.equal(pragmas, opens, `${rel} 的每个 SQLite 只读连接（${opens} 处）都必须启用 PRAGMA temp_store=MEMORY`);
    }

    // 4. v2.42 / v2.43 高频宿主词条中繁完整覆盖
    const v243Keys = ['Restricted Mode', 'Stay restricted', 'Trust workspace', 'Needs review', 'Custom themes', 'Add to Chat', 'Click to load', 'Word wrap', 'Paired computers', 'Remote Control'];
    for (const key of v243Keys) {
      assert.ok(mods.zhCn.HOST_LOCALE_ZH_CN.exact[key], `host-zh-CN 缺少 v2.43 词条: ${key}`);
      assert.ok(mods.zhTw.HOST_LOCALE_ZH_TW.exact[key], `host-zh-TW 缺少 v2.43 词条: ${key}`);
    }
  } finally {
    mods.cleanup();
  }
});
