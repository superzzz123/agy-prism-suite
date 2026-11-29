// 三个独立专属弹框的精致渲染视图（无顶部标题栏、互不合并）
// 1) 上下文弹框：7 种可自由切换可视化 + ≥80% 压缩按钮 + 双轨结构 + 脉冲趋势 + 最新轮次
// 2) 速度弹框：默认平滑折线趋势图（可切柱状图）+ 双核心卡 + 4 格诊断 + 逐轮性能明细
// 3) 用量总计弹框：53 周三维度靛紫热力图 + 3 格筛选卡 + 11 列详细请求表 + 本会话拆解

import {
  CONTEXT_VIZ_SPECS,
  buildContextVisualsCss,
  type ContextVizStyle
} from '../app-ui/context-visuals.js';
import { getPrismThemeSpec } from '../shared/themes.js';
import type {
  PrismThemeMode,
  QuotaBucketItem,
  QuotaGroupItem,
  SessionMetrics,
  SessionTurnPoint,
  TaskProgressSnapshot
} from '../shared/types.js';

export type PopKind = 'context' | 'speed' | 'usage' | 'task';
export type SubTrackMode = 'comp' | 'cache';
export type TrendMode = 'total' | 'delta';
export type SpeedChartMode = 'line' | 'bar';
export type HeatmapMetric = 'tokens' | 'requests' | 'cost';
export type UsageFilterScope = 'all' | 'high_cache' | 'low_cache';
export type UsageDetailView = 'requests' | 'session';

export interface PopoverRenderState {
  kind: PopKind;
  isDark: boolean;
  themeMode?: PrismThemeMode;
  session: SessionMetrics | null;
  taskProgress?: TaskProgressSnapshot | null;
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
}

function renderPopSwitchBar(active: PopKind): string {
  const tabs: Array<{ id: PopKind; label: string }> = [
    { id: 'context', label: '上下文' },
    { id: 'speed', label: '速度' },
    { id: 'usage', label: '用量' },
    { id: 'task', label: '任务' }
  ];
  return `<div class="cv-pop-switch">${tabs
    .map(
      (t) =>
        `<button type="button" class="cv-pop-sw-btn${t.id === active ? ' is-active' : ''}" data-pop-switch="${t.id}">${t.label}</button>`
    )
    .join('')}</div>`;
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
  if (sec < 10) return `≈${sec.toFixed(1)} 秒`;
  return `≈${Math.round(sec)} 秒`;
}

export function fmtSecShort(ms: number | null): string {
  if (!ms || ms <= 0) return '—';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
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
  if (diff < 15_000) return '刚刚';
  if (diff < 60_000) return `${Math.floor(diff / 1000)}秒前`;
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}分前`;
  return `${Math.floor(diff / 3_600_000)}时前`;
}

function shortModel(name: string): string {
  if (!name || name === 'Unknown') return '—';
  return name.replace(/^models\//i, '').trim();
}

function fmtSpanLabel(ms: number): string {
  if (ms < 60_000) return `${Math.max(1, Math.round(ms / 1000))}秒`;
  const mins = Math.round(ms / 60_000);
  if (mins < 60) return `${mins}分钟`;
  const h = Math.floor(mins / 60);
  const remM = mins % 60;
  if (h < 24) return remM > 0 ? `${h}小时${remM}分` : `${h}小时`;
  const days = Math.floor(h / 24);
  const remH = h % 24;
  return remH > 0 ? `${days}天${remH}小时` : `${days}天`;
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
function buildContextTrendSvg(s: SessionMetrics | null, trendMode: TrendMode, isDark: boolean): string {
  const baseTurns = s?.recentTurns ?? [];
  if (baseTurns.length === 0) {
    return `<div class="cv-empty">等待本会话产生轮次记录后自动绘制上下文变化曲线</div>`;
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
        <span>近 ${turns.length} 轮单轮净增量 · 绿点表示压缩释放</span>
        <span>最新 #${lastTurn.idx}：${fmtNum(lastTurn.usedTokens)}（本轮 ${lastDeltaTxt}）</span>
      </div>
    `;
  }

  // 默认「每轮总量」：全宽渐变面积折线图（压缩骤降处保持锐利拐点不穿底，附 80% 警戒虚线与悬停明细气泡）
  const usedVals = turns.map((t) => t.usedTokens);
  const peakUsed = Math.max(1000, ...usedVals);
  const warnThreshold = maxCtx > 0 ? maxCtx * 0.8 : 0;
  const yCeiling =
    maxCtx > 0 && peakUsed >= maxCtx * 0.55
      ? Math.max(maxCtx, peakUsed * 1.04)
      : Math.max(peakUsed * 1.18, maxCtx > 0 ? Math.min(maxCtx, peakUsed * 1.32) : peakUsed * 1.18);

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
            ? `<line x1="${padL}" y1="${warnY.toFixed(1)}" x2="${w - padR}" y2="${warnY.toFixed(1)}" stroke="rgba(244,63,94,0.45)" stroke-width="1" stroke-dasharray="3 3" /><text x="${padL - 5}" y="${(warnY + 3).toFixed(1)}" text-anchor="end" fill="${isDark ? '#fda4af' : '#e11d48'}" font-size="8">80%</text>`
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
      <span>悬停曲线查看各轮走势 · 峰值 ${fmtNum(peakUsed)}</span>
      <span>最新 #${lastTurn.idx}：${fmtNum(lastTurn.usedTokens)}（本轮 ${lastDeltaTxt}）</span>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// 图表 2：速度趋势图（默认平滑折线面积图 + 均值参考线） / 柱状图自由切换
