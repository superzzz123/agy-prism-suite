import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables
} from '@modelcontextprotocol/ext-apps/app-with-deps';
import type {
  AutoTitleEffort,
  DetailedUsageBundle,
  HeatmapDay,
  LocalizationOverviewInfo,
  MascotSpecies,
  OverviewPayload,
  PluginSettings,
  PrismAccentPreset,
  PrismMotionLevel,
  PrismThemeMode,
  QuotaBucketItem,
  QuotaSnapshot,
  RequestLogRow,
  RichUsageDashboardData,
  SearchHit,
  SessionListItem,
  SessionMetrics,
  TaskProgressSnapshot,
  UsageAnalyticsSummary,
  UsageTimeRange
} from '../shared/types.js';
import {
  DEFAULT_AUTO_TITLE_PROMPT,
  resolveCliModelAndEffort
} from '../shared/auto-title-presets.js';
import { renderPrismBrandSvg } from '../shared/brand-icon.js';
import { registerLocalePack, tPlugin } from '../i18n/registry.js';
import type { LocalePack } from '../i18n/types.js';
import {
  CONTEXT_VIZ_SPECS,
  ContextVisualController,
  type ContextVizStyle
} from './context-visuals.js';
import { ModelLabWidget } from './model-lab.js';
import { renderSettingsView, type SettingsSectionId } from './settings-view.js';

type DashboardTabId = 'overview' | 'quota' | 'search' | 'hooks' | 'settings';
type HeatMetricMode = 'tokens' | 'requests' | 'cost';
type TrendMetricMode = 'tokens' | 'cost' | 'requests';
type HeatmapViewPref = 'auto' | 'recent_28d' | '53w';
type LogFilterMode = 'all' | 'high_cache' | 'low_cache' | 'dropped' | 'cli';

const app = new App({ name: 'Agy Prism Suite', version: '0.1.0' }, {});

let overview: OverviewPayload | null = null;
let analyticsData:
  | (UsageAnalyticsSummary & {
      detailedUsage?: DetailedUsageBundle;
      richUsage?: RichUsageDashboardData;
    })
  | null = null;
let searchSessionsList: SessionListItem[] = [];
let searchHits: SearchHit[] = [];
let searchQuery = '';
let logFilterQuery = '';
let logFilterMode: LogFilterMode = 'all';
let usageRange: UsageTimeRange = '30d';
let trendMetric: TrendMetricMode = 'tokens';
let heatMetric: HeatMetricMode = 'tokens';
let heatmapViewPref: HeatmapViewPref = 'auto';
let settingsSection: SettingsSectionId = 'all';
let titlePromptDraft: string | null = null;
let defaultModelTip = '';

let viewMode: 'monitor' | 'dashboard' = 'dashboard';
let activeTab: DashboardTabId = 'overview';
let monitorVizStyle: ContextVizStyle = 'vial';
let monitorRenaming = false;
let monitorActionTip = '';
let sessionCenterRenamingId: string | null = null;

let loadingOverview = false;
let loadingAnalytics = false;
let loadingSearch = false;
let refreshTimer: number | null = null;
let countdownTimer: number | null = null;
let resetProbeTimer: number | null = null;
let inFlightCalls = 0;

let activeVisualCtrl: ContextVisualController | null = null;
let activeModelLab: ModelLabWidget | null = null;

const root = document.getElementById('app') as HTMLElement;

