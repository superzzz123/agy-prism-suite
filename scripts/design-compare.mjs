import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { OVERVIEW_DEFAULT } from '../design/fixtures/overview.ts';
import { SETTINGS_HOME_DEFAULT } from '../design/fixtures/settings-home.ts';
import { COMPLIANCE_CHECKS, HOOK_AUDITS } from '../design/fixtures/settings-sections.ts';

const CLOCK_ISO = '2026-11-27T18:02:00Z';
const NOW_MS = Date.parse(CLOCK_ISO);

const FIXTURES = {
  overview: { tab: 'overview', section: null, layer2: true },
  'settings-home': { tab: 'settings', section: 'home', layer2: true },
  'settings-home-layer2-off': { tab: 'settings', section: 'home', layer2: false },
  'settings-appearance': { tab: 'settings', section: 'appearance', layer2: true },
  'settings-desktop': { tab: 'settings', section: 'desktop', layer2: true },
  'settings-autotitle': { tab: 'settings', section: 'autotitle', layer2: true },
  'settings-fast': { tab: 'settings', section: 'fast', layer2: true },
  'settings-core': { tab: 'settings', section: 'core', layer2: true },
  'settings-diagnostics': { tab: 'diagnostics', section: 'diagnostics', layer2: true },
};

function buildHeatmapDays() {
  const days = [];
  const totalDays = OVERVIEW_DEFAULT.heatmapWeeks.length * 7;
  const startMs = NOW_MS - (totalDays - 1) * 86_400_000;
  for (let w = 0; w < OVERVIEW_DEFAULT.heatmapWeeks.length; w++) {
    for (let d = 0; d < 7; d++) {
      const level = OVERVIEW_DEFAULT.heatmapWeeks[w][d];
      const dt = new Date(startMs + (w * 7 + d) * 86_400_000);
      const date = dt.toISOString().slice(0, 10);
      const tokens = level * 42_000_000;
      days.push({
        date,
        tokens,
        requests: level * 45,
        costUsd: Number((level * 12.5).toFixed(2)),
        level,
      });
    }
  }
  return days;
}

function buildTrendBuckets() {
  return OVERVIEW_DEFAULT.trendBuckets.map((bucket, idx) => {
    const segSum = bucket.segments.reduce((acc, value) => acc + value, 0);
    const tokens = segSum * 4_000_000;
    const byModel = {};
    OVERVIEW_DEFAULT.models.forEach((model, modelIdx) => {
      const share = bucket.segments[modelIdx] ?? 0;
      if (!share) return;
      const sliceTokens = share * 4_000_000;
      byModel[model.label] = {
        tokens: sliceTokens,
        inputTokens: Math.round(sliceTokens * 0.14),
        cacheReadTokens: Math.round(sliceTokens * 0.85),
        outputTokens: Math.round(sliceTokens * 0.01),
        requests: Math.max(1, Math.round(share * 8)),
        costUsd: Number((share * 1.4).toFixed(2)),
        streamTok: Math.round(sliceTokens * 0.01),
        streamMs: Math.max(1000, Math.round((sliceTokens * 0.01) / Math.max(1, model.tps) * 1000)),
      };
    });
    return {
      key: `2026-${bucket.dateLabel.replace('/', '-')}`,
      label: bucket.dateLabel,
      tokens,
      inputTokens: Math.round(tokens * 0.14),
      cacheReadTokens: Math.round(tokens * 0.85),
      outputTokens: Math.round(tokens * 0.01),
      thinkingTokens: 0,
      requests: segSum * 8,
      costUsd: Number((segSum * 1.4).toFixed(2)),
      topModel: OVERVIEW_DEFAULT.models[0].label,
      avgTps: idx % 2 === 0 ? 141 : 135,
      timedCount: segSum > 0 ? segSum * 4 : 0,
      byModel,
    };
  });
}

