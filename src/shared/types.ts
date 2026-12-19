import type { LocalePack, LocaleSummaryItem, ReservedLocaleSlot } from '../i18n/types.js';

export type PrismThemeMode =
  | 'obsidian'
  | 'pine'
  | 'aurora'
  | 'nord'
  | 'mocha'
  | 'rose-pine'
  | 'tokyo'
  | 'one-dark'
  | 'github-dark'
  | 'mono-dark'
  | 'crystal'
  | 'paper'
  | 'latte'
  | 'dawn'
  | 'sage'
  | 'github-light'
  | 'snow'
  | 'solarized-light'
  | 'stone-light'
  | 'mono-light'
  | 'host';
export type PrismMotionLevel = 'full' | 'subtle' | 'off';
export type PrismAccentPreset = 'prism' | 'iris' | 'amber' | 'cobalt' | 'mono' | 'model';
/** 三档同心圆角阶梯：锐利 / 均衡（默认） / 柔和 */
export type PrismCornerStyle = 'sharp' | 'balanced' | 'soft';
/** 四档光学氛围强度：0% 关闭 / 35% 克制 / 70% 推荐 / 100% 充盈 */
export type PrismAmbientIntensity = 0 | 35 | 70 | 100;
/** 用户气泡精修风格：经典轻烟熏 / 棱镜镂空细边 / 极光微晕 */
export type PrismBubbleStyle = 'subtle' | 'prism' | 'aurora';
/** 合规轻量化光学壁纸氛围预设 */
export type PrismWallpaperPreset = 'none' | 'nebula' | 'glacier' | 'ember' | 'mist';
export type PrismAuroraPlacement = 'composer' | 'conversation_bottom' | 'both';
export type PrismAuroraColorPreset =
  | 'follow'
  | 'aurora'
  | 'sunset'
  | 'cyber'
  | 'ocean'
  | 'sakura'
  | 'emerald'
  | 'nebula'
  | 'prism_rainbow'
  | 'custom';
export type MascotSpecies =
  | 'prism-sprite'
  | 'quantum-fox'
  | 'astro-owl'
  | 'crystal-slime'
  | 'nebula-cat'
  | 'cyber-shiba'
  | 'aurora-dragon'
  | 'star-bunny'
  | 'quad-star';

export type FastToolLoadingMode = 'eager' | 'lazy';
export type FastEditsFormatMode = 'auto' | 'array' | 'string';
export type FastUpstreamChannel = 'release' | 'main';
export type PluginUpdateChannel = 'release' | 'main';
export type PluginInstallMode = 'git-link' | 'git-copy' | 'release-copy' | 'unknown';

export interface AgyCliSettings {
  /** 用户是否已推迟启动/进入面板时的缺失 agy CLI 安装引导弹窗 */
  installPromptDeferred: boolean;
  /** 最近一次推迟提示的时间戳（毫秒，0 表示未推迟） */
  deferredAtMs: number;
}

export type CodexSandboxMode = 'inherit' | 'read-only' | 'workspace-write' | 'danger-full-access';
export type CodexApprovalPolicy = 'inherit' | 'on-request' | 'never';
export type CodexReasoningEffort = 'inherit' | 'low' | 'medium' | 'high' | 'xhigh' | 'max' | 'ultra' | 'persistent';

export interface CodexModelOption {
  id: string;
  displayName: string;
  description?: string;
  isDefault?: boolean;
  defaultEffort?: string;
  supportedEfforts: string[];
}

export interface CodexBridgeSettings {
  enabled: boolean;
  /** 可选自定义 codex 可执行文件路径；留空自动探测本机安装 */
  binaryPath: string;
  /** 留空沿用 ~/.codex/config.toml 默认模型 */
  defaultModel: string;
  /** inherit 表示沿用 ~/.codex/config.toml 推理强度 */
  defaultEffort: CodexReasoningEffort;
  /** inherit 表示沿用 ~/.codex/config.toml 沙箱策略 */
  defaultSandbox: CodexSandboxMode;
  /** inherit 表示沿用 ~/.codex/config.toml 审批策略 */
  defaultApprovalPolicy: CodexApprovalPolicy;
  /** 精简子代理启动：按次通过只读参数关闭桌面端 MCP 服务器、插件与记忆读写，失败自动回退标准模式 */
  slimRuntime: boolean;
  /** 默认采用临时线程（ephemeral: true），避免子任务刷满本机 Codex 桌面端历史列表 */
  ephemeralThreads: boolean;
  /** 单次等待上限（秒，60..1800） */
  waitTimeoutSec: number;
  /** 静默无事件看门狗（秒，60..900） */
  idleTimeoutSec: number;
  /** 本地保留的最大历史运行条数（10..200） */
  maxHistoryRuns: number;
}

export type CodexRunStatus =
  | 'starting'
  | 'running'
  | 'waiting_approval'
  | 'completed'
  | 'failed'
  | 'interrupted';

export type CodexTimelineItemKind =
  | 'reasoning'
  | 'plan'
  | 'command'
  | 'file_change'
  | 'message'
  | 'tool'
  | 'steer'
  | 'approval'
  | 'error';

export interface CodexFileChangeEntry {
  path: string;
  kind: 'add' | 'delete' | 'update';
  movePath?: string | null;
  diff: string;
}

export interface CodexCommandActionSummary {
  type: 'read' | 'listFiles' | 'search' | 'unknown';
  path?: string | null;
  name?: string | null;
  query?: string | null;
  command?: string;
}

export interface CodexCollabSummary {
  tool: string;
  receiverThreadIds?: string[];
  agentCount?: number;
  runningCount?: number;
  completedCount?: number;
  erroredCount?: number;
  prompt?: string | null;
}

export interface CodexTimelineItem {
  id: string;
  kind: CodexTimelineItemKind;
  status: 'running' | 'completed' | 'failed' | 'declined';
  title: string;
  text: string;
  phase?: 'commentary' | 'final_answer' | string | null;
  command?: string;
  commandActions?: CodexCommandActionSummary[];
  toolKind?: 'mcp' | 'web_search' | 'collab' | 'dynamic' | null;
  webSearchActionType?: 'search' | 'openPage' | 'findInPage' | 'other' | null;
  collab?: CodexCollabSummary | null;
  cwd?: string;
  output?: string;
  outputTruncated?: boolean;
  exitCode?: number | null;
  durationMs?: number | null;
  files?: CodexFileChangeEntry[];
  startedAtMs: number;
  updatedAtMs: number;
  completedAtMs?: number | null;
}

export interface CodexPlanStepItem {
  step: string;
  status: 'pending' | 'inProgress' | 'completed' | string;
}

export interface CodexPendingApproval {
  approvalId: string;
  kind: 'command' | 'file_change' | 'user_input';
  itemId: string;
  command?: string | null;
  cwd?: string | null;
  reason?: string | null;
  grantRoot?: string | null;
  questions?: Array<{ id: string; header?: string; question: string; options?: Array<{ label: string; description?: string }> }>;
  startedAtMs: number;
}

export interface CodexTokenUsage {
  totalTokens: number;
  inputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  reasoningOutputTokens: number;
  modelContextWindow?: number | null;
}

export interface CodexBinaryStatus {
  available: boolean;
  binaryPath: string;
  version: string;
  codexHome: string;
  connected: boolean;
  error?: string;
}

export interface CodexRunSummary {
  runId: string;
  threadId: string;
  turnId: string | null;
  parentRunId?: string | null;
  conversationId?: string | null;
  title: string;
  prompt: string;
  cwd: string;
  status: CodexRunStatus;
  model: string;
  effort: string;
  sandbox: string;
  approvalPolicy: string;
  startedAtMs: number;
  updatedAtMs: number;
  completedAtMs: number | null;
  lastEventSeq: number;
  commandCount: number;
  changedFilesCount: number;
  changedFiles: string[];
  hasPendingApproval: boolean;
  tokenUsage: CodexTokenUsage | null;
  finalPreview: string;
  errorMessage?: string | null;
}

