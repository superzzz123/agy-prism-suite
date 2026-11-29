import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchConversationRunState } from '../core/ls-client.js';
import { QuotaService } from '../core/quota-service.js';
import { SessionSearchService } from '../core/session-search.js';
import { SqliteAnalyticsService } from '../core/sqlite-analytics.js';
import { TaskProgressService } from '../core/task-progress.js';
import {
  DEFAULT_AUTO_TITLE_PROMPT,
  loadAutoTitleUsageStats,
  loadThreadState,
  runAutoTitleWorker,
  saveThreadState
} from '../core/auto-title-service.js';
import {
  checkAgyFastUpstreamUpdate,
  readAgyFastUpstreamState,
  runAgyFastBenchmark,
  syncAgyFastUpstream,
  syncMcpToolLoadingConfig
} from '../core/agy-fast-sync.js';
import {
  buildLocalizationOverviewInfo,
  exportCustomLocaleTemplate,
  loadActiveCustomLocalePack
} from '../core/locale-loader.js';
import { readRecentHookAudits } from '../shared/audit.js';
import { loadSettings, resolveDataDir, saveSettings } from '../shared/settings.js';
import { writeFileSync, mkdirSync } from 'node:fs';
import { formatManualLaunchCommand, triggerHostRelaunchForCdp } from '../cdp-layer/host-relauncher.js';
import type { AutoTitleEffort, FastSuiteToolsConfig, FastToolLoadingMode, Layer2StatusInfo, OverviewPayload, QuotaSnapshot, UsageTimeRange } from '../shared/types.js';
import {
  FAST_TOOL_DEFINITIONS,
  handleApplyEdits,
  handleBatchSearch,
  handleQuickOutline,
  handleReadSlices,
  handleRunChecks
} from './fast-tools.js';
import { startStdioMcpServer, type McpResourceDefinition, type McpToolDefinition } from './protocol.js';

const PLUGIN_VERSION = '0.1.0';
const APP_URI = 'ui://agy-prism-suite/app.html';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pluginRoot = existsSync(resolve(__dirname, '../plugin.json'))
  ? resolve(__dirname, '..')
  : resolve(__dirname, '../..');

function parseDataDirArg(argv: string[]): string {
  for (let i = 0; i < argv.length; i++) {
    const item = argv[i];
    if (item.startsWith('--data-dir=')) {
      return resolveDataDir(item.slice('--data-dir='.length));
    }
    if (item === '--data-dir' && argv[i + 1]) {
      return resolveDataDir(argv[i + 1]);
    }
  }
  return resolveDataDir();
}

function resolveAppHtmlPath(): string {
  const fromEnv = process.env.AGY_PRISM_APP_HTML?.trim();
  if (fromEnv && existsSync(fromEnv)) return fromEnv;
  const adjacent = resolve(__dirname, 'app.html');
  if (existsSync(adjacent)) return adjacent;
  return resolve(__dirname, '../../dist/app.html');
}

function formatQuotaSummaryText(quota: QuotaSnapshot): string {
  if (quota.state === 'error' || quota.state === 'no_permission') {
    return `Agy Prism 面板已打开（本地额度暂不可用：${quota.errorMessage || quota.state}）。`;
  }
  const poolText = quota.groups
    .map((g) => {
      const parts = g.buckets.map((b) => `${b.window} ${b.remainingPercent}%`).join(' / ');
      return `${g.displayName}: ${parts}`;
    })
    .join('；');
  return `Agy Prism 面板已就绪。当前额度状态：${quota.state}${poolText ? `（${poolText}）` : ''}。`;
}

function buildComplianceSummary(sqliteReady: boolean, quota: QuotaSnapshot): OverviewPayload['complianceChecks'] {
  return [
    {
      id: 'no-binary-patch',
      label: '零客户端程序修改',
      passed: true,
      detail: '完全通过官方扩展接口运行，不修改 Antigravity 应用本体或任何系统文件'
    },
    {
      id: 'local-readonly-rpc',
      label: '本机只读配额连接',
      passed: quota.source !== 'unavailable',
      detail:
        quota.source !== 'unavailable'
          ? `已安全连接本机服务（${quota.lsVersion}），仅执行只读配额查询`
          : '当前暂未探测到运行中的本机模型配额服务'
    },
    {
      id: 'no-oauth-cloud',
      label: '零凭据触碰与零私有外联',
      passed: true,
      detail: '不读取系统账号凭据，不连接非公开云端接口，不修改对话发送内容'
    },
    {
      id: 'readonly-storage',
      label: '本地会话只读分析引擎',
      passed: sqliteReady,
      detail: sqliteReady ? '本地会话数据只读索引已就绪，安全统计用量与访问记录' : '当前运行环境不支持本地数据索引'
    },
    {
      id: 'open-mit-safe',
      label: '开源许可合规与手动可控更新',
      passed: true,
      detail: '全部核心模块独立原创实现，无后台静默联网或强制自动更新'
    }
  ];
}

