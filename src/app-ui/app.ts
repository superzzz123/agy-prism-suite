import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables
} from '@modelcontextprotocol/ext-apps/app-with-deps';
import type {
  AgyFastBenchmarkResult,
  AutoTitleEffort,
  DetailedUsageBundle,
  LocalizationOverviewInfo,
  MascotSpecies,
  OverviewPayload,
  PluginSettings,
  PrismAccentPreset,
  PrismMotionLevel,
  PrismThemeMode,
  QuotaBucketItem,
  QuotaSnapshot,
  RichUsageDashboardData,
  UsageAnalyticsSummary,
  UsageTimeRange
} from '../shared/types.js';
import { DEFAULT_AUTO_TITLE_PROMPT } from '../shared/auto-title-presets.js';
import { renderPrismBrandSvg } from '../shared/brand-icon.js';
import { PRISM_THEME_IDS, getPrismThemeSpec, isLightPrismTheme } from '../shared/themes.js';
import { registerLocalePack, tPlugin } from '../i18n/registry.js';
import type { LocalePack } from '../i18n/types.js';
import { ModelLabWidget } from './model-lab.js';
import {
  renderSettingsView,
  type FastActionOutputState,
  type SettingsSectionId
} from './settings-view.js';
import { renderWorkbenchHeader } from './settings-controls.js';
import {
  parseLegacyBenchmarkMarkdown,
  renderFastActionPanelContent
} from './fast-benchmark-view.js';
import {
  bindUsageChartInteractions,
  renderUsageOverviewSection,
  type UsageChartMetric,
  type UsageChartType,
  type UsageDashboardUiState,
  type UsageHeatMetric,
  type UsageSpeedSortKey
} from './usage-overview.js';

type DashboardTabId = 'overview' | 'quota' | 'settings';

const app = new App({ name: 'Agy Prism Suite', version: '0.1.0' }, {});

