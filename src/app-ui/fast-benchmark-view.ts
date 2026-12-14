// agy-fast 提速基准可视化报告面板：KPI 卡片、缓存命中圆环、耗时堆叠条、5 合 1 工具分布、健康诊断与启用/未启用响应式对比表

import { pickLocaleText } from '../i18n/locale-utils.js';
import type {
  AgyFastBenchmarkMetrics,
  AgyFastBenchmarkSplitReport
} from '../shared/types.js';

export interface FastActionOutputState {
  action: 'check_update' | 'sync_upstream' | 'benchmark';
  title: string;
  text: string;
  running: boolean;
  triggerId: string;
  recent?: number;
  status?: 'info' | 'ok' | 'error';
  benchmark?: AgyFastBenchmarkSplitReport | null;
  warning?: string;
  generatedAtMs?: number;
}

const BENCH_RECENT_PRESETS = [10, 20, 30] as const;

function emptyMetrics(): AgyFastBenchmarkMetrics {
  return {
    sessions: 0,
    sessionsWithAgyFast: 0,
    sessionsWithSnapshot: 0,
    llmTurns: 0,
    toolTurns: 0,
    totalToolCalls: 0,
    singleToolTurnRatio: 0,
    consecutiveSingleChainsExtraTurns: 0,
    activeTimeSec: 0,
    llmTimeSec: 0,
    streamWaitSec: 0,
    toolExecTimeSec: 0,
    totalOutputTokens: 0,
    effectiveTps: 0,
    editFileCalls: 0,
    redundantSameTurnEditFileCalls: 0,
    runCommandCalls: 0,
    readonlySearchRunCommandCalls: 0,
    agyFastToolCalls: { batch_search: 0, apply_edits: 0, read_slices: 0, quick_outline: 0, run_checks: 0 },
    agyEagerCalls: 0,
    agyLazyCalls: 0,
    agyCliCalls: 0,
    mcpSpillCalls: 0,
    agyTruncatedCalls: 0,
    agyMaxResultsCappedCalls: 0,
    agyErrorCalls: 0,
    agyVerifyFailedCalls: 0,
    agyUnpairedResultCalls: 0,
    agyCorruptedArgCalls: 0,
    agyCorruptedArgWastedSec: 0,
    agyCorruptedArgWastedOutTokens: 0,
    swarmWorkerSessions: 0,
    swarmWorkerSessionsWithAgyFast: 0,
    multiMcpTurns: 0,
    multiSameMcpTurns: 0,
    multiDiffMcpTurns: 0,
    multiRunCommandTurns: 0,
    mediaLoadedCount: 0,
    multimodalHighCtxTurns: 0,
    avgContextTokens: 0,
    over150kContextRatio: 0,
    avgCacheHitRate: 0,
    over60sGapRatio: 0,
    cacheMissAttribution: {
      total: 0,
      planModeSwitch: 0,
      modelSwitch: 0,
      errorRetry: 0,
      activeSlowGap: 0,
      idleOrWaitGap: 0,
      asyncWakeupFast: 0,
      fastReplicaOrPrefixMiss: 0,
      compactionResets: 0,
      contextDilutionTurns: 0,
      sustainedCollapseRuns: 0,
      sustainedCollapseTurns: 0,
      maxConsecutiveMisses: 0
    }
  };
}