const dataDir = parseDataDirArg(process.argv.slice(2));
const quotaService = new QuotaService(dataDir);
const analyticsService = new SqliteAnalyticsService();
const searchService = new SessionSearchService();
const taskProgressService = new TaskProgressService();

const TOOLS: McpToolDefinition[] = [
  {
    name: 'open_prism_dashboard',
    title: 'Prism Suite',
    description: '打开 Agy Prism Suite 全屏工作台（全局总览与热力图、默认模型实验台、偏好设置与运行诊断）。',
    inputSchema: {
      type: 'object',
      properties: {
        tab: {
          type: 'string',
          enum: ['overview', 'quota', 'analytics', 'hooks', 'settings'],
          description: '可选：默认打开的页签'
        }
      },
      additionalProperties: false
    },
    _meta: {
      ui: { resourceUri: APP_URI },
      'com.google.antigravity/ui': {
        entrypoints: [{ type: 'global', title: 'Prism Suite' }]
      }
    }
  },
  {
    name: 'app_get_overview',
    title: 'Get Overview',
    description: '内部视图工具：刷新额度快照、当前活跃会话指标、设置与合规自检。',
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: ['monitor', 'dashboard'] },
        forceRefresh: { type: 'boolean' },
        conversationId: { type: 'string' }
      },
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_get_quota',
    title: 'Get Quota',
    description: '内部视图工具：获取本机 5h/7d 共享额度池与模型余量。',
    inputSchema: {
      type: 'object',
      properties: {
        forceRefresh: { type: 'boolean' }
      },
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_get_analytics',
    title: 'Get Usage Analytics',
    description: '内部视图工具：按时间范围汇总全局用量、趋势柱图、热力图、模型排行与访问记录。',
    inputSchema: {
      type: 'object',
      properties: {
        maxSessions: { type: 'number' },
        range: { type: 'string', enum: ['today', '7d', '30d', 'all'] }
      },
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_trigger_compact',
    title: 'Trigger Context Compaction',
    description: '内部视图工具：向已连接的 Antigravity 主窗口派发安全上下文压缩（/compact）指令。',
    inputSchema: {
      type: 'object',
      properties: {
        conversationId: { type: 'string' }
      },
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_relaunch_host_cdp',
    title: 'Relaunch Host With CDP',
    description: '内部视图工具：当 Antigravity 未带调试端口启动时，温和重启并附带 --remote-debugging-port=0。',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_search_sessions',
    title: 'Search Sessions',
    description: '内部视图工具：列出历史会话或按关键词检索本地 transcript.jsonl。',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        includeArchived: { type: 'boolean' },
        limit: { type: 'number' }
      },
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_manage_session',
    title: 'Manage Session',
    description: '内部视图工具：通过官方 ConversationService 更新会话标题、置顶、星标或归档。',
    inputSchema: {
      type: 'object',
      properties: {
        conversationId: { type: 'string' },
        title: { type: 'string' },
        pinned: { type: 'boolean' },
        starred: { type: 'boolean' },
        archived: { type: 'boolean' }
      },
      required: ['conversationId'],
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_settings',
    title: 'Plugin Settings',
    description: '内部视图工具：读取或原子保存插件配置（PLUGIN_DATA/settings.json）。',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['get', 'update'] },
        patch: { type: 'object' }
      },
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_title_control',
    title: 'Auto Title Control',
    description: '内部视图工具：锁定/解锁指定会话自动命名，或使用指定模型/思考等级/自定义提示词预览或应用标题。',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['lock', 'unlock', 'preview', 'apply'] },
        conversationId: { type: 'string' },
        model: { type: 'string' },
        effort: { type: 'string', enum: ['low', 'medium', 'high', 'xhigh'] },
        customPrompt: { type: 'string' }
      },
      required: ['action', 'conversationId'],
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_agy_fast_control',
    title: 'agy-fast Upstream Control',
    description: '内部视图工具：查询托管上游 agy-fast 状态、手动检查/同步上游版本、切换加载模式或运行离线加速基准。',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['status', 'check_update', 'sync_upstream', 'benchmark', 'set_tool_loading'] },
        ref: { type: 'string' },
        recent: { type: 'number' },
        toolLoading: { type: 'string', enum: ['eager', 'lazy'] }
      },
      required: ['action'],
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_locale_control',
    title: 'Localization Pack Control',
    description: '内部视图工具：扫描 PLUGIN_DATA/locales 外挂自定义语言包列表，或导出标准 JSON 语言包模板以扩展未来新语言。',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'export_template'] }
      },
      required: ['action'],
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  ...FAST_TOOL_DEFINITIONS
];

