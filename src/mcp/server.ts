import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchConversationRunState } from '../core/ls-client.js';
import { QuotaService } from '../core/quota-service.js';
import { scanStorageWaste, cleanStorageItems } from '../core/cache-cleaner.js';
import { controlSnippets, controlTaxonomy, validateInput } from '../core/control-actions.js';
import { SessionSearchService } from '../core/session-search.js';
import { SqliteAnalyticsService } from '../core/sqlite-analytics.js';
import { TaskProgressService } from '../core/task-progress.js';
import { dispatchNotification } from '../core/notifier.js';
import { readCliStatusLineState, unwireCliStatusLine, wireCliStatusLine } from '../core/cli-wiring.js';
import { runBurnAudit } from '../core/burn-audit.js';
import { runConflictDoctor } from '../core/conflict-doctor.js';
import { getScenePreset } from '../shared/presets.js';
import {
  DEFAULT_AUTO_TITLE_PROMPT,
  isAutoTitleRulePresetId,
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
import { pickLocaleText, resolvePluginUiLocale } from '../i18n/locale-utils.js';
import { readRecentHookAudits } from '../shared/audit.js';
import { isPrismInternalWorkerEnv, isSafeConversationId, redactSecrets } from '../shared/security-utils.js';
import {
  exportConfigBackup,
  importConfigBackup,
  listConfigBackups,
  readBackupFromLocalFile,
  resolveLocalBackupTarget
} from '../core/config-backup.js';
import { copyTextToSystemClipboard, executeLocalFileAction, isAllowedRepoExternalUrl, openExternalUrl } from '../core/file-actions.js';
import {
  applyPluginUpdate,
  checkPluginUpdate,
  readInstalledPluginVersion,
  readPluginUpdateState
} from '../core/self-update.js';
import {
  loadSettings,
  resolveDataDir,
  saveSettings
} from '../shared/settings.js';
import { formatManualLaunchCommand, triggerHostRelaunchForCdp } from '../cdp-layer/host-relauncher.js';
import type { AutoTitleEffort, AutoTitleRuleMode, AutoTitleRulePresetId, FastSuiteToolsConfig, FastToolLoadingMode, Layer2StatusInfo, OverviewPayload, PluginSettings, PluginUpdateChannel, PluginUpdateCheckResult, QuotaSnapshot, UsageTimeRange } from '../shared/types.js';
import {
  FAST_TOOL_DEFINITIONS,
  handleApplyEdits,
  handleBatchSearch,
  handleQuickOutline,
  handleReadSlices,
  handleRunChecks
} from './fast-tools.js';
import { startStdioMcpServer, type McpResourceDefinition, type McpToolDefinition } from './protocol.js';

const APP_URI = 'ui://agy-prism-suite/app.html';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pluginRoot = existsSync(resolve(__dirname, '../plugin.json'))
  ? resolve(__dirname, '..')
  : resolve(__dirname, '../..');
const PLUGIN_VERSION = readInstalledPluginVersion(pluginRoot);
let lastPluginUpdateCheck: PluginUpdateCheckResult | null = null;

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

function formatQuotaSummaryText(quota: QuotaSnapshot, locale?: string): string {
  if (quota.state === 'disabled') {
    return pickLocaleText(locale, 'Agy Prism 面板已打开，额度监控已关闭。', 'Agy Prism Dashboard opened (quota monitoring disabled).');
  }
  if (quota.state === 'error' || quota.state === 'no_permission') {
    return pickLocaleText(
      locale,
      'Agy Prism 面板已打开（本地额度暂不可用：{err}）。',
      'Agy Prism Dashboard opened (local quota unavailable: {err}).',
      undefined,
      { err: quota.errorMessage || quota.state }
    );
  }
  const poolText = quota.groups
    .map((g) => {
      const parts = g.buckets.map((b) => `${b.window} ${b.remainingPercent}%`).join(' / ');
      return `${g.displayName}: ${parts}`;
    })
    .join(pickLocaleText(locale, '；', '; '));
  return pickLocaleText(
    locale,
    'Agy Prism 面板已就绪。当前额度状态：{state}{pools}。',
    'Agy Prism Dashboard ready. Quota status: {state}{pools}.',
    undefined,
    { state: quota.state, pools: poolText ? ` (${poolText})` : '' }
  );
}

function buildComplianceSummary(sqliteReady: boolean, quota: QuotaSnapshot, locale?: string): OverviewPayload['complianceChecks'] {
  return [
    {
      id: 'no-binary-patch',
      label: pickLocaleText(locale, '零客户端程序修改', 'Zero Client Binary Patches'),
      passed: true,
      detail: pickLocaleText(
        locale,
        '完全通过官方扩展接口运行，不修改 Antigravity 应用本体或任何系统文件',
        'Runs solely through official extension APIs without modifying Antigravity binaries or system files.'
      )
    },
    {
      id: 'local-readonly-rpc',
      label: pickLocaleText(locale, '本机只读配额连接', 'Local Read-Only Quota RPC'),
      passed: quota.state === 'disabled' || quota.source !== 'unavailable',
      detail:
        quota.state === 'disabled'
          ? pickLocaleText(locale, '额度监控已关闭，未发起本机配额查询', 'Quota monitoring is disabled; no local quota RPC issued.')
          : quota.source !== 'unavailable'
          ? pickLocaleText(
              locale,
              '已安全连接本机服务（{ver}），仅执行只读配额查询',
              'Connected safely to local service ({ver}) for read-only quota queries.',
              undefined,
              { ver: quota.lsVersion }
            )
          : pickLocaleText(locale, '当前暂未探测到运行中的本机模型配额服务', 'No running local quota service detected right now.')
    },
    {
      id: 'no-oauth-cloud',
      label: pickLocaleText(locale, '零凭据触碰与零私有外联', 'Zero Credential Access & Private Egress'),
      passed: true,
      detail: pickLocaleText(
        locale,
        '不读取系统账号凭据，不连接非公开云端接口，不修改对话发送内容',
        'Never reads account credentials, calls private cloud endpoints, or mutates outgoing prompts.'
      )
    },
    {
      id: 'readonly-storage',
      label: pickLocaleText(locale, '本地会话只读分析引擎', 'Read-Only Local Session Analytics'),
      passed: sqliteReady,
      detail: sqliteReady
        ? pickLocaleText(locale, '本地会话数据只读索引已就绪，安全统计用量与访问记录', 'Local read-only session index is ready for usage and history analytics.')
        : pickLocaleText(locale, '当前运行环境不支持本地数据索引', 'Local SQLite indexing is not supported in this runtime.')
    },
    {
      id: 'open-mit-safe',
      label: pickLocaleText(locale, '开源许可合规与手动可控更新', 'Open License & Manual-Only Updates'),
      passed: true,
      detail: pickLocaleText(
        locale,
        '全部核心模块独立原创实现，无后台静默联网或强制自动更新',
        'All core modules are clean-room implementations with zero silent background updates.'
      )
    }
  ];
}

const dataDir = parseDataDirArg(process.argv.slice(2));
const IS_INTERNAL_WORKER = isPrismInternalWorkerEnv();
const quotaService = IS_INTERNAL_WORKER ? (null as unknown as QuotaService) : new QuotaService(dataDir);
const analyticsService = IS_INTERNAL_WORKER ? (null as unknown as SqliteAnalyticsService) : new SqliteAnalyticsService(undefined, { cacheDir: dataDir });
const searchService = IS_INTERNAL_WORKER ? (null as unknown as SessionSearchService) : new SessionSearchService();
const taskProgressService = IS_INTERNAL_WORKER ? (null as unknown as TaskProgressService) : new TaskProgressService();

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
        conversationId: { type: 'string' },
        activeTab: { type: 'string' },
        includeDiagnostics: { type: 'boolean' }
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
        range: { type: 'string', enum: ['today', '7d', '30d', 'all'] },
        includeDetailedUsage: { type: 'boolean' }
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
        ruleMode: { type: 'string', enum: ['preset', 'custom'] },
        rulePreset: {
          type: 'string',
          enum: ['concise', 'topic-first', 'tag-lite', 'ultra-short', 'issue-anchor', 'legacy-emoji']
        },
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
  {
    name: 'app_test_notification',
    title: 'Test Notification Channels',
    description: '内部视图工具：测试本地提示音、OS 系统通知或用户配置的单向出站 Webhook。',
    inputSchema: {
      type: 'object',
      properties: {
        forceSound: { type: 'boolean' },
        forceOs: { type: 'boolean' },
        forceWebhook: { type: 'boolean' }
      },
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_cli_hud_control',
    title: 'Antigravity CLI StatusLine Control',
    description: '内部视图工具：查询 agy CLI statusLine 接入状态、带备份一键接入或无损移除。',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['status', 'wire', 'unwire'] }
      },
      required: ['action'],
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_settings_backup',
    title: 'Settings Backup & Scene Presets',
    description: '内部视图工具：导出完整/脱敏配置备份（涵盖设置、提示词片段、分区标签规则与自定义语言包）、列举本机备份、复制备份 JSON 到系统剪贴板、在文件管理器中打开备份所在目录、导入恢复或一键应用 Observe/Eco/Focus/Prism 场景预设。',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['export', 'import', 'list_backups', 'copy_backup', 'reveal_backup', 'apply_preset'] },
        mode: { type: 'string', enum: ['full', 'sanitized'] },
        saveToFile: { type: 'boolean' },
        rawJson: { type: 'string' },
        backupFileName: { type: 'string' },
        restoreSecrets: { type: 'boolean' },
        presetId: { type: 'string', enum: ['observe', 'eco', 'focus', 'prism'] }
      },
      required: ['action'],
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_conflict_doctor',
    title: 'Plugin Conflict & Skills Footprint Doctor',
    description: '内部视图工具：只读扫描潜在插件冲突、已安装 Skills 基线上下文开销与 CLI 状态栏健康状态。',
    inputSchema: {
      type: 'object',
      properties: {
        workspaceDir: { type: 'string' },
        forceRefresh: { type: 'boolean' }
      },
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_storage_audit', title: 'Storage Audit', description: '扫描存储白名单候选，按明确条目安全清理。',
    inputSchema: {
      type: 'object',
      properties: {
        action: {type: 'string', enum: ['scan', 'clean']},
        itemIds: {type: 'array', items: {type: 'string'}},
        orphanDays: {type: 'number'},
        dryRun: {type: 'boolean'}
      },
      required: ['action'],
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_session_taxonomy', title: 'Session Taxonomy', description: '管理本地会话目录标签与排序并同步官方注解。',
    inputSchema: {
      type: 'object',
      properties: {
        action: {type: 'string', enum: ['get', 'create_folder', 'rename_folder', 'move_folder', 'delete_folder', 'reorder_folders', 'upsert_tag', 'delete_tag', 'assign', 'reorder', 'upsert_rule', 'delete_rule']},
        projectKey: {type: 'string'},
        name: {type: 'string'},
        color: {type: 'string'},
        id: {type: 'string'},
        description: {type: 'string'},
        tagIdOrName: {type: 'string'},
        conversationId: {type: 'string'},
        folderKey: {type: 'string'},
        ruleId: {type: 'string'},
        parentId: {type: ['string', 'null']},
        folderId: {type: ['string', 'null']},
        sortOrder: {type: 'number'},
        tags: {type: 'array', items: {type: 'string'}},
        orderedConversationIds: {type: 'array', items: {type: 'string'}},
        orderedFolderIds: {type: 'array', items: {type: 'string'}},
        rule: {type: 'object'}
      },
      required: ['action'],
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_snippets_control', title: 'Prompt Snippets', description: '原子管理提示词片段。',
    inputSchema: {
      type: 'object',
      properties: {
        action: {type: 'string', enum: ['list', 'upsert', 'delete', 'reset']},
        snippet: {type: 'object'},
        id: {type: 'string'}
      },
      required: ['action'],
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_plugin_update',
    title: 'Plugin Self-Update & Repo Links',
    description: '内部视图工具：读取本机插件版本与安装形态、手动检查 GitHub 远端更新与更新内容、执行一键安全更新、切换更新渠道或安全打开官方 GitHub 仓库链接。',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['status', 'check_update', 'apply_update', 'set_channel', 'open_url', 'copy_url'] },
        channel: { type: 'string', enum: ['release', 'main'] },
        url: { type: 'string' }
      },
      required: ['action'],
      additionalProperties: false
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'app_burn_audit',
    title: 'Burn & Cache-Loop Audit',
    description: '内部视图工具：扫描近期会话与本机日志，输出 4x 自定义 Agent 核验、上下文水位分桶、Swarm/档位占比与真假报错体检报告。',
    inputSchema: {
      type: 'object',
      properties: {
        range: { type: 'string', enum: ['today', '7d', '30d', 'all'] },
        forceRefresh: { type: 'boolean' },
        workspaceDir: { type: 'string' }
      },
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

function readLayer2Status(enabled: boolean, locale?: string): Layer2StatusInfo {
  const launchCommand = formatManualLaunchCommand(undefined, undefined, process.env, locale);
  if (!enabled) {
    return {
      enabled: false,
      state: 'disabled',
      message: pickLocaleText(
        locale,
        '桌面视觉与交互增强当前处于关闭状态，可在偏好设置中随时开启。',
        'Desktop visual & UX enhancements are currently disabled. Enable anytime in Preferences.'
      ),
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
        message: parsed.message || pickLocaleText(locale, '正在等待 Antigravity 桌面窗口就绪', 'Waiting for Antigravity desktop window'),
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
    message: pickLocaleText(
      locale,
      '桌面增强服务尚未连接，请确认已使用带调试端口的方式启动 Antigravity。',
      'Desktop enhancement service not connected yet. Ensure Antigravity was launched with a debug port.'
    ),
    launchCommand,
    updatedAtMs: Date.now()
  };
}

function resolvePreferredWorkspaceDir(conversationId?: string): string {
  const fromSession = analyticsService.resolveSessionWorkspaceDir(conversationId);
  if (fromSession) return fromSession;
  const cwd = process.cwd();
  const home = homedir();
  if (cwd && cwd !== home && cwd !== '/' && cwd !== pluginRoot) return cwd;
  return analyticsService.listRecentWorkspaces(1)[0]?.path || cwd;
}

/** 停用时保留非空快照契约，并在进入服务前阻断所有配额 RPC。 */
function getQuotaForSettings(settings: PluginSettings, forceRefresh = false): Promise<QuotaSnapshot> {
  if (settings.modules.quotaMonitor === false) {
    return Promise.resolve({
      fetchedAtMs: Date.now(), source: 'unavailable', lsVersion: '', endpointHost: '',
      state: 'disabled', errorMessage: 'quota_monitor_disabled',
      account: { name: '', emailMasked: '', tier: '', planName: '' },
      groups: [], models: [], nextResetAtMs: null
    });
  }
  return quotaService.getQuota({
    forceRefresh,
    lowThresholdPercent: settings.quota.lowThresholdPercent,
    locale: resolvePluginUiLocale(settings.localization)
  });
}

type OverviewOptions = { forceRefresh?: boolean; conversationId?: string; activeTab?: string; includeDiagnostics?: boolean };
const overviewInFlight = new Map<string, Promise<OverviewPayload>>();
const conflictDoctorCache = new Map<string, { atMs: number; report: ReturnType<typeof runConflictDoctor> }>();
const burnAuditCache = new Map<string, { atMs: number; report: ReturnType<typeof runBurnAudit> }>();
let appHtmlCache: { path: string; stamp: string; html: string } | null = null;

function getConflictDoctor(workspaceDir: string, force = false, locale?: string): ReturnType<typeof runConflictDoctor> {
  const cacheKey = `${workspaceDir}::${locale || 'zh-CN'}`;
  const cached = conflictDoctorCache.get(cacheKey);
  if (!force && cached && Date.now() - cached.atMs < 30_000) return cached.report;
  const report = runConflictDoctor(pluginRoot, { workspaceDir, dataDir, locale });
  conflictDoctorCache.delete(cacheKey);
  conflictDoctorCache.set(cacheKey, { atMs: Date.now(), report });
  if (conflictDoctorCache.size > 8) conflictDoctorCache.delete(conflictDoctorCache.keys().next().value!);
  return report;
}

function getBurnAudit(
  range: UsageTimeRange,
  workspaceDir: string,
  force = false,
  locale?: string
): ReturnType<typeof runBurnAudit> {
  const cacheKey = `${range}::${workspaceDir}::${locale || 'zh-CN'}`;
  const cached = burnAuditCache.get(cacheKey);
  if (!force && cached && Date.now() - cached.atMs < 60_000) return cached.report;
  const summaries = analyticsService.readSummariesMap();
  const report = runBurnAudit({
    range,
    workspaceDir,
    dataDir,
    locale,
    titleByCid: summaries
  });
  burnAuditCache.delete(cacheKey);
  burnAuditCache.set(cacheKey, { atMs: Date.now(), report });
  if (burnAuditCache.size > 8) burnAuditCache.delete(burnAuditCache.keys().next().value!);
  return report;
}

function buildOverview(mode: 'monitor' | 'dashboard', options?: OverviewOptions): Promise<OverviewPayload> {
  // 同一首屏共享计算；会话与诊断需求不同的请求保持隔离，页签回执按各调用者补齐。
  const diagnostics = options?.includeDiagnostics === true || options?.activeTab === 'diagnostics' || options?.activeTab === 'hooks';
  const taskProgress = mode !== 'dashboard' || Boolean(options?.activeTab && options.activeTab !== 'overview');
  const key = `${mode}:${options?.conversationId ?? ''}:${diagnostics}:${taskProgress}`;
  if (options?.forceRefresh) return buildOverviewFresh(mode, options);
  let pending = overviewInFlight.get(key);
  if (!pending) {
    pending = buildOverviewFresh(mode, options).finally(() => { overviewInFlight.delete(key); });
    overviewInFlight.set(key, pending);
  }
  return pending.then((payload) => ({ ...payload, activeTab: options?.activeTab }));
}

async function buildOverviewFresh(
  mode: 'monitor' | 'dashboard',
  options?: OverviewOptions
): Promise<OverviewPayload> {
  const settings = loadSettings(dataDir);
  const uiLocale = resolvePluginUiLocale(settings.localization);
  const quota = await getQuotaForSettings(settings, options?.forceRefresh);
  const activeSession = analyticsService.getActiveSessionMetrics(options?.conversationId);
  const firstOverview = mode === 'dashboard' && (!options?.activeTab || options.activeTab === 'overview');
  const runState = activeSession && !firstOverview
    ? await fetchConversationRunState(activeSession.conversationId, 1000)
    : null;
  const taskProgress = activeSession && !firstOverview
    ? taskProgressService.getTaskProgress(activeSession.conversationId, { runState, locale: uiLocale })
    : null;
  const usageEnabled = mode === 'dashboard' && settings.modules.usageDashboard !== false;
  const richUsage = usageEnabled ? analyticsService.getRichUsageDashboard('30d', 140) : null;
  const includeDiagnostics = mode === 'dashboard' && (options?.includeDiagnostics === true
    || options?.activeTab === 'diagnostics' || options?.activeTab === 'hooks');
  const preferredWorkspaceDir = includeDiagnostics ? resolvePreferredWorkspaceDir(activeSession?.conversationId) : '';
  const recentWorkspaces = mode === 'dashboard' ? analyticsService.listRecentWorkspaces(10) : [];
  const detailedUsage = null;
  const titleState = activeSession && isSafeConversationId(activeSession.conversationId)
    ? loadThreadState(dataDir, activeSession.conversationId)
    : null;
  return {
    mode,
    activeTab: options?.activeTab,
    pluginVersion: readInstalledPluginVersion(pluginRoot),
    dataDir,
    settings,
    quota,
    activeSession,
    taskProgress,
    recentWorkspaces,
    conflictDoctor: includeDiagnostics ? getConflictDoctor(preferredWorkspaceDir || process.cwd(), options?.forceRefresh, uiLocale) : null,
    detailedUsage,
    richUsage,
    activeSessionTitleLocked: Boolean(titleState?.locked),
    autoTitleUsage: loadAutoTitleUsageStats(dataDir),
    autoTitleDefaultPrompt: DEFAULT_AUTO_TITLE_PROMPT,
    hookAudits: readRecentHookAudits(dataDir, 25),
    layer2Status: readLayer2Status(settings.layer2Cdp.enabled, uiLocale),
    agyFastUpstream: readAgyFastUpstreamState(pluginRoot),
    pluginUpdateState: readPluginUpdateState(pluginRoot, settings),
    localizationInfo: buildLocalizationOverviewInfo(dataDir),
    activeCustomLocalePack: settings.localization.enabled
      ? loadActiveCustomLocalePack(dataDir, settings.localization.locale)
      : null,
    complianceChecks: buildComplianceSummary(analyticsService.isSqliteAvailable(), quota, uiLocale)
  };
}

/** 协议层不代替业务参数校验，写操作进入核心模块前逐项校验。 */
async function handleStageTools(name: string, args: Record<string, unknown>) {
  try {
    const uiLocale = resolvePluginUiLocale(loadSettings(dataDir).localization);
    let result: { ok?: boolean; [key: string]: unknown } | object;
    switch (name) {
      case 'app_storage_audit': {
        validateInput(args, { action: 'string', itemIds: 'strings', orphanDays: 'number', dryRun: 'boolean' }, ['action']);
        if (!['scan', 'clean'].includes(String(args.action))) throw new Error(pickLocaleText(uiLocale, '存储 action 无效', 'Invalid storage action'));
        if (args.action === 'clean' && (!Array.isArray(args.itemIds) || !args.itemIds.length
          || !args.itemIds.every((id) => typeof id === 'string' && id.trim()))) throw new Error(pickLocaleText(uiLocale, 'clean 必须明确指定非空 itemIds 字符串数组', 'clean requires a non-empty string array of itemIds'));
        const activeConversationIds = new Set(analyticsService.readSummariesMap().keys());
        for (const session of await searchService.listSessions({ includeArchived: true, pageSize: 100 }).catch(() => [])) {
          activeConversationIds.add(session.conversationId);
        }
        const envAntigravityDir = process.env.ANTIGRAVITY_APP_DATA_DIR?.trim() || undefined;
        // 未指定宿主目录时不覆盖默认值，保留 Electron 缓存扫描。
        const options = { dataDir, activeConversationIds, orphanDays: args.orphanDays as number | undefined, locale: uiLocale,
          ...(envAntigravityDir ? { antigravityDir: envAntigravityDir } : {}) };
        result = args.action === 'scan' ? scanStorageWaste(options)
          : cleanStorageItems(args.itemIds as string[], { ...options, dryRun: args.dryRun === true });
        break;
      }
      case 'app_session_taxonomy': {
        validateInput(args, { action: 'string' }, ['action']);
        const taxonomyRes = await controlTaxonomy(dataDir, args, searchService);
        // 附加项目友好名称映射，供设置页分区列表与归类规则展示可读项目名。
        const projectLabels: Record<string, string> = {};
        const labelRanks = new Map<string, number>();
        for (const row of analyticsService.readSummariesMap().values()) {
          const pid = (row.projectId || '').trim();
          if (!pid) continue;
          const wsPath = row.workspacePaths?.find((value) => value.trim())?.trim() || '';
          const dirName = wsPath ? basename(wsPath) : '';
          const label = (row.projectLabel || '').trim();
          const rank = label ? (label !== dirName ? 2 : 1) : 0;
          if ((label || dirName) && (!Object.hasOwn(projectLabels, pid) || rank > (labelRanks.get(pid) ?? -1))) {
            projectLabels[pid] = label || dirName;
            labelRanks.set(pid, rank);
          }
        }
        result = { ...taxonomyRes, projectLabels };
        break;
      }
      case 'app_snippets_control':
        validateInput(args, { action: 'string' }, ['action']);
        result = controlSnippets(dataDir, args); break;
      default: throw new Error('未知内部工具');
    }
    const failed = 'ok' in result && result.ok === false;
    return { content: [{ type: 'text' as const, text: failed ? 'failed' : 'ok' }], structuredContent: result, isError: failed };
  } catch (err) {
    const error = redactSecrets(err instanceof Error ? err.message : String(err));
    return { content: [{ type: 'text' as const, text: error }], structuredContent: { ok: false, error }, isError: true };
  }
}

if (IS_INTERNAL_WORKER) {
  // Prism 内部后台 CLI Worker 模式下零工具、零资源空桩，杜绝把 18+ MCP Schema 注入命名/桌宠/摘要上下文
  startStdioMcpServer({
    serverInfo: { name: 'agy-prism-suite-stub', version: PLUGIN_VERSION },
    listTools: () => [],
    listResources: () => [],
    readResource: async (uri: string) => {
      throw new Error(`Resource unavailable in internal worker mode: ${uri}`);
    },
    callTool: async (name: string) => ({
      content: [{ type: 'text', text: `Tool ${name} disabled inside internal Prism worker.` }],
      isError: true
    })
  });
} else {
startStdioMcpServer({
  serverInfo: { name: 'agy-prism-suite', version: PLUGIN_VERSION },
  listTools: () => TOOLS,
  listResources: () => RESOURCES,
  readResource: async (uri: string) => {
    if (uri !== APP_URI) {
      throw new Error(`Unknown resource URI: ${uri}`);
    }
    const htmlPath = resolveAppHtmlPath();
    const info = statSync(htmlPath);
    const stamp = `${info.mtimeMs}:${info.size}`;
    if (appHtmlCache?.path !== htmlPath || appHtmlCache.stamp !== stamp) {
      appHtmlCache = { path: htmlPath, stamp, html: readFileSync(htmlPath, 'utf8') };
    }
    return {
      uri: APP_URI,
      mimeType: 'text/html;profile=mcp-app',
      text: appHtmlCache.html,
      _meta: { ui: { prefersBorder: false } }
    };
  },
  callTool: async (name: string, args: Record<string, unknown>) => {
    if (['app_storage_audit', 'app_session_taxonomy', 'app_snippets_control'].includes(name)) {
      return handleStageTools(name, args);
    }
    switch (name) {
      case 'open_prism_dashboard': {
        const tab = typeof args.tab === 'string' ? args.tab : 'overview';
        const overview = await buildOverview('dashboard', { activeTab: tab });
        const uiLocale = resolvePluginUiLocale(overview.settings.localization);
        return {
          content: [{ type: 'text', text: formatQuotaSummaryText(overview.quota, uiLocale) }],
          structuredContent: overview
        };
      }
      case 'app_get_overview': {
        const mode: 'monitor' | 'dashboard' = args.mode === 'monitor' ? 'monitor' : 'dashboard';
        const cid = typeof args.conversationId === 'string' && isSafeConversationId(args.conversationId) ? args.conversationId.trim() : undefined;
        const overview = await buildOverview(mode, {
          forceRefresh: Boolean(args.forceRefresh),
          conversationId: cid,
          activeTab: typeof args.activeTab === 'string' ? args.activeTab : undefined,
          includeDiagnostics: args.includeDiagnostics === true
        });
        return {
          content: [{ type: 'text', text: 'ok' }],
          structuredContent: overview
        };
      }
      case 'app_get_quota': {
        const settings = loadSettings(dataDir);
        const quota = await getQuotaForSettings(settings, Boolean(args.forceRefresh));
        return {
          content: [{ type: 'text', text: quota.state }],
          structuredContent: quota
        };
      }
      case 'app_get_analytics': {
        // 停用后不扫描历史日志；旧客户端主动请求也得到明确的空数据。
        if (loadSettings(dataDir).modules.usageDashboard === false) {
          return {
            content: [{ type: 'text', text: 'usage_dashboard_disabled' }],
            structuredContent: { richUsage: null, detailedUsage: null }
          };
        }
        const range: UsageTimeRange =
          args.range === 'today' || args.range === '7d' || args.range === '30d' || args.range === 'all'
            ? args.range
            : '30d';
        const maxSessions = typeof args.maxSessions === 'number' ? Math.min(300, Math.max(20, args.maxSessions)) : 180;
        const richUsage = analyticsService.getRichUsageDashboard(range, 160);
        // 兼容旧客户端顶层统计字段，数据只聚合一次；完整明细仅在显式请求时读取。
        const sessionCounts = richUsage as typeof richUsage & { desktopSessions?: number; cliSessions?: number };
        const detailedUsage = args.includeDetailedUsage === true
          ? analyticsService.getDetailedUsageBundle(Math.max(maxSessions, 220), 140) : null;
        const baseHeatmap = richUsage.heatmap53w ?? richUsage.heatmap ?? [];
        // 兼容旧客户端固定 53 周（371 天）顶层 heatmap 契约，不影响 richUsage.heatmap53w 的周日对齐周历
        const compatHeatmap = (() => {
          if (baseHeatmap.length >= 371) return baseHeatmap.slice(-371);
          const missing = 371 - baseHeatmap.length;
          const anchor = baseHeatmap[0]?.date ? new Date(`${baseHeatmap[0].date}T00:00:00`) : new Date();
          anchor.setHours(0, 0, 0, 0);
          const pad = [];
          for (let i = missing; i >= 1; i--) {
            const d = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - i);
            const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            pad.push({ date, tokens: 0, requests: 0, costUsd: 0, level: 0 as const });
          }
          return [...pad, ...baseHeatmap];
        })();
        return {
          content: [{ type: 'text', text: `scanned ${richUsage.scannedSessions} sessions (${range})` }],
          structuredContent: { ...richUsage, desktopSessions: sessionCounts.desktopSessions ?? 0,
            cliSessions: sessionCounts.cliSessions ?? 0, avgTtftMs: richUsage.avgTtftMs ?? null,
            heatmap: compatHeatmap, detailedUsage, richUsage }
        };
      }
      case 'app_trigger_compact': {
        const settings = loadSettings(dataDir);
        const uiLocale = resolvePluginUiLocale(settings.localization);
        const l2Status = readLayer2Status(settings.layer2Cdp.enabled, uiLocale);
        if (!settings.layer2Cdp.enabled || l2Status.state !== 'connected') {
          return {
            content: [{ type: 'text', text: 'desktop_not_connected' }],
            structuredContent: {
              ok: false,
              dispatched: false,
              reason: pickLocaleText(
                uiLocale,
                '桌面增强未连接，请复制 /compact 到输入框发送或在偏好设置开启桌面增强',
                'Desktop enhancement not connected. Copy /compact into the composer or enable Layer 2 in Preferences.'
              )
            }
          };
        }
        try {
          mkdirSync(dataDir, { recursive: true });
          const actionPath = join(dataDir, 'host-action.json');
          const tmpPath = `${actionPath}.${process.pid}.${randomUUID()}.tmp`;
          const nowMs = Date.now();
          // 使用与 sidecar 消费端一致的 type/ts 字段并原子替换，避免轮询读到半截 JSON
          try {
            writeFileSync(
              tmpPath,
              JSON.stringify({
                id: `${nowMs}-${Math.random().toString(36).slice(2, 8)}`,
                type: 'compact',
                conversationId: typeof args.conversationId === 'string' ? args.conversationId : '',
                ts: nowMs
              }),
              { encoding: 'utf8', mode: 0o600, flag: 'wx' }
            );
            renameSync(tmpPath, actionPath);
          } catch (writeErr) {
            try { unlinkSync(tmpPath); } catch { /* 临时文件尚未创建或已替换 */ }
            throw writeErr;
          }
          return {
            content: [{ type: 'text', text: 'dispatched' }],
            structuredContent: {
              ok: true,
              dispatched: true,
              message: pickLocaleText(uiLocale, '已向主窗口发送安全压缩指令 /compact', 'Dispatched /compact command to the main window')
            }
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
        const uiLocale = resolvePluginUiLocale(loadSettings(dataDir).localization);
        const res = await triggerHostRelaunchForCdp({
          dataDir,
          reason: 'manual',
          requireAncestorMatch: false,
          locale: uiLocale
        });
        return {
          content: [{ type: 'text', text: res.message }],
          structuredContent: res,
          isError: !res.ok
        };
      }
      case 'app_settings': {
        const action = args.action === 'update' ? 'update' : 'get';
        const patchObj = action === 'update' && args.patch && typeof args.patch === 'object' && !Array.isArray(args.patch)
          ? (args.patch as Record<string, unknown>)
          : null;
        const settings = patchObj ? saveSettings(dataDir, patchObj) : loadSettings(dataDir);
        const fastPatch = patchObj?.fastSuite && typeof patchObj.fastSuite === 'object' && !Array.isArray(patchObj.fastSuite)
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
            ...(action === 'get' || (patchObj && 'fastSuite' in patchObj)
              ? { agyFastUpstream: readAgyFastUpstreamState(pluginRoot) } : {}),
            ...(action === 'get' || (patchObj && 'localization' in patchObj) ? {
              localizationInfo: buildLocalizationOverviewInfo(dataDir),
              activeCustomLocalePack: settings.localization.enabled
                ? loadActiveCustomLocalePack(dataDir, settings.localization.locale) : null
            } : {})
          }
        };
      }
      case 'app_locale_control': {
        const action = typeof args.action === 'string' ? args.action : 'list';
        if (action !== 'list' && action !== 'export_template') {
          const error = `Unknown locale action: ${action}`;
          return { content: [{ type: 'text', text: error }], structuredContent: { ok: false, error }, isError: true };
        }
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
        return { content: [{ type: 'text', text: `Unknown action: ${action}` }], structuredContent: { ok: false, error: `Unknown action: ${action}` }, isError: true };
      }
      case 'app_title_control': {
        const action = typeof args.action === 'string' ? args.action : '';
        const cid = typeof args.conversationId === 'string' ? args.conversationId.trim() : '';
        if (!['lock', 'unlock', 'preview', 'apply'].includes(action)) {
          const error = `非法的标题控制 action：${action || '(empty)'}`;
          return { content: [{ type: 'text', text: error }], structuredContent: { ok: false, error }, isError: true };
        }
        if (!cid || !isSafeConversationId(cid)) {
          const error = cid ? '非法的 conversationId' : '缺少 conversationId';
          return { content: [{ type: 'text', text: error }], structuredContent: { ok: false, error }, isError: true };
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
        const overrideRuleMode: AutoTitleRuleMode | undefined =
          args.ruleMode === 'preset' || args.ruleMode === 'custom' ? args.ruleMode : undefined;
        const overrideRulePreset: AutoTitleRulePresetId | undefined = isAutoTitleRulePresetId(args.rulePreset)
          ? args.rulePreset
          : undefined;
        const res = await runAutoTitleWorker({
          dataDir,
          conversationId: cid,
          previewOnly: action === 'preview',
          forceApply: action === 'apply',
          overrideModel: typeof args.model === 'string' && args.model.trim() ? args.model.trim() : undefined,
          overrideEffort,
          overrideRuleMode,
          overrideRulePreset,
          overrideCustomPrompt: typeof args.customPrompt === 'string' ? args.customPrompt : undefined
        });
        return {
          content: [{ type: 'text', text: res.title || res.status }],
          structuredContent: res,
          isError: !res.ok
        };
      }
      case 'app_test_notification': {
        const settings = loadSettings(dataDir);
        const uiLocale = resolvePluginUiLocale(settings.localization);
        const res = await dispatchNotification(
          dataDir,
          settings.notifications,
          {
            kind: 'test',
            title: pickLocaleText(uiLocale, 'Agy Prism Suite 异步通知联调', 'Agy Prism Suite Notification Test'),
            body: pickLocaleText(
              uiLocale,
              '这是一条来自本机 Agy Prism Suite 的脱敏测试通知，验证通道连通正常。',
              'Redacted test notification from local Agy Prism Suite confirming channel delivery.'
            ),
            modelName: 'Prism Notify',
            locale: uiLocale
          },
          {
            forceSound: Boolean(args.forceSound),
            forceOs: Boolean(args.forceOs),
            forceWebhook: Boolean(args.forceWebhook)
          }
        );
        return {
          content: [{ type: 'text', text: 'test_dispatched' }],
          structuredContent: { ok: true, result: res }
        };
      }
      case 'app_cli_hud_control': {
        const action = typeof args.action === 'string' ? args.action : 'status';
        const uiLocale = resolvePluginUiLocale(loadSettings(dataDir).localization);
        if (!['status', 'wire', 'unwire'].includes(action)) {
          const error = `Unknown CLI HUD action: ${action}`;
          return { content: [{ type: 'text', text: error }], structuredContent: { ok: false, error }, isError: true };
        }
        if (action === 'wire') {
          const res = wireCliStatusLine(pluginRoot, dataDir, { locale: uiLocale });
          return { content: [{ type: 'text', text: res.message }], structuredContent: res, isError: !res.ok };
        }
        if (action === 'unwire') {
          const res = unwireCliStatusLine(pluginRoot, { locale: uiLocale });
          return { content: [{ type: 'text', text: res.message }], structuredContent: res, isError: !res.ok };
        }
        const state = readCliStatusLineState(pluginRoot);
        return { content: [{ type: 'text', text: state.wiredToPrism ? 'wired' : 'not_wired' }], structuredContent: { ok: true, state } };
      }
      case 'app_settings_backup': {
        const action = typeof args.action === 'string' ? args.action : 'export';
        const uiLocale = resolvePluginUiLocale(loadSettings(dataDir).localization);
        if (action === 'export') {
          const mode = args.mode === 'full' ? 'full' : 'sanitized';
          const saveToFile = args.saveToFile === true;
          const res = exportConfigBackup(dataDir, { mode, saveToFile });
          return { content: [{ type: 'text', text: 'exported' }], structuredContent: res };
        }
        if (action === 'list_backups') {
          const backups = listConfigBackups(dataDir);
          return { content: [{ type: 'text', text: `backups=${backups.length}` }], structuredContent: { ok: true, backups } };
        }
        if (action === 'copy_backup') {
          let text = typeof args.rawJson === 'string' ? args.rawJson : '';
          if (!text && typeof args.backupFileName === 'string' && args.backupFileName.trim()) {
            const loaded = readBackupFromLocalFile(dataDir, args.backupFileName);
            if (!loaded.ok) {
              return { content: [{ type: 'text', text: loaded.error }], structuredContent: loaded, isError: true };
            }
            text = loaded.rawJson;
          }
          const res = copyTextToSystemClipboard(text, uiLocale);
          return { content: [{ type: 'text', text: res.message }], structuredContent: res, isError: !res.ok };
        }
        if (action === 'reveal_backup') {
          const backupFileName = typeof args.backupFileName === 'string' ? args.backupFileName : undefined;
          const resolved = resolveLocalBackupTarget(dataDir, backupFileName);
          if (!resolved.ok) {
            return { content: [{ type: 'text', text: resolved.error }], structuredContent: resolved, isError: true };
          }
          const res = await executeLocalFileAction({
            filePath: resolved.targetPath,
            action: resolved.isFile ? 'reveal' : 'default',
            locale: uiLocale
          });
          return {
            content: [{ type: 'text', text: res.message }],
            structuredContent: { ...res, targetPath: resolved.targetPath },
            isError: !res.ok
          };
        }
        if (action === 'import') {
          const rawJson = typeof args.rawJson === 'string' ? args.rawJson : '';
          const backupFileName = typeof args.backupFileName === 'string' ? args.backupFileName : '';
          const restoreSecrets = args.restoreSecrets === true;
          const res = importConfigBackup(dataDir, { rawJson, backupFileName, restoreSecrets });
          return { content: [{ type: 'text', text: res.ok ? 'imported' : (res.error || 'failed') }], structuredContent: res, isError: !res.ok };
        }
        if (action === 'apply_preset') {
          const preset = getScenePreset(typeof args.presetId === 'string' ? args.presetId : '');
          if (!preset) {
            return {
              content: [{ type: 'text', text: 'invalid preset' }],
              structuredContent: { ok: false, error: pickLocaleText(uiLocale, '无效的场景预设 ID', 'Invalid scene preset ID') },
              isError: true
            };
          }
          const updated = saveSettings(dataDir, preset.patch);
          return {
            content: [{ type: 'text', text: `applied ${preset.id}` }],
            structuredContent: { ok: true, presetId: preset.id, title: preset.title, settings: updated }
          };
        }
        const error = `Unknown backup action: ${action}`;
        return { content: [{ type: 'text', text: error }], structuredContent: { ok: false, error }, isError: true };
      }
      case 'app_plugin_update': {
        const action = typeof args.action === 'string' ? args.action : 'status';
        const settings = loadSettings(dataDir);
        const uiLocale = resolvePluginUiLocale(settings.localization);
        const requestedChannel: PluginUpdateChannel =
          args.channel === 'main' ? 'main' : args.channel === 'release' ? 'release' : settings.updates.channel;
        if (action === 'status') {
          const state = readPluginUpdateState(pluginRoot, settings);
          return {
            content: [{ type: 'text', text: `v${state.currentVersion} (${state.installMode})` }],
            structuredContent: { ok: true, state }
          };
        }
        if (action === 'set_channel') {
          const nextChannel: PluginUpdateChannel = args.channel === 'main' ? 'main' : 'release';
          const updated = saveSettings(dataDir, { updates: { channel: nextChannel } });
          lastPluginUpdateCheck = null;
          const state = readPluginUpdateState(pluginRoot, updated);
          return {
            content: [{ type: 'text', text: `channel=${nextChannel}` }],
            structuredContent: { ok: true, channel: nextChannel, settings: updated, state }
          };
        }
        if (action === 'check_update') {
          const res = await checkPluginUpdate(pluginRoot, {
            channel: requestedChannel,
            settings
          });
          if (res.ok) lastPluginUpdateCheck = res;
          return {
            content: [{ type: 'text', text: res.ok ? (res.hasUpdate ? `update:${res.latestVersion}` : `latest:${res.currentVersion}`) : (res.error || 'check_failed') }],
            structuredContent: res,
            isError: !res.ok
          };
        }
        if (action === 'apply_update') {
          const localNow = readPluginUpdateState(pluginRoot, settings);
          const reusableCheck =
            lastPluginUpdateCheck &&
            lastPluginUpdateCheck.ok &&
            lastPluginUpdateCheck.channel === requestedChannel &&
            lastPluginUpdateCheck.repoUrl === localNow.repoUrl &&
            lastPluginUpdateCheck.currentVersion === localNow.currentVersion &&
            lastPluginUpdateCheck.currentCommit === localNow.currentCommit &&
            Date.now() - lastPluginUpdateCheck.checkedAtMs < 5 * 60_000
              ? lastPluginUpdateCheck
              : undefined;
          const res = await applyPluginUpdate(pluginRoot, {
            channel: requestedChannel,
            settings,
            checkSnapshot: reusableCheck
          });
          if (res.ok) lastPluginUpdateCheck = null;
          return {
            content: [{ type: 'text', text: res.ok ? res.message : (res.error || 'update_failed') }],
            structuredContent: res,
            isError: !res.ok
          };
        }
        if (action === 'open_url') {
          const targetUrl = typeof args.url === 'string' && args.url.trim() ? args.url.trim() : settings.updates.repoUrl;
          const res = await openExternalUrl(targetUrl, settings.updates.repoUrl, uiLocale);
          return {
            content: [{ type: 'text', text: res.message }],
            structuredContent: res,
            isError: !res.ok
          };
        }
        if (action === 'copy_url') {
          const targetUrl = typeof args.url === 'string' && args.url.trim() ? args.url.trim() : settings.updates.repoUrl;
          if (!isAllowedRepoExternalUrl(targetUrl, settings.updates.repoUrl)) {
            const error = pickLocaleText(
              uiLocale,
              '安全拦截：仅允许复制当前项目官方 GitHub 仓库链接',
              'Security block: only official GitHub repository links can be copied'
            );
            return { content: [{ type: 'text', text: error }], structuredContent: { ok: false, message: error }, isError: true };
          }
          const res = copyTextToSystemClipboard(targetUrl, uiLocale);
          return {
            content: [{ type: 'text', text: res.message }],
            structuredContent: { ...res, url: targetUrl },
            isError: !res.ok
          };
        }
        const error = `Unknown plugin update action: ${action}`;
        return { content: [{ type: 'text', text: error }], structuredContent: { ok: false, error }, isError: true };
      }
      case 'app_conflict_doctor': {
        const uiLocale = resolvePluginUiLocale(loadSettings(dataDir).localization);
        const workspaceDir = typeof args.workspaceDir === 'string' && args.workspaceDir.trim() ? args.workspaceDir.trim() : undefined;
        const report = getConflictDoctor(workspaceDir || resolvePreferredWorkspaceDir(), args.forceRefresh === true, uiLocale);
        return {
          content: [{ type: 'text', text: `conflicts=${report.conflicts.length}, skills=${report.skillFootprint.totalSkills}` }],
          structuredContent: { ok: true, report }
        };
      }
      case 'app_burn_audit': {
        const uiLocale = resolvePluginUiLocale(loadSettings(dataDir).localization);
        const rawRange = typeof args.range === 'string' ? args.range : '30d';
        const range: UsageTimeRange =
          rawRange === 'today' || rawRange === '7d' || rawRange === '30d' || rawRange === 'all' ? rawRange : '30d';
        const workspaceDir = typeof args.workspaceDir === 'string' && args.workspaceDir.trim() ? args.workspaceDir.trim() : undefined;
        const report = getBurnAudit(range, workspaceDir || resolvePreferredWorkspaceDir(), args.forceRefresh === true, uiLocale);
        return {
          content: [
            {
              type: 'text',
              text: `range=${report.range}, over200k=${report.over200kTokenSharePercent}%, compactions=${report.compactionCount}, customAgentRisk=${report.customAgentRisk.status}`
            }
          ],
          structuredContent: { ok: true, report }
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
        if (name === 'prism_batch_search') return handleBatchSearch(args, { outputCompressionEnabled: settings.performance.outputCompressionEnabled });
        if (name === 'prism_quick_outline') return handleQuickOutline(args);
        if (name === 'prism_read_slices') return handleReadSlices(args);
        if (name === 'prism_apply_edits') return handleApplyEdits(args);
        return handleRunChecks(args, { outputCompressionEnabled: settings.performance.outputCompressionEnabled });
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
}