function buildRichUsage() {
  const heatmap = buildHeatmapDays();
  return {
    range: '30d',
    generatedAtMs: NOW_MS,
    scannedSessions: 118,
    activeSessionsInRange: 118,
    desktopRequests: 7200,
    desktopTokens: 1_690_000_000,
    cliRequests: 312,
    cliTokens: 70_000_000,
    totalRequests: 7512,
    failedRequests: OVERVIEW_DEFAULT.kpis.failedCount,
    unpricedRequests: 0,
    totalTokens: 1_760_000_000,
    totalInputTokens: 242_000_000,
    totalCacheReadTokens: 1_510_000_000,
    totalOutputTokens: 10_900_000,
    totalThinkingTokens: 0,
    overallCacheHitRate: 86.16,
    cacheDropCount: 3,
    estimatedTotalCostUsd: 603.23,
    estimatedCacheSavedUsd: 1684.15,
    avgStreamingTps: 141,
    peakStreamingTps: 2463,
    timedSpeedCount: 6800,
    avgTtftMs: 13_000,
    ttftCount: 6800,
    medianTtftMs: 8200,
    p90TtftMs: 18_500,
    activeDaysCount: 24,
    currentStreakDays: 12,
    dailyAvgTokens: 73_300_000,
    peakDayDate: '2026-11-25',
    peakDayTokens: 396_000_000,
    peakHour: 15,
    hourlyDistribution: Array.from({ length: 24 }, (_, hour) => (hour >= 9 && hour <= 23 ? (hour % 5 + 1) * 18_000_000 : 2_000_000)),
    trendGranularity: 'day',
    trendBuckets: buildTrendBuckets(),
    heatmapMode: '53w',
    heatmap,
    heatmap53w: heatmap,
    trimmedWeeksHeatmap: heatmap,
    models: OVERVIEW_DEFAULT.models.map((row) => ({
      modelName: row.label,
      requests: row.requests,
      inputTokens: Math.round(row.sharePercent * 2_420_000),
      cacheReadTokens: Math.round(row.sharePercent * 15_100_000),
      outputTokens: Math.round(row.sharePercent * 109_000),
      thinkingTokens: 0,
      totalTokens: Math.round(row.sharePercent * 17_600_000),
      cacheHitRate: row.cacheHitRate,
      estimatedCostUsd: row.costUsd,
      avgTps: row.tps,
      peakTps: Math.round(row.tps * 2.4),
      avgTtftMs: Math.round(parseFloat(row.ttftLabel) * 1000),
      sharePercent: row.sharePercent,
      provider: row.label.startsWith('Claude') ? 'Anthropic' : 'Google',
      timedSpeedCount: row.requests,
      ttftCount: row.requests,
      failedRequests: 0,
    })),
    recentSessions: [],
    recentRequests: OVERVIEW_DEFAULT.recentRequests.map((req, idx) => ({
      timestampMs: NOW_MS - (idx + 1) * 240_000,
      conversationId: `conv-${idx + 1}`,
      conversationTitle: `Prism Session ${idx + 1}`,
      source: 'desktop',
      modelName: req.model,
      inputTokens: 120_000 - idx * 14_000,
      cacheReadTokens: 105_000 - idx * 12_000,
      totalInputTokens: 225_000 - idx * 26_000,
      outputTokens: 2400 - idx * 350,
      thinkingTokens: 0,
      cacheHitRate: parseFloat(req.cacheHit),
      costUsd: parseFloat(req.cost.replace('$', '')),
      ttftMs: Math.round(parseFloat(req.ttft) * 1000),
      streamingMs: Math.round(parseFloat(req.duration) * 1000),
      durationMs: Math.round(parseFloat(req.duration) * 1000),
      tps: parseFloat(req.speed),
      status: req.ok ? 'ok' : 'error',
    })),
  };
}