export interface CodexRunSnapshot extends CodexRunSummary {
  planExplanation: string | null;
  planSteps: CodexPlanStepItem[];
  items: CodexTimelineItem[];
  unifiedDiff: string;
  finalMessage: string;
  pendingApproval: CodexPendingApproval | null;
}

export interface PluginUpdateSettings {
  channel: PluginUpdateChannel;
  repoUrl: string;
  /** 是否开启定期自动检查插件新版本并给出温和提示（绝不静默下载或覆盖本地文件） */
  autoCheck: boolean;
  /** 用户已选择「忽略此版本」的目标版本标识（发布更新版本后会自动重新提示） */
  dismissedVersion: string;
}

/** 用于宿主 Toast、首页工作台胶囊与看板横幅的轻量新版本提示摘要。 */
export interface PluginUpdateNotice {
  channel: PluginUpdateChannel;
  versionId: string;
  currentVersion: string;
  latestVersion: string;
  latestTag: string;
  latestCommit?: string;
  aheadCount: number;
  releaseUrl: string;
  canOneClickUpdate: boolean;
  checkedAtMs: number;
  highlights: string[];
}

export interface PluginUpdateEntry {
  version: string;
  tag: string;
  title: string;
  publishedAt: string;
  body: string;
  highlights: string[];
  url: string;
  source: 'github-release' | 'changelog' | 'git-commits';
}

export interface PluginUpdateState {
  currentVersion: string;
  currentCommit: string;
  repoUrl: string;
  releasesUrl: string;
  issuesUrl: string;
  channel: PluginUpdateChannel;
  installMode: PluginInstallMode;
  pluginRoot: string;
  sourceRoot: string;
  gitDirty: boolean;
  gitBranch: string;
  canOneClickUpdate: boolean;
  blockReason?: string;
  localChangelogPreview: string[];
}

export interface PluginUpdateCheckResult {
  ok: boolean;
  checkedAtMs: number;
  channel: PluginUpdateChannel;
  repoUrl: string;
  currentVersion: string;
  currentCommit: string;
  latestVersion: string;
  latestTag: string;
  latestCommit: string;
  hasUpdate: boolean;
  aheadCount: number;
  installMode: PluginInstallMode;
  gitDirty: boolean;
  gitDirtyCount?: number;
  canOneClickUpdate: boolean;
  canForceUpdate?: boolean;
  blockReason?: string;
  notesSource: 'github-release' | 'changelog' | 'git-commits' | 'none';
  entries: PluginUpdateEntry[];
  summaryMarkdown: string;
  releaseUrl: string;
  assetUrl?: string;
  checksumUrl?: string;
  fallbackNotice?: string;
  error?: string;
}

export interface PluginUpdateApplyResult {
  ok: boolean;
  appliedAtMs: number;
  strategy: 'git-pull' | 'git-force-reset' | 'git-copy-sync' | 'release-archive' | 'noop';
  forced?: boolean;
  backupRef?: string;
  previousVersion: string;
  newVersion: string;
  previousCommit: string;
  newCommit: string;
  installMode: PluginInstallMode;
  needsRestart: boolean;
  refreshedServers: string[];
  message: string;
  steps: string[];
  error?: string;
}
export type AutoTitleEffort = 'low' | 'medium' | 'high' | 'xhigh';
export type AutoTitleRuleMode = 'preset' | 'custom';
export type AutoTitleRulePresetId =
  | 'concise'
  | 'topic-first'
  | 'tag-lite'
  | 'ultra-short'
  | 'issue-anchor'
  | 'legacy-emoji';
export type QuickSwitcherShortcut = 'mod+shift+k' | 'mod+k' | 'alt+space';

export interface LocalizationSettings {
  enabled: boolean;
  locale: string;
  translateHostUi: boolean;
  translatePluginUi: boolean;
}

export interface LocalizationOverviewInfo {
  localesDir: string;
  available: LocaleSummaryItem[];
  reservedFuture: ReservedLocaleSlot[];
}

export interface AutoTitleSettings {
  enabled: boolean;
  model: string;
  effort: AutoTitleEffort;
  /** 首次自动重命名成功后固定标题，后续对话不再自动修改（仍支持手动重命名或强制重新应用） */
  renameOnce: boolean;
  respectManualRename: boolean;
  avoidSiblingDuplicate: boolean;
  ruleMode: AutoTitleRuleMode;
  rulePreset: AutoTitleRulePresetId;
  customPrompt: string;
}

export interface AutoTitleUsageStats {
  totalCalls: number;
  renamedCount: number;
  keptCount: number;
  errorCount: number;
  lastRunAtMs: number | null;
  lastModel: string;
  lastEffort: AutoTitleEffort;
  lastRuleMode: 'default' | 'preset' | 'custom';
  lastRulePreset?: AutoTitleRulePresetId;
}

export interface FastSuiteToolsConfig {
  batchSearch: boolean;
  applyEdits: boolean;
  quickOutline: boolean;
  readSlices: boolean;
  runChecks: boolean;
}

export interface FastSuiteSettings {
  enabled: boolean;
  sessionSnapshot: boolean;
  toolLoading: FastToolLoadingMode;
  editsFormat: FastEditsFormatMode;
  upstreamRepo: string;
  upstreamChannel: FastUpstreamChannel;
  tools: FastSuiteToolsConfig;
}

export interface AgyFastUpstreamState {
  installed: boolean;
  repoUrl: string;
  channel: FastUpstreamChannel;
  version: string;
  commit: string;
  syncedAtMs: number | null;
  filesReady: boolean;
  missingFiles: string[];
}

export interface AgyFastCacheMissAttribution {
  total: number;
  planModeSwitch: number;
  modelSwitch: number;
  errorRetry: number;
  activeSlowGap: number;
  idleOrWaitGap: number;
  asyncWakeupFast: number;
  fastReplicaOrPrefixMiss: number;
  compactionResets: number;
  contextDilutionTurns: number;
  sustainedCollapseRuns: number;
  sustainedCollapseTurns: number;
  maxConsecutiveMisses: number;
}

export interface AgyFastBenchmarkMetrics {
  sessions: number;
  sessionsWithAgyFast: number;
  sessionsWithSnapshot: number;
  llmTurns: number;
  toolTurns: number;
  totalToolCalls: number;
  singleToolTurnRatio: number;
  consecutiveSingleChainsExtraTurns: number;
  activeTimeSec: number;
  llmTimeSec: number;
  streamWaitSec: number;
  toolExecTimeSec: number;
  totalOutputTokens: number;
  effectiveTps: number;
  editFileCalls: number;
  redundantSameTurnEditFileCalls: number;
  runCommandCalls: number;
  readonlySearchRunCommandCalls: number;
  agyFastToolCalls: {
    batch_search: number;
    apply_edits: number;
    read_slices: number;
    quick_outline?: number;
    run_checks: number;
  };
  agyEagerCalls: number;
  agyLazyCalls: number;
  agyCliCalls: number;
  mcpSpillCalls: number;
  agyTruncatedCalls: number;
  agyMaxResultsCappedCalls: number;
  agyErrorCalls: number;
  agyVerifyFailedCalls: number;
  agyUnpairedResultCalls: number;
  agyCorruptedArgCalls: number;
  agyCorruptedArgWastedSec: number;
  agyCorruptedArgWastedOutTokens: number;
  swarmWorkerSessions: number;
  swarmWorkerSessionsWithAgyFast: number;
  multiMcpTurns: number;
  multiSameMcpTurns: number;
  multiDiffMcpTurns: number;
  multiRunCommandTurns: number;
  mediaLoadedCount: number;
  multimodalHighCtxTurns: number;
  avgContextTokens: number;
  over150kContextRatio: number;
  avgCacheHitRate: number;
  over60sGapRatio: number;
  cacheMissAttribution: AgyFastCacheMissAttribution;
  /** agy-fast v0.3.5+ 新增诊断指标 */
  runChecksFullModeCalls?: number;
  runChecksFullModeBuildTestCalls?: number;
  emptyThinkingSummaryRatio?: number;
  estimatedThinkingMedianTokens?: number;
  estimatedThinkingMeanTokens?: number;
  emptySummaryWithHiddenThinkingRatio?: number;
}

