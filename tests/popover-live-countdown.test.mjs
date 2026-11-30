import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
let importId = 0;

async function importTs(relPath) {
  const result = await build({
    entryPoints: [join(ROOT, relPath)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22'
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}#${++importId}`);
}

const pop = await importTs('src/cdp-layer/popover-views.ts');

function createMockNode(initial) {
  let removed = false;
  return {
    dataset: { ...(initial.dataset || {}) },
    className: initial.className || '',
    textContent: initial.textContent || '',
    title: initial.title || '',
    get removed() {
      return removed;
    },
    getAttribute(name) {
      if (!name.startsWith('data-')) return null;
      const key = name.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      return this.dataset[key] ?? null;
    },
    remove() {
      removed = true;
    }
  };
}

test('热窗与保鲜倒计时基于 lastRequestAtMs 同步跳秒且精确对齐下一秒边界', () => {
  const lastReq = 1_700_000_000_300;
  const ttlBase = {
    modelName: 'gemini-4-neon',
    modelFamily: 'neon',
    ttlSec: 180,
    ttlSource: 'default',
    lastRequestAtMs: lastReq,
    elapsedSec: 10,
    // 故意传入过期的服务端快照值，验证客户端按实时时间戳覆盖
    remainingSec: 170,
    state: 'warm',
    shortGapDrops: 0
  };

  // 已过 48.2s：热窗应为 251s (4:11)，保鲜应为 131s（同拍差值恒为 120s），且距下一次跳秒为 800ms + 20ms 缓冲
  const t1 = lastReq + 48_200;
  const win1 = pop.computeCacheWindowCountdown(lastReq, t1);
  const ttl1 = pop.computeCacheTtlCountdown(ttlBase, t1);
  assert.equal(win1.remainingSec, 251);
  assert.equal(win1.text, '热窗 4:11');
  assert.equal(win1.nextTickDelayMs, 820);
  assert.equal(ttl1.remainingSec, 131);
  assert.equal(ttl1.state, 'warm');
  assert.equal(ttl1.cls, 'is-ok');
  assert.equal(ttl1.text, '保鲜 131s');
  assert.equal(ttl1.nextTickDelayMs, 820);

  // 恰好经过 820ms 后，两者同时跌落 1 秒且下次间隔稳定在 ~1000ms
  const t2 = t1 + win1.nextTickDelayMs;
  const win2 = pop.computeCacheWindowCountdown(lastReq, t2);
  const ttl2 = pop.computeCacheTtlCountdown(ttlBase, t2);
  assert.equal(win2.remainingSec, 250);
  assert.equal(win2.text, '热窗 4:10');
  assert.equal(win2.nextTickDelayMs, 1000);
  assert.equal(ttl2.remainingSec, 130);
  assert.equal(ttl2.text, '保鲜 130s');
  assert.equal(ttl2.nextTickDelayMs, 1000);

  // 进入快过期阈值（180s 的 25% 上限 35s）时自动切换 is-warn 与“快过期”文案
  const tExpiring = lastReq + 145_200;
  const ttlWarn = pop.computeCacheTtlCountdown(ttlBase, tExpiring);
  assert.equal(ttlWarn.remainingSec, 34);
  assert.equal(ttlWarn.state, 'expiring');
  assert.equal(ttlWarn.cls, 'is-warn');
  assert.equal(ttlWarn.text, '快过期 34s');

  // 时钟轻微回拨（nowMs < lastReq）不越界也不卡死
  const winBack = pop.computeCacheWindowCountdown(lastReq, lastReq - 250);
  assert.equal(winBack.remainingSec, 300);
  assert.equal(winBack.nextTickDelayMs, 270);
});

test('renderPopoverBodyHtml 实时计算热窗与保鲜药丸并写入原地刷新所需 data 属性', () => {
  const lastReq = 1_700_000_000_000;
  const nowMs = lastReq + 50_200; // 剩余热窗 249s (4:09)，保鲜 129s
  const html = pop.renderPopoverBodyHtml({
    kind: 'context',
    isDark: false,
    nowMs,
    session: {
      conversationId: 'conv-live-ttl',
      title: '测试会话',
      source: 'desktop',
      lastModifiedMs: lastReq,
      stepCount: 2,
      compactionCount: 0,
      modelName: 'gemini-4-neon',
      plannerModelName: 'gemini-4-neon',
      executionModelName: 'gemini-4-neon',
      contextUsedTokens: 40_000,
      contextMaxTokens: 1_000_000,
      contextUsagePercent: 4,
      categories: [],
      recentTurns: [],
      totalInputTokens: 20_000,
      totalCacheReadTokens: 20_000,
      totalOutputTokens: 1_000,
      totalThinkingTokens: 0,
      cacheHitRate: 50,
      avgTtftMs: 500,
      streamingTps: 60,
      peakTps: 80,
      generationCount: 1,
      subagentCount: 0,
      estimatedCostUsd: 0.01,
      lastRequestAtMs: lastReq
    },
    contextXray: {
      conversationId: 'conv-live-ttl',
      pollutionTier: 'fresh',
      pollutionReason: '记忆完整',
      compactionCount: 0,
      compactedPrompts: 0,
      retainedPrompts: 1,
      totalPrompts: 1,
      topFiles: [],
      topSkills: [],
      topSteps: [],
      cacheTtl: {
        modelName: 'gemini-4-neon',
        modelFamily: 'neon',
        ttlSec: 180,
        ttlSource: 'default',
        lastRequestAtMs: lastReq,
        elapsedSec: 5,
        // 旧快照 175s 不应再直接覆盖页面
        remainingSec: 175,
        state: 'warm',
        shortGapDrops: 0
      }
    },
    quotaGroups: [],
    quotaState: 'ok',
    modelLabel: 'Gemini 4 Neon',
    vizStyle: 'ring',
    subTrack: 'comp',
    trendMode: 'total',
    speedChart: 'line',
    heatmapMetric: 'tokens',
    usageFilter: 'all',
    usageView: 'requests',
    compactNotice: ''
  });

  assert.match(html, /data-cache-win-at="1700000000000"[^>]*>热窗 4:09<\/span>/);
  assert.match(
    html,
    /class="cv-pill is-ok" data-cache-ttl-at="1700000000000" data-cache-ttl-sec="180" data-cache-ttl-family="neon"[^>]*>保鲜 129s<\/span>/
  );
  assert.doesNotMatch(html, /保鲜 175s/);
});

test('updatePopoverLiveCounters 原地秒级更新热窗、保鲜状态切换与归零移除，并在全部结束时停止调度', () => {
  const lastReq = 1_700_000_000_000;
  const winNode = createMockNode({
    className: 'cv-pill is-ok',
    dataset: { cacheWinAt: String(lastReq) },
    textContent: '热窗 5:00'
  });
  const ttlNode = createMockNode({
    className: 'cv-pill is-ok',
    dataset: { cacheTtlAt: String(lastReq), cacheTtlSec: '180', cacheTtlFamily: 'neon' },
    textContent: '保鲜 180s'
  });
  const taskNode = createMockNode({
    dataset: { taskElapsedStart: String(lastReq) },
    textContent: '0:00'
  });

  const root = {
    querySelector(selector) {
      if (selector === '[data-cache-win-at]') return winNode.removed ? null : winNode;
      if (selector === '[data-cache-ttl-at]') return ttlNode.removed ? null : ttlNode;
      if (selector === '[data-task-elapsed-start]') return taskNode;
      return null;
    }
  };

  // 1) 正常每秒递减与运行计时递增
  const d1 = pop.updatePopoverLiveCounters(root, lastReq + 10_250);
  assert.equal(winNode.textContent, '热窗 4:49');
  assert.equal(ttlNode.textContent, '保鲜 169s');
  assert.equal(ttlNode.className, 'cv-pill is-ok');
  assert.equal(taskNode.textContent, '0:10');
  assert.equal(d1, 770);

  // 2) 保鲜进入 35s 内自动切换为黄色“快过期”
  const d2 = pop.updatePopoverLiveCounters(root, lastReq + 145_500);
  assert.equal(winNode.textContent, '热窗 2:34');
  assert.equal(ttlNode.textContent, '快过期 34s');
  assert.equal(ttlNode.className, 'cv-pill is-warn');
  assert.match(ttlNode.title, /缓存即将过期/);
  assert.equal(d2, 520);

  // 3) 保鲜归零自动移除，热窗仍继续倒计时
  const d3 = pop.updatePopoverLiveCounters(root, lastReq + 180_500);
  assert.equal(ttlNode.removed, true);
  assert.equal(winNode.removed, false);
  assert.equal(winNode.textContent, '热窗 1:59');
  assert.equal(d3, 520);

  // 4) 热窗归零且任务停止后，返回 null 停止后续定时器空转
  taskNode.dataset.taskElapsedStart = '0';
  const d4 = pop.updatePopoverLiveCounters(root, lastReq + 300_500);
  assert.equal(winNode.removed, true);
  assert.equal(d4, null);
});

test('injected-client 接线：弹框渲染启动精准原地倒计时，关闭与隐藏时自动清理并在切回可见时立即补刷', () => {
  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');
  assert.match(clientSrc, /updatePopoverLiveCounters/);
  assert.match(clientSrc, /const schedulePopoverLiveCounters = \(\) =>/);
  assert.match(clientSrc, /clearPopoverCountdownTimer\(\);/);
  assert.match(clientSrc, /if \(openPopoverHost\) schedulePopoverLiveCounters\(\);/);
});
