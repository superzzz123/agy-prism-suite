// 三个独立专属弹框的精致渲染视图（无顶部标题栏、互不合并）
// 1) 上下文弹框：7 种可自由切换可视化 + ≥80% 压缩按钮 + 双轨结构 + 脉冲趋势 + 最新轮次
// 2) 速度弹框：默认平滑折线趋势图（可切柱状图）+ 双核心卡 + 4 格诊断 + 逐轮性能明细
// 3) 用量总计弹框：53 周三维度靛紫热力图 + 3 格筛选卡 + 11 列详细请求表 + 本会话拆解

import {
  CONTEXT_VIZ_SPECS,
  buildContextVisualsCss,
  getContextVizLocalized,
  type ContextVizStyle
} from '../app-ui/context-visuals.js';
import { cdpT, getCdpLocale } from '../i18n/cdp-i18n.js';
import { resolveEffectiveContextUsagePercent } from './context-guard.js';
import { getPrismThemeSpec } from '../shared/themes.js';
import type {
  CacheTtlStatus,
  ContextXrayReport,
  GitBranchItem,
  GitBranchListResult,
  InlineBarItemsSettings,
  PrismThemeMode,
  ProjectWorkspaceRepoEntry,
  QuotaBucketItem,
  QuotaGroupItem,
  SessionGitContextPayload,
  SessionMetrics,
  SessionTurnPoint,
  SubagentAttributionSummary,
  TaskProgressSnapshot
} from '../shared/types.js';

export type PopKind = 'context' | 'speed' | 'usage' | 'task' | 'repos';
export type SubTrackMode = 'comp' | 'cache';
export type TrendMode = 'total' | 'delta';
export type SpeedChartMode = 'line' | 'bar';
export type HeatmapMetric = 'tokens' | 'requests' | 'cost';
export type UsageFilterScope = 'all' | 'high_cache' | 'low_cache';
export type UsageDetailView = 'requests' | 'session';
export type BranchScopeFilter = 'all' | 'local' | 'remote';

export interface BranchSwitcherBannerState {
  tone: 'ok' | 'warn' | 'danger';
  message: string;
  conflictRetry?: {
    repoPath: string;
    target: string;
    kind: 'local' | 'remote' | 'create';
    files: string[];
  };
  stashPopHint?: boolean;
}

export interface RepoBranchViewState {
  activeRepoPath: string | null;
  query: string;
  scope: BranchScopeFilter;
  loading: boolean;
  fetching: boolean;
  switchingRef: string | null;
  selectedIndex: number;
  renderLimit: number;
  data: GitBranchListResult | null;
  error: string;
  banner: BranchSwitcherBannerState | null;
}

export interface PopoverRenderState {
  kind: PopKind;
  isDark: boolean;
  themeMode?: PrismThemeMode;
  session: SessionMetrics | null;
  taskProgress?: TaskProgressSnapshot | null;
  gitContext?: SessionGitContextPayload | null;
  branchView?: RepoBranchViewState | null;
  inlineBarItems?: InlineBarItemsSettings;
  barConfigOpen?: boolean;
  contextXray?: ContextXrayReport | null;
  subagentAttribution?: SubagentAttributionSummary | null;
  /** 缺省开启以兼容旧调用方；共享遥测结果按独立开关展示。 */
  cacheTtlEnabled?: boolean;
  contextXrayEnabled?: boolean;
  subagentAggregation?: boolean;
  modelConsistencyCheck?: boolean;
  effortSliderEnabled?: boolean;
  quotaGroups: QuotaGroupItem[];
  quotaState: string;
  modelLabel: string;
  vizStyle: ContextVizStyle;
  subTrack: SubTrackMode;
  trendMode: TrendMode;
  speedChart: SpeedChartMode;
  heatmapMetric: HeatmapMetric;
  usageFilter: UsageFilterScope;
  usageView: UsageDetailView;
  compactNotice: string;
  /** 可选渲染基准时间戳（毫秒），默认取 Date.now()，便于统一倒计时相位与确定性测试。 */
  nowMs?: number;
}

function renderPopSwitchBar(active: PopKind): string {
  const tabs: Array<{ id: PopKind; label: string }> = [
    { id: 'context', label: cdpT('上下文', 'Context') },
    { id: 'speed', label: cdpT('速度', 'Speed') },
    { id: 'usage', label: cdpT('用量', 'Usage') },
    { id: 'task', label: cdpT('任务', 'Tasks') },
    { id: 'repos', label: cdpT('仓库', 'Repos') }
  ];
  return `<div class="cv-pop-switch">${tabs
    .map(
      (t) =>
        `<button type="button" class="cv-pop-sw-btn${t.id === active ? ' is-active' : ''}" data-pop-switch="${t.id}">${esc(t.label)}</button>`
    )
    .join('')}</div>`;
}

function renderBarConfigTriggerBtn(open?: boolean): string {
  const title = cdpT('自定义底栏显示项', 'Customize inline bar items');
  return `<button type="button" class="cv-icon-btn${open ? ' is-active' : ''}" data-act="toggle-bar-config" aria-pressed="${open ? 'true' : 'false'}" title="${esc(title)}" aria-label="${esc(title)}"><svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2.5 4h11M2.5 8h11M2.5 12h11"/><circle cx="5.5" cy="4" r="1.4" fill="currentColor"/><circle cx="10.5" cy="8" r="1.4" fill="currentColor"/><circle cx="6.5" cy="12" r="1.4" fill="currentColor"/></svg></button>`;
}

function renderInlineBarConfigStrip(items?: InlineBarItemsSettings, open?: boolean): string {
  if (!open) return '';
  const resolved: InlineBarItemsSettings = {
    context: items?.context !== false,
    speed: items?.speed !== false,
    tokens: items?.tokens !== false,
    task: items?.task !== false,
    repos: items?.repos !== false
  };
  const specs: Array<{ key: keyof InlineBarItemsSettings; label: string }> = [
    { key: 'context', label: cdpT('上下文', 'Context') },
    { key: 'speed', label: cdpT('速度', 'Speed') },
    { key: 'tokens', label: cdpT('总 Token', 'Tokens') },
    { key: 'task', label: cdpT('任务进度', 'Tasks') },
    { key: 'repos', label: cdpT('项目仓库', 'Repos') }
  ];
  return `
    <div class="cv-card cv-bar-cfg" role="region" aria-label="${esc(cdpT('底栏展示项配置', 'Inline bar items'))}">
      <div class="cv-bar-cfg-head">
        <span class="cv-bar-cfg-title">${esc(cdpT('底栏展示项', 'Bar items'))}</span>
        <span class="cv-bar-cfg-hint">${esc(cdpT('勾选即实时生效 · 至少保留 1 项', 'Live toggle · keep at least 1'))}</span>
      </div>
      <div class="cv-bar-cfg-pills">
        ${specs
          .map((spec) => {
            const on = resolved[spec.key];
            return `<button type="button" class="cv-bar-cfg-chip${on ? ' is-on' : ''}" data-bar-item-toggle="${spec.key}" aria-pressed="${on ? 'true' : 'false'}"><span class="cv-bar-cfg-chk" aria-hidden="true">${on ? '✓' : ''}</span><span>${esc(spec.label)}</span></button>`;
          })
          .join('')}
      </div>
    </div>
  `;
}

function shortenDisplayPath(rawPath: string): string {
  const clean = String(rawPath || '').trim();
  if (!clean) return '';
  return clean
    .replace(/^\/Users\/[^/]+(?=\/|$)/, '~')
    .replace(/^\/home\/[^/]+(?=\/|$)/, '~')
    .replace(/^[A-Za-z]:\\Users\\[^\\]+(?=\\|$)/, '~');
}

const CAT_COLORS = ['#38bdf8', '#a78bfa', '#14b8a6', '#f59e0b', '#fb7185', '#60a5fa'];

export function esc(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function fmtNum(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(1)}K`;
  return `${sign}${Math.round(abs)}`;
}

export function fmtCost(usd: number, precise = false): string {
  if (!Number.isFinite(usd) || usd <= 0) return '$0.000';
  if (precise) {
    if (usd < 0.001) return `$${usd.toFixed(4)}`;
    return `$${usd.toFixed(3)}`;
  }
  if (usd < 0.01) return `$${usd.toFixed(4)}`;
  return `$${usd.toFixed(2)}`;
}

export function fmtDurationZh(ms: number | null): string {
  if (!ms || ms <= 0) return '—';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const sec = ms / 1000;
  if (sec < 10) return cdpT(`≈${sec.toFixed(1)} 秒`, `~${sec.toFixed(1)}s`);
  return cdpT(`≈${Math.round(sec)} 秒`, `~${Math.round(sec)}s`);
}

export function fmtSecShort(ms: number | null): string {
  if (!ms || ms <= 0) return '—';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export const CACHE_WINDOW_TTL_SEC = 300;

export interface LiveCacheWindowState {
  remainingSec: number;
  nextTickDelayMs: number | null;
  text: string;
  title: string;
}

export interface LiveCacheTtlState {
  state: CacheTtlStatus['state'];
  remainingSec: number | null;
  nextTickDelayMs: number | null;
  cls: 'is-ok' | 'is-warn' | '';
  text: string;
  title: string;
}

function computeLiveCountdown(
  lastRequestAtMs: number,
  ttlSec: number,
  nowMs: number
): { remainingSec: number; nextTickDelayMs: number | null } {
  const windowMs = Math.max(0, Math.round(ttlSec * 1000));
  if (windowMs <= 0) return { remainingSec: 0, nextTickDelayMs: null };
  if (nowMs < lastRequestAtMs) {
    const remainingSec = Math.floor(windowMs / 1000);
    const waitMs = Math.min(1000, lastRequestAtMs - nowMs);
    return { remainingSec, nextTickDelayMs: Math.max(40, waitMs + 20) };
  }
  const remMs = windowMs - (nowMs - lastRequestAtMs);
  if (remMs <= 0) return { remainingSec: 0, nextTickDelayMs: null };
  const remainingSec = Math.floor(remMs / 1000);
  if (remainingSec <= 0) return { remainingSec: 0, nextTickDelayMs: null };
  // 精确对齐到下一个整数秒跌落点（remMs 刚小于 remainingSec * 1000），避免固定间隔漂移导致停顿或连跳。
  const msUntilDrop = remMs - remainingSec * 1000;
  return { remainingSec, nextTickDelayMs: Math.max(40, Math.min(1020, msUntilDrop + 20)) };
}

/** 计算提示缓存 5 分钟估算热窗的实时倒计时与下次跳秒延迟。 */
export function computeCacheWindowCountdown(
  lastRequestAtMs: number | null | undefined,
  nowMs = Date.now()
): LiveCacheWindowState | null {
  if (!lastRequestAtMs || lastRequestAtMs <= 0) return null;
  const live = computeLiveCountdown(lastRequestAtMs, CACHE_WINDOW_TTL_SEC, nowMs);
  if (live.remainingSec <= 0) {
    return { remainingSec: 0, nextTickDelayMs: null, text: '', title: '' };
  }
  const m = Math.floor(live.remainingSec / 60);
  const sec = live.remainingSec % 60;
  const remTxt = `${m}:${String(sec).padStart(2, '0')}`;
  return {
    remainingSec: live.remainingSec,
    nextTickDelayMs: live.nextTickDelayMs,
    text: cdpT(`热窗 ${remTxt}`, `Warm ${remTxt}`),
    title: cdpT(`提示缓存 5 分钟估算热窗（剩余 ${remTxt}）`, `Estimated 5-min prompt cache warm window (${remTxt} left)`)
  };
}

/** 计算分模型缓存保鲜估算的实时倒计时、色阶状态与下次跳秒延迟，优先以 lastRequestAtMs 动态推算以与热窗同拍。 */
export function computeCacheTtlCountdown(
  ttl: CacheTtlStatus | null | undefined,
  nowMs = Date.now()
): LiveCacheTtlState | null {
  if (!ttl) return null;
  const ttlSec = ttl.ttlSec;
  let remainingSec: number | null = ttl.remainingSec;
  let state: CacheTtlStatus['state'] = ttl.state;
  let nextTickDelayMs: number | null = null;

  if (ttl.lastRequestAtMs && ttl.lastRequestAtMs > 0 && ttlSec > 0) {
    const live = computeLiveCountdown(ttl.lastRequestAtMs, ttlSec, nowMs);
    remainingSec = live.remainingSec;
    nextTickDelayMs = live.nextTickDelayMs;
    const expiringThreshold = Math.min(35, Math.round(ttlSec * 0.25));
    state = remainingSec <= 0 ? 'expired' : remainingSec <= expiringThreshold ? 'expiring' : 'warm';
  }

  if (state === 'warm' && remainingSec !== null && remainingSec > 0) {
    return {
      state,
      remainingSec,
      nextTickDelayMs,
      cls: 'is-ok',
      text: cdpT(`保鲜 ${remainingSec}s`, `Fresh ${remainingSec}s`),
      title: cdpT(`模型族 ${ttl.modelFamily} 缓存保鲜估算（TTL ${ttlSec}s）`, `Estimated cache freshness for ${ttl.modelFamily} (TTL ${ttlSec}s)`)
    };
  }
  if (state === 'expiring' && remainingSec !== null && remainingSec > 0) {
    return {
      state,
      remainingSec,
      nextTickDelayMs,
      cls: 'is-warn',
      text: cdpT(`快过期 ${remainingSec}s`, `Expiring ${remainingSec}s`),
      title: cdpT(`缓存即将过期（${ttl.modelFamily} TTL ${ttlSec}s）`, `Cache expiring soon (${ttl.modelFamily} TTL ${ttlSec}s)`)
    };
  }
  return { state, remainingSec, nextTickDelayMs: null, cls: '', text: '', title: '' };
}

/** 原地刷新已打开弹框内的秒级倒计时与运行计时节点，返回距下一次跳秒的建议等待毫秒数（无活跃计时则返回 null）。 */
export function updatePopoverLiveCounters(
  root: Pick<ParentNode, 'querySelector'>,
  nowMs = Date.now()
): number | null {
  let nextDelayMs: number | null = null;
  const pushDelay = (delay: number | null) => {
    if (delay === null) return;
    nextDelayMs = nextDelayMs === null ? delay : Math.min(nextDelayMs, delay);
  };

  const winEl = root.querySelector<HTMLElement>('[data-cache-win-at]');
  if (winEl) {
    const lastReqMs = Number(winEl.dataset?.cacheWinAt ?? winEl.getAttribute?.('data-cache-win-at') ?? '0');
    const win = computeCacheWindowCountdown(lastReqMs, nowMs);
    if (!win || !win.text) {
      winEl.remove();
    } else {
      if (winEl.textContent !== win.text) winEl.textContent = win.text;
      if (winEl.title !== win.title) winEl.title = win.title;
      pushDelay(win.nextTickDelayMs);
    }
  }

  const ttlEl = root.querySelector<HTMLElement>('[data-cache-ttl-at]');
  if (ttlEl) {
    const lastReqMs = Number(ttlEl.dataset?.cacheTtlAt ?? ttlEl.getAttribute?.('data-cache-ttl-at') ?? '0');
    const ttlSec = Number(ttlEl.dataset?.cacheTtlSec ?? ttlEl.getAttribute?.('data-cache-ttl-sec') ?? '0');
    const modelFamily = ttlEl.dataset?.cacheTtlFamily ?? ttlEl.getAttribute?.('data-cache-ttl-family') ?? 'default';
    const ttl = computeCacheTtlCountdown(
      {
        modelName: '',
        modelFamily,
        ttlSec,
        ttlSource: 'default',
        lastRequestAtMs: lastReqMs > 0 ? lastReqMs : null,
        elapsedSec: null,
        remainingSec: null,
        state: 'unknown',
        shortGapDrops: 0
      },
      nowMs
    );
    if (!ttl || !ttl.text) {
      ttlEl.remove();
    } else {
      const nextClass = `cv-pill ${ttl.cls}`;
      if (ttlEl.className !== nextClass) ttlEl.className = nextClass;
      if (ttlEl.textContent !== ttl.text) ttlEl.textContent = ttl.text;
      if (ttlEl.title !== ttl.title) ttlEl.title = ttl.title;
      pushDelay(ttl.nextTickDelayMs);
    }
  }

  const taskEl = root.querySelector<HTMLElement>('[data-task-elapsed-start]');
  if (taskEl) {
    const startMs = Number(taskEl.dataset?.taskElapsedStart ?? taskEl.getAttribute?.('data-task-elapsed-start') ?? '0');
    if (startMs > 0) {
      if (nowMs < startMs) {
        if (taskEl.textContent !== '0:00') taskEl.textContent = '0:00';
        pushDelay(Math.max(40, Math.min(1020, startMs - nowMs + 20)));
      } else {
        const elapsedMs = nowMs - startMs;
        const sec = Math.floor(elapsedMs / 1000);
        const nextText = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
        if (taskEl.textContent !== nextText) taskEl.textContent = nextText;
        const msUntilNext = (sec + 1) * 1000 - elapsedMs;
        pushDelay(Math.max(40, Math.min(1020, msUntilNext + 20)));
      }
    }
  }

  return nextDelayMs;
}

function fmtClock(tsMs: number | null): string {
  if (!tsMs || tsMs <= 0) return '—';
  const d = new Date(tsMs);
  const now = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) return `${hh}:${mm}:${ss}`;
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const da = String(d.getDate()).padStart(2, '0');
  return `${mo}-${da} ${hh}:${mm}`;
}

function fmtAgo(tsMs: number | undefined): string {
  if (!tsMs) return '';
  const diff = Math.max(0, Date.now() - tsMs);
  if (diff < 15_000) return cdpT('刚刚', 'Just now');
  if (diff < 60_000) return cdpT(`${Math.floor(diff / 1000)}秒前`, `${Math.floor(diff / 1000)}s ago`);
  if (diff < 3_600_000) return cdpT(`${Math.floor(diff / 60_000)}分前`, `${Math.floor(diff / 60_000)}m ago`);
  return cdpT(`${Math.floor(diff / 3_600_000)}时前`, `${Math.floor(diff / 3_600_000)}h ago`);
}

function shortModel(name: string): string {
  if (!name || name === 'Unknown') return '—';
  return name.replace(/^models\//i, '').trim();
}

function fmtSpanLabel(ms: number): string {
  if (ms < 60_000) return cdpT(`${Math.max(1, Math.round(ms / 1000))}秒`, `${Math.max(1, Math.round(ms / 1000))}s`);
  const mins = Math.round(ms / 60_000);
  if (mins < 60) return cdpT(`${mins}分钟`, `${mins}m`);
  const h = Math.floor(mins / 60);
  const remM = mins % 60;
  if (h < 24) return remM > 0 ? cdpT(`${h}小时${remM}分`, `${h}h ${remM}m`) : cdpT(`${h}小时`, `${h}h`);
  const days = Math.floor(h / 24);
  const remH = h % 24;
  return remH > 0 ? cdpT(`${days}天${remH}小时`, `${days}d ${remH}h`) : cdpT(`${days}天`, `${days}d`);
}

function fmtShortTimeRange(startMs: number, endMs: number): string {
  const s = new Date(startMs);
  const e = new Date(endMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  const sameDay =
    s.getFullYear() === e.getFullYear() &&
    s.getMonth() === e.getMonth() &&
    s.getDate() === e.getDate();
  if (sameDay) {
    return `${pad(s.getHours())}:${pad(s.getMinutes())} ~ ${pad(e.getHours())}:${pad(e.getMinutes())}`;
  }
  return `${s.getMonth() + 1}/${s.getDate()} ${pad(s.getHours())}:${pad(s.getMinutes())} ~ ${e.getMonth() + 1}/${e.getDate()} ${pad(e.getHours())}:${pad(e.getMinutes())}`;
}

// ---------------------------------------------------------------------------
// 图表 1：每轮上下文变化趋势（交互式全宽面积折线图 + 压缩节点标注 + 鼠标追踪气泡）
// ---------------------------------------------------------------------------
function buildContextTrendSvg(
  s: SessionMetrics | null,
  trendMode: TrendMode,
  isDark: boolean
): string {
  const baseTurns = s?.recentTurns ?? [];
  if (baseTurns.length === 0) {
    return `<div class="cv-empty">${esc(cdpT('等待本会话产生轮次记录后自动绘制上下文变化曲线', 'Waiting for turn records to plot context trend'))}</div>`;
  }
  // 刚完成原生压缩、尚未发起下一轮对话时，在趋势图末尾追加压缩检查点以便实时展现绿色释放拐点（不污染用量明细表）
  const lastBase = baseTurns[baseTurns.length - 1];
  const turns: SessionTurnPoint[] =
    s?.contextEstimatedAfterCompaction && s.contextUsedTokens > 0 && s.contextUsedTokens < lastBase.usedTokens
      ? [
          ...baseTurns,
          {
            idx: lastBase.idx + 1,
            timestampMs: s.lastCompactionTimestampMs ?? Date.now(),
            usedTokens: s.contextUsedTokens,
            deltaTokens: s.contextUsedTokens - lastBase.usedTokens,
            inputTokens: 0,
            cacheReadTokens: 0,
            outputTokens: 0,
            thinkingTokens: 0,
            cacheHitRate: 0,
            costUsd: 0,
            tps: null,
            ttftMs: null,
            streamingMs: null,
            durationMs: null,
            modelName: s.modelName,
            status: 'ok'
          }
        ]
      : baseTurns;

  const w = 510;
  const h = 114;
  const padL = 36;
  const padR = 12;
  const padT = 12;
  const padB = 16;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const baseLineY = padT + plotH;
  const gridCol = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.07)';
  const lblCol = isDark ? '#7c8496' : '#94a3b8';
  const maxCtx = s?.contextMaxTokens ?? 0;

  const lastTurn = turns[turns.length - 1];
  const lastDeltaTxt = `${lastTurn.deltaTokens >= 0 ? '+' : ''}${fmtNum(lastTurn.deltaTokens)}`;

  if (trendMode === 'delta') {
    const deltas = turns.map((t) => t.deltaTokens);
    const maxPos = Math.max(1000, ...deltas, 0);
    const minNeg = Math.min(0, ...deltas);
    const hasNeg = minNeg < 0;
    const span = Math.max(1000, maxPos - minNeg);
    const zeroY = hasNeg ? padT + (maxPos / span) * plotH : baseLineY;

    const coords = turns.map((t, i) => {
      const x = turns.length === 1 ? padL + plotW * 0.5 : padL + (i / (turns.length - 1)) * plotW;
      const y = padT + ((maxPos - t.deltaTokens) / span) * plotH;
      return { x, y, t };
    });

    const lineD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const areaD = `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${zeroY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${zeroY.toFixed(1)} Z`;

    const dots = coords
      .map(({ x, y, t }, idx) => {
        const isLast = idx === coords.length - 1;
        const isDrop = t.deltaTokens < 0;
        const col = isDrop ? '#10b981' : t.deltaTokens >= 25_000 ? '#f59e0b' : '#38bdf8';
        const pct = maxCtx > 0 ? Number(((t.usedTokens / maxCtx) * 100).toFixed(1)) : 0;
        const attrs = `data-pt-idx="${t.idx}" data-pt-used="${esc(fmtNum(t.usedTokens))}" data-pt-pct="${pct}" data-pt-delta="${esc(`${t.deltaTokens >= 0 ? '+' : ''}${fmtNum(t.deltaTokens)}`)}" data-pt-drop="${isDrop ? '1' : '0'}" data-pt-clock="${esc(fmtClock(t.timestampMs))}" data-pt-tps="${t.tps ? `${t.tps} tok/s` : ''}" data-pt-x="${x.toFixed(1)}" data-pt-y="${y.toFixed(1)}"`;
        return isLast
          ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.8" fill="${col}" opacity="0.22" /><circle class="cv-ctx-hit cv-dot-pt" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.3" fill="${col}" stroke="${isDark ? '#12141b' : '#ffffff'}" stroke-width="1.4" ${attrs} />`
          : `<circle class="cv-ctx-hit cv-dot-pt" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${isDrop ? '3.1' : '2.4'}" fill="${col}" stroke="${isDark ? '#12141b' : '#ffffff'}" stroke-width="1" ${attrs} />`;
      })
      .join('');

    return `
      <div class="cv-speed-chart-wrap" data-ctx-interactive="1" data-vb-w="${w}" data-vb-h="${h}">
        <svg class="cv-svg-chart" style="height:${h}px;" viewBox="0 0 ${w} ${h}">
          <defs>
            <linearGradient id="cvCtxDeltaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#38bdf8" stop-opacity="${isDark ? '0.28' : '0.22'}" />
              <stop offset="100%" stop-color="#10b981" stop-opacity="${isDark ? '0.18' : '0.14'}" />
            </linearGradient>
          </defs>
          <line x1="${padL}" y1="${padT}" x2="${w - padR}" y2="${padT}" stroke="${gridCol}" stroke-width="1" />
          <line x1="${padL}" y1="${baseLineY}" x2="${w - padR}" y2="${baseLineY}" stroke="${gridCol}" stroke-width="1" />
          <line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${w - padR}" y2="${zeroY.toFixed(1)}" stroke="${isDark ? 'rgba(148,163,184,0.34)' : 'rgba(100,116,139,0.34)'}" stroke-width="1" stroke-dasharray="3 3" />
          <line class="cv-crosshair" x1="0" y1="${padT}" x2="0" y2="${baseLineY}" stroke="${isDark ? 'rgba(148,187,255,0.45)' : 'rgba(59,130,246,0.42)'}" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
          <text x="${padL - 5}" y="${padT + 3}" text-anchor="end" fill="${lblCol}" font-size="8">+${fmtNum(maxPos)}</text>
          <text x="${padL - 5}" y="${zeroY + 3}" text-anchor="end" fill="${lblCol}" font-size="8">0</text>
          ${hasNeg ? `<text x="${padL - 5}" y="${baseLineY + 2}" text-anchor="end" fill="#10b981" font-size="8">-${fmtNum(Math.abs(minNeg))}</text>` : ''}
          ${turns.length > 1 ? `<path d="${areaD}" fill="url(#cvCtxDeltaGrad)" />` : ''}
          ${turns.length > 1 ? `<path d="${lineD}" fill="none" stroke="${isDark ? '#38bdf8' : '#0284c7'}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />` : ''}
          ${dots}
          <text x="${padL}" y="${h - 3}" fill="${lblCol}" font-size="8">#${turns[0].idx}</text>
          <text x="${w - padR}" y="${h - 3}" text-anchor="end" fill="${lblCol}" font-size="8">#${lastTurn.idx}</text>
        </svg>
        <div class="cv-speed-tip" style="display:none;"></div>
      </div>
      <div class="cv-chart-foot">
        <span>${esc(cdpT(`近 ${turns.length} 轮单轮净增量 · 绿点表示压缩释放`, `Last ${turns.length} turns net delta · Green dots = compaction`))}</span>
        <span>${esc(cdpT(`最新 #${lastTurn.idx}：${fmtNum(lastTurn.usedTokens)}（本轮 ${lastDeltaTxt}）`, `Latest #${lastTurn.idx}: ${fmtNum(lastTurn.usedTokens)} (${lastDeltaTxt})`))}</span>
      </div>
    `;
  }

  // 默认「每轮总量」：全宽渐变面积折线图（压缩骤降处保持锐利拐点不穿底，附 80% 警戒虚线与悬停明细气泡）
  const usedVals = turns.map((t) => t.usedTokens);
  const peakUsed = Math.max(1000, ...usedVals);
  const warnThreshold = maxCtx > 0 ? maxCtx * 0.8 : 0;
  const warnLabel = '80%';
  const yCeiling =
    maxCtx > 0 && peakUsed >= maxCtx * 0.55
      ? Math.max(maxCtx, peakUsed * 1.04)
      : Math.max(
          peakUsed * 1.18,
          warnThreshold > 0 && peakUsed >= warnThreshold * 0.6 ? warnThreshold * 1.15 : 0,
          maxCtx > 0 ? Math.min(maxCtx, peakUsed * 1.32) : peakUsed * 1.18
        );

  const coords = turns.map((t, i) => {
    const x = turns.length === 1 ? padL + plotW * 0.5 : padL + (i / (turns.length - 1)) * plotW;
    const y = padT + plotH - Math.min(1, t.usedTokens / yCeiling) * plotH;
    return { x, y, t };
  });

  // 构建不失真的趋势折线路径：缓变区间柔和衔接，压缩陡降区间直连保持真实台阶感
  let lineD = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const steepDrop = p2.t.deltaTokens <= -12_000 || Math.abs(p2.y - p1.y) > plotH * 0.35;
    if (steepDrop) {
      lineD += ` L ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    } else {
      const midX = ((p1.x + p2.x) * 0.5).toFixed(1);
      lineD += ` C ${midX} ${p1.y.toFixed(1)}, ${midX} ${p2.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
  }
  const areaD = `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${baseLineY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${baseLineY.toFixed(1)} Z`;

  const showWarnLine = warnThreshold > 0 && warnThreshold <= yCeiling;
  const warnY = showWarnLine ? padT + plotH - (warnThreshold / yCeiling) * plotH : 0;

  const dots = coords
    .map(({ x, y, t }, idx) => {
      const isLast = idx === coords.length - 1;
      const isCompacted = t.deltaTokens <= -12_000;
      const pct = maxCtx > 0 ? Number(((t.usedTokens / maxCtx) * 100).toFixed(1)) : 0;
      const col = isCompacted
        ? '#10b981'
        : pct >= 80
          ? '#f43f5e'
          : pct >= 60
            ? '#f59e0b'
            : '#38bdf8';
      const attrs = `data-pt-idx="${t.idx}" data-pt-used="${esc(fmtNum(t.usedTokens))}" data-pt-pct="${pct}" data-pt-delta="${esc(`${t.deltaTokens >= 0 ? '+' : ''}${fmtNum(t.deltaTokens)}`)}" data-pt-drop="${isCompacted ? '1' : '0'}" data-pt-clock="${esc(fmtClock(t.timestampMs))}" data-pt-tps="${t.tps ? `${t.tps} tok/s` : ''}" data-pt-x="${x.toFixed(1)}" data-pt-y="${y.toFixed(1)}"`;
      if (isLast) {
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="${col}" opacity="0.22" /><circle class="cv-ctx-hit cv-dot-pt" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="${col}" stroke="${isDark ? '#12141b' : '#ffffff'}" stroke-width="1.5" ${attrs} />`;
      }
      return `<circle class="cv-ctx-hit cv-dot-pt" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${isCompacted ? '3.1' : '2.3'}" fill="${col}" stroke="${isDark ? '#12141b' : '#ffffff'}" stroke-width="1" ${attrs} />`;
    })
    .join('');

  const lastPt = coords[coords.length - 1];
  const lastTagX = Math.min(w - padR - 2, Math.max(padL + 30, lastPt.x));
  const lastTagY = Math.max(padT + 8, lastPt.y - 8);

  return `
    <div class="cv-speed-chart-wrap" data-ctx-interactive="1" data-vb-w="${w}" data-vb-h="${h}">
      <svg class="cv-svg-chart" style="height:${h}px;" viewBox="0 0 ${w} ${h}">
        <defs>
          <linearGradient id="cvCtxAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity="${isDark ? '0.32' : '0.26'}" />
            <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.02" />
          </linearGradient>
          <linearGradient id="cvCtxLineGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#38bdf8" />
            <stop offset="55%" stop-color="#6366f1" />
            <stop offset="100%" stop-color="#0ea5e9" />
          </linearGradient>
        </defs>
        <line x1="${padL}" y1="${padT}" x2="${w - padR}" y2="${padT}" stroke="${gridCol}" stroke-width="1" />
        <line x1="${padL}" y1="${(padT + plotH * 0.5).toFixed(1)}" x2="${w - padR}" y2="${(padT + plotH * 0.5).toFixed(1)}" stroke="${gridCol}" stroke-width="1" />
        <line x1="${padL}" y1="${baseLineY}" x2="${w - padR}" y2="${baseLineY}" stroke="${gridCol}" stroke-width="1" />
        ${
          showWarnLine
            ? `<line x1="${padL}" y1="${warnY.toFixed(1)}" x2="${w - padR}" y2="${warnY.toFixed(1)}" stroke="rgba(244,63,94,0.45)" stroke-width="1" stroke-dasharray="3 3" /><text x="${padL - 5}" y="${(warnY + 3).toFixed(1)}" text-anchor="end" fill="${isDark ? '#fda4af' : '#e11d48'}" font-size="8">${esc(warnLabel)}</text>`
            : ''
        }
        <line class="cv-crosshair" x1="0" y1="${padT}" x2="0" y2="${baseLineY}" stroke="${isDark ? 'rgba(148,187,255,0.45)' : 'rgba(59,130,246,0.42)'}" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
        <text x="${padL - 5}" y="${padT + 3}" text-anchor="end" fill="${lblCol}" font-size="8">${fmtNum(yCeiling)}</text>
        <text x="${padL - 5}" y="${baseLineY + 2}" text-anchor="end" fill="${lblCol}" font-size="8">0</text>
        ${turns.length > 1 ? `<path d="${areaD}" fill="url(#cvCtxAreaGrad)" />` : ''}
        ${turns.length > 1 ? `<path d="${lineD}" fill="none" stroke="url(#cvCtxLineGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />` : ''}
        ${dots}
        <text x="${lastTagX.toFixed(1)}" y="${lastTagY.toFixed(1)}" text-anchor="end" fill="${isDark ? '#7dd3fc' : '#0369a1'}" font-size="8.5" font-weight="700">${fmtNum(lastTurn.usedTokens)}</text>
        <text x="${padL}" y="${h - 3}" fill="${lblCol}" font-size="8">#${turns[0].idx}</text>
        <text x="${w - padR}" y="${h - 3}" text-anchor="end" fill="${lblCol}" font-size="8">#${lastTurn.idx}</text>
      </svg>
      <div class="cv-speed-tip" style="display:none;"></div>
    </div>
    <div class="cv-chart-foot">
      <span>${esc(cdpT(`悬停曲线查看各轮走势 · 峰值 ${fmtNum(peakUsed)}`, `Hover curve for per-turn details · Peak ${fmtNum(peakUsed)}`))}</span>
      <span>${esc(cdpT(`最新 #${lastTurn.idx}：${fmtNum(lastTurn.usedTokens)}（本轮 ${lastDeltaTxt}）`, `Latest #${lastTurn.idx}: ${fmtNum(lastTurn.usedTokens)} (${lastDeltaTxt})`))}</span>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// 图表 2：速度趋势图（默认平滑折线面积图 + 均值参考线） / 柱状图自由切换