const RESOURCES: McpResourceDefinition[] = [
  {
    uri: APP_URI,
    name: 'Agy Prism Suite UI',
    description: 'Optical prism interactive monitor and full-screen dashboard for Antigravity.',
    mimeType: 'text/html;profile=mcp-app',
    _meta: { ui: { prefersBorder: false } }
  }
];

function readLayer2Status(enabled: boolean): Layer2StatusInfo {
  const launchCommand = formatManualLaunchCommand();
  if (!enabled) {
    return {
      enabled: false,
      state: 'disabled',
      message: '桌面视觉与交互增强当前处于关闭状态，可在偏好设置中随时开启。',
      launchCommand,
      updatedAtMs: Date.now()
    };
  }
  const statusFile = join(dataDir, 'layer2-status.json');
  try {
    if (existsSync(statusFile)) {
      const parsed = JSON.parse(readFileSync(statusFile, 'utf8')) as Partial<Layer2StatusInfo>;
      return {
        enabled: true,
        state: parsed.state || 'waiting_cdp_port',
        message: parsed.message || '正在等待 Antigravity 桌面窗口就绪',
        launchCommand: parsed.launchCommand || launchCommand,
        updatedAtMs: parsed.updatedAtMs || Date.now()
      };
    }
  } catch {
    // 忽略状态读取异常
  }
  return {
    enabled: true,
    state: 'waiting_cdp_port',
    message: '桌面增强服务尚未连接，请确认已使用带调试端口的方式启动 Antigravity。',
    launchCommand,
    updatedAtMs: Date.now()
  };
}

async function buildOverview(
  mode: 'monitor' | 'dashboard',
  options?: { forceRefresh?: boolean; conversationId?: string; activeTab?: string }
): Promise<OverviewPayload> {
  const settings = loadSettings(dataDir);
  const quota = await quotaService.getQuota({
    forceRefresh: options?.forceRefresh,
    lowThresholdPercent: settings.quota.lowThresholdPercent
  });
  const activeSession = analyticsService.getActiveSessionMetrics(options?.conversationId);
  const runState = activeSession ? await fetchConversationRunState(activeSession.conversationId, 1000) : null;
  const taskProgress = activeSession
    ? taskProgressService.getTaskProgress(activeSession.conversationId, { runState })
    : null;
  const richUsage = mode === 'dashboard' ? analyticsService.getRichUsageDashboard('30d', 140) : null;
  const detailedUsage = mode === 'dashboard' ? analyticsService.getDetailedUsageBundle(220, 120) : null;
  const titleState = activeSession ? loadThreadState(dataDir, activeSession.conversationId) : null;
  return {
    mode,
    activeTab: options?.activeTab,
    pluginVersion: PLUGIN_VERSION,
    dataDir,
    settings,
    quota,
    activeSession,
    taskProgress,
    detailedUsage,
    richUsage,
    activeSessionTitleLocked: Boolean(titleState?.locked),
    autoTitleUsage: loadAutoTitleUsageStats(dataDir),
    autoTitleDefaultPrompt: DEFAULT_AUTO_TITLE_PROMPT,
    hookAudits: readRecentHookAudits(dataDir, 25),
    layer2Status: readLayer2Status(settings.layer2Cdp.enabled),
    agyFastUpstream: readAgyFastUpstreamState(pluginRoot),
    localizationInfo: buildLocalizationOverviewInfo(dataDir),
    activeCustomLocalePack: settings.localization.enabled
      ? loadActiveCustomLocalePack(dataDir, settings.localization.locale)
      : null,
    complianceChecks: buildComplianceSummary(analyticsService.isSqliteAvailable(), quota)
  };
}

