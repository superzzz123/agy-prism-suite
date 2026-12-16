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

test('P1-5 Skills 扫描（~/.agents/skills 与版本化目录）、Context X-Ray 防碰撞及 ~/ 展开', async () => {
  const { mkdirSync, writeFileSync } = await import('node:fs');
  const { mod: pathMod, cleanup: cleanPath } = await importTsModule('src/shared/path-key.ts');
  const { mod: docMod, cleanup: cleanDoc } = await importTsModule('src/core/conflict-doctor.ts');
  const { mod: xrayMod, cleanup: cleanXray } = await importTsModule('src/core/context-xray.ts');
  const sandbox = mkdtempSync(join(tmpdir(), 'agy-p15-skills-'));
  try {
    // 1. expandHomePrefix：精确展开 ~、~/、~\，绝不误改 ~otheruser
    assert.equal(pathMod.expandHomePrefix('~', '/Users/demo'), '/Users/demo');
    assert.equal(pathMod.expandHomePrefix('~/work/repo', '/Users/demo'), '/Users/demo/work/repo');
    assert.equal(pathMod.expandHomePrefix('~\\work\\repo', 'C:\\Users\\demo'), 'C:\\Users\\demo\\work\\repo');
    assert.equal(pathMod.expandHomePrefix('~other/repo', '/Users/demo'), '~other/repo');

    // 2. 版本挑选：stable 优先，其次最高 SemVer
    assert.equal(docMod.selectActiveSkillVersionDir(['1.0.0', '2.1.0', 'stable']), 'stable');
    assert.equal(docMod.selectActiveSkillVersionDir(['1.2.0-beta.1', '1.2.0', '1.1.9']), '1.2.0');
    assert.equal(docMod.selectActiveSkillVersionDir(['v0.9.0', 'v1.10.2', 'v1.2.0']), 'v1.10.2');

    // 3. conflict-doctor 同时扫描 ~/.gemini/config/skills（优先）与 ~/.agents/skills，并正确识别 <pkg>/<ver>/SKILL.md
    const fakeHome = join(sandbox, 'home');
    const pluginRoot = join(fakeHome, '.gemini', 'config', 'plugins', 'agy-prism-suite');
    const geminiSkillShared = join(fakeHome, '.gemini', 'config', 'skills', 'shared-skill');
    const agentsSkillShared = join(fakeHome, '.agents', 'skills', 'shared-skill');
    const agentsSkillUnique = join(fakeHome, '.agents', 'skills', 'agents-only');
    const versionedV1 = join(fakeHome, '.agents', 'skills', 'ver-pack', '1.0.0');
    const versionedV2 = join(fakeHome, '.agents', 'skills', 'ver-pack', '2.0.0');
    for (const d of [pluginRoot, geminiSkillShared, agentsSkillShared, agentsSkillUnique, versionedV1, versionedV2]) {
      mkdirSync(d, { recursive: true });
    }
    writeFileSync(join(geminiSkillShared, 'SKILL.md'), 'A'.repeat(120));
    writeFileSync(join(agentsSkillShared, 'SKILL.md'), 'B'.repeat(999));
    writeFileSync(join(agentsSkillUnique, 'SKILL.md'), 'C'.repeat(200));
    writeFileSync(join(versionedV1, 'SKILL.md'), 'D'.repeat(400));
    writeFileSync(join(versionedV2, 'SKILL.md'), 'E'.repeat(160));

    const report = docMod.runConflictDoctor(pluginRoot, { homeDir: fakeHome });
    const names = report.skillFootprint.topSkills.map((s) => s.name);
    assert.ok(names.includes('shared-skill'), '应扫描 ~/.gemini/config/skills');
    assert.ok(names.includes('agents-only'), '应扫描 ~/.agents/skills');
    assert.ok(names.includes('ver-pack@2.0.0'), '版本化技能目录应只计入最高版本 2.0.0');
    assert.ok(!names.includes('ver-pack@1.0.0'), '不得把旧版本重复计入预算');
    assert.equal(
      report.skillFootprint.totalBytes,
      120 + 200 + 160,
      '同名技能 ~/.gemini 覆盖 ~/.agents，且版本化技能仅计生效版字节'
    );

    // 4. Context X-Ray 区分不同包相同版本号的 <pkg>/<ver>/SKILL.md，避免键名碰撞
    const idA = xrayMod.resolveSkillIdentityFromPath('/Users/demo/.agents/skills/pkg-a/1.0.0/SKILL.md');
    const idB = xrayMod.resolveSkillIdentityFromPath('/Users/demo/.agents/skills/pkg-b/1.0.0/SKILL.md');
    assert.deepEqual(idA, { skillName: 'pkg-a', shortPath: 'pkg-a/1.0.0/SKILL.md' });
    assert.deepEqual(idB, { skillName: 'pkg-b', shortPath: 'pkg-b/1.0.0/SKILL.md' });
    assert.notEqual(idA.shortPath, idB.shortPath);
  } finally {
    cleanPath();
    cleanDoc();
    cleanXray();
    rmSync(sandbox, { recursive: true, force: true });
  }
});

