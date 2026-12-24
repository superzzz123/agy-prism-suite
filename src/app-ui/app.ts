import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables
} from '@modelcontextprotocol/ext-apps/app-with-deps';
import type {
  AgyCliInstallResult,
  AgyCliStatus,
  AgyFastBenchmarkResult,
  AutoTitleEffort,
  AutoTitleRuleMode,
  AutoTitleRulePresetId,
  ConfigBackupImportDetail,
  ConfigBackupMode,
  ConfigBackupSummary,
  DetailedUsageBundle,
  LocalBackupFileEntry,
  LocalizationOverviewInfo,
  MascotSpecies,
  OverviewPayload,
  PluginSettings,
  PluginUpdateApplyResult,
  PluginUpdateChannel,
  PluginUpdateCheckResult,
  PrismAccentPreset,
  PrismAuroraColorPreset,
  PrismAuroraPlacement,
  PrismMotionLevel,
  PrismThemeMode,
  RichUsageDashboardData,
  SessionTaxonomyStore,
  StorageAuditScanResult,
  StorageCleanResult,
  UsageAnalyticsSummary,
  UsageTimeRange,
  WebhookProvider
} from '../shared/types.js';
import {
  DEFAULT_AURORA_CUSTOM_COLORS,
  MAX_AURORA_CUSTOM_COLORS,
  MIN_AURORA_CUSTOM_COLORS,
  buildAuroraPreviewGradient,
  normalizeAuroraCustomColors,
  normalizeHexColor,
  resolveAuroraHexColors
} from '../shared/aurora-presets.js';
import {
  DEFAULT_AUTO_TITLE_RULE_PRESET_ID,
  getAutoTitleRuleLocalized,
  getAutoTitleRulePreset,
  isAutoTitleRulePresetId
} from '../shared/auto-title-presets.js';
import { getScenePreset, getScenePresetTitle } from '../shared/presets.js';
import { normalizeWorkspacePathKey } from '../shared/path-key.js';
import {
  PRISM_THEME_IDS,
  getPrismThemeCatalogSpec as getPrismThemeSpec,
  isLightPrismTheme
} from '../shared/theme-catalog.js';
import { FEATURED_BY_SYMBOL } from '../shared/elements-catalog.js';
import { registerLocalePack, tPlugin } from '../i18n/app-registry.js';
import { normalizePluginLocale, pickLocaleText, resolvePluginUiLocale } from '../i18n/locale-utils.js';
import type { LocalePack } from '../i18n/types.js';
import { ModelLabWidget } from './model-lab.js';
import { resolveAmbientWallpaperBackground } from '../cdp-layer/ambient-wallpaper.js';
import {
  renderAgyCliMissingDialog,
  renderSettingsView,
  renderSettingsSearchResults,
  resolveSettingsCanonicalProjectKey,
  type FastActionOutputState,
  type SettingsSectionId
} from './settings-view.js';
import { nextTabIndex, renderWorkbenchHeader } from './settings-controls.js';
import {
  parseLegacyBenchmarkMarkdown,
  renderFastActionPanelContent
} from './fast-benchmark-view.js';
import {
  bindUsageChartInteractions,
  fmtQuotaResetText,
  renderUsageActivityTablePartial,
  renderOverviewQuotaCard,
  renderUsageOverviewSection,
  type UsageActivityTab,
  type UsageChartMetric,
  type UsageChartType,
  type UsageDashboardUiState,
  type UsageHeatMetric,
  type UsageSpeedSortKey
} from './usage-overview.js';

type DashboardTabId = 'overview' | 'quota' | 'settings';

const app = new App({ name: 'Agy Prism Suite', version: '0.7.0' }, {});

let overview: OverviewPayload | null = null;
let analyticsData:
  | (UsageAnalyticsSummary & {
      detailedUsage?: DetailedUsageBundle | null;
      richUsage?: RichUsageDashboardData | null;
    })
  | null = null;
let usageRange: UsageTimeRange = '30d';
const usageUiState: UsageDashboardUiState = {
  range: '30d',
  chartMetric: 'tokens',
  chartType: 'bar',
  selectedSeries: null,
  speedSortKey: 'tps',
  speedSortDir: 'desc',
  heatMetric: 'tokens',
  activityTab: 'requests',
  logQuery: ''
};
let settingsSection: SettingsSectionId = 'home';
let settingsSearchQuery = '';
let titlePromptDraft: string | null = null;
let webhookUrlDraft: string | null = null;
let mascotModelDraft: string | null = null;
let autoTitleModelDraft: string | null = null;
let settingsBackupTip = '';
let lastExportedBackup: {
  mode: ConfigBackupMode;
  fileName: string;
  savedPath?: string;
  json: string;
  summary: ConfigBackupSummary;
  strippedFields: string[];
} | null = null;
let localBackups: LocalBackupFileEntry[] | null = null;
let localBackupsLoading = false;
let localBackupsAutoFetched = false;
let importRestoreSecrets = false;
let importPasteDraft = '';
let openDesktopDrawerId: string | null = null;
let autoTitleTip = '';
let notifTestTip = '';
let fastActionOutput: FastActionOutputState | null = null;
let fastActionReqSeq = 0;
let pluginUpdateCheck: PluginUpdateCheckResult | null = null;
let pluginUpdateApply: PluginUpdateApplyResult | null = null;
let pluginUpdateChecking = false;
let pluginUpdateApplying = false;
let pluginUpdateApplyingForce = false;
let pluginUpdateForceConfirmOpen = false;
let pluginUpdateTip = '';
let repoUrlCopied = false;
let repoUrlCopyTimer: number | null = null;
let pluginUpdateReqSeq = 0;
let pluginUpdateAutoCheckTriggered = false;
let agyCliInstalling = false;
let agyCliChecking = false;
let agyCliCmdCopied = false;
let agyCliCopyTimer: number | null = null;
let agyCliInstallResult: AgyCliInstallResult | null = null;
let agyCliTip = '';
let agyCliReqSeq = 0;
let agyCliDialogDismissedThisSession = false;
let agyCliDialogKeepOpenAfterInstall = false;
let agyCliDialogAutoFocused = false;
let i18nActionReqSeq = 0;
let titleTestReqSeq = 0;
let defaultModelTip = '';
let taxonomyStore: SessionTaxonomyStore | null = null;
let taxonomyProjectLabels: Record<string, string> = {};
let taxonomyProjectAliases: Record<string, string> = {};
let taxonomyLoading = false;
let taxonomyFoldersTip = '';
let taxonomyRulesTip = '';
let folderEditingId: string | null = null;
let taxonomyReqSeq = 0;
let storageScan: StorageAuditScanResult | null = null;
let storageScanning = false;
let storageCleaning = false;
let storageSelectedIds: string[] = [];
let storageConfirmOpen = false;
let storageTip = '';
let storageReqSeq = 0;
let settingsReqSeq = 0;
let appearanceRequestSeq = 0;
let pendingAppearanceUpdates = 0;
let appearancePersistQueue: Promise<unknown> = Promise.resolve();
let confirmedAppearance: Pick<PluginSettings['appearance'], 'theme' | 'accentPreset'> | null = null;
let toolInputReceived = false;
let conflictDoctorLoading = false;
let resetFolderForm = false;
let resetRuleForm = false;
let pendingFolderFocus: { folderId: string; dir: 'up' | 'down' } | null = null;
let isGlobalComposing = false;
let deferredBackgroundRender = false;

let activeTab: DashboardTabId = 'overview';
let lastHostTheme: 'light' | 'dark' | null = null;

let loadingOverview = false;
let queuedOverviewRefresh = false;
let loadingAnalytics = false;
let analyticsRequestSeq = 0;
let moduleGateVersion = 0;
let lastModuleGateKey = '';
let refreshTimer: number | null = null;
let countdownTimer: number | null = null;
let resetProbeTimer: number | null = null;
let lastProbedResetMs = 0;
let auroraColorSaveTimer: number | null = null;
let inFlightCalls = 0;

let activeModelLab: ModelLabWidget | null = null;

const root = document.getElementById('app') as HTMLElement;

function isEditingFormControl(): boolean {
  if (isGlobalComposing) return true;
  const el = document.activeElement;
  if (!el || !root.contains(el)) return false;
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
  if (el instanceof HTMLInputElement) {
    const t = (el.type || 'text').toLowerCase();
    return t !== 'checkbox' && t !== 'radio' && t !== 'button' && t !== 'submit' && t !== 'reset';
  }
  return false;
}

function flushDeferredRenderIfIdle(): void {
  if (!deferredBackgroundRender || isEditingFormControl()) return;
  deferredBackgroundRender = false;
  render();
}

// 全局输入法组合态与表单焦点守卫：后台轮询更新数据时绝不打断用户正在输入的文本框与中文 IME
root.addEventListener('compositionstart', () => {
  isGlobalComposing = true;
});
root.addEventListener('compositionend', (event) => {
  isGlobalComposing = false;
  const search = document.getElementById('settings-search-input') as HTMLInputElement | null;
  if (search && (event.target === search || document.activeElement === search)) {
    settingsSearchQuery = search.value;
    syncSettingsSearchDom();
  }
  if (deferredBackgroundRender) {
    window.setTimeout(flushDeferredRenderIfIdle, 0);
  }
});

// 只注册一次：输入控件及可编辑区域保留原生斜杠，避免重绑后重复抢焦点；Esc 支持在非安装态关闭缺失 agy CLI 弹窗。
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !agyCliInstalling && document.getElementById('agy-cli-missing-dialog')) {
    event.preventDefault();
    const installedNow = Boolean(
      overview?.agyCliStatus?.available ||
      (agyCliInstallResult?.ok && agyCliInstallResult.agyCliStatus?.available)
    );
    if (installedNow) {
      agyCliDialogKeepOpenAfterInstall = false;
      agyCliDialogDismissedThisSession = true;
      render();
      void refreshOverview(false);
    } else {
      void deferAgyCliPrompt();
    }
    return;
  }
  const target = event.target as HTMLElement | null;
  if (activeTab !== 'settings' || event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey
    || isGlobalComposing || event.isComposing || target?.isContentEditable
    || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName?.toUpperCase() ?? '')) return;
  event.preventDefault();
  document.getElementById('settings-search-input')?.focus();
});
root.addEventListener('focusout', () => {
  if (deferredBackgroundRender) {
    window.setTimeout(flushDeferredRenderIfIdle, 0);
  }
});