// ---------------------------------------------------------------------------
function buildSpeedChartSvg(s: SessionMetrics | null, mode: SpeedChartMode, isDark: boolean): string {
  const pts = (s?.recentTurns ?? []).filter((t): t is SessionTurnPoint & { tps: number } => t.tps !== null && t.tps > 0);
  if (pts.length === 0) {
    return `<div class="cv-empty">等待流式生成完成后显示各轮吞吐趋势</div>`;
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
        <span>悬停柱体查看各轮速率 · 均值 ${avgTps} tok/s</span>
        <span>谷值 ${minTps} / 峰值 ${maxTps} tok/s</span>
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
      <span>移动鼠标悬浮追踪各轮速率 · 均值 ${avgTps} tok/s</span>
      <span>谷值 ${minTps} / 峰值 ${maxTps} tok/s</span>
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
      html: `<div class="cv-empty">当前会话尚无带时间戳的请求记录</div>`,
      rangeLabel: '当前会话',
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
      unitText: '2秒/格',
      rowLabels: [{ row: 0, text: '+0s' }, { row: 2, text: '+4s' }, { row: 4, text: '+8s' }],
      formatColAxis: fmtHM,
      formatSlotRange: fmtHMS
    },
    {
      colStepMs: 30_000,
      rows: 5,
      unitText: '6秒/格',
      rowLabels: [{ row: 0, text: '+0s' }, { row: 2, text: '+12s' }, { row: 4, text: '+24s' }],
      formatColAxis: fmtHM,
      formatSlotRange: fmtHMS
    },
    {
      colStepMs: 60_000,
      rows: 4,
      unitText: '15秒/格',
      rowLabels: [{ row: 0, text: ':00' }, { row: 2, text: ':30' }, { row: 3, text: ':45' }],
      formatColAxis: fmtHM,
      formatSlotRange: fmtHMS
    },
    {
      colStepMs: 2 * 60_000,
      rows: 4,
      unitText: '30秒/格',
      rowLabels: [{ row: 0, text: '+0s' }, { row: 2, text: '+1分' }, { row: 3, text: '+90s' }],
      formatColAxis: fmtHM,
      formatSlotRange: fmtHMS
    },
    {
      colStepMs: 5 * 60_000,
      rows: 5,
      unitText: '1分钟/格',
      rowLabels: [{ row: 0, text: '+0分' }, { row: 2, text: '+2分' }, { row: 4, text: '+4分' }],
      formatColAxis: fmtHM,
      formatSlotRange: fmtDateHM
    },
    {
      colStepMs: 10 * 60_000,
      rows: 5,
      unitText: '2分钟/格',
      rowLabels: [{ row: 0, text: '+0分' }, { row: 2, text: '+4分' }, { row: 4, text: '+8分' }],
      formatColAxis: fmtHM,
      formatSlotRange: fmtDateHM
    },
    {
      colStepMs: 15 * 60_000,
      rows: 5,
      unitText: '3分钟/格',
      rowLabels: [{ row: 0, text: '+0分' }, { row: 2, text: '+6分' }, { row: 4, text: '+12分' }],
      formatColAxis: fmtHM,
      formatSlotRange: fmtDateHM
    },
    {
      colStepMs: 30 * 60_000,
      rows: 6,
      unitText: '5分钟/格',
      rowLabels: [{ row: 0, text: '+0分' }, { row: 2, text: '+10分' }, { row: 4, text: '+20分' }],
      formatColAxis: fmtHM,
      formatSlotRange: fmtDateHM
    },
    {
      colStepMs: 60 * 60_000,
      rows: 6,
      unitText: '10分钟/格',
      rowLabels: [{ row: 0, text: ':00' }, { row: 2, text: ':20' }, { row: 4, text: ':40' }],
      formatColAxis: (ms) => {
        const d = new Date(ms);
        return `${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}时`;
      },
      formatSlotRange: fmtDateHM
    },
    {
      colStepMs: 2 * 60 * 60_000,
      rows: 4,
      unitText: '30分钟/格',
      rowLabels: [{ row: 0, text: '+0分' }, { row: 2, text: '+1时' }, { row: 3, text: '+90分' }],
      formatColAxis: (ms) => {
        const d = new Date(ms);
        return `${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}时`;
      },
      formatSlotRange: fmtDateHM
    },
    {
      colStepMs: 6 * 60 * 60_000,
      rows: 6,
      unitText: '1小时/格',
      rowLabels: [{ row: 0, text: '+0时' }, { row: 2, text: '+2时' }, { row: 4, text: '+4时' }],
      formatColAxis: (ms) => {
        const d = new Date(ms);
        return `${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}时`;
      },
      formatSlotRange: fmtDateHM
    },
    {
      colStepMs: 86_400_000,
      rows: 6,
      unitText: '4小时/格',
      rowLabels: [{ row: 0, text: '00时' }, { row: 2, text: '08时' }, { row: 4, text: '16时' }],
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
      `<text x="${tx.toFixed(1)}" y="10.5" text-anchor="${anchor}" fill="${lblCol}" font-size="8.5">${txt}</text>`
    );
  }

  const rowAxisSvg = rowLabels
    .map(
      (rl) =>
        `<text x="0" y="${(topAxisH + rl.row * stepY + cellH - 2).toFixed(1)}" fill="${lblCol}" font-size="8.5">${rl.text}</text>`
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
          ? `${formatSlotRange(sl.startMs, sl.endMs)} · ${sl.requests} 次请求 · Token ${fmtNum(sl.tokens)} · 估 ${fmtCost(sl.costUsd, true)}`
          : `${formatSlotRange(sl.startMs, sl.endMs)} · 无请求`;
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
      <span class="cv-lbl">活跃 ${activeSlots.length} 个时段 · 持续 ${spanText}（${unitText}）</span>
      <span class="cv-hm-scale"><span>少</span>${legendSquares}<span>多</span></span>
    </div>
  `;
  return { html, rangeLabel, spanText, unitText };
}

// ---------------------------------------------------------------------------
// 三个独立专属弹框正文渲染
// ---------------------------------------------------------------------------
function renderContextPopHtml(st: PopoverRenderState): string {
  const s = st.session;
  const used = s?.contextUsedTokens ?? 0;
  const max = s?.contextMaxTokens ?? 0;
  const pct = s?.contextUsagePercent ?? 0;
  const rem = Math.max(0, max - used);
  const freshTok = s?.totalInputTokens ?? 0;
  const cacheTok = s?.totalCacheReadTokens ?? 0;
  const outTok = s?.totalOutputTokens ?? 0;
  const sessionTotal = freshTok + cacheTok + outTok;
  const turns = s?.recentTurns ?? [];
  const latestTurn = turns.length > 0 ? turns[turns.length - 1] : null;
  const cats = s?.categories ?? [];
  const catSum = cats.reduce((acc, c) => acc + c.tokens, 0) || used || 1;
  const showCompact = max > 0 && pct >= 80;

  const posDeltas = turns.filter((t) => t.deltaTokens > 0).map((t) => t.deltaTokens);
  const avgStepGrow = posDeltas.length > 0 ? posDeltas.reduce((a, b) => a + b, 0) / posDeltas.length : 0;
  const safeCap = max * 0.8;
  const etaTxt =
    max <= 0
      ? ''
      : used >= safeCap
        ? '已超 80% 警戒线'
        : avgStepGrow > 500
          ? `距 80% 约 ~${Math.max(1, Math.floor((safeCap - used) / avgStepGrow))} 轮`
          : `距 80% 尚余 ${fmtNum(safeCap - used)}`;

  const uncachedPromptEq = freshTok + cacheTok;
  const cacheSavePct = uncachedPromptEq > 0 ? Math.round(((cacheTok * 0.9) / uncachedPromptEq) * 100) : 0;
  const estSavedUsd =
    s && s.estimatedCostUsd > 0 && cacheSavePct > 0
      ? s.estimatedCostUsd * (cacheSavePct / Math.max(12, 100 - cacheSavePct))
      : 0;

  const statusMeta =
    !s || max <= 0
      ? { cls: '', txt: '读取中' }
      : s.compactingInProgress
        ? { cls: 'is-warn', txt: '压缩中…' }
        : pct >= 80
          ? { cls: 'is-danger', txt: '临界警戒' }
          : pct >= 60
            ? { cls: 'is-warn', txt: '水位偏高' }
            : { cls: 'is-ok', txt: '充裕' };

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
          { lbl: '新增输入', val: freshTok, col: '#38bdf8' },
          { lbl: '缓存读取', val: cacheTok, col: '#10b981' },
          { lbl: '模型输出', val: outTok, col: '#a78bfa' }
        ]
          .filter((x) => x.val > 0)
          .map(
            (x) =>
              `<span class="cv-seg-bar" style="width:${((x.val / cacheBase) * 100).toFixed(2)}%;background:${x.col}" title="${x.lbl}: ${fmtNum(x.val)}"></span>`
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
        : '<span class="cv-legend-item">等待会话产生上下文分类明细</span>'
      : `
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>新增 ${fmtNum(freshTok)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#10b981"></span>缓读 ${fmtNum(cacheTok)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#a78bfa"></span>输出 ${fmtNum(outTok)}</span>
      `;

  const vizButtons = CONTEXT_VIZ_SPECS.map(
    (spec) =>
      `<button type="button" class="cv-viz-btn${spec.id === st.vizStyle ? ' is-active' : ''}" data-viz="${spec.id}" title="${esc(spec.label)}：${esc(spec.desc)}">${spec.short}</button>`
  ).join('');

  const cacheWinPill = (() => {
    if (!s?.lastRequestAtMs) return '';
    const remainSec = Math.max(0, Math.floor((300_000 - (Date.now() - s.lastRequestAtMs)) / 1000));
    if (remainSec > 0) {
      const m = Math.floor(remainSec / 60);
      const sec = remainSec % 60;
      const remTxt = `${m}:${String(sec).padStart(2, '0')}`;
      return `<span class="cv-pill is-ok" title="提示缓存 5 分钟估算热窗（剩余 ${remTxt}）">热窗 ${remTxt}</span>`;
    }
    return '';
  })();

  return `
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${renderPopSwitchBar('context')}
        <span class="cv-model-badge" title="${esc(st.modelLabel)}">${esc(st.modelLabel)}</span>
        <span class="cv-pill ${statusMeta.cls}">${statusMeta.txt}</span>
        ${cacheWinPill}
        ${s && s.compactionCount > 0 ? `<span class="cv-pill is-warn" title="本会话累计已触发 ${s.compactionCount} 次上下文压缩">压缩 ${s.compactionCount}</span>` : ''}
        ${s?.contextEstimatedAfterCompaction ? `<span class="cv-pill is-ok" title="已依据静态基础上下文与压缩摘要长度实时更新（释放约 ${fmtNum(s.lastCompactionFreedTokens ?? 0)}），下轮对话自动校准">实时估算</span>` : ''}
      </div>
      <div class="cv-top-acts">
        <button type="button" class="cv-icon-btn" data-act="refresh" title="刷新数据">↻</button>
        <button type="button" class="cv-icon-btn" data-act="open-lab" title="打开 Model Lab 元素周期表">✦</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="收起">×</button>
      </div>
    </div>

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
                ? `<button type="button" class="cv-compact-btn" data-act="compact" title="上下文已超过 80%，安全发送 /compact 压缩（若输入框已有草稿不会覆盖）">⚡ 压缩</button>`
                : `<span class="cv-eta-hint">${esc(s?.contextEstimatedAfterCompaction && (s.lastCompactionFreedTokens ?? 0) > 0 ? `已释放 ~${fmtNum(s.lastCompactionFreedTokens ?? 0)} · 下轮校准` : etaTxt)}</span>`
            }
          </div>
          <div class="cv-rem-line">
            <span>${max > 0 ? `已占 ${pct}% · 剩余 ${fmtNum(rem)}` : '当前会话上下文尚未就绪'}</span>
            ${showCompact ? `<span class="cv-eta-warn">${esc(etaTxt)}</span>` : ''}
          </div>
          ${st.compactNotice ? `<div class="cv-notice">${esc(st.compactNotice)}</div>` : ''}

          <div class="cv-track-head">
            <span class="cv-lbl">双轨结构</span>
            <div class="cv-seg">
              <button type="button" class="${st.subTrack === 'comp' ? 'is-active' : ''}" data-subtrack="comp">已用构成</button>
              <button type="button" class="${st.subTrack === 'cache' ? 'is-active' : ''}" data-subtrack="cache">缓存结构</button>
            </div>
          </div>
          <div class="cv-main-track" title="主轨：当前占用占模型窗口上限比例（60% 偏高 / 80% 警戒）">
            <div class="cv-zone-warn"></div>
            <div class="cv-zone-crit"></div>
            ${mainSegsHtml}
          </div>
          <div class="cv-sub-track" title="副轨：内部构成放大至 100%">
            ${subSegsHtml}
          </div>
          <div class="cv-legend">${legendHtml}</div>
        </div>
      </div>
      <div class="cv-viz-bar" role="group" aria-label="切换上下文占比样式">${vizButtons}</div>
    </div>

    <div class="cv-kpi-4">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">缓存命中</div>
        <div class="cv-kpi-val is-save">${s ? `${s.cacheHitRate}%` : '--'}</div>
        <div class="cv-kpi-sub">缓读 ${fmtNum(cacheTok)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">本会话总计</div>
        <div class="cv-kpi-val">${sessionTotal > 0 ? fmtNum(sessionTotal) : '--'}</div>
        <div class="cv-kpi-sub">输出 ${fmtNum(outTok)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">流式 / 首字</div>
        <div class="cv-kpi-val is-speed">${s?.streamingTps ? `${s.streamingTps}` : '--'}</div>
        <div class="cv-kpi-sub">${s?.avgTtftMs ? `TTFT ${fmtSecShort(s.avgTtftMs)}` : 'tok/s'}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">参考估算</div>
        <div class="cv-kpi-val">${s ? fmtCost(s.estimatedCostUsd) : '--'}</div>
        <div class="cv-kpi-sub">${estSavedUsd > 0.005 ? `缓存省 ${fmtCost(estSavedUsd)}` : '本地测算'}</div>
      </div>
    </div>

    <div class="cv-card cv-card-grow cv-trend-card">
      <div class="cv-sec-title">
        <span title="展示每轮发送给模型的上下文体积变化：总量=累计上下文体积，单轮增量=每轮净增减（绿色表示压缩释放）">每轮上下文变化</span>
        <div class="cv-seg">
          <button type="button" class="${st.trendMode === 'total' ? 'is-active' : ''}" data-trend="total">每轮总量</button>
          <button type="button" class="${st.trendMode === 'delta' ? 'is-active' : ''}" data-trend="delta">单轮增量</button>
        </div>
      </div>
      ${buildContextTrendSvg(s, st.trendMode, st.isDark)}
    </div>

    ${
      latestTurn
        ? `
      <div class="cv-card">
        <div class="cv-sec-title" style="margin-bottom:4px;">
          <span>最新第 ${latestTurn.idx} 轮调用明细</span>
          <span>${fmtClock(latestTurn.timestampMs)} · ${esc(shortModel(latestTurn.modelName !== 'Unknown' ? latestTurn.modelName : st.modelLabel))}</span>
        </div>
        <div class="cv-latest-grid">
          <div class="cv-latest-cell">
            <div class="cv-latest-k">上下文增量</div>
            <div class="cv-latest-v ${latestTurn.deltaTokens < 0 ? 'is-down' : 'is-up'}">${latestTurn.deltaTokens >= 0 ? '+' : ''}${fmtNum(latestTurn.deltaTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">新增 / 缓读</div>
            <div class="cv-latest-v">${fmtNum(latestTurn.inputTokens)} / ${fmtNum(latestTurn.cacheReadTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">本轮产出</div>
            <div class="cv-latest-v">${fmtNum(latestTurn.outputTokens)}${latestTurn.thinkingTokens > 0 ? ` (思${fmtNum(latestTurn.thinkingTokens)})` : ''}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">速率 / 耗时</div>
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
      ? { cls: '', txt: '待生成' }
      : avgTps >= 95
        ? { cls: 'is-ok', txt: '极速流畅' }
        : avgTps >= 50
          ? { cls: 'is-warn', txt: '高效稳健' }
          : { cls: 'is-danger', txt: '深度思考 / 偏慢' };

  const recentRows = [...turns].reverse().slice(0, 6);

  return `
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${renderPopSwitchBar('speed')}
        <span class="cv-model-badge">${esc(st.modelLabel)}</span>
        <span class="cv-pill ${speedTone.cls}">⚡ ${speedTone.txt}</span>
      </div>
      <div class="cv-top-acts">
        <button type="button" class="cv-icon-btn" data-act="refresh" title="刷新速度数据">↻</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="收起">×</button>
      </div>
    </div>

    <div class="cv-kpi-2" style="margin-bottom:7px;">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">会话平均流式速率</div>
        <div class="cv-kpi-val is-speed">${avgTps !== null ? `${avgTps} tok/s` : '-- tok/s'}</div>
        <div class="cv-kpi-sub">基于 ${s?.generationCount ?? 0} 轮流式输出</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">单轮峰值速率</div>
        <div class="cv-kpi-val">${peakTps !== null ? `${peakTps} tok/s` : '-- tok/s'}</div>
        <div class="cv-kpi-sub">最高纯流式吞吐</div>
      </div>
    </div>

    <div class="cv-kpi-4">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">平均首字</div>
        <div class="cv-kpi-val">${fmtSecShort(ttftMs)}</div>
        <div class="cv-kpi-sub">TTFT 响应</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">平均总耗时</div>
        <div class="cv-kpi-val">${fmtSecShort(avgDurMs)}</div>
        <div class="cv-kpi-sub">端到端单轮</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">深度思考</div>
        <div class="cv-kpi-val">${thinkTok > 0 ? fmtNum(thinkTok) : '--'}</div>
        <div class="cv-kpi-sub">占输出 ${outTok > 0 ? `${thinkPct}%` : '--'}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">有效轮次</div>
        <div class="cv-kpi-val">${turns.filter((t) => t.tps).length}/${s?.generationCount ?? 0}</div>
        <div class="cv-kpi-sub">步数 ${s?.stepCount ?? 0}</div>
      </div>
    </div>

    <div class="cv-card">
      <div class="cv-sec-title">
        <span>各轮吞吐速率走势</span>
        <div class="cv-seg">
          <button type="button" class="${st.speedChart === 'line' ? 'is-active' : ''}" data-speedchart="line">趋势图</button>
          <button type="button" class="${st.speedChart === 'bar' ? 'is-active' : ''}" data-speedchart="bar">柱状图</button>
        </div>
      </div>
      ${buildSpeedChartSvg(s, st.speedChart, st.isDark)}
      <div class="cv-sub-track" style="height:5px;margin-top:6px;">
        <span class="cv-seg-bar" style="width:${outTok > 0 ? respPct : 0}%;background:#38bdf8"></span>
        <span class="cv-seg-bar" style="width:${outTok > 0 ? thinkPct : 0}%;background:#f59e0b"></span>
      </div>
      <div class="cv-legend">
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>正文响应 ${fmtNum(respTok)} (${outTok > 0 ? respPct : 0}%)</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>深度思考 ${fmtNum(thinkTok)} (${outTok > 0 ? thinkPct : 0}%)</span>
      </div>
    </div>

    <div class="cv-card cv-card-grow">
      <div class="cv-sec-title">
        <span>逐轮性能明细</span>
        <span>最新 ${recentRows.length} 轮</span>
      </div>
      ${
        recentRows.length > 0
          ? `<div class="cv-speed-tbl-wrap">
              <table class="cv-tbl">
                <thead>
                  <tr>
                    <th>时间</th>
                    <th>轮次</th>
                    <th>模型</th>
                    <th class="r">首字</th>
                    <th class="r">耗时</th>
                    <th class="r">速率</th>
                    <th class="r">产出 / 增量</th>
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
          : '<div class="cv-empty">尚无逐轮性能明细记录。</div>'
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
    { lbl: '新增输入', val: freshTok, col: '#38bdf8' },
    { lbl: '缓存读取', val: cacheTok, col: '#10b981' },
    { lbl: '模型输出', val: outTok, col: '#a78bfa' }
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
      <div class="cv-card" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>当前会话 Token 构成</span>
          <span>估 ${s ? fmtCost(s.estimatedCostUsd) : '$0.00'}</span>
        </div>
        <div class="cv-donut-wide">
          <svg class="cv-donut-svg" viewBox="0 0 76 76" aria-hidden="true">
            <circle cx="38" cy="38" r="${dr}" fill="none" stroke="${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)'}" stroke-width="8.5" />
            ${donutRings}
            <text x="38" y="36" text-anchor="middle" fill="${isDark ? '#f1f5f9' : '#0f172a'}" font-size="11" font-weight="700">${sessionTotal > 0 ? fmtNum(sessionTotal) : '--'}</text>
            <text x="38" y="47" text-anchor="middle" fill="${isDark ? '#989fae' : '#64748b'}" font-size="7.5">本会话</text>
          </svg>
          <div class="cv-donut-metrics">
            ${donutParts
              .map(
                (p) => `
              <div class="cv-donut-cell">
                <div class="cv-legend-item"><span class="cv-dot" style="background:${p.col}"></span>${p.lbl}</div>
                <div class="cv-donut-cell-v"><strong>${fmtNum(p.val)}</strong> <span class="cv-lbl">(${sessionTotal > 0 ? Math.round((p.val / donutTotal) * 100) : 0}%)</span></div>
              </div>`
              )
              .join('')}
            <div class="cv-donut-cell">
              <div class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>深度思考</div>
              <div class="cv-donut-cell-v"><strong>${fmtNum(thinkTok)}</strong></div>
            </div>
          </div>
        </div>
        ${
          cacheTok > 0
            ? `<div class="cv-save-strip">
                <span>✦ 提示词缓存命中率 ${s?.cacheHitRate ?? 0}%</span>
                <span>省约 ${cacheSavePct}% 输入费${estSavedUsd > 0.005 ? `（≈ ${fmtCost(estSavedUsd)}）` : ''}</span>
              </div>`
            : ''
        }
      </div>

      <div class="cv-card cv-card-grow" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>上下文解剖台 · 分类清单</span>
          <span>${cats.length > 0 ? `${cats.length} 类 · ${fmtNum(used)}` : '暂无明细'}</span>
        </div>
        ${
          cats.length > 0
            ? `<div class="cv-cat-list">${cats
                .map(
                  (c, idx) => `
                <div class="cv-cat-item">
                  <div class="cv-cat-head">
                    <span class="cv-legend-item" style="color:${isDark ? '#e2e8f0' : '#1e293b'};">
                      <span class="cv-dot" style="background:${CAT_COLORS[idx % CAT_COLORS.length]}"></span>
                      <span>${esc(c.label)}</span>
                    </span>
                    <span><strong>${fmtNum(c.tokens)}</strong> <span class="cv-lbl">(${c.percent}%)</span></span>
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
            : '<div class="cv-empty">当前会话尚未记录上下文分类拆解。</div>'
        }
      </div>
    </div>
  `;
}

function fmtResetInfo(resetAtMs: number | null, resetTime: string | null): string {
  const ts = resetAtMs ?? (resetTime ? Date.parse(resetTime) : Number.NaN);
  if (!Number.isFinite(ts) || ts <= 0) return '重置时间待同步';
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

  if (diff <= 60_000) return `即将重置 · ${clockStr}`;
  const totalMin = Math.floor(diff / 60_000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  let rel = '';
  if (days > 0) rel = hours > 0 ? `${days}天${hours}时后` : `${days}天后`;
  else if (hours > 0) rel = mins > 0 ? `${hours}时${mins}分后` : `${hours}小时后`;
  else rel = `${mins}分后`;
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
    if (hintLower.includes('claude') && text.includes('claude')) return true;
    if (hintLower.includes('gemini') && text.includes('gemini')) return true;
    if (hintLower.includes('gpt') && text.includes('gpt')) return true;
    return false;
  };

  const selectBest = (re: RegExp): QuotaBucketItem | null => {
    const matched = all.filter((x) => re.test(`${x.bucket.window} ${x.bucket.bucketId} ${x.bucket.displayName}`));
    if (matched.length === 0) return null;
    const fam = matched.filter(isFamilyMatch);
    const pool = fam.length > 0 ? fam : matched;
    pool.sort((a, b) => a.bucket.remainingPercent - b.bucket.remainingPercent);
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
      const fallback = quotaState === 'no_permission' ? '无权限读取' : quotaState === 'error' ? '暂未连接' : '同步中…';
      return `
        <div class="cv-qcard">
          <div class="cv-qcard-top">
            <span class="cv-qcard-lbl">${title} <span class="cv-qbadge">${badge}</span></span>
            <span class="cv-qcard-pct mut">--%</span>
          </div>
          <div class="cv-qtrack"><div class="cv-qfill" style="width:0%"></div></div>
          <div class="cv-qcard-reset">${fallback}</div>
        </div>
      `;
    }
    const pct = Math.max(0, Math.min(100, b.remainingPercent));
    const toneCol = pct <= 20 ? '#f43f5e' : pct <= 45 ? '#f59e0b' : isDark ? '#34d399' : '#10b981';
    const pctCls = pct <= 20 ? 'is-danger' : pct <= 45 ? 'is-warn' : 'is-ok';
    const resetTxt = fmtResetInfo(b.resetAtMs, b.resetTime);
    const paceTip =
      b.pacePercentPerHour !== null && b.pacePercentPerHour > 0
        ? `当前消耗速率约 ${b.pacePercentPerHour.toFixed(1)}%/h`
        : `${b.displayName || title} 剩余 ${pct}%`;
    return `
      <div class="cv-qcard" title="${esc(paceTip)}">
        <div class="cv-qcard-top">
          <span class="cv-qcard-lbl">${title} <span class="cv-qbadge">${badge}</span></span>
          <span class="cv-qcard-pct ${pctCls}">${pct.toFixed(pct % 1 === 0 ? 0 : 1)}%</span>
        </div>
        <div class="cv-qtrack">
          <div class="cv-qfill" style="width:${pct.toFixed(1)}%;background:${toneCol};"></div>
        </div>
        <div class="cv-qcard-reset">重置 ${esc(resetTxt)}</div>
      </div>
    `;
  };

  return `
    <div class="cv-quota-2">
      ${renderTile('5 小时额度', '5h', bucket5h)}
      ${renderTile('7 天额度', '7d', bucket7d)}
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
            const inTip = `第 #${r.idx} 轮 · 新增输入 ${fmtNum(r.inputTokens)} + 缓存读取 ${fmtNum(r.cacheReadTokens)}`;
            const outTip =
              r.thinkingTokens > 0
                ? `总输出 ${fmtNum(r.outputTokens)}（含深度思考 ${fmtNum(r.thinkingTokens)}）`
                : `总输出 ${fmtNum(r.outputTokens)}`;
            const ok = (r.status ?? 'ok') === 'ok';
            return `<tr>
              <td class="mut" title="第 #${r.idx} 轮">${fmtClock(r.timestampMs)}</td>
              <td class="cv-mod-cell" title="${esc(r.modelName)}">${esc(shortModel(r.modelName))}</td>
              <td class="r" title="${esc(inTip)}">${fmtNum(totalInput)}</td>
              <td class="r" title="${esc(outTip)}">${fmtNum(r.outputTokens)}</td>
              <td class="r">${r.cacheHitRate.toFixed(2)}%</td>
              <td class="r cost">${fmtCost(r.costUsd, true)}</td>
              <td class="r">${fmtDurationZh(r.ttftMs)}</td>
              <td class="r ${durCls}">${fmtDurationZh(dur)}</td>
              <td class="r">${r.tps ? `${r.tps} tok/s` : '—'}</td>
              <td class="r"><span class="cv-st ${ok ? 'is-ok' : 'is-err'}">● ${ok ? '成功' : '异常'}</span></td>
            </tr>`;
          })
          .join('')
      : `<tr><td colspan="10" class="cv-empty">当前筛选条件下暂无请求明细记录</td></tr>`;

  return `
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${renderPopSwitchBar('usage')}
        <span class="cv-pill">命中 ${totalHit}%</span>
        <span class="cv-pill is-ok">估 ${fmtCost(totalCost)}</span>
      </div>
      <div class="cv-top-acts">
        <div class="cv-seg">
          <button type="button" class="${st.heatmapMetric === 'tokens' ? 'is-active' : ''}" data-hm="tokens">Token</button>
          <button type="button" class="${st.heatmapMetric === 'requests' ? 'is-active' : ''}" data-hm="requests">请求</button>
          <button type="button" class="${st.heatmapMetric === 'cost' ? 'is-active' : ''}" data-hm="cost">费用</button>
        </div>
        <button type="button" class="cv-icon-btn" data-act="refresh" title="刷新额度与用量">↻</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="收起">×</button>
      </div>
    </div>

    ${renderQuotaWindowStripHtml(st.quotaGroups, st.quotaState, st.modelLabel, st.isDark)}

    <div class="cv-card cv-hm-card" style="padding:6.5px 9px;">
      ${hm.html}
    </div>

    <div class="cv-summary-line">
      <span>${totalReqs} 个请求 · 新增输入 ${fmtNum(totalIn)} · 输出 ${fmtNum(totalOut)}${totalThink > 0 ? `（思考 ${fmtNum(totalThink)}）` : ''} · 缓存读取 ${fmtNum(totalCache)}${s && s.compactionCount > 0 ? ` · 压缩 ${s.compactionCount} 次` : ''}</span>
    </div>

    <div class="cv-filter-3">
      <button type="button" class="cv-fcard${st.usageFilter === 'all' ? ' is-active' : ''}" data-ufilter="all">
        <div class="cv-fcard-k">全部请求</div>
        <div class="cv-fcard-v"><strong>${totalReqs}</strong> <span>请求</span></div>
        <div class="cv-fcard-s">${fmtNum(totalTok)} token · 估 ${fmtCost(totalCost)}</div>
      </button>
      <button type="button" class="cv-fcard${st.usageFilter === 'high_cache' ? ' is-active' : ''}" data-ufilter="high_cache">
        <div class="cv-fcard-k">高缓存命中 (≥80%)</div>
        <div class="cv-fcard-v"><strong>${highReqs}</strong> <span>请求</span></div>
        <div class="cv-fcard-s">${fmtNum(highTok)} token · 估 ${fmtCost(highCost)}</div>
      </button>
      <button type="button" class="cv-fcard${st.usageFilter === 'low_cache' ? ' is-active' : ''}" data-ufilter="low_cache">
        <div class="cv-fcard-k">低命中 / 冷启动 (&lt;80%)</div>
        <div class="cv-fcard-v"><strong>${lowReqs}</strong> <span>请求</span></div>
        <div class="cv-fcard-s">${fmtNum(lowTok)} token · 估 ${fmtCost(lowCost)}</div>
      </button>
    </div>

    <div class="cv-view-bar">
      <span class="cv-lbl">${
        st.usageView === 'requests'
          ? `当前会话 ${filteredRows.length} 条请求记录（悬停输入/输出可看缓存与思考明细）`
          : '当前会话 Token 构成与上下文分类解剖台'
      }</span>
      <div class="cv-seg">
        <button type="button" class="${st.usageView === 'requests' ? 'is-active' : ''}" data-uview="requests">请求明细</button>
        <button type="button" class="${st.usageView === 'session' ? 'is-active' : ''}" data-uview="session">本会话拆解</button>
      </div>
    </div>

    ${
      st.usageView === 'requests'
        ? `
      <div class="cv-req-wrap">
        <table class="cv-req-tbl">
          <thead>
            <tr>
              <th>时间</th>
              <th>实际模型</th>
              <th class="r">输入</th>
              <th class="r">输出</th>
              <th class="r">缓存命中率</th>
              <th class="r">费用</th>
              <th class="r">首字耗时</th>
              <th class="r">耗时</th>
              <th class="r">速度</th>
              <th class="r">状态</th>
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
      ? { cls: '', txt: '空闲待命' }
      : tp.phase === 'paused'
        ? { cls: 'is-warn', txt: '已暂停' }
        : tp.phase === 'completed'
          ? { cls: 'is-ok', txt: '本轮已完成' }
          : tp.phase === 'error'
            ? { cls: 'is-danger', txt: '执行异常' }
            : { cls: 'is-warn', txt: '持续运行中' };

  const liveElapsedMs = tp ? (isRunning ? Math.max(tp.elapsedMs, Date.now() - tp.startedAtMs) : tp.elapsedMs) : 0;
  const stepDurs = (tp?.recentTimeline ?? [])
    .map((s) => s.durationMs)
    .filter((d): d is number => typeof d === 'number' && d > 0);
  const avgStepMs = stepDurs.length > 0 ? Math.round(stepDurs.reduce((a, b) => a + b, 0) / stepDurs.length) : null;
  const phaseSubText =
    !tp || tp.phase === 'idle'
      ? '等待指令触发'
      : tp.phase === 'paused'
        ? '执行已暂停，可随时继续'
        : tp.phase === 'completed'
          ? '全部步骤已收敛'
          : tp.phase === 'error'
            ? '请检查异常回执'
            : '持续同步最新进度';

  return `
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${renderPopSwitchBar('task')}
        <span class="cv-pill ${phasePill.cls}">${phasePill.txt}</span>
        ${tp && tp.totalSteps > 0 ? `<span class="cv-pill">${tp.completedSteps}/${tp.totalSteps} 步</span>` : ''}
      </div>
      <div class="cv-top-acts">
        <button type="button" class="cv-icon-btn" data-act="refresh" title="刷新任务进度">↻</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="收起">×</button>
      </div>
    </div>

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
          <div class="cv-task-sub">${esc(tp.subline || `工具调用 ${tp.toolCallCount} 次 · 状态自动同步`)}</div>
          <div class="cv-task-meta">
            <span>来源 <strong>${tp.source === 'steps' ? '步骤清单' : tp.source === 'checklist' ? '任务文件' : '执行轨迹'}</strong></span>
            <span>·</span>
            <span>${phaseSubText}</span>
          </div>
        </div>
      </div>

      <div class="cv-kpi-4">
        <div class="cv-kpi">
          <div class="cv-kpi-lbl">步骤进度</div>
          <div class="cv-kpi-val is-save">${tp.totalSteps > 0 ? `${tp.completedSteps}/${tp.totalSteps}` : `${pct}%`}</div>
          <div class="cv-kpi-sub">${tp.totalSteps > 0 ? `完成率 ${pct}%` : phasePill.txt}</div>
        </div>
        <div class="cv-kpi">
          <div class="cv-kpi-lbl">工具调用</div>
          <div class="cv-kpi-val">${tp.toolCallCount}</div>
          <div class="cv-kpi-sub">本轮累计操作</div>
        </div>
        <div class="cv-kpi">
          <div class="cv-kpi-lbl">累计用时</div>
          <div class="cv-kpi-val is-speed"><span data-task-elapsed-start="${isRunning ? tp.startedAtMs : 0}">${fmtMmSs(liveElapsedMs)}</span></div>
          <div class="cv-kpi-sub">${avgStepMs ? `步均 ${fmtSecShort(avgStepMs)}` : '实时计时'}</div>
        </div>
        <div class="cv-kpi">
          <div class="cv-kpi-lbl">状态健康</div>
          <div class="cv-kpi-val" style="${tp.errorCount > 0 ? `color:${st.isDark ? '#fb7185' : '#e11d48'};` : ''}">${tp.errorCount > 0 ? `重试 ${tp.errorCount}` : '零异常'}</div>
          <div class="cv-kpi-sub">${tp.errorCount > 0 ? '已自动恢复/重试' : '执行链路平稳'}</div>
        </div>
      </div>

      ${
        tp.items.length > 0
          ? `<div class="cv-card">
              <div class="cv-sec-title"><span>任务步骤清单</span><span>${tp.completedSteps} / ${tp.totalSteps} 已完成</span></div>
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
                    const stTxt = it.status === 'done' ? '已完成' : it.status === 'in_progress' ? '进行中' : it.status === 'failed' ? '失败' : '待执行';
                    return `<div class="cv-task-row ${cls}"><span class="cv-task-ico">${ico}</span><span class="cv-task-row-t" title="${esc(it.title)}">${idx + 1}. ${esc(it.title)}</span><span class="cv-task-st">${stTxt}</span></div>`;
                  })
                  .join('')}
              </div>
            </div>`
          : ''
      }

      <div class="cv-card cv-card-grow">
        <div class="cv-sec-title"><span>最近步骤活动轨迹</span><span>最近 ${tp.recentTimeline.length} 步</span></div>
        ${
          tp.recentTimeline.length > 0
            ? `<div class="cv-timeline">
                ${tp.recentTimeline
                  .map(
                    (step) => `
                  <div class="cv-tl-row ${step.status === 'running' ? 'is-running' : ''}">
                    <span class="cv-tl-dot"></span>
                    <span class="cv-tl-lbl" title="${esc(step.detail)}">${esc(step.label)}</span>
                    <span class="cv-tl-dur">${step.status === 'running' ? '执行中' : fmtSecShort(step.durationMs)}</span>
                  </div>
                `
                  )
                  .join('')}
              </div>`
            : '<div class="cv-empty">当前轮次暂无工具执行记录</div>'
        }
      </div>
    `
        : '<div class="cv-card"><div class="cv-empty">等待当前对话任务数据同步...</div></div>'
    }
  `;
}

export function renderPopoverBodyHtml(st: PopoverRenderState): string {
  if (st.kind === 'context') return renderContextPopHtml(st);
  if (st.kind === 'speed') return renderSpeedPopHtml(st);
  if (st.kind === 'task') return renderTaskPopHtml(st);
  return renderUsagePopHtml(st);
}

export const UNIFIED_POPOVER_WIDTH = 576;
export const UNIFIED_POPOVER_HEIGHT = 560;

export function getPopoverWidth(_kind: PopKind): number {
  return UNIFIED_POPOVER_WIDTH;
}

// ---------------------------------------------------------------------------
// Shadow DOM 隔离样式（融合 10 套主题色盘、极简精致、零外层上下滚动条）
// ---------------------------------------------------------------------------
export function buildStandalonePopoverCss(
  isDark: boolean,
  kind: PopKind,
  themeMode: PrismThemeMode = 'host'
): string {
  const themePop = themeMode !== 'host' ? getPrismThemeSpec(themeMode).popover : undefined;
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
  const theadBg = themePop?.theadBg ?? (isDark ? '#181b24' : '#f8fafc');
  const panelW = getPopoverWidth(kind);

  return `
    *, *::before, *::after { box-sizing: border-box; }
    .cv-panel {
      position: fixed;
      pointer-events: auto;
      width: ${panelW}px;
      max-width: calc(100vw - 24px);
      display: flex;
      flex-direction: column;
      background: ${panelBg};
      border: 1px solid ${border};
      border-radius: 13px;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${isDark ? '0.09' : '0.96'}),
        0 20px 52px -12px rgba(15, 23, 42, ${isDark ? '0.72' : '0.18'}),
        0 3px 12px rgba(15, 23, 42, ${isDark ? '0.32' : '0.05'});
      color: ${text};
      font: 10.5px/1.38 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      overflow: hidden;
    }
    .cv-panel::before {
      content: "";
      position: absolute;
      left: 24px; right: 24px; top: 0; height: 1px;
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

    /* 8 种可视化样式切换条（含默认品牌三棱镜） */
    .cv-viz-bar {
      display: grid;
      grid-template-columns: repeat(8, minmax(0, 1fr));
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

    /* 本会话拆解上下结构（弹性占满剩余高度，零外层滚动条） */
    .cv-session-stack { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; gap: 7px; }
    .cv-session-stack > .cv-card:not(.cv-card-grow) { flex-shrink: 0; }
    .cv-donut-wide { display: grid; grid-template-columns: 68px minmax(0, 1fr); gap: 10px; align-items: center; }
    .cv-donut-svg { width: 68px; height: 68px; display: block; }
    .cv-donut-metrics {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 5px;
    }
    .cv-donut-cell {
      background: ${subCardBg};
      border: 1px solid ${borderSub};
      border-radius: 7px;
      padding: 5px 7px;
      min-width: 0;
    }
    .cv-donut-cell-v {
      margin-top: 2px;
      font-size: 11px;
      color: ${text};
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cv-cat-list {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding-right: 2px;
    }
    .cv-cat-list::-webkit-scrollbar { width: 4px; }
    .cv-cat-list::-webkit-scrollbar-thumb { background: ${border}; border-radius: 99px; }
    .cv-save-strip {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      margin-top: 7px; padding: 5px 7px; border-radius: 6.5px;
      background: rgba(16, 185, 129, 0.10); border: 1px solid rgba(16, 185, 129, 0.24);
      font-size: 9px; color: ${isDark ? '#6ee7b7' : '#047857'}; font-variant-numeric: tabular-nums;
    }
    .cv-cat-item { margin-bottom: 6.5px; }
    .cv-cat-item:last-child { margin-bottom: 0; }
    .cv-cat-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 9.5px; font-variant-numeric: tabular-nums; }
    .cv-bar-track { height: 4px; border-radius: 99px; background: ${trackBg}; overflow: hidden; margin-top: 2.5px; }
    .cv-bar-fill { height: 100%; border-radius: 99px; }
    .cv-chips { display: flex; flex-wrap: wrap; gap: 3px; margin-top: 3.5px; }
    .cv-chip {
      font-size: 8.5px; line-height: 1.25; padding: 1px 5px; border-radius: 4px;
      background: ${isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.05)'}; color: ${muted};
    }

    /* 顶部四弹框无缝切换微胶囊 */
    .cv-pop-switch {
      display: inline-flex;
      padding: 2px;
      gap: 2px;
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
      padding: 2.5px 7px;
      border-radius: 5px;
      cursor: pointer;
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

    ${buildContextVisualsCss(isDark)}
  `;
}