let overview: OverviewPayload | null = null;
let analyticsData:
  | (UsageAnalyticsSummary & {
      detailedUsage?: DetailedUsageBundle;
      richUsage?: RichUsageDashboardData;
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
  logQuery: ''
};
let settingsSection: SettingsSectionId = 'home';
let titlePromptDraft: string | null = null;
let fastActionOutput: FastActionOutputState | null = null;
let fastActionReqSeq = 0;
let defaultModelTip = '';

let activeTab: DashboardTabId = 'overview';
let lastHostTheme: 'light' | 'dark' | null = null;

let loadingOverview = false;
let loadingAnalytics = false;
let refreshTimer: number | null = null;
let countdownTimer: number | null = null;
let resetProbeTimer: number | null = null;
let inFlightCalls = 0;

let activeModelLab: ModelLabWidget | null = null;

const root = document.getElementById('app') as HTMLElement;

function esc(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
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
    panelEl.innerHTML = renderFastActionPanelContent(state, esc, fmtTime);
  }
  if (checkBtn) checkBtn.disabled = running;
  if (syncBtn) syncBtn.disabled = running;
  if (benchBtn) {
    benchBtn.disabled = running;
    benchBtn.classList.toggle('is-active', benchOpen);
    benchBtn.textContent =
      running && state?.action === 'benchmark'
        ? `正在分析近 ${recent} 会话...`
        : benchOpen
          ? '关闭提速基准'
          : '运行提速基准（近 10 会话）';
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
  const loc = data?.settings?.localization;
  if (loc && loc.enabled && loc.translatePluginUi) {
    return loc.locale || 'zh-CN';
  }
  return 'zh-CN';
}

function uiText(key: string, params?: Record<string, string | number>, fallback?: string): string {
  if (overview?.activeCustomLocalePack) {
    registerLocalePack(overview.activeCustomLocalePack);
  }
  return tPlugin(resolveUiLocale(overview), key, params, fallback);
}

function fmtNum(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}

function fmtCountdown(resetAtMs: number | null): string {
  if (!resetAtMs) return '未计重置';
  const diff = resetAtMs - Date.now();
  if (diff <= 0) return '即将重置';
  const totalSec = Math.floor(diff / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (d > 0) return `${d}天 ${h}时 ${m}分`;
  if (h > 0) return `${h}时 ${m}分 ${s}秒`;
  return `${m}分 ${s}秒`;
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

function stateLabel(state: string): string {
  const map: Record<string, string> = {
    available: '充裕',
    low: '偏低',
    exhausted: '已耗尽',
    no_permission: '权限受限',
    stale: '待刷新',
    error: '异常',
    unknown: '未知'
  };
  return map[state] || state;
}

function ringColor(state: string): string {
  if (state === 'exhausted' || state === 'error' || state === 'no_permission') return '#fb7185';
  if (state === 'low') return '#f59e0b';
  return 'var(--p-accent, #2dd4bf)';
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

function applyAppearanceAttributes(settings: PluginSettings): void {
  const rootEl = document.documentElement;
  rootEl.setAttribute('data-prism-theme', settings.appearance.theme);
  rootEl.setAttribute('data-prism-accent', settings.appearance.accentPreset || 'prism');
  rootEl.setAttribute('data-prism-motion', settings.appearance.motionLevel || 'full');
  const isLight = resolveEffectiveLight(settings.appearance.theme);
  rootEl.setAttribute('data-prism-scheme', isLight ? 'light' : 'dark');
  rootEl.setAttribute('data-theme', isLight ? 'light' : 'dark');
}

async function callAppTool<T>(name: string, args: Record<string, unknown> = {}): Promise<T | null> {
  inFlightCalls++;
  try {
    const res = await app.callServerTool({ name, arguments: args });
    const data = res?.structuredContent as T | undefined;
    return data ?? null;
  } catch {
    return null;
  } finally {
    inFlightCalls = Math.max(0, inFlightCalls - 1);
  }
}

function scheduleAutoRefresh(): void {
  if (refreshTimer !== null) window.clearTimeout(refreshTimer);
  const fgSec = overview?.settings.quota.foregroundIntervalSec ?? 60;
  const bgSec = overview?.settings.quota.backgroundIntervalSec ?? 180;
  const intervalMs = (document.hidden ? bgSec : fgSec) * 1000;
  refreshTimer = window.setTimeout(async () => {
    if (inFlightCalls === 0) {
      await refreshOverview(false);
    }
    scheduleAutoRefresh();
  }, intervalMs);
}

function startCountdownTicker(): void {
  if (countdownTimer !== null) window.clearInterval(countdownTimer);
  countdownTimer = window.setInterval(() => {
    const nodes = document.querySelectorAll<HTMLElement>('[data-reset-ms]');
    let shouldProbe = false;
    const now = Date.now();
    for (const el of nodes) {
      const ms = Number(el.dataset.resetMs || '0');
      if (ms > 0) {
        el.textContent = `重置：${fmtCountdown(ms)}`;
        if (ms <= now) shouldProbe = true;
      }
    }
    if (shouldProbe && resetProbeTimer === null) {
      resetProbeTimer = window.setTimeout(async () => {
        resetProbeTimer = null;
        await refreshOverview(true);
      }, 3000);
    }
  }, 1000);
}

async function refreshOverview(forceRefresh = false, conversationId?: string): Promise<void> {
  if (loadingOverview) return;
  loadingOverview = true;
  render();
  try {
    const data = await callAppTool<OverviewPayload>('app_get_overview', {
      mode: 'dashboard',
      forceRefresh,
      conversationId
    });
    if (data) {
      overview = data;
      if (data.activeCustomLocalePack) {
        registerLocalePack(data.activeCustomLocalePack);
      }
      applyAppearanceAttributes(data.settings);
      if (activeTab === 'overview' && !analyticsData) {
        void ensureAnalyticsLoaded(false);
      }
    }
  } finally {
    loadingOverview = false;
    render();
  }
}

async function ensureAnalyticsLoaded(force = false, rangeOverride?: UsageTimeRange): Promise<void> {
  if (rangeOverride) usageRange = rangeOverride;
  if (loadingAnalytics || (analyticsData && !force && analyticsData.richUsage?.range === usageRange)) return;
  loadingAnalytics = true;
  render();
  try {
    const res = await callAppTool<
      UsageAnalyticsSummary & { detailedUsage?: DetailedUsageBundle; richUsage?: RichUsageDashboardData }
    >('app_get_analytics', {
      maxSessions: 220,
      range: usageRange
    });
    if (res) {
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
    loadingAnalytics = false;
    render();
  }
}

async function updateSettingPatch(patch: Record<string, unknown>): Promise<void> {
  const res = await callAppTool<{
    settings: PluginSettings;
    dataDir: string;
    localizationInfo?: LocalizationOverviewInfo;
    activeCustomLocalePack?: LocalePack | null;
  }>('app_settings', {
    action: 'update',
    patch
  });
  if (res && overview) {
    if (res.activeCustomLocalePack) {
      registerLocalePack(res.activeCustomLocalePack);
    }
    overview = {
      ...overview,
      settings: res.settings,
      localizationInfo: res.localizationInfo ?? overview.localizationInfo,
      activeCustomLocalePack:
        res.activeCustomLocalePack !== undefined ? res.activeCustomLocalePack : overview.activeCustomLocalePack
    };
    applyAppearanceAttributes(res.settings);
    activeModelLab?.setAnimated(res.settings.appearance.vialAnimation && res.settings.appearance.motionLevel !== 'off');
    render();
  }
}

function renderQuotaBucket(b: QuotaBucketItem): string {
  const r = 18;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - b.remainingFraction);
  const color = ringColor(b.state);
  const winLabel = b.window === '5h' ? '5 小时窗口' : b.window === 'weekly' ? '7 天周窗口' : b.window;
  const paceText = b.pacePercentPerHour !== null ? `消耗速率 ~${b.pacePercentPerHour}%/h` : '速率采样累积中';
  const usedPct = Math.max(0, Math.min(100, Math.round(100 - b.remainingPercent)));
  const windowDurationMs = b.window === '5h' ? 5 * 3600_000 : b.window === 'weekly' ? 7 * 86400_000 : 0;
  let elapsedPct: number | null = null;
  if (windowDurationMs > 0 && b.resetAtMs && b.resetAtMs > Date.now()) {
    const leftMs = b.resetAtMs - Date.now();
    elapsedPct = Math.max(0, Math.min(100, Math.round(((windowDurationMs - leftMs) / windowDurationMs) * 100)));
  }
  const paceCompare =
    elapsedPct !== null
      ? usedPct > elapsedPct + 12
        ? '消耗快于时间'
        : usedPct + 12 < elapsedPct
          ? '余量宽裕'
          : '节奏平稳'
      : '';
  return `
    <div class="bucket-item">
      <div class="ring-wrap">
        <svg class="ring-svg" viewBox="0 0 46 46">
          <circle class="ring-track" cx="23" cy="23" r="${r}" />
          <circle class="ring-fill" cx="23" cy="23" r="${r}" stroke="${color}" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" />
        </svg>
        <div class="ring-text mono">${Math.round(b.remainingPercent)}%</div>
      </div>
      <div class="bucket-info">
        <div class="bucket-win">${esc(winLabel)}${paceCompare ? ` <span class="card-meta">· ${esc(paceCompare)}</span>` : ''}</div>
        <div class="bucket-reset mono" data-reset-ms="${b.resetAtMs ?? 0}">重置：${fmtCountdown(b.resetAtMs)}</div>
        <div class="bucket-pace">${esc(paceText)}</div>
        <div class="quota-pace-track" title="色条=已消耗 ${usedPct}%${elapsedPct !== null ? ` · 竖线=窗口时间已过 ${elapsedPct}%` : ''}">
          <div class="quota-pace-fill" style="width:${usedPct}%;background:${color};"></div>
          ${elapsedPct !== null ? `<div class="quota-pace-marker" style="left:${elapsedPct}%;"></div>` : ''}
        </div>
      </div>
    </div>
  `;
}

function renderQuotaPools(quota: QuotaSnapshot): string {
  if (quota.groups.length === 0) {
    return `<div class="empty-hint">${esc(quota.errorMessage || '暂未读取到共享配额数据，请点击刷新重试')}</div>`;
  }
  return `
    <div class="grid-2">
      ${quota.groups
        .map(
          (g) => `
        <div class="quota-pool-card">
          <div class="quota-pool-head">
            <strong>${esc(g.displayName)}</strong>
            <span class="badge ${g.state}">${stateLabel(g.state)}</span>
          </div>
          <div class="quota-buckets">
            ${g.buckets.map((b) => renderQuotaBucket(b)).join('')}
          </div>
        </div>
      `
        )
        .join('')}
    </div>
  `;
}

/** 账号订阅类型高级徽标（提取 tier / planName 并去重展示） */
function renderAccountTierBadge(quota: QuotaSnapshot): string {
  const tier = (quota.account?.tier || '').trim();
  const plan = (quota.account?.planName || '').trim();
  let label = tier;
  if (plan && !tier.toLowerCase().includes(plan.toLowerCase())) {
    label = tier ? `${tier} · ${plan}` : plan;
  }
  if (!label) return '';
  return `<span class="plan-tier-badge" title="当前登录账号订阅计划"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="12,2 20,9 12,22 4,9"/></svg><span>${esc(label)}</span></span>`;
}

function effortDisplayName(effort: string): string {
  if (effort === 'low') return '低 · 极速';
  if (effort === 'high') return '高 · 深度';
  if (effort === 'xhigh') return '超高 · 极限';
  return '中 · 均衡';
}

/** 全局总览主页（保留顶部 5h/7d 余量卡片原样不变 + 下方按参考图重构的高密度用量统计大盘） */
function renderOverviewTab(data: OverviewPayload): string {
  const rich: RichUsageDashboardData | null = analyticsData?.richUsage ?? data.richUsage ?? null;
  const bundle = analyticsData?.detailedUsage ?? data.detailedUsage ?? null;
  const tierBadge = renderAccountTierBadge(data.quota);
  usageUiState.range = usageRange;

  const usageSectionHtml = renderUsageOverviewSection({
    rich,
    bundle,
    analytics: analyticsData,
    activeSessionFallbackTps: data.activeSession?.streamingTps ?? null,
    activeSessionFallbackTtft: data.activeSession?.avgTtftMs ?? null,
    loadingAnalytics,
    state: usageUiState,
    esc
  });

  return `
    <!-- 1. 置顶：实时模型额度余量（5h / 7d 双窗口 + 账号订阅类型徽标，保持原有展示效果不变） -->
    <div class="card quota-hero-card">
      <div class="card-head">
        <div class="card-title" style="flex-wrap:wrap;">
          <span>实时模型额度余量（5 小时 / 7 天双窗口）</span>
          <span class="badge ${data.quota.state}">${stateLabel(data.quota.state)}</span>
          ${tierBadge}
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          ${data.quota.account.emailMasked ? `<span class="card-meta mono">${esc(data.quota.account.emailMasked)}</span>` : ''}
          <button type="button" class="btn is-sm jump-tab-btn" data-jump-tab="quota">配置默认模型 →</button>
        </div>
      </div>
      ${renderQuotaPools(data.quota)}
    </div>

    <!-- 2. 用量统计大盘（按参考图样式重构：5 格 KPI + 堆叠图与拆分 + 模型速度 + 53 周热力图 + 3 格筛选卡与明细表） -->
    ${usageSectionHtml}
  `;
}

/** 默认模型元素实验台（去掉冗余用量表，专注配置全局新建对话默认模型与思考强度） */
function renderQuotaTab(data: OverviewPayload): string {
  const dm = data.settings.defaultModel;
  const hasModel = Boolean(dm.modelLabel);

  return `
    <div class="card" style="margin-bottom:12px;">
      <div class="card-head" style="margin-bottom:8px;">
        <div>
          <div class="card-title">新建对话默认模型与思考强度</div>
          <div class="card-meta">开启后，在 Antigravity 新建空白对话时将自动切换为你选定的默认模型与思考档位；长按主界面模型下拉也可随时为当前对话临时切换。</div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-shrink:0;">
          <span class="badge ${dm.enabled && hasModel ? 'available' : 'unknown'}">${dm.enabled && hasModel ? '已启用' : '未启用'}</span>
          <label class="switch" title="新建空白对话时自动应用默认模型与思考强度">
            <input type="checkbox" id="default-model-enabled-toggle" ${dm.enabled ? 'checked' : ''} />
            <span class="slider"></span>
          </label>
        </div>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:10px 12px;border-radius:11px;background:var(--p-surface-2);border:1px solid var(--p-border);">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <span class="mlab-cur-sym" style="width:28px;height:28px;font-size:12px;">${esc(dm.elementSymbol || '—')}</span>
          <div>
            <div style="font-size:13px;font-weight:700;">${hasModel ? esc(dm.modelLabel) : '尚未指定默认模型（请在下方的元素周期表中点选并反应保存）'}</div>
            <div class="card-meta mono">默认思考强度：${esc(effortDisplayName(dm.effort))}</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          ${defaultModelTip ? `<span class="card-meta" style="color:var(--p-accent);font-weight:600;">${esc(defaultModelTip)}</span>` : ''}
          ${hasModel ? '<button type="button" id="clear-default-model-btn" class="btn is-sm">清除默认配置</button>' : ''}
        </div>
      </div>
    </div>

    <div id="model-lab-mount"></div>
  `;
}

function teardownDynamicWidgets(): void {
  activeModelLab?.destroy();
  activeModelLab = null;
}

function render(): void {
  teardownDynamicWidgets();

  if (!overview) {
    root.innerHTML = '<div class="card"><div class="empty-hint">正在连接 Agy Prism Suite...</div></div>';
    return;
  }

  root.classList.toggle('is-compact', overview.settings.appearance.compactDensity);
  root.classList.toggle('is-settings-shell', activeTab === 'settings');

  const tabs: Array<{ id: DashboardTabId; label: string }> = [
    { id: 'overview', label: uiText('tab.overview', undefined, '全局总览') },
    { id: 'quota', label: uiText('tab.defaultModel', undefined, '默认模型') },
    { id: 'settings', label: uiText('tab.settings', undefined, '偏好设置') }
  ];

  let bodyHtml = '';
  if (activeTab === 'overview') bodyHtml = renderOverviewTab(overview);
  else if (activeTab === 'quota') bodyHtml = renderQuotaTab(overview);
  else {
    bodyHtml = renderSettingsView({
      data: overview,
      sectionFilter: settingsSection,
      titlePromptDraft,
      fastActionOutput,
      esc,
      fmtTime,
      uiText
    });
  }

  root.innerHTML = `
    ${renderWorkbenchHeader({
      tabs,
      activeTab,
      syncedAt: fmtClock(overview.quota.fetchedAtMs),
      themeLabelText: themeLabel(overview.settings.appearance.theme),
      refreshLabelText: loadingOverview ? uiText('topbar.refreshing') : uiText('topbar.refresh'),
      loadingOverview,
      alignWithSidebar: activeTab === 'settings',
      esc
    })}
    <div id="tab-content" class="${activeTab === 'settings' ? 'ps-tab-content-settings' : 'ps-page-wrap'}">${bodyHtml}</div>
  `;

  bindEvents(overview);
  mountCanvasWidgets(overview);
}

function mountCanvasWidgets(data: OverviewPayload): void {
  const mlabMount = document.getElementById('model-lab-mount');
  if (mlabMount) {
    activeModelLab = new ModelLabWidget(mlabMount, {
      actionLabel: '设为默认',
      modeHint: '选择元素与思考强度，反应完成后将保存为全局新建对话默认模型',
      onModelPicked: (modelLabel, heat, symbol) => {
        defaultModelTip = `已设为默认：${modelLabel} (${effortDisplayName(heat)})`;
        void updateSettingPatch({
          defaultModel: {
            enabled: true,
            modelLabel,
            effort: heat,
            elementSymbol: symbol
          }
        });
        return { ok: true, appliedLabel: `${modelLabel}（已设为新建默认）` };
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

function bindEvents(data: OverviewPayload): void {
  // 页签切换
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

  // 顶栏刷新与循环切换主题
  document.getElementById('refresh-btn')?.addEventListener('click', () => {
    void refreshOverview(true);
    if (activeTab === 'overview') {
      void ensureAnalyticsLoaded(true);
    }
  });

  document.getElementById('quick-theme-btn')?.addEventListener('click', () => {
    const order = PRISM_THEME_IDS;
    const cur = data.settings.appearance.theme;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    void updateSettingPatch({ appearance: { theme: next } });
  });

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

  // 模型速度表列头原地 DOM 排序（保持按钮焦点与语义 aria-sort，遵循 sortable-table 规范）
  const speedTable = document.getElementById('ud-speed-table') as HTMLTableElement | null;
  if (speedTable && speedTable.tBodies[0]) {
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
          statusEl.textContent = `已按${sortBtn.textContent?.trim() || key}${nextDir === 'asc' ? '升序' : '降序'}排列，共 ${rows.length} 项`;
        }
      });
    }
  }

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.heat-metric-btn')) {
    btn.addEventListener('click', () => {
      const m = btn.dataset.metric as UsageHeatMetric | undefined;
      if (m && m !== usageUiState.heatMetric) {
        usageUiState.heatMetric = m;
        render();
      }
    });
  }

  document.getElementById('reload-analytics-btn')?.addEventListener('click', () => {
    void ensureAnalyticsLoaded(true);
  });

  const logFilterInput = document.getElementById('overview-log-filter') as HTMLInputElement | null;
  logFilterInput?.addEventListener('input', () => {
    usageUiState.logQuery = logFilterInput.value;
    render();
    const again = document.getElementById('overview-log-filter') as HTMLInputElement | null;
    if (again) {
      again.focus();
      again.setSelectionRange(usageUiState.logQuery.length, usageUiState.logQuery.length);
    }
  });

  bindUsageChartInteractions(root, esc);

  // 默认模型实验台：开关与清除
  const defModelToggle = document.getElementById('default-model-enabled-toggle') as HTMLInputElement | null;
  defModelToggle?.addEventListener('change', () => {
    void updateSettingPatch({ defaultModel: { enabled: defModelToggle.checked } });
  });
  document.getElementById('clear-default-model-btn')?.addEventListener('click', () => {
    defaultModelTip = '已清除新建对话默认模型';
    void updateSettingPatch({
      defaultModel: { enabled: false, modelLabel: '', effort: 'medium', elementSymbol: '' }
    });
  });

  // 设置页：一键场景预设 & 分组筛选
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.settings-preset-btn')) {
    btn.addEventListener('click', () => {
      const preset = btn.dataset.preset;
      if (preset === 'full') {
        void updateSettingPatch({
          appearance: { motionLevel: 'full', vialAnimation: true, compactDensity: false },
          layer2Cdp: { mascot: true, taskProgress: true, theme: true }
        });
      } else if (preset === 'focus') {
        void updateSettingPatch({
          appearance: { motionLevel: 'subtle', vialAnimation: true, compactDensity: true },
          layer2Cdp: { mascot: false, taskProgress: true }
        });
      } else if (preset === 'eco') {
        void updateSettingPatch({
          appearance: { motionLevel: 'off', vialAnimation: false },
          layer2Cdp: { mascot: false }
        });
      }
    });
  }

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.settings-nav-pill, .settings-sec-jump-btn')) {
    btn.addEventListener('click', () => {
      const sec = btn.dataset.settingsSec as SettingsSectionId | undefined;
      if (sec) {
        settingsSection = sec;
        render();
      }
    });
  }

  // 多语言切换 / 导出模板 / 重扫
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.i18n-locale-btn')) {
    btn.addEventListener('click', () => {
      const locale = btn.dataset.locale;
      if (locale) void updateSettingPatch({ localization: { locale } });
    });
  }

  const i18nOutEl = document.getElementById('i18n-action-out');
  document.getElementById('i18n-export-template-btn')?.addEventListener('click', async () => {
    if (i18nOutEl) i18nOutEl.textContent = '正在导出自定义语言包模板...';
    const res = await callAppTool<{ ok: boolean; filePath?: string; localizationInfo?: LocalizationOverviewInfo; error?: string }>(
      'app_locale_control',
      { action: 'export_template' }
    );
    if (res?.ok) {
      if (res.localizationInfo && overview) overview = { ...overview, localizationInfo: res.localizationInfo };
      if (i18nOutEl) i18nOutEl.textContent = `模板已导出：${res.filePath}（复制重命名为如 ja.json 并编辑后点击重扫即可）`;
    } else if (i18nOutEl) {
      i18nOutEl.textContent = `导出失败：${res?.error || '未知错误'}`;
    }
  });

  document.getElementById('i18n-rescan-btn')?.addEventListener('click', async () => {
    if (i18nOutEl) i18nOutEl.textContent = '正在扫描扩展语言目录...';
    const res = await callAppTool<{ ok: boolean; localizationInfo?: LocalizationOverviewInfo; activeCustomLocalePack?: LocalePack | null }>(
      'app_locale_control',
      { action: 'list' }
    );
    if (res?.ok && res.localizationInfo && overview) {
      if (res.activeCustomLocalePack) registerLocalePack(res.activeCustomLocalePack);
      overview = {
        ...overview,
        localizationInfo: res.localizationInfo,
        activeCustomLocalePack: res.activeCustomLocalePack ?? null
      };
      render();
      const nextOut = document.getElementById('i18n-action-out');
      if (nextOut) {
        nextOut.textContent = `扫描完成：共识别 ${res.localizationInfo.available.length} 套可用语言，预留 ${res.localizationInfo.reservedFuture.length} 个扩展槽。`;
      }
    }
  });

  // 主题、强调色、动效强度、宠物物种、低额度阈值
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.theme-pick-btn')) {
    btn.addEventListener('click', () => {
      const theme = btn.dataset.theme as PrismThemeMode | undefined;
      if (theme) void updateSettingPatch({ appearance: { theme } });
    });
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.accent-pick-btn')) {
    btn.addEventListener('click', () => {
      const accentPreset = btn.dataset.accent as PrismAccentPreset | undefined;
      if (accentPreset) void updateSettingPatch({ appearance: { accentPreset } });
    });
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.motion-pick-btn')) {
    btn.addEventListener('click', () => {
      const motionLevel = btn.dataset.motion as PrismMotionLevel | undefined;
      if (motionLevel) void updateSettingPatch({ appearance: { motionLevel } });
    });
  }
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
          showHint('至少保留 1 只出战宠物；若想隐藏全部宠物请关闭上方总开关。');
          return;
        }
        nextRoster = currentRoster.filter((item) => item !== sp);
      } else {
        if (currentRoster.length >= 3) {
          showHint('最多同时选择 3 只宠物，请先点击取消一只已选宠物。');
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

  const mascotModelSelect = document.getElementById('mascot-model-select') as HTMLSelectElement | null;
  const mascotCustomModelInput = document.getElementById('mascot-model-custom') as HTMLInputElement | null;
  const mascotCustomModelSave = document.getElementById('mascot-model-save') as HTMLButtonElement | null;
  mascotModelSelect?.addEventListener('change', () => {
    const v = mascotModelSelect.value;
    if (v === '__custom__') {
      if (mascotCustomModelInput) {
        mascotCustomModelInput.style.display = '';
        mascotCustomModelInput.focus();
      }
      if (mascotCustomModelSave) mascotCustomModelSave.style.display = '';
    } else {
      if (mascotCustomModelInput) mascotCustomModelInput.style.display = 'none';
      if (mascotCustomModelSave) mascotCustomModelSave.style.display = 'none';
      void updateSettingPatch({ layer2Cdp: { mascotModel: v } });
    }
  });
  const commitMascotCustomModel = () => {
    const v = mascotCustomModelInput?.value.trim() || '';
    if (v) void updateSettingPatch({ layer2Cdp: { mascotModel: v } });
  };
  mascotCustomModelSave?.addEventListener('click', commitMascotCustomModel);
  mascotCustomModelInput?.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      commitMascotCustomModel();
    }
  });
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.mascot-effort-btn')) {
    btn.addEventListener('click', () => {
      const eff = btn.dataset.mascotEffort as AutoTitleEffort | undefined;
      if (eff) void updateSettingPatch({ layer2Cdp: { mascotEffort: eff } });
    });
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.quota-threshold-btn')) {
    btn.addEventListener('click', () => {
      const th = Number(btn.dataset.threshold || '20');
      if (Number.isFinite(th)) void updateSettingPatch({ quota: { lowThresholdPercent: th } });
    });
  }

  // 通用开/关切换
  for (const input of document.querySelectorAll<HTMLInputElement>('input[data-toggle-key]')) {
    input.addEventListener('change', () => {
      const key = input.dataset.toggleKey || '';
      const parts = key.split('.').filter(Boolean);
      if (parts.length === 2) {
        void updateSettingPatch({ [parts[0]]: { [parts[1]]: input.checked } });
      } else if (parts.length === 3) {
        void updateSettingPatch({ [parts[0]]: { [parts[1]]: { [parts[2]]: input.checked } } });
      }
    });
  }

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

  // 运行诊断：手动温和重启宿主以开启调试端口
  document.getElementById('l2-relaunch-btn')?.addEventListener('click', async () => {
    const out = document.getElementById('l2-relaunch-out');
    if (out) out.textContent = '正在检查宿主进程并触发温和重启…';
    const res = await callAppTool<{ ok: boolean; message?: string }>('app_relaunch_host_cdp', {});
    if (out) out.textContent = res?.message || (res?.ok ? '已触发重启' : '触发重启失败');
  });

  // agy-fast 选项与操作
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.fast-opt-btn')) {
    btn.addEventListener('click', () => {
      const field = btn.dataset.fastOpt;
      const val = btn.dataset.val;
      if (field && val) void updateSettingPatch({ fastSuite: { [field]: val } });
    });
  }

  const runFastBenchmark = async (recent = 10) => {
    const safeRecent = Math.max(1, Math.min(50, Math.round(recent)));
    const reqId = ++fastActionReqSeq;
    fastActionOutput = {
      action: 'benchmark',
      title: `提速基准可视化报告（近 ${safeRecent} 会话）`,
      text: `正在离线分析最近 ${safeRecent} 个会话的提速基准...`,
      running: true,
      recent: safeRecent,
      status: 'info',
      benchmark: null,
      triggerId: 'fast-benchmark-btn'
    };
    syncFastActionPanel();
    try {
      const res = await callAppTool<AgyFastBenchmarkResult>('app_agy_fast_control', {
        action: 'benchmark',
        recent: safeRecent
      });
      if (reqId !== fastActionReqSeq) return;
      if (res?.ok) {
        const parsedReport = res.report ?? parseLegacyBenchmarkMarkdown(res.output || '');
        fastActionOutput = {
          action: 'benchmark',
          title: `提速基准可视化报告（近 ${res.recent ?? safeRecent} 会话）`,
          text: res.output || '本地暂无可分析的 Antigravity 会话日志',
          running: false,
          recent: res.recent ?? safeRecent,
          status: 'ok',
          benchmark: parsedReport,
          warning:
            res.warning ||
            (!res.report && parsedReport ? '当前后台 MCP 进程仍为旧版，重载窗口后将补齐「启用 vs 未启用」分组对比。' : undefined),
          generatedAtMs: res.generatedAtMs || Date.now(),
          triggerId: 'fast-benchmark-btn'
        };
      } else {
        fastActionOutput = {
          action: 'benchmark',
          title: `提速基准可视化报告（近 ${safeRecent} 会话）`,
          text: `基准失败：${res?.error || '未知错误'}`,
          running: false,
          recent: safeRecent,
          status: 'error',
          benchmark: null,
          triggerId: 'fast-benchmark-btn'
        };
      }
      syncFastActionPanel();
    } catch (err) {
      if (reqId !== fastActionReqSeq) return;
      fastActionOutput = {
        action: 'benchmark',
        title: `提速基准可视化报告（近 ${safeRecent} 会话）`,
        text: `基准失败：${err instanceof Error ? err.message : String(err)}`,
        running: false,
        recent: safeRecent,
        status: 'error',
        benchmark: null,
        triggerId: 'fast-benchmark-btn'
      };
      syncFastActionPanel();
    }
  };

  document.getElementById('fast-check-update-btn')?.addEventListener('click', async () => {
    const reqId = ++fastActionReqSeq;
    fastActionOutput = {
      action: 'check_update',
      title: '上游版本检查',
      text: '正在检测上游最新版本...',
      running: true,
      status: 'info',
      triggerId: 'fast-check-update-btn'
    };
    syncFastActionPanel();
    try {
      const res = await callAppTool<{
        ok: boolean;
        currentVersion?: string;
        latestVersion?: string;
        latestCommit?: string;
        hasUpdate?: boolean;
        error?: string;
      }>('app_agy_fast_control', { action: 'check_update' });
      if (reqId !== fastActionReqSeq) return;
      fastActionOutput = {
        action: 'check_update',
        title: '上游版本检查',
        text: res?.ok
          ? `当前版本：${res.currentVersion} | 上游最新：${res.latestVersion} (${(res.latestCommit || '').slice(0, 7)}) | ${res.hasUpdate ? '发现新版本，可点击「一键同步上游」更新' : '已是最新版本'}`
          : `检查失败：${res?.error || '网络不可用'}`,
        running: false,
        status: res?.ok ? 'ok' : 'error',
        generatedAtMs: Date.now(),
        triggerId: 'fast-check-update-btn'
      };
      syncFastActionPanel();
    } catch (err) {
      if (reqId !== fastActionReqSeq) return;
      fastActionOutput = {
        action: 'check_update',
        title: '上游版本检查',
        text: `检查失败：${err instanceof Error ? err.message : String(err)}`,
        running: false,
        status: 'error',
        triggerId: 'fast-check-update-btn'
      };
      syncFastActionPanel();
    }
  });

  document.getElementById('fast-sync-upstream-btn')?.addEventListener('click', async () => {
    const reqId = ++fastActionReqSeq;
    fastActionOutput = {
      action: 'sync_upstream',
      title: '上游版本同步',
      text: '正在拉取上游并验证工具连通性...',
      running: true,
      status: 'info',
      triggerId: 'fast-sync-upstream-btn'
    };
    syncFastActionPanel();
    try {
      const res = await callAppTool<{
        ok: boolean;
        previousVersion?: string;
        newVersion?: string;
        commit?: string;
        toolsVerified?: string[];
        error?: string;
      }>('app_agy_fast_control', { action: 'sync_upstream' });
      if (reqId !== fastActionReqSeq) return;
      if (res?.ok) {
        fastActionOutput = {
          action: 'sync_upstream',
          title: '上游版本同步',
          text: `同步成功：${res.previousVersion} → ${res.newVersion} (${(res.commit || '').slice(0, 7)})`,
          running: false,
          status: 'ok',
          generatedAtMs: Date.now(),
          triggerId: 'fast-sync-upstream-btn'
        };
        syncFastActionPanel();
        await refreshOverview(false);
      } else {
        fastActionOutput = {
          action: 'sync_upstream',
          title: '上游版本同步',
          text: `同步失败：${res?.error || '未知错误'}`,
          running: false,
          status: 'error',
          triggerId: 'fast-sync-upstream-btn'
        };
        syncFastActionPanel();
      }
    } catch (err) {
      if (reqId !== fastActionReqSeq) return;
      fastActionOutput = {
        action: 'sync_upstream',
        title: '上游版本同步',
        text: `同步失败：${err instanceof Error ? err.message : String(err)}`,
        running: false,
        status: 'error',
        triggerId: 'fast-sync-upstream-btn'
      };
      syncFastActionPanel();
    }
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
    ruleMode?: 'default' | 'custom';
    durationMs?: number;
    error?: string;
  };

  const formatTitleRes = (res: TitleCtrlRes | null, action: 'preview' | 'apply'): string => {
    if (!res) return '调用失败（无返回）';
    const meta = res.modelUsed
      ? ` [${res.modelUsed} · ${res.ruleMode === 'custom' ? '自定义规则' : '默认规则'}${res.durationMs ? ` · ${(res.durationMs / 1000).toFixed(1)}s` : ''}]`
      : '';
    if (res.ok && res.title) {
      const prefix = action === 'apply' ? (res.status === 'applied' ? '已更新标题' : `结果(${res.status})`) : `候选预览(${res.status})`;
      return `${prefix}：${res.title}${res.reason ? `（${res.reason}）` : ''}${meta}`;
    }
    return `未成功（${res.error || res.status || '失败'}）${res.title ? ` · 原始候选：${res.title}` : ''}${meta}`;
  };

  const modelSelect = document.getElementById('auto-title-model-select') as HTMLSelectElement | null;
  const customModelInput = document.getElementById('auto-title-model-custom') as HTMLInputElement | null;
  const customModelSave = document.getElementById('auto-title-model-save') as HTMLButtonElement | null;
  modelSelect?.addEventListener('change', () => {
    const v = modelSelect.value;
    if (v === '__custom__') {
      if (customModelInput) {
        customModelInput.style.display = '';
        customModelInput.focus();
      }
      if (customModelSave) customModelSave.style.display = '';
    } else {
      if (customModelInput) customModelInput.style.display = 'none';
      if (customModelSave) customModelSave.style.display = 'none';
      void updateSettingPatch({ autoTitle: { model: v } });
    }
  });
  customModelSave?.addEventListener('click', () => {
    const v = customModelInput?.value.trim() || '';
    if (v) void updateSettingPatch({ autoTitle: { model: v } });
  });

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.auto-title-effort-btn')) {
    btn.addEventListener('click', () => {
      const eff = btn.dataset.effort as AutoTitleEffort | undefined;
      if (eff) void updateSettingPatch({ autoTitle: { effort: eff } });
    });
  }

  const promptTextarea = document.getElementById('auto-title-prompt-input') as HTMLTextAreaElement | null;
  const settingsTitleOut = document.getElementById('auto-title-settings-out');
  promptTextarea?.addEventListener('input', () => {
    titlePromptDraft = promptTextarea.value;
  });
  document.getElementById('auto-title-prompt-save')?.addEventListener('click', async () => {
    const text = (promptTextarea?.value ?? '').trim();
    titlePromptDraft = null;
    await updateSettingPatch({ autoTitle: { customPrompt: text } });
    const out = document.getElementById('auto-title-settings-out');
    if (out) out.textContent = text ? '已保存自定义命名规则（即刻生效）' : '已保存为空，当前恢复默认命名规则';
  });
  document.getElementById('auto-title-prompt-load-default')?.addEventListener('click', () => {
    const tpl = data.autoTitleDefaultPrompt || DEFAULT_AUTO_TITLE_PROMPT;
    titlePromptDraft = tpl;
    if (promptTextarea) promptTextarea.value = tpl;
    if (settingsTitleOut) settingsTitleOut.textContent = '已载入默认规则模板，可按需修改后点击「保存规则」。';
  });
  document.getElementById('auto-title-prompt-clear')?.addEventListener('click', async () => {
    titlePromptDraft = null;
    if (promptTextarea) promptTextarea.value = '';
    await updateSettingPatch({ autoTitle: { customPrompt: '' } });
    const out = document.getElementById('auto-title-settings-out');
    if (out) out.textContent = '已恢复默认命名规则。';
  });

  const runSettingsTitleTest = async (action: 'preview' | 'apply', cid: string) => {
    const out = document.getElementById('auto-title-settings-out');
    const draftModel =
      modelSelect?.value === '__custom__' ? customModelInput?.value.trim() || data.settings.autoTitle.model : modelSelect?.value || data.settings.autoTitle.model;
    const draftPrompt = promptTextarea ? promptTextarea.value : data.settings.autoTitle.customPrompt;
    if (out) out.textContent = action === 'apply' ? `正在用 ${draftModel} 更新标题...` : `正在用 ${draftModel} 预览候选标题...`;
    const res = await callAppTool<TitleCtrlRes>('app_title_control', {
      action,
      conversationId: cid,
      model: draftModel,
      effort: data.settings.autoTitle.effort,
      customPrompt: draftPrompt
    });
    if (out) out.textContent = formatTitleRes(res, action);
    if (action === 'apply' && res?.ok) await refreshOverview(false, cid);
  };

  document.getElementById('auto-title-settings-preview')?.addEventListener('click', (e) => {
    const cid = (e.currentTarget as HTMLButtonElement).dataset.cid || '';
    if (cid) void runSettingsTitleTest('preview', cid);
  });
  document.getElementById('auto-title-settings-apply')?.addEventListener('click', (e) => {
    const cid = (e.currentTarget as HTMLButtonElement).dataset.cid || '';
    if (cid) void runSettingsTitleTest('apply', cid);
  });
}