function esc(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function triggerBlobDownload(filename: string, content: string, mime: string): void {
  try {
    if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return;
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    /* 部分宿主沙箱 webview 会阻止 blob 下载，本机自动存档与复制 JSON 仍可正常完成备份。 */
  }
}

function syncFastActionPanel(): void {
  const state = fastActionOutput;
  const running = Boolean(state?.running);
  const benchOpen = state?.action === 'benchmark' && !running;
  const recent = state?.recent ?? 10;

  const panelEl = document.getElementById('fast-action-panel');
  const checkBtn = document.getElementById('fast-check-update-btn') as HTMLButtonElement | null;
  const syncBtn = document.getElementById('fast-sync-upstream-btn') as HTMLButtonElement | null;
  const benchBtn = document.getElementById('fast-benchmark-btn') as HTMLButtonElement | null;

  if (panelEl) {
    panelEl.hidden = !state;
    panelEl.innerHTML = renderFastActionPanelContent(state, esc, fmtTime, resolveUiLocale(overview));
  }
  if (checkBtn) checkBtn.disabled = running;
  if (syncBtn) syncBtn.disabled = running;
  if (benchBtn) {
    benchBtn.disabled = running;
    benchBtn.classList.toggle('is-active', benchOpen);
    benchBtn.textContent =
      running && state?.action === 'benchmark'
        ? uiText('set.fast.benchRunning', { count: recent }, `正在分析近 ${recent} 会话...`)
        : benchOpen
          ? uiText('set.fast.benchClose', undefined, '关闭提速基准')
          : uiText('set.fast.benchRun', undefined, '运行提速基准（近 10 会话）');
    benchBtn.setAttribute('aria-expanded', benchOpen ? 'true' : 'false');
  }
}

function closeFastActionPanel(restoreFocus: boolean): void {
  const triggerId = fastActionOutput?.triggerId;
  fastActionReqSeq += 1;
  fastActionOutput = null;
  syncFastActionPanel();
  if (restoreFocus && triggerId) {
    const trigger = document.getElementById(triggerId);
    if (trigger instanceof HTMLElement && !trigger.hasAttribute('disabled')) {
      trigger.focus();
    }
  }
}

function resolveUiLocale(data?: OverviewPayload | null): string {
  return resolvePluginUiLocale(data?.settings?.localization);
}

function appText(zhCn: string, en: string): string {
  return pickLocaleText(resolveUiLocale(overview), zhCn, en);
}

function uiText(key: string, params?: Record<string, string | number>, fallback?: string): string {
  if (overview?.activeCustomLocalePack) {
    registerLocalePack(overview.activeCustomLocalePack);
  }
  return tPlugin(resolveUiLocale(overview), key, params, fallback);
}

function fmtTime(ms: number): string {
  if (!ms) return '-';
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function fmtClock(ms: number): string {
  if (!ms) return '--:--';
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function themeLabel(mode: PrismThemeMode): string {
  const spec = getPrismThemeSpec(mode);
  const loc = resolveUiLocale(overview);
  if (loc.toLowerCase().startsWith('en')) return spec.nameEn;
  if (loc.toLowerCase().startsWith('zh-tw')) return spec.nameTw;
  return spec.name;
}

function resolveEffectiveLight(theme: PrismThemeMode): boolean {
  if (isLightPrismTheme(theme)) return true;
  if (theme === 'host') {
    if (lastHostTheme === 'light') return true;
    if (lastHostTheme === 'dark') return false;
    return !(window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? true);
  }
  return false;
}

function resolveEffectiveAppTheme(appearance: PluginSettings['appearance']): PrismThemeMode {
  return appearance.customThemeEnabled ? appearance.theme : 'host';
}

function applyAppearanceAttributes(settings: PluginSettings): void {
  const rootEl = document.documentElement;
  const customOn = Boolean(settings.appearance.customThemeEnabled);
  const effectiveTheme = resolveEffectiveAppTheme(settings.appearance);
  rootEl.setAttribute('data-prism-theme', effectiveTheme);
  rootEl.setAttribute('data-prism-accent', customOn ? settings.appearance.accentPreset || 'prism' : 'host');
  rootEl.setAttribute('data-prism-motion', settings.appearance.motionLevel || 'full');
  rootEl.setAttribute('data-prism-corner', customOn ? settings.appearance.cornerStyle || 'balanced' : 'balanced');
  rootEl.setAttribute('data-prism-ambient', customOn ? String(settings.appearance.ambientIntensity ?? 70) : '0');
  const uiLocale = resolvePluginUiLocale(settings.localization);
  rootEl.lang = uiLocale;
  rootEl.setAttribute('data-prism-locale', normalizePluginLocale(uiLocale));
  const isLight = resolveEffectiveLight(effectiveTheme);
  rootEl.setAttribute('data-prism-scheme', isLight ? 'light' : 'dark');
  rootEl.setAttribute('data-theme', isLight ? 'light' : 'dark');
  syncAppAmbientWallpaper(
    customOn ? settings.appearance.wallpaperPreset || 'none' : 'none',
    settings.appearance.wallpaperOpacity ?? 16,
    !isLight
  );
}

function syncAppAmbientWallpaper(
  preset: PluginSettings['appearance']['wallpaperPreset'],
  opacityPercent: number,
  isDark: boolean
): void {
  const id = 'prism-app-ambient-wallpaper';
  const bg = resolveAmbientWallpaperBackground({ preset, opacityPercent, isDark });
  let layer = document.getElementById(id);
  if (bg === 'none' || opacityPercent <= 0) {
    layer?.remove();
    return;
  }
  if (!layer && document.body) {
    layer = document.createElement('div');
    layer.id = id;
    layer.setAttribute('aria-hidden', 'true');
    layer.className = 'ps-app-ambient-wallpaper';
    document.body.prepend(layer);
  }
  if (layer) {
    layer.style.background = bg;
    layer.style.opacity = String(Math.max(0, Math.min(45, opacityPercent)) / 100);
  }
}

/** 只更新现有节点，保留 ModelLab 实例、焦点和用户尚未提交的表单。 */
function syncAppearanceDom(): void {
  if (!overview) return;
  const appearance = overview.settings.appearance;
  applyAppearanceAttributes(overview.settings);
  for (const btn of document.querySelectorAll<HTMLElement>('.theme-pick-btn')) {
    const active = btn.dataset.theme === appearance.theme;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
    const dot = btn.querySelector('.ps-theme-active-dot');
    if (!active) dot?.remove();
    else if (!dot) {
      const marker = document.createElement('span');
      marker.classList.add('ps-theme-active-dot');
      marker.setAttribute('aria-hidden', 'true');
      (btn.querySelector('.ps-theme-foot') ?? btn).appendChild(marker);
    }
  }
  for (const btn of document.querySelectorAll<HTMLElement>('.accent-pick-btn')) {
    const active = btn.dataset.accent === appearance.accentPreset;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  for (const btn of document.querySelectorAll<HTMLElement>('.corner-pick-btn')) {
    const active = btn.dataset.corner === (appearance.cornerStyle || 'balanced');
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  for (const btn of document.querySelectorAll<HTMLElement>('.ambient-pick-btn')) {
    const active = Number(btn.dataset.ambient) === (appearance.ambientIntensity ?? 70);
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  for (const btn of document.querySelectorAll<HTMLElement>('.bubble-pick-btn')) {
    const active = btn.dataset.bubble === (appearance.prismBubbleStyle || 'subtle');
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  for (const btn of document.querySelectorAll<HTMLElement>('.wallpaper-pick-btn')) {
    const active = btn.dataset.wallpaper === (appearance.wallpaperPreset || 'none');
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  const quick = document.getElementById('quick-theme-btn');
  const label = quick?.querySelector('span') ?? quick;
  if (label) {
    label.textContent = appearance.customThemeEnabled
      ? themeLabel(appearance.theme)
      : uiText('set.app.hostThemeShort', undefined, '宿主主题');
  }
  activeModelLab?.setAnimated(appearance.vialAnimation && appearance.motionLevel !== 'off');
}

function preserveOptimisticAppearance(settings: PluginSettings, requestVersion: number | null): PluginSettings {
  if (!overview) return settings;
  if (pendingAppearanceUpdates === 0 && (requestVersion === null || appearanceRequestSeq === requestVersion)) {
    return settings;
  }
  return { ...settings, appearance: { ...settings.appearance,
    theme: overview.settings.appearance.theme, accentPreset: overview.settings.appearance.accentPreset } };
}

function updateAppearancePatch(patch: Partial<Pick<PluginSettings['appearance'], 'theme' | 'accentPreset'>>): Promise<PluginSettings | null> {
  if (!overview) return Promise.resolve(null);
  if (pendingAppearanceUpdates === 0) confirmedAppearance = {
    theme: overview.settings.appearance.theme, accentPreset: overview.settings.appearance.accentPreset
  };
  const seq = ++appearanceRequestSeq;
  const next = { ...overview.settings.appearance, ...patch };
  overview = { ...overview, settings: { ...overview.settings, appearance: next } };
  pendingAppearanceUpdates++;
  syncAppearanceDom();
  // 串行持久化最新两项外观选择，避免快速连点的服务端写入倒序；旧回执不覆盖新外观。
  const pending = appearancePersistQueue.then(async () => {
    const res = await callAppTool<{ settings?: PluginSettings; ok?: boolean }>('app_settings', {
      action: 'update', patch: { appearance: { theme: next.theme, accentPreset: next.accentPreset } }
    });
    if (res?.settings && res.ok !== false) {
      confirmedAppearance = { theme: res.settings.appearance.theme, accentPreset: res.settings.appearance.accentPreset };
    }
    pendingAppearanceUpdates--;
    if (seq === appearanceRequestSeq && overview && confirmedAppearance) {
      // 最新保存失败时回滚到最近确认值；只恢复这两项，不撤销同时修改的其他设置。
      overview = { ...overview, settings: { ...overview.settings,
        appearance: { ...overview.settings.appearance, ...confirmedAppearance } } };
      syncAppearanceDom();
    }
    return res?.settings ?? null;
  });
  appearancePersistQueue = pending;
  return pending;
}

function resolveUpdateVersionId(check: PluginUpdateCheckResult | null | undefined): string {
  if (!check || !check.ok || !check.hasUpdate) return '';
  if (check.channel === 'main') {
    const sha = (check.latestCommit || '').trim().slice(0, 7);
    if (sha) return `main@${sha}`;
    return (check.latestVersion || check.latestTag || 'main').trim();
  }
  return (check.latestVersion || check.latestTag || '').trim().replace(/^v/i, '');
}

function isPendingPluginUpdate(
  check: PluginUpdateCheckResult | null | undefined,
  data: OverviewPayload | null | undefined
): boolean {
  if (!check || !check.ok || !check.hasUpdate) return false;
  const dismissed = (data?.settings.updates?.dismissedVersion || '').trim();
  if (!dismissed) return true;
  const verId = resolveUpdateVersionId(check);
  if (!verId) return false;
  if (dismissed === verId) return false;
  if (check.channel === 'release' && dismissed.replace(/^v/i, '') === verId.replace(/^v/i, '')) return false;
  return true;
}

function formatUpdateVersionBadge(check: PluginUpdateCheckResult): string {
  const raw = (check.latestVersion || check.latestTag || '').trim();
  if (!raw) return '';
  return raw.startsWith('v') || raw.startsWith('main@') ? raw : `v${raw}`;
}

function hydrateOverviewPluginUpdate(payload: OverviewPayload): void {
  const cached = payload.pluginUpdateCachedCheck;
  if (cached && cached.ok && cached.channel === (payload.settings.updates?.channel || 'release')) {
    if (!pluginUpdateCheck || cached.checkedAtMs >= pluginUpdateCheck.checkedAtMs) {
      pluginUpdateCheck = cached;
    }
  }
  if (pluginUpdateAutoCheckTriggered) return;
  if (payload.settings.updates?.autoCheck === false) return;
  pluginUpdateAutoCheckTriggered = true;
  window.setTimeout(() => {
    if (pluginUpdateChecking || pluginUpdateApplying) return;
    if (overview?.settings.updates?.autoCheck === false) return;
    void (async () => {
      try {
        const res = await callAppTool<{
          ok?: boolean;
          result?: PluginUpdateCheckResult | null;
        }>('app_plugin_update', {
          action: 'check_update',
          auto: true
        });
        if (res?.ok && res.result?.ok) {
          pluginUpdateCheck = res.result;
          renderWhenIdle();
        }
      } catch {
        // 自动检查失败静默容错，绝不弹错打扰用户
      }
    })();
  }, 600);
}

function hydrateOverviewAnalytics(payload: OverviewPayload): void {
  const richUsage = payload.richUsage;
  if (payload.settings.modules.usageDashboard === false || !richUsage || richUsage.range !== usageRange) return;
  const counts = richUsage as RichUsageDashboardData & { desktopSessions?: number; cliSessions?: number };
  analyticsData = { ...richUsage, richUsage, detailedUsage: payload.detailedUsage,
    desktopSessions: counts.desktopSessions ?? 0, cliSessions: counts.cliSessions ?? 0,
    avgTtftMs: richUsage.avgTtftMs ?? null, heatmap: richUsage.heatmap53w ?? richUsage.heatmap };
  analyticsRequestSeq++;
  loadingAnalytics = false;
}

async function refreshConflictDoctor(forceRefresh = true): Promise<void> {
  if (!overview || conflictDoctorLoading) return;
  conflictDoctorLoading = true;
  if (forceRefresh && activeTab === 'settings' && settingsSection === 'diagnostics') renderWhenIdle();
  try {
    const res = await callAppTool<{ ok: boolean; report?: OverviewPayload['conflictDoctor'] }>(
      'app_conflict_doctor',
      forceRefresh ? { forceRefresh: true } : {}
    );
    if (res?.ok && res.report && overview) {
      overview = { ...overview, conflictDoctor: res.report };
    }
  } finally {
    conflictDoctorLoading = false;
    if (activeTab === 'settings' && settingsSection === 'diagnostics') renderWhenIdle();
  }
}

async function ensureConflictDoctorLoaded(): Promise<void> {
  if (!overview || overview.conflictDoctor || conflictDoctorLoading || activeTab !== 'settings' || settingsSection !== 'diagnostics') return;
  await refreshConflictDoctor(false);
}

async function callAppTool<T>(name: string, args: Record<string, unknown> = {}): Promise<T | null> {
  inFlightCalls++;
  try {
    const res = await app.callServerTool({ name, arguments: args });
    // MCP 业务失败会同时返回 isError: true 与 structuredContent（含详细 error/steps/部分清理回执），优先透传供调用方读取
    const data = res?.structuredContent as T | undefined;
    if (data !== undefined && data !== null) return data;
    if (res?.isError) return null;
    return null;
  } catch {
    return null;
  } finally {
    inFlightCalls = Math.max(0, inFlightCalls - 1);
  }
}

function scheduleAutoRefresh(): void {
  if (refreshTimer !== null) window.clearTimeout(refreshTimer);
  refreshTimer = null;
  if (!overview || overview.settings.modules.quotaMonitor === false) return;
  const fgSec = overview?.settings.quota.foregroundIntervalSec ?? 60;
  const bgSec = overview?.settings.quota.backgroundIntervalSec ?? 180;
  const intervalMs = (document.hidden ? bgSec : fgSec) * 1000;
  refreshTimer = window.setTimeout(async () => {
    if (overview?.settings.modules.quotaMonitor !== false && inFlightCalls === 0) {
      await refreshOverview(false, undefined, { background: true });
    }
    scheduleAutoRefresh();
  }, intervalMs);
}

function startCountdownTicker(): void {
  if (countdownTimer !== null) window.clearInterval(countdownTimer);
  countdownTimer = null;
  if (!overview || overview.settings.modules.quotaMonitor === false) {
    if (resetProbeTimer !== null) window.clearTimeout(resetProbeTimer);
    resetProbeTimer = null;
    lastProbedResetMs = 0;
    return;
  }
  countdownTimer = window.setInterval(() => {
    // 窗口隐藏或不在总览页签时跳过 DOM 倒计时扫描，避免空转
    if (document.hidden || activeTab !== 'overview') return;
    const nodes = document.querySelectorAll<HTMLElement>('[data-reset-ms]');
    let expiredMs = 0;
    const now = Date.now();
    for (const el of nodes) {
      const ms = Number(el.dataset.resetMs || '0');
      if (ms > 0) {
        const nextText = fmtQuotaResetText(ms, resolveUiLocale(overview));
        if (el.textContent !== nextText) el.textContent = nextText;
        if (ms <= now && ms !== lastProbedResetMs && ms > expiredMs) expiredMs = ms;
      }
    }
    if (expiredMs > 0 && resetProbeTimer === null) {
      const targetMs = expiredMs;
      resetProbeTimer = window.setTimeout(async () => {
        resetProbeTimer = null;
        lastProbedResetMs = targetMs;
        if (overview?.settings.modules.quotaMonitor !== false) {
          await refreshOverview(true, undefined, { background: true });
        }
      }, 3000);
    }
  }, 1000);
}

/** 所有设置入口共用停用清理，迟到回执不能恢复旧数据或重启轮询。 */
function syncModuleGates(): void {
  if (!overview) return;
  const { quotaMonitor, usageDashboard } = overview.settings.modules;
  const key = `${quotaMonitor !== false}:${usageDashboard !== false}`;
  if (key === lastModuleGateKey) return;
  lastModuleGateKey = key;
  moduleGateVersion++;
  analyticsRequestSeq++;
  loadingAnalytics = false;
  if (usageDashboard === false) {
    analyticsData = null;
    overview = { ...overview, richUsage: null, detailedUsage: null };
  }
  scheduleAutoRefresh();
  startCountdownTicker();
}

async function refreshOverview(
  forceRefresh = false,
  conversationId?: string,
  opts?: { background?: boolean }
): Promise<void> {
  if (opts?.background && overview?.settings.modules.quotaMonitor === false) return;
  if (loadingOverview) {
    if (!opts?.background) queuedOverviewRefresh = true;
    return;
  }
  const gateVersion = moduleGateVersion;
  const appearanceVersion = appearanceRequestSeq;
  const isBg = Boolean(opts?.background);
  loadingOverview = true;
  // 后台静默刷新仅在数据返回后更新，避免发起请求前多做一次整页 innerHTML 重建销毁 Canvas
  if (!isBg) {
    render();
  }
  try {
    const data = await callAppTool<OverviewPayload>('app_get_overview', {
      mode: 'dashboard',
      forceRefresh,
      conversationId,
      activeTab: activeTab === 'settings' && settingsSection === 'diagnostics' ? 'diagnostics' : activeTab
    });
    if (data?.settings && gateVersion === moduleGateVersion) {
      overview = { ...data, settings: preserveOptimisticAppearance(data.settings, appearanceVersion) };
      syncModuleGates();
      hydrateOverviewAnalytics(overview);
      hydrateOverviewPluginUpdate(overview);
      if (data.activeCustomLocalePack) {
        registerLocalePack(data.activeCustomLocalePack);
      }
      applyAppearanceAttributes(overview.settings);
      if (activeTab === 'overview' && !data.richUsage) {
        void ensureAnalyticsLoaded(false);
      }
    }
  } finally {
    loadingOverview = false;
    if (isBg && isEditingFormControl()) {
      deferredBackgroundRender = true;
    } else {
      deferredBackgroundRender = false;
      render();
    }
    if (queuedOverviewRefresh) {
      queuedOverviewRefresh = false;
      void refreshOverview();
    }
  }
}

async function ensureAnalyticsLoaded(force = false, rangeOverride?: UsageTimeRange): Promise<void> {
  if (!overview || overview.settings.modules.usageDashboard === false) return;
  const rangeChanged = Boolean(rangeOverride && rangeOverride !== usageRange);
  if (rangeOverride) usageRange = rangeOverride;
  if ((loadingAnalytics && !rangeChanged) || (analyticsData && !force && analyticsData.richUsage?.range === usageRange)) {
    return;
  }
  loadingAnalytics = true;
  const requestSeq = ++analyticsRequestSeq;
  if (!isEditingFormControl()) render();
  try {
    const res = await callAppTool<
      UsageAnalyticsSummary & { detailedUsage?: DetailedUsageBundle | null; richUsage?: RichUsageDashboardData | null }
    >('app_get_analytics', {
      maxSessions: 220,
      range: usageRange
    });
    // 门控版本已覆盖停用、重开和迟到响应，不把旧载荷缺省字段误判为关闭；同时拒绝 isError 错误对象污染分析态。
    if (res && (res as { ok?: boolean }).ok !== false && requestSeq === analyticsRequestSeq) {
      analyticsData = res;
      if (overview) {
        overview = {
          ...overview,
          detailedUsage: res.detailedUsage ?? overview.detailedUsage,
          richUsage: res.richUsage ?? overview.richUsage
        };
      }
    }
  } finally {
    if (requestSeq === analyticsRequestSeq) {
      loadingAnalytics = false;
      if (isEditingFormControl()) {
        deferredBackgroundRender = true;
      } else {
        render();
      }
    }
  }
}

async function updateSettingPatch(patch: Record<string, unknown>): Promise<PluginSettings | null> {
  const appearance = patch.appearance;
  if (Object.keys(patch).length === 1 && appearance && typeof appearance === 'object'
    && Object.keys(appearance).length > 0 && Object.keys(appearance).every((key) => key === 'theme' || key === 'accentPreset')) {
    return updateAppearancePatch(appearance);
  }
  const seq = ++settingsReqSeq;
  const appearanceVersion = appearanceRequestSeq;
  const res = await callAppTool<{
    settings: PluginSettings;
    dataDir: string;
    localizationInfo?: LocalizationOverviewInfo;
    activeCustomLocalePack?: LocalePack | null;
  }>('app_settings', {
    action: 'update',
    patch
  });
  if (seq !== settingsReqSeq) return res?.settings ?? null;
  const resMeta = res as { ok?: boolean; error?: unknown } | null;
  if (res?.settings && resMeta?.ok !== false && overview) {
    if (res.activeCustomLocalePack) {
      registerLocalePack(res.activeCustomLocalePack);
    }
    overview = {
      ...overview,
      settings: preserveOptimisticAppearance(res.settings, appearanceVersion),
      localizationInfo: res.localizationInfo ?? overview.localizationInfo,
      activeCustomLocalePack:
        res.activeCustomLocalePack !== undefined ? res.activeCustomLocalePack : overview.activeCustomLocalePack
    };
    syncModuleGates();
    applyAppearanceAttributes(overview.settings);
    activeModelLab?.setAnimated(res.settings.appearance.vialAnimation && res.settings.appearance.motionLevel !== 'off');
    renderWhenIdle();
    if (
      appearance &&
      typeof appearance === 'object' &&
      (appearance as { hideAccountIdentity?: unknown }).hideAccountIdentity === false &&
      !overview.quota?.account?.emailMasked &&
      overview.settings.modules.quotaMonitor !== false
    ) {
      void refreshOverview(false, undefined, { background: true });
    }
    if (activeTab === 'overview' && res.settings.modules.usageDashboard !== false) void ensureAnalyticsLoaded(false);
    return res.settings;
  }
  // 当服务端返回失败或携带 error 错误对象时重绘回滚页面开关状态，避免界面显示与磁盘配置静默脱节
  if (overview && (!res || resMeta?.ok === false || resMeta?.error !== undefined)) renderWhenIdle();
  return null;
}

// 新增异步面板沿用全局 IME 守卫，完成请求只更新状态，不抢走输入焦点。
function renderWhenIdle(): void {
  if (isEditingFormControl()) deferredBackgroundRender = true;
  else render();
}

function stageText(key: string, fallback: string, params?: Record<string, string | number>): string {
  return uiText(`stage.${key}`, params, fallback);
}

function stageError(result: { error?: string } | null): string {
  return result?.error || stageText('failed', '操作失败，请稍后重试。');
}

type TaxonomyUiAction =
  | 'get'
  | 'create_folder'
  | 'rename_folder'
  | 'move_folder'
  | 'delete_folder'
  | 'reorder_folders'
  | 'upsert_rule'
  | 'delete_rule';

async function controlTaxonomy(
  action: TaxonomyUiAction,
  args: Record<string, unknown> = {},
  target: 'rules' | 'folders' = action.includes('folder') ? 'folders' : 'rules',
  successTip?: string
): Promise<void> {
  if (taxonomyLoading) return;
  const seq = ++taxonomyReqSeq;
  taxonomyLoading = true;
  renderWhenIdle();
  const res = await callAppTool<{
    ok: boolean;
    store?: SessionTaxonomyStore;
    projectLabels?: Record<string, string>;
    projectAliases?: Record<string, string>;
    error?: string;
    syncWarning?: string;
  }>('app_session_taxonomy', { action, ...args });
  if (seq !== taxonomyReqSeq) return;
  if (res?.ok && res.store && Array.isArray(res.store.autoRules) && Array.isArray(res.store.folders) && Array.isArray(res.store.tags)) {
    taxonomyStore = res.store;
    if (res.projectLabels && typeof res.projectLabels === 'object') taxonomyProjectLabels = res.projectLabels;
    if (res.projectAliases && typeof res.projectAliases === 'object') taxonomyProjectAliases = res.projectAliases;
    if (action === 'upsert_rule' && !(args.rule as { id?: string })?.id) resetRuleForm = true;
    if (action === 'create_folder') resetFolderForm = true;
    if (action === 'rename_folder' || action === 'delete_folder') folderEditingId = null;
    const tip = res.syncWarning || successTip || stageText(action === 'get' ? 'loaded' : 'saved', action === 'get' ? '已加载。' : '已保存。');
    if (target === 'folders') taxonomyFoldersTip = tip;
    else taxonomyRulesTip = tip;
  } else {
    const errTip = stageError(res);
    if (target === 'folders') taxonomyFoldersTip = errTip;
    else taxonomyRulesTip = errTip;
  }
  taxonomyLoading = false;
  renderWhenIdle();
}

function isSameSettingsProject(leftKey: string, rightKey: string): boolean {
  const left = resolveSettingsCanonicalProjectKey(leftKey, taxonomyProjectAliases);
  const right = resolveSettingsCanonicalProjectKey(rightKey, taxonomyProjectAliases);
  if (left === right) return true;
  const nl = normalizeWorkspacePathKey(left);
  return Boolean(nl && nl === normalizeWorkspacePathKey(right));
}

function sortedSiblingFolderIds(projectKey: string, parentId: string | null): string[] {
  return (taxonomyStore?.folders ?? [])
    .filter((item) => (item.parentId ?? null) === (parentId || null) && isSameSettingsProject(item.projectKey, projectKey))
    .sort((left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name) || left.id.localeCompare(right.id))
    .map((item) => item.id);
}

function submitSiblingFolderReorder(
  projectKey: string,
  parentId: string | null,
  movedFolderId: string,
  orderedFolderIds: string[],
  focusDir?: 'up' | 'down'
): void {
  const name = taxonomyStore?.folders.find((item) => item.id === movedFolderId)?.name || movedFolderId;
  const pos = orderedFolderIds.indexOf(movedFolderId);
  if (focusDir) pendingFolderFocus = { folderId: movedFolderId, dir: focusDir };
  void controlTaxonomy('reorder_folders', { projectKey, parentId: parentId || null, orderedFolderIds }, 'folders', pos >= 0 ? uiText('set.folders.moved', { name, pos: pos + 1 }) : undefined);
}

function submitFolderMove(folderId: string, parentId: string | null, orderedFolderIds: string[]): void {
  const folders = taxonomyStore?.folders ?? [];
  const name = folders.find((item) => item.id === folderId)?.name || folderId;
  const parent = parentId ? (folders.find((item) => item.id === parentId)?.name || parentId) : '';
  const tip = parentId ? uiText('set.folders.movedInto', { name, parent }) : uiText('set.folders.movedRoot', { name });
  void controlTaxonomy('move_folder', { folderId, parentId, orderedFolderIds }, 'folders', tip);
}

async function scanStorage(preserveTip = false): Promise<void> {
  if (storageCleaning) return;
  const seq = ++storageReqSeq;
  storageScanning = true;
  storageScan = null;
  storageSelectedIds = [];
  storageConfirmOpen = false;
  if (!preserveTip) storageTip = '';
  renderWhenIdle();
  const res = await callAppTool<StorageAuditScanResult>('app_storage_audit', { action: 'scan' });
  if (seq !== storageReqSeq) return;
  storageScan = res;
  if (!res?.ok) storageTip = [storageTip, stageError(res)].filter(Boolean).join(' ');
  storageScanning = false;
  renderWhenIdle();
}

function selectedSafeStorageIds(): string[] {
  return storageScan?.ok ? storageScan.items.filter((item) => item.safeToClean && storageSelectedIds.includes(item.id)).map((item) => item.id) : [];
}

async function cleanStorage(): Promise<void> {
  const itemIds = selectedSafeStorageIds();
  // 双重守卫：既需要当前扫描中的安全 ID，也必须先经过显式二次确认。
  if (!storageConfirmOpen || !itemIds.length || storageCleaning || storageScanning) return;
  const seq = ++storageReqSeq;
  storageCleaning = true;
  storageConfirmOpen = false;
  renderWhenIdle();
  const res = await callAppTool<StorageCleanResult>('app_storage_audit', { action: 'clean', itemIds });
  if (seq !== storageReqSeq) return;
  storageCleaning = false;
  const receipt = res && Number.isFinite(res.freedBytes) ? stageText('storageCleaned', '释放 {bytes} B，跳过 {skipped} 项。审计日志：{path}', {
    bytes: res.freedBytes, skipped: res.skipped?.length ?? 0, path: res.auditLogPath || stageText('noAuditLog', '未生成')
  }) : '';
  storageTip = [receipt, res?.ok ? '' : stageError(res)].filter(Boolean).join(' ');
  // 即使返回失败也重新扫描：审计日志写入失败时磁盘可能已经部分清理。
  await scanStorage(true);
}

function bindStageEvents(): void {
  const on = (id: string, action: () => void) => document.getElementById(id)?.addEventListener('click', action);
  const value = (id: string) => (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null)?.value ?? '';

  for (const button of document.querySelectorAll<HTMLButtonElement>('.ux-shortcut-btn[data-ux-shortcut]')) {
    button.addEventListener('click', () => { void updateSettingPatch({ workspaceUx: { quickSwitcherShortcut: button.dataset.uxShortcut } }); });
  }
  const foldersDrawer = document.getElementById('settings-folders-drawer') as HTMLDetailsElement | null;
  foldersDrawer?.addEventListener('toggle', () => {
    if (foldersDrawer.open && taxonomyStore === null && !taxonomyLoading && !taxonomyFoldersTip) void controlTaxonomy('get', {}, 'folders');
  });
  on('folders-refresh-btn', () => { void controlTaxonomy('get', {}, 'folders'); });
  const folderParentSelect = document.getElementById('folder-create-parent') as HTMLSelectElement | null;
  const folderProjectEl = document.getElementById('folder-create-project') as (HTMLSelectElement | HTMLInputElement) | null;
  folderParentSelect?.addEventListener('change', () => {
    const selectedOption = folderParentSelect.selectedOptions?.[0];
    const parentProject = selectedOption?.dataset.projectKey;
    if (parentProject && folderProjectEl) folderProjectEl.value = parentProject;
  });
  folderProjectEl?.addEventListener('change', () => {
    if (!folderParentSelect) return;
    const selectedOption = folderParentSelect.selectedOptions?.[0];
    const parentProject = selectedOption?.dataset.projectKey;
    if (parentProject && folderProjectEl.value.trim() && parentProject !== folderProjectEl.value.trim()) {
      folderParentSelect.value = '';
    }
  });
  on('folder-add-btn', () => {
    const name = value('folder-create-name').trim();
    const parentId = value('folder-create-parent').trim() || null;
    const parentFolder = parentId ? taxonomyStore?.folders.find((item) => item.id === parentId) : undefined;
    const fallbackWorkspace = overview?.recentWorkspaces?.find((ws) => ws.projectId || (!ws.sharedProjects && ws.path));
    const projectKey =
      parentFolder?.projectKey ||
      value('folder-create-project').trim() ||
      fallbackWorkspace?.projectId ||
      (!fallbackWorkspace?.sharedProjects ? fallbackWorkspace?.path : '') ||
      '';
    if (!name || !projectKey) {
      taxonomyFoldersTip = stageText('required', '请填写所有必填字段。');
      const out = document.getElementById('folders-action-out');
      if (out) out.textContent = taxonomyFoldersTip;
      return;
    }
    void controlTaxonomy('create_folder', { name, projectKey, parentId }, 'folders');
  });
  for (const button of document.querySelectorAll<HTMLButtonElement>('.folder-move-out-btn')) {
    button.addEventListener('click', () => {
      const { folderId = '', projectKey = '', parentId: curParent = '' } = button.dataset;
      if (!folderId || !curParent) return;
      const grandParent = taxonomyStore?.folders.find((item) => item.id === curParent)?.parentId ?? null;
      const list = sortedSiblingFolderIds(projectKey, grandParent).filter((id) => id !== folderId);
      const i = list.indexOf(curParent);
      list.splice(i >= 0 ? i + 1 : list.length, 0, folderId);
      submitFolderMove(folderId, grandParent, list);
    });
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>('.folder-move-up-btn, .folder-move-down-btn')) {
    button.addEventListener('click', () => {
      const folderId = button.dataset.folderId || '';
      const projectKey = button.dataset.projectKey || '';
      const parentId = button.dataset.parentId || null;
      const dir: 'up' | 'down' = button.classList.contains('folder-move-up-btn') ? 'up' : 'down';
      const siblings = sortedSiblingFolderIds(projectKey, parentId);
      const index = siblings.indexOf(folderId);
      const targetIndex = dir === 'up' ? index - 1 : index + 1;
      if (index < 0 || targetIndex < 0 || targetIndex >= siblings.length) return;
      const nextOrder = [...siblings];
      [nextOrder[index], nextOrder[targetIndex]] = [nextOrder[targetIndex], nextOrder[index]];
      submitSiblingFolderReorder(projectKey, parentId, folderId, nextOrder, dir);
    });
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>('.folder-rename-btn')) {
    button.addEventListener('click', () => {
      folderEditingId = button.dataset.folderId || null;
      render();
      const input = document.getElementById('folder-rename-input') as HTMLInputElement | null;
      input?.focus();
      input?.select();
    });
  }
  const commitFolderRename = (folderId: string) => {
    const nextName = value('folder-rename-input').trim();
    if (!nextName) {
      taxonomyFoldersTip = stageText('required', '请填写所有必填字段。');
      const out = document.getElementById('folders-action-out');
      if (out) out.textContent = taxonomyFoldersTip;
      return;
    }
    void controlTaxonomy('rename_folder', { folderId, name: nextName }, 'folders');
  };
  for (const button of document.querySelectorAll<HTMLButtonElement>('.folder-rename-save-btn')) {
    button.addEventListener('click', () => {
      const folderId = button.dataset.folderId || '';
      if (folderId) commitFolderRename(folderId);
    });
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>('.folder-rename-cancel-btn')) {
    button.addEventListener('click', () => { folderEditingId = null; render(); });
  }
  const folderRenameInput = document.getElementById('folder-rename-input') as HTMLInputElement | null;
  folderRenameInput?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const folderId = folderRenameInput.dataset.folderId || '';
      if (folderId) commitFolderRename(folderId);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      folderEditingId = null;
      render();
    }
  });
  for (const button of document.querySelectorAll<HTMLButtonElement>('.folder-delete-btn')) {
    button.addEventListener('click', () => {
      if (button.dataset.folderId) void controlTaxonomy('delete_folder', { folderId: button.dataset.folderId }, 'folders');
    });
  }
  let draggedFolder: { folderId: string; projectKey: string; parentId: string } | null = null;
  let activeDropEl: HTMLElement | null = null;
  const clearDropTarget = (el = activeDropEl) => {
    if (!el) return;
    delete el.dataset.dropPos;
    delete el.dataset.dropHint;
    if (activeDropEl === el) activeDropEl = null;
  };
  const clearFolderDragVisuals = () => {
    clearDropTarget();
    for (const node of document.querySelectorAll<HTMLElement>('.ps-folder-node[data-dragging="true"]')) node.removeAttribute('data-dragging');
    document.documentElement.classList.remove('is-folder-dragging');
  };
  const resolveSettingsDrop = (source: { folderId: string; projectKey: string; parentId: string }, el: HTMLElement, clientY: number, useStoredPos = false) => {
    const projectKey = el.dataset.projectKey || '';
    if (!isSameSettingsProject(source.projectKey, projectKey)) return null;
    const folders = taxonomyStore?.folders ?? [];
    const byId = new Map(folders.map((f) => [f.id, f]));
    const hasAnc = (nodeId: string | null) => {
      for (let cur = nodeId, n = 0; cur && n < 34; n += 1) { if (cur === source.folderId) return true; cur = byId.get(cur)?.parentId ?? null; }
      return false;
    };
    const overDepth = (parentId: string | null) => {
      if (!parentId) return false;
      let d = 0, cur = byId.get(parentId)?.parentId ?? null;
      for (; cur && d < 34; d += 1) cur = byId.get(cur)?.parentId ?? null;
      const height = (id: string, k = 0): number => k > 33 ? 0 : folders.reduce((m, f) => f.parentId === id ? Math.max(m, 1 + height(f.id, k + 1)) : m, 0);
      return d + 1 + height(source.folderId) > 32;
    };
    if (el.dataset.dropRoot === 'true') {
      if (!source.parentId) return null;
      return { kind: 'move' as const, projectKey, parentId: null, orderedFolderIds: [...sortedSiblingFolderIds(projectKey, null).filter((id) => id !== source.folderId), source.folderId], dropPos: 'inside' as const, hint: uiText('set.folders.dropRoot') };
    }
    const targetId = el.dataset.folderId || '';
    if (!targetId || source.folderId === targetId) return null;
    const stored = useStoredPos ? el.dataset.dropPos : undefined;
    const rect = stored ? null : el.getBoundingClientRect();
    const ratio = rect ? (rect.height > 0 ? (clientY - rect.top) / rect.height : (clientY > rect.top ? 1 : 0)) : 0.5;
    const pos: 'before' | 'inside' | 'after' = stored === 'before' || stored === 'inside' || stored === 'after' ? stored : ratio < 0.25 ? 'before' : ratio > 0.75 ? 'after' : 'inside';
    if (pos === 'inside') {
      if (source.parentId === targetId || hasAnc(targetId) || overDepth(targetId)) return null;
      return { kind: 'move' as const, projectKey, parentId: targetId, orderedFolderIds: [...sortedSiblingFolderIds(projectKey, targetId).filter((id) => id !== source.folderId), source.folderId], dropPos: pos, hint: uiText('set.folders.dropInside') };
    }
    const targetParentId = el.dataset.parentId || null;
    if (hasAnc(targetParentId) || overDepth(targetParentId)) return null;
    const siblings = sortedSiblingFolderIds(projectKey, targetParentId);
    const without = siblings.filter((id) => id !== source.folderId);
    const idx = without.indexOf(targetId);
    if (idx < 0) return null;
    without.splice(idx + (pos === 'after' ? 1 : 0), 0, source.folderId);
    if ((source.parentId || null) === targetParentId) {
      return without.every((id, i) => id === siblings[i]) ? null : { kind: 'reorder' as const, projectKey, parentId: targetParentId, orderedFolderIds: without, dropPos: pos };
    }
    return { kind: 'move' as const, projectKey, parentId: targetParentId, orderedFolderIds: without, dropPos: pos };
  };
  for (const handle of document.querySelectorAll<HTMLElement>('.ps-folder-drag-handle[draggable="true"]')) {
    handle.addEventListener('dragstart', (event) => {
      const folderId = handle.dataset.folderId || '';
      const projectKey = handle.dataset.projectKey || '';
      if (!folderId || !projectKey) { event.preventDefault(); return; }
      draggedFolder = { folderId, projectKey, parentId: handle.dataset.parentId || '' };
      handle.closest<HTMLElement>('.ps-folder-node')?.setAttribute('data-dragging', 'true');
      document.documentElement.classList.add('is-folder-dragging');
      if (event.dataTransfer) { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', folderId); }
    });
    handle.addEventListener('dragend', () => { draggedFolder = null; clearFolderDragVisuals(); });
  }
  for (const target of document.querySelectorAll<HTMLElement>('.ps-folder-row, .ps-folder-project-head[data-drop-root="true"]')) {
    target.addEventListener('dragover', (event) => {
      if (!draggedFolder) return;
      const plan = resolveSettingsDrop(draggedFolder, target, event.clientY);
      if (!plan) { if (activeDropEl === target) clearDropTarget(target); return; }
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      if (activeDropEl && activeDropEl !== target) clearDropTarget(activeDropEl);
      target.dataset.dropPos = plan.dropPos;
      if (plan.hint) target.dataset.dropHint = plan.hint;
      else target.removeAttribute('data-drop-hint');
      activeDropEl = target;
    });
    target.addEventListener('dragleave', (event) => {
      if (activeDropEl !== target) return;
      const related = event.relatedTarget as Node | null;
      if (!related || !target.contains(related)) clearDropTarget(target);
    });
    target.addEventListener('drop', (event) => {
      if (!draggedFolder) return;
      const source = draggedFolder;
      const plan = resolveSettingsDrop(source, target, event.clientY, true);
      draggedFolder = null;
      clearFolderDragVisuals();
      if (!plan) return;
      event.preventDefault();
      if (plan.kind === 'reorder') submitSiblingFolderReorder(plan.projectKey, plan.parentId, source.folderId, plan.orderedFolderIds);
      else submitFolderMove(source.folderId, plan.parentId, plan.orderedFolderIds);
    });
  }
  const rulesDrawer = document.getElementById('settings-autorules-drawer') as HTMLDetailsElement | null;
  rulesDrawer?.addEventListener('toggle', () => { if (rulesDrawer.open && taxonomyStore === null && !taxonomyLoading && !taxonomyRulesTip) void controlTaxonomy('get'); });
  on('autorules-refresh-btn', () => { void controlTaxonomy('get'); });
  on('autorule-add-btn', () => {
    const name = value('autorule-name').trim();
    const pattern = value('autorule-pattern').trim();
    if (!name || !pattern) {
      taxonomyRulesTip = stageText('required', '请填写所有必填字段。');
      const out = document.getElementById('autorules-action-out');
      if (out) out.textContent = taxonomyRulesTip;
      return;
    }
    const targetFolderId = value('autorule-folder');
    const folder = taxonomyStore?.folders.find((item) => item.id === targetFolderId);
    const addTags = [...document.querySelectorAll<HTMLInputElement>('.autorule-tag-chk[data-tag-id]')].filter((tag) => tag.checked).map((tag) => tag.dataset.tagId!);
    void controlTaxonomy('upsert_rule', { rule: { name, enabled: true, matchType: value('autorule-match-type') === 'regex' ? 'regex' : 'keyword', pattern,
      ...(folder ? { targetFolderId, projectKey: folder.projectKey } : {}), addTags } });
  });
  for (const button of document.querySelectorAll<HTMLButtonElement>('.autorule-toggle-btn')) button.addEventListener('click', () => {
    const rule = taxonomyStore?.autoRules.find((item) => item.id === button.dataset.ruleId);
    if (rule) void controlTaxonomy('upsert_rule', { rule: { ...rule, enabled: !rule.enabled } });
  });
  for (const button of document.querySelectorAll<HTMLButtonElement>('.autorule-delete-btn')) button.addEventListener('click', () => {
    if (button.dataset.ruleId) void controlTaxonomy('delete_rule', { ruleId: button.dataset.ruleId });
  });

  // 桌面增强统一抽屉组：支持全部展开/收起，并与每个抽屉的手动开合实时同步 aria-expanded。
  const desktopAccordion = document.getElementById('desktop-settings-accordion');
  const toggleAllBtn = document.getElementById('desktop-drawers-toggle-all') as HTMLButtonElement | null;
  if (desktopAccordion && toggleAllBtn) {
    const getDrawers = () => [...desktopAccordion.querySelectorAll<HTMLDetailsElement>('details.ps-drawer')];
    const syncToggleAllState = () => {
      const drawers = getDrawers();
      const allOpen = drawers.length > 0 && drawers.every((item) => Boolean(item.open));
      toggleAllBtn.setAttribute('aria-expanded', String(allOpen));
    };
    const applyToggleAll = () => {
      const expand = toggleAllBtn.getAttribute('aria-expanded') !== 'true';
      for (const drawer of getDrawers()) drawer.open = expand;
      if (expand) {
        if (taxonomyStore === null && !taxonomyLoading && !taxonomyRulesTip && !taxonomyFoldersTip) void controlTaxonomy('get', {}, 'folders');
      }
      syncToggleAllState();
    };
    const supportsInvokerCommands =
      typeof HTMLButtonElement !== 'undefined' && Object.hasOwn(HTMLButtonElement.prototype, 'commandForElement');
    if (supportsInvokerCommands) {
      desktopAccordion.addEventListener('command', (event) => {
        if ((event as Event & { command?: string }).command !== '--toggle-all') return;
        applyToggleAll();
      });
    } else {
      toggleAllBtn.addEventListener('click', applyToggleAll);
    }
    for (const drawer of getDrawers()) drawer.addEventListener('toggle', syncToggleAllState);
    syncToggleAllState();
  }

  on('storage-scan-btn', () => { void scanStorage(); });
  on('storage-select-safe-btn', () => {
    if (storageCleaning || storageScanning) return;
    storageSelectedIds = storageScan?.ok ? storageScan.items.filter((item) => item.safeToClean).map((item) => item.id) : [];
    storageConfirmOpen = false;
    render();
  });
  on('storage-clear-sel-btn', () => { if (!storageCleaning) { storageSelectedIds = []; storageConfirmOpen = false; render(); } });
  for (const input of document.querySelectorAll<HTMLInputElement>('.storage-item-chk[data-storage-id]')) input.addEventListener('change', () => {
    if (input.disabled || storageCleaning || storageScanning) return;
    const selected = new Set(storageSelectedIds);
    const id = input.dataset.storageId!;
    if (input.checked && storageScan?.ok && storageScan.items.some((item) => item.id === id && item.safeToClean)) selected.add(id);
    else selected.delete(id);
    storageSelectedIds = [...selected];
    storageConfirmOpen = false;
    render();
  });
  on('storage-request-clean-btn', () => { if (!storageCleaning && !storageScanning && selectedSafeStorageIds().length) { storageConfirmOpen = true; render(); } });
  on('storage-cancel-clean-btn', () => { storageConfirmOpen = false; render(); });
  on('storage-confirm-clean-btn', () => { void cleanStorage(); });
}

function effortDisplayName(effort: string): string {
  if (effort === 'low') return appText('低 · 极速', 'Low · Fast');
  if (effort === 'high') return appText('高 · 深度', 'High · Deep');
  if (effort === 'xhigh') return appText('超高 · 极限', 'Max · Ultra');
  return appText('中 · 均衡', 'Med · Balanced');
}

/** 沿用现有卡片样式，停用模块只保留状态和恢复入口。 */
function renderDisabledModuleCard(module: 'usageDashboard' | 'quotaMonitor'): string {
  const usage = module === 'usageDashboard';
  const title = usage
    ? appText('用量统计已关闭', 'Usage Analytics Disabled')
    : appText('额度监控已关闭', 'Quota Monitor Disabled');
  const buttonId = usage ? 'enable-usage-dashboard' : 'enable-quota-monitor';
  const enableBtn = appText('一键开启', 'Enable Now');
  return `<section class="card" aria-label="${title}"><div class="card-head">
    <div class="card-title">${title}</div>
    <button type="button" class="btn is-sm" id="${buttonId}">${enableBtn}</button>
  </div></section>`;
}

function isAuxPaneLayout(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth > 0 && window.innerWidth <= 520;
}

function syncAuxPaneLayout(): void {
  if (typeof document === 'undefined' || !document.documentElement) return;
  const compact = isAuxPaneLayout();
  document.documentElement.setAttribute('data-prism-layout', compact ? 'aux-pane' : 'full');
}

function renderAuxPaneSessionPulse(data: OverviewPayload, locale: string): string {
  const s = data.activeSession;
  if (!s) return '';
  const pct = Math.max(0, Math.min(100, Number(s.contextUsagePercent ?? 0)));
  const forkMeta = s.forkMeta;
  const badges: string[] = [];
  if (forkMeta?.isFork) {
    badges.push(`<span class="ov-aux-pill">${esc(forkMeta.sessionKind === 'btw' ? '/btw' : 'Fork')}${forkMeta.forkStepIndex !== null ? ` #${forkMeta.forkStepIndex}` : ''}</span>`);
  }
  if (forkMeta?.worktreeId) {
    badges.push(`<span class="ov-aux-pill">WT</span>`);
  }
  const tp = data.taskProgress;
  const taskHint = tp && tp.totalSteps > 0
    ? `${tp.completedSteps}/${tp.totalSteps}${typeof tp.percent === 'number' ? ` (${Math.round(tp.percent)}%)` : ''}`
    : '';
  return `
    <section class="ps-card ov-aux-pulse-card" aria-label="${esc(pickLocaleText(locale, '当前会话实时脉冲', 'Active Session Pulse'))}">
      <div class="ov-aux-pulse-head">
        <span class="ov-aux-pulse-title" title="${esc(s.title)}">${esc(s.title || pickLocaleText(locale, '当前活跃会话', 'Active Session'))}</span>
        <span class="ov-aux-pulse-badges">${badges.join('')}</span>
      </div>
      <div class="ov-aux-meter-row">
        <span class="ov-aux-meter-label">${esc(pickLocaleText(locale, '上下文水位', 'Context'))}</span>
        <span class="ps-mono ps-tabular ov-aux-meter-val">${pct.toFixed(1)}% · ${Math.round((s.contextUsedTokens || 0) / 1000)}K / ${Math.round((s.contextMaxTokens || 0) / 1000)}K</span>
      </div>
      <div class="ov-aux-meter-track" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100">
        <div class="ov-aux-meter-fill" style="width:${pct.toFixed(1)}%"></div>
      </div>
      <div class="ov-aux-pulse-foot ps-mono ps-tabular">
        <span>${esc(s.modelName || '—')}</span>
        <span>${s.streamingTps ? `${Math.round(s.streamingTps)} tok/s` : ''}${taskHint ? ` · ${esc(pickLocaleText(locale, '任务', 'Tasks'))} ${esc(taskHint)}` : ''}</span>
      </div>
    </section>
  `;
}

/** 全局总览主页：额度和用量分别门控，保留仍启用模块的展示。 */
function renderOverviewTab(data: OverviewPayload): string {
  const locale = resolveUiLocale(data);
  syncAuxPaneLayout();
  const auxPulse = renderAuxPaneSessionPulse(data, locale);
  const quotaEnabled = data.settings.modules.quotaMonitor !== false;
  const quotaCard = quotaEnabled ? renderOverviewQuotaCard(data.quota, esc, locale) : renderDisabledModuleCard('quotaMonitor');
  if (data.settings.modules.usageDashboard === false) {
    return `<div class="ov-shell">${auxPulse}${quotaCard}${renderDisabledModuleCard('usageDashboard')}</div>`;
  }
  const rich: RichUsageDashboardData | null = analyticsData?.richUsage ?? data.richUsage ?? null;
  const bundle = analyticsData?.detailedUsage ?? data.detailedUsage ?? null;
  usageUiState.range = usageRange;

  // 清空停用前的额度缓存，复用现有总览布局中的空卡位置放置开启入口。
  const quota = quotaEnabled ? data.quota : { ...data.quota, groups: [], models: [], nextResetAtMs: null, errorMessage: appText('额度监控已关闭', 'Quota Monitor Disabled') };
  const html = renderUsageOverviewSection({
    quota,
    rich,
    bundle,
    analytics: analyticsData,
    activeSessionFallbackTps: data.activeSession?.streamingTps ?? null,
    activeSessionFallbackTtft: data.activeSession?.avgTtftMs ?? null,
    loadingAnalytics,
    state: usageUiState,
    locale,
    hideAccountIdentity: data.settings.appearance.hideAccountIdentity === true,
    esc
  });
  const withPulse = auxPulse ? html.replace('<div class="ov-shell">', `<div class="ov-shell">${auxPulse}`) : html;
  return quotaEnabled ? withPulse : withPulse.replace(renderOverviewQuotaCard(quota, esc, locale), quotaCard);
}

/** 默认模型元素实验台（与全局总览、偏好设置统一 ADG 全宽铺满卡片语言） */
function renderQuotaTab(data: OverviewPayload): string {
  const dm = data.settings.defaultModel;
  const hasModel = Boolean(dm.modelLabel);
  const symTone = hasModel
    ? (dm.elementSymbol && FEATURED_BY_SYMBOL.get(dm.elementSymbol)?.tone) || 'mint'
    : 'neutral';
  const effortId = dm.effort === 'low' || dm.effort === 'high' || dm.effort === 'xhigh' ? dm.effort : 'medium';
  const isActive = dm.enabled && hasModel;
  const cardTitle = appText('新建对话默认模型与思考强度', 'Default Model & Reasoning Effort for New Chats');
  const cardDesc = appText(
    '开启后，在 Antigravity 新建空白对话时将自动切换为你选定的默认模型与思考档位；长按主界面模型下拉也可随时为当前对话临时切换。',
    'When enabled, new blank conversations in Antigravity automatically switch to your chosen default model and reasoning effort. Press and hold the host model selector anytime to override for the current chat.'
  );
  const statusLabel = isActive
    ? appText('已启用', 'Enabled')
    : appText('未启用', 'Disabled');
  const toggleTitle = appText(
    '新建空白对话时自动应用默认模型与思考强度',
    'Automatically apply default model and reasoning effort on new blank chats'
  );
  const unsetModelText = appText(
    '尚未指定默认模型（请在下方的元素周期表中点选并反应保存）',
    'No default model selected yet (pick an element below and synthesize to save)'
  );
  const effortLabel = appText('默认思考强度', 'Default Effort');
  const clearBtnLabel = appText('清除默认配置', 'Clear Default');

  return `
    <div class="ov-shell ps-quota-shell">
      ${data.settings.modules.quotaMonitor === false ? renderDisabledModuleCard('quotaMonitor') : ''}
      <section class="ps-card ps-quota-default-card" data-enabled="${isActive ? 'true' : 'false'}" data-heat="${effortId}" data-tone="${symTone}" aria-label="${esc(cardTitle)}">
        <div class="ps-quota-prism-beam" aria-hidden="true"></div>
        <div class="ps-quota-card-head">
          <div class="ps-quota-card-copy">
            <h2 class="ps-quota-card-title">${esc(cardTitle)}</h2>
            <p class="ps-quota-card-desc">${esc(cardDesc)}</p>
          </div>
          <div class="ps-quota-card-controls">
            <span class="badge ps-quota-status-badge ${isActive ? 'available' : 'unknown'}"><span class="ps-quota-live-dot" aria-hidden="true"></span>${esc(statusLabel)}</span>
            <label class="switch" title="${esc(toggleTitle)}">
              <input type="checkbox" id="default-model-enabled-toggle" ${dm.enabled ? 'checked' : ''} />
              <span class="slider"></span>
            </label>
          </div>
        </div>
        <div class="ps-quota-summary-bar" data-tone="${symTone}">
          <div class="ps-quota-summary-main">
            <span class="mlab-cur-sym ps-quota-sym tone-${symTone}">${esc(dm.elementSymbol || '—')}</span>
            <div class="ps-quota-summary-text">
              <div class="ps-quota-model-name">${hasModel ? esc(dm.modelLabel) : esc(unsetModelText)}</div>
              <div class="ps-quota-effort mono">
                <span class="ps-quota-effort-label">${esc(effortLabel)}</span>
                <span class="ps-quota-effort-pill" data-heat="${effortId}">${esc(effortDisplayName(dm.effort))}</span>
              </div>
            </div>
          </div>
          <div class="ps-quota-summary-actions">
            ${defaultModelTip ? `<span class="ps-quota-tip">${esc(defaultModelTip)}</span>` : ''}
            ${hasModel ? `<button type="button" id="clear-default-model-btn" class="ps-btn ps-btn-secondary">${esc(clearBtnLabel)}</button>` : ''}
          </div>
        </div>
      </section>

      <div id="model-lab-mount" class="ps-quota-lab-mount"></div>
    </div>
  `;
}

function shouldShowAgyCliDialog(data: OverviewPayload): boolean {
  if (agyCliDialogKeepOpenAfterInstall) return true;
  if (agyCliDialogDismissedThisSession) return false;
  if (data.agyCliStatus?.available !== false) return false;
  if (data.settings.agyCli?.installPromptDeferred) return false;
  return true;
}

async function deferAgyCliPrompt(): Promise<void> {
  if (agyCliInstalling) return;
  const reqId = ++agyCliReqSeq;
  const appearanceVersion = appearanceRequestSeq;
  agyCliDialogDismissedThisSession = true;
  agyCliDialogKeepOpenAfterInstall = false;
  agyCliTip = uiText('set.agyCli.deferredTip', undefined, '已推迟安装提示，可随时在「偏好设置」中一键安装 agy CLI。');
  if (overview) {
    overview = {
      ...overview,
      settings: {
        ...overview.settings,
        agyCli: {
          installPromptDeferred: true,
          deferredAtMs: Date.now()
        }
      }
    };
  }
  render();
  try {
    const res = await callAppTool<{ ok?: boolean; settings?: PluginSettings }>('app_agy_cli_control', {
      action: 'defer_prompt'
    });
    if (reqId !== agyCliReqSeq) return;
    if (res?.settings && overview) {
      overview.settings = preserveOptimisticAppearance(res.settings, appearanceVersion);
      renderWhenIdle();
    }
  } catch {
    // 本地本次会话已关闭弹窗，避免阻塞用户继续操作
  }
}

async function runAgyCliRecheck(): Promise<void> {
  if (agyCliInstalling || agyCliChecking) return;
  const reqId = ++agyCliReqSeq;
  const appearanceVersion = appearanceRequestSeq;
  agyCliChecking = true;
  agyCliTip = '';
  render();
  try {
    const res = await callAppTool<{ ok?: boolean; agyCliStatus?: AgyCliStatus; settings?: PluginSettings }>(
      'app_agy_cli_control',
      { action: 'recheck' }
    );
    if (reqId !== agyCliReqSeq) return;
    agyCliChecking = false;
    if (res?.agyCliStatus && overview) {
      overview.agyCliStatus = res.agyCliStatus;
    }
    if (res?.settings && overview) {
      overview.settings = preserveOptimisticAppearance(res.settings, appearanceVersion);
    }
    if (res?.agyCliStatus?.available) {
      agyCliTip = appText(
        `已检测到本机 agy CLI（${res.agyCliStatus.version || 'available'}），相关功能已恢复可用。`,
        `Detected local agy CLI (${res.agyCliStatus.version || 'available'}); affected features are now ready.`
      );
      if (document.getElementById('agy-cli-missing-dialog')) {
        agyCliDialogKeepOpenAfterInstall = true;
      }
    } else {
      agyCliTip = appText(
        '仍未检测到本机 agy CLI，可点击上方按钮一键安装或复制命令在终端手动安装。',
        'Local agy CLI is still not detected. Use one-click install above or copy the terminal command.'
      );
    }
    renderWhenIdle();
  } catch (err) {
    if (reqId !== agyCliReqSeq) return;
    agyCliChecking = false;
    const errMsg = err instanceof Error ? err.message : String(err);
    agyCliTip = appText(`检测失败：${errMsg}`, `Detection failed: ${errMsg}`);
    renderWhenIdle();
  }
}

async function runAgyCliInstall(fromDialog: boolean): Promise<void> {
  if (agyCliInstalling || agyCliChecking) return;
  const reqId = ++agyCliReqSeq;
  const appearanceVersion = appearanceRequestSeq;
  agyCliInstalling = true;
  agyCliInstallResult = null;
  agyCliTip = '';
  if (fromDialog) {
    agyCliDialogKeepOpenAfterInstall = true;
  }
  render();
  try {
    const res = await callAppTool<AgyCliInstallResult & { settings?: PluginSettings }>('app_agy_cli_control', {
      action: 'install'
    });
    if (reqId !== agyCliReqSeq) return;
    agyCliInstalling = false;
    const fallbackManual =
      overview?.agyCliStatus?.manualInstallCommand || 'curl -fsSL https://antigravity.google/cli/install.sh | bash';
    const noResp = appText('安装服务未返回结果，请重试或复制命令在终端安装。', 'Installer returned no response. Please retry or use the terminal command.');
    agyCliInstallResult = res || {
      ok: false,
      installedAtMs: Date.now(),
      message: noResp,
      steps: [],
      manualCommand: fallbackManual,
      agyCliStatus: overview?.agyCliStatus || { available: false, checkedAtMs: Date.now() },
      error: noResp
    };
    if (res?.agyCliStatus && overview) {
      overview.agyCliStatus = res.agyCliStatus;
    }
    if (res?.settings && overview) {
      overview.settings = preserveOptimisticAppearance(res.settings, appearanceVersion);
    }
    if (agyCliInstallResult.ok && !fromDialog) {
      await refreshOverview(false);
    } else {
      renderWhenIdle();
    }
  } catch (err) {
    if (reqId !== agyCliReqSeq) return;
    agyCliInstalling = false;
    const errMsg = err instanceof Error ? err.message : String(err);
    const fallbackManual =
      overview?.agyCliStatus?.manualInstallCommand || 'curl -fsSL https://antigravity.google/cli/install.sh | bash';
    agyCliInstallResult = {
      ok: false,
      installedAtMs: Date.now(),
      message: appText(`安装 agy CLI 失败：${errMsg}`, `Failed to install agy CLI: ${errMsg}`),
      steps: [],
      manualCommand: fallbackManual,
      agyCliStatus: overview?.agyCliStatus || { available: false, checkedAtMs: Date.now() },
      error: errMsg
    };
    renderWhenIdle();
  }
}

async function copyAgyCliManualCommand(): Promise<void> {
  const manualCmd =
    agyCliInstallResult?.manualCommand ||
    overview?.agyCliStatus?.manualInstallCommand ||
    'curl -fsSL https://antigravity.google/cli/install.sh | bash';
  let copied = false;
  try {
    const res = await callAppTool<{ ok?: boolean; message?: string }>('app_agy_cli_control', {
      action: 'copy_command'
    });
    copied = Boolean(res?.ok);
    if (!copied && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(manualCmd);
      copied = true;
    }
  } catch {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(manualCmd);
        copied = true;
      } catch {
        copied = false;
      }
    }
  }
  if (copied) {
    agyCliCmdCopied = true;
    if (agyCliCopyTimer !== null) window.clearTimeout(agyCliCopyTimer);
    agyCliCopyTimer = window.setTimeout(() => {
      agyCliCopyTimer = null;
      agyCliCmdCopied = false;
      renderWhenIdle();
    }, 1800);
    agyCliTip = appText('已复制官方安装命令到剪贴板，在终端执行完成后点击「重新检测」即可。', 'Copied official install command. Run it in your terminal, then click Re-check.');
  } else {
    agyCliCmdCopied = false;
    agyCliTip = appText('复制失败，请手动选中上方命令复制到终端执行。', 'Copy failed. Please select and copy the command above manually.');
  }
  renderWhenIdle();
}

function teardownDynamicWidgets(): void {
  activeModelLab?.destroy();
  activeModelLab = null;
}

function render(): void {
  if (isGlobalComposing) { deferredBackgroundRender = true; return; }
  // 整页重建前记录当前滚动位置，切换开关或异步刷新后恢复视口不跳变
  const restoreTopTab = document.activeElement?.classList?.contains?.('ps-tab-btn');
  const restoreSection = document.activeElement?.classList?.contains?.('ps-nav-item');
  const savedWinScrollY = typeof window.scrollY === 'number' ? window.scrollY : 0;
  const savedMainScrollTop = (document.querySelector?.('.ps-main') as HTMLElement | null)?.scrollTop ?? 0;
  const savedSidebarScrollTop = (document.querySelector?.('.ps-sidebar') as HTMLElement | null)?.scrollTop ?? 0;
  // settings-import-paste-input 由 importPasteDraft 状态驱动渲染，避免导入成功后被旧 DOM 值回填残留
  const formDrafts = ['folder-create-project', 'folder-create-parent', 'folder-create-name',
    'autorule-name', 'autorule-match-type', 'autorule-pattern', 'autorule-folder']
    .filter((id) => id.startsWith('folder-create-') ? !resetFolderForm : id.startsWith('autorule-') ? !resetRuleForm : true)
    .map((id) => ({ id, value: (document.getElementById(id) as HTMLInputElement | null)?.value }));
  const ruleTags = resetRuleForm ? [] : [...document.querySelectorAll<HTMLInputElement>('.autorule-tag-chk[data-tag-id]')]
    .filter((tag) => tag.checked).map((tag) => tag.dataset.tagId);
  resetFolderForm = resetRuleForm = false;
  // 原生 details 重建时保留用户对各分组抽屉的展开状态；异步返回或切换开关不应把正在使用的抽屉折回。
  const drawerIds = [
    'settings-legacy-theme-drawer',
    'settings-desktop-window-drawer',
    'settings-desktop-mascot-drawer',
    'settings-desktop-model-drawer',
    'settings-ux-files-drawer',
    'settings-ux-space-drawer',
    'settings-folders-drawer',
    'settings-autorules-drawer'
  ];
  const drawerState = drawerIds.map((id) => ({
    id, open: (document.getElementById(id) as HTMLDetailsElement | null)?.open
  }));
  // 重建后保留设置搜索框的焦点及光标，避免输入被打断。
  const focusedInput = document.activeElement instanceof HTMLInputElement
    && document.activeElement.id === 'settings-search-input'
    ? { id: document.activeElement.id, start: document.activeElement.selectionStart, end: document.activeElement.selectionEnd }
    : null;
  teardownDynamicWidgets();

  if (!overview) {
    root.innerHTML = '<div class="card"><div class="empty-hint">正在连接 Agy Prism Suite...</div></div>';
    return;
  }

  syncModuleGates();
  const isQuotaTab = activeTab === 'quota';
  root.classList.toggle('is-compact', overview.settings.appearance.compactDensity);
  root.classList.toggle('is-settings-shell', activeTab === 'settings');
  root.classList.toggle('is-quota-shell', isQuotaTab);
  document.documentElement?.classList?.toggle('ps-lock-viewport', isQuotaTab);

  const hasPendingUpdate = isPendingPluginUpdate(pluginUpdateCheck, overview);
  const tabs: Array<{ id: DashboardTabId; label: string; dot?: boolean }> = [
    { id: 'overview', label: uiText('tab.overview', undefined, '全局总览') },
    { id: 'quota', label: uiText('tab.defaultModel', undefined, '默认模型') },
    { id: 'settings', label: uiText('tab.settings', undefined, '偏好设置'), dot: hasPendingUpdate }
  ];

  const updateBannerHtml =
    hasPendingUpdate && pluginUpdateCheck && activeTab === 'overview'
      ? `
        <div id="plugin-update-banner" class="ps-update-banner" role="status">
          <div class="ps-update-banner-copy">
            <span class="ps-update-banner-title">
              <span class="ps-update-banner-dot" aria-hidden="true"></span>
              <span>${esc(uiText('set.update.bannerTitle', { latest: formatUpdateVersionBadge(pluginUpdateCheck) }, `发现 Agy Prism Suite 新版本 ${formatUpdateVersionBadge(pluginUpdateCheck)}`))}</span>
            </span>
            <span class="ps-update-banner-meta">${esc(uiText('set.update.bannerMeta', { cur: pluginUpdateCheck.currentVersion }, `当前运行 v${pluginUpdateCheck.currentVersion}，前往「偏好设置 → 关于」查看完整更新内容或一键升级`))}</span>
          </div>
          <div class="ps-update-banner-actions">
            <button type="button" id="plugin-update-banner-open" class="ps-btn ps-btn-primary ps-btn-xs">${esc(uiText('set.update.bannerAction', undefined, '查看更新'))}</button>
            <button type="button" id="plugin-update-banner-dismiss" class="ps-btn ps-btn-ghost ps-btn-xs">${esc(uiText('set.update.bannerDismiss', undefined, '忽略此版'))}</button>
          </div>
        </div>
      `
      : '';

  let bodyHtml = '';
  if (activeTab === 'overview') bodyHtml = `${updateBannerHtml}${renderOverviewTab(overview)}`;
  else if (activeTab === 'quota') bodyHtml = renderQuotaTab(overview);
  else {
    bodyHtml = renderSettingsView({
      data: overview,
      sectionFilter: settingsSection,
      settingsSearchQuery,
      titlePromptDraft,
      fastActionOutput,
      settingsBackupTip,
      lastExportedBackup,
      localBackups,
      localBackupsLoading,
      importRestoreSecrets,
      importPasteDraft,
      openDesktopDrawerId,
      autoTitleTip,
      notifTestTip,
      webhookUrlDraft,
      mascotModelDraft,
      autoTitleModelDraft,
      taxonomyStore, taxonomyProjectLabels, taxonomyProjectAliases, taxonomyLoading, taxonomyFoldersTip, taxonomyRulesTip, folderEditingId,
      storageScan, storageScanning, storageCleaning, storageSelectedIds, storageConfirmOpen, storageTip,
      conflictDoctorLoading,
      pluginUpdateCheck,
      pluginUpdateApply,
      pluginUpdateChecking,
      pluginUpdateApplying,
      pluginUpdateApplyingForce,
      pluginUpdateForceConfirmOpen,
      pluginUpdateTip,
      repoUrlCopied,
      agyCliInstalling,
      agyCliChecking,
      agyCliCmdCopied,
      agyCliInstallResult,
      agyCliTip,
      esc,
      fmtTime,
      uiText
    });
  }

  const showCliDialog = shouldShowAgyCliDialog(overview);
  const cliDialogHtml = showCliDialog
    ? renderAgyCliMissingDialog({
        data: overview,
        installing: agyCliInstalling,
        checking: agyCliChecking,
        cmdCopied: agyCliCmdCopied,
        installResult: agyCliInstallResult,
        tip: agyCliTip,
        esc,
        uiText
      })
    : '';
  if (!showCliDialog) {
    agyCliDialogAutoFocused = false;
  }

  root.innerHTML = `
    ${renderWorkbenchHeader({
      tabs,
      activeTab,
      syncedAt: fmtClock(overview.quota.fetchedAtMs),
      themeLabelText: overview.settings.appearance.customThemeEnabled
        ? themeLabel(overview.settings.appearance.theme)
        : uiText('set.app.hostThemeShort', undefined, '宿主主题'),
      refreshLabelText: loadingOverview || loadingAnalytics ? uiText('topbar.refreshing') : uiText('topbar.refresh'),
      loadingOverview: loadingOverview || loadingAnalytics,
      navAriaLabel: uiText('topbar.nav', undefined, '主导航'),
      syncedAtLabel: uiText('topbar.updated', undefined, '更新于'),
      esc
    })}
    <div id="tab-content" role="tabpanel" aria-labelledby="ps-tab-${activeTab}" tabindex="0" class="${activeTab === 'settings' ? 'ps-tab-content-settings' : 'ps-page-wrap'}">${bodyHtml}</div>
    ${cliDialogHtml}
  `;

  for (const { id, open } of drawerState) {
    const drawer = document.getElementById(id) as HTMLDetailsElement | null;
    if (drawer && open !== undefined && id !== openDesktopDrawerId) drawer.open = open;
  }
  if (openDesktopDrawerId) {
    const targetDrawer = document.getElementById(openDesktopDrawerId) as HTMLDetailsElement | null;
    if (targetDrawer) targetDrawer.open = true;
    openDesktopDrawerId = null;
  }
  for (const { id, value } of formDrafts) {
    const input = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
    if (!input || value === undefined) continue;
    const tagName = (input as { tagName?: string }).tagName?.toUpperCase();
    if (tagName === 'SELECT') {
      const selectEl = input as HTMLSelectElement;
      const optionVals = [...(selectEl.options ?? [])].map((opt) => opt.value);
      if (optionVals.includes(value)) {
        selectEl.value = value;
      } else {
        const canonicalVal = id === 'folder-create-project'
          ? resolveSettingsCanonicalProjectKey(value, taxonomyProjectAliases)
          : '';
        if (canonicalVal && optionVals.includes(canonicalVal)) {
          selectEl.value = canonicalVal;
        }
        // 不存在的旧值绝不强写回 select，避免将其置为空白 selectedIndex = -1
      }
      continue;
    }
    input.value = value;
  }
  for (const tag of document.querySelectorAll<HTMLInputElement>('.autorule-tag-chk[data-tag-id]')) tag.checked = ruleTags.includes(tag.dataset.tagId);
  bindEvents(overview);
  mountCanvasWidgets(overview);
  void ensureConflictDoctorLoaded();
  if (showCliDialog && !agyCliDialogAutoFocused) {
    agyCliDialogAutoFocused = true;
    document.getElementById('agy-cli-missing-dialog')?.focus({ preventScroll: true });
  }
  if (focusedInput) {
    const input = document.getElementById(focusedInput.id) as HTMLInputElement | null;
    input?.focus();
    input?.setSelectionRange(focusedInput.start, focusedInput.end);
  }
  if (pendingFolderFocus && !taxonomyLoading) {
    // 排序后保持焦点在当前按钮；若到达首尾边界致原按钮禁用，自动转交同分区反向排序按钮。
    const { folderId, dir } = pendingFolderFocus;
    pendingFolderFocus = null;
    const primarySel = dir === 'up' ? `.folder-move-up-btn[data-folder-id]` : `.folder-move-down-btn[data-folder-id]`;
    const fallbackSel = dir === 'up' ? `.folder-move-down-btn[data-folder-id]` : `.folder-move-up-btn[data-folder-id]`;
    const matchById = (sel: string) => [...document.querySelectorAll<HTMLButtonElement>(sel)].find((btn) => btn.dataset.folderId === folderId) ?? null;
    const primary = matchById(primarySel);
    const targetBtn = primary && !primary.disabled ? primary : matchById(fallbackSel);
    if (targetBtn && !targetBtn.disabled) {
      targetBtn.closest<HTMLElement>('.ps-folder-row')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      targetBtn.focus({ preventScroll: true });
    }
  }
  // 全量渲染会替换焦点节点，只恢复此前正操作的导航，弹窗优先。
  if (!showCliDialog && restoreTopTab) document.querySelector<HTMLElement>('.ps-tab-btn.is-active')?.focus({ preventScroll: true });
  if (activeTab === 'settings') {
    const current = document.querySelector?.<HTMLElement>('.ps-nav-item.is-active');
    const rail = current?.closest?.<HTMLElement>('.ps-nav');
    if (!showCliDialog && restoreSection) current?.focus({ preventScroll: true });
    if (current && rail && rail.scrollWidth > rail.clientWidth) {
      const offset = current.getBoundingClientRect().left - rail.getBoundingClientRect().left;
      rail.scrollLeft += offset - (rail.clientWidth - current.offsetWidth) / 2;
    }
  }
  if (savedMainScrollTop > 0) {
    const nextMain = document.querySelector?.('.ps-main') as HTMLElement | null;
    if (nextMain) nextMain.scrollTop = savedMainScrollTop;
  }
  if (savedSidebarScrollTop > 0) {
    const nextSidebar = document.querySelector?.('.ps-sidebar') as HTMLElement | null;
    if (nextSidebar) nextSidebar.scrollTop = savedSidebarScrollTop;
  }
  if (isQuotaTab) {
    if (typeof window.scrollTo === 'function') window.scrollTo(0, 0);
  } else if (savedWinScrollY > 0 && typeof window.scrollTo === 'function') {
    window.scrollTo(0, savedWinScrollY);
  }
}

function mountCanvasWidgets(data: OverviewPayload): void {
  const mlabMount = document.getElementById('model-lab-mount');
  if (mlabMount) {
    const locale = resolveUiLocale(data);
    activeModelLab = new ModelLabWidget(mlabMount, {
      locale,
      actionLabel: appText('设为默认', 'Set Default'),
      modeHint: appText(
        '选择元素与思考强度，反应完成后将保存为全局新建对话默认模型',
        'Select an element and reasoning effort; once synthesized, it will be saved as the global default for new chats'
      ),
      onModelPicked: (modelLabel, heat, symbol) => {
        defaultModelTip = appText(
          `已设为默认：${modelLabel} (${effortDisplayName(heat)})`,
          `Default set: ${modelLabel} (${effortDisplayName(heat)})`
        );
        void updateSettingPatch({
          defaultModel: {
            enabled: true,
            modelLabel,
            effort: heat,
            elementSymbol: symbol
          }
        });
        return {
          ok: true,
          appliedLabel: appText(
            `${modelLabel}（已设为新建默认）`,
            `${modelLabel} (set as new chat default)`
          )
        };
      }
    });
    activeModelLab.setAnimated(data.settings.appearance.vialAnimation && data.settings.appearance.motionLevel !== 'off');
    activeModelLab.setModels(data.quota.models);
    if (data.settings.defaultModel.modelLabel) {
      activeModelLab.setActiveModelPreview(
        data.settings.defaultModel.modelLabel,
        data.settings.defaultModel.elementSymbol || undefined,
        data.settings.defaultModel.effort
      );
    }
  }
}

function clearSettingsSearch(): void {
  settingsSearchQuery = '';
  const input = document.getElementById('settings-search-input') as HTMLInputElement | null;
  if (input) input.value = '';
  syncSettingsSearchDom();
  input?.focus();
}

function bindSettingToggles(container: ParentNode): void {
  for (const input of container.querySelectorAll<HTMLInputElement>('input[data-toggle-key]')) {
    input.addEventListener('change', () => {
      if (input.disabled) return;
      const parts = (input.dataset.toggleKey || '').split('.').filter(Boolean);
      if (parts.length === 2) {
        void updateSettingPatch({ [parts[0]]: { [parts[1]]: input.checked } });
      } else if (parts.length === 3) {
        void updateSettingPatch({ [parts[0]]: { [parts[1]]: { [parts[2]]: input.checked } } });
      }
    });
  }
}

function bindSettingsJumps(container: ParentNode): void {
  for (const btn of container.querySelectorAll<HTMLButtonElement>('.settings-nav-pill, .settings-sec-jump-btn, .settings-search-jump-btn')) {
    btn.addEventListener('click', () => {
      const sec = btn.dataset.settingsSec as SettingsSectionId | undefined;
      const targetDrawer = btn.dataset.targetDrawer || null;
      if (sec) {
        const shouldRefreshDoctor = sec === 'diagnostics' && Boolean(overview?.conflictDoctor);
        settingsSearchQuery = '';
        settingsSection = sec;
        const isScrollAnchor =
          targetDrawer === 'settings-update-section' ||
          targetDrawer === 'settings-agy-cli-section' ||
          targetDrawer === 'settings-github-section' ||
          targetDrawer === 'settings-about-intro-section';
        openDesktopDrawerId = isScrollAnchor ? null : targetDrawer;
        render();
        if (isScrollAnchor && targetDrawer) {
          document.getElementById(targetDrawer)?.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
        }
        if (targetDrawer === 'settings-folders-drawer' && taxonomyStore === null && !taxonomyLoading && !taxonomyFoldersTip) void controlTaxonomy('get', {}, 'folders');
        if (targetDrawer === 'settings-autorules-drawer' && taxonomyStore === null && !taxonomyLoading && !taxonomyRulesTip) void controlTaxonomy('get');
        if (shouldRefreshDoctor) void refreshConflictDoctor(true);
      }
    });
  }
  for (const btn of container.querySelectorAll<HTMLButtonElement>('.ps-search-clear-btn')) btn.addEventListener('click', clearSettingsSearch);
}

/** 输入仅替换结果区；搜索框节点、光标及原分组表单草稿始终保留。 */
function syncSettingsSearchDom(): void {
  const results = document.getElementById('settings-search-results');
  if (!overview || !results) return;
  const hasQuery = Boolean(settingsSearchQuery.trim());
  results.innerHTML = hasQuery ? renderSettingsSearchResults({ data: overview, sectionFilter: settingsSection,
    settingsSearchQuery, titlePromptDraft, esc, fmtTime, uiText }) : '';
  results.hidden = !hasQuery;
  const content = document.getElementById('settings-section-content');
  if (content) content.hidden = hasQuery;
  for (const id of ['settings-search-clear', 'settings-search-count', 'settings-search-kbd']) {
    const node = document.getElementById(id);
    if (node) node.hidden = id === 'settings-search-kbd' ? hasQuery : !hasQuery;
  }
  const count = document.getElementById('settings-search-count');
  if (count) count.textContent = hasQuery ? String(results.querySelectorAll('.ps-search-item').length) : '';
  bindSettingToggles(results);
  bindSettingsJumps(results);
}

function bindEvents(data: OverviewPayload): void {
  // 上下方向留给页面滚动；方向键移动沿用点按流程，保留原有懒加载与配置草稿。
  const tabs = [...document.querySelectorAll<HTMLButtonElement>('.ps-tab-btn')];
  tabs.forEach((tab, index) => tab.addEventListener('keydown', (event) => {
    if (event.isComposing || isGlobalComposing || event.keyCode === 229 || event.metaKey || event.altKey || event.ctrlKey) return;
    const target = nextTabIndex(index, tabs.length, event.key);
    if (target === null) return;
    event.preventDefault();
    if (target !== index) tabs[target].click();
  }));
  // 顶栏跨 Tab 公共交互：页签切换、全局刷新与快捷主题切换
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.tab-btn, .jump-tab-btn')) {
    btn.addEventListener('click', () => {
      const rawNext = btn.dataset.tab || btn.dataset.jumpTab;
      if (!rawNext) return;
      if (rawNext === 'hooks' || rawNext === 'diagnostics') {
        activeTab = 'settings';
        settingsSection = 'diagnostics';
      } else if (rawNext === 'overview' || rawNext === 'quota' || rawNext === 'settings') {
        activeTab = rawNext;
      } else {
        activeTab = 'overview';
      }
      render();
      if (activeTab === 'overview') void ensureAnalyticsLoaded(false);
    });
  }

  document.getElementById('refresh-btn')?.addEventListener('click', () => {
    void refreshOverview(true);
    if (activeTab === 'overview') {
      void ensureAnalyticsLoaded(true);
    }
  });

  document.getElementById('quick-theme-btn')?.addEventListener('click', () => {
    const appCfg = overview?.settings.appearance ?? data.settings.appearance;
    if (!appCfg.customThemeEnabled) {
      activeTab = 'settings';
      settingsSection = 'appearance';
      render();
      return;
    }
    const order = PRISM_THEME_IDS;
    const next = order[(order.indexOf(appCfg.theme) + 1) % order.length];
    void updateSettingPatch({ appearance: { theme: next } });
  });

  // 跨页签公共交互：Antigravity CLI (agy) 缺失引导弹窗与设置页内多入口一键安装/重新检测/推迟/复制命令
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.agy-cli-install-btn')) {
    btn.addEventListener('click', () => {
      void runAgyCliInstall(Boolean(btn.closest('#agy-cli-missing-dialog')));
    });
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.agy-cli-recheck-btn')) {
    btn.addEventListener('click', () => {
      void runAgyCliRecheck();
    });
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.agy-cli-copy-cmd-btn')) {
    btn.addEventListener('click', () => {
      void copyAgyCliManualCommand();
    });
  }
  document.getElementById('agy-cli-dialog-defer-btn')?.addEventListener('click', () => {
    void deferAgyCliPrompt();
  });
  const handleAgyCliDialogClose = () => {
    if (agyCliInstalling) return;
    const installedNow = Boolean(
      overview?.agyCliStatus?.available ||
      (agyCliInstallResult?.ok && agyCliInstallResult.agyCliStatus?.available)
    );
    if (installedNow) {
      agyCliDialogKeepOpenAfterInstall = false;
      agyCliDialogDismissedThisSession = true;
      render();
      void refreshOverview(false);
    } else {
      void deferAgyCliPrompt();
    }
  };
  document.getElementById('agy-cli-dialog-close-btn')?.addEventListener('click', handleAgyCliDialogClose);
  document.getElementById('agy-cli-dialog-done-btn')?.addEventListener('click', () => {
    agyCliDialogKeepOpenAfterInstall = false;
    agyCliDialogDismissedThisSession = true;
    render();
    void refreshOverview(false);
  });
  const cliBackdrop = document.getElementById('agy-cli-missing-backdrop');
  cliBackdrop?.addEventListener('click', (ev) => {
    if (ev.target === cliBackdrop) handleAgyCliDialogClose();
  });

  const bindEnableQuotaMonitor = () => {
    document.getElementById('enable-quota-monitor')?.addEventListener('click', () => {
      void updateSettingPatch({ modules: { quotaMonitor: true } }).then((settings) => {
        if (settings?.modules.quotaMonitor) void refreshOverview(true);
      });
    });
  };

  if (activeTab === 'overview') {
    document.getElementById('enable-usage-dashboard')?.addEventListener('click', () => {
      void updateSettingPatch({ modules: { usageDashboard: true } });
    });
    bindEnableQuotaMonitor();

    // 用量统计大盘交互：时间范围、图表指标/形态/拆分维度/系列点选、模型速度原地排序、53 周热力图、3 格来源筛选与搜索
    for (const btn of document.querySelectorAll<HTMLButtonElement>('.usage-range-btn')) {
      btn.addEventListener('click', () => {
        const r = btn.dataset.range as UsageTimeRange | undefined;
        if (r && r !== usageRange) {
          usageUiState.selectedSeries = null;
          void ensureAnalyticsLoaded(true, r);
        }
      });
    }

    for (const btn of document.querySelectorAll<HTMLButtonElement>('.ud-chart-metric-btn')) {
      btn.addEventListener('click', () => {
        const m = btn.dataset.chartMetric as UsageChartMetric | undefined;
        if (m && m !== usageUiState.chartMetric) {
          usageUiState.chartMetric = m;
          render();
        }
      });
    }

    for (const btn of document.querySelectorAll<HTMLButtonElement>('.ud-chart-type-btn')) {
      btn.addEventListener('click', () => {
        const t = btn.dataset.chartType as UsageChartType | undefined;
        if (t && t !== usageUiState.chartType) {
          usageUiState.chartType = t;
          render();
        }
      });
    }

    for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-series-pick]')) {
      btn.addEventListener('click', () => {
        const key = btn.dataset.seriesPick || '';
        if (!key) return;
        usageUiState.selectedSeries = usageUiState.selectedSeries === key ? null : key;
        render();
      });
    }

    document.querySelector('.ud-clear-series-btn')?.addEventListener('click', () => {
      usageUiState.selectedSeries = null;
      render();
    });

    const bindSpeedTableSort = () => {
      const speedTable = document.getElementById('ud-speed-table') as HTMLTableElement | null;
      if (!speedTable || !speedTable.tBodies[0]) return;
      const tbody = speedTable.tBodies[0];
      const statusEl = document.getElementById('ud-speed-sort-status');
      for (const sortBtn of speedTable.querySelectorAll<HTMLButtonElement>('.ud-sort-btn')) {
        sortBtn.addEventListener('click', () => {
          const key = sortBtn.dataset.speedSort as UsageSpeedSortKey | undefined;
          const th = sortBtn.closest('th');
          if (!key || !th) return;
          const nextDir: 'asc' | 'desc' =
            usageUiState.speedSortKey === key ? (usageUiState.speedSortDir === 'desc' ? 'asc' : 'desc') : key === 'ttft' ? 'asc' : 'desc';
          usageUiState.speedSortKey = key;
          usageUiState.speedSortDir = nextDir;

          for (const h of speedTable.tHead?.rows[0]?.cells ?? []) {
            h.removeAttribute('aria-sort');
          }
          th.setAttribute('aria-sort', nextDir === 'asc' ? 'ascending' : 'descending');

          const colIdx = th.cellIndex;
          const factor = nextDir === 'asc' ? 1 : -1;
          const rows = [...tbody.rows].sort((rA, rB) => {
            const aNum = Number(rA.cells[colIdx]?.dataset.value ?? '0');
            const bNum = Number(rB.cells[colIdx]?.dataset.value ?? '0');
            return (aNum - bNum) * factor;
          });
          for (const r of rows) {
            tbody.appendChild(r);
          }
          if (statusEl) {
            const colLabel = sortBtn.textContent?.trim() || key;
            statusEl.textContent = appText(
              `已按${colLabel}${nextDir === 'asc' ? '升序' : '降序'}排列，共 ${rows.length} 项`,
              `Sorted by ${colLabel} (${nextDir === 'asc' ? 'ascending' : 'descending'}), ${rows.length} items`
            );
          }
        });
      }
    };
    bindSpeedTableSort();

    for (const btn of document.querySelectorAll<HTMLButtonElement>('.heat-metric-btn')) {
      btn.addEventListener('click', () => {
        const m = btn.dataset.metric as UsageHeatMetric | undefined;
        if (m && m !== usageUiState.heatMetric) {
          usageUiState.heatMetric = m;
          render();
        }
      });
    }

    for (const btn of document.querySelectorAll<HTMLButtonElement>('.ov-activity-tab-btn')) {
      btn.addEventListener('click', () => {
        const next = btn.dataset.activityTab as UsageActivityTab | undefined;
        if (next && next !== usageUiState.activityTab) {
          usageUiState.activityTab = next;
          render();
        }
      });
    }

    const logFilterInput = document.getElementById('overview-log-filter') as HTMLInputElement | null;
    const applyOverviewLogFilterPartial = () => {
      if (!logFilterInput || !overview) return;
      usageUiState.logQuery = logFilterInput.value;
      const rich = analyticsData?.richUsage ?? overview.richUsage ?? null;
      const bundle = analyticsData?.detailedUsage ?? overview.detailedUsage ?? null;
      const partial = renderUsageActivityTablePartial({
        rich,
        bundle,
        analytics: analyticsData,
        state: usageUiState,
        locale: resolveUiLocale(overview),
        esc
      });
      const bodyEl = document.getElementById('ov-activity-body');
      if (bodyEl) {
        bodyEl.innerHTML = partial.bodyHtml;
        bindSpeedTableSort();
      }
      const reqTabBtn = document.querySelector<HTMLButtonElement>('.ov-activity-tab-btn[data-activity-tab="requests"]');
      if (reqTabBtn) reqTabBtn.textContent = partial.reqTabLabel;
    };
    logFilterInput?.addEventListener('input', () => {
      if (isGlobalComposing) return;
      applyOverviewLogFilterPartial();
    });
    logFilterInput?.addEventListener('compositionend', () => {
      applyOverviewLogFilterPartial();
    });

    bindUsageChartInteractions(root, esc, resolveUiLocale(data));
    const scrollBehav: ScrollBehavior = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    document.getElementById('plugin-update-banner-open')?.addEventListener('click', () => {
      activeTab = 'settings';
      settingsSection = 'about';
      settingsSearchQuery = '';
      render();
      document.getElementById('settings-update-section')?.scrollIntoView({ behavior: scrollBehav, block: 'start' });
    });
    document.getElementById('plugin-update-banner-dismiss')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement | null;
      const verId = resolveUpdateVersionId(pluginUpdateCheck);
      if (!verId || btn?.disabled) return;
      if (btn) btn.disabled = true;
      const appearanceVersion = appearanceRequestSeq;
      try {
        const res = await callAppTool<{ ok: boolean; settings?: PluginSettings }>('app_plugin_update', {
          action: 'dismiss_update',
          dismissedVersion: verId
        });
        if (res?.ok && res.settings && overview) {
          overview.settings = preserveOptimisticAppearance(res.settings, appearanceVersion);
        }
      } catch {
        // 忽略瞬态失败
      } finally {
        if (btn) btn.disabled = false;
      }
      renderWhenIdle();
    });
    return;
  }

  if (activeTab === 'quota') {
    bindEnableQuotaMonitor();
    // 默认模型实验台：开关与清除
    const defModelToggle = document.getElementById('default-model-enabled-toggle') as HTMLInputElement | null;
    defModelToggle?.addEventListener('change', () => {
      void updateSettingPatch({ defaultModel: { enabled: defModelToggle.checked } });
    });
    document.getElementById('clear-default-model-btn')?.addEventListener('click', () => {
      defaultModelTip = appText('已清除新建对话默认模型', 'Default model for new chats cleared');
      void updateSettingPatch({
        defaultModel: { enabled: false, modelLabel: '', effort: 'medium', elementSymbol: '' }
      });
    });
    return;
  }

  // 以下全部属于偏好设置页（不按 settingsSection 跳过绑定，确保跨区或局部测试兼容）
  bindStageEvents();
  const search = document.getElementById('settings-search-input') as HTMLInputElement | null;
  search?.addEventListener('input', () => {
    settingsSearchQuery = search.value;
    if (!isGlobalComposing) syncSettingsSearchDom();
  });
  search?.addEventListener('keydown', (event) => {
    if (isGlobalComposing || event.isComposing || event.keyCode === 229) return;
    if (event.key === 'ArrowDown' && settingsSearchQuery.trim()) {
      const first = document.querySelector<HTMLElement>('#settings-search-results .settings-search-jump-btn');
      if (first) { event.preventDefault(); first.focus(); }
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      clearSettingsSearch();
    }
  });
  document.getElementById('settings-search-clear')?.addEventListener('click', clearSettingsSearch);

  document.getElementById('settings-open-default-model-btn')?.addEventListener('click', () => {
    activeTab = 'quota';
    render();
  });

  // 设置页：4 档一键场景预设 & 脱敏配置导出导入 & 分组筛选
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.settings-preset-btn')) {
    btn.addEventListener('click', async () => {
      const preset = btn.dataset.preset;
      if (!preset) return;
      const mapped = preset === 'full' ? 'prism' : preset;
      const res = await callAppTool<{ ok: boolean; title?: string; settings?: PluginSettings }>('app_settings_backup', {
        action: 'apply_preset',
        presetId: mapped
      });
      if (res?.ok && res.settings && overview) {
        overview = { ...overview, settings: res.settings };
        syncModuleGates();
        const presetSpec = getScenePreset(mapped);
        const presetName = presetSpec ? getScenePresetTitle(presetSpec, resolveUiLocale(overview)) : (res.title || mapped);
        settingsBackupTip = appText(`已应用：${presetName}`, `Applied: ${presetName}`);
        applyAppearanceAttributes(res.settings);
        render();
      } else {
        settingsBackupTip = appText('预设应用失败，请重试。', 'Failed to apply preset. Please try again.');
        render();
      }
    });
  }

  const loadLocalBackupsList = async () => {
    if (localBackupsLoading) return;
    localBackupsLoading = true;
    render();
    const res = await callAppTool<{ ok: boolean; backups?: LocalBackupFileEntry[] }>('app_settings_backup', {
      action: 'list_backups'
    });
    localBackupsLoading = false;
    if (res?.ok && Array.isArray(res.backups)) localBackups = res.backups;
    render();
  };

  const runConfigExport = async (mode: ConfigBackupMode) => {
    const res = await callAppTool<{
      ok: boolean;
      mode?: ConfigBackupMode;
      fileName?: string;
      savedPath?: string;
      json?: string;
      strippedFields?: string[];
      summary?: ConfigBackupSummary;
    }>('app_settings_backup', {
      action: 'export',
      mode,
      saveToFile: true
    });
    if (res?.ok && res.json) {
      const fileName = res.fileName || `agy-prism-backup-${mode}-${new Date().toISOString().slice(0, 10)}.json`;
      triggerBlobDownload(fileName, res.json, 'application/json;charset=utf-8');
      const summary = res.summary ?? {
        settingsSections: 12,
        foldersCount: 0,
        tagsCount: 0,
        autoRulesCount: 0,
        sessionsCount: 0,
        customLocalesCount: 0,
        includesSecrets: mode === 'full'
      };
      lastExportedBackup = {
        mode,
        fileName,
        savedPath: res.savedPath,
        json: res.json,
        summary,
        strippedFields: res.strippedFields ?? []
      };
      if (mode === 'full') {
        settingsBackupTip = appText(
          `已导出全部配置（设置 ${summary.settingsSections} 节 · 分区 ${summary.foldersCount} / 标签 ${summary.tagsCount} / 规则 ${summary.autoRulesCount} · 自定义语言包 ${summary.customLocalesCount} 个）。`,
          `Exported full backup (${summary.settingsSections} sections · ${summary.foldersCount} folders / ${summary.tagsCount} tags / ${summary.autoRulesCount} rules · ${summary.customLocalesCount} custom locales).`
        );
      } else {
        settingsBackupTip =
          res.strippedFields && res.strippedFields.length > 0
            ? appText(
                `已导出脱敏配置，移除 ${res.strippedFields.length} 项敏感信息。`,
                `Exported sanitized backup (${res.strippedFields.length} sensitive fields stripped).`
              )
            : appText('已导出脱敏配置。', 'Exported sanitized backup.');
      }
      if (localBackups !== null) {
        const listRes = await callAppTool<{ ok: boolean; backups?: LocalBackupFileEntry[] }>('app_settings_backup', {
          action: 'list_backups'
        });
        if (listRes?.ok && Array.isArray(listRes.backups)) localBackups = listRes.backups;
      }
      render();
    } else {
      settingsBackupTip = appText('导出配置失败。', 'Failed to export backup.');
      const out = document.getElementById('settings-backup-out');
      if (out) out.textContent = settingsBackupTip;
    }
  };

  const runConfigImport = async (payload: { rawJson?: string; backupFileName?: string }) => {
    const res = await callAppTool<{
      ok: boolean;
      settings?: PluginSettings;
      backupType?: 'full' | 'sanitized' | 'legacy';
      imported?: ConfigBackupImportDetail;
      error?: string;
    }>('app_settings_backup', {
      action: 'import',
      ...payload,
      restoreSecrets: importRestoreSecrets
    });
    if (res?.ok && res.settings && overview) {
      // 推进外观代次并同步基线，防止在途 updateAppearancePatch 回滚覆盖导入的新主题/强调色
      appearanceRequestSeq++;
      confirmedAppearance = {
        theme: res.settings.appearance.theme,
        accentPreset: res.settings.appearance.accentPreset
      };
      overview = { ...overview, settings: res.settings };
      taxonomyStore = null;
      taxonomyProjectLabels = {};
      taxonomyProjectAliases = {};
      folderEditingId = null;
      importPasteDraft = '';
      titlePromptDraft = null;
      webhookUrlDraft = null;
      mascotModelDraft = null;
      autoTitleModelDraft = null;
      syncModuleGates();
      const detail = res.imported;
      const parts: string[] = [];
      if (detail?.settings) parts.push(appText('主配置', 'settings'));
      if (detail?.taxonomyRestored) {
        parts.push(appText(
          `分区 ${detail.foldersCount} / 标签 ${detail.tagsCount} / 规则 ${detail.autoRulesCount}`,
          `${detail.foldersCount} folders / ${detail.tagsCount} tags / ${detail.autoRulesCount} rules`
        ));
      }
      if (detail && detail.customLocalesCount > 0) {
        parts.push(appText(`自定义语言包 ${detail.customLocalesCount} 个`, `${detail.customLocalesCount} custom locales`));
      }
      const secretHint = detail?.restoredSecrets
        ? appText('已同步恢复 Webhook 配置', 'Webhook URL restored')
        : appText('保留本机 Webhook 地址', 'local Webhook URL kept');
      settingsBackupTip = parts.length > 0
        ? appText(`已导入恢复（${parts.join(' · ')}，${secretHint}）。`, `Imported (${parts.join(' · ')}; ${secretHint}).`)
        : appText(`已导入配置，${secretHint}。`, `Backup imported (${secretHint}).`);
      applyAppearanceAttributes(res.settings);
      render();
      void refreshOverview();
      if (openDesktopDrawerId === 'folders' || openDesktopDrawerId === 'autorules') {
        void controlTaxonomy('get', {}, openDesktopDrawerId === 'folders' ? 'folders' : 'rules');
      }
    } else {
      const errText = res?.error || appText('格式错误', 'Invalid format');
      settingsBackupTip = appText(`导入失败：${errText}`, `Import failed: ${errText}`);
      const out = document.getElementById('settings-backup-out');
      if (out) out.textContent = settingsBackupTip;
    }
  };

  document.getElementById('settings-export-full-btn')?.addEventListener('click', () => {
    void runConfigExport('full');
  });

  document.getElementById('settings-export-btn')?.addEventListener('click', () => {
    void runConfigExport('sanitized');
  });

  document.getElementById('export-native-theme-btn')?.addEventListener('click', async (ev) => {
    const btn = ev.currentTarget as HTMLButtonElement | null;
    const tip = document.getElementById('export-native-theme-tip');
    if (btn) btn.disabled = true;
    try {
      const res = await callAppTool<{ ok: boolean; message?: string; error?: string }>('app_settings_backup', {
        action: 'export_native_theme',
        includeWallpaper: true
      });
      if (tip) {
        tip.hidden = false;
        tip.textContent = res?.message || res?.error || '';
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  const runRevealBackup = async (backupFileName?: string) => {
    const res = await callAppTool<{ ok: boolean; message?: string; error?: string }>('app_settings_backup', {
      action: 'reveal_backup',
      ...(backupFileName ? { backupFileName } : {})
    });
    settingsBackupTip = res?.ok
      ? (res.message || appText('已在文件管理器中打开目录。', 'Opened folder in file manager.'))
      : appText(
          `打开目录失败：${res?.error || res?.message || '未知错误'}`,
          `Failed to open folder: ${res?.error || res?.message || 'Unknown error'}`
        );
    const out = document.getElementById('settings-backup-out');
    if (out) out.textContent = settingsBackupTip;
  };

  const fallbackCopyTextInDom = (text: string): boolean => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      ta.style.pointerEvents = 'none';
      document.body.appendChild(ta);
      ta.select();
      const copied = typeof document.execCommand === 'function' && document.execCommand('copy');
      ta.remove();
      return copied;
    } catch {
      return false;
    }
  };

  document.getElementById('settings-backup-copy-btn')?.addEventListener('click', async () => {
    if (!lastExportedBackup?.json) return;
    // 优先经 MCP 后端写入系统原生剪贴板，规避沙箱 webview/iframe 对 navigator.clipboard 的拦截
    const nativeRes = await callAppTool<{ ok: boolean; message?: string; error?: string }>('app_settings_backup', {
      action: 'copy_backup',
      rawJson: lastExportedBackup.json,
      backupFileName: lastExportedBackup.fileName
    });
    if (nativeRes?.ok) {
      settingsBackupTip = appText(
        '已将导出的配置 JSON 复制到系统剪贴板。',
        'Copied exported backup JSON to system clipboard.'
      );
    } else {
      let browserCopied = false;
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(lastExportedBackup.json);
          browserCopied = true;
        }
      } catch {
        browserCopied = false;
      }
      if (!browserCopied) browserCopied = fallbackCopyTextInDom(lastExportedBackup.json);
      settingsBackupTip = browserCopied
        ? appText('已将导出的配置 JSON 复制到剪贴板。', 'Copied exported backup JSON to clipboard.')
        : appText(
            `复制失败：${nativeRes?.error || nativeRes?.message || '请点击「打开所在目录」直接获取备份文件。'}`,
            `Copy failed: ${nativeRes?.error || nativeRes?.message || 'Click "Open Folder" to access the backup file directly.'}`
          );
    }
    const out = document.getElementById('settings-backup-out');
    if (out) out.textContent = settingsBackupTip;
  });

  document.getElementById('settings-backup-reveal-btn')?.addEventListener('click', () => {
    void runRevealBackup(lastExportedBackup?.fileName);
  });

  document.getElementById('settings-import-btn')?.addEventListener('click', () => {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = '.json,application/json';
    picker.addEventListener('change', async () => {
      const file = picker.files?.[0];
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
        settingsBackupTip = appText('配置文件不能超过 2 MB。', 'Backup file cannot exceed 2 MB.');
        const out = document.getElementById('settings-backup-out');
        if (out) out.textContent = settingsBackupTip;
        return;
      }
      try {
        const text = await file.text();
        await runConfigImport({ rawJson: text });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        settingsBackupTip = appText(`导入异常：${msg}`, `Import error: ${msg}`);
        const out = document.getElementById('settings-backup-out');
        if (out) out.textContent = settingsBackupTip;
      }
    });
    picker.click();
  });

  const restoreSecretsChk = document.getElementById('settings-import-restore-secrets') as HTMLInputElement | null;
  restoreSecretsChk?.addEventListener('change', () => {
    importRestoreSecrets = restoreSecretsChk.checked;
  });

  const pasteInput = document.getElementById('settings-import-paste-input') as HTMLTextAreaElement | null;
  pasteInput?.addEventListener('input', () => {
    importPasteDraft = pasteInput.value;
  });

  document.getElementById('settings-import-paste-btn')?.addEventListener('click', () => {
    const text = (pasteInput?.value ?? importPasteDraft).trim();
    if (!text) {
      settingsBackupTip = appText('请先粘贴要导入的配置 JSON 内容。', 'Paste the backup JSON content first.');
      const out = document.getElementById('settings-backup-out');
      if (out) out.textContent = settingsBackupTip;
      return;
    }
    void runConfigImport({ rawJson: text });
  });

  document.getElementById('settings-backup-open-dir-btn')?.addEventListener('click', () => {
    void runRevealBackup();
  });

  document.getElementById('settings-backup-list-refresh-btn')?.addEventListener('click', () => {
    void loadLocalBackupsList();
  });

  if (activeTab === 'settings' && settingsSection === 'backup' && localBackups === null && !localBackupsLoading && !localBackupsAutoFetched) {
    localBackupsAutoFetched = true;
    void Promise.resolve().then(() => loadLocalBackupsList());
  }

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.backup-reveal-btn')) {
    btn.addEventListener('click', () => {
      const fileName = btn.dataset.backupFile;
      if (fileName) void runRevealBackup(fileName);
    });
  }

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.backup-restore-btn')) {
    btn.addEventListener('click', () => {
      const fileName = btn.dataset.backupFile;
      if (fileName) void runConfigImport({ backupFileName: fileName });
    });
  }

  // 单属性分段/选项按钮通用直绑 helper（直绑到按钮以兼容非冒泡事件，并尊重 disabled 状态）
  const bindButtonPatch = (
    selector: string,
    buildPatch: (btn: HTMLButtonElement) => Record<string, unknown> | null
  ) => {
    for (const btn of document.querySelectorAll<HTMLButtonElement>(selector)) {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        const patch = buildPatch(btn);
        if (patch) void updateSettingPatch(patch);
      });
    }
  };

  // 共享预设 + 自定义模型选择绑定（复用于桌宠模型与自动命名模型）
  const bindModelSelectCluster = (opts: {
    idPrefix: string;
    setDraft: (val: string | null) => void;
    buildPatch: (model: string) => Record<string, unknown>;
  }) => {
    const selectEl = document.getElementById(`${opts.idPrefix}-select`) as HTMLSelectElement | null;
    const customInput = document.getElementById(`${opts.idPrefix}-custom`) as HTMLInputElement | null;
    const customSave = document.getElementById(`${opts.idPrefix}-save`) as HTMLButtonElement | null;
    selectEl?.addEventListener('change', () => {
      const v = selectEl.value;
      if (v === '__custom__') {
        opts.setDraft(customInput?.value ?? '');
        if (customInput) {
          customInput.style.display = '';
          customInput.focus();
        }
        if (customSave) customSave.style.display = '';
      } else {
        opts.setDraft(null);
        if (customInput) customInput.style.display = 'none';
        if (customSave) customSave.style.display = 'none';
        void updateSettingPatch(opts.buildPatch(v));
      }
    });
    customInput?.addEventListener('input', () => {
      opts.setDraft(customInput.value);
    });
    const commitCustomModel = () => {
      const v = customInput?.value.trim() || '';
      if (v) {
        opts.setDraft(null);
        void updateSettingPatch(opts.buildPatch(v));
      }
    };
    customSave?.addEventListener('click', commitCustomModel);
    customInput?.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && !ev.isComposing && ev.keyCode !== 229) {
        ev.preventDefault();
        commitCustomModel();
      }
    });
    return { selectEl, customInput };
  };

  const singlePatchBindings: ReadonlyArray<[string, (btn: HTMLButtonElement) => Record<string, unknown> | null]> = [
    ['.i18n-locale-btn', (btn) => (btn.dataset.locale ? { localization: { locale: btn.dataset.locale } } : null)],
    ['.theme-pick-btn', (btn) => (btn.dataset.theme ? { appearance: { theme: btn.dataset.theme as PrismThemeMode } } : null)],
    ['.accent-pick-btn', (btn) => (btn.dataset.accent ? { appearance: { accentPreset: btn.dataset.accent as PrismAccentPreset } } : null)],
    ['.motion-pick-btn', (btn) => (btn.dataset.motion ? { appearance: { motionLevel: btn.dataset.motion as PrismMotionLevel } } : null)],
    ['.corner-pick-btn', (btn) => (btn.dataset.corner ? { appearance: { cornerStyle: btn.dataset.corner } } : null)],
    ['.ambient-pick-btn', (btn) => {
      const val = Number(btn.dataset.ambient);
      return [0, 35, 70, 100].includes(val) ? { appearance: { ambientIntensity: val } } : null;
    }],
    ['.bubble-pick-btn', (btn) => (btn.dataset.bubble ? { appearance: { prismBubbleStyle: btn.dataset.bubble } } : null)],
    ['.wallpaper-pick-btn', (btn) => (btn.dataset.wallpaper ? { appearance: { wallpaperPreset: btn.dataset.wallpaper } } : null)],
    ['.aurora-placement-btn', (btn) => (btn.dataset.auroraPlacement ? { layer2Cdp: { auroraPlacement: btn.dataset.auroraPlacement as PrismAuroraPlacement } } : null)],
    ['.mascot-effort-btn', (btn) => (btn.dataset.mascotEffort ? { layer2Cdp: { mascotEffort: btn.dataset.mascotEffort as AutoTitleEffort } } : null)],
    ['.quota-threshold-btn', (btn) => {
      const th = Number(btn.dataset.threshold || '20');
      return Number.isFinite(th) ? { quota: { lowThresholdPercent: th } } : null;
    }],
    ['.fast-opt-btn', (btn) => (btn.dataset.fastOpt && btn.dataset.val ? { fastSuite: { [btn.dataset.fastOpt]: btn.dataset.val } } : null)],
    ['.auto-title-effort-btn', (btn) => (btn.dataset.effort ? { autoTitle: { effort: btn.dataset.effort as AutoTitleEffort } } : null)],
    ['.radar-stall-btn', (btn) => {
      const sec = Number(btn.dataset.stallSec || '90');
      return Number.isFinite(sec) ? { notifications: { stalledThresholdSec: sec } } : null;
    }]
  ];
  for (const [selector, builder] of singlePatchBindings) {
    bindButtonPatch(selector, builder);
  }

  // 壁纸透明度滑块 + Ghost Transparency 幽灵透视调参（拖动时界面柔和淡至 12%，仅突出当前调节行）
  const wpRange = document.getElementById('wallpaper-opacity-range') as HTMLInputElement | null;
  const wpValEl = document.getElementById('wallpaper-opacity-val');
  if (wpRange) {
    const rowEl = wpRange.closest('.ps-setting-row');
    const enterGhost = () => {
      document.body.classList.add('ps-ghost-tuning');
      rowEl?.classList.add('ps-ghost-focus');
    };
    const exitGhost = () => {
      document.body.classList.remove('ps-ghost-tuning');
      rowEl?.classList.remove('ps-ghost-focus');
    };
    wpRange.addEventListener('pointerdown', enterGhost);
    wpRange.addEventListener('pointerup', exitGhost);
    wpRange.addEventListener('pointercancel', exitGhost);
    wpRange.addEventListener('blur', exitGhost);
    wpRange.addEventListener('input', () => {
      enterGhost();
      const val = Math.max(0, Math.min(45, Math.round(Number(wpRange.value) || 0)));
      if (wpValEl) wpValEl.textContent = `${val}%`;
      if (overview) {
        const isLight = resolveEffectiveLight(overview.settings.appearance.theme);
        syncAppAmbientWallpaper(overview.settings.appearance.wallpaperPreset || 'none', val, !isLight);
      }
    });
    wpRange.addEventListener('change', () => {
      exitGhost();
      const val = Math.max(0, Math.min(45, Math.round(Number(wpRange.value) || 0)));
      void updateSettingPatch({ appearance: { wallpaperOpacity: val } });
    });
  }

  // 流光边框粗细滑块 + 内嵌实时预览胶囊
  const strokeRange = document.getElementById('aurora-stroke-range') as HTMLInputElement | null;
  const strokeValEl = document.getElementById('aurora-stroke-val');
  const strokePreviewEl = document.getElementById('aurora-stroke-preview') as HTMLElement | null;
  if (strokeRange) {
    strokeRange.addEventListener('input', () => {
      const val = Math.max(1, Math.min(4, Math.round((Number(strokeRange.value) || 2) * 2) / 2));
      if (strokeValEl) strokeValEl.textContent = `${val.toFixed(1)}px`;
      if (strokePreviewEl) strokePreviewEl.style.setProperty('--aurora-stroke', `${val}px`);
    });
    strokeRange.addEventListener('change', () => {
      const val = Math.max(1, Math.min(4, Math.round((Number(strokeRange.value) || 2) * 2) / 2));
      void updateSettingPatch({ appearance: { auroraStrokeWidth: val } });
    });
  }

  bindSettingsJumps(document);

  // 多语言导出模板 / 重扫（带 reqSeq 防并发乱序与 DOM 重查）
  const setI18nOutText = (text: string) => {
    const el = document.getElementById('i18n-action-out');
    if (el) el.textContent = text;
  };
  document.getElementById('i18n-export-template-btn')?.addEventListener('click', async () => {
    const reqId = ++i18nActionReqSeq;
    setI18nOutText(appText('正在导出模板…', 'Exporting template...'));
    try {
      const res = await callAppTool<{ ok: boolean; filePath?: string; localizationInfo?: LocalizationOverviewInfo; error?: string }>(
        'app_locale_control',
        { action: 'export_template' }
      );
      if (reqId !== i18nActionReqSeq) return;
      if (res?.ok) {
        if (res.localizationInfo && overview) overview = { ...overview, localizationInfo: res.localizationInfo };
        setI18nOutText(appText(`模板已导出：${res.filePath}`, `Template exported: ${res.filePath}`));
      } else {
        const errText = res?.error || appText('未知错误', 'Unknown error');
        setI18nOutText(appText(`导出失败：${errText}`, `Export failed: ${errText}`));
      }
    } catch (err) {
      if (reqId !== i18nActionReqSeq) return;
      const errText = err instanceof Error ? err.message : String(err);
      setI18nOutText(appText(`导出失败：${errText}`, `Export failed: ${errText}`));
    }
  });

  document.getElementById('i18n-rescan-btn')?.addEventListener('click', async () => {
    const reqId = ++i18nActionReqSeq;
    setI18nOutText(appText('正在扫描语言包…', 'Scanning locale packs...'));
    try {
      const res = await callAppTool<{ ok: boolean; localizationInfo?: LocalizationOverviewInfo; activeCustomLocalePack?: LocalePack | null; error?: string }>(
        'app_locale_control',
        { action: 'list' }
      );
      if (reqId !== i18nActionReqSeq) return;
      if (res?.ok && res.localizationInfo && overview) {
        if (res.activeCustomLocalePack) registerLocalePack(res.activeCustomLocalePack);
        overview = {
          ...overview,
          localizationInfo: res.localizationInfo,
          activeCustomLocalePack: res.activeCustomLocalePack ?? null
        };
        render();
        const total = res.localizationInfo.available.length;
        setI18nOutText(appText(`已找到 ${total} 套语言包。`, `Found ${total} locale packs.`));
      } else {
        const errText = res?.error || appText('未知错误', 'Unknown error');
        setI18nOutText(appText(`扫描失败：${errText}`, `Scan failed: ${errText}`));
      }
    } catch (err) {
      if (reqId !== i18nActionReqSeq) return;
      const errText = err instanceof Error ? err.message : String(err);
      setI18nOutText(appText(`扫描失败：${errText}`, `Scan failed: ${errText}`));
    }
  });

  // 宠物阵容多选
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.mascot-pick-btn')) {
    btn.addEventListener('click', () => {
      const sp = btn.dataset.species as MascotSpecies | undefined;
      if (!sp) return;
      const curL2 = overview?.settings.layer2Cdp;
      const currentRoster: MascotSpecies[] =
        Array.isArray(curL2?.mascotRoster) && curL2.mascotRoster.length > 0
          ? [...curL2.mascotRoster]
          : [curL2?.mascotSpecies || 'prism-sprite'];
      const hintEl = document.querySelector<HTMLElement>('[data-mascot-hint]');
      const showHint = (msg: string) => {
        if (!hintEl) return;
        hintEl.textContent = msg;
        hintEl.classList.add('is-visible');
      };

      const existingIdx = currentRoster.indexOf(sp);
      let nextRoster: MascotSpecies[];
      if (existingIdx >= 0) {
        if (currentRoster.length <= 1) {
          showHint(appText(
            '至少保留 1 只出战宠物；若想隐藏全部宠物请关闭上方总开关。',
            'Keep at least 1 active pet; turn off the master toggle above to hide all pets.'
          ));
          return;
        }
        nextRoster = currentRoster.filter((item) => item !== sp);
      } else {
        if (currentRoster.length >= 6) {
          showHint(appText(
            '最多同时选择 6 只宠物，请先点击取消一只已选宠物。',
            'You can select up to 6 pets at once. Deselect one first.'
          ));
          return;
        }
        nextRoster = [...currentRoster, sp];
      }
      if (hintEl) {
        hintEl.textContent = '';
        hintEl.classList.remove('is-visible');
      }
      void updateSettingPatch({
        layer2Cdp: {
          mascot: true,
          mascotRoster: nextRoster,
          mascotSpecies: nextRoster[0],
          mascotDuo: nextRoster.length >= 2
        }
      });
    });
  }

  bindModelSelectCluster({
    idPrefix: 'mascot-model',
    setDraft: (val) => { mascotModelDraft = val; },
    buildPatch: (model) => ({ layer2Cdp: { mascotModel: model } })
  });
  for (const input of document.querySelectorAll<HTMLInputElement>('input[data-aurora-breathing-toggle]')) {
    input.addEventListener('change', () => {
      if (input.disabled) return;
      void updateSettingPatch({ layer2Cdp: { auroraBreathing: input.checked } });
    });
  }
  const clearAuroraColorSaveTimer = () => {
    if (auroraColorSaveTimer !== null) {
      window.clearTimeout(auroraColorSaveTimer);
      auroraColorSaveTimer = null;
    }
  };
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.aurora-preset-btn')) {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      const preset = btn.dataset.auroraPreset as PrismAuroraColorPreset | undefined;
      if (!preset) return;
      // 取消未落盘的自定义取色器防抖回调，防止刚切回预设后被延迟回调覆盖回 custom
      clearAuroraColorSaveTimer();
      void updateSettingPatch({ layer2Cdp: { auroraColorPreset: preset } });
    });
  }
  const AURORA_ADD_CANDIDATES = ['#34d399', '#38bdf8', '#c084fc', '#fb7185', '#fbbf24', '#22d3ee', '#a78bfa'];
  let auroraCustomDraftColors = normalizeAuroraCustomColors(overview?.settings.layer2Cdp.auroraCustomColors);
  const syncAuroraCustomPreviewDom = (colors: string[]) => {
    const gradient = buildAuroraPreviewGradient(colors);
    const previewBar = document.getElementById('aurora-palette-preview-bar');
    if (previewBar) previewBar.style.background = gradient;
    const customChipBar = document.querySelector<HTMLElement>('.aurora-preset-btn[data-aurora-preset="custom"] .ps-aurora-chip-bar');
    if (customChipBar) customChipBar.style.background = gradient;
  };
  const commitAuroraCustomColors = (colors: string[]) => {
    clearAuroraColorSaveTimer();
    const normalized = normalizeAuroraCustomColors(colors);
    auroraCustomDraftColors = [...normalized];
    syncAuroraCustomPreviewDom(normalized);
    void updateSettingPatch({ layer2Cdp: { auroraColorPreset: 'custom', auroraCustomColors: normalized } });
  };
  for (const input of document.querySelectorAll<HTMLInputElement>('.aurora-custom-color-input')) {
    const idx = Number.parseInt(input.dataset.auroraStopIndex || '-1', 10);
    if (!Number.isInteger(idx) || idx < 0) continue;
    input.addEventListener('input', () => {
      if (input.disabled) return;
      const hex = normalizeHexColor(input.value);
      if (!hex || idx >= auroraCustomDraftColors.length) return;
      auroraCustomDraftColors[idx] = hex;
      const swatch = document.querySelector<HTMLElement>(`[data-aurora-swatch-index="${idx}"]`);
      if (swatch) swatch.style.background = hex;
      const hexInput = document.querySelector<HTMLInputElement>(`.aurora-custom-hex-input[data-aurora-stop-index="${idx}"]`);
      if (hexInput && hexInput.value !== hex) hexInput.value = hex;
      syncAuroraCustomPreviewDom(auroraCustomDraftColors);
      clearAuroraColorSaveTimer();
      const snapshot = [...auroraCustomDraftColors];
      auroraColorSaveTimer = window.setTimeout(() => {
        auroraColorSaveTimer = null;
        void updateSettingPatch({ layer2Cdp: { auroraColorPreset: 'custom', auroraCustomColors: snapshot } });
      }, 140);
    });
    input.addEventListener('change', () => {
      if (input.disabled) return;
      const hex = normalizeHexColor(input.value);
      if (!hex || idx >= auroraCustomDraftColors.length) return;
      const next = [...auroraCustomDraftColors];
      next[idx] = hex;
      commitAuroraCustomColors(next);
    });
  }
  for (const input of document.querySelectorAll<HTMLInputElement>('.aurora-custom-hex-input')) {
    const idx = Number.parseInt(input.dataset.auroraStopIndex || '-1', 10);
    if (!Number.isInteger(idx) || idx < 0) continue;
    const applyHexInput = () => {
      if (input.disabled) return;
      const hex = normalizeHexColor(input.value);
      if (!hex || idx >= auroraCustomDraftColors.length) {
        input.value = auroraCustomDraftColors[idx] ?? DEFAULT_AURORA_CUSTOM_COLORS[0];
        return;
      }
      input.value = hex;
      const colorInput = document.querySelector<HTMLInputElement>(`.aurora-custom-color-input[data-aurora-stop-index="${idx}"]`);
      if (colorInput) colorInput.value = hex;
      const swatch = document.querySelector<HTMLElement>(`[data-aurora-swatch-index="${idx}"]`);
      if (swatch) swatch.style.background = hex;
      const next = [...auroraCustomDraftColors];
      next[idx] = hex;
      commitAuroraCustomColors(next);
    };
    input.addEventListener('change', applyHexInput);
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && !ev.isComposing && ev.keyCode !== 229) {
        ev.preventDefault();
        applyHexInput();
      }
    });
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.aurora-custom-remove-btn')) {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      const idx = Number.parseInt(btn.dataset.auroraStopIndex || '-1', 10);
      if (!Number.isInteger(idx) || idx < 0 || auroraCustomDraftColors.length <= MIN_AURORA_CUSTOM_COLORS) return;
      const next = auroraCustomDraftColors.filter((_, i) => i !== idx);
      commitAuroraCustomColors(next);
    });
  }
  const auroraAddBtn = document.getElementById('aurora-custom-add-btn') as HTMLButtonElement | null;
  auroraAddBtn?.addEventListener('click', () => {
    if (auroraAddBtn.disabled || auroraCustomDraftColors.length >= MAX_AURORA_CUSTOM_COLORS) return;
    const pick = AURORA_ADD_CANDIDATES.find((c) => !auroraCustomDraftColors.includes(c)) ?? '#f472b6';
    commitAuroraCustomColors([...auroraCustomDraftColors, pick]);
  });
  const auroraAccentBtn = document.getElementById('aurora-custom-from-accent-btn') as HTMLButtonElement | null;
  auroraAccentBtn?.addEventListener('click', () => {
    if (auroraAccentBtn.disabled) return;
    const accentColors = resolveAuroraHexColors({
      accentPreset: overview?.settings.appearance.accentPreset,
      colorPreset: 'follow'
    });
    commitAuroraCustomColors(accentColors);
  });
  const auroraResetBtn = document.getElementById('aurora-custom-reset-btn') as HTMLButtonElement | null;
  auroraResetBtn?.addEventListener('click', () => {
    if (auroraResetBtn.disabled) return;
    commitAuroraCustomColors([...DEFAULT_AURORA_CUSTOM_COLORS]);
  });

  // 通用开/关切换
  bindSettingToggles(document);

  // 设置首页「监控与数据」模块总开关（联动三项核心只读模块）
  for (const input of document.querySelectorAll<HTMLInputElement>('input[data-module-core-toggle]')) {
    input.addEventListener('change', () => {
      void updateSettingPatch({
        modules: {
          quotaMonitor: input.checked,
          usageDashboard: input.checked,
          compactRehydrate: input.checked
        }
      });
    });
  }

  // 运行诊断：手动温和重启宿主以开启调试端口 / 强制刷新插件冲突检测
  document.getElementById('l2-relaunch-btn')?.addEventListener('click', async () => {
    const out = document.getElementById('l2-relaunch-out');
    if (out) out.textContent = appText('正在检查宿主进程并触发温和重启…', 'Checking host process and triggering gentle relaunch...');
    const res = await callAppTool<{ ok: boolean; message?: string }>('app_relaunch_host_cdp', {});
    if (out) {
      out.textContent = res?.message || (res?.ok
        ? appText('已触发重启', 'Relaunch triggered')
        : appText('触发重启失败', 'Failed to trigger relaunch'));
    }
  });
  document.getElementById('conflict-doctor-refresh-btn')?.addEventListener('click', () => {
    void refreshConflictDoctor(true);
  });

  // agy-fast 异步面板动作统一编排（基准分析、上游检查、上游同步共享 reqSeq 与异常兜底）
  const runFastActionTask = async <T extends { ok?: boolean; error?: string }>(opts: {
    action: FastActionOutputState['action'];
    title: string;
    loadingText: string;
    triggerId: string;
    recent?: number;
    params: Record<string, unknown>;
    errorLabel: [string, string];
    buildDone: (res: T | null) => { state: Partial<FastActionOutputState>; refreshAfter?: boolean };
  }) => {
    const reqId = ++fastActionReqSeq;
    const base = {
      action: opts.action,
      title: opts.title,
      triggerId: opts.triggerId,
      ...(opts.recent !== undefined ? { recent: opts.recent, benchmark: null } : {})
    };
    fastActionOutput = { ...base, text: opts.loadingText, running: true, status: 'info' };
    syncFastActionPanel();
    try {
      const res = await callAppTool<T>('app_agy_fast_control', opts.params);
      if (reqId !== fastActionReqSeq) return;
      const done = opts.buildDone(res);
      fastActionOutput = { ...base, running: false, status: 'ok', text: '', ...done.state };
      syncFastActionPanel();
      if (done.refreshAfter) await refreshOverview(false);
    } catch (err) {
      if (reqId !== fastActionReqSeq) return;
      const errText = err instanceof Error ? err.message : String(err);
      fastActionOutput = {
        ...base,
        text: appText(`${opts.errorLabel[0]}：${errText}`, `${opts.errorLabel[1]}: ${errText}`),
        running: false,
        status: 'error'
      };
      syncFastActionPanel();
    }
  };

  const runFastBenchmark = async (recent = 10) => {
    const safeRecent = Math.max(1, Math.min(50, Math.round(recent)));
    const benchTitle = (n: number) => appText(
      `提速基准可视化报告（近 ${n} 会话）`,
      `Acceleration Benchmark Report (last ${n} chats)`
    );
    await runFastActionTask<AgyFastBenchmarkResult>({
      action: 'benchmark',
      title: benchTitle(safeRecent),
      loadingText: appText(
        `正在离线分析最近 ${safeRecent} 个会话的提速基准...`,
        `Analyzing acceleration benchmark for the last ${safeRecent} chats offline...`
      ),
      triggerId: 'fast-benchmark-btn',
      recent: safeRecent,
      params: { action: 'benchmark', recent: safeRecent },
      errorLabel: ['基准失败', 'Benchmark failed'],
      buildDone: (res) => {
        if (res?.ok) {
          const parsedReport = res.report ?? parseLegacyBenchmarkMarkdown(res.output || '');
          const resolvedRecent = res.recent ?? safeRecent;
          return {
            state: {
              title: benchTitle(resolvedRecent),
              text: res.output || appText('本地暂无可分析的 Antigravity 会话日志', 'No local Antigravity conversation logs found to analyze'),
              recent: resolvedRecent,
              status: 'ok',
              benchmark: parsedReport,
              warning:
                res.warning ||
                (!res.report && parsedReport
                  ? appText(
                      '当前后台 MCP 进程仍为旧版，重载窗口后将补齐「启用 vs 未启用」分组对比。',
                      'Background MCP process is an older build; reload the window to enable Enabled vs Disabled comparison.'
                    )
                  : undefined),
              generatedAtMs: res.generatedAtMs || Date.now()
            }
          };
        }
        const errText = res?.error || appText('未知错误', 'Unknown error');
        return {
          state: {
            text: appText(`基准失败：${errText}`, `Benchmark failed: ${errText}`),
            status: 'error',
            benchmark: null
          }
        };
      }
    });
  };

  document.getElementById('fast-check-update-btn')?.addEventListener('click', () => {
    void runFastActionTask<{
      ok: boolean;
      currentVersion?: string;
      latestVersion?: string;
      latestCommit?: string;
      hasUpdate?: boolean;
      error?: string;
    }>({
      action: 'check_update',
      title: appText('上游版本检查', 'Upstream Version Check'),
      loadingText: appText('正在检测上游最新版本...', 'Checking latest upstream version...'),
      triggerId: 'fast-check-update-btn',
      params: { action: 'check_update' },
      errorLabel: ['检查失败', 'Check failed'],
      buildDone: (res) => {
        const commitShort = (res?.latestCommit || '').slice(0, 7);
        const statusSuffix = res?.hasUpdate
          ? appText('发现新版本，可点击「一键同步上游」更新', 'Update available — click "Sync Upstream" to update')
          : appText('已是最新版本', 'Already up to date');
        return {
          state: {
            text: res?.ok
              ? appText(
                  `当前版本：${res.currentVersion} | 上游最新：${res.latestVersion} (${commitShort}) | ${statusSuffix}`,
                  `Current: ${res.currentVersion} | Latest: ${res.latestVersion} (${commitShort}) | ${statusSuffix}`
                )
              : appText(
                  `检查失败：${res?.error || '网络不可用'}`,
                  `Check failed: ${res?.error || 'Network unavailable'}`
                ),
            status: res?.ok ? 'ok' : 'error',
            generatedAtMs: Date.now()
          }
        };
      }
    });
  });

  document.getElementById('fast-sync-upstream-btn')?.addEventListener('click', () => {
    void runFastActionTask<{
      ok: boolean;
      previousVersion?: string;
      newVersion?: string;
      commit?: string;
      toolsVerified?: string[];
      error?: string;
    }>({
      action: 'sync_upstream',
      title: appText('上游版本同步', 'Upstream Sync'),
      loadingText: appText('正在拉取上游并验证工具连通性...', 'Pulling upstream and verifying tool connectivity...'),
      triggerId: 'fast-sync-upstream-btn',
      params: { action: 'sync_upstream' },
      errorLabel: ['同步失败', 'Sync failed'],
      buildDone: (res) => {
        if (res?.ok) {
          const commitShort = (res.commit || '').slice(0, 7);
          return {
            state: {
              text: appText(
                `同步成功：${res.previousVersion} → ${res.newVersion} (${commitShort})`,
                `Synced: ${res.previousVersion} → ${res.newVersion} (${commitShort})`
              ),
              status: 'ok',
              generatedAtMs: Date.now()
            },
            refreshAfter: true
          };
        }
        const errText = res?.error || appText('未知错误', 'Unknown error');
        return {
          state: {
            text: appText(`同步失败：${errText}`, `Sync failed: ${errText}`),
            status: 'error'
          }
        };
      }
    });
  });

  document.getElementById('fast-benchmark-btn')?.addEventListener('click', () => {
    if (fastActionOutput?.action === 'benchmark' && !fastActionOutput.running) {
      closeFastActionPanel(false);
      return;
    }
    void runFastBenchmark(fastActionOutput?.recent ?? 10);
  });

  const fastPanelNode = document.getElementById('fast-action-panel');
  fastPanelNode?.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('button') : null;
    if (!target) return;
    const panelAction = target.dataset.fastPanelAction;
    if (panelAction === 'close') {
      closeFastActionPanel(true);
      return;
    }
    if (panelAction === 'rerun') {
      void runFastBenchmark(fastActionOutput?.recent ?? 10);
      return;
    }
    const recentVal = Number(target.dataset.benchRecent || '');
    if (Number.isFinite(recentVal) && recentVal > 0 && !fastActionOutput?.running) {
      void runFastBenchmark(recentVal);
    }
  });

  fastPanelNode?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeFastActionPanel(true);
    }
  });

  // 自动命名：设置表单与候选测试
  type TitleCtrlRes = {
    ok: boolean;
    status: string;
    title?: string;
    reason?: string;
    modelUsed?: string;
    ruleMode?: 'default' | 'preset' | 'custom';
    rulePreset?: AutoTitleRulePresetId;
    ruleLabel?: string;
    durationMs?: number;
    error?: string;
  };

  const formatTitleRes = (res: TitleCtrlRes | null, action: 'preview' | 'apply'): string => {
    if (!res) return appText('调用失败（无返回）', 'Request failed (empty response)');
    const loc = resolveUiLocale(overview);
    const localizedPreset = getAutoTitleRuleLocalized(getAutoTitleRulePreset(res.rulePreset), loc);
    const ruleTag =
      res.ruleLabel ||
      (res.ruleMode === 'custom'
        ? appText('自定义规则', 'Custom Rule')
        : appText(`预置 · ${localizedPreset.label}`, `Preset · ${localizedPreset.label}`));
    const meta = res.modelUsed
      ? ` [${res.modelUsed} · ${ruleTag}${res.durationMs ? ` · ${(res.durationMs / 1000).toFixed(1)}s` : ''}]`
      : '';
    if (res.ok && res.title) {
      const prefix =
        action === 'apply'
          ? res.status === 'applied'
            ? appText('已更新标题', 'Title updated')
            : appText(`结果(${res.status})`, `Result (${res.status})`)
          : appText(`候选预览(${res.status})`, `Candidate preview (${res.status})`);
      return appText(
        `${prefix}：${res.title}${res.reason ? `（${res.reason}）` : ''}${meta}`,
        `${prefix}: ${res.title}${res.reason ? ` (${res.reason})` : ''}${meta}`
      );
    }
    const errText = res.error || res.status || appText('失败', 'Failed');
    return appText(
      `未成功（${errText}）${res.title ? ` · 原始候选：${res.title}` : ''}${meta}`,
      `Failed (${errText})${res.title ? ` · Raw candidate: ${res.title}` : ''}${meta}`
    );
  };

  const { selectEl: modelSelect, customInput: customModelInput } = bindModelSelectCluster({
    idPrefix: 'auto-title-model',
    setDraft: (val) => { autoTitleModelDraft = val; },
    buildPatch: (model) => ({ autoTitle: { model } })
  });

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.auto-title-rule-mode-btn')) {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.ruleMode as AutoTitleRuleMode | undefined;
      if (mode !== 'preset' && mode !== 'custom') return;
      if (mode === data.settings.autoTitle.ruleMode) return;
      const presetLabel = getAutoTitleRuleLocalized(getAutoTitleRulePreset(data.settings.autoTitle.rulePreset), resolveUiLocale(overview)).label;
      autoTitleTip =
        mode === 'preset'
          ? appText(`已切换为预置规则「${presetLabel}」（即刻生效）`, `Switched to preset rule "${presetLabel}" (active immediately)`)
          : appText('已切换为自定义规则，编辑后点击「保存规则」即可生效。', 'Switched to custom rule. Edit and click "Save Rule" to apply.');
      void updateSettingPatch({ autoTitle: { ruleMode: mode } });
    });
  }

  for (const card of document.querySelectorAll<HTMLButtonElement>('.auto-title-rule-preset-card')) {
    card.addEventListener('click', () => {
      const presetId = card.dataset.rulePreset;
      if (!isAutoTitleRulePresetId(presetId)) return;
      const presetLabel = getAutoTitleRuleLocalized(getAutoTitleRulePreset(presetId), resolveUiLocale(overview)).label;
      autoTitleTip = appText(
        `已选择预置规则「${presetLabel}」（即刻生效）`,
        `Selected preset rule "${presetLabel}" (active immediately)`
      );
      void updateSettingPatch({ autoTitle: { ruleMode: 'preset', rulePreset: presetId } });
    });
  }

  document.getElementById('auto-title-preset-reset')?.addEventListener('click', () => {
    const defLabel = getAutoTitleRuleLocalized(getAutoTitleRulePreset(DEFAULT_AUTO_TITLE_RULE_PRESET_ID), resolveUiLocale(overview)).label;
    autoTitleTip = appText(
      `已恢复推荐默认规则「${defLabel}」。`,
      `Restored recommended default rule "${defLabel}".`
    );
    void updateSettingPatch({ autoTitle: { ruleMode: 'preset', rulePreset: DEFAULT_AUTO_TITLE_RULE_PRESET_ID } });
  });

  document.getElementById('auto-title-prompt-fork-preset')?.addEventListener('click', async () => {
    const preset = getAutoTitleRulePreset(data.settings.autoTitle.rulePreset);
    const presetLoc = getAutoTitleRuleLocalized(preset, resolveUiLocale(overview));
    const presetLabel = presetLoc.label;
    titlePromptDraft = presetLoc.prompt;
    autoTitleTip = appText(
      `已载入「${presetLabel}」作为自定义模板，修改后点击「保存规则」即可生效。`,
      `Loaded "${presetLabel}" as a custom template. Edit and click "Save Rule" to apply.`
    );
    await updateSettingPatch({ autoTitle: { ruleMode: 'custom' } });
  });

  const promptTextarea = document.getElementById('auto-title-prompt-input') as HTMLTextAreaElement | null;
  const templateSelect = document.getElementById('auto-title-template-select') as HTMLSelectElement | null;
  const settingsTitleOut = document.getElementById('auto-title-settings-out');
  promptTextarea?.addEventListener('input', () => {
    titlePromptDraft = promptTextarea.value;
  });
  document.getElementById('auto-title-prompt-save')?.addEventListener('click', async () => {
    const text = (promptTextarea?.value ?? '').trim();
    const presetLabel = getAutoTitleRuleLocalized(getAutoTitleRulePreset(data.settings.autoTitle.rulePreset), resolveUiLocale(overview)).label;
    titlePromptDraft = null;
    if (text) {
      autoTitleTip = appText('已保存自定义命名规则（即刻生效）', 'Saved custom naming rule (active immediately)');
      await updateSettingPatch({ autoTitle: { ruleMode: 'custom', customPrompt: text } });
    } else {
      autoTitleTip = appText(
        `已保存为空，当前回退至预置规则「${presetLabel}」`,
        `Saved empty; reverted to preset rule "${presetLabel}"`
      );
      await updateSettingPatch({ autoTitle: { ruleMode: 'preset', customPrompt: '' } });
    }
  });
  document.getElementById('auto-title-prompt-load-template')?.addEventListener('click', () => {
    const targetPreset = getAutoTitleRulePreset(templateSelect?.value || data.settings.autoTitle.rulePreset);
    const presetLoc = getAutoTitleRuleLocalized(targetPreset, resolveUiLocale(overview));
    const presetLabel = presetLoc.label;
    titlePromptDraft = presetLoc.prompt;
    autoTitleTip = appText(
      `已载入预置模板「${presetLabel}」，可按需修改后点击「保存规则」。`,
      `Loaded preset template "${presetLabel}". Edit as needed and click "Save Rule".`
    );
    if (promptTextarea) promptTextarea.value = presetLoc.prompt;
    if (settingsTitleOut) settingsTitleOut.textContent = autoTitleTip;
  });
  document.getElementById('auto-title-prompt-clear')?.addEventListener('click', async () => {
    const presetLabel = getAutoTitleRuleLocalized(getAutoTitleRulePreset(data.settings.autoTitle.rulePreset), resolveUiLocale(overview)).label;
    titlePromptDraft = null;
    autoTitleTip = appText(
      `已清空自定义规则并切回预置「${presetLabel}」。`,
      `Cleared custom rule and reverted to preset "${presetLabel}".`
    );
    if (promptTextarea) promptTextarea.value = '';
    await updateSettingPatch({ autoTitle: { ruleMode: 'preset', customPrompt: '' } });
  });

  const runSettingsTitleTest = async (action: 'preview' | 'apply', cid: string) => {
    const reqId = ++titleTestReqSeq;
    const draftModel =
      modelSelect?.value === '__custom__' ? customModelInput?.value.trim() || data.settings.autoTitle.model : modelSelect?.value || data.settings.autoTitle.model;
    const activeMode = data.settings.autoTitle.ruleMode;
    const activePreset = data.settings.autoTitle.rulePreset;
    const draftPrompt = promptTextarea ? promptTextarea.value : data.settings.autoTitle.customPrompt;
    autoTitleTip = action === 'apply'
      ? appText(`正在用 ${draftModel} 更新标题...`, `Updating title with ${draftModel}...`)
      : appText(`正在用 ${draftModel} 预览候选标题...`, `Previewing candidate title with ${draftModel}...`);
    const curOut = document.getElementById('auto-title-settings-out');
    if (curOut) curOut.textContent = autoTitleTip;
    try {
      const res = await callAppTool<TitleCtrlRes>('app_title_control', {
        action,
        conversationId: cid,
        model: draftModel,
        effort: data.settings.autoTitle.effort,
        ruleMode: activeMode,
        rulePreset: activePreset,
        customPrompt: draftPrompt
      });
      if (reqId !== titleTestReqSeq) return;
      autoTitleTip = formatTitleRes(res, action);
      if (action === 'apply' && res?.ok) {
        await refreshOverview(false, cid);
      } else {
        const latest = document.getElementById('auto-title-settings-out');
        if (latest) latest.textContent = autoTitleTip;
      }
    } catch (err) {
      if (reqId !== titleTestReqSeq) return;
      const errMsg = err instanceof Error ? err.message : String(err);
      autoTitleTip = appText(`未成功（${errMsg}）`, `Failed (${errMsg})`);
      const latest = document.getElementById('auto-title-settings-out');
      if (latest) latest.textContent = autoTitleTip;
    }
  };

  document.getElementById('auto-title-settings-preview')?.addEventListener('click', (e) => {
    const cid = (e.currentTarget as HTMLButtonElement).dataset.cid || '';
    if (cid) void runSettingsTitleTest('preview', cid);
  });
  document.getElementById('auto-title-settings-apply')?.addEventListener('click', (e) => {
    const cid = (e.currentTarget as HTMLButtonElement).dataset.cid || '';
    if (cid) void runSettingsTitleTest('apply', cid);
  });

  // 一次保存五类事件，关闭通知总开关时保留各事件的选择。
  for (const input of document.querySelectorAll<HTMLInputElement>('.notif-event-chk')) {
    input.addEventListener('change', () => {
      if (input.disabled) return;
      const events = Object.fromEntries([...document.querySelectorAll<HTMLInputElement>('.notif-event-chk')]
        .map((item) => [item.dataset.notifEvent, item.checked]));
      void updateSettingPatch({ notifications: { events } });
    });
  }

  // 设置页：Webhook 配置
  const webhookProviderEl = document.getElementById('notif-webhook-provider') as HTMLSelectElement | null;
  const webhookUrlEl = document.getElementById('notif-webhook-url') as HTMLInputElement | null;
  webhookProviderEl?.addEventListener('change', () => {
    const provider = webhookProviderEl.value as WebhookProvider;
    void updateSettingPatch({ notifications: { webhookProvider: provider } });
  });
  webhookUrlEl?.addEventListener('input', () => {
    webhookUrlDraft = webhookUrlEl.value;
  });
  document.getElementById('notif-webhook-save')?.addEventListener('click', async () => {
    const url = webhookUrlEl?.value.trim() || '';
    const provider = (webhookProviderEl?.value || 'generic') as WebhookProvider;
    const saved = await updateSettingPatch({ notifications: { webhookProvider: provider, webhookUrl: url } });
    if (!saved) {
      notifTestTip = appText('保存失败：无法写入设置。', 'Save failed: unable to write settings.');
    } else if (url && saved.notifications.webhookUrl !== url) {
      notifTestTip = appText(
        '地址未保存：请使用公网 HTTPS 或本机地址，不含凭据。',
        'URL not saved: use a public HTTPS or localhost URL without credentials.'
      );
    } else {
      webhookUrlDraft = null;
      notifTestTip = url
        ? appText('Webhook 地址已保存。', 'Webhook URL saved.')
        : appText('已清空 Webhook 地址。', 'Webhook URL cleared.');
    }
    const out = document.getElementById('notif-test-out');
    if (out) out.textContent = notifTestTip;
  });
  document.getElementById('notif-test-btn')?.addEventListener('click', async () => {
    notifTestTip = appText('正在测试通知…', 'Testing notifications...');
    const curOut = document.getElementById('notif-test-out');
    if (curOut) curOut.textContent = notifTestTip;
    const res = await callAppTool<{
      ok: boolean;
      result?: { sound: { ok: boolean; attempted: boolean }; osNotify: { ok: boolean; attempted: boolean }; webhook: { ok: boolean; attempted: boolean; detail: string } };
    }>('app_test_notification', { forceSound: true });
    const r = res?.result;
    const okLbl = appText('成功', 'OK');
    const failLbl = appText('失败', 'Failed');
    const offLbl = appText('未开启', 'Off');
    const uncfgLbl = appText('未配置', 'Not configured');
    notifTestTip = r
      ? appText(
          `音效:${r.sound.attempted ? (r.sound.ok ? okLbl : failLbl) : offLbl} · 系统通知:${r.osNotify.attempted ? (r.osNotify.ok ? okLbl : failLbl) : offLbl} · Webhook:${r.webhook.attempted ? r.webhook.detail : uncfgLbl}`,
          `Sound: ${r.sound.attempted ? (r.sound.ok ? okLbl : failLbl) : offLbl} · OS Notify: ${r.osNotify.attempted ? (r.osNotify.ok ? okLbl : failLbl) : offLbl} · Webhook: ${r.webhook.attempted ? r.webhook.detail : uncfgLbl}`
        )
      : appText('测试通知调用失败', 'Notification test request failed');
    const out = document.getElementById('notif-test-out');
    if (out) out.textContent = notifTestTip;
  });

  // 设置页：插件自更新检查、一键更新、渠道切换与 GitHub 外链打开
  const openOfficialRepoUrl = async (url: string) => {
    if (!url) return;
    // 优先通过 MCP App 官方能力打开，若宿主未支持则回退到受白名单约束的系统浏览器打开
    let opened = false;
    try {
      const openLinkFn = (app as unknown as { openLink?: (params: { url: string }) => Promise<{ isError?: boolean }> }).openLink;
      if (typeof openLinkFn === 'function') {
        const linkRes = await openLinkFn.call(app, { url });
        if (!linkRes?.isError) opened = true;
      }
    } catch {
      opened = false;
    }
    if (!opened) {
      try {
        const res = await callAppTool<{ ok: boolean; message?: string }>('app_plugin_update', {
          action: 'open_url',
          url
        });
        opened = Boolean(res?.ok);
        pluginUpdateTip = res?.ok
          ? appText(`已在浏览器打开：${url}`, `Opened in browser: ${url}`)
          : appText(`打开失败：${res?.message || url}`, `Failed to open: ${res?.message || url}`);
      } catch (err) {
        pluginUpdateTip = appText(
          `打开失败：${err instanceof Error ? err.message : String(err)}`,
          `Failed to open: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    } else {
      pluginUpdateTip = appText(`已打开：${url}`, `Opened: ${url}`);
    }
    renderWhenIdle();
  };

  const makePluginUpdateCheckError = (channel: PluginUpdateChannel, error: string): PluginUpdateCheckResult => ({
    ok: false,
    checkedAtMs: Date.now(),
    channel,
    repoUrl: overview?.pluginUpdateState?.repoUrl || 'https://github.com/superzzz123/agy-prism-suite',
    currentVersion: overview?.pluginVersion || '0.3.0',
    currentCommit: '',
    latestVersion: overview?.pluginVersion || '0.3.0',
    latestTag: '',
    latestCommit: '',
    hasUpdate: false,
    aheadCount: 0,
    installMode: 'unknown',
    gitDirty: false,
    canOneClickUpdate: false,
    notesSource: 'none',
    entries: [],
    summaryMarkdown: '',
    releaseUrl: '',
    error
  });

  const makePluginUpdateApplyError = (message: string, error: string): PluginUpdateApplyResult => ({
    ok: false,
    appliedAtMs: Date.now(),
    strategy: 'noop',
    previousVersion: overview?.pluginVersion || '0.3.0',
    newVersion: overview?.pluginVersion || '0.3.0',
    previousCommit: '',
    newCommit: '',
    installMode: 'unknown',
    needsRestart: false,
    refreshedServers: [],
    message,
    steps: [],
    error
  });

  const runPluginUpdateCheck = async (scrollIntoView = false) => {
    if (pluginUpdateChecking || pluginUpdateApplying) return;
    const reqId = ++pluginUpdateReqSeq;
    pluginUpdateChecking = true;
    pluginUpdateApply = null;
    pluginUpdateForceConfirmOpen = false;
    pluginUpdateTip = '';
    // 更新卡片统一收口在「关于」页签；若当前处于搜索过滤态或其它页签，则切换至「关于」页露出更新面板
    if (settingsSearchQuery.trim()) settingsSearchQuery = '';
    if (settingsSection !== 'about') settingsSection = 'about';
    render();
    if (scrollIntoView) {
      document.getElementById('settings-update-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    const channel: PluginUpdateChannel = overview?.settings.updates?.channel === 'main' ? 'main' : 'release';
    try {
      const res = await callAppTool<PluginUpdateCheckResult>('app_plugin_update', {
        action: 'check_update',
        channel
      });
      if (reqId !== pluginUpdateReqSeq) return;
      pluginUpdateChecking = false;
      pluginUpdateCheck = res || makePluginUpdateCheckError(channel, appText('检查更新无返回结果', 'No response from update checker'));
      renderWhenIdle();
    } catch (err) {
      if (reqId !== pluginUpdateReqSeq) return;
      pluginUpdateChecking = false;
      const errMsg = err instanceof Error ? err.message : String(err);
      pluginUpdateCheck = makePluginUpdateCheckError(channel, errMsg);
      renderWhenIdle();
    }
  };

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.plugin-open-url-btn')) {
    btn.addEventListener('click', () => {
      const url = btn.dataset.url || '';
      if (url) void openOfficialRepoUrl(url);
    });
  }

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.plugin-copy-url-btn')) {
    btn.addEventListener('click', async () => {
      const url = btn.dataset.url || '';
      if (!url) return;
      let copied = false;
      try {
        const res = await callAppTool<{ ok: boolean; message?: string }>('app_plugin_update', {
          action: 'copy_url',
          url
        });
        if (res?.ok) {
          copied = true;
          pluginUpdateTip = appText(`已复制仓库链接：${url}`, `Copied URL: ${url}`);
        } else if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(url);
          copied = true;
          pluginUpdateTip = appText(`已复制仓库链接：${url}`, `Copied URL: ${url}`);
        } else {
          pluginUpdateTip = res?.message || appText('复制失败，请手动复制地址。', 'Copy failed.');
        }
      } catch {
        if (navigator.clipboard?.writeText) {
          try {
            await navigator.clipboard.writeText(url);
            copied = true;
            pluginUpdateTip = appText(`已复制仓库链接：${url}`, `Copied URL: ${url}`);
          } catch {
            pluginUpdateTip = appText('复制失败，请手动复制地址。', 'Copy failed.');
          }
        }
      }
      if (copied) {
        repoUrlCopied = true;
        if (repoUrlCopyTimer !== null) window.clearTimeout(repoUrlCopyTimer);
        repoUrlCopyTimer = window.setTimeout(() => {
          repoUrlCopied = false;
          repoUrlCopyTimer = null;
          renderWhenIdle();
        }, 2000);
      }
      renderWhenIdle();
    });
  }

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.plugin-update-channel-btn')) {
    btn.addEventListener('click', async () => {
      if (btn.disabled || pluginUpdateChecking || pluginUpdateApplying) return;
      const nextChannel: PluginUpdateChannel = btn.dataset.updateChannel === 'main' ? 'main' : 'release';
      const reqId = ++pluginUpdateReqSeq;
      const appearanceVersion = appearanceRequestSeq;
      pluginUpdateCheck = null;
      pluginUpdateApply = null;
      pluginUpdateForceConfirmOpen = false;
      pluginUpdateTip = '';
      try {
        const res = await callAppTool<{ ok: boolean; settings?: PluginSettings; error?: string }>('app_plugin_update', {
          action: 'set_channel',
          channel: nextChannel
        });
        if (reqId !== pluginUpdateReqSeq) return;
        if (res?.ok && res.settings && overview) {
          overview.settings = preserveOptimisticAppearance(res.settings, appearanceVersion);
          if (overview.pluginUpdateState) overview.pluginUpdateState.channel = nextChannel;
        } else if (!res?.ok) {
          const errMsg = res?.error || appText('切换更新渠道失败', 'Failed to switch update channel');
          pluginUpdateTip = errMsg;
        }
      } catch (err) {
        if (reqId !== pluginUpdateReqSeq) return;
        const errMsg = err instanceof Error ? err.message : String(err);
        pluginUpdateTip = appText(`切换更新渠道失败：${errMsg}`, `Failed to switch update channel: ${errMsg}`);
      }
      renderWhenIdle();
    });
  }

  document.getElementById('plugin-check-update-btn')?.addEventListener('click', () => {
    void runPluginUpdateCheck(false);
  });

  document.getElementById('sidebar-check-update-btn')?.addEventListener('click', () => {
    void runPluginUpdateCheck(true);
  });

  const runPluginUpdateApply = async (force: boolean) => {
    if (pluginUpdateApplying || pluginUpdateChecking) return;
    const reqId = ++pluginUpdateReqSeq;
    pluginUpdateForceConfirmOpen = false;
    pluginUpdateApplying = true;
    pluginUpdateApplyingForce = force;
    pluginUpdateApply = null;
    pluginUpdateTip = '';
    render();
    try {
      const channel: PluginUpdateChannel = overview?.settings.updates?.channel === 'main' ? 'main' : 'release';
      const res = await callAppTool<PluginUpdateApplyResult>('app_plugin_update', {
        action: 'apply_update',
        channel,
        ...(force ? { force: true } : {})
      });
      if (reqId !== pluginUpdateReqSeq) return;
      pluginUpdateApplying = false;
      pluginUpdateApplyingForce = false;
      const noResp = appText('更新未返回结果', 'No response from updater');
      pluginUpdateApply = res || makePluginUpdateApplyError(noResp, noResp);
      if (pluginUpdateApply.ok) {
        pluginUpdateCheck = null;
        await refreshOverview(true);
      } else {
        renderWhenIdle();
      }
    } catch (err) {
      if (reqId !== pluginUpdateReqSeq) return;
      pluginUpdateApplying = false;
      pluginUpdateApplyingForce = false;
      const errMsg = err instanceof Error ? err.message : String(err);
      pluginUpdateApply = makePluginUpdateApplyError(
        force
          ? appText(`强制更新失败：${errMsg}`, `Force update failed: ${errMsg}`)
          : appText(`更新失败：${errMsg}`, `Update failed: ${errMsg}`),
        errMsg
      );
      renderWhenIdle();
    }
  };

  document.getElementById('plugin-apply-update-btn')?.addEventListener('click', () => {
    void runPluginUpdateApply(false);
  });

  document.getElementById('plugin-force-update-btn')?.addEventListener('click', () => {
    if (pluginUpdateApplying || pluginUpdateChecking) return;
    pluginUpdateForceConfirmOpen = true;
    pluginUpdateTip = '';
    render();
    const scrollBehav: ScrollBehavior = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    document.getElementById('plugin-force-update-confirm')?.scrollIntoView({ behavior: scrollBehav, block: 'nearest' });
  });

  document.getElementById('plugin-cancel-force-update-btn')?.addEventListener('click', () => {
    if (pluginUpdateApplying) return;
    pluginUpdateForceConfirmOpen = false;
    render();
  });

  document.getElementById('plugin-confirm-force-update-btn')?.addEventListener('click', () => {
    void runPluginUpdateApply(true);
  });

  document.getElementById('plugin-auto-check-toggle')?.addEventListener('change', async (ev) => {
    const input = ev.currentTarget as HTMLInputElement;
    const nextEnabled = Boolean(input.checked);
    const appearanceVersion = appearanceRequestSeq;
    try {
      const res = await callAppTool<{ ok: boolean; settings?: PluginSettings }>('app_plugin_update', {
        action: 'set_auto_check',
        autoCheck: nextEnabled
      });
      if (res?.ok && res.settings && overview) {
        overview.settings = preserveOptimisticAppearance(res.settings, appearanceVersion);
      } else {
        input.checked = !nextEnabled;
      }
    } catch {
      input.checked = !nextEnabled;
    }
    renderWhenIdle();
  });
}

app.ontoolinput = () => {
  toolInputReceived = true;
  if (!overview) {
    root.innerHTML = '<div class="card"><div class="empty-hint">正在读取额度与全局用量数据...</div></div>';
  }
};

app.ontoolresult = (result) => {
  toolInputReceived = true;
  const payload = result?.structuredContent as OverviewPayload | undefined;
  if (!payload || !payload.quota) return;
  if (payload.activeCustomLocalePack) {
    registerLocalePack(payload.activeCustomLocalePack);
  }
  overview = { ...payload, settings: preserveOptimisticAppearance(payload.settings, null) };
  syncModuleGates();
  hydrateOverviewAnalytics(overview);
  hydrateOverviewPluginUpdate(overview);
  const req = payload.activeTab;
  if (req === 'hooks' || req === 'diagnostics') {
    activeTab = 'settings';
    settingsSection = 'diagnostics';
  } else if (req === 'quota' || req === 'settings' || req === 'overview') {
    activeTab = req;
  } else {
    activeTab = 'overview';
  }
  applyAppearanceAttributes(overview.settings);
  scheduleAutoRefresh();
  startCountdownTicker();
  render();
  if (activeTab === 'overview' && !payload.richUsage) void ensureAnalyticsLoaded(false);
};

app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) {
    lastHostTheme = ctx.theme === 'light' ? 'light' : 'dark';
    applyDocumentTheme(ctx.theme);
    if (overview && resolveEffectiveAppTheme(overview.settings.appearance) === 'host') {
      applyAppearanceAttributes(overview.settings);
    }
  }
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

window.matchMedia?.('(prefers-color-scheme: dark)')?.addEventListener?.('change', () => {
  if (overview && resolveEffectiveAppTheme(overview.settings.appearance) === 'host') {
    applyAppearanceAttributes(overview.settings);
  }
});

document.addEventListener?.('visibilitychange', () => {
  if (overview) scheduleAutoRefresh();
});

syncAuxPaneLayout();
window.addEventListener?.('resize', () => syncAuxPaneLayout(), { passive: true });

async function bootstrap(): Promise<void> {
  try {
    await app.connect();
    const ctx = app.getHostContext();
    if (ctx?.theme) {
      lastHostTheme = ctx.theme === 'light' ? 'light' : 'dark';
      applyDocumentTheme(ctx.theme);
    }
    if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
    window.setTimeout(() => {
      if (!overview && !toolInputReceived) void refreshOverview(false);
    }, 100);
    // 收到 tool input 表示宿主首屏请求已在途，仅保留异常丢回执的较长兜底。
    window.setTimeout(() => {
      if (!overview) void refreshOverview(false);
    }, 4000);
  } catch {
    root.innerHTML = '<div class="card"><div class="empty-hint">界面连接未就绪，请在 Antigravity 主导航中重新打开 Prism Suite。</div></div>';
  }
}

void bootstrap();