function buildOverviewPayload(name) {
  const spec = FIXTURES[name];
  const layer2Enabled = spec.layer2;
  const reset5hMs = NOW_MS + (3 * 3600 + 13 * 60) * 1000;
  const resetWeeklyMs = NOW_MS + (5 * 86400 + 21 * 3600) * 1000;
  const gemini5h = {
    bucketId: 'gemini-5h',
    displayName: '5 小时窗口',
    description: 'Gemini 5h window',
    window: '5h',
    remainingFraction: 0.9,
    remainingPercent: 90,
    resetTime: new Date(reset5hMs).toISOString(),
    resetAtMs: reset5hMs,
    pacePercentPerHour: 6.55,
    etaExhaustedMs: null,
    state: 'ok',
  };
  const geminiWeekly = {
    bucketId: 'gemini-weekly',
    displayName: '7 天周窗口',
    description: 'Gemini weekly window',
    window: 'weekly',
    remainingFraction: 0.8,
    remainingPercent: 80,
    resetTime: new Date(resetWeeklyMs).toISOString(),
    resetAtMs: resetWeeklyMs,
    pacePercentPerHour: 1.31,
    etaExhaustedMs: null,
    state: 'ok',
  };
  const claude5h = {
    bucketId: 'claude-5h',
    displayName: '5 小时窗口',
    description: 'Claude & GPT 5h window',
    window: '5h',
    remainingFraction: 1,
    remainingPercent: 100,
    resetTime: null,
    resetAtMs: null,
    pacePercentPerHour: null,
    etaExhaustedMs: null,
    state: 'ok',
  };
  const claudeWeekly = {
    ...claude5h,
    bucketId: 'claude-weekly',
    displayName: '7 天周窗口',
    window: 'weekly',
  };

  return {
    mode: 'dashboard',
    activeTab: spec.tab,
    pluginVersion: SETTINGS_HOME_DEFAULT.version.replace(/^v/, ''),
    dataDir: '/Users/wanghao/.gemini/antigravity/agy-prism-suite',
    settings: {
      version: 1,
      appearance: {
        theme: 'host',
        motionLevel: layer2Enabled ? 'full' : 'off',
        accentPreset: 'prism',
        vialAnimation: layer2Enabled,
        compactDensity: false,
      },
      modules: {
        quotaMonitor: true,
        usageDashboard: true,
        autoTitle: true,
        fastTools: true,
        sessionSearch: true,
        compactRehydrate: true,
      },
      autoTitle: {
        enabled: true,
        model: 'gemini-3.8-flash',
        effort: 'low',
        respectManualRename: true,
        avoidSiblingDuplicate: true,
        ruleMode: 'preset',
        rulePreset: 'concise',
        customPrompt: '',
      },
      fastSuite: {
        enabled: true,
        sessionSnapshot: true,
        toolLoading: 'eager',
        editsFormat: 'auto',
        upstreamRepo: 'https://github.com/INK-Q/agy-fast.git',
        upstreamChannel: 'release',
        tools: {
          batchSearch: true,
          applyEdits: true,
          quickOutline: true,
          readSlices: true,
          runChecks: true,
        },
      },
      localization: {
        enabled: true,
        locale: 'zh-CN',
        translateHostUi: true,
        translatePluginUi: true,
      },
      defaultModel: {
        enabled: false,
        modelLabel: '',
        effort: 'High',
        elementSymbol: '',
      },
      quota: {
        foregroundIntervalSec: 60,
        backgroundIntervalSec: 180,
        lowThresholdPercent: 20,
      },
      telemetry: {
        cacheTtlEnabled: true,
        cacheTtlOverridesSec: {},
        contextXrayEnabled: true,
        subagentAggregation: true,
        modelConsistencyCheck: true,
      },
      notifications: {
        radarEnabled: true,
        stalledThresholdSec: 90,
        soundEnabled: false,
        osNotifyEnabled: false,
        webhookEnabled: false,
        webhookProvider: 'generic',
        webhookUrl: '',
        events: { done: true, error: true, waiting: true, stalled: true, lowQuota: false },
      },
      guardrails: {
        loopWarningEnabled: true,
        sensitiveFileGate: false,
        dangerousCommandGate: false,
        largeReadHint: false,
        preventWholeFileRewrite: false,
        wholeFileRewriteLineLimit: 300,
        ignoreFileReadGate: false,
        retryStormWarningEnabled: true,
        retryStormThreshold: 3,
        readonlyCommandAllowlistEnabled: false,
        readonlyCommandPresets: ['git_read', 'fs_read'],
        readonlyCommandCustomPrefixes: [],
        compactAnchorRulesEnabled: false,
        compactAnchorRules: [],
        contextBudgetWarnEnabled: true,
        contextBudgetSoftK: 150,
        contextBudgetHardK: 250,
      },
      performance: {
        domTurboEnabled: true,
        antiScrollJumpEnabled: true,
        lowSpecNoBlurMode: false,
        outputCompressionEnabled: true,
      },
      workspaceUx: {
        quickLookEnabled: true,
        pathHoverPreviewEnabled: true,
        quickLookSingleClickOpen: false,
        quickSwitcherEnabled: true,
        quickSwitcherShortcut: 'mod+shift+k',
        sidebarBadgesEnabled: true,
        edgeDockEnabled: false,
        taxonomyEnabled: true,
        sidebarTreeEnabled: true,
        dragDropEnabled: true,
        draftVaultEnabled: true,
        promptQueueEnabled: true,
        promptQueueAutoSend: false,
        quoteTrayEnabled: true,
        snippetsEnabled: true,
      },
      walUndo: { enabled: false, maxFileSizeMb: 5, maxTotalSizeMb: 100 },
      cliHud: { style: 'prism', showQuota: true, showCacheTtl: true, showContext: true, showTps: false },
      updates: { channel: 'release', repoUrl: 'https://github.com/superzzz123/agy-prism-suite' },
      layer2Cdp: {
        enabled: layer2Enabled,
        autoRelaunchCdp: true,
        theme: true,
        composerAurora: true,
        auroraPlacement: 'composer',
        auroraBreathing: true,
        auroraColorPreset: 'follow',
        auroraCustomColors: ['#2dd4bf', '#38bdf8', '#818cf8'],
        pointerFx: true,
        nativeEffortBar: true,
        modelHoldHint: true,
        linkInterceptor: true,
        vial: true,
        mascot: layer2Enabled,
        mascotQuickChat: true,
        mascotPrewarm: true,
        mascotSpecies: 'prism-sprite',
        mascotDuo: false,
        mascotRoster: ['prism-sprite'],
        mascotModel: 'auto',
        mascotEffort: 'low',
        taskProgress: true,
        unreadBadge: true,
        codeFold: false,
        compactLayout: false,
        thoughtSummary: true,
        effortSlider: true,
        contextMenuBtw: true,
      },
    },
    quota: {
      fetchedAtMs: NOW_MS,
      source: 'daemon_file',
      lsVersion: '2.36.0',
      endpointHost: '127.0.0.1',
      state: 'ok',
      account: {
        name: 'Wang Hao',
        emailMasked: OVERVIEW_DEFAULT.emailMasked,
        tier: 'Google AI Ultra',
        planName: OVERVIEW_DEFAULT.planTier,
      },
      groups: [
        {
          groupId: 'gemini',
          displayName: 'Gemini Models',
          description: 'Gemini quota pool',
          buckets: [gemini5h, geminiWeekly],
          primaryBucket: gemini5h,
          state: 'ok',
        },
        {
          groupId: 'claude-gpt',
          displayName: 'Claude & GPT Models',
          description: 'Claude & GPT quota pool',
          buckets: [claude5h, claudeWeekly],
          primaryBucket: claude5h,
          state: 'ok',
        },
      ],
      models: [],
      nextResetAtMs: reset5hMs,
    },
    activeSession: null,
    richUsage: buildRichUsage(),
    detailedUsage: null,
    hookAudits: HOOK_AUDITS.map((item, idx) => ({
      tsMs: NOW_MS - idx * 300_000,
      hook: item.hook,
      conversationId: `conv-${idx + 1}`,
      status: item.status,
      summary: item.summary,
    })),
    layer2Status: {
      enabled: layer2Enabled,
      state: layer2Enabled ? 'connected' : 'disabled',
      message: layer2Enabled ? '已连接 · 1 个窗口' : '未开启 · 启用客户端换肤、弹框与宠物',
      launchCommand: 'antigravity --remote-debugging-port=9222',
      updatedAtMs: NOW_MS,
    },
    agyFastUpstream: {
      installed: true,
      repoUrl: 'https://github.com/INK-Q/agy-fast.git',
      channel: 'release',
      version: '0.3.2',
      commit: 'a1b2c3d',
      syncedAtMs: NOW_MS,
      filesReady: true,
      missingFiles: [],
    },
    pluginUpdateState: {
      currentVersion: '0.4.0',
      currentCommit: '697d781',
      repoUrl: 'https://github.com/superzzz123/agy-prism-suite',
      releasesUrl: 'https://github.com/superzzz123/agy-prism-suite/releases',
      issuesUrl: 'https://github.com/superzzz123/agy-prism-suite/issues',
      channel: 'release',
      installMode: 'git',
      pluginRoot: '/Users/wanghao/home/repos/agy-prism-suite',
      sourceRoot: '/Users/wanghao/home/repos/agy-prism-suite',
      gitDirty: false,
      gitBranch: 'main',
      canOneClickUpdate: true,
      localChangelogPreview: [],
    },
    localizationInfo: {
      localesDir: '/Users/wanghao/.gemini/antigravity/agy-prism-suite/locales',
      available: [
        { code: 'zh-CN', name: '简体中文', nativeName: '简体中文', source: 'builtin', exactCount: 320, patternCount: 18 },
        { code: 'zh-TW', name: '繁體中文', nativeName: '繁體中文', source: 'builtin', exactCount: 320, patternCount: 18 },
        { code: 'en', name: 'English', nativeName: 'English', source: 'builtin', exactCount: 320, patternCount: 18 },
      ],
      reservedFuture: [
        { code: 'ja', label: '日本語' },
        { code: 'ko', label: '한국어' },
        { code: 'de', label: 'Deutsch' },
        { code: 'fr', label: 'Français' },
        { code: 'es', label: 'Español' },
      ],
    },
    conflictDoctor: {
      scannedAtMs: NOW_MS,
      installedPluginsCount: 3,
      conflicts: [],
      skillFootprint: { totalSkills: 4, totalChars: 12_400, heavySkills: [] },
      cliHudState: { installed: true, active: true, command: 'prism-hud', message: 'HUD ready' },
      preToolGuardHookEnabled: true,
    },
    complianceChecks: COMPLIANCE_CHECKS.map((item) => ({ ...item })),
  };
}

