import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { QuotaService } from '../core/quota-service.js';
import { SessionSearchService } from '../core/session-search.js';
import { SqliteAnalyticsService } from '../core/sqlite-analytics.js';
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
import type { AutoTitleEffort, FastSuiteToolsConfig, FastToolLoadingMode, Layer2StatusInfo, OverviewPayload, QuotaSnapshot } from '../shared/types.js';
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
      id: 'no-asar-patch',
      label: '零客户端文件修改',
      passed: true,
      detail: '未修改 Antigravity.app 或任何二进制，完全通过官方 plugin.json + MCP Apps 加载'
    },
    {
      id: 'local-readonly-rpc',
      label: '本机只读额度链路',
      passed: quota.source !== 'unavailable',
      detail:
        quota.source !== 'unavailable'
          ? `已通过本机 ${quota.source === 'env' ? '环境变量' : 'daemon/hub_*.json'}（${quota.lsVersion}）只读连接`
          : '当前未探测到运行中的本机 Language Server'
    },
    {
      id: 'no-oauth-cloud',
      label: '零云端私密鉴权与多号切号',
      passed: true,
      detail: '不读取系统凭据库，不直连 Google 内部云端接口，不修改出站推理请求'
    },
    {
      id: 'readonly-sqlite',
      label: '只读本地会话分析',
      passed: sqliteReady,
      detail: sqliteReady ? 'Node 原生 node:sqlite (readOnly + query_only=ON) 就绪' : '当前 Node 环境缺少 node:sqlite'
    },
    {
      id: 'clean-room-mit',
      label: '净室 MIT 实现与零自动更新',
      passed: true,
      detail: '全部前端与服务端代码净室原创，无 GPL 许可传染，无后台静默外联更新'
    }
  ];
}

const dataDir = parseDataDirArg(process.argv.slice(2));
const quotaService = new QuotaService(dataDir);
const analyticsService = new SqliteAnalyticsService();
const searchService = new SessionSearchService();

const TOOLS: McpToolDefinition[] = [
  {
    name: 'open_prism_monitor',
    title: 'Prism Monitor',
    description: '打开 Agy Prism 右侧实时监控浮窗（光学物理水瓶、5h/7d 模型额度倒计时与当前会话速度）。',
    inputSchema: {
      type: 'object',
      properties: {
        conversationId: { type: 'string', description: '可选：指定查看的会话 ID' }
      },
      additionalProperties: false
    },
    _meta: {
      ui: { resourceUri: APP_URI },
      'com.google.antigravity/ui': {
        entrypoints: [{ type: 'aux_pane', title: 'Prism Monitor' }]
      }
    }
  },
  {
    name: 'open_prism_dashboard',
    title: 'Prism Suite',
    description: '打开 Agy Prism Suite 全屏 5 页签看板（额度预测、53 周热力图、跨会话全文搜索管理、合规审计与总开关）。',
    inputSchema: {
      type: 'object',
      properties: {
        tab: {
          type: 'string',
          enum: ['quota', 'analytics', 'search', 'hooks', 'settings'],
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
    description: '内部视图工具：扫描本地只读 SQLite 返回 53 周热力图、模型分布与参考费用。',
    inputSchema: {
      type: 'object',
      properties: {
        maxSessions: { type: 'number' }
      },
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
  const launchCommand = 'open -n -a "Antigravity" --args --remote-debugging-port=0';
  if (!enabled) {
    return {
      enabled: false,
      state: 'disabled',
      message: 'Layer 2 可选增强默认关闭，当前 100% 仅运行官方 Layer 1。',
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
        message: parsed.message || '等待带调试端口的 Antigravity 窗口',
        launchCommand,
        updatedAtMs: parsed.updatedAtMs || Date.now()
      };
    }
  } catch {
    // 忽略状态读取异常
  }
  return {
    enabled: true,
    state: 'waiting_cdp_port',
    message: 'Sidecar 尚未上报连接，请确认已启用 prism-ui sidecar 并使用带调试端口命令启动客户端。',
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
  const titleState = activeSession ? loadThreadState(dataDir, activeSession.conversationId) : null;
  return {
    mode,
    activeTab: options?.activeTab,
    pluginVersion: PLUGIN_VERSION,
    dataDir,
    settings,
    quota,
    activeSession,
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
      case 'open_prism_monitor': {
        const cid = typeof args.conversationId === 'string' ? args.conversationId : undefined;
        const overview = await buildOverview('monitor', { conversationId: cid });
        return {
          content: [{ type: 'text', text: formatQuotaSummaryText(overview.quota) }],
          structuredContent: overview
        };
      }
      case 'open_prism_dashboard': {
        const tab = typeof args.tab === 'string' ? args.tab : 'quota';
        const overview = await buildOverview('dashboard', { activeTab: tab });
        return {
          content: [{ type: 'text', text: formatQuotaSummaryText(overview.quota) }],
          structuredContent: overview
        };
      }
      case 'app_get_overview': {
        const mode = args.mode === 'dashboard' ? 'dashboard' : 'monitor';
        const cid = typeof args.conversationId === 'string' ? args.conversationId : undefined;
        const overview = await buildOverview(mode, {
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
        const maxSessions = typeof args.maxSessions === 'number' ? Math.min(300, Math.max(20, args.maxSessions)) : 160;
        const analytics = analyticsService.getUsageAnalytics(maxSessions);
        return {
          content: [{ type: 'text', text: `scanned ${analytics.scannedSessions} sessions` }],
          structuredContent: analytics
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
