import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables
} from '@modelcontextprotocol/ext-apps/app-with-deps';
import type {
  AutoTitleEffort,
  LocalizationOverviewInfo,
  OverviewPayload,
  PluginSettings,
  PrismThemeMode,
  QuotaBucketItem,
  QuotaSnapshot,
  SearchHit,
  SessionListItem,
  UsageAnalyticsSummary
} from '../shared/types.js';
import {
  AUTO_TITLE_EFFORT_SPECS,
  AUTO_TITLE_MODEL_PRESETS,
  DEFAULT_AUTO_TITLE_PROMPT,
  resolveCliModelAndEffort
} from '../shared/auto-title-presets.js';
import {
  BUILTIN_LOCALE_PACKS,
  RESERVED_FUTURE_LOCALES,
  registerLocalePack,
  tPlugin
} from '../i18n/registry.js';
import type { LocalePack } from '../i18n/types.js';
import { ContextVialCanvas } from './flask-vial.js';
import { ModelLabWidget } from './model-lab.js';

type TabId = 'monitor' | 'quota' | 'analytics' | 'search' | 'hooks' | 'settings';

const app = new App({ name: 'Agy Prism Suite', version: '0.1.0' }, {});

let overview: OverviewPayload | null = null;
let analyticsData: UsageAnalyticsSummary | null = null;
let searchSessionsList: SessionListItem[] = [];
let searchHits: SearchHit[] = [];
let searchQuery = '';
let modelFilterText = '';
let titlePromptDraft: string | null = null;
let activeTab: TabId = 'monitor';
let loadingOverview = false;
let loadingAnalytics = false;
let loadingSearch = false;
let refreshTimer: number | null = null;
let countdownTimer: number | null = null;
let resetProbeTimer: number | null = null;
let inFlightCalls = 0;

let activeVial: ContextVialCanvas | null = null;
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

function stateLabel(state: string): string {
  const map: Record<string, string> = {
    available: '充裕',
    low: '低余量',
    exhausted: '已耗尽',
    no_permission: '鉴权受限',
    stale: '数据陈旧',
    error: '连接异常',
    unknown: '未知'
  };
  return map[state] || state;
}

function ringColor(state: string): string {
  if (state === 'exhausted' || state === 'error' || state === 'no_permission') return '#fb7185';
  if (state === 'low') return '#f4c86a';
  return '#3cc69e';
}

function applyPrismTheme(mode: PrismThemeMode): void {
  document.documentElement.setAttribute('data-prism-theme', mode);
}

async function callAppTool<T>(name: string, args: Record<string, unknown> = {}): Promise<T | null> {
  if (inFlightCalls >= 4) return null;
  inFlightCalls++;
  try {
    const res = await app.callServerTool({ name, arguments: args });
    return (res?.structuredContent as T) ?? null;
  } catch {
    return null;
  } finally {
    inFlightCalls--;
  }
}

function scheduleAutoRefresh(): void {
  if (refreshTimer !== null) window.clearInterval(refreshTimer);
  if (resetProbeTimer !== null) window.clearTimeout(resetProbeTimer);

  const settings = overview?.settings;
  const fgSec = settings?.quota.foregroundIntervalSec ?? 60;
  const bgSec = settings?.quota.backgroundIntervalSec ?? 180;

  refreshTimer = window.setInterval(() => {
    const intervalMs = document.hidden ? bgSec * 1000 : fgSec * 1000;
    const lastFetch = overview?.quota.fetchedAtMs ?? 0;
    if (Date.now() - lastFetch >= intervalMs - 1000) {
      void refreshOverview(false);
    }
  }, 15_000);

  // 到最近重置时间点 +2 秒自动精确核验
  const nextReset = overview?.quota.nextResetAtMs;
  if (nextReset && nextReset > Date.now()) {
    const delay = nextReset - Date.now() + 2000;
    if (delay < 86_400_000) {
      resetProbeTimer = window.setTimeout(() => {
        void refreshOverview(true);
      }, delay);
    }
  }
}

function startCountdownTicker(): void {
  if (countdownTimer !== null) return;
  countdownTimer = window.setInterval(() => {
    for (const el of document.querySelectorAll<HTMLElement>('[data-reset-ms]')) {
      const ms = Number(el.dataset.resetMs);
      if (Number.isFinite(ms) && ms > 0) {
        el.textContent = `重置：${fmtCountdown(ms)}`;
      }
    }
  }, 1000);
}

async function refreshOverview(forceRefresh: boolean, conversationId?: string): Promise<void> {
  if (loadingOverview) return;
  loadingOverview = true;
  try {
    const mode = activeTab === 'monitor' ? 'monitor' : 'dashboard';
    const data = await callAppTool<OverviewPayload>('app_get_overview', {
      mode,
      forceRefresh,
      ...(conversationId ? { conversationId } : {})
    });
    if (data) {
      overview = data;
      applyPrismTheme(data.settings.appearance.theme);
      scheduleAutoRefresh();
      render();
    }
  } finally {
    loadingOverview = false;
  }
}

async function ensureAnalyticsLoaded(force = false): Promise<void> {
  if (loadingAnalytics || (analyticsData && !force)) return;
  loadingAnalytics = true;
  render();
  try {
    const data = await callAppTool<UsageAnalyticsSummary>('app_get_analytics', { maxSessions: 160 });
    if (data) analyticsData = data;
  } finally {
    loadingAnalytics = false;
    render();
  }
}

async function runSessionSearch(query: string): Promise<void> {
  if (loadingSearch) return;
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
      activeCustomLocalePack: res.activeCustomLocalePack !== undefined
        ? res.activeCustomLocalePack
        : overview.activeCustomLocalePack
    };
    applyPrismTheme(res.settings.appearance.theme);
    activeModelLab?.setAnimated(res.settings.appearance.vialAnimation);
    render();
  }
}

