import type { LocalePack, LocaleSummaryItem, ReservedLocaleSlot } from '../i18n/types.js';

export type PrismThemeMode = 'obsidian' | 'pine' | 'aurora' | 'crystal' | 'host';
export type PrismMotionLevel = 'full' | 'subtle' | 'off';
export type PrismAccentPreset = 'prism' | 'iris' | 'amber' | 'cobalt' | 'model';
export type MascotSpecies = 'prism-sprite' | 'quantum-fox' | 'astro-owl' | 'crystal-slime';

export type FastToolLoadingMode = 'eager' | 'lazy';
export type FastEditsFormatMode = 'auto' | 'array' | 'string';
export type FastUpstreamChannel = 'release' | 'main';
export type AutoTitleEffort = 'low' | 'medium' | 'high' | 'xhigh';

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
  respectManualRename: boolean;
  avoidSiblingDuplicate: boolean;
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
  lastRuleMode: 'default' | 'custom';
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

export interface PluginSettings {
  version: number;
  appearance: {
    theme: PrismThemeMode;
    motionLevel: PrismMotionLevel;
    accentPreset: PrismAccentPreset;
    vialAnimation: boolean;
    compactDensity: boolean;
  };
  modules: {
    quotaMonitor: boolean;
    usageDashboard: boolean;
    autoTitle: boolean;
    fastTools: boolean;
    sessionSearch: boolean;
    compactRehydrate: boolean;
  };
  autoTitle: AutoTitleSettings;
  fastSuite: FastSuiteSettings;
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
  layer2Cdp: {
    enabled: boolean;
    theme: boolean;
    vial: boolean;
    mascot: boolean;
    mascotSpecies: MascotSpecies;
    mascotDuo: boolean;
    taskProgress: boolean;
    unreadBadge: boolean;
    codeFold: boolean;
    effortSlider: boolean;
    contextMenuBtw: boolean;
  };
}

export type QuotaState =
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
  remainingFraction: number;
  remainingPercent: number;
  resetTime: string | null;
  resetAtMs: number | null;
  pacePercentPerHour: number | null;
  etaExhaustedMs: number | null;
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
}

export interface RichModelUsageRow extends ModelUsageRow {
  avgTps: number | null;
  peakTps: number | null;
  avgTtftMs: number | null;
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

export interface TaskProgressSnapshot {
  conversationId: string;
  source: 'steps' | 'checklist' | 'transcript';
  phase: 'idle' | 'thinking' | 'running_tool' | 'waiting_subagent' | 'completed' | 'error';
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
  pinned: boolean;
  starred: boolean;
  archived: boolean;
  isSubagent: boolean;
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

export interface HookAuditItem {
  tsMs: number;
  hook: 'session-start' | 'compact-rehydrate' | 'auto-title';
  conversationId: string;
  status: 'applied' | 'skipped' | 'locked' | 'error';
  summary: string;
  detail?: string;
}

export interface Layer2StatusInfo {
  enabled: boolean;
  state: 'disabled' | 'waiting_cdp_port' | 'connected' | 'error';
  message: string;
  launchCommand: string;
  updatedAtMs: number;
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
  detailedUsage?: DetailedUsageBundle | null;
  richUsage?: RichUsageDashboardData | null;
  activeSessionTitleLocked?: boolean;
  autoTitleUsage?: AutoTitleUsageStats;
  autoTitleDefaultPrompt?: string;
  hookAudits?: HookAuditItem[];
  layer2Status?: Layer2StatusInfo;
  agyFastUpstream?: AgyFastUpstreamState;
  localizationInfo?: LocalizationOverviewInfo;
  activeCustomLocalePack?: LocalePack | null;
  complianceChecks: Array<{
    id: string;
    label: string;
    passed: boolean;
    detail: string;
  }>;
}
