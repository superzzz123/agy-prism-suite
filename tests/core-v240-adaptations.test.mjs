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