export interface AgyFastBenchmarkSplitReport {
  overall: AgyFastBenchmarkMetrics;
  withAgyFast: AgyFastBenchmarkMetrics;
  withoutAgyFast: AgyFastBenchmarkMetrics;
}

export interface AgyFastBenchmarkResult {
  ok: boolean;
  recent: number;
  generatedAtMs: number;
  report?: AgyFastBenchmarkSplitReport | null;
  warning?: string;
  output: string;
  error?: string;
}

export type WebhookProvider =
  | 'generic'
  | 'feishu'
  | 'wecom'
  | 'dingtalk'
  | 'telegram'
  | 'discord'
  | 'bark';

export interface TelemetrySettings {
  cacheTtlEnabled: boolean;
  cacheTtlOverridesSec: Record<string, number>;
  contextXrayEnabled: boolean;
  subagentAggregation: boolean;
  modelConsistencyCheck: boolean;
}

export interface NotificationEventsSettings {
  done: boolean;
  error: boolean;
  waiting: boolean;
  stalled: boolean;
  lowQuota: boolean;
}

export interface NotificationSettings {
  radarEnabled: boolean;
  stalledThresholdSec: number;
  soundEnabled: boolean;
  osNotifyEnabled: boolean;
  webhookEnabled: boolean;
  webhookProvider: WebhookProvider;
  webhookUrl: string;
  events: NotificationEventsSettings;
}

/** 性能优化配置。 */
export interface PerformanceSettings {
  domTurboEnabled: boolean;
  antiScrollJumpEnabled: boolean;
  lowSpecNoBlurMode: boolean;
  /** 临界上下文自动 /compact 守卫（默认关闭，仅空闲且无未发送草稿时触发） */
  autoCompactGuardEnabled?: boolean;
  /** 临界自动压缩触发水位阈值百分比（80..95，默认 85） */
  autoCompactThresholdPercent?: number;
}

/** 桌面交互与空间导航配置。 */
export interface WorkspaceUxSettings {
  quickLookEnabled: boolean;
  /** 行内 path:line 悬停预览，仍受文件快览总开关控制。 */
  pathHoverPreviewEnabled: boolean;
  quickLookSingleClickOpen: boolean;
  quickSwitcherEnabled: boolean;
  quickSwitcherShortcut: QuickSwitcherShortcut;
  sidebarBadgesEnabled: boolean;
  edgeDockEnabled: boolean;
  taxonomyEnabled: boolean;
  /** 分区树覆盖视图，仍受分区与标签总开关控制。 */
  sidebarTreeEnabled: boolean;
  dragDropEnabled: boolean;
  /** 新建 Fork 分支时自动继承父会话的所属分区与标签（默认开启）。 */
  forkInheritTaxonomy: boolean;
  /** 在侧栏分区树中将 Fork 子分支缩进折叠挂载到父会话下方（默认开启）。 */
  sidebarForkTreeEnabled: boolean;
}

export type PrismScenePresetId = 'observe' | 'eco' | 'focus' | 'prism';

/** 桌面增强开关契约；新增细项在旧配置中默认开启。 */
export interface Layer2CdpSettings {
  enabled: boolean;
  autoRelaunchCdp: boolean;
  theme: boolean;
  /** 任务流光特效开关、显示位置、呼吸动效、配色方案与全屏鼠标粒子可分别配置。 */
  composerAurora: boolean;
  auroraPlacement: PrismAuroraPlacement;
  auroraBreathing: boolean;
  auroraColorPreset: PrismAuroraColorPreset;
  auroraCustomColors: string[];
  pointerFx: boolean;
  nativeEffortBar: boolean;
  modelHoldHint: boolean;
  linkInterceptor: boolean;
  vial: boolean;
  mascot: boolean;
  /** 快聊入口与零 Token 后台预热独立于宠物展示。 */
  mascotQuickChat: boolean;
  mascotPrewarm: boolean;
  mascotSpecies: MascotSpecies;
  mascotDuo: boolean;
  mascotRoster: MascotSpecies[];
  mascotModel: string;
  mascotEffort: AutoTitleEffort;
  taskProgress: boolean;
  unreadBadge: boolean;
  codeFold: boolean;
  compactLayout: boolean;
  thoughtSummary: boolean;
  effortSlider: boolean;
  contextMenuBtw: boolean;
  /** 回复底栏单轮耗时与 Token 分项统计微标（紧跟「X 分钟前」右侧，默认开启） */
  turnStats: boolean;
  /** 隐藏 Antigravity v2.38+ 输入框原生语音输入按钮（释放底栏空间，默认关闭） */
  hideVoiceButton?: boolean;
}

export interface PluginSettings {
  version: number;
  appearance: {
    theme: PrismThemeMode;
    motionLevel: PrismMotionLevel;
    accentPreset: PrismAccentPreset;
    cornerStyle: PrismCornerStyle;
    ambientIntensity: PrismAmbientIntensity;
    /** Smoked Obsidian 纯 CSS 宿主组件精修层（零宿主全局容器模糊，独立热切） */
    surfacePolish: boolean;
    /** 用户消息气泡精修风格（需开启 surfacePolish） */
    prismBubbleStyle: PrismBubbleStyle;
    /** 基于 CSS.highlights 的零 DOM 插入五级水墨流式淡入 */
    streamInkFade: boolean;
    /** 合规轻壁纸氛围预设（零宿主全局容器模糊/定位篡改） */
    wallpaperPreset: PrismWallpaperPreset;
    /** 壁纸氛围透明度百分比（0..45） */
    wallpaperOpacity: number;
    /** 输入框极光流光边框粗细（1..4 px，步进 0.5） */
    auroraStrokeWidth: number;
    vialAnimation: boolean;
    compactDensity: boolean;
    /** 对齐 Antigravity v2.38+ 隐私模式：录屏/共享屏幕时隐藏总览与配额快照中的账号邮箱与姓名 */
    hideAccountIdentity: boolean;
  };
  modules: {
    quotaMonitor: boolean;
    usageDashboard: boolean;
    autoTitle: boolean;
    fastTools: boolean;
    sessionSearch: boolean;
    compactRehydrate: boolean;
    codexBridge: boolean;
  };
  autoTitle: AutoTitleSettings;
  fastSuite: FastSuiteSettings;
  codexBridge: CodexBridgeSettings;
  localization: LocalizationSettings;
  defaultModel: {
    enabled: boolean;
    modelLabel: string;
    effort: string;
    elementSymbol: string;
  };
  quota: {
    foregroundIntervalSec: number;
    backgroundIntervalSec: number;
    lowThresholdPercent: number;
  };
  telemetry: TelemetrySettings;
  notifications: NotificationSettings;
  performance: PerformanceSettings;
  workspaceUx: WorkspaceUxSettings;
  updates: PluginUpdateSettings;
  agyCli: AgyCliSettings;
  layer2Cdp: Layer2CdpSettings;
}