function esc(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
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

function fmtDuration(ms: number | null | undefined): string {
  if (!ms || ms <= 0) return '0:00';
  const sec = Math.floor(ms / 1000);
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function fmtTime(ms: number): string {
  if (!ms) return '-';
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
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
  const m: Record<PrismThemeMode, string> = {
    obsidian: '星蚀曜石',
    pine: '松烟墨韵',
    aurora: '极光幻境',
    crystal: '冰川琉璃',
    host: '跟随系统'
  };
  return m[mode] || mode;
}

function applyAppearanceAttributes(settings: PluginSettings): void {
  const rootEl = document.documentElement;
  rootEl.setAttribute('data-prism-theme', settings.appearance.theme);
  rootEl.setAttribute('data-prism-accent', settings.appearance.accentPreset || 'prism');
  rootEl.setAttribute('data-prism-motion', settings.appearance.motionLevel || 'full');
  const isLight = settings.appearance.theme === 'crystal';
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
      mode: viewMode,
      forceRefresh,
      conversationId
    });
    if (data) {
      overview = data;
      if (data.activeCustomLocalePack) {
        registerLocalePack(data.activeCustomLocalePack);
      }
      applyAppearanceAttributes(data.settings);
      if (viewMode === 'dashboard' && activeTab === 'overview' && !analyticsData) {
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

async function runSessionSearch(query: string): Promise<void> {
  loadingSearch = true;
  searchQuery = query;
  render();
  try {
    const res = await callAppTool<{ sessions: SessionListItem[]; hits: SearchHit[] }>('app_search_sessions', {
      query,
      includeArchived: false,
      limit: 40
    });
    if (res) {
      searchSessionsList = res.sessions;
      searchHits = res.hits;
    }
  } finally {
    loadingSearch = false;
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

function renderTaskMiniSection(tp: TaskProgressSnapshot | null | undefined): string {
  if (!tp || (tp.phase === 'idle' && tp.totalSteps === 0 && tp.toolCallCount === 0)) return '';
  const pct = tp.percent ?? (tp.phase === 'completed' ? 100 : tp.phase === 'error' ? 100 : 38);
  const badgeCls =
    tp.phase === 'completed' ? 'available' : tp.phase === 'error' ? 'error' : tp.phase === 'idle' ? 'unknown' : 'low';
  const badgeTxt =
    tp.totalSteps > 0
      ? `${tp.completedSteps}/${tp.totalSteps}`
      : tp.phase === 'completed'
        ? '已完成'
        : tp.phase === 'error'
          ? '异常'
          : '进行中';

  return `
    <div class="task-mini-card">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <div style="font-weight:600;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(tp.headline)}</div>
        <span class="badge ${badgeCls}">${esc(badgeTxt)}</span>
      </div>
      <div class="task-progress-bar">
        <div class="task-progress-fill" style="width:${Math.min(100, Math.max(6, pct))}%;"></div>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--p-text-muted);" class="mono">
        <span>工具执行 ${tp.toolCallCount} 次${tp.subline ? ` · ${esc(tp.subline)}` : ''}</span>
        <span>用时 ${fmtDuration(tp.elapsedMs)}</span>
      </div>
      ${
        tp.items.length > 0
          ? `<div style="margin-top:7px;display:flex;flex-direction:column;gap:3px;max-height:96px;overflow:auto;">
              ${tp.items
                .slice(0, 6)
                .map((it) => {
                  const mark = it.status === 'done' ? '✓' : it.status === 'in_progress' ? '●' : it.status === 'failed' ? '!' : '○';
                  const col =
                    it.status === 'done'
                      ? 'var(--p-badge-ok-text)'
                      : it.status === 'in_progress'
                        ? 'var(--p-accent)'
                        : it.status === 'failed'
                          ? 'var(--p-badge-err-text)'
                          : 'var(--p-text-dim)';
                  return `<div style="font-size:11.5px;display:flex;gap:6px;align-items:center;"><span style="color:${col};font-weight:700;">${mark}</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(it.title)}</span></div>`;
                })
                .join('')}
            </div>`
          : ''
      }
    </div>
  `;
}

function renderCacheWindowBadge(s: SessionMetrics): string {
  if (!s.lastRequestAtMs) return '';
  const ageMs = Date.now() - s.lastRequestAtMs;
  const remainSec = Math.max(0, Math.floor((300_000 - ageMs) / 1000));
  const dropHint = s.cacheDropCount && s.cacheDropCount > 0 ? ` · 异常掉缓存 ${s.cacheDropCount} 次` : '';
  if (remainSec > 0) {
    const m = Math.floor(remainSec / 60);
    const sec = remainSec % 60;
    return `<span class="badge available" title="距离上次请求的 5 分钟提示缓存估算窗口">缓存热窗 ~${m}:${String(sec).padStart(2, '0')}${esc(dropHint)}</span>`;
  }
  return `<span class="badge unknown" title="距离上次请求已超 5 分钟，下轮可能需重建部分缓存">缓存窗已冷却${esc(dropHint)}</span>`;
}

/** 侧边栏专属工作舱（精简高效，专注当前会话监控 + 一键高频操作） */
function renderMonitorShell(data: OverviewPayload): string {
  const s = data.activeSession;
  const locked = Boolean(data.activeSessionTitleLocked);
  const needCompact = Boolean(s && s.contextUsagePercent >= 75);

  return `
    <div class="topbar" style="margin-bottom:10px;">
      <div class="brand">
        <div class="brand-mark">${renderPrismBrandSvg(22)}</div>
        <div>
          <div class="brand-title" style="font-size:14px;">Prism 侧边工作舱</div>
          <div class="brand-sub mono">更新于 ${fmtTime(data.quota.fetchedAtMs)}</div>
        </div>
      </div>
      <div class="topbar-actions">
        <button type="button" id="quick-theme-btn" class="btn is-sm">${esc(themeLabel(data.settings.appearance.theme))}</button>
        <button type="button" id="refresh-btn" class="btn is-sm is-primary">${loadingOverview ? '刷新中' : '刷新'}</button>
        <button type="button" id="switch-to-dashboard-btn" class="btn is-sm" title="切换到全局总览与完整设置">全屏看板</button>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div class="card-title">当前对话工作台</div>
        <span class="badge ${locked ? 'low' : 'available'}">${locked ? '标题已锁' : s ? esc(s.modelName) : '空闲'}</span>
      </div>

      ${
        s
          ? `
        <div style="font-weight:700;font-size:13.5px;line-height:1.35;margin-bottom:4px;word-break:break-word;">${esc(s.title)}</div>
        <div class="card-meta mono" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:6px;">
          <span>${fmtNum(s.contextUsedTokens)} / ${s.contextMaxTokens > 0 ? fmtNum(s.contextMaxTokens) : '—'}</span>
          <span>·</span>
          <span>${s.generationCount} 轮</span>
          <span>·</span>
          <span>压缩 ${s.compactionCount} 次</span>
          ${s.subagentCount > 0 ? `<span>· 子代理 ${s.subagentCount}</span>` : ''}
        </div>
        <div style="margin-bottom:8px;">${renderCacheWindowBadge(s)}</div>

        <!-- 一键高频快捷操作栏 -->
        <div class="quick-actions-bar">
          <button type="button" id="mon-rename-toggle" class="btn is-sm">重命名</button>
          <button type="button" id="mon-ai-title-preview" class="btn is-sm" data-cid="${esc(s.conversationId)}">AI 预览起名</button>
          <button type="button" id="mon-ai-title-apply" class="btn is-sm is-primary" data-cid="${esc(s.conversationId)}">AI 一键起名</button>
          <button type="button" id="title-lock-btn" class="btn is-sm" data-cid="${esc(s.conversationId)}" data-next="${locked ? 'unlock' : 'lock'}">${locked ? '解锁标题' : '锁定标题'}</button>
          <button type="button" id="mon-compact-btn" class="btn is-sm ${needCompact ? 'is-danger' : 'is-primary'}" data-cid="${esc(s.conversationId)}" title="向当前主对话发送安全 /compact 压缩指令（未连接时自动复制）">${needCompact ? '⚡ 立即压缩上下文' : '⚡ 压缩上下文'}</button>
          <button type="button" id="mon-pin-btn" class="btn is-sm" data-cid="${esc(s.conversationId)}">置顶会话</button>
          <button type="button" id="mon-star-btn" class="btn is-sm" data-cid="${esc(s.conversationId)}">星标</button>
          <button type="button" id="mon-copy-id" class="btn is-sm" data-cid="${esc(s.conversationId)}">复制 ID</button>
        </div>

        ${
          monitorRenaming
            ? `<div class="inline-rename-box">
                <input id="mon-rename-input" class="input" style="padding:5px 8px;font-size:12px;" value="${esc(s.title)}" placeholder="输入新会话标题..." />
                <button type="button" id="mon-rename-confirm" class="btn is-sm is-primary" data-cid="${esc(s.conversationId)}">保存</button>
                <button type="button" id="mon-rename-cancel" class="btn is-sm">取消</button>
              </div>`
            : ''
        }

        ${monitorActionTip ? `<div id="mon-action-tip" class="card-meta mono" style="margin-top:6px;color:var(--p-accent);">${esc(monitorActionTip)}</div>` : ''}

        <!-- 实时上下文 7 形态可视化 -->
        <div style="margin-top:12px;">
          <div class="viz-switcher-mini">
            ${CONTEXT_VIZ_SPECS.map(
              (sp) =>
                `<button type="button" class="viz-pill mon-viz-btn ${monitorVizStyle === sp.id ? 'is-active' : ''}" data-viz="${sp.id}" title="${esc(`${sp.label}：${sp.desc}`)}">${esc(sp.short)}</button>`
            ).join('')}
          </div>
          <div class="vial-hero" style="align-items:center;">
            <div id="prism-monitor-viz-mount" style="width:128px;height:142px;flex-shrink:0;display:flex;align-items:center;justify-content:center;"></div>
            <div class="vial-stats">
              <div class="grid-4" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;">
                <div class="kpi-tile">
                  <div class="kpi-label">流式速度</div>
                  <div class="kpi-value mono">${s.streamingTps !== null ? `${s.streamingTps} t/s` : '—'}</div>
                </div>
                <div class="kpi-tile">
                  <div class="kpi-label">首字延迟</div>
                  <div class="kpi-value mono">${s.avgTtftMs !== null ? `${s.avgTtftMs}ms` : '—'}</div>
                </div>
                <div class="kpi-tile">
                  <div class="kpi-label">缓存命中</div>
                  <div class="kpi-value mono">${s.cacheHitRate}%</div>
                </div>
                <div class="kpi-tile">
                  <div class="kpi-label">参考费用</div>
                  <div class="kpi-value mono">$${s.estimatedCostUsd.toFixed(3)}</div>
                </div>
              </div>
              <div style="margin-top:8px;">
                ${s.categories
                  .slice(0, 4)
                  .map(
                    (c) => `
                  <div class="cat-row">
                    <div class="cat-head"><span>${esc(c.label)}</span><span class="mono">${fmtNum(c.tokens)} (${c.percent}%)</span></div>
                    <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, c.percent)}%"></div></div>
                  </div>
                `
                  )
                  .join('')}
              </div>
            </div>
          </div>
        </div>

        ${renderTaskMiniSection(data.taskProgress)}
      `
          : '<div class="empty-hint">暂未检测到活跃对话，开始聊天后将自动展示实时数据</div>'
      }
    </div>

    <div class="card">
      <div class="card-head">
        <div class="card-title">5 小时 / 7 天配额余量</div>
        <span class="badge ${data.quota.state}">${stateLabel(data.quota.state)}</span>
      </div>
      ${renderQuotaPools(data.quota)}
    </div>
  `;
}

function computeHeatmapQuantileThresholds(days: HeatmapDay[], metric: HeatMetricMode): [number, number, number] {
  const nonZero = days
    .map((d) => (metric === 'requests' ? d.requests : metric === 'cost' ? (d.costUsd ?? 0) : d.tokens))
    .filter((v) => v > 0)
    .sort((a, b) => a - b);
  if (nonZero.length === 0) return [0, 0, 0];
  const at = (p: number) => nonZero[Math.min(nonZero.length - 1, Math.floor((nonZero.length - 1) * p))];
  return [at(0.25), at(0.55), at(0.82)];
}

function computeHeatmapLevel(d: HeatmapDay, metric: HeatMetricMode, thresholds: [number, number, number]): number {
  const val = metric === 'requests' ? d.requests : metric === 'cost' ? (d.costUsd ?? 0) : d.tokens;
  if (val <= 0) return 0;
  if (val >= thresholds[2] && thresholds[2] > 0) return 4;
  if (val >= thresholds[1] && thresholds[1] > 0) return 3;
  if (val >= thresholds[0] && thresholds[0] > 0) return 2;
  return 1;
}

function copyTextFallback(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => execCopyTextarea(text));
  }
  return Promise.resolve(execCopyTextarea(text));
}

function execCopyTextarea(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function effortDisplayName(effort: string): string {
  if (effort === 'low') return '低 · 极速';
  if (effort === 'high') return '高 · 深度';
  if (effort === 'xhigh') return '超高 · 极限';
  return '中 · 均衡';
}

/** 全局总览主页（默认全屏首页：多周期时间范围 + 高密 Hero 指标 + 习惯分析 + 全宽趋势柱图 + 无空白热力图 + 5h/7d 配额 + 模型排行 + 异常掉缓存访问明细） */
function renderOverviewTab(data: OverviewPayload): string {
  const rich: RichUsageDashboardData | null = analyticsData?.richUsage ?? data.richUsage ?? null;
  const bundle = analyticsData?.detailedUsage ?? data.detailedUsage ?? null;
  const a = analyticsData;

  const totalTokens = rich?.totalTokens ?? bundle?.totalTokens ?? a?.totalTokens ?? 0;
  const totalRequests = rich?.totalRequests ?? bundle?.totalRequests ?? a?.totalRequests ?? 0;
  const overallCache = rich?.overallCacheHitRate ?? bundle?.overallCacheHitRate ?? a?.overallCacheHitRate ?? 0;
  const totalCost = rich?.estimatedTotalCostUsd ?? bundle?.estimatedTotalCostUsd ?? a?.estimatedTotalCostUsd ?? 0;
  const cacheSaved = rich?.estimatedCacheSavedUsd ?? 0;
  const cacheDrops = rich?.cacheDropCount ?? 0;
  const scannedSessions = rich?.scannedSessions ?? bundle?.scannedSessions ?? a?.scannedSessions ?? 0;
  const activeSessionsInRange = rich?.activeSessionsInRange ?? scannedSessions;
  const desktopReqs = rich?.desktopRequests ?? bundle?.desktopRequests ?? 0;
  const cliReqs = rich?.cliRequests ?? bundle?.cliRequests ?? 0;

  const tokInput = rich?.totalInputTokens ?? bundle?.totalInputTokens ?? a?.totalInputTokens ?? 0;
  const tokCache = rich?.totalCacheReadTokens ?? bundle?.totalCacheReadTokens ?? a?.totalCacheReadTokens ?? 0;
  const tokOutput = rich?.totalOutputTokens ?? bundle?.totalOutputTokens ?? a?.totalOutputTokens ?? 0;
  const tokThink = rich?.totalThinkingTokens ?? bundle?.totalThinkingTokens ?? a?.totalThinkingTokens ?? 0;
  const tokSum = Math.max(1, tokInput + tokCache + tokOutput + tokThink);
  const pctCache = Math.round((tokCache / tokSum) * 100);
  const pctInput = Math.round((tokInput / tokSum) * 100);
  const pctOutput = Math.round((tokOutput / tokSum) * 100);
  const pctThink = Math.max(0, 100 - pctCache - pctInput - pctOutput);

  const avgTps = rich?.avgStreamingTps ?? a?.avgStreamingTps ?? data.activeSession?.streamingTps ?? null;
  const peakTps = rich?.peakStreamingTps ?? null;
  const medTtft = rich?.medianTtftMs ?? a?.avgTtftMs ?? data.activeSession?.avgTtftMs ?? null;
  const p90Ttft = rich?.p90TtftMs ?? null;

  // 热力图视图自适应：默认根据真实活跃跨度选择 28 天大格或 53 周全宽，也可手动切换
  const full53wDays: HeatmapDay[] = bundle?.heatmap ?? a?.heatmap ?? rich?.heatmap ?? [];
  const rawRichHeat: HeatmapDay[] = rich?.heatmap ?? full53wDays;
  const resolvedHeatMode: 'recent_28d' | '53w' =
    heatmapViewPref === 'auto' ? (rich?.heatmapMode ?? (full53wDays.length <= 28 ? 'recent_28d' : '53w')) : heatmapViewPref;
  const heatmapDays: HeatmapDay[] =
    resolvedHeatMode === 'recent_28d'
      ? (rawRichHeat.length <= 28 ? rawRichHeat : rawRichHeat.slice(-28))
      : full53wDays.length > 28
        ? full53wDays
        : rawRichHeat;
  const heatThresholds = computeHeatmapQuantileThresholds(heatmapDays, heatMetric);

  // 趋势柱状图数据
  const trendBuckets = rich?.trendBuckets ?? [];
  const maxTrendVal = trendBuckets.reduce((mx, b) => {
    const v = trendMetric === 'cost' ? b.costUsd : trendMetric === 'requests' ? b.requests : b.tokens;
    return v > mx ? v : mx;
  }, 0);

  const modelRows = rich?.models ?? [];
  const recentSessions = rich?.recentSessions ?? a?.recentSessions ?? [];
  const rawLogs: Array<RequestLogRow & { cacheDropped?: boolean }> = rich?.recentRequests ?? bundle?.recentRequests ?? [];
  const q = logFilterQuery.trim().toLowerCase();
  const filteredLogs = rawLogs.filter((row) => {
    if (logFilterMode === 'high_cache' && row.cacheHitRate < 80) return false;
    if (logFilterMode === 'low_cache' && row.cacheHitRate >= 50) return false;
    if (logFilterMode === 'dropped' && !row.cacheDropped) return false;
    if (logFilterMode === 'cli' && row.source !== 'cli') return false;
    if (q && !`${row.conversationTitle} ${row.modelName}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const rangeChoices: Array<{ id: UsageTimeRange; label: string }> = [
    { id: 'today', label: '今天' },
    { id: '7d', label: '近 7 天' },
    { id: '30d', label: '近 30 天' },
    { id: 'all', label: '全部历史' }
  ];
  const rangeLabel = rangeChoices.find((r) => r.id === usageRange)?.label || '近 30 天';

  return `
    <!-- 时间范围切换与口径摘要条 -->
    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        ${rangeChoices
          .map(
            (rc) =>
              `<button type="button" class="btn is-sm usage-range-btn ${usageRange === rc.id ? 'is-primary' : ''}" data-range="${rc.id}">${rc.label}</button>`
          )
          .join('')}
        <span class="card-meta mono" style="margin-left:4px;">覆盖桌面端 + CLI · ${activeSessionsInRange} / ${scannedSessions} 个会话</span>
      </div>
      <button type="button" id="reload-analytics-btn" class="btn is-sm">${loadingAnalytics ? '汇总中...' : '重扫本地统计'}</button>
    </div>

    <!-- 6 格高密度 Hero 指标矩阵 -->
    <div class="hero-grid" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr));">
      <div class="hero-stat">
        <div class="hero-stat-label"><span>总 Token（${rangeLabel}）</span><span class="mono">${fmtNum(activeSessionsInRange)} 会话</span></div>
        <div class="hero-stat-val mono">${fmtNum(totalTokens)}</div>
        <div class="tok-split-bar" title="缓存读 ${pctCache}% · 常规输入 ${pctInput}% · 输出 ${pctOutput}% · 思考 ${pctThink}%">
          <span style="width:${pctCache}%;background:#38bdf8;"></span>
          <span style="width:${pctInput}%;background:#a78bfa;"></span>
          <span style="width:${pctOutput}%;background:#34d399;"></span>
          <span style="width:${pctThink}%;background:#f59e0b;"></span>
        </div>
        <div class="hero-stat-sub mono">缓存 ${pctCache}% · 输入 ${pctInput}% · 输出 ${pctOutput}%</div>
      </div>

      <div class="hero-stat">
        <div class="hero-stat-label">
          <span>估算费用</span>
          ${cacheSaved > 0 ? `<span class="badge available" style="font-size:10px;padding:1px 6px;">省 $${cacheSaved.toFixed(2)}</span>` : '<span class="mono">离线折算</span>'}
        </div>
        <div class="hero-stat-val mono">$${totalCost.toFixed(2)}</div>
        <div class="hero-stat-sub mono">输出 ${fmtNum(tokOutput)} · 思考 ${fmtNum(tokThink)}</div>
      </div>

      <div class="hero-stat">
        <div class="hero-stat-label">
          <span>缓存命中率</span>
          <span class="badge ${overallCache >= 75 ? 'available' : 'low'}">${overallCache >= 75 ? '高效' : '偏低'}</span>
        </div>
        <div class="hero-stat-val mono">${overallCache}%</div>
        <div class="hero-stat-sub mono">
          命中 ${fmtNum(tokCache)}${cacheDrops > 0 ? ` · <span style="color:#f59e0b;font-weight:600;">掉缓存 ${cacheDrops} 次</span>` : ' · 无异常掉缓存'}
        </div>
      </div>

      <div class="hero-stat">
        <div class="hero-stat-label"><span>请求次数</span><span class="mono">${rich?.activeDaysCount ?? 0} 活跃天</span></div>
        <div class="hero-stat-val mono">${fmtNum(totalRequests)}</div>
        <div class="hero-stat-sub mono">桌面 ${fmtNum(desktopReqs)} · CLI ${fmtNum(cliReqs)}</div>
      </div>

      <div class="hero-stat">
        <div class="hero-stat-label"><span>流式吞吐</span><span class="mono">TPS</span></div>
        <div class="hero-stat-val mono">${avgTps !== null ? `${avgTps} t/s` : '—'}</div>
        <div class="hero-stat-sub mono">峰值 ${peakTps !== null ? `${peakTps} t/s` : '—'}</div>
      </div>

      <div class="hero-stat">
        <div class="hero-stat-label"><span>首字延迟 (TTFT)</span><span class="mono">P50 / P90</span></div>
        <div class="hero-stat-val mono">${medTtft !== null ? `${medTtft}ms` : '—'}</div>
        <div class="hero-stat-sub mono">P90 ${p90Ttft !== null ? `${p90Ttft}ms` : '—'}</div>
      </div>
    </div>

    <!-- 活跃习惯与工作节奏速览条 -->
    ${
      rich
        ? `<div class="habit-strip">
            <div class="habit-pill">
              <span class="card-meta">连续活跃</span>
              <strong class="mono">${rich.currentStreakDays} 天</strong>
            </div>
            <div class="habit-pill">
              <span class="card-meta">日均消耗</span>
              <strong class="mono">${fmtNum(rich.dailyAvgTokens)} tok</strong>
            </div>
            <div class="habit-pill">
              <span class="card-meta">峰值日</span>
              <strong class="mono">${rich.peakDayDate ? `${rich.peakDayDate.slice(5)} · ${fmtNum(rich.peakDayTokens)}` : '—'}</strong>
            </div>
            <div class="habit-pill">
              <span class="card-meta">高频时段</span>
              <strong class="mono">${rich.peakHour !== null ? `${String(rich.peakHour).padStart(2, '0')}:00-${String((rich.peakHour + 1) % 24).padStart(2, '0')}:00` : '—'}</strong>
            </div>
          </div>`
        : ''
    }

    <!-- 用量趋势堆叠柱状图（铺满全宽，支持 Token / 费用 / 请求切换） -->
    <div class="card">
      <div class="card-head">
        <div>
          <div class="card-title">用量趋势分布（${rangeLabel}）</div>
          <div class="card-meta">按${rich?.trendGranularity === 'hour' ? '小时' : rich?.trendGranularity === 'week' ? '周' : '天'}汇总 · 蓝=缓存读取 / 紫=常规输入 / 绿=模型输出 · 悬停查看明细</div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <button type="button" class="btn is-sm trend-metric-btn ${trendMetric === 'tokens' ? 'is-primary' : ''}" data-trend="tokens">Token 堆叠</button>
          <button type="button" class="btn is-sm trend-metric-btn ${trendMetric === 'cost' ? 'is-primary' : ''}" data-trend="cost">估算费用</button>
          <button type="button" class="btn is-sm trend-metric-btn ${trendMetric === 'requests' ? 'is-primary' : ''}" data-trend="requests">请求次数</button>
        </div>
      </div>
      ${
        trendBuckets.length > 0
          ? `<div class="trend-bars-grid" style="grid-template-columns:repeat(${trendBuckets.length},minmax(0,1fr));">
              ${trendBuckets
                .map((b, idx) => {
                  const val = trendMetric === 'cost' ? b.costUsd : trendMetric === 'requests' ? b.requests : b.tokens;
                  const totalH = maxTrendVal > 0 && val > 0 ? Math.max(6, Math.round((val / maxTrendVal) * 100)) : 0;
                  const tip = `${b.key} · ${fmtNum(b.tokens)} tokens (缓存 ${fmtNum(b.cacheReadTokens)} / 输入 ${fmtNum(b.inputTokens)} / 输出 ${fmtNum(b.outputTokens)}) · ${b.requests} 次请求 · $${b.costUsd.toFixed(3)}${b.topModel ? ` · 主力 ${b.topModel}` : ''}`;
                  const showLbl = trendBuckets.length <= 16 || idx % Math.ceil(trendBuckets.length / 12) === 0 || idx === trendBuckets.length - 1;
                  let innerBars = '';
                  if (totalH > 0) {
                    if (trendMetric === 'tokens') {
                      const bt = Math.max(1, b.cacheReadTokens + b.inputTokens + b.outputTokens);
                      const hOut = Math.max(1, Math.round((b.outputTokens / bt) * totalH));
                      const hIn = Math.max(1, Math.round((b.inputTokens / bt) * totalH));
                      const hCache = Math.max(1, totalH - hOut - hIn);
                      innerBars = `<div class="trend-seg-output" style="height:${hOut}%;"></div><div class="trend-seg-input" style="height:${hIn}%;"></div><div class="trend-seg-cache" style="height:${hCache}%;"></div>`;
                    } else if (trendMetric === 'cost') {
                      innerBars = `<div class="trend-seg-input" style="height:${totalH}%;"></div>`;
                    } else {
                      innerBars = `<div class="trend-seg-output" style="height:${totalH}%;"></div>`;
                    }
                  }
                  return `
                    <div class="trend-col" title="${esc(tip)}">
                      <div class="trend-bar-track">${innerBars}</div>
                      <div class="trend-lbl mono">${showLbl ? esc(b.label) : '&nbsp;'}</div>
                    </div>
                  `;
                })
                .join('')}
            </div>`
          : '<div class="empty-hint">该时间范围内暂无趋势数据</div>'
      }
    </div>

    <!-- 5h / 7d 全局配额余量（含周期时间推进参考标尺） -->
    <div class="card">
      <div class="card-head">
        <div class="card-title">
          实时模型额度余量（5 小时 / 7 天双窗口）
          <span class="badge ${data.quota.state}">${stateLabel(data.quota.state)}</span>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          ${data.quota.account.emailMasked ? `<span class="card-meta mono">${esc(data.quota.account.emailMasked)}</span>` : ''}
          <button type="button" class="btn is-sm jump-tab-btn" data-jump-tab="quota">配置默认模型 →</button>
        </div>
      </div>
      ${renderQuotaPools(data.quota)}
    </div>

    <!-- 自适应全宽无空白活跃热力图 -->
    <div class="card">
      <div class="card-head">
        <div>
          <div class="card-title">${resolvedHeatMode === 'recent_28d' ? '近 28 天活跃热力图（全宽大格）' : '53 周全年活跃热力图（全宽自适应）'}</div>
          <div class="card-meta">采用非零分位数分级 · 自动铺满卡片宽度消除空白 · 悬停查看单日完整明细</div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <button type="button" class="btn is-sm heat-mode-btn ${resolvedHeatMode === 'recent_28d' ? 'is-primary' : ''}" data-hmode="recent_28d">近 28 天</button>
          <button type="button" class="btn is-sm heat-mode-btn ${resolvedHeatMode === '53w' ? 'is-primary' : ''}" data-hmode="53w">53 周全景</button>
          <span style="width:1px;height:14px;background:var(--p-border);"></span>
          <button type="button" class="btn is-sm heat-metric-btn ${heatMetric === 'tokens' ? 'is-primary' : ''}" data-metric="tokens">Token</button>
          <button type="button" class="btn is-sm heat-metric-btn ${heatMetric === 'requests' ? 'is-primary' : ''}" data-metric="requests">请求数</button>
          <button type="button" class="btn is-sm heat-metric-btn ${heatMetric === 'cost' ? 'is-primary' : ''}" data-metric="cost">估算费用</button>
        </div>
      </div>
      ${
        heatmapDays.length > 0
          ? `
        <div class="heatmap-wrap">
          <div class="heatmap-grid ${resolvedHeatMode === 'recent_28d' ? 'is-28d' : ''}">
            ${heatmapDays
              .map((d) => {
                const lv = computeHeatmapLevel(d, heatMetric, heatThresholds);
                const costTxt = typeof d.costUsd === 'number' ? ` · $${d.costUsd.toFixed(3)}` : '';
                const tip = `${d.date} · ${fmtNum(d.tokens)} tokens · ${d.requests} 次请求${costTxt}`;
                if (resolvedHeatMode === 'recent_28d') {
                  const valLabel =
                    heatMetric === 'requests'
                      ? d.requests > 0
                        ? `${d.requests}次`
                        : ''
                      : heatMetric === 'cost'
                        ? (d.costUsd ?? 0) > 0
                          ? `$${(d.costUsd ?? 0).toFixed(2)}`
                          : ''
                        : d.tokens > 0
                          ? fmtNum(d.tokens)
                          : '';
                  return `<div class="heat-cell l${lv}" title="${esc(tip)}"><span>${d.date.slice(5)}</span>${valLabel ? `<span class="mono" style="font-size:9px;opacity:0.9;">${valLabel}</span>` : ''}</div>`;
                }
                return `<div class="heat-cell l${lv}" title="${esc(tip)}"></div>`;
              })
              .join('')}
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
          <span class="card-meta mono">展示 ${heatmapDays.length} 天 · 共扫描 ${scannedSessions} 个历史会话</span>
          <span class="heat-legend">
            <span>少</span>
            <span class="heat-legend-dot" style="background:var(--p-heat-0);"></span>
            <span class="heat-legend-dot" style="background:var(--p-heat-1);"></span>
            <span class="heat-legend-dot" style="background:var(--p-heat-2);"></span>
            <span class="heat-legend-dot" style="background:var(--p-heat-3);"></span>
            <span class="heat-legend-dot" style="background:var(--p-heat-4);"></span>
            <span>多</span>
          </span>
        </div>
      `
          : '<div class="empty-hint">正在汇总活跃热力图数据...</div>'
      }
    </div>

    <!-- 双栏：模型用量排行（占比条 + 速度 + 费用） + 最近活跃会话 -->
    <div class="grid-2">
      <div class="card">
        <div class="card-head">
          <div class="card-title">模型用量、吞吐与费用排行（${rangeLabel}）</div>
          <span class="card-meta">${modelRows.length || a?.models?.length || 0} 个模型</span>
        </div>
        ${
          modelRows.length > 0
            ? `<div style="overflow-x:auto;">
                <table class="data-table">
                  <thead><tr><th>模型 & 占比</th><th>请求</th><th>缓存率</th><th>均速 / 峰值</th><th>参考费</th></tr></thead>
                  <tbody>
                    ${modelRows
                      .slice(0, 10)
                      .map(
                        (m) => `
                      <tr>
                        <td style="min-width:150px;">
                          <div style="display:flex;justify-content:space-between;gap:6px;">
                            <strong>${esc(m.modelName)}</strong>
                            <span class="mono card-meta">${m.sharePercent}%</span>
                          </div>
                          <div class="model-share-bar"><div class="model-share-fill" style="width:${Math.max(2, m.sharePercent)}%;"></div></div>
                        </td>
                        <td class="mono">${m.requests}</td>
                        <td class="mono">${m.cacheHitRate}%</td>
                        <td class="mono" style="white-space:nowrap;">${m.avgTps !== null ? `${m.avgTps}` : '—'}${m.peakTps !== null ? ` / ${m.peakTps}` : ''} t/s</td>
                        <td class="mono">$${m.estimatedCostUsd.toFixed(3)}</td>
                      </tr>
                    `
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-hint">${loadingAnalytics ? '正在分析模型分布...' : '该周期内暂无模型调用数据'}</div>`
        }
      </div>

      <div class="card">
        <div class="card-head">
          <div class="card-title">最近活跃会话</div>
          <button type="button" class="btn is-sm jump-tab-btn" data-jump-tab="search">进入会话中心 →</button>
        </div>
        ${
          recentSessions.length > 0
            ? recentSessions
                .slice(0, 7)
                .map(
                  (rs) => `
                <div class="session-item">
                  <div style="min-width:0;flex:1;">
                    <div class="session-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(rs.title)}</div>
                    <div class="card-meta mono">${rs.source === 'desktop' ? '桌面' : 'CLI'} · ${esc(rs.modelName)} · 水位 ${rs.contextUsagePercent}% · ${fmtTime(rs.lastModifiedMs)}</div>
                  </div>
                  <button type="button" class="btn is-sm inspect-sess-btn" data-cid="${esc(rs.conversationId)}">详情</button>
                </div>
              `
                )
                .join('')
            : `<div class="empty-hint">${loadingAnalytics ? '正在加载最近会话...' : '暂无最近会话'}</div>`
        }
      </div>
    </div>

    <!-- 全局最近访问记录表（含短间隔异常掉缓存标注） -->
    <div class="card">
      <div class="card-head">
        <div>
          <div class="card-title">全局访问记录明细（最新 ${filteredLogs.length} / ${rawLogs.length} 条）</div>
          <div class="card-meta">按时间倒序汇总模型调用、缓存命中、异常掉缓存预警与吞吐耗时</div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <input id="overview-log-filter" class="input" style="width:170px;padding:4.5px 9px;font-size:11.5px;" placeholder="筛选会话名或模型..." value="${esc(logFilterQuery)}" />
          <button type="button" class="btn is-sm log-mode-btn ${logFilterMode === 'all' ? 'is-primary' : ''}" data-log-mode="all">全部</button>
          <button type="button" class="btn is-sm log-mode-btn ${logFilterMode === 'high_cache' ? 'is-primary' : ''}" data-log-mode="high_cache">高缓存≥80%</button>
          <button type="button" class="btn is-sm log-mode-btn ${logFilterMode === 'low_cache' ? 'is-primary' : ''}" data-log-mode="low_cache">低命中&lt;50%</button>
          <button type="button" class="btn is-sm log-mode-btn ${logFilterMode === 'dropped' ? 'is-primary' : ''}" data-log-mode="dropped">掉缓存${cacheDrops > 0 ? ` (${cacheDrops})` : ''}</button>
          <button type="button" class="btn is-sm log-mode-btn ${logFilterMode === 'cli' ? 'is-primary' : ''}" data-log-mode="cli">仅 CLI</button>
        </div>
      </div>
      ${
        filteredLogs.length > 0
          ? `<div style="overflow-x:auto;max-height:360px;">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>时间</th>
                    <th>所属会话</th>
                    <th>来源</th>
                    <th>模型</th>
                    <th>输入 / 缓存</th>
                    <th>输出</th>
                    <th>缓存率</th>
                    <th>速度</th>
                    <th>耗时</th>
                    <th>费用</th>
                  </tr>
                </thead>
                <tbody>
                  ${filteredLogs
                    .slice(0, 60)
                    .map(
                      (r) => `
                    <tr>
                      <td class="mono" style="white-space:nowrap;">${fmtTime(r.timestampMs)}</td>
                      <td style="max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${esc(r.conversationTitle)}">${esc(r.conversationTitle)}</td>
                      <td><span class="badge unknown" style="font-size:10px;padding:1px 6px;">${r.source === 'desktop' ? '桌面' : 'CLI'}</span></td>
                      <td class="mono" style="white-space:nowrap;">${esc(r.modelName)}</td>
                      <td class="mono" style="white-space:nowrap;">${fmtNum(r.inputTokens)} / ${fmtNum(r.cacheReadTokens)}</td>
                      <td class="mono">${fmtNum(r.outputTokens)}</td>
                      <td class="mono" style="white-space:nowrap;">
                        <span class="badge ${r.cacheHitRate >= 80 ? 'available' : r.cacheHitRate < 40 ? 'low' : 'unknown'}" style="font-size:10px;padding:1px 6px;">${r.cacheHitRate}%</span>
                        ${r.cacheDropped ? '<span class="badge low" style="font-size:9.5px;padding:1px 5px;margin-left:3px;" title="5 分钟热窗内连续请求缓存命中率骤降">掉缓存</span>' : ''}
                      </td>
                      <td class="mono">${r.tps !== null ? `${r.tps} t/s` : '—'}</td>
                      <td class="mono">${r.durationMs ? `${(r.durationMs / 1000).toFixed(1)}s` : '—'}</td>
                      <td class="mono">$${r.costUsd.toFixed(4)}</td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
          : '<div class="empty-hint">当前筛选条件下暂无访问记录</div>'
      }
    </div>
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

function renderSearchTab(data: OverviewPayload): string {
  const showHits = searchQuery.trim().length > 0;
  const s = data.activeSession;
  const locked = Boolean(data.activeSessionTitleLocked);

  return `
    ${
      s
        ? `
      <div class="card">
        <div class="card-head">
          <div class="card-title">当前检视会话：${esc(s.title)}</div>
          <div style="display:flex;gap:6px;align-items:center;">
            ${renderCacheWindowBadge(s)}
            <span class="badge ${locked ? 'low' : 'available'}">${locked ? '标题已锁' : esc(s.modelName)}</span>
          </div>
        </div>
        <div class="grid-4" style="margin-bottom:10px;">
          <div class="kpi-tile"><div class="kpi-label">上下文占用</div><div class="kpi-value mono">${s.contextUsagePercent}%</div></div>
          <div class="kpi-tile"><div class="kpi-label">流式吞吐</div><div class="kpi-value mono">${s.streamingTps !== null ? `${s.streamingTps} t/s` : '—'}</div></div>
          <div class="kpi-tile"><div class="kpi-label">缓存命中率</div><div class="kpi-value mono">${s.cacheHitRate}%</div></div>
          <div class="kpi-tile"><div class="kpi-label">会话参考费</div><div class="kpi-value mono">$${s.estimatedCostUsd.toFixed(3)}</div></div>
        </div>
        <div class="quick-actions-bar">
          <button type="button" id="title-lock-btn" class="btn is-sm" data-cid="${esc(s.conversationId)}" data-next="${locked ? 'unlock' : 'lock'}">${locked ? '解锁自动命名' : '锁定当前标题'}</button>
          <button type="button" id="title-preview-btn" class="btn is-sm is-primary" data-cid="${esc(s.conversationId)}">AI 预览候选标题</button>
          <button type="button" id="title-apply-btn" class="btn is-sm" data-cid="${esc(s.conversationId)}">AI 立即重命名</button>
        </div>
        <div id="title-preview-out" class="card-meta mono" style="margin-top:6px;"></div>
        ${renderTaskMiniSection(data.taskProgress)}
      </div>
    `
        : ''
    }

    <div class="card">
      <div class="card-head">
        <div class="card-title">跨会话全文检索与会话管理</div>
        <span class="card-meta">支持标题、正文与代码片段模糊搜索</span>
      </div>
      <div class="search-row">
        <input id="session-search-input" class="input" placeholder="输入关键词搜索全部历史对话..." value="${esc(searchQuery)}" />
        <button type="button" id="session-search-btn" class="btn is-primary">${loadingSearch ? '检索中...' : '搜索'}</button>
      </div>

      ${
        showHits
          ? searchHits.length > 0
            ? searchHits
                .map(
                  (h) => `
              <div class="session-item">
                <div style="min-width:0;flex:1;">
                  <div class="session-title">${h.pinned ? '📌 ' : ''}${h.starred ? '★ ' : ''}${esc(h.title)}</div>
                  <div class="session-snippet">${esc(h.snippet)}</div>
                  <div class="card-meta mono" style="margin-top:4px;">${h.role === 'title' ? '标题命中' : `第 ${h.turnIndex} 轮`} · ${fmtTime(h.lastModifiedMs)}</div>
                </div>
                <div style="display:flex;gap:5px;flex-shrink:0;">
                  <button type="button" class="btn is-sm inspect-sess-btn" data-cid="${esc(h.conversationId)}">检视</button>
                  <button type="button" class="btn is-sm sess-pin-btn" data-cid="${esc(h.conversationId)}" data-next="${!h.pinned}">${h.pinned ? '取消置顶' : '置顶'}</button>
                  <button type="button" class="btn is-sm sess-rename-open" data-cid="${esc(h.conversationId)}">改名</button>
                </div>
              </div>
              ${
                sessionCenterRenamingId === h.conversationId
                  ? `<div class="inline-rename-box" style="margin-bottom:8px;">
                      <input class="input sess-rename-input" style="padding:5px 8px;font-size:12px;" value="${esc(h.title)}" />
                      <button type="button" class="btn is-sm is-primary sess-rename-confirm" data-cid="${esc(h.conversationId)}">保存</button>
                      <button type="button" class="btn is-sm sess-rename-cancel">取消</button>
                    </div>`
                  : ''
              }
            `
                )
                .join('')
            : '<div class="empty-hint">未检索到匹配片段</div>'
          : searchSessionsList.length > 0
            ? searchSessionsList
                .slice(0, 24)
                .map(
                  (item) => `
              <div class="session-item">
                <div style="min-width:0;flex:1;">
                  <div class="session-title">${item.pinned ? '📌 ' : ''}${item.starred ? '★ ' : ''}${esc(item.title)}</div>
                  <div class="card-meta mono" style="margin-top:3px;">${fmtTime(item.lastModifiedMs)} · ${esc(item.conversationId.slice(0, 8))}</div>
                </div>
                <div style="display:flex;gap:5px;flex-shrink:0;flex-wrap:wrap;">
                  <button type="button" class="btn is-sm inspect-sess-btn" data-cid="${esc(item.conversationId)}">检视</button>
                  <button type="button" class="btn is-sm sess-pin-btn" data-cid="${esc(item.conversationId)}" data-next="${!item.pinned}">${item.pinned ? '取消置顶' : '置顶'}</button>
                  <button type="button" class="btn is-sm sess-star-btn" data-cid="${esc(item.conversationId)}" data-next="${!item.starred}">${item.starred ? '取消星标' : '星标'}</button>
                  <button type="button" class="btn is-sm sess-rename-open" data-cid="${esc(item.conversationId)}">改名</button>
                  <button type="button" class="btn is-sm sess-arch-btn" data-cid="${esc(item.conversationId)}">归档</button>
                </div>
              </div>
              ${
                sessionCenterRenamingId === item.conversationId
                  ? `<div class="inline-rename-box" style="margin-bottom:8px;">
                      <input class="input sess-rename-input" style="padding:5px 8px;font-size:12px;" value="${esc(item.title)}" />
                      <button type="button" class="btn is-sm is-primary sess-rename-confirm" data-cid="${esc(item.conversationId)}">保存</button>
                      <button type="button" class="btn is-sm sess-rename-cancel">取消</button>
                    </div>`
                  : ''
              }
            `
                )
                .join('')
            : '<div class="empty-hint">点击搜索或等待加载历史会话列表</div>'
      }
    </div>
  `;
}

function renderHooksTab(data: OverviewPayload): string {
  const audits = data.hookAudits ?? [];
  const l2 = data.layer2Status;
  const allPassed = data.complianceChecks.every((c) => c.passed);

  return `
    <div class="grid-2">
      <div class="card">
        <div class="card-head">
          <div class="card-title">安全与合规自检</div>
          <span class="badge ${allPassed ? 'available' : 'low'}">${allPassed ? '全部通过' : '需关注'}</span>
        </div>
        ${data.complianceChecks
          .map(
            (c) => `
          <div class="check-item">
            <div class="check-dot ${c.passed ? '' : 'fail'}"></div>
            <div>
              <div style="font-weight:600;font-size:12.5px;">${esc(c.label)}</div>
              <div class="card-meta">${esc(c.detail)}</div>
            </div>
          </div>
        `
          )
          .join('')}
      </div>

      <div class="card">
        <div class="card-head">
          <div class="card-title">桌面体验增强连接状态</div>
          <span class="badge ${l2?.state === 'connected' ? 'available' : l2?.enabled ? 'low' : 'unknown'}">${
            l2?.state === 'connected' ? '已连接' : l2?.enabled ? '等待连接' : '未开启'
          }</span>
        </div>
        <div class="card-meta" style="margin-bottom:10px;">${esc(l2?.message || '可在偏好设置中开启桌面体验增强')}</div>
        <div class="kpi-tile" style="margin-bottom:10px;">
          <div class="kpi-label">推荐桌面端带调试端口启动命令（按需手动启动）</div>
          <div class="mono" style="font-size:11px;margin-top:4px;word-break:break-all;">${esc(l2?.launchCommand || '')}</div>
        </div>
        <div class="card-meta mono">版本 v${esc(data.pluginVersion)} · 配置与缓存路径：${esc(data.dataDir)}</div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div class="card-title">自动化任务执行日志（最近 ${audits.length} 条）</div>
        <button type="button" class="btn is-sm jump-tab-btn" data-jump-tab="settings">前往偏好设置 →</button>
      </div>
      ${
        audits.length > 0
          ? `<div style="overflow-x:auto;">
              <table class="data-table">
                <thead><tr><th>时间</th><th>类型</th><th>状态</th><th>摘要</th></tr></thead>
                <tbody>
                  ${audits
                    .slice(0, 20)
                    .map(
                      (a) => `
                    <tr>
                      <td class="mono">${fmtTime(a.tsMs)}</td>
                      <td class="mono">${esc(a.hook)}</td>
                      <td><span class="badge ${a.status === 'applied' ? 'available' : a.status === 'error' ? 'error' : 'low'}">${esc(a.status)}</span></td>
                      <td>${esc(a.summary)}</td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
          : '<div class="empty-hint">暂无自动化执行记录</div>'
      }
    </div>
  `;
}

function teardownDynamicWidgets(): void {
  activeVisualCtrl?.destroy();
  activeVisualCtrl = null;
  activeModelLab?.destroy();
  activeModelLab = null;
}

function render(): void {
  teardownDynamicWidgets();

  if (!overview) {
    root.innerHTML = '<div class="card"><div class="empty-hint">正在连接 Agy Prism Suite...</div></div>';
    return;
  }

  root.classList.toggle('is-compact', overview.settings.appearance.compactDensity || viewMode === 'monitor');
  root.classList.toggle('is-monitor-shell', viewMode === 'monitor');

  if (viewMode === 'monitor') {
    root.innerHTML = renderMonitorShell(overview);
    bindEvents(overview);
    mountCanvasWidgets(overview);
    return;
  }

  const tabs: Array<{ id: DashboardTabId; label: string }> = [
    { id: 'overview', label: uiText('tab.overview', undefined, '全局总览') },
    { id: 'quota', label: uiText('tab.defaultModel', undefined, '默认模型实验台') },
    { id: 'search', label: uiText('tab.search', undefined, '会话中心') },
    { id: 'hooks', label: uiText('tab.hooks', undefined, '运行诊断') },
    { id: 'settings', label: uiText('tab.settings', undefined, '偏好设置') }
  ];

  let bodyHtml = '';
  if (activeTab === 'overview') bodyHtml = renderOverviewTab(overview);
  else if (activeTab === 'quota') bodyHtml = renderQuotaTab(overview);
  else if (activeTab === 'search') bodyHtml = renderSearchTab(overview);
  else if (activeTab === 'hooks') bodyHtml = renderHooksTab(overview);
  else {
    bodyHtml = renderSettingsView({
      data: overview,
      sectionFilter: settingsSection,
      titlePromptDraft,
      esc,
      fmtTime,
      uiText
    });
  }

  root.innerHTML = `
    <div class="topbar">
      <div class="brand">
        <div class="brand-mark">${renderPrismBrandSvg(24)}</div>
        <div>
          <div class="brand-title">Agy Prism Suite</div>
          <div class="brand-sub mono">${esc(uiText('brand.subtitle', { time: fmtTime(overview.quota.fetchedAtMs) }))}</div>
        </div>
      </div>
      <div class="topbar-actions">
        <button type="button" id="quick-theme-btn" class="btn">${esc(uiText('topbar.theme', { theme: themeLabel(overview.settings.appearance.theme) }))}</button>
        <button type="button" id="refresh-btn" class="btn is-primary">${esc(loadingOverview ? uiText('topbar.refreshing') : uiText('topbar.refresh'))}</button>
      </div>
    </div>

    <div class="tab-bar">
      ${tabs
        .map(
          (t) =>
            `<button type="button" class="tab-btn ${activeTab === t.id ? 'is-active' : ''}" data-tab="${t.id}">${esc(t.label)}</button>`
        )
        .join('')}
    </div>

    <div id="tab-content">${bodyHtml}</div>
  `;

  bindEvents(overview);
  mountCanvasWidgets(overview);
}

function mountCanvasWidgets(data: OverviewPayload): void {
  const vizMount = document.getElementById('prism-monitor-viz-mount');
  if (vizMount && data.activeSession) {
    const isDark = data.settings.appearance.theme !== 'crystal';
    const animated = data.settings.appearance.vialAnimation && data.settings.appearance.motionLevel !== 'off';
    const s = data.activeSession;
    activeVisualCtrl = new ContextVisualController(vizMount, monitorVizStyle);
    activeVisualCtrl.update({
      pct: s.contextUsagePercent,
      usedTokens: s.contextUsedTokens,
      maxTokens: s.contextMaxTokens,
      cacheHitRate: s.cacheHitRate,
      categories: s.categories,
      isDark,
      animated
    });
  }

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
      const next = (btn.dataset.tab || btn.dataset.jumpTab) as DashboardTabId | undefined;
      if (!next) return;
      activeTab = next;
      render();
      if (next === 'overview') void ensureAnalyticsLoaded(false);
      if (next === 'search' && searchSessionsList.length === 0) void runSessionSearch(searchQuery);
    });
  }

  // 侧边栏切全屏看板
  document.getElementById('switch-to-dashboard-btn')?.addEventListener('click', () => {
    viewMode = 'dashboard';
    activeTab = 'overview';
    render();
    void ensureAnalyticsLoaded(false);
  });

  // 顶栏刷新与循环切换主题
  document.getElementById('refresh-btn')?.addEventListener('click', () => {
    void refreshOverview(true);
    if (viewMode === 'dashboard' && activeTab === 'overview') {
      void ensureAnalyticsLoaded(true);
    }
  });

  document.getElementById('quick-theme-btn')?.addEventListener('click', () => {
    const order: PrismThemeMode[] = ['obsidian', 'pine', 'aurora', 'crystal', 'host'];
    const cur = data.settings.appearance.theme;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    void updateSettingPatch({ appearance: { theme: next } });
  });

  // 侧边栏工作舱交互：7 形态切换、内联重命名、AI 起名、复制 /compact、置顶、星标、复制 ID
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.mon-viz-btn')) {
    btn.addEventListener('click', () => {
      const v = btn.dataset.viz as ContextVizStyle | undefined;
      if (v) {
        monitorVizStyle = v;
        render();
      }
    });
  }

  document.getElementById('mon-rename-toggle')?.addEventListener('click', () => {
    monitorRenaming = !monitorRenaming;
    render();
    (document.getElementById('mon-rename-input') as HTMLInputElement | null)?.focus();
  });
  document.getElementById('mon-rename-cancel')?.addEventListener('click', () => {
    monitorRenaming = false;
    render();
  });
  const submitMonitorRename = async () => {
    const inp = document.getElementById('mon-rename-input') as HTMLInputElement | null;
    const btn = document.getElementById('mon-rename-confirm') as HTMLButtonElement | null;
    const cid = btn?.dataset.cid || '';
    const title = inp?.value.trim() || '';
    if (!cid || !title) return;
    const res = await callAppTool<{ ok: boolean; error?: string }>('app_manage_session', { conversationId: cid, title });
    monitorRenaming = false;
    monitorActionTip = res?.ok ? `已重命名为：${title}` : `重命名失败：${res?.error || '未知错误'}`;
    await refreshOverview(false, cid);
  };
  document.getElementById('mon-rename-confirm')?.addEventListener('click', () => void submitMonitorRename());
  document.getElementById('mon-rename-input')?.addEventListener('keydown', (ev) => {
    if ((ev as KeyboardEvent).key === 'Enter') void submitMonitorRename();
    if ((ev as KeyboardEvent).key === 'Escape') {
      monitorRenaming = false;
      render();
    }
  });

  document.getElementById('mon-compact-btn')?.addEventListener('click', async (ev) => {
    const cid = (ev.currentTarget as HTMLButtonElement).dataset.cid || '';
    const res = await callAppTool<{ ok: boolean; dispatched?: boolean; message?: string }>('app_trigger_compact', {
      conversationId: cid || undefined
    });
    if (res?.ok && res.dispatched) {
      monitorActionTip = res.message || '已向主窗口发送安全 /compact 压缩指令';
    } else {
      const copied = await copyTextFallback('/compact');
      monitorActionTip = copied
        ? '桌面增强未连接，已复制 /compact 到剪贴板，请直接粘贴发送'
        : '请在对话输入框中输入并发送 /compact 以安全压缩上下文';
    }
    render();
  });

  document.getElementById('mon-copy-id')?.addEventListener('click', async (ev) => {
    const cid = (ev.currentTarget as HTMLButtonElement).dataset.cid || '';
    const copied = await copyTextFallback(cid);
    monitorActionTip = copied ? `已复制会话 ID：${cid}` : `会话 ID：${cid}`;
    render();
  });

  document.getElementById('mon-pin-btn')?.addEventListener('click', async (ev) => {
    const cid = (ev.currentTarget as HTMLButtonElement).dataset.cid || '';
    const res = await callAppTool<{ ok: boolean }>('app_manage_session', { conversationId: cid, pinned: true });
    monitorActionTip = res?.ok ? '已置顶当前会话' : '置顶失败';
    render();
  });

  document.getElementById('mon-star-btn')?.addEventListener('click', async (ev) => {
    const cid = (ev.currentTarget as HTMLButtonElement).dataset.cid || '';
    const res = await callAppTool<{ ok: boolean }>('app_manage_session', { conversationId: cid, starred: true });
    monitorActionTip = res?.ok ? '已为当前会话添加星标' : '添加星标失败';
    render();
  });

  // 全局总览：时间范围、趋势指标、热力图视图与维度、重扫、访问记录筛选
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.usage-range-btn')) {
    btn.addEventListener('click', () => {
      const r = btn.dataset.range as UsageTimeRange | undefined;
      if (r && r !== usageRange) {
        void ensureAnalyticsLoaded(true, r);
      }
    });
  }

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.trend-metric-btn')) {
    btn.addEventListener('click', () => {
      const m = btn.dataset.trend as TrendMetricMode | undefined;
      if (m) {
        trendMetric = m;
        render();
      }
    });
  }

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.heat-mode-btn')) {
    btn.addEventListener('click', () => {
      const hm = btn.dataset.hmode as HeatmapViewPref | undefined;
      if (hm) {
        heatmapViewPref = hm;
        render();
      }
    });
  }

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.heat-metric-btn')) {
    btn.addEventListener('click', () => {
      const m = btn.dataset.metric as HeatMetricMode | undefined;
      if (m) {
        heatMetric = m;
        render();
      }
    });
  }

  document.getElementById('reload-analytics-btn')?.addEventListener('click', () => {
    void ensureAnalyticsLoaded(true);
  });

  const logFilterInput = document.getElementById('overview-log-filter') as HTMLInputElement | null;
  logFilterInput?.addEventListener('input', () => {
    logFilterQuery = logFilterInput.value;
    render();
    const again = document.getElementById('overview-log-filter') as HTMLInputElement | null;
    if (again) {
      again.focus();
      again.setSelectionRange(logFilterQuery.length, logFilterQuery.length);
    }
  });

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.log-mode-btn')) {
    btn.addEventListener('click', () => {
      const m = btn.dataset.logMode as LogFilterMode | undefined;
      if (m) {
        logFilterMode = m;
        render();
      }
    });
  }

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

  // 检视指定会话
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.inspect-sess-btn')) {
    btn.addEventListener('click', async () => {
      const cid = btn.dataset.cid || '';
      if (!cid) return;
      activeTab = 'search';
      await refreshOverview(false, cid);
    });
  }

  // 会话搜索与管理（内联改名）
  const searchInput = document.getElementById('session-search-input') as HTMLInputElement | null;
  document.getElementById('session-search-btn')?.addEventListener('click', () => {
    void runSessionSearch(searchInput?.value ?? '');
  });
  searchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') void runSessionSearch(searchInput.value);
  });

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.sess-pin-btn')) {
    btn.addEventListener('click', async () => {
      const cid = btn.dataset.cid || '';
      await callAppTool('app_manage_session', { conversationId: cid, pinned: btn.dataset.next === 'true' });
      await runSessionSearch(searchQuery);
    });
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.sess-star-btn')) {
    btn.addEventListener('click', async () => {
      const cid = btn.dataset.cid || '';
      await callAppTool('app_manage_session', { conversationId: cid, starred: btn.dataset.next === 'true' });
      await runSessionSearch(searchQuery);
    });
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.sess-arch-btn')) {
    btn.addEventListener('click', async () => {
      const cid = btn.dataset.cid || '';
      await callAppTool('app_manage_session', { conversationId: cid, archived: true });
      await runSessionSearch(searchQuery);
    });
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.sess-rename-open')) {
    btn.addEventListener('click', () => {
      sessionCenterRenamingId = btn.dataset.cid || null;
      render();
      (document.querySelector('.sess-rename-input') as HTMLInputElement | null)?.focus();
    });
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.sess-rename-cancel')) {
    btn.addEventListener('click', () => {
      sessionCenterRenamingId = null;
      render();
    });
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.sess-rename-confirm')) {
    btn.addEventListener('click', async () => {
      const cid = btn.dataset.cid || '';
      const inp = btn.parentElement?.querySelector<HTMLInputElement>('.sess-rename-input');
      const nextTitle = inp?.value.trim() || '';
      if (cid && nextTitle) {
        await callAppTool('app_manage_session', { conversationId: cid, title: nextTitle });
        sessionCenterRenamingId = null;
        await runSessionSearch(searchQuery);
      }
    });
  }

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

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.settings-nav-pill')) {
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
      const mascotSpecies = btn.dataset.species as MascotSpecies | undefined;
      if (mascotSpecies) void updateSettingPatch({ layer2Cdp: { mascotSpecies, mascot: true } });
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

  // agy-fast 选项与操作
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.fast-opt-btn')) {
    btn.addEventListener('click', () => {
      const field = btn.dataset.fastOpt;
      const val = btn.dataset.val;
      if (field && val) void updateSettingPatch({ fastSuite: { [field]: val } });
    });
  }

  const fastOutEl = document.getElementById('fast-action-out');
  document.getElementById('fast-check-update-btn')?.addEventListener('click', async () => {
    if (fastOutEl) fastOutEl.textContent = '正在检测上游最新版本...';
    const res = await callAppTool<{ ok: boolean; currentVersion?: string; latestVersion?: string; latestCommit?: string; hasUpdate?: boolean; error?: string }>(
      'app_agy_fast_control',
      { action: 'check_update' }
    );
    if (fastOutEl) {
      fastOutEl.textContent = res?.ok
        ? `当前版本：${res.currentVersion} | 上游最新：${res.latestVersion} (${(res.latestCommit || '').slice(0, 7)}) | ${res.hasUpdate ? '发现新版本，可点击「一键同步上游」更新' : '已是最新版本'}`
        : `检查失败：${res?.error || '网络不可用'}`;
    }
  });

  document.getElementById('fast-sync-upstream-btn')?.addEventListener('click', async () => {
    if (fastOutEl) fastOutEl.textContent = '正在拉取上游并验证工具连通性...';
    const res = await callAppTool<{ ok: boolean; previousVersion?: string; newVersion?: string; commit?: string; toolsVerified?: string[]; error?: string }>(
      'app_agy_fast_control',
      { action: 'sync_upstream' }
    );
    if (res?.ok) {
      if (fastOutEl) fastOutEl.textContent = `同步成功：${res.previousVersion} → ${res.newVersion} (${(res.commit || '').slice(0, 7)})`;
      await refreshOverview(false);
    } else if (fastOutEl) {
      fastOutEl.textContent = `同步失败：${res?.error || '未知错误'}`;
    }
  });

  document.getElementById('fast-benchmark-btn')?.addEventListener('click', async () => {
    if (fastOutEl) fastOutEl.textContent = '正在离线分析最近 10 个会话的提速基准...';
    const res = await callAppTool<{ ok: boolean; output?: string; error?: string }>('app_agy_fast_control', {
      action: 'benchmark',
      recent: 10
    });
    if (fastOutEl) fastOutEl.textContent = res?.ok ? res.output || '(无数据)' : `基准失败：${res?.error || '未知错误'}`;
  });

  // 自动命名：锁/解锁、预览、应用与设置表单
  const lockBtn = document.getElementById('title-lock-btn') as HTMLButtonElement | null;
  lockBtn?.addEventListener('click', async () => {
    const cid = lockBtn.dataset.cid || '';
    const action = lockBtn.dataset.next === 'unlock' ? 'unlock' : 'lock';
    await callAppTool('app_title_control', { action, conversationId: cid });
    monitorActionTip = action === 'lock' ? '已锁定标题，后续不会自动覆盖' : '已解锁自动命名';
    await refreshOverview(false, cid);
  });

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

  const runDirectTitle = async (action: 'preview' | 'apply', cid: string, isMonitor: boolean) => {
    if (isMonitor) {
      monitorActionTip = action === 'apply' ? '正在生成并写回新标题...' : '正在预览候选标题...';
      render();
    } else {
      const out = document.getElementById('title-preview-out');
      if (out) out.textContent = action === 'apply' ? '正在生成并写回新标题...' : '正在预览候选标题...';
    }
    const res = await callAppTool<TitleCtrlRes>('app_title_control', { action, conversationId: cid });
    const text = formatTitleRes(res, action);
    if (isMonitor) {
      monitorActionTip = text;
      if (action === 'apply' && res?.ok) await refreshOverview(false, cid);
      else render();
    } else {
      const out = document.getElementById('title-preview-out');
      if (out) out.textContent = text;
      if (action === 'apply' && res?.ok) await refreshOverview(false, cid);
    }
  };

  document.getElementById('mon-ai-title-preview')?.addEventListener('click', (e) => {
    const cid = (e.currentTarget as HTMLButtonElement).dataset.cid || '';
    if (cid) void runDirectTitle('preview', cid, true);
  });
  document.getElementById('mon-ai-title-apply')?.addEventListener('click', (e) => {
    const cid = (e.currentTarget as HTMLButtonElement).dataset.cid || '';
    if (cid) void runDirectTitle('apply', cid, true);
  });
  document.getElementById('title-preview-btn')?.addEventListener('click', (e) => {
    const cid = (e.currentTarget as HTMLButtonElement).dataset.cid || '';
    if (cid) void runDirectTitle('preview', cid, false);
  });
  document.getElementById('title-apply-btn')?.addEventListener('click', (e) => {
    const cid = (e.currentTarget as HTMLButtonElement).dataset.cid || '';
    if (cid) void runDirectTitle('apply', cid, false);
  });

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
  viewMode = payload.mode === 'monitor' ? 'monitor' : 'dashboard';
  if (viewMode === 'dashboard') {
    const req = payload.activeTab;
    if (req === 'quota' || req === 'search' || req === 'hooks' || req === 'settings' || req === 'overview') {
      activeTab = req;
    } else {
      activeTab = 'overview';
    }
  }
  applyAppearanceAttributes(payload.settings);
  scheduleAutoRefresh();
  startCountdownTicker();
  render();
  if (viewMode === 'dashboard' && activeTab === 'overview') void ensureAnalyticsLoaded(false);
  if (viewMode === 'dashboard' && activeTab === 'search') void runSessionSearch(searchQuery);
};

app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

async function bootstrap(): Promise<void> {
  try {
    await app.connect();
    const ctx = app.getHostContext();
    if (ctx?.theme) applyDocumentTheme(ctx.theme);
    if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
    window.setTimeout(() => {
      if (!overview) void refreshOverview(false);
    }, 600);
  } catch {
    root.innerHTML = '<div class="card"><div class="empty-hint">界面连接未就绪，请在 Antigravity 侧栏或主导航中重新打开。</div></div>';
  }
}

void bootstrap();