app.ontoolinput = () => {
  if (!overview) {
    root.innerHTML = '<div class="card"><div class="empty-hint">正在读取额度与全局用量数据...</div></div>';
  }
};

app.ontoolresult = (result) => {
  const payload = result?.structuredContent as OverviewPayload | undefined;
  if (!payload || !payload.quota) return;
  overview = payload;
  const req = payload.activeTab;
  if (req === 'hooks' || req === 'diagnostics') {
    activeTab = 'settings';
    settingsSection = 'diagnostics';
  } else if (req === 'quota' || req === 'settings' || req === 'overview') {
    activeTab = req;
  } else {
    activeTab = 'overview';
  }
  applyAppearanceAttributes(payload.settings);
  scheduleAutoRefresh();
  startCountdownTicker();
  render();
  if (activeTab === 'overview') void ensureAnalyticsLoaded(false);
};

app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) {
    lastHostTheme = ctx.theme === 'light' ? 'light' : 'dark';
    applyDocumentTheme(ctx.theme);
    if (overview?.settings.appearance.theme === 'host') {
      applyAppearanceAttributes(overview.settings);
    }
  }
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

window.matchMedia?.('(prefers-color-scheme: dark)')?.addEventListener?.('change', () => {
  if (overview?.settings.appearance.theme === 'host') {
    applyAppearanceAttributes(overview.settings);
  }
});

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
      if (!overview) void refreshOverview(false);
    }, 600);
  } catch {
    root.innerHTML = '<div class="card"><div class="empty-hint">界面连接未就绪，请在 Antigravity 主导航中重新打开 Prism Suite。</div></div>';
  }
}

void bootstrap();