/** 按需思考摘要；不保存原始正文。@author wangrong */
export interface ThoughtSummaryResult {
  ok: boolean;
  mode: 'flash' | 'offline';
  cached: boolean;
  redacted: boolean;
  headline: string;
  bullets: string[];
  conclusion: string;
  sourceChars: number;
  durationMs: number;
  error?: string;
}

/** 经过工作区路径牢笼校验的外部打开结果。@author wangrong */
export interface WorkspaceOpenResult {
  ok: boolean;
  rootDir: string;
  relPath: string;
  filePath?: string;
  line?: number;
  blocked?: boolean;
  message: string;
  error?: string;
}

export type QuotaState =
  | 'disabled'
  | 'available'
  | 'low'
  | 'exhausted'
  | 'no_permission'
  | 'stale'
  | 'error'
  | 'unknown';

export interface QuotaBucketItem {
  bucketId: string;
  displayName: string;
  description: string;
  window: '5h' | 'weekly' | string;
  /** 剩余比例（0–1）；服务端省略数据或仅提供计数余额时为 null */
  remainingFraction: number | null;
  /** 剩余百分比（0–100）；服务端省略数据或仅提供计数余额时为 null */
  remainingPercent: number | null;
  /** 计数型配额桶剩余数量（对齐 CLI v1.5.28–1.5.29） */
  remainingAmount?: number | null;
  /** 计数型配额桶总量（若服务端提供） */
  totalAmount?: number | null;
  /** 计数型配额桶可选单位说明 */
  amountUnit?: string;
  resetTime: string | null;
  resetAtMs: number | null;
  pacePercentPerHour: number | null;
  etaExhaustedMs: number | null;
  /** 7 天周配额窗口下的匀速预期剩余百分比（供 UI 绘制 7 天节奏参考刻度） */
  weeklyPaceExpectedPercent?: number | null;
  /** 实际余量减去匀速预期余量的偏差（正值偏充裕，负值偏超速） */
  weeklyPaceDeltaPercent?: number | null;
  state: QuotaState;
}

export interface QuotaGroupItem {
  groupId: string;
  displayName: string;
  description: string;
  buckets: QuotaBucketItem[];
  primaryBucket: QuotaBucketItem | null;
  state: QuotaState;
}

export interface ModelQuotaItem {
  modelId: string;
  label: string;
  tagTitle: string;
  remainingFraction: number | null;
  remainingPercent: number | null;
  remainingAmount?: number | null;
  totalAmount?: number | null;
  amountUnit?: string;
  resetTime: string | null;
  resetAtMs: number | null;
  state: QuotaState;
}

export interface QuotaSnapshot {
  fetchedAtMs: number;
  source: 'env' | 'daemon_file' | 'unavailable';
  lsVersion: string;
  endpointHost: string;
  state: QuotaState;
  errorMessage?: string;
  account: {
    name: string;
    emailMasked: string;
    tier: string;
    planName: string;
    /** 细化识别 Google AI Ultra 5x / 20x 档位 */
    ultraMultiplier?: '5x' | '20x' | null;
    /** v2.39+ 个人账号自带 Gemini API Key（BYOK）生效提示 */
    byokActive?: boolean;
  };
  groups: QuotaGroupItem[];
  models: ModelQuotaItem[];
  nextResetAtMs: number | null;
}

export interface ContextCategoryItem {
  key: string;
  label: string;
  tokens: number;
  percent: number;
  children: Array<{ label: string; tokens: number }>;
}

export interface ConversationTurnSubagentItem {
  conversationId: string;
  role: string;
  modelName: string;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  totalTokens: number;
  generationCount: number;
  estimatedCostUsd: number;
}

export interface ConversationTurnSummary {
  /** 1-based 用户对话轮次序号（按 USER_INPUT 划分） */
  turnIndex: number;
  /** 本轮步骤起止索引（闭区间） */
  startStepIdx: number;
  endStepIdx: number;
  /** 本轮起止精确时间戳（ms） */
  startedAtMs: number | null;
  completedAtMs: number | null;
  /** 端到端总耗时（ms，用户输入到本轮最终回复完成） */
  wallDurationMs: number | null;
  /** 纯模型生成耗时合计（ms，本轮所有 LLM 调用 ttftMs + streamingMs 累加） */
  modelDurationMs: number | null;
  /** 工具执行与等待耗时（ms，wallDurationMs - modelDurationMs） */
  toolAndWaitMs: number | null;
  /** 本轮平均首字延迟（ms）与加权流式吐字速度（tok/s） */
  avgTtftMs: number | null;
  streamingTps: number | null;
  /** 本轮合计消耗（已直接合并本轮派发的子代理 Token） */
  inputTokens: number;
  cacheReadTokens: number;
  totalInputTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  totalTokens: number;
  cacheHitRate: number;
  generationCount: number;
  estimatedCostUsd: number;
  /** 主对话自身消耗（供悬停明细拆解主对话与子代理） */
  mainInputTokens: number;
  mainCacheReadTokens: number;
  mainOutputTokens: number;
  mainThinkingTokens: number;
  mainTotalTokens: number;
  mainGenerationCount: number;
  mainCostUsd: number;
  /** 本轮归属的子代理消耗明细 */
  subagentCount: number;
  subagentInputTokens: number;
  subagentCacheReadTokens: number;
  subagentOutputTokens: number;
  subagentThinkingTokens: number;
  subagentTotalTokens: number;
  subagentGenerationCount: number;
  subagentCostUsd: number;
  subagents?: ConversationTurnSubagentItem[];
  /** 本轮主模型及实际涉及的所有模型 */
  modelName: string;
  models: string[];
  /** 本轮状态（running 时不在回复底栏提前固化显示） */
  status: 'completed' | 'running' | 'error' | 'canceled';
  /** Fork 分叉前继承自父会话的历史轮次标记 */
  inherited?: boolean;
}

export interface SessionTurnPoint {
  idx: number;
  timestampMs: number | null;
  usedTokens: number;
  deltaTokens: number;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  cacheHitRate: number;
  costUsd: number;
  tps: number | null;
  ttftMs: number | null;
  streamingMs: number | null;
  durationMs: number | null;
  modelName: string;
  status?: 'ok' | 'error';
  cacheDropped?: boolean;
}

export interface RequestLogRow {
  timestampMs: number;
  conversationId: string;
  conversationTitle: string;
  source: 'desktop' | 'cli';
  modelName: string;
  inputTokens: number;
  cacheReadTokens: number;
  totalInputTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  cacheHitRate: number;
  costUsd: number;
  ttftMs: number | null;
  streamingMs: number | null;
  durationMs: number | null;
  tps: number | null;
  status: 'ok' | 'error';
}

export type UsageTimeRange = 'today' | '7d' | '30d' | 'all';

export interface UsageBucketSlice {
  tokens: number;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  requests: number;
  costUsd: number;
  streamTok: number;
  streamMs: number;
}

export interface UsageTrendBucket {
  key: string;
  label: string;
  tokens: number;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  requests: number;
  costUsd: number;
  topModel: string;
  avgTps?: number | null;
  timedCount?: number;
  byModel?: Record<string, UsageBucketSlice>;
  byProvider?: Record<string, UsageBucketSlice>;
  byModelProvider?: Record<string, UsageBucketSlice>;
  bySource?: Record<string, UsageBucketSlice>;
}

export interface RichModelUsageRow extends ModelUsageRow {
  avgTps: number | null;
  peakTps: number | null;
  avgTtftMs: number | null;
  sharePercent: number;
  provider?: string;
  timedSpeedCount?: number;
  ttftCount?: number;
  failedRequests?: number;
}