function hostShimScript(payload, theme) {
  const safePayload = JSON.stringify(payload).replace(/<\/script>/gi, '<\\/script>');
  const safeTheme = JSON.stringify(theme);
  return `<script>
(() => {
  const payload = ${safePayload};
  const theme = ${safeTheme};
  const appMethods = new Set(['ui/initialize', 'ui/notifications/initialized', 'ui/notifications/size-changed', 'tools/call', 'ui/open-link', 'ui/request-display-mode']);
  window.addEventListener('message', (event) => {
    const msg = event.data;
    if (!msg || msg.jsonrpc !== '2.0' || !appMethods.has(msg.method)) return;
    event.stopImmediatePropagation();
    if (msg.method === 'ui/initialize') {
      window.postMessage({
        jsonrpc: '2.0',
        id: msg.id,
        result: {
          protocolVersion: '2026-01-26',
          hostCapabilities: { serverTools: {} },
          hostInfo: { name: 'adg-compare-host', version: '1.0.0' },
          hostContext: { theme, locale: 'zh-CN', timeZone: 'Asia/Shanghai', displayMode: 'fullscreen' },
        },
      }, '*');
      return;
    }
    if (msg.method === 'ui/notifications/initialized') {
      window.postMessage({
        jsonrpc: '2.0',
        method: 'ui/notifications/tool-result',
        params: { content: [], structuredContent: payload },
      }, '*');
      return;
    }
    if (msg.method === 'tools/call') {
      const toolName = msg.params?.name;
      let structuredContent = payload;
      if (toolName === 'app_get_usage_analytics') structuredContent = { richUsage: payload.richUsage, detailedUsage: payload.detailedUsage };
      else if (toolName === 'app_get_burn_audit') structuredContent = { ok: false };
      else if (toolName === 'app_conflict_doctor') structuredContent = { ok: true, report: payload.conflictDoctor };
      window.postMessage({
        jsonrpc: '2.0',
        id: msg.id,
        result: { content: [], structuredContent },
      }, '*');
    }
  });
})();
</script>`;
}

