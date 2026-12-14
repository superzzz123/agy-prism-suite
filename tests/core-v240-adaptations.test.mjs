import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

async function importTs(relPath) {
  const dir = mkdtempSync(join(tmpdir(), 'agy-v240-'));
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

test('QuotaService v2.40 / CLI v1.5.28-29：省略字段返回 unknown、计数桶正确解析与切号/401 缓存清理', async () => {
  const { mod, cleanup } = await importTs('src/core/quota-service.ts');
  const tmpDir = mkdtempSync(join(tmpdir(), 'agy-quota-v240-'));
  try {
    // 1. 缺失 remainingFraction 与 remainingAmount 时不伪造 0% 或 100%
    const missingWithReset = mod.resolveQuotaBucketMetrics({ resetTime: '2026-12-15T00:00:00Z' }, 20);
    assert.equal(missingWithReset.remainingFraction, null);
    assert.equal(missingWithReset.remainingPercent, null);
    assert.equal(missingWithReset.state, 'unknown');

    const missingWithoutReset = mod.resolveQuotaBucketMetrics({}, 20);
    assert.equal(missingWithoutReset.remainingFraction, null);
    assert.equal(missingWithoutReset.remainingPercent, null);
    assert.equal(missingWithoutReset.state, 'unknown');

    // 2. 计数型配额桶：无 totalAmount 时保留计数且状态为 available（0 时为 exhausted）
    const countedOk = mod.resolveQuotaBucketMetrics({ remaining_amount: 42, unit: 'calls' }, 20);
    assert.equal(countedOk.remainingPercent, null);
    assert.equal(countedOk.remainingAmount, 42);
    assert.equal(countedOk.amountUnit, 'calls');
    assert.equal(countedOk.state, 'available');

    const countedZero = mod.resolveQuotaBucketMetrics({ remainingAmount: 0 }, 20);
    assert.equal(countedZero.remainingPercent, null);
    assert.equal(countedZero.remainingAmount, 0);
    assert.equal(countedZero.state, 'exhausted');

    // 3. 计数型配额桶带 totalAmount 时自动换算比例
    const countedRatio = mod.resolveQuotaBucketMetrics({ remainingAmount: 15, totalAmount: 100 }, 20);
    assert.equal(countedRatio.remainingPercent, 15);
    assert.equal(countedRatio.state, 'low');

    // 4. 磁盘冷启动缓存绝不还原旧账号 BYOK / Ultra 标记，且拒绝超 24h 旧缓存
    const cachePath = join(tmpDir, 'quota-latest.json');
    const makeSnap = (overrides = {}) => ({
      fetchedAtMs: Date.now(),
      state: 'available',
      source: 'env',
      lsVersion: '2.40.0',
      endpointHost: '127.0.0.1:50000',
      account: { name: 'UserA', emailMasked: 'al***@example.com', tier: 'Google AI Ultra 20x', planName: 'Ultra', ultraMultiplier: '20x', byokActive: true },
      groups: [{
        groupId: 'group-0',
        displayName: 'Gemini Pool',
        description: '',
        buckets: [{
          bucketId: 'b1',
          displayName: '5h',
          description: '',
          window: '5h',
          remainingFraction: null,
          remainingPercent: null,
          remainingAmount: 18,
          resetTime: null,
          resetAtMs: null,
          pacePercentPerHour: null,
          etaExhaustedMs: null,
          state: 'available'
        }],
        primaryBucket: null,
        state: 'available'
      }],
      models: [],
      nextResetAtMs: null,
      ...overrides
    });

    writeFileSync(cachePath, JSON.stringify(makeSnap()));
    let accountChanges = 0;
    const svc = new mod.QuotaService(tmpDir, { onAccountChanged: () => { accountChanges++; } });
    let nextFresh = makeSnap();
    svc.fetchFresh = async () => nextFresh;

    const cold = await svc.getQuota({ forceRefresh: false });
    assert.equal(cold.account.byokActive, false, '磁盘缓存不应还原旧账号 BYOK 标记');
    assert.equal(cold.account.ultraMultiplier, null, '磁盘缓存不应还原旧账号 Ultra 标记');
    assert.equal(cold.groups[0].buckets[0].remainingAmount, 18, '磁盘缓存应保留计数型余额');

    // 5. 账号切换后应触发 onAccountChanged 回调
    await svc.getQuota({ forceRefresh: true });
    nextFresh = makeSnap({
      account: { name: 'UserB', emailMasked: 'bo***@example.com', tier: 'Google AI Pro', planName: 'Pro', ultraMultiplier: null, byokActive: false }
    });
    await svc.getQuota({ forceRefresh: true });
    assert.equal(accountChanges, 1, '切换账号或 BYOK 状态应触发回调清理常驻会话');

    // 6. 收到 no_permission（401/403）必须立刻清空内存与磁盘缓存
    assert.equal(existsSync(cachePath), true);
    nextFresh = makeSnap({
      state: 'no_permission',
      account: { name: '', emailMasked: '', tier: '', planName: '' },
      groups: [],
      models: []
    });
    const noPerm = await svc.getQuota({ forceRefresh: true });
    assert.equal(noPerm.state, 'no_permission');
    assert.equal(existsSync(cachePath), false, '收到 401/403 必须删除旧磁盘缓存');
    assert.equal(accountChanges, 2, '收到 401/403 清空账号态也应触发回调');

    // 7. 超过 24h 的旧盘缓存必须自动失效刷新
    writeFileSync(cachePath, JSON.stringify(makeSnap({ fetchedAtMs: Date.now() - 26 * 3_600_000 })));
    const svcExpired = new mod.QuotaService(tmpDir);
    let freshCalls = 0;
    svcExpired.fetchFresh = async () => {
      freshCalls++;
      return makeSnap({ account: { name: 'Fresh', emailMasked: 'fr***@example.com', tier: 'Pro', planName: 'Pro', ultraMultiplier: null, byokActive: false } });
    };
    const res = await svcExpired.getQuota({ forceRefresh: false });
    assert.equal(freshCalls, 1, '超过 24h 的过期缓存不能直接返回');
    assert.equal(res.account.name, 'Fresh');
    assert.ok(readFileSync(cachePath, 'utf8').length > 0);

    // 8. 负数 remainingFraction（哨兵 -1）不得覆盖合法 remainingAmount
    const negFracFallback = mod.resolveQuotaBucketMetrics({ remainingFraction: -1, remainingAmount: 25, unit: 'req' }, 20);
    assert.equal(negFracFallback.remainingPercent, null);
    assert.equal(negFracFallback.remainingAmount, 25);
    assert.equal(negFracFallback.state, 'available');

    // 9. 未来时间戳（>5分钟漂移）磁盘缓存必须被拒绝并清理，避免锁死刷新
    writeFileSync(cachePath, JSON.stringify(makeSnap({ fetchedAtMs: Date.now() + 60 * 60_000 })));
    let futureFreshCalls = 0;
    const svcFuture = new mod.QuotaService(tmpDir);
    svcFuture.fetchFresh = async () => {
      futureFreshCalls++;
      return makeSnap({ account: { name: 'AfterClockFix', emailMasked: 'cf***@example.com', tier: 'Pro', planName: 'Pro' } });
    };
    const afterFuture = await svcFuture.getQuota({ forceRefresh: false });
    assert.equal(futureFreshCalls, 1, '未来时间戳缓存必须失效并刷新');
    assert.equal(afterFuture.account.name, 'AfterClockFix');

    // 10. 真实 fetchFresh：单侧 401/403 立即清缓存不降级 stale、计数耗尽优先主桶、同前缀邮箱切号不碰撞且隔离采样、clearCache 阻断在途回写
    const rpcDir = mkdtempSync(join(tmpdir(), 'agy-quota-rpc-'));
    try {
      const resetIso = new Date(Date.now() + 4 * 3_600_000).toISOString();
      let mode = 'alice';
      const slowResolvers = [];
      const rpcCaller = async (method) => {
        if (mode === 'slow_old') {
          await new Promise((r) => { slowResolvers.push(r); });
        }
        if (mode === 'one_side_403') {
          if (method === 'GetUserStatus') return { ok: false, status: 403, error: 'Forbidden' };
          return { ok: true, status: 200, data: { response: { groups: [] } } };
        }
        const email = mode === 'alex' ? 'alex@example.com' : 'alice@example.com';
        if (method === 'GetUserStatus') {
          return {
            ok: true,
            status: 200,
            data: {
              userStatus: {
                name: mode === 'alex' ? 'Alex' : 'Alice',
                email,
                userTier: { name: 'Google AI Pro' },
                planStatus: { planInfo: { planName: 'Pro' } }
              }
            }
          };
        }
        if (mode === 'mixed_exhausted') {
          return {
            ok: true,
            status: 200,
            data: {
              response: {
                groups: [{
                  displayName: 'Hybrid Pool',
                  buckets: [
                    { bucketId: 'b-7d', displayName: '7d', window: 'weekly', remainingFraction: 0.95, resetTime: resetIso },
                    { bucketId: 'b-5h', displayName: '5h', window: '5h', remainingAmount: 0, resetTime: resetIso }
                  ]
                }]
              }
            }
          };
        }
        return {
          ok: true,
          status: 200,
          data: {
            response: {
              groups: [{
                displayName: 'Gemini Pool',
                buckets: [{ bucketId: 'b-5h', displayName: '5h', window: '5h', remainingFraction: mode === 'alex' ? 0.4 : 0.9, resetTime: resetIso }]
              }]
            }
          }
        };
      };

      let rpcChanges = 0;
      const rpcSvc = new mod.QuotaService(rpcDir, { onAccountChanged: () => { rpcChanges++; }, rpcCaller });
      // 先为 Alice 写入一条 30 分钟前的 95% 采样
      const samplesFile = join(rpcDir, 'quota-samples.json');
      writeFileSync(samplesFile, JSON.stringify([{ bucketId: 'b-5h', resetTime: resetIso, tsMs: Date.now() - 30 * 60_000, remainingPercent: 95 }]));

      const snapAlice = await rpcSvc.getQuota({ forceRefresh: true });
      assert.equal(snapAlice.account.emailMasked, 'al***@example.com');
      assert.ok(snapAlice.groups[0].buckets[0].pacePercentPerHour !== null, 'Alice 同账号应能算出 pace');

      // 切到同掩码前缀、同套餐的 alex@example.com：必须触发切号并隔离旧采样（首轮 pace 为 null，不混用 Alice 采样）
      mode = 'alex';
      const snapAlex = await rpcSvc.getQuota({ forceRefresh: true });
      assert.equal(snapAlex.account.emailMasked, 'al***@example.com');
      assert.equal(rpcChanges, 1, '同掩码前缀双账号切换必须识别并触发 onAccountChanged');
      assert.equal(snapAlex.groups[0].buckets[0].pacePercentPerHour, null, '新账号首轮快照绝不能混入旧账号采样 pace');

      // 计数已耗尽桶（0）与 95% 充裕桶共存：主桶、池状态、overallState 全部必须报 exhausted
      mode = 'mixed_exhausted';
      const snapMixed = await rpcSvc.getQuota({ forceRefresh: true });
      assert.equal(snapMixed.groups[0].primaryBucket?.bucketId, 'b-5h');
      assert.equal(snapMixed.groups[0].state, 'exhausted');
      assert.equal(snapMixed.state, 'exhausted');

      // 单侧 RPC 返回 403、另一侧返回 200 空数据：必须清缓存返回 no_permission 而非 stale
      mode = 'one_side_403';
      const snap403 = await rpcSvc.getQuota({ forceRefresh: true });
      assert.equal(snap403.state, 'no_permission');
      assert.equal(existsSync(join(rpcDir, 'quota-latest.json')), false, '单侧 403 必须删除旧磁盘缓存');
      assert.equal(existsSync(samplesFile), false, '单侧 403 必须同步清理旧采样文件');

      // clearCache() 必须阻断在途旧刷新回写磁盘与内存
      mode = 'slow_old';
      const slowPromise = rpcSvc.getQuota({ forceRefresh: true });
      await new Promise((r) => setTimeout(r, 15));
      rpcSvc.clearCache();
      while (slowResolvers.length > 0) slowResolvers.shift()?.();
      await slowPromise;
      assert.equal(existsSync(join(rpcDir, 'quota-latest.json')), false, 'clearCache 之后过期的在途请求不能回写磁盘缓存');
    } finally {
      rmSync(rpcDir, { recursive: true, force: true });
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
    cleanup();
  }
});

test('usage-overview 与 popover-views 安全渲染可空与计数型配额桶', async () => {
  const { mod: overviewMod, cleanup: c1 } = await importTs('src/app-ui/usage-overview.ts');
  const { mod: popMod, cleanup: c2 } = await importTs('src/cdp-layer/popover-views.ts');
  try {
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const snap = {
      fetchedAtMs: Date.now(),
      state: 'available',
      source: 'env',
      lsVersion: '2.40.0',
      endpointHost: '',
      account: { name: '', emailMasked: '', tier: 'Pro', planName: 'Pro', byokActive: false },
      groups: [{
        groupId: 'g0',
        displayName: 'Gemini Pool',
        description: '',
        buckets: [
          {
            bucketId: 'b-5h',
            displayName: '5h',
            description: '',
            window: '5h',
            remainingFraction: null,
            remainingPercent: null,
            remainingAmount: 25,
            resetTime: null,
            resetAtMs: null,
            pacePercentPerHour: null,
            etaExhaustedMs: null,
            state: 'available'
          },
          {
            bucketId: 'b-7d',
            displayName: '7d',
            description: '',
            window: 'weekly',
            remainingFraction: null,
            remainingPercent: null,
            resetTime: null,
            resetAtMs: null,
            pacePercentPerHour: null,
            etaExhaustedMs: null,
            state: 'unknown'
          }
        ],
        primaryBucket: null,
        state: 'available'
      }],
      models: [],
      nextResetAtMs: null
    };
    const html = overviewMod.renderOverviewQuotaCard(snap, esc, 'zh-CN');
    assert.doesNotMatch(html, /NaN|undefined|null%/i, '渲染结果不能包含 NaN 或 null%');
    assert.match(html, /剩余 25/, '计数型桶应显示剩余数量');
    assert.match(html, /配额信息暂不可用|暂不可用/, '缺失桶应提示暂不可用');

    // 验证大数值计数圆环自动缩写、缺失 pacePercentPerHour 不渲染 undefined、计数耗尽展示危险态与 100% 已用条
    const edgeHtml = overviewMod.renderOverviewQuotaCard({
      ...snap,
      groups: [{
        ...snap.groups[0],
        buckets: [
          {
            bucketId: 'b-big',
            displayName: '5h',
            description: '',
            window: '5h',
            remainingFraction: null,
            remainingPercent: null,
            remainingAmount: 100000,
            amountUnit: 'req',
            resetTime: null,
            resetAtMs: null,
            pacePercentPerHour: undefined,
            etaExhaustedMs: null,
            state: 'available'
          },
          {
            bucketId: 'b-zero',
            displayName: '7d',
            description: '',
            window: 'weekly',
            remainingFraction: null,
            remainingPercent: null,
            remainingAmount: 0,
            resetTime: null,
            resetAtMs: null,
            pacePercentPerHour: null,
            etaExhaustedMs: null,
            state: 'exhausted'
          }
        ]
      }]
    }, esc, 'zh-CN');
    assert.doesNotMatch(edgeHtml, /NaN|undefined|null%/i);
    assert.match(edgeHtml, />100K</, '大计数在 44px 圆环内应缩写为 100K');
    assert.match(edgeHtml, /ov-quota-pace is-danger">计数已耗尽/, '计数耗尽应展示危险态文案');
    assert.match(edgeHtml, /width="100"/, '计数耗尽时已消耗进度条应为 100%');

    // popover-views 同窗口多池下，已耗尽计数桶必须优先于 95% 充裕池展示
    const popMixedHtml = popMod.renderPopoverBodyHtml({
      kind: 'usage',
      isDark: true,
      session: null,
      quotaGroups: [
        {
          groupId: 'g-ok',
          displayName: 'Pool A',
          description: '',
          buckets: [{
            bucketId: 'b-5h-ok',
            displayName: '5h',
            description: '',
            window: '5h',
            remainingFraction: 0.95,
            remainingPercent: 95,
            resetTime: null,
            resetAtMs: null,
            pacePercentPerHour: null,
            etaExhaustedMs: null,
            state: 'available'
          }],
          primaryBucket: null,
          state: 'available'
        },
        {
          groupId: 'g-zero',
          displayName: 'Pool B',
          description: '',
          buckets: [{
            bucketId: 'b-5h-zero',
            displayName: '5h',
            description: '',
            window: '5h',
            remainingFraction: null,
            remainingPercent: null,
            remainingAmount: 0,
            resetTime: null,
            resetAtMs: null,
            pacePercentPerHour: null,
            etaExhaustedMs: null,
            state: 'exhausted'
          }],
          primaryBucket: null,
          state: 'exhausted'
        }
      ],
      quotaState: 'exhausted',
      modelLabel: '',
      vizStyle: 'vial',
      subTrack: 'hit',
      trendMode: 'tokens',
      speedChart: 'tps',
      heatmapMetric: 'tokens',
      usageFilter: 'all',
      usageView: 'summary',
      compactNotice: ''
    });
    assert.match(popMixedHtml, /剩余 0|0 left/, '同窗口下已耗尽计数桶应优先展示');

    const byokEmptyHtml = overviewMod.renderOverviewQuotaCard(
      { ...snap, account: { ...snap.account, byokActive: true }, groups: [] },
      esc,
      'zh-CN'
    );
    assert.match(byokEmptyHtml, /BYOK/, 'BYOK 无共享池时应给出明确提示');

    // 验证 popover 用量视图安全渲染计数型与暂不可用配额桶
    const popHtml = popMod.renderPopoverBodyHtml({
      kind: 'usage',
      isDark: true,
      session: null,
      quotaGroups: snap.groups,
      quotaState: 'available',
      modelLabel: 'Gemini 4 Neon',
      vizStyle: 'vial',
      subTrack: 'hit',
      trendMode: 'tokens',
      speedChart: 'tps',
      heatmapMetric: 'tokens',
      usageFilter: 'all',
      usageView: 'summary',
      compactNotice: ''
    });
    assert.doesNotMatch(popHtml, /NaN|undefined|null%/i);
    assert.match(popHtml, /剩余 25|25 left/);
    assert.match(popHtml, /暂不可用|N\/A/);
  } finally {
    c1();
    c2();
  }
});

test('模型定价、退役迁移映射、Orchestrator 子变体解析、Windows 双斜杠 URI 与 thought 标签剥离', async () => {
  const [
    { mod: sqlMod, cleanup: c1 },
    { mod: modelMod, cleanup: c2 },
    { mod: labMod, cleanup: c3 },
    { mod: fileMod, cleanup: c4 },
    { mod: mascotMod, cleanup: c5 },
    { mod: hoverMod, cleanup: c6 },
    { mod: summaryMod, cleanup: c7 }
  ] = await Promise.all([
    importTs('src/core/sqlite-analytics.ts'),
    importTs('src/shared/auto-title-models.ts'),
    importTs('src/app-ui/model-lab.ts'),
    importTs('src/core/file-actions.ts'),
    importTs('src/core/mascot-assistant.ts'),
    importTs('src/cdp-layer/path-hover-preview.ts'),
    importTs('src/core/thought-summary.ts')
  ]);
  try {
    // 1. STATIC_MODEL_PRICING 覆盖 Hydrogen / Carbon / Orchestrator-Argon / GPT-OSS / OpenAI pro / 带路径 Claude
    assert.equal(sqlMod.resolveStaticModelPricing('gemini-4-hydrogen-high').inputPerM, 0.3);
    assert.equal(sqlMod.resolveStaticModelPricing('gemini-4-carbon-medium').inputPerM, 1.25);
    assert.equal(sqlMod.resolveStaticModelPricing('gemini-pro-orchestrator-argon').inputPerM, 1.25);
    assert.equal(sqlMod.resolveStaticModelPricing('gemini-pro-orchestrator-neon').inputPerM, 1.25);
    assert.equal(sqlMod.resolveStaticModelPricing('gpt-oss-120b-medium').inputPerM, 0.3);
    assert.equal(sqlMod.resolveStaticModelPricing('gemini-3.1-flash-lite').inputPerM, 0.1);
    assert.equal(sqlMod.resolveStaticModelPricing('o3-pro').inputPerM, 2.5);
    assert.equal(sqlMod.resolveStaticModelPricing('gpt-5-pro').inputPerM, 2.5);
    assert.equal(sqlMod.resolveStaticModelPricing('projects/acme/locations/us/models/claude-opus-5-5').inputPerM, 15.0);
    assert.equal(sqlMod.resolveStaticModelPricing('providers/anthropic/claude-opus-5-5').inputPerM, 15.0);
    assert.equal(Object.isFrozen(sqlMod.resolveStaticModelPricing('o3-pro')), true);

    // 2. CLI v1.5.29 退役模型迁移 + 纯空白回落默认值 + 原型链安全
    assert.equal(modelMod.migrateDeprecatedModelId('gemini-3.1-flash-lite-preview'), 'gemini-3.1-flash-lite');
    assert.equal(modelMod.resolveCliModelAndEffort('gemini-3.1-flash-lite-preview', 'low').cliModel, 'gemini-3.1-flash-lite');
    assert.equal(modelMod.resolveCliModelAndEffort('   ', 'low').cliModel, `${modelMod.DEFAULT_AUTO_TITLE_MODEL_ID}-low`);
    assert.equal(modelMod.migrateDeprecatedModelId('constructor'), 'constructor');
    assert.equal(modelMod.resolveCliModelAndEffort('toString', 'low').cliModel, 'toString');

    // 3. Model Lab Orchestrator 子变体解析（含非子变体括号不抢占、带 effort 后缀、裸 ID -> carbon）
    assert.equal(labMod.resolveOrchestratorSubVariant({ label: 'Orchestrator (Neon)', modelId: 'gemini-pro-orchestrator-neon' }), 'neon');
    assert.equal(labMod.resolveOrchestratorSubVariant({ label: 'Orchestrator (High)', modelId: 'gemini-pro-orchestrator-neon' }), 'neon');
    assert.equal(labMod.resolveOrchestratorSubVariant({ label: 'Orchestrator (New)', modelId: 'gemini-pro-orchestrator' }), 'carbon');
    assert.equal(labMod.resolveOrchestratorSubVariant({ label: 'Orchestrator', modelId: 'gemini-pro-orchestrator-high' }), 'carbon');
    assert.equal(labMod.resolveOrchestratorSubVariant({ label: 'Orchestrator', modelId: 'gemini-pro-orchestrator-argon' }), 'argon');

    // 4. Windows 双斜杠 / 编码冒号 / 非 Windows UNC 统一解析，不误拼 cwd
    const winProbe = { platform: 'win32', isWsl: false, isRemoteSsh: false, wslDistro: null };
    const macProbe = { platform: 'darwin', isWsl: false, isRemoteSsh: false, wslDistro: null };
    assert.deepEqual(
      fileMod.normalizeLocalFilePath('file://C:/Users/dev/app.ts#L42', winProbe),
      { path: 'C:\\Users\\dev\\app.ts', line: 42, col: undefined }
    );
    assert.deepEqual(
      fileMod.normalizeLocalFilePath('file://C%3A/Users/dev/app.ts#L7', winProbe),
      { path: 'C:\\Users\\dev\\app.ts', line: 7, col: undefined }
    );
    assert.deepEqual(
      fileMod.normalizeLocalFilePath('file://localhost/C:/Users/dev/app.ts#L10C3', winProbe),
      { path: 'C:\\Users\\dev\\app.ts', line: 10, col: 3 }
    );
    assert.deepEqual(
      fileMod.normalizeLocalFilePath('file://fileserver/share/readme.md', winProbe),
      { path: '\\\\fileserver\\share\\readme.md', line: undefined, col: undefined }
    );
    assert.deepEqual(
      fileMod.normalizeLocalFilePath('file://fileserver/share/readme.md', macProbe),
      { path: '//fileserver/share/readme.md', line: undefined, col: undefined }
    );
    const hoverEncoded = hoverMod.extractFileUriPathLineMatch('file://C%3A/Users/dev/app.ts#L12');
    assert.equal(hoverEncoded?.path, 'C:\\Users\\dev\\app.ts');
    assert.equal(hoverEncoded?.line, 12);
    assert.equal(hoverMod.extractFileUriPathLineMatch('file://fileserver/share/readme.md#L1'), null);

    // 5. 流式、终态、parseJsonReply 与 thought-summary 全链路防御性剥离 <thought>
    assert.deepEqual(
      mascotMod.parseMascotStreamText('<thought>内部推理</thought>一切正常！', false, true),
      { reply: '一切正常！' }
    );
    assert.deepEqual(
      mascotMod.parseMascotStreamText('<thought>流式思考尚未闭合', false, false),
      { reply: '' }
    );
    assert.deepEqual(
      mascotMod.parseMascotStreamText('你好呀<tho', false, false),
      { reply: '你好呀' }
    );
    assert.deepEqual(
      mascotMod.parseMascotStreamText('你好呀<', false, false),
      { reply: '你好呀' }
    );
    assert.deepEqual(
      mascotMod.parseMascotStreamText('你好呀<thought lang="zh', false, false),
      { reply: '你好呀' }
    );
    assert.deepEqual(
      mascotMod.parseMascotStreamText('底层偶发泄漏 <thought> 标签已过滤啦', false, true),
      { reply: '底层偶发泄漏 <thought> 标签已过滤啦' }
    );
    assert.equal(
      mascotMod.parseJsonReply(JSON.stringify({ response: '<thought>仅思考内容</thought>' })),
      null,
      '纯思考块不可经 parseJsonReply 兜底吐回正文'
    );
    const tsDir = mkdtempSync(join(tmpdir(), 'agy-ts-thought-'));
    try {
      const tsRes = await summaryMod.summarizeThoughtText('测试思考输入文本用于摘要测试，包含完整句子便于提炼。', {
        dataDir: tsDir,
        mode: 'flash',
        runner: async () => ({
          ok: true,
          raw: JSON.stringify({
            response: '<thought>先整理一下要点</thought>{"headline":"结论标题","bullets":["要点一"],"conclusion":"完成摘要"}'
          })
        })
      });
      assert.equal(tsRes.ok, true);
      assert.equal(tsRes.mode, 'flash');
      assert.equal(tsRes.headline, '结论标题');
    } finally {
      rmSync(tsDir, { recursive: true, force: true });
    }
  } finally {
    c1(); c2(); c3(); c4(); c5(); c6(); c7();
  }
});

test('Sidecar 删除策略降级归档、空壳防复活、0600 权限、桥接门控与打包过滤真实行为', async () => {
  const { statSync, mkdirSync, symlinkSync } = await import('node:fs');
  const { enforceOwnerOnlyMode, shouldIncludeRuntimeEntry } = await import('../scripts/runtime-filter.mjs');
  const prevNoAutostart = process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART;
  const prevBridgeNoAutostart = process.env.AGY_PRISM_BRIDGE_NO_AUTOSTART;
  process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = '1';
  process.env.AGY_PRISM_BRIDGE_NO_AUTOSTART = '1';
  const [
    { mod: sidecarMod, cleanup: c1 },
    { mod: taxMod, cleanup: c2 },
    { mod: fastSyncMod, cleanup: c3 },
    { mod: searchMod, cleanup: c4 },
    { mod: bridgeMod, cleanup: c5 },
    { mod: benchViewMod, cleanup: c6 }
  ] = await Promise.all([
    importTs('src/cdp-layer/sidecar.ts'),
    importTs('src/core/session-taxonomy.ts'),
    importTs('src/core/agy-fast-sync.ts'),
    importTs('src/core/session-search.ts'),
    importTs('src/mcp/agy-fast-bridge.ts'),
    importTs('src/app-ui/fast-benchmark-view.ts')
  ]);
  const tmpDir = mkdtempSync(join(tmpdir(), 'agy-sidecar-v240-'));
  try {
    // 1. isDeletePermissionDenied 精确识别 403 / PermissionDenied，不误判 401 / blocked / sidecar / 404
    assert.equal(searchMod.isDeletePermissionDenied(403, 'any'), true);
    assert.equal(searchMod.isDeletePermissionDenied(undefined, 'PermissionDenied: policy'), true);
    assert.equal(searchMod.isDeletePermissionDenied(undefined, 'permission_denied'), true);
    assert.equal(searchMod.isDeletePermissionDenied(401, 'unauthenticated csrf mismatch'), false);
    assert.equal(searchMod.isDeletePermissionDenied(500, 'resource blocked by lock'), false);
    assert.equal(searchMod.isDeletePermissionDenied(404, 'sidecar target not found'), false);

    // 2. delete_conversations 收到 403/permissionDenied 时自动降级归档、清空官方分组、清理 taxonomy，且归档空白会话不再被复活复用
    let store = taxMod.loadTaxonomyStore(tmpDir);
    const f = taxMod.createFolder(store, { projectKey: 'proj-a', name: 'A' });
    store = taxMod.assignSessionTaxonomy(f.store, 'cid-denied', { folderId: f.folder.id, projectKey: 'proj-a' }).store;
    taxMod.saveTaxonomyStore(tmpDir, store);

    const archivedCalls = [];
    const createdCalls = [];
    const replies = [];
    const toasts = [];
    const summaryMap = new Map([
      ['cid-denied', {
        conversationId: 'cid-denied',
        projectId: 'proj-a',
        projectLabel: 'proj-a',
        title: '',
        preview: '',
        stepCount: 0,
        lastModifiedMs: Date.now()
      }]
    ]);
    const ctx = {
      docGen: 'doc-sec',
      mainContextId: 1,
      dataDir: tmpDir,
      getCurrentDocument: () => ({ docGen: 'doc-sec', mainContextId: 1 }),
      send: (_m, params) => {
        const expr = String(params?.expression || '');
        const idx = expr.indexOf('?.(');
        if (idx >= 0) {
          const msg = JSON.parse(expr.slice(idx + 3, -1));
          if (msg.type === 'toast') toasts.push(msg.message);
          else replies.push(msg);
        }
        return 1;
      },
      analyticsService: { readSummariesMap: () => summaryMap, resolveSessionWorkspaceDir: () => '', listRecentWorkspaces: () => [] },
      searchService: {
        listSessions: async () => [],
        deleteConversation: async () => ({ ok: false, error: 'HTTP 403 PermissionDenied', permissionDenied: true }),
        updateSessionAnnotations: async (cid, patch) => {
          archivedCalls.push({ cid, patch });
          return { ok: true };
        },
        createConversation: async (opts) => {
          createdCalls.push(opts);
          return { ok: true, conversationId: 'cid-fresh-new' };
        }
      }
    };

    await sidecarMod.dispatchLayer2BridgeMessage(
      { docGen: 'doc-sec', type: 'delete_conversations', requestId: 'req-del-1', conversationIds: ['cid-denied'] },
      ctx
    );
    const delReply = replies.find((r) => r.requestId === 'req-del-1');
    assert.equal(delReply?.ok, true);
    assert.equal(delReply?.permissionDenied, true);
    assert.deepEqual(delReply?.deletedIds, []);
    assert.deepEqual(delReply?.archivedIds, ['cid-denied']);
    assert.deepEqual(archivedCalls, [{ cid: 'cid-denied', patch: { archived: true, conversationGroupId: '' } }]);
    assert.equal(Object.hasOwn(taxMod.loadTaxonomyStore(tmpDir).sessions, 'cid-denied'), false);
    assert.equal(toasts.length, 0, '删除结果 Toast 由前端单点组合展示，服务端不应重复发送');

    // 即使 conversation_summaries.db 仍残留 stepCount=0 的 cid-denied 行，新建会话也绝不能复活它
    await sidecarMod.dispatchLayer2BridgeMessage(
      { docGen: 'doc-sec', type: 'create_conversation', requestId: 'req-new-1', projectKey: 'proj-a', folderId: null },
      ctx
    );
    const createReply = replies.find((r) => r.requestId === 'req-new-1');
    assert.equal(createReply?.ok, true);
    assert.equal(createReply?.conversationId, 'cid-fresh-new', '已归档空壳不得被 findReusableEmptyConversation 复活复用');
    assert.equal(createdCalls.length, 1);

    // 3. syncMcpToolLoadingConfig 写回与 enforceOwnerOnlyMode 必须强制 0600 权限（POSIX）
    const fakePlugin = join(tmpDir, 'fake-plugin');
    mkdirSync(fakePlugin, { recursive: true });
    const cfgPath = join(fakePlugin, 'mcp_config.json');
    writeFileSync(cfgPath, JSON.stringify({ mcpServers: { fast: { command: 'node', args: [] } } }), 'utf8');
    assert.equal(fastSyncMod.syncMcpToolLoadingConfig(fakePlugin, 'lazy'), true);
    if (process.platform !== 'win32') {
      assert.equal(statSync(cfgPath).mode & 0o777, 0o600, 'mcp_config.json 必须以 0600 权限写入');
    }
    const copyCfg = join(tmpDir, 'copied-mcp.json');
    writeFileSync(copyCfg, '{}', { mode: 0o644 });
    enforceOwnerOnlyMode(copyCfg);
    if (process.platform !== 'win32') {
      assert.equal(statSync(copyCfg).mode & 0o777, 0o600, 'enforceOwnerOnlyMode 必须收紧权限为 0600');
    }

    // 4. agy-fast-bridge 真实 CLI 门控：覆写 slices/checks/大小写与 help 豁免
    const disabledSettings = {
      modules: { fastTools: true },
      fastSuite: {
        enabled: true,
        tools: { batchSearch: true, applyEdits: false, quickOutline: true, readSlices: false, runChecks: false }
      }
    };
    assert.equal(bridgeMod.resolveFastCliToolGate(disabledSettings, 'checks').allowed, false);
    assert.equal(bridgeMod.resolveFastCliToolGate(disabledSettings, 'CHECK').allowed, false);
    assert.equal(bridgeMod.resolveFastCliToolGate(disabledSettings, 'run_checks').allowed, false);
    assert.equal(bridgeMod.resolveFastCliToolGate(disabledSettings, 'slices').allowed, false);
    assert.equal(bridgeMod.resolveFastCliToolGate(disabledSettings, 'APPLY_EDITS').allowed, false);
    assert.equal(bridgeMod.resolveFastCliToolGate(disabledSettings, 'batch_search').allowed, true);
    assert.equal(bridgeMod.resolveFastCliToolGate(disabledSettings, 'help').allowed, true);
    assert.equal(bridgeMod.resolveFastCliToolGate(disabledSettings, '--help').allowed, true);

    // 5. runtime-filter 真实文件系统测试：放行带点祖先目录的根路径，拦截隐藏文件/__pycache__/*.tmp/符号链接/发版 AGENTS.local.md
    const dotParentRoot = join(tmpDir, '.gemini', 'rules');
    mkdirSync(join(dotParentRoot, '__pycache__'), { recursive: true });
    const normalFile = join(dotParentRoot, 'AGENTS.md');
    const localRule = join(dotParentRoot, 'AGENTS.local.md');
    const dsStore = join(dotParentRoot, '.DS_Store');
    const tmpResidual = join(dotParentRoot, 'AGENTS.md.123.tmp');
    const symFile = join(dotParentRoot, 'escape-link.md');
    writeFileSync(normalFile, '# ok');
    writeFileSync(localRule, '# private');
    writeFileSync(dsStore, 'junk');
    writeFileSync(tmpResidual, 'tmp');
    if (process.platform !== 'win32') symlinkSync(normalFile, symFile);

    assert.equal(shouldIncludeRuntimeEntry(dotParentRoot, dotParentRoot), true);
    assert.equal(shouldIncludeRuntimeEntry(dotParentRoot, normalFile), true);
    assert.equal(shouldIncludeRuntimeEntry(dotParentRoot, dsStore), false);
    assert.equal(shouldIncludeRuntimeEntry(dotParentRoot, join(dotParentRoot, '__pycache__')), false);
    assert.equal(shouldIncludeRuntimeEntry(dotParentRoot, tmpResidual), false);
    assert.equal(shouldIncludeRuntimeEntry(dotParentRoot, localRule, { excludeLocalRules: true }), false);
    assert.equal(shouldIncludeRuntimeEntry(dotParentRoot, localRule, { excludeLocalRules: false }), true);
    if (process.platform !== 'win32') {
      assert.equal(shouldIncludeRuntimeEntry(dotParentRoot, symFile), false);
    }

    // 6. fast-benchmark-view 真实渲染 v0.3.5 新增诊断指标
    const emptyMiss = {
      activeSlowGap: 0, idleOrWaitGap: 0, planModeSwitch: 0, modelSwitch: 0, errorRetry: 0,
      asyncWakeupFast: 0, fastReplicaOrPrefixMiss: 0, compactionResets: 0, sustainedCollapseRuns: 0, sustainedCollapseTurns: 0
    };
    const metricBase = {
      sessions: 2, sessionsWithAgyFast: 2, llmTurns: 10, toolTurns: 6, totalToolCalls: 8,
      singleToolTurnRatio: 0.2, consecutiveSingleChainsExtraTurns: 0,
      activeTimeSec: 30, llmTimeSec: 20, streamWaitSec: 5, toolExecTimeSec: 5,
      totalOutputTokens: 1200, effectiveTps: 45,
      editFileCalls: 0, redundantSameTurnEditFileCalls: 0,
      runCommandCalls: 2, readonlySearchRunCommandCalls: 0,
      agyFastToolCalls: { batch_search: 2, apply_edits: 1, read_slices: 0, quick_outline: 1, run_checks: 4 },
      agyEagerCalls: 4, agyLazyCalls: 0, agyCliCalls: 0,
      mcpSpillCalls: 0, agyTruncatedCalls: 0, agyMaxResultsCappedCalls: 0,
      agyErrorCalls: 0, agyVerifyFailedCalls: 0, agyUnpairedResultCalls: 0,
      agyCorruptedArgCalls: 0, agyCorruptedArgWastedSec: 0, agyCorruptedArgWastedOutTokens: 0,
      swarmWorkerSessions: 0, swarmWorkerSessionsWithAgyFast: 0,
      multiMcpTurns: 0, multiSameMcpTurns: 0, multiDiffMcpTurns: 0, multiRunCommandTurns: 0,
      mediaLoadedCount: 0, multimodalHighCtxTurns: 0, avgContextTokens: 20000, over150kContextRatio: 0,
      avgCacheHitRate: 0.9, over60sGapRatio: 0, cacheMissAttribution: emptyMiss,
      runChecksFullModeCalls: 4, runChecksFullModeBuildTestCalls: 3, estimatedThinkingMeanTokens: 640,
      emptySummaryWithHiddenThinkingRatio: 0.25
    };
    const benchHtml = benchViewMod.renderFastActionPanelContent(
      {
        action: 'benchmark',
        status: 'ok',
        running: false,
        text: 'ok',
        recent: 10,
        generatedAtMs: Date.now(),
        benchmark: { overall: metricBase, withAgyFast: metricBase, withoutAgyFast: { ...metricBase, sessions: 0 } }
      },
      (s) => String(s),
      () => '12:00',
      'zh-CN'
    );
    assert.match(benchHtml, /full 输出模式 3\/4 次/);
    assert.match(benchHtml, /估算思考均值 640 tok/);
  } finally {
    if (prevNoAutostart === undefined) delete process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART;
    else process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = prevNoAutostart;
    if (prevBridgeNoAutostart === undefined) delete process.env.AGY_PRISM_BRIDGE_NO_AUTOSTART;
    else process.env.AGY_PRISM_BRIDGE_NO_AUTOSTART = prevBridgeNoAutostart;
    rmSync(tmpDir, { recursive: true, force: true });
    c1(); c2(); c3(); c4(); c5(); c6();
  }
});