export interface UsageDimensionRow {
  key: string;
  label: string;
  requests: number;
  tokens: number;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  costUsd: number;
  cacheHitRate: number;
  avgTps: number | null;
  peakTps: number | null;
  timedSpeedCount: number;
  avgTtftMs: number | null;
  ttftCount: number;
  sharePercent: number;
}

export interface RichUsageDashboardData {
  range: UsageTimeRange;
  generatedAtMs: number;
  scannedSessions: number;
  activeSessionsInRange: number;
  desktopRequests: number;
  desktopTokens: number;
  cliRequests: number;
  cliTokens: number;
  totalRequests: number;
  failedRequests?: number;
  unpricedRequests?: number;
  totalTokens: number;
  totalInputTokens: number;
  totalCacheReadTokens: number;
  totalOutputTokens: number;
  totalThinkingTokens: number;
  overallCacheHitRate: number;
  cacheDropCount: number;
  estimatedTotalCostUsd: number;
  estimatedCacheSavedUsd: number;
  avgStreamingTps: number | null;
  peakStreamingTps: number | null;
  timedSpeedCount?: number;
  avgTtftMs?: number | null;
  ttftCount?: number;
  medianTtftMs: number | null;
  p90TtftMs: number | null;
  activeDaysCount: number;
  currentStreakDays: number;
  dailyAvgTokens: number;
  peakDayDate: string | null;
  peakDayTokens: number;
  peakHour: number | null;
  hourlyDistribution: number[];
  trendGranularity: 'hour' | 'day' | 'week';
  trendBuckets: UsageTrendBucket[];
  heatmapMode: '53w' | 'recent_28d';
  heatmap: HeatmapDay[];
  /** 完整 53 周每日热力图（始终覆盖近 53 周 371 天，用于经典年历热力图展示） */
  heatmap53w?: HeatmapDay[];
  /** 智能裁剪起点后的周历热力图（从最早活跃周起始，保底 12 周、最多 53 周，消除左侧大段空白） */
  trimmedWeeksHeatmap?: HeatmapDay[];
  /** 今日 24 小时 × 15 分钟精细热力切片（96 格） */
  todayQuarterSlots?: Array<{
    hour: number;
    quarter: number;
    label: string;
    tokens: number;
    requests: number;
    costUsd: number;
  }>;
  /** 近 7 天 × 24 小时日-时热力矩阵 */
  weeklyHourMatrix?: Array<{
    date: string;
    shortLabel: string;
    weekday: string;
    totalTokens: number;
    totalRequests: number;
    totalCostUsd: number;
    hours: Array<{
      hour: number;
      tokens: number;
      requests: number;
      costUsd: number;
    }>;
  }>;
  models: RichModelUsageRow[];
  providerBreakdown?: UsageDimensionRow[];
  sourceBreakdown?: UsageDimensionRow[];
  modelProviderBreakdown?: UsageDimensionRow[];
  recentSessions: Array<{
    conversationId: string;
    title: string;
    source: 'desktop' | 'cli';
    lastModifiedMs: number;
    contextUsagePercent: number;
    totalTokens: number;
    modelName: string;
  }>;
  recentRequests: Array<RequestLogRow & { cacheDropped?: boolean }>;
}

export interface DetailedUsageBundle {
  generatedAtMs: number;
  scannedSessions: number;
  totalRequests: number;
  totalTokens: number;
  totalInputTokens: number;
  totalCacheReadTokens: number;
  totalOutputTokens: number;
  totalThinkingTokens: number;
  overallCacheHitRate: number;
  estimatedTotalCostUsd: number;
  desktopRequests: number;
  desktopTokens: number;
  cliRequests: number;
  cliTokens: number;
  heatmap: HeatmapDay[];
  recentRequests: RequestLogRow[];
}

export type ConversationKind = 'root' | 'fork' | 'btw' | 'subagent';

export interface ConversationForkMeta {
  isFork: boolean;
  sessionKind: ConversationKind;
  parentConversationId: string | null;
  parentTitle?: string;
  forkStepIndex: number | null;
  worktreeId?: string | null;
  worktreePath?: string | null;
  worktreeBranch?: string | null;
  childForkIds?: string[];
}

export interface SessionMetrics {
  conversationId: string;
  title: string;
  source: 'desktop' | 'cli';
  lastModifiedMs: number;
  stepCount: number;
  compactionCount: number;
  modelName: string;
  plannerModelName: string;
  executionModelName: string;
  contextUsedTokens: number;
  contextMaxTokens: number;
  contextUsagePercent: number;
  categories: ContextCategoryItem[];
  recentTurns?: SessionTurnPoint[];
  allTurns?: SessionTurnPoint[];
  /** 按用户轮次聚合的耗时与 Token 分项汇总（覆盖当前对话全部可见轮次） */
  turnSummaries?: ConversationTurnSummary[];
  totalInputTokens: number;
  totalCacheReadTokens: number;
  totalOutputTokens: number;
  totalThinkingTokens: number;
  cacheHitRate: number;
  avgTtftMs: number | null;
  streamingTps: number | null;
  peakTps: number | null;
  generationCount: number;
  subagentCount: number;
  estimatedCostUsd: number;
  lastRequestAtMs?: number | null;
  cacheDropCount?: number;
  /** 是否处于“刚刚完成压缩、尚未发起下一轮对话”的压缩后实时估算态（下轮对话自动回归服务端精确值） */
  contextEstimatedAfterCompaction?: boolean;
  /** 当前会话是否正在执行原生上下文压缩（step_type=23 进行中） */
  compactingInProgress?: boolean;
  /** 最新一次已完成压缩的时间戳 */
  lastCompactionTimestampMs?: number | null;
  /** 最新一次压缩释放的 token 估算量 */
  lastCompactionFreedTokens?: number;
  /** Antigravity v2.39+ Fork / /btw 分支血缘与 Worktree 元信息 */
  forkMeta?: ConversationForkMeta;
  /** 从父会话深拷贝继承的历史 Token 总量（已与本分支净增量剥离防重复计费） */
  inheritedTokens?: number;
  /** 从父会话深拷贝继承的历史生成轮次数 */
  inheritedTurns?: number;
  /** 全新 Fork 尚未发首条消息时，上下文水位是否回退展示自父会话分叉点快照 */
  contextInheritedFromParent?: boolean;
  /** 后台灰路由实际执行模型（仅当与前端选择模型不一致时非空） */
  routedModel?: string;
}

export interface TaskProgressItem {
  title: string;
  status: 'done' | 'in_progress' | 'pending' | 'skipped' | 'failed';
}

export interface TaskTimelineStep {
  id: string;
  toolName: string;
  label: string;
  detail: string;
  status: 'running' | 'done';
  durationMs: number | null;
  timestampMs: number;
}

export type ConversationRunState = 'RUN_STATE_IDLE' | 'RUN_STATE_RUNNING' | 'RUN_STATE_CANCELLING';

export interface TaskProgressSnapshot {
  conversationId: string;
  source: 'steps' | 'checklist' | 'transcript';
  phase: 'idle' | 'thinking' | 'running_tool' | 'waiting_subagent' | 'paused' | 'completed' | 'error';
  runState?: ConversationRunState | null;
  headline: string;
  subline: string;
  totalSteps: number;
  completedSteps: number;
  percent: number | null;
  toolCallCount: number;
  errorCount: number;
  startedAtMs: number;
  updatedAtMs: number;
  elapsedMs: number;
  items: TaskProgressItem[];
  recentTimeline: TaskTimelineStep[];
  /** 当前会话子树中仍在运行/思考/等待的子代理数量（真实运行态，非历史派发总数） */
  activeSubagentCount?: number;
  /** 是否正处于流式思考/推演阶段（来自 SQLite steps status=8 或活跃思考信号） */
  thinkingActive?: boolean;
}