export async function start({ port, root }) {
  const htmlPath = resolve(root, 'dist/app.html');
  const baseHtml = readFileSync(htmlPath, 'utf8');
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    const name = url.searchParams.get('fixture') ?? 'overview';
    if (!Object.hasOwn(FIXTURES, name)) {
      response.statusCode = 404;
      response.end(`Unknown APS compare fixture: ${name}`);
      return;
    }
    const theme = url.searchParams.get('theme') === 'light' ? 'light' : 'dark';
    const payload = buildOverviewPayload(name);
    const html = baseHtml.replace('<script type="module">', `${hostShimScript(payload, theme)}\n  <script type="module">`);
    response.statusCode = 200;
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end(html);
  });
  await new Promise((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(port, '127.0.0.1', resolveListen);
  });
  return () => new Promise((resolveClose) => server.close(() => resolveClose()));
}

export function fixture(name) {
  if (!Object.hasOwn(FIXTURES, name)) throw new Error(`Unknown APS design fixture: ${name}`);
  const theme = process.env.APS_COMPARE_THEME ?? 'dark';
  return {
    url: `/?fixture=${encodeURIComponent(name)}&theme=${encodeURIComponent(theme)}`,
    theme,
    locale: 'zh-CN',
    timezone: 'Asia/Shanghai',
    clock: CLOCK_ISO,
  };
}

export async function ready(page, name) {
  const spec = FIXTURES[name];
  page.setDefaultTimeout(12_000);
  await page.locator('#tab-content').waitFor({ state: 'visible' });
  if (spec.section && spec.section !== 'home' && spec.section !== 'diagnostics') {
    await page.locator(`.ps-nav-item[data-settings-sec="${spec.section}"]`).first().click();
  }
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    return document.fonts.ready;
  });
}
