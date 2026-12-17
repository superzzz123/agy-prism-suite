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
    const sqlTmpDir = mkdtempSync(join(tmpdir(), 'agy-p16-sql-'));
    try {
      const svc = new sqlMod.SqliteAnalyticsService(sqlTmpDir);
      assert.equal(svc.historicalCacheCapacity, 1500);
      svc.ensureHistoricalCacheCapacity(2200);
      assert.equal(svc.historicalCacheCapacity, 2456);
      svc.ensureHistoricalCacheCapacity(99999);
      assert.equal(svc.historicalCacheCapacity, 8000);
    } finally {
      rmSync(sqlTmpDir, { recursive: true, force: true });
    }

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

test('核心数据与配额边界回归：空池切号零泄漏、强刷并发合流、嵌套 thought 与代码块保护、混合计数耗尽快报', async () => {
  const { mod: quotaMod, cleanup: c1 } = await importTsModule('src/core/quota-service.ts');
  const { mod: thoughtMod, cleanup: c2 } = await importTsModule('src/shared/thought-filter.ts');
  const { mod: mascotMod, cleanup: c3 } = await importTsModule('src/core/mascot-assistant.ts');
  const { mod: elemMod, cleanup: c4 } = await importTsModule('src/shared/elements-catalog.ts');
  const quotaDir = mkdtempSync(join(tmpdir(), 'agy-quota-reg-'));
  try {
    // 1. 切换到 200 OK 空配额池账号绝不返回旧账号 stale 快照
    let mode = 'acctA';
    const slowResolvers = [];
    let rpcChanges = 0;
    const resetIso = new Date(Date.now() + 3 * 3600_000).toISOString();
    const svc = new quotaMod.QuotaService(quotaDir, {
      onAccountChanged: () => { rpcChanges++; },
      rpcCaller: async (method) => {
        if (mode === 'slow_refresh') {
          await new Promise((r) => { slowResolvers.push(r); });
          if (method === 'GetUserStatus') {
            return { ok: true, status: 200, data: { userStatus: { name: 'AcctA', email: 'a@example.com', userTier: { id: 'pro' } } } };
          }
          return {
            ok: true,
            status: 200,
            data: { response: { groups: [{ displayName: 'Pool', buckets: [{ bucketId: 'b1', window: '5h', remainingFraction: 0.42, resetTime: resetIso }] }] } }
          };
        }
        if (mode === 'acctB_empty') {
          if (method === 'GetUserStatus') {
            return { ok: true, status: 200, data: { userStatus: { name: 'AcctB', email: 'b@example.com', userTier: { id: 'free' } } } };
          }
          return { ok: true, status: 200, data: { response: { groups: [] } } };
        }
        if (method === 'GetUserStatus') {
          return { ok: true, status: 200, data: { userStatus: { name: 'AcctA', email: 'a@example.com', userTier: { id: 'pro' } } } };
        }
        return {
          ok: true,
          status: 200,
          data: { response: { groups: [{ displayName: 'Pool', buckets: [{ bucketId: 'b1', window: '5h', remainingFraction: 0.88, resetTime: resetIso }] }] } }
        };
      }
    });

    const snapA = await svc.getQuota({ forceRefresh: true });
    assert.equal(snapA.account.emailMasked, 'a***@example.com');
    assert.equal(snapA.groups[0].buckets[0].remainingPercent, 88);

    // 2. 前台强刷进行中时，并发非强刷请求必须复等强刷返回新配额（0.42）而非用 15s 旧缓存（0.88）抢跑
    mode = 'slow_refresh';
    const forcePromise = svc.getQuota({ forceRefresh: true });
    await new Promise((r) => setTimeout(r, 15));
    const concurrentRegular = svc.getQuota({ forceRefresh: false });
    while (slowResolvers.length > 0) slowResolvers.shift()?.();
    const [forceSnap, regularSnap] = await Promise.all([forcePromise, concurrentRegular]);
    assert.equal(forceSnap.groups[0].buckets[0].remainingPercent, 42);
    assert.equal(regularSnap.groups[0].buckets[0].remainingPercent, 42);

    // 3. 切到 200 OK 空池新账号 B：必须清理 A 缓存、触发 onAccountChanged 并返回 B，绝不泄漏 A 的 stale 快照
    mode = 'acctB_empty';
    const snapB = await svc.getQuota({ forceRefresh: true });
    assert.equal(snapB.account.emailMasked, 'b***@example.com');
    assert.notEqual(snapB.state, 'stale');
    assert.equal(snapB.groups.length, 0);
    assert.equal(rpcChanges, 1);

    // 4. <thought> 嵌套剥离、尾空格闭标签与行内/围栏代码块保护
    assert.equal(
      thoughtMod.stripLeakedThoughtTags('<thought>外1 <thought>内</thought> 外2</thought >最终答案', true),
      '最终答案'
    );
    assert.equal(
      thoughtMod.stripLeakedThoughtTags('请参考 `<thought>示例</thought>` 格式', true),
      '请参考 `<thought>示例</thought>` 格式'
    );
    assert.equal(
      thoughtMod.stripLeakedThoughtTags('说明：\n```xml\n<thought>保留示例</thought>\n```', true),
      '说明：\n```xml\n<thought>保留示例</thought>\n```'
    );

    // 5. 桌宠混合池存在已耗尽计数桶时优先报告耗尽；Extra-High 不误命中 high 档
    const brief = mascotMod.buildLocalFallbackReply({
      kind: 'today_brief',
      species: 'prism-sprite',
      locale: 'zh-CN',
      todayUsage: { totalRequests: 3, totalTokens: 1200, overallCacheHitRate: 80, estimatedCacheSavedUsd: 0.1 },
      quota: {
        groups: [
          { primaryBucket: { remainingPercent: 90 } },
          { primaryBucket: { remainingPercent: null, remainingAmount: 0, amountUnit: 'credits' } }
        ]
      }
    });
    assert.match(brief.reply, /已耗尽|0 credits/);
    const highSpec = elemMod.HEAT_SPECS.find((s) => s.id === 'high');
    assert.equal(highSpec.matchRegex.test('Extra-High'), false);
    assert.equal(highSpec.matchRegex.test('Extra  High'), false);
  } finally {
    c1();
    c2();
    c3();
    c4();
    rmSync(quotaDir, { recursive: true, force: true });
  }
});