function renderQuotaBucket(b: QuotaBucketItem): string {
  const r = 18;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - b.remainingFraction);
  const color = ringColor(b.state);
  const winLabel = b.window === '5h' ? '5 小时窗口' : b.window === 'weekly' ? '7 天周窗口' : b.window;
  const paceText = b.pacePercentPerHour !== null ? `消耗 ~${b.pacePercentPerHour}%/h` : '采样累积中';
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
        <div class="bucket-win">${esc(winLabel)}</div>
        <div class="bucket-reset mono" data-reset-ms="${b.resetAtMs ?? 0}">重置：${fmtCountdown(b.resetAtMs)}</div>
        <div class="bucket-pace">${esc(paceText)}</div>
      </div>
    </div>
  `;
}

function renderQuotaPools(quota: QuotaSnapshot): string {
  if (quota.groups.length === 0) {
    return `<div class="empty-hint">${esc(quota.errorMessage || '暂无共享额度池数据，请点击刷新重试')}</div>`;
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

function renderMonitorView(data: OverviewPayload): string {
  const s = data.activeSession;
  return `
    <div class="card">
      <div class="card-head">
        <div class="card-title">当前会话上下文水位</div>
        <span class="card-meta mono">${s ? esc(s.modelName) : '未检测到会话'}</span>
      </div>
      ${
        s
          ? `
        <div class="vial-hero">
          <canvas id="prism-vial" class="vial-canvas" title="点击激起浅水涟漪"></canvas>
          <div class="vial-stats">
            <div style="font-weight:600;margin-bottom:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(s.title)}</div>
            <div class="card-meta mono" style="margin-bottom:8px;">
              ${fmtNum(s.contextUsedTokens)} / ${s.contextMaxTokens > 0 ? fmtNum(s.contextMaxTokens) : '—'} tokens · 压缩 ${s.compactionCount} 次 · 子代理 ${s.subagentCount}
            </div>
            <div class="grid-4">
              <div class="kpi-tile">
                <div class="kpi-label">流式速度</div>
                <div class="kpi-value mono">${s.streamingTps !== null ? `${s.streamingTps} t/s` : '—'}</div>
              </div>
              <div class="kpi-tile">
                <div class="kpi-label">平均 TTFT</div>
                <div class="kpi-value mono">${s.avgTtftMs !== null ? `${s.avgTtftMs}ms` : '—'}</div>
              </div>
              <div class="kpi-tile">
                <div class="kpi-label">缓存命中</div>
                <div class="kpi-value mono">${s.cacheHitRate}%</div>
              </div>
              <div class="kpi-tile">
                <div class="kpi-label">参考成本</div>
                <div class="kpi-value mono">$${s.estimatedCostUsd.toFixed(3)}</div>
              </div>
            </div>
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
      `
          : '<div class="empty-hint">尚未读取到本机活跃会话数据库</div>'
      }
    </div>

    <div class="card">
      <div class="card-head">
        <div class="card-title">5h / 7d 模型共享额度池</div>
        <span class="badge ${data.quota.state}">${stateLabel(data.quota.state)}</span>
      </div>
      ${renderQuotaPools(data.quota)}
    </div>
  `;
}

function renderQuotaTab(data: OverviewPayload): string {
  const filter = modelFilterText.trim().toLowerCase();
  const filteredModels = data.quota.models.filter((m) =>
    !filter || `${m.label} ${m.modelId} ${m.tagTitle}`.toLowerCase().includes(filter)
  );

  return `
    <div id="model-lab-mount"></div>

    <div class="card">
      <div class="card-head">
        <div class="card-title">共享额度池 · 5 小时与 7 天双窗口</div>
        <span class="card-meta mono">
          ${data.quota.account.emailMasked ? `${esc(data.quota.account.emailMasked)} · ` : ''}${esc(data.quota.lsVersion)} · 源: ${esc(data.quota.source)}
        </span>
      </div>
      ${renderQuotaPools(data.quota)}
    </div>

    <div class="card">
      <div class="card-head">
        <div class="card-title">全部模型余量明细（${filteredModels.length} / ${data.quota.models.length}）</div>
        <input id="model-filter-input" class="input" style="max-width:220px;padding:4px 9px;" placeholder="筛选模型名..." value="${esc(modelFilterText)}" />
      </div>
      <div style="overflow-x:auto;">
        <table class="data-table">
          <thead>
            <tr><th>模型</th><th>状态</th><th>剩余额度</th><th>重置倒计时</th></tr>
          </thead>
          <tbody>
            ${filteredModels
              .map(
                (m) => `
              <tr>
                <td><strong>${esc(m.label)}</strong>${m.tagTitle ? ` <span class="card-meta">· ${esc(m.tagTitle)}</span>` : ''}</td>
                <td><span class="badge ${m.state}">${stateLabel(m.state)}</span></td>
                <td class="mono">${m.remainingPercent !== null ? `${m.remainingPercent}%` : '—'}</td>
                <td class="mono" data-reset-ms="${m.resetAtMs ?? 0}">重置：${fmtCountdown(m.resetAtMs)}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderAnalyticsTab(data: OverviewPayload): string {
  if (loadingAnalytics && !analyticsData) {
    return '<div class="card"><div class="empty-hint">正在只读扫描本机桌面端与 CLI SQLite 会话历史...</div></div>';
  }
  const a = analyticsData;
  if (!a) {
    return '<div class="card"><div class="empty-hint">点击上方刷新加载用量统计</div></div>';
  }

  return `
    ${renderMonitorView(data)}

    <div class="card">
      <div class="card-head">
        <div class="card-title">跨桌面端 & CLI 用量总览（近 ${a.scannedSessions} 个会话）</div>
        <button id="reload-analytics-btn" class="btn">重新扫描</button>
      </div>
      <div class="grid-4" style="margin-bottom:14px;">
        <div class="kpi-tile">
          <div class="kpi-label">总 Token（桌面 ${a.desktopSessions} / CLI ${a.cliSessions}）</div>
          <div class="kpi-value mono">${fmtNum(a.totalTokens)}</div>
        </div>
        <div class="kpi-tile">
          <div class="kpi-label">请求总次数</div>
          <div class="kpi-value mono">${fmtNum(a.totalRequests)}</div>
        </div>
        <div class="kpi-tile">
          <div class="kpi-label">整体缓存命中</div>
          <div class="kpi-value mono">${a.overallCacheHitRate}%</div>
        </div>
        <div class="kpi-tile">
          <div class="kpi-label">离线参考 API 费用</div>
          <div class="kpi-value mono">$${a.estimatedTotalCostUsd.toFixed(2)}</div>
        </div>
      </div>

      <div class="card-head" style="margin-top:8px;">
        <div class="card-title">53 周活跃热力图</div>
        <span class="card-meta">按日聚合桌面与 CLI Token</span>
      </div>
      <div class="heatmap-wrap">
        <div class="heatmap-grid">
          ${a.heatmap
            .map(
              (d) =>
                `<div class="heat-cell l${d.level}" title="${d.date} · ${fmtNum(d.tokens)} tokens · ${d.requests} 次请求"></div>`
            )
            .join('')}
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-head"><div class="card-title">按模型 Token 与参考成本</div></div>
        <table class="data-table">
          <thead><tr><th>模型</th><th>请求</th><th>缓存率</th><th>总 Token</th><th>参考费</th></tr></thead>
          <tbody>
            ${a.models
              .slice(0, 12)
              .map(
                (m) => `
              <tr>
                <td>${esc(m.modelName)}</td>
                <td class="mono">${m.requests}</td>
                <td class="mono">${m.cacheHitRate}%</td>
                <td class="mono">${fmtNum(m.inputTokens + m.cacheReadTokens + m.outputTokens)}</td>
                <td class="mono">$${m.estimatedCostUsd.toFixed(3)}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>

      <div class="card">
        <div class="card-head"><div class="card-title">最近会话（点击切换水瓶检视）</div></div>
        <div>
          ${a.recentSessions
            .slice(0, 10)
            .map(
              (rs) => `
            <div class="session-item">
              <div style="min-width:0;flex:1;">
                <div class="session-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(rs.title)}</div>
                <div class="card-meta mono">${rs.source.toUpperCase()} · ${esc(rs.modelName)} · 水位 ${rs.contextUsagePercent}% · ${fmtTime(rs.lastModifiedMs)}</div>
              </div>
              <button class="btn inspect-sess-btn" data-cid="${esc(rs.conversationId)}">检视</button>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    </div>
  `;
}

function renderSearchTab(): string {
  const showHits = searchQuery.trim().length > 0;
  return `
    <div class="card">
      <div class="card-head">
        <div class="card-title">跨会话全文搜索与官方管理</div>
        <span class="card-meta">只读扫描 transcript.jsonl · 写入走官方 ConversationService</span>
      </div>
      <div class="search-row">
        <input id="session-search-input" class="input" placeholder="输入关键词搜索全部历史对话标题、提问与代码片段..." value="${esc(searchQuery)}" />
        <button id="session-search-btn" class="btn is-primary">${loadingSearch ? '检索中...' : '搜索'}</button>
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
                  <div class="card-meta mono" style="margin-top:4px;">${h.role === 'title' ? '标题命中' : `第 ${h.turnIndex} 轮 (${h.role})`} · ${fmtTime(h.lastModifiedMs)}</div>
                </div>
                <div style="display:flex;gap:5px;flex-shrink:0;">
                  <button class="btn sess-pin-btn" data-cid="${esc(h.conversationId)}" data-next="${!h.pinned}">${h.pinned ? '取消置顶' : '置顶'}</button>
                  <button class="btn sess-rename-btn" data-cid="${esc(h.conversationId)}" data-title="${esc(h.title)}">改名</button>
                </div>
              </div>
            `
                )
                .join('')
            : '<div class="empty-hint">未检索到匹配片段</div>'
          : searchSessionsList.length > 0
            ? searchSessionsList
                .slice(0, 20)
                .map(
                  (s) => `
              <div class="session-item">
                <div style="min-width:0;flex:1;">
                  <div class="session-title">${s.pinned ? '📌 ' : ''}${s.starred ? '★ ' : ''}${esc(s.title)}</div>
                  <div class="card-meta mono" style="margin-top:3px;">${fmtTime(s.lastModifiedMs)} · ${esc(s.conversationId.slice(0, 8))}</div>
                </div>
                <div style="display:flex;gap:5px;flex-shrink:0;">
                  <button class="btn sess-pin-btn" data-cid="${esc(s.conversationId)}" data-next="${!s.pinned}">${s.pinned ? '取消置顶' : '置顶'}</button>
                  <button class="btn sess-star-btn" data-cid="${esc(s.conversationId)}" data-next="${!s.starred}">${s.starred ? '取消星标' : '星标'}</button>
                  <button class="btn sess-rename-btn" data-cid="${esc(s.conversationId)}" data-title="${esc(s.title)}">改名</button>
                  <button class="btn sess-arch-btn" data-cid="${esc(s.conversationId)}">归档</button>
                </div>
              </div>
            `
                )
                .join('')
            : '<div class="empty-hint">点击搜索或等待加载官方会话列表</div>'
      }
    </div>
  `;
}

function renderHooksTab(data: OverviewPayload): string {
  const audits = data.hookAudits ?? [];
  const l2 = data.layer2Status;
  const activeSess = data.activeSession;
  const locked = Boolean(data.activeSessionTitleLocked);

  return `
    <div class="card">
      <div class="card-head">
        <div class="card-title">Google 合规红线实时自检</div>
        <span class="badge available">Layer 1 全部合规</span>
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

    <div class="grid-2">
      <div class="card">
        <div class="card-head">
          <div class="card-title">当前会话自动命名控制</div>
          <span class="badge ${!data.settings.autoTitle.enabled ? 'unknown' : locked ? 'low' : 'available'}">${!data.settings.autoTitle.enabled ? '全局已暂停' : locked ? '已锁定保护' : '自动命名激活'}</span>
        </div>
        ${(() => {
          const at = data.settings.autoTitle;
          const resolved = resolveCliModelAndEffort(at.model, at.effort);
          const u = data.autoTitleUsage;
          const ruleTag = at.customPrompt.trim() ? '自定义规则' : '默认规则';
          const metaLine = `<div class="card-meta mono" style="margin-bottom:8px;">模型：${esc(resolved.cliModel)} · 思考：${esc(resolved.effectiveEffort)} · 规则：${ruleTag}${u ? ` · 累计 ${u.totalCalls} 次（改名 ${u.renamedCount} / 保持 ${u.keptCount}）` : ''}</div>`;
          if (!activeSess) return `${metaLine}<div class="empty-hint">未检测到当前活跃会话</div>`;
          return `
            <div style="font-weight:600;margin-bottom:4px;">${esc(activeSess.title)}</div>
            <div class="card-meta mono" style="margin-bottom:4px;">ID: ${esc(activeSess.conversationId)}</div>
            ${metaLine}
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button id="title-lock-btn" class="btn" data-cid="${esc(activeSess.conversationId)}" data-next="${locked ? 'unlock' : 'lock'}">${locked ? '解锁自动命名' : '锁定当前标题'}</button>
              <button id="title-preview-btn" class="btn is-primary" data-cid="${esc(activeSess.conversationId)}">预览候选标题</button>
              <button id="title-apply-btn" class="btn" data-cid="${esc(activeSess.conversationId)}">立即应用重命名</button>
            </div>
            <div id="title-preview-out" class="card-meta" style="margin-top:8px;"></div>
          `;
        })()}
      </div>

      <div class="card">
        <div class="card-head">
          <div class="card-title">Layer 2 可选 CDP 状态</div>
          <span class="badge ${l2?.state === 'connected' ? 'available' : l2?.enabled ? 'low' : 'unknown'}">${esc(l2?.state || 'disabled')}</span>
        </div>
        <div class="card-meta" style="margin-bottom:8px;">${esc(l2?.message || '默认关闭')}</div>
        <div class="kpi-tile">
          <div class="kpi-label">macOS 带调试端口启动命令（绝不静默强杀宿主）</div>
          <div class="mono" style="font-size:11px;margin-top:4px;word-break:break-all;">${esc(l2?.launchCommand || '')}</div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div class="card-title">三合一官方 Hooks 执行审计（最近 ${audits.length} 条）</div>
        <span class="card-meta mono">v${esc(data.pluginVersion)} · 数据目录：${esc(data.dataDir)}</span>
      </div>
      ${
        audits.length > 0
          ? `<table class="data-table">
              <thead><tr><th>时间</th><th>Hook</th><th>状态</th><th>摘要</th></tr></thead>
              <tbody>
                ${audits
                  .slice(0, 18)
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
            </table>`
          : '<div class="empty-hint">暂无 Hook 触发记录（新会话启动、触发压缩或对话结束时自动记录）</div>'
      }
    </div>
  `;
}

function renderToggle(id: string, label: string, desc: string, checked: boolean): string {
  return `
    <div class="toggle-row">
      <div>
        <div style="font-weight:600;font-size:12.5px;">${esc(label)}</div>
        <div class="card-meta">${esc(desc)}</div>
      </div>
      <label class="switch">
        <input type="checkbox" data-toggle-key="${esc(id)}" ${checked ? 'checked' : ''} />
        <span class="slider"></span>
      </label>
    </div>
  `;
}

function renderSettingsTab(data: OverviewPayload): string {
  const s = data.settings;
  const at = s.autoTitle;
  const resolvedTitleModel = resolveCliModelAndEffort(at.model, at.effort);
  const presetHit = AUTO_TITLE_MODEL_PRESETS.some((p) => p.id === at.model);
  const supportedEfforts = resolvedTitleModel.preset?.supportedEfforts ?? ['low', 'medium', 'high', 'xhigh'];
  const currentPromptDraft = titlePromptDraft !== null ? titlePromptDraft : at.customPrompt;
  const usingCustomRule = currentPromptDraft.trim().length > 0;
  const titleUsage = data.autoTitleUsage;
  const fs = s.fastSuite;
  const up = data.agyFastUpstream;
  const upBadgeCls = up?.installed ? 'available' : 'low';
  const upBadgeTxt = up?.installed ? `${up.version}${up.commit ? ` (${up.commit.slice(0, 7)})` : ''}` : '未同步';
  const syncedTimeTxt = up?.syncedAtMs ? fmtTime(up.syncedAtMs) : '尚未同步';
  const loc = s.localization;
  const locInfo: LocalizationOverviewInfo = data.localizationInfo ?? {
    localesDir: `${data.dataDir}/locales`,
    available: BUILTIN_LOCALE_PACKS.map((p) => ({
      code: p.code,
      name: p.name,
      nativeName: p.nativeName,
      source: 'builtin' as const,
      exactCount: Object.keys(p.exact).length,
      patternCount: p.patterns.length
    })),
    reservedFuture: [...RESERVED_FUTURE_LOCALES]
  };
  const activeLocaleItem = locInfo.available.find((item) => item.code.toLowerCase() === loc.locale.toLowerCase());
  const activeLocaleDisplay = activeLocaleItem ? `${activeLocaleItem.nativeName} (${activeLocaleItem.code})` : loc.locale;

  return `
    <div class="card">
      <div class="card-head">
        <div class="card-title">${esc(uiText('settings.i18n.title'))}</div>
        <div style="display:flex;gap:6px;align-items:center;">
          <span class="badge ${loc.enabled ? 'available' : 'unknown'}">${loc.enabled ? esc(activeLocaleDisplay) : '已关闭'}</span>
        </div>
      </div>
      ${
        !s.layer2Cdp.enabled
          ? `<div class="card-meta" style="margin-bottom:8px;color:#d97706;">提示：插件看板语言已即时生效；如需实时汉化 Antigravity 宿主界面，请同时开启下方「Layer 2 独立 Sidecar」（关闭汉化或切回 English 将 100% 还原原版英文）。</div>`
          : `<div class="card-meta" style="margin-bottom:8px;">Layer 2 已连接：切换简体中文 / 繁體中文 / English 或关闭开关后，宿主界面数秒内自动实时切换或 100% 还原（零修改客户端程序文件）。</div>`
      }
      ${renderToggle('localization.enabled', uiText('settings.i18n.enabled'), uiText('settings.i18n.enabled.desc'), loc.enabled)}
      ${renderToggle('localization.translateHostUi', uiText('settings.i18n.hostUi'), uiText('settings.i18n.hostUi.desc'), loc.translateHostUi)}
      ${renderToggle('localization.translatePluginUi', uiText('settings.i18n.pluginUi'), uiText('settings.i18n.pluginUi.desc'), loc.translatePluginUi)}

      <div class="toggle-row">
        <div>
          <div style="font-weight:600;font-size:12.5px;">${esc(uiText('settings.i18n.lang'))}</div>
          <div class="card-meta">${esc(uiText('settings.i18n.lang.desc'))}</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
          ${locInfo.available
            .map((item) => {
              const isSelected = loc.locale.toLowerCase() === item.code.toLowerCase();
              const metaTip = `${item.name} (${item.code}) · ${item.exactCount} 条精确词条 / ${item.patternCount} 条动态模板`;
              const customTag = item.source === 'custom' ? ' · 外挂' : '';
              return `<button class="btn i18n-locale-btn ${isSelected ? 'is-primary' : ''}" data-locale="${esc(item.code)}" title="${esc(metaTip)}">${esc(item.nativeName)} <span class="mono" style="opacity:.75;font-size:10.5px;">${esc(item.code)}${customTag}</span></button>`;
            })
            .join('')}
        </div>
      </div>

      <div style="padding-top:10px;">
        <div style="font-weight:600;font-size:12.5px;margin-bottom:4px;">${esc(uiText('settings.i18n.future'))}</div>
        <div class="card-meta" style="margin-bottom:8px;">
          外挂目录：<span class="mono">${esc(locInfo.localesDir)}</span> · 将 <span class="mono">&lt;lang&gt;.json</span>（如 <span class="mono">ja.json</span>）放入此目录即可零编译扩展新语言，无需修改插件源码。
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">
          ${locInfo.reservedFuture
            .map(
              (slot) =>
                `<span class="badge unknown" title="预留语言扩展槽：放入 ${esc(slot.code)}.json 即可启用">${esc(slot.nativeName)} (${esc(slot.code)}) · 预留</span>`
            )
            .join('')}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button id="i18n-export-template-btn" class="btn">${esc(uiText('settings.i18n.exportBtn'))}</button>
          <button id="i18n-rescan-btn" class="btn">重新扫描外挂语言包</button>
        </div>
        <div id="i18n-action-out" class="card-meta mono" style="margin-top:6px;white-space:pre-wrap;"></div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div class="card-title">${esc(uiText('settings.appearance.title'))}</div>
        <span class="card-meta">保存至 PLUGIN_DATA/settings.json</span>
      </div>
      <div class="toggle-row">
        <div>
          <div style="font-weight:600;font-size:12.5px;">${esc(uiText('settings.appearance.theme'))}</div>
          <div class="card-meta">${esc(uiText('settings.appearance.theme.desc'))}</div>
        </div>
        <div style="display:flex;gap:6px;">
          <button class="btn theme-pick-btn ${s.appearance.theme === 'obsidian' ? 'is-primary' : ''}" data-theme="obsidian">${esc(uiText('settings.theme.obsidian'))}</button>
          <button class="btn theme-pick-btn ${s.appearance.theme === 'crystal' ? 'is-primary' : ''}" data-theme="crystal">${esc(uiText('settings.theme.crystal'))}</button>
          <button class="btn theme-pick-btn ${s.appearance.theme === 'host' ? 'is-primary' : ''}" data-theme="host">${esc(uiText('settings.theme.host'))}</button>
        </div>
      </div>
      ${renderToggle('appearance.vialAnimation', '物理水瓶与烧瓶动效', '开启浅水波浪、气泡与抛物线投料动画（页面失焦自动降 0fps）', s.appearance.vialAnimation)}
      ${renderToggle('appearance.compactDensity', '紧凑排版密度', '减少卡片外边距，适合窄侧栏展示', s.appearance.compactDensity)}
    </div>

    <div class="card">
      <div class="card-head"><div class="card-title">${esc(uiText('settings.layer1.title'))}</div></div>
      ${renderToggle('modules.quotaMonitor', '模型额度监控', '本机只读 LS RPC 5h/7d 双窗口余量与倒计时', s.modules.quotaMonitor)}
      ${renderToggle('modules.usageDashboard', '上下文与用量看板', '只读 node:sqlite 统计、53 周热力图与参考费用', s.modules.usageDashboard)}
      ${renderToggle('modules.autoTitle', '会话后台自动命名（净室原生）', 'Stop Hook 非阻塞后台命名，支持切换模型、思考等级与自定义规则', at.enabled)}
      ${renderToggle('modules.compactRehydrate', '压缩后上下文恢复（Phase 2）', 'PreInvocation 增量检测 CHECKPOINT 恢复脉络', s.modules.compactRehydrate)}
      ${renderToggle('modules.fastTools', 'agy-fast 提速引擎总开关', '统一托管上游 INK-Q/agy-fast（MCP 5 合 1 急加载 + 启动快照 + CLI）', fs.enabled)}
      ${renderToggle('modules.sessionSearch', '跨会话全文搜索与管理', '只读扫描 transcript.jsonl + 官方会话置顶归档', s.modules.sessionSearch)}
    </div>

    <div class="card">
      <div class="card-head">
        <div class="card-title">${esc(uiText('settings.autoTitle.title'))}</div>
        <div style="display:flex;gap:6px;align-items:center;">
          <span class="badge ${usingCustomRule ? 'low' : 'available'}">${usingCustomRule ? '自定义规则生效' : '默认规则生效'}</span>
          <span class="badge ${at.enabled ? 'available' : 'unknown'}">${at.enabled ? '已开启' : '已关闭'}</span>
        </div>
      </div>
      <div class="card-meta mono" style="margin-bottom:8px;">
        当前实际调用：<span style="font-weight:700;">${esc(resolvedTitleModel.cliModel)}</span>（思考：${esc(resolvedTitleModel.effectiveEffort)}）${titleUsage ? ` · 累计 ${titleUsage.totalCalls} 次（改名 ${titleUsage.renamedCount} / 保持 ${titleUsage.keptCount} / 异常 ${titleUsage.errorCount}）` : ''}
      </div>

      ${renderToggle('autoTitle.enabled', '启用对话结束后台自动命名', '关闭后 Stop Hook 立即短路不触发命名；仍可在下方手动预览与应用', at.enabled)}
      ${renderToggle('autoTitle.respectManualRename', '手动改名自动锁定保护', '检测到你在侧边栏手动改过标题时，自动锁定该会话避免再次覆盖', at.respectManualRename)}
      ${renderToggle('autoTitle.avoidSiblingDuplicate', '同项目会话标题自动避重', '参考同项目已有会话标题，发生碰撞时自动二次区分重命名', at.avoidSiblingDuplicate)}

      <div class="toggle-row">
        <div>
          <div style="font-weight:600;font-size:12.5px;">命名模型选择</div>
          <div class="card-meta">复用本机官方 agy CLI 登录，可随时切换任意可用模型或手填新模型 ID</div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end;">
          <select id="auto-title-model-select" class="select">
            ${AUTO_TITLE_MODEL_PRESETS.map(
              (p) =>
                `<option value="${esc(p.id)}" ${at.model === p.id ? 'selected' : ''}>${esc(p.label)} · ${esc(p.desc)}</option>`
            ).join('')}
            <option value="__custom__" ${!presetHit ? 'selected' : ''}>自定义模型 ID…</option>
          </select>
          <input
            id="auto-title-model-custom"
            class="input mono"
            style="width:170px;padding:5px 8px;font-size:11.5px;${presetHit ? 'display:none;' : ''}"
            placeholder="例如 gemini-4-neon"
            value="${esc(!presetHit ? at.model : '')}"
          />
          <button
            id="auto-title-model-save"
            class="btn"
            style="${presetHit ? 'display:none;' : ''}"
          >应用模型</button>
        </div>
      </div>

      <div class="toggle-row">
        <div>
          <div style="font-weight:600;font-size:12.5px;">思考等级（Reasoning Effort）</div>
          <div class="card-meta">虚线档位表示当前模型不支持，将自动就近对齐到可用档位</div>
        </div>
        <div style="display:flex;gap:6px;">
          ${AUTO_TITLE_EFFORT_SPECS.map((ef) => {
            const supported = supportedEfforts.includes(ef.id);
            const isActive = at.effort === ef.id;
            return `<button class="btn auto-title-effort-btn ${isActive ? 'is-primary' : ''} ${!supported ? 'is-dim' : ''}" data-effort="${ef.id}" title="${esc(ef.label)}">${ef.shortLabel}</button>`;
          }).join('')}
        </div>
      </div>

      <div style="padding-top:10px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
          <div>
            <div style="font-weight:600;font-size:12.5px;">自定义命名规则提示词（留空则使用默认规则）</div>
            <div class="card-meta">配置非空内容时优先按你的规则命名并自动放宽默认格式校验；清空即无缝切回默认规则（emoji 对象｜目标）</div>
          </div>
        </div>
        <textarea
          id="auto-title-prompt-input"
          class="textarea"
          placeholder="留空即使用内置默认规则（<类别emoji> <核心对象>｜<持续目标>）。&#10;例如你可以自定义：&#10;1. 统一输出格式为：[模块名] 一句话动作目标，不超过 20 字&#10;2. 全部使用简体中文，不使用任何 emoji"
        >${esc(currentPromptDraft)}</textarea>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
          <button id="auto-title-prompt-save" class="btn is-primary">保存规则</button>
          <button id="auto-title-prompt-load-default" class="btn">载入默认规则模板</button>
          <button id="auto-title-prompt-clear" class="btn">清空恢复默认</button>
          ${
            data.activeSession
              ? `<button id="auto-title-settings-preview" class="btn" data-cid="${esc(data.activeSession.conversationId)}">用当前配置预览</button>
                 <button id="auto-title-settings-apply" class="btn" data-cid="${esc(data.activeSession.conversationId)}">立即应用到当前会话</button>`
              : ''
          }
        </div>
        <div id="auto-title-settings-out" class="card-meta mono" style="margin-top:8px;white-space:pre-wrap;"></div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div class="card-title">${esc(uiText('settings.fastSuite.title'))}</div>
        <span class="badge ${upBadgeCls}">${esc(upBadgeTxt)}</span>
      </div>
      <div class="card-meta" style="margin-bottom:8px;">
        托管目录：<span class="mono">vendor/agy-fast/</span> · 上游：<span class="mono">${esc(fs.upstreamRepo)}</span> · 上次同步：${esc(syncedTimeTxt)}（仅手动触发，绝不后台静默外联）
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <button id="fast-check-update-btn" class="btn">检查上游更新</button>
        <button id="fast-sync-upstream-btn" class="btn is-primary">一键同步上游</button>
        <button id="fast-benchmark-btn" class="btn">运行加速基准（近 10 会话）</button>
      </div>
      <div id="fast-action-out" class="card-meta mono" style="margin-bottom:8px;white-space:pre-wrap;max-height:180px;overflow:auto;"></div>

      ${renderToggle('fastSuite.enabled', '启用 agy-fast 全部提速工具', '关闭后即时拦截 agy-prism-suite_fast 全部工具与启动快照（无需卸载）', fs.enabled)}
      ${renderToggle('fastSuite.sessionSnapshot', 'SessionStart 工作区启动快照', '会话启动注入 <50ms Git/目录/脚本快照与宿主兼容提示（关闭即短路）', fs.sessionSnapshot)}
      ${renderToggle('fastSuite.tools.batchSearch', 'batch_search 并发检索与只读 Git', '单次最多 20 条 text/regex/glob/fuzzy/git 混合查询（rg 优先）', fs.tools.batchSearch)}
      ${renderToggle('fastSuite.tools.applyEdits', 'apply_edits 多文件原子编辑 + verify', '单次最多 50 文件、支持 bestEffort 容错与内联构建测试校验', fs.tools.applyEdits)}
      ${renderToggle('fastSuite.tools.quickOutline', 'quick_outline 15 语言符号大纲', '扁平路径参数批量提取 15 种语言起止行号，避免盲读整文件', fs.tools.quickOutline)}
      ${renderToggle('fastSuite.tools.readSlices', 'read_slices 符号大纲与行段切片', '大纲 + 小切片合一，死守 8.8 KB 内联上限杜绝溢盘', fs.tools.readSlices)}
      ${renderToggle('fastSuite.tools.runChecks', 'run_checks 并发构建/测试执行器', '受控并发最多 12 命令，头尾折叠提取核心报错与测试汇总', fs.tools.runChecks)}

      <div class="toggle-row">
        <div>
          <div style="font-weight:600;font-size:12.5px;">MCP 工具加载模式（写入 mcp_config.json）</div>
          <div class="card-meta">急加载省去首轮读 Schema 耗时；切换后重载窗口生效</div>
        </div>
        <div style="display:flex;gap:6px;">
          <button class="btn fast-opt-btn ${fs.toolLoading === 'eager' ? 'is-primary' : ''}" data-fast-opt="toolLoading" data-val="eager">急加载 eager</button>
          <button class="btn fast-opt-btn ${fs.toolLoading === 'lazy' ? 'is-primary' : ''}" data-fast-opt="toolLoading" data-val="lazy">懒加载 lazy</button>
        </div>
      </div>

      <div class="toggle-row">
        <div>
          <div style="font-weight:600;font-size:12.5px;">apply_edits 参数兼容模式</div>
          <div class="card-meta">默认 auto 自动适配宿主；旧懒加载客户端可切 string 防丢参</div>
        </div>
        <div style="display:flex;gap:6px;">
          <button class="btn fast-opt-btn ${fs.editsFormat === 'auto' ? 'is-primary' : ''}" data-fast-opt="editsFormat" data-val="auto">自动 auto</button>
          <button class="btn fast-opt-btn ${fs.editsFormat === 'array' ? 'is-primary' : ''}" data-fast-opt="editsFormat" data-val="array">数组 array</button>
          <button class="btn fast-opt-btn ${fs.editsFormat === 'string' ? 'is-primary' : ''}" data-fast-opt="editsFormat" data-val="string">字符串 string</button>
        </div>
      </div>

      <div class="toggle-row">
        <div>
          <div style="font-weight:600;font-size:12.5px;">上游同步渠道</div>
          <div class="card-meta">命令行亦可运行 npm run sync:agy-fast [--check | --ref v0.3.2]</div>
        </div>
        <div style="display:flex;gap:6px;">
          <button class="btn fast-opt-btn ${fs.upstreamChannel === 'release' ? 'is-primary' : ''}" data-fast-opt="upstreamChannel" data-val="release">稳定标签 release</button>
          <button class="btn fast-opt-btn ${fs.upstreamChannel === 'main' ? 'is-primary' : ''}" data-fast-opt="upstreamChannel" data-val="main">开发主干 main</button>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div class="card-title">${esc(uiText('settings.layer2.title'))}</div>
        <span class="badge ${s.layer2Cdp.enabled ? 'low' : 'unknown'}">${s.layer2Cdp.enabled ? '已预设启用' : '默认关闭'}</span>
      </div>
      ${renderToggle('layer2Cdp.enabled', '启用 Layer 2 独立 Sidecar', '仅在检测到调试端口时挂载，绝不静默杀进程，关闭不影响 Layer 1', s.layer2Cdp.enabled)}
      ${renderToggle('layer2Cdp.theme', '宿主光学全局主题（自动适配深/浅）', 'Daylight Crystal 日光水晶与 Smoked Obsidian 暗黑切面玻璃风格', s.layer2Cdp.theme)}
      ${renderToggle('layer2Cdp.vial', '对话框内嵌监控胶囊与详单浮层', '紧贴输入框工具栏显示上下文圆环、5h/7d 额度与速度（无右下角悬浮）', s.layer2Cdp.vial)}
      ${renderToggle('layer2Cdp.effortSlider', '长按模型按钮弹出 Model Lab 与 4 档切换', '长按模型名弹出 118 格周期表与元素百科，支持 Low/Med/High/Extra High', s.layer2Cdp.effortSlider)}
      ${renderToggle('layer2Cdp.contextMenuBtw', '右键 /btw 与斜杠快捷菜单', '亮/暗自适应玻璃菜单，触发原生 /btw 与 /plan /compact', s.layer2Cdp.contextMenuBtw)}
    </div>
  `;
}

function teardownDynamicWidgets(): void {
  activeVial?.destroy();
  activeVial = null;
  activeModelLab?.destroy();
  activeModelLab = null;
}

function render(): void {
  teardownDynamicWidgets();

  if (!overview) {
    root.innerHTML = '<div class="card"><div class="empty-hint">正在连接 Agy Prism Suite 服务端...</div></div>';
    return;
  }

  root.classList.toggle('is-compact', overview.settings.appearance.compactDensity || activeTab === 'monitor');

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: 'monitor', label: uiText('tab.monitor') },
    { id: 'quota', label: uiText('tab.quota') },
    { id: 'analytics', label: uiText('tab.analytics') },
    { id: 'search', label: uiText('tab.search') },
    { id: 'hooks', label: uiText('tab.hooks') },
    { id: 'settings', label: uiText('tab.settings') }
  ];

  let bodyHtml = '';
  if (activeTab === 'monitor') bodyHtml = renderMonitorView(overview);
  else if (activeTab === 'quota') bodyHtml = renderQuotaTab(overview);
  else if (activeTab === 'analytics') bodyHtml = renderAnalyticsTab(overview);
  else if (activeTab === 'search') bodyHtml = renderSearchTab();
  else if (activeTab === 'hooks') bodyHtml = renderHooksTab(overview);
  else bodyHtml = renderSettingsTab(overview);

  root.innerHTML = `
    <div class="topbar">
      <div class="brand">
        <div class="brand-mark">✦</div>
        <div>
          <div class="brand-title">Agy Prism Suite</div>
          <div class="brand-sub mono">${esc(uiText('brand.subtitle', { time: fmtTime(overview.quota.fetchedAtMs) }))}</div>
        </div>
      </div>
      <div class="topbar-actions">
        <button id="quick-theme-btn" class="btn">${esc(uiText('topbar.theme', { theme: overview.settings.appearance.theme }))}</button>
        <button id="refresh-btn" class="btn is-primary">${esc(loadingOverview ? uiText('topbar.refreshing') : uiText('topbar.refresh'))}</button>
      </div>
    </div>

    <div class="tab-bar">
      ${tabs
        .map(
          (t) =>
            `<button class="tab-btn ${activeTab === t.id ? 'is-active' : ''}" data-tab="${t.id}">${esc(t.label)}</button>`
        )
        .join('')}
    </div>

    <div id="tab-content">${bodyHtml}</div>
  `;

  bindEvents(overview);
  mountCanvasWidgets(overview);
}

function mountCanvasWidgets(data: OverviewPayload): void {
  const vialEl = document.getElementById('prism-vial') as HTMLCanvasElement | null;
  if (vialEl && data.activeSession) {
    activeVial = new ContextVialCanvas(vialEl);
    activeVial.setPercent(data.activeSession.contextUsagePercent, data.settings.appearance.vialAnimation);
  }

  const mlabMount = document.getElementById('model-lab-mount');
  if (mlabMount) {
    activeModelLab = new ModelLabWidget(mlabMount);
    activeModelLab.setAnimated(data.settings.appearance.vialAnimation);
    activeModelLab.setModels(data.quota.models);
  }
}

function bindEvents(data: OverviewPayload): void {
  document.getElementById('refresh-btn')?.addEventListener('click', () => {
    void refreshOverview(true);
  });

  document.getElementById('quick-theme-btn')?.addEventListener('click', () => {
    const order: PrismThemeMode[] = ['obsidian', 'crystal', 'host'];
    const idx = order.indexOf(data.settings.appearance.theme);
    const next = order[(idx + 1) % order.length];
    void updateSettingPatch({ appearance: { theme: next } });
  });

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.tab-btn')) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.tab as TabId;
      if (!next || next === activeTab) return;
      activeTab = next;
      render();
      if (next === 'analytics') void ensureAnalyticsLoaded();
      if (next === 'search' && searchSessionsList.length === 0) void runSessionSearch(searchQuery);
    });
  }

  // 模型筛选输入
  const filterInput = document.getElementById('model-filter-input') as HTMLInputElement | null;
  filterInput?.addEventListener('input', () => {
    modelFilterText = filterInput.value;
    render();
    const restored = document.getElementById('model-filter-input') as HTMLInputElement | null;
    if (restored) {
      restored.focus();
      restored.setSelectionRange(restored.value.length, restored.value.length);
    }
  });

  document.getElementById('reload-analytics-btn')?.addEventListener('click', () => {
    void ensureAnalyticsLoaded(true);
  });

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.inspect-sess-btn')) {
    btn.addEventListener('click', () => {
      const cid = btn.dataset.cid;
      if (cid) void refreshOverview(false, cid);
    });
  }

  // 搜索事件
  const searchInput = document.getElementById('session-search-input') as HTMLInputElement | null;
  const triggerSearch = () => {
    void runSessionSearch(searchInput?.value ?? '');
  };
  document.getElementById('session-search-btn')?.addEventListener('click', triggerSearch);
  searchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') triggerSearch();
  });

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.sess-pin-btn')) {
    btn.addEventListener('click', async () => {
      const cid = btn.dataset.cid || '';
      const pinned = btn.dataset.next === 'true';
      await callAppTool('app_manage_session', { conversationId: cid, pinned });
      await runSessionSearch(searchQuery);
    });
  }

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.sess-star-btn')) {
    btn.addEventListener('click', async () => {
      const cid = btn.dataset.cid || '';
      const starred = btn.dataset.next === 'true';
      await callAppTool('app_manage_session', { conversationId: cid, starred });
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

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.sess-rename-btn')) {
    btn.addEventListener('click', async () => {
      const cid = btn.dataset.cid || '';
      const oldTitle = btn.dataset.title || '';
      const nextTitle = window.prompt('请输入新的会话标题：', oldTitle);
      if (nextTitle && nextTitle.trim() && nextTitle.trim() !== oldTitle) {
        await callAppTool('app_manage_session', { conversationId: cid, title: nextTitle.trim() });
        await runSessionSearch(searchQuery);
      }
    });
  }

  // 全局汉化：语言切换、模板导出与重新扫描外挂包
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.i18n-locale-btn')) {
    btn.addEventListener('click', () => {
      const locale = btn.dataset.locale;
      if (locale) {
        void updateSettingPatch({ localization: { locale } });
      }
    });
  }

  const i18nOutEl = document.getElementById('i18n-action-out');
  document.getElementById('i18n-export-template-btn')?.addEventListener('click', async () => {
    if (i18nOutEl) i18nOutEl.textContent = '正在导出自定义语言包模板...';
    const res = await callAppTool<{
      ok: boolean;
      filePath?: string;
      localizationInfo?: LocalizationOverviewInfo;
      error?: string;
    }>('app_locale_control', { action: 'export_template' });
    if (res?.ok) {
      if (res.localizationInfo && overview) {
        overview = { ...overview, localizationInfo: res.localizationInfo };
      }
      if (i18nOutEl) {
        i18nOutEl.textContent = `模板已导出：${res.filePath}（复制重命名为如 ja.json 并编辑后点击「重新扫描外挂语言包」即可启用）`;
      }
    } else if (i18nOutEl) {
      i18nOutEl.textContent = `导出失败：${res?.error || '未知错误'}`;
    }
  });

  document.getElementById('i18n-rescan-btn')?.addEventListener('click', async () => {
    if (i18nOutEl) i18nOutEl.textContent = '正在扫描 PLUGIN_DATA/locales 外挂语言包...';
    const res = await callAppTool<{
      ok: boolean;
      localizationInfo?: LocalizationOverviewInfo;
      activeCustomLocalePack?: LocalePack | null;
    }>('app_locale_control', { action: 'list' });
    if (res?.ok && res.localizationInfo && overview) {
      if (res.activeCustomLocalePack) {
        registerLocalePack(res.activeCustomLocalePack);
      }
      overview = {
        ...overview,
        localizationInfo: res.localizationInfo,
        activeCustomLocalePack: res.activeCustomLocalePack ?? null
      };
      render();
      const nextOut = document.getElementById('i18n-action-out');
      if (nextOut) {
        nextOut.textContent = `扫描完成：当前共识别 ${res.localizationInfo.available.length} 套可用语言包，预留 ${res.localizationInfo.reservedFuture.length} 个未来扩展槽。`;
      }
    }
  });

  // 主题与开关设置
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.theme-pick-btn')) {
    btn.addEventListener('click', () => {
      const theme = btn.dataset.theme as PrismThemeMode;
      if (theme) void updateSettingPatch({ appearance: { theme } });
    });
  }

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

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.fast-opt-btn')) {
    btn.addEventListener('click', () => {
      const field = btn.dataset.fastOpt;
      const val = btn.dataset.val;
      if (field && val) {
        void updateSettingPatch({ fastSuite: { [field]: val } });
      }
    });
  }

  const fastOutEl = document.getElementById('fast-action-out');
  document.getElementById('fast-check-update-btn')?.addEventListener('click', async () => {
    if (fastOutEl) fastOutEl.textContent = '正在只读检测上游 INK-Q/agy-fast 最新版本...';
    const res = await callAppTool<{
      ok: boolean;
      currentVersion?: string;
      latestVersion?: string;
      latestCommit?: string;
      hasUpdate?: boolean;
      error?: string;
    }>('app_agy_fast_control', { action: 'check_update' });
    if (fastOutEl) {
      fastOutEl.textContent = res?.ok
        ? `当前版本：${res.currentVersion} | 上游最新：${res.latestVersion} (${(res.latestCommit || '').slice(0, 7)}) | ${res.hasUpdate ? '发现新版本，可点击「一键同步上游」更新' : '已是最新版本'}`
        : `检查失败：${res?.error || '网络不可用'}`;
    }
  });

  document.getElementById('fast-sync-upstream-btn')?.addEventListener('click', async () => {
    if (fastOutEl) fastOutEl.textContent = '正在拉取上游并执行 MIT 许可校验与 MCP 握手冒烟测试...';
    const res = await callAppTool<{
      ok: boolean;
      previousVersion?: string;
      newVersion?: string;
      commit?: string;
      toolsVerified?: string[];
      error?: string;
    }>('app_agy_fast_control', { action: 'sync_upstream' });
    if (res?.ok) {
      if (fastOutEl) {
        fastOutEl.textContent = `同步成功：${res.previousVersion} → ${res.newVersion} (${(res.commit || '').slice(0, 7)}) · 已验工具：${(res.toolsVerified || []).join(', ')}（新会话或重载窗口后生效）`;
      }
      await refreshOverview(false);
    } else if (fastOutEl) {
      fastOutEl.textContent = `同步失败：${res?.error || '未知错误'}`;
    }
  });

  document.getElementById('fast-benchmark-btn')?.addEventListener('click', async () => {
    if (fastOutEl) fastOutEl.textContent = '正在离线分析本机最近 10 个 Antigravity 会话日志...';
    const res = await callAppTool<{ ok: boolean; output?: string; error?: string }>('app_agy_fast_control', {
      action: 'benchmark',
      recent: 10
    });
    if (fastOutEl) {
      fastOutEl.textContent = res?.ok ? (res.output || '(无数据)') : `基准运行失败：${res?.error || '未知错误'}`;
    }
  });

  const lockBtn = document.getElementById('title-lock-btn') as HTMLButtonElement | null;
  lockBtn?.addEventListener('click', async () => {
    const cid = lockBtn.dataset.cid || '';
    const action = lockBtn.dataset.next === 'unlock' ? 'unlock' : 'lock';
    await callAppTool('app_title_control', { action, conversationId: cid });
    await refreshOverview(false, cid);
  });

  type TitleCtrlRes = {
    ok: boolean;
    status: string;
    title?: string;
    reason?: string;
    modelUsed?: string;
    effortUsed?: string;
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
      const prefix = action === 'apply' ? (res.status === 'applied' ? '已应用新标题' : `结果(${res.status})`) : `候选预览(${res.status})`;
      return `${prefix}：${res.title}${res.reason ? `（${res.reason}）` : ''}${meta}`;
    }
    return `未成功（${res.error || res.status || '失败'}）${res.title ? ` · 原始候选：${res.title}` : ''}${meta}`;
  };

  const previewBtn = document.getElementById('title-preview-btn') as HTMLButtonElement | null;
  previewBtn?.addEventListener('click', async () => {
    const cid = previewBtn.dataset.cid || '';
    const out = document.getElementById('title-preview-out');
    if (out) out.textContent = '正在调用本机 agy CLI 预览候选标题...';
    const res = await callAppTool<TitleCtrlRes>('app_title_control', { action: 'preview', conversationId: cid });
    if (out) out.textContent = formatTitleRes(res, 'preview');
  });

  const applyBtn = document.getElementById('title-apply-btn') as HTMLButtonElement | null;
  applyBtn?.addEventListener('click', async () => {
    const cid = applyBtn.dataset.cid || '';
    const out = document.getElementById('title-preview-out');
    if (out) out.textContent = '正在生成并写回会话标题...';
    const res = await callAppTool<TitleCtrlRes>('app_title_control', { action: 'apply', conversationId: cid });
    if (out) out.textContent = formatTitleRes(res, 'apply');
    if (res?.ok) await refreshOverview(false, cid);
  });

  // 设置页：自动命名模型选择、思考等级与自定义规则提示词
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
    if (out) {
      out.textContent = text ? '已保存自定义命名规则提示词（即刻生效）' : '已保存为空，当前恢复使用默认命名规则';
    }
  });

  document.getElementById('auto-title-prompt-load-default')?.addEventListener('click', () => {
    const tpl = data.autoTitleDefaultPrompt || DEFAULT_AUTO_TITLE_PROMPT;
    titlePromptDraft = tpl;
    if (promptTextarea) promptTextarea.value = tpl;
    if (settingsTitleOut) settingsTitleOut.textContent = '已载入默认规则模板到编辑框，可按需修改后点击「保存规则」。';
  });

  document.getElementById('auto-title-prompt-clear')?.addEventListener('click', async () => {
    titlePromptDraft = null;
    if (promptTextarea) promptTextarea.value = '';
    await updateSettingPatch({ autoTitle: { customPrompt: '' } });
    const out = document.getElementById('auto-title-settings-out');
    if (out) out.textContent = '已清空自定义规则，恢复使用内置默认命名规则（emoji 对象｜目标）。';
  });

  const runSettingsTitleTest = async (action: 'preview' | 'apply', cid: string) => {
    const out = document.getElementById('auto-title-settings-out');
    const draftModel =
      modelSelect?.value === '__custom__' ? customModelInput?.value.trim() || data.settings.autoTitle.model : modelSelect?.value || data.settings.autoTitle.model;
    const draftPrompt = promptTextarea ? promptTextarea.value : data.settings.autoTitle.customPrompt;
    if (out) {
      out.textContent =
        action === 'apply'
          ? `正在用 ${draftModel} (${data.settings.autoTitle.effort}) 生成并写回当前会话标题...`
          : `正在用 ${draftModel} (${data.settings.autoTitle.effort}) 预览当前会话标题...`;
    }
    const res = await callAppTool<TitleCtrlRes>('app_title_control', {
      action,
      conversationId: cid,
      model: draftModel,
      effort: data.settings.autoTitle.effort,
      customPrompt: draftPrompt
    });
    if (out) out.textContent = formatTitleRes(res, action);
    if (action === 'apply' && res?.ok) {
      await refreshOverview(false, cid);
    }
  };

  const settingsPreviewBtn = document.getElementById('auto-title-settings-preview') as HTMLButtonElement | null;
  settingsPreviewBtn?.addEventListener('click', () => {
    const cid = settingsPreviewBtn.dataset.cid || '';
    if (cid) void runSettingsTitleTest('preview', cid);
  });

  const settingsApplyBtn = document.getElementById('auto-title-settings-apply') as HTMLButtonElement | null;
  settingsApplyBtn?.addEventListener('click', () => {
    const cid = settingsApplyBtn.dataset.cid || '';
    if (cid) void runSettingsTitleTest('apply', cid);
  });
}