export interface HeatmapDay {
  date: string;
  tokens: number;
  requests: number;
  costUsd?: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ModelUsageRow {
  modelName: string;
  requests: number;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  cacheHitRate: number;
  estimatedCostUsd: number;
}

export interface UsageAnalyticsSummary {
  generatedAtMs: number;
  scannedSessions: number;
  desktopSessions: number;
  cliSessions: number;
  totalRequests: number;
  totalTokens: number;
  totalInputTokens: number;
  totalCacheReadTokens: number;
  totalOutputTokens: number;
  totalThinkingTokens: number;
  overallCacheHitRate: number;
  avgStreamingTps: number | null;
  avgTtftMs: number | null;
  estimatedTotalCostUsd: number;
  heatmap: HeatmapDay[];
  models: ModelUsageRow[];
  recentSessions: Array<{
    conversationId: string;
    title: string;
    source: 'desktop' | 'cli';
    lastModifiedMs: number;
    contextUsagePercent: number;
    totalTokens: number;
    modelName: string;
  }>;
}

export interface SessionListItem {
  conversationId: string;
  title: string;
  preview: string;
  lastModifiedMs: number;
  stepCount: number;
  workspace: string;
  runState?: ConversationRunState;
  pinned: boolean;
  starred: boolean;
  archived: boolean;
  isSubagent: boolean;
  tags?: string[];
  conversationGroupId?: string;
  folderId?: string;
  sortOrder?: number;
  /** Antigravity v2.39+ Fork 分支血缘元信息 */
  forkMeta?: ConversationForkMeta;
  forkedFromConversationId?: string;
  forkStepIndex?: number | null;
  worktreeId?: string | null;
  worktreeBranch?: string | null;
  worktreePath?: string | null;
  mainRepoPath?: string | null;
}

export interface WorkspaceTreeEntry {
  name: string;
  relPath: string;
  kind: 'dir' | 'file';
  size: number;
  mtimeMs: number;
  sensitive: boolean;
  extension: string;
}

export interface WorkspaceTreeResult {
  ok: boolean;
  rootDir: string;
  relDir: string;
  entries: WorkspaceTreeEntry[];
  truncated: boolean;
  totalMatched: number;
  error?: string;
}

export interface WorkspaceFilePreviewResult {
  ok: boolean;
  rootDir: string;
  relPath: string;
  language: string;
  startLine: number;
  endLine: number;
  totalLines: number;
  truncated: boolean;
  redacted: boolean;
  blocked?: boolean;
  binary?: boolean;
  content: string;
  error?: string;
}

export type SessionLifecycleBucket = 'active' | 'dormant' | 'archived';

export type GroupedSessionEntry = SessionListItem & { lifecycle: SessionLifecycleBucket; idleDays: number };

export interface GroupedSessionsResult {
  generatedAtMs: number;
  dormantDays: number;
  counts: { active: number; dormant: number; archived: number; total: number };
  byProject: Array<{ workspace: string; active: number; dormant: number; archived: number; total: number }>;
  items: GroupedSessionEntry[];
  projectPaths?: Record<string, string>;
  recentWorkspaces?: Array<{ name: string; path: string }>;
  /** 仅当超大规模历史（>20,000 条）触发安全上限截断时为 true */
  truncated?: boolean;
}

export interface SearchHit {
  conversationId: string;
  title: string;
  lastModifiedMs: number;
  role: 'user' | 'assistant' | 'title';
  turnIndex: number;
  snippet: string;
  pinned: boolean;
  starred: boolean;
  archived: boolean;
}

export type ContextPollutionTier = 'fresh' | 'warm' | 'heavy' | 'polluted';

export interface CacheTtlStatus {
  modelName: string;
  modelFamily: string;
  ttlSec: number;
  ttlSource: 'override' | 'calibrated' | 'default';
  lastRequestAtMs: number | null;
  elapsedSec: number | null;
  remainingSec: number | null;
  state: 'warm' | 'expiring' | 'expired' | 'unknown';
  shortGapDrops: number;
  latestDropReason?: string;
}

export interface ContextXraySkillItem {
  name: string;
  shortPath: string;
  bytes: number;
  estTokens: number;
  loadedBeforeLastCompact: boolean;
}

export interface ContextXrayStepItem {
  stepIdx: number;
  toolName: string;
  label: string;
  category: 'read_search' | 'terminal' | 'edit_write' | 'subagent_mcp';
  bytes: number;
  estTokens: number;
}

export interface ContextXrayFileItem {
  file: string;
  touches: number;
  bytes: number;
}

export interface ContextXrayReport {
  conversationId: string;
  generatedAtMs: number;
  pollutionTier: ContextPollutionTier;
  pollutionReason: string;
  compactionCount: number;
  totalUserPrompts: number;
  compactedPrompts: number;
  retainedPrompts: number;
  currentTokens: number;
  observedCeilingTokens: number;
  ceilingSource: 'observed_median' | 'reported_max' | 'default_fallback';
  usagePercent: number;
  loadedSkills: ContextXraySkillItem[];
  toolCategoryBytes: {
    read_search: number;
    terminal: number;
    edit_write: number;
    subagent_mcp: number;
  };
  topHeaviestSteps: ContextXrayStepItem[];
  topTouchedFiles: ContextXrayFileItem[];
  cacheTtl: CacheTtlStatus;
}

export interface ModelTtlEmpiricalStat {
  modelFamily: string;
  sampleGaps: number;
  medianHitGapSec: number | null;
  observedDropCliffSec: number | null;
  shortGapDropCount: number;
  hitRatePercent: number;
}

export interface ModelConsistencySwitch {
  turnIdx: number;
  fromModel: string;
  toModel: string;
  role: string;
  timestampMs: number | null;
}

export interface ModelConsistencyReport {
  status: 'consistent' | 'orchestrated_split' | 'unexpected_switch' | 'unknown';
  primaryModel: string;
  plannerModel: string;
  executionModel: string;
  distinctModels: string[];
  switchCount: number;
  switches: ModelConsistencySwitch[];
  summary: string;
}

export interface SubagentNodeInfo {
  conversationId: string;
  title: string;
  role: string;
  depth: number;
  parentConversationId: string;
  modelName: string;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  thinkingTokens?: number;
  totalTokens: number;
  cacheHitRate: number;
  estimatedCostUsd: number;
  generationCount: number;
  phase: TaskProgressSnapshot['phase'];
  firstRequestAtMs?: number | null;
  lastModifiedMs: number;
}

export interface SubagentAttributionSummary {
  parentConversationId: string;
  parentTitle: string;
  parentTokens: number;
  parentCostUsd: number;
  subagentTotalTokens: number;
  subagentCostUsd: number;
  combinedTotalTokens: number;
  combinedCostUsd: number;
  subagentSharePercent: number;
  subagentCount: number;
  activeSubagentCount: number;
  nodes: SubagentNodeInfo[];
  modelConsistency: ModelConsistencyReport;
}

export interface SmartHandoffResult {
  ok: boolean;
  conversationId: string;
  title: string;
  mode: 'offline' | 'flash';
  generatedAtMs: number;
  prompt: string;
  stats: {
    userTurns: number;
    modifiedFiles: number;
    pendingSteps: number;
    compactions: number;
    bytes: number;
  };
  error?: string;
}

export interface SessionExportMarkdownResult {
  ok: boolean;
  conversationId: string;
  title: string;
  generatedAtMs: number;
  turnCount: number;
  upToTurn: number | null;
  redacted: boolean;
  markdown: string;
  error?: string;
}

export type RadarSessionState =
  | 'running'
  | 'waiting_approval'
  | 'waiting_input'
  | 'stalled'
  | 'unread_done'
  | 'error'
  | 'idle';

export interface RadarSessionItem {
  conversationId: string;
  title: string;
  source: 'desktop' | 'cli';
  state: RadarSessionState;
  headline: string;
  subline: string;
  modelName: string;
  contextUsagePercent: number;
  updatedAtMs: number;
  silentSec: number;
  deepLink: string;
  isSubagent: boolean;
  workspaceLabel?: string;
  /** 当前会话子树中运行中的子代理数量（顶层会话聚合值） */
  activeSubagentCount?: number;
  /** 是否检测到流式思考/推演进行中 */
  thinkingActive?: boolean;
}

export interface RadarSnapshot {
  generatedAtMs: number;
  stalledThresholdSec: number;
  counts: {
    total: number;
    running: number;
    waitingApproval: number;
    waitingInput: number;
    stalled: number;
    unreadDone: number;
    error: number;
  };
  attentionCount: number;
  items: RadarSessionItem[];
}

export interface PluginConflictItem {
  pluginName: string;
  severity: 'warn' | 'info';
  category: 'mcp_overlap' | 'hook_overlap' | 'cdp_overlap' | 'theme_overlap';
  summary: string;
}

export interface SkillFootprintSummary {
  totalSkills: number;
  totalBytes: number;
  estTokens: number;
  topSkills: Array<{ name: string; bytes: number; estTokens: number; scope: 'global' | 'workspace' }>;
}

/** 自定义 Agent / ACP 4 倍扣费风险扫描结果（纯本地只读）。 */
export interface CustomAgentRiskReport {
  status: 'safe' | 'warn';
  logScanned: boolean;
  logCustomAgentHits: number;
  logAcpHits: number;
  workspaceAgentDirs: Array<{
    path: string;
    hasCustomAgentDefs: boolean;
    note: string;
  }>;
  summary: string;
}

/** Layer 2 Sidecar 近 24 小时健康与重启诊断。 */
export interface SidecarHealthSummary {
  status: 'healthy' | 'warn';
  restarts24h: number;
  lifecycleStarts24h: number;
  logRetryHits: number;
  lastEventAtMs: number | null;
  lastErrorDetail: string;
}

/** 单个已启用插件自带子代理定义的基线占用与近期使用频次。 */
export interface PluginAgentFootprintItem {
  pluginName: string;
  agentCount: number;
  agentNames: string[];
  totalBytes: number;
  estTokens: number;
  invocationsRecent: number;
  idle: boolean;
}

/** 插件子代理基线与零使用闲置扫描汇总。 */
export interface PluginAgentFootprintSummary {
  lookbackDays: number;
  totalAgents: number;
  totalBytes: number;
  estTokens: number;
  idlePluginCount: number;
  idleAgentCount: number;
  idleEstTokens: number;
  plugins: PluginAgentFootprintItem[];
}

export interface ConflictDoctorReport {
  scannedAtMs: number;
  installedPluginsCount: number;
  themePluginCount?: number;
  conflicts: PluginConflictItem[];
  skillFootprint: SkillFootprintSummary;
  agentFootprint?: PluginAgentFootprintSummary;
  customAgentRisk?: CustomAgentRiskReport;
  sidecarHealth?: SidecarHealthSummary;
  platformEnv?: PlatformRuntimeDiagnostics;
}

export type PlatformRuntimeKind =
  | 'macos'
  | 'windows'
  | 'linux-desktop'
  | 'wsl2-mirrored'
  | 'wsl2-nat'
  | 'remote-ssh';

export interface PlatformCheckItem {
  id: string;
  label: string;
  status: 'ok' | 'warn' | 'info';
  detail: string;
}

export interface PlatformRuntimeDiagnostics {
  runtimeKind: PlatformRuntimeKind;
  runtimeLabel: string;
  platform: NodeJS.Platform;
  arch: string;
  nodeVersion: string;
  isWsl2: boolean;
  wslDistro?: string;
  wslNetworkMode?: 'mirrored' | 'nat' | 'unknown';
  isRemoteSsh: boolean;
  appDataDir: string;
  dataDirChecks: {
    appDataExists: boolean;
    brainExists: boolean;
    daemonExists: boolean;
    cliDirExists: boolean;
  };
  cdpProbe: {
    hostCandidates: string[];
    portFileCandidates: string[];
    detectedPortFile: string | null;
    detectedPort: number | null;
    supportedAutoRelaunch: boolean;
    guidance: string;
  };
  checks: PlatformCheckItem[];
}

export interface HookAuditItem {
  tsMs: number;
  hook: 'session-start' | 'compact-rehydrate' | 'auto-title' | 'radar-notify';
  conversationId: string;
  status: 'applied' | 'skipped' | 'locked' | 'error';
  summary: string;
  detail?: string;
}

export interface Layer2StatusInfo {
  enabled: boolean;
  state: 'disabled' | 'waiting_cdp_port' | 'relaunching' | 'connected' | 'error';
  message: string;
  launchCommand: string;
  updatedAtMs: number;
}

export interface AgyCliStatus {
  available: boolean;
  path?: string;
  version?: string;
  checkedAtMs: number;
  /** 当前运行平台（darwin / win32 / linux） */
  platform?: NodeJS.Platform;
  /** 官方默认安装路径 */
  defaultInstallPath?: string;
  /** 官方手动终端安装命令（供一键复制兜底） */
  manualInstallCommand?: string;
  /** 当前环境是否支持插件内置一键安装 */
  canAutoInstall?: boolean;
  /** 不支持自动安装时的说明 */
  unsupportedReason?: string;
}

export interface AgyCliInstallResult {
  ok: boolean;
  installedAtMs: number;
  alreadyInstalled?: boolean;
  version?: string;
  installedPath?: string;
  needsRestartForHooks?: boolean;
  message: string;
  steps: string[];
  manualCommand: string;
  agyCliStatus: AgyCliStatus;
  error?: string;
}

export interface OverviewPayload {
  mode: 'monitor' | 'dashboard';
  activeTab?: string;
  pluginVersion: string;
  dataDir: string;
  settings: PluginSettings;
  quota: QuotaSnapshot;
  activeSession: SessionMetrics | null;
  taskProgress?: TaskProgressSnapshot | null;
  recentWorkspaces?: Array<{ name: string; path: string; projectId?: string; sharedProjects?: boolean }>;
  agyCliStatus?: AgyCliStatus;
  conflictDoctor?: ConflictDoctorReport | null;
  detailedUsage?: DetailedUsageBundle | null;
  richUsage?: RichUsageDashboardData | null;
  activeSessionTitleLocked?: boolean;
  autoTitleUsage?: AutoTitleUsageStats;
  autoTitleDefaultPrompt?: string;
  hookAudits?: HookAuditItem[];
  layer2Status?: Layer2StatusInfo;
  agyFastUpstream?: AgyFastUpstreamState;
  pluginUpdateState?: PluginUpdateState;
  pluginUpdateCachedCheck?: PluginUpdateCheckResult | null;
  localizationInfo?: LocalizationOverviewInfo;
  activeCustomLocalePack?: LocalePack | null;
  complianceChecks: Array<{
    id: string;
    label: string;
    passed: boolean;
    detail: string;
  }>;
}

/** 忽略规则识别的技术栈。 */
export type IgnoreGenStackKind = 'node' | 'java_maven' | 'java_gradle' | 'python' | 'go' | 'rust' | 'generic';

/** 忽略规则候选条目。 */
export interface IgnoreGenEntry {
  pattern: string; reason: string; stack: IgnoreGenStackKind;
  alreadyPresent: boolean; estimatedSkippedFiles?: number;
}

/** 忽略规则生成预览。 */
export interface IgnoreGenPreview {
  ok: boolean; rootDir: string; targetFile: string; existingFile: boolean;
  detectedStacks: IgnoreGenStackKind[]; entries: IgnoreGenEntry[];
  newEntriesCount: number; estimatedSkippedFiles: number; previewBlock: string; error?: string;
}

/** 忽略规则写入结果。 */
export interface IgnoreGenApplyResult {
  ok: boolean; rootDir: string; targetFile: string; addedCount: number; skippedCount: number;
  backupPath?: string; blocked?: boolean; message: string; error?: string;
}

/** 输出降噪与截断统计。 */
export interface OutputCompressionResult {
  compressed: string; originalChars: number; compressedChars: number; savedPercent: number;
  droppedLines: number; truncated: boolean; summaryLine?: string;
}

/** 连续错误与重试风暴状态。 */
export interface RetryStormStatus {
  detected: boolean; consecutiveCount: number; threshold: number;
  errorKind: 'upstream_503' | 'timeout' | 'rate_limit' | 'same_error' | 'none';
  signature: string; sampleMessage: string; lastErrorAtMs: number | null; advice: string;
}

/** 上游服务窗口健康度。 */
export interface UpstreamHealthPulse {
  windowMinutes: number; checkedAtMs: number; status: 'healthy' | 'degraded' | 'outage' | 'unknown';
  totalRequests: number; errorCount: number; error503Count: number; timeoutCount: number; errorRatePercent: number;
  recentEvents: Array<{ timestampMs: number; kind: '503' | 'timeout' | 'rate_limit' | 'error'; summary: string }>;
}

/** 磁盘审计的可回收数据类别。 */
export type StorageWasteCategory =
  | 'orphan_brain'
  | 'orphan_worktree'
  | 'cli_noise'
  | 'electron_cache'
  | 'crash_dumps'
  | 'browser_recordings'
  | 'expired_wal';

/** 磁盘候选清理条目及安全判定。 */
export interface StorageWasteItem {
  id: string; category: StorageWasteCategory; label: string; relPath: string; bytes: number;
  itemCount: number; lastModifiedMs: number; ageDays: number; safeToClean: boolean; reason: string;
  /** 孤儿 Git Worktree 附加元信息（分支、主仓与脏状态） */
  worktreeMeta?: {
    branch: string;
    mainRepoName: string;
    dirty: boolean;
    changedCount: number;
    untrackedCount: number;
    ignoredCount?: number;
    detachedCommitCount?: number;
  };
}

/** 磁盘审计扫描结果。 */
export interface StorageAuditScanResult {
  ok: boolean; scannedAtMs: number; totalBytes: number; reclaimableBytes: number;
  byCategory: Record<StorageWasteCategory, { count: number; bytes: number }>;
  items: StorageWasteItem[]; protectedNotes: string[]; error?: string;
}

/** 磁盘清理回执。 */
export interface StorageCleanResult {
  ok: boolean; cleanedAtMs: number; requestedCount: number; cleanedIds: string[];
  skipped: Array<{ id: string; reason: string }>; freedBytes: number; auditLogPath?: string; error?: string;
}

/** 项目内的多级目录节点。 */
export interface ProjectFolderNode {
  id: string; projectKey: string; parentId: string | null; name: string;
  color?: string; icon?: string;
  /** 分区专属提示词（新建或移入该分区的对话会自动作为 systemMessage 注入，子分区按父到子拼接生效） */
  customPrompt?: string;
  collapsed?: boolean; sortOrder: number; createdAtMs: number; updatedAtMs: number;
}

/** 项目级视觉外观覆盖（自定义 Emoji 图标与配色）。 */
export interface ProjectStyleOverride {
  icon?: string; color?: string;
}

/** 会话标签定义。 */
export interface SessionTagDef {
  id: string; name: string; color?: string; description?: string; createdAtMs: number;
}

/** 自动归档与标签匹配规则。 */
export interface TaxonomyAutoRule {
  id: string; name: string; enabled: boolean; projectKey?: string;
  matchType: 'keyword' | 'regex'; pattern: string; targetFolderId?: string; addTags: string[];
}

/** 会话分类与排序覆盖项。 */
export interface SessionMetaOverride {
  conversationId: string; folderId?: string | null; tags?: string[]; sortOrder?: number; updatedAtMs: number;
}

/** 会话分类持久化结构。 */
export interface SessionTaxonomyStore {
  version: number; updatedAtMs: number; folders: ProjectFolderNode[]; tags: SessionTagDef[];
  autoRules: TaxonomyAutoRule[]; sessions: Record<string, SessionMetaOverride>; orderMap: Record<string, string[]>;
  projectStyles?: Record<string, ProjectStyleOverride>;
}

/** 文件快览可用模式。 */
export type FileQuickLookMode = 'source' | 'rendered' | 'table' | 'image' | 'diff' | 'locked';

/** 文件快览中的结构符号。 */
export interface FileQuickLookSymbol {
  name: string; kind: 'class' | 'interface' | 'type' | 'function' | 'method' | 'const' | 'heading';
  line: number; endLine?: number; depth?: number;
}

/** 文件快览正文、符号与可选展示数据。 */
export interface FileQuickLookPayload {
  ok: boolean; rootDir: string; relPath: string; fileName: string; extension: string; language: string;
  mode: FileQuickLookMode; availableModes: FileQuickLookMode[]; sizeBytes: number; mtimeMs: number;
  startLine: number; endLine: number; totalLines: number; truncated: boolean; redacted: boolean;
  blocked?: boolean; binary?: boolean; content: string; symbols: FileQuickLookSymbol[];
  tableData?: { headers: string[]; rows: string[][]; totalRows: number; truncated: boolean };
  imageDataUrl?: string; imageMime?: string;
  gitDiff?: { available: boolean; changed: boolean; addedLines: number; removedLines: number; unifiedDiff: string; source?: 'working' | 'commit' | 'worktree_vs_main'; commitHash?: string };
  /** 当预览文件位于 Git Worktree 时携带工作树上下文 */
  worktree?: { isWorktree: boolean; branch: string; worktreeName: string; mainRepoPath: string; mainFileExists: boolean };
  error?: string;
}

/** 可随提示词写入的引用载荷。 */
export interface QuoteChipItem {
  id: string;
  kind: 'selection' | 'file_lines' | 'file_path' | 'session_summary' | 'stack_trace';
  label: string;
  sourcePath?: string;
  startLine?: number;
  endLine?: number;
  conversationId?: string;
  content: string;
  estTokens: number;
  createdAtMs: number;
}

/** 配置备份导出模式：full 为全量备份，sanitized 为脱敏分享包。 */
export type ConfigBackupMode = 'full' | 'sanitized';

/** 配置备份导出统计摘要。 */
export interface ConfigBackupSummary {
  settingsSections: number;
  foldersCount: number;
  tagsCount: number;
  autoRulesCount: number;
  sessionsCount: number;
  customLocalesCount: number;
  includesSecrets: boolean;
}

/** 本机备份目录中的单份配置备份元数据。 */
export interface LocalBackupFileEntry {
  fileName: string;
  filePath: string;
  sizeBytes: number;
  mtimeMs: number;
  backupType: 'full' | 'sanitized' | 'unknown';
}

/** 配置备份导入恢复明细。 */
export interface ConfigBackupImportDetail {
  settings: boolean;
  taxonomyRestored: boolean;
  foldersCount: number;
  tagsCount: number;
  autoRulesCount: number;
  sessionsCount: number;
  customLocalesCount: number;
  restoredSecrets: boolean;
}