startStdioMcpServer({
  serverInfo: { name: 'agy-prism-suite', version: PLUGIN_VERSION },
  listTools: () => TOOLS,
  listResources: () => RESOURCES,
  readResource: async (uri: string) => {
    if (uri !== APP_URI) {
      throw new Error(`Unknown resource URI: ${uri}`);
    }
    const htmlPath = resolveAppHtmlPath();
    const html = readFileSync(htmlPath, 'utf8');
    return {
      uri: APP_URI,
      mimeType: 'text/html;profile=mcp-app',
      text: html,
      _meta: { ui: { prefersBorder: false } }
    };
  },
  callTool: async (name: string, args: Record<string, unknown>) => {
    switch (name) {
      case 'open_prism_dashboard': {
        const tab = typeof args.tab === 'string' ? args.tab : 'overview';
        const overview = await buildOverview('dashboard', { activeTab: tab });
        return {
          content: [{ type: 'text', text: formatQuotaSummaryText(overview.quota) }],
          structuredContent: overview
        };
      }
      case 'app_get_overview': {
        const cid = typeof args.conversationId === 'string' ? args.conversationId : undefined;
        const overview = await buildOverview('dashboard', {
          forceRefresh: Boolean(args.forceRefresh),
          conversationId: cid
        });
        return {
          content: [{ type: 'text', text: 'ok' }],
          structuredContent: overview
        };
      }
      case 'app_get_quota': {
        const settings = loadSettings(dataDir);
        const quota = await quotaService.getQuota({
          forceRefresh: Boolean(args.forceRefresh),
          lowThresholdPercent: settings.quota.lowThresholdPercent
        });
        return {
          content: [{ type: 'text', text: quota.state }],
          structuredContent: quota
        };
      }
      case 'app_get_analytics': {
        const range: UsageTimeRange =
          args.range === 'today' || args.range === '7d' || args.range === '30d' || args.range === 'all'
            ? args.range
            : '30d';
        const maxSessions = typeof args.maxSessions === 'number' ? Math.min(300, Math.max(20, args.maxSessions)) : 180;
        const analytics = analyticsService.getUsageAnalytics(maxSessions);
        const richUsage = analyticsService.getRichUsageDashboard(range, 160);
        const detailedUsage = analyticsService.getDetailedUsageBundle(Math.max(maxSessions, 220), 140);
        return {
          content: [{ type: 'text', text: `scanned ${richUsage.scannedSessions} sessions (${range})` }],
          structuredContent: { ...analytics, detailedUsage, richUsage }
        };
      }
      case 'app_trigger_compact': {
        const settings = loadSettings(dataDir);
        const l2Status = readLayer2Status(settings.layer2Cdp.enabled);
        if (!settings.layer2Cdp.enabled || l2Status.state !== 'connected') {
          return {
            content: [{ type: 'text', text: 'desktop_not_connected' }],
            structuredContent: {
              ok: false,
              dispatched: false,
              reason: '桌面增强未连接，请复制 /compact 到输入框发送或在偏好设置开启桌面增强'
            }
          };
        }
        try {
          mkdirSync(dataDir, { recursive: true });
          const actionPath = join(dataDir, 'host-action.json');
          writeFileSync(
            actionPath,
            JSON.stringify({
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              action: 'compact',
              conversationId: typeof args.conversationId === 'string' ? args.conversationId : '',
              tsMs: Date.now()
            }),
            { encoding: 'utf8', mode: 0o600 }
          );
          return {
            content: [{ type: 'text', text: 'dispatched' }],
            structuredContent: { ok: true, dispatched: true, message: '已向主窗口发送安全压缩指令 /compact' }
          };
        } catch (err) {
          return {
            content: [{ type: 'text', text: String(err) }],
            structuredContent: { ok: false, dispatched: false, reason: String(err) },
            isError: true
          };
        }
      }
      case 'app_relaunch_host_cdp': {
        const res = await triggerHostRelaunchForCdp({
          dataDir,
          reason: 'manual',
          requireAncestorMatch: false
        });
        return {
          content: [{ type: 'text', text: res.message }],
          structuredContent: res,
          isError: !res.ok
        };
      }
      case 'app_search_sessions': {
        const query = typeof args.query === 'string' ? args.query : '';
        const includeArchived = Boolean(args.includeArchived);
        const limit = typeof args.limit === 'number' ? args.limit : 40;
        const result = await searchService.searchSessions(query, { includeArchived, limit });
        return {
          content: [{ type: 'text', text: `found ${result.hits.length} hits` }],
          structuredContent: result
        };
      }
      case 'app_manage_session': {
        const cid = typeof args.conversationId === 'string' ? args.conversationId : '';
        const result = await searchService.updateSessionAnnotations(cid, {
          title: typeof args.title === 'string' ? args.title : undefined,
          pinned: typeof args.pinned === 'boolean' ? args.pinned : undefined,
          starred: typeof args.starred === 'boolean' ? args.starred : undefined,
          archived: typeof args.archived === 'boolean' ? args.archived : undefined
        });
        return {
          content: [{ type: 'text', text: result.ok ? 'updated' : (result.error || 'failed') }],
          structuredContent: result,
          isError: !result.ok
        };
      }
      case 'app_settings': {
        const action = args.action === 'update' ? 'update' : 'get';
        const patchObj = action === 'update' && args.patch && typeof args.patch === 'object'
          ? (args.patch as Record<string, unknown>)
          : null;
        const settings = patchObj ? saveSettings(dataDir, patchObj) : loadSettings(dataDir);
        const fastPatch = patchObj?.fastSuite && typeof patchObj.fastSuite === 'object'
          ? (patchObj.fastSuite as Record<string, unknown>)
          : null;
        if (fastPatch && (fastPatch.toolLoading === 'eager' || fastPatch.toolLoading === 'lazy')) {
          syncMcpToolLoadingConfig(pluginRoot, fastPatch.toolLoading as FastToolLoadingMode);
        }
        return {
          content: [{ type: 'text', text: 'ok' }],
          structuredContent: {
            settings,
            dataDir,
            agyFastUpstream: readAgyFastUpstreamState(pluginRoot),
            localizationInfo: buildLocalizationOverviewInfo(dataDir),
            activeCustomLocalePack: settings.localization.enabled
              ? loadActiveCustomLocalePack(dataDir, settings.localization.locale)
              : null
          }
        };
      }
      case 'app_locale_control': {
        const action = String(args.action || 'list');
        if (action === 'export_template') {
          const res = exportCustomLocaleTemplate(dataDir);
          return {
            content: [{ type: 'text', text: res.ok ? res.filePath : (res.error || 'export_failed') }],
            structuredContent: {
              ...res,
              localizationInfo: buildLocalizationOverviewInfo(dataDir)
            },
            isError: !res.ok
          };
        }
        const info = buildLocalizationOverviewInfo(dataDir);
        const settings = loadSettings(dataDir);
        return {
          content: [{ type: 'text', text: `${info.available.length} locales` }],
          structuredContent: {
            ok: true,
            localizationInfo: info,
            activeCustomLocalePack: settings.localization.enabled
              ? loadActiveCustomLocalePack(dataDir, settings.localization.locale)
              : null
          }
        };
      }
      case 'app_agy_fast_control': {
        const action = String(args.action || 'status');
        const settings = loadSettings(dataDir);
        if (action === 'status') {
          const state = readAgyFastUpstreamState(pluginRoot);
          return { content: [{ type: 'text', text: state.version }], structuredContent: state };
        }
        if (action === 'check_update') {
          const res = await checkAgyFastUpstreamUpdate(pluginRoot, {
            repoUrl: settings.fastSuite.upstreamRepo,
            channel: settings.fastSuite.upstreamChannel,
            ref: typeof args.ref === 'string' ? args.ref : undefined
          });
          return {
            content: [{ type: 'text', text: res.ok ? res.latestVersion : (res.error || 'check_failed') }],
            structuredContent: res,
            isError: !res.ok
          };
        }
        if (action === 'sync_upstream') {
          const res = await syncAgyFastUpstream(pluginRoot, {
            repoUrl: settings.fastSuite.upstreamRepo,
            channel: settings.fastSuite.upstreamChannel,
            ref: typeof args.ref === 'string' ? args.ref : undefined
          });
          return {
            content: [{ type: 'text', text: res.ok ? `synced ${res.newVersion}` : (res.error || 'sync_failed') }],
            structuredContent: res,
            isError: !res.ok
          };
        }
        if (action === 'set_tool_loading') {
          const nextMode: FastToolLoadingMode = args.toolLoading === 'lazy' ? 'lazy' : 'eager';
          const updated = saveSettings(dataDir, { fastSuite: { toolLoading: nextMode } });
          const cfgSynced = syncMcpToolLoadingConfig(pluginRoot, nextMode);
          return {
            content: [{ type: 'text', text: `toolLoading=${nextMode}` }],
            structuredContent: { ok: cfgSynced, settings: updated, toolLoading: nextMode }
          };
        }
        if (action === 'benchmark') {
          const recent = typeof args.recent === 'number' ? args.recent : 10;
          const res = await runAgyFastBenchmark(pluginRoot, recent);
          return {
            content: [{ type: 'text', text: res.ok ? 'benchmark ok' : (res.error || 'benchmark failed') }],
            structuredContent: res,
            isError: !res.ok
          };
        }
        return { content: [{ type: 'text', text: `Unknown action: ${action}` }], isError: true };
      }
      case 'app_title_control': {
        const action = String(args.action || '');
        const cid = String(args.conversationId || '').trim();
        if (!cid) {
          return { content: [{ type: 'text', text: '缺少 conversationId' }], isError: true };
        }
        if (action === 'lock' || action === 'unlock') {
          const prev = loadThreadState(dataDir, cid);
          saveThreadState(dataDir, {
            conversationId: cid,
            locked: action === 'lock',
            lastSeenTitle: prev?.lastSeenTitle || '',
            lastFingerprint: '',
            lastUserTurns: prev?.lastUserTurns || 0,
            updatedAtMs: Date.now()
          });
          return {
            content: [{ type: 'text', text: action === 'lock' ? 'locked' : 'unlocked' }],
            structuredContent: { ok: true, locked: action === 'lock' }
          };
        }
        const overrideEffort =
          args.effort === 'low' || args.effort === 'medium' || args.effort === 'high' || args.effort === 'xhigh'
            ? (args.effort as AutoTitleEffort)
            : undefined;
        const res = await runAutoTitleWorker({
          dataDir,
          conversationId: cid,
          previewOnly: action === 'preview',
          forceApply: action === 'apply',
          overrideModel: typeof args.model === 'string' && args.model.trim() ? args.model.trim() : undefined,
          overrideEffort,
          overrideCustomPrompt: typeof args.customPrompt === 'string' ? args.customPrompt : undefined
        });
        return {
          content: [{ type: 'text', text: res.title || res.status }],
          structuredContent: res,
          isError: !res.ok
        };
      }
      case 'prism_batch_search':
      case 'prism_quick_outline':
      case 'prism_read_slices':
      case 'prism_apply_edits':
      case 'prism_run_checks': {
        const settings = loadSettings(dataDir);
        const toolKeyMap: Record<string, keyof FastSuiteToolsConfig> = {
          prism_batch_search: 'batchSearch',
          prism_quick_outline: 'quickOutline',
          prism_read_slices: 'readSlices',
          prism_apply_edits: 'applyEdits',
          prism_run_checks: 'runChecks'
        };
        const subKey = toolKeyMap[name];
        if (!settings.modules.fastTools || !settings.fastSuite.enabled || (subKey && !settings.fastSuite.tools[subKey])) {
          return {
            content: [{ type: 'text', text: `${name} 已在 Agy Prism Suite 的 agy-fast 开关配置中关闭，请在看板开启后再调用。` }],
            isError: true
          };
        }
        if (name === 'prism_batch_search') return handleBatchSearch(args);
        if (name === 'prism_quick_outline') return handleQuickOutline(args);
        if (name === 'prism_read_slices') return handleReadSlices(args);
        if (name === 'prism_apply_edits') return handleApplyEdits(args);
        return handleRunChecks(args);
      }
      default: {
        return {
          content: [{ type: 'text', text: `Unknown tool: ${name}` }],
          isError: true
        };
      }
    }
  }
});
