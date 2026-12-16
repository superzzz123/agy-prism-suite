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
  const dir = mkdtempSync(join(tmpdir(), 'agy-core-v241-'));
  const outFile = join(dir, 'mod.mjs');
  await build({
    entryPoints: [join(rootDir, relPath)],
    bundle: true,
    format: 'esm',
    platform: 'node',
    external: ['node:sqlite'],
    outfile: outFile
  });
  const mod = await import(pathToFileURL(outFile).href);
  return { mod, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

test('P1-4 账号隐私隐藏开关：设置归一化、总览页立即隐藏邮箱与设置搜索命中', async () => {
  const { mod: setMod, cleanup: cleanSet } = await importTsModule('src/shared/settings.ts');
  const { mod: ovMod, cleanup: cleanOv } = await importTsModule('src/app-ui/usage-overview.ts');
  const { mod: svMod, cleanup: cleanSv } = await importTsModule('src/app-ui/settings-view.ts');
  try {
    const def = setMod.mergeSettings({});
    assert.equal(def.appearance.hideAccountIdentity, false, '默认保持关闭不影响旧体验');
    const enabled = setMod.mergeSettings({ appearance: { hideAccountIdentity: true } });
    assert.equal(enabled.appearance.hideAccountIdentity, true);

    const quota = {
      fetchedAtMs: Date.now(),
      source: 'env',
      lsVersion: '2.41.1',
      endpointHost: '127.0.0.1',
      state: 'available',
      account: { name: 'Alice', emailMasked: 'al***@example.com', tier: 'pro', planName: 'Google AI Pro' },
      groups: [],
      models: [],
      nextResetAtMs: null
    };
    const common = {
      quota,
      rich: null,
      bundle: null,
      analytics: null,
      activeSessionFallbackTps: null,
      activeSessionFallbackTtft: null,
      loadingAnalytics: false,
      state: {
        range: '30d', chartMetric: 'tokens', chartType: 'bar',
        selectedSeries: null, speedSortKey: 'tps', speedSortDir: 'desc',
        heatMetric: 'tokens', activityTab: 'requests', logQuery: ''
      },
      locale: 'zh-CN',
      esc: (s) => String(s)
    };
    const visibleHtml = ovMod.renderUsageOverviewSection({ ...common, hideAccountIdentity: false });
    assert.ok(visibleHtml.includes('al***@example.com'), '关闭隐私开关时正常展示脱敏邮箱');
    const hiddenHtml = ovMod.renderUsageOverviewSection({ ...common, hideAccountIdentity: true });
    assert.ok(!hiddenHtml.includes('al***@example.com'), '开启隐私开关后不得渲染账号邮箱');
    assert.ok(!hiddenHtml.includes('ov-account-email'));

    // 后端 MCP 链路也接入 applyQuotaAccountPrivacy
    const serverSrc = readFileSync(join(rootDir, 'src/mcp/server.ts'), 'utf8');
    assert.match(serverSrc, /applyQuotaAccountPrivacy/);

    // 设置搜索中英文均可检索到该开关
    const searchItems = svMod.buildSettingsSearchIndex({ settings: enabled }, { locale: 'zh-CN' });
    assert.ok(searchItems.some((it) => it.id === 'appearance.hideAccountIdentity'));
  } finally {
    cleanSet();
    cleanOv();
    cleanSv();
  }
});