// ---------------------------------------------------------------------------
function buildSpeedChartSvg(s: SessionMetrics | null, mode: SpeedChartMode, isDark: boolean): string {
  const pts = (s?.recentTurns ?? []).filter((t): t is SessionTurnPoint & { tps: number } => t.tps !== null && t.tps > 0);
  if (pts.length === 0) {
    return `<div class="cv-empty">${esc(cdpT('等待流式生成完成后显示各轮吞吐趋势', 'Throughput trend will appear after streaming completes'))}</div>`;
  }

  const w = 510;
  const h = 92;
  const padL = 32;
  const padR = 12;
  const padT = 12;
  const padB = 16;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const tpsVals = pts.map((p) => p.tps);
  const maxTps = Math.max(10, ...tpsVals);
  const minTps = Math.min(...tpsVals);
  const avgTps = Math.round(tpsVals.reduce((a, b) => a + b, 0) / tpsVals.length);
  const yCeiling = Math.max(20, Math.ceil((maxTps * 1.14) / 10) * 10);
  const gridCol = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.07)';
  const lblCol = isDark ? '#7c8496' : '#94a3b8';

  if (mode === 'bar') {
    const barGap = 4;
    const barW = Math.max(8, Math.min(22, Math.floor((plotW - barGap * (pts.length - 1)) / pts.length)));
    const totalDrawW = pts.length * barW + (pts.length - 1) * barGap;
    const startX = padL + Math.max(0, plotW - totalDrawW);

    const bars = pts
      .map((p, i) => {
        const bh = Math.max(4, Math.round((p.tps / yCeiling) * plotH));
        const x = startX + i * (barW + barGap);
        const cx = x + barW * 0.5;
        const y = padT + plotH - bh;
        const fill = p.tps >= 95 ? '#22c55e' : p.tps >= 50 ? '#f59e0b' : '#f97316';
        return `<rect class="cv-speed-hit cv-bar-rect" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW}" height="${bh}" rx="2.8" fill="${fill}" opacity="${i === pts.length - 1 ? '1' : '0.78'}" data-pt-idx="${p.idx}" data-pt-tps="${p.tps}" data-pt-ttft="${esc(fmtSecShort(p.ttftMs))}" data-pt-dur="${esc(fmtDurationZh(p.durationMs ?? p.streamingMs))}" data-pt-out="${esc(fmtNum(p.outputTokens))}" data-pt-clock="${esc(fmtClock(p.timestampMs))}" data-pt-x="${cx.toFixed(1)}" data-pt-y="${y.toFixed(1)}" />`;
      })
      .join('');

    const avgY = padT + plotH - (avgTps / yCeiling) * plotH;
    return `
      <div class="cv-speed-chart-wrap" data-speed-interactive="1" data-vb-w="${w}" data-vb-h="${h}">
        <svg class="cv-svg-chart" style="height:${h}px;" viewBox="0 0 ${w} ${h}">
          <line x1="${padL}" y1="${padT}" x2="${w - padR}" y2="${padT}" stroke="${gridCol}" stroke-width="1" />
          <line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" stroke="${gridCol}" stroke-width="1" />
          <line x1="${padL}" y1="${avgY.toFixed(1)}" x2="${w - padR}" y2="${avgY.toFixed(1)}" stroke="rgba(251,191,36,0.48)" stroke-width="1" stroke-dasharray="3 3" />
          <line class="cv-crosshair" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="${isDark ? 'rgba(148,187,255,0.42)' : 'rgba(59,130,246,0.38)'}" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
          <text x="${padL - 5}" y="${padT + 3}" text-anchor="end" fill="${lblCol}" font-size="8.5">${yCeiling}</text>
          <text x="${padL - 5}" y="${avgY + 3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${avgTps}</text>
          <text x="${padL - 5}" y="${padT + plotH + 2}" text-anchor="end" fill="${lblCol}" font-size="8.5">0</text>
          ${bars}
        </svg>
        <div class="cv-speed-tip" style="display:none;"></div>
      </div>
      <div class="cv-chart-foot">
        <span>${esc(cdpT(`悬停柱体查看各轮速率 · 均值 ${avgTps} tok/s`, `Hover bars for turn speed · Avg ${avgTps} tok/s`))}</span>
        <span>${esc(cdpT(`谷值 ${minTps} / 峰值 ${maxTps} tok/s`, `Min ${minTps} / Peak ${maxTps} tok/s`))}</span>
      </div>
    `;
  }

  // 默认：平滑折线 + 渐变面积趋势图 + 实时交互式悬浮准星气泡
  const coords = pts.map((p, i) => {
    const x = pts.length === 1 ? padL + plotW * 0.5 : padL + (i / (pts.length - 1)) * plotW;
    const y = padT + plotH - (p.tps / yCeiling) * plotH;
    return { x, y, p };
  });

  let lineD = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.max(padT, Math.min(padT + plotH, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.max(padT, Math.min(padT + plotH, p2.y - (p3.y - p1.y) / 6));
    lineD += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }

  const baseLineY = padT + plotH;
  const areaD = `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${baseLineY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${baseLineY.toFixed(1)} Z`;
  const avgY = padT + plotH - (avgTps / yCeiling) * plotH;

  const dots = coords
    .map(({ x, y, p }, idx) => {
      const isLast = idx === coords.length - 1;
      const col = p.tps >= 95 ? '#22c55e' : p.tps >= 50 ? '#f59e0b' : '#f97316';
      const dataAttrs = `data-pt-idx="${p.idx}" data-pt-tps="${p.tps}" data-pt-ttft="${esc(fmtSecShort(p.ttftMs))}" data-pt-dur="${esc(fmtDurationZh(p.durationMs ?? p.streamingMs))}" data-pt-out="${esc(fmtNum(p.outputTokens))}" data-pt-clock="${esc(fmtClock(p.timestampMs))}" data-pt-x="${x.toFixed(1)}" data-pt-y="${y.toFixed(1)}"`;
      return isLast
        ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="${col}" opacity="0.22" /><circle class="cv-speed-hit cv-dot-pt" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="${col}" stroke="${isDark ? '#12141b' : '#ffffff'}" stroke-width="1.5" ${dataAttrs} />`
        : `<circle class="cv-speed-hit cv-dot-pt" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="${col}" stroke="${isDark ? '#12141b' : '#ffffff'}" stroke-width="1" ${dataAttrs} />`;
    })
    .join('');

  const last = coords[coords.length - 1];
  const lastTagX = Math.min(w - padR - 4, Math.max(padL + 26, last.x));
  const lastTagY = Math.max(padT + 9, last.y - 8);

  return `
    <div class="cv-speed-chart-wrap" data-speed-interactive="1" data-vb-w="${w}" data-vb-h="${h}">
      <svg class="cv-svg-chart" style="height:${h}px;" viewBox="0 0 ${w} ${h}">
        <defs>
          <linearGradient id="cvSpeedAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#f59e0b" stop-opacity="${isDark ? '0.32' : '0.26'}" />
            <stop offset="100%" stop-color="#f59e0b" stop-opacity="0.01" />
          </linearGradient>
          <linearGradient id="cvSpeedLineGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#38bdf8" />
            <stop offset="50%" stop-color="#f59e0b" />
            <stop offset="100%" stop-color="#22c55e" />
          </linearGradient>
        </defs>
        <line x1="${padL}" y1="${padT}" x2="${w - padR}" y2="${padT}" stroke="${gridCol}" stroke-width="1" />
        <line x1="${padL}" y1="${padT + plotH * 0.5}" x2="${w - padR}" y2="${padT + plotH * 0.5}" stroke="${gridCol}" stroke-width="1" />
        <line x1="${padL}" y1="${baseLineY}" x2="${w - padR}" y2="${baseLineY}" stroke="${gridCol}" stroke-width="1" />
        <line x1="${padL}" y1="${avgY.toFixed(1)}" x2="${w - padR}" y2="${avgY.toFixed(1)}" stroke="rgba(251,191,36,0.52)" stroke-width="1" stroke-dasharray="3 3" />
        <line class="cv-crosshair" x1="0" y1="${padT}" x2="0" y2="${baseLineY}" stroke="${isDark ? 'rgba(148,187,255,0.45)' : 'rgba(59,130,246,0.42)'}" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
        <text x="${padL - 5}" y="${padT + 3}" text-anchor="end" fill="${lblCol}" font-size="8.5">${yCeiling}</text>
        <text x="${padL - 5}" y="${avgY + 3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${avgTps}</text>
        <text x="${padL - 5}" y="${baseLineY + 2}" text-anchor="end" fill="${lblCol}" font-size="8.5">0</text>
        ${pts.length > 1 ? `<path d="${areaD}" fill="url(#cvSpeedAreaGrad)" />` : ''}
        ${pts.length > 1 ? `<path d="${lineD}" fill="none" stroke="url(#cvSpeedLineGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />` : ''}
        ${dots}
        <text x="${lastTagX.toFixed(1)}" y="${lastTagY.toFixed(1)}" text-anchor="end" fill="${isDark ? '#fde68a' : '#b45309'}" font-size="8.5" font-weight="700">${last.p.tps} t/s</text>
        <text x="${padL}" y="${h - 3}" fill="${lblCol}" font-size="8">#${pts[0].idx}</text>
        <text x="${w - padR}" y="${h - 3}" text-anchor="end" fill="${lblCol}" font-size="8">#${pts[pts.length - 1].idx}</text>
      </svg>
      <div class="cv-speed-tip" style="display:none;"></div>
    </div>
    <div class="cv-chart-foot">
      <span>${esc(cdpT(`移动鼠标悬浮追踪各轮速率 · 均值 ${avgTps} tok/s`, `Hover to inspect turn speed · Avg ${avgTps} tok/s`))}</span>
      <span>${esc(cdpT(`谷值 ${minTps} / 峰值 ${maxTps} tok/s`, `Min ${minTps} / Peak ${maxTps} tok/s`))}</span>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// 图表 3：当前会话时段自适应热力图（仅展示会话真实时间段，支持 Token / 请求 / 费用）
// ---------------------------------------------------------------------------
interface SessionHeatSlot {
  startMs: number;
  endMs: number;
  tokens: number;
  requests: number;
  costUsd: number;
}

interface HeatBucketSpec {
  colStepMs: number;
  rows: number;
  unitText: string;
  rowLabels: Array<{ row: number; text: string }>;
  formatColAxis: (ms: number) => string;
  formatSlotRange: (sMs: number, eMs: number) => string;
}

function buildSessionHeatmapHtml(
  turns: SessionTurnPoint[],
  metric: HeatmapMetric,
  isDark: boolean,
  themeMode: PrismThemeMode = 'host'
): { html: string; rangeLabel: string; spanText: string; unitText: string } {
  // 空格子按主题匹配独立底色与细描边，避免在浅/暗主题卡片底色上融色隐形
  const themePop = themeMode !== 'host' ? getPrismThemeSpec(themeMode).popover : undefined;
  const emptyBg = themePop?.heatEmptyBg ?? (isDark ? '#23283a' : '#e5eaf2');
  const emptyBorder = themePop?.heatEmptyBorder ?? (isDark ? 'rgba(148, 163, 184, 0.20)' : 'rgba(100, 116, 139, 0.24)');
  const activeBorder = isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(79, 70, 229, 0.16)';
  const palette = isDark
    ? [emptyBg, '#312e81', '#4338ca', '#6366f1', '#818cf8']
    : [emptyBg, '#c7d2fe', '#a5b4fc', '#7c8cf8', '#4f46e5'];

  const dated = turns.filter((t) => typeof t.timestampMs === 'number' && t.timestampMs > 0);
  if (dated.length === 0) {
    return {
      html: `<div class="cv-empty">${esc(cdpT('当前会话尚无带时间戳的请求记录', 'No timestamped requests in this chat yet'))}</div>`,
      rangeLabel: cdpT('当前会话', 'Current chat'),
      spanText: '',
      unitText: ''
    };
  }

  const tsList = dated.map((t) => t.timestampMs as number);
  const minTs = Math.min(...tsList);
  const maxTs = Math.max(...tsList);
  const rawSpanMs = Math.max(1_000, maxTs - minTs);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const fmtHM = (ms: number) => {
    const d = new Date(ms);
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  };
  const fmtHMS = (sMs: number, eMs: number) => {
    const s = new Date(sMs);
    const e = new Date(eMs);
    return `${pad2(s.getHours())}:${pad2(s.getMinutes())}:${pad2(s.getSeconds())}-${pad2(e.getMinutes())}:${pad2(e.getSeconds())}`;
  };
  const fmtDateHM = (sMs: number, eMs: number) => {
    const s = new Date(sMs);
    const e = new Date(eMs);
    return `${s.getMonth() + 1}/${s.getDate()} ${pad2(s.getHours())}:${pad2(s.getMinutes())}-${pad2(e.getHours())}:${pad2(e.getMinutes())}`;
  };

  // 多档精细人类时间步长：始终自动挑选让真实列数接近 28~44 列的最佳档位，完整铺满卡片宽度
  const specs: HeatBucketSpec[] = [
    {
      colStepMs: 10_000,
      rows: 5,
      unitText: cdpT('2秒/格', '2s/cell'),
      rowLabels: [{ row: 0, text: '+0s' }, { row: 2, text: '+4s' }, { row: 4, text: '+8s' }],
      formatColAxis: fmtHM,
      formatSlotRange: fmtHMS
    },
    {
      colStepMs: 30_000,
      rows: 5,
      unitText: cdpT('6秒/格', '6s/cell'),
      rowLabels: [{ row: 0, text: '+0s' }, { row: 2, text: '+12s' }, { row: 4, text: '+24s' }],
      formatColAxis: fmtHM,
      formatSlotRange: fmtHMS
    },
    {
      colStepMs: 60_000,
      rows: 4,
      unitText: cdpT('15秒/格', '15s/cell'),
      rowLabels: [{ row: 0, text: ':00' }, { row: 2, text: ':30' }, { row: 3, text: ':45' }],
      formatColAxis: fmtHM,
      formatSlotRange: fmtHMS
    },
    {
      colStepMs: 2 * 60_000,
      rows: 4,
      unitText: cdpT('30秒/格', '30s/cell'),
      rowLabels: [{ row: 0, text: '+0s' }, { row: 2, text: cdpT('+1分', '+1m') }, { row: 3, text: '+90s' }],
      formatColAxis: fmtHM,
      formatSlotRange: fmtHMS
    },
    {
      colStepMs: 5 * 60_000,
      rows: 5,
      unitText: cdpT('1分钟/格', '1m/cell'),
      rowLabels: [{ row: 0, text: cdpT('+0分', '+0m') }, { row: 2, text: cdpT('+2分', '+2m') }, { row: 4, text: cdpT('+4分', '+4m') }],
      formatColAxis: fmtHM,
      formatSlotRange: fmtDateHM
    },
    {
      colStepMs: 10 * 60_000,
      rows: 5,
      unitText: cdpT('2分钟/格', '2m/cell'),
      rowLabels: [{ row: 0, text: cdpT('+0分', '+0m') }, { row: 2, text: cdpT('+4分', '+4m') }, { row: 4, text: cdpT('+8分', '+8m') }],
      formatColAxis: fmtHM,
      formatSlotRange: fmtDateHM
    },
    {
      colStepMs: 15 * 60_000,
      rows: 5,
      unitText: cdpT('3分钟/格', '3m/cell'),
      rowLabels: [{ row: 0, text: cdpT('+0分', '+0m') }, { row: 2, text: cdpT('+6分', '+6m') }, { row: 4, text: cdpT('+12分', '+12m') }],
      formatColAxis: fmtHM,
      formatSlotRange: fmtDateHM
    },
    {
      colStepMs: 30 * 60_000,
      rows: 6,
      unitText: cdpT('5分钟/格', '5m/cell'),
      rowLabels: [{ row: 0, text: cdpT('+0分', '+0m') }, { row: 2, text: cdpT('+10分', '+10m') }, { row: 4, text: cdpT('+20分', '+20m') }],
      formatColAxis: fmtHM,
      formatSlotRange: fmtDateHM
    },
    {
      colStepMs: 60 * 60_000,
      rows: 6,
      unitText: cdpT('10分钟/格', '10m/cell'),
      rowLabels: [{ row: 0, text: ':00' }, { row: 2, text: ':20' }, { row: 4, text: ':40' }],
      formatColAxis: (ms) => {
        const d = new Date(ms);
        return cdpT(`${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}时`, `${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}h`);
      },
      formatSlotRange: fmtDateHM
    },
    {
      colStepMs: 2 * 60 * 60_000,
      rows: 4,
      unitText: cdpT('30分钟/格', '30m/cell'),
      rowLabels: [{ row: 0, text: cdpT('+0分', '+0m') }, { row: 2, text: cdpT('+1时', '+1h') }, { row: 3, text: cdpT('+90分', '+90m') }],
      formatColAxis: (ms) => {
        const d = new Date(ms);
        return cdpT(`${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}时`, `${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}h`);
      },
      formatSlotRange: fmtDateHM
    },
    {
      colStepMs: 6 * 60 * 60_000,
      rows: 6,
      unitText: cdpT('1小时/格', '1h/cell'),
      rowLabels: [{ row: 0, text: cdpT('+0时', '+0h') }, { row: 2, text: cdpT('+2时', '+2h') }, { row: 4, text: cdpT('+4时', '+4h') }],
      formatColAxis: (ms) => {
        const d = new Date(ms);
        return cdpT(`${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}时`, `${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}h`);
      },
      formatSlotRange: fmtDateHM
    },
    {
      colStepMs: 86_400_000,
      rows: 6,
      unitText: cdpT('4小时/格', '4h/cell'),
      rowLabels: [{ row: 0, text: cdpT('00时', '00h') }, { row: 2, text: cdpT('08时', '08h') }, { row: 4, text: cdpT('16时', '16h') }],
      formatColAxis: (ms) => {
        const d = new Date(ms);
        return `${d.getMonth() + 1}/${d.getDate()}`;
      },
      formatSlotRange: fmtDateHM
    }
  ];

  const maxCols = 38;
  const alignStart = (ts: number, stepMs: number): number => {
    if (stepMs === 86_400_000) {
      const d0 = new Date(ts);
      d0.setHours(0, 0, 0, 0);
      return d0.getTime();
    }
    return Math.floor(ts / stepMs) * stepMs;
  };

  let picked = specs[specs.length - 1];
  for (const sp of specs) {
    const st0 = alignStart(minTs, sp.colStepMs);
    const cols = Math.floor((maxTs - st0) / sp.colStepMs) + 1;
    if (cols <= maxCols) {
      picked = sp;
      break;
    }
  }

  const { colStepMs, rows, unitText, rowLabels, formatColAxis, formatSlotRange } = picked;
  const slotStepMs = colStepMs / rows;
  let alignedStartMs = alignStart(minTs, colStepMs);
  let colCount = Math.floor((maxTs - alignedStartMs) / colStepMs) + 1;
  if (colCount > maxCols) {
    alignedStartMs = alignedStartMs + (colCount - maxCols) * colStepMs;
    colCount = maxCols;
  }

  const slots: SessionHeatSlot[] = Array.from({ length: colCount * rows }, (_, idx) => {
    const c = Math.floor(idx / rows);
    const r = idx % rows;
    const sMs = alignedStartMs + c * colStepMs + r * slotStepMs;
    return { startMs: sMs, endMs: sMs + slotStepMs, tokens: 0, requests: 0, costUsd: 0 };
  });

  for (const t of dated) {
    const ts = t.timestampMs as number;
    const offset = ts - alignedStartMs;
    if (offset < 0) continue;
    const col = Math.floor(offset / colStepMs);
    if (col < 0 || col >= colCount) continue;
    const row = Math.min(rows - 1, Math.floor((offset - col * colStepMs) / slotStepMs));
    const slot = slots[col * rows + row];
    if (!slot) continue;
    slot.requests += 1;
    slot.tokens += t.inputTokens + t.cacheReadTokens + t.outputTokens;
    slot.costUsd += t.costUsd;
  }

  const getVal = (sl: SessionHeatSlot): number => {
    if (metric === 'requests') return sl.requests;
    if (metric === 'cost') return sl.costUsd;
    return sl.tokens;
  };
  const activeSlots = slots.filter((sl) => sl.requests > 0);
  const maxVal = activeSlots.length > 0 ? Math.max(...activeSlots.map(getVal), 0.0001) : 1;

  // 彻底铺满卡片 100% 宽度（522px）：列宽自适应铺满绝不截断，彻底消灭右侧大片空白
  const leftAxisW = 30;
  const gap = 3;
  const svgW = 524;
  const targetPlotW = svgW - leftAxisW - 2;
  const cellW = (targetPlotW - gap * Math.max(0, colCount - 1)) / Math.max(1, colCount);
  const cellH = Math.max(9.5, Math.min(12.5, cellW * 0.68));
  const stepX = cellW + gap;
  const stepY = cellH + gap;
  const topAxisH = 14;
  const svgH = topAxisH + rows * stepY + 1;
  const lblCol = isDark ? '#7c8496' : '#94a3b8';

  // 顶部时间刻度（均匀铺满整行，末列右对齐防裁切）
  const maxLabels = colStepMs >= 3_600_000 ? 6 : 8;
  const labelStride = Math.max(2, Math.ceil(colCount / maxLabels));
  const colAxisSvg: string[] = [];
  let lastAxisText = '';
  let lastAxisCol = -99;
  for (let c = 0; c < colCount; c++) {
    const isLast = c === colCount - 1;
    if (c % labelStride !== 0 && !isLast) continue;
    if (isLast && c - lastAxisCol < Math.max(2, Math.floor(labelStride * 0.55))) continue;
    const txt = formatColAxis(alignedStartMs + c * colStepMs);
    if (txt === lastAxisText && !isLast) continue;
    lastAxisText = txt;
    lastAxisCol = c;
    const tx = isLast ? leftAxisW + colCount * stepX - gap : leftAxisW + c * stepX;
    const anchor = isLast ? 'end' : 'start';
    colAxisSvg.push(
      `<text x="${tx.toFixed(1)}" y="10.5" text-anchor="${anchor}" fill="${lblCol}" font-size="8.5">${esc(txt)}</text>`
    );
  }

  const rowAxisSvg = rowLabels
    .map(
      (rl) =>
        `<text x="0" y="${(topAxisH + rl.row * stepY + cellH - 2).toFixed(1)}" fill="${lblCol}" font-size="8.5">${esc(rl.text)}</text>`
    )
    .join('');

  const rects: string[] = [];
  for (let c = 0; c < colCount; c++) {
    for (let r = 0; r < rows; r++) {
      const sl = slots[c * rows + r];
      const v = getVal(sl);
      let lvl = 0;
      if (v > 0) {
        const ratio = v / maxVal;
        lvl = ratio > 0.72 ? 4 : ratio > 0.44 ? 3 : ratio > 0.18 ? 2 : 1;
      }
      const x = leftAxisW + c * stepX;
      const y = topAxisH + r * stepY;
      const tip =
        sl.requests > 0
          ? cdpT(
              `${formatSlotRange(sl.startMs, sl.endMs)} · ${sl.requests} 次请求 · Token ${fmtNum(sl.tokens)} · 估 ${fmtCost(sl.costUsd, true)}`,
              `${formatSlotRange(sl.startMs, sl.endMs)} · ${sl.requests} reqs · Tokens ${fmtNum(sl.tokens)} · Est ${fmtCost(sl.costUsd, true)}`
            )
          : cdpT(`${formatSlotRange(sl.startMs, sl.endMs)} · 无请求`, `${formatSlotRange(sl.startMs, sl.endMs)} · No requests`);
      const isEmpty = lvl === 0;
      const inset = isEmpty ? 0.4 : 0;
      const rx = (x + inset).toFixed(1);
      const ry = (y + inset).toFixed(1);
      const rw = Math.max(1, cellW - inset * 2).toFixed(1);
      const rh = Math.max(1, cellH - inset * 2).toFixed(1);
      const stroke = isEmpty ? emptyBorder : activeBorder;
      const strokeW = isEmpty ? '0.8' : '0.5';
      rects.push(
        `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="3" fill="${palette[lvl]}" stroke="${stroke}" stroke-width="${strokeW}" vector-effect="non-scaling-stroke"><title>${esc(tip)}</title></rect>`
      );
    }
  }

  const legendSquares = palette
    .map((col, idx) =>
      `<span class="cv-hm-sq${idx === 0 ? ' is-empty' : ''}" style="background:${col};${idx === 0 ? `border:1px solid ${emptyBorder};` : ''}"></span>`
    )
    .join('');
  const rangeLabel = fmtShortTimeRange(minTs, maxTs);
  const spanText = fmtSpanLabel(rawSpanMs);

  const html = `
    <div class="cv-hm-wrap">
      <svg class="cv-hm-svg" style="width:100%;max-width:100%;" viewBox="0 0 ${svgW} ${svgH.toFixed(0)}" preserveAspectRatio="none">
        ${colAxisSvg.join('')}
        ${rowAxisSvg}
        ${rects.join('')}
      </svg>
    </div>
    <div class="cv-hm-legend">
      <span class="cv-lbl">${esc(cdpT(`活跃 ${activeSlots.length} 个时段 · 持续 ${spanText}（${unitText}）`, `${activeSlots.length} active slots · Span ${spanText} (${unitText})`))}</span>
      <span class="cv-hm-scale"><span>${esc(cdpT('少', 'Less'))}</span>${legendSquares}<span>${esc(cdpT('多', 'More'))}</span></span>
    </div>
  `;
  return { html, rangeLabel, spanText, unitText };
}

// ---------------------------------------------------------------------------
// 三个独立专属弹框正文渲染
// ---------------------------------------------------------------------------
function renderContextPopHtml(st: PopoverRenderState): string {
  const nowMs = st.nowMs ?? Date.now();
  const s = st.session;
  const used = s?.contextUsedTokens ?? 0;
  const max = s?.contextMaxTokens ?? 0;
  const pct = s?.contextUsagePercent ?? 0;
  const effectivePct = resolveEffectiveContextUsagePercent(s, st.contextXray, {
    contextXrayEnabled: st.contextXrayEnabled
  });
  const nearObservedCeiling =
    st.contextXrayEnabled !== false &&
    effectivePct - pct >= 5 &&
    effectivePct >= 80 &&
    Boolean(st.contextXray?.observedCeilingTokens);
  const rem = Math.max(0, max - used);
  const freshTok = s?.totalInputTokens ?? 0;
  const cacheTok = s?.totalCacheReadTokens ?? 0;
  const outTok = s?.totalOutputTokens ?? 0;
  const sessionTotal = freshTok + cacheTok + outTok;
  const turns = s?.recentTurns ?? [];
  const latestTurn = turns.length > 0 ? turns[turns.length - 1] : null;
  const cats = s?.categories ?? [];
  const catSum = cats.reduce((acc, c) => acc + c.tokens, 0) || used || 1;
  const showCompact = max > 0 && effectivePct >= 80;

  const posDeltas = turns.filter((t) => t.deltaTokens > 0).map((t) => t.deltaTokens);
  const avgStepGrow = posDeltas.length > 0 ? posDeltas.reduce((a, b) => a + b, 0) / posDeltas.length : 0;
  const safeCap = max * 0.8;
  const capTag = '80%';
  const etaTxt =
    max <= 0
      ? ''
      : nearObservedCeiling
        ? cdpT(`逼近实测压缩线 ~${fmtNum(st.contextXray!.observedCeilingTokens)}（${Math.round(effectivePct)}%）`, `Near observed compact ceiling ~${fmtNum(st.contextXray!.observedCeilingTokens)} (${Math.round(effectivePct)}%)`)
        : used >= safeCap
          ? cdpT('已超 80% 警戒线', 'Over 80% threshold')
          : avgStepGrow > 500
            ? cdpT(`距 ${capTag} 约 ~${Math.max(1, Math.floor((safeCap - used) / avgStepGrow))} 轮`, `~${Math.max(1, Math.floor((safeCap - used) / avgStepGrow))} turns to ${capTag}`)
            : cdpT(`距 ${capTag} 尚余 ${fmtNum(safeCap - used)}`, `${fmtNum(safeCap - used)} left to ${capTag}`);

  const uncachedPromptEq = freshTok + cacheTok;
  const cacheSavePct = uncachedPromptEq > 0 ? Math.round(((cacheTok * 0.9) / uncachedPromptEq) * 100) : 0;
  const estSavedUsd =
    s && s.estimatedCostUsd > 0 && cacheSavePct > 0
      ? s.estimatedCostUsd * (cacheSavePct / Math.max(12, 100 - cacheSavePct))
      : 0;

  const statusMeta =
    !s || max <= 0
      ? { cls: '', txt: cdpT('读取中', 'Loading') }
      : s.compactingInProgress
        ? { cls: 'is-warn', txt: cdpT('压缩中…', 'Compacting...') }
        : effectivePct >= 80
          ? { cls: 'is-danger', txt: nearObservedCeiling ? cdpT('逼近压缩线', 'Near Compact') : cdpT('临界警戒', 'Critical') }
          : effectivePct >= 60
            ? { cls: 'is-warn', txt: cdpT('水位偏高', 'Elevated') }
            : { cls: 'is-ok', txt: cdpT('充裕', 'Healthy') };

  const mainSegsHtml =
    cats.length > 0 && max > 0
      ? cats
          .map((c, idx) => {
            const wPct = Math.max(0.8, Math.min(100, (c.tokens / max) * 100));
            return `<span class="cv-seg-bar" style="width:${wPct.toFixed(2)}%;background:${CAT_COLORS[idx % CAT_COLORS.length]}" title="${esc(c.label)}: ${fmtNum(c.tokens)} (${c.percent}%)"></span>`;
          })
          .join('')
      : `<span class="cv-seg-bar" style="width:${Math.min(100, pct).toFixed(1)}%;background:${pct >= 80 ? '#f43f5e' : pct >= 60 ? '#f59e0b' : 'linear-gradient(90deg,#14b8a6,#38bdf8)'}"></span>`;

  const cacheBase = Math.max(1, freshTok + cacheTok + outTok);
  const subSegsHtml =
    st.subTrack === 'comp'
      ? cats.length > 0
        ? cats
            .map((c, idx) => {
              const wPct = Math.max(1.2, (c.tokens / catSum) * 100);
              return `<span class="cv-seg-bar" style="width:${wPct.toFixed(2)}%;background:${CAT_COLORS[idx % CAT_COLORS.length]}" title="${esc(c.label)}: ${fmtNum(c.tokens)}"></span>`;
            })
            .join('')
        : `<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>`
      : [
          { lbl: cdpT('新增输入', 'New Input'), val: freshTok, col: '#38bdf8' },
          { lbl: cdpT('缓存读取', 'Cache Read'), val: cacheTok, col: '#10b981' },
          { lbl: cdpT('模型输出', 'Output'), val: outTok, col: '#a78bfa' }
        ]
          .filter((x) => x.val > 0)
          .map(
            (x) =>
              `<span class="cv-seg-bar" style="width:${((x.val / cacheBase) * 100).toFixed(2)}%;background:${x.col}" title="${esc(x.lbl)}: ${fmtNum(x.val)}"></span>`
          )
          .join('') || `<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>`;

  const legendHtml =
    st.subTrack === 'comp'
      ? cats.length > 0
        ? cats
            .slice(0, 4)
            .map(
              (c, idx) =>
                `<span class="cv-legend-item"><span class="cv-dot" style="background:${CAT_COLORS[idx % CAT_COLORS.length]}"></span>${esc(c.label)} ${fmtNum(c.tokens)}</span>`
            )
            .join('')
        : `<span class="cv-legend-item">${esc(cdpT('等待会话产生上下文分类明细', 'Waiting for context category breakdown'))}</span>`
      : `
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>${esc(cdpT('新增', 'New'))} ${fmtNum(freshTok)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#10b981"></span>${esc(cdpT('缓读', 'Cache'))} ${fmtNum(cacheTok)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#a78bfa"></span>${esc(cdpT('输出', 'Out'))} ${fmtNum(outTok)}</span>
      `;

  const curLoc = getCdpLocale();
  const vizButtons = CONTEXT_VIZ_SPECS.map((spec) => {
    const locSpec = getContextVizLocalized(spec, curLoc);
    return `<button type="button" class="cv-viz-btn${spec.id === st.vizStyle ? ' is-active' : ''}" data-viz="${spec.id}" title="${esc(locSpec.label)}: ${esc(locSpec.desc)}">${esc(locSpec.short)}</button>`;
  }).join('');

  const cacheWinPill = (() => {
    if (st.cacheTtlEnabled === false || !s?.lastRequestAtMs) return '';
    const win = computeCacheWindowCountdown(s.lastRequestAtMs, nowMs);
    if (!win || !win.text) return '';
    return `<span class="cv-pill is-ok" data-cache-win-at="${s.lastRequestAtMs}" title="${esc(win.title)}">${esc(win.text)}</span>`;
  })();

  return `
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${renderPopSwitchBar('context')}
        <span class="cv-model-badge" title="${esc(st.modelLabel)}">${esc(st.modelLabel)}</span>
        ${s?.routedModel && s.routedModel !== st.modelLabel ? `<span class="cv-pill is-warn" title="${esc(cdpT(`后台实际路由模型：${s.routedModel}（与界面所选不同）`, `Backend routed model: ${s.routedModel} (differs from selected)`))}">⚡ ${esc(shortModel(s.routedModel))}</span>` : ''}
        <span class="cv-pill ${statusMeta.cls}">${esc(statusMeta.txt)}</span>
        ${cacheWinPill}
        ${(() => {
          const xr = st.contextXray;
          if (!xr) return '';
          const parts: string[] = [];
          const ttl = xr.cacheTtl;
          if (st.cacheTtlEnabled !== false) {
            const liveTtl = computeCacheTtlCountdown(ttl, nowMs);
            if (liveTtl && liveTtl.text) {
              const ttlDataAttrs =
                ttl.lastRequestAtMs && ttl.lastRequestAtMs > 0 && ttl.ttlSec > 0
                  ? ` data-cache-ttl-at="${ttl.lastRequestAtMs}" data-cache-ttl-sec="${ttl.ttlSec}" data-cache-ttl-family="${esc(ttl.modelFamily)}"`
                  : '';
              parts.push(
                `<span class="cv-pill ${liveTtl.cls}"${ttlDataAttrs} title="${esc(liveTtl.title)}">${esc(liveTtl.text)}</span>`
              );
            }
          }
          if (st.contextXrayEnabled !== false && (xr.pollutionTier === 'heavy' || xr.pollutionTier === 'polluted')) {
            parts.push(`<span class="cv-pill is-danger" title="${esc(xr.pollutionReason)}">${esc(xr.pollutionTier === 'polluted' ? cdpT('重度污染', 'Polluted') : cdpT('压缩偏高', 'Heavy Compaction'))}</span>`);
          }
          return parts.join('');
        })()}
        ${s && s.compactionCount > 0 ? `<span class="cv-pill is-warn" title="${esc(cdpT(`本会话累计已触发 ${s.compactionCount} 次上下文压缩`, `${s.compactionCount} context compactions in this chat`))}">${esc(cdpT(`压缩 ${s.compactionCount}`, `Compact ${s.compactionCount}`))}</span>` : ''}
        ${s?.contextEstimatedAfterCompaction ? `<span class="cv-pill is-ok" title="${esc(cdpT(`已依据静态基础上下文与压缩摘要长度实时更新（释放约 ${fmtNum(s.lastCompactionFreedTokens ?? 0)}），下轮对话自动校准`, `Live estimate from static base + summary (~${fmtNum(s.lastCompactionFreedTokens ?? 0)} freed); calibrates next turn`))}">${esc(cdpT('实时估算', 'Live Est.'))}</span>` : ''}
      </div>
      <div class="cv-top-acts">
        ${renderBarConfigTriggerBtn(st.barConfigOpen)}
        <button type="button" class="cv-icon-btn" data-act="refresh" title="${esc(cdpT('刷新数据', 'Refresh'))}">↻</button>
        ${st.effortSliderEnabled !== false ? `<button type="button" class="cv-icon-btn" data-act="open-lab" title="${esc(cdpT('打开 Model Lab 元素周期表', 'Open Model Lab'))}">✦</button>` : ''}
        <button type="button" class="cv-icon-btn" data-act="close" title="${esc(cdpT('收起', 'Close'))}">×</button>
      </div>
    </div>
    ${renderInlineBarConfigStrip(st.inlineBarItems, st.barConfigOpen)}

    <div class="cv-card">
      <div class="cv-ctx-grid">
        <div class="cv-viz-col">
          <div class="cviz-stage" data-viz-stage="1"></div>
        </div>
        <div class="cv-ctx-right">
          <div class="cv-nums-row">
            <div>
              <span class="cv-used-big">${max > 0 ? fmtNum(used) : '--'}</span>
              <span class="cv-limit-sub"> / ${max > 0 ? fmtNum(max) : '--'}</span>
            </div>
            ${
              showCompact
                ? `<div style="display:flex;gap:5px;align-items:center;">
                     <button type="button" class="cv-compact-btn" data-act="compact" title="${esc(cdpT(`上下文已达 ${capTag} 红线，安全发送 /compact 压缩（若输入框已有草稿不会覆盖）`, `Context reached ${capTag} threshold; safely run /compact (will not overwrite drafts)`))}">⚡ ${esc(cdpT('压缩', 'Compact'))}</button>
                     <button type="button" class="cv-compact-btn" data-act="handoff" title="${esc(cdpT('一键生成脱敏 Smart Handoff 交接包并复制到剪贴板，可新建对话无缝接力', 'Copy redacted Smart Handoff package to continue in a new chat'))}">📋 ${esc(cdpT('交接', 'Handoff'))}</button>
                   </div>`
                : `<span class="cv-eta-hint">${esc(s?.contextEstimatedAfterCompaction && (s.lastCompactionFreedTokens ?? 0) > 0 ? cdpT(`已释放 ~${fmtNum(s.lastCompactionFreedTokens ?? 0)} · 下轮校准`, `~${fmtNum(s.lastCompactionFreedTokens ?? 0)} freed · calibrates next turn`) : etaTxt)}</span>`
            }
          </div>
          <div class="cv-rem-line">
            <span>${max > 0 ? esc(cdpT(`已占 ${pct}% · 剩余 ${fmtNum(rem)}`, `${pct}% used · ${fmtNum(rem)} left`)) : esc(cdpT('当前会话上下文尚未就绪', 'Context metrics not ready yet'))}</span>
            ${showCompact ? `<span class="cv-eta-warn">${esc(etaTxt)}</span>` : ''}
          </div>
          ${st.compactNotice ? `<div class="cv-notice">${esc(st.compactNotice)}</div>` : ''}

          <div class="cv-track-head">
            <span class="cv-lbl">${esc(cdpT('双轨结构', 'Dual Track'))}</span>
            <div class="cv-seg">
              <button type="button" class="${st.subTrack === 'comp' ? 'is-active' : ''}" data-subtrack="comp">${esc(cdpT('已用构成', 'Breakdown'))}</button>
              <button type="button" class="${st.subTrack === 'cache' ? 'is-active' : ''}" data-subtrack="cache">${esc(cdpT('缓存结构', 'Cache Split'))}</button>
            </div>
          </div>
          <div class="cv-main-track" title="${esc(cdpT('主轨：当前占用占模型窗口上限比例（60% 偏高 / 80% 警戒）', 'Main track: usage vs model window (60% elevated / 80% critical)'))}">
            <div class="cv-zone-warn"></div>
            <div class="cv-zone-crit"></div>
            ${mainSegsHtml}
          </div>
          <div class="cv-sub-track" title="${esc(cdpT('副轨：内部构成放大至 100%', 'Sub track: internal composition scaled to 100%'))}">
            ${subSegsHtml}
          </div>
          <div class="cv-legend">${legendHtml}</div>
        </div>
      </div>
      <div class="cv-viz-bar" role="group" aria-label="${esc(cdpT('切换上下文占比样式', 'Switch context visualization style'))}">${vizButtons}</div>
    </div>

    <div class="cv-kpi-4">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">${esc(cdpT('缓存命中', 'Cache Hit'))}</div>
        <div class="cv-kpi-val is-save">${s ? `${s.cacheHitRate}%` : '--'}</div>
        <div class="cv-kpi-sub">${esc(cdpT('缓读', 'Read'))} ${fmtNum(cacheTok)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">${esc(cdpT('本会话总计', 'Chat Total'))}</div>
        <div class="cv-kpi-val">${sessionTotal > 0 ? fmtNum(sessionTotal) : '--'}</div>
        <div class="cv-kpi-sub">${esc(cdpT('输出', 'Out'))} ${fmtNum(outTok)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">${esc(cdpT('流式 / 首字', 'TPS / TTFT'))}</div>
        <div class="cv-kpi-val is-speed">${s?.streamingTps ? `${s.streamingTps}` : '--'}</div>
        <div class="cv-kpi-sub">${s?.avgTtftMs ? `TTFT ${fmtSecShort(s.avgTtftMs)}` : 'tok/s'}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">${esc(cdpT('参考估算', 'Est. Cost'))}</div>
        <div class="cv-kpi-val">${s ? fmtCost(s.estimatedCostUsd) : '--'}</div>
        <div class="cv-kpi-sub">${estSavedUsd > 0.005 ? esc(cdpT(`缓存省 ${fmtCost(estSavedUsd)}`, `Saved ${fmtCost(estSavedUsd)}`)) : esc(cdpT('本地测算', 'Local est.'))}</div>
      </div>
    </div>

    <div class="cv-card cv-card-grow cv-trend-card">
      <div class="cv-sec-title">
        <span title="${esc(cdpT('展示每轮发送给模型的上下文体积变化：总量=累计上下文体积，单轮增量=每轮净增减（绿色表示压缩释放）', 'Per-turn context trajectory: Total = cumulative tokens, Delta = net per-turn change (green = compaction)'))}">${esc(cdpT('每轮上下文变化', 'Context Trend per Turn'))}</span>
        <div class="cv-seg">
          <button type="button" class="${st.trendMode === 'total' ? 'is-active' : ''}" data-trend="total">${esc(cdpT('每轮总量', 'Total'))}</button>
          <button type="button" class="${st.trendMode === 'delta' ? 'is-active' : ''}" data-trend="delta">${esc(cdpT('单轮增量', 'Delta'))}</button>
        </div>
      </div>
      ${buildContextTrendSvg(s, st.trendMode, st.isDark)}
    </div>

    ${
      latestTurn
        ? `
      <div class="cv-card">
        <div class="cv-sec-title" style="margin-bottom:4px;">
          <span>${esc(cdpT(`最新第 ${latestTurn.idx} 轮调用明细`, `Latest Turn #${latestTurn.idx} Details`))}</span>
          <span>${fmtClock(latestTurn.timestampMs)} · ${esc(shortModel(latestTurn.modelName !== 'Unknown' ? latestTurn.modelName : st.modelLabel))}</span>
        </div>
        <div class="cv-latest-grid">
          <div class="cv-latest-cell">
            <div class="cv-latest-k">${esc(cdpT('上下文增量', 'Context Delta'))}</div>
            <div class="cv-latest-v ${latestTurn.deltaTokens < 0 ? 'is-down' : 'is-up'}">${latestTurn.deltaTokens >= 0 ? '+' : ''}${fmtNum(latestTurn.deltaTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">${esc(cdpT('新增 / 缓读', 'New / Cache'))}</div>
            <div class="cv-latest-v">${fmtNum(latestTurn.inputTokens)} / ${fmtNum(latestTurn.cacheReadTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">${esc(cdpT('本轮产出', 'Turn Output'))}</div>
            <div class="cv-latest-v">${fmtNum(latestTurn.outputTokens)}${latestTurn.thinkingTokens > 0 ? esc(cdpT(` (思${fmtNum(latestTurn.thinkingTokens)})`, ` (think ${fmtNum(latestTurn.thinkingTokens)})`)) : ''}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">${esc(cdpT('速率 / 耗时', 'Speed / Time'))}</div>
            <div class="cv-latest-v">${latestTurn.tps ? `${latestTurn.tps} t/s` : '—'} · ${fmtSecShort(latestTurn.durationMs ?? latestTurn.streamingMs)}</div>
          </div>
        </div>
      </div>`
        : ''
    }
  `;
}

function renderSpeedPopHtml(st: PopoverRenderState): string {
  const s = st.session;
  const turns = s?.recentTurns ?? [];
  const avgTps = s?.streamingTps ?? null;
  const peakTps = s?.peakTps ?? null;
  const ttftMs = s?.avgTtftMs ?? null;
  const outTok = s?.totalOutputTokens ?? 0;
  const thinkTok = s?.totalThinkingTokens ?? 0;
  const respTok = Math.max(0, outTok - thinkTok);
  const outSum = Math.max(1, respTok + thinkTok);
  const respPct = Math.round((respTok / outSum) * 100);
  const thinkPct = 100 - respPct;

  const durSamples = turns.map((t) => t.durationMs ?? t.streamingMs).filter((d): d is number => Boolean(d && d > 0));
  const avgDurMs = durSamples.length > 0 ? Math.round(durSamples.reduce((a, b) => a + b, 0) / durSamples.length) : null;

  const speedTone =
    avgTps === null
      ? { cls: '', txt: cdpT('待生成', 'Idle') }
      : avgTps >= 95
        ? { cls: 'is-ok', txt: cdpT('极速流畅', 'Blazing') }
        : avgTps >= 50
          ? { cls: 'is-warn', txt: cdpT('高效稳健', 'Steady') }
          : { cls: 'is-danger', txt: cdpT('深度思考 / 偏慢', 'Deep Think / Slow') };

  const recentRows = [...turns].reverse().slice(0, 6);

  return `
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${renderPopSwitchBar('speed')}
        <span class="cv-model-badge">${esc(st.modelLabel)}</span>
        <span class="cv-pill ${speedTone.cls}">⚡ ${esc(speedTone.txt)}</span>
      </div>
      <div class="cv-top-acts">
        ${renderBarConfigTriggerBtn(st.barConfigOpen)}
        <button type="button" class="cv-icon-btn" data-act="refresh" title="${esc(cdpT('刷新速度数据', 'Refresh speed data'))}">↻</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="${esc(cdpT('收起', 'Close'))}">×</button>
      </div>
    </div>
    ${renderInlineBarConfigStrip(st.inlineBarItems, st.barConfigOpen)}

    <div class="cv-kpi-2" style="margin-bottom:7px;">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">${esc(cdpT('会话平均流式速率', 'Avg Streaming Speed'))}</div>
        <div class="cv-kpi-val is-speed">${avgTps !== null ? `${avgTps} tok/s` : '-- tok/s'}</div>
        <div class="cv-kpi-sub">${esc(cdpT(`基于 ${s?.generationCount ?? 0} 轮流式输出`, `Across ${s?.generationCount ?? 0} turns`))}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">${esc(cdpT('单轮峰值速率', 'Peak Turn Speed'))}</div>
        <div class="cv-kpi-val">${peakTps !== null ? `${peakTps} tok/s` : '-- tok/s'}</div>
        <div class="cv-kpi-sub">${esc(cdpT('最高纯流式吞吐', 'Highest streaming throughput'))}</div>
      </div>
    </div>

    <div class="cv-kpi-4">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">${esc(cdpT('平均首字', 'Avg TTFT'))}</div>
        <div class="cv-kpi-val">${fmtSecShort(ttftMs)}</div>
        <div class="cv-kpi-sub">${esc(cdpT('TTFT 响应', 'Time to first token'))}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">${esc(cdpT('平均总耗时', 'Avg Duration'))}</div>
        <div class="cv-kpi-val">${fmtSecShort(avgDurMs)}</div>
        <div class="cv-kpi-sub">${esc(cdpT('端到端单轮', 'End-to-end turn'))}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">${esc(cdpT('深度思考', 'Thinking'))}</div>
        <div class="cv-kpi-val">${thinkTok > 0 ? fmtNum(thinkTok) : '--'}</div>
        <div class="cv-kpi-sub">${esc(cdpT('占输出', 'Share'))} ${outTok > 0 ? `${thinkPct}%` : '--'}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">${esc(cdpT('有效轮次', 'Valid Turns'))}</div>
        <div class="cv-kpi-val">${turns.filter((t) => t.tps).length}/${s?.generationCount ?? 0}</div>
        <div class="cv-kpi-sub">${esc(cdpT('步数', 'Steps'))} ${s?.stepCount ?? 0}</div>
      </div>
    </div>

    <div class="cv-card">
      <div class="cv-sec-title">
        <span>${esc(cdpT('各轮吞吐速率走势', 'Throughput Trend'))}</span>
        <div class="cv-seg">
          <button type="button" class="${st.speedChart === 'line' ? 'is-active' : ''}" data-speedchart="line">${esc(cdpT('趋势图', 'Line'))}</button>
          <button type="button" class="${st.speedChart === 'bar' ? 'is-active' : ''}" data-speedchart="bar">${esc(cdpT('柱状图', 'Bar'))}</button>
        </div>
      </div>
      ${buildSpeedChartSvg(s, st.speedChart, st.isDark)}
      <div class="cv-sub-track" style="height:5px;margin-top:6px;">
        <span class="cv-seg-bar" style="width:${outTok > 0 ? respPct : 0}%;background:#38bdf8"></span>
        <span class="cv-seg-bar" style="width:${outTok > 0 ? thinkPct : 0}%;background:#f59e0b"></span>
      </div>
      <div class="cv-legend">
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>${esc(cdpT('正文响应', 'Answer'))} ${fmtNum(respTok)} (${outTok > 0 ? respPct : 0}%)</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>${esc(cdpT('深度思考', 'Thinking'))} ${fmtNum(thinkTok)} (${outTok > 0 ? thinkPct : 0}%)</span>
      </div>
    </div>

    <div class="cv-card cv-card-grow">
      <div class="cv-sec-title">
        <span>${esc(cdpT('逐轮性能明细', 'Per-Turn Performance'))}</span>
        <span>${esc(cdpT(`最新 ${recentRows.length} 轮`, `Last ${recentRows.length} turns`))}</span>
      </div>
      ${
        recentRows.length > 0
          ? `<div class="cv-speed-tbl-wrap">
              <table class="cv-tbl">
                <thead>
                  <tr>
                    <th>${esc(cdpT('时间', 'Time'))}</th>
                    <th>${esc(cdpT('轮次', 'Turn'))}</th>
                    <th>${esc(cdpT('模型', 'Model'))}</th>
                    <th class="r">${esc(cdpT('首字', 'TTFT'))}</th>
                    <th class="r">${esc(cdpT('耗时', 'Dur'))}</th>
                    <th class="r">${esc(cdpT('速率', 'TPS'))}</th>
                    <th class="r">${esc(cdpT('产出 / 增量', 'Out / Delta'))}</th>
                  </tr>
                </thead>
                <tbody>
                  ${recentRows
                    .map((r) => {
                      const dur = r.durationMs ?? r.streamingMs;
                      const durCls = !dur ? '' : dur >= 30_000 ? 'slow' : dur >= 10_000 ? 'mid' : 'fast';
                      const spCls = !r.tps ? '' : r.tps >= 95 ? 'fast' : r.tps >= 50 ? 'mid' : 'slow';
                      return `<tr>
                        <td class="mut">${fmtClock(r.timestampMs)}</td>
                        <td>#${r.idx}</td>
                        <td class="cv-mod-cell" title="${esc(r.modelName)}">${esc(shortModel(r.modelName))}</td>
                        <td class="r">${fmtSecShort(r.ttftMs)}</td>
                        <td class="r ${durCls}">${fmtSecShort(dur)}</td>
                        <td class="r ${spCls}">${r.tps ? `${r.tps} t/s` : '—'}</td>
                        <td class="r">${fmtNum(r.outputTokens)} / ${r.deltaTokens >= 0 ? '+' : ''}${fmtNum(r.deltaTokens)}</td>
                      </tr>`;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>`
          : `<div class="cv-empty">${esc(cdpT('尚无逐轮性能明细记录。', 'No per-turn performance records yet.'))}</div>`
      }
    </div>
  `;
}

function renderSessionBreakdownHtml(s: SessionMetrics | null, isDark: boolean): string {
  const used = s?.contextUsedTokens ?? 0;
  const freshTok = s?.totalInputTokens ?? 0;
  const cacheTok = s?.totalCacheReadTokens ?? 0;
  const outTok = s?.totalOutputTokens ?? 0;
  const thinkTok = s?.totalThinkingTokens ?? 0;
  const sessionTotal = freshTok + cacheTok + outTok;
  const cats = s?.categories ?? [];

  const uncachedPromptEq = freshTok + cacheTok;
  const cacheSavePct = uncachedPromptEq > 0 ? Math.round(((cacheTok * 0.9) / uncachedPromptEq) * 100) : 0;
  const estSavedUsd =
    s && s.estimatedCostUsd > 0 && cacheSavePct > 0
      ? s.estimatedCostUsd * (cacheSavePct / Math.max(12, 100 - cacheSavePct))
      : 0;

  const donutParts = [
    { lbl: cdpT('新增输入', 'New Input'), val: freshTok, col: '#38bdf8' },
    { lbl: cdpT('缓存读取', 'Cache Read'), val: cacheTok, col: '#10b981' },
    { lbl: cdpT('模型输出', 'Output'), val: outTok, col: '#a78bfa' }
  ];
  const donutTotal = Math.max(1, freshTok + cacheTok + outTok);
  const dr = 30;
  const dCirc = 2 * Math.PI * dr;
  let accFrac = 0;
  const donutRings = donutParts
    .map((p) => {
      if (p.val <= 0) return '';
      const frac = p.val / donutTotal;
      const dash = frac * dCirc;
      const offset = -accFrac * dCirc;
      accFrac += frac;
      return `<circle cx="38" cy="38" r="${dr}" fill="none" stroke="${p.col}" stroke-width="8.5" stroke-dasharray="${dash.toFixed(2)} ${(dCirc - dash).toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" transform="rotate(-90 38 38)" />`;
    })
    .join('');

  return `
    <div class="cv-session-stack">
      <div class="cv-card cv-session-summary">
        <div class="cv-sec-title">
          <span>${esc(cdpT('当前会话 Token 构成', 'Session Token Breakdown'))}</span>
          <span>${esc(cdpT('估', 'Est.'))} ${s ? fmtCost(s.estimatedCostUsd) : '$0.00'}</span>
        </div>
        <div class="cv-donut-head">
          <svg class="cv-donut-svg" viewBox="0 0 76 76" aria-hidden="true">
            <circle cx="38" cy="38" r="${dr}" fill="none" stroke="${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)'}" stroke-width="8.5" />
            ${donutRings}
            <text x="38" y="36" text-anchor="middle" fill="${isDark ? '#f1f5f9' : '#0f172a'}" font-size="11" font-weight="700">${sessionTotal > 0 ? fmtNum(sessionTotal) : '--'}</text>
            <text x="38" y="47" text-anchor="middle" fill="${isDark ? '#989fae' : '#64748b'}" font-size="7.5">${esc(cdpT('本会话', 'Session'))}</text>
          </svg>
          ${
            cacheTok > 0
              ? `<div class="cv-save-strip" title="${esc(cdpT(`提示词缓存命中率 ${s?.cacheHitRate ?? 0}%，省约 ${cacheSavePct}% 输入费${estSavedUsd > 0.005 ? `（≈ ${fmtCost(estSavedUsd)}）` : ''}`, `Prompt cache hit ${s?.cacheHitRate ?? 0}%, saving ~${cacheSavePct}% input cost${estSavedUsd > 0.005 ? ` (~${fmtCost(estSavedUsd)})` : ''}`))}">
                  <span class="cv-save-strip-main">✦ ${esc(cdpT(`缓存命中 ${s?.cacheHitRate ?? 0}%`, `Cache Hit ${s?.cacheHitRate ?? 0}%`))}</span>
                  <span class="cv-save-strip-sub">${esc(cdpT(`省约 ${cacheSavePct}% 输入费`, `Saves ~${cacheSavePct}% input`))}</span>
                  ${estSavedUsd > 0.005 ? `<span class="cv-save-strip-sub">${esc(cdpT(`约省 ${fmtCost(estSavedUsd)}`, `~${fmtCost(estSavedUsd)} saved`))}</span>` : ''}
                </div>`
              : `<div class="cv-save-strip is-muted">
                  <span class="cv-save-strip-main">${esc(cdpT('本会话尚未命中缓存', 'No cache hits yet'))}</span>
                  <span class="cv-save-strip-sub">${esc(cdpT(`累计 ${sessionTotal > 0 ? fmtNum(sessionTotal) : '0'} token`, `Total ${sessionTotal > 0 ? fmtNum(sessionTotal) : '0'} tokens`))}</span>
                </div>`
          }
        </div>
        <div class="cv-donut-metrics">
          ${donutParts
            .map(
              (p) => `
            <div class="cv-donut-cell">
              <div class="cv-legend-item"><span class="cv-dot" style="background:${p.col}"></span>${esc(p.lbl)}</div>
              <div class="cv-donut-cell-v"><strong>${fmtNum(p.val)}</strong> <span class="cv-lbl">(${sessionTotal > 0 ? Math.round((p.val / donutTotal) * 100) : 0}%)</span></div>
            </div>`
            )
            .join('')}
          <div class="cv-donut-cell">
            <div class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>${esc(cdpT('深度思考', 'Thinking'))}</div>
            <div class="cv-donut-cell-v"><strong>${fmtNum(thinkTok)}</strong></div>
          </div>
        </div>
      </div>

      <div class="cv-card cv-card-grow">
        <div class="cv-sec-title">
          <span>${esc(cdpT('上下文解剖台 · 分类清单', 'Context X-Ray · Categories'))}</span>
          <span>${cats.length > 0 ? esc(cdpT(`${cats.length} 类 · ${fmtNum(used)}`, `${cats.length} groups · ${fmtNum(used)}`)) : esc(cdpT('暂无明细', 'No data'))}</span>
        </div>
        ${
          cats.length > 0
            ? `<div class="cv-cat-list">${cats
                .map(
                  (c, idx) => `
                <div class="cv-cat-item">
                  <div class="cv-cat-head">
                    <span class="cv-legend-item cv-cat-name" style="color:${isDark ? '#e2e8f0' : '#1e293b'};" title="${esc(c.label)}">
                      <span class="cv-dot" style="background:${CAT_COLORS[idx % CAT_COLORS.length]}"></span>
                      <span class="cv-cat-lbl">${esc(c.label)}</span>
                    </span>
                    <span class="cv-cat-val"><strong>${fmtNum(c.tokens)}</strong> <span class="cv-lbl">(${c.percent}%)</span></span>
                  </div>
                  <div class="cv-bar-track">
                    <div class="cv-bar-fill" style="width:${Math.min(100, c.percent)}%;background:${CAT_COLORS[idx % CAT_COLORS.length]}"></div>
                  </div>
                  ${
                    c.children && c.children.length > 0
                      ? `<div class="cv-chips">${c.children
                          .slice(0, 6)
                          .map((ch) => `<span class="cv-chip">${esc(ch.label)} · ${fmtNum(ch.tokens)}</span>`)
                          .join('')}</div>`
                      : ''
                  }
                </div>`
                )
                .join('')}</div>`
            : `<div class="cv-empty">${esc(cdpT('当前会话尚未记录上下文分类拆解。', 'No context category breakdown recorded yet.'))}</div>`
        }
      </div>
    </div>
  `;
}

function fmtResetInfo(resetAtMs: number | null, resetTime: string | null): string {
  const ts = resetAtMs ?? (resetTime ? Date.parse(resetTime) : Number.NaN);
  if (!Number.isFinite(ts) || ts <= 0) return cdpT('重置时间待同步', 'Reset time syncing');
  const now = Date.now();
  const diff = ts - now;
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  const nowD = new Date(now);
  const sameDay =
    d.getFullYear() === nowD.getFullYear() &&
    d.getMonth() === nowD.getMonth() &&
    d.getDate() === nowD.getDate();
  const clockStr = sameDay
    ? `${pad(d.getHours())}:${pad(d.getMinutes())}`
    : `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

  if (diff <= 60_000) return cdpT(`即将重置 · ${clockStr}`, `Resetting soon · ${clockStr}`);
  const totalMin = Math.floor(diff / 60_000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  let rel = '';
  if (days > 0) rel = hours > 0 ? cdpT(`${days}天${hours}时后`, `in ${days}d ${hours}h`) : cdpT(`${days}天后`, `in ${days}d`);
  else if (hours > 0) rel = mins > 0 ? cdpT(`${hours}时${mins}分后`, `in ${hours}h ${mins}m`) : cdpT(`${hours}小时后`, `in ${hours}h`);
  else rel = cdpT(`${mins}分后`, `in ${mins}m`);
  return `${rel} · ${clockStr}`;
}

function pickQuotaWindowBuckets(
  groups: QuotaGroupItem[],
  modelHint: string
): { bucket5h: QuotaBucketItem | null; bucket7d: QuotaBucketItem | null } {
  const all: Array<{ bucket: QuotaBucketItem; groupName: string }> = [];
  for (const g of groups) {
    for (const b of g.buckets ?? []) {
      all.push({ bucket: b, groupName: g.displayName || '' });
    }
  }
  if (all.length === 0) return { bucket5h: null, bucket7d: null };

  const hintLower = (modelHint || '').toLowerCase();
  const isFamilyMatch = (item: { bucket: QuotaBucketItem; groupName: string }): boolean => {
    const text = `${item.groupName} ${item.bucket.bucketId} ${item.bucket.displayName}`.toLowerCase();
    const isClaudeHint = /(?<![a-z0-9])(?:claude|opus|sonnet|haiku)(?![a-z0-9])/.test(hintLower);
    const isGptHint = /(?<![a-z0-9])(?:gpt|oss|o3|o4)(?![a-z0-9])/.test(hintLower);
    const isGeminiHint =
      /(?<![a-z0-9])(?:gemini|neon|carbon|argon|hydrogen|helium|flash)(?![a-z0-9])/.test(hintLower) ||
      (/(?:(?<![a-z0-9])orchestrator(?![a-z0-9])|任务编排器|任務編排器|编排器|編排器)/.test(hintLower) && !isClaudeHint && !isGptHint);
    if (isClaudeHint && text.includes('claude')) return true;
    if (isGeminiHint && text.includes('gemini')) return true;
    if (isGptHint && text.includes('gpt')) return true;
    return false;
  };

  const selectBest = (re: RegExp): QuotaBucketItem | null => {
    const matched = all.filter((x) => re.test(`${x.bucket.window} ${x.bucket.bucketId} ${x.bucket.displayName}`));
    if (matched.length === 0) return null;
    const fam = matched.filter(isFamilyMatch);
    const pool = fam.length > 0 ? fam : matched;
    const stateSev = (s: QuotaBucketItem['state']): number =>
      s === 'exhausted' ? 0 : s === 'low' ? 1 : s === 'available' ? 2 : s === 'unknown' ? 3 : 4;
    pool.sort((a, b) => {
      const sevDiff = stateSev(a.bucket.state) - stateSev(b.bucket.state);
      if (sevDiff !== 0) return sevDiff;
      const aPct = typeof a.bucket.remainingPercent === 'number' && Number.isFinite(a.bucket.remainingPercent) ? a.bucket.remainingPercent : Number.POSITIVE_INFINITY;
      const bPct = typeof b.bucket.remainingPercent === 'number' && Number.isFinite(b.bucket.remainingPercent) ? b.bucket.remainingPercent : Number.POSITIVE_INFINITY;
      if (aPct !== bPct) return aPct - bPct;
      const aAmt = typeof a.bucket.remainingAmount === 'number' && Number.isFinite(a.bucket.remainingAmount) ? a.bucket.remainingAmount : Number.POSITIVE_INFINITY;
      const bAmt = typeof b.bucket.remainingAmount === 'number' && Number.isFinite(b.bucket.remainingAmount) ? b.bucket.remainingAmount : Number.POSITIVE_INFINITY;
      return aAmt - bAmt;
    });
    return pool[0].bucket;
  };

  return {
    bucket5h: selectBest(/5h|5\s*hour|five/i),
    bucket7d: selectBest(/week|7d|7\s*day/i)
  };
}

function renderQuotaWindowStripHtml(
  groups: QuotaGroupItem[],
  quotaState: string,
  modelHint: string,
  isDark: boolean
): string {
  const { bucket5h, bucket7d } = pickQuotaWindowBuckets(groups, modelHint);

  const renderTile = (title: string, badge: string, b: QuotaBucketItem | null): string => {
    if (!b) {
      const fallback = quotaState === 'no_permission'
        ? cdpT('无权限读取', 'No access')
        : quotaState === 'error'
          ? cdpT('暂未连接', 'Disconnected')
          : cdpT('同步中…', 'Syncing...');
      return `
        <div class="cv-qcard">
          <div class="cv-qcard-top">
            <span class="cv-qcard-lbl">${esc(title)} <span class="cv-qbadge">${badge}</span></span>
            <span class="cv-qcard-pct mut">--%</span>
          </div>
          <div class="cv-qtrack"><div class="cv-qfill" style="width:0%"></div></div>
          <div class="cv-qcard-reset">${esc(fallback)}</div>
        </div>
      `;
    }
    const hasPct = typeof b.remainingPercent === 'number' && Number.isFinite(b.remainingPercent);
    const hasAmt = typeof b.remainingAmount === 'number' && Number.isFinite(b.remainingAmount);
    if (!hasPct) {
      const resetTxt = fmtResetInfo(b.resetAtMs, b.resetTime);
      const countText = hasAmt
        ? cdpT(`剩余 ${b.remainingAmount}${b.amountUnit ? ` ${b.amountUnit}` : ''}`, `${b.remainingAmount}${b.amountUnit ? ` ${b.amountUnit}` : ''} left`)
        : cdpT('暂不可用', 'N/A');
      const countCls = hasAmt ? (b.remainingAmount! <= 0 ? 'is-danger' : 'is-ok') : 'mut';
      const fillWidth = hasAmt && b.remainingAmount! > 0 ? 100 : 0;
      const toneCol = hasAmt && b.remainingAmount! > 0 ? (isDark ? '#34d399' : '#10b981') : '#94a3b8';
      const subTxt = hasAmt
        ? `${cdpT('重置', 'Reset')} ${resetTxt}`
        : cdpT('配额信息暂不可用', 'Quota info unavailable');
      return `
        <div class="cv-qcard" title="${esc(subTxt)}">
          <div class="cv-qcard-top">
            <span class="cv-qcard-lbl">${esc(title)} <span class="cv-qbadge">${badge}</span></span>
            <span class="cv-qcard-pct ${countCls}">${esc(countText)}</span>
          </div>
          <div class="cv-qtrack"><div class="cv-qfill" style="width:${fillWidth}%;background:${toneCol};"></div></div>
          <div class="cv-qcard-reset">${esc(subTxt)}</div>
        </div>
      `;
    }
    const pct = Math.max(0, Math.min(100, b.remainingPercent!));
    const toneCol = pct <= 20 ? '#f43f5e' : pct <= 45 ? '#f59e0b' : isDark ? '#34d399' : '#10b981';
    const pctCls = pct <= 20 ? 'is-danger' : pct <= 45 ? 'is-warn' : 'is-ok';
    const resetTxt = fmtResetInfo(b.resetAtMs, b.resetTime);
    const paceTip =
      b.pacePercentPerHour !== null && b.pacePercentPerHour > 0
        ? cdpT(`当前消耗速率约 ${b.pacePercentPerHour.toFixed(1)}%/h`, `Current burn rate ~${b.pacePercentPerHour.toFixed(1)}%/h`)
        : cdpT(`${b.displayName || title} 剩余 ${pct}%`, `${b.displayName || title}: ${pct}% left`);
    return `
      <div class="cv-qcard" title="${esc(paceTip)}">
        <div class="cv-qcard-top">
          <span class="cv-qcard-lbl">${esc(title)} <span class="cv-qbadge">${badge}</span></span>
          <span class="cv-qcard-pct ${pctCls}">${pct.toFixed(pct % 1 === 0 ? 0 : 1)}%</span>
        </div>
        <div class="cv-qtrack">
          <div class="cv-qfill" style="width:${pct.toFixed(1)}%;background:${toneCol};"></div>
        </div>
        <div class="cv-qcard-reset">${esc(cdpT('重置', 'Reset'))} ${esc(resetTxt)}</div>
      </div>
    `;
  };

  return `
    <div class="cv-quota-2">
      ${renderTile(cdpT('5 小时额度', '5-Hour Quota'), '5h', bucket5h)}
      ${renderTile(cdpT('7 天额度', '7-Day Quota'), '7d', bucket7d)}
    </div>
  `;
}

function renderUsagePopHtml(st: PopoverRenderState): string {
  const s = st.session;
  const turns = s?.allTurns && s.allTurns.length > 0 ? s.allTurns : (s?.recentTurns ?? []);
  const orderedDesc = [...turns].reverse();

  const totalReqs = s?.generationCount ?? turns.length;
  const totalIn = s?.totalInputTokens ?? 0;
  const totalCache = s?.totalCacheReadTokens ?? 0;
  const totalOut = s?.totalOutputTokens ?? 0;
  const totalThink = s?.totalThinkingTokens ?? 0;
  const totalTok = totalIn + totalCache + totalOut;
  const totalHit = s?.cacheHitRate ?? 0;
  const totalCost = s?.estimatedCostUsd ?? 0;

  // 当前会话 3 格筛选卡统计（高缓存命中 ≥80% 与冷启动/低命中 <80% 严格加和守恒）
  let highReqs = 0;
  let highTok = 0;
  let highCost = 0;
  let lowReqs = 0;
  let lowTok = 0;
  let lowCost = 0;
  for (const t of turns) {
    const tk = t.inputTokens + t.cacheReadTokens + t.outputTokens;
    if (t.cacheHitRate >= 80) {
      highReqs += 1;
      highTok += tk;
      highCost += t.costUsd;
    } else {
      lowReqs += 1;
      lowTok += tk;
      lowCost += t.costUsd;
    }
  }

  const hm = buildSessionHeatmapHtml(turns, st.heatmapMetric, st.isDark, st.themeMode ?? 'host');

  const filteredRows =
    st.usageFilter === 'high_cache'
      ? orderedDesc.filter((r) => r.cacheHitRate >= 80)
      : st.usageFilter === 'low_cache'
        ? orderedDesc.filter((r) => r.cacheHitRate < 80)
        : orderedDesc;

  const tableRowsHtml =
    filteredRows.length > 0
      ? filteredRows
          .slice(0, 100)
          .map((r) => {
            const dur = r.durationMs ?? r.streamingMs;
            const durCls = !dur ? 'mut' : dur >= 30_000 ? 'slow' : dur >= 10_000 ? 'mid' : 'fast';
            const totalInput = r.inputTokens + r.cacheReadTokens;
            const inTip = cdpT(
              `第 #${r.idx} 轮 · 新增输入 ${fmtNum(r.inputTokens)} + 缓存读取 ${fmtNum(r.cacheReadTokens)}`,
              `Turn #${r.idx} · New ${fmtNum(r.inputTokens)} + Cache ${fmtNum(r.cacheReadTokens)}`
            );
            const outTip =
              r.thinkingTokens > 0
                ? cdpT(`总输出 ${fmtNum(r.outputTokens)}（含深度思考 ${fmtNum(r.thinkingTokens)}）`, `Total out ${fmtNum(r.outputTokens)} (incl. thinking ${fmtNum(r.thinkingTokens)})`)
                : cdpT(`总输出 ${fmtNum(r.outputTokens)}`, `Total out ${fmtNum(r.outputTokens)}`);
            const ok = (r.status ?? 'ok') === 'ok';
            return `<tr>
              <td class="mut" title="${esc(cdpT(`第 #${r.idx} 轮`, `Turn #${r.idx}`))}">${fmtClock(r.timestampMs)}</td>
              <td class="cv-mod-cell" title="${esc(r.modelName)}">${esc(shortModel(r.modelName))}</td>
              <td class="r" title="${esc(inTip)}">${fmtNum(totalInput)}</td>
              <td class="r" title="${esc(outTip)}">${fmtNum(r.outputTokens)}</td>
              <td class="r">${r.cacheHitRate.toFixed(2)}%</td>
              <td class="r cost">${fmtCost(r.costUsd, true)}</td>
              <td class="r">${esc(fmtDurationZh(r.ttftMs))}</td>
              <td class="r ${durCls}">${esc(fmtDurationZh(dur))}</td>
              <td class="r">${r.tps ? `${r.tps} tok/s` : '—'}</td>
              <td class="r"><span class="cv-st ${ok ? 'is-ok' : 'is-err'}">● ${esc(ok ? cdpT('成功', 'OK') : cdpT('异常', 'Err'))}</span></td>
            </tr>`;
          })
          .join('')
      : `<tr><td colspan="10" class="cv-empty">${esc(cdpT('当前筛选条件下暂无请求明细记录', 'No requests match the current filter'))}</td></tr>`;

  return `
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${renderPopSwitchBar('usage')}
        <span class="cv-pill">${esc(cdpT(`命中 ${totalHit}%`, `Hit ${totalHit}%`))}</span>
        <span class="cv-pill is-ok">${esc(cdpT('估', 'Est.'))} ${fmtCost(totalCost)}</span>
      </div>
      <div class="cv-top-acts">
        <div class="cv-seg">
          <button type="button" class="${st.heatmapMetric === 'tokens' ? 'is-active' : ''}" data-hm="tokens">Token</button>
          <button type="button" class="${st.heatmapMetric === 'requests' ? 'is-active' : ''}" data-hm="requests">${esc(cdpT('请求', 'Reqs'))}</button>
          <button type="button" class="${st.heatmapMetric === 'cost' ? 'is-active' : ''}" data-hm="cost">${esc(cdpT('费用', 'Cost'))}</button>
        </div>
        ${renderBarConfigTriggerBtn(st.barConfigOpen)}
        <button type="button" class="cv-icon-btn" data-act="refresh" title="${esc(cdpT('刷新额度与用量', 'Refresh quota & usage'))}">↻</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="${esc(cdpT('收起', 'Close'))}">×</button>
      </div>
    </div>
    ${renderInlineBarConfigStrip(st.inlineBarItems, st.barConfigOpen)}

    ${renderQuotaWindowStripHtml(st.quotaGroups, st.quotaState, st.modelLabel, st.isDark)}

    <div class="cv-card cv-hm-card" style="padding:6.5px 9px;">
      ${hm.html}
    </div>

    <div class="cv-summary-line">
      <span>${esc(cdpT(
        `${totalReqs} 个请求 · 新增输入 ${fmtNum(totalIn)} · 输出 ${fmtNum(totalOut)}${totalThink > 0 ? `（思考 ${fmtNum(totalThink)}）` : ''} · 缓存读取 ${fmtNum(totalCache)}${s && s.compactionCount > 0 ? ` · 压缩 ${s.compactionCount} 次` : ''}${st.subagentAggregation !== false && st.subagentAttribution && st.subagentAttribution.subagentCount > 0 ? ` · 子代理 ${st.subagentAttribution.subagentCount} 个 (${st.subagentAttribution.subagentSharePercent}%)` : ''}${st.modelConsistencyCheck !== false && st.subagentAttribution?.modelConsistency.status === 'unexpected_switch' ? ' · ⚠ 模型曾切换' : ''}`,
        `${totalReqs} reqs · New ${fmtNum(totalIn)} · Out ${fmtNum(totalOut)}${totalThink > 0 ? ` (think ${fmtNum(totalThink)})` : ''} · Cache ${fmtNum(totalCache)}${s && s.compactionCount > 0 ? ` · ${s.compactionCount} compactions` : ''}${st.subagentAggregation !== false && st.subagentAttribution && st.subagentAttribution.subagentCount > 0 ? ` · ${st.subagentAttribution.subagentCount} subagents (${st.subagentAttribution.subagentSharePercent}%)` : ''}${st.modelConsistencyCheck !== false && st.subagentAttribution?.modelConsistency.status === 'unexpected_switch' ? ' · ⚠ Model switched' : ''}`
      ))}</span>
    </div>

    <div class="cv-filter-3">
      <button type="button" class="cv-fcard${st.usageFilter === 'all' ? ' is-active' : ''}" data-ufilter="all">
        <div class="cv-fcard-k">${esc(cdpT('全部请求', 'All Requests'))}</div>
        <div class="cv-fcard-v"><strong>${totalReqs}</strong> <span>${esc(cdpT('请求', 'reqs'))}</span></div>
        <div class="cv-fcard-s">${fmtNum(totalTok)} token · ${esc(cdpT('估', 'Est.'))} ${fmtCost(totalCost)}</div>
      </button>
      <button type="button" class="cv-fcard${st.usageFilter === 'high_cache' ? ' is-active' : ''}" data-ufilter="high_cache">
        <div class="cv-fcard-k">${esc(cdpT('高缓存命中 (≥80%)', 'High Cache (≥80%)'))}</div>
        <div class="cv-fcard-v"><strong>${highReqs}</strong> <span>${esc(cdpT('请求', 'reqs'))}</span></div>
        <div class="cv-fcard-s">${fmtNum(highTok)} token · ${esc(cdpT('估', 'Est.'))} ${fmtCost(highCost)}</div>
      </button>
      <button type="button" class="cv-fcard${st.usageFilter === 'low_cache' ? ' is-active' : ''}" data-ufilter="low_cache">
        <div class="cv-fcard-k">${esc(cdpT('低命中 / 冷启动 (<80%)', 'Low Cache / Cold (<80%)'))}</div>
        <div class="cv-fcard-v"><strong>${lowReqs}</strong> <span>${esc(cdpT('请求', 'reqs'))}</span></div>
        <div class="cv-fcard-s">${fmtNum(lowTok)} token · ${esc(cdpT('估', 'Est.'))} ${fmtCost(lowCost)}</div>
      </button>
    </div>

    <div class="cv-view-bar">
      <span class="cv-lbl">${esc(
        st.usageView === 'requests'
          ? cdpT(`当前会话 ${filteredRows.length} 条请求记录（悬停输入/输出可看缓存与思考明细）`, `${filteredRows.length} requests in chat (hover In/Out for cache & thinking details)`)
          : cdpT('当前会话 Token 构成与上下文分类解剖台', 'Session token composition & context X-ray')
      )}</span>
      <div class="cv-seg">
        <button type="button" class="${st.usageView === 'requests' ? 'is-active' : ''}" data-uview="requests">${esc(cdpT('请求明细', 'Requests'))}</button>
        <button type="button" class="${st.usageView === 'session' ? 'is-active' : ''}" data-uview="session">${esc(cdpT('本会话拆解', 'Breakdown'))}</button>
      </div>
    </div>

    ${
      st.usageView === 'requests'
        ? `
      <div class="cv-req-wrap">
        <table class="cv-req-tbl">
          <thead>
            <tr>
              <th>${esc(cdpT('时间', 'Time'))}</th>
              <th>${esc(cdpT('实际模型', 'Model'))}</th>
              <th class="r">${esc(cdpT('输入', 'In'))}</th>
              <th class="r">${esc(cdpT('输出', 'Out'))}</th>
              <th class="r">${esc(cdpT('缓存命中率', 'Cache Hit'))}</th>
              <th class="r">${esc(cdpT('费用', 'Cost'))}</th>
              <th class="r">${esc(cdpT('首字耗时', 'TTFT'))}</th>
              <th class="r">${esc(cdpT('耗时', 'Dur'))}</th>
              <th class="r">${esc(cdpT('速度', 'TPS'))}</th>
              <th class="r">${esc(cdpT('状态', 'Status'))}</th>
            </tr>
          </thead>
          <tbody>${tableRowsHtml}</tbody>
        </table>
      </div>`
        : renderSessionBreakdownHtml(s, st.isDark)
    }
  `;
}

function fmtMmSs(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function renderTaskPopHtml(st: PopoverRenderState): string {
  const tp = st.taskProgress;
  const isRunning = tp ? tp.phase === 'thinking' || tp.phase === 'running_tool' || tp.phase === 'waiting_subagent' : false;
  const ringR = 18;
  const ringC = 2 * Math.PI * ringR;
  const pct = tp?.percent ?? (tp?.phase === 'completed' ? 100 : isRunning ? 62 : 0);
  const ringOff = ringC * (1 - pct / 100);
  const ringStroke =
    tp?.phase === 'error'
      ? '#fb7185'
      : tp?.phase === 'paused'
        ? '#f59e0b'
        : tp?.phase === 'completed'
          ? '#22c55e'
          : isRunning
            ? '#38bdf8'
            : '#94a3b8';

  const phasePill =
    !tp || tp.phase === 'idle'
      ? { cls: '', txt: cdpT('空闲待命', 'Idle') }
      : tp.phase === 'paused'
        ? { cls: 'is-warn', txt: cdpT('已暂停', 'Paused') }
        : tp.phase === 'completed'
          ? { cls: 'is-ok', txt: cdpT('本轮已完成', 'Done') }
          : tp.phase === 'error'
            ? { cls: 'is-danger', txt: cdpT('执行异常', 'Error') }
            : { cls: 'is-warn', txt: cdpT('持续运行中', 'Running') };

  const liveElapsedMs = tp ? (isRunning ? Math.max(tp.elapsedMs, (st.nowMs ?? Date.now()) - tp.startedAtMs) : tp.elapsedMs) : 0;
  const stepDurs = (tp?.recentTimeline ?? [])
    .map((s) => s.durationMs)
    .filter((d): d is number => typeof d === 'number' && d > 0);
  const avgStepMs = stepDurs.length > 0 ? Math.round(stepDurs.reduce((a, b) => a + b, 0) / stepDurs.length) : null;
  const phaseSubText =
    !tp || tp.phase === 'idle'
      ? cdpT('等待指令触发', 'Waiting for prompt')
      : tp.phase === 'paused'
        ? cdpT('执行已暂停，可随时继续', 'Paused — resume anytime')
        : tp.phase === 'completed'
          ? cdpT('全部步骤已收敛', 'All steps completed')
          : tp.phase === 'error'
            ? cdpT('请检查异常回执', 'Check error details')
            : cdpT('持续同步最新进度', 'Syncing live progress');

  return `
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${renderPopSwitchBar('task')}
        <span class="cv-pill ${phasePill.cls}">${esc(phasePill.txt)}</span>
        ${tp && tp.totalSteps > 0 ? `<span class="cv-pill">${esc(cdpT(`${tp.completedSteps}/${tp.totalSteps} 步`, `${tp.completedSteps}/${tp.totalSteps} steps`))}</span>` : ''}
      </div>
      <div class="cv-top-acts">
        ${renderBarConfigTriggerBtn(st.barConfigOpen)}
        <button type="button" class="cv-icon-btn" data-act="refresh" title="${esc(cdpT('刷新任务进度', 'Refresh task progress'))}">↻</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="${esc(cdpT('收起', 'Close'))}">×</button>
      </div>
    </div>
    ${renderInlineBarConfigStrip(st.inlineBarItems, st.barConfigOpen)}

    ${
      tp
        ? `
      <div class="cv-card cv-task-hero">
        <div class="cv-task-ring-wrap">
          <svg width="44" height="44" viewBox="0 0 44 44">
            <circle cx="22" cy="22" r="${ringR}" fill="none" stroke="${st.isDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.1)'}" stroke-width="3.6" />
            <circle cx="22" cy="22" r="${ringR}" fill="none" stroke="${ringStroke}" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="${ringC.toFixed(1)}" stroke-dashoffset="${ringOff.toFixed(1)}" transform="rotate(-90 22 22)" />
          </svg>
          <span class="cv-task-ring-txt">${tp.percent !== null ? `${tp.percent}%` : tp.phase === 'completed' ? '✓' : isRunning ? '●' : '—'}</span>
        </div>
        <div style="min-width:0;flex:1;">
          <div class="cv-task-title">${esc(tp.headline)}</div>
          <div class="cv-task-sub">${esc(tp.subline || cdpT(`工具调用 ${tp.toolCallCount} 次 · 状态自动同步`, `${tp.toolCallCount} tool calls · Auto-synced`))}</div>
          <div class="cv-task-meta">
            <span>${esc(cdpT('来源', 'Source'))} <strong>${esc(tp.source === 'steps' ? cdpT('步骤清单', 'Steps') : tp.source === 'checklist' ? cdpT('任务文件', 'Checklist') : cdpT('执行轨迹', 'Trace'))}</strong></span>
            <span>·</span>
            <span>${esc(phaseSubText)}</span>
          </div>
        </div>
      </div>

      <div class="cv-kpi-4">
        <div class="cv-kpi">
          <div class="cv-kpi-lbl">${esc(cdpT('步骤进度', 'Progress'))}</div>
          <div class="cv-kpi-val is-save">${tp.totalSteps > 0 ? `${tp.completedSteps}/${tp.totalSteps}` : `${pct}%`}</div>
          <div class="cv-kpi-sub">${tp.totalSteps > 0 ? esc(cdpT(`完成率 ${pct}%`, `${pct}% complete`)) : esc(phasePill.txt)}</div>
        </div>
        <div class="cv-kpi">
          <div class="cv-kpi-lbl">${esc(cdpT('工具调用', 'Tool Calls'))}</div>
          <div class="cv-kpi-val">${tp.toolCallCount}</div>
          <div class="cv-kpi-sub">${esc(cdpT('本轮累计操作', 'Total in turn'))}</div>
        </div>
        <div class="cv-kpi">
          <div class="cv-kpi-lbl">${esc(cdpT('累计用时', 'Elapsed'))}</div>
          <div class="cv-kpi-val is-speed"><span data-task-elapsed-start="${isRunning ? tp.startedAtMs : 0}">${fmtMmSs(liveElapsedMs)}</span></div>
          <div class="cv-kpi-sub">${avgStepMs ? esc(cdpT(`步均 ${fmtSecShort(avgStepMs)}`, `Avg ${fmtSecShort(avgStepMs)}`)) : esc(cdpT('实时计时', 'Live timer'))}</div>
        </div>
        <div class="cv-kpi">
          <div class="cv-kpi-lbl">${esc(cdpT('状态健康', 'Health'))}</div>
          <div class="cv-kpi-val" style="${tp.errorCount > 0 ? `color:${st.isDark ? '#fb7185' : '#e11d48'};` : ''}">${esc(tp.errorCount > 0 ? cdpT(`重试 ${tp.errorCount}`, `${tp.errorCount} retries`) : cdpT('零异常', 'Healthy'))}</div>
          <div class="cv-kpi-sub">${esc(tp.errorCount > 0 ? cdpT('已自动恢复/重试', 'Auto-recovered') : cdpT('执行链路平稳', 'Running smoothly'))}</div>
        </div>
      </div>

      ${
        tp.items.length > 0
          ? `<div class="cv-card">
              <div class="cv-sec-title"><span>${esc(cdpT('任务步骤清单', 'Task Checklist'))}</span><span>${esc(cdpT(`${tp.completedSteps} / ${tp.totalSteps} 已完成`, `${tp.completedSteps} / ${tp.totalSteps} done`))}</span></div>
              <div class="cv-task-list">
                ${tp.items
                  .map((it, idx) => {
                    const cls =
                      it.status === 'done'
                        ? 'is-done'
                        : it.status === 'in_progress'
                          ? 'is-active'
                          : it.status === 'failed'
                            ? 'is-err'
                            : '';
                    const ico = it.status === 'done' ? '✓' : it.status === 'in_progress' ? '◌' : it.status === 'failed' ? '!' : '○';
                    const stTxt = it.status === 'done' ? cdpT('已完成', 'Done') : it.status === 'in_progress' ? cdpT('进行中', 'Active') : it.status === 'failed' ? cdpT('失败', 'Failed') : cdpT('待执行', 'Pending');
                    return `<div class="cv-task-row ${cls}"><span class="cv-task-ico">${ico}</span><span class="cv-task-row-t" title="${esc(it.title)}">${idx + 1}. ${esc(it.title)}</span><span class="cv-task-st">${esc(stTxt)}</span></div>`;
                  })
                  .join('')}
              </div>
            </div>`
          : ''
      }

      <div class="cv-card cv-card-grow">
        <div class="cv-sec-title"><span>${esc(cdpT('最近步骤活动轨迹', 'Recent Activity Trace'))}</span><span>${esc(cdpT(`最近 ${tp.recentTimeline.length} 步`, `Last ${tp.recentTimeline.length} steps`))}</span></div>
        ${
          tp.recentTimeline.length > 0
            ? `<div class="cv-timeline">
                ${tp.recentTimeline
                  .map(
                    (step) => `
                  <div class="cv-tl-row ${step.status === 'running' ? 'is-running' : ''}">
                    <span class="cv-tl-dot"></span>
                    <span class="cv-tl-lbl" title="${esc(step.detail)}">${esc(step.label)}</span>
                    <span class="cv-tl-dur">${step.status === 'running' ? esc(cdpT('执行中', 'Running')) : fmtSecShort(step.durationMs)}</span>
                  </div>
                `
                  )
                  .join('')}
              </div>`
            : `<div class="cv-empty">${esc(cdpT('当前轮次暂无工具执行记录', 'No tool calls recorded in this turn yet'))}</div>`
        }
      </div>
    `
        : `<div class="cv-card"><div class="cv-empty">${esc(cdpT('等待当前对话任务数据同步...', 'Waiting for task data sync...'))}</div></div>`
    }
  `;
}

export function buildFallbackWorkspaces(gc: SessionGitContextPayload | null | undefined): ProjectWorkspaceRepoEntry[] {
  if (!gc) return [];
  if (Array.isArray(gc.workspaces) && gc.workspaces.length > 0) return gc.workspaces;
  if (!gc.branch && !gc.worktreePath) return [];
  return [
    {
      name: gc.repoName || gc.projectName || 'workspace',
      path: gc.worktreePath || '',
      isGitRepo: Boolean(gc.branch),
      branch: gc.branch || '',
      headCommit: '',
      isWorktree: Boolean(gc.isWorktree),
      ...(gc.worktreeName ? { worktreeName: gc.worktreeName } : {}),
      repoName: gc.repoName || '',
      kind: 'workspace'
    }
  ];
}

function fuzzySubsequenceScore(hayLower: string, needleLower: string): number {
  if (!needleLower || needleLower.length > 48 || needleLower.length > hayLower.length) return -1;
  let hi = 0;
  let score = 0;
  let prevHit = -2;
  for (let ni = 0; ni < needleLower.length; ni += 1) {
    const ch = needleLower[ni];
    const found = hayLower.indexOf(ch, hi);
    if (found < 0) return -1;
    let bonus = 4;
    if (found === 0) bonus += 10;
    else {
      const prevCh = hayLower[found - 1];
      if (prevCh === '/' || prevCh === '-' || prevCh === '_' || prevCh === '.') bonus += 8;
    }
    if (found === prevHit + 1) bonus += 6;
    score += bonus;
    prevHit = found;
    hi = found + 1;
  }
  return Math.min(90, Math.round(score / Math.max(1, needleLower.length)) * 4);
}

/** 分支名称、提交说明与 SHA 的多词/模糊检索引擎，返回按相关度排序后的分支列表。 */
export function filterAndRankGitBranches(
  branches: readonly GitBranchItem[],
  query: string,
  scope: BranchScopeFilter = 'all'
): GitBranchItem[] {
  const scoped = scope === 'all' ? [...branches] : branches.filter((b) => b.kind === scope);
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) {
    return scoped.sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      if (a.kind !== b.kind) return a.kind === 'local' ? -1 : 1;
      return b.committerDateSec - a.committerDateSec;
    });
  }
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  const scored: Array<{ item: GitBranchItem; score: number }> = [];

  for (const item of scoped) {
    const nameLower = item.name.toLowerCase();
    const localLower = (item.localBranchName || item.name).toLowerCase();
    const commitLower = (item.commit || '').toLowerCase();
    const subjLower = (item.subject || '').toLowerCase();
    const upstreamLower = (item.upstream || '').toLowerCase();
    const remoteLower = (item.remoteName || '').toLowerCase();

    let allMatched = true;
    let allInName = true;
    let bestFuzzy = -1;

    for (const tok of tokens) {
      const inName = nameLower.includes(tok) || localLower.includes(tok);
      const inMeta =
        inName ||
        commitLower.startsWith(tok) ||
        subjLower.includes(tok) ||
        upstreamLower.includes(tok) ||
        remoteLower.includes(tok);
      if (inMeta) {
        if (!inName) allInName = false;
        continue;
      }
      const fz = Math.max(fuzzySubsequenceScore(localLower, tok), fuzzySubsequenceScore(nameLower, tok));
      if (fz >= 0) {
        bestFuzzy = bestFuzzy < 0 ? fz : Math.round((bestFuzzy + fz) / 2);
        continue;
      }
      allMatched = false;
      break;
    }

    if (!allMatched) continue;

    let score = 0;
    if (localLower === trimmed || nameLower === trimmed) {
      score += 1200;
    } else if (localLower.startsWith(trimmed) || nameLower.startsWith(trimmed)) {
      score += 650;
    } else if (localLower.includes(trimmed) || nameLower.includes(trimmed)) {
      score += 380;
    } else if (allInName && bestFuzzy < 0) {
      score += 260;
    } else if (bestFuzzy >= 0) {
      score += 150 + bestFuzzy;
    } else if (commitLower && tokens.some((t) => commitLower.startsWith(t))) {
      score += 200;
    } else {
      score += 90;
    }

    if (item.isCurrent) score += 50;
    if (item.kind === 'local') score += 30;
    scored.push({ item, score });
  }

  scored.sort((a, b) => {
    if (a.score !== b.score) return b.score - a.score;
    if (a.item.isCurrent !== b.item.isCurrent) return a.item.isCurrent ? -1 : 1;
    if (a.item.kind !== b.item.kind) return a.item.kind === 'local' ? -1 : 1;
    if (a.item.committerDateSec !== b.item.committerDateSec) return b.item.committerDateSec - a.item.committerDateSec;
    return a.item.name.localeCompare(b.item.name);
  });
  return scored.map((entry) => entry.item);
}

/** 对命中的检索词做安全转义并包裹 `<mark>` 高亮。 */
export function highlightBranchMatchHtml(text: string, query: string): string {
  const raw = String(text || '');
  const trimmed = query.trim();
  if (!raw || !trimmed) return esc(raw);

  const lower = raw.toLowerCase();
  const tokens = [...new Set(trimmed.toLowerCase().split(/\s+/).filter(Boolean))].sort((a, b) => b.length - a.length);
  const ranges: Array<[number, number]> = [];

  for (const tok of tokens) {
    let from = 0;
    while (from < lower.length) {
      const idx = lower.indexOf(tok, from);
      if (idx < 0) break;
      ranges.push([idx, idx + tok.length]);
      from = idx + tok.length;
    }
  }

  if (ranges.length === 0 && tokens.length === 1 && tokens[0].length <= 48) {
    const tok = tokens[0];
    let hi = 0;
    const hitIdx: number[] = [];
    for (let i = 0; i < tok.length; i += 1) {
      const found = lower.indexOf(tok[i], hi);
      if (found < 0) {
        hitIdx.length = 0;
        break;
      }
      hitIdx.push(found);
      hi = found + 1;
    }
    for (const pos of hitIdx) ranges.push([pos, pos + 1]);
  }

  if (ranges.length === 0) return esc(raw);
  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: Array<[number, number]> = [];
  for (const [s, e] of ranges) {
    const prev = merged[merged.length - 1];
    if (prev && s <= prev[1]) prev[1] = Math.max(prev[1], e);
    else merged.push([s, e]);
  }

  let out = '';
  let cursor = 0;
  for (const [s, e] of merged) {
    if (s > cursor) out += esc(raw.slice(cursor, s));
    out += `<mark class="cv-br-hl">${esc(raw.slice(s, e))}</mark>`;
    cursor = e;
  }
  if (cursor < raw.length) out += esc(raw.slice(cursor));
  return out;
}

/** 将提交时间戳格式化为紧凑相对时间（用于分支行右侧）。 */
export function formatBranchRelativeTime(unixSec: number, nowMs = Date.now()): string {
  if (!Number.isFinite(unixSec) || unixSec <= 0) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - unixSec * 1000) / 1000));
  if (diffSec < 60) return cdpT('刚刚', 'just now');
  if (diffSec < 3600) return cdpT('{n}分钟前', '{n}m ago', { n: Math.floor(diffSec / 60) });
  if (diffSec < 86400) return cdpT('{n}小时前', '{n}h ago', { n: Math.floor(diffSec / 3600) });
  if (diffSec < 86400 * 30) return cdpT('{n}天前', '{n}d ago', { n: Math.floor(diffSec / 86400) });
  const d = new Date(unixSec * 1000);
  const now = new Date(nowMs);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() === now.getFullYear() ? `${mm}-${dd}` : `${d.getFullYear()}-${mm}-${dd}`;
}

/** 前端侧快速判断检索词是否可作为候选新建分支名（最终仍由后端 `git check-ref-format --branch` 权威校验）。 */
export function isLikelyValidNewBranchQuery(query: string): boolean {
  const s = query.trim();
  if (!s || s.length > 120) return false;
  if (/[\s~^:?*[\\\0]/.test(s)) return false;
  if (s.startsWith('-') || s.startsWith('/') || s.startsWith('.')) return false;
  if (s.endsWith('/') || s.endsWith('.') || s.endsWith('.lock')) return false;
  if (s.includes('..') || s.includes('//') || s.includes('@{')) return false;
  if (s === '@' || s === 'HEAD') return false;
  return true;
}

export interface RenderBranchListOptions {
  data: GitBranchListResult | null;
  query: string;
  scope: BranchScopeFilter;
  loading: boolean;
  error: string;
  switchingRef: string | null;
  selectedIndex: number;
  renderLimit: number;
  currentBranchFallback: string;
  nowMs?: number;
}

const SVG_GIT_BRANCH = `<svg width="13.5" height="13.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><circle cx="4.5" cy="3.5" r="1.75"/><circle cx="4.5" cy="12.5" r="1.75"/><circle cx="11.5" cy="6.5" r="1.75"/><path d="M4.5 5.25v5.5M11.5 8.25c0 2-1.8 2.75-4.5 2.75H4.5"/></svg>`;
const SVG_CLOUD_BRANCH = `<svg width="13.5" height="13.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4.4 12.2h7.4a2.4 2.4 0 0 0 .3-4.78 3.6 3.6 0 0 0-6.95-1.1A2.7 2.7 0 0 0 4.4 12.2Z"/></svg>`;
const SVG_CHECK_CIRCLE = `<svg width="13.5" height="13.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="5.8"/><path d="M5.6 8.15l1.65 1.65 3.25-3.4"/></svg>`;
const SVG_LOCK_WT = `<svg width="13.5" height="13.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3.2" y="7.2" width="9.6" height="6.2" rx="1.6"/><path d="M5.4 7.2V5.3a2.6 2.6 0 0 1 5.2 0v1.9"/></svg>`;
const SVG_FOLDER = `<svg width="13.5" height="13.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h3l1.4 1.6h4.6A1.5 1.5 0 0 1 14 6.1v5.4a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11.5v-7Z"/></svg>`;
const SVG_SYNC = `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M13.2 7.8a5.2 5.2 0 0 1-9.3 3.2M2.8 8.2a5.2 5.2 0 0 1 9.3-3.2"/><path d="M12.6 2.7v2.6H10M3.4 13.3v-2.6H6"/></svg>`;
const SVG_COPY = `<svg width="12.5" height="12.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="5.5" y="5.5" width="7.8" height="7.8" rx="1.6"/><path d="M10.5 5.5V4.2A1.5 1.5 0 0 0 9 2.7H4.2A1.5 1.5 0 0 0 2.7 4.2V9a1.5 1.5 0 0 0 1.5 1.5h1.3"/></svg>`;
const SVG_PATH = `<svg width="12.5" height="12.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5h4.2l1.2 1.4H13a1.2 1.2 0 0 1 1.2 1.2v4.7A1.2 1.2 0 0 1 13 13H3a1.2 1.2 0 0 1-1.2-1.2V5.7A1.2 1.2 0 0 1 3 4.5Z"/><path d="M6.2 9.4h3.6"/></svg>`;
const SVG_REVEAL = `<svg width="12.5" height="12.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 2.8h3.7v3.7M13.2 2.8L7.6 8.4"/><path d="M11.6 9.3v2.5A1.4 1.4 0 0 1 10.2 13.2H4.2A1.4 1.4 0 0 1 2.8 11.8V5.8A1.4 1.4 0 0 1 4.2 4.4h2.5"/></svg>`;

function renderBranchDisplayNameHtml(item: GitBranchItem, query: string): string {
  if (item.kind === 'remote' && item.remoteName && item.name.startsWith(`${item.remoteName}/`)) {
    const prefix = `${item.remoteName}/`;
    const rest = item.name.slice(prefix.length);
    return `<span class="cv-br-remote-pfx">${highlightBranchMatchHtml(prefix, query)}</span><span class="cv-br-name-main">${highlightBranchMatchHtml(rest, query)}</span>`;
  }
  return `<span class="cv-br-name-main">${highlightBranchMatchHtml(item.name, query)}</span>`;
}

/** 渲染分支检索列表内部 HTML 与统计摘要（供完整渲染及输入时原地无闪刷复用）。 */
export function renderBranchListContentHtml(opts: RenderBranchListOptions): {
  listHtml: string;
  matchedCount: number;
  totalInScope: number;
  visibleSwitchableCount: number;
} {
  const { data, query, scope, loading, error, switchingRef, renderLimit, currentBranchFallback, nowMs } = opts;
  if (loading && !data) {
    return {
      listHtml: `<div class="cv-empty cv-br-loading">${esc(cdpT('正在读取本地与远端分支…', 'Loading local & remote branches…'))}</div>`,
      matchedCount: 0,
      totalInScope: 0,
      visibleSwitchableCount: 0
    };
  }
  if (!data && error) {
    return {
      listHtml: `<div class="cv-empty cv-br-err-empty"><div>${esc(error)}</div><button type="button" class="cv-br-soft-btn" data-branch-reload="1">${esc(cdpT('重新加载', 'Retry'))}</button></div>`,
      matchedCount: 0,
      totalInScope: 0,
      visibleSwitchableCount: 0
    };
  }
  const allBranches = data?.branches ?? [];
  const totalInScope = scope === 'all' ? allBranches.length : allBranches.filter((b) => b.kind === scope).length;
  const matched = filterAndRankGitBranches(allBranches, query, scope);
  const visible = matched.slice(0, Math.max(20, renderLimit));
  const inProgressOp = data?.status?.inProgressOp ?? null;
  const trimmedQuery = query.trim();
  const hasExactLocal =
    Boolean(trimmedQuery) &&
    allBranches.some((b) => b.kind === 'local' && b.name.toLowerCase() === trimmedQuery.toLowerCase());
  const canCreateNew = Boolean(data?.ok && trimmedQuery && !hasExactLocal && isLikelyValidNewBranchQuery(trimmedQuery));
  const currentBranch = data?.currentBranch || currentBranchFallback || 'HEAD';

  let switchableCursor = 0;
  const switchableIndices: number[] = [];
  visible.forEach((item, idx) => {
    const canSwitch = !item.isCurrent && !item.occupiedByWorktreePath && !inProgressOp;
    if (canSwitch) switchableIndices.push(idx);
  });
  const clampedSelected =
    switchableIndices.length > 0
      ? switchableIndices[Math.max(0, Math.min(opts.selectedIndex, switchableIndices.length - 1))]
      : -1;

  // 未输入检索词且处于「全部」视图时，按本地/远端自然分组，省去每行重复的来源标签盒
  const useSectionHeaders = !trimmedQuery && scope === 'all';
  const visibleLocalCount = visible.filter((b) => b.kind === 'local').length;
  const visibleRemoteCount = visible.filter((b) => b.kind === 'remote').length;
  let renderedLocalHeader = false;
  let renderedRemoteHeader = false;

  const rowsHtml = visible
    .map((item, idx) => {
      let sectionHtml = '';
      if (useSectionHeaders) {
        if (item.kind === 'local' && !renderedLocalHeader) {
          renderedLocalHeader = true;
          sectionHtml = `<div class="cv-br-sec-head"><span>${esc(cdpT('本地分支', 'Local'))}</span><span class="cv-br-sec-cnt">${data?.totalLocal ?? visibleLocalCount}</span></div>`;
        } else if (item.kind === 'remote' && !renderedRemoteHeader) {
          renderedRemoteHeader = true;
          sectionHtml = `<div class="cv-br-sec-head${renderedLocalHeader ? ' is-spaced' : ''}"><span>${esc(cdpT('远端分支', 'Remote'))}</span><span class="cv-br-sec-cnt">${data?.totalRemote ?? visibleRemoteCount}</span></div>`;
        }
      }

      const isOccupied = Boolean(item.occupiedByWorktreePath);
      const canSwitch = !item.isCurrent && !isOccupied && !inProgressOp;
      const isSelected = idx === clampedSelected;
      const isSwitchingThis = Boolean(switchingRef && switchingRef === item.name);
      const switchableOrd = canSwitch ? switchableCursor++ : -1;
      const copyBranchVal = item.kind === 'remote' ? item.localBranchName || item.name : item.name;
      const rowIco = item.isCurrent
        ? `<span class="cv-br-ico is-cur" aria-hidden="true">${SVG_CHECK_CIRCLE}</span>`
        : isOccupied
          ? `<span class="cv-br-ico is-warn" aria-hidden="true">${SVG_LOCK_WT}</span>`
          : item.kind === 'remote'
            ? `<span class="cv-br-ico is-remote" aria-hidden="true">${SVG_CLOUD_BRANCH}</span>`
            : `<span class="cv-br-ico is-local" aria-hidden="true">${SVG_GIT_BRANCH}</span>`;

      const trackBits: string[] = [];
      if (item.ahead > 0) trackBits.push(`↑${item.ahead}`);
      if (item.behind > 0) trackBits.push(`↓${item.behind}`);
      const trackMeta = trackBits.length > 0
        ? `<span class="cv-br-track" title="${esc(
            cdpT('相对上游 {up}：领先 {a} / 落后 {b}', 'vs {up}: ahead {a} / behind {b}', {
              up: item.upstream || 'upstream',
              a: item.ahead,
              b: item.behind
            })
          )}">${esc(trackBits.join(' '))}</span>`
        : '';
      const inlineHint = item.upstreamGone
        ? `<span class="cv-br-hint is-warn" title="${esc(cdpT('远端上游分支已删除', 'Upstream remote branch is gone'))}">· ${esc(cdpT('上游已删', 'Gone'))}</span>`
        : item.kind === 'remote' && item.hasLocalBranch
          ? `<span class="cv-br-hint" title="${esc(cdpT('已存在同名本地分支 {name}，点击将直接切至本地分支', 'Local branch {name} exists; clicking switches to it', { name: item.localBranchName }))}">· ${esc(cdpT('已有本地', 'Local exists'))}</span>`
          : '';
      const wtChip = isOccupied
        ? `<span class="cv-br-wt-chip" title="${esc(cdpT('已被另一处 Worktree 占用：{path}', 'Checked out in another worktree: {path}', { path: item.occupiedByWorktreePath || '' }))}">WT · ${esc(item.occupiedByWorktreeName || 'worktree')}</span>`
        : '';

      const actionLabel =
        item.kind === 'local'
          ? cdpT('切换', 'Switch')
          : item.hasLocalBranch
            ? cdpT('切本地', 'Switch')
            : cdpT('检出', 'Checkout');
      const actionTitle =
        item.kind === 'local'
          ? cdpT('切换到本地分支 {name}', 'Switch to local branch {name}', { name: item.name })
          : item.hasLocalBranch
            ? cdpT('切换到已存在的本地分支 {name}', 'Switch to existing local branch {name}', { name: item.localBranchName })
            : cdpT('从 {remote} 创建并跟踪本地分支 {local}', 'Checkout {remote} as tracking branch {local}', {
                remote: item.name,
                local: item.localBranchName
              });
      const relTime = formatBranchRelativeTime(item.committerDateSec, nowMs);

      const copyIconBtn = `<button type="button" class="cv-br-ico-btn cv-br-copy-btn" data-icon-btn="1" data-branch-copy="${esc(copyBranchVal)}" title="${esc(cdpT('复制分支名：{name}', 'Copy branch: {name}', { name: copyBranchVal }))}" aria-label="${esc(cdpT('复制分支名：{name}', 'Copy branch: {name}', { name: copyBranchVal }))}">${SVG_COPY}</button>`;

      const rightSlotHtml = item.isCurrent
        ? `<div class="cv-br-right">
            <span class="cv-br-cur-label">${esc(cdpT('当前', 'Current'))}</span>
            ${relTime ? `<span class="cv-br-time">${esc(relTime)}</span>` : ''}
            <span class="cv-br-hover-acts">${copyIconBtn}</span>
          </div>`
        : isOccupied
          ? `<div class="cv-br-right">
              ${relTime ? `<span class="cv-br-time is-hide-hover">${esc(relTime)}</span>` : ''}
              <span class="cv-br-hover-acts">
                ${copyIconBtn}
                <button type="button" class="cv-br-soft-btn" data-repo-reveal="${esc(item.occupiedByWorktreePath || '')}" title="${esc(cdpT('打开占用该分支的 Worktree 目录', 'Open worktree holding this branch'))}">${esc(cdpT('打开目录', 'Open WT'))}</button>
              </span>
            </div>`
          : isSwitchingThis
            ? `<div class="cv-br-right"><span class="cv-br-busy-label">${esc(cdpT('切换中…', 'Switching…'))}</span></div>`
            : `<div class="cv-br-right">
                ${relTime ? `<span class="cv-br-time is-hide-hover">${esc(relTime)}</span>` : ''}
                <span class="cv-br-hover-acts${isSelected ? ' is-pinned' : ''}">
                  ${copyIconBtn}
                  <button type="button" class="cv-br-go-btn" data-branch-switch-kind="${item.kind}" data-branch-switch-target="${esc(item.name)}" title="${esc(actionTitle)}"${inProgressOp || Boolean(switchingRef) ? ' disabled' : ''}><span>${esc(actionLabel)}</span><span class="cv-br-enter" aria-hidden="true">↵</span></button>
                </span>
              </div>`;

      return `${sectionHtml}
        <div class="cv-br-row${item.isCurrent ? ' is-current' : ''}${isSelected ? ' is-selected' : ''}${isOccupied ? ' is-occupied' : ''}${isSwitchingThis ? ' is-switching' : ''}" data-branch-row-idx="${idx}" data-branch-switchable="${canSwitch ? '1' : '0'}" data-branch-switch-ord="${switchableOrd}" data-branch-kind="${item.kind}" data-branch-target="${esc(item.name)}">
          ${rowIco}
          <div class="cv-br-row-body">
            <div class="cv-br-row-top">
              <span class="cv-br-name" title="${esc(item.name)}">${renderBranchDisplayNameHtml(item, query)}</span>
              ${trackMeta}${inlineHint}${wtChip}
            </div>
            <div class="cv-br-row-sub">
              <span class="cv-br-sha">${esc(item.commit || '-------')}</span>
              <span class="cv-br-dot" aria-hidden="true">·</span>
              <span class="cv-br-subj" title="${esc(item.subject || '')}">${item.subject ? highlightBranchMatchHtml(item.subject, query) : esc(cdpT('无提交说明', 'No commit message'))}</span>
            </div>
          </div>
          ${rightSlotHtml}
        </div>
      `;
    })
    .join('');

  const moreBtnHtml =
    matched.length > visible.length
      ? `<button type="button" class="cv-br-more-btn" data-branch-show-more="1">${esc(
          cdpT('展开更多（还有 {n} 个分支）', 'Show more ({n} remaining)', { n: matched.length - visible.length })
        )}</button>`
      : '';

  const emptyHtml =
    visible.length === 0
      ? `<div class="cv-empty cv-br-empty">${
          trimmedQuery || scope !== 'all'
            ? `${esc(cdpT('未检索到匹配的分支', 'No matching branches found'))}${
                trimmedQuery
                  ? ` · <button type="button" class="cv-br-link-btn" data-branch-clear-search="1">${esc(cdpT('清空检索', 'Clear search'))}</button>`
                  : ''
              }`
            : esc(cdpT('当前仓库暂无已提交的分支记录', 'No branches found in this repository yet'))
        }</div>`
      : '';

  const createRowHtml =
    canCreateNew && !inProgressOp
      ? `<button type="button" class="cv-br-create-row" data-branch-create="${esc(trimmedQuery)}"${Boolean(switchingRef) ? ' disabled' : ''}>
          <span class="cv-br-create-plus" aria-hidden="true">+</span>
          <span class="cv-br-create-copy">${esc(
            cdpT('基于 {base} 新建并切换', 'Create & switch from {base}', { base: currentBranch })
          )}</span>
          <code class="cv-br-create-name">${esc(trimmedQuery)}</code>
        </button>`
      : '';

  return {
    listHtml: `${rowsHtml}${moreBtnHtml}${emptyHtml}${createRowHtml}`,
    matchedCount: matched.length,
    totalInScope,
    visibleSwitchableCount: switchableIndices.length
  };
}

function renderBranchSwitcherBannerHtml(
  banner: BranchSwitcherBannerState | null,
  status: GitBranchListResult['status'] | undefined,
  switchingRef: string | null
): string {
  const parts: string[] = [];
  if (status?.inProgressOp) {
    parts.push(`
      <div class="cv-br-banner is-warn" role="alert">
        <div class="cv-br-banner-main">
          <strong>${esc(cdpT('当前正在进行 {op}', '{op} in progress', { op: status.inProgressOp }))}</strong>
          <span>${esc(cdpT('请先完成或中止当前 Git 操作，再切换分支。', 'Complete or abort the current Git operation before switching branches.'))}</span>
        </div>
      </div>
    `);
  }
  if (banner) {
    const conflictFiles = banner.conflictRetry?.files ?? [];
    const filePreview =
      conflictFiles.length > 0
        ? `<div class="cv-br-banner-files" title="${esc(conflictFiles.join('\n'))}">${esc(
            conflictFiles.slice(0, 4).join('、')
          )}${conflictFiles.length > 4 ? esc(cdpT(' 等 {n} 个文件', ' +{n} more', { n: conflictFiles.length })) : ''}</div>`
        : '';
    const conflictActs = banner.conflictRetry
      ? `<div class="cv-br-banner-acts">
          <button type="button" class="cv-br-go-btn is-stash" data-branch-autostash-switch="1" title="${esc(
            cdpT('执行 git stash push -u 安全暂存未提交改动后再切换分支（不会丢弃改动）', 'Safely stash uncommitted changes (git stash push -u) before switching')
          )}"${Boolean(switchingRef) ? ' disabled' : ''}>${esc(cdpT('暂存改动并切换', 'Stash & Switch'))}</button>
          <button type="button" class="cv-br-soft-btn" data-branch-dismiss-banner="1">${esc(cdpT('取消', 'Cancel'))}</button>
        </div>`
      : banner.stashPopHint
        ? `<div class="cv-br-banner-acts">
            <button type="button" class="cv-br-soft-btn" data-branch-copy="git stash pop" title="${esc(cdpT('复制恢复暂存命令', 'Copy command to restore stashed changes'))}">${esc(cdpT('复制 git stash pop', 'Copy git stash pop'))}</button>
            <button type="button" class="cv-br-ico-btn" data-branch-dismiss-banner="1" aria-label="${esc(cdpT('关闭提示', 'Dismiss'))}">×</button>
          </div>`
        : `<button type="button" class="cv-br-ico-btn" data-branch-dismiss-banner="1" aria-label="${esc(cdpT('关闭提示', 'Dismiss'))}">×</button>`;
    parts.push(`
      <div class="cv-br-banner is-${banner.tone}" role="${banner.tone === 'danger' ? 'alert' : 'status'}">
        <div class="cv-br-banner-main">
          <div>${esc(banner.message)}</div>
          ${filePreview}
        </div>
        ${conflictActs}
      </div>
    `);
  }
  return parts.join('');
}

function renderReposPopHtml(st: PopoverRenderState): string {
  const gc = st.gitContext ?? null;
  const workspaces = buildFallbackWorkspaces(gc);
  const totalCount = workspaces.length;
  const gitWorkspaces = workspaces.filter((w) => w.isGitRepo);
  const gitRepoCount = gitWorkspaces.length;
  const worktreeCount = workspaces.filter((w) => w.isWorktree).length;
  const scannedSubrepos = Boolean(gc?.scannedSubrepos);
  const projectName = gc?.projectName || workspaces[0]?.name || cdpT('当前项目', 'Current Project');
  const modeLabel = scannedSubrepos
    ? cdpT('汇总目录 · 一级子仓库', 'Workspace hub · Subrepos')
    : totalCount > 1
      ? cdpT('多文件夹项目', 'Multi-folder project')
      : gitRepoCount > 0
        ? cdpT('Git 仓库', 'Git repository')
        : cdpT('普通目录', 'Folder');

  const bv = st.branchView ?? null;
  const explicitRepo =
    bv?.activeRepoPath ? gitWorkspaces.find((w) => w.path === bv.activeRepoPath) ?? null : null;
  const singleGitAutoRepo = totalCount === 1 && gitRepoCount === 1 ? gitWorkspaces[0] : null;
  const activeBranchRepo = explicitRepo ?? (bv?.activeRepoPath === null && totalCount > 1 ? null : singleGitAutoRepo);

  // 分支检索与切换视图（命令面板风格：单仓库默认直达；多仓库点击任意仓库分支标签切入）
  if (activeBranchRepo) {
    const data = bv?.data && bv.data.repoPath === activeBranchRepo.path ? bv.data : null;
    const query = bv?.query ?? '';
    const scope: BranchScopeFilter = bv?.scope ?? 'all';
    const loading = Boolean(bv?.loading);
    const fetching = Boolean(bv?.fetching);
    const switchingRef = bv?.switchingRef ?? null;
    const selectedIndex = bv?.selectedIndex ?? 0;
    const renderLimit = bv?.renderLimit ?? 80;
    const error = bv?.error ?? '';
    const banner = bv?.banner ?? null;

    const currentBranch = data?.currentBranch || activeBranchRepo.branch || cdpT('未知分支', 'Unknown');
    const isDetached = data ? data.isDetached : currentBranch.startsWith('detached@');
    const status = data?.status;
    const dirtyTotal = status ? status.stagedCount + status.modifiedCount + status.untrackedCount : 0;
    const hasRemotes = (data?.remotes?.length ?? 0) > 0;
    const totalLocal = data?.totalLocal ?? 0;
    const totalRemote = data?.totalRemote ?? 0;
    const totalBranches = totalLocal + totalRemote;

    const listRender = renderBranchListContentHtml({
      data,
      query,
      scope,
      loading,
      error,
      switchingRef,
      selectedIndex,
      renderLimit,
      currentBranchFallback: currentBranch,
      nowMs: st.nowMs
    });

    const summaryPill = data
      ? `<span class="cv-pill is-ok">${esc(
          cdpT('本地 {l} · 远端 {r}', '{l} local · {r} remote', { l: totalLocal, r: totalRemote })
        )}</span>`
      : `<span class="cv-pill">${esc(currentBranch)}</span>`;

    const statusMeta = status
      ? status.dirty
        ? `<span class="cv-br-ctx-dot is-dirty" title="${esc(
            cdpT('暂存 {s} · 修改 {m} · 未跟踪 {u}', 'Staged {s} · Modified {m} · Untracked {u}', {
              s: status.stagedCount,
              m: status.modifiedCount,
              u: status.untrackedCount
            })
          )}"><i aria-hidden="true"></i>${esc(cdpT('{n} 项未提交', '{n} changes', { n: dirtyTotal }))}</span>`
        : `<span class="cv-br-ctx-dot is-clean"><i aria-hidden="true"></i>${esc(cdpT('工作区干净', 'Clean'))}</span>`
      : '';

    const repoSelectorHtml =
      gitRepoCount > 1
        ? `<button type="button" class="cv-br-back-btn" data-branch-back="1" title="${esc(cdpT('返回项目仓库列表', 'Back to repositories list'))}">← ${esc(cdpT('仓库', 'Repos'))}</button>
           <select class="cv-br-repo-select" data-branch-repo-select="1" aria-label="${esc(cdpT('切换目标仓库', 'Select repository'))}">
             ${gitWorkspaces
               .map(
                 (w) =>
                   `<option value="${esc(w.path)}"${w.path === activeBranchRepo.path ? ' selected' : ''}>${esc(w.name)}</option>`
               )
               .join('')}
           </select>`
        : `<span class="cv-br-ctx-ico" aria-hidden="true">${SVG_GIT_BRANCH}</span>
           <span class="cv-br-ctx-repo" title="${esc(activeBranchRepo.name)}">${esc(activeBranchRepo.name)}</span>
           ${activeBranchRepo.isWorktree ? `<span class="cv-repo-tag is-wt">WT</span>` : ''}`;

    const matchMetaText = data
      ? query.trim()
        ? cdpT('匹配 {m} / {t}', '{m} / {t}', { m: listRender.matchedCount, t: listRender.totalInScope })
        : data.truncated
          ? cdpT('共 {t} 分支（远端前 {shown} 条）', '{t} branches (top {shown} remotes)', {
              t: totalBranches,
              shown: data.branches.filter((b) => b.kind === 'remote').length
            })
          : cdpT('共 {t} 个分支', '{t} branches', { t: totalBranches })
      : loading
        ? cdpT('读取中…', 'Loading…')
        : '';

    return `
      <div class="cv-top-strip">
        <div class="cv-top-pills">
          ${renderPopSwitchBar('repos')}
          ${summaryPill}
        </div>
        <div class="cv-top-acts">
          ${renderBarConfigTriggerBtn(st.barConfigOpen)}
          <button type="button" class="cv-icon-btn" data-act="refresh" title="${esc(cdpT('刷新仓库状态与分支列表', 'Refresh repo status & branches'))}">↻</button>
          <button type="button" class="cv-icon-btn" data-act="close" title="${esc(cdpT('收起', 'Close'))}">×</button>
        </div>
      </div>
      ${renderInlineBarConfigStrip(st.inlineBarItems, st.barConfigOpen)}

      <div class="cv-br-ctx">
        <div class="cv-br-ctx-left">
          ${repoSelectorHtml}
          <span class="cv-br-ctx-sep" aria-hidden="true">/</span>
          <span class="cv-br-ctx-branch${isDetached ? ' is-detached' : ''}" title="${esc(currentBranch)}">${esc(currentBranch)}</span>
          ${statusMeta}
        </div>
        <div class="cv-br-ctx-acts">
          ${
            hasRemotes || !data
              ? `<button type="button" class="cv-br-ico-btn cv-br-fetch-btn${fetching ? ' is-spinning' : ''}" data-icon-btn="1" data-branch-fetch="1" title="${esc(fetching ? cdpT('正在拉取远端分支…', 'Fetching remote branches…') : cdpT('同步远端分支（git fetch --all --prune）', 'Fetch & prune remote branches'))}" aria-label="${esc(cdpT('同步远端分支', 'Fetch remote branches'))}"${fetching || Boolean(switchingRef) ? ' disabled' : ''}>${SVG_SYNC}</button>`
              : ''
          }
          <button type="button" class="cv-br-ico-btn" data-icon-btn="1" data-repo-copy-branch="${esc(currentBranch)}" title="${esc(cdpT('复制当前分支名：{branch}', 'Copy current branch: {branch}', { branch: currentBranch }))}" aria-label="${esc(cdpT('复制当前分支名', 'Copy current branch'))}">${SVG_COPY}</button>
          <button type="button" class="cv-br-ico-btn" data-icon-btn="1" data-repo-copy-path="${esc(activeBranchRepo.path)}" title="${esc(cdpT('复制仓库路径：{path}', 'Copy path: {path}', { path: activeBranchRepo.path }))}" aria-label="${esc(cdpT('复制仓库路径', 'Copy repo path'))}">${SVG_PATH}</button>
          <button type="button" class="cv-br-ico-btn" data-icon-btn="1" data-repo-reveal="${esc(activeBranchRepo.path)}" title="${esc(cdpT('在文件管理器中打开：{path}', 'Reveal in file manager: {path}', { path: activeBranchRepo.path }))}" aria-label="${esc(cdpT('在文件管理器中打开', 'Reveal in file manager'))}">${SVG_REVEAL}</button>
        </div>
      </div>

      <div class="cv-br-palette cv-card-grow">
        <div class="cv-br-search-bar">
          <svg class="cv-br-search-ico" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.8"/><path d="M10.7 10.7L14 14"/></svg>
          <input type="search" class="cv-br-search" data-branch-search="1" value="${esc(query)}" placeholder="${esc(cdpT('检索分支、提交说明或 SHA，输入新名可新建…', 'Search branches, commit or SHA, or type new name…'))}" aria-label="${esc(cdpT('检索 Git 分支', 'Search Git branches'))}" autocomplete="off" spellcheck="false" />
          <button type="button" class="cv-br-clear-btn" data-branch-clear-search="1" aria-label="${esc(cdpT('清空检索词', 'Clear search'))}" style="${query ? '' : 'display:none'}">×</button>
          <div class="cv-br-scope" role="tablist" aria-label="${esc(cdpT('分支来源筛选', 'Branch scope'))}">
            <button type="button" class="${scope === 'all' ? 'is-active' : ''}" data-branch-scope="all" role="tab" aria-selected="${scope === 'all' ? 'true' : 'false'}">${esc(cdpT('全部', 'All'))}${data ? `<span>${totalBranches}</span>` : ''}</button>
            <button type="button" class="${scope === 'local' ? 'is-active' : ''}" data-branch-scope="local" role="tab" aria-selected="${scope === 'local' ? 'true' : 'false'}">${esc(cdpT('本地', 'Local'))}${data ? `<span>${totalLocal}</span>` : ''}</button>
            <button type="button" class="${scope === 'remote' ? 'is-active' : ''}" data-branch-scope="remote" role="tab" aria-selected="${scope === 'remote' ? 'true' : 'false'}">${esc(cdpT('远端', 'Remote'))}${data ? `<span>${totalRemote}</span>` : ''}</button>
          </div>
        </div>
        ${renderBranchSwitcherBannerHtml(banner, status, switchingRef)}
        <div class="cv-br-list" data-branch-list="1">${listRender.listHtml}</div>
        <div class="cv-br-foot">
          <div class="cv-br-foot-left">
            <span class="cv-br-match-meta" data-branch-match-meta="1">${esc(matchMetaText)}</span>
            <span class="cv-br-dot" aria-hidden="true">·</span>
            <span class="cv-br-foot-path" title="${esc(activeBranchRepo.path)}">${esc(shortenDisplayPath(activeBranchRepo.path))}</span>
          </div>
          <div class="cv-br-kbd-hint">
            <kbd>↑↓</kbd><span>${esc(cdpT('选择', 'Move'))}</span>
            <kbd>↵</kbd><span>${esc(cdpT('切换', 'Switch'))}</span>
            <kbd>Esc</kbd><span>${esc(cdpT('清空', 'Clear'))}</span>
          </div>
        </div>
      </div>
    `;
  }

  const summaryPill =
    totalCount > 0
      ? `<span class="cv-pill is-ok">${esc(
          gitRepoCount > 0
            ? cdpT('{total} 个目录 · {git} 个仓库', '{total} folders · {git} repos', { total: totalCount, git: gitRepoCount })
            : cdpT('{total} 个目录', '{total} folders', { total: totalCount })
        )}</span>`
      : '';

  const subtitleParts: string[] = [modeLabel];
  if (worktreeCount > 0) subtitleParts.push(cdpT('{n} 个 Worktree', '{n} worktrees', { n: worktreeCount }));
  if (scannedSubrepos && gc?.rootDir) subtitleParts.push(shortenDisplayPath(gc.rootDir));
  if (gc?.subreposTruncated) subtitleParts.push(cdpT('已按名称截断显示前 {n} 项', 'Showing first {n} by name', { n: totalCount }));

  return `
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${renderPopSwitchBar('repos')}
        ${summaryPill}
      </div>
      <div class="cv-top-acts">
        ${renderBarConfigTriggerBtn(st.barConfigOpen)}
        <button type="button" class="cv-icon-btn" data-act="refresh" title="${esc(cdpT('重新检测本地仓库与分支', 'Refresh local folders & branches'))}">↻</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="${esc(cdpT('收起', 'Close'))}">×</button>
      </div>
    </div>
    ${renderInlineBarConfigStrip(st.inlineBarItems, st.barConfigOpen)}

    ${
      totalCount > 0
        ? `
      <div class="cv-br-ctx cv-repo-bar">
        <div class="cv-br-ctx-left">
          <span class="cv-br-ctx-repo" title="${esc(projectName)}">${esc(projectName)}</span>
          <span class="cv-repo-submeta" title="${esc(subtitleParts.join(' · '))}">${esc(subtitleParts.join(' · '))}</span>
        </div>
        <button type="button" class="cv-br-soft-btn" data-repo-copy-all="1" title="${esc(cdpT('复制全部文件夹与分支清单', 'Copy all folders and branches'))}">${esc(cdpT('复制清单', 'Copy All'))}</button>
      </div>

      <div class="cv-br-palette cv-card-grow">
        ${
          totalCount > 1
            ? `<div class="cv-br-search-bar cv-repo-search-bar">
                <svg class="cv-br-search-ico" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.8"/><path d="M10.7 10.7L14 14"/></svg>
                <input type="search" class="cv-br-search" data-repo-filter="1" placeholder="${esc(cdpT('筛选项目仓库名称、路径或当前分支…', 'Filter repositories, paths or active branches…'))}" aria-label="${esc(cdpT('筛选文件夹或分支', 'Filter folders or branches'))}" autocomplete="off" spellcheck="false" />
                <span class="cv-repo-count-hint">${esc(cdpT('{n} 项', '{n} total', { n: totalCount }))}</span>
              </div>`
            : ''
        }
        <div class="cv-repo-list">
          ${workspaces
            .map((entry) => {
              const isDetached = entry.isGitRepo && entry.branch.startsWith('detached@');
              const branchCls = !entry.isGitRepo
                ? 'is-plain'
                : isDetached
                  ? 'is-detached'
                  : 'is-branch';
              const branchText = !entry.isGitRepo
                ? cdpT('非 Git 仓库', 'Not a Git repo')
                : entry.branch || cdpT('未知分支', 'Unknown');
              const branchTitle = entry.isGitRepo
                ? `${entry.branch}${entry.headCommit ? ` (${entry.headCommit})` : ''} · ${cdpT('点击检索并切换分支', 'Click to search & switch branches')}`
                : cdpT('该目录下未检测到 .git 仓库', 'No .git repository detected');
              const searchKey = `${entry.name} ${entry.repoName} ${entry.branch} ${entry.path}`.toLowerCase();
              return `
                <div class="cv-repo-row${entry.isGitRepo ? '' : ' is-plain'}" data-repo-search="${esc(searchKey)}">
                  <span class="cv-repo-ico${entry.isGitRepo ? ' is-git' : ''}" aria-hidden="true">${entry.isGitRepo ? SVG_GIT_BRANCH : SVG_FOLDER}</span>
                  <div class="cv-repo-main">
                    <div class="cv-repo-head">
                      <span class="cv-repo-name" title="${esc(entry.name)}">${esc(entry.name)}</span>
                      ${entry.isWorktree ? `<span class="cv-repo-tag is-wt" title="${esc(cdpT('Git Worktree：{wt}', 'Git Worktree: {wt}', { wt: entry.worktreeName || entry.repoName }))}">WT</span>` : ''}
                      ${entry.kind === 'subrepo' ? `<span class="cv-repo-tag">${esc(cdpT('子仓库', 'Subrepo'))}</span>` : ''}
                      ${entry.isWorktree && entry.repoName && entry.repoName !== entry.name ? `<span class="cv-repo-origin" title="${esc(entry.repoName)}">← ${esc(entry.repoName)}</span>` : ''}
                    </div>
                    <div class="cv-repo-path" title="${esc(entry.path)}">${esc(shortenDisplayPath(entry.path))}</div>
                  </div>
                  <div class="cv-repo-right">
                    <div class="cv-repo-acts">
                      ${
                        entry.isGitRepo && entry.branch
                          ? `<button type="button" class="cv-br-ico-btn" data-icon-btn="1" data-repo-copy-branch="${esc(entry.branch)}" title="${esc(cdpT('复制分支名：{branch}', 'Copy branch: {branch}', { branch: entry.branch }))}" aria-label="${esc(cdpT('复制分支名', 'Copy branch'))}">${SVG_COPY}</button>`
                          : ''
                      }
                      <button type="button" class="cv-br-ico-btn" data-icon-btn="1" data-repo-copy-path="${esc(entry.path)}" title="${esc(cdpT('复制路径：{path}', 'Copy path: {path}', { path: entry.path }))}" aria-label="${esc(cdpT('复制路径', 'Copy path'))}">${SVG_PATH}</button>
                      <button type="button" class="cv-br-ico-btn" data-icon-btn="1" data-repo-reveal="${esc(entry.path)}" title="${esc(cdpT('在文件管理器中定位目录', 'Reveal folder in file manager'))}" aria-label="${esc(cdpT('打开目录', 'Reveal folder'))}">${SVG_REVEAL}</button>
                    </div>
                    ${
                      entry.isGitRepo
                        ? `<button type="button" class="cv-repo-branch-pill ${branchCls} is-clickable" data-repo-open-branches="${esc(entry.path)}" title="${esc(branchTitle)}"><span class="cv-repo-branch-txt">${esc(branchText)}</span><span class="cv-br-caret" aria-hidden="true">▾</span></button>`
                        : `<span class="cv-repo-branch-pill ${branchCls}" title="${esc(branchTitle)}">${esc(branchText)}</span>`
                    }
                  </div>
                </div>
              `;
            })
            .join('')}
          <div class="cv-empty" data-repo-filter-empty="1" style="display:none">${esc(cdpT('未找到匹配的文件夹或分支', 'No matching folders or branches'))}</div>
        </div>
        <div class="cv-br-foot">
          <span class="cv-br-match-meta">${esc(cdpT('点击任意仓库右侧分支标签即可检索和切换分支', 'Click any branch pill to search & switch branches'))}</span>
        </div>
      </div>
    `
        : `<div class="cv-br-palette cv-card-grow"><div class="cv-empty" style="margin:auto">${esc(cdpT('当前会话尚未关联本地项目目录；在项目中发起对话或切换至已有会话后将自动列出文件夹与分支。', 'No local project folders linked to this chat yet. Send a message or switch to an existing chat to inspect folders & branches.'))}</div></div>`
    }
  `;
}

export function renderPopoverBodyHtml(st: PopoverRenderState): string {
  if (st.kind === 'context') return renderContextPopHtml(st);
  if (st.kind === 'speed') return renderSpeedPopHtml(st);
  if (st.kind === 'task') return renderTaskPopHtml(st);
  if (st.kind === 'repos') return renderReposPopHtml(st);
  return renderUsagePopHtml(st);
}

export const UNIFIED_POPOVER_WIDTH = 616;
export const UNIFIED_POPOVER_HEIGHT = 560;

export function getPopoverWidth(_kind: PopKind): number {
  return UNIFIED_POPOVER_WIDTH;
}

// ---------------------------------------------------------------------------
// Shadow DOM 隔离样式（融合 24 套主题色盘、含扁平精简与元素风格、零外层上下滚动条）
// ---------------------------------------------------------------------------
export function buildStandalonePopoverCss(
  isDark: boolean,
  kind: PopKind,
  themeMode: PrismThemeMode = 'host'
): string {
  const themeSpec = themeMode !== 'host' ? getPrismThemeSpec(themeMode) : undefined;
  const themePop = themeSpec?.popover;
  const isFlat = Boolean(themeSpec?.flat);
  const panelBg = themePop?.panelBg ?? (isDark ? 'rgba(17, 19, 26, 0.98)' : 'rgba(255, 255, 255, 0.985)');
  const cardBg = themePop?.cardBg ?? (isDark ? 'rgba(255, 255, 255, 0.033)' : '#f8fafc');
  const subCardBg = themePop?.subCardBg ?? (isDark ? 'rgba(255, 255, 255, 0.032)' : '#ffffff');
  const border = themePop?.border ?? (isDark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(148, 163, 184, 0.28)');
  const borderSub = themePop?.borderSub ?? (isDark ? 'rgba(255, 255, 255, 0.072)' : 'rgba(148, 163, 184, 0.18)');
  const text = themePop?.text ?? (isDark ? '#eceef2' : '#0f172a');
  const muted = themePop?.muted ?? (isDark ? '#949cad' : '#64748b');
  const hoverBg = themePop?.hoverBg ?? (isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(15, 23, 42, 0.045)');
  const trackBg = themePop?.trackBg ?? (isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(15, 23, 42, 0.08)');
  const indigo = themePop?.indigo ?? (isDark ? '#818cf8' : '#4f46e5');
  const rim =
    themePop?.rim ??
    (isDark
      ? 'linear-gradient(90deg, transparent 8%, rgba(147, 197, 253, 0.42) 50%, transparent 92%)'
      : 'linear-gradient(90deg, transparent 8%, rgba(99, 102, 241, 0.42) 50%, transparent 92%)');
  const panelShadow = isFlat
    ? isDark
      ? '0 12px 30px rgba(0, 0, 0, 0.46), 0 2px 6px rgba(0, 0, 0, 0.26)'
      : '0 10px 26px rgba(15, 23, 42, 0.10), 0 2px 6px rgba(15, 23, 42, 0.04)'
    : `inset 0 1px 0 rgba(255, 255, 255, ${isDark ? '0.09' : '0.96'}), 0 20px 52px -12px rgba(15, 23, 42, ${isDark ? '0.72' : '0.18'}), 0 3px 12px rgba(15, 23, 42, ${isDark ? '0.32' : '0.05'})`;
  const theadBg = themePop?.theadBg ?? (isDark ? '#181b24' : '#f8fafc');
  const panelW = getPopoverWidth(kind);

  return `
    *, *::before, *::after { box-sizing: border-box; }
    .cv-panel {
      position: fixed;
      pointer-events: auto;
      width: ${panelW}px;
      max-width: calc(100vw - 24px);
      container: cv-panel / inline-size;
      display: flex;
      flex-direction: column;
      background: ${panelBg};
      border: 1px solid ${border};
      border-radius: ${isFlat ? '10px' : '13px'};
      box-shadow: ${panelShadow};
      color: ${text};
      font: 10.5px/1.38 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      overflow: hidden;
    }
    .cv-panel::before {
      content: "";
      position: absolute;
      left: 24px; right: 24px; top: 0; height: ${rim === 'none' ? '0' : '1px'};
      background: ${rim};
      pointer-events: none;
      z-index: 3;
    }
    .cv-body {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      overflow-x: hidden;
      overscroll-behavior: contain;
      padding: 9px 11px 10px;
    }
    .cv-body > * {
      flex-shrink: 0;
    }
    .cv-body::-webkit-scrollbar { width: 4px; height: 4px; }
    .cv-body::-webkit-scrollbar-thumb { background: ${border}; border-radius: 99px; }
    .cv-card-grow {
      flex: 1 1 0;
      min-height: 0;
      display: flex !important;
      flex-direction: column;
    }
    .cv-trend-card {
      min-height: 132px;
      justify-content: space-between;
    }
    .cv-trend-card .cv-speed-chart-wrap {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      align-items: center;
    }

    /* 无大标题栏：严格单行不换行首行信息与微按钮 */
    .cv-top-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: nowrap;
      gap: 6px;
      margin-bottom: 7px;
      min-width: 0;
    }
    .cv-top-pills {
      display: flex;
      align-items: center;
      flex-wrap: nowrap;
      gap: 4px;
      flex: 1 1 auto;
      min-width: 0;
      overflow: hidden;
    }
    .cv-top-pills > .cv-pop-switch {
      flex-shrink: 0;
    }
    .cv-top-acts {
      display: flex;
      align-items: center;
      gap: 2.5px;
      flex-shrink: 0;
    }
    .cv-icon-btn {
      display: inline-grid;
      place-items: center;
      width: 21px;
      height: 21px;
      padding: 0;
      margin: 0;
      border-radius: 5.5px;
      border: 1px solid transparent;
      background: transparent;
      color: ${muted};
      font-size: 11.5px;
      line-height: 1;
      cursor: pointer;
      transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
    }
    .cv-icon-btn:hover { background: ${hoverBg}; color: ${text}; border-color: ${borderSub}; }

    .cv-model-badge {
      display: inline-block;
      flex: 0 1 auto;
      min-width: 56px;
      max-width: 152px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 9.5px;
      font-weight: 600;
      line-height: 1.25;
      padding: 1.5px 6px;
      border-radius: 5px;
      background: ${isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(14, 165, 233, 0.10)'};
      border: 1px solid ${isDark ? 'rgba(56, 189, 248, 0.34)' : 'rgba(14, 165, 233, 0.28)'};
      color: ${isDark ? '#7dd3fc' : '#0369a1'};
    }
    .cv-pill {
      display: inline-flex;
      align-items: center;
      flex-shrink: 0;
      gap: 3px;
      font-size: 9px;
      font-weight: 600;
      line-height: 1.25;
      padding: 1.5px 5.5px;
      border-radius: 999px;
      border: 1px solid ${borderSub};
      background: ${cardBg};
      color: ${muted};
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .cv-pill.is-ok {
      background: rgba(16, 185, 129, 0.13);
      border-color: rgba(16, 185, 129, 0.32);
      color: ${isDark ? '#6ee7b7' : '#047857'};
    }
    .cv-pill.is-warn {
      background: rgba(245, 158, 11, 0.13);
      border-color: rgba(245, 158, 11, 0.36);
      color: ${isDark ? '#fcd34d' : '#b45309'};
    }
    .cv-pill.is-danger {
      background: rgba(244, 63, 94, 0.14);
      border-color: rgba(244, 63, 94, 0.40);
      color: ${isDark ? '#fda4af' : '#be123c'};
    }

    .cv-card {
      display: block;
      background: ${cardBg};
      border: 1px solid ${borderSub};
      border-radius: 9px;
      padding: 8px 10px;
      margin-bottom: 7px;
    }
    .cv-card:last-child { margin-bottom: 0; }
    .cv-sec-title {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 5px;
      font-size: 9.5px;
      font-weight: 600;
      color: ${muted};
    }
    .cv-lbl { font-size: 9px; color: ${muted}; }
    .cv-empty { font-size: 9.5px; color: ${muted}; text-align: center; padding: 10px 0; }

    /* 上下文可视化双列布局（匹配 122x122 光学水晶三棱镜舞台） */
    .cv-ctx-grid {
      display: grid;
      grid-template-columns: 124px minmax(0, 1fr);
      gap: 12px;
      align-items: center;
    }
    .cv-viz-col {
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .cv-ctx-right { min-width: 0; display: block; }
    .cv-nums-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 2px;
    }
    .cv-used-big {
      font-size: 17px;
      font-weight: 700;
      line-height: 1.15;
      letter-spacing: -0.025em;
      font-variant-numeric: tabular-nums;
      color: ${text};
    }
    .cv-limit-sub { font-size: 10px; font-weight: 500; color: ${muted}; font-variant-numeric: tabular-nums; }
    .cv-rem-line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 9.5px;
      font-weight: 600;
      color: ${isDark ? '#5eead4' : '#0f766e'};
      font-variant-numeric: tabular-nums;
      margin-bottom: 7px;
    }
    .cv-eta-hint { font-size: 9px; color: ${muted}; white-space: nowrap; }
    .cv-eta-warn { font-size: 9px; color: ${isDark ? '#fda4af' : '#be123c'}; font-weight: 600; white-space: nowrap; }

    /* ≥80% 一键压缩按钮 */
    .cv-compact-btn {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      height: 22px;
      padding: 0 8px;
      border-radius: 999px;
      border: 1px solid rgba(244, 63, 94, 0.48);
      background: linear-gradient(135deg, rgba(244, 63, 94, 0.22), rgba(249, 115, 22, 0.20));
      color: ${isDark ? '#fecdd3' : '#be123c'};
      font: 650 9.5px/1 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      cursor: pointer;
      white-space: nowrap;
      transition: filter 140ms ease, transform 120ms ease;
    }
    .cv-compact-btn:hover { filter: brightness(1.12); transform: translateY(-0.5px); }
    .cv-notice {
      font-size: 9px;
      color: ${isDark ? '#fcd34d' : '#b45309'};
      background: rgba(245, 158, 11, 0.12);
      border: 1px solid rgba(245, 158, 11, 0.28);
      border-radius: 5px;
      padding: 3px 6px;
      margin-bottom: 6px;
    }

    /* 9 种可视化样式切换条（含默认品牌三棱镜与四芒星晶） */
    .cv-viz-bar {
      display: grid;
      grid-template-columns: repeat(9, minmax(0, 1fr));
      gap: 3px;
      margin-top: 8px;
      padding-top: 7px;
      border-top: 1px solid ${borderSub};
    }
    .cv-viz-btn {
      border: 1px solid transparent;
      background: ${isDark ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.035)'};
      color: ${muted};
      border-radius: 5.5px;
      padding: 3.5px 2px;
      font: 600 9px/1.15 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      cursor: pointer;
      white-space: nowrap;
      text-align: center;
      transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
    }
    .cv-viz-btn:hover { background: ${hoverBg}; color: ${text}; }
    .cv-viz-btn.is-active {
      background: ${isDark ? 'rgba(56, 189, 248, 0.18)' : '#ffffff'};
      border-color: ${isDark ? 'rgba(56, 189, 248, 0.42)' : 'rgba(99, 102, 241, 0.36)'};
      color: ${isDark ? '#7dd3fc' : indigo};
      box-shadow: 0 1px 2px rgba(15, 23, 42, ${isDark ? '0.32' : '0.07'});
    }

    /* 迷你分段切丸 */
    .cv-track-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 4px;
    }
    .cv-seg {
      display: inline-flex;
      align-items: center;
      padding: 1.5px;
      border-radius: 5.5px;
      gap: 1.5px;
      background: ${isDark ? 'rgba(0, 0, 0, 0.28)' : 'rgba(15, 23, 42, 0.055)'};
      border: 1px solid ${borderSub};
      flex-shrink: 0;
    }
    .cv-seg button {
      border: none;
      margin: 0;
      background: transparent;
      color: ${muted};
      font: 600 9px/1.2 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      padding: 2px 6px;
      border-radius: 4px;
      cursor: pointer;
      white-space: nowrap;
    }
    .cv-seg button.is-active {
      background: ${isDark ? 'rgba(255, 255, 255, 0.14)' : '#ffffff'};
      color: ${text};
      box-shadow: 0 1px 2px rgba(15, 23, 42, ${isDark ? '0.35' : '0.08'});
    }

    .cv-main-track {
      position: relative;
      height: 7.5px;
      border-radius: 999px;
      overflow: hidden;
      background: ${trackBg};
      display: flex;
      width: 100%;
    }
    .cv-zone-warn { position: absolute; left: 60%; width: 20%; top: 0; bottom: 0; background: rgba(245, 158, 11, 0.16); pointer-events: none; }
    .cv-zone-crit { position: absolute; left: 80%; width: 20%; top: 0; bottom: 0; background: rgba(244, 63, 94, 0.20); pointer-events: none; }
    .cv-seg-bar { position: relative; z-index: 1; display: block; height: 100%; flex-shrink: 0; }
    .cv-sub-track {
      height: 4.5px;
      border-radius: 999px;
      overflow: hidden;
      display: flex;
      gap: 1.5px;
      background: ${trackBg};
      margin-top: 3.5px;
      width: 100%;
    }
    .cv-legend { display: flex; flex-wrap: wrap; gap: 3px 8px; margin-top: 5px; }
    .cv-legend-item {
      display: inline-flex;
      align-items: center;
      gap: 3.5px;
      font-size: 9px;
      color: ${muted};
      font-variant-numeric: tabular-nums;
      line-height: 1.25;
    }
    .cv-dot { width: 5.5px; height: 5.5px; border-radius: 50%; flex-shrink: 0; display: inline-block; }

    /* KPI 卡片 */
    .cv-kpi-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; margin-bottom: 7px; }
    .cv-kpi-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6.5px; }
    .cv-kpi {
      background: ${subCardBg};
      border: 1px solid ${borderSub};
      border-radius: 8.5px;
      padding: 7px 9px;
      min-width: 0;
    }
    .cv-kpi-lbl { font-size: 9px; color: ${muted}; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .cv-kpi-val {
      font-size: 13px;
      font-weight: 700;
      color: ${text};
      line-height: 1.25;
      margin-top: 2px;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.02em;
    }
    .cv-kpi-val.is-speed { color: ${isDark ? '#fbbf24' : '#d97706'}; }
    .cv-kpi-val.is-save { color: ${isDark ? '#34d399' : '#059669'}; }
    .cv-kpi-sub { font-size: 8.5px; color: ${muted}; line-height: 1.25; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .cv-svg-chart { width: 100%; display: block; }
    .cv-chart-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 3px;
      font-size: 9px;
      color: ${muted};
      font-variant-numeric: tabular-nums;
    }

    /* 最新一轮明细 */
    .cv-latest-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px; margin-top: 4px; }
    .cv-latest-cell {
      background: ${subCardBg};
      border: 1px solid ${borderSub};
      border-radius: 6.5px;
      padding: 4.5px 6.5px;
      min-width: 0;
    }
    .cv-latest-k { font-size: 8.5px; color: ${muted}; line-height: 1.2; }
    .cv-latest-v {
      font-size: 10.5px;
      font-weight: 650;
      color: ${text};
      margin-top: 1.5px;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cv-latest-v.is-up { color: ${isDark ? '#fbbf24' : '#d97706'}; }
    .cv-latest-v.is-down { color: ${isDark ? '#34d399' : '#059669'}; }

    /* 紧凑性能表（自动吃满剩余高度，零外层滚动条） */
    .cv-speed-tbl-wrap {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    .cv-speed-tbl-wrap::-webkit-scrollbar { width: 4px; }
    .cv-speed-tbl-wrap::-webkit-scrollbar-thumb { background: ${border}; border-radius: 99px; }
    .cv-tbl { width: 100%; border-collapse: collapse; font-size: 9.5px; font-variant-numeric: tabular-nums; }
    .cv-tbl th {
      text-align: left; font-size: 8.5px; font-weight: 600; color: ${muted};
      padding: 0 4px 4.5px; border-bottom: 1px solid ${borderSub};
    }
    .cv-tbl th.r, .cv-tbl td.r { text-align: right; }
    .cv-tbl td {
      padding: 4px 4px;
      border-bottom: 1px solid ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.045)'};
      color: ${text};
      white-space: nowrap;
    }
    .cv-tbl tr:last-child td { border-bottom: none; }
    .cv-tbl .mut, .cv-req-tbl .mut { color: ${muted}; }
    .cv-tbl .fast, .cv-req-tbl .fast { color: ${isDark ? '#4ade80' : '#16a34a'}; font-weight: 600; }
    .cv-tbl .mid, .cv-req-tbl .mid { color: ${isDark ? '#fbbf24' : '#d97706'}; font-weight: 600; }
    .cv-tbl .slow, .cv-req-tbl .slow { color: ${isDark ? '#fb7185' : '#e11d48'}; font-weight: 600; }

    /* 5h / 7d 额度与重置时间双联卡（默认置于用量弹框顶部） */
    .cv-quota-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px;
      margin-bottom: 6px;
    }
    .cv-qcard {
      background: ${subCardBg};
      border: 1px solid ${borderSub};
      border-radius: 8px;
      padding: 6px 8.5px;
      min-width: 0;
    }
    .cv-qcard-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 4px;
    }
    .cv-qcard-lbl {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 9.5px;
      font-weight: 600;
      color: ${text};
      white-space: nowrap;
    }
    .cv-qbadge {
      font-size: 8px;
      font-weight: 600;
      padding: 0.5px 4px;
      border-radius: 4px;
      background: ${isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.06)'};
      color: ${muted};
    }
    .cv-qcard-pct {
      font-size: 12px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.02em;
    }
    .cv-qcard-pct.is-ok { color: ${isDark ? '#34d399' : '#059669'}; }
    .cv-qcard-pct.is-warn { color: ${isDark ? '#fbbf24' : '#d97706'}; }
    .cv-qcard-pct.is-danger { color: ${isDark ? '#fb7185' : '#e11d48'}; }
    .cv-qcard-pct.mut { color: ${muted}; }
    .cv-qtrack {
      height: 4.5px;
      border-radius: 999px;
      background: ${trackBg};
      overflow: hidden;
    }
    .cv-qfill {
      height: 100%;
      border-radius: 999px;
    }
    .cv-qcard-reset {
      margin-top: 3.5px;
      font-size: 8.5px;
      color: ${muted};
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* 用量热力图 + 3 格筛选卡 + 10 列明细表 */
    .cv-hm-card { background: ${subCardBg}; }
    .cv-hm-wrap { width: 100%; overflow-x: auto; }
    .cv-hm-svg { width: 100%; height: auto; display: block; }
    .cv-hm-legend {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 5px;
      font-size: 9px;
      color: ${muted};
    }
    .cv-hm-scale { display: inline-flex; align-items: center; gap: 3px; }
    .cv-hm-sq { width: 9px; height: 9px; border-radius: 2.5px; display: inline-block; box-sizing: border-box; }

    .cv-summary-line {
      font-size: 9.5px;
      color: ${muted};
      padding: 1px 2px 6px;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cv-filter-3 {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      background: ${subCardBg};
      border: 1px solid ${borderSub};
      border-radius: 9px;
      overflow: hidden;
      margin-bottom: 7px;
    }
    .cv-fcard {
      position: relative;
      text-align: left;
      border: none;
      border-right: 1px solid ${borderSub};
      background: transparent;
      padding: 8px 11px 9px;
      cursor: pointer;
      color: ${text};
      font: inherit;
      transition: background-color 140ms ease;
    }
    .cv-fcard:last-child { border-right: none; }
    .cv-fcard:hover { background: ${hoverBg}; }
    .cv-fcard.is-active::after {
      content: "";
      position: absolute;
      left: 0; right: 0; bottom: 0;
      height: 2px;
      background: ${indigo};
    }
    .cv-fcard-k { font-size: 9.5px; color: ${muted}; }
    .cv-fcard-v { margin-top: 2px; font-variant-numeric: tabular-nums; }
    .cv-fcard-v strong { font-size: 16px; font-weight: 700; letter-spacing: -0.02em; color: ${text}; }
    .cv-fcard-v span { font-size: 9.5px; color: ${muted}; margin-left: 2px; }
    .cv-fcard-s {
      margin-top: 2px;
      font-size: 9px;
      color: ${muted};
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .cv-view-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 5px;
    }
    .cv-req-wrap {
      flex: 1 1 0;
      min-height: 112px;
      overflow: auto;
      overscroll-behavior: contain;
      border: 1px solid ${borderSub};
      border-radius: 8.5px;
      background: ${subCardBg};
    }
    .cv-req-wrap::-webkit-scrollbar { width: 4px; height: 4px; }
    .cv-req-wrap::-webkit-scrollbar-thumb { background: ${border}; border-radius: 99px; }
    .cv-req-tbl {
      width: 100%;
      border-collapse: collapse;
      font-size: 9px;
      font-variant-numeric: tabular-nums;
    }
    .cv-req-tbl thead th {
      position: sticky;
      top: 0;
      z-index: 2;
      background: ${theadBg};
      color: ${muted};
      font-size: 8px;
      font-weight: 600;
      text-align: left;
      padding: 5px 4px;
      border-bottom: 1px solid ${borderSub};
      white-space: nowrap;
    }
    .cv-req-tbl th.r, .cv-req-tbl td.r { text-align: right; }
    .cv-req-tbl tbody td {
      padding: 4.2px 4px;
      border-bottom: 1px solid ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.048)'};
      color: ${text};
      white-space: nowrap;
    }
    .cv-req-tbl tbody tr:last-child td { border-bottom: none; }
    .cv-req-tbl tbody tr:hover td { background: ${hoverBg}; }
    .cv-mod-cell { max-width: 96px; overflow: hidden; text-overflow: ellipsis; font-weight: 500; }
    .cv-req-tbl td.cost { color: ${isDark ? '#34d399' : '#059669'}; font-weight: 600; }
    .cv-st { font-size: 9px; font-weight: 600; }
    .cv-st.is-ok { color: ${isDark ? '#34d399' : '#059669'}; }
    .cv-st.is-err { color: ${isDark ? '#fb7185' : '#e11d48'}; }

    /* 本会话拆解左右双栏结构（左：Token 构成；右：上下文解剖台清单，防纵向挤压并支持窄屏回退） */
    .cv-session-stack {
      flex: 1 1 0;
      min-height: 184px;
      display: grid;
      grid-template-columns: minmax(212px, 228px) minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr);
      gap: 7px;
    }
    .cv-session-stack > .cv-card {
      min-height: 0;
      min-width: 0;
      margin-bottom: 0;
    }
    .cv-card.cv-session-summary {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 7px 9px;
    }
    .cv-donut-head {
      display: grid;
      grid-template-columns: 56px minmax(0, 1fr);
      gap: 8px;
      align-items: center;
    }
    .cv-donut-svg { width: 56px; height: 56px; display: block; }
    .cv-donut-metrics {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 4.5px;
      margin-top: 6px;
    }
    .cv-donut-cell {
      background: ${subCardBg};
      border: 1px solid ${borderSub};
      border-radius: 7px;
      padding: 4px 6px;
      min-width: 0;
    }
    .cv-donut-cell-v {
      margin-top: 1.5px;
      font-size: 10.5px;
      color: ${text};
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cv-cat-list {
      flex: 1 1 0;
      min-height: 0;
      overflow-y: auto;
      scrollbar-gutter: stable;
      overscroll-behavior: contain;
      padding-right: 2px;
    }
    .cv-cat-list::-webkit-scrollbar { width: 4px; }
    .cv-cat-list::-webkit-scrollbar-thumb { background: ${border}; border-radius: 99px; }
    .cv-save-strip {
      display: flex; flex-direction: column; justify-content: center; gap: 1.5px;
      min-width: 0; padding: 5px 7px; border-radius: 7px;
      background: rgba(16, 185, 129, 0.10); border: 1px solid rgba(16, 185, 129, 0.24);
      font-size: 8.5px; line-height: 1.3; color: ${isDark ? '#6ee7b7' : '#047857'}; font-variant-numeric: tabular-nums;
    }
    .cv-save-strip.is-muted {
      background: ${subCardBg}; border-color: ${borderSub}; color: ${muted};
    }
    .cv-save-strip-main {
      font-size: 9px; font-weight: 600;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .cv-save-strip-sub {
      opacity: 0.92;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .cv-cat-item { margin-bottom: 6.5px; }
    .cv-cat-item:last-child { margin-bottom: 0; }
    .cv-cat-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 9.5px; font-variant-numeric: tabular-nums; }
    .cv-cat-name { min-width: 0; overflow: hidden; }
    .cv-cat-lbl { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cv-cat-val { flex-shrink: 0; white-space: nowrap; }
    .cv-bar-track { height: 4px; border-radius: 99px; background: ${trackBg}; overflow: hidden; margin-top: 2.5px; }
    .cv-bar-fill { height: 100%; border-radius: 99px; }
    .cv-chips { display: flex; flex-wrap: wrap; gap: 3px; margin-top: 3.5px; }
    .cv-chip {
      font-size: 8.5px; line-height: 1.25; padding: 1px 5px; border-radius: 4px;
      background: ${isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.05)'}; color: ${muted};
    }
    @container cv-panel (inline-size < 470px) {
      .cv-session-stack {
        flex: 1 0 auto;
        min-height: auto;
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(180px, 1fr);
      }
      .cv-session-stack > .cv-card-grow {
        min-height: 180px;
      }
    }

    /* 顶部五弹框无缝切换微胶囊 */
    .cv-pop-switch {
      display: inline-flex;
      padding: 2px;
      gap: 1.5px;
      border-radius: 7px;
      background: ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.055)'};
      border: 1px solid ${borderSub};
    }
    .cv-pop-sw-btn {
      appearance: none;
      border: none;
      background: transparent;
      color: ${muted};
      font-size: 9.5px;
      font-weight: 600;
      padding: 2.5px 5.5px;
      border-radius: 5px;
      cursor: pointer;
      white-space: nowrap;
      transition: all 140ms ease;
    }
    .cv-pop-sw-btn:hover { color: ${text}; }
    .cv-pop-sw-btn.is-active {
      background: ${isDark ? 'rgba(56,189,248,0.2)' : 'rgba(14,165,233,0.14)'};
      color: ${isDark ? '#7dd3fc' : '#0369a1'};
    }

    /* 速度图实时交互悬浮速率气泡 */
    .cv-speed-chart-wrap {
      position: relative;
      width: 100%;
      cursor: crosshair;
    }
    .cv-bar-rect { transition: opacity 120ms ease, filter 120ms ease; cursor: pointer; }
    .cv-bar-rect.is-hovered { opacity: 1 !important; filter: brightness(1.24); }
    .cv-dot-pt { transition: r 120ms ease, filter 120ms ease; cursor: pointer; }
    .cv-dot-pt.is-hovered { filter: drop-shadow(0 0 5px rgba(251,191,36,0.85)); }
    .cv-speed-tip {
      position: absolute;
      z-index: 20;
      pointer-events: none;
      padding: 5px 8px;
      border-radius: 8px;
      background: ${isDark ? 'rgba(12, 16, 26, 0.96)' : 'rgba(255, 255, 255, 0.98)'};
      border: 1px solid ${isDark ? 'rgba(148, 187, 255, 0.34)' : 'rgba(15, 23, 42, 0.16)'};
      box-shadow: 0 8px 22px rgba(0,0,0,0.26);
      color: ${text};
      font-size: 9.5px;
      line-height: 1.4;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
      transform: translate(-50%, -100%);
    }
    .cv-speed-tip strong { color: ${isDark ? '#fde68a' : '#b45309'}; font-size: 10.5px; }

    /* 任务进度弹框样式 */
    .cv-task-hero { display: flex; align-items: center; gap: 11px; padding: 9px 11px; }
    .cv-task-ring-wrap { position: relative; width: 44px; height: 44px; flex-shrink: 0; display: grid; place-items: center; }
    .cv-task-ring-txt { position: absolute; font-size: 10px; font-weight: 700; color: ${text}; font-variant-numeric: tabular-nums; }
    .cv-task-title { font-size: 12px; font-weight: 700; color: ${text}; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cv-task-sub { font-size: 10px; color: ${muted}; margin-top: 1.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cv-task-meta { display: flex; gap: 6px; font-size: 9px; color: ${muted}; margin-top: 3.5px; font-variant-numeric: tabular-nums; }
    .cv-task-meta strong { color: ${text}; }
    .cv-task-list { display: flex; flex-direction: column; gap: 4px; max-height: 158px; overflow-y: auto; overscroll-behavior: contain; }
    .cv-task-row {
      display: flex; align-items: center; gap: 7px; padding: 4.5px 8px; border-radius: 6.5px;
      font-size: 10.5px; color: ${text}; background: ${isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.028)'};
    }
    .cv-task-row.is-active { background: ${isDark ? 'rgba(56,189,248,0.14)' : 'rgba(14,165,233,0.10)'}; font-weight: 600; }
    .cv-task-row.is-done { color: ${muted}; }
    .cv-task-row.is-done .cv-task-ico { color: #22c55e; }
    .cv-task-row.is-active .cv-task-ico { color: #38bdf8; }
    .cv-task-row.is-err .cv-task-ico { color: #fb7185; }
    .cv-task-ico { width: 12px; text-align: center; font-weight: 700; flex-shrink: 0; }
    .cv-task-row-t { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cv-task-st { font-size: 8.5px; color: ${muted}; flex-shrink: 0; padding: 1px 5px; border-radius: 999px; background: ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.05)'}; }
    .cv-task-row.is-active .cv-task-st { color: ${isDark ? '#7dd3fc' : '#0369a1'}; background: ${isDark ? 'rgba(56,189,248,0.18)' : 'rgba(14,165,233,0.14)'}; }
    .cv-timeline { flex: 1 1 0; min-height: 0; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 4.5px; padding-right: 2px; }
    .cv-timeline::-webkit-scrollbar { width: 4px; }
    .cv-timeline::-webkit-scrollbar-thumb { background: ${border}; border-radius: 99px; }
    .cv-tl-row {
      display: flex; align-items: center; gap: 8px; font-size: 10px; color: ${text};
      padding: 4.5px 8px; border-radius: 6.5px;
      background: ${subCardBg}; border: 1px solid ${borderSub};
    }
    .cv-tl-row.is-running {
      border-color: ${isDark ? 'rgba(56,189,248,0.38)' : 'rgba(14,165,233,0.34)'};
      background: ${isDark ? 'rgba(56,189,248,0.08)' : 'rgba(14,165,233,0.06)'};
    }
    .cv-tl-dot { width: 6px; height: 6px; border-radius: 50%; background: #22c55e; flex-shrink: 0; }
    .cv-tl-row.is-running .cv-tl-dot { background: #38bdf8; box-shadow: 0 0 0 3px rgba(56,189,248,0.28); }
    .cv-tl-lbl { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cv-tl-dur { font-variant-numeric: tabular-nums; color: ${muted}; flex-shrink: 0; font-size: 9px; padding: 1px 5px; border-radius: 4px; background: ${isDark ? 'rgba(255,255,255,0.045)' : 'rgba(15,23,42,0.045)'}; }
    .cv-tl-row.is-running .cv-tl-dur { color: #38bdf8; font-weight: 600; }

    /* 底栏展示项快捷勾选条（五弹框共享） */
    .cv-icon-btn.is-active {
      background: ${isDark ? 'rgba(56,189,248,0.2)' : 'rgba(14,165,233,0.14)'};
      border-color: ${isDark ? 'rgba(56,189,248,0.42)' : 'rgba(14,165,233,0.34)'};
      color: ${isDark ? '#7dd3fc' : '#0369a1'};
    }
    .cv-bar-cfg {
      padding: 7px 9px !important;
      margin-bottom: 7px;
      border-color: ${isDark ? 'rgba(56,189,248,0.26)' : 'rgba(14,165,233,0.24)'} !important;
      background: ${isDark ? 'rgba(56,189,248,0.06)' : 'rgba(14,165,233,0.045)'} !important;
    }
    .cv-bar-cfg-head {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      margin-bottom: 6px;
    }
    .cv-bar-cfg-title { font-size: 10px; font-weight: 600; color: ${text}; }
    .cv-bar-cfg-hint { font-size: 9px; color: ${muted}; }
    .cv-bar-cfg-pills { display: flex; flex-wrap: wrap; gap: 5px; }
    .cv-bar-cfg-chip {
      appearance: none;
      display: inline-flex; align-items: center; gap: 5px;
      height: 23px; padding: 0 8px;
      border-radius: 6px;
      border: 1px solid ${borderSub};
      background: ${subCardBg};
      color: ${muted};
      font: 500 10px/1 inherit;
      cursor: pointer;
      transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
    }
    .cv-bar-cfg-chip:hover { border-color: ${border}; color: ${text}; }
    .cv-bar-cfg-chip.is-on {
      border-color: ${isDark ? 'rgba(56,189,248,0.46)' : 'rgba(14,165,233,0.42)'};
      background: ${isDark ? 'rgba(56,189,248,0.16)' : 'rgba(14,165,233,0.11)'};
      color: ${isDark ? '#bae6fd' : '#0369a1'};
      font-weight: 600;
    }
    .cv-bar-cfg-chk {
      width: 11px; height: 11px; border-radius: 3px;
      display: inline-flex; align-items: center; justify-content: center;
      font-size: 8.5px; line-height: 1;
      border: 1px solid ${border};
      background: transparent;
    }
    .cv-bar-cfg-chip.is-on .cv-bar-cfg-chk {
      border-color: transparent;
      background: ${isDark ? '#38bdf8' : '#0284c7'};
      color: #ffffff;
    }

    /* 项目仓库与分支命令面板（单层极简表面 + 无框行 + 悬停显露操作） */
    .cv-br-ctx {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 2px 2px 8px;
      min-width: 0;
    }
    .cv-br-ctx-left {
      display: flex; align-items: center; gap: 6px; min-width: 0; flex: 1 1 auto; overflow: hidden;
    }
    .cv-br-ctx-ico {
      display: inline-flex; align-items: center; flex-shrink: 0;
      color: ${isDark ? '#38bdf8' : '#0284c7'};
    }
    .cv-br-ctx-repo {
      font-size: 13px; font-weight: 700; color: ${text}; letter-spacing: -0.01em;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex-shrink: 0; max-width: 170px;
    }
    .cv-br-ctx-sep { color: ${muted}; opacity: 0.45; font-size: 12px; flex-shrink: 0; }
    .cv-br-ctx-branch {
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 12px; font-weight: 600;
      color: ${isDark ? '#7dd3fc' : '#0369a1'};
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      flex: 0 1 auto; min-width: 0; max-width: 195px;
    }
    .cv-br-ctx-branch.is-detached { color: ${isDark ? '#fcd34d' : '#b45309'}; }
    .cv-br-ctx-dot {
      display: inline-flex; align-items: center; gap: 4.5px; flex-shrink: 0;
      font-size: 10.5px; font-weight: 500; white-space: nowrap;
      font-variant-numeric: tabular-nums; margin-left: 2px;
    }
    .cv-br-ctx-dot i { width: 6px; height: 6px; border-radius: 99px; display: inline-block; }
    .cv-br-ctx-dot.is-clean { color: ${isDark ? '#6ee7b7' : '#047857'}; }
    .cv-br-ctx-dot.is-clean i { background: #10b981; }
    .cv-br-ctx-dot.is-dirty { color: ${isDark ? '#fcd34d' : '#b45309'}; }
    .cv-br-ctx-dot.is-dirty i { background: #f59e0b; }
    .cv-br-ctx-acts { display: inline-flex; align-items: center; gap: 2px; flex-shrink: 0; }
    .cv-br-back-btn {
      appearance: none; flex-shrink: 0;
      display: inline-flex; align-items: center; height: 24px; padding: 0 7px; border-radius: 6px;
      border: 0; background: transparent; color: ${muted};
      font-family: inherit; font-size: 11px; font-weight: 600; line-height: 1;
      cursor: pointer; white-space: nowrap;
      transition: background-color 120ms ease, color 120ms ease;
    }
    .cv-br-back-btn:hover { background: ${hoverBg}; color: ${text}; }
    .cv-br-repo-select {
      flex: 0 1 auto; min-width: 72px; max-width: 138px;
      height: 24px; padding: 0 6px 0 7px; border-radius: 6px;
      border: 1px solid transparent; background: ${isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.045)'};
      color: ${text}; text-overflow: ellipsis;
      font-family: inherit; font-size: 11.5px; font-weight: 600; line-height: 1.2;
      outline: none; cursor: pointer;
      transition: background-color 120ms ease, border-color 120ms ease;
    }
    .cv-br-repo-select:hover { border-color: ${border}; }
    .cv-br-repo-select:focus { border-color: ${isDark ? 'rgba(56,189,248,0.55)' : 'rgba(2,132,199,0.5)'}; }
    .cv-br-ico-btn {
      appearance: none;
      display: inline-flex; align-items: center; justify-content: center;
      width: 26px; height: 26px; padding: 0; border-radius: 6.5px;
      border: 0; background: transparent; color: ${muted};
      font-family: inherit; font-size: 12px; line-height: 1;
      cursor: pointer; flex-shrink: 0;
      transition: background-color 120ms ease, color 120ms ease;
    }
    .cv-br-ico-btn:hover:not(:disabled) { background: ${hoverBg}; color: ${text}; }
    .cv-br-ico-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .cv-br-ico-btn.is-copied { color: ${isDark ? '#34d399' : '#059669'}; }
    @keyframes cvBrSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    .cv-br-fetch-btn.is-spinning svg { animation: cvBrSpin 0.9s linear infinite; }
    .cv-br-soft-btn {
      appearance: none; flex-shrink: 0;
      display: inline-flex; align-items: center; justify-content: center;
      height: 24px; padding: 0 9px; border-radius: 6.5px;
      border: 1px solid ${borderSub}; background: ${isDark ? 'rgba(255,255,255,0.04)' : '#ffffff'}; color: ${text};
      font-family: inherit; font-size: 10.5px; font-weight: 500; line-height: 1;
      cursor: pointer; white-space: nowrap;
      transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
    }
    .cv-br-soft-btn:hover { background: ${hoverBg}; border-color: ${border}; }
    .cv-br-soft-btn.is-copied {
      border-color: ${isDark ? 'rgba(52,211,153,0.45)' : 'rgba(16,185,129,0.4)'};
      color: ${isDark ? '#6ee7b7' : '#047857'};
    }

    /* 统一单层命令面板表面 */
    .cv-br-palette {
      display: flex; flex-direction: column;
      border-radius: 10px;
      border: 1px solid ${borderSub};
      background: ${isDark ? 'rgba(255,255,255,0.024)' : '#ffffff'};
      overflow: hidden;
    }
    .cv-br-search-bar {
      display: flex; align-items: center; gap: 10px;
      height: 40px; padding: 0 10px 0 16px;
      border-bottom: 1px solid ${borderSub};
      flex-shrink: 0;
      transition: background-color 140ms ease;
    }
    .cv-br-search-bar:focus-within .cv-br-search-ico {
      color: ${isDark ? '#38bdf8' : '#0284c7'};
    }
    .cv-br-search-ico { color: ${muted}; flex-shrink: 0; transition: color 140ms ease; }
    .cv-br-search {
      flex: 1 1 auto; min-width: 0; height: 100%;
      border: 0; background: transparent; color: ${text};
      font-family: inherit; font-size: 12.5px; font-weight: 450; line-height: 1.3;
      outline: none;
    }
    .cv-br-search::placeholder { color: ${muted}; opacity: 0.72; }
    .cv-br-search::-webkit-search-cancel-button { -webkit-appearance: none; }
    .cv-br-clear-btn {
      appearance: none; flex-shrink: 0;
      width: 20px; height: 20px; border-radius: 99px;
      border: 0; background: ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)'};
      color: ${muted};
      font-family: inherit; font-size: 12px; font-weight: 600; line-height: 1;
      cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
      transition: background-color 120ms ease, color 120ms ease;
    }
    .cv-br-clear-btn:hover { background: ${hoverBg}; color: ${text}; }
    .cv-br-scope {
      display: inline-flex; align-items: center; gap: 2px; flex-shrink: 0;
      padding: 2px; border-radius: 7px;
      background: ${isDark ? 'rgba(255,255,255,0.045)' : 'rgba(15,23,42,0.045)'};
    }
    .cv-br-scope button {
      appearance: none; border: 0; background: transparent;
      display: inline-flex; align-items: center; gap: 4px;
      height: 22px; padding: 0 7.5px; border-radius: 5.5px;
      color: ${muted};
      font-family: inherit; font-size: 10.5px; font-weight: 500; line-height: 1;
      cursor: pointer; white-space: nowrap;
      transition: background-color 120ms ease, color 120ms ease, box-shadow 120ms ease;
    }
    .cv-br-scope button span {
      font-size: 9.5px; opacity: 0.7; font-variant-numeric: tabular-nums;
    }
    .cv-br-scope button:hover { color: ${text}; }
    .cv-br-scope button.is-active {
      background: ${isDark ? 'rgba(255,255,255,0.11)' : '#ffffff'};
      color: ${text}; font-weight: 600;
      box-shadow: ${isDark ? 'none' : '0 1px 2px rgba(15,23,42,0.08)'};
    }
    .cv-br-scope button.is-active span { opacity: 0.9; }

    /* 内联状态与冲突恢复条（无外框嵌套，左细色条直达动作） */
    .cv-br-banner {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 8px 12px;
      border-bottom: 1px solid ${borderSub};
      font-size: 11px; line-height: 1.4; flex-shrink: 0;
    }
    .cv-br-banner.is-ok {
      background: ${isDark ? 'rgba(16,185,129,0.10)' : 'rgba(16,185,129,0.07)'};
      border-left: 3px solid #10b981;
      color: ${isDark ? '#6ee7b7' : '#047857'};
    }
    .cv-br-banner.is-warn {
      background: ${isDark ? 'rgba(245,158,11,0.11)' : 'rgba(245,158,11,0.08)'};
      border-left: 3px solid #f59e0b;
      color: ${isDark ? '#fcd34d' : '#b45309'};
    }
    .cv-br-banner.is-danger {
      background: ${isDark ? 'rgba(239,68,68,0.11)' : 'rgba(239,68,68,0.065)'};
      border-left: 3px solid #ef4444;
      color: ${isDark ? '#fca5a5' : '#b91c1c'};
    }
    .cv-br-banner-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .cv-br-banner-files {
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 10px; opacity: 0.85;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .cv-br-banner-acts { display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; }

    /* 无框清爽分组列表 */
    .cv-br-list, .cv-repo-list {
      flex: 1 1 0; min-height: 0; overflow-y: auto; overscroll-behavior: contain;
      display: flex; flex-direction: column; gap: 1px;
      padding: 6px;
    }
    .cv-br-list::-webkit-scrollbar, .cv-repo-list::-webkit-scrollbar { width: 4px; }
    .cv-br-list::-webkit-scrollbar-thumb, .cv-repo-list::-webkit-scrollbar-thumb { background: ${border}; border-radius: 99px; }
    .cv-br-sec-head {
      display: flex; align-items: center; justify-content: space-between;
      padding: 4px 10px 3px;
      font-size: 10px; font-weight: 600; letter-spacing: 0.02em;
      color: ${muted}; opacity: 0.82; user-select: none;
    }
    .cv-br-sec-head.is-spaced {
      margin-top: 6px; padding-top: 8px;
      border-top: 1px solid ${borderSub};
    }
    .cv-br-sec-cnt { font-variant-numeric: tabular-nums; opacity: 0.72; }

    .cv-br-row {
      display: flex; align-items: flex-start; gap: 10px;
      padding: 8px 10px; border-radius: 8px;
      background: transparent; border: 1px solid transparent;
      cursor: pointer;
      transition: background-color 110ms ease, border-color 110ms ease;
    }
    .cv-br-row:hover {
      background: ${isDark ? 'rgba(255,255,255,0.048)' : 'rgba(15,23,42,0.038)'};
    }
    .cv-br-row.is-selected {
      background: ${isDark ? 'rgba(56,189,248,0.11)' : 'rgba(2,132,199,0.075)'};
      border-color: ${isDark ? 'rgba(56,189,248,0.28)' : 'rgba(2,132,199,0.22)'};
    }
    .cv-br-row.is-current { cursor: default; }
    .cv-br-row.is-current:hover {
      background: ${isDark ? 'rgba(16,185,129,0.07)' : 'rgba(16,185,129,0.055)'};
    }
    .cv-br-row.is-occupied { cursor: default; opacity: 0.82; }
    .cv-br-ico {
      display: inline-flex; align-items: center; justify-content: center;
      width: 16px; height: 16px; margin-top: 1px; flex-shrink: 0;
    }
    .cv-br-ico.is-cur { color: #10b981; }
    .cv-br-ico.is-local { color: ${isDark ? '#38bdf8' : '#0284c7'}; opacity: 0.88; }
    .cv-br-ico.is-remote { color: ${isDark ? '#a78bfa' : '#7c3aed'}; opacity: 0.82; }
    .cv-br-ico.is-warn { color: ${isDark ? '#fbbf24' : '#d97706'}; }
    .cv-br-row-body {
      flex: 1 1 auto; min-width: 0;
      display: flex; flex-direction: column; gap: 2.5px;
    }
    .cv-br-row-top { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
    .cv-br-name {
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 12px; font-weight: 560; color: ${text}; letter-spacing: -0.01em;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      flex: 0 1 auto; min-width: 0;
    }
    .cv-br-row.is-current .cv-br-name { font-weight: 650; }
    .cv-br-remote-pfx { color: ${muted}; opacity: 0.72; font-weight: 450; }
    .cv-br-name-main { color: ${text}; }
    .cv-br-hl {
      background: ${isDark ? 'rgba(56,189,248,0.32)' : 'rgba(2,132,199,0.18)'};
      color: ${isDark ? '#e0f2fe' : '#0369a1'};
      border-radius: 3px; padding: 0 1.5px;
    }
    .cv-br-track {
      flex-shrink: 0; font-size: 10px; font-weight: 600;
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-variant-numeric: tabular-nums;
      color: ${isDark ? '#7dd3fc' : '#0284c7'};
    }
    .cv-br-hint {
      flex-shrink: 0; font-size: 10px; color: ${muted}; white-space: nowrap;
    }
    .cv-br-hint.is-warn { color: ${isDark ? '#fcd34d' : '#b45309'}; }
    .cv-br-wt-chip {
      flex-shrink: 0; font-size: 9.5px; font-weight: 600;
      padding: 1px 6px; border-radius: 99px;
      background: ${isDark ? 'rgba(245,158,11,0.15)' : 'rgba(217,119,6,0.10)'};
      color: ${isDark ? '#fcd34d' : '#b45309'};
      white-space: nowrap;
    }
    .cv-br-row-sub {
      display: flex; align-items: center; gap: 5px; min-width: 0;
      font-size: 10.5px; color: ${muted};
    }
    .cv-br-sha {
      flex-shrink: 0;
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 10px; opacity: 0.72;
    }
    .cv-br-dot { opacity: 0.42; flex-shrink: 0; }
    .cv-br-subj {
      flex: 1 1 auto; min-width: 0;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }

    /* 右侧安静显示时间，悬停或选中行平滑显露动作 */
    .cv-br-right {
      display: inline-flex; align-items: center; justify-content: flex-end; gap: 6px;
      align-self: center;
      flex-shrink: 0; min-width: 68px;
    }
    .cv-br-time {
      font-size: 10.5px; color: ${muted}; opacity: 0.78;
      font-variant-numeric: tabular-nums; white-space: nowrap;
    }
    .cv-br-cur-label {
      font-size: 10.5px; font-weight: 600;
      color: ${isDark ? '#34d399' : '#059669'};
      white-space: nowrap;
    }
    .cv-br-busy-label {
      font-size: 10.5px; font-weight: 600;
      color: ${isDark ? '#7dd3fc' : '#0284c7'};
      white-space: nowrap;
    }
    .cv-br-hover-acts {
      display: none; align-items: center; gap: 4px;
    }
    .cv-br-hover-acts.is-pinned { display: inline-flex; }
    .cv-br-row.is-selected .cv-br-time.is-hide-hover { display: none; }
    .cv-br-row:hover .cv-br-time.is-hide-hover { display: none; }
    .cv-br-row:hover .cv-br-hover-acts { display: inline-flex; }
    .cv-br-row.is-current:hover .cv-br-cur-label,
    .cv-br-row.is-current:hover .cv-br-time { display: none; }
    .cv-br-go-btn {
      appearance: none;
      display: inline-flex; align-items: center; gap: 4px;
      height: 24px; padding: 0 9px; border-radius: 6.5px;
      border: 0;
      background: ${isDark ? '#0ea5e9' : '#0284c7'};
      color: #ffffff;
      font-family: inherit; font-size: 10.5px; font-weight: 600; line-height: 1;
      cursor: pointer; white-space: nowrap;
      transition: background-color 120ms ease, transform 100ms ease;
    }
    .cv-br-go-btn:hover:not(:disabled) {
      background: ${isDark ? '#38bdf8' : '#0369a1'};
    }
    .cv-br-go-btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .cv-br-go-btn.is-stash {
      background: ${isDark ? '#d97706' : '#d97706'};
      color: #ffffff;
    }
    .cv-br-go-btn.is-stash:hover:not(:disabled) { background: #b45309; }
    .cv-br-enter { font-size: 10px; opacity: 0.85; }

    /* 新建分支行 */
    .cv-br-create-row {
      appearance: none; width: 100%; margin-top: 4px;
      display: flex; align-items: center; gap: 8px;
      padding: 8.5px 10px; border-radius: 8px;
      border: 1px solid ${isDark ? 'rgba(56,189,248,0.28)' : 'rgba(2,132,199,0.22)'};
      background: ${isDark ? 'rgba(56,189,248,0.08)' : 'rgba(2,132,199,0.05)'};
      color: ${isDark ? '#7dd3fc' : '#0369a1'};
      font-family: inherit; font-size: 11.5px; font-weight: 600; line-height: 1.2;
      cursor: pointer; text-align: left;
      transition: background-color 120ms ease, border-color 120ms ease;
    }
    .cv-br-create-row:hover:not(:disabled) {
      background: ${isDark ? 'rgba(56,189,248,0.15)' : 'rgba(2,132,199,0.10)'};
      border-color: ${isDark ? 'rgba(56,189,248,0.48)' : 'rgba(2,132,199,0.42)'};
    }
    .cv-br-create-row:disabled { opacity: 0.5; cursor: not-allowed; }
    .cv-br-create-plus {
      width: 18px; height: 18px; border-radius: 99px;
      display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
      background: ${isDark ? 'rgba(56,189,248,0.22)' : 'rgba(2,132,199,0.14)'};
      font-size: 13px; line-height: 1;
    }
    .cv-br-create-copy { flex-shrink: 0; }
    .cv-br-create-name {
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      padding: 2px 6px; border-radius: 5px;
      background: ${isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.06)'};
      color: ${text};
    }
    .cv-br-more-btn {
      appearance: none; width: 100%; margin-top: 4px; padding: 7px; border-radius: 7px;
      border: 0; background: transparent; color: ${muted};
      font-family: inherit; font-size: 11px; font-weight: 500; line-height: 1;
      cursor: pointer;
    }
    .cv-br-more-btn:hover { background: ${hoverBg}; color: ${text}; }
    .cv-br-link-btn {
      appearance: none; border: 0; background: transparent; padding: 0;
      color: ${isDark ? '#7dd3fc' : '#0284c7'};
      font-family: inherit; font-size: inherit; font-weight: 600;
      cursor: pointer; text-decoration: underline;
    }
    .cv-br-err-empty { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 24px 0; }
    .cv-br-loading { padding: 28px 0; }

    /* 底部轻状态栏与快捷键胶囊 */
    .cv-br-foot {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      height: 30px; padding: 0 12px;
      border-top: 1px solid ${borderSub};
      background: ${isDark ? 'rgba(255,255,255,0.018)' : 'rgba(248,250,252,0.9)'};
      font-size: 10px; color: ${muted}; flex-shrink: 0;
    }
    .cv-br-foot-left {
      display: flex; align-items: center; gap: 6px; min-width: 0; flex: 1 1 auto; overflow: hidden;
    }
    .cv-br-match-meta { font-variant-numeric: tabular-nums; flex-shrink: 0; }
    .cv-br-foot-path {
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 9.5px; opacity: 0.72;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .cv-br-kbd-hint {
      display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; white-space: nowrap;
    }
    .cv-br-kbd-hint kbd {
      display: inline-flex; align-items: center; justify-content: center;
      min-width: 18px; height: 17px; padding: 0 4.5px; border-radius: 4px;
      border: 1px solid ${borderSub};
      background: ${isDark ? 'rgba(255,255,255,0.05)' : '#ffffff'};
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace;
      font-size: 9px; font-weight: 600; color: ${text}; opacity: 0.85;
    }
    .cv-br-kbd-hint span { margin-right: 4px; }
    .cv-br-kbd-hint span:last-child { margin-right: 0; }

    /* 多仓库总览列表（与分支命令面板完全统一） */
    .cv-repo-submeta {
      font-size: 10.5px; color: ${muted};
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      min-width: 0;
    }
    .cv-repo-count-hint {
      font-size: 10px; color: ${muted}; font-variant-numeric: tabular-nums;
      flex-shrink: 0; padding-right: 2px;
    }
    .cv-repo-row {
      display: flex; align-items: center; gap: 10px;
      padding: 8.5px 10px; border-radius: 8px;
      background: transparent; border: 1px solid transparent;
      transition: background-color 110ms ease;
    }
    .cv-repo-row:hover {
      background: ${isDark ? 'rgba(255,255,255,0.045)' : 'rgba(15,23,42,0.036)'};
    }
    .cv-repo-row.is-plain { opacity: 0.78; }
    .cv-repo-ico {
      display: inline-flex; align-items: center; justify-content: center;
      width: 20px; height: 20px; flex-shrink: 0; color: ${muted};
    }
    .cv-repo-ico.is-git { color: ${isDark ? '#38bdf8' : '#0284c7'}; }
    .cv-repo-main {
      flex: 1 1 auto; min-width: 0;
      display: flex; flex-direction: column; gap: 2px;
    }
    .cv-repo-head { display: flex; align-items: center; gap: 6px; min-width: 0; }
    .cv-repo-name {
      font-size: 12.5px; font-weight: 600; color: ${text};
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      min-width: 0;
    }
    .cv-repo-origin {
      font-size: 10px; color: ${muted}; flex-shrink: 1;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .cv-repo-tag {
      flex-shrink: 0; font-size: 9px; font-weight: 600;
      padding: 1px 5px; border-radius: 4px;
      background: ${isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.06)'};
      color: ${muted};
    }
    .cv-repo-tag.is-wt {
      background: ${isDark ? 'rgba(56,189,248,0.16)' : 'rgba(2,132,199,0.10)'};
      color: ${isDark ? '#7dd3fc' : '#0369a1'};
    }
    .cv-repo-path {
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 10px; color: ${muted}; opacity: 0.78;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .cv-repo-right {
      display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0;
    }
    .cv-repo-acts {
      display: inline-flex; align-items: center; gap: 1px;
      opacity: 0; transition: opacity 120ms ease;
    }
    .cv-repo-row:hover .cv-repo-acts, .cv-repo-row:focus-within .cv-repo-acts { opacity: 1; }
    .cv-repo-branch-pill {
      flex-shrink: 0; max-width: 210px;
      display: inline-flex; align-items: center; gap: 5px;
      height: 25px; padding: 0 9px; border-radius: 7px;
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 11px; font-weight: 560; line-height: 1;
    }
    .cv-repo-branch-pill.is-branch {
      background: ${isDark ? 'rgba(56,189,248,0.12)' : 'rgba(2,132,199,0.075)'};
      color: ${isDark ? '#7dd3fc' : '#0369a1'};
      border: 1px solid ${isDark ? 'rgba(56,189,248,0.24)' : 'rgba(2,132,199,0.18)'};
    }
    .cv-repo-branch-pill.is-detached {
      background: ${isDark ? 'rgba(245,158,11,0.15)' : 'rgba(217,119,6,0.10)'};
      color: ${isDark ? '#fcd34d' : '#b45309'};
      border: 1px solid ${isDark ? 'rgba(245,158,11,0.28)' : 'rgba(217,119,6,0.22)'};
    }
    .cv-repo-branch-pill.is-plain {
      background: transparent; border: 0; color: ${muted};
      font-family: inherit; font-size: 10.5px; font-weight: 500;
    }
    .cv-repo-branch-pill.is-clickable {
      appearance: none; cursor: pointer;
      transition: background-color 120ms ease, border-color 120ms ease;
    }
    .cv-repo-branch-pill.is-clickable:hover {
      background: ${isDark ? 'rgba(56,189,248,0.22)' : 'rgba(2,132,199,0.14)'};
      border-color: ${isDark ? 'rgba(56,189,248,0.48)' : 'rgba(2,132,199,0.40)'};
    }
    .cv-repo-branch-txt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cv-br-caret { font-size: 9px; opacity: 0.72; flex-shrink: 0; }

    ${buildContextVisualsCss(isDark)}
  `;
}