// 严格按 mcp-app-development 规范：先注册回调，再 connect()
app.ontoolinput = () => {
  if (!overview) {
    root.innerHTML = '<div class="card"><div class="empty-hint">正在读取本机额度与会话上下文...</div></div>';
  }
};

app.ontoolresult = (result) => {
  const payload = result?.structuredContent as OverviewPayload | undefined;
  if (!payload || !payload.quota) return;
  overview = payload;
  if (payload.mode === 'dashboard') {
    const requested = payload.activeTab as TabId | undefined;
    activeTab = requested && ['quota', 'analytics', 'search', 'hooks', 'settings'].includes(requested)
      ? requested
      : 'quota';
  } else {
    activeTab = 'monitor';
  }
  applyPrismTheme(payload.settings.appearance.theme);
  scheduleAutoRefresh();
  startCountdownTicker();
  render();
  if (activeTab === 'analytics') void ensureAnalyticsLoaded();
  if (activeTab === 'search') void runSessionSearch(searchQuery);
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
    // 若直接通过入口打开且短时未收到 toolresult，兜底主动拉取一次
    window.setTimeout(() => {
      if (!overview) {
        void refreshOverview(false);
      }
    }, 600);
  } catch {
    root.innerHTML = '<div class="card"><div class="empty-hint">MCP App 握手失败，请在 Antigravity 侧栏或左侧导航打开本面板。</div></div>';
  }
}

void bootstrap();