/** 兼容未重启 MCP Server 时旧版返回的 Markdown 表格，确保立即可视化渲染 */
export function parseLegacyBenchmarkMarkdown(markdown: string): AgyFastBenchmarkSplitReport | null {
  if (!markdown || !markdown.includes('agy-fast Transcript Benchmark')) return null;
  const rows = new Map<string, string>();
  for (const line of markdown.split(/\r?\n/)) {
    const m = line.match(/^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|$/);
    if (m && m[1] !== 'Metric' && !/^:?-+:?$/.test(m[1])) {
      rows.set(m[1].trim(), m[2].trim());
    }
  }
  if (!rows.has('Sessions')) return null;

  const num = (v: string | undefined): number => {
    const n = Number((v || '').replace(/,/g, ''));
    return Number.isFinite(n) ? n : 0;
  };
  const pctVal = (v: string | undefined): number => {
    const m = (v || '').match(/([\d.]+)%/);
    return m ? Number(m[1]) / 100 : 0;
  };

  const overall = emptyMetrics();
  overall.sessions = num(rows.get('Sessions'));
  const usingMatch = (rows.get('Sessions using agy-fast') || '').match(/(\d+)\s*\/\s*(\d+)(?:.*snapshot:\s*(\d+))?/);
  if (usingMatch) {
    overall.sessionsWithAgyFast = Number(usingMatch[1]);
    overall.sessionsWithSnapshot = Number(usingMatch[3] || 0);
  }
  overall.llmTurns = num(rows.get('LLM turns'));
  overall.toolTurns = overall.llmTurns;
  overall.totalToolCalls = num(rows.get('Tool calls'));
  overall.activeTimeSec = num(rows.get('Active time (s)'));
  overall.llmTimeSec = num(rows.get('LLM wait & decode (s)'));
  overall.streamWaitSec = num(rows.get('Multi-tool stream buffer wait (s)'));
  overall.toolExecTimeSec = num(rows.get('Tool execution time (s)'));
  overall.effectiveTps = num(rows.get('Effective throughput (tok/s)'));
  overall.totalOutputTokens = Math.round(overall.effectiveTps * overall.activeTimeSec);
  overall.singleToolTurnRatio = pctVal(rows.get('Single-tool turn ratio'));
  overall.consecutiveSingleChainsExtraTurns = num(rows.get('Consecutive same-tool extra turns'));

  const editMatch = (rows.get('Redundant same-turn edit_file ratio') || '').match(/\((\d+)\/(\d+)\)/);
  if (editMatch) {
    overall.redundantSameTurnEditFileCalls = Number(editMatch[1]);
    overall.editFileCalls = Number(editMatch[2]);
  }
  const roMatch = (rows.get('Read-only search shell ratio') || '').match(/\((\d+)\/(\d+)\)/);
  if (roMatch) {
    overall.readonlySearchRunCommandCalls = Number(roMatch[1]);
    overall.runCommandCalls = Number(roMatch[2]);
  }
  overall.avgContextTokens = num(rows.get('Average context size (tokens)'));
  overall.over150kContextRatio = pctVal(rows.get('Turns >= 150k context'));
  overall.avgCacheHitRate = pctVal(rows.get('Average Prompt Cache hit rate'));
  overall.over60sGapRatio = pctVal(rows.get('Turn gaps > 60s'));

  const fastStr = rows.get('agy-fast tool calls') || '';
  const pick = (k: string) => {
    const m = fastStr.match(new RegExp(`${k}:(\\d+)`));
    return m ? Number(m[1]) : 0;
  };
  overall.agyFastToolCalls = {
    batch_search: pick('search'),
    apply_edits: pick('edit'),
    read_slices: pick('slice'),
    quick_outline: pick('outline'),
    run_checks: pick('check')
  };
  overall.agyEagerCalls = pick('eager');
  overall.agyLazyCalls = pick('lazy');
  overall.agyCliCalls = pick('cli');

  const healthNums = (rows.get('agy-fast health (spills / budget-truncs / max-results / errs / verify-fails)') || '')
    .split('/')
    .map((s) => num(s));
  if (healthNums.length >= 5) {
    [
      overall.mcpSpillCalls,
      overall.agyTruncatedCalls,
      overall.agyMaxResultsCappedCalls,
      overall.agyErrorCalls,
      overall.agyVerifyFailedCalls
    ] = healthNums;
  }

  const leakMatch = (rows.get('Parallel batching leaks (same-MCP (diff-MCP) / multi-run_command)') || '').match(
    /(\d+)\s*\((\d+)\)\s*\/\s*(\d+)/
  );
  if (leakMatch) {
    overall.multiSameMcpTurns = Number(leakMatch[1]);
    overall.multiDiffMcpTurns = Number(leakMatch[2]);
    overall.multiRunCommandTurns = Number(leakMatch[3]);
    overall.multiMcpTurns = overall.multiSameMcpTurns + overall.multiDiffMcpTurns;
  }
  const mmMatch = (rows.get('Multimodal >=180k turns (media loaded)') || '').match(/(\d+)\s*\((\d+)/);
  if (mmMatch) {
    overall.multimodalHighCtxTurns = Number(mmMatch[1]);
    overall.mediaLoadedCount = Number(mmMatch[2]);
  }

  return { overall, withAgyFast: emptyMetrics(), withoutAgyFast: emptyMetrics() };
}

function clampRatio(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function fmtPct(ratio: number, digits = 1): string {
  return `${(clampRatio(ratio) * 100).toFixed(digits)}%`;
}

function fmtCompactNum(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  if (abs >= 1_000) return `${(n / 1_000).toFixed(2)}K`;
  return String(Math.round(n));
}

function fmtDurationSec(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0s';
  if (sec < 60) return `${sec.toFixed(1)}s`;
  const m = Math.floor(sec / 60);
  const rem = Math.round(sec % 60);
  if (m < 60) return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  return `${h}h ${rm}m`;
}

interface DeltaInfo {
  label: string;
  tone: 'good' | 'bad' | 'neutral';
}

function computeDelta(before: number, after: number, higherIsBetter: boolean, locale?: string): DeltaInfo {
  if (!Number.isFinite(before) || !Number.isFinite(after) || before === 0) {
    if (before === 0 && after === 0) return { label: pickLocaleText(locale, '持平', 'Flat'), tone: 'neutral' };
    return { label: '—', tone: 'neutral' };
  }
  const pct = ((after - before) / Math.abs(before)) * 100;
  if (Math.abs(pct) < 0.05) return { label: '0.0%', tone: 'neutral' };
  const sign = pct > 0 ? '+' : '';
  const improved = higherIsBetter ? pct > 0 : pct < 0;
  return {
    label: `${sign}${pct.toFixed(1)}%`,
    tone: improved ? 'good' : 'bad'
  };
}

function renderCacheRingSvg(ratio: number): string {
  const safe = clampRatio(ratio);
  const r = 17;
  const circ = 2 * Math.PI * r;
  const dash = safe * circ;
  const color = safe >= 0.75 ? '#10b981' : safe >= 0.45 ? '#0ea5e9' : '#f59e0b';
  return `
    <svg class="fb-ring-svg" viewBox="0 0 44 44" width="44" height="44" aria-hidden="true">
      <circle cx="22" cy="22" r="${r}" fill="none" stroke="var(--p-surface-3)" stroke-width="4.5" />
      <circle
        cx="22" cy="22" r="${r}"
        fill="none"
        stroke="${color}"
        stroke-width="4.5"
        stroke-linecap="round"
        stroke-dasharray="${dash.toFixed(2)} ${circ.toFixed(2)}"
        transform="rotate(-90 22 22)"
      />
    </svg>`;
}

function renderKpiCards(
  report: AgyFastBenchmarkSplitReport,
  esc: (s: string) => string,
  locale?: string
): string {
  const t = (cn: string, en: string) => pickLocaleText(locale, cn, en);
  const { overall: m, withAgyFast: wf, withoutAgyFast: wo } = report;
  const covRatio = m.sessions > 0 ? m.sessionsWithAgyFast / m.sessions : 0;
  const batchEff = m.toolTurns > 0 ? 1 - clampRatio(m.singleToolTurnRatio) : 0;
  const hasSplit = wf.sessions > 0 && wo.sessions > 0;
  const tpsDelta = hasSplit ? computeDelta(wo.effectiveTps, wf.effectiveTps, true, locale) : null;
  const cacheSub = hasSplit
    ? t(`启用 ${fmtPct(wf.avgCacheHitRate)} · 未启用 ${fmtPct(wo.avgCacheHitRate)}`, `On ${fmtPct(wf.avgCacheHitRate)} · Off ${fmtPct(wo.avgCacheHitRate)}`)
    : m.cacheMissAttribution.total > 0
      ? t(`非压缩失配 ${m.cacheMissAttribution.total} 次`, `${m.cacheMissAttribution.total} non-compaction misses`)
      : t('缓存前缀保持稳定', 'Cache prefix stable');

  return `
    <div class="fb-kpi-grid">
      <div class="fb-kpi-card">
        <div class="fb-kpi-top">
          <span class="fb-kpi-label">${t('提速会话覆盖', 'Accelerated coverage')}</span>
          <span class="fb-kpi-tag mono">${fmtPct(covRatio, 0)}</span>
        </div>
        <div class="fb-kpi-value mono">${m.sessionsWithAgyFast}<span class="fb-kpi-unit">${t(` / ${m.sessions} 会话`, ` / ${m.sessions} chats`)}</span></div>
        <div class="fb-mini-track" aria-hidden="true">
          <span class="fb-mini-fill is-indigo" style="--pct:${(clampRatio(covRatio) * 100).toFixed(1)}%"></span>
        </div>
        <div class="fb-kpi-sub">${t(`启动快照命中 ${m.sessionsWithSnapshot}/${m.sessions}`, `Snapshot hits ${m.sessionsWithSnapshot}/${m.sessions}`)}</div>
      </div>

      <div class="fb-kpi-card">
        <div class="fb-kpi-top">
          <span class="fb-kpi-label">${t('有效吞吐速率', 'Effective throughput')}</span>
          ${
            tpsDelta && tpsDelta.label !== '—'
              ? `<span class="fb-delta is-${tpsDelta.tone} mono">${esc(tpsDelta.label)}</span>`
              : `<span class="fb-kpi-tag mono">${t(`${m.llmTurns} 轮`, `${m.llmTurns} turns`)}</span>`
          }
        </div>
        <div class="fb-kpi-value mono">${m.effectiveTps.toFixed(1)}<span class="fb-kpi-unit"> tok/s</span></div>
        <div class="fb-kpi-sub">${t(`输出 ${fmtCompactNum(m.totalOutputTokens)} tok · ${m.llmTurns} 轮对话`, `Output ${fmtCompactNum(m.totalOutputTokens)} tok · ${m.llmTurns} turns`)}</div>
      </div>

      <div class="fb-kpi-card fb-kpi-card-ring">
        <div class="fb-kpi-ring-text">
          <div class="fb-kpi-top">
            <span class="fb-kpi-label">${t('Prompt 缓存命中', 'Prompt cache hit')}</span>
          </div>
          <div class="fb-kpi-value mono">${fmtPct(m.avgCacheHitRate)}</div>
          <div class="fb-kpi-sub">${esc(cacheSub)}</div>
        </div>
        ${renderCacheRingSvg(m.avgCacheHitRate)}
      </div>

      <div class="fb-kpi-card">
        <div class="fb-kpi-top">
          <span class="fb-kpi-label">${t('多工具并行批处理率', 'Parallel batch rate')}</span>
          <span class="fb-kpi-tag mono">${t(`单调 ${fmtPct(m.singleToolTurnRatio, 0)}`, `Single ${fmtPct(m.singleToolTurnRatio, 0)}`)}</span>
        </div>
        <div class="fb-kpi-value mono">${fmtPct(batchEff)}</div>
        <div class="fb-mini-track" aria-hidden="true">
          <span class="fb-mini-fill is-emerald" style="--pct:${(clampRatio(batchEff) * 100).toFixed(1)}%"></span>
        </div>
        <div class="fb-kpi-sub">${t(`${m.totalToolCalls} 次工具调用 · 串行多余 ${m.consecutiveSingleChainsExtraTurns} 轮`, `${m.totalToolCalls} tool calls · ${m.consecutiveSingleChainsExtraTurns} extra serial turns`)}</div>
      </div>
    </div>`;
}

function renderTimeBreakdown(m: AgyFastBenchmarkMetrics, locale?: string): string {
  const t = (cn: string, en: string) => pickLocaleText(locale, cn, en);
  const total = Math.max(m.activeTimeSec, m.llmTimeSec + m.streamWaitSec + m.toolExecTimeSec);
  const segs = [
    { key: 'llm', label: t('模型等待与解码', 'Model wait & decode'), sec: m.llmTimeSec, cls: 'is-llm' },
    { key: 'stream', label: t('多工具流式缓冲', 'Tool stream buffer'), sec: m.streamWaitSec, cls: 'is-stream' },
    { key: 'tool', label: t('本地工具执行', 'Local tool exec'), sec: m.toolExecTimeSec, cls: 'is-tool' }
  ];

  const barParts = total > 0
    ? segs
        .filter((s) => s.sec > 0)
        .map((s) => {
          const pct = (s.sec / total) * 100;
          return `<span class="fb-stack-seg ${s.cls}" style="--pct:${pct.toFixed(2)}%" title="${s.label}: ${fmtDurationSec(s.sec)} (${pct.toFixed(1)}%)"></span>`;
        })
        .join('')
    : '<span class="fb-stack-seg is-empty" style="--pct:100%"></span>';

  const legendItems = segs
    .map((s) => {
      const pct = total > 0 ? (s.sec / total) * 100 : 0;
      return `
        <span class="fb-legend-item">
          <i class="fb-dot ${s.cls}" aria-hidden="true"></i>
          <span>${s.label}</span>
          <strong class="mono">${fmtDurationSec(s.sec)}</strong>
          <span class="fb-legend-pct mono">(${pct.toFixed(1)}%)</span>
        </span>`;
    })
    .join('');

  return `
    <div class="fb-block">
      <div class="fb-block-head">
        <span class="fb-block-title">${t('活跃耗时结构拆解', 'Active time breakdown')}</span>
        <span class="fb-block-meta mono">${t(`总活跃 ${fmtDurationSec(m.activeTimeSec)} · 均上下文 ${fmtCompactNum(m.avgContextTokens)} tok`, `Active ${fmtDurationSec(m.activeTimeSec)} · Avg ctx ${fmtCompactNum(m.avgContextTokens)} tok`)}</span>
      </div>
      <div class="fb-stack-bar" role="img" aria-label="${t(`活跃耗时构成：模型等待 ${fmtDurationSec(m.llmTimeSec)}，流式缓冲 ${fmtDurationSec(m.streamWaitSec)}，工具执行 ${fmtDurationSec(m.toolExecTimeSec)}`, `Active time: model ${fmtDurationSec(m.llmTimeSec)}, buffer ${fmtDurationSec(m.streamWaitSec)}, tools ${fmtDurationSec(m.toolExecTimeSec)}`)}">
        ${barParts}
      </div>
      <div class="fb-legend-row">${legendItems}</div>
      <div class="fb-foot-pills">
        <span class="fb-pill">${t('高上下文', 'High context')} (&ge;150K) <strong class="mono">${fmtPct(m.over150kContextRatio)}</strong></span>
        <span class="fb-pill">${t('轮次间隔', 'Turn gap')} &gt;60s <strong class="mono">${fmtPct(m.over60sGapRatio)}</strong></span>
        <span class="fb-pill">${t('工具轮次', 'Tool turns')} <strong class="mono">${m.toolTurns} / ${m.llmTurns}</strong></span>
      </div>
    </div>`;
}

function renderToolDistribution(m: AgyFastBenchmarkMetrics, locale?: string): string {
  const t = (cn: string, en: string) => pickLocaleText(locale, cn, en);
  const c = m.agyFastToolCalls;
  const rows = [
    { name: 'batch_search', zh: t('并发检索', 'Batch search'), count: c.batch_search || 0, cls: 'is-indigo' },
    { name: 'apply_edits', zh: t('原子编辑', 'Atomic edits'), count: c.apply_edits || 0, cls: 'is-sky' },
    { name: 'quick_outline', zh: t('符号大纲', 'Quick outline'), count: c.quick_outline || 0, cls: 'is-emerald' },
    { name: 'read_slices', zh: t('精准切片', 'Line slices'), count: c.read_slices || 0, cls: 'is-amber' },
    { name: 'run_checks', zh: t('并发校验', 'Parallel checks'), count: c.run_checks || 0, cls: 'is-violet' }
  ];
  const fastTotal = rows.reduce((acc, r) => acc + r.count, 0);
  const maxCount = Math.max(1, ...rows.map((r) => r.count));
  const shareOfAll = m.totalToolCalls > 0 ? fastTotal / m.totalToolCalls : 0;

  const barsHtml = rows
    .map((r) => {
      const widthPct = r.count > 0 ? Math.max(6, (r.count / maxCount) * 100) : 0;
      const sharePct = fastTotal > 0 ? (r.count / fastTotal) * 100 : 0;
      return `
        <div class="fb-tool-row">
          <div class="fb-tool-name">
            <span class="mono">${r.name}</span>
            <span class="fb-tool-zh">${r.zh}</span>
          </div>
          <div class="fb-tool-bar-track" aria-hidden="true">
            <span class="fb-tool-bar-fill ${r.cls}" style="--pct:${widthPct.toFixed(1)}%"></span>
          </div>
          <div class="fb-tool-val mono">${r.count}<span class="fb-tool-pct">${r.count > 0 ? ` (${sharePct.toFixed(0)}%)` : ''}</span></div>
        </div>`;
    })
    .join('');

  const dispatchParts = [
    t(`急加载 ${m.agyEagerCalls}`, `Eager ${m.agyEagerCalls}`),
    t(`懒加载 ${m.agyLazyCalls}`, `Lazy ${m.agyLazyCalls}`)
  ];
  if (m.agyCliCalls > 0) dispatchParts.push(`CLI ${m.agyCliCalls}`);

  return `
    <div class="fb-block">
      <div class="fb-block-head">
        <span class="fb-block-title">${t('agy-fast 5 合 1 工具分布', 'agy-fast 5-in-1 tool distribution')}</span>
        <span class="fb-block-meta mono">${t(`共 ${fastTotal} 次（占总调用 ${fmtPct(shareOfAll, 0)}）`, `${fastTotal} calls (${fmtPct(shareOfAll, 0)} of total)`)}</span>
      </div>
      <div class="fb-tool-bars">${barsHtml}</div>
      <div class="fb-foot-pills">
        <span class="fb-pill">${t('调用通道：', 'Dispatch: ')}<strong class="mono">${dispatchParts.join(' · ')}</strong></span>
        ${m.swarmWorkerSessions > 0 ? `<span class="fb-pill">${t('Swarm 覆盖', 'Swarm coverage')} <strong class="mono">${m.swarmWorkerSessionsWithAgyFast}/${m.swarmWorkerSessions}</strong></span>` : ''}
      </div>
    </div>`;
}

function renderHealthDiagnostics(m: AgyFastBenchmarkMetrics, esc: (s: string) => string, locale?: string): string {
  const t = (cn: string, en: string) => pickLocaleText(locale, cn, en);
  const roShellPct = m.runCommandCalls > 0 ? m.readonlySearchRunCommandCalls / m.runCommandCalls : 0;
  const editRedPct = m.editFileCalls > 0 ? m.redundantSameTurnEditFileCalls / m.editFileCalls : 0;
  const leaksTotal = m.multiSameMcpTurns + m.multiRunCommandTurns;

  const items: Array<{ label: string; value: string; tone: 'ok' | 'warn' | 'err' }> = [
    { label: t('MCP 溢出落盘', 'MCP output spill'), value: String(m.mcpSpillCalls), tone: m.mcpSpillCalls > 0 ? 'err' : 'ok' },
    { label: t('输出预算截断', 'Budget truncated'), value: String(m.agyTruncatedCalls), tone: m.agyTruncatedCalls > 0 ? 'warn' : 'ok' },
    { label: t('结果上限封顶', 'Result cap hit'), value: String(m.agyMaxResultsCappedCalls), tone: m.agyMaxResultsCappedCalls > 0 ? 'warn' : 'ok' },
    { label: t('工具执行报错', 'Tool errors'), value: String(m.agyErrorCalls), tone: m.agyErrorCalls > 0 ? 'err' : 'ok' },
    { label: t('内联校验失败', 'Verify failures'), value: String(m.agyVerifyFailedCalls), tone: m.agyVerifyFailedCalls > 0 ? 'warn' : 'ok' },
    {
      label: t('只读检索走 Shell', 'Read-only search via Shell'),
      value: m.runCommandCalls > 0 ? `${m.readonlySearchRunCommandCalls}/${m.runCommandCalls} (${fmtPct(roShellPct, 0)})` : '0',
      tone: roShellPct >= 0.25 ? 'warn' : 'ok'
    },
    {
      label: t('同轮冗余 edit_file', 'Redundant same-turn edit_file'),
      value: m.editFileCalls > 0 ? `${m.redundantSameTurnEditFileCalls}/${m.editFileCalls} (${fmtPct(editRedPct, 0)})` : '0',
      tone: m.redundantSameTurnEditFileCalls > 0 ? 'warn' : 'ok'
    },
    {
      label: t('串行/重复 MCP 泄漏', 'Serial/dup MCP leaks'),
      value: `${m.multiSameMcpTurns} ${t('同MCP', 'dup MCP')} / ${m.multiRunCommandTurns} Shell`,
      tone: leaksTotal > 0 ? 'warn' : 'ok'
    }
  ];

  const a = m.cacheMissAttribution;
  const missTags: string[] = [];
  if (a.activeSlowGap > 0) missTags.push(`${t('活跃慢间隔≥60s', 'Slow active gap ≥60s')}: ${a.activeSlowGap}`);
  if (a.idleOrWaitGap > 0) missTags.push(`${t('空闲等待≥60s', 'Idle gap ≥60s')}: ${a.idleOrWaitGap}`);
  if (a.planModeSwitch > 0) missTags.push(`${t('计划模式切换', 'Plan mode switch')}: ${a.planModeSwitch}`);
  if (a.modelSwitch > 0) missTags.push(`${t('切换模型', 'Model switch')}: ${a.modelSwitch}`);
  if (a.errorRetry > 0) missTags.push(`${t('错误重试', 'Error retry')}: ${a.errorRetry}`);
  if (a.asyncWakeupFast > 0) missTags.push(`${t('异步唤醒<60s', 'Async wakeup <60s')}: ${a.asyncWakeupFast}`);
  if (a.fastReplicaOrPrefixMiss > 0) missTags.push(`${t('副本/前缀失配', 'Replica/prefix miss')}: ${a.fastReplicaOrPrefixMiss}`);
  if (a.compactionResets > 0) missTags.push(`${t('压缩重置', 'Compaction reset')}: ${a.compactionResets}`);
  if (a.sustainedCollapseRuns > 0) {
    missTags.push(t(`连续坍塌: ${a.sustainedCollapseRuns}次(${a.sustainedCollapseTurns}轮)`, `Sustained collapse: ${a.sustainedCollapseRuns} (${a.sustainedCollapseTurns} turns)`));
  }

  const notices: string[] = [];
  if (m.agyCorruptedArgCalls > 0) {
    notices.push(t(`参数损坏 ${m.agyCorruptedArgCalls} 次（浪费 ${fmtDurationSec(m.agyCorruptedArgWastedSec)}）`, `${m.agyCorruptedArgCalls} corrupted args (${fmtDurationSec(m.agyCorruptedArgWastedSec)} wasted)`));
  }
  if (m.agyUnpairedResultCalls > 0) {
    notices.push(t(`未配对返回 ${m.agyUnpairedResultCalls} 次`, `${m.agyUnpairedResultCalls} unpaired responses`));
  }
  if (m.multimodalHighCtxTurns > 0) {
    notices.push(t(`高上下文多模态轮次 ${m.multimodalHighCtxTurns} 轮（媒体 ${m.mediaLoadedCount} 个）`, `${m.multimodalHighCtxTurns} high-ctx multimodal turns (${m.mediaLoadedCount} media)`));
  }
  if (typeof m.runChecksFullModeBuildTestCalls === 'number' && m.runChecksFullModeBuildTestCalls > 0) {
    const totalFull = typeof m.runChecksFullModeCalls === 'number' && m.runChecksFullModeCalls > 0
      ? `/${m.runChecksFullModeCalls}`
      : '';
    notices.push(t(
      `构建/测试命令使用 full 输出模式 ${m.runChecksFullModeBuildTestCalls}${totalFull} 次（建议默认 compact）`,
      `${m.runChecksFullModeBuildTestCalls}${totalFull} build/test run_checks call(s) used full output (prefer compact)`
    ));
  }
  if (typeof m.estimatedThinkingMeanTokens === 'number' && m.estimatedThinkingMeanTokens > 0) {
    const emptyPct = typeof m.emptySummaryWithHiddenThinkingRatio === 'number' && m.emptySummaryWithHiddenThinkingRatio > 0
      ? ` · ${t('隐藏思考占比', 'hidden thinking')} ${fmtPct(m.emptySummaryWithHiddenThinkingRatio, 0)}`
      : '';
    notices.push(t(
      `估算思考均值 ${Math.round(m.estimatedThinkingMeanTokens)} tok${emptyPct}`,
      `Est. thinking mean ${Math.round(m.estimatedThinkingMeanTokens)} tok${emptyPct}`
    ));
  }

  return `
    <div class="fb-block">
      <div class="fb-block-head">
        <span class="fb-block-title">${t('健康度与延迟卫生诊断', 'Health & latency hygiene')}</span>
        <span class="fb-block-meta">${m.agyErrorCalls === 0 && m.mcpSpillCalls === 0 ? t('运行健康', 'Healthy') : t('存在可优化项', 'Needs attention')}</span>
      </div>
      <div class="fb-health-grid">
        ${items
          .map(
            (it) => `
          <div class="fb-health-cell is-${it.tone}">
            <span class="fb-health-label"><i class="fb-status-dot is-${it.tone}" aria-hidden="true"></i>${esc(it.label)}</span>
            <strong class="fb-health-val mono">${esc(it.value)}</strong>
          </div>`
          )
          .join('')}
      </div>
      ${
        missTags.length > 0
          ? `<div class="fb-diag-note"><span class="fb-diag-k">${t('缓存失配归因', 'Cache miss causes')}</span><span class="fb-diag-v">${esc(missTags.join(' · '))}</span></div>`
          : ''
      }
      ${
        notices.length > 0
          ? `<div class="fb-diag-note is-warn"><span class="fb-diag-k">${t('附加告警', 'Warnings')}</span><span class="fb-diag-v">${esc(notices.join(' · '))}</span></div>`
          : ''
      }
    </div>`;
}

function renderSplitComparisonTable(report: AgyFastBenchmarkSplitReport, esc: (s: string) => string, locale?: string): string {
  const t = (cn: string, en: string) => pickLocaleText(locale, cn, en);
  const { overall: ov, withoutAgyFast: wo, withAgyFast: wf } = report;
  const hasBoth = wf.sessions > 0 && wo.sessions > 0;
  const fmtCol = (hasGroup: boolean, text: string) => (hasGroup ? text : '—');
  const roShellRatio = (m: AgyFastBenchmarkMetrics) =>
    m.runCommandCalls > 0 ? m.readonlySearchRunCommandCalls / m.runCommandCalls : 0;

  interface CompareRow {
    label: string;
    overall: string;
    without: string;
    withFast: string;
    delta: DeltaInfo;
  }

  const rows: CompareRow[] = [
    {
      label: t('会话 / 轮次 / 调用', 'Chats / Turns / Calls'),
      overall: `${ov.sessions} / ${ov.llmTurns} / ${ov.totalToolCalls}`,
      without: fmtCol(wo.sessions > 0, `${wo.sessions} / ${wo.llmTurns} / ${wo.totalToolCalls}`),
      withFast: fmtCol(wf.sessions > 0, `${wf.sessions} / ${wf.llmTurns} / ${wf.totalToolCalls}`),
      delta: { label: '—', tone: 'neutral' }
    },
    {
      label: t('有效吞吐速率', 'Effective throughput'),
      overall: `${ov.effectiveTps.toFixed(1)} tok/s`,
      without: fmtCol(wo.sessions > 0, `${wo.effectiveTps.toFixed(1)} tok/s`),
      withFast: fmtCol(wf.sessions > 0, `${wf.effectiveTps.toFixed(1)} tok/s`),
      delta: hasBoth ? computeDelta(wo.effectiveTps, wf.effectiveTps, true, locale) : { label: '—', tone: 'neutral' }
    },
    {
      label: t('Prompt 缓存命中率', 'Prompt cache hit rate'),
      overall: fmtPct(ov.avgCacheHitRate),
      without: fmtCol(wo.sessions > 0, fmtPct(wo.avgCacheHitRate)),
      withFast: fmtCol(wf.sessions > 0, fmtPct(wf.avgCacheHitRate)),
      delta: hasBoth ? computeDelta(wo.avgCacheHitRate, wf.avgCacheHitRate, true, locale) : { label: '—', tone: 'neutral' }
    },
    {
      label: t('单工具轮次占比', 'Single-tool turn share'),
      overall: fmtPct(ov.singleToolTurnRatio),
      without: fmtCol(wo.sessions > 0, fmtPct(wo.singleToolTurnRatio)),
      withFast: fmtCol(wf.sessions > 0, fmtPct(wf.singleToolTurnRatio)),
      delta: hasBoth ? computeDelta(wo.singleToolTurnRatio, wf.singleToolTurnRatio, false, locale) : { label: '—', tone: 'neutral' }
    },
    {
      label: t('平均上下文长度', 'Avg context length'),
      overall: `${fmtCompactNum(ov.avgContextTokens)} tok`,
      without: fmtCol(wo.sessions > 0, `${fmtCompactNum(wo.avgContextTokens)} tok`),
      withFast: fmtCol(wf.sessions > 0, `${fmtCompactNum(wf.avgContextTokens)} tok`),
      delta: hasBoth ? computeDelta(wo.avgContextTokens, wf.avgContextTokens, false, locale) : { label: '—', tone: 'neutral' }
    },
    {
      label: t('轮次间隔 >60s 占比', 'Turn gap >60s share'),
      overall: fmtPct(ov.over60sGapRatio),
      without: fmtCol(wo.sessions > 0, fmtPct(wo.over60sGapRatio)),
      withFast: fmtCol(wf.sessions > 0, fmtPct(wf.over60sGapRatio)),
      delta: hasBoth ? computeDelta(wo.over60sGapRatio, wf.over60sGapRatio, false, locale) : { label: '—', tone: 'neutral' }
    },
    {
      label: t('只读搜索走 Shell', 'Read-only search via Shell'),
      overall: fmtPct(roShellRatio(ov)),
      without: fmtCol(wo.sessions > 0, fmtPct(roShellRatio(wo))),
      withFast: fmtCol(wf.sessions > 0, fmtPct(roShellRatio(wf))),
      delta: hasBoth ? computeDelta(roShellRatio(wo), roShellRatio(wf), false, locale) : { label: '—', tone: 'neutral' }
    }
  ];

  return `
    <div class="fb-block">
      <div class="fb-compare-wrap" tabindex="0" role="region" aria-labelledby="fb-compare-caption">
        <table class="fb-compare-table">
          <caption id="fb-compare-caption" class="fb-caption">
            <span>${t('启用 agy-fast vs 未启用对比', 'agy-fast enabled vs disabled')}</span>
            <span class="fb-caption-meta">${hasBoth ? t(`已启用 ${wf.sessions} 会话 · 未启用 ${wo.sessions} 会话`, `${wf.sessions} enabled · ${wo.sessions} disabled`) : t('当前窗口内仅命中单一分组，无法计算组间变化率', 'Only one group found in window; delta unavailable')}</span>
          </caption>
          <thead>
            <tr>
              <th scope="col">${t('关键指标', 'Metric')}</th>
              <th scope="col">${t('全部样本', 'All samples')}</th>
              <th scope="col">${t('未启用', 'Disabled')}</th>
              <th scope="col">${t('已启用 agy-fast', 'agy-fast enabled')}</th>
              <th scope="col">${t('对比变化', 'Delta')}</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `
              <tr>
                <th scope="row">${esc(r.label)}</th>
                <td class="mono">${esc(r.overall)}</td>
                <td class="mono">${esc(r.without)}</td>
                <td class="mono">${esc(r.withFast)}</td>
                <td><span class="fb-delta is-${r.delta.tone} mono">${esc(r.delta.label)}</span></td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>`;
}

function renderBenchmarkLoading(recent: number, locale?: string): string {
  return `
    <div class="fb-loading" role="status" aria-live="polite">
      <div class="fb-loading-bar" aria-hidden="true"><span></span></div>
      <div class="fb-loading-text">${pickLocaleText(locale, `正在离线扫描最近 ${recent} 个会话并聚合可视化基准指标...`, `Scanning the last ${recent} sessions offline for benchmark metrics...`)}</div>
      <div class="fb-skeleton-grid" aria-hidden="true">
        <div class="fb-skeleton-box"></div>
        <div class="fb-skeleton-box"></div>
        <div class="fb-skeleton-box"></div>
        <div class="fb-skeleton-box"></div>
      </div>
    </div>`;
}

function renderStatusBanner(
  tone: 'info' | 'ok' | 'error',
  text: string,
  esc: (s: string) => string,
  locale?: string
): string {
  const badgeText = tone === 'ok'
    ? pickLocaleText(locale, '已完成', 'Done')
    : tone === 'error'
      ? pickLocaleText(locale, '异常', 'Error')
      : pickLocaleText(locale, '处理中', 'Working');
  return `
    <div class="fb-status-banner is-${tone}" role="status" aria-live="polite">
      <span class="fb-status-pill is-${tone}">${badgeText}</span>
      <span class="fb-status-msg">${esc(text)}</span>
    </div>`;
}

export function renderFastActionPanelContent(
  state: FastActionOutputState | null | undefined,
  esc: (s: string) => string,
  fmtTime: (ms: number) => string,
  locale?: string
): string {
  if (!state) return '';
  const t = (cn: string, en: string) => pickLocaleText(locale, cn, en);
  const recent = state.recent ?? 10;
  const isBench = state.action === 'benchmark';
  const benchReady = isBench && !state.running;
  const timeChip =
    state.generatedAtMs && !state.running
      ? `<span class="fb-head-time mono">${t('更新于', 'Updated')} ${esc(fmtTime(state.generatedAtMs))}</span>`
      : '';

  const recentSwitcher = isBench
    ? `<div class="fb-recent-group" role="group" aria-label="${esc(t('采样会话数量', 'Sample session count'))}">
        ${BENCH_RECENT_PRESETS.map(
          (n) =>
            `<button type="button" class="fb-recent-btn${recent === n ? ' is-active' : ''}" data-bench-recent="${n}"${state.running ? ' disabled' : ''}>${t(`近 ${n}`, `Last ${n}`)}</button>`
        ).join('')}
      </div>`
    : '';

  let bodyHtml = '';
  if (isBench) {
    if (state.running) {
      bodyHtml = renderBenchmarkLoading(recent, locale);
    } else if (state.status === 'error') {
      bodyHtml = renderStatusBanner('error', state.text, esc, locale);
    } else if (!state.benchmark || state.benchmark.overall.sessions === 0) {
      bodyHtml = renderStatusBanner(
        'info',
        state.text || t('本地暂无可分析的 Antigravity 会话日志。', 'No local Antigravity session logs available to analyze.'),
        esc,
        locale
      );
    } else {
      bodyHtml = `
        <div id="fast-action-out" class="fb-dashboard">
          ${renderKpiCards(state.benchmark, esc, locale)}
          ${renderTimeBreakdown(state.benchmark.overall, locale)}
          <div class="fb-split-grid">
            ${renderToolDistribution(state.benchmark.overall, locale)}
            ${renderHealthDiagnostics(state.benchmark.overall, esc, locale)}
          </div>
          ${renderSplitComparisonTable(state.benchmark, esc, locale)}
          ${state.warning ? `<div class="fb-warn-foot">${esc(state.warning)}</div>` : ''}
        </div>`;
    }
  } else {
    const tone: 'info' | 'ok' | 'error' = state.running ? 'info' : state.status || 'info';
    bodyHtml = `<div id="fast-action-out" class="fb-status-wrap">${renderStatusBanner(tone, state.text, esc, locale)}</div>`;
  }

  return `
    <div class="fast-action-panel-head">
      <div class="fb-head-left">
        <span id="fast-action-title" class="fast-action-panel-title">${esc(state.title)}</span>
        ${timeChip}
      </div>
      <div class="fast-action-panel-actions">
        ${recentSwitcher}
        <button type="button" id="fast-action-rerun-btn" class="btn is-sm" data-fast-panel-action="rerun"${benchReady ? '' : ' hidden'}>${t('重新运行', 'Re-run')}</button>
        <button type="button" id="fast-action-close-btn" class="btn is-sm fast-action-close-btn" data-fast-panel-action="close" aria-label="${esc(t('关闭输出结果', 'Close output'))}">${t('关闭', 'Close')}</button>
      </div>
    </div>
    <div class="fb-panel-body">${bodyHtml}</div>`;
}