test('P1-6 Hooks rootConversationId 子代理短路、无限会话分页优雅截断与 SQLite 自适应缓存扩容', async () => {
  const { mod: titleMod, cleanup: cleanTitle } = await importTsModule('src/hooks/auto-title.ts');
  const { mod: startMod, cleanup: cleanStart } = await importTsModule('src/hooks/session-start.ts');
  const { mod: compactMod, cleanup: cleanCompact } = await importTsModule('src/hooks/compact-rehydrate.ts');
  const { mod: sqlMod, cleanup: cleanSql } = await importTsModule('src/core/sqlite-analytics.ts');
  try {
    // 1. Stop / SessionStart / PreInvocation 均按 rootConversationId 零开销拦截子代理
    assert.equal(titleMod.isSubagentStopPayload({ conversationId: 'sub-1', rootConversationId: 'root-1' }), true);
    assert.equal(titleMod.isSubagentStopPayload({ conversationId: 'root-1', rootConversationId: 'root-1' }), false);
    assert.equal(titleMod.isSubagentStopPayload({ conversationId: 'root-1' }), false);

    assert.equal(startMod.isSubagentSessionStart({ conversationId: 'sub-2', rootConversationId: 'root-2' }), true);
    assert.equal(startMod.isSubagentSessionStart({ conversationId: 'root-2', rootConversationId: 'root-2' }), false);

    const compactRes = compactMod.runCompactRehydrate({ conversationId: 'sub-3', rootConversationId: 'root-3' });
    assert.equal(compactRes.injected, false);
    assert.equal(compactRes.reason, 'subagent_skipped');

    // 2. SQLite 自适应历史缓存：默认 1500，超出时按需平滑扩容至最高 8000 不颠簸
    const svc = new sqlMod.SqliteAnalyticsService(mkdtempSync(join(tmpdir(), 'agy-p16-sql-')));
    assert.equal(svc.historicalCacheCapacity, 1500);
    svc.ensureHistoricalCacheCapacity(2200);
    assert.equal(svc.historicalCacheCapacity, 2456);
    svc.ensureHistoricalCacheCapacity(99999);
    assert.equal(svc.historicalCacheCapacity, 8000);

    // 3. SessionSearch 源码确认已解除 50 页硬报错并支持搜索续页
    const searchSrc = readFileSync(join(rootDir, 'src/core/session-search.ts'), 'utf8');
    assert.match(searchSrc, /truncated\s*=\s*true/);
    assert.match(searchSrc, /maxPages\s*=\s*[\s\S]*?:\s*200/);
    assert.match(searchSrc, /async searchSessions\([\s\S]*?nextPageToken/);
  } finally {
    cleanTitle();
    cleanStart();
    cleanCompact();
    cleanSql();
  }
});
